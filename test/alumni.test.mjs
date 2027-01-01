import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';
import { Window } from 'happy-dom';

const page = new Window({ url: 'https://college.example/alumni/invite/tok-1/' });
for (const name of ['window', 'document', 'HTMLElement', 'Node', 'DOMParser', 'FormData', 'PopStateEvent']) globalThis[name] = name === 'window' ? page : page[name];
globalThis.navigator ??= page.navigator; // Node 20 has none
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { act, createElement: h } = await import('react');
const { createRoot } = await import('react-dom/client');
const core = await import('../dist/index.js');
const ui = await import('../dist/react/index.js');

const id = (n) => n.toString(16).padStart(24, '0');
const institute = id(1), alid = id(7), dept = id(9);
const API = 'https://api.example/api/v3';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

const formData = (version = 2) => ({
  institute: { _id: institute, name: 'Example College' },
  departments: [{ _id: dept, dName: 'Computer Science' }, { _id: 'bad', dName: 'Ignored' }],
  graduation_year: { min: 1950, max: 2028 },
  fields: {
    required: ['name', 'email', 'graduation_year', 'consent.policy_version'],
    optional: ['phone', 'department', 'course_name', 'current_company', 'designation', 'current_city', 'linkedin_url'],
  },
  policy: { _id: id(8), version, title: 'Alumni privacy policy', content: '<p>x</p>' },
});
const form = core.normalizeAlumniRegistrationForm(formData());
const valid = { name: ' Rahul Sharma ', email: 'rahul@example.com', graduation_year: '2019', consent: true };

/* ── Client ──────────────────────────────────────────────────────────────── */

test('alumni routes: form and registration under /public, policy and invite beside it', async () => {
  const requests = [];
  const client = core.createCollegeClient({ baseUrl: 'https://api.example', fetch: async (url, options) => {
    requests.push({ url: String(url), options });
    return json({ access: true, message: 'ok', form: {}, policy: { version: 2 }, invite: { module_active: true } });
  } });
  const body = { name: 'R', email: 'r@example.com', graduation_year: 2019, consent: { policy_version: 2 } };
  await client.alumni.registrationForm(alid);
  await client.alumni.submitRegistration(alid, body);
  assert.equal((await client.alumni.privacyPolicy(alid)).policy.version, 2);
  assert.equal((await client.alumni.invite(' a b/c ')).invite.module_active, true);
  assert.deepEqual(requests.map((r) => `${r.options.method} ${r.url}`), [
    `GET ${API}/public/alumni/${alid}/register/form/query`,
    `POST ${API}/public/alumni/${alid}/register/query`,
    `GET ${API}/alumni/${alid}/privacy/policy/query`,
    `GET ${API}/alumni/invite/a%20b%2Fc/query`,
  ]);
  assert.deepEqual(JSON.parse(requests[1].options.body), body);
  assert.equal(new Headers(requests[0].options.headers).has('Authorization'), false);
  await assert.rejects(client.alumni.invite('  '), (error) => error.kind === 'input');
  assert.equal(requests.length, 4);
});

test('a refusal keeps the backend message; a rate limit has its own', async () => {
  const failing = (status, body) => core.createCollegeClient({ baseUrl: 'https://api.example', fetch: async () => (typeof body === 'string' ? new Response(body, { status }) : json(body, status)) });
  const closed = await failing(400, { message: 'Alumni registration is not open for this institute.', access: false }).alumni.registrationForm(alid).catch((e) => e);
  assert.equal(core.isAlumniRejection(closed), true);
  assert.equal(core.alumniErrorMessage(closed), 'Alumni registration is not open for this institute.');
  const limited = await failing(429, 'slow down').alumni.invite('t').catch((e) => e);
  assert.equal(core.isAlumniRejection(limited), false);
  assert.equal(core.alumniErrorMessage(limited), core.ALUMNI_RATE_LIMIT_MESSAGE);
  const changed = await failing(400, { message: 'Please accept the privacy policy (version 3) to register.', access: false }).alumni.submitRegistration(alid, {}).catch((e) => e);
  assert.equal(core.requiredAlumniPolicyVersion(changed), 3);
  assert.equal(core.requiredAlumniPolicyVersion(closed), null);
  const down = await failing(503, { message: 'Down', access: false }).alumni.privacyPolicy(alid).catch((e) => e);
  assert.equal(core.isAlumniRejection(down), false);
});

/* ── Rules ───────────────────────────────────────────────────────────────── */

