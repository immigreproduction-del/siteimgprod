// Web player: a track that starts late must still be followed (button on Pause) and chain to the next one.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const script = fs.readFileSync(path.join(__dirname, "..", "public/script.js"), "utf8");
const bind = script.slice(script.indexOf("function bindGlobalTrackWidget("), script.indexOf("function showGlobalPlayer("));
const start = script.slice(script.indexOf("function requestGlobalPlayerPlayback("), script.indexOf("function syncGlobalPlayerTiming("));
const toggle = script.slice(script.indexOf("function toggleActiveTrackPlayback("), script.indexOf("function renderCatalog("));

assert.match(bind, /play: \(\) => \{[\s\S]*?globalPlayerPlaybackIntent = true;\s*confirmGlobalPlayerPlayback/, "a real PLAY event resyncs the player after a slow start");
assert.match(bind, /position > lastProgressPosition && Date\.now\(\) - globalPlayerUserPausedAt > 1000\) globalPlayerPlaybackIntent = true/, "time moving forward resyncs the player, but not right after a user pause");
assert.match(bind, /globalPlayerStartedRequestId === requestId && duration > 0[\s\S]*?advanceGlobalTrack\(widget, requestId\)/, "the end of the track is also detected from progress events");
assert.match(start, /\}, 4000\);/, "slow streams get 4 s to start before the retry");
assert.match(start, /if \(Number\(position \|\| 0\) > 0\) \{\s*confirmGlobalPlayerPlayback/, "any progress counts as started");
assert.match(toggle, /globalPlayerPlaybackIntent = false;\s*globalPlayerUserPausedAt = Date\.now\(\);/, "a user pause is remembered");

// Chained tracks with no card on screen use a stand-in { dataset } button: it must not throw
// (that left the button on Play and swallowed the "finish" event, so nothing chained).
const buttonState = script.slice(script.indexOf("function updateTrackButtonState("), script.indexOf("function resetTrackButtonStates("));
assert.match(buttonState, /if \(!button\?\.classList\) \{/, "stand-in buttons are ignored instead of throwing");
const stream = fs.readFileSync(path.join(__dirname, "..", "public/audio-stream.js"), "utf8");
assert.match(stream, /forEach\(fn => \{ try \{ fn\(payload\); \} catch/, "one failing listener cannot swallow the next audio event");
assert.match(script.slice(script.indexOf("function advanceGlobalTrack("), script.indexOf("function stopGlobalPlayerProgressWatcher(")), /if \(widget\.nativeAudio\) \{\s*Promise\.resolve\(\)\.then/, "native audio chains without a throttled timer");
assert.match(script, /document\.addEventListener\("visibilitychange", resumeGlobalPlayerAfterBackground\)/, "coming back to the tab resumes a stopped chain");

console.log("web player chaining ok");
