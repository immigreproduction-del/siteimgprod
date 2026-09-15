import { constantTimeEqual, rateLimit } from "./_security.js";
import { platformHealth } from "./admin-control.js";
import { sendPushToUser } from "./push.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function dispatchAdminHealthAlerts(db, env, ownerId, health, send = sendPushToUser) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_health_alert_state (
    service_id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    checked_at TEXT NOT NULL
  )`).run();
  const previous = (await db.prepare("SELECT service_id, status FROM community_admin_health_alert_state").all()).results || [];
  const statusByService = new Map(previous.map((row) => [row.service_id, row.status]));
  let alerts = 0;
  let delivered = 0;
  const pending = [];

  for (const service of health.services || []) {
    const wasError = statusByService.get(service.id) === "error";
    let devices = 0;
    if (service.status === "error" && !wasError) {
      devices = await send(db, env, ownerId, {
        title: "Incident · Immigré App",
        body: `${service.label} : ${service.summary}`.slice(0, 180),
        url: "/social-app/?view=admin",
        tag: `admin-health-${service.id}`,
      });
      if (devices > 0) {
        alerts += 1;
        delivered += devices;
      } else {
        pending.push(service.id);
        continue;
      }
    }
    await db.prepare(`INSERT INTO community_admin_health_alert_state (service_id, status, checked_at)
      VALUES (?, ?, ?) ON CONFLICT(service_id) DO UPDATE SET status = excluded.status, checked_at = excluded.checked_at`)
      .bind(service.id, service.status, health.generatedAt).run();
  }

  return { configured: true, status: health.overall.status, alerts, delivered, pending };
}

export async function onRequestPost({ request, env }) {
  if (!env.IMMIGRE_DB || !env.CALENDAR_CRON_SECRET) return json({ error: "Surveillance non configurée." }, 503);
  const limited = await rateLimit(request, env, { scope: "admin-health-cron", limit: 8, windowSeconds: 60 });
  if (limited) return limited;
  if (!await constantTimeEqual(request.headers.get("Authorization") || "", `Bearer ${env.CALENDAR_CRON_SECRET}`)) {
    return json({ error: "Accès refusé." }, 401);
  }

  const db = env.IMMIGRE_DB;
  let owner;
  try { owner = await db.prepare("SELECT user_id FROM community_admin_owner WHERE singleton = 1").first(); }
  catch (error) {
    if (/no such table/i.test(String(error?.message || error))) return json({ configured: false, alerts: 0, delivered: 0 });
    throw error;
  }
  if (!owner?.user_id) return json({ configured: false, alerts: 0, delivered: 0 });
  const health = await platformHealth(db, env);
  return json(await dispatchAdminHealthAlerts(db, env, owner.user_id, health));
}
