let schemaPromise = null;

const MISSIONS = [
  { action: "daily-app-open", label: "Lancer Immigré App", goal: 1, points: 10 },
  { action: "daily-vote", label: "Participer au vote du jour", goal: 1, points: 5 },
  { action: "social-post", label: "Publier sur le Social", goal: 1, points: 30 },
  { action: "social-comment", label: "Commenter sur le Social", goal: 3, points: 5 },
];

export async function ensureKafpointsSchema(db) {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_ledger (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        reference_key TEXT NOT NULL,
        points INTEGER NOT NULL,
        label TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(user_id, action, reference_key)
      )`).run();
      await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_user_date_idx ON community_kafpoints_ledger(user_id, created_at DESC)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_action_date_idx ON community_kafpoints_ledger(user_id, action, created_at DESC)").run();
    })().catch((error) => { schemaPromise = null; throw error; });
  }
  return schemaPromise;
}

export function kafDay(value = new Date()) {
  return value.toISOString().slice(0, 10);
}

export async function awardKafpoints(db, { userId, action, referenceKey, points, label, maxAwardsPerDay = 0 }) {
  if (!db || !userId || !action || !referenceKey || !Number.isFinite(Number(points)) || Number(points) <= 0) return { awarded: 0 };
  await ensureKafpointsSchema(db);
  const now = new Date().toISOString();
  if (maxAwardsPerDay > 0) {
    const dayStart = `${kafDay()}T00:00:00.000Z`;
    const count = await db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = ? AND created_at >= ?")
      .bind(userId, action, dayStart).first();
    if (Number(count?.count || 0) >= maxAwardsPerDay) return { awarded: 0, capped: true };
  }
  const result = await db.prepare(`INSERT OR IGNORE INTO community_kafpoints_ledger
    (id, user_id, action, reference_key, points, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), userId, action, String(referenceKey).slice(0, 180), Math.trunc(Number(points)), String(label || action).slice(0, 120), now).run();
  return { awarded: Number(result.meta?.changes || 0) ? Math.trunc(Number(points)) : 0 };
}

export async function kafpointsDashboard(db, userId) {
  await ensureKafpointsSchema(db);
  const dayStart = `${kafDay()}T00:00:00.000Z`;
  const [balance, today, history, counts, leaders] = await Promise.all([
    db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ?").bind(userId).first(),
    db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first(),
    db.prepare("SELECT action, points, label, created_at FROM community_kafpoints_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").bind(userId).all(),
    db.prepare("SELECT action, COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? GROUP BY action").bind(userId, dayStart).all(),
    db.prepare(`SELECT l.user_id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, SUM(l.points) AS total
      FROM community_kafpoints_ledger l JOIN community_users u ON u.id = l.user_id
      GROUP BY l.user_id, u.username, u.display_name, u.avatar_url ORDER BY total DESC, display_name ASC LIMIT 10`).all(),
  ]);
  const countByAction = new Map((counts.results || []).map((row) => [row.action, Number(row.count || 0)]));
  return {
    balance: Number(balance?.total || 0),
    today: Number(today?.total || 0),
    missions: MISSIONS.map((mission) => ({ ...mission, progress: Math.min(mission.goal, countByAction.get(mission.action) || 0), complete: (countByAction.get(mission.action) || 0) >= mission.goal })),
    history: history.results || [],
    leaderboard: (leaders.results || []).map((row, index) => ({ rank: index + 1, userId: row.user_id, username: row.username, displayName: row.display_name, avatarUrl: row.avatar_url || "", points: Number(row.total || 0), isMe: row.user_id === userId })),
  };
}
