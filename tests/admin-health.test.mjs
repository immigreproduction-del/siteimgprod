import assert from "node:assert/strict";
import { onRequestPost, platformHealth } from "../functions/api/admin-control.js";

function fakeDb() {
  const state = { operationInserts: 0 };
  return {
    state,
    prepare(sql) {
      let bindings = [];
      const statement = {
        bind(...values) { bindings = values; return statement; },
        async run() {
          if (/INSERT INTO community_admin_operations/i.test(sql)) state.operationInserts += 1;
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (/SELECT 1 AS ok/i.test(sql)) return { ok: 1 };
          if (/FROM community_client_events/i.test(sql)) return { count: 4, latest_at: "2026-09-07T12:00:00.000Z" };
          if (/SELECT count FROM security_rate_limits/i.test(sql)) return { count: 1 };
          return null;
        },
        async all() {
          if (/GROUP BY event_type/i.test(sql)) return { results: [
            { event_type: "audio:direct-fallback", count: 3, latest_at: "2026-09-07T12:00:00.000Z" },
            { event_type: "network:offline", count: 1, latest_at: "2026-09-07T11:00:00.000Z" },
          ] };
          return { results: [] };
        },
      };
      void bindings;
      return statement;
    },
  };
}

const catalog = {
  updatedAt: new Date().toISOString(),
  tracks: [
    { id: "track-1", streamUrl: "/api/audio?source=one" },
    { id: "track-2", streamUrl: "/api/audio?source=two" },
  ],
};

const database = fakeDb();
const env = {
  ADMIN_PASSWORD: "admin-secret",
  IMMIGRE_DB: database,
  PRODUCTS_KV: { async get(key, type) { return key === "soundcloud-tracks-cache" && type === "json" ? catalog : null; } },
  CLOUDINARY_CLOUD_NAME: "images",
  CLOUDINARY_API_KEY: "image-key",
  CLOUDINARY_API_SECRET: "image-secret",
  CLOUDINARY_UPLOAD_PRESET: "image-preset",
  CLOUDINARY_SOCIAL2_CLOUD_NAME: "videos",
  CLOUDINARY_SOCIAL2_API_KEY: "video-key",
  CLOUDINARY_SOCIAL2_API_SECRET: "video-secret",
  CLOUDINARY_SOCIAL2_UPLOAD_PRESET: "video-preset",
  CLOUDINARY_KLIP_CLOUD_NAME: "backup",
  CLOUDINARY_KLIP_API_KEY: "backup-key",
  CLOUDINARY_KLIP_API_SECRET: "backup-secret",
  CLOUDINARY_KLIP_IMAGE_UPLOAD_PRESET: "backup-preset",
  VAPID_PUBLIC_KEY: "vapid-public",
  VAPID_PRIVATE_KEY: "vapid-private",
  FIREBASE_PROJECT_ID: "firebase-project",
  FIREBASE_CLIENT_EMAIL: "firebase@example.test",
  FIREBASE_PRIVATE_KEY: "firebase-private",
};

const healthy = await platformHealth(env.IMMIGRE_DB, env);
assert.equal(healthy.overall.status, "ok");
assert.equal(healthy.services.length, 7);
assert.equal(healthy.services.find((service) => service.id === "audio")?.metrics.directStreams, 2);
assert.equal(healthy.services.find((service) => service.id === "images")?.metrics.fallback, true);
assert.equal(healthy.diagnostics.total24h, 4);

const serialized = JSON.stringify(healthy);
for (const secret of ["image-secret", "video-secret", "backup-secret", "vapid-private", "firebase-private"]) {
  assert.equal(serialized.includes(secret), false, `Health output must not expose ${secret}`);
}

const response = await onRequestPost({
  request: new Request("https://immigreprod.pages.dev/api/admin-control", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
    body: JSON.stringify({ action: "health", username: "admin", password: "admin-secret" }),
  }),
  env,
});
assert.equal(response.status, 200);
assert.equal((await response.json()).health.overall.status, "ok");

const pushOnlyResponse = await onRequestPost({
  request: new Request("https://immigreprod.pages.dev/api/admin-control", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "create-announcement",
      username: "admin",
      password: "admin-secret",
      title: "Push uniquement",
      message: "Ce message doit rester hors de l’application.",
      audience: "members",
      url: "/social-app/",
      inApp: false,
      sendPush: true,
    }),
  }),
  env,
});
assert.equal(pushOnlyResponse.status, 200);
const pushOnly = await pushOnlyResponse.json();
assert.equal(pushOnly.inApp, false);
assert.equal(pushOnly.sendPush, true);
assert.equal(database.state.operationInserts, 0, "Un push seul ne doit pas créer d’annonce in-app.");

const unavailable = await platformHealth(null, {});
assert.equal(unavailable.overall.status, "error");
assert.equal(unavailable.services.find((service) => service.id === "database")?.status, "error");
assert.ok(unavailable.alerts.length >= 1);

console.log("Admin health center verifies services, reports incidents and never exposes secrets.");
