const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/assets/emotes/elzen_/manifest.json"), "utf8"));
const emote = manifest.emotes.find((entry) => entry.code === "elzenRrrrr");

assert.ok(emote, "elzenRrrrr must be listed in the Elzen catalog");
assert.equal(emote.animated, false);
assert.equal(emote.file, "assets/emotes/elzen_/twitch-elzenRrrrr.png");
assert.ok(fs.existsSync(path.join(root, "public", emote.file)), "The elzenRrrrr image is missing");
assert.ok(fs.statSync(path.join(root, "public", emote.file)).size > 10_000, "The elzenRrrrr image looks incomplete");
assert.match(fs.readFileSync(path.join(root, "public/social-app.js"), "utf8"), /elzen_\/manifest\.json\?v=2/, "The app must bypass the previous Elzen manifest cache");

console.log("Elzen emote catalog and elzenRrrrr asset verified.");
