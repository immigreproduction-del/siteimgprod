import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { linkedAvatarUrl } from "./_avatars.js";
import { awardKafpoints, ensureKafpointsSchema, kafDayStart } from "./_kafpoints.js";
import AlMarjCore from "../../public/al-marj-core.js";

const REWARDED_PER_DAY = 3;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_almarj_runs (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, seed INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active',
    score INTEGER NOT NULL DEFAULT 0, started_at TEXT NOT NULL, settled_at TEXT
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_almarj_scores (
    user_id TEXT PRIMARY KEY, best_score INTEGER NOT NULL DEFAULT 0, best_combo INTEGER NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_almarj_infinite (
    user_id TEXT PRIMARY KEY, best_wave INTEGER NOT NULL DEFAULT 0, best_score INTEGER NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
  )`).run();
  // Les parties d'avant le mode infini sont des parties classiques.
  try { await db.prepare("ALTER TABLE community_almarj_runs ADD COLUMN mode TEXT NOT NULL DEFAULT 'classic'").run(); } catch {}
  await db.prepare("CREATE INDEX IF NOT EXISTS community_almarj_infinite_best_idx ON community_almarj_infinite(best_wave DESC, best_score DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_almarj_runs_user_idx ON community_almarj_runs(user_id, started_at DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_almarj_scores_best_idx ON community_almarj_scores(best_score DESC)").run();
  schemaReady = true;
}

async function leaderboard(db) {
  const rows = await db.prepare(`SELECT s.user_id, s.best_score, s.best_combo, s.games_played, u.username,
    COALESCE(u.display_name, u.username) AS display_name, u.avatar_url
    FROM community_almarj_scores s JOIN community_users u ON u.id = s.user_id
    WHERE s.best_score > 0 ORDER BY s.best_score DESC, s.updated_at ASC LIMIT 10`).all();
  return (rows.results || []).map((row, index) => ({
    rank: index + 1, userId: row.user_id, username: row.username, displayName: row.display_name,
    avatarUrl: linkedAvatarUrl(row.avatar_url, row.user_id), bestScore: Number(row.best_score || 0),
  }));
}

async function infiniteLeaderboard(db) {
  const rows = await db.prepare(`SELECT s.user_id, s.best_wave, s.best_score, u.username,
    COALESCE(u.display_name, u.username) AS display_name, u.avatar_url
    FROM community_almarj_infinite s JOIN community_users u ON u.id = s.user_id
    WHERE s.best_wave > 0 ORDER BY s.best_wave DESC, s.best_score DESC, s.updated_at ASC LIMIT 10`).all();
  return (rows.results || []).map((row, index) => ({
    rank: index + 1, userId: row.user_id, username: row.username, displayName: row.display_name,
    avatarUrl: linkedAvatarUrl(row.avatar_url, row.user_id), bestWave: Number(row.best_wave || 0), bestScore: Number(row.best_score || 0),
  }));
}

async function playerState(db, userId) {
  const [best, rewarded, infinite] = await Promise.all([
    db.prepare("SELECT best_score, best_combo, games_played FROM community_almarj_scores WHERE user_id = ?").bind(userId).first(),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'almarj-score' AND created_at >= ?").bind(userId, kafDayStart()).first(),
    db.prepare("SELECT best_wave, best_score, games_played FROM community_almarj_infinite WHERE user_id = ?").bind(userId).first(),
  ]);
  const bestScore = Number(best?.best_score || 0);
  const above = bestScore > 0
    ? await db.prepare("SELECT COUNT(*) AS count FROM community_almarj_scores WHERE best_score > ?").bind(bestScore).first()
    : null;
  const bestWave = Number(infinite?.best_wave || 0);
  const infiniteAbove = bestWave > 0
    ? await db.prepare("SELECT COUNT(*) AS count FROM community_almarj_infinite WHERE best_wave > ? OR (best_wave = ? AND best_score > ?)").bind(bestWave, bestWave, Number(infinite?.best_score || 0)).first()
    : null;
  return {
    rank: bestScore > 0 ? Number(above?.count || 0) + 1 : 0,
    bestScore: Number(best?.best_score || 0),
    bestCombo: Number(best?.best_combo || 0),
    gamesPlayed: Number(best?.games_played || 0),
    rewardsLeft: Math.max(0, REWARDED_PER_DAY - Number(rewarded?.count || 0)),
    rewardsPerDay: REWARDED_PER_DAY,
    infinite: {
      rank: bestWave > 0 ? Number(infiniteAbove?.count || 0) + 1 : 0,
      bestWave,
      bestScore: Number(infinite?.best_score || 0),
      gamesPlayed: Number(infinite?.games_played || 0),
    },
  };
}

export async function onRequestGet({ request, env }) {
  const db = env.IMMIGRE_DB;
  if (!db) return json({ error: "Base communautaire indisponible." }, 503);
  await ensureSchema(db);
  await ensureKafpointsSchema(db);
  const user = await authenticatedCommunityUser(request, env).catch(() => null);
  const [board, infiniteBoard, me] = await Promise.all([leaderboard(db), infiniteLeaderboard(db), user ? playerState(db, user.id) : null]);
  return json({ leaderboard: board, infiniteLeaderboard: infiniteBoard, me });
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  const db = env.IMMIGRE_DB;
  if (!db) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "almarj", limit: 20, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const body = await readLimitedJson(request, 256 * 1024);
  await ensureSchema(db);
  await ensureKafpointsSchema(db);

  if (body.action === "start") {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
    const id = crypto.randomUUID();
    const mode = body.mode === "infinite" ? "infinite" : "classic";
    await db.prepare("INSERT INTO community_almarj_runs (id, user_id, seed, status, mode, started_at) VALUES (?, ?, ?, 'active', ?, ?)")
      .bind(id, user.id, seed, mode, new Date().toISOString()).run();
    return json({ ok: true, runId: id, seed, me: await playerState(db, user.id) });
  }

  if (body.action === "finish") {
    const runId = String(body.runId || "").trim();
    if (!/^[a-z0-9-]{16,80}$/i.test(runId)) return json({ error: "Partie introuvable." }, 400);
    const run = await db.prepare("SELECT seed, status, mode, started_at FROM community_almarj_runs WHERE id = ? AND user_id = ?").bind(runId, user.id).first();
    if (!run) return json({ error: "Partie introuvable." }, 404);
    if (run.status !== "active") return json({ error: "Cette partie est déjà enregistrée." }, 409);
    if (run.mode === "infinite") return finishInfinite(db, user, runId, run, body);
    // Une vraie partie dure au moins 45 s (plus le compte à rebours) : impossible de la finir plus vite.
    const elapsed = Date.now() - Date.parse(run.started_at);
    if (!(elapsed >= AlMarjCore.DURATION - 1500) || elapsed > 20 * 60_000) {
      await db.prepare("UPDATE community_almarj_runs SET status = 'rejected', settled_at = ? WHERE id = ?").bind(new Date().toISOString(), runId).run();
      return json({ error: "Cette partie n'a pas pu être validée." }, 409);
    }
    const result = AlMarjCore.score(AlMarjCore.schedule(Number(run.seed)), body.shots);
    const now = new Date().toISOString();
    const settle = await db.prepare("UPDATE community_almarj_runs SET status = 'settled', score = ?, settled_at = ? WHERE id = ? AND status = 'active'")
      .bind(result.score, now, runId).run();
    if (!Number(settle.meta?.changes || 0)) return json({ error: "Cette partie est déjà enregistrée." }, 409);
    const before = await db.prepare("SELECT best_score FROM community_almarj_scores WHERE user_id = ?").bind(user.id).first();
    await db.prepare(`INSERT INTO community_almarj_scores (user_id, best_score, best_combo, games_played, updated_at) VALUES (?, ?, ?, 1, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        updated_at = CASE WHEN excluded.best_score > community_almarj_scores.best_score THEN excluded.updated_at ELSE community_almarj_scores.updated_at END,
        best_score = MAX(community_almarj_scores.best_score, excluded.best_score),
        best_combo = MAX(community_almarj_scores.best_combo, excluded.best_combo),
        games_played = community_almarj_scores.games_played + 1`).bind(user.id, result.score, result.bestCombo, now).run();
    const reward = result.tier
      ? await awardKafpoints(db, { userId: user.id, action: "almarj-score", referenceKey: runId, points: result.tier.kp, label: `Al Marj Target : ${result.score} pts (${result.tier.label})`, maxAwardsPerDay: REWARDED_PER_DAY })
      : { awarded: 0 };
    const { results, ...summary } = result;
    return json({
      ok: true,
      result: summary,
      reward,
      record: result.score > Number(before?.best_score || 0),
      me: await playerState(db, user.id),
      leaderboard: await leaderboard(db),
    });
  }

  return json({ error: "Action inconnue." }, 400);
}

async function finishInfinite(db, user, runId, run, body) {
  const result = AlMarjCore.scoreInfinite(AlMarjCore.scheduleInfinite(Number(run.seed)), body.shots);
  // Le temps réel écoulé ne peut pas être plus court que la partie jouée (les pauses l'allongent seulement).
  const elapsed = Date.now() - Date.parse(run.started_at);
  if (!(elapsed >= result.endAt - 1500) || elapsed > 3 * 3600_000) {
    await db.prepare("UPDATE community_almarj_runs SET status = 'rejected', settled_at = ? WHERE id = ?").bind(new Date().toISOString(), runId).run();
    return json({ error: "Cette partie n'a pas pu être validée." }, 409);
  }
  const now = new Date().toISOString();
  const settle = await db.prepare("UPDATE community_almarj_runs SET status = 'settled', score = ?, settled_at = ? WHERE id = ? AND status = 'active'")
    .bind(result.score, now, runId).run();
  if (!Number(settle.meta?.changes || 0)) return json({ error: "Cette partie est déjà enregistrée." }, 409);
  const before = await db.prepare("SELECT best_wave, best_score FROM community_almarj_infinite WHERE user_id = ?").bind(user.id).first();
  const better = !before || result.wave > Number(before.best_wave) || (result.wave === Number(before.best_wave) && result.score > Number(before.best_score));
  const flag = better ? 1 : 0;
  await db.prepare(`INSERT INTO community_almarj_infinite (user_id, best_wave, best_score, games_played, updated_at) VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      best_wave = CASE WHEN ? THEN excluded.best_wave ELSE community_almarj_infinite.best_wave END,
      best_score = CASE WHEN ? THEN excluded.best_score ELSE community_almarj_infinite.best_score END,
      updated_at = CASE WHEN ? THEN excluded.updated_at ELSE community_almarj_infinite.updated_at END,
      games_played = community_almarj_infinite.games_played + 1`)
    .bind(user.id, result.wave, result.score, now, flag, flag, flag).run();
  const reward = result.tier
    ? await awardKafpoints(db, { userId: user.id, action: "almarj-score", referenceKey: runId, points: result.tier.kp, label: `Al Marj Target infini : vague ${result.wave} (${result.tier.label})`, maxAwardsPerDay: REWARDED_PER_DAY })
    : { awarded: 0 };
  const { results, ...summary } = result;
  return json({
    ok: true,
    result: summary,
    reward,
    record: Boolean(before) && better,
    me: await playerState(db, user.id),
    infiniteLeaderboard: await infiniteLeaderboard(db),
  });
}
