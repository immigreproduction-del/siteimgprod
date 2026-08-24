import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { awardKafpoints, claimWeeklyBonus, claimWeeklyChallenge, ensureKafpointsSchema, equipKafItem, kafDay, kafpointsDashboard, purchaseKafItem, resetKafmillionRewardsForUser } from "./_kafpoints.js";

function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }); }

function dailyKafmusicKey(trackId) {
  return `${kafDay()}:${String(trackId || "").trim().slice(0, 150)}`;
}

const KAFMILLION_TESTERS = new Set(["luigi", "louisdegigi"]);
const KAFMILLION_REWARDS_ENABLED = false;
const KAFMILLION_GAINS = new Set([1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 1000]);
const normalizeIdentity = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
const isKafmillionTester = (user) => [user?.username, user?.displayName].some((identity) => KAFMILLION_TESTERS.has(normalizeIdentity(identity)));

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  if (isKafmillionTester(user)) await resetKafmillionRewardsForUser(env.IMMIGRE_DB, user.id);
  const url = new URL(request.url);
  if (url.searchParams.get("view") === "daily-kafmusic") {
    await ensureKafpointsSchema(env.IMMIGRE_DB);
    const trackId = String(url.searchParams.get("trackId") || "").trim().slice(0, 150);
    if (!trackId) return json({ claimed: false, reward: null, day: kafDay() });
    const reward = await env.IMMIGRE_DB.prepare("SELECT label, created_at FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'daily-kafmusic' AND reference_key = ? LIMIT 1")
      .bind(user.id, dailyKafmusicKey(trackId)).first();
    return json({ claimed: Boolean(reward), reward: reward || null, day: kafDay(), trackId });
  }
  return json(await kafpointsDashboard(env.IMMIGRE_DB, user.id));
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env); if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "kafpoints-actions", limit: 20, windowSeconds: 60, subject: user.id }); if (limited) return limited;
  const body = await readLimitedJson(request, 4096);
  try {
    await ensureKafpointsSchema(env.IMMIGRE_DB);
    if (isKafmillionTester(user)) await resetKafmillionRewardsForUser(env.IMMIGRE_DB, user.id);
    let result;
    if (body.action === "claim-daily-app-open") result = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "daily-app-open", referenceKey: kafDay(), points: 10, label: "Ouverture quotidienne d’Immigré App", maxAwardsPerDay: 1 });
    else if (body.action === "claim-daily-kafmusic") {
      const trackId = String(body.trackId || "").trim().slice(0, 180);
      const trackTitle = String(body.trackTitle || "").trim().replace(/\s+/g, " ").slice(0, 80);
      if (!trackId || !trackTitle || body.completed !== true) return json({ error: "La Kafmusique doit être écoutée en entier." }, 400);
      result = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "daily-kafmusic", referenceKey: dailyKafmusicKey(trackId), points: 20, label: `Kafmusique du jour : ${trackTitle}`, maxAwardsPerDay: 1 });
    }
    else if (body.action === "purchase-item") result = await purchaseKafItem(env.IMMIGRE_DB, user.id, String(body.itemId || ""));
    else if (body.action === "equip-item") result = await equipKafItem(env.IMMIGRE_DB, user.id, String(body.itemId || ""));
    else if (body.action === "claim-weekly-challenge") result = await claimWeeklyChallenge(env.IMMIGRE_DB, user.id, String(body.challengeId || ""));
    else if (body.action === "claim-weekly-bonus") result = await claimWeeklyBonus(env.IMMIGRE_DB, user.id);
    else if (body.action === "claim-kafmillion-result") {
      if (!isKafmillionTester(user)) return json({ error: "La bêta Kafmillion est privée." }, 403);
      if (!KAFMILLION_REWARDS_ENABLED) return json({ error: "Les récompenses Kafpoints sont désactivées pendant la bêta privée." }, 403);
      const gain = Math.trunc(Number(body.gain));
      const runId = String(body.runId || "").trim();
      if (!KAFMILLION_GAINS.has(gain) || !/^[a-z0-9-]{16,80}$/i.test(runId)) return json({ error: "Résultat Kafmillion invalide." }, 400);
      result = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "kafmillion-game", referenceKey: runId, points: gain, label: `Qui veut gagner des Kafpoints : ${gain} KP` });
    }
    else return json({ error: "Action Kafpoints inconnue." }, 400);
    return json({ ok: true, result, ...(await kafpointsDashboard(env.IMMIGRE_DB, user.id)) });
  } catch (error) { return json({ error: error?.message || "Action Kafpoints impossible." }, 400); }
}
