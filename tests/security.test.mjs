import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const moduleCache = new Map();

async function loadModule(relativePath) {
  const filename = path.resolve(root, relativePath);
  const identifier = pathToFileURL(filename).href;
  if (moduleCache.has(identifier)) return moduleCache.get(identifier);
  const source = await fs.readFile(filename, "utf8");
  const module = new vm.SourceTextModule(source, { identifier });
  moduleCache.set(identifier, module);
  await module.link((specifier, referencingModule) => {
    const target = fileURLToPath(new URL(specifier, referencingModule.identifier));
    return loadModule(path.relative(root, target));
  });
  await module.evaluate();
  return module;
}

function request(url, { method = "GET", headers = {}, body } = {}) {
  return new Request(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

function fakeKv() {
  const values = new Map();
  return {
    async get(key, type) {
      const value = values.get(key);
      return type === "json" && typeof value === "string" ? JSON.parse(value) : value ?? null;
    },
    async put(key, value) { values.set(key, value); },
    async delete(key) { values.delete(key); },
  };
}

function fakeDb(user = { id: "user-1", username: "Luigi" }) {
  const counts = new Map();
  return {
    prepare(sql) {
      return {
        bind(...bindings) {
          return {
            async run() {
              if (/INSERT INTO security_rate_limits/i.test(sql)) {
                const key = bindings[0];
                counts.set(key, (counts.get(key) || 0) + 1);
              }
              return { success: true, meta: { changes: 1 } };
            },
            async all() { return { results: [] }; },
            async first() {
              if (/FROM community_sessions/i.test(sql)) return user;
              if (/SELECT count FROM security_rate_limits/i.test(sql)) return { count: counts.get(bindings[0]) || 1 };
              return null;
            },
          };
        },
        async run() { return { success: true, meta: { changes: 1 } }; },
        async first() { return null; },
        async all() { return { results: [] }; },
      };
    },
  };
}

const security = (await loadModule("functions/api/_security.js")).namespace;
const radio = (await loadModule("functions/api/radio-queue.js")).namespace;
const scoreboard = (await loadModule("functions/api/scoreboard.js")).namespace;
const cloudinary = (await loadModule("functions/api/cloudinary-signature.js")).namespace;
const cloudinaryConfig = (await loadModule("functions/api/cloudinary-config.js")).namespace;
const cloudinaryImage = (await loadModule("functions/api/cloudinary-image.js")).namespace;
const cloudinaryVideoPoster = (await loadModule("functions/api/cloudinary-video-poster.js")).namespace;
const community = (await loadModule("functions/api/community.js")).namespace;
const kafpoints = (await loadModule("functions/api/kafpoints.js")).namespace;
const kafpointsCore = (await loadModule("functions/api/_kafpoints.js")).namespace;
const push = (await loadModule("functions/api/push.js")).namespace;
const calendarReminders = (await loadModule("functions/api/calendar-reminders.js")).namespace;
const passportCalibration = (await loadModule("functions/api/passport-calibration.js")).namespace;
const adminControl = (await loadModule("functions/api/admin-control.js")).namespace;
const kafbouffe = (await loadModule("functions/api/kafbouffe.js")).namespace;

let adminControlResponse = await adminControl.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/admin-control", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
    body: { action: "dashboard", username: "admin", password: "wrong" },
  }),
  env: { ADMIN_PASSWORD: "secret", IMMIGRE_DB: fakeDb() },
});
assert.equal(adminControlResponse.status, 401, "The control center must reject invalid admin credentials");

adminControlResponse = await adminControl.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/admin-control", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
    body: { action: "dashboard", username: "admin", password: "secret" },
  }),
  env: { ADMIN_PASSWORD: "secret", IMMIGRE_DB: fakeDb() },
});
assert.equal(adminControlResponse.status, 200, "An authenticated admin must be able to open the control center");

