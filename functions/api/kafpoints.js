import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { awardKafpoints, kafDay, kafpointsDashboard } from "./_kafpoints.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  return json(await kafpointsDashboard(env.IMMIGRE_DB, user.id));
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "kafpoints-claim", limit: 12, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const body = await readLimitedJson(request, 2048);
  if (body.action !== "claim-daily-app-open") return json({ error: "Action Kafpoints inconnue." }, 400);
  const reward = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "daily-app-open", referenceKey: kafDay(), points: 10, label: "Ouverture quotidienne d’Immigré App", maxAwardsPerDay: 1 });
  return json({ ok: true, reward, ...(await kafpointsDashboard(env.IMMIGRE_DB, user.id)) });
}