test('the form keeps only well-formed departments', () => {
  assert.deepEqual(form.departments, [{ _id: dept, dName: 'Computer Science' }]);
  assert.equal(core.normalizeAlumniRegistrationForm(null).policy, undefined);
});

test('a valid registration sends only the keys the route accepts', () => {
  const { errors, body } = core.validateAlumniRegistration({ ...valid, department: dept, linkedin_url: 'https://linkedin.com/in/rahul', phone: '  ', current_city: 'Pune' }, form);
  assert.deepEqual(errors, {});
  assert.deepEqual(body, {
    name: 'Rahul Sharma', email: 'rahul@example.com', graduation_year: 2019, consent: { policy_version: 2 },
    department: dept, current_city: 'Pune', linkedin_url: 'https://linkedin.com/in/rahul',
  });
});

test('registration rules match the backend’s', () => {
  const errors = (values) => core.validateAlumniRegistration(values, form).errors;
  assert.equal(errors({ ...valid, name: '' }).name, 'Name is required.');
  assert.equal(errors({ ...valid, name: 'x'.repeat(201) }).name, 'Name can be at most 200 characters.');
  assert.equal(errors({ ...valid, email: 'rahul@' }).email, 'Email is not valid.');
  assert.equal(errors({ ...valid, graduation_year: '19' }).graduation_year, 'Graduation year must be a 4-digit year.');
  assert.equal(errors({ ...valid, graduation_year: '2029' }).graduation_year, 'Graduation year must be between 1950 and 2028.');
  assert.equal(errors({ ...valid, department: id(99) }).department, 'Pick a department from the list.');
  assert.equal(errors({ ...valid, linkedin_url: 'linkedin.com/in/rahul' }).linkedin_url, 'LinkedIn URL must start with http:// or https://');
  assert.equal(errors({ ...valid, current_city: 'x'.repeat(101) }).current_city, 'Current city can be at most 100 characters.');
  assert.equal(errors({ ...valid, consent: false }).consent, 'Please accept the privacy policy (version 2) to register.');
  assert.equal(core.validateAlumniRegistration({ ...valid, consent: false }, form).body, undefined);
});

test('required and optional marks come from the API, and unlisted fields are left out', () => {
  const narrow = { ...form, fields: { required: ['name', 'email', 'graduation_year', 'phone'], optional: ['current_city'] } };
  assert.deepEqual(['phone', 'current_city', 'linkedin_url'].map((field) => core.alumniFieldState(narrow, field)), ['required', 'optional', 'hidden']);
  assert.equal(core.validateAlumniRegistration(valid, narrow).errors.phone, 'Phone is required.');
  const { body } = core.validateAlumniRegistration({ ...valid, phone: '9876543210', linkedin_url: 'https://x.example' }, narrow);
  assert.deepEqual(Object.keys(body).sort(), ['consent', 'email', 'graduation_year', 'name', 'phone']);
});

test('an invite shows one state in the backend’s order, and its token comes from the address', () => {
  assert.equal(core.alumniInviteView({ module_active: false, already_activated: true, expired: true }), 'inactive');
  assert.equal(core.alumniInviteView({ module_active: true, already_activated: true, expired: true }), 'activated');
  assert.equal(core.alumniInviteView({ module_active: true, expired: true }), 'expired');
  assert.equal(core.alumniInviteView({ module_active: true }), 'welcome');
  assert.equal(core.alumniInviteToken('/alumni/invite/', '?token=abc'), 'abc');
  assert.equal(core.alumniInviteToken('/alumni/invite/a%2Fb/', ''), 'a/b');
  assert.equal(core.alumniInviteToken('/alumni/invite/', ''), '');
  assert.equal(core.alumniInviteToken('/elsewhere/abc/', ''), '');
  assert.equal(core.alumniInviteAppLink('https://app.example/i/{token}', 'a/b'), 'https://app.example/i/a%2Fb');
  assert.equal(core.alumniAppHomeLink('https://app.example/i/{token}'), 'https://app.example/');
});

test('policy HTML keeps document markup and drops anything that can run', () => {
  const html = ui.sanitizeHtml('<h1 onclick="x()">Title</h1><script>alert(1)</script><p style="x">Text <a href="javascript:alert(1)">bad</a> <a href="https://example.org/a">ok</a><img src=x onerror=alert(1)></p><iframe src="//evil"></iframe>');
  assert.doesNotMatch(html, /script|onclick|onerror|javascript:|iframe|style=|<img|<h1/i);
  assert.match(html, /<h3>Title<\/h3>/);
  assert.match(html, /<a href="https:\/\/example\.org\/a" target="_blank" rel="noopener noreferrer">ok<\/a>/);
});

