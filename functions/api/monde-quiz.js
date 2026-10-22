import { balanceOf, ensureMondeSchema, validOnlineSignature } from "./_monde.js";
import { awardKafpoints, ensureKafpointsSchema } from "./_kafpoints.js";

// Quiz du plateau du Kafmonde, réglé par le serveur online (autre compte Cloudflare) et signé avec le même
// secret que les tickets : les Kafpoints de chaque candidat (10 par bonne réponse, 50 de plus au gagnant).
// 3 parties récompensées par jour et par joueur ; une partie rejouée renvoie le même résultat sans recréditer.
const MAX_AGE_MS = 10 * 60 * 1000;
const DAILY_GAMES = 3;
const QUESTIONS = 5;
const POINT = 10;
const WIN = 50;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestPost({ request, env }) {
  const db = env.IMMIGRE_DB;
  if (!db || !env.ONLINE_TICKET_SECRET) return json({ error: "Indisponible." }, 503);
  const raw = await request.text();
  if (raw.length > 8 * 1024) return json({ error: "Trop gros." }, 413);
  if (!(await validOnlineSignature(raw, request.headers.get("X-Online-Signature"), env.ONLINE_TICKET_SECRET))) return json({ error: "Signature invalide." }, 401);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "JSON invalide." }, 400); }
  const game = String(body.game || "");
  if (body.kind !== "monde-quiz" || !/^[a-z0-9]{1,12}:\d{10,16}$/.test(game) || Math.abs(Date.now() - Number(body.at)) > MAX_AGE_MS) return json({ error: "Envoi invalide." }, 400);

  await ensureKafpointsSchema(db);
  await ensureMondeSchema(db);
  // La partie est réservée avant d'être créditée : un renvoi qui arrive pendant le calcul ne recrédite pas.
  const batch = `quiz:${game}`;
  const now = new Date();
  const claim = await db.prepare("INSERT OR IGNORE INTO community_monde_batches (batch_id, results_json, created_at) VALUES (?, '{}', ?)").bind(batch, now.toISOString()).run();
  if (!Number(claim.meta?.changes || 0)) {
    const done = await db.prepare("SELECT results_json FROM community_monde_batches WHERE batch_id = ?").bind(batch).first();
    return json({ ok: true, results: JSON.parse(done?.results_json || "{}") });
  }

  const results = {};
  for (const row of (Array.isArray(body.players) ? body.players : []).slice(0, 8)) {
    const userId = String(row?.userId || "").slice(0, 120);
    const correct = Math.trunc(Number(row?.correct) || 0);
    const kafpoints = Math.trunc(Number(row?.kafpoints) || 0);
    // Seulement ce que le quiz peut donner : 10 par bonne réponse, avec ou sans la prime du gagnant.
    if (!userId || results[userId] || correct < 0 || correct > QUESTIONS || (kafpoints !== correct * POINT && kafpoints !== correct * POINT + WIN)) continue;
    const exists = await db.prepare("SELECT id FROM community_users WHERE id = ?").bind(userId).first();
    if (!exists) continue;
    // Une partie sans Kafpoints ne compte pas dans les 3 du jour.
    const award = kafpoints > 0
      ? await awardKafpoints(db, { userId, action: "monde-quiz", referenceKey: game, points: kafpoints, label: "Quiz du plateau", maxAwardsPerDay: DAILY_GAMES })
      : { awarded: 0, capped: false };
    results[userId] = { credited: award.awarded, capped: Boolean(award.capped), balance: await balanceOf(db, userId) };
  }
  await db.batch([
    db.prepare("UPDATE community_monde_batches SET results_json = ? WHERE batch_id = ?").bind(JSON.stringify(results), batch),
    db.prepare("DELETE FROM community_monde_batches WHERE created_at < ?").bind(new Date(now.getTime() - 86400000).toISOString()),
  ]);
  return json({ ok: true, results });
}

export const onRequestGet = () => json({ error: "Méthode non autorisée." }, 405);
