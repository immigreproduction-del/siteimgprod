const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const service = fs.readFileSync(path.join(root, "android/app/src/main/java/fr/immigreproduction/app/audio/ImmigrePlaybackService.java"), "utf8");
const plugin = fs.readFileSync(path.join(root, "android/app/src/main/java/fr/immigreproduction/app/audio/ImmigreAudioPlugin.java"), "utf8");
const hub = fs.readFileSync(path.join(root, "public/social-hub.js"), "utf8");
const tracksApi = fs.readFileSync(path.join(root, "functions/api/tracks.js"), "utf8");

assert.match(service, /current \+= Math\.max\(0L, SystemClock\.elapsedRealtime\(\) - positionUpdatedAt\)/);
assert.match(service, /progressHandler\.postDelayed\(this, 750L\)/);
assert.match(service, /progressHandler\.removeCallbacks\(progressTicker\)/);
assert.match(service, /\.setProgress\(notificationProgressMaximum\(\), notificationProgressCurrent\(\), duration <= 0L\)/);
assert.match(service, /publishNotification\(\);/);
assert.match(plugin, /engineVersion", 6/);
assert.match(hub, /engineVersion \|\| 0\) >= 6/);
assert.match(hub, /function catalogueDurationSeconds/);
assert.match(hub, /playbackDurationSeconds\(durationSeconds\)/);
assert.match(tracksApi, /durationMs: Math\.max\(0, Number\(track\.duration \|\| 0\)\)/);
assert.match(tracksApi, /cachedHasDurations/);
assert.match(tracksApi, /soundcloudId: String\(track\.id \|\| ""\)/);

const helperStart = hub.indexOf("  function catalogueDurationSeconds");
const helperEnd = hub.indexOf("  function setProgress", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "duration helpers must be extractable");
const context = { state: { currentTrack: { durationMs: 215000 } }, result: null };
vm.runInNewContext(`${hub.slice(helperStart, helperEnd)}\nresult = [playbackDurationSeconds(Infinity), playbackDurationSeconds(NaN), playbackDurationSeconds(180)];`, context);
assert.deepEqual(Array.from(context.result), [215, 215, 180], "catalogue duration must replace missing WebView metadata");

console.log("Android MediaSession progress clock verified.");