/* ── Components ──────────────────────────────────────────────────────────── */

let root;
function serve(routes, { alumni = true } = {}) {
  const calls = [];
  const all = {
    '/public/ins/sub/domain/by/host': () => ({ all_domain: { link_up: institute } }),
    [`/public/ins/${institute}/dash`]: () => ({ institute: { _id: institute, aluminiDepart: alumni ? [alid] : [] } }),
    [`/public/landing/${institute}/one/web/profile`]: () => ({ one_ins: { _id: institute } }),
    ...routes,
  };
  globalThis.fetch = async (input, init) => {
    const path = new URL(input).pathname.replace('/api/v3', '');
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push({ method: init?.method ?? 'GET', path, body });
    const answer = await all[path]?.(body);
    return answer instanceof Response ? answer : answer ? json({ access: true, ...answer }) : json({ access: false, message: `No route ${path}` }, 404);
  };
  return calls;
}
const settle = (ms = 20) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
async function render(element) {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(() => root.render(h(ui.CollegeProvider, { host: 'college.example', apiBaseUrl: 'https://api.example', assetBaseUrl: 'https://cdn.example' }, element)));
  await settle();
}
const text = () => document.body.textContent;
const submit = () => document.querySelector('button[type="submit"]');
async function fill(name, value) {
  const input = document.querySelector(`[name="${name}"]`);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
  await act(() => input.dispatchEvent(new page.Event('input', { bubbles: true })));
}
const tick = async () => { await act(() => document.querySelector('input[type="checkbox"]').click()); };
const send = async () => { await act(() => submit().click()); await settle(); };

afterEach(async () => {
  await act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
});

const formPath = `/public/alumni/${alid}/register/form/query`;
const registerPath = `/public/alumni/${alid}/register/query`;

test('register: hidden without an alumni module, closed when the backend says so', async () => {
  serve({}, { alumni: false });
  await render(h(ui.AlumniRegister));
  assert.equal(text(), '');
  await act(() => root.unmount());
  document.body.innerHTML = '';
  serve({ [formPath]: () => json({ access: false, message: 'Alumni registration is not open for this institute.' }, 400) });
  await render(h(ui.AlumniRegister));
  assert.match(text(), /Registration is closed/);
  assert.match(text(), /Alumni registration is not open for this institute\./);
  assert.equal(submit(), null);
});

