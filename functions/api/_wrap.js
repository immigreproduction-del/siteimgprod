// « Ton Wrap Immigré Prod » : l'année d'un membre, calculée à la demande depuis D1.
// Chaque partie est isolée : une table absente ou une requête en échec vide seulement sa partie, jamais tout le Wrap.

const TIME_ZONE = "Europe/Paris";
const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

async function safe(task, fallback) {
  try {
    return await task();
  } catch {
    return fallback;
  }
}

async function all(db, sql, ...values) {
  const result = await db.prepare(sql).bind(...values).all();
  return result.results || [];
}

async function first(db, sql, ...values) {
  return (await db.prepare(sql).bind(...values).first()) || {};
}

const parisParts = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function localParts(iso) {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = Object.fromEntries(parisParts.formatToParts(date).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, month: Number(parts.month) - 1, hour: Number(parts.hour) % 24 };
}

function longestStreak(dayKeys) {
  const days = [...new Set(dayKeys)].sort();
  let best = 0;
  let run = 0;
  let previous = 0;
  for (const key of days) {
    const time = Date.parse(`${key}T12:00:00Z`);
    run = previous && Math.round((time - previous) / 86_400_000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = time;
  }
  return best;
}

// Rang en pourcentage : 3 = « top 3 % ». null quand il y a trop peu de monde pour que ça veuille dire quelque chose.
function topPercent(rows, userId) {
  const sorted = rows.map((row) => ({ id: row.user_id, value: Number(row.value) || 0 })).filter((row) => row.value > 0).sort((a, b) => b.value - a.value);
  const index = sorted.findIndex((row) => row.id === userId);
  if (index < 0 || sorted.length < 3) return { rank: index < 0 ? 0 : index + 1, of: sorted.length, top: null };
  return { rank: index + 1, of: sorted.length, top: Math.max(1, Math.ceil(((index + 1) / sorted.length) * 100)) };
}

function trackCard(catalog, id, fallbackTitle = "") {
  const track = catalog.get(id);
  return {
    id,
    title: track?.title || fallbackTitle || "Titre Immigré Prod",
    artwork: track?.artwork || "",
    account: track?.account || "Immigré Production",
    durationMs: Number(track?.durationMs) || 0,
    streamUrl: String(track?.streamUrl || "").startsWith("/api/audio") ? track.streamUrl : "",
    streamFormat: track?.streamFormat || "",
  };
}

async function musicSection(db, userId, range, catalog) {
  const events = await all(db, `
    SELECT track_id, track_title, played_at, progress_ratio FROM community_listening_events
    WHERE user_id = ? AND played_at >= ? AND played_at < ?
    ORDER BY played_at ASC LIMIT 20000
  `, userId, range.start, range.end);
  const byTrack = new Map();
  const months = Array(12).fill(0);
  const hours = Array(24).fill(0);
  const days = [];
  let estimatedSeconds = 0;
  for (const event of events) {
    const parts = localParts(event.played_at);
    if (!parts) continue;
    months[parts.month] += 1;
    hours[parts.hour] += 1;
    days.push(parts.day);
    const entry = byTrack.get(event.track_id) || { plays: 0, title: event.track_title || "" };
    entry.plays += 1;
    byTrack.set(event.track_id, entry);
    const duration = Number(catalog.get(event.track_id)?.durationMs) || 180_000;
    const ratio = Number(event.progress_ratio);
    estimatedSeconds += (duration / 1000) * (Number.isFinite(ratio) && ratio > 0 ? Math.min(1, ratio) : .8);
  }
  const listened = await safe(() => first(db, `
    SELECT COALESCE(SUM(listened_seconds), 0) AS seconds FROM community_listening_sessions
    WHERE user_id = ? AND started_at >= ? AND started_at < ? AND invalidated_at IS NULL
  `, userId, range.start, range.end), {});
  const seconds = Math.max(Number(listened.seconds) || 0, estimatedSeconds);
  const top = [...byTrack.entries()].sort((a, b) => b[1].plays - a[1].plays).slice(0, 5)
    .map(([id, entry]) => ({ ...trackCard(catalog, id, entry.title), plays: entry.plays }));
  const ranking = await safe(async () => topPercent(await all(db, `
    SELECT user_id, COUNT(*) AS value FROM community_listening_events
    WHERE played_at >= ? AND played_at < ? GROUP BY user_id
  `, range.start, range.end), userId), { top: null });
  const peakMonth = months.some(Boolean) ? months.indexOf(Math.max(...months)) : -1;
  const peakHour = hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : -1;
  const firstEvent = events[0];
  return {
    plays: events.length,
    minutes: Math.round(seconds / 60),
    distinctTracks: byTrack.size,
    activeDays: new Set(days).size,
    streak: longestStreak(days),
    months,
    hours,
    peakMonth,
    peakMonthLabel: peakMonth >= 0 ? MONTHS[peakMonth] : "",
    peakHour,
    nightShare: events.length ? Math.round((hours.slice(22).concat(hours.slice(0, 5)).reduce((sum, value) => sum + value, 0) / events.length) * 100) : 0,
    top,
    firstTrack: firstEvent ? { ...trackCard(catalog, firstEvent.track_id, firstEvent.track_title), at: firstEvent.played_at } : null,
    topPercent: ranking.top,
    listenersCount: ranking.of || 0,
  };
}

async function kommuSection(db, range, catalog) {
  const rows = await all(db, `
    SELECT track_id, MAX(track_title) AS title, COUNT(*) AS plays, COUNT(DISTINCT user_id) AS listeners
    FROM community_listening_events WHERE played_at >= ? AND played_at < ?
    GROUP BY track_id ORDER BY plays DESC LIMIT 1
  `, range.start, range.end);
  const totals = await first(db, `
    SELECT COUNT(*) AS plays, COUNT(DISTINCT user_id) AS listeners FROM community_listening_events
    WHERE played_at >= ? AND played_at < ?
  `, range.start, range.end);
  const row = rows[0];
  return {
    topTrack: row ? { ...trackCard(catalog, row.track_id, row.title), plays: Number(row.plays) || 0, listeners: Number(row.listeners) || 0 } : null,
    plays: Number(totals.plays) || 0,
    listeners: Number(totals.listeners) || 0,
  };
}

// Dans l'appli, on aime un post avec la réaction « keur keur » (le cœur de l'ancien site est rare) :
// les « keurs reçus » additionnent donc les keurs sur tes posts et tes commentaires, les anciens likes
// et les keurs sur tes Kapsules encore en ligne. Les ouin ouin sont comptés à part.
async function socialSection(db, userId, range) {
  const posts = await safe(() => first(db, `
    SELECT SUM(CASE WHEN repost_of IS NULL THEN 1 ELSE 0 END) AS posts, SUM(CASE WHEN repost_of IS NOT NULL THEN 1 ELSE 0 END) AS reposts
    FROM community_posts WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end), {});
  const likes = await safe(() => first(db, `
    SELECT COUNT(*) AS value FROM community_post_likes l JOIN community_posts p ON p.id = l.post_id
    WHERE p.user_id = ? AND l.user_id != ? AND l.created_at >= ? AND l.created_at < ?
  `, userId, userId, range.start, range.end), {});
  const postReactions = await safe(() => first(db, `
    SELECT SUM(CASE WHEN r.reaction = 'keur' THEN 1 ELSE 0 END) AS keur, SUM(CASE WHEN r.reaction = 'ouinouin' THEN 1 ELSE 0 END) AS ouin
    FROM community_post_reactions r JOIN community_posts p ON p.id = r.post_id
    WHERE p.user_id = ? AND r.user_id != ? AND r.created_at >= ? AND r.created_at < ?
  `, userId, userId, range.start, range.end), {});
  const commentReactions = await safe(() => first(db, `
    SELECT SUM(CASE WHEN r.reaction = 'keur' THEN 1 ELSE 0 END) AS keur, SUM(CASE WHEN r.reaction = 'ouinouin' THEN 1 ELSE 0 END) AS ouin
    FROM community_comment_reactions r JOIN community_post_comments c ON c.id = r.comment_id
    WHERE c.user_id = ? AND r.user_id != ? AND r.created_at >= ? AND r.created_at < ?
  `, userId, userId, range.start, range.end), {});
  const kapsuleKeurs = await safe(() => first(db, `
    SELECT COUNT(*) AS value FROM community_kapsule_views v JOIN community_kapsules k ON k.id = v.kapsule_id
    WHERE k.user_id = ? AND v.liked = 1 AND v.viewed_at >= ? AND v.viewed_at < ?
  `, userId, range.start, range.end), {});
  const comments = await safe(() => first(db, `
    SELECT COUNT(*) AS value FROM community_post_comments WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end), {});
  const kapsules = await safe(() => first(db, `
    SELECT COUNT(*) AS value FROM community_kapsules WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end), {});
  // Le post le plus aimé : keurs + anciens likes.
  const best = await safe(async () => (await all(db, `
    SELECT p.id, p.body, p.media_url, p.media_type, p.created_at,
      (SELECT COUNT(*) FROM community_post_reactions r WHERE r.post_id = p.id AND r.reaction = 'keur' AND r.user_id != p.user_id)
      + (SELECT COUNT(*) FROM community_post_likes l WHERE l.post_id = p.id AND l.user_id != p.user_id) AS likes
    FROM community_posts p
    WHERE p.user_id = ? AND p.repost_of IS NULL AND p.created_at >= ? AND p.created_at < ?
    ORDER BY likes DESC, p.created_at DESC LIMIT 1
  `, userId, range.start, range.end))[0], null);
  // Ton plus grand fan : celui qui t'a mis le plus de keurs (posts, commentaires, anciens likes).
  const fans = await safe(() => all(db, `
    SELECT u.id, u.username, u.display_name, COUNT(*) AS value FROM (
      SELECT r.user_id FROM community_post_reactions r JOIN community_posts p ON p.id = r.post_id
        WHERE p.user_id = ? AND r.reaction = 'keur' AND r.created_at >= ? AND r.created_at < ?
      UNION ALL
      SELECT r.user_id FROM community_comment_reactions r JOIN community_post_comments c ON c.id = r.comment_id
        WHERE c.user_id = ? AND r.reaction = 'keur' AND r.created_at >= ? AND r.created_at < ?
      UNION ALL
      SELECT l.user_id FROM community_post_likes l JOIN community_posts p ON p.id = l.post_id
        WHERE p.user_id = ? AND l.created_at >= ? AND l.created_at < ?
    ) f JOIN community_users u ON u.id = f.user_id
    WHERE f.user_id != ?
    GROUP BY u.id ORDER BY value DESC LIMIT 1
  `, userId, range.start, range.end, userId, range.start, range.end, userId, range.start, range.end, userId), []);
  const fan = fans[0];
  const keurs = (Number(postReactions.keur) || 0) + (Number(commentReactions.keur) || 0) + (Number(likes.value) || 0) + (Number(kapsuleKeurs.value) || 0);
  return {
    posts: Number(posts.posts) || 0,
    reposts: Number(posts.reposts) || 0,
    likesReceived: keurs,
    ouinReceived: (Number(postReactions.ouin) || 0) + (Number(commentReactions.ouin) || 0),
    reactionsReceived: keurs + (Number(postReactions.ouin) || 0) + (Number(commentReactions.ouin) || 0),
    comments: Number(comments.value) || 0,
    // Les Kapsules s'effacent après 24 h : seules celles encore en ligne sont comptées, donc on ne les affiche pas en tuile.
    kapsules: Number(kapsules.value) || 0,
    bestPost: best && Number(best.likes) > 0 ? {
      body: String(best.body || "").slice(0, 220),
      mediaUrl: best.media_type === "image" || /\/image\/upload\//.test(String(best.media_url || "")) ? String(best.media_url || "") : "",
      likes: Number(best.likes) || 0,
      createdAt: best.created_at,
    } : null,
    topFan: fan ? { name: fan.display_name || fan.username, likes: Number(fan.value) || 0 } : null,
  };
}

async function votesSection(db, userId, range) {
  const day = (iso) => iso.slice(0, 10);
  const row = await first(db, `
    SELECT COUNT(*) AS total, SUM(CASE WHEN choice = 'keur' THEN 1 ELSE 0 END) AS keur
    FROM community_daily_votes WHERE user_id = ? AND vote_day >= ? AND vote_day < ?
  `, userId, day(range.start), day(range.end));
  const total = Number(row.total) || 0;
  const keur = Number(row.keur) || 0;
  return { total, keur, ouin: total - keur, team: total ? (keur >= total - keur ? "keur" : "ouin") : "" };
}

async function kafpointsSection(db, userId, range) {
  const mine = await first(db, `
    SELECT COALESCE(SUM(CASE WHEN points > 0 THEN points ELSE 0 END), 0) AS earned,
           COALESCE(SUM(CASE WHEN points < 0 THEN -points ELSE 0 END), 0) AS spent,
           COUNT(*) AS moves
    FROM community_kafpoints_ledger WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end);
  const ranking = await safe(async () => topPercent(await all(db, `
    SELECT user_id, SUM(points) AS value FROM community_kafpoints_ledger
    WHERE points > 0 AND created_at >= ? AND created_at < ? GROUP BY user_id
  `, range.start, range.end), userId), { top: null, rank: 0 });
  const purchases = await safe(() => first(db, `
    SELECT COUNT(*) AS value FROM community_kafpoints_purchases WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end), {});
  return {
    earned: Number(mine.earned) || 0,
    spent: Number(mine.spent) || 0,
    purchases: Number(purchases.value) || 0,
    rank: ranking.rank || 0,
    topPercent: ranking.top,
  };
}

async function gamesSection(db, userId, range) {
  const kafmillion = await safe(() => first(db, `
    SELECT COUNT(*) AS games, COALESCE(MAX(gain), 0) AS best, COALESCE(MAX(reached_question), 0) AS question
    FROM community_kafmillion_runs WHERE user_id = ? AND created_at >= ? AND created_at < ?
  `, userId, range.start, range.end), {});
  const sessions = await safe(() => all(db, `
    SELECT kind, COUNT(*) AS games, COALESCE(MAX(score), 0) AS best FROM community_game_sessions
    WHERE user_id = ? AND created_at >= ? AND created_at < ? GROUP BY kind
  `, userId, range.start, range.end), []);
  const almarj = await safe(() => first(db, `
    SELECT COUNT(*) AS games, COALESCE(MAX(score), 0) AS best FROM community_almarj_runs
    WHERE user_id = ? AND started_at >= ? AND started_at < ?
  `, userId, range.start, range.end), {});
  const justekaf = await safe(() => first(db, `
    SELECT COUNT(*) AS games, COALESCE(MAX(score), 0) AS best FROM community_justekaf_runs
    WHERE user_id = ? AND started_at >= ? AND started_at < ?
  `, userId, range.start, range.end), {});
  const blindtest = await safe(() => first(db, "SELECT best_score, games_played FROM community_blindtest_scores WHERE user_id = ?", userId), {});
  const blindSessions = sessions.find((row) => /blind/i.test(row.kind));
  const list = [
    { key: "kafmillion", name: "Qui veut gagner des Kafpoints", games: Number(kafmillion.games) || 0, best: Number(kafmillion.best) || 0, unit: "KP" },
    { key: "blindtest", name: "Kafblindtest", games: Number(blindSessions?.games) || Number(blindtest.games_played) || 0, best: Number(blindtest.best_score) || Number(blindSessions?.best) || 0, unit: "pts" },
    { key: "almarj", name: "Al Marj", games: Number(almarj.games) || 0, best: Number(almarj.best) || 0, unit: "pts" },
    { key: "justekaf", name: "Juste Kafpoint", games: Number(justekaf.games) || 0, best: Number(justekaf.best) || 0, unit: "pts" },
  ].filter((game) => game.games > 0).sort((a, b) => b.games - a.games);
  return {
    total: list.reduce((sum, game) => sum + game.games, 0),
    favorite: list[0] || null,
    list,
    kafmillionBest: Number(kafmillion.best) || 0,
    kafmillionQuestion: Number(kafmillion.question) || 0,
  };
}

async function mondeSection(db, userId) {
  const row = await first(db, "SELECT xp FROM community_monde_exp WHERE user_id = ?", userId);
  return { xp: Number(row.xp) || 0 };
}

// Le profil de l'année : le trait qui ressort le plus, rapporté à un niveau « normal » pour chaque activité.
function persona({ music, social, games, monde, votes }) {
  const scores = [
    ["noctambule", music.plays >= 15 && music.nightShare >= 35 ? 3 + music.nightShare / 25 : 0],
    ["melomane", music.plays / 60],
    ["kommentateur", (social.posts * 2 + social.comments + social.reposts) / 25],
    ["kompetiteur", games.total / 15],
    ["explorateur", monde.xp / 1500],
    ["fidele", (music.activeDays + votes.total) / 70],
  ].sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= .35 ? scores[0][0] : "observateur";
}

export async function yearWrap(db, user, { year, catalog = [] }) {
  const range = { start: `${year}-01-01T00:00:00.000Z`, end: `${year + 1}-01-01T00:00:00.000Z` };
  const tracks = new Map((Array.isArray(catalog) ? catalog : []).map((track) => [track.id, track]));
  const emptyMusic = { plays: 0, minutes: 0, distinctTracks: 0, activeDays: 0, streak: 0, months: Array(12).fill(0), hours: Array(24).fill(0), peakMonth: -1, peakMonthLabel: "", peakHour: -1, nightShare: 0, top: [], firstTrack: null, topPercent: null, listenersCount: 0 };
  const [music, kommu, social, votes, kafpoints, games, monde] = await Promise.all([
    safe(() => musicSection(db, user.id, range, tracks), emptyMusic),
    safe(() => kommuSection(db, range, tracks), { topTrack: null, plays: 0, listeners: 0 }),
    safe(() => socialSection(db, user.id, range), { posts: 0, reposts: 0, likesReceived: 0, ouinReceived: 0, reactionsReceived: 0, comments: 0, kapsules: 0, bestPost: null, topFan: null }),
    safe(() => votesSection(db, user.id, range), { total: 0, keur: 0, ouin: 0, team: "" }),
    safe(() => kafpointsSection(db, user.id, range), { earned: 0, spent: 0, purchases: 0, rank: 0, topPercent: null }),
    safe(() => gamesSection(db, user.id, range), { total: 0, favorite: null, list: [], kafmillionBest: 0, kafmillionQuestion: 0 }),
    safe(() => mondeSection(db, user.id), { xp: 0 }),
  ]);
  const data = { music, kommu, social, votes, kafpoints, games, monde };
  return {
    year,
    generatedAt: new Date().toISOString(),
    user: {
      name: user.display_name || user.username,
      username: user.username,
      memberSince: user.created_at || "",
      newThisYear: String(user.created_at || "").startsWith(String(year)),
    },
    ...data,
    persona: persona(data),
  };
}
