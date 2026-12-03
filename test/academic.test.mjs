import assert from 'node:assert/strict';
import test from 'node:test';
import { createCollegeClient, loadCollegePage, tenantFromResponses } from '../dist/index.js';

const id = n => n.toString(16).padStart(24, '0');
const institute = id(1), landing = id(2), calendar = id(3), syllabus = id(4);
const stream = id(5), semester = id(6), leaf = id(7), external = id(8), info = id(9);
const listPath = `/site/module/dynamic/${institute}/list/query`;
const nestedPath = tab => `/site/module/dynamic/nested/${tab}/list/query`;

function fixture(routes, control = {}) {
  const tenant = tenantFromResponses('college.example', { link_up: institute }, {}, {
    landing_control: { _id: landing, ...control },
  });
  const calls = [];
  const client = createCollegeClient({
    baseUrl: 'https://api.example', assetBaseUrl: 'https://cdn.example',
    fetch: async raw => {
      const url = new URL(raw);
      const path = url.pathname.replace('/api/v3/public', '');
      calls.push({ path, query: Object.fromEntries(url.searchParams) });
      const route = routes[path];
      assert.ok(route, `Unexpected endpoint ${path}`);
      return typeof route === 'function' ? route(url.searchParams) : Response.json(route);
    },
  });
  return { calls, client, tenant };
}

const tabFixture = {
  dynamic_tab: [
    { _id: calendar, name: 'Academic Calendar' },
    { _id: syllabus, name: 'Syllabus' },
  ],
};

test('Academic tabs use institute scope and preserve CMS order and titles', async () => {
  const { client, tenant, calls } = fixture({
    [listPath]: tabFixture,
    [`/site/dynamic/${landing}/list/query`]: { dynamic_tab: [] },
  });
  const page = await loadCollegePage(client, tenant, 'academic-tabs', {}, { explorePath: '/records' });
  assert.deepEqual(page.items.map(({ title, href }) => [title, href]), [
    ['Academic Calendar', `/records?module=academic-tab&id=${calendar}`],
    ['Syllabus', `/records?module=academic-tab&id=${syllabus}`],
  ]);
  await loadCollegePage(client, tenant, 'dynamic');
  assert.deepEqual(calls, [
    { path: listPath, query: { is_flow: 'INSTITUTE', module_type: 'ACADEMIC_COURSE' } },
    { path: `/site/dynamic/${landing}/list/query`, query: {} },
  ]);
});

test('Academic syllabus uses the explicit root key and retains branch, attachment and link actions', async () => {
  const { client, tenant, calls } = fixture({
    [listPath]: tabFixture,
    [nestedPath(syllabus)]: query => {
      assert.equal(query.size, 1);
      assert.equal(query.has('parent_key'), true);
      const values = {
        '': [
          { _id: stream, name: 'Science', description: 'https://university.example/syllabus', is_nested: true, pdf_key: 'science.pdf' },
          { _id: external, name: 'https://university.example/', is_nested: true },
          { _id: info, name: 'Publication note', description: 'See the academic desk.', is_nested: false },
        ],
        [stream]: [{ _id: semester, name: 'Semester I', is_syllabus: true }],
        [semester]: [{ _id: leaf, name: 'Practical syllabus', pdf_key: 'practical.pdf', description: '<p>Laboratory practice</p><p>Course code: SCI1</p>' }],
      };
      const data_list = values[query.get('parent_key')];
      assert.ok(data_list, 'Unexpected syllabus branch');
      return Response.json({ data_list });
    },
  });
  const root = await loadCollegePage(client, tenant, 'academic-tab', { id: syllabus });
  assert.equal(root.title, 'Syllabus');
  assert.equal(calls[1].query.parent_key, '');
  assert.equal(root.items[0].href, `/explore?module=academic-tab&id=${syllabus}&parent_key=${stream}`);
  assert.equal(root.items[0].externalHref, 'https://university.example/syllabus');
  assert.equal(root.items[0].files[0].url, 'https://cdn.example/science.pdf');
  assert.equal(root.items[1].title, 'university.example');
  assert.equal(root.items[1].href, 'https://university.example/');
  assert.equal(root.items[2].href, undefined);

  const next = await loadCollegePage(client, tenant, 'academic-tab', { id: syllabus, parent_key: stream });
  assert.equal(next.title, 'Science');
  assert.equal(next.items[0].academic.isSyllabus, true);
  const search = new URL(next.items[0].href, 'https://college.example').searchParams;
  const detail = await loadCollegePage(client, tenant, 'academic-tab', Object.fromEntries(search));
  assert.equal(detail.title, 'Semester I');
  assert.deepEqual(detail.breadcrumbs.map(crumb => crumb.label), ['Academics', 'Syllabus', 'Science']);
  assert.equal(detail.items[0].description, 'Laboratory practice\nCourse code: SCI1');
  assert.equal(detail.items[0].href, undefined);
  assert.equal(detail.items[0].files[0].url, 'https://cdn.example/practical.pdf');
});

