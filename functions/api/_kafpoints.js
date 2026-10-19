import { linkedAvatarUrl } from "./_avatars.js";
import { adminMissionControl, adminRuntimeControl } from "./_admin-control.js";

// Workers must not await I/O started by another request: if that request is cancelled, the
// shared promise never settles and every later request hangs. Only completion is remembered.
let schemaReady = false;

const DAILY_MISSION_FIXED = [
  { id: "app-open", action: "daily-app-open", metric: "ledger", metricAction: "daily-app-open", label: "Lancer Immigré App", hint: "Ta présence du jour", goal: 1, points: 10, rewardLabel: "+10 KP", destination: "home" },
  { id: "daily-kafmusic", action: "daily-kafmusic", metric: "ledger", metricAction: "daily-kafmusic", label: "Écouter la Kafmusique du jour", hint: "Écoute au moins la moitié", goal: 1, points: 20, rewardLabel: "+20 KP", destination: "daily-kafmusic" },
];

const DAILY_MISSION_ROTATIONS = {
  discovery: [
    { id: "daily-vote", action: "daily-vote", metric: "ledger", metricAction: "daily-vote", label: "Participer au vote du jour", hint: "Donne ton avis", goal: 1, points: 5, rewardLabel: "+5 KP", destination: "home" },
    { id: "listen-three", action: "listen-three", metric: "unique-listens", label: "Découvrir 3 titres", hint: "Écoute 3 titres différents", goal: 3, points: 6, rewardLabel: "+6 KP", destination: "music" },
    { id: "playlist-create", action: "playlist-create", metric: "ledger", metricAction: "playlist-create", label: "Créer une playlist", hint: "Range tes titres du moment", goal: 1, points: 20, rewardLabel: "+20 KP", destination: "music" },
    { id: "kafmoment", action: "kafmoment", metric: "track-moments", label: "Laisser un Kafmoment", hint: "Réagis à la seconde près sur un titre", goal: 1, points: 10, rewardLabel: "+10 KP bonus", bonusPoints: 10, destination: "music" },
    { id: "share-track", action: "share-track", metric: "shared-tracks", label: "Partager un titre", hint: "Bouton Partager dans le lecteur", goal: 1, points: 15, rewardLabel: "+15 KP bonus", bonusPoints: 15, destination: "music" },
  ],
  social: [
    { id: "social-post", action: "social-post", metric: "ledger", metricAction: "social-post", label: "Publier sur le Social", hint: "Partage ce qui te passe par la tête", goal: 1, points: 30, rewardLabel: "+30 KP", destination: "social-post" },
    { id: "social-comments", action: "social-comments", metric: "ledger", metricAction: "social-comment", label: "Répondre à la kommu", hint: "Écris 3 commentaires", goal: 3, points: 15, rewardLabel: "+15 KP", destination: "social" },
    { id: "social-reactions", action: "social-reactions", metric: "post-reactions", label: "Réagir à 3 tweets", hint: "Keur keur ou ouin ouin", goal: 3, points: 5, rewardLabel: "+5 KP bonus", bonusPoints: 5, destination: "social" },
    { id: "social-bookmarks", action: "social-bookmarks", metric: "post-bookmarks", label: "Garder 2 tweets", hint: "Ajoute-les à tes favoris", goal: 2, points: 5, rewardLabel: "+5 KP bonus", bonusPoints: 5, destination: "social" },
    { id: "social-poll", action: "social-poll", metric: "poll-votes", label: "Voter à un sondage", hint: "Fais entendre ton choix", goal: 1, points: 5, rewardLabel: "+5 KP bonus", bonusPoints: 5, destination: "social" },
    { id: "kapsule", action: "kapsule", metric: "kapsules", label: "Poster une Kapsule du jour", hint: "Photo, vidéo ou vocal, visible 24 h", goal: 1, points: 15, rewardLabel: "+15 KP bonus", bonusPoints: 15, destination: "social" },
    { id: "voice-note", action: "voice-note", metric: "voice-notes", label: "Envoyer un vocal", hint: "Dans un post ou une réponse", goal: 1, points: 10, rewardLabel: "+10 KP bonus", bonusPoints: 10, destination: "social" },
    { id: "photo-carousel", action: "photo-carousel", metric: "galleries", label: "Publier un carrousel", hint: "Un post avec plusieurs photos", goal: 1, points: 10, rewardLabel: "+10 KP bonus", bonusPoints: 10, destination: "social-post" },
    { id: "hashtag", action: "hashtag", metric: "hashtag-posts", label: "Lancer un #hashtag", hint: "Glisse un # dans un post", goal: 1, points: 5, rewardLabel: "+5 KP bonus", bonusPoints: 5, destination: "social-post" },
  ],
  games: [
    { id: "blindtest-play", action: "blindtest-play", metric: "ledger", metricAction: "blindtest-score", label: "Jouer au Kafblindtest", hint: "Termine une partie", goal: 1, points: 10, rewardLabel: "+1 à +10 KP", destination: "games" },
    { id: "blindtest-five", action: "blindtest-five", metric: "blindtest-score-five", label: "Faire 5/10 au Kafblindtest", hint: "Trouve au moins 5 titres", goal: 1, points: 10, rewardLabel: "+5 à +10 KP", destination: "games" },
    { id: "kafmillion-play", action: "kafmillion-play", metric: "kafmillion-run", label: "Jouer à Qui veut gagner des Kafpoints", hint: "Termine une partie", goal: 1, points: 20, rewardLabel: "Gain selon ton palier", destination: "games" },
    { id: "kafmillion-three", action: "kafmillion-three", metric: "kafmillion-correct", threshold: 3, label: "Atteindre 3 bonnes réponses", hint: "Sur Qui veut gagner des Kafpoints", goal: 1, points: 20, rewardLabel: "Gain selon ton palier", destination: "games" },
  ],
};

function dayOrdinal(day) {
  const [year, month, date] = String(day).split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, date) / 86_400_000);
}

function rotatingMission(group, day, offset) {
  const entries = DAILY_MISSION_ROTATIONS[group];
  return entries[(dayOrdinal(day) + offset) % entries.length];
}

export function dailyMissionCatalog() {
  return [...DAILY_MISSION_FIXED, ...Object.values(DAILY_MISSION_ROTATIONS).flat()].map((mission) => ({ ...mission }));
}

