const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const app = read("public/social-app.js");
assert.match(app, /async function fetchWithTimeout\(/);
assert.match(app, /controller\.abort\(\)/);
assert.match(app, /function repairInteractiveState\(/);
assert.match(app, /if \(document\.visibilityState === "visible"\) repairInteractiveState\(\)/);

const hub = read("public/social-hub.js");
assert.match(hub, /async function fetchWithTimeout\(/);
assert.doesNotMatch(hub.replace(/const response = await fetch\(input, \{ \.\.\.init, signal: controller\.signal \}\);/, ""), /\bfetch\(/, "Hub requests must all have a deadline");

const recap = read("public/community-recap.js");
assert.match(recap, /signal: controller\.signal/);
assert.match(recap, /window\.clearTimeout\(timeout\); request = null/);

const socialV2 = read("public/social-v2.js");
assert.match(socialV2, /async function fetchWithTimeout\(/);
assert.doesNotMatch(socialV2.replace(/return await fetch\(input, \{ \.\.\.init, signal: controller\.signal \}\);/, ""), /\bfetch\(/, "V2 home requests must all have a deadline");

const worker = read("public/social-app-sw.js");
assert.match(worker, /async function networkFetch\(/);
assert.doesNotMatch(worker, /client\.navigate\(client\.url\)/, "Service-worker activation must not force a second reload");

const community = read("functions/api/community.js");
assert.match(community, /view === "social-post"/);
assert.match(community, /WHERE p\.id = \?/);

console.log("Loading deadlines, self-repair and targeted posts verified.");
