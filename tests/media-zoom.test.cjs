const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const appScript = read("public/social-app.js");
const appStyles = read("public/social-app.css");
const appHtml = read("public/social-app/index.html");

assert.match(appScript, /function bindMediaZoom\(image\)/);
assert.match(appScript, /function videoPosterUrl\(url\)/);
assert.match(appScript, /so_0,f_jpg,q_auto/);
assert.match(appScript, /const versionIndex = segments\.findIndex/);
assert.match(appScript, /cloudinary-video-poster\?source=/);
assert.match(appScript, /class="app-video-preview" data-app-video-start/);
assert.match(appScript, /data-app-video-poster-fallback/);
assert.match(appScript, /video\.play\(\)\.catch/);
assert.match(appStyles, /\.app-video-preview-image/);
assert.match(appScript, /pointerdown/);
assert.match(appScript, /mediaPointerDistance/);
assert.match(appScript, /addEventListener\("wheel"/);
assert.match(appScript, /event\.deltaY/);
assert.match(appStyles, /touch-action: none/);
assert.doesNotMatch(appHtml, /appMediaZoomTools|data-app-media-zoom/);
assert.doesNotMatch(appScript, /appMediaZoomTools|data-app-media-zoom|dblclick/);
assert.doesNotMatch(appScript, /const mediaImage = event\.target\.closest\("#appMediaLightboxBody img"\)/);

console.log("Android image lightbox zoom controls and gestures are wired.");
