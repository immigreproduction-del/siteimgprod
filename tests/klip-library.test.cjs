const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const klipLibrary = require("../public/klip-library.js");

const root = path.resolve(__dirname, "..");

test("the shared Klip catalogue is YouTube-only and contains unique entries", () => {
  const klips = klipLibrary.all();
  assert.equal(klips.length, 6);
  assert.equal(new Set(klips.map((klip) => klip.id)).size, klips.length);
  assert.equal(new Set(klips.map((klip) => klip.youtubeId)).size, klips.length);
  klips.forEach((klip) => {
    assert.match(klip.youtubeId, /^[\w-]{11}$/);
    assert.equal("src" in klip, false);
    assert.equal(JSON.stringify(klip).includes("cloudinary"), false);
  });
});

test("the website and mobile app both load the shared Klip catalogue", () => {
  const website = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "public/social-app", "index.html"), "utf8");
  const hub = fs.readFileSync(path.join(root, "public/social-hub.js"), "utf8");

  assert.ok(website.indexOf("/klip-library.js") < website.indexOf("script.js?v="));
  assert.ok(app.indexOf("/klip-library.js") < app.indexOf("/social-hub.js?v="));
  assert.match(hub, /window\.ImmigreKlips\?\.all\?\.\(\)/);
  assert.match(hub, /new YT\.Player/);
  assert.doesNotMatch(hub, /const clips = \[/);
  assert.doesNotMatch(hub, /hubClipGrid video/);
  assert.doesNotMatch(hub, /res\.cloudinary\.com/);
});