export function dailyMissionsForDate(day = kafDay(), missionIds = []) {
  const catalog = dailyMissionCatalog();
  const custom = Array.isArray(missionIds) && missionIds.length === 5
    ? missionIds.map((id) => catalog.find((mission) => mission.id === id)).filter(Boolean)
    : [];
  const selected = custom.length === 5 ? custom : [
    ...DAILY_MISSION_FIXED,
    rotatingMission("discovery", day, 1),
    rotatingMission("social", day, 7),
    rotatingMission("games", day, 13),
  ];
  return selected.map((mission) => ({ ...mission, day }));
}

export const KAF_LEVELS = [
  { level: 1, name: "Nouveau dans la kommu", min: 0 },
  { level: 2, name: "Kafcurieux", min: 500 },
  { level: 3, name: "Kafinitié", min: 1500 },
  { level: 4, name: "Kafactif", min: 3500 },
  { level: 5, name: "Kafhabitué", min: 7000 },
  { level: 6, name: "Kafconfirmé", min: 12000 },
  { level: 7, name: "Kafexpert", min: 20000 },
  { level: 8, name: "Kafélite", min: 32000 },
  { level: 9, name: "Kafmythique", min: 50000 },
  { level: 10, name: "Kafprestige", min: 75000 },
  { level: 11, name: "Kaflégende", min: 100000 },
];

export const SHOP_ITEMS = [
  { id: "title-kafologue", type: "title", name: "Kafologue officiel", description: "Un titre de profil parfaitement sérieux.", cost: 120, icon: "K", accent: "#ffd32e" },
  { id: "title-zouille", type: "title", name: "Zouille certifiée", description: "Le titre réservé aux gens de goût.", cost: 220, icon: "Z", image: "/assets/icons/badge-zouille.gif", accent: "#ff6845" },
  { id: "frame-keur", type: "frame", name: "Cadre Keur keur", description: "Des keur keur roses autour de ta photo.", cost: 300, icon: "♥", image: "/assets/kafshop/frame-keur.png", accent: "#ff4fa3" },
  { id: "frame-kafneon", type: "frame", name: "Cadre Kafnéon", description: "Un halo électrique bleu et violet.", cost: 450, icon: "N", image: "/assets/kafshop/frame-kafneon.png", accent: "#8e69ff" },
  { id: "frame-kafelite", type: "frame", name: "Cadre Kafélite", description: "Des cristaux glacés pour les profils d'élite.", cost: 650, icon: "E", image: "/assets/kafshop/frame-kafelite.png", accent: "#62d9ff" },
  { id: "frame-kafmythique", type: "frame", name: "Cadre Kafmythique", description: "Une aura violette chargée de magie.", cost: 900, icon: "M", image: "/assets/kafshop/frame-kafmythique.png", accent: "#c75cff" },
  { id: "frame-gold", type: "frame", name: "Cadre Kaflégende", description: "Or, billets et lumière pour les légendes.", cost: 1200, icon: "★", image: "/assets/kafshop/frame-kaflegende.png", accent: "#ffd32e" },
];

const WEEKLY_CHALLENGES = [
  { id: "vote-3", action: "daily-vote", label: "Participer au vote quotidien 3 fois", goal: 3, reward: 25 },
  { id: "social-2", action: "social-post", label: "Publier 2 posts sur le Social", goal: 2, reward: 35 },
  { id: "blindtest-7", action: "blindtest-seven", label: "Faire au moins 7/10 au Kafblindtest", goal: 1, reward: 40 },
  { id: "listen-5", action: "unique-listen", label: "Écouter 5 titres différents", goal: 5, reward: 30 },
];

