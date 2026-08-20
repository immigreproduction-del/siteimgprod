let schemaPromise = null;

const DAILY_MISSIONS = [
  { action: "daily-app-open", label: "Lancer Immigré App", goal: 1, points: 10 },
  { action: "daily-vote", label: "Participer au vote du jour", goal: 1, points: 5 },
  { action: "social-post", label: "Publier sur le Social", goal: 1, points: 30 },
  { action: "social-comment", label: "Commenter sur le Social", goal: 3, points: 5 },
];

export const KAF_LEVELS = [
  { level: 1, name: "Kafnovice", min: 0 }, { level: 2, name: "Kafinitié", min: 100 },
  { level: 3, name: "Kafhabitué", min: 250 }, { level: 4, name: "Kafconfirmé", min: 500 },
  { level: 5, name: "Kaflégende", min: 900 }, { level: 6, name: "Kafmonarque", min: 1500 },
  { level: 7, name: "Kafultime", min: 2500 },
];

export const SHOP_ITEMS = [
  { id: "title-kafologue", type: "title", name: "Kafologue officiel", description: "Un titre de profil parfaitement sérieux.", cost: 120, icon: "K", accent: "#ffd32e" },
  { id: "title-zouille", type: "title", name: "Zouille certifiée", description: "Le titre réservé aux gens de goût.", cost: 220, icon: "Z", accent: "#ff6845" },
  { id: "frame-keur", type: "frame", name: "Cadre Keur keur", description: "Une bordure rose animée autour de ton avatar.", cost: 300, icon: "♥", accent: "#ff4fa3" },
  { id: "frame-gold", type: "frame", name: "Cadre Kaflégende", description: "Doré, lumineux et impossible à rater.", cost: 650, icon: "★", accent: "#ffd32e" },
  { id: "theme-neon", type: "theme", name: "Thème Kafnéon", description: "Une ambiance violette et électrique pour ton espace.", cost: 450, icon: "✦", accent: "#a95cff" },
  { id: "badge-founder", type: "badge", name: "Badge Bêta 1.2.8", description: "Souvenir de l'arrivée des Kafpoints.", cost: 128, icon: "β", accent: "#55e6b5" },
];

const WEEKLY_CHALLENGES = [
  { id: "social-2", action: "social-post", label: "Publier 2 fois sur le Social", goal: 2, reward: 35 },
  { id: "comments-5", action: "social-comment", label: "Écrire 5 commentaires", goal: 5, reward: 25 },
  { id: "open-4", action: "daily-app-open", label: "Ouvrir l'app 4 jours", goal: 4, reward: 35 },
  { id: "vote-3", action: "daily-vote", label: "Voter 3 jours", goal: 3, reward: 25 },
  { id: "blindtest-3", action: "blindtest-score", label: "Terminer 3 Kafblindtests", goal: 3, reward: 40 },
];

export async function ensureKafpointsSchema(db) {
  if (!schemaPromise) schemaPromise = (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_ledger (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, action TEXT NOT NULL, reference_key TEXT NOT NULL, points INTEGER NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id, action, reference_key))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_purchases (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, item_id TEXT NOT NULL, cost INTEGER NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id, item_id))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_inventory (user_id TEXT NOT NULL, item_id TEXT NOT NULL, item_type TEXT NOT NULL, equipped INTEGER NOT NULL DEFAULT 0, acquired_at TEXT NOT NULL, PRIMARY KEY(user_id, item_id))`).run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_user_date_idx ON community_kafpoints_ledger(user_id, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_action_date_idx ON community_kafpoints_ledger(user_id, action, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_purchase_user_idx ON community_kafpoints_purchases(user_id, created_at DESC)").run();
  })().catch((error) => { schemaPromise = null; throw error; });
  return schemaPromise;
}

export function kafDay(value = new Date()) { return value.toISOString().slice(0, 10); }
export function kafWeekStart(value = new Date()) { const date = new Date(value); const day = date.getUTCDay() || 7; date.setUTCDate(date.getUTCDate() - day + 1); date.setUTCHours(0, 0, 0, 0); return date.toISOString(); }

function levelFor(total) {
  const current = [...KAF_LEVELS].reverse().find((entry) => total >= entry.min) || KAF_LEVELS[0];
  const next = KAF_LEVELS.find((entry) => entry.min > total) || null;
  return { ...current, next, progress: next ? Math.round(((total - current.min) / (next.min - current.min)) * 100) : 100 };
}

export async function awardKafpoints(db, { userId, action, referenceKey, points, label, maxAwardsPerDay = 0 }) {
  if (!db || !userId || !action || !referenceKey || !Number.isFinite(Number(points)) || Number(points) <= 0) return { awarded: 0 };
  await ensureKafpointsSchema(db);
  const now = new Date().toISOString();
  if (maxAwardsPerDay > 0) {
    const count = await db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = ? AND created_at >= ?").bind(userId, action, `${kafDay()}T00:00:00.000Z`).first();
    if (Number(count?.count || 0) >= maxAwardsPerDay) return { awarded: 0, capped: true };
  }
  const result = await db.prepare(`INSERT OR IGNORE INTO community_kafpoints_ledger (id, user_id, action, reference_key, points, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), userId, action, String(referenceKey).slice(0, 180), Math.trunc(Number(points)), String(label || action).slice(0, 120), now).run();
  return { awarded: Number(result.meta?.changes || 0) ? Math.trunc(Number(points)) : 0 };
}

