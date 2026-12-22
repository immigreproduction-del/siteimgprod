const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const app = read("public/social-app.js");
const serviceWorker = read("public/social-app-sw.js");
const html = read("public/social-app/index.html");

const updateStart = app.indexOf("function setupAppUpdates()");
const updateEnd = app.indexOf("function mentionContext", updateStart);
const updateBlock = app.slice(updateStart, updateEnd);

assert.ok(updateStart >= 0 && updateEnd > updateStart, "The app update lifecycle block must exist");
assert.doesNotMatch(updateBlock, /window\.location\.reload\s*\(/, "An update must never reload an active app");
assert.match(updateBlock, /state\.appUpdatePending = true/, "A ready update must be remembered without interrupting the user");
assert.match(app, /const VIEW_SESSION_KEY = "immigre-app-active-view-v1"/, "The current app view needs a reload-safe session key");
assert.match(app, /function rememberAppView\(view\)/, "Navigation changes must be persisted");
assert.match(app, /rememberAppView\(view\);\s*const previousView/, "Every app navigation must save its destination");
assert.match(app, /setView\(initialAppView\(\), \{ loadProfile: false \}\)/, "A real reload must restore the previous view");
assert.match(app, /if \(params\.get\("post"\) \|\| params\.get\("comment"\)\) return "feed"/, "Notification deep links must take priority over stored navigation");
assert.match(app, /navigationType === "reload" && saved/, "A reload must prefer the latest in-app destination over a stale URL view");
assert.doesNotMatch(serviceWorker, /self\.skipWaiting\s*\(/, "A new service worker must wait until the active app is closed");
assert.match(serviceWorker, /immigre-social-shell-v255/, "The continuity-safe shell needs a fresh cache");
assert.match(serviceWorker, /url\.searchParams\.has\("v"\) \? `\$\{url\.pathname\}\$\{url\.search\}`/, "Versioned assets must not collapse onto an older pathname cache entry");
assert.match(app, /social-app-sw\.js\?v=110/g, "Clients must request the continuity-safe service worker");
assert.match(html, /social-app\.js\?v=122/, "The continuity-safe client must bypass the previous cached script");

console.log("App updates preserve Social, games and notification destinations without forced reloads.");
