import { linkedAvatarUrl } from "./_avatars.js";
import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { sendPushToUser } from "./push.js";
import { awardKafpoints, SHOP_ITEMS } from "./_kafpoints.js";
import { answerGame, blindQuestions, createGameSession, gameSession } from "./_game-sessions.js";

let schemaReady = false;
const IDEA_ADMINS = new Set(["luigi", "louisdegigi"]);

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

function normalizeIdentity(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function canManageIdeas(user) {
  return IDEA_ADMINS.has(normalizeIdentity(user?.username));
}

function frameAsset(itemId) {
  return SHOP_ITEMS.find((item) => item.type === "frame" && item.id === itemId)?.image || "";
}

async function equippedFrameMap(db) {
  try {
    const result = await db.prepare("SELECT user_id, item_id FROM community_kafpoints_inventory WHERE item_type = 'frame' AND equipped = 1").all();
    return new Map((result.results || []).map((row) => [row.user_id, frameAsset(row.item_id)]));
  } catch (error) {
    if (/community_kafpoints_inventory|no such table/i.test(String(error?.message || error))) return new Map();
    throw error;
  }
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

export async function ensureCommunitySuiteSchema(db) {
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
    "CREATE INDEX IF NOT EXISTS community_ideas_status_idx ON community_ideas(status, created_at DESC)",
    `CREATE TABLE IF NOT EXISTS community_idea_votes (
      idea_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      vote INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      PRIMARY KEY (idea_id, user_id)
    )`,
    "CREATE INDEX IF NOT EXISTS community_idea_votes_user_idx ON community_idea_votes(user_id)",
    `CREATE TABLE IF NOT EXISTS community_idea_comments (
      id TEXT PRIMARY KEY,
      idea_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    "CREATE INDEX IF NOT EXISTS community_idea_comments_idea_idx ON community_idea_comments(idea_id, created_at)",
    `CREATE TABLE IF NOT EXISTS community_blindtest_scores (
      user_id TEXT PRIMARY KEY,
      best_score INTEGER NOT NULL DEFAULT 0,
      best_time_ms INTEGER NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      total_score INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS community_calendar_preferences (
      user_id TEXT PRIMARY KEY,
      reminders_enabled INTEGER NOT NULL DEFAULT 0,
      asked_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS community_calendar_reminder_deliveries (
      event_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      occurrence_date TEXT NOT NULL,
      reminder_kind TEXT NOT NULL,
      sent_at TEXT NOT NULL,
      PRIMARY KEY (event_id, user_id, occurrence_date, reminder_kind)
    )`,
    "CREATE INDEX IF NOT EXISTS community_calendar_preferences_enabled_idx ON community_calendar_preferences(reminders_enabled)",
  ];
  for (const statement of statements) await db.prepare(statement).run();
  try { await db.prepare("ALTER TABLE community_idea_votes ADD COLUMN vote INTEGER NOT NULL DEFAULT 1").run(); } catch (error) { if (!/duplicate column/i.test(String(error?.message || error))) throw error; }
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
      avatarUrl: linkedAvatarUrl(event.avatar_url, event.user_id),
      canDelete: event.user_id === user?.id,
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  let reminderPreference = null;
  if (user) {
    reminderPreference = await db.prepare("SELECT reminders_enabled, asked_at FROM community_calendar_preferences WHERE user_id = ? LIMIT 1")
      .bind(user.id)
      .first();
  }
  return {
    month: safeMonth,
    events,
    user: await profileFor(db, user),
    reminders: user ? {
      enabled: Boolean(Number(reminderPreference?.reminders_enabled || 0)),
      asked: Boolean(reminderPreference?.asked_at),
    } : null,
  };
}

function parisClock(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

function localShift(date, time, minutes) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day, hour, minute) + minutes * 60_000);
  return {
    date: shifted.toISOString().slice(0, 10),
    minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

function deterministicReminderMinute(eventId, userId, occurrenceDate) {
  const source = `${eventId}:${userId}:${occurrenceDate}`;
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return 10 * 60 + (Math.abs(hash) % (8 * 60));
}

function occurrenceFor(event, clockDate) {
  if (!Number(event.repeats_yearly)) return event.event_date;
  const [year] = clockDate.split("-");
  const candidate = `${year}-${event.event_date.slice(5)}`;
  return validDate(candidate) ? candidate : `${year}-02-28`;
}

export async function dispatchCalendarReminders(db, env, now = new Date()) {
  await ensureCommunitySuiteSchema(db);
  const clock = parisClock(now);
  const tomorrow = localShift(clock.date, "12:00", 24 * 60).date;
  const [eventsResult, usersResult] = await Promise.all([
    db.prepare(`SELECT id, title, event_date, event_time, category, repeats_yearly FROM community_calendar_events
      WHERE event_date IN (?, ?) OR repeats_yearly = 1`).bind(clock.date, tomorrow).all(),
    db.prepare("SELECT user_id FROM community_calendar_preferences WHERE reminders_enabled = 1").all(),
  ]);
  const users = usersResult.results || [];
  let sent = 0;
  for (const event of eventsResult.results || []) {
    const occurrenceDate = occurrenceFor(event, clock.date);
    if (![clock.date, tomorrow].includes(occurrenceDate)) continue;
    for (const preference of users) {
      const timed = /^\d{2}:\d{2}$/.test(event.event_time || "");
      const schedule = timed
        ? localShift(occurrenceDate, event.event_time, -60)
        : { date: occurrenceDate, minute: deterministicReminderMinute(event.id, preference.user_id, occurrenceDate) };
      if (schedule.date !== clock.date || clock.minute < schedule.minute || clock.minute > schedule.minute + 20) continue;
      const reminderKind = timed ? "one-hour" : "daily-random";
      const existing = await db.prepare(`SELECT event_id FROM community_calendar_reminder_deliveries
        WHERE event_id = ? AND user_id = ? AND occurrence_date = ? AND reminder_kind = ? LIMIT 1`)
        .bind(event.id, preference.user_id, occurrenceDate, reminderKind)
        .first();
      if (existing) continue;
      const delivered = await sendPushToUser(db, env, preference.user_id, {
        title: "K kom Kalendar",
        body: timed ? `${event.title} commence dans 1 heure.` : `Aujourd'hui dans la kommu : ${event.title}.`,
        url: "/social-app/?view=calendar",
        tag: `calendar-${event.id}-${occurrenceDate}`,
      });
      if (!delivered) continue;
      await db.prepare(`INSERT INTO community_calendar_reminder_deliveries
        (event_id, user_id, occurrence_date, reminder_kind, sent_at) VALUES (?, ?, ?, ?, ?)`)
        .bind(event.id, preference.user_id, occurrenceDate, reminderKind, now.toISOString())
        .run();
      sent += delivered;
    }
  }
  return { ok: true, sent, checkedAt: now.toISOString() };
}

