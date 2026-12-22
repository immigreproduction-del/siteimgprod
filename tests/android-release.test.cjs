const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const update = JSON.parse(read("public/app-update.json"));
const apkPath = path.join(root, "public/assets", "downloads", "Immigre-App-v2.1.0.apk");

assert.equal(update.versionCode, 26, "minimum exigé : les APK plus anciennes restent bloquées");
assert.equal(update.optional.versionCode, 27);
assert.equal(update.optional.versionName, update.versionName);
assert.equal(update.versionName, "2.1.0");
assert.equal(update.mandatory, true);
assert.equal(update.apkUrl, "/assets/downloads/Immigre-App-v2.1.0.apk");
assert.match(read("android/app/build.gradle"), /versionCode 27[\s\S]*versionName "2.1.0"/);
assert.match(read("scripts/build-android.mjs"), /Immigre-App-v2.1.0\.apk/);
assert.match(read("public/index.html"), /href="\/assets\/downloads\/Immigre-App-v2.1.0\.apk"/);
assert.match(read("public/index.html"), /Télécharger l’APK V2.1.0/);
assert.doesNotMatch(read("public/index.html"), /Immigre-App-latest\.apk/);
assert.match(read("public/_redirects"), /Immigre-App-latest\.apk \/assets\/downloads\/Immigre-App-v2.1.0\.apk 302/);
assert.ok(fs.existsSync(apkPath), "the signed V2 APK is missing from the website downloads");
assert.ok(fs.statSync(apkPath).size > 6_000_000, "the V2 APK looks incomplete");
assert.deepEqual([...fs.readFileSync(apkPath).subarray(0, 2)], [0x50, 0x4b], "the V2 download is not an APK/ZIP file");

const hub = read("public/social-hub.js");
assert.match(hub, /config\.mandatory && isAndroidNative && !mandatoryAndroidUpdateStarted/);
assert.match(hub, /window\.setTimeout\(\(\) => installAndroidUpdate\(config\), 450\)/);
assert.doesNotMatch(read("public/social-app-sw.js"), /client\.navigate\(client\.url\)/, "Service-worker activation must not double-reload the Android WebView");
assert.doesNotMatch(read("public/social-app.js"), /window\.location\.reload\(\)/, "A background shell update must not interrupt the Android WebView");
assert.match(read("public/social-app.js"), /state\.appUpdatePending = true/, "Android must defer shell updates until the next launch");

console.log("Android V2 release metadata and download are consistent.");
