import { linkedAvatarUrl } from "./_avatars.js";
import { adminRequestIdentity, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { dailyMissionCatalog, dailyMissionsForDate, ensureKafpointsSchema, grantKafmillionPersonalBonus, kafDay, kafDayStart } from "./_kafpoints.js";
import { adminGameSettings, adminMissionControl, ensureAdminControlSchema, MONDE_METEOS, MONDE_REGIONS, MONDE_SEASON_CACHE, MONDE_SEASONS, mondeMeteo, mondeSeason, parseAdminDetails } from "./_admin-control.js";
import { cloudinaryProviders, destroyCloudinaryAsset } from "./_cloudinary.js";
import { fcmConfigured, pushConfigured, sendPushToUser } from "./push.js";
import { seasonConfig } from "./_experience.js";

const TRACKS_CACHE_KEY = "soundcloud-tracks-cache";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function cleanText(value, max = 120) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}

function cleanAnnouncementText(value, max = 360) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/[ \t]+/g, " "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function internalDestination(value, fallback = "/social-app/") {
  const raw = cleanText(value || fallback, 300);
  return /^\/(?!\/)[^\s]*$/.test(raw) ? raw : fallback;
}

function announcementImage(value) {
  const raw = cleanText(value, 500);
  if (!raw) return "";
  if (/^\/(?!\/)[^\s]*$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" ? url.href.slice(0, 500) : "";
  } catch {
    return "";
  }
}

export function announcementConfig(body, { fallbackTitle = "Immigré App", fallbackUrl = "/social-app/" } = {}) {
  const title = cleanText(body.popupTitle || body.title || fallbackTitle, 80);
  const message = cleanAnnouncementText(body.popupMessage || body.message, 360);
  const ctaLabel = cleanText(body.popupCtaLabel || body.ctaLabel || "Découvrir", 40);
  const requestedAudience = body.popupAudience || body.audience;
  const requestedDisplay = body.popupDisplay || body.display;
  const requestedPriority = body.popupPriority || body.priority;
  const requestedFrequency = body.popupFrequency || body.frequency;
  const audience = new Set(["all", "members", "guests"]).has(requestedAudience) ? requestedAudience : "all";
  const display = new Set(["modal", "banner"]).has(requestedDisplay) ? requestedDisplay : "modal";
  const priority = new Set(["normal", "important", "critical"]).has(requestedPriority) ? requestedPriority : "normal";
  const frequency = new Set(["once", "daily", "session"]).has(requestedFrequency) ? requestedFrequency : "once";
  return {
    title,
    message,
    ctaLabel,
    url: internalDestination(body.popupUrl || body.url, fallbackUrl),
    imageUrl: announcementImage(body.popupImageUrl || body.imageUrl),
    audience,
    display,
    priority,
    frequency,
  };
}

function usernameKey(value) {
  return cleanText(value, 24).toLocaleLowerCase("fr-FR");
}

function healthStatusLabel(status) {
  if (status === "ok") return "Opérationnel";
  if (status === "warning") return "À surveiller";
  return "Incident";
}

function healthService(id, label, status, summary, metrics = {}) {
  return { id, label, status, statusLabel: healthStatusLabel(status), summary, metrics };
}

async function diagnosticsHealth(db) {
  if (!db) return { installed: false, total24h: 0, groups: [], latestAt: "" };
  const since = new Date(Date.now() - 24 * 3600000).toISOString();
  try {
    const [total, groups] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count, MAX(created_at) AS latest_at FROM community_client_events WHERE created_at >= ?").bind(since).first(),
      db.prepare(`SELECT event_type, COUNT(*) AS count, MAX(created_at) AS latest_at
        FROM community_client_events WHERE created_at >= ?
        GROUP BY event_type ORDER BY count DESC, latest_at DESC LIMIT 8`).bind(since).all(),
    ]);
    return {
      installed: true,
      total24h: Number(total?.count || 0),
      groups: (groups?.results || []).map((row) => ({ type: cleanText(row.event_type, 48), count: Number(row.count || 0), latestAt: row.latest_at || "" })),
      latestAt: total?.latest_at || "",
    };
  } catch {
    return { installed: false, total24h: 0, groups: [], latestAt: "" };
  }
}