export async function ensureKafpointsSchema(db) {
  if (schemaReady) return;
  await (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_ledger (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, action TEXT NOT NULL, reference_key TEXT NOT NULL, points INTEGER NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id, action, reference_key))`).run();
    await db.prepare("CREATE TABLE IF NOT EXISTS community_kafpoints_rank_cache (cache_key TEXT PRIMARY KEY, payload_json TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
    try { await db.prepare("ALTER TABLE community_kafpoints_ledger ADD COLUMN base_points INTEGER").run(); }
    catch (error) { if (!/duplicate column|already exists/i.test(String(error?.message || error))) throw error; }
    await db.prepare("CREATE TABLE IF NOT EXISTS community_kafpoints_totals (user_id TEXT PRIMARY KEY, total INTEGER NOT NULL DEFAULT 0)").run();
    await db.prepare("CREATE TABLE IF NOT EXISTS community_kafpoints_meta (key TEXT PRIMARY KEY)").run();
    if (!await db.prepare("SELECT key FROM community_kafpoints_meta WHERE key = 'totals-v1'").first()) {
      const migration = [
        "INSERT INTO community_kafpoints_totals (user_id,total) SELECT user_id,SUM(points) FROM community_kafpoints_ledger WHERE 1 GROUP BY user_id ON CONFLICT(user_id) DO UPDATE SET total=excluded.total",
        "CREATE TRIGGER IF NOT EXISTS kaf_totals_insert AFTER INSERT ON community_kafpoints_ledger BEGIN INSERT INTO community_kafpoints_totals (user_id,total) VALUES (NEW.user_id,NEW.points) ON CONFLICT(user_id) DO UPDATE SET total=total+NEW.points; END",
        "CREATE TRIGGER IF NOT EXISTS kaf_totals_delete AFTER DELETE ON community_kafpoints_ledger BEGIN UPDATE community_kafpoints_totals SET total=total-OLD.points WHERE user_id=OLD.user_id; END",
        "CREATE TRIGGER IF NOT EXISTS kaf_totals_update AFTER UPDATE OF points,user_id ON community_kafpoints_ledger BEGIN UPDATE community_kafpoints_totals SET total=total-OLD.points WHERE user_id=OLD.user_id; INSERT INTO community_kafpoints_totals (user_id,total) VALUES (NEW.user_id,NEW.points) ON CONFLICT(user_id) DO UPDATE SET total=total+NEW.points; END",
        "INSERT OR IGNORE INTO community_kafpoints_meta (key) VALUES ('totals-v1')",
      ].map((sql) => db.prepare(sql));
      if (db.batch) await db.batch(migration);
      else for (const statement of migration) await statement.run();
    }
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_purchases (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, item_id TEXT NOT NULL, cost INTEGER NOT NULL, label TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id, item_id))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafpoints_inventory (user_id TEXT NOT NULL, item_id TEXT NOT NULL, item_type TEXT NOT NULL, equipped INTEGER NOT NULL DEFAULT 0, acquired_at TEXT NOT NULL, PRIMARY KEY(user_id, item_id))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafmillion_runs (run_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, correct_answers INTEGER NOT NULL DEFAULT 0, reached_question INTEGER NOT NULL DEFAULT 0, reached_tier INTEGER NOT NULL DEFAULT 1, gain INTEGER NOT NULL DEFAULT 0, fifty_used INTEGER NOT NULL DEFAULT 0, phone_used INTEGER NOT NULL DEFAULT 0, audience_used INTEGER NOT NULL DEFAULT 0, outcome TEXT NOT NULL DEFAULT 'defeat', status TEXT NOT NULL DEFAULT 'settled', reward_slot_reserved INTEGER NOT NULL DEFAULT 0, started_at TEXT, settled_at TEXT, created_at TEXT NOT NULL)`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafmillion_reward_limits (user_id TEXT PRIMARY KEY, rewarded_games INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafmillion_daily_reward_limits (user_id TEXT NOT NULL, reward_day TEXT NOT NULL, rewarded_games INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY(user_id, reward_day))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafmillion_operation_bonus_uses (operation_id TEXT NOT NULL, user_id TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY(operation_id, user_id))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS community_kafmillion_personal_bonuses (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, games_remaining INTEGER NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, reason TEXT NOT NULL, granted_by TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_user_date_idx ON community_kafpoints_ledger(user_id, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_action_date_idx ON community_kafpoints_ledger(user_id, action, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_date_user_idx ON community_kafpoints_ledger(created_at, user_id)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafpoints_purchase_user_idx ON community_kafpoints_purchases(user_id, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafmillion_user_date_idx ON community_kafmillion_runs(user_id, created_at DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafmillion_rank_idx ON community_kafmillion_runs(correct_answers DESC, gain DESC)").run();
    await db.prepare("CREATE INDEX IF NOT EXISTS community_kafmillion_personal_bonuses_active_idx ON community_kafmillion_personal_bonuses(user_id, starts_at, ends_at)").run();
    for (const statement of [
      "ALTER TABLE community_kafmillion_runs ADD COLUMN status TEXT NOT NULL DEFAULT 'settled'",
      "ALTER TABLE community_kafmillion_runs ADD COLUMN reward_slot_reserved INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE community_kafmillion_runs ADD COLUMN started_at TEXT",
      "ALTER TABLE community_kafmillion_runs ADD COLUMN settled_at TEXT",
    ]) {
      try { await db.prepare(statement).run(); }
      catch (error) {
        const message = String(error?.message || error);
        if (!/duplicate column|already exists/i.test(message)) throw error;
      }
    }
    await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS community_kafmillion_one_active_run_idx ON community_kafmillion_runs(user_id) WHERE status = 'active'").run();
    try {
      await db.prepare("ALTER TABLE community_listening_events ADD COLUMN track_title TEXT").run();
    } catch (error) {
      const message = String(error?.message || error);
      if (!/duplicate column|already exists|no such table/i.test(message)) throw error;
    }
    try {
      await db.prepare("ALTER TABLE community_listening_events ADD COLUMN verified INTEGER NOT NULL DEFAULT 0").run();
    } catch (error) {
      const message = String(error?.message || error);
      if (!/duplicate column|already exists|no such table/i.test(message)) throw error;
    }
    await db.prepare(`INSERT OR IGNORE INTO community_kafpoints_inventory (user_id, item_id, item_type, equipped, acquired_at)
      SELECT legacy.user_id, 'frame-kafneon', 'frame',
        CASE WHEN legacy.equipped = 1 AND NOT EXISTS (SELECT 1 FROM community_kafpoints_inventory current_frame WHERE current_frame.user_id = legacy.user_id AND current_frame.item_type = 'frame' AND current_frame.equipped = 1) THEN 1 ELSE 0 END,
        legacy.acquired_at FROM community_kafpoints_inventory legacy WHERE legacy.item_id = 'theme-neon'`).run();
  })();
  schemaReady = true;
}

export async function recordKafmillionRun(db, { runId, userId, correctAnswers = 0, reachedQuestion = 1, reachedTier = 1, gain = 0, used = {}, outcome = "defeat" }) {
  await ensureKafpointsSchema(db);
  const result = await db.prepare(`INSERT OR IGNORE INTO community_kafmillion_runs (run_id, user_id, correct_answers, reached_question, reached_tier, gain, fifty_used, phone_used, audience_used, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(runId, userId, correctAnswers, reachedQuestion, reachedTier, gain, used.fifty ? 1 : 0, used.phone ? 1 : 0, used.audience ? 1 : 0, outcome, new Date().toISOString()).run();
  return { recorded: Number(result.meta?.changes || 0) > 0 };
}

export async function startKafmillionRun(db, { userId, limit = 3 }) {
  await ensureKafpointsSchema(db);
  const now = new Date().toISOString();
  // A process killed by the OS cannot notify us. The next start closes that run,
  // while its reserved reward slot remains spent.
  await db.prepare("UPDATE community_kafmillion_runs SET status = 'abandoned', outcome = 'quit', settled_at = COALESCE(settled_at, ?) WHERE user_id = ? AND status = 'active'")
    .bind(now, userId).run();
  const runId = crypto.randomUUID();
  await db.prepare(`INSERT INTO community_kafmillion_runs (run_id, user_id, correct_answers, reached_question, reached_tier, gain, fifty_used, phone_used, audience_used, outcome, status, reward_slot_reserved, started_at, created_at)
    VALUES (?, ?, 0, 0, 1, 0, 0, 0, 0, 'defeat', 'active', ?, ?, ?)`)
    .bind(runId, userId, 0, now, now).run();
  const slot = await reserveKafmillionRewardSlot(db, userId, limit);
  if (slot.granted) await db.prepare("UPDATE community_kafmillion_runs SET reward_slot_reserved = 1 WHERE run_id = ? AND user_id = ? AND status = 'active'")
    .bind(runId, userId).run();
  return { runId, ...slot, rewardCapped: !slot.granted };
}

export async function settleKafmillionRun(db, { runId, userId, correctAnswers = 0, reachedQuestion = 1, reachedTier = 1, gain = 0, used = {}, outcome = "defeat" }) {
  await ensureKafpointsSchema(db);
  const run = await db.prepare("SELECT run_id, user_id, status, reward_slot_reserved, gain, correct_answers, reached_question, reached_tier, outcome FROM community_kafmillion_runs WHERE run_id = ? LIMIT 1")
    .bind(runId).first();
  if (!run || run.user_id !== userId) return { accepted: false, missing: true };
  const settled = String(run.status || "settled") === "settled";
  const abandoned = String(run.status || "") === "abandoned";
  let finalRun = run;
  if (!settled && !abandoned) {
    const now = new Date().toISOString();
    const update = await db.prepare(`UPDATE community_kafmillion_runs
      SET correct_answers = ?, reached_question = ?, reached_tier = ?, gain = ?, fifty_used = ?, phone_used = ?, audience_used = ?, outcome = ?, status = 'settled', settled_at = ?
      WHERE run_id = ? AND user_id = ? AND status = 'active'`)
      .bind(correctAnswers, reachedQuestion, reachedTier, gain, used.fifty ? 1 : 0, used.phone ? 1 : 0, used.audience ? 1 : 0, outcome, now, runId, userId).run();
    if (!Number(update.meta?.changes || 0)) return settleKafmillionRun(db, { runId, userId, correctAnswers, reachedQuestion, reachedTier, gain, used, outcome });
    finalRun = { ...run, status: "settled", correct_answers: correctAnswers, reached_question: reachedQuestion, reached_tier: reachedTier, gain, outcome };
  }
  if (abandoned) return { accepted: false, abandoned: true };
  const finalGain = Math.max(0, Number(finalRun.gain || 0));
  const reward = Number(finalRun.reward_slot_reserved || 0) > 0 && finalGain > 0
    ? await awardKafpoints(db, { userId, action: "kafmillion-game", referenceKey: runId, points: finalGain, label: `Qui veut gagner des Kafpoints : ${finalGain} KP` })
    : { awarded: 0 };
  return { accepted: true, settled: true, duplicate: settled, recorded: !settled, gain: finalGain, ...reward };
}

export async function reserveKafmillionRewardSlot(db, userId, limit = 3) {
  await ensureKafpointsSchema(db);
  const day = kafDay();
  const runtime = await adminRuntimeControl(db).catch(() => ({ kafmillionDailyLimit: Number(limit || 3), bonusGames: kafmillionRewardBonus(), fallback: true }));
  const standardLimit = kafmillionStandardLimit(runtime, limit);
  const now = new Date().toISOString();
  const beforeRow = await db.prepare("SELECT rewarded_games FROM community_kafmillion_daily_reward_limits WHERE user_id = ? AND reward_day = ?").bind(userId, day).first();
  const beforeCount = Math.max(0, Number(beforeRow?.rewarded_games || 0));
  await db.prepare("INSERT OR IGNORE INTO community_kafmillion_daily_reward_limits (user_id, reward_day, rewarded_games, updated_at) VALUES (?, ?, 0, ?)")
    .bind(userId, day, now).run();
  const standardUpdate = await db.prepare("UPDATE community_kafmillion_daily_reward_limits SET rewarded_games = rewarded_games + 1, updated_at = ? WHERE user_id = ? AND reward_day = ? AND rewarded_games < ?")
    .bind(now, userId, day, standardLimit).run();
  let granted = Number(standardUpdate.meta?.changes || 0) > 0;
  let personalBonusUsed = false;
  // Bonus games of an admin event: a pool usable once over the whole event, not every day.
  if (!granted) {
    for (const pool of await kafmillionOperationPools(db, userId, runtime, standardLimit)) {
      const consume = await db.prepare("UPDATE community_kafmillion_operation_bonus_uses SET used = used + 1, updated_at = ? WHERE operation_id = ? AND user_id = ? AND used < ?")
        .bind(now, pool.id, userId, pool.games).run();
      if (!Number(consume.meta?.changes || 0)) continue;
      await db.prepare("UPDATE community_kafmillion_daily_reward_limits SET rewarded_games = rewarded_games + 1, updated_at = ? WHERE user_id = ? AND reward_day = ?")
        .bind(now, userId, day).run();
      granted = true;
      break;
    }
  }
  if (!granted) {
    const bonuses = await activeKafmillionPersonalBonuses(db, userId, now);
    for (const bonus of bonuses) {
      const consume = await db.prepare("UPDATE community_kafmillion_personal_bonuses SET games_remaining = games_remaining - 1 WHERE id = ? AND user_id = ? AND games_remaining > 0 AND starts_at <= ? AND ends_at > ?")
        .bind(bonus.id, userId, now, now).run();
      if (!Number(consume.meta?.changes || 0)) continue;
      await db.prepare("UPDATE community_kafmillion_daily_reward_limits SET rewarded_games = rewarded_games + 1, updated_at = ? WHERE user_id = ? AND reward_day = ?")
        .bind(now, userId, day).run();
      granted = true;
      personalBonusUsed = true;
      break;
    }
  }
  const status = await kafmillionRewardStatus(db, userId, limit);
  return {
    granted,
    personalBonusUsed,
    ...status,
    limitJustReached: granted && beforeCount < standardLimit && status.rewardedGames >= standardLimit,
    limitReached: status.remaining === 0,
  };
}

export async function kafmillionRewardStatus(db, userId, limit = 3) {
  await ensureKafpointsSchema(db);
  const day = kafDay();
  const runtime = await adminRuntimeControl(db).catch(() => ({ kafmillionDailyLimit: Number(limit || 3), bonusGames: kafmillionRewardBonus(), fallback: true }));
  const standardLimit = kafmillionStandardLimit(runtime, limit);
  const [row, bonuses, pools] = await Promise.all([
    db.prepare("SELECT rewarded_games FROM community_kafmillion_daily_reward_limits WHERE user_id = ? AND reward_day = ?").bind(userId, day).first(),
    activeKafmillionPersonalBonuses(db, userId),
    kafmillionOperationPools(db, userId, runtime, standardLimit),
  ]);
  const rewardedGames = Math.max(0, Number(row?.rewarded_games || 0));
  const personalBonusGames = bonuses.reduce((total, bonus) => total + Math.max(0, Number(bonus.gamesRemaining || 0)), 0);
  const bonusGames = pools.reduce((total, pool) => total + Math.max(0, pool.games - pool.used), 0);
  const remaining = Math.max(0, standardLimit - rewardedGames) + bonusGames + personalBonusGames;
  return {
    rewardedGames,
    remaining,
    limit: rewardedGames + remaining,
    standardLimit,
    bonusGames,
    personalBonusGames,
    personalBonusExpiresAt: bonuses[0]?.endsAt || "",
    day,
    resetsAt: kafNextResetAt(),
  };
}

// The daily limit. Bonus games of admin events are not added to it any more (they were given again at
// every daily reset when an event lasted more than a day): they are a separate pool per player.
function kafmillionStandardLimit(runtime, limit) {
  const fixedDayBonus = runtime.fallback ? Math.max(0, Number(runtime.bonusGames || 0)) : 0;
  return Math.max(1, Number(runtime.kafmillionDailyLimit || limit || 3) + fixedDayBonus);
}

// One pool per active "parties bonus" event: games granted once for the whole event. The first time a
// player is seen, the bonus games already played since the event started (games above the daily limit)
// are counted as used.
async function kafmillionOperationPools(db, userId, runtime, standardLimit) {
  const operations = (runtime.operations || []).filter((operation) => operation.type === "kafmillion_bonus");
  const pools = [];
  for (const operation of operations) {
    const games = Math.max(0, Math.min(50, Math.trunc(Number(operation.config?.games) || 0)));
    if (!games || !operation.id) continue;
    let row = await db.prepare("SELECT used FROM community_kafmillion_operation_bonus_uses WHERE operation_id = ? AND user_id = ?").bind(operation.id, userId).first();
    if (!row) {
      const since = kafDay(new Date(operation.startsAt || Date.now()));
      const past = await db.prepare(`SELECT COALESCE(SUM(MAX(0, rewarded_games - ?)), 0) AS used
        FROM community_kafmillion_daily_reward_limits WHERE user_id = ? AND reward_day >= ?`).bind(standardLimit, userId, since).first();
      await db.prepare("INSERT OR IGNORE INTO community_kafmillion_operation_bonus_uses (operation_id, user_id, used, updated_at) VALUES (?, ?, ?, ?)")
        .bind(operation.id, userId, Math.min(games, Math.max(0, Number(past?.used || 0))), new Date().toISOString()).run();
      row = await db.prepare("SELECT used FROM community_kafmillion_operation_bonus_uses WHERE operation_id = ? AND user_id = ?").bind(operation.id, userId).first();
    }
    pools.push({ id: operation.id, games, used: Math.max(0, Number(row?.used || 0)) });
  }
  return pools;
}

async function activeKafmillionPersonalBonuses(db, userId, value = new Date().toISOString()) {
  const rows = await db.prepare(`SELECT id, games_remaining, ends_at FROM community_kafmillion_personal_bonuses
    WHERE user_id = ? AND games_remaining > 0 AND starts_at <= ? AND ends_at > ?
    ORDER BY ends_at ASC, created_at ASC`).bind(userId, value, value).all();
  return (rows.results || []).map((row) => ({ id: row.id, gamesRemaining: Number(row.games_remaining || 0), endsAt: row.ends_at || "" }));
}

export async function grantKafmillionPersonalBonus(db, { userId, games, endsAt, reason, grantedBy }) {
  await ensureKafpointsSchema(db);
  const gamesRemaining = Math.max(1, Math.min(20, Math.trunc(Number(games) || 0)));
  const start = new Date().toISOString();
  const end = new Date(endsAt);
  if (!userId || !Number.isFinite(end.getTime()) || end <= new Date(start)) throw new Error("La date d’expiration des parties QVGDK est invalide.");
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO community_kafmillion_personal_bonuses
    (id, user_id, games_remaining, starts_at, ends_at, reason, granted_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(
    id, userId, gamesRemaining, start, end.toISOString(), String(reason || "").slice(0, 120), String(grantedBy || "").slice(0, 40), start
  ).run();
  return { id, userId, games: gamesRemaining, startsAt: start, endsAt: end.toISOString() };
}

export async function kafmillionLeaderboard(db) {
  await ensureKafpointsSchema(db);
  const rows = await db.prepare(`SELECT r.user_id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url,
    COUNT(*) AS games_played, ROUND(AVG(r.correct_answers), 1) AS average_correct, MAX(r.correct_answers) AS best_correct,
    SUM(r.gain) AS total_gain, ROUND(AVG(r.gain), 1) AS average_gain, MAX(r.gain) AS best_gain, ROUND(AVG(r.reached_tier), 1) AS average_tier, MAX(r.reached_tier) AS highest_tier,
    SUM(r.fifty_used + r.phone_used + r.audience_used) AS jokers_used, ROUND(AVG(r.fifty_used + r.phone_used + r.audience_used), 1) AS average_jokers,
    SUM(CASE WHEN r.outcome = 'victory' THEN 1 ELSE 0 END) AS victories, MAX(r.created_at) AS last_played_at
    FROM community_kafmillion_runs r JOIN community_users u ON u.id = r.user_id
    GROUP BY r.user_id, u.username, u.display_name, u.avatar_url
    ORDER BY best_correct DESC, best_gain DESC, average_correct DESC, games_played DESC, display_name ASC LIMIT 50`).all();
  return (rows.results || []).map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: linkedAvatarUrl(row.avatar_url, row.user_id),
    gamesPlayed: Number(row.games_played || 0),
    averageCorrect: Number(row.average_correct || 0),
    bestCorrect: Number(row.best_correct || 0),
    totalGain: Number(row.total_gain || 0),
    averageGain: Number(row.average_gain || 0),
    bestGain: Number(row.best_gain || 0),
    averageTier: Number(row.average_tier || 1),
    highestTier: Number(row.highest_tier || 1),
    jokersUsed: Number(row.jokers_used || 0),
    averageJokers: Number(row.average_jokers || 0),
    victories: Number(row.victories || 0),
    lastPlayedAt: row.last_played_at || "",
  }));
}

export async function kafmillionPlayerProfile(db, userId) {
  await ensureKafpointsSchema(db);
  const player = await db.prepare(`SELECT id, username, COALESCE(display_name, username) AS display_name, avatar_url, created_at
    FROM community_users WHERE id = ? LIMIT 1`).bind(userId).first();
  if (!player) return null;
  const [summary, runs] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS games_played, ROUND(AVG(correct_answers), 1) AS average_correct, MAX(correct_answers) AS best_correct,
      SUM(gain) AS total_gain, ROUND(AVG(gain), 1) AS average_gain, MAX(gain) AS best_gain, ROUND(AVG(reached_tier), 1) AS average_tier, MAX(reached_tier) AS highest_tier,
      ROUND(AVG(reached_question), 1) AS average_question, MAX(reached_question) AS highest_question,
      SUM(fifty_used + phone_used + audience_used) AS jokers_used, ROUND(AVG(fifty_used + phone_used + audience_used), 1) AS average_jokers,
      SUM(CASE WHEN outcome = 'victory' THEN 1 ELSE 0 END) AS victories,
      SUM(CASE WHEN outcome = 'quit' THEN 1 ELSE 0 END) AS quits,
      MAX(created_at) AS last_played_at
      FROM community_kafmillion_runs WHERE user_id = ?`).bind(userId).first(),
    db.prepare(`SELECT run_id, correct_answers, reached_question, reached_tier, gain, fifty_used, phone_used, audience_used, outcome, created_at
      FROM community_kafmillion_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`).bind(userId).all(),
  ]);
  const row = summary || {};
  return {
    userId: player.id,
    username: player.username,
    displayName: player.display_name,
    avatarUrl: linkedAvatarUrl(player.avatar_url, player.id),
    createdAt: player.created_at || "",
    gamesPlayed: Number(row.games_played || 0),
    averageCorrect: Number(row.average_correct || 0),
    bestCorrect: Number(row.best_correct || 0),
    totalGain: Number(row.total_gain || 0),
    averageGain: Number(row.average_gain || 0),
    bestGain: Number(row.best_gain || 0),
    averageTier: Number(row.average_tier || 1),
    highestTier: Number(row.highest_tier || 1),
    averageQuestion: Number(row.average_question || 0),
    highestQuestion: Number(row.highest_question || 0),
    jokersUsed: Number(row.jokers_used || 0),
    averageJokers: Number(row.average_jokers || 0),
    victories: Number(row.victories || 0),
    quits: Number(row.quits || 0),
    lastPlayedAt: row.last_played_at || "",
    games: (runs.results || []).map((run) => ({
      runId: run.run_id,
      correctAnswers: Number(run.correct_answers || 0),
      reachedQuestion: Number(run.reached_question || 0),
      reachedTier: Number(run.reached_tier || 1),
      gain: Number(run.gain || 0),
      jokers: { fifty: Boolean(run.fifty_used), phone: Boolean(run.phone_used), audience: Boolean(run.audience_used) },
      outcome: run.outcome || "defeat",
      createdAt: run.created_at || "",
    })),
  };
}

export async function resetKafmillionRewardsForUser(db, userId) {
  if (!db || !userId) return { removed: 0 };
  await ensureKafpointsSchema(db);
  const result = await db.prepare("DELETE FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'kafmillion-game'").bind(userId).run();
  return { removed: Number(result.meta?.changes || 0) };
}

export async function resetKafmillionLeaderboard(db) {
  if (!db) return { runs: 0, rewards: 0, limits: 0 };
  await ensureKafpointsSchema(db);
  const [runCount, rewardCount, limitCount] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS count FROM community_kafmillion_runs").first(),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE action = 'kafmillion-game'").first(),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafmillion_reward_limits").first(),
  ]);
  await db.batch([
    db.prepare("DELETE FROM community_kafmillion_runs"),
    db.prepare("DELETE FROM community_kafpoints_ledger WHERE action = 'kafmillion-game'"),
    db.prepare("DELETE FROM community_kafmillion_reward_limits"),
  ]);
  return {
    runs: Number(runCount?.count || 0),
    rewards: Number(rewardCount?.count || 0),
    limits: Number(limitCount?.count || 0),
  };
}

