import { rateLimit, readLimitedJson, sameOriginError, secureApiResponse } from "./_security.js";

let schemaReady = false;

function json(data, status = 200) {
  return secureApiResponse(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }));
}

function clean(value, maximum) {
  return String(value || "").replace(/https?:\/\/\S+/gi, "[url]").replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]").slice(0, maximum);
}

function cleanContext(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "{}";
  const safe = {};
  for (const [key, entry] of Object.entries(value).slice(0, 8)) {
    if (["password", "token", "secret", "body", "email"].includes(String(key).toLowerCase())) continue;
    safe[clean(key, 40)] = typeof entry === "number" || typeof entry === "boolean" ? entry : clean(entry, 120);
  }
  return JSON.stringify(safe).slice(0, 1200);
}

async function ensureSchema(db) {
  if (schemaReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_client_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    surface TEXT NOT NULL,
    platform TEXT NOT NULL,
    path TEXT NOT NULL,
    message TEXT NOT NULL,
    context_json TEXT NOT NULL,
    runtime_version TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_client_events_created_at ON community_client_events(created_at)").run();
  schemaReady = true;
}

export async function onRequestPost(context) {
  const originError = sameOriginError(context.request);
  if (originError) return secureApiResponse(originError);
  const limited = await rateLimit(context.request, context.env, { scope: "client-events", limit: 12, windowSeconds: 60 });
  if (limited) return secureApiResponse(limited);
  const body = await readLimitedJson(context.request, 48 * 1024);
  const events = Array.isArray(body.events) ? body.events.slice(0, 20) : [];
  if (!events.length) return json({ accepted: 0 });
  const db = context.env.IMMIGRE_DB;
  if (!db) return json({ accepted: events.length, stored: false }, 202);
  await ensureSchema(db);
  const runtimeVersion = clean(body.runtimeVersion, 60);
  const statements = events.map((event) => db.prepare(`INSERT OR IGNORE INTO community_client_events
    (id, event_type, surface, platform, path, message, context_json, runtime_version, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      clean(event.id || crypto.randomUUID(), 80),
      clean(event.type, 48),
      clean(event.surface, 20),
      clean(event.platform, 24),
      clean(event.path, 100),
      clean(event.message, 260),
      cleanContext(event.detail),
      runtimeVersion,
      Number.isFinite(Date.parse(event.createdAt)) ? new Date(event.createdAt).toISOString() : new Date().toISOString(),
    ));
  await db.batch(statements);
  if (Math.random() < 0.03) {
    const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString();
    await db.prepare("DELETE FROM community_client_events WHERE created_at < ?").bind(cutoff).run();
  }
  return json({ accepted: statements.length, stored: true });
}

export async function onRequest(context) {
  if (context.request.method === "POST") return onRequestPost(context);
  return json({ error: "Method not allowed" }, 405);
}