export async function platformHealth(db, env = {}) {
  const services = [];
  const databaseStartedAt = Date.now();
  if (!db) {
    services.push(healthService("database", "Base de données", "error", "La liaison D1 IMMIGRE_DB est absente."));
  } else {
    try {
      await db.prepare("SELECT 1 AS ok").bind().first();
      services.push(healthService("database", "Base de données", "ok", "D1 répond correctement.", { latency: `${Date.now() - databaseStartedAt} ms` }));
    } catch {
      services.push(healthService("database", "Base de données", "error", "D1 ne répond pas aux requêtes."));
    }
  }

  services.unshift(healthService("api", "API Immigré", "ok", "Le contrôle sécurisé répond.", { region: cleanText(env.CF_PAGES_BRANCH || "production", 40) }));

  let catalog = null;
  let catalogReadFailed = false;
  if (env.PRODUCTS_KV) {
    try { catalog = await env.PRODUCTS_KV.get(TRACKS_CACHE_KEY, "json"); }
    catch { catalogReadFailed = true; }
  }
  if (!env.PRODUCTS_KV) {
    services.push(healthService("audio", "Catalogue audio", "warning", "Le cache PRODUCTS_KV n’est pas configuré."));
  } else if (catalogReadFailed) {
    services.push(healthService("audio", "Catalogue audio", "error", "Le cache audio est inaccessible."));
  } else if (!Array.isArray(catalog?.tracks) || !catalog.tracks.length) {
    services.push(healthService("audio", "Catalogue audio", "warning", "Le cache est vide ; SoundCloud sera interrogé à la prochaine écoute."));
  } else {
    const updatedAt = Date.parse(catalog.updatedAt || "");
    const ageHours = Number.isFinite(updatedAt) ? Math.max(0, (Date.now() - updatedAt) / 3600000) : Number.POSITIVE_INFINITY;
    const directStreams = catalog.tracks.filter((track) => String(track?.streamUrl || "").startsWith("/api/audio")).length;
    const status = ageHours > 168 ? "error" : ageHours > 24 || directStreams === 0 ? "warning" : "ok";
    const summary = ageHours > 168 ? "Le catalogue audio n’a pas été actualisé depuis plus de sept jours."
      : directStreams === 0 ? "Les titres sont présents, mais aucun flux direct n’est disponible."
        : ageHours > 24 ? "Le catalogue fonctionne avec un cache ancien."
          : "Catalogue et flux directs disponibles.";
    services.push(healthService("audio", "Catalogue audio", status, summary, {
      tracks: catalog.tracks.length,
      directStreams,
      updatedAt: catalog.updatedAt || "",
    }));
  }

  const providers = cloudinaryProviders(env);
  const imageStatus = providers.image.configured && providers.imageFallback.configured ? "ok"
    : providers.image.configured || providers.imageFallback.configured ? "warning" : "error";
  services.push(healthService("images", "Images sociales", imageStatus,
    imageStatus === "ok" ? "Compte principal et secours Klip configurés."
      : providers.image.configured ? "Compte principal prêt, mais secours Klip incomplet."
        : providers.imageFallback.configured ? "Secours Klip prêt, mais compte principal incomplet."
          : "Aucun fournisseur d’images signé n’est complètement configuré.",
    { primary: providers.image.configured, fallback: providers.imageFallback.configured }));

  const clipsStatus = providers.richMedia.configured ? "ok" : providers.image.configured ? "warning" : "error";
  services.push(healthService("clips", "Vidéos et Klips", clipsStatus,
    providers.richMedia.configured ? "Le fournisseur vidéo signé est configuré."
      : providers.image.configured ? "Le compte vidéo dédié est incomplet ; le fournisseur principal prendra le relais."
        : "Aucun fournisseur compatible avec les vidéos n’est complètement configuré.",
    { dedicated: providers.richMedia.configured, fallback: !providers.richMedia.configured && providers.image.configured }));

  const webPush = pushConfigured(env);
  const firebase = fcmConfigured(env);
  const [webDevicesRow, androidDevicesRow] = db ? await Promise.all([
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_push_subscriptions"),
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_fcm_tokens"),
  ]) : [{}, {}];
  const webDevices = Number(webDevicesRow.count || 0);
  const androidDevices = Number(androidDevicesRow.count || 0);
  const notificationsStatus = webPush && firebase ? "ok" : webPush || firebase ? "warning" : "warning";
  services.push(healthService("notifications", "Notifications", notificationsStatus,
    webPush && firebase ? "Web Push et Android sont prêts."
      : webPush ? "Web Push fonctionne ; Firebase Android est incomplet."
        : firebase ? "Firebase Android fonctionne ; Web Push est incomplet."
          : "Aucun canal push n’est complètement configuré.",
    { webPush, firebase, registeredDevices: webDevices + androidDevices }));

  const diagnostics = await diagnosticsHealth(db);
  const diagnosticStatus = !diagnostics.installed ? "warning" : diagnostics.total24h >= 25 ? "warning" : "ok";
  services.push(healthService("diagnostics", "Diagnostics anonymes", diagnosticStatus,
    !diagnostics.installed ? "Le journal technique D1 n’est pas encore installé."
      : diagnostics.total24h ? `${diagnostics.total24h} incident(s) client regroupé(s) sur 24 h.` : "Aucun incident client reçu sur les dernières 24 h.",
    { incidents24h: diagnostics.total24h, installed: diagnostics.installed }));

  const errors = services.filter((service) => service.status === "error");
  const warnings = services.filter((service) => service.status === "warning");
  const status = errors.length ? "error" : warnings.length ? "warning" : "ok";
  const alerts = [...errors, ...warnings].map((service) => ({
    id: service.id,
    severity: service.status,
    title: service.label,
    detail: service.summary,
  }));
  return {
    generatedAt: new Date().toISOString(),
    overall: {
      status,
      label: status === "ok" ? "Tous les systèmes sont opérationnels" : status === "warning" ? "Certains services sont à surveiller" : "Une intervention est recommandée",
      summary: `${services.filter((service) => service.status === "ok").length}/${services.length} services opérationnels`,
    },
    services,
    alerts,
    diagnostics,
  };
}