async function totals(db, userId) {
  const [earned, spent] = await Promise.all([
    db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ?").bind(userId).first(),
    db.prepare("SELECT COALESCE(SUM(cost), 0) AS total FROM community_kafpoints_purchases WHERE user_id = ?").bind(userId).first(),
  ]);
  const lifetime = Number(earned?.total || 0); const spending = Number(spent?.total || 0);
  return { lifetime, spent: spending, balance: Math.max(0, lifetime - spending) };
}

export async function purchaseKafItem(db, userId, itemId) {
  await ensureKafpointsSchema(db);
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item) throw new Error("Objet Kafboutique inconnu.");
  if ((await totals(db, userId)).balance < item.cost) throw new Error("Solde de Kafpoints insuffisant.");
  const now = new Date().toISOString();
  const purchase = await db.prepare(`INSERT OR IGNORE INTO community_kafpoints_purchases (id, user_id, item_id, cost, label, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(points), 0) FROM community_kafpoints_ledger WHERE user_id = ?) - (SELECT COALESCE(SUM(cost), 0) FROM community_kafpoints_purchases WHERE user_id = ?) >= ?`).bind(crypto.randomUUID(), userId, item.id, item.cost, item.name, now, userId, userId, item.cost).run();
  if (!Number(purchase.meta?.changes || 0)) {
    const owned = await db.prepare("SELECT 1 AS owned FROM community_kafpoints_inventory WHERE user_id = ? AND item_id = ?").bind(userId, item.id).first();
    if (owned) throw new Error("Tu possèdes déjà cet objet.");
    throw new Error("Le solde a changé. Réessaie.");
  }
  await db.prepare("INSERT OR IGNORE INTO community_kafpoints_inventory (user_id, item_id, item_type, equipped, acquired_at) VALUES (?, ?, ?, 0, ?)").bind(userId, item.id, item.type, now).run();
  return { purchased: item };
}

export async function equipKafItem(db, userId, itemId) {
  await ensureKafpointsSchema(db);
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId); if (!item) throw new Error("Objet inconnu.");
  const owned = await db.prepare("SELECT equipped FROM community_kafpoints_inventory WHERE user_id = ? AND item_id = ?").bind(userId, itemId).first();
  if (!owned) throw new Error("Cet objet n'est pas dans ton inventaire.");
  const equip = Number(owned.equipped) !== 1;
  await db.batch([db.prepare("UPDATE community_kafpoints_inventory SET equipped = 0 WHERE user_id = ? AND item_type = ?").bind(userId, item.type), db.prepare("UPDATE community_kafpoints_inventory SET equipped = ? WHERE user_id = ? AND item_id = ?").bind(equip ? 1 : 0, userId, itemId)]);
  return { equipped: equip, itemId };
}

async function weeklyProgress(db, userId) {
  const weekStart = kafWeekStart();
  const rows = await db.prepare("SELECT action, COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? GROUP BY action").bind(userId, weekStart).all();
  const map = new Map((rows.results || []).map((row) => [row.action, Number(row.count || 0)]));
  return WEEKLY_CHALLENGES.map((challenge) => ({ ...challenge, progress: Math.min(challenge.goal, map.get(challenge.action) || 0), complete: (map.get(challenge.action) || 0) >= challenge.goal, weekKey: weekStart.slice(0, 10) }));
}

