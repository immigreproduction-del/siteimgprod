import { adminAuthorized, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { dailyMissionCatalog, dailyMissionsForDate, ensureKafpointsSchema, kafDay, kafDayStart } from "./_kafpoints.js";
import { adminGameSettings, adminMissionControl, ensureAdminControlSchema, parseAdminDetails } from "./_admin-control.js";
import { fcmConfigured, pushConfigured, sendPushToUser } from "./push.js";
import { seasonConfig } from "./_experience.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function cleanText(value, max = 120) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}

function usernameKey(value) {
  return cleanText(value, 24).toLocaleLowerCase("fr-FR");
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
  const rows = await safeAll(db, `SELECT u.id, u.username, COALESCE(u.display_name, u.username) AS display_name, u.avatar_url, u.created_at, u.last_seen_at,
    COALESCE((SELECT SUM(points) FROM community_kafpoints_ledger WHERE user_id = u.id), 0) AS earned,
    COALESCE((SELECT SUM(cost) FROM community_kafpoints_purchases WHERE user_id = u.id), 0) AS spent
    FROM community_users u ${where}
    ORDER BY COALESCE(u.last_seen_at, u.created_at) DESC LIMIT 20`, bindings);
  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url || "",
    createdAt: row.created_at || "",
    lastSeenAt: row.last_seen_at || "",
    earned: Number(row.earned || 0),
    spent: Number(row.spent || 0),
    balance: Math.max(0, Number(row.earned || 0) - Number(row.spent || 0)),
  }));
}

async function dashboard(db, env, search = "") {
  const dayStart = kafDayStart();
  const activeSince = new Date(Date.now() - 24 * 3600000).toISOString();
  const [users, activeUsers, posts, listens, games, kafpoints, pushDevices, operations, audits, settings, missionControl, members] = await Promise.all([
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
    },
    delivery: { webPush: pushConfigured(env), firebase: fcmConfigured(env) },
    settings,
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
  };
}

export async function onRequestPost({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base D1 absente." }, 503);
  const originError = sameOriginError(request);
  if (originError) return originError;
  const limited = await rateLimit(request, env, { scope: "admin-control", limit: 50, windowSeconds: 60 });
  if (limited) return limited;
  const body = await readLimitedJson(request, 32000);
  const actor = cleanText(body.username, 40);
  if (!(await adminAuthorized(env, actor, body.password))) return json({ error: "Accès admin refusé." }, 401);
  const db = env.IMMIGRE_DB;
  await Promise.all([ensureAdminControlSchema(db), ensureKafpointsSchema(db)]);
  const action = String(body.action || "dashboard");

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

  if (action === "broadcast-notification") {
    const title = cleanText(body.title, 80);
    const message = cleanText(body.message, 240);
    const rawUrl = cleanText(body.url || "/social-app/", 300);
    const url = /^\/(?!\/)/.test(rawUrl) ? rawUrl : "/social-app/";
    if (title.length < 3 || message.length < 8) return json({ error: "Titre ou message trop court." }, 400);
    const users = await safeAll(db, "SELECT id FROM community_users ORDER BY created_at DESC LIMIT 1000");
    let delivered = 0;
    for (let index = 0; index < users.length; index += 12) {
      const batch = users.slice(index, index + 12);
      const results = await Promise.all(batch.map((member) => sendPushToUser(db, env, member.id, {
        title,
        body: message,
        url,
        tag: `admin-${Date.now()}`,
      }).catch(() => 0)));
      delivered += results.reduce((total, count) => total + Number(count || 0), 0);
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db.prepare(`INSERT INTO community_admin_operations
      (id, type, title, status, audience, starts_at, ends_at, config_json, created_by, created_at, updated_at)
      VALUES (?, 'announcement', ?, 'active', 'all', ?, ?, ?, ?, ?, ?)`).bind(
      id, title, now, new Date(Date.now() + 86400000).toISOString(), JSON.stringify({ message, url, delivered }), actor, now, now
    ).run();
    await audit(db, actor, "notification-broadcast", "announcement", id, { title, message, url, delivered, recipients: users.length });
    return json({ ok: true, delivered, recipients: users.length, dashboard: await dashboard(db, env) });
  }

  return json({ error: "Action admin inconnue." }, 400);
}
