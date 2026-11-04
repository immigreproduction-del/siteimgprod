const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const hub = read("public/social-hub.js");
const game = read("public/kafmillion-game.js");
const service = read("android/app/src/main/java/fr/immigreproduction/app/audio/ImmigrePlaybackService.java");
const plugin = read("android/app/src/main/java/fr/immigreproduction/app/audio/ImmigreAudioPlugin.java");

assert.match(hub, /shuffleHistoryStorageKey/, "shuffle history is not persisted across app sessions");
assert.match(hub, /moveShuffleHistory\(-1\)/, "previous does not use the shared playback history");
assert.match(hub, /moveShuffleHistory\(1\)/, "next does not reuse forward playback history");
assert.match(hub, /command === "seek"/, "Android seek commands are not handled by the shared player");
assert.match(hub, /seekto: \(details\)/, "web and iOS media sessions do not expose seek");

assert.match(service, /PlaybackState\.ACTION_SEEK_TO/, "Android media session does not advertise seeking");
assert.match(service, /onSeekTo\(long requestedPosition\)/, "Android media session does not receive seek gestures");
assert.match(plugin, /EXTRA_COMMAND_POSITION/, "Android seek position is not bridged back to the app");

assert.match(game, /function suspendForLifecycle\(\)/, "QVGDK has no background suspension policy");
assert.match(game, /document\.visibilityState === "hidden"\) suspendForLifecycle\(\)/, "QVGDK does not stop on browser backgrounding");
assert.match(game, /"appStateChange"/, "QVGDK does not stop on native app backgrounding");
assert.match(game, /resumeFromLifecycleGesture/, "QVGDK cannot resume safely after an explicit gesture");

console.log("Media lifecycle tests passed.");