test('register: submit waits for consent; a changed policy is shown again; success never signs in', async () => {
  let version = 2;
  const calls = serve({
    [formPath]: () => ({ form: formData(version) }),
    [registerPath]: (body) => {
      if (body.consent.policy_version !== 3) { version = 3; return json({ access: false, message: 'Please accept the privacy policy (version 3) to register.' }, 400); }
      return { message: 'Registration received.' };
    },
  });
  await render(h(ui.AlumniRegister));
  assert.match(text(), /Name \*/);
  assert.match(text(), /Phone \(optional\)/);
  assert.equal(submit().disabled, true);
  await fill('name', 'Rahul Sharma');
  await fill('email', 'rahul@example.com');
  await fill('graduation_year', '2019');
  await fill('linkedin_url', 'linkedin.com/in/rahul');
  await tick();
  assert.equal(submit().disabled, false);
  await send();
  assert.match(text(), /LinkedIn URL must start with http:\/\/ or https:\/\//);
  assert.equal(calls.filter((call) => call.method === 'POST').length, 0);

  await fill('linkedin_url', '');
  await send();
  assert.match(text(), /Please accept the privacy policy \(version 3\) to register\./);
  assert.match(text(), /\(version 3\)\./);
  assert.equal(document.querySelector('[name="name"]').value, 'Rahul Sharma');
  assert.equal(submit().disabled, true);

  await tick();
  await send();
  assert.match(text(), /The institute will verify your details and email you an invite link\./);
  const posts = calls.filter((call) => call.method === 'POST');
  assert.deepEqual(posts.map((post) => post.body.consent.policy_version), [2, 3]);
  assert.deepEqual(Object.keys(posts[1].body).sort(), ['consent', 'email', 'graduation_year', 'name']);
});

test('register: a rate limit asks the visitor to wait', async () => {
  serve({ [formPath]: () => ({ form: formData() }), [registerPath]: () => new Response('slow down', { status: 429 }) });
  await render(h(ui.AlumniRegister));
  await fill('name', 'R'); await fill('email', 'r@example.com'); await fill('graduation_year', '2019');
  await tick();
  await send();
  assert.match(text(), /Too many tries, wait a few seconds\./);
  assert.equal(submit().disabled, false);
});

test('privacy policy: shows version, date, cleaned text and the attachment', async () => {
  serve({ [`/alumni/${alid}/privacy/policy/query`]: () => ({ policy: { version: 2, title: 'Alumni privacy policy', content: '<p>We keep <b>your</b> data safe.</p><script>x</script>', attachment: 'alumni/policy.pdf', published_at: '2026-12-01T06:00:00.000Z' } }) });
  await render(h(ui.AlumniPrivacyPolicy));
  assert.match(text(), /Version 2 · Published 1 December 2026/);
  assert.match(text(), /We keep your data safe\./);
  assert.equal(document.querySelector('script'), null);
  assert.ok(document.querySelector('a[href="https://cdn.example/alumni/policy.pdf"]'));
});

test('privacy policy: the backend’s refusal is shown as it is', async () => {
  serve({ [`/alumni/${alid}/privacy/policy/query`]: () => json({ access: false, message: 'No privacy policy published yet.' }, 400) });
  await render(h(ui.AlumniPrivacyPolicy));
  assert.match(text(), /No privacy policy published yet\./);
});

test('invite: one state per answer, and only the app button carries the token', async () => {
  const invite = { institute_name: 'Example College', masked_name: 'R**** S*****', graduation_year: 2019, department: 'Computer Science', module_active: true };
  const app = { appLinkTemplate: 'https://app.example/invite/{token}' };
  const cases = [
    [() => json({ access: false, message: 'This invite link is not valid.' }, 400), /^This invite link is not valid\.$/],
    [() => json({ message: 'slow down' }, 429), /^Too many tries\. Wait a few seconds and reload\.$/],
    [() => json({ message: 'boom' }, 500), /^We could not check this invite\. Try again\.Retry$/],
    [() => ({ invite: { ...invite, module_active: false } }), /^The alumni portal is not active right now\. Contact the institute\.$/],
    [() => ({ invite: { ...invite, expired: true } }), /^This invite link has expired\. Ask the institute to send a new one\.$/],
  ];
  for (const [answer, expected] of cases) {
    serve({ '/alumni/invite/tok-1/query': answer });
    await render(h(ui.AlumniInvite, app));
    assert.match(text(), expected);
    assert.equal(document.querySelector('a[href^="https://app.example"]'), null);
    await act(() => root.unmount());
    document.body.innerHTML = '';
  }

  // Already active: the app's home, without the token.
  serve({ '/alumni/invite/tok-1/query': () => ({ invite: { ...invite, already_activated: true, expired: true } }) });
  await render(h(ui.AlumniInvite, app));
  assert.match(text(), /^Your alumni profile is already active\.Open Qviple app$/);
  assert.ok(document.querySelector('a[href="https://app.example/"]'));
  assert.doesNotMatch(document.body.innerHTML, /tok-1/);
  await act(() => root.unmount());
  document.body.innerHTML = '';

  const calls = serve({ '/alumni/invite/tok-1/query': () => ({ invite }) });
  await render(h(ui.AlumniInvite, app));
  assert.match(text(), /Example College/);
  assert.match(text(), /Invite for R\*\*\*\* S\*\*\*\*\*/);
  assert.match(text(), /Graduation year: 2019/);
  assert.match(text(), /Department: Computer Science/);
  assert.match(text(), /Create your Qviple account with OTP to activate your alumni profile\./);
  assert.match(text(), /Nothing is activated on this page\./);
  const button = document.querySelector('a[href="https://app.example/invite/tok-1"]');
  assert.ok(button);
  assert.equal(button.getAttribute('target'), null);
  assert.equal(document.body.innerHTML.match(/tok-1/g).length, 1);
  assert.equal(calls.filter((call) => call.path.includes('/alumni/invite/')).length, 1);
  await act(() => root.unmount());
  document.body.innerHTML = '';

  // An existing Qviple user signs in; an empty department and photo leave no gap.
  serve({ '/alumni/invite/tok-1/query': () => ({ invite: { ...invite, has_user: true, department: '' } }) });
  await render(h(ui.AlumniInvite, app));
  assert.match(text(), /Sign in to the Qviple app to activate your alumni profile\./);
  assert.doesNotMatch(text(), /Department/);
  assert.equal(document.querySelector('img'), null);
});
