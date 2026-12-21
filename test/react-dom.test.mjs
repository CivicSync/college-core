import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { Window } from 'happy-dom';

const page = new Window({ url: 'https://college.example/' });
for (const name of ['window', 'document', 'HTMLElement', 'HTMLIFrameElement', 'Node', 'PopStateEvent']) globalThis[name] = name === 'window' ? page : page[name];
globalThis.navigator ??= page.navigator; // Node 20 has none
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { act, createElement: h } = await import('react');
const { createRoot } = await import('react-dom/client');
const ui = await import('../dist/react/index.js');

const id = (n) => n.toString(16).padStart(24, '0');
const institute = id(1), landing = id(2), library = id(3);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

let root;
/** Replaces the college server. `routes[path]` returns the response body, or a Response. */
function serve(routes) {
  const calls = [];
  const all = {
    '/ins/sub/domain/by/host': () => ({ all_domain: { link_up: institute } }),
    [`/ins/${institute}/dash`]: () => ({ institute: { _id: institute, library: [library] } }),
    [`/landing/${institute}/one/web/profile`]: () => ({ one_ins: { _id: institute, landing_control: { _id: landing } } }),
    ...routes,
  };
  globalThis.fetch = async (input) => {
    const url = new URL(input);
    const path = url.pathname.replace('/api/v3/public', '');
    calls.push(path);
    const answer = await all[path]?.(url.searchParams);
    return answer instanceof Response ? answer : answer ? json({ access: true, ...answer }) : json({ access: false, message: `No route ${path}` }, 404);
  };
  return { count: (path) => calls.filter((call) => call === path).length };
}
const settle = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
async function render(element, { ui: uiConfig, ...provider } = {}) {
  if (!root) {
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  }
  await act(() => root.render(h(ui.CollegeUIProvider, uiConfig, h(ui.CollegeProvider, { host: 'college.example', apiBaseUrl: 'https://api.example', assetBaseUrl: 'https://cdn.example', ...provider }, element))));
  await settle();
}
const text = () => document.body.textContent;
const button = (label) => [...document.querySelectorAll('button')].find((node) => node.textContent.trim().startsWith(label));
const click = async (label) => { await act(() => button(label).click()); await settle(); };
async function type(selector, value) {
  const input = document.querySelector(selector);
  // React listens to the native setter, not to an assignment on its own tracked property.
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
  await act(() => input.dispatchEvent(new page.Event('input', { bubbles: true })));
}
const at = (search, explorePath = '/explore') => ({ explorePath, useNavigation: () => ({ pathname: explorePath, searchParams: new URLSearchParams(search), push() {} }) });

afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

const noticesPath = `/ins/${institute}/announcemnt/query`;
const notice = (n) => ({ _id: id(100 + n), insAnnTitle: `Notice ${n}.` });

test('returning to a section reuses its data; retry and cacheMs={0} read it again', async () => {
  const server = serve({ [noticesPath]: () => ({ announcement: [notice(1)] }) });
  let refetch;
  const Notices = () => { const query = ui.useWebsitePage('notices'); refetch = query.refetch; return h('p', null, query.data?.items[0].title); };
  await render(h(Notices));
  await render(null);
  await render(h(Notices));
  assert.match(text(), /Notice 1\./);
  assert.equal(server.count(noticesPath), 1);
  await act(() => refetch());
  await settle();
  assert.equal(server.count(noticesPath), 2);

  await act(() => root.unmount());
  root = undefined;
  for (const element of [h(Notices), null, h(Notices)]) await render(element, { cacheMs: 0 });
  assert.equal(server.count(noticesPath), 4);
});

test('LiveModule keeps loaded pages when the next one fails, and retries it', async () => {
  let down = true;
  serve({ [noticesPath]: (query) => query.get('page') === '1' ? { announcement: [notice(1), notice(2)] }
    : down ? json({ access: false, message: 'Server is busy' }, 503) : { announcement: [notice(2), notice(3)] } });
  await render(h(ui.LiveModule, { module: 'notices', params: { limit: 2 }, paginate: true }));
  await click('Load more');
  assert.match(text(), /Notice 1\..*Notice 2\..*Server is busy/s);
  assert.match(document.querySelector('h2').textContent, /Notices and circulars/);
  down = false;
  await click('Try again');
  // Notice 2 moved to the second page while paging and must appear once.
  assert.deepEqual(text().match(/Notice \d\./g).filter((v, i, all) => all.indexOf(v) === i), ['Notice 1.', 'Notice 2.', 'Notice 3.']);
  assert.equal([...document.querySelectorAll('h3')].length, 3);
});

