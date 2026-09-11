const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const service = fs.readFileSync(path.join(root, "android/app/src/main/java/fr/immigreproduction/app/audio/ImmigrePlaybackService.java"), "utf8");
const plugin = fs.readFileSync(path.join(root, "android/app/src/main/java/fr/immigreproduction/app/audio/ImmigreAudioPlugin.java"), "utf8");
const hub = fs.readFileSync(path.join(root, "social-hub.js"), "utf8");

assert.match(service, /current \+= Math\.max\(0L, SystemClock\.elapsedRealtime\(\) - positionUpdatedAt\)/);
assert.match(service, /progressHandler\.postDelayed\(this, 1000L\)/);
assert.match(service, /progressHandler\.removeCallbacks\(progressTicker\)/);
assert.match(plugin, /engineVersion", 6/);
assert.match(hub, /engineVersion \|\| 0\) >= 6/);

console.log("Android MediaSession progress clock verified.");
