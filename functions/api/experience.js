import { authenticatedCommunityUser } from "./_security.js";
import { buildStamps, seasonPayload, SEASON_ACTIONS } from "./_experience.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: {
  "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store", "Vary": "Cookie",
} });

// Reads existing records only; unavailable optional tables never become fake zeroes.
async function rows(db, sql, bindings = []) {
  try { return (await db.prepare(sql).bind(...bindings).all()).results || []; }
  catch (error) { if (/no such table|no such column/i.test(String(error?.message))) return null; throw error; }
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "La kommu est momentanément indisponible." }, 503);
  try {
    const db = env.IMMIGRE_DB, identity = await authenticatedCommunityUser(request, env), now = new Date();
    const [members, ledger, purchases, operations] = await Promise.all([
      identity ? rows(db, "SELECT id, username, display_name, avatar_url, created_at FROM community_users WHERE id = ?", [identity.id]) : [],
      identity ? rows(db, "SELECT action, MIN(created_at) AS first_at FROM community_kafpoints_ledger WHERE user_id = ? AND points > 0 GROUP BY action", [identity.id]) : [],
      identity ? rows(db, "SELECT MIN(acquired_at) AS first_at FROM community_kafpoints_inventory WHERE user_id = ?", [identity.id]) : [],
      rows(db, `SELECT id, title, starts_at, ends_at, config_json FROM community_admin_operations
        WHERE type = 'kommu_season' AND status = 'active'
        ORDER BY CASE WHEN starts_at <= ? AND ends_at > ? THEN 0 WHEN starts_at > ? THEN 1 ELSE 2 END,
          CASE WHEN starts_at > ? THEN starts_at END ASC, starts_at DESC LIMIT 8`,
        [now.toISOString(), now.toISOString(), now.toISOString(), now.toISOString()]),
    ]);
    const user = members?.[0] || null, placeholders = SEASON_ACTIONS.map(() => "?").join(",");
    const seasons = await Promise.all((operations || []).map(async (operation) => {
      const counts = await rows(db, `SELECT COUNT(DISTINCT user_id) AS participants,
        MAX(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS participated
        FROM community_kafpoints_ledger WHERE created_at >= ? AND created_at < ? AND created_at <= ? AND points > 0 AND action IN (${placeholders})`,
        [identity?.id || "", operation.starts_at, operation.ends_at, now.toISOString(), ...SEASON_ACTIONS]);
      const season = seasonPayload(operation, counts?.[0], now);
      return season ? { ...season, available: counts !== null } : null;
    }));
    return json({
      serverTime: now.toISOString(),
      user: user ? { id: user.id, username: user.username, displayName: user.display_name || user.username, avatarUrl: user.avatar_url || "", createdAt: user.created_at } : null,
      carnetAvailable: !identity || (members !== null && ledger !== null && purchases !== null),
      stamps: user && ledger !== null && purchases !== null ? buildStamps(user, ledger, purchases[0]?.first_at) : [],
      seasonsAvailable: operations !== null, seasons: seasons.filter(Boolean),
    });
  } catch (error) {
    console.error("Experience read failed", error?.name || "Error");
    return json({ error: "Impossible de charger ton espace. Réessaie dans un instant." }, 503);
  }
}
