const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/script.js'), 'utf8');
async function main() {
  const pending = [], requests = [], events = [], history = [];
  const context = vm.createContext({
    communityUser: { id: 'alice' }, verifiedListenSessions: new Map(),
    getTrackSourceUrl: track => track.srcUrl,
    communityApi(body) {
      requests.push(body);
      if (body.action === 'listen-start') return new Promise(resolve => pending.push(resolve));
      return Promise.resolve({ eligible: true, kafpointsAwarded: 0 });
    }, recordTrackListen: track => history.push(track.id),
    window: { dispatchEvent: event => events.push(event.type) }, CustomEvent: class { constructor(type) { this.type = type; } },
  });
  vm.runInContext(source.slice(source.indexOf('function resetVerifiedListenSession('), source.indexOf('function setPage(')), context);
  const a = { id: 'old-web-id', srcUrl: 'https://soundcloud.com/example/song' }, b = { id: 'next-track', srcUrl: 'https://soundcloud.com/example/next' };
  const start = context.startVerifiedListenSession('player', a);
  const progress = context.syncVerifiedListenSession('player', a, 12, 20);
  assert.equal(requests.length, 1, 'Progress waits for the existing start request');
  pending.shift()({ sessionId: 'session-a' }); await Promise.all([start, progress]);
  assert.equal(requests[1].sessionId, 'session-a', 'Never send an undefined session identifier');
  assert.equal(requests[0].srcUrl, a.srcUrl); assert.deepEqual(history, [a.id]);
  assert.ok(events.includes('immigre:activity-refresh'));
  context.resetVerifiedListenSession('player');
  const old = context.startVerifiedListenSession('player', a);
  const next = context.startVerifiedListenSession('player', b);
  pending.shift()({ sessionId: 'late-a' }); assert.equal(await old, null);
  pending.shift()({ sessionId: 'current-b' }); await next;
  assert.equal(context.verifiedListenSessions.get('player').id, 'current-b', 'A late previous response cannot replace the current song');
  context.resetVerifiedListenSession('player');
  const switchingAccount = context.startVerifiedListenSession('player', a);
  context.communityUser = { id: 'bob' };
  pending.shift()({ sessionId: 'alice-only' }); assert.equal(await switchingAccount, null);
  console.log('Web listening: pending sessions, canonical metadata, stale responses, account isolation and activity refresh passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