const passportKv = fakeKv();
let passportCalibrationResponse = await passportCalibration.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/passport-calibration", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
    body: {
      username: "admin",
      password: "secret",
      seriesId: "cyberpunk",
      calibration: {
        avatar: { x: 13, y: 17, width: 123, height: 127, shape: "rounded", radius: 19 },
        qr: { x: 100, y: 100, width: 200, height: 120 },
        signatureImage: { x: 619, y: 802, width: 681, height: 127 },
        fields: Object.fromEntries(["username", "createdAt", "memberId", "level"].map((key) => [key, { x: 701, y: 503, width: 599, height: 41, fontSize: 33, minFontSize: 19 }])),
      },
    },
  }),
  env: { ADMIN_PASSWORD: "secret", PRODUCTS_KV: passportKv },
});
assert.equal(passportCalibrationResponse.status, 200, "An authenticated admin must be able to save passport calibration");
let passportCalibrationData = await passportCalibrationResponse.json();
assert.deepEqual(passportCalibrationData.calibration.qr, { x: 140, y: 100, size: 120 }, "A rectangular QR zone must become a centered square");
assert.equal(passportCalibrationData.calibration.avatar.x, 14, "Passport coordinates must use a 2px snap");
assert.equal(passportCalibrationData.calibration.avatar.radius, 20, "Rounded photo radius must use a 2px snap");

passportCalibrationResponse = await passportCalibration.onRequestGet({ env: { PRODUCTS_KV: passportKv } });
passportCalibrationData = await passportCalibrationResponse.json();
assert.ok(passportCalibrationData.calibrations.cyberpunk, "Saved passport calibration must be publicly readable by generators");

assert.equal(cloudinaryImage.validCloudinaryImageSource("https://res.cloudinary.com/demo/image/upload/photo.jpg")?.hostname, "res.cloudinary.com");
assert.equal(cloudinaryImage.validCloudinaryImageSource("https://evil.example/image/upload/photo.jpg"), null, "The image relay must reject external hosts");
assert.equal(cloudinaryImage.validCloudinaryImageSource("https://res.cloudinary.com/demo/video/upload/movie.mp4"), null, "The image relay must reject video resources");
assert.equal(cloudinaryVideoPoster.validCloudinaryVideoSource("https://res.cloudinary.com/demo/video/upload/v123/movie.mp4")?.hostname, "res.cloudinary.com");
assert.equal(cloudinaryVideoPoster.validCloudinaryVideoSource("https://evil.example/video/upload/movie.mp4"), null, "The video poster relay must reject external hosts");
assert.equal(cloudinaryVideoPoster.cloudinaryVideoPosterUrl(new URL("https://res.cloudinary.com/demo/video/upload/f_mp4/v123/movie.mp4"))?.toString(), "https://res.cloudinary.com/demo/video/upload/so_0,f_jpg,q_auto/v123/movie.jpg", "The video poster relay must remove delivery transformations and select the first frame");

assert.equal(kafpointsCore.kafDay(new Date("2026-08-27T21:59:59.000Z")), "2026-08-27", "The Kafpoint day must remain on Paris local time before midnight");
assert.equal(kafpointsCore.kafDay(new Date("2026-08-27T22:00:00.000Z")), "2026-08-28", "The Kafpoint day must change at Paris midnight in summer");
assert.equal(kafpointsCore.kafNextResetAt(new Date("2026-08-27T21:00:00.000Z")), "2026-08-27T22:00:00.000Z", "The summer reward reset must target Paris midnight");
assert.equal(kafpointsCore.kafNextResetAt(new Date("2026-01-12T22:00:00.000Z")), "2026-01-12T23:00:00.000Z", "The winter reward reset must target Paris midnight");
assert.equal(kafpointsCore.kafmillionRewardBonus(new Date("2026-09-04T12:00:00.000Z")), 3, "The one-day Kafmillion bonus must grant three extra rewarded games today");
assert.equal(kafpointsCore.kafmillionRewardBonus(new Date("2026-09-05T12:00:00.000Z")), 0, "The one-day Kafmillion bonus must expire automatically after today");

