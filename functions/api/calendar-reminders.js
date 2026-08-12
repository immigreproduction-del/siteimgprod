import { constantTimeEqual, rateLimit } from "./_security.js";
import { dispatchCalendarReminders } from "./community-suite.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.IMMIGRE_DB || !env.CALENDAR_CRON_SECRET) return json({ error: "Rappels non configurés." }, 503);
  const limited = await rateLimit(request, env, { scope: "calendar-reminder-cron", limit: 8, windowSeconds: 60 });
  if (limited) return limited;
  const authorization = request.headers.get("Authorization") || "";
  const expected = `Bearer ${env.CALENDAR_CRON_SECRET}`;
  if (!await constantTimeEqual(authorization, expected)) return json({ error: "Accès refusé." }, 401);
  return json(await dispatchCalendarReminders(env.IMMIGRE_DB, env));
}
