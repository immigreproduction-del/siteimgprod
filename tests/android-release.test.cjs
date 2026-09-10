const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const update = JSON.parse(read("app-update.json"));
const apkPath = path.join(root, "assets", "downloads", "Immigre-App-v2.0.0.apk");

assert.equal(update.versionCode, 20);
assert.equal(update.versionName, "2.0.0");
assert.equal(update.apkUrl, "/assets/downloads/Immigre-App-v2.0.0.apk");
assert.match(read("android/app/build.gradle"), /versionCode 20[\s\S]*versionName "2\.0\.0"/);
assert.match(read("scripts/build-android.mjs"), /Immigre-App-v2\.0\.0\.apk/);
assert.match(read("index.html"), /href="\/assets\/downloads\/Immigre-App-v2\.0\.0\.apk"/);
assert.doesNotMatch(read("index.html"), /Immigre-App-latest\.apk/);
assert.match(read("_redirects"), /Immigre-App-latest\.apk \/assets\/downloads\/Immigre-App-v2\.0\.0\.apk 302/);
assert.ok(fs.existsSync(apkPath), "the signed V2 APK is missing from the website downloads");
assert.ok(fs.statSync(apkPath).size > 8_000_000, "the V2 APK looks incomplete");
assert.deepEqual([...fs.readFileSync(apkPath).subarray(0, 2)], [0x50, 0x4b], "the V2 download is not an APK/ZIP file");

console.log("Android V2 release metadata and download are consistent.");
