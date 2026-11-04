const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/game-results.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
async function run() {
  const values = new Map();
  let userId = 'alice', offline = false, hold = null;
  const submitted = [];
  const context = {
    window: { addEventListener() {}, dispatchEvent() {} },
    document: { addEventListener() {} }, AbortSignal, CustomEvent: class {},
    localStorage: { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) },
    fetch: async (url, options) => {
      if (url.includes('view=session')) {
        const captured = userId;
        if (hold) await hold;
        return { ok: true, json: async () => ({ user: { id: captured } }) };
      }
      if (offline) throw new Error('Network unavailable');
      const body = JSON.parse(options.body);
      assert.equal(body.action, 'submit-blindtest-score');
      assert.equal('score' in body, false, 'Only the server-issued run ID is submitted');
      submitted.push({ userId, runId: body.runId });
      return { ok: true, json: async () => ({ ok: true, reward: { awarded: 3 } }) };
    },
  };
  vm.runInNewContext(source, context); await settle();
  offline = true;
  await assert.rejects(context.window.ImmigreGameResults.submitBlind('run-1', 'alice'), /Network/);
  assert.deepEqual(JSON.parse(values.get('immigre-blindtest-pending-alice')), ['run-1']);
  userId = 'bob'; offline = false;
  await context.window.ImmigreGameResults.submitBlind('run-2', 'bob');
  assert.deepEqual(submitted, [{ userId: 'bob', runId: 'run-2' }]);
  userId = 'alice';
  await context.window.ImmigreGameResults.submitBlind('run-1', 'alice');
  assert.deepEqual(JSON.parse(values.get('immigre-blindtest-pending-alice')), []);
  // Reload with a pending auto-flush; enqueue another result while that flush is running.
  values.set('immigre-blindtest-pending-alice', '[]');
  let release; hold = new Promise(resolve => { release = resolve; });
  vm.runInNewContext(source, context);
  const pending = context.window.ImmigreGameResults.submitBlind('run-3', 'alice');
  release(); hold = null;
  assert.ok((await pending).ok);
  assert.deepEqual(JSON.parse(values.get('immigre-blindtest-pending-alice')), []);
  console.log('Blindtest results survive network failure, remain account-bound and recover during concurrent flushes.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
