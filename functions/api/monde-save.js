import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { validCarnet, readCarnet, writeCarnet } from "./_monde-carnet.js";

// Kafmonde : ma sauvegarde, qui me suit d'un appareil à l'autre (apparence, sac, faim et soif, dernier endroit,
// bonbons et chocolats de saison). Le monde la garde dans le navigateur et la recopie ici (monde/compte.js) :
// GET la rend, POST la remplace si elle est plus récente. Un simple bloc par compte : rien ne s'y paie, les
// achats passent toujours par /api/monde.
const MAX_BYTES = 24 * 1024;
const KEEP = /^(monde-look|monde-look-auto|monde-place|monde-besoins-[^\s]{1,100}|monde-sac-[^\s]{1,100}|kafmonde-(bonbons|chocolats)-\d{4})$/;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS community_monde_saves (user_id TEXT PRIMARY KEY, data_json TEXT NOT NULL, at INTEGER NOT NULL, updated_at TEXT NOT NULL)").run();
  schemaReady = true;
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  await ensureSchema(env.IMMIGRE_DB);
  const row = await env.IMMIGRE_DB.prepare("SELECT data_json, at FROM community_monde_saves WHERE user_id = ?").bind(user.id).first();
  let data = null;
  try { data = row ? JSON.parse(row.data_json) : null; } catch {}
  const result = { at: Number(row?.at || 0), data };
  if (request.headers.get("X-Kaf-Carnet") === "1") {
    // Un problème sur le carnet ne doit pas bloquer la reprise du personnage.
    try { result.carnet = await readCarnet(env.IMMIGRE_DB, user.id); }
    catch { result.carnet = null; }
  }
  return json(result);
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "monde-save", limit: 20, windowSeconds: 60, subject: user.id });
  if (limited) return json({ error: "Doucement." }, 429);
  const body = await readLimitedJson(request, MAX_BYTES);
  if (body?.carnet !== undefined) {
    if (!validCarnet(body.carnet, user.id)) return json({ error: "Carnet illisible." }, 400);
    if (body.data === undefined) {
      await writeCarnet(env.IMMIGRE_DB, user.id, body.carnet);
      return json({ ok: true });
    }
  }
  const at = Math.floor(Number(body.at));
  if (!Number.isFinite(at) || at <= 0 || at > Date.now() + 86_400_000 || !body.data || typeof body.data !== "object") return json({ error: "Sauvegarde illisible." }, 400);
  // Seules les clés connues, en texte court : le reste est ignoré.
  const data = {};
  for (const [key, value] of Object.entries(body.data)) if (KEEP.test(key) && typeof value === "string" && value.length <= 4096) data[key] = value;
  await ensureSchema(env.IMMIGRE_DB);
  // Une copie plus ancienne (un autre appareil resté ouvert) n'écrase pas la plus récente.
  await env.IMMIGRE_DB.prepare(`INSERT INTO community_monde_saves (user_id, data_json, at, updated_at) VALUES (?1, ?2, ?3, ?4)
    ON CONFLICT(user_id) DO UPDATE SET data_json = excluded.data_json, at = excluded.at, updated_at = excluded.updated_at
    WHERE excluded.at >= community_monde_saves.at`).bind(user.id, JSON.stringify(data), at, new Date().toISOString()).run();
  if (body.carnet) await writeCarnet(env.IMMIGRE_DB, user.id, body.carnet);
  return json({ ok: true });
}