const galleryItems = community.normalizeMediaItems([
  { url: "https://res.cloudinary.com/demo/image/upload/one.webp", type: "image", publicId: "one" },
  { url: "https://res.cloudinary.com/demo/video/upload/two.mp4", type: "video", publicId: "two" },
]);
assert.equal(galleryItems.length, 2);
assert.equal(community.normalizeMediaItems([
  { url: "https://evil.example/image.webp", type: "image", publicId: "bad" },
]).length, 0, "A gallery must reject media outside Cloudinary");
assert.equal(community.normalizeMediaItems(Array.from({ length: 6 }, (_, index) => ({
  url: `https://res.cloudinary.com/demo/image/upload/${index}.webp`, type: "image", publicId: String(index),
}))).length, 4, "A gallery must be capped at four media items");
assert.equal(community.storedMediaItems(JSON.stringify(galleryItems), "gallery", "").length, 2);
assert.equal(community.storedMediaItems("https://res.cloudinary.com/demo/image/upload/legacy.webp", "image", "legacy").length, 1);

const canonicalListenNow = new Date("2026-09-02T10:00:00.000Z");
const canonicalListen = community.canonicalListeningEvent({
  trackId: "prod-3-namnp",
  trackTitle: "Un faux titre fourni par le client",
  listenedAt: "2026-09-02T09:59:00.000Z",
  progressRatio: 0.5,
  source: "android-native",
}, [{ id: "prod-3-namnp", title: "No Al Marj No Party" }], canonicalListenNow);
assert.equal(canonicalListen.trackTitle, "No Al Marj No Party", "The server must use the canonical catalog title");
assert.equal(canonicalListen.source, "android-native");
assert.equal(community.canonicalListeningEvent({ trackId: "fallback-2", listenedAt: canonicalListenNow.toISOString(), progressRatio: 1 }, [], canonicalListenNow).status, 400, "Fallback tracks must never create public listening activity");
assert.equal(community.canonicalListeningEvent({ trackId: "prod-3-namnp", listenedAt: "2026-09-02T00:00:00.000Z", progressRatio: 1 }, [{ id: "prod-3-namnp", title: "No Al Marj No Party" }], canonicalListenNow).status, 400, "Stale queued listens must be rejected");
assert.equal(community.canonicalListeningEvent({ trackId: "prod-3-namnp", listenedAt: canonicalListenNow.toISOString(), progressRatio: 0.49 }, [{ id: "prod-3-namnp", title: "No Al Marj No Party" }], canonicalListenNow).status, 400, "A listen below halfway must be rejected");

const listeningSessionStart = { last_seen_at: "2026-09-02T10:00:00.000Z", last_position_seconds: 0, listened_seconds: 0, duration_seconds: 120 };
const naturalListenProgress = community.listeningProgressDecision(listeningSessionStart, { position: 12, duration: 120 }, new Date("2026-09-02T10:00:12.000Z"));
assert.equal(naturalListenProgress.invalidated, false, "Natural playback must remain eligible for verification");
assert.equal(Math.round(naturalListenProgress.listened), 12, "Only naturally advancing playback may be counted");
const seekedListenProgress = community.listeningProgressDecision(listeningSessionStart, { position: 65, duration: 120 }, new Date("2026-09-02T10:00:02.000Z"));
assert.equal(seekedListenProgress.invalidated, true, "Dragging directly past halfway must invalidate the listening session");

let kommuResponse = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=recent-activity", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-luigi", username: "Luigi" }) },
});
let kommuData = await kommuResponse.json();
assert.equal(kommuData.kommuCenterEnabled, true, "Luigi must have access to the Kommu center");
assert.ok(kommuData.summary, "The Kommu center must receive its activity summary");
assert.equal(kommuData.personalRecap, undefined, "The public activity payload must not execute the private recap queries");

const luigiRecap = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=personal-recap", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-luigi", username: "Luigi" }) },
});
assert.ok((await luigiRecap.json()).personalRecap, "Luigi must receive the private V2 recap from its lightweight endpoint");

const luigiSession = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=session", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-luigi", username: "Luigi" }) },
});
assert.equal((await luigiSession.json()).user.appV2Preview, true, "Authenticated users must receive the app experience flag");

