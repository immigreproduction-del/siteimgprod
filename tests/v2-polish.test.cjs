const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const runtime = read("public/app-runtime.js");
assert.match(runtime, /allowedOfflineActions = new Set\(\["music-favorite", "music-queue", "social-draft", "preference"\]\)/);
assert.match(runtime, /if \(!\/\^\(\?:id\|active\|position\|screen\|kind\|updatedAt\)\$\/i\.test\(key\)\) continue/);
assert.match(runtime, /function inspectPerformanceBudget\(\)/);
assert.match(runtime, /function monitorMediaFailures\(\)/);
assert.match(runtime, /function previewAnnouncement\(announcement\)/);
assert.match(runtime, /immigre-in-app-announcement/);
assert.match(runtime, /function renderActiveEvents\(events = config\.activeEvents\)/);
const appConfig = read("functions/api/app-config.js");
assert.match(appConfig, /Tous les gains de Kafpoints sont doublés/);
const webHome = read("public/index.html");
assert.ok(webHome.indexOf('id="webActiveEvents"') < webHome.indexOf('class="web-app-program"'), "La bannière événement doit précéder le programme web.");
assert.match(webHome, /<option value="push">Notification push uniquement<\/option>/);
const appHome = read("public/social-app/index.html");
assert.ok(appHome.indexOf('id="appActiveEvents"') < appHome.indexOf('id="hubV2ProgramV2"'), "La bannière événement doit précéder le programme dans l’app.");

const app = read("public/social-app.js");
assert.doesNotMatch(app, /document\.startViewTransition\(/, "Un changement d’onglet ne doit plus capturer toute la page.");
assert.match(app, /document\.body\.dataset\.navDirection = direction/);
assert.match(app, /prefers-reduced-motion: reduce/);
assert.match(app, /app-feed-skeleton/);

const hub = read("public/social-hub.js");
assert.match(hub, /function animateArtworkFlight\(/);
assert.match(hub, /new IntersectionObserver\(/);
assert.match(hub, /ImmigreRuntime\?\.preload/);
assert.match(hub, /hub-track-skeleton/);

const styles = `${read("public/social-v2.css")}\n${read("public/social-hub.css")}`;
assert.match(styles, /::view-transition-old\(root\)/);
assert.match(styles, /app-new-badge/);
assert.match(styles, /prefers-reduced-motion: reduce/);

const worker = read("public/social-app-sw.js");
assert.match(worker, /immigre-social-shell-v\d+/);
assert.match(worker, /async function cachedShell\(/);
assert.match(worker, /immigre-cache-ready/);

console.log("V2 polish, resilience and motion safeguards verified.");
