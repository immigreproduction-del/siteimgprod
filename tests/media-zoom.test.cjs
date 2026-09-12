const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const appScript = read("social-app.js");
const appStyles = read("social-app.css");
const appHtml = read("social-app/index.html");

assert.match(appScript, /function bindMediaZoom\(image\)/);
assert.match(appScript, /pointerdown/);
assert.match(appScript, /mediaPointerDistance/);
assert.match(appScript, /data-app-media-zoom/);
assert.match(appStyles, /touch-action: none/);
assert.match(appHtml, /id="appMediaZoomTools"/);
assert.doesNotMatch(appScript, /const mediaImage = event\.target\.closest\("#appMediaLightboxBody img"\)/);

console.log("Android image lightbox zoom controls and gestures are wired.");
