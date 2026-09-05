import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestGet } from "../functions/api/experience.js";
import { buildStamps, seasonConfig, seasonPayload } from "../functions/api/_experience.js";
import { sha256 } from "../functions/api/_security.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
  CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, avatar_url TEXT, created_at TEXT);
  CREATE TABLE community_sessions (token_hash TEXT, user_id TEXT, expires_at INTEGER);
  CREATE TABLE community_kafpoints_ledger (user_id TEXT, action TEXT, points INTEGER, created_at TEXT);
  CREATE TABLE community_kafpoints_inventory (user_id TEXT, acquired_at TEXT);
  CREATE TABLE community_admin_operations (id TEXT, type TEXT, title TEXT, status TEXT, starts_at TEXT, ends_at TEXT, config_json TEXT);
`);
const db = { prepare(sql) { return { bind(...values) { return {
  async all() { return { results: sqlite.prepare(sql).all(...values) }; },
  async first() { return sqlite.prepare(sql).get(...values) || null; },
}; } }; } };
const now = Date.now(), start = new Date(now - 3600000).toISOString(), end = new Date(now + 3600000).toISOString();
sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("alice", "alice", "Alice", "", "2026-01-01T00:00:00Z");
sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("bob", "bob", "Bob", "", "2026-02-01T00:00:00Z");
sqlite.prepare("INSERT INTO community_sessions VALUES (?, ?, ?)").run(await sha256("valid-session"), "alice", now + 3600000);
const add = sqlite.prepare("INSERT INTO community_kafpoints_ledger VALUES (?, ?, ?, ?)");
add.run("alice", "unique-listen", 2, start);
add.run("alice", "social-post", 30, start);
add.run("alice", "social-comment", 5, start); // three actions still mean one participant
add.run("bob", "admin-adjustment", 1000, start); // adjustments do not participate
add.run("bob", "kafmillion-game", 5, end); // end is exclusive
add.run("bob", "unique-listen", 2, new Date(now - 7200000).toISOString());
sqlite.prepare("INSERT INTO community_kafpoints_inventory VALUES (?, ?)").run("alice", start);
const insertSeason = sqlite.prepare("INSERT INTO community_admin_operations VALUES (?, 'kommu_season', ?, ?, ?, ?, ?)");
const config = JSON.stringify({ goal: 2, destination: "music", description: "Un rendez-vous pour découvrir des titres." });
insertSeason.run("current", "La saison test", "active", start, end, config);
insertSeason.run("private", "Paused season", "paused", start, end, config);
insertSeason.run("future", "Next season", "active", end, new Date(now + 7200000).toISOString(), config);
insertSeason.run("broken", "Invalid config", "active", start, end, "null");

const get = (cookie = "", suffix = "") => onRequestGet({ request: new Request(`https://example.com/api/experience${suffix}`, { headers: { Cookie: cookie } }), env: { IMMIGRE_DB: db } });
let response = await get();
assert.equal(response.status, 200);
assert.match(response.headers.get("cache-control"), /private, no-store/);
assert.equal(response.headers.get("vary"), "Cookie");
let data = await response.json();
assert.equal(data.user, null);
assert.deepEqual(data.stamps, []);
assert.equal(data.seasons.length, 2);
assert.equal(data.seasons[0].id, "current");
assert.equal(data.seasons[0].current, 1);
assert.equal(data.seasons[0].participated, false);
assert.equal(data.seasons[1].phase, "scheduled");

data = await (await get("immigre_session=valid-session", "?userId=bob")).json();
assert.equal(data.user.id, "alice", "Request parameters cannot select another member's carnet");
assert.equal(data.seasons[0].participated, true);
assert.equal(data.stamps.filter((stamp) => stamp.earnedAt).length, 4);
assert.equal(data.stamps.find((stamp) => stamp.id === "player").earnedAt, null);
assert.deepEqual(await (await get("immigre_session=invalid-session")).json().then((d) => d.stamps), []);

add.run("bob", "unique-listen", 2, start);
data = await (await get()).json();
assert.equal(data.seasons[0].complete, true);
assert.equal(data.seasons[0].percent, 100);
const before = sqlite.prepare("SELECT SUM(points) AS n FROM community_kafpoints_ledger").get().n;
await get("immigre_session=valid-session"); await get("immigre_session=valid-session");
assert.equal(sqlite.prepare("SELECT SUM(points) AS n FROM community_kafpoints_ledger").get().n, before, "Reading V2 never changes points");

assert.throws(() => seasonConfig({ value: 0, description: "Long description" }));
assert.throws(() => seasonConfig({ value: 2.5, description: "Long description" }));
assert.throws(() => seasonConfig({ value: 25, description: "Long description", destination: "https://evil.test" }));
assert.throws(() => seasonConfig({ value: 25, description: "tiny" }));
assert.equal(seasonConfig({ value: 25, description: "  Les   découvertes de la kommu  " }).description, "Les découvertes de la kommu");
const row = { id: "test", starts_at: start, ends_at: end, config_json: config };
assert.equal(seasonPayload(row, { participants: 50 }, start).phase, "active");
assert.equal(seasonPayload(row, { participants: 50 }, end).phase, "ended");
assert.equal(seasonPayload(row, { participants: 50 }, end).percent, 100);
assert.equal(seasonPayload({ ...row, ends_at: start }, {}), null);
assert.equal(buildStamps({ created_at: "invalid" }, [])[0].earnedAt, null);

sqlite.exec("DROP TABLE community_kafpoints_inventory");
data = await (await get("immigre_session=valid-session")).json();
assert.equal(data.carnetAvailable, false);
assert.deepEqual(data.stamps, []);
sqlite.exec("DROP TABLE community_kafpoints_ledger");
data = await (await get()).json();
assert.equal(data.seasons[0].available, false);
assert.equal((await onRequestGet({ request: new Request("https://example.com"), env: {} })).status, 503);
sqlite.close();
console.log("V2: real SQLite queries, session isolation, season boundaries, distinct participants, missing schemas and read-only rewards verified.");