kommuResponse = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=recent-activity", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-public", username: "Elzen" }) },
});
kommuData = await kommuResponse.json();
assert.equal(kommuData.kommuCenterEnabled, true, "Every member must have access to the Kommu center");
assert.ok(kommuData.summary, "Every member must receive the Kommu activity summary");
assert.ok(Array.isArray(kommuData.popularPosts), "Every member must receive the popular discussions");
assert.equal(kommuData.personalRecap, undefined, "The activity endpoint must stay independent from personal missions");

const publicRecap = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=personal-recap", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-public", username: "Elzen" }) },
});
assert.ok((await publicRecap.json()).personalRecap, "Authenticated members must receive their personal recap");

const publicSession = await community.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/community?view=session", { headers: { Cookie: "immigre_session=test-session" } }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-public", username: "Elzen" }) },
});
assert.equal((await publicSession.json()).user.appV2Preview, true, "Other authenticated members must receive the app experience flag");

assert.equal(security.sameOriginError(request("https://immigreprod.pages.dev/api/test", { headers: { Origin: "https://evil.example" } }))?.status, 403);
assert.equal(security.sameOriginError(request("https://immigreprod.pages.dev/api/test", { headers: { Origin: "https://immigreprod.pages.dev" } })), null);

const radioSecret = "radio-secret-with-at-least-32-chars";
const radioEnv = { PRODUCTS_KV: fakeKv(), RADIO_QUEUE_SECRET: radioSecret };
let response = await radio.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/radio-queue", { method: "POST", headers: { "Content-Type": "application/json" }, body: { pseudo: "Test", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } }),
  env: radioEnv,
});
assert.equal(response.status, 401, "A server-side radio writer without a secret must be rejected");

response = await radio.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/radio-queue", { method: "POST", headers: { "Content-Type": "application/json", "x-radio-secret": radioSecret }, body: { pseudo: "Test", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } }),
  env: radioEnv,
});
assert.equal(response.status, 200);

response = await radio.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/radio-queue", { method: "POST", headers: { "Content-Type": "application/json", "x-radio-secret": radioSecret }, body: { pseudo: "Test", url: "https://evil.example/music" } }),
  env: radioEnv,
});
assert.equal(response.status, 400, "Only supported music providers may enter the queue");

response = await scoreboard.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/scoreboard", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: { pseudo: "Test", score: 10 } }),
  env: { PRODUCTS_KV: fakeKv() },
});
assert.equal(response.status, 403);

response = await kafpoints.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/kafpoints?view=kafmillion-leaderboard"),
  env: { IMMIGRE_DB: fakeDb() },
});
assert.equal(response.status, 200, "The official Kafmillion leaderboard must be publicly readable");

response = await kafpoints.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/kafpoints", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { action: "claim-kafmillion-result", gain: 0, runId: "test-run-1234567890" },
  }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-2", username: "Elzen" }) },
});
assert.equal(response.status, 409, "A client-created Kafmillion run must never be rewardable");

response = await kafpoints.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/kafpoints", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { action: "claim-kafmillion-result", gain: 999999, runId: "test-run-1234567890" },
  }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-misty", username: "MiStY" }) },
});
assert.equal(response.status, 400, "An impossible Kafmillion gain must be rejected");

response = await kafpoints.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/kafpoints", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { action: "claim-kafmillion-result", gain: 999999, runId: "test-run-1234567890" },
  }),
  env: { IMMIGRE_DB: fakeDb({ id: "user-1", username: "Luigi" }) },
});
assert.equal(response.status, 400, "Invalid official Kafmillion results must stay rejected");

const cloudEnv = {
  IMMIGRE_DB: fakeDb(),
  CLOUDINARY_CLOUD_NAME: "social-images",
  CLOUDINARY_API_KEY: "12345",
  CLOUDINARY_API_SECRET: "cloudinary-secret",
  CLOUDINARY_UPLOAD_PRESET: "signed_social",
  CLOUDINARY_SOCIAL2_API_KEY: "67890",
  CLOUDINARY_SOCIAL2_API_SECRET: "cloudinary-social2-secret",
  CLOUDINARY_KLIP_CLOUD_NAME: "klip-backup",
  CLOUDINARY_KLIP_API_KEY: "24680",
  CLOUDINARY_KLIP_API_SECRET: "cloudinary-klip-secret",
  CLOUDINARY_KLIP_IMAGE_UPLOAD_PRESET: "signed_klip_images",
};
response = await cloudinaryConfig.onRequestGet({ request: request("https://immigreprod.pages.dev/api/cloudinary-config"), env: cloudEnv });
assert.equal(response.status, 401, "Cloudinary configuration must not be public");

