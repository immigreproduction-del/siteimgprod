import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { linkedAvatarUrl } from "./_avatars.js";
import { awardKafpoints, ensureKafpointsSchema, kafDayStart } from "./_kafpoints.js";
import { answer, newGame, publicRound, summary, usedIds, ROUNDS, TIERS } from "./_juste-kafpoint.js";
import { CATALOG_DATE } from "./_juste-kafpoint-catalog.js";

const REWARDED_PER_DAY = 3;
// Version bêta publique : les parties récompensées rapportent des Kafpoints.
const REWARDS_ON = true;
const RECENT = 60;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_justekaf_runs (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, state TEXT NOT NULL, turn INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active', score INTEGER NOT NULL DEFAULT 0, started_at TEXT NOT NULL, settled_at TEXT
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_justekaf_scores (
    user_id TEXT PRIMARY KEY, best_score INTEGER NOT NULL DEFAULT 0, games_played INTEGER NOT NULL DEFAULT 0,
    recent TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_justekaf_runs_user_idx ON community_justekaf_runs(user_id, started_at DESC)").run();
  schemaReady = true;
}

// Ouvert à tous les membres connectés (les prix restent sur le serveur, il faut un compte).
const allowed = (user) => Boolean(user);

async function leaderboard(db) {
  const rows = await db.prepare(`SELECT s.user_id, s.best_score, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url
    FROM community_justekaf_scores s JOIN community_users u ON u.id = s.user_id
    WHERE s.best_score > 0 ORDER BY s.best_score DESC, s.updated_at ASC LIMIT 10`).all();
  return (rows.results || []).map((row, index) => ({
    rank: index + 1, userId: row.user_id, displayName: row.display_name,
    avatarUrl: linkedAvatarUrl(row.avatar_url, row.user_id), bestScore: Number(row.best_score || 0),
  }));
}

async function playerState(db, userId) {
  const [best, rewarded] = await Promise.all([
    db.prepare("SELECT best_score, games_played FROM community_justekaf_scores WHERE user_id = ?").bind(userId).first(),
    db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'justekaf-score' AND created_at >= ?").bind(userId, kafDayStart()).first(),
  ]);
  return {
    bestScore: Number(best?.best_score || 0),
    gamesPlayed: Number(best?.games_played || 0),
    rewardsLeft: Math.max(0, REWARDED_PER_DAY - Number(rewarded?.count || 0)),
    rewardsPerDay: REWARDED_PER_DAY,
    rewards: REWARDS_ON,
  };
}

export async function onRequestGet({ request, env }) {
  const db = env.IMMIGRE_DB;
  if (!db) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env).catch(() => null);
  if (!allowed(user)) return json({ allowed: false });
  await ensureSchema(db);
  await ensureKafpointsSchema(db);
  const [board, me] = await Promise.all([leaderboard(db), playerState(db, user.id)]);
  return json({ allowed: true, me, leaderboard: board, tiers: TIERS, rounds: ROUNDS.map(({ kind, title, note }) => ({ kind, title, note })), pricesDate: CATALOG_DATE });
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  const db = env.IMMIGRE_DB;
  if (!db) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  if (!allowed(user)) return json({ error: "Konnecte-toi pour jouer au Juste Kafpoint." }, 401);
  const limited = await rateLimit(request, env, { scope: "justekaf", limit: 90, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const body = await readLimitedJson(request, 4 * 1024);
  await ensureSchema(db);
  await ensureKafpointsSchema(db);
  const now = Date.now();

  if (body.action === "start") {
    const row = await db.prepare("SELECT recent FROM community_justekaf_scores WHERE user_id = ?").bind(user.id).first();
    let recent = [];
    try { recent = JSON.parse(row?.recent || "[]"); } catch {}
    const state = newGame(crypto.getRandomValues(new Uint32Array(1))[0], recent, now);
    // Une app restée ouverte sur l'ancien jeu ne sait pas lire « le moins cher » : pour elle, toujours « le plus cher ».
    if (Number(body.client) < 2) state.r3.asks = state.r3.asks.map(() => "plus");
    const id = crypto.randomUUID();
    // On abandonne les parties pas finies : une seule partie active à la fois.
    await db.prepare("UPDATE community_justekaf_runs SET status = 'abandoned', settled_at = ? WHERE user_id = ? AND status = 'active'").bind(new Date(now).toISOString(), user.id).run();
    await db.prepare("INSERT INTO community_justekaf_runs (id, user_id, state, started_at) VALUES (?, ?, ?, ?)").bind(id, user.id, JSON.stringify(state), new Date(now).toISOString()).run();
    const nextRecent = [...usedIds(state), ...recent.filter((value) => !usedIds(state).includes(value))].slice(0, RECENT);
    await db.prepare(`INSERT INTO community_justekaf_scores (user_id, recent, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET recent = excluded.recent`).bind(user.id, JSON.stringify(nextRecent), new Date(now).toISOString()).run();
    return json({ ok: true, runId: id, round: publicRound(state, now), score: 0 });
  }

  if (body.action === "answer") {
    const runId = String(body.runId || "").trim();
    if (!/^[a-z0-9-]{16,80}$/i.test(runId)) return json({ error: "Partie introuvable." }, 400);
    const run = await db.prepare("SELECT state, turn, status FROM community_justekaf_runs WHERE id = ? AND user_id = ?").bind(runId, user.id).first();
    if (!run) return json({ error: "Partie introuvable." }, 404);
    if (run.status !== "active") return json({ error: "Cette partie est terminée." }, 409);
    const state = JSON.parse(run.state);
    const feedback = answer(state, { value: body.value });
    if (feedback.error) return json({ error: feedback.error }, 400);
    const result = summary(state);
    const saved = await db.prepare(`UPDATE community_justekaf_runs SET state = ?, turn = turn + 1, score = ?, status = ?, settled_at = ?
      WHERE id = ? AND turn = ? AND status = 'active'`)
      .bind(JSON.stringify(state), result.score, state.done ? "settled" : "active", state.done ? new Date(now).toISOString() : null, runId, Number(run.turn)).run();
    // Deux réponses envoyées en même temps : une seule compte.
    if (!Number(saved.meta?.changes || 0)) return json({ error: "Réponse déjà prise en compte." }, 409);
    if (!state.done) return json({ ok: true, feedback, round: publicRound(state, now), score: result.score });

    const before = await db.prepare("SELECT best_score FROM community_justekaf_scores WHERE user_id = ?").bind(user.id).first();
    await db.prepare(`INSERT INTO community_justekaf_scores (user_id, best_score, games_played, updated_at) VALUES (?, ?, 1, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        updated_at = CASE WHEN excluded.best_score > community_justekaf_scores.best_score THEN excluded.updated_at ELSE community_justekaf_scores.updated_at END,
        best_score = MAX(community_justekaf_scores.best_score, excluded.best_score),
        games_played = community_justekaf_scores.games_played + 1`).bind(user.id, result.score, new Date(now).toISOString()).run();
    const reward = REWARDS_ON && result.tier
      ? await awardKafpoints(db, { userId: user.id, action: "justekaf-score", referenceKey: runId, points: result.tier.kp, label: `Le Juste Kafpoint : ${result.score} pts (${result.tier.label})`, maxAwardsPerDay: REWARDED_PER_DAY })
      : { awarded: 0 };
    return json({
      ok: true, feedback, round: null, score: result.score, result,
      reward, record: result.score > Number(before?.best_score || 0),
      me: await playerState(db, user.id), leaderboard: await leaderboard(db),
    });
  }

  return json({ error: "Action inconnue." }, 400);
}
