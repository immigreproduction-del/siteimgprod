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

import { kafDay } from "../functions/api/_kafpoints.js";

// A "parties bonus" event lasting several days: its games are given once for the whole event,
// not again at every daily reset.
const created = await adminRequest("create-operation", {
  type: "kafmillion_bonus", title: "Bonus du week-end", value: 2,
  startsAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  endsAt: new Date(Date.now() + 3 * 86400000).toISOString(),
});
assert.equal(created.response.status, 200, JSON.stringify(created.data));

const fresh = await kafmillionRewardStatus(db, "u-tom", 3);
assert.equal(fresh.remaining, 5, "A new player gets the daily 3 plus the 2 event games");
for (let index = 0; index < 5; index += 1) {
  const run = await startKafmillionRun(db, { userId: "u-tom", limit: 3 });
  assert.equal(run.granted, true, `Tom's rewarded run ${index + 1} should be reserved`);
}
assert.equal((await startKafmillionRun(db, { userId: "u-tom", limit: 3 })).granted, false, "Exactly 2 extra games");

// Daily reset: yesterday's counter moves to the previous day.
const yesterday = kafDay(new Date(Date.now() - 86400000));
await db.prepare("UPDATE community_kafmillion_daily_reward_limits SET reward_day = ? WHERE user_id = 'u-tom'").bind(yesterday).run();
const nextDay = await kafmillionRewardStatus(db, "u-tom", 3);
assert.equal(nextDay.remaining, 3, "After the reset only the daily games come back, not the event bonus");

// A player who already used the bonus yesterday, before this fix (5 games played), must not get it again.
await db.prepare("INSERT INTO community_kafmillion_daily_reward_limits (user_id, reward_day, rewarded_games, updated_at) VALUES ('u-camille', ?, 5, ?)")
  .bind(yesterday, new Date().toISOString()).run();
const camille = await kafmillionRewardStatus(db, "u-camille", 3);
assert.equal(camille.remaining, 3, "Bonus games already played since the event started count as used");

sqlite.close();
console.log("QVGDK event bonus games are usable once over the whole event.");
