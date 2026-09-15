import { adminAuthorized, adminMemberState, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base D1 absente." }, 503);
  const state = await adminMemberState(request, env);
  return json({ eligible: state.eligible, enrolled: state.enrolled, authorized: state.authorized });
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  const limited = await rateLimit(request, env, { scope: "admin-enrollment", limit: 5, windowSeconds: 900 });
  if (limited) return limited;
  if (!env.IMMIGRE_DB) return json({ error: "Base D1 absente." }, 503);
  const state = await adminMemberState(request, env);
  if (!state.eligible) return json({ error: "Session du compte Luigi requise." }, 403);
  if (state.authorized) return json({ ok: true, authorized: true });
  const body = await readLimitedJson(request, 4096);
  if (!(await adminAuthorized(env, body.username, body.password))) {
    return json({ error: "Identifiants admin incorrects." }, 401);
  }

  const db = env.IMMIGRE_DB;
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_owner (
    singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    enrolled_at TEXT NOT NULL
  )`).run();
  await db.prepare(`INSERT INTO community_admin_owner (singleton, user_id, username, enrolled_at)
    VALUES (1, ?, ?, ?)
    ON CONFLICT(singleton) DO UPDATE SET user_id = excluded.user_id,
      username = excluded.username, enrolled_at = excluded.enrolled_at`)
    .bind(state.user.id, state.user.username, new Date().toISOString()).run();
  const current = await adminMemberState(request, env);
  if (!current.authorized) return json({ error: "Association admin indisponible." }, 503);
  return json({ ok: true, authorized: true });
}
