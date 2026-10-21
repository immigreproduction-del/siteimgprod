import { ensureKafpointsSchema, kafmillionRewardStatus, settleKafmillionRun, startKafmillionRun } from "./_kafpoints.js";

// Résultats d'une partie en ligne, envoyés par le serveur online (autre compte Cloudflare) et signés
// avec le même secret que les tickets. Chaque joueur est crédité comme une partie solo de QVGDK :
// historique, classement, et Kafpoints dans la limite de parties récompensées par jour.
const LADDER = [0, 1, 2, 5, 10, 20, 40, 50, 75, 100, 200, 300, 400, 500, 750, 1000];
const MAX_AGE_MS = 10 * 60 * 1000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=")), (char) => char.charCodeAt(0));

async function validSignature(body, signature, secret) {
  if (!signature || !secret) return false;
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), encoder.encode(body));
  } catch {
    return false;
  }
}

// Un résultat ne peut pas annoncer plus que ce que les bonnes réponses permettent.
function cleanPlayer(row) {
  const userId = String(row?.userId || "").slice(0, 120);
  const correctAnswers = Math.max(0, Math.min(15, Math.trunc(Number(row?.correctAnswers) || 0)));
  const outcome = ["victory", "defeat", "quit"].includes(row?.outcome) ? row.outcome : "quit";
  let gain = Math.trunc(Number(row?.gain) || 0);
  if (!LADDER.includes(gain) || gain > LADDER[correctAnswers]) gain = 0;
  if (outcome === "victory" && (correctAnswers !== 15 || gain !== 1000)) return null;
  return {
    userId, gain, correctAnswers, outcome,
    reachedQuestion: Math.max(1, Math.min(15, Math.trunc(Number(row?.reachedQuestion) || 1))),
    reachedTier: Math.max(1, Math.min(3, Math.trunc(Number(row?.reachedTier) || 1))),
    used: { fifty: row?.used?.fifty === true, phone: row?.used?.phone === true, audience: row?.used?.audience === true },
  };
}

export async function onRequestPost({ request, env }) {
  const db = env.IMMIGRE_DB;
  if (!db || !env.ONLINE_TICKET_SECRET) return json({ error: "Indisponible." }, 503);
  const raw = await request.text();
  if (raw.length > 16 * 1024) return json({ error: "Trop gros." }, 413);
  if (!(await validSignature(raw, request.headers.get("X-Online-Signature"), env.ONLINE_TICKET_SECRET))) return json({ error: "Signature invalide." }, 401);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "JSON invalide." }, 400); }
  const gameId = String(body.gameId || "");
  if (body.kind !== "qvgdk" || !/^[a-z0-9-]{16,80}$/i.test(gameId) || Math.abs(Date.now() - Number(body.at)) > MAX_AGE_MS) return json({ error: "Résultat invalide." }, 400);
  const players = (Array.isArray(body.players) ? body.players : []).slice(0, 8).map(cleanPlayer).filter((row) => row?.userId);

  await ensureKafpointsSchema(db);
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_online_qvgdk_results (
    game_id TEXT NOT NULL, user_id TEXT NOT NULL, run_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(game_id, user_id)
  )`).run();

  const results = {};
  for (const player of players) {
    const exists = await db.prepare("SELECT id FROM community_users WHERE id = ?").bind(player.userId).first();
    if (!exists) continue;
    // Déjà réglé (le serveur online a réessayé) : on renvoie le même résultat sans recréditer.
    const done = await db.prepare("SELECT run_id FROM community_online_qvgdk_results WHERE game_id = ? AND user_id = ?").bind(gameId, player.userId).first();
    let settled;
    if (done) settled = await settleKafmillionRun(db, { runId: done.run_id, ...player });
    else {
      const started = await startKafmillionRun(db, { userId: player.userId, limit: 3 });
      await db.prepare("INSERT OR IGNORE INTO community_online_qvgdk_results (game_id, user_id, run_id, created_at) VALUES (?, ?, ?, ?)")
        .bind(gameId, player.userId, started.runId, new Date().toISOString()).run();
      settled = await settleKafmillionRun(db, { runId: started.runId, ...player });
    }
    const status = await kafmillionRewardStatus(db, player.userId, 3);
    results[player.userId] = { gain: player.gain, awarded: Number(settled.awarded || 0), remaining: status.remaining, limit: status.limit };
  }
  return json({ ok: true, results });
}

export const onRequestGet = () => json({ error: "Méthode non autorisée." }, 405);