export async function claimWeeklyChallenge(db, userId, challengeId) {
  const challenge = (await weeklyProgress(db, userId)).find((entry) => entry.id === challengeId);
  if (!challenge) throw new Error("Défi inconnu.");
  if (!challenge.complete) throw new Error("Ce défi n'est pas encore terminé.");
  return awardKafpoints(db, { userId, action: "weekly-challenge", referenceKey: `${challenge.weekKey}:${challenge.id}`, points: challenge.reward, label: `Défi hebdo : ${challenge.label}` });
}

async function leaderboard(db, since = "") {
  const condition = since ? "WHERE l.created_at >= ?" : "";
  const statement = db.prepare(`SELECT l.user_id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, SUM(l.points) AS total FROM community_kafpoints_ledger l JOIN community_users u ON u.id = l.user_id ${condition} GROUP BY l.user_id, u.username, u.display_name, u.avatar_url ORDER BY total DESC, display_name ASC LIMIT 50`);
  const result = since ? await statement.bind(since).all() : await statement.all();
  return result.results || [];
}

export async function kafpointsDashboard(db, userId) {
  await ensureKafpointsSchema(db);
  const dayStart = `${kafDay()}T00:00:00.000Z`; const weekStart = kafWeekStart();
  const [wallet, today, gains, purchases, counts, inventory, weekly, allLeaders, weekLeaders, dayLeaders, claimedRows] = await Promise.all([
    totals(db, userId), db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first(),
    db.prepare("SELECT action, points, label, created_at, 'gain' AS kind FROM community_kafpoints_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").bind(userId).all(),
    db.prepare("SELECT item_id AS action, cost AS points, label, created_at, 'purchase' AS kind FROM community_kafpoints_purchases WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").bind(userId).all(),
    db.prepare("SELECT action, COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? GROUP BY action").bind(userId, dayStart).all(),
    db.prepare("SELECT item_id, item_type, equipped, acquired_at FROM community_kafpoints_inventory WHERE user_id = ?").bind(userId).all(),
    weeklyProgress(db, userId), leaderboard(db), leaderboard(db, weekStart), leaderboard(db, dayStart),
    db.prepare("SELECT reference_key FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'weekly-challenge' AND created_at >= ?").bind(userId, weekStart).all(),
  ]);
  const owned = new Map((inventory.results || []).map((row) => [row.item_id, row]));
  const countByAction = new Map((counts.results || []).map((row) => [row.action, Number(row.count || 0)]));
  const claims = new Set((claimedRows.results || []).map((row) => String(row.reference_key || "")));
  const mapLeaders = (rows) => rows.map((row, index) => ({ rank: index + 1, userId: row.user_id, username: row.username, displayName: row.display_name, avatarUrl: row.avatar_url || "", points: Number(row.total || 0), isMe: row.user_id === userId }));
  const level = levelFor(wallet.lifetime);
  const badges = [wallet.lifetime >= 100 && { id: "first-100", name: "Premier K", icon: "K" }, wallet.lifetime >= 900 && { id: "legend", name: "Kaflégende", icon: "★" }, owned.has("badge-founder") && { id: "beta", name: "Bêta 1.2.8", icon: "β" }].filter(Boolean);
  return {
    ...wallet, today: Number(today?.total || 0), level: { level: level.level, name: level.name, min: level.min, progress: level.progress, next: level.next }, badges,
    missions: DAILY_MISSIONS.map((mission) => ({ ...mission, progress: Math.min(mission.goal, countByAction.get(mission.action) || 0), complete: (countByAction.get(mission.action) || 0) >= mission.goal })),
    weeklyChallenges: weekly.map((challenge) => ({ ...challenge, claimed: claims.has(`${challenge.weekKey}:${challenge.id}`) })),
    shop: SHOP_ITEMS.map((item) => ({ ...item, owned: owned.has(item.id), equipped: Number(owned.get(item.id)?.equipped || 0) === 1 })),
    history: [...(gains.results || []), ...(purchases.results || [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 35),
    leaderboard: mapLeaders(allLeaders), leaderboards: { all: mapLeaders(allLeaders), weekly: mapLeaders(weekLeaders), daily: mapLeaders(dayLeaders) },
  };
}
