const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const game = read("public/kafmillion-game.js");
const html = read("public/social-app/index.html");
const css = read("public/kafmillion-tv.css");

const sounds = [
  "question-1000-kp.mp3",
  "dernier-mot-1000-kp.mp3",
  "perdu-1000-kp.mp3",
  "gagne-1000-kp.mp3",
];
for (const sound of sounds) {
  const file = path.join(root, "public/assets", "games", "kafmillion-media", sound);
  assert.ok(fs.existsSync(file), `Missing final sound: ${sound}`);
  assert.ok(fs.statSync(file).size > 100_000, `Final sound looks truncated: ${sound}`);
  assert.match(game, new RegExp(sound.replaceAll(".", "\\.")), `Final sound is not wired: ${sound}`);
}

assert.match(game, /maxDurationMs: finalQuestion \? 23000 : 0/, "The final suspense must stay near 23 seconds");
assert.match(game, /if \(maxDurationMs > 0\) \{[\s\S]{0,700}later\(finishEffect, maxDurationMs\);/, "The 23-second cutoff must pause with the app lifecycle");
assert.doesNotMatch(game, /finalLastWord:\s*90000/, "The full 90-second suspense must never be imposed");
assert.match(game, /void submitGameReward\(finalGain\);[\s\S]{0,220}playEffect\(victory \? "finalWon" : "finalLost"/, "The result must be secured before the celebration audio ends");
assert.match(game, /pauseLifecycleTimers\(\)/, "The final sequence must pause in the background");
assert.match(html, /id="kqmFinalResult"[^>]+aria-live="assertive"/, "The final result stage is missing");
assert.match(html, /id="kqmFinalAchievement" hidden/, "The Kafmillionnaire achievement is missing");
assert.match(css, /data-phase="finalSuspense"/, "The dedicated suspense visuals are missing");
assert.match(css, /\.kqm-final-result-card/, "The final victory\/defeat stage is not styled");

console.log("Kafmillion 1,000 KP finale, 23-second suspense and audio safeguards verified.");
