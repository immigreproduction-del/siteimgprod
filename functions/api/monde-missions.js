import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { balanceOf } from "./_monde.js";
import { claimMission, missionState } from "./_monde-missions.js";

// Kafmonde — les missions du jour (le catalogue et le tirage : _monde-missions.js). GET = mes 3 missions du jour ;
// POST { action: "claim", id } = une mission réussie, payée une fois (20 Kafpoints, 30 de bonus avec la troisième).
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  return json(await missionState(env.IMMIGRE_DB, user.id));
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.IMMIGRE_DB) return json({ error: "Les missions dorment pour l'instant." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const body = await readLimitedJson(request, 1024);
  if (body.action !== "claim" || typeof body.id !== "string" || body.id.length > 40) return json({ error: "Action inconnue." }, 400);
  const limited = await rateLimit(request, env, { scope: "monde-missions", limit: 20, windowSeconds: 60, subject: user.id });
  if (limited) return json({ error: "Doucement." }, 429);
  try {
    const result = await claimMission(env.IMMIGRE_DB, user.id, body.id);
    const [state, balance] = await Promise.all([missionState(env.IMMIGRE_DB, user.id), balanceOf(env.IMMIGRE_DB, user.id)]);
    return json({ ok: true, ...result, balance, state });
  } catch (error) {
    return json({ error: String(error?.message || "Mission impossible.") }, 400);
  }
}
