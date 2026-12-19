import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { sha256 } from '../functions/api/_security.js';
import { ensureKafpointsSchema, awardKafpoints, kafpointsDashboard, startKafmillionRun, claimWeeklyChallenge } from '../functions/api/_kafpoints.js';
import { ensureCommunitySuiteSchema, onRequestPost as suitePost } from '../functions/api/community-suite.js';
import { createGameSession, answerGame, gameSession, millionResult, millionQuestions } from '../functions/api/_game-sessions.js';
import { onRequestPost as pointsPost } from '../functions/api/kafpoints.js';
import { listeningProgressDecision, onRequestGet as communityGet, onRequestPost as communityPost } from '../functions/api/community.js';

const sql = new DatabaseSync(':memory:');
const queries = [];
let failDeletion = false;
const db = {
  prepare(query) {
    const statement = (bindings = []) => ({
      query, bindings,
      bind: (...values) => statement(values),
      async run() { queries.push(query); return { meta: { changes: sql.prepare(query).run(...bindings).changes } }; },
      async first() { queries.push(query); return sql.prepare(query).get(...bindings) || null; },
      async all() { queries.push(query); return { results: sql.prepare(query).all(...bindings) }; },
    });
    return statement();
  },
  async batch(statements) {
    sql.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) {
        if (failDeletion && /DELETE FROM community_users/.test(statement.query)) throw new Error('Injected database failure');
        results.push(await statement.run());
      }
      sql.exec('COMMIT'); return results;
    } catch (error) { sql.exec('ROLLBACK'); throw error; }
  },
};
for (const file of ['community-schema.sql', 'community-social-feed.sql', 'community-social-upgrade.sql', 'community-social-v2.sql', 'community-notifications.sql', 'community-wrapped-upgrade.sql']) {
  for (const statement of fs.readFileSync(new URL('../db/' + file, import.meta.url), 'utf8').split(';')) {
    if (!statement.trim()) continue;
    try { sql.exec(statement); } catch (error) { if (!/duplicate column/.test(error.message)) throw error; }
  }
}
const now = new Date().toISOString();
for (const id of ['alice', 'bob']) {
  sql.prepare('INSERT INTO community_users (id,username,username_key,password_hash,created_at) VALUES (?,?,?,?,?)').run(id, id, id, 'hash', now);
  sql.prepare('INSERT INTO community_sessions VALUES (?,?,?)').run(await sha256(id + '-token'), id, Date.now() + 86400000);
}
await ensureKafpointsSchema(db);
await ensureCommunitySuiteSchema(db);
const env = { IMMIGRE_DB: db, ASSETS: { fetch: async () => new Response(fs.readFileSync(new URL('../public/assets/data/kafmillion-questions-fr.json', import.meta.url))) } };
const context = (endpoint, body, user = 'alice') => ({ env, request: new Request('https://example.com/api/' + endpoint, {
  method: body ? 'POST' : 'GET', headers: { Cookie: `immigre_session=${user}-token`, Origin: 'https://example.com', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
}) });
const age = (id) => sql.prepare('UPDATE community_game_sessions SET updated_at=? WHERE id=?').run(new Date(Date.now() - 1000).toISOString(), id);
const questions = Array.from({ length: 15 }, (_, id) => ({ id, correct: 0 }));
const bank = await millionQuestions(env, context('kafpoints').request);
assert.equal(bank.length, 15);
assert.equal(new Set(bank.map(q => q.question)).size, 15);

// Invented client scores cannot replace the server's recorded answers.
const started = await startKafmillionRun(db, { userId: 'alice', limit: 3 });
await createGameSession(db, 'alice', 'million', questions, started.runId);
let response = await pointsPost(context('kafpoints', { action: 'claim-kafmillion-result', runId: started.runId, gain: 1000, correctAnswers: 15, outcome: 'victory' }));
assert.equal(response.status, 200);
assert.equal(sql.prepare('SELECT gain FROM community_kafmillion_runs WHERE run_id=?').get(started.runId).gain, 0);
const session = await createGameSession(db, 'alice', 'million', questions);
age(session.runId);
await assert.rejects(answerGame(db, 'bob', 'million', { runId: session.runId, round: 0, answer: 0 }), /introuvable/);
await assert.rejects(answerGame(db, 'alice', 'million', { runId: session.runId, round: 5, answer: 0 }), /séquence/);
await answerGame(db, 'alice', 'million', { runId: session.runId, round: 0, answer: 0 });
await answerGame(db, 'alice', 'million', { runId: session.runId, round: 0, answer: 0 });
await assert.rejects(answerGame(db, 'alice', 'million', { runId: session.runId, round: 0, answer: 1 }), /définitive/);
assert.equal((await gameSession(db, 'alice', session.runId, 'million')).score, 1);
for (let round = 1; round < 6; round++) { age(session.runId); await answerGame(db, 'alice', 'million', { runId: session.runId, round, answer: round === 5 ? 1 : 0 }); }
assert.equal(millionResult(await gameSession(db, 'alice', session.runId, 'million')).gain, 20);

const blind = await createGameSession(db, 'alice', 'blindtest', Array.from({ length: 10 }, (_, id) => ({ id: String(id) })));
for (let round = 0; round < 10; round++) { age(blind.runId); await answerGame(db, 'alice', 'blindtest', { runId: blind.runId, round, answer: round < 3 ? String(round) : '' }); }
response = await suitePost(context('community-suite', { action: 'submit-blindtest-score', runId: blind.runId, score: 10, timeMs: 1 }));
assert.equal(response.status, 200);
await suitePost(context('community-suite', { action: 'submit-blindtest-score', runId: blind.runId, score: 10 }));
const score = sql.prepare('SELECT * FROM community_blindtest_scores WHERE user_id=?').get('alice');
assert.equal(score.best_score, 3); assert.equal(score.games_played, 1); assert.equal(score.total_score, 3);
assert.ok(score.best_time_ms >= 750);
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE action='blindtest-score'").get().n, 1);

// Two parallel requests at 4/5 cannot both take the final reward slot.
for (let i = 0; i < 4; i++) await awardKafpoints(db, { userId: 'bob', action: 'cap-test', referenceKey: String(i), points: 2, maxAwardsPerDay: 5 });
await Promise.all([4, 5].map(i => awardKafpoints(db, { userId: 'bob', action: 'cap-test', referenceKey: String(i), points: 2, maxAwardsPerDay: 5 })));
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE action='cap-test'").get().n, 5);
await awardKafpoints(db, { userId: 'bob', action: 'blindtest-score', referenceKey: 'boosted', points: 4, label: 'Kafblindtest : 4/10' });
sql.prepare("UPDATE community_kafpoints_ledger SET points=8 WHERE reference_key='boosted'").run();
await assert.rejects(claimWeeklyChallenge(db, 'bob', 'blindtest-7'), /pas encore/);
assert.equal(sql.prepare('SELECT total FROM community_kafpoints_totals WHERE user_id=?').get('bob').total, 18);
await kafpointsDashboard(db, 'bob');
const scans = () => queries.filter(q => /SUM\(l.points\)/.test(q)).length;
const firstScans = scans(); await kafpointsDashboard(db, 'bob'); assert.equal(scans(), firstScans, 'Rank cache avoids repeated global scans');
sql.prepare("DELETE FROM community_kafpoints_ledger WHERE reference_key='boosted'").run();
assert.equal(sql.prepare('SELECT total FROM community_kafpoints_totals WHERE user_id=?').get('bob').total, 10);

const listen = { duration_seconds: 120, last_position_seconds: 0, listened_seconds: 0, last_seen_at: new Date(Date.now() - 1000).toISOString() };
assert.equal(listeningProgressDecision(listen, { position: 2, duration: 2 }).status, 400);
assert.ok(listeningProgressDecision(listen, { position: 4, duration: 120 }).listened < 1.2, 'Tolerance must not award unplayed time');

// A web listen using a legacy ID reaches the same feed read by Android/iOS.
await communityGet(context('community?view=session'));
const officialTrack = { id: 'prod-2-shared-song', soundcloudId: '42', title: 'Un titre partagé', srcUrl: 'https://soundcloud.com/immigreproduction2/shared-song', durationMs: 20000 };
env.PRODUCTS_KV = { get: async key => key === 'soundcloud-tracks-cache' ? { schemaVersion: 2, updatedAt: now, tracks: [officialTrack] } : null, put: async () => {} };
sql.prepare('UPDATE community_users SET activity_consent=1').run();
response = await communityPost(context('community', { action: 'listen-start', trackId: 'shared-song', srcUrl: officialTrack.srcUrl, source: 'web-site', title: 'Untrusted title' }));
assert.equal(response.status, 201);
const webListen = await response.json();
assert.equal(sql.prepare('SELECT track_id FROM community_listening_sessions WHERE id=?').get(webListen.sessionId).track_id, officialTrack.id);
sql.prepare('UPDATE community_listening_sessions SET last_seen_at=?,started_at=? WHERE id=?').run(new Date(Date.now()-12000).toISOString(), new Date(Date.now()-12000).toISOString(), webListen.sessionId);
response = await communityPost(context('community', { action: 'listen-progress', sessionId: webListen.sessionId, position: 12, duration: 20 }));
assert.equal((await response.json()).eligible, true);
for (const platform of ['Android', 'iPhone']) {
  const mobileContext = context('community?view=recent-activity', null, 'bob');
  mobileContext.request.headers.set('User-Agent', platform);
  const feed = await (await communityGet(mobileContext)).json();
  const listening = feed.activity.find(entry => entry.type === 'listen' && entry.userId === 'alice');
  assert.equal(listening.trackId, officialTrack.id); assert.equal(listening.trackTitle, officialTrack.title); assert.equal(listening.source, 'web-site');
}
await Promise.all([1,2].map(() => communityPost(context('community', { action: 'listen-progress', sessionId: webListen.sessionId, position: 12, duration: 20 }))));
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM community_listening_events WHERE track_id=?').get(officialTrack.id).n, 1);
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE user_id='alice' AND action='track-listen'").get().n, 1);
// Independent web/mobile sessions completing together must create one activity.
sql.prepare('DELETE FROM community_listening_events WHERE user_id=? AND track_id=?').run('alice', officialTrack.id);
const concurrentListens = await Promise.all(['web-site', 'ios-native'].map(async source => {
  const result = await communityPost(context('community', { action: 'listen-start', trackId: officialTrack.id, source }));
  return (await result.json()).sessionId;
}));
for (const id of concurrentListens) sql.prepare('UPDATE community_listening_sessions SET last_seen_at=? WHERE id=?').run(new Date(Date.now()-12000).toISOString(), id);
await Promise.all(concurrentListens.map(sessionId => communityPost(context('community', { action: 'listen-progress', sessionId, position: 12, duration: 20 }))));
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM community_listening_events WHERE user_id=? AND track_id=?').get('alice', officialTrack.id).n, 1);
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE user_id='alice' AND action='track-listen'").get().n, 1, 'Cross-platform sessions cannot duplicate rewards');
response = await communityPost(context('community', { action: 'listen-start', trackId: officialTrack.id, source: 'ios-native' }, 'bob'));
const skippedListen = await response.json();
sql.prepare('UPDATE community_listening_sessions SET last_seen_at=? WHERE id=?').run(new Date(Date.now()-1000).toISOString(), skippedListen.sessionId);
response = await communityPost(context('community', { action: 'listen-progress', sessionId: skippedListen.sessionId, position: 12, duration: 20 }, 'bob'));
assert.equal((await response.json()).invalidated, true);
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM community_listening_events WHERE user_id='bob'").get().n, 0);
sql.prepare("UPDATE community_users SET activity_consent=0 WHERE id='alice'").run();
const privateFeed = await (await communityGet(context('community?view=recent-activity', null, 'bob'))).json();
assert.ok(!privateFeed.activity.some(entry => entry.type === 'listen' && entry.userId === 'alice'), 'Hidden activity stays private across platforms');
delete env.PRODUCTS_KV;

// Author filtering precedes the feed limit, and profile pagination does not repeat rows.
const addPost = sql.prepare('INSERT INTO community_posts (id,user_id,body,created_at,updated_at) VALUES (?,?,?,?,?)');
for (let i = 0; i < 81; i++) addPost.run('a' + String(i).padStart(3, '0'), 'alice', 'old', '2026-01-01T00:00:00Z', now);
for (let i = 0; i < 100; i++) addPost.run('b' + i, 'bob', 'recent', now, now);
let profile = await (await communityGet(context('community?view=profile&userId=alice'))).json();
assert.equal(profile.posts.length, 80); assert.ok(profile.nextCursor);
const page = await (await communityGet(context('community?view=profile&userId=alice&before=' + encodeURIComponent(profile.nextCursor)))).json();
assert.equal(page.posts.length, 1); assert.ok(!profile.posts.some(p => p.id === page.posts[0].id));
const addComment = sql.prepare('INSERT INTO community_post_comments (id,post_id,user_id,body,created_at) VALUES (?,?,?,?,?)');
for (let i = 0; i < 501; i++) addComment.run('c' + i, 'b0', 'bob', 'comment', new Date(Date.now() - 501000 + i * 1000).toISOString());
const detail = await (await communityGet(context('community?view=social-post&postId=b0'))).json();
assert.equal(detail.post.comments.length, 501);
assert.ok(detail.post.comments.some(c => c.id === 'c500'));

const vocal = { url: 'https://res.cloudinary.com/demo/video/upload/v1/voice.mp3', type: 'voice', publicId: 'voice' };
response = await communityPost(context('community', { action: 'create-post', media: [vocal] }));
assert.equal(response.status, 201);
const voicePost = sql.prepare("SELECT id,media_type FROM community_posts WHERE media_public_id='voice'").get();
assert.equal(voicePost.media_type, 'voice');
const restored = await (await communityGet(context('community?view=social-post&postId=' + voicePost.id))).json();
assert.equal(restored.post.media[0].type, 'voice'); assert.equal(restored.post.media[0].url, vocal.url);

// A vocal-only comment and a nested vocal reply survive the real API/SQLite round trip.
response = await communityPost(context('community', { action: 'add-post-comment', postId: voicePost.id, media: vocal }));
assert.equal(response.status, 200);
const voiceComment = sql.prepare("SELECT id,media_type,body FROM community_post_comments WHERE post_id=? AND media_public_id='voice'").get(voicePost.id);
assert.equal(voiceComment.media_type, 'voice'); assert.equal(voiceComment.body, '');
response = await communityPost(context('community', { action: 'add-post-comment', postId: voicePost.id, parentCommentId: voiceComment.id, media: { ...vocal, publicId: 'voice-reply' } }));
assert.equal(response.status, 200);
const vocalThread = await (await communityGet(context('community?view=social-post&postId=' + voicePost.id))).json();
const reply = vocalThread.post.comments.find(comment => comment.mediaPublicId === 'voice-reply');
assert.equal(reply.parentId, voiceComment.id); assert.equal(reply.mediaType, 'voice'); assert.equal(reply.mediaUrl, vocal.url);
response = await communityPost(context('community', { action: 'add-post-comment', postId: voicePost.id, parentCommentId: 'c500', media: vocal }));
assert.equal(response.status, 404, 'A vocal reply cannot target a comment belonging to another post');

// Logging out on one phone leaves the second session and other push targets intact.
const logoutDevice = { action: 'logout', endpoint: 'https://push.test/first', fcmToken: 'phone-one' };
for (const name of ['mobile', 'tablet']) {
  sql.prepare('INSERT INTO community_sessions VALUES (?,?,?)').run(await sha256(name + '-token'), 'alice', Date.now() + 86400000);
}
await communityPost(context('community', logoutDevice, 'no-session'));
for (const [id, owner, token] of [['first', 'alice', 'phone-one'], ['second', 'alice', 'phone-two'], ['third', 'bob', 'phone-three']]) {
  sql.prepare('INSERT INTO community_fcm_tokens (id,user_id,token,created_at,updated_at) VALUES (?,?,?,?,?)').run(id, owner, token, now, now);
  sql.prepare('INSERT INTO community_push_subscriptions (id,user_id,endpoint,p256dh,auth,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(id, owner, 'https://push.test/' + id, 'test', 'test', now, now);
}
response = await communityPost(context('community', logoutDevice, 'mobile'));
assert.equal(response.status, 200);
assert.match(response.headers.get('Set-Cookie'), /Max-Age=0/);
assert.equal(sql.prepare('SELECT user_id FROM community_sessions WHERE token_hash=?').get(await sha256('mobile-token')), undefined);
assert.equal(sql.prepare('SELECT user_id FROM community_sessions WHERE token_hash=?').get(await sha256('tablet-token')).user_id, 'alice');
await communityPost(context('community', { action: 'logout', endpoint: 'https://push.test/third', fcmToken: 'phone-three' }, 'tablet'));
for (const table of ['community_fcm_tokens','community_push_subscriptions']) {
  assert.deepEqual(sql.prepare('SELECT id FROM ' + table + ' ORDER BY id').all().map(row => row.id), ['second','third']);
}

// Fail the final statement: all previously deleted personal rows must roll back.
failDeletion = true;
await assert.rejects(communityPost(context('community', { action: 'delete-account' })), /Injected/);
assert.ok(sql.prepare('SELECT id FROM community_users WHERE id=?').get('alice'));
assert.ok(sql.prepare('SELECT id FROM community_game_sessions WHERE user_id=?').get('alice'));
failDeletion = false;
response = await communityPost(context('community', { action: 'delete-account' }));
assert.equal(response.status, 200);
for (const table of ['community_game_sessions', 'community_kafmillion_runs', 'community_kafmillion_daily_reward_limits', 'community_kafpoints_ledger', 'community_kafpoints_totals']) {
  assert.equal(sql.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id=?`).get('alice').n, 0, table);
}
assert.ok(sql.prepare('SELECT id FROM community_users WHERE id=?').get('bob'));
sql.close();
console.log('Real SQLite: authoritative games, idempotency, atomic caps, x2 thresholds, totals, rank cache, listening time, profiles, comments and transactional deletion passed.');