async function audit(db, actor, action, targetType, targetId = "", details = {}) {
  await db.prepare(`INSERT INTO community_admin_audit_log
    (id, actor, action, target_type, target_id, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(
    crypto.randomUUID(), cleanText(actor, 40), action, targetType, targetId || null,
    JSON.stringify(details).slice(0, 4000), new Date().toISOString()
  ).run();
}

async function safeFirst(db, sql, bindings = []) {
  try {
    return await db.prepare(sql).bind(...bindings).first() || {};
  } catch {
    return {};
  }
}

async function safeAll(db, sql, bindings = []) {
  try {
    return (await db.prepare(sql).bind(...bindings).all()).results || [];
  } catch {
    return [];
  }
}

function mapOperation(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    status: row.status,
    audience: row.audience,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    config: parseAdminDetails(row.config_json),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function memberRows(db, search = "") {
  const term = cleanText(search, 40);
  const where = term ? "WHERE LOWER(u.username) LIKE LOWER(?) OR LOWER(COALESCE(u.display_name, '')) LIKE LOWER(?)" : "";
  const bindings = term ? [`%${term}%`, `%${term}%`] : [];
  // Keep the member directory independent from optional profile migrations and
  // reward tables. Enrichment failures must never turn a valid directory empty.
  const rows = await safeAll(db, `SELECT u.id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, u.created_at
    FROM community_users u ${where} ORDER BY u.created_at DESC LIMIT 50`, bindings);
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => "?").join(",");
  const now = new Date().toISOString();
  const [activityRows, earnedRows, spentRows, bonusRows] = await Promise.all([
    safeAll(db, `SELECT id, last_seen_at FROM community_users WHERE id IN (${placeholders})`, ids),
    safeAll(db, `SELECT user_id, COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id IN (${placeholders}) GROUP BY user_id`, ids),
    safeAll(db, `SELECT user_id, COALESCE(SUM(cost), 0) AS total FROM community_kafpoints_purchases WHERE user_id IN (${placeholders}) GROUP BY user_id`, ids),
    safeAll(db, `SELECT user_id, COALESCE(SUM(games_remaining), 0) AS total FROM community_kafmillion_personal_bonuses
      WHERE user_id IN (${placeholders}) AND games_remaining > 0 AND starts_at <= ? AND ends_at > ? GROUP BY user_id`, [...ids, now, now]),
  ]);
  const activityByUser = new Map(activityRows.map((row) => [row.id, row.last_seen_at || ""]));
  const earnedByUser = new Map(earnedRows.map((row) => [row.user_id, Number(row.total || 0)]));
  const spentByUser = new Map(spentRows.map((row) => [row.user_id, Number(row.total || 0)]));
  const bonusByUser = new Map(bonusRows.map((row) => [row.user_id, Number(row.total || 0)]));
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: linkedAvatarUrl(row.avatar_url, row.id),
    createdAt: row.created_at || "",
    lastSeenAt: activityByUser.get(row.id) || "",
    earned: earnedByUser.get(row.id) || 0,
    spent: spentByUser.get(row.id) || 0,
    balance: Math.max(0, (earnedByUser.get(row.id) || 0) - (spentByUser.get(row.id) || 0)),
    qvgdkBonusGames: bonusByUser.get(row.id) || 0,
  }));
}

async function activePersonalQvgdkGrants(db) {
  const now = new Date().toISOString();
  const rows = await safeAll(db, `SELECT b.id, b.user_id, b.games_remaining, b.ends_at, b.reason, b.granted_by, b.created_at,
    u.username, COALESCE(u.display_name, u.username) AS display_name
    FROM community_kafmillion_personal_bonuses b JOIN community_users u ON u.id = b.user_id
    WHERE b.games_remaining > 0 AND b.starts_at <= ? AND b.ends_at > ?
    ORDER BY b.created_at DESC LIMIT 100`, [now, now]);
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    gamesRemaining: Number(row.games_remaining || 0),
    endsAt: row.ends_at,
    reason: row.reason,
    grantedBy: row.granted_by,
    createdAt: row.created_at,
  }));
}

// Seven days of activity for the little charts of the console (posts, listens, games, new members).
async function activityTrend(db) {
  const since = new Date(Date.now() - 6 * 86400000);
  since.setUTCHours(0, 0, 0, 0);
  const from = since.toISOString();
  const [posts, listens, games, members] = await Promise.all([
    safeAll(db, "SELECT SUBSTR(created_at, 1, 10) AS day, COUNT(*) AS count FROM community_posts WHERE created_at >= ? GROUP BY day", [from]),
    safeAll(db, "SELECT SUBSTR(played_at, 1, 10) AS day, COUNT(*) AS count FROM community_listening_events WHERE verified = 1 AND played_at >= ? GROUP BY day", [from]),
    safeAll(db, "SELECT SUBSTR(created_at, 1, 10) AS day, COUNT(*) AS count FROM community_kafmillion_runs WHERE created_at >= ? GROUP BY day", [from]),
    safeAll(db, "SELECT SUBSTR(created_at, 1, 10) AS day, COUNT(*) AS count FROM community_users WHERE created_at >= ? GROUP BY day", [from]),
  ]);
  const index = (rows) => new Map(rows.map((row) => [row.day, Number(row.count || 0)]));
  const [p, l, g, m] = [index(posts), index(listens), index(games), index(members)];
  return Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(since.getTime() + offset * 86400000).toISOString().slice(0, 10);
    return { day, posts: p.get(day) || 0, listens: l.get(day) || 0, games: g.get(day) || 0, members: m.get(day) || 0 };
  });
}

async function dashboard(db, env, search = "") {
  const dayStart = kafDayStart();
  const activeSince = new Date(Date.now() - 24 * 3600000).toISOString();
  const onlineSince = new Date(Date.now() - 5 * 60000).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const [extra, trend] = await Promise.all([
    safeFirst(db, `SELECT
      (SELECT COUNT(*) FROM community_users WHERE last_seen_at >= ?) AS online,
      (SELECT COUNT(*) FROM community_users WHERE created_at >= ?) AS newMembers,
      (SELECT COUNT(*) FROM community_post_comments WHERE created_at >= ?) AS comments`, [onlineSince, weekAgo, dayStart]),
    activityTrend(db),
  ]);
  const kapsules = await safeFirst(db, "SELECT COUNT(*) AS count FROM community_kapsules WHERE expires_at > ?", [new Date().toISOString()]);
  const [users, activeUsers, posts, listens, games, kafpoints, pushDevices, operations, audits, settings, missionControl, members, personalQvgdkGrants, season, meteo] = await Promise.all([
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_users"),
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_users WHERE last_seen_at >= ?", [activeSince]),
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_posts WHERE created_at >= ?", [dayStart]),
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_listening_events WHERE verified = 1 AND played_at >= ?", [dayStart]),
    safeFirst(db, "SELECT COUNT(*) AS count FROM community_kafmillion_runs WHERE created_at >= ?", [dayStart]),
    safeFirst(db, "SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE created_at >= ?", [dayStart]),
    safeFirst(db, `SELECT
      (SELECT COUNT(*) FROM community_push_subscriptions) +
      (SELECT COUNT(*) FROM community_fcm_tokens) AS count`),
    safeAll(db, "SELECT * FROM community_admin_operations ORDER BY created_at DESC LIMIT 50"),
    safeAll(db, "SELECT * FROM community_admin_audit_log ORDER BY created_at DESC LIMIT 80"),
    adminGameSettings(db),
    adminMissionControl(db),
    memberRows(db, search),
    activePersonalQvgdkGrants(db),
    mondeSeason(db),
    mondeMeteo(db),
  ]);
  return {
    stats: {
      users: Number(users.count || 0),
      activeUsers: Number(activeUsers.count || 0),
      postsToday: Number(posts.count || 0),
      listensToday: Number(listens.count || 0),
      gamesToday: Number(games.count || 0),
      kafpointsToday: Number(kafpoints.total || 0),
      pushDevices: Number(pushDevices.count || 0),
      onlineNow: Number(extra.online || 0),
      newMembersWeek: Number(extra.newMembers || 0),
      commentsToday: Number(extra.comments || 0),
      kapsulesLive: Number(kapsules.count || 0),
    },
    trend,
    delivery: { webPush: pushConfigured(env), firebase: fcmConfigured(env) },
    settings,
    mondeSeason: season || "auto",
    mondeMeteo: meteo,
    missionControl,
    missionCatalog: dailyMissionCatalog().map(({ id, label, hint, destination, points, goal, rewardLabel }) => ({ id, label, hint, destination, points, goal, rewardLabel })),
    suggestedMissions: dailyMissionsForDate(missionControl.day || kafDay()).map((mission) => mission.id),
    operations: operations.map(mapOperation),
    audits: audits.map((row) => ({
      id: row.id,
      actor: row.actor,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id || "",
      details: parseAdminDetails(row.details_json),
      createdAt: row.created_at,
    })),
    members,
    personalQvgdkGrants,
  };
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  const limited = await rateLimit(request, env, { scope: "admin-control", limit: 50, windowSeconds: 60 });
  if (limited) return limited;
  const body = await readLimitedJson(request, 32000);
  const identity = await adminRequestIdentity(request, env, cleanText(body.username, 40), body.password);
  if (!identity) return json({ error: "Accès admin refusé." }, 401);
  const actor = cleanText(identity.actor, 40);
  const action = String(body.action || "dashboard");
  const db = env.IMMIGRE_DB || null;

  if (action === "health") return json({ health: await platformHealth(db, env) });
  if (!db) return json({ error: "Base D1 absente." }, 503);
  await Promise.all([ensureAdminControlSchema(db), ensureKafpointsSchema(db)]);

  if (action === "load-announcement-draft") {
    if (!identity.userId) return json({ error: "Session du compte Luigi requise." }, 403);
    const row = await db.prepare("SELECT payload_json, updated_at FROM community_admin_announcement_drafts WHERE user_id = ?")
      .bind(identity.userId).first();
    let draft = null;
    try { draft = row?.payload_json ? JSON.parse(row.payload_json) : null; }
    catch { draft = null; }
    return json({ draft, updatedAt: row?.updated_at || "" });
  }

  if (action === "save-announcement-draft") {
    if (!identity.userId) return json({ error: "Session du compte Luigi requise." }, 403);
    const normalized = announcementConfig(body);
    const draft = {
      title: cleanText(body.title, 80),
      message: cleanAnnouncementText(body.message, 360),
      audience: normalized.audience,
      url: normalized.url,
      sendPush: body.sendPush === true,
    };
    const updatedAt = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_announcement_drafts (user_id, payload_json, updated_at)
      VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`)
      .bind(identity.userId, JSON.stringify(draft), updatedAt).run();
    await audit(db, actor, "announcement-draft-saved", "announcement-draft", identity.userId);
    return json({ ok: true, draft, updatedAt });
  }

  if (action === "preview-announcement") {
    const announcement = announcementConfig(body);
    if (announcement.title.length < 3 || announcement.message.length < 8) return json({ error: "Titre ou message trop court." }, 400);
    const sendPush = body.sendPush === true;
    if (sendPush && announcement.audience === "guests") return json({ error: "Le push est réservé aux membres enregistrés." }, 400);
    const members = await safeFirst(db, "SELECT COUNT(*) AS count FROM community_users");
    const registeredMembers = Number(members.count || 0);
    return json({ announcement, sendPush, audience: announcement.audience,
      registeredMembers, pushCandidates: sendPush ? Math.min(1000, registeredMembers) : 0,
      audienceCountKnown: announcement.audience === "members" });
  }

  if (action === "dashboard") return json(await dashboard(db, env, body.search));

  if (action === "create-operation") {
    const type = String(body.type || "");
    if (!new Set(["kafmillion_bonus", "kafpoints_multiplier", "kommu_season"]).has(type)) return json({ error: "Type d’opération invalide." }, 400);
    const title = cleanText(body.title, 80);
    if (title.length < 4) return json({ error: "Donne un nom clair à l’opération." }, 400);
    const startsAt = new Date(body.startsAt || Date.now());
    const endsAt = new Date(body.endsAt || Date.now() + 24 * 3600000);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) return json({ error: "La période de l’opération est invalide." }, 400);
    if (endsAt.getTime() - startsAt.getTime() > 31 * 86400000) return json({ error: "Une opération est limitée à 31 jours." }, 400);
    const numericValue = Number(body.value);
    let config = type === "kafmillion_bonus"
      ? { games: Math.max(1, Math.min(20, Math.trunc(numericValue || 0))) }
      : { multiplier: Math.max(1.1, Math.min(5, Math.round((numericValue || 1) * 10) / 10)) };
    if (type === "kommu_season") {
      try { config = seasonConfig(body); }
      catch (error) { return json({ error: error.message }, 400); }
    }
    if (body.popupEnabled === true) {
      const popup = announcementConfig(body, { fallbackTitle: title, fallbackUrl: "/social-app/" });
      if (popup.message.length < 8) return json({ error: "Ajoute un texte de pop-up d’au moins 8 caractères." }, 400);
      config.announcement = popup;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_operations
      (id, type, title, status, audience, starts_at, ends_at, config_json, created_by, created_at, updated_at)
      VALUES (?, ?, ?, 'active', 'all', ?, ?, ?, ?, ?, ?)`).bind(
      id, type, title, startsAt.toISOString(), endsAt.toISOString(), JSON.stringify(config), actor, now, now
    ).run();
    await audit(db, actor, "operation-created", "operation", id, { type, title, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), config });
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  if (action === "set-operation-status") {
    const operationId = cleanText(body.operationId, 80);
    const status = String(body.status || "");
    if (!new Set(["active", "paused", "cancelled"]).has(status)) return json({ error: "Statut invalide." }, 400);
    const result = await db.prepare("UPDATE community_admin_operations SET status = ?, updated_at = ? WHERE id = ?")
      .bind(status, new Date().toISOString(), operationId).run();
    if (!Number(result.meta?.changes || 0)) return json({ error: "Opération introuvable." }, 404);
    await audit(db, actor, `operation-${status}`, "operation", operationId);
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  if (action === "set-game-control") {
    const kafmillionDailyLimit = Math.max(1, Math.min(20, Math.trunc(Number(body.kafmillionDailyLimit) || 3)));
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('game-control', ?, ?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .bind(JSON.stringify({ kafmillionDailyLimit }), actor, now).run();
    await audit(db, actor, "game-control-updated", "settings", "game-control", { kafmillionDailyLimit });
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  // La saison du Kafmonde : le jeu la reçoit en moins de 3 minutes (cache effacé ici, puis le serveur
  // du jeu la redemande avec le live).
  if (action === "set-monde-season") {
    const season = String(body.season || "");
    if (!MONDE_SEASONS.includes(season)) return json({ error: "Saison inconnue." }, 400);
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('monde-season', ?, ?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .bind(JSON.stringify({ season }), actor, now).run();
    await audit(db, actor, "monde-season-updated", "settings", "monde-season", { season });
    await caches.default.delete(new Request(MONDE_SEASON_CACHE)).catch(() => {});
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  // Le temps imposé dans le Kafmonde. Il commence dans 3 minutes : le temps que tous les joueurs le sachent, pour qu'il arrive
  // chez tous au même moment. Sans temps choisi, le climat reprend son cours.
  if (action === "set-monde-meteo") {
    const k = String(body.k || ""), region = String(body.region || ""), minutes = Number(body.minutes);
    if (k && (!MONDE_METEOS.includes(k) || !MONDE_REGIONS.includes(region) || ![10, 20, 40].includes(minutes))) return json({ error: "Temps inconnu." }, 400);
    const now = new Date(), de = Math.round(now.getTime() / 1000) + 180;
    const meteo = k ? { k, region, de, a: de + minutes * 60 } : {};
    await db.prepare(`INSERT INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('monde-meteo', ?, ?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .bind(JSON.stringify(meteo), actor, now.toISOString()).run();
    await audit(db, actor, "monde-meteo-updated", "settings", "monde-meteo", { meteo: k || "auto", region });
    await caches.default.delete(new Request(MONDE_SEASON_CACHE)).catch(() => {});
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  if (action === "set-daily-missions") {
    const day = String(body.day || "");
    const missionIds = Array.isArray(body.missionIds) ? [...new Set(body.missionIds.map(String))] : [];
    const allowed = new Set(dailyMissionCatalog().map((mission) => mission.id));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || missionIds.length !== 5 || missionIds.some((id) => !allowed.has(id))) {
      return json({ error: "Choisis exactement 5 missions valides pour une date précise." }, 400);
    }
    const today = kafDay();
    const maximum = new Date(`${today}T12:00:00.000Z`);
    maximum.setUTCDate(maximum.getUTCDate() + 14);
    if (day < today || day > kafDay(maximum)) return json({ error: "La programmation des missions est limitée aux 14 prochains jours." }, 400);
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_settings (setting_key, value_json, updated_by, updated_at)
      VALUES ('mission-control', ?, ?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET value_json = excluded.value_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .bind(JSON.stringify({ day, missionIds }), actor, now).run();
    await audit(db, actor, "daily-missions-updated", "settings", day, { missionIds });
    return json({ ok: true, dashboard: await dashboard(db, env) });
  }

  if (action === "adjust-kafpoints") {
    const memberKey = usernameKey(body.member);
    const points = Math.trunc(Number(body.points));
    const reason = cleanText(body.reason, 120);
    if (!memberKey || !Number.isFinite(points) || points === 0 || Math.abs(points) > 100000) return json({ error: "Ajustement KP invalide." }, 400);
    if (reason.length < 5) return json({ error: "Indique une raison précise." }, 400);
    const member = await db.prepare("SELECT id, username FROM community_users WHERE username_key = ? OR LOWER(username) = ? LIMIT 1").bind(memberKey, memberKey).first();
    if (!member) return json({ error: "Membre introuvable." }, 404);
    const wallet = await safeFirst(db, `SELECT
      COALESCE((SELECT SUM(points) FROM community_kafpoints_ledger WHERE user_id = ?), 0) AS earned,
      COALESCE((SELECT SUM(cost) FROM community_kafpoints_purchases WHERE user_id = ?), 0) AS spent`, [member.id, member.id]);
    const balance = Math.max(0, Number(wallet.earned || 0) - Number(wallet.spent || 0));
    if (points < 0 && Math.abs(points) > balance) return json({ error: `Le solde de ${member.username} est seulement de ${balance} KP.` }, 400);
    const ledgerId = crypto.randomUUID();
    await db.prepare(`INSERT INTO community_kafpoints_ledger
      (id, user_id, action, reference_key, points, label, created_at)
      VALUES (?, ?, 'admin-adjustment', ?, ?, ?, ?)`).bind(
      ledgerId, member.id, `admin:${ledgerId}`, points, `Ajustement admin : ${reason}`, new Date().toISOString()
    ).run();
    await audit(db, actor, "kafpoints-adjusted", "member", member.id, { username: member.username, points, reason, ledgerId });
    return json({ ok: true, dashboard: await dashboard(db, env, member.username) });
  }

  if (action === "grant-kafmillion-personal-bonus") {
    const names = [...new Set(String(body.members || "").split(/[\n,;]/).map(usernameKey).filter(Boolean))];
    const games = Math.trunc(Number(body.games));
    const reason = cleanText(body.reason, 120);
    const endsAt = new Date(body.endsAt || "");
    const now = new Date();
    if (!names.length || names.length > 20) return json({ error: "Choisis entre 1 et 20 membres, séparés par des virgules." }, 400);
    if (!Number.isFinite(games) || games < 1 || games > 20) return json({ error: "Le nombre de parties doit être compris entre 1 et 20." }, 400);
    if (reason.length < 5) return json({ error: "Indique une raison précise." }, 400);
    if (!Number.isFinite(endsAt.getTime()) || endsAt <= now || endsAt.getTime() - now.getTime() > 31 * 86400000) return json({ error: "L’expiration doit être dans les 31 prochains jours." }, 400);
    const members = [];
    for (const name of names) {
      const member = await db.prepare("SELECT id, username FROM community_users WHERE username_key = ? OR LOWER(username) = ? LIMIT 1").bind(name, name).first();
      if (!member) return json({ error: `Membre introuvable : ${name}. Aucune partie n’a été attribuée.` }, 404);
      members.push(member);
    }
    const grants = [];
    for (const member of members) grants.push(await grantKafmillionPersonalBonus(db, { userId: member.id, games, endsAt: endsAt.toISOString(), reason, grantedBy: actor }));
    await audit(db, actor, "kafmillion-personal-bonus-granted", "members", members.map((member) => member.id).join(","), {
      usernames: members.map((member) => member.username), games, reason, endsAt: endsAt.toISOString(), grantIds: grants.map((grant) => grant.id),
    });
    return json({ ok: true, recipients: members.map((member) => ({ username: member.username })), games, endsAt: endsAt.toISOString(), dashboard: await dashboard(db, env) });
  }

  if (action === "broadcast-notification" || action === "create-announcement") {
    const announcement = announcementConfig(body);
    if (announcement.title.length < 3 || announcement.message.length < 8) return json({ error: "Titre ou message trop court." }, 400);
    const inApp = action === "broadcast-notification" || body.inApp !== false;
    const sendPush = action === "broadcast-notification" || body.sendPush === true;
    if (!inApp && !sendPush) return json({ error: "Choisis au moins un canal de diffusion." }, 400);
    const startsAt = new Date(body.startsAt || Date.now());
    const endsAt = new Date(body.endsAt || Date.now() + 86400000);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) return json({ error: "La période de l’annonce est invalide." }, 400);
    if (endsAt.getTime() - startsAt.getTime() > 31 * 86400000) return json({ error: "Une annonce est limitée à 31 jours." }, 400);
    if (sendPush && announcement.audience === "guests") return json({ error: "Le push est réservé aux membres enregistrés. Choisis une audience membre ou désactive le push." }, 400);
    const users = sendPush ? await safeAll(db, "SELECT id FROM community_users ORDER BY created_at DESC LIMIT 1000") : [];
    let delivered = 0;
    if (sendPush) {
      for (let index = 0; index < users.length; index += 12) {
        const batch = users.slice(index, index + 12);
        const results = await Promise.all(batch.map((member) => sendPushToUser(db, env, member.id, {
          title: announcement.title,
          body: announcement.message,
          url: announcement.url,
          tag: `admin-${Date.now()}`,
        }).catch(() => 0)));
        delivered += results.reduce((total, count) => total + Number(count || 0), 0);
      }
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    if (inApp) {
      await db.prepare(`INSERT INTO community_admin_operations
        (id, type, title, status, audience, starts_at, ends_at, config_json, created_by, created_at, updated_at)
        VALUES (?, 'announcement', ?, 'active', ?, ?, ?, ?, ?, ?, ?)`).bind(
        id, announcement.title, announcement.audience, startsAt.toISOString(), endsAt.toISOString(), JSON.stringify({ ...announcement, delivered, sendPush }), actor, now, now
      ).run();
    }
    if (identity.userId) await db.prepare("DELETE FROM community_admin_announcement_drafts WHERE user_id = ?").bind(identity.userId).run();
    await audit(db, actor, sendPush ? "notification-broadcast" : "announcement-created", "announcement", id, { ...announcement, inApp, sendPush, delivered, recipients: users.length, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() });
    return json({ ok: true, id, inApp, sendPush, delivered, recipients: users.length, dashboard: await dashboard(db, env) });
  }

  // ---------- Fiche membre, message perso, sourdine ----------
  if (action === "member-detail") {
    const memberId = cleanText(body.memberId, 80);
    const member = await safeFirst(db, "SELECT id, username, COALESCE(display_name, username) AS display_name, avatar_url, created_at, last_seen_at FROM community_users WHERE id = ?", [memberId]);
    if (!member.id) return json({ error: "Membre introuvable." }, 404);
    const [stats, muted, recentPosts, bonus] = await Promise.all([
      safeFirst(db, `SELECT
        (SELECT COUNT(*) FROM community_posts WHERE user_id = ?) AS posts,
        (SELECT COUNT(*) FROM community_post_comments WHERE user_id = ?) AS comments,
        (SELECT COUNT(*) FROM community_listening_events WHERE user_id = ? AND verified = 1) AS listens,
        (SELECT COUNT(*) FROM community_kafmillion_runs WHERE user_id = ?) AS games,
        (SELECT COALESCE(MAX(correct_answers), 0) FROM community_kafmillion_runs WHERE user_id = ?) AS bestCorrect,
        (SELECT COALESCE(SUM(points), 0) FROM community_kafpoints_ledger WHERE user_id = ?) AS earned,
        (SELECT COALESCE(SUM(cost), 0) FROM community_kafpoints_purchases WHERE user_id = ?) AS spent`, Array(7).fill(member.id)),
      safeFirst(db, "SELECT muted_until, muted_reason FROM community_users WHERE id = ?", [member.id]),
      safeAll(db, "SELECT id, body, media_type, created_at FROM community_posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 5", [member.id]),
      safeFirst(db, "SELECT COALESCE(SUM(games_remaining), 0) AS total FROM community_kafmillion_personal_bonuses WHERE user_id = ? AND games_remaining > 0 AND ends_at > ?", [member.id, new Date().toISOString()]),
    ]);
    const mutedUntil = muted.muted_until && new Date(muted.muted_until) > new Date() ? muted.muted_until : "";
    return json({ member: {
      id: member.id, username: member.username, displayName: member.display_name, avatarUrl: linkedAvatarUrl(member.avatar_url, member.id),
      createdAt: member.created_at, lastSeenAt: member.last_seen_at || "",
      posts: Number(stats.posts || 0), comments: Number(stats.comments || 0), listens: Number(stats.listens || 0),
      games: Number(stats.games || 0), bestCorrect: Number(stats.bestCorrect || 0),
      earned: Number(stats.earned || 0), balance: Math.max(0, Number(stats.earned || 0) - Number(stats.spent || 0)),
      qvgdkBonus: Number(bonus.total || 0), mutedUntil, mutedReason: mutedUntil ? muted.muted_reason || "" : "",
      recentPosts: recentPosts.map((post) => ({ id: post.id, body: String(post.body || "").slice(0, 160), mediaType: post.media_type || "", createdAt: post.created_at })),
    } });
  }

  if (action === "notify-member") {
    const memberId = cleanText(body.memberId, 80);
    const title = cleanText(body.title, 80);
    const message = cleanText(body.message, 240);
    if (title.length < 2 || message.length < 3) return json({ error: "Écris un titre et un message." }, 400);
    const member = await safeFirst(db, "SELECT id, username FROM community_users WHERE id = ?", [memberId]);
    if (!member.id) return json({ error: "Membre introuvable." }, 404);
    const delivered = await sendPushToUser(db, env, member.id, { title, body: message, url: "/social-app/", tag: `admin-direct-${Date.now()}` }).catch(() => 0);
    await audit(db, actor, "member-notified", "member", member.id, { username: member.username, title, message, delivered: Number(delivered || 0) });
    return json({ ok: true, delivered: Number(delivered || 0) });
  }

  if (action === "mute-member") {
    const memberId = cleanText(body.memberId, 80);
    const hours = Math.max(0, Math.min(24 * 30, Math.trunc(Number(body.hours) || 0)));
    const reason = cleanText(body.reason, 120);
    const member = await safeFirst(db, "SELECT id, username FROM community_users WHERE id = ?", [memberId]);
    if (!member.id) return json({ error: "Membre introuvable." }, 404);
    for (const sql of ["ALTER TABLE community_users ADD COLUMN muted_until TEXT", "ALTER TABLE community_users ADD COLUMN muted_reason TEXT"]) {
      await db.prepare(sql).run().catch(() => {});
    }
    const until = hours ? new Date(Date.now() + hours * 3600000).toISOString() : null;
    await db.prepare("UPDATE community_users SET muted_until = ?, muted_reason = ? WHERE id = ?").bind(until, hours ? reason : null, member.id).run();
    await audit(db, actor, hours ? "member-muted" : "member-unmuted", "member", member.id, { username: member.username, hours, reason });
    return json({ ok: true, mutedUntil: until || "" });
  }

  // ---------- Modération : derniers contenus, suppression ----------
  if (action === "moderation-feed") {
    const now = new Date().toISOString();
    const [posts, comments, kapsules, moments] = await Promise.all([
      safeAll(db, `SELECT p.id, p.body, p.media_type, p.created_at, u.username, u.id AS user_id FROM community_posts p JOIN community_users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 25`),
      safeAll(db, `SELECT c.id, c.body, c.media_type, c.created_at, u.username, u.id AS user_id FROM community_post_comments c JOIN community_users u ON u.id = c.user_id ORDER BY c.created_at DESC LIMIT 25`),
      safeAll(db, `SELECT k.id, k.caption AS body, k.media_type, k.media_url, k.created_at, u.username, u.id AS user_id FROM community_kapsules k JOIN community_users u ON u.id = k.user_id WHERE k.expires_at > ? ORDER BY k.created_at DESC LIMIT 25`, [now]),
      safeAll(db, `SELECT m.id, m.body, m.kind AS media_type, m.track_id, m.created_at, u.username, u.id AS user_id FROM community_track_moments m JOIN community_users u ON u.id = m.user_id ORDER BY m.created_at DESC LIMIT 25`),
    ]);
    const shape = (type) => (row) => ({ type, id: row.id, body: String(row.body || "").slice(0, 200), mediaType: row.media_type || "", mediaUrl: row.media_url || "", trackId: row.track_id || "", createdAt: row.created_at, username: row.username, userId: row.user_id });
    const items = [...posts.map(shape("post")), ...comments.map(shape("comment")), ...kapsules.map(shape("kapsule")), ...moments.map(shape("kafmoment"))]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 60);
    return json({ items });
  }

  if (action === "moderate-delete") {
    const type = String(body.type || "");
    const id = cleanText(body.id, 100);
    const tables = { post: "community_posts", comment: "community_post_comments", kapsule: "community_kapsules", kafmoment: "community_track_moments" };
    if (!tables[type] || !id) return json({ error: "Contenu invalide." }, 400);
    const snapshot = await safeFirst(db, `SELECT * FROM ${tables[type]} WHERE id = ?`, [id]);
    if (!snapshot.id) return json({ error: "Contenu déjà supprimé." }, 404);
    if (type === "comment") await db.prepare("DELETE FROM community_post_comments WHERE parent_comment_id = ?").bind(id).run().catch(() => {});
    await db.prepare(`DELETE FROM ${tables[type]} WHERE id = ?`).bind(id).run();
    if (type === "kapsule") await destroyCloudinaryAsset(env, snapshot.media_url, snapshot.media_public_id).catch(() => "failed");
    if (type === "kafmoment") await globalThis.caches?.default?.delete(new Request(new URL(`/api/community?view=track-moments&track=${encodeURIComponent(snapshot.track_id)}`, request.url).toString())).catch(() => {});
    if (type === "kapsule") await globalThis.caches?.default?.delete(new Request(new URL("/api/community?view=kapsules", request.url).toString())).catch(() => {});
    await audit(db, actor, "content-removed", type, id, { userId: snapshot.user_id, excerpt: String(snapshot.body || snapshot.caption || "").slice(0, 120) });
    return json({ ok: true });
  }

  return json({ error: "Action admin inconnue." }, 400);
}
