import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import Core from "../al-marj-core.js";
import { onRequestGet, onRequestPost } from "../functions/api/al-marj.js";

// Same seed, same targets: the phone and the server agree on the whole game.
assert.deepEqual(Core.schedule(42), Core.schedule(42));
const targets = Core.schedule(42);
assert.ok(targets.length > 60 && targets.every((target) => target.at + target.life <= Core.DURATION + 2000));

// Scoring: combo, sniper x2, barrels, misses and escaped targets.
const faces = targets.filter((target) => target.type === "face");
const one = Core.score(targets, [{ k: "hit", i: faces[0].i, t: faces[0].at + 300 }]);
assert.equal(one.score, 10);
assert.equal(Core.score(targets, [{ k: "hit", i: faces[0].i, t: faces[0].at + 10 }]).score, 0, "Too fast to be human");
assert.equal(Core.score(targets, [{ k: "hit", i: faces[0].i, t: faces[0].at + faces[0].life + 900 }]).score, 0, "Too late, the target is gone");
const twice = Core.score(targets, [{ k: "hit", i: faces[0].i, t: faces[0].at + 300 }, { k: "hit", i: faces[0].i, t: faces[0].at + 320 }]);
assert.equal(twice.score, 10, "A target only counts once");
const perfect = Core.score(targets, targets.filter((target) => target.type !== "barrel").map((target) => ({ k: "hit", i: target.i, t: target.at + 300 })));
assert.equal(perfect.escaped, 0);
assert.ok(perfect.bestCombo >= 50 && perfect.score > 3000, `perfect run ${perfect.score}`);
const barrel = targets.find((target) => target.type === "barrel");
assert.equal(Core.score(targets, [{ k: "hit", i: barrel.i, t: barrel.at + 300 }]).score, 0, "The score never goes below zero");
assert.equal(Core.tierFor(499), null);
assert.equal(Core.tierFor(1000).kp, 10);

// Server: start, finish, KP once per run, 3 rewarded runs a day, leaderboard.
const sqlite = new DatabaseSync(":memory:");
const db = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bound = (...values) => ({
      async run() { const result = statement.run(...values); return { meta: { changes: result.changes } }; },
      async first() { return statement.get(...values) || null; },
      async all() { return { results: statement.all(...values) }; },
    });
    return { bind: bound, ...bound() };
  },
  async batch(statements) { const out = []; for (const statement of statements) out.push(await statement.run()); return out; },
};
await db.prepare("CREATE TABLE community_users (id TEXT PRIMARY KEY, username TEXT NOT NULL, display_name TEXT, avatar_url TEXT)").run();
await db.prepare("CREATE TABLE community_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
await db.prepare("INSERT INTO community_users (id, username, display_name) VALUES ('u1', 'luigi', 'Luigi')").run();
await db.prepare("INSERT INTO community_sessions (token_hash, user_id, expires_at) VALUES (?, 'u1', ?)").bind(createHash("sha256").update("token-1").digest("base64url"), Date.now() + 3600_000).run();
const env = { IMMIGRE_DB: db };
const post = async (body) => {
  const response = await onRequestPost({ env, request: new Request("https://immigreprod.pages.dev/api/al-marj", {
    method: "POST", headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json", Cookie: "immigre_session=token-1" }, body: JSON.stringify(body),
  }) });
  return { status: response.status, data: await response.json() };
};
const ageRun = (runId) => db.prepare("UPDATE community_almarj_runs SET started_at = ? WHERE id = ?").bind(new Date(Date.now() - 50_000).toISOString(), runId).run();

const quick = await post({ action: "start" });
assert.equal(quick.status, 200, JSON.stringify(quick.data));
const tooFast = await post({ action: "finish", runId: quick.data.runId, shots: [] });
assert.equal(tooFast.status, 409, "A game can't end before 45 s");

for (let game = 1; game <= 4; game += 1) {
  const started = await post({ action: "start" });
  const runTargets = Core.schedule(started.data.seed);
  await ageRun(started.data.runId);
  const shots = runTargets.filter((target) => target.type !== "barrel").map((target) => ({ k: "hit", i: target.i, t: target.at + 300 }));
  const finished = await post({ action: "finish", runId: started.data.runId, shots });
  assert.equal(finished.status, 200, JSON.stringify(finished.data));
  assert.equal(finished.data.result.score, Core.score(runTargets, shots).score, "The server recomputes the same score");
  assert.equal(finished.data.reward.awarded > 0, game <= 3, `game ${game}: KP only for 3 games a day`);
  assert.equal(finished.data.me.rewardsLeft, Math.max(0, 3 - game));
  const again = await post({ action: "finish", runId: started.data.runId, shots });
  assert.equal(again.status, 409, "A game is only counted once");
}
const board = await (await onRequestGet({ env, request: new Request("https://immigreprod.pages.dev/api/al-marj", { headers: { Cookie: "immigre_session=token-1" } }) })).json();
assert.equal(board.leaderboard[0].displayName, "Luigi");
assert.equal(board.me.gamesPlayed, 4);
sqlite.close();
console.log("Al Marj Target: same targets on phone and server, score recomputed, KP 3 games a day.");
