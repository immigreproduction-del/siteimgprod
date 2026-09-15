const schemaByDatabase = new WeakMap();

const DEFAULT_SETTINGS = Object.freeze({
  kafmillionDailyLimit: 3,
});

function parseJson(value, fallback = {}) {
  try {
    return JSON.parse(String(value || ""));
  } catch {
    return fallback;
  }
}

export async function ensureAdminControlSchema(db) {
  if (!db) throw new Error("Base D1 absente.");
  if (schemaByDatabase.has(db)) return schemaByDatabase.get(db);
  const promise = (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_operations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      audience TEXT NOT NULL DEFAULT 'all',
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      config_json TEXT NOT NULL DEFAULT '{}',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_settings (
      setting_key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_audit_log (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_admin_announcement_drafts (
      user_id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`).run();
    await db.prepare("CREATE INDEX IF NOT EXISTS idx_admin_operations_active ON community_admin_operations(status, starts_at, ends_at)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON community_admin_audit_log(created_at DESC)").run();
    const now = new Date().toISOString();
    await db.prepare(`INSERT OR IGNORE INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('game-control', ?, 'system', ?)`).bind(JSON.stringify(DEFAULT_SETTINGS), now).run();
    await db.prepare(`INSERT OR IGNORE INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('mission-control', '{"day":"","missionIds":[]}', 'system', ?)`).bind(now).run();
    await db.prepare(`INSERT OR IGNORE INTO community_admin_operations
      (id, type, title, status, audience, starts_at, ends_at, config_json, created_by, created_at, updated_at)
      VALUES ('kafmillion-bonus-2026-09-04', 'kafmillion_bonus', '3 parties Kafmillion offertes', 'active', 'all',
      '2026-09-03T22:00:00.000Z', '2026-09-04T22:00:00.000Z', '{"games":3}', 'system', ?, ?)`).bind(now, now).run();
  })().catch((error) => {
    schemaByDatabase.delete(db);
    throw error;
  });
  schemaByDatabase.set(db, promise);
  return promise;
}

export async function adminGameSettings(db) {
  await ensureAdminControlSchema(db);
  const row = await db.prepare("SELECT value_json FROM community_admin_settings WHERE setting_key = 'game-control'").bind().first();
  const stored = parseJson(row?.value_json, {});
  return {
    kafmillionDailyLimit: Math.max(1, Math.min(20, Math.trunc(Number(stored.kafmillionDailyLimit) || DEFAULT_SETTINGS.kafmillionDailyLimit))),
  };
}

export async function adminMissionControl(db) {
  await ensureAdminControlSchema(db);
  const row = await db.prepare("SELECT value_json FROM community_admin_settings WHERE setting_key = 'mission-control'").bind().first();
  const stored = parseJson(row?.value_json, {});
  return {
    day: /^\d{4}-\d{2}-\d{2}$/.test(String(stored.day || "")) ? stored.day : "",
    missionIds: Array.isArray(stored.missionIds) ? [...new Set(stored.missionIds.map(String))].slice(0, 5) : [],
  };
}

export async function activeAdminOperations(db, value = new Date()) {
  await ensureAdminControlSchema(db);
  const now = new Date(value).toISOString();
  const result = await db.prepare(`SELECT id, type, title, audience, starts_at, ends_at, config_json, updated_at
    FROM community_admin_operations
    WHERE status = 'active' AND starts_at <= ? AND ends_at > ?
    ORDER BY created_at ASC`).bind(now, now).all();
  return (result.results || []).map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    audience: row.audience,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    config: parseJson(row.config_json, {}),
    updatedAt: row.updated_at || row.starts_at,
  }));
}

export async function adminRuntimeControl(db, value = new Date()) {
  const [settings, operations] = await Promise.all([
    adminGameSettings(db),
    activeAdminOperations(db, value),
  ]);
  const bonusGames = operations
    .filter((operation) => operation.type === "kafmillion_bonus")
    .reduce((total, operation) => total + Math.max(0, Math.trunc(Number(operation.config.games) || 0)), 0);
  const multiplier = operations
    .filter((operation) => operation.type === "kafpoints_multiplier")
    .reduce((current, operation) => Math.max(current, Number(operation.config.multiplier) || 1), 1);
  return {
    ...settings,
    bonusGames: Math.min(50, bonusGames),
    kafpointsMultiplier: Math.max(1, Math.min(5, multiplier)),
    operations,
  };
}

export function parseAdminDetails(value) {
  return parseJson(value, {});
}
