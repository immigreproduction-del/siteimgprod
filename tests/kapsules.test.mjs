import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestGet } from "../functions/api/community.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec("CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, avatar_url TEXT, created_at TEXT);");
const db = { prepare(sql) {
  const bound = (...values) => ({
    async all() { return { results: sqlite.prepare(sql).all(...values) }; },
    async first() { return sqlite.prepare(sql).get(...values) || null; },
    async run() { const info = sqlite.prepare(sql).run(...values); return { meta: { changes: info.changes } }; },
  });
  return { bind: bound, ...bound() };
} };
const get = (query) => onRequestGet({ request: new Request(`https://example.com/api/community?${query}`), env: { IMMIGRE_DB: db } });

sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("alice", "alice", "Alice", `data:image/png;base64,${Buffer.from("a".repeat(300)).toString("base64")}`, "2026-01-01T00:00:00Z");
sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("bob", "bob", "", "https://res.cloudinary.com/demo/bob.jpg", "2026-01-01T00:00:00Z");

// The first read creates the table and answers with an empty, briefly cacheable list.
let response = await get("view=kapsules");
assert.equal(response.status, 200);
assert.match(response.headers.get("Cache-Control"), /max-age=30/);
assert.deepEqual((await response.json()).kapsules, []);

const hour = 3600_000, now = Date.now();
const iso = (offset) => new Date(now + offset).toISOString();
const insert = sqlite.prepare("INSERT INTO community_kapsules (id, user_id, media_url, media_type, caption, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
insert.run("a1", "alice", "https://res.cloudinary.com/demo/a1.jpg", "image", "Matin", iso(-5 * hour), iso(19 * hour));
insert.run("b1", "bob", "https://res.cloudinary.com/demo/b1.mp4", "video", "", iso(-2 * hour), iso(22 * hour));
insert.run("a2", "alice", "https://res.cloudinary.com/demo/a2.webm", "voice", "", iso(-1 * hour), iso(23 * hour));
insert.run("old", "bob", "https://res.cloudinary.com/demo/old.jpg", "image", "", iso(-30 * hour), iso(-6 * hour));

const { kapsules } = await (await get("view=kapsules")).json();
assert.deepEqual(kapsules.map((group) => group.userId), ["alice", "bob"], "Members ordered by their latest Kapsule");
assert.deepEqual(kapsules[0].items.map((item) => item.id), ["a1", "a2"], "A member's Kapsules play in chronological order");
assert.deepEqual(kapsules[1].items.map((item) => item.id), ["b1"], "Expired Kapsules are never returned");
assert.equal(kapsules[1].displayName, "bob");
assert.ok(kapsules[0].avatarUrl.startsWith("/api/community?view=avatar&user=alice"), "Inline avatars are linked, never embedded");
assert.ok(!JSON.stringify(kapsules).includes("base64"));

console.log("Kapsules: 24 h, grouped by member, avatars linked.");
