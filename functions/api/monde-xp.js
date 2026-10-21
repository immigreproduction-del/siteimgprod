import { addActivity, ensureMondeSchema, validOnlineSignature } from "./_monde.js";
import { ensureKafpointsSchema } from "./_kafpoints.js";

// Activité dans le Kafmonde, envoyée par le serveur online (autre compte Cloudflare) et signée avec le
// même secret que les tickets : des tranches de 30 s éveillées par joueur. Un envoi rejoué renvoie le
// même résultat sans recréditer.
const MAX_AGE_MS = 10 * 60 * 1000;
const MAX_UNITS = 120;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestPost({ request, env }) {
  const db = env.IMMIGRE_DB;
  if (!db || !env.ONLINE_TICKET_SECRET) return json({ error: "Indisponible." }, 503);
  const raw = await request.text();
  if (raw.length > 16 * 1024) return json({ error: "Trop gros." }, 413);
  if (!(await validOnlineSignature(raw, request.headers.get("X-Online-Signature"), env.ONLINE_TICKET_SECRET))) return json({ error: "Signature invalide." }, 401);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "JSON invalide." }, 400); }
  const batch = String(body.batch || "");
  if (body.kind !== "monde-xp" || !/^[a-z0-9-]{16,80}$/i.test(batch) || Math.abs(Date.now() - Number(body.at)) > MAX_AGE_MS) return json({ error: "Envoi invalide." }, 400);

  await ensureKafpointsSchema(db);
  await ensureMondeSchema(db);
  // L'envoi est réservé avant d'être compté : un renvoi qui arrive pendant le calcul ne recrédite pas.
  const now = new Date();
  const claim = await db.prepare("INSERT OR IGNORE INTO community_monde_batches (batch_id, results_json, created_at) VALUES (?, '{}', ?)").bind(batch, now.toISOString()).run();
  if (!Number(claim.meta?.changes || 0)) {
    const done = await db.prepare("SELECT results_json FROM community_monde_batches WHERE batch_id = ?").bind(batch).first();
    return json({ ok: true, results: JSON.parse(done?.results_json || "{}") });
  }

  const results = {};
  for (const row of (Array.isArray(body.players) ? body.players : []).slice(0, 40)) {
    const userId = String(row?.userId || "").slice(0, 120);
    const units = Math.trunc(Number(row?.units) || 0);
    if (!userId || units < 1 || units > MAX_UNITS || results[userId]) continue;
    const exists = await db.prepare("SELECT id FROM community_users WHERE id = ?").bind(userId).first();
    if (exists) results[userId] = await addActivity(db, userId, units);
  }
  await db.batch([
    db.prepare("UPDATE community_monde_batches SET results_json = ? WHERE batch_id = ?").bind(JSON.stringify(results), batch),
    db.prepare("DELETE FROM community_monde_batches WHERE created_at < ?").bind(new Date(now.getTime() - 86400000).toISOString()),
  ]);
  return json({ ok: true, results });
}

export const onRequestGet = () => json({ error: "Méthode non autorisée." }, 405);
