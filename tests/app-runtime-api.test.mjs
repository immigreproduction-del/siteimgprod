import assert from "node:assert/strict";
import { onRequestGet as getConfig } from "../functions/api/app-config.js";
import { onRequestPost as postEvents } from "../functions/api/client-events.js";
import { announcementConfig } from "../functions/api/admin-control.js";

class FakeStatement {
  constructor(db, sql) { this.db = db; this.sql = sql; this.values = []; }
  bind(...values) { this.values = values; return this; }
  async run() { this.db.runs.push({ sql: this.sql, values: this.values }); return { success: true }; }
  async first() { return /SELECT count FROM security_rate_limits/.test(this.sql) ? { count: 1 } : null; }
  async all() { return { results: this.db.operationRows || [] }; }
}

class FakeDb {
  constructor() { this.runs = []; this.batches = []; }
  prepare(sql) { return new FakeStatement(this, sql); }
  async batch(statements) { this.batches.push(...statements); return statements.map(() => ({ success: true })); }
}

const configResponse = await getConfig({ env: { FEATURE_MUSIC_DISCOVERY: "0", FEATURE_SMART_PRELOAD: "off", APP_CONFIG_VERSION: "qa-1" } });
assert.equal(configResponse.status, 200);
assert.equal(configResponse.headers.get("X-Content-Type-Options"), "nosniff");
const config = await configResponse.json();
assert.equal(config.version, "qa-1");
assert.equal(config.flags.musicDiscovery, false);
assert.equal(config.flags.playbackResume, true);
assert.equal(config.flags.polishV2, true);
assert.equal(config.flags.ambientHome, true);
assert.equal(config.flags.smartPreload, false);
assert.equal(config.flags.offlineActions, true);
assert.equal(config.flags.performanceHealth, true);
assert.deepEqual(config.announcements, []);
assert.deepEqual(config.activeEvents, []);

const safeAnnouncement = announcementConfig({
  title: "  Kafpoints   x2  ",
  message: "  Toute la Kommu en profite !  ",
  imageUrl: "https://res.cloudinary.com/demo/image/upload/celebration.jpg",
  ctaLabel: "J’en profite",
  url: "/social-app/?view=games",
  audience: "members",
  display: "banner",
  priority: "important",
  frequency: "daily",
});
assert.equal(safeAnnouncement.title, "Kafpoints x2");
assert.equal(safeAnnouncement.url, "/social-app/?view=games");
assert.equal(safeAnnouncement.audience, "members");
assert.equal(safeAnnouncement.display, "banner");
assert.equal(safeAnnouncement.frequency, "daily");
assert.match(safeAnnouncement.imageUrl, /^https:\/\/res\.cloudinary\.com\//);

const rejectedAnnouncement = announcementConfig({
  title: "Test",
  message: "Message de test",
  imageUrl: "https://tracker.example/image.png",
  url: "javascript:alert(1)",
  audience: "admins",
});
assert.equal(rejectedAnnouncement.imageUrl, "");
assert.equal(rejectedAnnouncement.url, "/social-app/");
assert.equal(rejectedAnnouncement.audience, "all");

const announcementDb = new FakeDb();
announcementDb.operationRows = [{
  id: "announcement-1",
  type: "announcement",
  title: "Semaine de la Kommu",
  audience: "members",
  starts_at: "2026-09-10T00:00:00.000Z",
  ends_at: "2026-09-17T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
  config_json: JSON.stringify({ message: "Une annonce visible dans toute l’application.", url: "/social-app/?view=feed", imageUrl: "https://tracker.example/bad.png", frequency: "session", priority: "important" }),
}, {
  id: "multiplier-1",
  type: "kafpoints_multiplier",
  title: "Week-end x2",
  audience: "all",
  starts_at: "2026-09-10T00:00:00.000Z",
  ends_at: "2026-09-12T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
  config_json: JSON.stringify({ multiplier: 2 }),
}];
const announcementResponse = await getConfig({ env: { IMMIGRE_DB: announcementDb } });
const announcementRuntime = await announcementResponse.json();
assert.equal(announcementRuntime.announcements.length, 1);
assert.equal(announcementRuntime.announcements[0].id, "announcement-1");
assert.equal(announcementRuntime.announcements[0].audience, "members");
assert.equal(announcementRuntime.announcements[0].url, "/social-app/?view=feed");
assert.equal(announcementRuntime.announcements[0].imageUrl, "");
assert.equal(announcementRuntime.announcements[0].frequency, "session");
assert.equal(announcementRuntime.activeEvents.length, 1);
assert.equal(announcementRuntime.activeEvents[0].type, "kafpoints_multiplier");
assert.equal(announcementRuntime.activeEvents[0].title, "Kafpoints x2");
assert.equal(announcementRuntime.activeEvents[0].message, "Tous les gains de Kafpoints sont doublés pendant l’événement.");
assert.equal(announcementRuntime.activeEvents[0].url, "/social-app/?view=missions");

const crossSite = await postEvents({
  request: new Request("https://immigreprod.pages.dev/api/client-events", { method: "POST", headers: { Origin: "https://example.com", "Content-Type": "application/json" }, body: "{}" }),
  env: {},
});
assert.equal(crossSite.status, 403);

const db = new FakeDb();
const response = await postEvents({
  request: new Request("https://immigreprod.pages.dev/api/client-events", {
    method: "POST",
    headers: { Origin: "https://immigreprod.pages.dev", "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.10" },
    body: JSON.stringify({
      runtimeVersion: "qa-runtime",
      events: [{
        id: "event-1",
        type: "audio:test",
        surface: "app",
        platform: "ios-web",
        path: "/social-app/",
        message: "Failure at https://secret.example/path user@example.com",
        detail: { trackId: "qa-1", token: "must-not-be-stored", note: "See https://secret.example" },
        createdAt: "2026-09-07T10:00:00.000Z",
      }],
    }),
  }),
  env: { IMMIGRE_DB: db },
});
assert.equal(response.status, 200);
assert.deepEqual(await response.json(), { accepted: 1, stored: true });
assert.equal(db.batches.length, 1);
const values = db.batches[0].values;
assert.equal(values[5], "Failure at [url] [email]");
assert.equal(values[6].includes("must-not-be-stored"), false);
assert.equal(values[6].includes("secret.example"), false);
assert.equal(values.join("|").includes("192.0.2.10"), false, "Client IP must never be stored with diagnostics");

console.log("Runtime configuration and privacy-first diagnostics API verified.");
