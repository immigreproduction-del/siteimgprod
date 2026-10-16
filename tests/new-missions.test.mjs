import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { dailyMissionCatalog, dailyMissionsForUser, kafDay } from "../functions/api/_kafpoints.js";

// The new daily missions are counted from what the member really did today.
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
  CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, avatar_url TEXT, created_at TEXT);
  CREATE TABLE community_kapsules (id TEXT, user_id TEXT, media_url TEXT, media_type TEXT, media_public_id TEXT, caption TEXT, created_at TEXT, expires_at TEXT);
  CREATE TABLE community_track_moments (id TEXT, track_id TEXT, user_id TEXT, position_ms INTEGER, kind TEXT, body TEXT, created_at TEXT);
  CREATE TABLE community_posts (id TEXT, user_id TEXT, body TEXT, media_url TEXT, media_type TEXT, shared_track_id TEXT, repost_of TEXT, created_at TEXT);
  CREATE TABLE community_post_comments (id TEXT, post_id TEXT, user_id TEXT, body TEXT, media_type TEXT, created_at TEXT);
`);
const db = { prepare(sql) {
  const bound = (...values) => ({
    async all() { return { results: sqlite.prepare(sql).all(...values) }; },
    async first() { return sqlite.prepare(sql).get(...values) || null; },
    async run() { const info = sqlite.prepare(sql).run(...values); return { meta: { changes: info.changes } }; },
  });
  return { bind: bound, ...bound() };
}, async batch(statements) { return Promise.all(statements.map((statement) => statement.run())); } };

const now = new Date().toISOString();
const yesterday = new Date(Date.now() - 2 * 86_400_000).toISOString();
sqlite.prepare("INSERT INTO community_users VALUES ('luigi', 'luigi', 'Luigi', '', ?)").run(now);
sqlite.prepare("INSERT INTO community_kapsules VALUES ('k1', 'luigi', 'u', 'image', '', '', ?, ?)").run(now, now);
sqlite.prepare("INSERT INTO community_track_moments VALUES ('m1', 't', 'luigi', 1000, 'keur', '', ?)").run(now);
sqlite.prepare("INSERT INTO community_posts VALUES ('p1', 'luigi', 'Écoutez #KafNight', '', '', 'track-1', NULL, ?)").run(now);
sqlite.prepare("INSERT INTO community_posts VALUES ('p2', 'luigi', 'Mes photos', '[{\"url\":\"a\",\"type\":\"image\"},{\"url\":\"b\",\"type\":\"voice\"}]', 'gallery', '', NULL, ?)").run(now);
sqlite.prepare("INSERT INTO community_posts VALUES ('old', 'luigi', '#ancien', '', '', 'track-2', NULL, ?)").run(yesterday);
sqlite.prepare("INSERT INTO community_post_comments VALUES ('c1', 'p1', 'luigi', '', 'voice', ?)").run(now);

const ids = ["kapsule", "kafmoment", "share-track", "voice-note", "photo-carousel"];
for (const id of [...ids, "hashtag"]) assert.ok(dailyMissionCatalog().some((mission) => mission.id === id), `${id} is in the catalogue`);

// Force today's selection to the new missions through the admin control row.
await dailyMissionsForUser(db, "luigi").catch(() => {});
sqlite.prepare("INSERT OR REPLACE INTO community_admin_settings (setting_key, value_json, updated_by, updated_at) VALUES ('mission-control', ?, 'test', ?)").run(JSON.stringify({ day: kafDay(), missionIds: ids }), now);
const missions = await dailyMissionsForUser(db, "luigi");
const progress = Object.fromEntries(missions.map((mission) => [mission.id, mission.progress]));
assert.deepEqual(progress, { kapsule: 1, kafmoment: 1, "share-track": 1, "voice-note": 1, "photo-carousel": 1 });
assert.ok(missions.every((mission) => mission.complete));
const bonus = sqlite.prepare("SELECT COUNT(*) AS n, SUM(points) AS total FROM community_kafpoints_ledger WHERE user_id = 'luigi' AND action = 'daily-mission-bonus'").get();
assert.equal(bonus.n, 5, "Each completed new mission pays its bonus once");
assert.equal(bonus.total, 15 + 10 + 15 + 10 + 10);
await dailyMissionsForUser(db, "luigi");
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM community_kafpoints_ledger WHERE action = 'daily-mission-bonus'").get().n, 5, "No double payment");

console.log("New daily missions: Kapsule, Kafmoment, shared track, voice note, carousel and hashtag are counted and paid once.");
