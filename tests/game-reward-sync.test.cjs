const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const qvgdkWeb = read("public/kafpoints-web/game.js");
assert.match(qvgdkWeb, /async function startRewardedRun\(\)/, "The web QVGDK must reserve its server run before play.");
assert.match(qvgdkWeb, /await startRewardedRun\(\);/, "The web QVGDK must request a run before the first question.");
assert.doesNotMatch(qvgdkWeb, /state\.runId = window\.crypto\?\.randomUUID/, "The web QVGDK must never invent a rewardable run id.");

const blindtestWeb = read("public/kafgames-web/script.js");
assert.match(blindtestWeb, /ImmigreGameResults.submitBlind/, "The web Kafblindtest must use the shared durable result client.");
assert.match(read("public/game-results.js"), /\/api\/community-suite/, "The shared result client uses the canonical endpoint.");
assert.doesNotMatch(blindtestWeb, /api\("\/api\/community", \{[\s\S]{0,260}submit-blindtest-score/, "The retired Community endpoint must not receive blindtest scores.");
assert.match(blindtestWeb, /Score enregistré : \+\$\{awarded\} Kafpoints/, "The web Kafblindtest must confirm the actual reward.");

const blindtestApi = read("functions/api/community-suite.js");
assert.match(blindtestApi, /const reward = score > 0/, "The score endpoint must expose the reward result.");
assert.doesNotMatch(blindtestApi, /submit-blindtest-score[\s\S]{0,1500}awardKafpoints[\s\S]{0,80}\.catch\(\(\) => \{\}\)/, "A reward failure must not be silently swallowed.");

console.log("Web and mobile game reward contracts are aligned.");