response = await cloudinaryConfig.onRequestGet({
  request: request("https://immigreprod.pages.dev/api/cloudinary-config", { headers: { Cookie: "immigre_session=test-session" } }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const cloudinaryConfiguration = await response.json();
assert.equal(cloudinaryConfiguration.providers.image.cloudName, "social-images");
assert.equal(cloudinaryConfiguration.providers.richMedia.cloudName, "x19ynm6a");
assert.equal(cloudinaryConfiguration.providers.imageFallback.cloudName, "klip-backup");
assert.equal(cloudinaryConfiguration.providers.imageFallback.uploadPreset, "signed_klip_images");
assert.equal(cloudinaryConfiguration.providers.imageFallback.apiSecret, undefined, "Cloudinary secrets must never reach the browser");
assert.equal(cloudinaryConfiguration.social2Configured, true);
assert.equal(cloudinaryConfiguration.imageFallbackConfigured, true);

response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: Math.floor(Date.now() / 1000), folder: "immigre-social", upload_preset: "signed_social", media_kind: "image" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const signature = await response.json();
assert.match(signature.signature, /^[a-f0-9]{40}$/);
assert.equal(signature.cloudName, "social-images");
assert.equal(signature.format, "jpg");
assert.equal(signature.transformation, "c_limit,h_2048,w_2048,q_auto:good");
assert.equal(signature.backup, "false");
assert.equal(signature.signature, createHash("sha1").update(`backup=false&folder=immigre-social&format=jpg&timestamp=${signature.timestamp}&transformation=c_limit,h_2048,w_2048,q_auto:good${cloudEnv.CLOUDINARY_API_SECRET}`).digest("hex"), "The image signature must match every upload parameter sent to Cloudinary");

const socialAppSource = await fs.readFile(path.join(root, "public/social-app.js"), "utf8");
assert.doesNotMatch(socialAppSource, /form\.append\(["']upload_preset["']/, "Signed uploads must not send an unsigned upload_preset");
assert.match(socialAppSource, /invalid signature/i, "Invalid Cloudinary signatures must trigger the configured image fallback");

const richMediaTimestamp = Math.floor(Date.now() / 1000);
response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: richMediaTimestamp, folder: "immigre-social", upload_preset: "immigre_social2", provider: "rich-media", media_kind: "video" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const richMediaSignature = await response.json();
assert.equal(richMediaSignature.cloudName, "x19ynm6a");
assert.equal(richMediaSignature.provider, "rich-media");
assert.equal(richMediaSignature.uploadPreset, "immigre_social2");
assert.equal(richMediaSignature.format, "mp4");
assert.match(richMediaSignature.transformation, /vc_h264:main/);
assert.match(richMediaSignature.transformation, /ac_aac/);
assert.equal(richMediaSignature.signature, createHash("sha1").update(`backup=false&folder=immigre-social&format=mp4&timestamp=${richMediaTimestamp}&transformation=c_limit,h_1280,w_1280,vc_h264:main,ac_aac,af_44100,q_auto${cloudEnv.CLOUDINARY_SOCIAL2_API_SECRET}`).digest("hex"), "The video signature must match Cloudinary's canonical string and omit upload_preset");

response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: Math.floor(Date.now() / 1000), folder: "immigre-social", upload_preset: "immigre_social2", provider: "rich-media", media_kind: "audio" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const audioSignature = await response.json();
assert.equal(audioSignature.format, "mp3");
assert.equal(audioSignature.transformation, "af_44100,br_192k");

response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: richMediaTimestamp, folder: "immigre-social", provider: "rich-media", media_kind: "voice" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const voiceSignature = await response.json();
assert.equal(voiceSignature.format, "mp3");
assert.equal(voiceSignature.transformation, "du_30,af_44100,br_96k");
assert.equal(voiceSignature.signature, createHash("sha1").update(`backup=false&folder=immigre-social&format=mp3&timestamp=${richMediaTimestamp}&transformation=du_30,af_44100,br_96k${cloudEnv.CLOUDINARY_SOCIAL2_API_SECRET}`).digest("hex"), "The voice trim and compression must be covered by the upload signature");

const fallbackCloudEnv = { ...cloudEnv, CLOUDINARY_SOCIAL2_API_KEY: "", CLOUDINARY_SOCIAL2_API_SECRET: "" };
response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: Math.floor(Date.now() / 1000), folder: "immigre-social", upload_preset: "signed_social", provider: "rich-media", media_kind: "video" },
  }),
  env: fallbackCloudEnv,
});
assert.equal(response.status, 200);
const fallbackSignature = await response.json();
assert.equal(fallbackSignature.cloudName, "social-images");
assert.equal(fallbackSignature.fallback, true);

response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: Math.floor(Date.now() / 1000), folder: "immigre-social", provider: "image-fallback", media_kind: "image" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 200);
const imageFallbackSignature = await response.json();
assert.equal(imageFallbackSignature.cloudName, "klip-backup");
assert.equal(imageFallbackSignature.provider, "image-fallback");
assert.equal(imageFallbackSignature.uploadPreset, "signed_klip_images");

