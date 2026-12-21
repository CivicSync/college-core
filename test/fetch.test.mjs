import assert from 'node:assert/strict';
import test from 'node:test';
import { createCachedFetch, createCollegeClient, createDedupedFetch } from '../dist/index.js';

const URL_A = 'https://a.example/x';
const json = (body, init) => new Response(JSON.stringify(body), init);
/** A server that answers after `ms` and honours the signal it is given. */
const slowServer = (ms = 20) => {
  const state = { calls: 0, aborted: 0 };
  const fetch = (_input, init) => {
    state.calls += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(json({ access: true, items: [state.calls] })), ms);
      init?.signal?.addEventListener('abort', () => { state.aborted += 1; clearTimeout(timer); reject(init.signal.reason); });
    });
  };
  return { state, fetch };
};

test('one cancelled caller does not fail the others sharing its request', async () => {
  const { state, fetch } = slowServer();
  const shared = createDedupedFetch(fetch);
  const first = new AbortController();
  const second = new AbortController();
  const a = shared(URL_A, { signal: first.signal });
  const b = shared(URL_A, { signal: second.signal });
  first.abort(new Error('left the page'));
  await assert.rejects(a, /left the page/);
  assert.deepEqual(await (await b).json(), { access: true, items: [1] });
  assert.deepEqual(state, { calls: 1, aborted: 0 });
});

test('the shared request is aborted once every caller has given up, and the next read starts again', async () => {
  const { state, fetch } = slowServer();
  const shared = createDedupedFetch(fetch);
  const controllers = [new AbortController(), new AbortController()];
  const reads = controllers.map(({ signal }) => shared(URL_A, { signal }));
  controllers.forEach((controller) => controller.abort());
  for (const read of reads) await assert.rejects(read, { name: 'AbortError' });
  assert.deepEqual(state, { calls: 1, aborted: 1 });
  await shared(URL_A);
  assert.equal(state.calls, 2);
  await assert.rejects(shared(URL_A, { signal: controllers[0].signal }), { name: 'AbortError' });
  assert.equal(state.calls, 2);
});

test('a client timeout is isolated from another client sharing the request', async () => {
  const { fetch } = slowServer(60);
  const shared = createDedupedFetch(fetch);
  const read = (timeoutMs) => createCollegeClient({ baseUrl: 'https://a.example', fetch: shared, timeoutMs }).institutes.byHost('college.example');
  const [impatient, patient] = await Promise.allSettled([read(10), read(5_000)]);
  assert.equal(impatient.reason.kind, 'timeout');
  // The shared answer arrived: only its data key is wrong for this endpoint.
  assert.equal(patient.reason.kind, 'response');
});

test('mutations given as Request objects are never shared', async () => {
  const { state, fetch } = slowServer(5);
  const shared = createDedupedFetch(fetch);
  await Promise.all([1, 2].map(() => shared(new Request(URL_A, { method: 'POST' }))));
  assert.equal(state.calls, 2);
});

test('createCachedFetch reuses successful reads until they expire or are cleared', async () => {
  let calls = 0;
  const cached = createCachedFetch(async () => json({ access: true, items: [++calls] }), { ttlMs: 30 });
  const read = async () => (await (await cached(URL_A)).json()).items[0];
  assert.deepEqual([await read(), await read()], [1, 1]);
  await cached('https://a.example/other');
  assert.equal(calls, 2);
  cached.clear();
  assert.equal(await read(), 3);
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(await read(), 4);
});

test('createCachedFetch never stores failures or answers without data', async () => {
  const answers = [
    () => json({ access: true, items: [] }, { status: 503 }),
    () => json({ access: false, message: 'Server is busy', items: [] }),
    () => json({ access: true, message: 'You fetch api with proper knownledge' }),
    () => new Response('<html>upstream error</html>'),
  ];
  for (const answer of answers) {
    let calls = 0;
    const cached = createCachedFetch(async () => { calls += 1; return answer(); });
    await cached(URL_A); await cached(URL_A);
    assert.equal(calls, 2);
  }
});

test('a mutation clears the cache, including reads that were already on their way', async () => {
  let calls = 0;
  let release;
  const cached = createCachedFetch(async (_input, init) => {
    if (init?.method === 'PATCH') return json({ access: true });
    calls += 1;
    if (calls === 1) await new Promise((resolve) => { release = resolve; });
    return json({ access: true, count: calls });
  });
  const early = cached(URL_A);
  await cached(URL_A, { method: 'PATCH' });
  release();
  await early;
  assert.equal((await (await cached(URL_A)).json()).count, 2);
  assert.equal((await (await cached(URL_A)).json()).count, 2);
});

test('createCachedFetch drops the oldest entries beyond its limit', async () => {
  let calls = 0;
  const cached = createCachedFetch(async () => json({ access: true, items: [++calls] }), { maxEntries: 2 });
  for (const path of ['1', '2', '3', '3', '2']) await cached(`https://a.example/${path}`);
  assert.equal(calls, 3);
  await cached('https://a.example/1');
  assert.equal(calls, 4);
});
