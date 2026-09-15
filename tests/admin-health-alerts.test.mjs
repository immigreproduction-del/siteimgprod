import assert from "node:assert/strict";
import { dispatchAdminHealthAlerts, onRequestPost } from "../functions/api/admin-health-alerts.js";
import reminderWorker from "../calendar-reminder-worker/worker.js";

function fakeDb() {
  const statuses = new Map();
  return {
    statuses,
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...items) { values = items; return statement; },
        async first() {
          if (/FROM community_admin_owner/i.test(sql)) return { user_id: "luigi-permanent-id" };
          return null;
        },
        async all() {
          if (/FROM community_admin_health_alert_state/i.test(sql)) {
            return { results: [...statuses].map(([service_id, status]) => ({ service_id, status })) };
          }
          return { results: [] };
        },
        async run() {
          if (/INSERT INTO community_admin_health_alert_state/i.test(sql)) statuses.set(values[0], values[1]);
          return { success: true, meta: { changes: 1 } };
        },
      };
      return statement;
    },
  };
}

const db = fakeDb();
const deliveries = [];
let devices = 0;
const send = async (_db, _env, userId, payload) => {
  deliveries.push({ userId, payload });
  return devices;
};
const health = (status) => ({ generatedAt: new Date().toISOString(), overall: { status }, services: [
  { id: "audio", status, label: "Catalogue audio", summary: "Indisponible" },
] });

let result = await dispatchAdminHealthAlerts(db, {}, "luigi-permanent-id", health("error"), send);
assert.deepEqual(result.pending, ["audio"], "an incident without a subscribed device must remain retryable");
assert.equal(db.statuses.has("audio"), false);

devices = 1;
result = await dispatchAdminHealthAlerts(db, {}, "luigi-permanent-id", health("error"), send);
assert.equal(result.delivered, 1);
assert.equal(deliveries.at(-1).userId, "luigi-permanent-id");
assert.equal(deliveries.at(-1).payload.url, "/social-app/?view=admin");

result = await dispatchAdminHealthAlerts(db, {}, "luigi-permanent-id", health("error"), send);
assert.equal(result.alerts, 0, "a persistent incident must not send another push");
assert.equal(deliveries.length, 2);
await dispatchAdminHealthAlerts(db, {}, "luigi-permanent-id", health("ok"), send);
result = await dispatchAdminHealthAlerts(db, {}, "luigi-permanent-id", health("error"), send);
assert.equal(result.alerts, 1, "a new incident after recovery should alert Luigi again");

const noSecret = await onRequestPost({ request: new Request("https://immigreprod.pages.dev/api/admin-health-alerts", { method: "POST" }), env: { IMMIGRE_DB: db } });
assert.equal(noSecret.status, 503);
const denied = await onRequestPost({ request: new Request("https://immigreprod.pages.dev/api/admin-health-alerts", { method: "POST", headers: { Authorization: "Bearer incorrect" } }), env: { IMMIGRE_DB: db, CALENDAR_CRON_SECRET: "secret" } });
assert.equal(denied.status, 401);

const originalFetch = globalThis.fetch;
const workerCalls = [];
try {
  globalThis.fetch = async (url, options) => {
    workerCalls.push({ url, options });
    return { ok: true, status: 200 };
  };
  let scheduled;
  await reminderWorker.scheduled(null, { CALENDAR_CRON_SECRET: "cron-secret" }, { waitUntil(promise) { scheduled = promise; } });
  await scheduled;
} finally { globalThis.fetch = originalFetch; }
assert.deepEqual(workerCalls.map((call) => call.url), [
  "https://immigreprod.pages.dev/api/calendar-reminders",
  "https://immigreprod.pages.dev/api/admin-health-alerts",
]);
assert.ok(workerCalls.every((call) => call.options.headers.Authorization === "Bearer cron-secret"));

console.log("Luigi receives one health push per new incident, with retry when no device is available.");
