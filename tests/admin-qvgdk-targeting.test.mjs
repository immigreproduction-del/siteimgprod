import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { onRequestPost } from "../functions/api/admin-control.js";
import { kafmillionRewardStatus, startKafmillionRun } from "../functions/api/_kafpoints.js";

const sqlite = new DatabaseSync(":memory:");
const db = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bound = (...values) => ({
      async run() { const result = statement.run(...values); return { meta: { changes: result.changes } }; },
      async first() { return statement.get(...values) || null; },
      async all() { return { results: statement.all(...values) }; },
    });
    return {
      bind: bound,
      async run() { const result = statement.run(); return { meta: { changes: result.changes } }; },
      async first() { return statement.get() || null; },
      async all() { return { results: statement.all() }; },
    };
  },
};

await db.prepare(`CREATE TABLE community_users (
  id TEXT PRIMARY KEY, username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE,
  display_name TEXT, avatar_url TEXT, created_at TEXT NOT NULL
)`).run();
await db.prepare("INSERT INTO community_users (id, username, username_key, display_name, created_at) VALUES ('u-camille', 'Camille', 'camille', 'Camille', ?)")
  .bind(new Date().toISOString()).run();
await db.prepare("INSERT INTO community_users (id, username, username_key, display_name, created_at) VALUES ('u-tom', 'Tom', 'tom', 'Tom', ?)")
  .bind(new Date().toISOString()).run();

const env = { ADMIN_PASSWORD: "test-secret", IMMIGRE_DB: db };
async function adminRequest(action, payload = {}) {
  const response = await onRequestPost({
    request: new Request("https://immigreprod.pages.dev/api/admin-control", {
      method: "POST",
      headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
      body: JSON.stringify({ action, username: "admin", password: "test-secret", ...payload }),
    }),
    env,
  });
  return { response, data: await response.json() };
}

const dashboard = await adminRequest("dashboard");
assert.equal(dashboard.response.status, 200);
assert.deepEqual(dashboard.data.members.map((member) => member.username).sort(), ["Camille", "Tom"]);
assert.equal(dashboard.data.members[0].lastSeenAt, "", "An optional activity column must never hide the account directory");

const grant = await adminRequest("grant-kafmillion-personal-bonus", {
  members: "Camille",
  games: 3,
  endsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
  reason: "Récompense ciblée de contrôle",
});
assert.equal(grant.response.status, 200, JSON.stringify(grant.data));
assert.deepEqual(grant.data.recipients, [{ username: "Camille" }]);
assert.equal(grant.data.dashboard.members.length, 2, "Attributing games must not clear the member directory");
assert.equal(grant.data.dashboard.members.find((member) => member.username === "Camille")?.qvgdkBonusGames, 3);
assert.equal(grant.data.dashboard.personalQvgdkGrants.length, 1, "The admin must be able to verify every active allocation");
assert.equal(grant.data.dashboard.personalQvgdkGrants[0].gamesRemaining, 3);

const camilleBefore = await kafmillionRewardStatus(db, "u-camille", 3);
const tomBefore = await kafmillionRewardStatus(db, "u-tom", 3);
assert.equal(camilleBefore.remaining, 6, "The selected member receives three games on top of the daily quota");
assert.equal(tomBefore.remaining, 3, "Other members keep the standard quota");

for (let index = 0; index < 6; index += 1) {
  const run = await startKafmillionRun(db, { userId: "u-camille", limit: 3 });
  assert.equal(run.granted, true, `Camille's rewarded run ${index + 1} should be reserved`);
}
const seventh = await startKafmillionRun(db, { userId: "u-camille", limit: 3 });
assert.equal(seventh.granted, false, "The personal allocation must stop after exactly three extra runs");

sqlite.close();
console.log("Admin member listing and targeted QVGDK allocations work end-to-end.");
