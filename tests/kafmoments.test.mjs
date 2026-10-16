import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestGet } from "../functions/api/community.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec("CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT, display_name TEXT, avatar_url TEXT, created_at TEXT);");
const statement = (sql, values) => sqlite.prepare(sql);
const db = { prepare(sql) {
  const bound = (...values) => ({
    async all() { return { results: statement(sql).all(...values) }; },
    async first() { return statement(sql).get(...values) || null; },
    async run() { const info = statement(sql).run(...values); return { meta: { changes: info.changes } }; },
  });
  return { bind: bound, ...bound() };
} };
const env = { IMMIGRE_DB: db };
const get = (query) => onRequestGet({ request: new Request(`https://example.com/api/community?${query}`), env });

const avatar = `data:image/png;base64,${Buffer.from("avatar-bytes-for-alice".repeat(30)).toString("base64")}`;
sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("alice", "alice", "Alice", avatar, "2026-01-01T00:00:00Z");
sqlite.prepare("INSERT INTO community_users VALUES (?, ?, ?, ?, ?)").run("bob", "bob", "", "https://res.cloudinary.com/demo/bob.jpg", "2026-01-01T00:00:00Z");

// An unknown track id format is refused before touching D1.
assert.equal((await get("view=track-moments&track=bad%20id")).status, 400);

// The first read creates the table and answers with an empty, cacheable list.
let response = await get("view=track-moments&track=prod-3-namnp");
assert.equal(response.status, 200);
assert.match(response.headers.get("Cache-Control"), /max-age=60/);
assert.deepEqual((await response.json()).moments, []);

const insert = sqlite.prepare("INSERT INTO community_track_moments (id, track_id, user_id, position_ms, kind, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
insert.run("m2", "prod-3-namnp", "bob", 90000, "text", "Le drop !", "2026-10-16T10:00:00Z");
insert.run("m1", "prod-3-namnp", "alice", 12000, "keur", "", "2026-10-16T09:00:00Z");
insert.run("other", "prod-2-other", "alice", 5000, "ouin", "", "2026-10-16T09:00:00Z");

response = await get("view=track-moments&track=prod-3-namnp");
const { moments } = await response.json();
assert.deepEqual(moments.map((moment) => moment.id), ["m1", "m2"], "Moments of this track only, in playback order");
assert.equal(moments[1].displayName, "bob", "Display name falls back to the username");
assert.equal(moments[1].avatarUrl, "https://res.cloudinary.com/demo/bob.jpg", "Hosted avatars are kept as they are");
assert.ok(moments[0].avatarUrl.startsWith("/api/community?view=avatar&user=alice&v="), "Inline avatars are linked, never embedded");
assert.ok(!JSON.stringify(moments).includes("base64"));

// The SQL fingerprint and the avatar endpoint agree, so the linked avatar is served as immutable.
const avatarResponse = await get(moments[0].avatarUrl.split("?")[1]);
assert.equal(avatarResponse.status, 200);
assert.equal(avatarResponse.headers.get("Cache-Control"), "public, max-age=31536000, immutable");
assert.equal(avatarResponse.headers.get("Content-Type"), "image/png");

// A corrupted inline avatar falls back to the logo instead of failing.
sqlite.prepare("UPDATE community_users SET avatar_url = ? WHERE id = ?").run("data:image/png;base64,@@@", "alice");
assert.equal((await get("view=avatar&user=alice&v=x")).status, 302);

// Banners use the same linked, cache-friendly endpoint; a member without banner gets a clean 404.
sqlite.exec("ALTER TABLE community_users ADD COLUMN banner_url TEXT");
const banner = `data:image/jpeg;base64,${Buffer.from("banner-bytes".repeat(40)).toString("base64")}`;
sqlite.prepare("UPDATE community_users SET banner_url = ? WHERE id = ?").run(banner, "bob");
const bannerResponse = await get("view=banner&user=bob&v=stale");
assert.equal(bannerResponse.status, 200);
assert.equal(bannerResponse.headers.get("Content-Type"), "image/jpeg");
assert.equal(bannerResponse.headers.get("Cache-Control"), "public, max-age=60", "An outdated version is never cached for a year");
assert.equal((await get("view=banner&user=alice")).status, 404);

console.log("Kafmoments: track filtering, ordering, linked avatars and cache headers verified.");