test('unpublished and switched-off Academic tabs are empty while transport failures propagate', async () => {
  const empty = fixture({ [listPath]: { dynamic_tab: [] } });
  assert.deepEqual((await loadCollegePage(empty.client, empty.tenant, 'academic-tabs')).items, []);
  assert.deepEqual((await loadCollegePage(empty.client, empty.tenant, 'academic-tab', { id: id(90) })).items, []);

  const disabled = fixture({}, { tab_toggle: { academic_course: false } });
  assert.deepEqual((await loadCollegePage(disabled.client, disabled.tenant, 'academic-tabs')).items, []);
  assert.equal(disabled.calls.length, 0);

  const failing = fixture({ [listPath]: () => new Response('{}', { status: 503 }) });
  await assert.rejects(loadCollegePage(failing.client, failing.tenant, 'academic-tabs'), { kind: 'http' });
});

test('children of a legacy Academic bookmark remain navigable below the root', async () => {
  const { tenant, client } = fixture({
    [listPath]: tabFixture,
    [nestedPath(syllabus)]: query => {
      const records = {
        '': [],
        [stream]: [{ _id: semester, name: 'Semester I', is_nested: true }],
        [semester]: [{ _id: leaf, name: 'Syllabus document', pdf_key: 'syllabus.pdf' }],
      };
      return Response.json({ data_list: records[query.get('parent_key')] ?? [] });
    },
  });
  const bookmark = await loadCollegePage(client, tenant, 'academic-tab', { id: syllabus, parent_key: stream });
  const childParams = new URL(bookmark.items[0].href, 'https://college.example').searchParams;
  const child = await loadCollegePage(client, tenant, 'academic-tab', Object.fromEntries(childParams));
  assert.equal(child.title, 'Semester I');
  assert.equal(child.items[0].files[0].url, 'https://cdn.example/syllabus.pdf');
});

test('profile course links open the selected programme by ID and keep head and about routes', async () => {
  const { client, tenant } = fixture({}, {
    academic_courses_desk: [{ _id: calendar, head_name: 'Undergraduate', head_about: 'Programme overview', sub_head: [
      { _id: semester, sub_head_title_main: 'Science', sub_head_body: 'Lab sessions' },
      { _id: leaf, sub_head_title_main: 'Arts', sub_head_body: 'Seminars' },
    ] }],
  });
  const head = await loadCollegePage(client, tenant, 'course', { id: calendar });
  assert.equal(head.items[0].children[1].href, `/explore?module=course&id=${calendar}&programme=${leaf}`);
  const programme = await loadCollegePage(client, tenant, 'course', { id: 'Undergraduate', programme: leaf });
  assert.equal(programme.title, 'Arts');
  assert.deepEqual(programme.items.map(item => item.description), ['Seminars']);
  assert.equal((await loadCollegePage(client, tenant, 'course', { programme: semester })).title, 'Science');
  const about = await loadCollegePage(client, tenant, 'course', { id: calendar, programme: 'about' });
  assert.equal(about.items[0].description, 'Programme overview');
  assert.equal(about.items[0].children, undefined);
});