test('LiveModule starts again when its module or filter changes', async () => {
  serve({
    [noticesPath]: () => ({ announcement: [notice(1)] }),
    [`/site/all/activity/query`]: (query) => ({ all_act: [{ _id: id(200 + Number(query.get('page'))), activity_name: `Activity p${query.get('page')}` }] }),
  });
  await render(h(ui.LiveModule, { module: 'activities', params: { limit: 1 }, paginate: true }));
  await click('Load more');
  assert.match(text(), /Activity p1.*Activity p2/s);
  await render(h(ui.LiveModule, { module: 'notices', params: { limit: 1 }, paginate: true }));
  assert.match(text(), /Notice 1\./);
  assert.doesNotMatch(text(), /Activity/);
});

const staffPath = `/staff/${institute}/approve-staff/detail/list`;
const people = Array.from({ length: 15 }, (_, i) => ({ _id: id(300 + i), staffFirstName: i === 14 ? 'Zoya' : `Asha${i}`, staffLastName: 'Rao', teaching_type: 'Teaching' }));

test('FacultyDirectory downloads the staff list once while filtering and paging', async () => {
  const server = serve({ [staffPath]: () => ({ staffIns: people }) });
  await render(h(ui.FacultyDirectory));
  assert.match(text(), /Showing 12 of 15 teaching staff/);
  await act(() => button('Show more').click());
  assert.match(text(), /Asha0 Rao/, 'the list stays visible while more loads');
  await settle();
  assert.match(text(), /Showing 15 of 15/);
  for (const value of ['z', 'zo', 'zoy', 'zoya']) await type('#staff-search', value);
  await settle(300);
  assert.match(text(), /Showing 1 of 1 teaching staff matching “zoya”/);
  assert.equal(server.count(staffPath), 1);
});

test('a staff category link works from within the staff directory', async () => {
  serve({ [staffPath]: () => ({ staffIns: [...people, { _id: id(400), staffFirstName: 'Office', staffLastName: 'Clerk', teaching_type: 'Non-Teaching' }] }) });
  const pressed = () => document.querySelector('[aria-pressed="true"]').textContent;
  let search = 'module=faculty';
  const config = { useNavigation: () => ({ pathname: '/explore', searchParams: new URLSearchParams(search), push() {} }) };
  await render(h(ui.ExploreView), { ui: config });
  assert.equal(pressed(), 'Teaching');
  search = 'module=faculty&category=non-teaching';
  await render(h(ui.ExploreView), { ui: { ...config } });
  assert.equal(pressed(), 'Non-teaching');
  assert.match(text(), /Office Clerk/);
});

test('LibrarySearch reaches every matching book', async () => {
  const books = Array.from({ length: 14 }, (_, i) => ({ _id: id(500 + i), bookName: `Book ${i + 1}.` }));
  serve({ [`/library/site/opac/book/${library}/list/query`]: (query) => ({ books: books.slice(0, Number(query.get('limit'))) }) });
  await render(h(ui.LibrarySearch));
  await type('#opac-q', 'physics');
  await click('Search');
  assert.doesNotMatch(text(), /Book 13\./);
  await click('Show more books');
  assert.match(text(), /Book 14\./);
  assert.equal(Boolean(button('Show more books')), false);
});

test('notice rows load their attachments under a custom explore path', async () => {
  serve({
    [noticesPath]: () => ({ announcement: [notice(1)] }),
    [`/ins/one/announcement/${id(101)}`]: () => ({ announcement: { ...notice(1), announcementDocument: [{ documentKey: 'exam.pdf', documentName: 'Exam' }] } }),
  });
  await render(h(ui.ExploreView), { ui: at('module=notices', '/records') });
  assert.ok(button('Preview'));
  assert.ok(document.querySelector(`a[href="/records?module=announcement&id=${id(101)}"]`));
});

test('an event page labels its date neutrally and links to the event website only', async () => {
  serve({ [`/event/process/one/event/${id(600)}`]: () => ({ one_event: { _id: id(600), event_name: 'Convocation', event_date: '2027-01-12', link: 'https://events.example/explore' } }) });
  await render(h(ui.ExploreView), { ui: at(`module=event&id=${id(600)}`) });
  assert.match(text(), /12 January 2027/);
  assert.doesNotMatch(text(), /Published/);
  assert.ok(document.querySelector('a[href="https://events.example/explore"]'));
});

test('the document viewer embeds only the college’s own files', async () => {
  serve({});
  await render(h(ui.DocumentViewer, { file: 'reports/naac.pdf' }));
  assert.ok(document.querySelector('object[data^="https://cdn.example/reports/naac.pdf"]'));
  await render(h(ui.DocumentViewer, { file: 'https://evil.example/fake-notice.pdf' }));
  assert.equal(document.querySelectorAll('object').length, 0);
  assert.match(text(), /on another website, evil\.example/);
});
