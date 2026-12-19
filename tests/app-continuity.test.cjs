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
assert.match(app, /setView\(initialView, \{ loadProfile: false \}\)/, "A real reload must restore the previous view");
assert.match(app, /if \(params\.get\("post"\) \|\| params\.get\("comment"\)\) return "feed"/, "Notification deep links must take priority over stored navigation");
assert.match(app, /navigationType === "reload" && saved/, "A reload must prefer the latest in-app destination over a stale URL view");
assert.doesNotMatch(serviceWorker, /self\.skipWaiting\s*\(/, "A new service worker must wait until the active app is closed");
assert.match(app, /if \(navigationRevision !== initialRevision\) return/);
assert.doesNotMatch(app, /setView\(requestedView\)/, "A late response must not restore a stale destination");
assert.match(serviceWorker, /immigre-social-shell-v\d+/);
assert.match(serviceWorker, /const cacheKey = url\.pathname \+ url\.search/, "Keep versioned URLs distinct");
assert.match(app, /social-app-sw\.js\?v=\d+/);
assert.match(html, /social-app\.js\?v=\d+/);
assert.doesNotMatch(html, /<script\s*>/i, "Production CSP disallows inline scripts");
const vm = require("node:vm");
const context = vm.createContext({ URL, self: { location: { origin: "https://immigreprod.pages.dev" }, addEventListener() {} } });
vm.runInContext(serviceWorker, context);
const assets = new Set(context.startupAssets(html));
for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+?\.(?:css|js)(?:\?[^"]*)?)"/g)) {
  assert.ok(assets.has(url), `Missing from offline startup: ${url}`);
}
assert.ok(![...assets].some(url => /\/games\/|\/passport\/series\//.test(url)));
assert.ok([...assets].reduce((sum, url) => sum + fs.statSync(path.join(root, "public", url.split("?")[0])).size, 0) < 4_000_000);

console.log("App updates preserve Social, games and notification destinations without forced reloads.");
