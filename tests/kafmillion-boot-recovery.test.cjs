const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const game = read("public/kafpoints-web/game.js");
const html = read("public/kafpoints-web/index.html");
const css = read("public/kafpoints-web/standalone.css");

assert.match(game, /function fetchWithTimeout\(/, "The standalone game must time out stalled network requests");
assert.match(game, /QUESTION_BANK_TIMEOUT_MS = 9000/, "The question bank needs a bounded loading time");
assert.match(game, /REWARD_STATUS_TIMEOUT_MS = 4500/, "The reward counter needs a bounded loading time");
assert.match(game, /void loadRewardStatus\(\);\s*await loadQuestionBank\(\)/, "Reward status must never block the game boot");
assert.match(game, /INTRO_START_TIMEOUT_MS = 6500/, "The intro needs a visible recovery path");
assert.match(game, /showBootRecovery\(/, "The boot overlay must expose a recovery state");
assert.match(game, /Passer le générique/, "A stalled intro must offer a direct path to the game");
assert.match(game, /#kqmBootRetry/, "The retry action must be wired");
assert.match(game, /#kqmBootContinue/, "The continue action must be wired");
assert.match(html, /id="kqmBootRetry"/, "The standalone page must render a retry control");
assert.match(html, /id="kqmBootContinue"/, "The standalone page must render a continue control");
assert.match(css, /\.kqm-boot-cover\.is-recoverable/, "The recovery UI must be visible instead of a blank black cover");

console.log("QVGDK boot recovery safeguards verified.");
