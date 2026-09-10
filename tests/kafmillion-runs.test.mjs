import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { grantKafmillionPersonalBonus, kafmillionRewardStatus, settleKafmillionRun, startKafmillionRun } from "../functions/api/_kafpoints.js";

const sqlite = new DatabaseSync(":memory:");
const db = {
  prepare(sql) {
    const execute = (...values) => sqlite.prepare(sql);
    return {
      bind(...values) {
        return {
          async run() { const result = execute(...values).run(...values); return { meta: { changes: result.changes } }; },
          async first() { return execute(...values).get(...values) || null; },
          async all() { return { results: execute(...values).all(...values) }; },
        };
      },
      async run() { const result = sqlite.prepare(sql).run(); return { meta: { changes: result.changes } }; },
      async first() { return sqlite.prepare(sql).get() || null; },
      async all() { return { results: sqlite.prepare(sql).all() }; },
    };
  },
};

const userId = "camille";
const first = await startKafmillionRun(db, { userId, limit: 3 });
assert.equal(first.rewardedGames, 1, "A rewarded attempt is reserved before the first question");
assert.equal((await kafmillionRewardStatus(db, userId, 3)).remaining, 2);

const settled = await settleKafmillionRun(db, {
  runId: first.runId, userId, correctAnswers: 5, reachedQuestion: 6, reachedTier: 2, gain: 20, outcome: "defeat",
});
assert.equal(settled.awarded, 20);
const repeated = await settleKafmillionRun(db, {
  runId: first.runId, userId, correctAnswers: 15, reachedQuestion: 15, reachedTier: 3, gain: 1000, outcome: "victory",
});
assert.equal(repeated.duplicate, true, "A finished run is idempotent");
assert.equal(repeated.awarded, 0, "A repeated result cannot credit points twice");

const interrupted = await startKafmillionRun(db, { userId, limit: 3 });
const afterRestart = await startKafmillionRun(db, { userId, limit: 3 });
const interruptedRow = await db.prepare("SELECT status, reward_slot_reserved FROM community_kafmillion_runs WHERE run_id = ?").bind(interrupted.runId).first();
assert.equal(interruptedRow.status, "abandoned", "Relaunching after a kill closes the previous active run");
assert.equal(interruptedRow.reward_slot_reserved, 1, "Its rewarded attempt remains consumed");
assert.equal(afterRestart.rewardedGames, 3);

const capped = await startKafmillionRun(db, { userId, limit: 3 });
assert.equal(capped.rewardCapped, true, "Games after the daily quota can still be played but are not rewarded");
const cappedResult = await settleKafmillionRun(db, {
  runId: capped.runId, userId, correctAnswers: 5, reachedQuestion: 6, reachedTier: 2, gain: 20, outcome: "defeat",
});
assert.equal(cappedResult.awarded, 0);
assert.equal((await kafmillionRewardStatus(db, userId, 3)).rewardedGames, 3);

await grantKafmillionPersonalBonus(db, {
  userId,
  games: 2,
  endsAt: new Date(Date.now() + 86400000).toISOString(),
  reason: "Lot ciblé de test",
  grantedBy: "admin",
});
const giftedStatus = await kafmillionRewardStatus(db, userId, 3);
assert.equal(giftedStatus.remaining, 2, "A personal grant restores only the gifted user's reward capacity");
assert.equal(giftedStatus.personalBonusGames, 2);

const giftedFirst = await startKafmillionRun(db, { userId, limit: 3 });
const giftedSecond = await startKafmillionRun(db, { userId, limit: 3 });
const giftedCapped = await startKafmillionRun(db, { userId, limit: 3 });
assert.equal(giftedFirst.personalBonusUsed, true, "The personal grant is consumed only after the normal quota");
assert.equal(giftedSecond.personalBonusUsed, true);
assert.equal(giftedCapped.rewardCapped, true, "A finite personal grant cannot be replayed indefinitely");
assert.equal((await kafmillionRewardStatus(db, userId, 3)).remaining, 0);

const otherUserStatus = await kafmillionRewardStatus(db, "not-selected", 3);
assert.equal(otherUserStatus.remaining, 3, "A personal grant never leaks to another member");

sqlite.close();
console.log("Kafmillion runs reserve attempts at launch, settle once, survive forced restarts, and keep personal gifts targeted.");
