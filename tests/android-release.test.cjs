const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const update = JSON.parse(read("public/app-update.json"));
const version = JSON.parse(read("package.json")).version;
const gradle = read("android/app/build.gradle");
const url = `/assets/downloads/Immigre-App-v${version}.apk`;
const apkPath = path.join(root, "public", url);
assert.equal(update.versionCode, Number(gradle.match(/versionCode\s+(\d+)/)?.[1]));
assert.equal(update.versionName, version);
assert.equal(gradle.match(/versionName\s+"([^"]+)"/)?.[1], version);
assert.equal(update.mandatory, true);
assert.equal(update.apkUrl, url);
assert.equal(update.legacyApkUrl, new URL(url, "https://immigreprod.pages.dev").href);
assert.ok(read("public/index.html").includes(`href="${url}"`));
assert.ok(read("public/index.html").includes(`Télécharger l’APK V${version}`));
assert.doesNotMatch(read("public/index.html"), /Immigre-App-latest\.apk/);
assert.ok(read("public/_redirects").includes(`Immigre-App-latest.apk ${url} 302`));
assert.ok(fs.statSync(apkPath).size > 6_000_000, "Le téléchargement de l’APK est incomplet");
assert.deepEqual([...fs.readFileSync(apkPath).subarray(0, 2)], [0x50, 0x4b]);

const hub = read("public/social-hub.js");
assert.match(hub, /config\.mandatory && isAndroidNative && !mandatoryAndroidUpdateStarted/);
assert.match(hub, /window\.setTimeout\(\(\) => installAndroidUpdate\(config\), 450\)/);
assert.doesNotMatch(read("public/social-app-sw.js"), /client\.navigate\(client\.url\)/, "Service-worker activation must not double-reload the Android WebView");
assert.doesNotMatch(read("public/social-app.js"), /window\.location\.reload\(\)/, "A background shell update must not interrupt the Android WebView");
assert.match(read("public/social-app.js"), /state\.appUpdatePending = true/, "Android must defer shell updates until the next launch");

console.log("Android V2 release metadata and download are consistent.");
