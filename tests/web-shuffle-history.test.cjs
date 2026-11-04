// Web player in shuffle: Previous goes back to the track really heard before, Next replays the
// tracks already heard (in the same order) before drawing a new random one.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const shuffleCycle = require("../public/lib/shuffle-cycle.js");

const script = fs.readFileSync(path.join(__dirname, "..", "public/script.js"), "utf8");
const adjacent = script.slice(script.indexOf("function playAdjacentTrack("), script.indexOf("function playRandomCatalogTrack("));

assert.match(adjacent, /if \(globalPlayerShuffleEnabled\) \{[\s\S]*moveGlobalShuffleHistory\(direction\)/, "shuffle Previous/Next walk the shuffle history first");
assert.match(adjacent, /else if \(direction > 0\) \{\s*playRandomCatalogTrack/, "Next draws a new random track only at the end of the history");
assert.doesNotMatch(adjacent, /if \(direction > 0 && globalPlayerShuffleEnabled\)/, "Previous no longer falls back to the catalogue neighbour in shuffle");
assert.match(script, /recordGlobalShuffleHistory\(track\);/, "every track that starts in shuffle is recorded");
assert.match(script, /resetGlobalShuffleCycle\(\);\s*resetGlobalShuffleHistory\(\);/, "turning shuffle on starts a fresh history");

// Same flow as the player: A, Next B, Next C, Previous, Previous, Next, Next, Next.
let history = shuffleCycle.pushHistory(null, "a");
history = shuffleCycle.pushHistory(history, "b");
history = shuffleCycle.pushHistory(history, "c");
const heard = [];
for (const offset of [-1, -1, 1, 1]) {
  const move = shuffleCycle.moveHistory(history, offset);
  assert.equal(move.moved, true);
  history = move.state;
  heard.push(move.id);
  // Starting the track again records it: same position, nothing is lost.
  history = shuffleCycle.pushHistory(history, move.id);
}
assert.deepEqual(heard, ["b", "a", "b", "c"]);
assert.equal(shuffleCycle.moveHistory(history, 1).moved, false, "past the end, Next draws a new random track");
history = shuffleCycle.pushHistory(history, "d");
assert.deepEqual(history.ids, ["a", "b", "c", "d"]);

console.log("web shuffle history ok");
