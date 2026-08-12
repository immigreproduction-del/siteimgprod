import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";

let schemaReady = false;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function cleanText(value, maxLength) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return year >= 2020 && year <= 2100
    && date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

async function ensureSchema(db) {
  if (schemaReady) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS community_calendar_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'event',
      repeats_yearly INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS community_calendar_date_idx ON community_calendar_events(event_date)",
    "CREATE INDEX IF NOT EXISTS community_calendar_user_idx ON community_calendar_events(user_id)",
    `CREATE TABLE IF NOT EXISTS community_ideas (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS community_ideas_created_idx ON community_ideas(created_at DESC)",
    `CREATE TABLE IF NOT EXISTS community_idea_votes (
      idea_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (idea_id, user_id)
    )`,
    "CREATE INDEX IF NOT EXISTS community_idea_votes_user_idx ON community_idea_votes(user_id)",
    `CREATE TABLE IF NOT EXISTS community_blindtest_scores (
      user_id TEXT PRIMARY KEY,
      best_score INTEGER NOT NULL DEFAULT 0,
      best_time_ms INTEGER NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      total_score INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`,
  ];
  for (const statement of statements) await db.prepare(statement).run();
  schemaReady = true;
}

async function profileFor(db, user) {
  if (!user) return null;
  try {
    const profile = await db.prepare("SELECT id, username, display_name, avatar_url FROM community_users WHERE id = ? LIMIT 1")
      .bind(user.id)
      .first();
    return profile ? {
      id: profile.id,
      username: profile.username,
      displayName: profile.display_name || profile.username,
      avatarUrl: profile.avatar_url || "",
    } : null;
  } catch {
    return { id: user.id, username: user.username, displayName: user.username, avatarUrl: "" };
  }
}

async function calendarPayload(db, user, month) {
  const candidateMonth = /^\d{4}-\d{2}$/.test(month || "") ? month : "";
  const [candidateYear, candidateNumber] = candidateMonth.split("-").map(Number);
  const safeMonth = candidateYear >= 2020 && candidateYear <= 2100 && candidateNumber >= 1 && candidateNumber <= 12
    ? candidateMonth
    : new Date().toISOString().slice(0, 7);
  const [year, monthNumber] = safeMonth.split("-").map(Number);
  const start = `${safeMonth}-01`;
  const endDate = new Date(Date.UTC(year, monthNumber, 1));
  const end = endDate.toISOString().slice(0, 10);
  const rows = await db.prepare(`
    SELECT e.*, u.username, u.display_name, u.avatar_url
    FROM community_calendar_events e
    JOIN community_users u ON u.id = e.user_id
    WHERE (e.event_date >= ? AND e.event_date < ?) OR e.repeats_yearly = 1
    ORDER BY e.event_date ASC, e.event_time ASC, e.created_at ASC
  `).bind(start, end).all();
  const events = (rows.results || []).filter((event) => {
    if (!Number(event.repeats_yearly)) return true;
    return event.event_date.slice(5, 7) === String(monthNumber).padStart(2, "0");
  }).map((event) => {
    const sourceDay = Number(event.event_date.slice(8, 10));
    const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const recurringDate = `${year}-${String(monthNumber).padStart(2, "0")}-${String(Math.min(sourceDay, lastDay)).padStart(2, "0")}`;
    return {
      id: event.id,
      title: event.title,
      description: event.description || "",
      date: Number(event.repeats_yearly) ? recurringDate : event.event_date,
      sourceDate: event.event_date,
      time: event.event_time || "",
      category: event.category || "event",
      repeatsYearly: Boolean(Number(event.repeats_yearly)),
      authorId: event.user_id,
      author: event.username,
      displayName: event.display_name || event.username,
      avatarUrl: event.avatar_url || "",
      canDelete: event.user_id === user?.id,
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return { month: safeMonth, events, user: await profileFor(db, user) };
}

async function ideasPayload(db, user, sort) {
  const order = sort === "new" ? "i.created_at DESC" : "votes DESC, i.created_at DESC";
  const rows = await db.prepare(`
    SELECT i.*, u.username, u.display_name, u.avatar_url,
      COUNT(v.user_id) AS votes,
      MAX(CASE WHEN v.user_id = ? THEN 1 ELSE 0 END) AS viewer_voted
    FROM community_ideas i
    JOIN community_users u ON u.id = i.user_id
    LEFT JOIN community_idea_votes v ON v.idea_id = i.id
    GROUP BY i.id
    ORDER BY ${order}
    LIMIT 100
  `).bind(user?.id || "").all();
  return {
    ideas: (rows.results || []).map((idea) => ({
      id: idea.id,
      title: idea.title,
      description: idea.description || "",
      status: idea.status || "new",
      votes: Number(idea.votes || 0),
      viewerVoted: Boolean(Number(idea.viewer_voted)),
      authorId: idea.user_id,
      author: idea.username,
      displayName: idea.display_name || idea.username,
      avatarUrl: idea.avatar_url || "",
      createdAt: idea.created_at,
      canDelete: idea.user_id === user?.id,
    })),
    user: await profileFor(db, user),
  };
}

async function scoresPayload(db, user) {
  const rows = await db.prepare(`
    SELECT s.*, u.username, u.display_name, u.avatar_url
    FROM community_blindtest_scores s
    JOIN community_users u ON u.id = s.user_id
    ORDER BY s.best_score DESC,
      CASE WHEN s.best_time_ms > 0 THEN s.best_time_ms ELSE 2147483647 END ASC,
      s.updated_at ASC
    LIMIT 50
  `).all();
  return {
    scores: (rows.results || []).map((score, index) => ({
      rank: index + 1,
      userId: score.user_id,
      username: score.username,
      displayName: score.display_name || score.username,
      avatarUrl: score.avatar_url || "",
      bestScore: Number(score.best_score || 0),
      bestTimeMs: Number(score.best_time_ms || 0),
      gamesPlayed: Number(score.games_played || 0),
      updatedAt: score.updated_at,
    })),
    user: await profileFor(db, user),
  };
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  await ensureSchema(env.IMMIGRE_DB);
  const user = await authenticatedCommunityUser(request, env);
  const url = new URL(request.url);
  const view = url.searchParams.get("view") || "calendar";
  if (view === "calendar") return json(await calendarPayload(env.IMMIGRE_DB, user, url.searchParams.get("month")));
  if (view === "ideas") return json(await ideasPayload(env.IMMIGRE_DB, user, url.searchParams.get("sort")));
  if (view === "blindtest-scores") return json(await scoresPayload(env.IMMIGRE_DB, user));
  return json({ error: "Vue inconnue." }, 404);
}

export async function onRequestPost({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const originError = sameOriginError(request);
  if (originError) return originError;
  await ensureSchema(env.IMMIGRE_DB);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnecte-toi pour participer." }, 401);
  const limited = await rateLimit(request, env, { scope: "community-suite-write", limit: 30, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const body = await readLimitedJson(request, 16 * 1024);
  const action = String(body.action || "");
  const db = env.IMMIGRE_DB;
  const now = new Date().toISOString();

  if (action === "create-event") {
    const title = cleanText(body.title, 80);
    const description = cleanText(body.description, 400);
    const date = String(body.date || "");
    const time = /^\d{2}:\d{2}$/.test(String(body.time || "")) ? String(body.time) : "";
    const category = ["birthday", "event", "stream", "release", "other"].includes(body.category) ? body.category : "event";
    if (title.length < 2 || !validDate(date)) return json({ error: "Ajoute un titre et une date valides." }, 400);
    await db.prepare(`INSERT INTO community_calendar_events
      (id, user_id, title, description, event_date, event_time, category, repeats_yearly, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), user.id, title, description, date, time, category, body.repeatsYearly ? 1 : 0, now)
      .run();
    return json({ ok: true }, 201);
  }

  if (action === "delete-event") {
    const id = cleanText(body.id, 80);
    const result = await db.prepare("DELETE FROM community_calendar_events WHERE id = ? AND user_id = ?").bind(id, user.id).run();
    if (!Number(result.meta?.changes || 0)) return json({ error: "Événement introuvable ou non modifiable." }, 404);
    return json({ ok: true });
  }

  if (action === "create-idea") {
    const title = cleanText(body.title, 100);
    const description = cleanText(body.description, 600);
    if (title.length < 3) return json({ error: "Donne un titre un peu plus précis à ton idée." }, 400);
    await db.prepare(`INSERT INTO community_ideas (id, user_id, title, description, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'new', ?, ?)`)
      .bind(crypto.randomUUID(), user.id, title, description, now, now)
      .run();
    return json({ ok: true }, 201);
  }

  if (action === "delete-idea") {
    const id = cleanText(body.id, 80);
    const owned = await db.prepare("SELECT id FROM community_ideas WHERE id = ? AND user_id = ? LIMIT 1").bind(id, user.id).first();
    if (!owned) return json({ error: "Idée introuvable ou non modifiable." }, 404);
    await db.batch([
      db.prepare("DELETE FROM community_idea_votes WHERE idea_id = ?").bind(id),
      db.prepare("DELETE FROM community_ideas WHERE id = ?").bind(id),
    ]);
    return json({ ok: true });
  }

  if (action === "toggle-idea-vote") {
    const id = cleanText(body.id, 80);
    const idea = await db.prepare("SELECT id FROM community_ideas WHERE id = ? LIMIT 1").bind(id).first();
    if (!idea) return json({ error: "Cette idée n'existe plus." }, 404);
    const existing = await db.prepare("SELECT idea_id FROM community_idea_votes WHERE idea_id = ? AND user_id = ? LIMIT 1").bind(id, user.id).first();
    if (existing) await db.prepare("DELETE FROM community_idea_votes WHERE idea_id = ? AND user_id = ?").bind(id, user.id).run();
    else await db.prepare("INSERT INTO community_idea_votes (idea_id, user_id, created_at) VALUES (?, ?, ?)").bind(id, user.id, now).run();
    return json({ ok: true, voted: !existing });
  }

  if (action === "submit-blindtest-score") {
    const score = Math.max(0, Math.min(10, Math.trunc(Number(body.score) || 0)));
    const timeMs = Math.max(1, Math.min(10 * 60 * 1000, Math.trunc(Number(body.timeMs) || 1)));
    await db.prepare(`
      INSERT INTO community_blindtest_scores (user_id, best_score, best_time_ms, games_played, total_score, updated_at)
      VALUES (?, ?, ?, 1, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        best_time_ms = CASE
          WHEN excluded.best_score > community_blindtest_scores.best_score THEN excluded.best_time_ms
          WHEN excluded.best_score = community_blindtest_scores.best_score
            AND (community_blindtest_scores.best_time_ms = 0 OR excluded.best_time_ms < community_blindtest_scores.best_time_ms)
            THEN excluded.best_time_ms
          ELSE community_blindtest_scores.best_time_ms
        END,
        best_score = MAX(community_blindtest_scores.best_score, excluded.best_score),
        games_played = community_blindtest_scores.games_played + 1,
        total_score = community_blindtest_scores.total_score + excluded.total_score,
        updated_at = excluded.updated_at
    `).bind(user.id, score, timeMs, score, now).run();
    return json({ ok: true, ...(await scoresPayload(db, user)) });
  }

  return json({ error: "Action inconnue." }, 400);
}
