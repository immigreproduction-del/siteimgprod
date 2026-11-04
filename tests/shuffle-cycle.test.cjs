const assert = require("node:assert/strict");
const shuffleCycle = require("../public/lib/shuffle-cycle.js");

function fixedRandom() {
  const values = [0.73, 0.12, 0.91, 0.38, 0.56, 0.04, 0.82];
  let index = 0;
  return () => values[index++ % values.length];
}

const ids = ["a", "b", "c", "d"];
const random = fixedRandom();
let state = shuffleCycle.create(ids, "a", random);
let current = "a";
const firstCycle = [current];

for (let index = 0; index < ids.length - 1; index += 1) {
  const result = shuffleCycle.takeNext(state, ids, current, random);
  state = result.state;
  current = result.id;
  firstCycle.push(current);
}

assert.equal(new Set(firstCycle).size, ids.length, "a title repeated before the first cycle ended");
assert.deepEqual([...firstCycle].sort(), [...ids].sort(), "the first cycle did not include every title");

const secondCycle = [];
for (let index = 0; index < ids.length; index += 1) {
  const result = shuffleCycle.takeNext(state, ids, current, random);
  state = result.state;
  current = result.id;
  secondCycle.push(current);
}

assert.notEqual(secondCycle[0], firstCycle.at(-1), "the new cycle repeated the previous title immediately");
assert.equal(new Set(secondCycle).size, ids.length, "a title repeated inside the second cycle");
assert.deepEqual([...secondCycle].sort(), [...ids].sort(), "the second cycle did not include every title");

const persistedRandom = fixedRandom();
let persistedState = shuffleCycle.create(ids, "", persistedRandom);
const persistedFirst = shuffleCycle.takeNext(persistedState, ids, "", persistedRandom);
persistedState = JSON.parse(JSON.stringify(persistedFirst.state));
const persistedSecond = shuffleCycle.takeNext(persistedState, ids, persistedFirst.id, persistedRandom);
assert.notEqual(persistedSecond.id, persistedFirst.id, "restoring the cycle caused an early repeat");

let manualState = shuffleCycle.create(ids, "a", fixedRandom());
manualState = shuffleCycle.markPlayed(manualState, ids, "c", fixedRandom());
const remainingAfterManualPlay = [];
current = "c";
while (manualState.remainingIds.length) {
  const result = shuffleCycle.takeNext(manualState, ids, current, fixedRandom());
  manualState = result.state;
  current = result.id;
  remainingAfterManualPlay.push(current);
}
assert(!remainingAfterManualPlay.includes("c"), "a manually played title stayed in the current shuffle cycle");

let history = shuffleCycle.pushHistory(null, "a", 100, 1);
history = shuffleCycle.pushHistory(history, "b", 100, 2);
history = shuffleCycle.pushHistory(history, "c", 100, 3);
let navigation = shuffleCycle.moveHistory(history, -1, 4);
assert.equal(navigation.id, "b", "previous did not return the actually played title");
navigation = shuffleCycle.moveHistory(navigation.state, -1, 5);
assert.equal(navigation.id, "a", "rapid previous navigation lost the playback history");
navigation = shuffleCycle.moveHistory(navigation.state, 1, 6);
assert.equal(navigation.id, "b", "next did not move forward through playback history");
history = shuffleCycle.pushHistory(navigation.state, "d", 100, 7);
assert.deepEqual(history.ids, ["a", "b", "d"], "a new title did not discard stale forward history");

const restoredHistory = shuffleCycle.hydrateHistory({ ids: ["a", "missing", "b", "a"], index: 3, updatedAt: 8 }, ids, 3);
assert.deepEqual(restoredHistory.ids, ["a", "b", "a"], "persisted history was not filtered without losing repeat visits");
assert.equal(restoredHistory.index, 2, "persisted history index was not restored");

console.log("Shuffle cycle tests passed.");
