const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/social-app-bootstrap.js'), 'utf8');

async function main() {
  const calls = []; let now = 1000; let status = 200;
  const fakeFetch = (url, init = {}) => {
    calls.push([String(url), init.method || 'GET']);
    const body = JSON.stringify({ n: calls.length });
    return Promise.resolve(new Response(body, { status }));
  };
  const html = { classList: { add() {}, remove() {} } };
  const window = { fetch: fakeFetch, matchMedia: () => ({ matches: true }), navigator: { userAgent: '' } };
  const context = vm.createContext({
    window, navigator: window.navigator, document: { documentElement: html }, location: { href: 'https://app.test/social-app/', origin: 'https://app.test' },
    URL, AbortController, DOMException, Map, Promise, String, Date: { now: () => now }, sessionStorage: { getItem: () => '1', setItem() {} }, setTimeout: (callback, ms) => setTimeout(callback, ms).unref(),
  });
  vm.runInContext(source, context);
  const get = (url, init) => window.fetch(url, init).then((response) => response.json());

  const [a, b] = await Promise.all([get('/api/community?view=session'), get('/api/community?view=session')]);
  assert.equal(calls.length, 1, 'Two modules asking for the session at once share one request');
  assert.deepEqual(a, b);
  now += 3000; await get('/api/community?view=session');
  assert.equal(calls.length, 1, 'A read a few seconds later reuses the answer');
  now += 2000; await get('/api/community?view=session');
  assert.equal(calls.length, 2, 'After the sharing window the server is asked again');

  await window.fetch('/api/community', { method: 'POST', body: '{}' });
  await get('/api/community?view=session');
  assert.equal(calls.length, 4, 'A write clears shared reads so nothing stale is shown');

  await get('/api/tracks?refresh=1'); await get('/api/tracks?refresh=1');
  assert.equal(calls.length, 6, 'Explicit refreshes always reach the server');
  await get('https://elsewhere.test/api/x'); await get('/social-app.css');
  assert.equal(calls.length, 8, 'Only same-origin API reads are shared');

  status = 503; await window.fetch('/api/kafpoints'); status = 200; await window.fetch('/api/kafpoints');
  assert.equal(calls.length, 10, 'Errors are never reused');

  const controller = new AbortController(); controller.abort();
  await assert.rejects(window.fetch('/api/experience', { signal: controller.signal }), { name: 'AbortError' });
  const live = new AbortController();
  const kept = get('/api/experience/live', { signal: live.signal });
  const other = new AbortController();
  const cancelled = window.fetch('/api/experience/live', { signal: other.signal });
  other.abort();
  await assert.rejects(cancelled, { name: 'AbortError' });
  assert.equal((await kept).n, 11, 'Cancelling one caller must preserve the shared request');
  console.log('API sharing: concurrent and recent reads shared, writes clear, refresh/errors/other hosts bypass, aborts stay per caller.');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