response = await cloudinary.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/cloudinary-signature", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", Cookie: "immigre_session=test-session", "Content-Type": "application/json" },
    body: { timestamp: Math.floor(Date.now() / 1000), folder: "immigre-social", provider: "image-fallback", media_kind: "video" },
  }),
  env: cloudEnv,
});
assert.equal(response.status, 400, "The Klip fallback account must only receive social images");

assert.equal(push.isTrustedPushEndpoint("https://fcm.googleapis.com/fcm/send/test"), true);
assert.equal(push.isTrustedPushEndpoint("https://web.push.apple.com/QWERTY"), true);
assert.equal(push.isTrustedPushEndpoint("https://127.0.0.1/internal"), false);
assert.equal(push.isTrustedPushEndpoint("https://evil.example/push"), false);

response = await calendarReminders.onRequestPost({
  request: request("https://immigreprod.pages.dev/api/calendar-reminders", {
    method: "POST",
    headers: { Authorization: "Bearer incorrect" },
  }),
  env: { IMMIGRE_DB: fakeDb(), CALENDAR_CRON_SECRET: "a-long-calendar-secret-for-tests" },
});
assert.equal(response.status, 401, "The calendar reminder endpoint must reject an invalid cron secret");

// Kafbouffe is private to luigi and misty: everyone else, signed in or not, gets a 404 with no plan.
const kafbouffeRequest = (cookie = true) => request("https://immigreprod.pages.dev/api/kafbouffe", { headers: cookie ? { Cookie: "immigre_session=test-session" } : {} });
for (const username of ["Luigi", "misty", " MISTY "]) {
  response = await kafbouffe.onRequestGet({ request: kafbouffeRequest(), env: { IMMIGRE_DB: fakeDb({ id: "u-" + username, username }) } });
  assert.equal(response.status, 200, `Kafbouffe must open for ${username}`);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.ok((await response.json()).plan?.meals?.length === 7);
}
for (const user of [{ id: "u-x", username: "mistyy" }, { id: "u-y", username: "luigi2" }, { id: "u-z", username: "kafka" }, null]) {
  response = await kafbouffe.onRequestGet({ request: kafbouffeRequest(), env: { IMMIGRE_DB: fakeDb(user) } });
  assert.equal(response.status, 404, `Kafbouffe must stay hidden from ${user?.username || "a visitor"}`);
  assert.equal((await response.json()).plan, undefined);
}
response = await kafbouffe.onRequestGet({ request: kafbouffeRequest(false), env: { IMMIGRE_DB: fakeDb() } });
assert.equal(response.status, 404, "Kafbouffe must stay hidden without a session");

console.log("Security tests passed.");