async function ideasPayload(db, user, sort, status) {
  const requestedStatus = status === "validated" ? "validated" : "new";
  const order = sort === "new" ? "i.created_at DESC" : "votes DESC, i.created_at DESC";
  const rows = await db.prepare(`
    SELECT i.*, u.username, u.display_name, u.avatar_url,
      COALESCE(SUM(CASE WHEN v.vote = 1 THEN 1 WHEN v.vote = -1 THEN -1 ELSE 0 END), 0) AS votes,
      COALESCE(SUM(CASE WHEN v.vote = 1 THEN 1 ELSE 0 END), 0) AS up_votes,
      COALESCE(SUM(CASE WHEN v.vote = -1 THEN 1 ELSE 0 END), 0) AS down_votes,
      COALESCE((SELECT viewer_vote.vote FROM community_idea_votes viewer_vote WHERE viewer_vote.idea_id = i.id AND viewer_vote.user_id = ? LIMIT 1), 0) AS viewer_vote
    FROM community_ideas i
    JOIN community_users u ON u.id = i.user_id
    LEFT JOIN community_idea_votes v ON v.idea_id = i.id
    WHERE i.status = ?
    GROUP BY i.id
    ORDER BY ${order}
    LIMIT 100
  `).bind(user?.id || "", requestedStatus).all();
  const frameByUser = await equippedFrameMap(db);
  let commentRows = { results: [] };
  try {
    commentRows = await db.prepare(`SELECT c.id, c.idea_id, c.user_id, c.body, c.created_at, u.username, u.display_name, u.avatar_url
      FROM community_idea_comments c JOIN community_users u ON u.id = c.user_id
      ORDER BY c.created_at ASC LIMIT 500`).all();
  } catch (error) { if (!/no such table/i.test(String(error?.message || error))) throw error; }
  const commentsByIdea = new Map();
  for (const comment of commentRows.results || []) {
    if (!commentsByIdea.has(comment.idea_id)) commentsByIdea.set(comment.idea_id, []);
    commentsByIdea.get(comment.idea_id).push({ id: comment.id, userId: comment.user_id, username: comment.username, displayName: comment.display_name || comment.username, avatarUrl: linkedAvatarUrl(comment.avatar_url, comment.user_id), kafFrameImage: frameByUser.get(comment.user_id) || "", body: comment.body, createdAt: comment.created_at, canDelete: comment.user_id === user?.id });
  }
  return {
    ideas: (rows.results || []).map((idea) => ({
      id: idea.id,
      title: idea.title,
      description: idea.description || "",
      status: idea.status || "new",
      votes: Number(idea.votes || 0),
      upVotes: Number(idea.up_votes || 0),
      downVotes: Number(idea.down_votes || 0),
      viewerVote: Number(idea.viewer_vote || 0),
      comments: commentsByIdea.get(idea.id) || [],
      authorId: idea.user_id,
      author: idea.username,
      displayName: idea.display_name || idea.username,
      avatarUrl: linkedAvatarUrl(idea.avatar_url, idea.user_id),
      kafFrameImage: frameByUser.get(idea.user_id) || "",
      createdAt: idea.created_at,
      canDelete: idea.user_id === user?.id,
      canValidate: canManageIdeas(user),
    })),
    user: await profileFor(db, user),
    status: requestedStatus,
    canManageIdeas: canManageIdeas(user),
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
  const frameByUser = await equippedFrameMap(db);
  return {
    scores: (rows.results || []).map((score, index) => ({
      rank: index + 1,
      userId: score.user_id,
      username: score.username,
      displayName: score.display_name || score.username,
      avatarUrl: linkedAvatarUrl(score.avatar_url, score.user_id),
      kafFrameImage: frameByUser.get(score.user_id) || "",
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
  await ensureCommunitySuiteSchema(env.IMMIGRE_DB);
  const user = await authenticatedCommunityUser(request, env);
  const url = new URL(request.url);
  const view = url.searchParams.get("view") || "calendar";
  if (view === "calendar") return json(await calendarPayload(env.IMMIGRE_DB, user, url.searchParams.get("month")));
  if (view === "ideas") return json(await ideasPayload(env.IMMIGRE_DB, user, url.searchParams.get("sort"), url.searchParams.get("status")));
  if (view === "blindtest-scores") return json(await scoresPayload(env.IMMIGRE_DB, user));
  return json({ error: "Vue inconnue." }, 404);
}

export async function onRequestPost({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const originError = sameOriginError(request);
  if (originError) return originError;
  await ensureCommunitySuiteSchema(env.IMMIGRE_DB);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnecte-toi pour participer." }, 401);
  const limited = await rateLimit(request, env, { scope: "community-suite-write", limit: 30, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const body = await readLimitedJson(request, 16 * 1024);
  const action = String(body.action || "");
  const db = env.IMMIGRE_DB;
  const now = new Date().toISOString();

  if (action === "set-calendar-reminders") {
    const enabled = Boolean(body.enabled);
    await db.prepare(`INSERT INTO community_calendar_preferences (user_id, reminders_enabled, asked_at, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET reminders_enabled = excluded.reminders_enabled, asked_at = excluded.asked_at, updated_at = excluded.updated_at`)
      .bind(user.id, enabled ? 1 : 0, now, now)
      .run();
    return json({ ok: true, enabled });
  }

  if (action === "create-event") {
    const title = cleanText(body.title, 80);
    const description = cleanText(body.description, 400);
    const date = String(body.date || "");
    const time = /^\d{2}:\d{2}$/.test(String(body.time || "")) ? String(body.time) : "";
    const category = ["birthday", "event", "stream", "release", "other"].includes(body.category) ? body.category : "event";
    if (title.length < 2 || !validDate(date)) return json({ error: "Ajoute un titre et une date valides." }, 400);
    const eventId = crypto.randomUUID();
    await db.prepare(`INSERT INTO community_calendar_events
      (id, user_id, title, description, event_date, event_time, category, repeats_yearly, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(eventId, user.id, title, description, date, time, category, body.repeatsYearly ? 1 : 0, now)
      .run();
    await awardKafpoints(db, { userId: user.id, action: "calendar-event", referenceKey: eventId, points: 10, label: "Événement ajouté au Kalendar", maxAwardsPerDay: 1 }).catch(() => {});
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
    const ideaId = crypto.randomUUID();
    await db.prepare(`INSERT INTO community_ideas (id, user_id, title, description, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'new', ?, ?)`)
      .bind(ideaId, user.id, title, description, now, now)
      .run();
    await awardKafpoints(db, { userId: user.id, action: "community-idea", referenceKey: ideaId, points: 10, label: "Kafidée proposée", maxAwardsPerDay: 1 }).catch(() => {});
    return json({ ok: true }, 201);
  }

  if (action === "delete-idea") {
    const id = cleanText(body.id, 80);
    const owned = await db.prepare("SELECT id FROM community_ideas WHERE id = ? AND user_id = ? LIMIT 1").bind(id, user.id).first();
    if (!owned) return json({ error: "Idée introuvable ou non modifiable." }, 404);
    await db.batch([
      db.prepare("DELETE FROM community_idea_votes WHERE idea_id = ?").bind(id),
      db.prepare("DELETE FROM community_idea_comments WHERE idea_id = ?").bind(id),
      db.prepare("DELETE FROM community_ideas WHERE id = ?").bind(id),
    ]);
    return json({ ok: true });
  }

  if (action === "set-idea-status") {
    if (!canManageIdeas(user)) return json({ error: "Seul Luigi peut valider une Kafidée." }, 403);
    const id = cleanText(body.id, 80);
    const status = body.status === "validated" ? "validated" : body.status === "new" ? "new" : "";
    if (!status) return json({ error: "Statut de Kafidée invalide." }, 400);
    const result = await db.prepare("UPDATE community_ideas SET status = ?, updated_at = ? WHERE id = ?")
      .bind(status, now, id)
      .run();
    if (!Number(result.meta?.changes || 0)) return json({ error: "Cette Kafidée n'existe plus." }, 404);
    return json({ ok: true, status });
  }

  if (action === "toggle-idea-vote") {
    const id = cleanText(body.id, 80);
    const requestedVote = Number(body.vote);
    const vote = requestedVote === -1 ? -1 : requestedVote === 1 ? 1 : 0;
    const idea = await db.prepare("SELECT id, status FROM community_ideas WHERE id = ? LIMIT 1").bind(id).first();
    if (!idea) return json({ error: "Cette idée n'existe plus." }, 404);
    if (idea.status === "validated") return json({ error: "Cette Kafidée est validée : les votes sont fermés." }, 409);
    const existing = await db.prepare("SELECT vote FROM community_idea_votes WHERE idea_id = ? AND user_id = ? LIMIT 1").bind(id, user.id).first();
    if (!vote || Number(existing?.vote) === vote) {
      if (existing) await db.prepare("DELETE FROM community_idea_votes WHERE idea_id = ? AND user_id = ?").bind(id, user.id).run();
      return json({ ok: true, vote: 0 });
    }
    if (existing) await db.prepare("UPDATE community_idea_votes SET vote = ?, created_at = ? WHERE idea_id = ? AND user_id = ?").bind(vote, now, id, user.id).run();
    else await db.prepare("INSERT INTO community_idea_votes (idea_id, user_id, vote, created_at) VALUES (?, ?, ?, ?)").bind(id, user.id, vote, now).run();
    return json({ ok: true, vote });
  }

  if (action === "add-idea-comment") {
    const id = cleanText(body.id, 80);
    const comment = cleanText(body.body, 500);
    if (comment.length < 1) return json({ error: "Écris un commentaire avant d'envoyer." }, 400);
    const idea = await db.prepare("SELECT id FROM community_ideas WHERE id = ? LIMIT 1").bind(id).first();
    if (!idea) return json({ error: "Cette Kafidée n'existe plus." }, 404);
    const commentId = crypto.randomUUID();
    await db.prepare(`INSERT INTO community_idea_comments (id, idea_id, user_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(commentId, id, user.id, comment, now, now).run();
    return json({ ok: true, id: commentId });
  }

  if (action === "delete-idea-comment") {
    const id = cleanText(body.id, 80);
    const result = await db.prepare("DELETE FROM community_idea_comments WHERE id = ? AND user_id = ?").bind(id, user.id).run();
    if (!Number(result.meta?.changes || 0)) return json({ error: "Commentaire introuvable ou non modifiable." }, 404);
    return json({ ok: true });
  }

  if (action === "start-blindtest" || action === "answer-blindtest") {
    try {
      return action === "start-blindtest"
        ? json({ ok: true, ...(await createGameSession(db, user.id, "blindtest", await blindQuestions(env))) })
        : json({ ok: true, result: await answerGame(db, user.id, "blindtest", body) });
    } catch (error) { return json({ error: error.message }, error.status || 409); }
  }
  if (action === "submit-blindtest-score") {
    let session;
    try { session = await gameSession(db, user.id, body.runId, "blindtest"); }
    catch (error) { return json({ error: error.message }, error.status || 409); }
    if (session.status !== "completed" || session.answers.length !== 10) return json({ error: "Termine cette partie avant d'enregistrer son résultat." }, 409);
    const score = session.score;
    const timeMs = score > 0
      ? Math.max(score * 250, Math.min(10 * 60 * 1000, session.time_ms))
      : 0;
    await db.batch([db.prepare(`
      INSERT INTO community_blindtest_scores (user_id, best_score, best_time_ms, games_played, total_score, updated_at)
      SELECT ?, ?, ?, 1, ?, ? WHERE EXISTS (SELECT 1 FROM community_game_sessions WHERE id = ? AND user_id = ? AND stats_recorded = 0)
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
    `).bind(user.id, score, timeMs, score, now, session.id, user.id),
      db.prepare("UPDATE community_game_sessions SET stats_recorded = 1 WHERE id = ? AND user_id = ?").bind(session.id, user.id)]);
    const reward = score > 0
      ? await awardKafpoints(db, { userId: user.id, action: "blindtest-score", referenceKey: session.id, points: score, label: `Kafblindtest : ${score}/10`, maxAwardsPerDay: 5 })
      : { awarded: 0 };
    return json({ ok: true, reward, ...(await scoresPayload(db, user)) });
  }

  return json({ error: "Action inconnue." }, 400);
}
