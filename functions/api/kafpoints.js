import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { answerGame, createGameSession, gameSession, millionQuestions, millionResult } from "./_game-sessions.js";
import { awardKafpoints, claimWeeklyBonus, claimWeeklyChallenge, ensureKafpointsSchema, equipKafItem, kafDay, kafmillionLeaderboard, kafmillionPlayerProfile, kafmillionRewardStatus, kafpointsDashboard, purchaseKafItem, settleKafmillionRun, startKafmillionRun } from "./_kafpoints.js";

function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }); }

function dailyKafmusicKey(trackId) {
  return `${kafDay()}:${String(trackId || "").trim().slice(0, 150)}`;
}

const KAFMILLION_GAIN_LADDER = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 750, 1000];
const KAFMILLION_GAINS = new Set(KAFMILLION_GAIN_LADDER);

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const url = new URL(request.url);
  if (url.searchParams.get("view") === "kafmillion-leaderboard") return json({ leaderboard: await kafmillionLeaderboard(env.IMMIGRE_DB) });
  if (url.searchParams.get("view") === "kafmillion-profile") {
    const userId = String(url.searchParams.get("userId") || "").trim().slice(0, 120);
    if (!userId) return json({ error: "Profil Kafmillion introuvable." }, 400);
    const profile = await kafmillionPlayerProfile(env.IMMIGRE_DB, userId);
    return profile ? json({ profile }) : json({ error: "Profil Kafmillion introuvable." }, 404);
  }
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  if (url.searchParams.get("view") === "kafmillion-rewards") return json(await kafmillionRewardStatus(env.IMMIGRE_DB, user.id));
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
    let result;
    if (body.action === "claim-daily-app-open") result = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "daily-app-open", referenceKey: kafDay(), points: 10, label: "Ouverture quotidienne d’Immigré App", maxAwardsPerDay: 1 });
    else if (body.action === "claim-daily-kafmusic") {
      const trackId = String(body.trackId || "").trim().slice(0, 180);
      const listenSessionId = String(body.listenSessionId || "").trim();
      if (!trackId || !/^[a-z0-9-]{16,80}$/i.test(listenSessionId)) return json({ error: "Écoute la moitié du titre sans avancer pour valider la Kafmusique." }, 400);
      const session = await env.IMMIGRE_DB.prepare("SELECT track_id, track_title, invalidated_at, rewarded_at, listened_seconds, duration_seconds, expires_at FROM community_listening_sessions WHERE id = ? AND user_id = ? LIMIT 1")
        .bind(listenSessionId, user.id).first();
      const listenedEnough = Number(session?.duration_seconds || 0) > 0 && Number(session?.listened_seconds || 0) >= Number(session.duration_seconds) / 2;
      if (!session || session.track_id !== trackId || session.invalidated_at || !session.rewarded_at || !listenedEnough || Date.parse(session.expires_at || "") <= Date.now()) {
        return json({ error: "La Kafmusique doit être écoutée au moins jusqu'à la moitié, sans avancer dans le titre." }, 409);
      }
      const trackTitle = String(session.track_title || trackId).trim().replace(/\s+/g, " ").slice(0, 80);
      result = await awardKafpoints(env.IMMIGRE_DB, { userId: user.id, action: "daily-kafmusic", referenceKey: dailyKafmusicKey(trackId), points: 20, label: `Kafmusique du jour : ${trackTitle}`, maxAwardsPerDay: 1 });
    }
    else if (body.action === "purchase-item") result = await purchaseKafItem(env.IMMIGRE_DB, user.id, String(body.itemId || ""));
    else if (body.action === "equip-item") result = await equipKafItem(env.IMMIGRE_DB, user.id, String(body.itemId || ""));
    else if (body.action === "claim-weekly-challenge") result = await claimWeeklyChallenge(env.IMMIGRE_DB, user.id, String(body.challengeId || ""));
    else if (body.action === "claim-weekly-bonus") result = await claimWeeklyBonus(env.IMMIGRE_DB, user.id);
    else if (body.action === "start-kafmillion-run") {
      const questions = await millionQuestions(env, request, body.themes);
      const started = await startKafmillionRun(env.IMMIGRE_DB, { userId: user.id, limit: 3 });
      await createGameSession(env.IMMIGRE_DB, user.id, "million", questions, started.runId);
      const rewardStatus = await kafmillionRewardStatus(env.IMMIGRE_DB, user.id, 3);
      result = { ...started, questions, ...rewardStatus, rewardLimit: rewardStatus.limit, rewardLimitReached: rewardStatus.remaining === 0 };
      return json({ ok: true, result });
    }
    else if (body.action === "answer-kafmillion") {
      const run = await env.IMMIGRE_DB.prepare("SELECT status FROM community_kafmillion_runs WHERE run_id = ? AND user_id = ?").bind(body.runId, user.id).first();
      if (!run || run.status !== "active") return json({ error: "Cette partie n'est plus active." }, 409);
      return json({ ok: true, result: await answerGame(env.IMMIGRE_DB, user.id, "million", body) });
    }
    else if (body.action === "claim-kafmillion-result") {
      const gain = Math.trunc(Number(body.gain));
      const runId = String(body.runId || "").trim();
      if (!KAFMILLION_GAINS.has(gain) || !/^[a-z0-9-]{16,80}$/i.test(runId)) return json({ error: "Résultat Kafmillion invalide." }, 400);
      const correctAnswers = Math.max(0, Math.min(15, Math.trunc(Number(body.correctAnswers) || 0)));
      const reachedQuestion = Math.max(1, Math.min(15, Math.trunc(Number(body.reachedQuestion) || 1)));
      const reachedTier = Math.max(1, Math.min(3, Math.trunc(Number(body.reachedTier) || 1)));
      const outcome = ["victory", "defeat", "quit"].includes(body.outcome) ? body.outcome : "defeat";
      const used = { fifty: body.used?.fifty === true, phone: body.used?.phone === true, audience: body.used?.audience === true };
      const maxGain = KAFMILLION_GAIN_LADDER[Math.min(15, correctAnswers)] || 0;
      if (gain > maxGain || (outcome === "victory" && (correctAnswers !== 15 || gain !== 1000))) return json({ error: "Résultat Kafmillion incohérent." }, 400);
      const verified = millionResult(await gameSession(env.IMMIGRE_DB, user.id, runId, "million"));
      const recorded = await settleKafmillionRun(env.IMMIGRE_DB, { runId, userId: user.id, ...verified, used });
      if (!recorded.accepted) return json({ error: recorded.abandoned ? "Cette partie a été interrompue et la tentative a déjà été consommée." : "Partie Kafmillion introuvable." }, 409);
      const rewardStatus = await kafmillionRewardStatus(env.IMMIGRE_DB, user.id, 3);
      result = { ...recorded, ...rewardStatus, rewardLimit: rewardStatus.limit, rewardLimitReached: rewardStatus.remaining === 0 };
    }
    else return json({ error: "Action Kafpoints inconnue." }, 400);
    return json({ ok: true, result, ...(await kafpointsDashboard(env.IMMIGRE_DB, user.id)) });
  } catch (error) { return json({ error: error?.message || "Action Kafpoints impossible." }, error.status || 400); }
}