const KAF_TIME_ZONE = "Europe/Paris";
const KAFMILLION_DAILY_REWARD_BONUS = Object.freeze({ day: "2026-09-04", games: 3 });

function kafDateParts(value = new Date(), includeTime = false) {
  const options = { timeZone: KAF_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" };
  if (includeTime) Object.assign(options, { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  return Object.fromEntries(new Intl.DateTimeFormat("fr-FR", options).formatToParts(new Date(value)).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}

export function kafDay(value = new Date()) {
  const parts = kafDateParts(value);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function kafmillionRewardBonus(value = new Date()) {
  return kafDay(value) === KAFMILLION_DAILY_REWARD_BONUS.day ? KAFMILLION_DAILY_REWARD_BONUS.games : 0;
}

export function kafNextResetAt(value = new Date()) {
  const parts = kafDateParts(value);
  const tomorrowAtNoonUtc = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1, 12));
  return kafDayStart(tomorrowAtNoonUtc);
}

export function kafDayStart(value = new Date()) {
  const day = kafDateParts(value);
  const target = Date.UTC(Number(day.year), Number(day.month) - 1, Number(day.day));
  let guess = target;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const local = kafDateParts(new Date(guess), true);
    const representedAsUtc = Date.UTC(Number(local.year), Number(local.month) - 1, Number(local.day), Number(local.hour), Number(local.minute), Number(local.second));
    guess += target - representedAsUtc;
  }
  return new Date(guess).toISOString();
}
export function kafWeekStart(value = new Date()) {
  const parisDay = kafDay(value);
  const anchor = new Date(`${parisDay}T12:00:00.000Z`);
  const daysSinceMonday = (anchor.getUTCDay() + 6) % 7;
  anchor.setUTCDate(anchor.getUTCDate() - daysSinceMonday);
  return kafDayStart(anchor);
}

function levelFor(total) {
  const current = [...KAF_LEVELS].reverse().find((entry) => total >= entry.min) || KAF_LEVELS[0];
  const next = KAF_LEVELS.find((entry) => entry.min > total) || null;
  return { ...current, next, progress: next ? Math.round(((total - current.min) / (next.min - current.min)) * 100) : 100 };
}

export async function awardKafpoints(db, { userId, action, referenceKey, points, label, maxAwardsPerDay = 0 }) {
  if (!db || !userId || !action || !referenceKey || !Number.isFinite(Number(points)) || Number(points) <= 0) return { awarded: 0 };
  await ensureKafpointsSchema(db);
  const now = new Date().toISOString();
  const runtime = await adminRuntimeControl(db).catch(() => ({ kafpointsMultiplier: 1 }));
  const multiplier = action === "admin-adjustment" ? 1 : Math.max(1, Number(runtime.kafpointsMultiplier || 1));
  const awardedPoints = Math.max(1, Math.trunc(Number(points) * multiplier));
  const result = await db.prepare(`INSERT OR IGNORE INTO community_kafpoints_ledger (id, user_id, action, reference_key, points, label, created_at, base_points)
    SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE ? = 0 OR
    (SELECT COUNT(*) FROM community_kafpoints_ledger WHERE user_id = ? AND action = ? AND created_at >= ?) < ?`)
    .bind(crypto.randomUUID(), userId, action, String(referenceKey).slice(0, 180), awardedPoints, String(label || action).slice(0, 120), now, Number(points), maxAwardsPerDay, userId, action, kafDayStart(), maxAwardsPerDay).run();
  return { awarded: Number(result.meta?.changes || 0) ? awardedPoints : 0, capped: maxAwardsPerDay > 0 && !Number(result.meta?.changes || 0), multiplier };
}

function missionProgress(mission, metrics) {
  if (mission.metric === "ledger") return Number(metrics.ledger.get(mission.metricAction) || 0);
  if (mission.metric === "unique-listens") return metrics.uniqueListens;
  if (mission.metric === "post-reactions") return metrics.postReactions;
  if (mission.metric === "post-bookmarks") return metrics.postBookmarks;
  if (mission.metric === "poll-votes") return metrics.pollVotes;
  if (mission.metric === "blindtest-score-five") return metrics.blindtestScoreFive > 0 ? 1 : 0;
  if (mission.metric === "kafmillion-run") return metrics.kafmillionRuns;
  if (mission.metric === "kapsules") return metrics.kapsules;
  if (mission.metric === "track-moments") return metrics.trackMoments;
  if (mission.metric === "shared-tracks") return metrics.sharedTracks;
  if (mission.metric === "voice-notes") return metrics.voiceNotes;
  if (mission.metric === "galleries") return metrics.galleries;
  if (mission.metric === "hashtag-posts") return metrics.hashtagPosts;
  if (mission.metric === "kafmillion-correct") return metrics.kafmillionBestCorrect >= Number(mission.threshold || 1) ? 1 : 0;
  return 0;
}

export async function dailyMissionsForUser(db, userId, value = new Date()) {
  await ensureKafpointsSchema(db);
  const day = kafDay(value);
  const dayStart = kafDayStart(value);
  const missionControl = await adminMissionControl(db).catch(() => ({ day: "", missionIds: [] }));
  const zero = () => ({ count: 0 });
  const [ledgerRows, uniqueListenRow, reactionRow, bookmarkRow, pollRow, blindtestRow, kafmillionRow, kapsuleRow, momentRow, postRow, voiceCommentRow] = await Promise.all([
    db.prepare("SELECT action, COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? GROUP BY action").bind(userId, dayStart).all(),
    db.prepare("SELECT COUNT(DISTINCT LOWER(TRIM(track_title))) AS count FROM community_listening_events WHERE user_id = ? AND verified = 1 AND track_title IS NOT NULL AND played_at >= ?").bind(userId, dayStart).first().catch(() => ({ count: 0 })),
    db.prepare("SELECT COUNT(*) AS count FROM community_post_reactions WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first().catch(() => ({ count: 0 })),
    db.prepare("SELECT COUNT(*) AS count FROM community_post_bookmarks WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first().catch(() => ({ count: 0 })),
    db.prepare("SELECT COUNT(*) AS count FROM community_poll_votes WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first().catch(() => ({ count: 0 })),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'blindtest-score' AND COALESCE(base_points, CAST(TRIM(SUBSTR(label, INSTR(label, ':') + 1)) AS INTEGER)) >= 5 AND created_at >= ?").bind(userId, dayStart).first(),
    db.prepare("SELECT COUNT(*) AS count, COALESCE(MAX(correct_answers), 0) AS best_correct FROM community_kafmillion_runs WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first(),
    // New features: Kapsules, Kafmoments, shared tracks, voice notes, carousels, hashtags.
    db.prepare("SELECT COUNT(*) AS count FROM community_kapsules WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first().catch(zero),
    db.prepare("SELECT COUNT(*) AS count FROM community_track_moments WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first().catch(zero),
    db.prepare(`SELECT
        SUM(CASE WHEN COALESCE(shared_track_id, '') <> '' THEN 1 ELSE 0 END) AS shared,
        SUM(CASE WHEN media_type = 'voice' OR (media_type = 'gallery' AND media_url LIKE '%"voice"%') THEN 1 ELSE 0 END) AS voice,
        SUM(CASE WHEN media_type = 'gallery' THEN 1 ELSE 0 END) AS gallery,
        SUM(CASE WHEN body LIKE '#%' OR body LIKE '% #%' OR body LIKE '%' || char(10) || '#%' THEN 1 ELSE 0 END) AS hashtag
      FROM community_posts WHERE user_id = ? AND created_at >= ? AND repost_of IS NULL`).bind(userId, dayStart).first().catch(() => ({})),
    db.prepare("SELECT COUNT(*) AS count FROM community_post_comments WHERE user_id = ? AND media_type = 'voice' AND created_at >= ?").bind(userId, dayStart).first().catch(zero),
  ]);
  const metrics = {
    ledger: new Map((ledgerRows.results || []).map((row) => [row.action, Number(row.count || 0)])),
    uniqueListens: Number(uniqueListenRow?.count || 0),
    postReactions: Number(reactionRow?.count || 0),
    postBookmarks: Number(bookmarkRow?.count || 0),
    pollVotes: Number(pollRow?.count || 0),
    blindtestScoreFive: Number(blindtestRow?.count || 0),
    kafmillionRuns: Number(kafmillionRow?.count || 0),
    kafmillionBestCorrect: Number(kafmillionRow?.best_correct || 0),
    kapsules: Number(kapsuleRow?.count || 0),
    trackMoments: Number(momentRow?.count || 0),
    sharedTracks: Number(postRow?.shared || 0),
    voiceNotes: Number(postRow?.voice || 0) + Number(voiceCommentRow?.count || 0),
    galleries: Number(postRow?.gallery || 0),
    hashtagPosts: Number(postRow?.hashtag || 0),
  };
  const missions = dailyMissionsForDate(day, missionControl.day === day ? missionControl.missionIds : []).map((mission) => {
    const progress = Math.min(mission.goal, missionProgress(mission, metrics));
    return { ...mission, progress, complete: progress >= mission.goal };
  });

  await Promise.all(missions.filter((mission) => mission.complete && mission.bonusPoints > 0).map((mission) => awardKafpoints(db, {
    userId,
    action: "daily-mission-bonus",
    referenceKey: `${day}:${mission.id}`,
    points: mission.bonusPoints,
    label: `Mission du jour : ${mission.label}`,
  })));

  return missions;
}

async function totals(db, userId) {
  const [earned, spent] = await Promise.all([
    db.prepare("SELECT total FROM community_kafpoints_totals WHERE user_id = ?").bind(userId).first(),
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
  const [rows, blind, listens] = await Promise.all([
    db.prepare("SELECT action, COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? GROUP BY action").bind(userId, weekStart).all(),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'blindtest-score' AND COALESCE(base_points, CAST(TRIM(SUBSTR(label, INSTR(label, ':') + 1)) AS INTEGER)) >= 7 AND created_at >= ?").bind(userId, weekStart).first(),
    db.prepare("SELECT COUNT(DISTINCT LOWER(TRIM(track_title))) AS count FROM community_listening_events WHERE user_id = ? AND verified = 1 AND track_title IS NOT NULL AND played_at >= ?").bind(userId, weekStart).first().catch(() => ({ count: 0 })),
  ]);
  const map = new Map((rows.results || []).map((row) => [row.action, Number(row.count || 0)]));
  map.set("blindtest-seven", Number(blind?.count || 0));
  map.set("unique-listen", Number(listens?.count || 0));
  return WEEKLY_CHALLENGES.map((challenge) => ({ ...challenge, progress: Math.min(challenge.goal, map.get(challenge.action) || 0), complete: (map.get(challenge.action) || 0) >= challenge.goal, weekKey: weekStart.slice(0, 10) }));
}

export async function claimWeeklyChallenge(db, userId, challengeId) {
  const challenge = (await weeklyProgress(db, userId)).find((entry) => entry.id === challengeId);
  if (!challenge) throw new Error("Défi inconnu.");
  if (!challenge.complete) throw new Error("Ce défi n'est pas encore terminé.");
  return awardKafpoints(db, { userId, action: "weekly-challenge", referenceKey: `${challenge.weekKey}:${challenge.id}`, points: challenge.reward, label: `Défi hebdo : ${challenge.label}` });
}

export async function claimWeeklyBonus(db, userId) {
  const weekly = await weeklyProgress(db, userId);
  if (weekly.filter((entry) => entry.complete).length < 3) throw new Error("Termine au moins 3 défis de la semaine.");
  return awardKafpoints(db, { userId, action: "weekly-bonus", referenceKey: weekly[0]?.weekKey || kafWeekStart().slice(0, 10), points: 100, label: "Bonus hebdo : Kafsemaine accomplie" });
}

async function leaderboard(db, since = "") {
  const cached = await db.prepare("SELECT payload_json FROM community_kafpoints_rank_cache WHERE cache_key = ? AND expires_at > ?").bind(since || "all", Date.now()).first();
  if (cached) return JSON.parse(cached.payload_json);
  return computeLeaderboard(db, since).then(async (rows) => {
    await db.prepare("INSERT INTO community_kafpoints_rank_cache (cache_key,payload_json,expires_at) VALUES (?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload_json=excluded.payload_json,expires_at=excluded.expires_at")
      .bind(since || "all", JSON.stringify(rows), Date.now() + 60000).run();
    return rows;
  });
}

async function computeLeaderboard(db, since = "") {
  if (!since) return (await db.prepare("SELECT l.user_id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, l.total FROM community_kafpoints_totals l JOIN community_users u ON u.id = l.user_id ORDER BY l.total DESC, display_name ASC LIMIT 50").all()).results || [];
  const condition = since ? "WHERE l.created_at >= ?" : "";
  const statement = db.prepare(`SELECT l.user_id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, SUM(l.points) AS total FROM community_kafpoints_ledger l JOIN community_users u ON u.id = l.user_id ${condition} GROUP BY l.user_id, u.username, u.display_name, u.avatar_url ORDER BY total DESC, display_name ASC LIMIT 50`);
  const result = since ? await statement.bind(since).all() : await statement.all();
  return result.results || [];
}

export async function kafpointsDashboard(db, userId) {
  await ensureKafpointsSchema(db);
  const dayStart = kafDayStart(); const weekStart = kafWeekStart();
  const previousWeekStart = kafWeekStart(new Date(Date.now() - 7 * 86400000));
  const missions = await dailyMissionsForUser(db, userId);
  const [wallet, today, gains, purchases, inventory, weekly, allLeaders, weekLeaders, dayLeaders, claimedRows, weekPoints, previousWeekPoints] = await Promise.all([
    totals(db, userId), db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first(),
    db.prepare("SELECT action, points, label, created_at, 'gain' AS kind FROM community_kafpoints_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").bind(userId).all(),
    db.prepare("SELECT item_id AS action, cost AS points, label, created_at, 'purchase' AS kind FROM community_kafpoints_purchases WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").bind(userId).all(),
    db.prepare("SELECT item_id, item_type, equipped, acquired_at FROM community_kafpoints_inventory WHERE user_id = ?").bind(userId).all(),
    weeklyProgress(db, userId), leaderboard(db), leaderboard(db, weekStart), leaderboard(db, dayStart),
    db.prepare("SELECT reference_key FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'weekly-challenge' AND created_at >= ?").bind(userId, weekStart).all(),
    db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ?").bind(userId, weekStart).first(),
    db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? AND created_at < ?").bind(userId, previousWeekStart, weekStart).first(),
  ]);
  const equippedFrames = await db.prepare("SELECT user_id, item_id FROM community_kafpoints_inventory WHERE item_type = 'frame' AND equipped = 1").all();
  const frameByUser = new Map((equippedFrames.results || []).map((row) => [row.user_id, SHOP_ITEMS.find((item) => item.type === "frame" && item.id === row.item_id)?.image || ""]));
  const owned = new Map((inventory.results || []).map((row) => [row.item_id, row]));
  const claims = new Set((claimedRows.results || []).map((row) => String(row.reference_key || "")));
  const mapLeaders = (rows) => rows.map((row, index) => ({ rank: index + 1, userId: row.user_id, username: row.username, displayName: row.display_name, avatarUrl: linkedAvatarUrl(row.avatar_url, row.user_id), kafFrameImage: frameByUser.get(row.user_id) || "", points: Number(row.total || 0), isMe: row.user_id === userId }));
  const level = levelFor(wallet.lifetime);
  const weeklyComplete = weekly.filter((entry) => entry.complete).length;
  const weeklyBonusClaimed = await db.prepare("SELECT 1 AS claimed FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'weekly-bonus' AND reference_key = ?").bind(userId, weekStart.slice(0, 10)).first();
  const currentWeek = Number(weekPoints?.total || 0); const previousWeek = Number(previousWeekPoints?.total || 0);
  return {
    ...wallet, today: Number(today?.total || 0), level: { level: level.level, name: level.name, min: level.min, progress: level.progress, next: level.next }, badges: [],
    missions,
    weeklyChallenges: weekly.map((challenge) => ({ ...challenge, claimed: claims.has(`${challenge.weekKey}:${challenge.id}`) })),
    weeklyBonus: { complete: weeklyComplete >= 3, progress: weeklyComplete, goal: 3, reward: 100, claimed: Boolean(weeklyBonusClaimed) },
    weeklyComparison: { current: currentWeek, previous: previousWeek, delta: currentWeek - previousWeek, percent: previousWeek ? Math.round(((currentWeek - previousWeek) / previousWeek) * 100) : currentWeek ? 100 : 0 },
    shop: SHOP_ITEMS.map((item) => ({ ...item, owned: owned.has(item.id), equipped: Number(owned.get(item.id)?.equipped || 0) === 1 })),
    history: [...(gains.results || []), ...(purchases.results || [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 35),
    leaderboard: mapLeaders(allLeaders), leaderboards: { all: mapLeaders(allLeaders), weekly: mapLeaders(weekLeaders), daily: mapLeaders(dayLeaders) },
  };
}
