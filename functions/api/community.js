import { fcmConfigured, isTrustedPushEndpoint, pushConfigured, pushPublicKey, sendFcmPush, sendPushToUser, sendWebPush } from "./push.js";
import { adminMemberState, adminRequestIdentity, constantTimeEqual, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { awardKafpoints, dailyMissionsForUser, kafDay, kafDayStart, kafWeekStart, resetKafmillionLeaderboard, SHOP_ITEMS } from "./_kafpoints.js";
import { getTrackCatalog } from "./tracks.js";
import { avatarFingerprintVersion, inlineAvatarVersion, linkedAvatarUrl } from "./_avatars.js";
import { destroyCloudinaryAsset } from "./_cloudinary.js";
import { yearWrap } from "./_wrap.js";
import { canSeeVoteWar, voteSeasonStart, voteWar, VOTE_WAR } from "./_vote-war.js";

const SESSION_COOKIE = "immigre_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 100000;
let userActivitySchemaReady = false;
let socialEnhancementSchemaReady = false;
let listeningEventSchemaReady = false;
let pushSchemaReady = false;
let pinnedSchemaReady = false;
let commentReactionSchemaReady = false;
const LISTEN_MAX_DELAY_MS = 6 * 60 * 60 * 1000;
const LISTEN_FUTURE_TOLERANCE_MS = 2 * 60 * 1000;
const LISTEN_SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const LISTEN_PROGRESS_TOLERANCE_SECONDS = 5;
const LISTEN_MAX_HEARTBEAT_GAP_SECONDS = 20;
const LISTEN_MAX_DURATION_SECONDS = 6 * 60 * 60;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

// Avatars are stored inline as data: URLs. Feeds link them instead of repeating them in every post
// and comment, so each avatar downloads once and then stays in the HTTP cache.
const INLINE_AVATAR_PATTERN = /^data:(image\/(?:png|jpe?g|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/i;

function avatarSqlColumns(alias) {
  const column = `${alias}.avatar_url`;
  return `CASE WHEN ${column} LIKE 'data:image/%' THEN '' ELSE COALESCE(${column}, '') END AS avatar_plain,
    CASE WHEN ${column} LIKE 'data:image/%' THEN length(${column}) || ':' || substr(${column}, 1, 40) || ':' || substr(${column}, -96) ELSE '' END AS avatar_fingerprint`;
}

function avatarFromColumns(row, userId) {
  if (row.avatar_fingerprint && userId) return `/api/community?view=avatar&user=${encodeURIComponent(userId)}&v=${avatarFingerprintVersion(row.avatar_fingerprint)}`;
  return String(row.avatar_plain || "");
}


function linkFeedAvatars(posts) {
  const linkComments = (comments) => (comments || []).forEach((comment) => { comment.avatarUrl = linkedAvatarUrl(comment.avatarUrl, comment.userId); });
  for (const post of posts || []) {
    post.avatarUrl = linkedAvatarUrl(post.avatarUrl, post.authorId);
    linkComments(post.comments);
    (post.poll?.voters || []).forEach((voter) => { voter.avatarUrl = linkedAvatarUrl(voter.avatarUrl, voter.userId); });
    if (post.original) {
      post.original.avatarUrl = linkedAvatarUrl(post.original.avatarUrl, post.original.authorId);
      linkComments(post.original.comments);
    }
  }
  return posts;
}

async function inlineAvatarResponse(env, url, column = "avatar_url") {
  const userId = String(url.searchParams.get("user") || "").trim().slice(0, 100);
  const fallback = column === "banner_url"
    ? new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=60" } })
    : Response.redirect(new URL("/assets/logos/immigre-production-logo.png", url).toString(), 302);
  if (!userId) return fallback;
  const cache = globalThis.caches?.default;
  const cacheKey = new Request(url.toString(), { method: "GET" });
  const cached = await cache?.match(cacheKey).catch(() => null);
  if (cached) return cached;
  let row = null;
  try {
    const sql = column === "banner_url" ? "SELECT banner_url AS image FROM community_users WHERE id = ? LIMIT 1" : "SELECT avatar_url AS image FROM community_users WHERE id = ? LIMIT 1";
    row = await env.IMMIGRE_DB.prepare(sql).bind(userId).first();
  } catch (error) {
    if (!/no such column/i.test(String(error?.message || error))) throw error;
  }
  const avatar = String(row?.image || "");
  const match = INLINE_AVATAR_PATTERN.exec(avatar);
  if (!match) return /^https:\/\//i.test(avatar) ? Response.redirect(avatar, 302) : fallback;
  let bytes;
  try {
    const binary = atob(match[2].replace(/\s+/g, ""));
    bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return fallback;
  }
  const current = url.searchParams.get("v") === inlineAvatarVersion(avatar);
  const response = new Response(bytes, {
    headers: {
      "Content-Type": match[1].toLowerCase().replace("image/jpg", "image/jpeg"),
      "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=60",
    },
  });
  if (current) await cache?.put(cacheKey, response.clone()).catch(() => {});
  return response;
}

// Profile showcase: a banner image and a featured track, added to community_users on first use.
let profileShowcaseSchemaReady = false;
const BANNER_MAX_LENGTH = 450000;

async function ensureProfileShowcaseSchema(db) {
  if (profileShowcaseSchemaReady) return;
  for (const column of ["banner_url TEXT", "profile_track_id TEXT"]) {
    try {
      await db.prepare(`ALTER TABLE community_users ADD COLUMN ${column}`).run();
    } catch (error) {
      if (!/duplicate column/i.test(String(error?.message || error))) throw error;
    }
  }
  profileShowcaseSchemaReady = true;
}

function bannerFingerprintSql() {
  return "CASE WHEN banner_url LIKE 'data:image/%' THEN length(banner_url) || ':' || substr(banner_url, 1, 40) || ':' || substr(banner_url, -96) ELSE '' END AS banner_fingerprint";
}

function bannerLink(user) {
  return user?.banner_fingerprint && user?.id
    ? `/api/community?view=banner&user=${encodeURIComponent(user.id)}&v=${avatarFingerprintVersion(user.banner_fingerprint)}`
    : "";
}

// Kafmoments: reactions pinned to a precise second of a track, shown to every listener.
let trackMomentSchemaReady = false;
const TRACK_MOMENT_KINDS = new Set(["keur", "ouin", "text"]);
const TRACK_MOMENT_CACHE_SECONDS = 60;

async function ensureTrackMomentSchema(db) {
  if (trackMomentSchemaReady) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_track_moments (
      id TEXT PRIMARY KEY,
      track_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      position_ms INTEGER NOT NULL,
      kind TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_track_moments_track_idx ON community_track_moments(track_id, created_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_track_moments_user_idx ON community_track_moments(user_id, track_id)").run();
  trackMomentSchemaReady = true;
}

function normalizeTrackId(value) {
  const id = String(value || "").trim().slice(0, 120);
  return /^[\w:.-]+$/.test(id) ? id : "";
}

async function trackMomentRows(db, trackId) {
  const result = await db.prepare(`
    SELECT m.id, m.user_id, m.position_ms, m.kind, m.body, m.created_at, u.username, u.display_name, ${avatarSqlColumns("u")}
    FROM community_track_moments m
    JOIN community_users u ON u.id = m.user_id
    WHERE m.track_id = ?
    ORDER BY m.created_at DESC
    LIMIT 200
  `).bind(trackId).all();
  return (result.results || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name || row.username,
    avatarUrl: avatarFromColumns(row, row.user_id),
    positionMs: Number(row.position_ms) || 0,
    kind: row.kind,
    body: row.body || "",
    createdAt: row.created_at,
  })).sort((a, b) => a.positionMs - b.positionMs);
}

function trackMomentCacheKey(url, trackId) {
  return new Request(new URL(`/api/community?view=track-moments&track=${encodeURIComponent(trackId)}`, url).toString(), { method: "GET" });
}

async function trackMomentsResponse(env, url) {
  const trackId = normalizeTrackId(url.searchParams.get("track"));
  if (!trackId) return json({ error: "Titre invalide." }, 400);
  const cache = globalThis.caches?.default;
  const cacheKey = trackMomentCacheKey(url, trackId);
  const cached = await cache?.match(cacheKey).catch(() => null);
  if (cached) return cached;
  let moments = [];
  try {
    await ensureTrackMomentSchema(env.IMMIGRE_DB);
    moments = await trackMomentRows(env.IMMIGRE_DB, trackId);
  } catch (error) {
    console.error("Track moments unavailable", String(error?.message || error));
    return json({ moments: [], unavailable: true });
  }
  const response = json({ moments }, 200, { "Cache-Control": `public, max-age=${TRACK_MOMENT_CACHE_SECONDS}` });
  await cache?.put(cacheKey, response.clone()).catch(() => {});
  return response;
}

// Kapsules: photos, videos and voice notes that stay 24 hours at the top of "Pour toi".
let kapsuleSchemaReady = false;
const KAPSULE_LIFETIME_MS = 24 * 3600_000;
const KAPSULE_CACHE_SECONDS = 30;
const KAPSULE_TYPES = new Set(["image", "video", "voice"]);

async function ensureKapsuleSchema(db) {
  if (kapsuleSchemaReady) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_kapsules (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      media_url TEXT NOT NULL,
      media_type TEXT NOT NULL,
      media_public_id TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_kapsules_expiry_idx ON community_kapsules(expires_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_kapsules_user_idx ON community_kapsules(user_id, expires_at)").run();
  // Who saw which Kapsule: only its author can read the list, like Instagram.
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_kapsule_views (
      kapsule_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      viewed_at TEXT NOT NULL,
      PRIMARY KEY (kapsule_id, user_id)
    )
  `).run();
  // A KEUR on a Kapsule is kept on the view row (liking implies having seen it).
  try { await db.prepare("ALTER TABLE community_kapsule_views ADD COLUMN liked INTEGER NOT NULL DEFAULT 0").run(); } catch {}
  kapsuleSchemaReady = true;
}

async function kapsuleGroups(db) {
  const now = new Date().toISOString();
  const result = await db.prepare(`
    SELECT k.id, k.user_id, k.media_url, k.media_type, k.caption, k.created_at, k.expires_at, u.username, u.display_name, ${avatarSqlColumns("u")}
    FROM community_kapsules k
    JOIN community_users u ON u.id = k.user_id
    WHERE k.expires_at > ?
    ORDER BY k.created_at ASC
    LIMIT 300
  `).bind(now).all();
  const groups = new Map();
  for (const row of result.results || []) {
    let group = groups.get(row.user_id);
    if (!group) {
      group = { userId: row.user_id, username: row.username, displayName: row.display_name || row.username, avatarUrl: avatarFromColumns(row, row.user_id), items: [] };
      groups.set(row.user_id, group);
    }
    group.items.push({ id: row.id, mediaUrl: row.media_url, mediaType: row.media_type, caption: row.caption || "", createdAt: row.created_at, expiresAt: row.expires_at });
  }
  // Most recent first, by the latest Kapsule of each member.
  return [...groups.values()].sort((a, b) => String(b.items.at(-1).createdAt).localeCompare(String(a.items.at(-1).createdAt)));
}

// Expired Kapsules disappear from Cloudinary too, to free the storage. A failed deletion is retried
// on a later pass; after a week the row is dropped anyway so the loop never stalls.
let lastKapsulePurge = 0;
async function purgeExpiredKapsules(env, db, { force = false } = {}) {
  if (!force && Date.now() - lastKapsulePurge < 10 * 60_000) return;
  const now = new Date().toISOString();
  const rows = (await db.prepare("SELECT id, media_url, media_public_id, expires_at FROM community_kapsules WHERE expires_at <= ? ORDER BY expires_at ASC LIMIT 20").bind(now).all()).results || [];
  if (!rows.length) return;
  lastKapsulePurge = Date.now();
  for (const row of rows) {
    const outcome = await destroyCloudinaryAsset(env, row.media_url, row.media_public_id);
    const stale = Date.now() - new Date(row.expires_at).getTime() > 7 * 86_400_000;
    if (outcome !== "failed" || stale) {
      await db.prepare("DELETE FROM community_kapsules WHERE id = ?").bind(row.id).run();
      await db.prepare("DELETE FROM community_kapsule_views WHERE kapsule_id = ?").bind(row.id).run();
    }
  }
}

function kapsuleCacheKey(url) {
  return new Request(new URL("/api/community?view=kapsules", url).toString(), { method: "GET" });
}

async function kapsulesResponse(env, url, waitUntil) {
  const cache = globalThis.caches?.default;
  const cacheKey = kapsuleCacheKey(url);
  const cached = await cache?.match(cacheKey).catch(() => null);
  if (cached) return cached;
  let kapsules = [];
  try {
    await ensureKapsuleSchema(env.IMMIGRE_DB);
    kapsules = await kapsuleGroups(env.IMMIGRE_DB);
    const purge = purgeExpiredKapsules(env, env.IMMIGRE_DB).catch((error) => console.error("Kapsule purge failed", String(error?.message || error)));
    if (typeof waitUntil === "function") waitUntil(purge);
  } catch (error) {
    console.error("Kapsules unavailable", String(error?.message || error));
    return json({ kapsules: [], unavailable: true });
  }
  const response = json({ kapsules }, 200, { "Cache-Control": `public, max-age=${KAPSULE_CACHE_SECONDS}` });
  await cache?.put(cacheKey, response.clone()).catch(() => {});
  return response;
}

function normalizePseudo(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 24);
}

function normalizeName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 80);
}

function normalizeCover(value) {
  return String(value || "").trim().slice(0, 900000);
}

function isValidCover(value) {
  return !value || (/^data:image\/(?:jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(value) && value.length <= 900000);
}

function normalizeMediaUrl(value) {
  const normalized = String(value || "").trim().slice(0, 1200);
  try {
    const url = new URL(normalized);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeYoutubeUrl(value) {
  const normalized = String(value || "").trim().slice(0, 1200);
  try {
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return url.protocol === "https:" && ["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}

export function normalizeMediaItems(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 4).map((item) => {
    const url = normalizeMediaUrl(item?.url);
    const type = ["image", "video", "audio", "voice"].includes(item?.type) ? item.type : "";
    const publicId = String(item?.publicId || "").trim().slice(0, 220);
    return url && type ? { url, type, publicId } : null;
  }).filter(Boolean);
}

export function storedMediaItems(mediaUrl, mediaType, mediaPublicId) {
  if (mediaType === "gallery") {
    try {
      return normalizeMediaItems(JSON.parse(mediaUrl || "[]"));
    } catch {
      return [];
    }
  }
  const url = normalizeMediaUrl(mediaUrl);
  return url ? [{ url, type: ["image", "video", "audio", "voice"].includes(mediaType) ? mediaType : "image", publicId: mediaPublicId || "" }] : [];
}

function normalizePostBody(value) {
  return String(value || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .trim()
    .slice(0, 700);
}

function pseudoKey(value) {
  return normalizePseudo(value).toLocaleLowerCase("fr-FR");
}

function isValidPseudo(value) {
  return /^[\p{L}\p{N}_.-]{3,24}$/u.test(value);
}

function isValidPassword(value) {
  return typeof value === "string" && value.length >= 10 && value.length <= 200;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function digest(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  return bytesToBase64Url(await crypto.subtle.digest("SHA-256", bytes));
}

async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" }, material, 256);
  return `${bytesToBase64Url(salt)}.${bytesToBase64Url(bits)}`;
}

export async function verifyPassword(password, storedHash) {
  try {
    const [saltValue, expected] = String(storedHash).split(".");
    if (!saltValue || !expected) {
      return false;
    }
    const actual = await hashPassword(password, base64UrlToBytes(saltValue));
    return constantTimeEqual(actual, `${saltValue}.${expected}`);
  } catch {
    return false;
  }
}

function readCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const entry = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`;
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

function requireDatabase(env) {
  return env.IMMIGRE_DB ? null : json({ error: "Community database not configured" }, 503);
}

async function ensurePushSchema(db) {
  if (pushSchemaReady) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_push_subscriptions_user_idx ON community_push_subscriptions(user_id, updated_at DESC)").run();
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_fcm_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      device TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_fcm_tokens_user_idx ON community_fcm_tokens(user_id, updated_at DESC)").run();
  pushSchemaReady = true;
}

async function ensurePinnedSchema(db) {
  if (pinnedSchemaReady) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_post_pins (
      user_id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      pinned_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_post_pins_post_idx ON community_post_pins(post_id)").run();
  pinnedSchemaReady = true;
}

async function ensureCommentReactionSchema(db) {
  if (commentReactionSchemaReady) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_comment_reactions (
      comment_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reaction TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (comment_id, user_id),
      FOREIGN KEY (comment_id) REFERENCES community_post_comments(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_comment_reactions_comment_idx ON community_comment_reactions(comment_id)").run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS community_social_typing (
    post_id TEXT NOT NULL, user_id TEXT NOT NULL, expires_at TEXT NOT NULL,
    PRIMARY KEY (post_id, user_id)
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_social_typing_expiry_idx ON community_social_typing(expires_at)").run();
  commentReactionSchemaReady = true;
}

async function ensureSocialEnhancementSchema(db) {
  if (socialEnhancementSchemaReady) return;
  for (const statement of [
    "ALTER TABLE community_posts ADD COLUMN link_preview_url TEXT",
    "ALTER TABLE community_post_comments ADD COLUMN media_url TEXT",
    "ALTER TABLE community_post_comments ADD COLUMN media_type TEXT",
    "ALTER TABLE community_post_comments ADD COLUMN media_public_id TEXT",
    "ALTER TABLE community_post_comments ADD COLUMN link_preview_url TEXT",
  ]) {
    try {
      await db.prepare(statement).run();
    } catch (error) {
      if (!/duplicate column|already exists/i.test(String(error?.message || error))) throw error;
    }
  }
  await db.prepare("CREATE INDEX IF NOT EXISTS community_posts_author_date_idx ON community_posts(user_id, created_at DESC, id DESC)").run();
  socialEnhancementSchemaReady = true;
}

async function ensureUserActivitySchema(db) {
  if (userActivitySchemaReady) return;
  for (const statement of [
    "ALTER TABLE community_users ADD COLUMN last_seen_at TEXT",
    "ALTER TABLE community_users ADD COLUMN activity_consent INTEGER",
    "ALTER TABLE community_users ADD COLUMN community_status TEXT",
    "ALTER TABLE community_users ADD COLUMN community_status_expires_at TEXT",
  ]) {
    try {
      await db.prepare(statement).run();
    } catch (error) {
      if (!/duplicate column|already exists/i.test(String(error?.message || error))) throw error;
    }
  }
  userActivitySchemaReady = true;
}

async function ensureListeningEventSchema(db) {
  if (listeningEventSchemaReady) return true;
  try {
    await db.prepare("ALTER TABLE community_listening_events ADD COLUMN track_title TEXT").run();
  } catch (error) {
    const message = String(error?.message || error);
    if (/no such table/i.test(message)) return false;
    if (!/duplicate column|already exists/i.test(message)) throw error;
  }
  try {
    await db.prepare("CREATE INDEX IF NOT EXISTS community_listening_events_user_title_idx ON community_listening_events(user_id, track_title, played_at DESC)").run();
  } catch (error) {
    if (/no such table/i.test(String(error?.message || error))) return false;
    throw error;
  }
  for (const statement of [
    "ALTER TABLE community_listening_events ADD COLUMN verified INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE community_listening_events ADD COLUMN recorded_at TEXT",
    "ALTER TABLE community_listening_events ADD COLUMN listen_source TEXT",
    "ALTER TABLE community_listening_events ADD COLUMN progress_ratio REAL",
  ]) {
    try {
      await db.prepare(statement).run();
    } catch (error) {
      const message = String(error?.message || error);
      if (!/duplicate column|already exists/i.test(message)) throw error;
    }
  }
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS community_listening_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      track_id TEXT NOT NULL,
      track_title TEXT NOT NULL,
      listen_source TEXT NOT NULL,
      started_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      last_position_seconds REAL NOT NULL DEFAULT 0,
      duration_seconds REAL,
      listened_seconds REAL NOT NULL DEFAULT 0,
      invalidated_at TEXT,
      rewarded_at TEXT,
      expires_at TEXT NOT NULL
    )
  `).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_listening_sessions_user_idx ON community_listening_sessions(user_id, last_seen_at DESC)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_listening_sessions_expiry_idx ON community_listening_sessions(expires_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS community_listening_events_verified_date_idx ON community_listening_events(verified, played_at DESC)").run();
  await db.prepare("DELETE FROM community_listening_events WHERE track_id LIKE 'fallback-%'").run();
  listeningEventSchemaReady = true;
  return true;
}

function listeningSource(value) {
  return String(value || "unknown").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30) || "unknown";
}

function listenSessionId(value) {
  const id = String(value || "").trim();
  return /^[a-z0-9-]{16,80}$/i.test(id) ? id : "";
}

export function listeningProgressDecision(session, { position, duration }, value = new Date()) {
  const now = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const lastSeen = Date.parse(session?.last_seen_at || "");
  const lastPosition = Number(session?.last_position_seconds || 0);
  const listened = Math.max(0, Number(session?.listened_seconds || 0));
  const requestedPosition = Number(position);
  const requestedDuration = Number(duration);
  if (!Number.isFinite(now) || !Number.isFinite(lastSeen) || !Number.isFinite(lastPosition)
    || !Number.isFinite(requestedPosition) || !Number.isFinite(requestedDuration)
    || requestedPosition < 0 || requestedDuration <= 0 || requestedDuration > LISTEN_MAX_DURATION_SECONDS
    || requestedPosition > requestedDuration + 1) {
    return { error: "Progression d'écoute invalide.", status: 400 };
  }
  const elapsed = Math.max(0, (now - lastSeen) / 1000);
  const advanced = requestedPosition - lastPosition;
  const maxNaturalAdvance = Math.min(elapsed, LISTEN_MAX_HEARTBEAT_GAP_SECONDS) + LISTEN_PROGRESS_TOLERANCE_SECONDS;
  const durationMismatch = Number(session?.duration_seconds || 0) > 0
    && Math.abs(Number(session.duration_seconds) - requestedDuration) > Math.max(5, Number(session.duration_seconds) * 0.08);
  if (durationMismatch) return { error: "Durée de lecture incohérente.", status: 400 };
  if (advanced > maxNaturalAdvance) {
    return {
      position: requestedPosition,
      duration: requestedDuration,
      listened,
      invalidated: true,
      elapsed,
      advanced,
    };
  }
  return {
    position: requestedPosition,
    duration: Number(session?.duration_seconds) > 0 ? Number(session.duration_seconds) : requestedDuration,
    listened: listened + Math.max(0, Math.min(advanced, elapsed, LISTEN_MAX_HEARTBEAT_GAP_SECONDS)),
    invalidated: Boolean(session?.invalidated_at),
    elapsed,
    advanced,
  };
}

async function catalogTrackForListening(env, trackId, identifiers = {}) {
  let catalog;
  try {
    catalog = (await getTrackCatalog(env)).tracks || [];
  } catch (error) {
    console.error("Catalogue indisponible pendant la validation d'écoute", error?.message || error);
    return { error: "Catalogue momentanément indisponible.", status: 503 };
  }
  // Legacy web catalogue IDs differ from the current app IDs. Resolve only
  // against official catalogue metadata, never client titles or durations.
  const soundcloudId = String(identifiers.soundcloudId || "");
  const sourceUrl = String(identifiers.srcUrl || "").split(/[?#]/)[0].replace(/\/+$/, "");
  const track = catalog.find((item) => String(item?.id || "") === trackId)
    || (soundcloudId && catalog.find(item => String(item.soundcloudId || "") === soundcloudId))
    || (sourceUrl && catalog.find(item => String(item.srcUrl || "").split(/[?#]/)[0].replace(/\/+$/, "") === sourceUrl));
  return track ? { track } : { error: "Titre absent du catalogue officiel.", status: 400 };
}

async function finalizeVerifiedListeningSession(db, userId, session, value = new Date()) {
  const completedAt = value instanceof Date ? value : new Date(value);
  const dedupeStart = new Date(completedAt.getTime() - 25000).toISOString();
  const dedupeEnd = new Date(completedAt.getTime() + 25000).toISOString();
  await db.prepare(`INSERT INTO community_listening_events (id, user_id, track_id, track_title, verified, recorded_at, listen_source, progress_ratio, played_at)
    SELECT ?, ?, ?, ?, 1, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM community_listening_events WHERE user_id = ? AND track_id = ? AND verified = 1 AND played_at BETWEEN ? AND ?)`)
    .bind(crypto.randomUUID(), userId, session.track_id, session.track_title, completedAt.toISOString(), session.listen_source, Math.min(1, Number(session.listened_seconds || 0) / Number(session.duration_seconds || 1)), completedAt.toISOString(), userId, session.track_id, dedupeStart, dedupeEnd)
    .run();
  const rewardDay = kafDay(completedAt);
  const dayStart = kafDayStart();
  const dailyRewards = await db.prepare("SELECT COUNT(*) AS count FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'track-listen' AND created_at >= ?")
    .bind(userId, dayStart).first();
  const isLastDailyReward = Number(dailyRewards?.count || 0) === 9;
  const listenLabel = `Tu as écouté ${session.track_title}${isLastDailyReward ? " (limite journalière atteinte 10/10)" : ""}`;
  return awardKafpoints(db, { userId, action: "track-listen", referenceKey: `${rewardDay}:${session.track_id}`, points: 2, label: listenLabel, maxAwardsPerDay: 10 }).catch(() => ({ awarded: 0 }));
}

export function canonicalListeningEvent(body, catalog, value = new Date()) {
  const trackId = String(body?.trackId || "").trim().slice(0, 200);
  const track = (Array.isArray(catalog) ? catalog : []).find((item) => String(item?.id || "") === trackId);
  if (!track) return { error: "Titre absent du catalogue officiel.", status: 400 };
  const now = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const listenedAt = new Date(body?.listenedAt || "");
  const listenedTime = listenedAt.getTime();
  if (!Number.isFinite(listenedTime) || listenedTime < now - LISTEN_MAX_DELAY_MS || listenedTime > now + LISTEN_FUTURE_TOLERANCE_MS) {
    return { error: "Écoute trop ancienne ou horodatage invalide.", status: 400 };
  }
  const progressRatio = Number(body?.progressRatio);
  if (!Number.isFinite(progressRatio) || progressRatio < 0.5 || progressRatio > 1.05) {
    return { error: "Progression d'écoute insuffisante.", status: 400 };
  }
  const source = String(body?.source || "unknown").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30) || "unknown";
  return {
    trackId,
    trackTitle: String(track.title || trackId).trim().replace(/\s+/g, " ").slice(0, 140),
    listenedAt: listenedAt.toISOString(),
    recordedAt: new Date(now).toISOString(),
    progressRatio: Math.min(1, progressRatio),
    source,
  };
}

async function touchUserSeen(db, userId) {
  if (!userId) return;
  await db.prepare("UPDATE community_users SET last_seen_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), userId)
    .run();
}

async function currentUser(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !env.IMMIGRE_DB) {
    return null;
  }

  await ensureUserActivitySchema(env.IMMIGRE_DB);
  const tokenHash = await digest(token);
  try {
    const result = await env.IMMIGRE_DB.prepare(`
      SELECT u.id, u.username, u.display_name, u.bio, u.avatar_url, u.created_at, u.last_seen_at, u.activity_consent, u.community_status, u.community_status_expires_at
      FROM community_sessions s
      JOIN community_users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?
    `).bind(tokenHash, Date.now()).first();
    return result ? { ...result, display_name: result.display_name || "", bio: result.bio || "", avatar_url: result.avatar_url || "" } : null;
  } catch (error) {
    if (!/display_name|no such column/i.test(String(error?.message || error))) {
      throw error;
    }
    const result = await env.IMMIGRE_DB.prepare(`
      SELECT u.id, u.username, u.created_at, u.last_seen_at
      FROM community_sessions s
      JOIN community_users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?
    `).bind(tokenHash, Date.now()).first();
    return result ? { ...result, display_name: "", bio: "", avatar_url: "", activity_consent: null } : null;
  }
}

async function createSession(db, userId) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = bytesToBase64Url(tokenBytes);
  await db.prepare("INSERT INTO community_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await digest(token), userId, Date.now() + SESSION_MAX_AGE * 1000)
    .run();
  return token;
}

function userPayload(user, viewerId = user?.id || "") {
  if (!user) return null;
  const isOwner = String(user.id || "") === String(viewerId || "");
  const consent = user.activity_consent === null || typeof user.activity_consent === "undefined"
    ? null
    : Number(user.activity_consent) === 1;
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name || user.username,
    bio: user.bio || "",
    avatarUrl: user.avatar_url || "",
    createdAt: user.created_at || "",
    lastSeenAt: isOwner || consent === true ? user.last_seen_at || "" : "",
    kafpoints: user.kafpoints || null,
    kafBadges: [],
    kafTitle: user.kaf_title || "",
    kafTitleImage: user.kaf_title_image || "",
    kafFrame: user.kaf_frame || "",
    kafFrameImage: user.kaf_frame_image || "",
    kafTheme: user.kaf_theme || "",
    kafShowcase: Array.isArray(user.kaf_showcase) ? user.kaf_showcase : [],
    bannerUrl: bannerLink(user),
    profileTrackId: user.profile_track_id || "",
    status: user.community_status_expires_at && user.community_status_expires_at > new Date().toISOString() ? user.community_status || "" : "",
    statusExpiresAt: user.community_status_expires_at || "",
    ...(isOwner ? {
      activityConsent: consent,
      appV2Preview: true,
    } : {}),
  };
}

async function attachKafProfile(db, profile) {
  if (!profile?.id) return profile;
  try {
    const [points, equipped] = await Promise.all([
      db.prepare("SELECT COALESCE(SUM(points), 0) AS total FROM community_kafpoints_ledger WHERE user_id = ?").bind(profile.id).first(),
      db.prepare("SELECT item_id, item_type, equipped FROM community_kafpoints_inventory WHERE user_id = ?").bind(profile.id).all(),
    ]);
    const total = Number(points?.total || 0);
    const levels = [[100000, 11, "Kaflégende"], [75000, 10, "Kafprestige"], [50000, 9, "Kafmythique"], [32000, 8, "Kafélite"], [20000, 7, "Kafexpert"], [12000, 6, "Kafconfirmé"], [7000, 5, "Kafhabitué"], [3500, 4, "Kafactif"], [1500, 3, "Kafinitié"], [500, 2, "Kafcurieux"], [0, 1, "Nouveau dans la kommu"]];
    const level = levels.find(([minimum]) => total >= minimum) || levels.at(-1);
    const ascending = [...levels].reverse();
    const next = ascending.find(([minimum]) => minimum > total);
    const progress = next ? Math.round(((total - level[0]) / Math.max(1, next[0] - level[0])) * 100) : 100;
    const owned = equipped.results || [];
    const items = owned.filter((item) => Number(item.equipped) === 1);
    const showcase = owned.map((item) => {
      const shopItem = SHOP_ITEMS.find((entry) => entry.id === item.item_id);
      return shopItem ? { id: shopItem.id, type: shopItem.type, name: shopItem.name, icon: shopItem.icon || "", image: shopItem.image || "", accent: shopItem.accent || "", equipped: Number(item.equipped) === 1 } : null;
    }).filter(Boolean);
    const title = items.find((item) => item.item_type === "title");
    const titleItem = SHOP_ITEMS.find((item) => item.id === title?.item_id);
    const frame = items.find((item) => item.item_type === "frame");
    const frameItem = SHOP_ITEMS.find((item) => item.id === frame?.item_id);
    return { ...profile, kaf_showcase: showcase, kafpoints: { lifetime: total, level: level[1], name: level[2], progress, next: next ? { min: next[0], level: next[1], name: next[2] } : null }, kaf_badges: [], kaf_title: title?.item_id || "", kaf_title_image: titleItem?.image || "", kaf_frame: frame?.item_id || "", kaf_frame_image: frameItem?.image || "", kaf_theme: items.find((item) => item.item_type === "theme")?.item_id || "" };
  } catch (error) {
    if (!/kafpoints|no such table/i.test(String(error?.message || error))) throw error;
    return profile;
  }
}

function frameAsset(itemId) {
  return SHOP_ITEMS.find((item) => item.type === "frame" && item.id === itemId)?.image || "";
}

async function equippedFrameMap(db, userIds = null) {
  try {
    const ids = Array.isArray(userIds) ? [...new Set(userIds.map(String).filter(Boolean))].slice(0, 100) : null;
    if (ids && !ids.length) return new Map();
    const scoped = ids ? ` AND user_id IN (${ids.map(() => "?").join(",")})` : "";
    const statement = db.prepare(`SELECT user_id, item_id FROM community_kafpoints_inventory WHERE item_type = 'frame' AND equipped = 1${scoped}`);
    const result = ids ? await statement.bind(...ids).all() : await statement.all();
    return new Map((result.results || []).map((row) => [row.user_id, {
      kafFrame: row.item_id || "",
      kafFrameImage: frameAsset(row.item_id),
    }]));
  } catch (error) {
    if (/community_kafpoints_inventory|no such table/i.test(String(error?.message || error))) return new Map();
    throw error;
  }
}

function frameFor(frameByUser, userId) {
  return frameByUser.get(userId) || { kafFrame: "", kafFrameImage: "" };
}

async function playlistRows(db, ownerId = null, viewerId = null) {
  const query = ownerId
    ? `SELECT p.id, p.name, p.cover_url, p.featured, p.owner_id, p.created_at, p.updated_at, u.username, u.display_name, u.bio, u.avatar_url FROM community_playlists p JOIN community_users u ON u.id = p.owner_id WHERE p.owner_id = ? ORDER BY p.updated_at DESC`
    : `SELECT p.id, p.name, p.cover_url, p.featured, p.owner_id, p.created_at, p.updated_at, u.username, u.display_name, u.bio, u.avatar_url FROM community_playlists p JOIN community_users u ON u.id = p.owner_id ORDER BY p.featured DESC, p.updated_at DESC`;
  let result;
  try {
    result = ownerId ? await db.prepare(query).bind(ownerId).all() : await db.prepare(query).all();
  } catch (error) {
    if (!/cover_url|no such column/i.test(String(error?.message || error))) {
      throw error;
    }
    const legacyQuery = ownerId
      ? `SELECT p.id, p.name, p.cover_url, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id WHERE p.owner_id = ? ORDER BY p.updated_at DESC`
      : `SELECT p.id, p.name, p.cover_url, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id ORDER BY p.updated_at DESC`;
    result = ownerId ? await db.prepare(legacyQuery).bind(ownerId).all() : await db.prepare(legacyQuery).all();
  }
  const rows = result.results || [];
  if (!rows.length) {
    return [];
  }
  const frameByUser = await equippedFrameMap(db, rows.map((row) => row.owner_id));

  const tracks = await db.prepare(`SELECT playlist_id, track_id, position FROM community_playlist_tracks ORDER BY position ASC`).all();
  const trackMap = new Map();
  for (const track of tracks.results || []) {
    if (!trackMap.has(track.playlist_id)) {
      trackMap.set(track.playlist_id, []);
    }
    trackMap.get(track.playlist_id).push(track.track_id);
  }

  let comments = { results: [] };
  try {
    comments = await db.prepare(`
      SELECT c.id, c.playlist_id, c.user_id, c.body, c.created_at, u.username
      FROM community_playlist_comments c
      JOIN community_users u ON u.id = c.user_id
      ORDER BY c.created_at DESC
      LIMIT 500
    `).all();
  } catch (error) {
    if (!/community_playlist_comments|no such table/i.test(String(error?.message || error))) {
      throw error;
    }
  }
  const commentMap = new Map();
  for (const comment of comments.results || []) {
    if (!commentMap.has(comment.playlist_id)) {
      commentMap.set(comment.playlist_id, []);
    }
    commentMap.get(comment.playlist_id).push({
      id: comment.id,
      userId: comment.user_id,
      username: comment.username,
      body: comment.body,
      createdAt: comment.created_at,
    });
  }

  let likes = { results: [] };
  let favorites = { results: [] };
  try {
    likes = await db.prepare("SELECT playlist_id, user_id FROM community_playlist_likes").all();
    favorites = await db.prepare("SELECT playlist_id, user_id FROM community_playlist_favorites").all();
  } catch (error) {
    if (!/community_playlist_(likes|favorites)|no such table/i.test(String(error?.message || error))) {
      throw error;
    }
  }
  const likeCounts = new Map();
  const favoriteCounts = new Map();
  const likedBy = new Set();
  const favoritedBy = new Set();
  for (const like of likes.results || []) {
    likeCounts.set(like.playlist_id, (likeCounts.get(like.playlist_id) || 0) + 1);
    likedBy.add(`${like.playlist_id}:${like.user_id}`);
  }
  for (const favorite of favorites.results || []) {
    favoriteCounts.set(favorite.playlist_id, (favoriteCounts.get(favorite.playlist_id) || 0) + 1);
    favoritedBy.add(`${favorite.playlist_id}:${favorite.user_id}`);
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    coverUrl: row.cover_url || "",
    featured: Boolean(row.featured),
    ownerId: row.owner_id,
    owner: row.username,
    ownerDisplayName: row.display_name || row.username,
    ownerBio: row.bio || "",
    ownerAvatarUrl: linkedAvatarUrl(row.avatar_url, row.owner_id),
    ownerFrame: frameFor(frameByUser, row.owner_id).kafFrame,
    ownerFrameImage: frameFor(frameByUser, row.owner_id).kafFrameImage,
    trackIds: trackMap.get(row.id) || [],
    comments: commentMap.get(row.id) || [],
    likeCount: likeCounts.get(row.id) || 0,
    favoriteCount: favoriteCounts.get(row.id) || 0,
    liked: Boolean(viewerId && likedBy.has(`${row.id}:${viewerId}`)),
    favorited: Boolean(viewerId && favoritedBy.has(`${row.id}:${viewerId}`)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

async function ownedPlaylist(db, playlistId, userId) {
  try {
    return await db.prepare("SELECT id, name, cover_url, owner_id FROM community_playlists WHERE id = ? AND owner_id = ?")
      .bind(playlistId, userId)
      .first();
  } catch (error) {
    if (!/cover_url|no such column/i.test(String(error?.message || error))) {
      throw error;
    }
    const playlist = await db.prepare("SELECT id, name, owner_id FROM community_playlists WHERE id = ? AND owner_id = ?")
      .bind(playlistId, userId)
      .first();
    return playlist ? { ...playlist, cover_url: "" } : null;
  }
}

function dailyVoteDay() {
  return kafDay();
}

function legacyDailyVoteDay() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

async function normalizeDailyVoteDay(db, day) {
  const legacyDay = legacyDailyVoteDay();
  if (legacyDay === day) return;
  await db.prepare("UPDATE OR IGNORE community_daily_votes SET vote_day = ? WHERE vote_day = ?")
    .bind(day, legacyDay).run();
  await db.prepare("UPDATE OR IGNORE community_kafpoints_ledger SET reference_key = ? WHERE action = 'daily-vote' AND reference_key = ?")
    .bind(day, legacyDay).run().catch((error) => {
      if (!/community_kafpoints_ledger|no such table/i.test(String(error?.message || error))) throw error;
    });
}

async function dailyVoteSummary(db, day, viewerId = "") {
  const totals = await db.prepare(
    "SELECT choice, COUNT(*) AS count FROM community_daily_votes WHERE vote_day = ? GROUP BY choice"
  ).bind(day).all();
  const historyRows = await db.prepare(
    "SELECT vote_day, choice, COUNT(*) AS count FROM community_daily_votes WHERE vote_day >= ? GROUP BY vote_day, choice ORDER BY vote_day DESC"
  ).bind(voteSeasonStart()).all();
  const voters = await db.prepare(`
    SELECT v.user_id, v.choice, v.created_at, u.username, u.display_name
    FROM community_daily_votes v
    JOIN community_users u ON u.id = v.user_id
    WHERE v.vote_day = ?
    ORDER BY v.created_at ASC
  `).bind(day).all();
  const counts = { keur: 0, ouin: 0 };
  for (const row of totals.results || []) {
    if (row.choice === "keur" || row.choice === "ouin") {
      counts[row.choice] = Number(row.count) || 0;
    }
  }
  const historyByDay = new Map();
  for (const row of historyRows.results || []) {
    if (!historyByDay.has(row.vote_day)) {
      historyByDay.set(row.vote_day, { day: row.vote_day, counts: { keur: 0, ouin: 0 } });
    }
    if (row.choice === "keur" || row.choice === "ouin") {
      historyByDay.get(row.vote_day).counts[row.choice] = Number(row.count) || 0;
    }
  }
  const standings = { keur: 0, ouin: 0, ties: 0 };
  const history = [...historyByDay.values()].map((entry) => {
    const entryTotal = entry.counts.keur + entry.counts.ouin;
    const winner = entry.day === day
      ? null
      : entry.counts.keur > entry.counts.ouin
        ? "keur"
        : entry.counts.ouin > entry.counts.keur
          ? "ouin"
          : "tie";
    if (winner === "keur" || winner === "ouin") {
      standings[winner] += 1;
    } else if (winner === "tie") {
      standings.ties += 1;
    }
    return { ...entry, total: entryTotal, winner };
  });
  return {
    day,
    counts,
    total: counts.keur + counts.ouin,
    history,
    standings,
    userChoice: viewerId
      ? (voters.results || []).find((vote) => vote.user_id === viewerId)?.choice || null
      : null,
    voters: (voters.results || []).map((vote) => ({
      username: vote.username,
      displayName: vote.display_name || vote.username,
      choice: vote.choice,
      createdAt: vote.created_at,
    })),
  };
}

async function reconcileDailyVoteReward(db, userId, day) {
  if (!userId) return { awarded: 0 };
  const vote = await db.prepare("SELECT 1 AS voted FROM community_daily_votes WHERE vote_day = ? AND user_id = ?")
    .bind(day, userId).first();
  if (!vote) return { awarded: 0 };

  const reward = await awardKafpoints(db, {
    userId,
    action: "daily-vote",
    referenceKey: day,
    points: 5,
    label: "Vote du jour",
    maxAwardsPerDay: 1,
  });
  const recorded = await db.prepare("SELECT 1 AS rewarded FROM community_kafpoints_ledger WHERE user_id = ? AND action = 'daily-vote' AND reference_key = ?")
    .bind(userId, day).first();
  if (!recorded) throw new Error("Le vote est enregistré, mais la récompense Kafpoints n'a pas pu être validée.");
  return reward;
}

async function dailyVotePayload(db, day, viewer = null) {
  const viewerId = viewer?.id || "";
  const reward = await reconcileDailyVoteReward(db, viewerId, day);
  return {
    ...(await dailyVoteSummary(db, day, viewerId)),
    kafpointsAwarded: Number(reward.awarded || 0),
    ...(canSeeVoteWar(viewer) ? { war: { year: VOTE_WAR.year, preview: !VOTE_WAR.released } } : {}),
  };
}

async function socialFeed(db, viewerId = "", targetPostId = "", authorId = "", before = "") {
  await ensureSocialEnhancementSchema(db);
  await ensurePinnedSchema(db);
  await ensureCommentReactionSchema(db);
  const wantedPostId = String(targetPostId || "").trim().slice(0, 100);
  const [beforeDate = "", beforeId = ""] = String(before).split("|");
  const statement = db.prepare(`
    SELECT
      p.id, p.user_id, p.body, p.media_url, p.media_type, p.media_public_id,
      p.shared_track_id, p.created_at, p.updated_at, p.repost_of,
      p.poll_question, p.poll_options_json, p.link_preview_url,
      u.username, u.display_name, u.bio, u.avatar_url,
      o.id AS original_id, o.user_id AS original_user_id, o.body AS original_body,
      o.media_url AS original_media_url, o.media_type AS original_media_type,
      o.media_public_id AS original_media_public_id, o.shared_track_id AS original_shared_track_id,
      o.created_at AS original_created_at, o.link_preview_url AS original_link_preview_url,
      o.poll_question AS original_poll_question, o.poll_options_json AS original_poll_options_json,
      ou.username AS original_username, ou.display_name AS original_display_name,
      ou.bio AS original_bio, ou.avatar_url AS original_avatar_url
    FROM community_posts p
    JOIN community_users u ON u.id = p.user_id
    LEFT JOIN community_posts o ON o.id = p.repost_of
    LEFT JOIN community_users ou ON ou.id = o.user_id
    ${wantedPostId ? "WHERE p.id = ?" : authorId ? "WHERE p.user_id = ? AND (? = '' OR p.created_at < ? OR (p.created_at = ? AND p.id < ?))" : ""}
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT ${wantedPostId ? 1 : 80}
  `);
  const posts = wantedPostId ? await statement.bind(wantedPostId).all() : authorId ? await statement.bind(authorId, beforeDate, beforeDate, beforeDate, beforeId).all() : await statement.all();
  const rows = posts.results || [];
  if (!rows.length) return [];
  const relevantPostIds = [...new Set(rows.flatMap((row) => [row.id, row.original_id]).filter(Boolean))];
  const readForRelevantPosts = async (query, trailingBindings = []) => {
    const results = [];
    for (let offset = 0; offset < relevantPostIds.length; offset += 80) {
      const ids = relevantPostIds.slice(offset, offset + 80);
      const placeholders = ids.map(() => "?").join(",");
      const page = await db.prepare(query.replace("__POST_IDS__", placeholders))
        .bind(...ids, ...trailingBindings).all();
      results.push(...(page.results || []));
    }
    return { results };
  };
  const [likes, comments, reposts, reactions, bookmarks, pollVotes, pins, commentReactions] = await Promise.all([
    readForRelevantPosts("SELECT post_id, user_id FROM community_post_likes WHERE post_id IN (__POST_IDS__)"),
    readForRelevantPosts(`
      SELECT c.id, c.post_id, c.user_id, c.body, c.created_at, c.parent_comment_id,
        c.media_url, c.media_type, c.media_public_id, c.link_preview_url, u.username, u.display_name, u.avatar_url
      FROM community_post_comments c
      JOIN community_users u ON u.id = c.user_id
      WHERE c.post_id IN (__POST_IDS__)
      ORDER BY c.created_at DESC
      ${wantedPostId ? "" : "LIMIT 500"}
    `),
    readForRelevantPosts("SELECT id, user_id, repost_of FROM community_posts WHERE repost_of IN (__POST_IDS__)"),
    readForRelevantPosts("SELECT post_id, user_id, reaction FROM community_post_reactions WHERE post_id IN (__POST_IDS__)"),
    viewerId
      ? readForRelevantPosts("SELECT post_id, user_id FROM community_post_bookmarks WHERE post_id IN (__POST_IDS__) AND user_id = ?", [viewerId])
      : Promise.resolve({ results: [] }),
    readForRelevantPosts(`
      SELECT v.post_id, v.user_id, v.option_index, u.username, u.display_name, u.avatar_url
      FROM community_poll_votes v
      JOIN community_users u ON u.id = v.user_id
      WHERE v.post_id IN (__POST_IDS__)
    `),
    readForRelevantPosts("SELECT user_id, post_id FROM community_post_pins WHERE post_id IN (__POST_IDS__)"),
    readForRelevantPosts(`SELECT r.comment_id, r.user_id, r.reaction
      FROM community_comment_reactions r
      JOIN community_post_comments c ON c.id = r.comment_id
      WHERE c.post_id IN (__POST_IDS__)`),
  ]);
  comments.results.sort((left, right) => String(left.created_at).localeCompare(String(right.created_at)));
  if (!wantedPostId && comments.results.length > 500) comments.results = comments.results.slice(-500);
  const frameByUser = await equippedFrameMap(db, [
    ...rows.flatMap((row) => [row.user_id, row.original_user_id]),
    ...(comments.results || []).map((row) => row.user_id),
    ...(pollVotes.results || []).map((row) => row.user_id),
  ]);

  const likeCounts = new Map();
  const likedBy = new Set();
  for (const like of likes.results || []) {
    likeCounts.set(like.post_id, (likeCounts.get(like.post_id) || 0) + 1);
    likedBy.add(`${like.post_id}:${like.user_id}`);
  }
  const commentMap = new Map();
  const commentReactionCounts = new Map();
  const commentReactionBy = new Map();
  for (const reaction of commentReactions.results || []) {
    if (!commentReactionCounts.has(reaction.comment_id)) {
      commentReactionCounts.set(reaction.comment_id, { keur: 0, ouinouin: 0 });
    }
    if (reaction.reaction === "keur" || reaction.reaction === "ouinouin") {
      commentReactionCounts.get(reaction.comment_id)[reaction.reaction] += 1;
    }
    if (viewerId && reaction.user_id === viewerId) {
      commentReactionBy.set(reaction.comment_id, reaction.reaction);
    }
  }
  for (const comment of comments.results || []) {
    if (!commentMap.has(comment.post_id)) {
      commentMap.set(comment.post_id, []);
    }
    commentMap.get(comment.post_id).push({
      id: comment.id,
      userId: comment.user_id,
      username: comment.username,
      displayName: comment.display_name || comment.username,
      avatarUrl: comment.avatar_url || "",
      ...frameFor(frameByUser, comment.user_id),
      body: comment.body,
      createdAt: comment.created_at,
      parentId: comment.parent_comment_id || "",
      mediaUrl: comment.media_url || "",
      mediaType: comment.media_type || "",
      mediaPublicId: comment.media_public_id || "",
      linkPreviewUrl: comment.link_preview_url || "",
      reactionKeurCount: commentReactionCounts.get(comment.id)?.keur || 0,
      reactionOuinouinCount: commentReactionCounts.get(comment.id)?.ouinouin || 0,
      reaction: commentReactionBy.get(comment.id) || "",
    });
  }
  const repostCounts = new Map();
  const repostedBy = new Set();
  for (const repost of reposts.results || []) {
    repostCounts.set(repost.repost_of, (repostCounts.get(repost.repost_of) || 0) + 1);
    repostedBy.add(`${repost.repost_of}:${repost.user_id}`);
  }
  const reactionCounts = new Map();
  const reactionBy = new Map();
  for (const reaction of reactions.results || []) {
    const key = reaction.post_id;
    if (!reactionCounts.has(key)) {
      reactionCounts.set(key, { keur: 0, ouinouin: 0 });
    }
    if (reaction.reaction === "keur" || reaction.reaction === "ouinouin") {
      reactionCounts.get(key)[reaction.reaction] += 1;
    }
    if (viewerId && reaction.user_id === viewerId) {
      reactionBy.set(key, reaction.reaction);
    }
  }
  const bookmarkedBy = new Set((bookmarks.results || []).map((bookmark) => `${bookmark.post_id}:${bookmark.user_id}`));
  const pinnedByUser = new Map((pins.results || []).map((pin) => [pin.user_id, pin.post_id]));
  const pollCounts = new Map();
  const pollChoices = new Map();
  const pollVoters = new Map();
  for (const vote of pollVotes.results || []) {
    const optionIndex = Number(vote.option_index);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      continue;
    }
    if (!pollCounts.has(vote.post_id)) {
      pollCounts.set(vote.post_id, {});
    }
    pollCounts.get(vote.post_id)[optionIndex] = (pollCounts.get(vote.post_id)[optionIndex] || 0) + 1;
    if (!pollVoters.has(vote.post_id)) {
      pollVoters.set(vote.post_id, []);
    }
    pollVoters.get(vote.post_id).push({
      userId: vote.user_id,
      username: vote.username,
      displayName: vote.display_name || vote.username,
      avatarUrl: vote.avatar_url || "",
      ...frameFor(frameByUser, vote.user_id),
      optionIndex,
    });
    if (viewerId && vote.user_id === viewerId) {
      pollChoices.set(vote.post_id, optionIndex);
    }
  }
  const pollPayload = (postId, question, optionsJson) => {
    let options = [];
    try {
      options = JSON.parse(optionsJson || "[]");
    } catch {
      options = [];
    }
    if (!Array.isArray(options)) {
      options = [];
    }
    const counts = pollCounts.get(postId) || {};
    return question && options.length ? {
      question,
      options: options.map((label, index) => ({ label: String(label), count: Number(counts[index]) || 0 })),
      choice: pollChoices.has(postId) ? pollChoices.get(postId) : null,
      voters: pollVoters.get(postId) || [],
    } : null;
  };

  return linkFeedAvatars(rows.map((row) => {
    const originalMedia = storedMediaItems(row.original_media_url, row.original_media_type, row.original_media_public_id);
    const postMedia = storedMediaItems(row.media_url, row.media_type, row.media_public_id);
    const original = row.original_id ? {
      id: row.original_id,
      authorId: row.original_user_id,
      author: row.original_username,
      displayName: row.original_display_name || row.original_username,
      bio: row.original_bio || "",
      avatarUrl: row.original_avatar_url || "",
      ...frameFor(frameByUser, row.original_user_id),
      body: row.original_body || "",
      mediaUrl: row.original_media_url || "",
      mediaType: row.original_media_type || "",
      mediaPublicId: row.original_media_public_id || "",
      media: originalMedia,
      sharedTrackId: row.original_shared_track_id || "",
      createdAt: row.original_created_at,
      poll: pollPayload(row.original_id, row.original_poll_question, row.original_poll_options_json),
      linkPreviewUrl: row.original_link_preview_url || "",
      liked: Boolean(viewerId && likedBy.has(`${row.original_id}:${viewerId}`)),
      likeCount: likeCounts.get(row.original_id) || 0,
      reposted: Boolean(viewerId && repostedBy.has(`${row.original_id}:${viewerId}`)),
      repostCount: repostCounts.get(row.original_id) || 0,
      comments: commentMap.get(row.original_id) || [],
      reactionKeurCount: reactionCounts.get(row.original_id)?.keur || 0,
      reactionOuinouinCount: reactionCounts.get(row.original_id)?.ouinouin || 0,
      reaction: reactionBy.get(row.original_id) || "",
      bookmarked: Boolean(viewerId && bookmarkedBy.has(`${row.original_id}:${viewerId}`)),
      pinned: pinnedByUser.get(row.original_user_id) === row.original_id,
    } : null;
    return {
      id: row.id,
      authorId: row.user_id,
      author: row.username,
      displayName: row.display_name || row.username,
      bio: row.bio || "",
      avatarUrl: row.avatar_url || "",
      ...frameFor(frameByUser, row.user_id),
      body: row.body || "",
      mediaUrl: row.media_url || "",
      mediaType: row.media_type || "",
      mediaPublicId: row.media_public_id || "",
      media: postMedia,
      sharedTrackId: row.shared_track_id || "",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      poll: pollPayload(row.id, row.poll_question, row.poll_options_json),
      linkPreviewUrl: row.link_preview_url || "",
      isRepost: Boolean(row.repost_of),
      original,
      liked: Boolean(viewerId && likedBy.has(`${row.id}:${viewerId}`)),
      likeCount: likeCounts.get(row.id) || 0,
      reposted: Boolean(viewerId && repostedBy.has(`${row.id}:${viewerId}`)),
      repostCount: repostCounts.get(row.id) || 0,
      comments: commentMap.get(row.id) || [],
      reactionKeurCount: reactionCounts.get(row.id)?.keur || 0,
      reactionOuinouinCount: reactionCounts.get(row.id)?.ouinouin || 0,
      reaction: reactionBy.get(row.id) || "",
      bookmarked: Boolean(viewerId && bookmarkedBy.has(`${row.id}:${viewerId}`)),
      pinned: pinnedByUser.get(row.user_id) === row.id,
    };
  }));
}

async function notificationRows(db, userId) {
  const result = await db.prepare(`
    SELECT n.id, n.type, n.post_id, n.comment_id, n.actor_user_id, n.created_at, n.read_at,
      u.username AS actor_username, u.display_name AS actor_display_name, u.avatar_url AS actor_avatar_url,
      p.body AS post_body, c.body AS comment_body, c.post_id AS comment_post_id
    FROM community_notifications n
    JOIN community_users u ON u.id = n.actor_user_id
    LEFT JOIN community_posts p ON p.id = n.post_id
    LEFT JOIN community_post_comments c ON c.id = n.comment_id
    WHERE n.recipient_user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 80
  `).bind(userId).all();
  const unread = await db.prepare(
    "SELECT COUNT(*) AS count FROM community_notifications WHERE recipient_user_id = ? AND read_at IS NULL"
  ).bind(userId).first();
  const frameByUser = await equippedFrameMap(db, (result.results || []).map((row) => row.actor_user_id));
  return {
    notifications: (result.results || []).map((row) => ({
      id: row.id,
      type: row.type,
      postId: row.post_id || row.comment_post_id || "",
      commentId: row.comment_id || "",
      createdAt: row.created_at,
      readAt: row.read_at || "",
      actorUsername: row.actor_username,
      actorDisplayName: row.actor_display_name || row.actor_username,
      actorAvatarUrl: linkedAvatarUrl(row.actor_avatar_url, row.actor_user_id),
      ...frameFor(frameByUser, row.actor_user_id),
      postBody: row.post_body || "",
      preview: row.comment_body || "",
    })),
    unreadCount: Number(unread?.count) || 0,
  };
}

async function createNotification(db, env, { recipientId, actorId, type, postId = "", commentId = "", preview = "" }) {
  if (!recipientId || !actorId || recipientId === actorId) {
    return;
  }
  const actor = await db.prepare("SELECT username, avatar_url FROM community_users WHERE id = ?")
    .bind(actorId)
    .first();
  const actorName = actor?.username || "Quelqu’un";
  const previewText = String(preview || "").trim().replace(/\s+/g, " ").slice(0, 120);
  const previewSuffix = previewText ? ` : \"${previewText}${previewText.length >= 120 ? "…" : ""}\"` : "";
  const createdAt = new Date().toISOString();
  await db.prepare(`
    INSERT INTO community_notifications
      (id, recipient_user_id, actor_user_id, type, post_id, comment_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(crypto.randomUUID(), recipientId, actorId, type, postId || null, commentId || null, createdAt).run();
  const notificationTarget = new URLSearchParams();
  if (postId) notificationTarget.set("post", postId);
  if (commentId) notificationTarget.set("comment", commentId);
  await sendPushToUser(db, env, recipientId, {
    title: "Immigré Social",
    body: type === "like" ? `@${actorName} a aimé ton post.` : type === "repost" ? `@${actorName} a repartagé ton post.` : type === "quote" ? `@${actorName} a cité ton post${previewSuffix}.` : type === "comment-reply" ? `@${actorName} a répondu à ton commentaire${previewSuffix}.` : type === "comment" ? `@${actorName} a répondu à ton post${previewSuffix}.` : type === "reaction-keur" ? `@${actorName} a réagi keur keur à ton post.` : type === "reaction-ouinouin" ? `@${actorName} a réagi ouin ouin à ton post.` : type === "comment-reaction-keur" ? `@${actorName} a réagi keur keur à ton commentaire.` : type === "comment-reaction-ouinouin" ? `@${actorName} a réagi ouin ouin à ton commentaire.` : `@${actorName} t’a mentionné dans un post ou un commentaire.`,
    url: `/social-app/${notificationTarget.size ? `?${notificationTarget.toString()}` : ""}`,
    tag: `social-${type}-${postId || commentId || createdAt}`,
    image: linkedAvatarUrl(actor?.avatar_url, actorId),
    ...(postId && ["comment", "comment-reply", "mention", "quote"].includes(type) ? { actions: "reply", postId, commentId } : {}),
  });
}

function mentionedUsernames(text) {
  const mentions = new Set();
  for (const match of String(text || "").matchAll(/(?:^|\s)@([\p{L}\p{N}_.-]{3,24})/gu)) {
    mentions.add(match[1]);
  }
  return [...mentions].slice(0, 12);
}

async function notifyMentionedUsers(db, env, { text, actorId, postId = "", commentId = "" }) {
  for (const username of mentionedUsernames(text)) {
    const member = await db.prepare("SELECT id FROM community_users WHERE LOWER(username) = LOWER(?)")
      .bind(username)
      .first();
    if (member) {
      await createNotification(db, env, { recipientId: member.id, actorId, type: "mention", postId, commentId });
    }
  }
}

export async function onRequestGet({ request, env, waitUntil }) {
  const databaseError = requireDatabase(env);
  if (databaseError) {
    return databaseError;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.searchParams.get("view") === "avatar") return inlineAvatarResponse(env, requestUrl);
  if (requestUrl.searchParams.get("view") === "banner") return inlineAvatarResponse(env, requestUrl, "banner_url");
  if (requestUrl.searchParams.get("view") === "track-moments") return trackMomentsResponse(env, requestUrl);
  if (requestUrl.searchParams.get("view") === "kapsules") return kapsulesResponse(env, requestUrl, waitUntil);

  await ensureUserActivitySchema(env.IMMIGRE_DB);
  await ensureSocialEnhancementSchema(env.IMMIGRE_DB);
  await ensureListeningEventSchema(env.IMMIGRE_DB);

  const view = new URL(request.url).searchParams.get("view") || "playlists";
  const user = await currentUser(request, env);
  if (user) await touchUserSeen(env.IMMIGRE_DB, user.id);
  if (view === "session") {
    const sessionUser = user ? await attachKafProfile(env.IMMIGRE_DB, user) : null;
    return json({ authenticated: Boolean(user), user: userPayload(sessionUser) });
  }

  if (view === "push-config") {
    let subscribed = false;
    let nativeSubscribed = false;
    if (user) {
      try {
        await ensurePushSchema(env.IMMIGRE_DB);
        const endpoint = String(new URL(request.url).searchParams.get("endpoint") || "").trim().slice(0, 2048);
        const fcmToken = String(new URL(request.url).searchParams.get("fcmToken") || "").trim().slice(0, 4096);
        subscribed = endpoint
          ? Boolean(await env.IMMIGRE_DB.prepare("SELECT id FROM community_push_subscriptions WHERE user_id = ? AND endpoint = ? LIMIT 1").bind(user.id, endpoint).first())
          : false;
        nativeSubscribed = fcmToken
          ? Boolean(await env.IMMIGRE_DB.prepare("SELECT id FROM community_fcm_tokens WHERE user_id = ? AND token = ? LIMIT 1").bind(user.id, fcmToken).first())
          : false;
      } catch (error) {
        if (!/community_(?:push_subscriptions|fcm_tokens)|no such table/i.test(String(error?.message || error))) throw error;
      }
    }
    return json({
      configured: pushConfigured(env),
      publicKey: pushPublicKey(env),
      subscribed,
      nativeConfigured: fcmConfigured(env),
      nativeSubscribed,
    });
  }

  if (view === "mine") {
    return user ? json({ user: userPayload(user), playlists: await playlistRows(env.IMMIGRE_DB, user.id, user.id) }) : json({ error: "Authentication required" }, 401);
  }

  if (view === "profile") {
    const profileParams = new URL(request.url).searchParams;
    const profileId = profileParams.get("userId") || "";
    const profileUsername = String(profileParams.get("username") || "").trim().slice(0, 24);
    const profileLookup = profileId || profileUsername;
    const profileWhere = profileId ? "id = ?" : "LOWER(username) = LOWER(?)";
    let profile;
    try {
      await ensureProfileShowcaseSchema(env.IMMIGRE_DB);
      profile = await env.IMMIGRE_DB.prepare(`SELECT id, username, display_name, bio, avatar_url, created_at, last_seen_at, activity_consent, community_status, community_status_expires_at, profile_track_id, ${bannerFingerprintSql()} FROM community_users WHERE ${profileWhere}`)
        .bind(profileLookup)
        .first();
    } catch (error) {
      // The showcase is optional: without its columns the profile loads exactly as before.
      console.error("Profile showcase unavailable", String(error?.message || error));
      profile = undefined;
    }
    if (profile === undefined) try {
      profile = await env.IMMIGRE_DB.prepare(`SELECT id, username, display_name, bio, avatar_url, created_at, last_seen_at, activity_consent, community_status, community_status_expires_at FROM community_users WHERE ${profileWhere}`)
        .bind(profileLookup)
        .first();
    } catch (error) {
      if (!/display_name|no such column/i.test(String(error?.message || error))) {
        throw error;
      }
      profile = await env.IMMIGRE_DB.prepare(`SELECT id, username, created_at, last_seen_at, activity_consent FROM community_users WHERE ${profileWhere}`)
        .bind(profileLookup)
        .first();
    }
    if (!profile) {
      return json({ error: "Profil introuvable." }, 404);
    }
    profile = await attachKafProfile(env.IMMIGRE_DB, profile);
    const posts = (await socialFeed(env.IMMIGRE_DB, user?.id, "", profile.id, profileParams.get("before") || ""))
      .filter((post) => post.authorId === profile.id)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.createdAt) - new Date(a.createdAt));
    const oldest = [...posts].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0];
    return json({ profile: userPayload(profile, user?.id), playlists: await playlistRows(env.IMMIGRE_DB, profile.id, user?.id), posts, nextCursor: posts.length === 80 ? `${oldest.createdAt}|${oldest.id}` : null });
  }

  if (view === "members") {
    if (!user) return json({ error: "Authentication required" }, 401);
    const search = String(new URL(request.url).searchParams.get("search") || "").trim().slice(0, 24);
    const prefix = `${search}%`;
    const result = await env.IMMIGRE_DB.prepare(`
      SELECT id, username, display_name, avatar_url
      FROM community_users
      WHERE username LIKE ? COLLATE NOCASE
         OR COALESCE(display_name, '') LIKE ? COLLATE NOCASE
      ORDER BY username COLLATE NOCASE ASC
      LIMIT 8
    `).bind(prefix, prefix).all();
    const frameByUser = await equippedFrameMap(env.IMMIGRE_DB, (result.results || []).map((member) => member.id));
    return json({ members: (result.results || []).map((member) => ({
      id: member.id,
      username: member.username,
      displayName: member.display_name || member.username,
      avatarUrl: linkedAvatarUrl(member.avatar_url, member.id),
      ...frameFor(frameByUser, member.id),
    })) });
  }

  if (view === "typing-status") {
    const postId = String(new URL(request.url).searchParams.get("postId") || "").trim().slice(0, 100);
    if (!postId) return json({ users: [] });
    await ensureCommentReactionSchema(env.IMMIGRE_DB);
    const now = new Date().toISOString();
    await env.IMMIGRE_DB.prepare("DELETE FROM community_social_typing WHERE expires_at <= ?").bind(now).run();
    const result = await env.IMMIGRE_DB.prepare(`SELECT u.username, COALESCE(u.display_name, u.username) AS display_name
      FROM community_social_typing t JOIN community_users u ON u.id = t.user_id
      WHERE t.post_id = ? AND t.expires_at > ? AND t.user_id != ? ORDER BY t.expires_at DESC LIMIT 3`)
      .bind(postId, now, user?.id || "").all();
    return json({ users: (result.results || []).map((entry) => ({ username: entry.username, displayName: entry.display_name })) });
  }

  if (view === "personal-recap") {
    if (!user) return json({ error: "Authentication required" }, 401);
    const weekSince = kafWeekStart();
    const [personal, missions] = await Promise.all([
      env.IMMIGRE_DB.prepare(`SELECT
        (SELECT COUNT(*) FROM community_posts WHERE user_id = ? AND repost_of IS NULL AND created_at >= ?) AS posts_week,
        (SELECT COUNT(*) FROM community_post_comments WHERE user_id = ? AND created_at >= ?) AS comments_week,
        (SELECT COUNT(*) FROM community_listening_events WHERE user_id = ? AND verified = 1 AND played_at >= ?) AS listens_week,
        (SELECT COUNT(*) FROM community_kafmillion_runs WHERE user_id = ? AND created_at >= ?) AS games_week,
        (SELECT COALESCE(MAX(correct_answers), 0) FROM community_kafmillion_runs WHERE user_id = ? AND created_at >= ?) AS best_kafmillion,
        (SELECT COALESCE(MAX(best_score), 0) FROM community_blindtest_scores WHERE user_id = ? AND updated_at >= ?) AS best_blindtest`)
        .bind(
          user.id, weekSince,
          user.id, weekSince,
          user.id, weekSince,
          user.id, weekSince,
          user.id, weekSince,
          user.id, weekSince,
        ).first(),
      dailyMissionsForUser(env.IMMIGRE_DB, user.id),
    ]);
    return json({ personalRecap: {
      posts: Number(personal?.posts_week || 0),
      comments: Number(personal?.comments_week || 0),
      listens: Number(personal?.listens_week || 0),
      games: Number(personal?.games_week || 0),
      bestKafmillion: Number(personal?.best_kafmillion || 0),
      bestBlindtest: Number(personal?.best_blindtest || 0),
      missions,
      weekStartedAt: weekSince,
    } });
  }

  if (view === "recent-activity") {
    const kommuCenterEnabled = true;
    const read = async (query, ...bindings) => {
      try { return (await env.IMMIGRE_DB.prepare(query).bind(...bindings).all()).results || []; }
      catch (error) { if (/no such table|no such column/i.test(String(error?.message || error))) return []; throw error; }
    };
    const serverTime = new Date().toISOString();
    const onlineSince = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const activitySince = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const popularSince = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const [posts, comments, playlists, listens, blindtests, kafmillionRuns, onlineMembers, postCountRows, commentCountRows, listenCountRows, popularPosts, justeRuns, almarjRuns] = await Promise.all([
      read(`SELECT p.id, p.created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_posts p JOIN community_users u ON u.id=p.user_id WHERE p.repost_of IS NULL ORDER BY p.created_at DESC LIMIT 10`),
      read(`SELECT c.id, c.post_id, c.created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_post_comments c JOIN community_users u ON u.id=c.user_id ORDER BY c.created_at DESC LIMIT 12`),
      read(`SELECT p.id, p.name, p.created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_playlists p JOIN community_users u ON u.id=p.owner_id ORDER BY p.created_at DESC LIMIT 6`),
      read(`SELECT l.id, l.track_id, l.track_id AS trackId, l.track_title AS trackTitle, l.listen_source AS source, l.played_at AS created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_listening_events l JOIN community_users u ON u.id=l.user_id WHERE l.verified = 1 AND (u.activity_consent = 1 OR u.id = ?) ORDER BY l.played_at DESC LIMIT 16`, user?.id || ""),
      read(`SELECT s.best_score, s.updated_at AS created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_blindtest_scores s JOIN community_users u ON u.id=s.user_id ORDER BY s.updated_at DESC LIMIT 8`),
      read(`SELECT r.run_id AS id, r.correct_answers, r.gain, r.outcome, r.created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_kafmillion_runs r JOIN community_users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 8`),
      read(`SELECT id, username, COALESCE(display_name,username) AS display_name, avatar_url, last_seen_at
        FROM community_users WHERE activity_consent = 1 AND last_seen_at >= ? ORDER BY last_seen_at DESC LIMIT 20`, onlineSince),
      read(`SELECT COUNT(*) AS count FROM community_posts WHERE created_at >= ?`, activitySince),
      read(`SELECT COUNT(*) AS count FROM community_post_comments WHERE created_at >= ?`, activitySince),
      read(`SELECT COUNT(*) AS count FROM community_listening_events l JOIN community_users u ON u.id=l.user_id WHERE l.verified = 1 AND (u.activity_consent = 1 OR u.id = ?) AND l.played_at >= ?`, user?.id || "", activitySince),
      read(`SELECT p.id, p.body, p.created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url,
          (SELECT COUNT(*) FROM community_post_likes l WHERE l.post_id = p.id) AS like_count,
          (SELECT COUNT(*) FROM community_post_comments c WHERE c.post_id = p.id) AS comment_count,
          (SELECT COUNT(*) FROM community_post_reactions r WHERE r.post_id = p.id) AS reaction_count
        FROM community_posts p JOIN community_users u ON u.id=p.user_id
        WHERE p.repost_of IS NULL AND p.created_at >= ?
        ORDER BY ((like_count * 2) + (comment_count * 2) + reaction_count) DESC, p.created_at DESC LIMIT 3`, popularSince),
      // Juste Kafpoint et Al Marj Target : chaque partie terminée (le score est vérifié par le serveur).
      read(`SELECT r.id, r.score, r.settled_at AS created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_justekaf_runs r JOIN community_users u ON u.id=r.user_id WHERE r.status = 'settled' AND r.settled_at IS NOT NULL ORDER BY r.settled_at DESC LIMIT 8`),
      read(`SELECT r.id, r.score, r.mode, r.settled_at AS created_at, u.id AS user_id, u.username, COALESCE(u.display_name,u.username) AS display_name, u.avatar_url
        FROM community_almarj_runs r JOIN community_users u ON u.id=r.user_id WHERE r.status = 'settled' AND r.settled_at IS NOT NULL ORDER BY r.settled_at DESC LIMIT 8`),
    ]);
    const frameByUser = await equippedFrameMap(env.IMMIGRE_DB, [
      ...posts, ...comments, ...playlists, ...listens, ...blindtests, ...kafmillionRuns, ...justeRuns, ...almarjRuns, ...onlineMembers, ...popularPosts,
    ].map((entry) => entry.user_id));
    // The raw inline avatar never leaves the server: avatarUrl links to it (see linkedAvatarUrl).
    const decorate = (rows, type) => rows.map(({ avatar_url: avatar, ...entry }) => ({ ...entry, avatar_url: undefined, type, userId: entry.user_id, displayName: entry.display_name, avatarUrl: linkedAvatarUrl(avatar, entry.user_id), ...frameFor(frameByUser, entry.user_id), createdAt: entry.created_at }));
    return json({
      serverTime,
      kommuCenterEnabled,
      summary: kommuCenterEnabled ? {
        online: onlineMembers.length,
        posts24h: Number(postCountRows[0]?.count || 0),
        comments24h: Number(commentCountRows[0]?.count || 0),
        listens24h: Number(listenCountRows[0]?.count || 0),
      } : undefined,
      onlineMembers: onlineMembers.map((member) => ({ id: member.id, username: member.username, displayName: member.display_name, avatarUrl: linkedAvatarUrl(member.avatar_url, member.id), ...frameFor(frameByUser, member.id), lastSeenAt: member.last_seen_at })),
      popularPosts: kommuCenterEnabled ? decorate(popularPosts, "popular").map((entry) => ({
        ...entry,
        body: entry.body || "Un nouveau tweet fait parler la kommu.",
        likeCount: Number(entry.like_count || 0),
        commentCount: Number(entry.comment_count || 0),
        reactionCount: Number(entry.reaction_count || 0),
      })) : undefined,
      activity: [...decorate(posts, "post"), ...(kommuCenterEnabled ? decorate(comments, "comment") : []), ...decorate(playlists, "playlist"), ...decorate(listens, "listen"), ...decorate(blindtests, "blindtest"), ...decorate(kafmillionRuns, "kafmillion"), ...decorate(justeRuns, "justekaf"), ...decorate(almarjRuns, "almarj")].sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 48),
    });
  }

  if (view === "community-dashboard") {
    if (!user) return json({ error: "Authentication required" }, 401);
    const members = await env.IMMIGRE_DB.prepare(`
      SELECT id, username, display_name, avatar_url, created_at, last_seen_at, activity_consent, community_status, community_status_expires_at
      FROM community_users
      ORDER BY CASE WHEN last_seen_at IS NULL THEN 1 ELSE 0 END, last_seen_at DESC, username COLLATE NOCASE ASC
    `).all();
    const frameByUser = await equippedFrameMap(env.IMMIGRE_DB, (members.results || []).map((member) => member.id));
    return json({ members: (members.results || []).map((member) => ({
      id: member.id,
      username: member.username,
      displayName: member.display_name || member.username,
      avatarUrl: linkedAvatarUrl(member.avatar_url, member.id),
      ...frameFor(frameByUser, member.id),
      createdAt: member.created_at,
      lastSeenAt: member.id === user?.id || Number(member.activity_consent) === 1 ? member.last_seen_at || "" : "",
      status: member.community_status_expires_at > new Date().toISOString() ? member.community_status || "" : "",
    })) });
  }

  // « Ton Wrap Immigré Prod » : l'année du membre (voir _wrap.js).
  if (view === "year-wrap") {
    if (!user) return json({ error: "Konnecte-toi pour voir ton Wrap." }, 401);
    const limited = await rateLimit(request, env, { scope: "year-wrap", limit: 20, windowSeconds: 600 });
    if (limited) return limited;
    const requested = Number(new URL(request.url).searchParams.get("year"));
    const thisYear = new Date().getUTCFullYear();
    const year = Number.isInteger(requested) && requested >= 2024 && requested <= thisYear ? requested : thisYear;
    const catalog = await getTrackCatalog(env).catch(() => null);
    return json(await yearWrap(env.IMMIGRE_DB, user, { year, catalog: catalog?.tracks || [] }));
  }

  // Le film de la guerre des teams (voir _vote-war.js).
  if (view === "vote-war") {
    if (!user) return json({ error: "Konnecte-toi pour voir la guerre des teams." }, 401);
    if (!canSeeVoteWar(user)) return json({ error: "Le film n'est pas encore sorti." }, 403);
    const limited = await rateLimit(request, env, { scope: "vote-war", limit: 30, windowSeconds: 600 });
    if (limited) return limited;
    return json({ ...(await voteWar(env.IMMIGRE_DB, user.id, { avatarColumns: avatarSqlColumns, avatarFrom: avatarFromColumns })), preview: !VOTE_WAR.released });
  }

  if (view === "wrapped") {
    if (!user) {
      return json({ error: "Authentication required" }, 401);
    }
    try {
      const result = await env.IMMIGRE_DB.prepare(
        "SELECT track_id, played_at FROM community_listening_events WHERE user_id = ? ORDER BY played_at DESC LIMIT 500"
      ).bind(user.id).all();
      return json({
        events: (result.results || [])
          .map((event) => ({ id: event.track_id, at: Date.parse(event.played_at) }))
          .filter((event) => Number.isFinite(event.at)),
      });
    } catch (error) {
      if (/community_listening_events|no such table/i.test(String(error?.message || error))) {
        return json({ events: [], setupRequired: true });
      }
      throw error;
    }
  }

  if (view === "social-feed") {
    try {
      return json({ posts: await socialFeed(env.IMMIGRE_DB, user?.id), user: userPayload(user) });
    } catch (error) {
      if (/community_posts|community_post_|community_notifications|poll_question|parent_comment_id|no such column|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (view === "social-post") {
    const socialPostParams = new URL(request.url).searchParams;
    let postId = String(socialPostParams.get("postId") || "").trim().slice(0, 100);
    const commentId = String(socialPostParams.get("commentId") || "").trim().slice(0, 100);
    if (!postId && commentId) {
      const comment = await env.IMMIGRE_DB.prepare("SELECT post_id FROM community_post_comments WHERE id = ? LIMIT 1")
        .bind(commentId)
        .first();
      postId = String(comment?.post_id || "").trim().slice(0, 100);
    }
    if (!postId) return json({ error: "Publication invalide." }, 400);
    try {
      const posts = await socialFeed(env.IMMIGRE_DB, user?.id, postId);
      return json({ post: posts[0] || null, user: userPayload(user) });
    } catch (error) {
      if (/community_posts|community_post_|poll_question|parent_comment_id|no such column|no such table/i.test(String(error?.message || error))) {
        return json({ error: "La publication est momentanément indisponible." }, 503);
      }
      throw error;
    }
  }

  if (view === "notifications") {
    if (!user) {
      return json({ error: "Konnection requise." }, 401);
    }
    try {
      return json(await notificationRows(env.IMMIGRE_DB, user.id));
    } catch (error) {
      if (/community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les notifications D1 ne sont pas encore configurées. Exécute community-notifications.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (view === "daily-votes") {
    try {
      const day = dailyVoteDay();
      await normalizeDailyVoteDay(env.IMMIGRE_DB, day);
      return json(await dailyVotePayload(env.IMMIGRE_DB, day, user));
    } catch (error) {
      if (/community_daily_votes|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le vote quotidien D1 n'est pas encore configuré.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  return json({ playlists: await playlistRows(env.IMMIGRE_DB, null, user?.id), user: userPayload(user) });
}

export async function onRequestPost({ request, env }) {
  const databaseError = requireDatabase(env);
  if (databaseError) {
    return databaseError;
  }

  await ensureUserActivitySchema(env.IMMIGRE_DB);
  await ensureSocialEnhancementSchema(env.IMMIGRE_DB);

  const originError = sameOriginError(request);
  if (originError) return originError;

  const body = await readLimitedJson(request, 1100000);
  const action = String(body.action || "");
  const db = env.IMMIGRE_DB;

  const generalLimit = await rateLimit(request, env, { scope: "community-write", limit: 120, windowSeconds: 60 });
  if (generalLimit) return generalLimit;

  if (action === "register") {
    const limited = await rateLimit(request, env, { scope: "community-register", limit: 5, windowSeconds: 3600 });
    if (limited) return limited;
    const username = normalizePseudo(body.username);
    const password = String(body.password || "");
    if (!isValidPseudo(username)) {
      return json({ error: "Le pseudo doit contenir 3 à 24 karactères, sans espace." }, 400);
    }
    if (!isValidPassword(password)) {
      return json({ error: "Le mot de passe doit contenir au moins 10 caractères." }, 400);
    }
    const id = crypto.randomUUID();
    try {
      await db.prepare("INSERT INTO community_users (id, username, username_key, password_hash, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, username, pseudoKey(username), await hashPassword(password), new Date().toISOString())
        .run();
    } catch (error) {
      const message = String(error?.message || error || "");
      console.error("Community account creation failed", message);
      if (/unique|constraint/i.test(message)) {
        return json({ error: "Ce pseudo est déjà utilisé." }, 409);
      }
      return json({ error: "La kréation du kompte est momentanément indisponible." }, 500);
    }
    const token = await createSession(db, id);
    return json({ ok: true, user: { id, username } }, 201, { "Set-Cookie": sessionCookie(token) });
  }

  if (action === "login") {
    const limited = await rateLimit(request, env, { scope: "community-login", limit: 10, windowSeconds: 600 });
    if (limited) return limited;
    const username = normalizePseudo(body.username);
    const accountLimited = await rateLimit(request, env, { scope: "community-login-account", limit: 10, windowSeconds: 600, subject: pseudoKey(username) || "invalid" });
    if (accountLimited) return accountLimited;
    const password = String(body.password || "");
    const user = await db.prepare("SELECT id, username, password_hash FROM community_users WHERE username_key = ?")
      .bind(pseudoKey(username))
      .first();
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return json({ error: "Pseudo ou mot de passe incorrect." }, 401);
    }
    const token = await createSession(db, user.id);
    return json({ ok: true, user: { id: user.id, username: user.username } }, 200, { "Set-Cookie": sessionCookie(token) });
  }

  if (action === "logout") {
    const token = readCookie(request, SESSION_COOKIE);
    if (token) {
      await db.prepare("DELETE FROM community_sessions WHERE token_hash = ?").bind(await digest(token)).run();
    }
    return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
  }

  if (action === "reset-password") {
    const limited = await rateLimit(request, env, { scope: "community-admin", limit: 8, windowSeconds: 900 });
    if (limited) return limited;
    if (!(await adminRequestIdentity(request, env, body.adminUsername, body.adminPassword))) {
      return json({ error: "Accès admin refusé." }, 401);
    }
    const username = normalizePseudo(body.username);
    const password = String(body.password || "");
    if (!isValidPassword(password)) {
      return json({ error: "Le nouveau mot de passe doit contenir au moins 10 caractères." }, 400);
    }
    const user = await db.prepare("SELECT id FROM community_users WHERE username_key = ?").bind(pseudoKey(username)).first();
    if (!user) {
      return json({ error: "Utilisateur introuvable." }, 404);
    }
    await db.prepare("UPDATE community_users SET password_hash = ? WHERE id = ?").bind(await hashPassword(password), user.id).run();
    await db.prepare("DELETE FROM community_sessions WHERE user_id = ?").bind(user.id).run();
    return json({ ok: true });
  }

  if (action === "admin-list-playlists") {
    const limited = await rateLimit(request, env, { scope: "community-admin", limit: 8, windowSeconds: 900 });
    if (limited) return limited;
    if (!(await adminRequestIdentity(request, env, body.adminUsername, body.adminPassword))) {
      return json({ error: "Accès admin refusé." }, 401);
    }
    return json({ playlists: await playlistRows(db) });
  }

  if (action === "admin-set-featured") {
    const limited = await rateLimit(request, env, { scope: "community-admin", limit: 8, windowSeconds: 900 });
    if (limited) return limited;
    if (!(await adminRequestIdentity(request, env, body.adminUsername, body.adminPassword))) {
      return json({ error: "Accès admin refusé." }, 401);
    }
    const playlistId = String(body.playlistId || "");
    const featured = body.featured ? 1 : 0;
    try {
      await db.prepare("UPDATE community_playlists SET featured = ? WHERE id = ?").bind(featured, playlistId).run();
    } catch (error) {
      if (/featured|no such column/i.test(String(error?.message || error))) {
        return json({ error: "La colonne des playlists mises en avant D1 n’est pas encore activée." }, 503);
      }
      throw error;
    }
    return json({ ok: true, playlists: await playlistRows(db) });
  }

  if (action === "admin-reset-blindtest") {
    const limited = await rateLimit(request, env, { scope: "community-admin", limit: 8, windowSeconds: 900 });
    if (limited) return limited;
    if (!(await adminRequestIdentity(request, env, body.adminUsername, body.adminPassword))) {
      return json({ error: "Accès admin refusé." }, 401);
    }
    await db.prepare("DELETE FROM community_blindtest_scores").run();
    return json({ ok: true, scores: [] });
  }

  if (action === "admin-reset-kafmillion") {
    const limited = await rateLimit(request, env, { scope: "community-admin", limit: 3, windowSeconds: 900 });
    if (limited) return limited;
    if (!(await adminRequestIdentity(request, env, body.adminUsername, body.adminPassword))) {
      return json({ error: "Accès admin refusé." }, 401);
    }
    return json({ ok: true, reset: await resetKafmillionLeaderboard(db) });
  }

  const user = await currentUser(request, env);
  if (!user) {
    return json({ error: "Konnection requise." }, 401);
  }
  await touchUserSeen(db, user.id);
  const userLimit = await rateLimit(request, env, { scope: "community-user-write", limit: 90, windowSeconds: 60, subject: user.id });
  if (userLimit) return userLimit;
  // Members muted from the admin console cannot publish for a while (posts, replies, Kapsules, Kafmoments).
  if (["create-post", "add-comment", "add-kapsule", "add-track-moment"].includes(action)) {
    const muted = await db.prepare("SELECT muted_until FROM community_users WHERE id = ?").bind(user.id).first().catch(() => null);
    if (muted?.muted_until && new Date(muted.muted_until) > new Date()) {
      const until = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(muted.muted_until));
      return json({ error: `Ton compte ne peut pas publier pour le moment (jusqu'au ${until}).` }, 403);
    }
  }

  if (action === "add-track-moment" || action === "delete-track-moment") {
    await ensureTrackMomentSchema(db);
    const trackId = normalizeTrackId(body.trackId);
    if (!trackId) return json({ error: "Titre invalide." }, 400);
    if (action === "add-track-moment") {
      const limited = await rateLimit(request, env, { scope: "track-moment", limit: 12, windowSeconds: 60, subject: user.id });
      if (limited) return limited;
      const kind = String(body.kind || "");
      const positionMs = Math.round(Number(body.positionMs));
      const momentBody = kind === "text" ? String(body.body || "").trim().replace(/\s+/g, " ").slice(0, 60) : "";
      if (!TRACK_MOMENT_KINDS.has(kind)) return json({ error: "Réaction inconnue." }, 400);
      if (!Number.isFinite(positionMs) || positionMs < 0 || positionMs > LISTEN_MAX_DURATION_SECONDS * 1000) return json({ error: "Moment invalide." }, 400);
      if (kind === "text" && !momentBody) return json({ error: "Écris un petit mot." }, 400);
      const mine = await db.prepare("SELECT COUNT(*) AS total FROM community_track_moments WHERE user_id = ? AND track_id = ?").bind(user.id, trackId).first();
      if (Number(mine?.total || 0) >= 30) return json({ error: "Tu as déjà laissé beaucoup de Kafmoments sur ce titre." }, 429);
      await db.prepare("INSERT INTO community_track_moments (id, track_id, user_id, position_ms, kind, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), trackId, user.id, positionMs, kind, momentBody, new Date().toISOString())
        .run();
    } else {
      const momentId = String(body.momentId || "").slice(0, 100);
      const admin = (await adminMemberState(request, env)).authorized;
      const result = admin
        ? await db.prepare("DELETE FROM community_track_moments WHERE id = ? AND track_id = ?").bind(momentId, trackId).run()
        : await db.prepare("DELETE FROM community_track_moments WHERE id = ? AND track_id = ? AND user_id = ?").bind(momentId, trackId, user.id).run();
      if (!result.meta?.changes) return json({ error: "Kafmoment introuvable ou non autorisé." }, 404);
    }
    await globalThis.caches?.default?.delete(trackMomentCacheKey(new URL(request.url), trackId)).catch(() => {});
    return json({ ok: true, moments: await trackMomentRows(db, trackId) });
  }

  // A member watched Kapsules: remembered once per Kapsule (never for the author's own).
  if (action === "view-kapsules") {
    await ensureKapsuleSchema(db);
    const ids = [...new Set((Array.isArray(body.kapsuleIds) ? body.kapsuleIds : []).map((id) => String(id || "").slice(0, 100)).filter(Boolean))].slice(0, 20);
    if (!ids.length) return json({ ok: true });
    const limited = await rateLimit(request, env, { scope: "kapsule-view", limit: 60, windowSeconds: 60, subject: user.id });
    if (limited) return limited;
    const now = new Date().toISOString();
    const statements = ids.map((id) => db.prepare("INSERT OR IGNORE INTO community_kapsule_views (kapsule_id, user_id, viewed_at) SELECT id, ?, ? FROM community_kapsules WHERE id = ? AND user_id <> ? AND expires_at > ?").bind(user.id, now, id, user.id, now));
    if (db.batch) await db.batch(statements); else for (const statement of statements) await statement.run();
    return json({ ok: true });
  }

  // KEUR on a Kapsule (or taking it back). Never on one's own.
  if (action === "like-kapsule") {
    await ensureKapsuleSchema(db);
    const kapsuleId = String(body.kapsuleId || "").slice(0, 100);
    const liked = body.liked === false ? 0 : 1;
    const limited = await rateLimit(request, env, { scope: "kapsule-like", limit: 60, windowSeconds: 60, subject: user.id });
    if (limited) return limited;
    const now = new Date().toISOString();
    const kapsule = await db.prepare("SELECT user_id FROM community_kapsules WHERE id = ? AND expires_at > ?").bind(kapsuleId, now).first();
    if (!kapsule) return json({ error: "Kapsule introuvable." }, 404);
    if (String(kapsule.user_id) === String(user.id)) return json({ error: "Pas de KEUR sur ta propre Kapsule." }, 400);
    await db.prepare(`
      INSERT INTO community_kapsule_views (kapsule_id, user_id, viewed_at, liked) VALUES (?, ?, ?, ?)
      ON CONFLICT(kapsule_id, user_id) DO UPDATE SET liked = excluded.liked
    `).bind(kapsuleId, user.id, now, liked).run();
    return json({ ok: true, liked: Boolean(liked) });
  }

  // The author (or an admin) sees who watched a Kapsule.
  if (action === "kapsule-viewers") {
    await ensureKapsuleSchema(db);
    const kapsuleId = String(body.kapsuleId || "").slice(0, 100);
    const kapsule = await db.prepare("SELECT user_id FROM community_kapsules WHERE id = ?").bind(kapsuleId).first();
    if (!kapsule) return json({ error: "Kapsule introuvable." }, 404);
    if (String(kapsule.user_id) !== String(user.id) && !(await adminMemberState(request, env)).authorized) return json({ error: "Seul l'auteur voit qui a regardé sa Kapsule." }, 403);
    const rows = (await db.prepare(`
      SELECT v.viewed_at, v.liked, u.id AS user_id, u.username, u.display_name, ${avatarSqlColumns("u")}
      FROM community_kapsule_views v
      JOIN community_users u ON u.id = v.user_id
      WHERE v.kapsule_id = ?
      ORDER BY v.liked DESC, v.viewed_at DESC
      LIMIT 200
    `).bind(kapsuleId).all()).results || [];
    return json({ viewers: rows.map((row) => ({ userId: row.user_id, username: row.username, displayName: row.display_name || row.username, avatarUrl: avatarFromColumns(row, row.user_id), viewedAt: row.viewed_at, liked: Boolean(row.liked) })) });
  }

  if (action === "add-kapsule" || action === "delete-kapsule") {
    await ensureKapsuleSchema(db);
    const now = new Date();
    if (action === "add-kapsule") {
      const limited = await rateLimit(request, env, { scope: "kapsule", limit: 6, windowSeconds: 60, subject: user.id });
      if (limited) return limited;
      const [media] = normalizeMediaItems([body.media]);
      if (!media || !KAPSULE_TYPES.has(media.type)) return json({ error: "Ajoute une photo, une vidéo ou un vocal." }, 400);
      const caption = String(body.caption || "").trim().replace(/\s+/g, " ").slice(0, 120);
      const active = await db.prepare("SELECT COUNT(*) AS total FROM community_kapsules WHERE user_id = ? AND expires_at > ?").bind(user.id, now.toISOString()).first();
      if (Number(active?.total || 0) >= 10) return json({ error: "Tu as déjà 10 Kapsules en ligne. Attends qu'une expire." }, 429);
      await db.prepare("INSERT INTO community_kapsules (id, user_id, media_url, media_type, media_public_id, caption, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), user.id, media.url, media.type, media.publicId, caption, now.toISOString(), new Date(now.getTime() + KAPSULE_LIFETIME_MS).toISOString())
        .run();
      // Expired Kapsules (and their files) are cleaned up opportunistically.
      await purgeExpiredKapsules(env, db).catch(() => {});
    } else {
      const kapsuleId = String(body.kapsuleId || "").slice(0, 100);
      const admin = (await adminMemberState(request, env)).authorized;
      const target = admin
        ? await db.prepare("SELECT media_url, media_public_id FROM community_kapsules WHERE id = ?").bind(kapsuleId).first()
        : await db.prepare("SELECT media_url, media_public_id FROM community_kapsules WHERE id = ? AND user_id = ?").bind(kapsuleId, user.id).first();
      if (!target) return json({ error: "Kapsule introuvable ou non autorisée." }, 404);
      await db.prepare("DELETE FROM community_kapsules WHERE id = ?").bind(kapsuleId).run();
      await db.prepare("DELETE FROM community_kapsule_views WHERE kapsule_id = ?").bind(kapsuleId).run();
      await destroyCloudinaryAsset(env, target.media_url, target.media_public_id).catch(() => "failed");
    }
    await globalThis.caches?.default?.delete(kapsuleCacheKey(new URL(request.url))).catch(() => {});
    return json({ ok: true, kapsules: await kapsuleGroups(db) });
  }

  if (action === "set-activity-consent") {
    const consent = body.consent === true || body.consent === 1 || body.consent === "1";
    await db.prepare("UPDATE community_users SET activity_consent = ? WHERE id = ?")
      .bind(consent ? 1 : 0, user.id)
      .run();
    return json({ ok: true, user: userPayload({ ...user, activity_consent: consent ? 1 : 0 }, user.id) });
  }

  if (action === "set-community-status") {
    const preset = String(body.status || "").trim().toLowerCase();
    const custom = String(body.custom || "").trim().replace(/\s+/g, " ").slice(0, 32);
    const allowed = new Set(["", "online", "listening", "available", "keur", "ouin"]);
    const status = preset === "custom" ? custom : allowed.has(preset) ? preset : "";
    if (preset === "custom" && !custom) return json({ error: "Écris un statut court." }, 400);
    const expiresAt = status ? new Date(Date.now() + 24 * 3600000).toISOString() : null;
    await db.prepare("UPDATE community_users SET community_status = ?, community_status_expires_at = ? WHERE id = ?").bind(status || null, expiresAt, user.id).run();
    return json({ ok: true, user: userPayload({ ...user, community_status: status, community_status_expires_at: expiresAt }, user.id) });
  }

  if (action === "comment-typing") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    if (!postId) return json({ error: "Post invalide." }, 400);
    await ensureCommentReactionSchema(db);
    const expiresAt = new Date(Date.now() + 8000).toISOString();
    await db.prepare(`INSERT INTO community_social_typing (post_id, user_id, expires_at) VALUES (?, ?, ?)
      ON CONFLICT(post_id,user_id) DO UPDATE SET expires_at=excluded.expires_at`).bind(postId, user.id, expiresAt).run();
    return json({ ok: true });
  }

  if (action === "change-password") {
    const limited = await rateLimit(request, env, { scope: "community-password", limit: 5, windowSeconds: 3600, subject: user.id });
    if (limited) return limited;
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (!isValidPassword(currentPassword) || !isValidPassword(newPassword)) {
      return json({ error: "Les mots de passe doivent contenir au moins 10 caractères." }, 400);
    }
    if (currentPassword === newPassword) {
      return json({ error: "Le nouveau mot de passe doit être différent de l’ancien." }, 400);
    }
    const account = await db.prepare("SELECT password_hash FROM community_users WHERE id = ?").bind(user.id).first();
    if (!account || !(await verifyPassword(currentPassword, account.password_hash))) {
      return json({ error: "L’ancien mot de passe est incorrect." }, 401);
    }
    await db.prepare("UPDATE community_users SET password_hash = ? WHERE id = ?")
      .bind(await hashPassword(newPassword), user.id)
      .run();
    await db.prepare("DELETE FROM community_sessions WHERE user_id = ?").bind(user.id).run();
    const token = await createSession(db, user.id);
    return json({ ok: true, user: userPayload(user) }, 200, { "Set-Cookie": sessionCookie(token) });
  }

  if (action === "close-other-sessions") {
    const token = readCookie(request, SESSION_COOKIE);
    if (!token) {
      return json({ error: "Session introuvable." }, 401);
    }
    await db.prepare("DELETE FROM community_sessions WHERE user_id = ? AND token_hash != ?")
      .bind(user.id, await digest(token))
      .run();
    return json({ ok: true });
  }

  if (action === "export-account") {
    const readRows = async (query, ...bindings) => {
      try {
        const result = await db.prepare(query).bind(...bindings).all();
        return result.results || [];
      } catch (error) {
        if (/no such table|no such column/i.test(String(error?.message || error))) return [];
        throw error;
      }
    };
    const [playlists, playlistTracks, posts, comments, reactions, bookmarks, dailyVotes, listeningEvents, calendarEvents, calendarPreferences, ideas, ideaVotes, blindtestScores] = await Promise.all([
      readRows("SELECT id, name, cover_url, featured, created_at, updated_at FROM community_playlists WHERE owner_id = ? ORDER BY updated_at DESC", user.id),
      readRows("SELECT t.playlist_id, t.track_id, t.position FROM community_playlist_tracks t JOIN community_playlists p ON p.id = t.playlist_id WHERE p.owner_id = ? ORDER BY t.playlist_id, t.position", user.id),
      readRows("SELECT id, body, media_url, media_type, shared_track_id, created_at, updated_at, repost_of FROM community_posts WHERE user_id = ? ORDER BY created_at DESC", user.id),
      readRows("SELECT id, post_id, body, created_at, parent_comment_id FROM community_post_comments WHERE user_id = ? ORDER BY created_at DESC", user.id),
      readRows("SELECT post_id, reaction, created_at FROM community_post_reactions WHERE user_id = ?", user.id),
      readRows("SELECT post_id, created_at FROM community_post_bookmarks WHERE user_id = ?", user.id),
      readRows("SELECT vote_day, choice, created_at FROM community_daily_votes WHERE user_id = ? ORDER BY vote_day DESC", user.id),
      readRows("SELECT track_id, played_at FROM community_listening_events WHERE user_id = ? ORDER BY played_at DESC", user.id),
      readRows("SELECT id, title, description, event_date, event_time, category, repeats_yearly, created_at FROM community_calendar_events WHERE user_id = ? ORDER BY event_date DESC", user.id),
      readRows("SELECT reminders_enabled, asked_at, updated_at FROM community_calendar_preferences WHERE user_id = ?", user.id),
      readRows("SELECT id, title, description, status, created_at, updated_at FROM community_ideas WHERE user_id = ? ORDER BY created_at DESC", user.id),
      readRows("SELECT idea_id, created_at FROM community_idea_votes WHERE user_id = ?", user.id),
      readRows("SELECT best_score, best_time_ms, games_played, total_score, updated_at FROM community_blindtest_scores WHERE user_id = ?", user.id),
    ]);
    return json({
      exportedAt: new Date().toISOString(),
      profile: userPayload(user),
      playlists: { items: playlists, tracks: playlistTracks },
      posts,
      comments,
      reactions,
      bookmarks,
      dailyVotes,
      listeningEvents,
      communitySuite: { calendarEvents, calendarPreferences, ideas, ideaVotes, blindtestScores },
    });
  }

  if (action === "delete-account") {
    const tables = new Set((await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results.map((row) => row.name));
    const deletes = [];
    const optionalDelete = async (query, ...bindings) => {
      const referencedTables = [...query.matchAll(/(?:FROM|JOIN)\s+(community_[a-z_]+)/gi)].map((match) => match[1]);
      if (referencedTables.every((table) => tables.has(table))) deletes.push(db.prepare(query).bind(...bindings));
    };
    await optionalDelete("DELETE FROM community_comment_reactions WHERE user_id = ? OR comment_id IN (SELECT id FROM community_post_comments WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?))", user.id, user.id, user.id);
    await optionalDelete("DELETE FROM community_kafmillion_runs WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafmillion_daily_reward_limits WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafmillion_reward_limits WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafmillion_personal_bonuses WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_listening_sessions WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_game_sessions WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_admin_owner WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_admin_announcement_drafts WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_post_pins WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_notifications WHERE recipient_user_id = ? OR actor_user_id = ?", user.id, user.id);
    await optionalDelete("DELETE FROM community_push_subscriptions WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_fcm_tokens WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_social_typing WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafpoints_inventory WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafpoints_purchases WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafpoints_ledger WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_kafpoints_totals WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_monde_xp WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_monde_exp WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_daily_votes WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_listening_events WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_idea_votes WHERE user_id = ? OR idea_id IN (SELECT id FROM community_ideas WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_idea_comments WHERE user_id = ? OR idea_id IN (SELECT id FROM community_ideas WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_ideas WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_calendar_reminder_deliveries WHERE user_id = ? OR event_id IN (SELECT id FROM community_calendar_events WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_calendar_events WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_calendar_preferences WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_calendar_reminder_deliveries WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_blindtest_scores WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_poll_votes WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_post_reactions WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_post_bookmarks WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_post_likes WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("UPDATE community_post_comments SET parent_comment_id = NULL WHERE parent_comment_id IN (SELECT id FROM community_post_comments WHERE user_id = ?)", user.id);
    await optionalDelete("DELETE FROM community_post_comments WHERE user_id = ? OR post_id IN (SELECT id FROM community_posts WHERE user_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_playlist_comments WHERE user_id = ? OR playlist_id IN (SELECT id FROM community_playlists WHERE owner_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_playlist_likes WHERE user_id = ? OR playlist_id IN (SELECT id FROM community_playlists WHERE owner_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_playlist_favorites WHERE user_id = ? OR playlist_id IN (SELECT id FROM community_playlists WHERE owner_id = ?)", user.id, user.id);
    await optionalDelete("DELETE FROM community_playlist_tracks WHERE playlist_id IN (SELECT id FROM community_playlists WHERE owner_id = ?)", user.id);
    await optionalDelete("DELETE FROM community_playlists WHERE owner_id = ?", user.id);
    await optionalDelete("DELETE FROM community_posts WHERE user_id = ?", user.id);
    await optionalDelete("DELETE FROM community_sessions WHERE user_id = ?", user.id);
    deletes.push(db.prepare("DELETE FROM community_kafpoints_rank_cache"));
    if (!tables.has("community_kafpoints_rank_cache")) deletes.pop();
    deletes.push(db.prepare("DELETE FROM community_users WHERE id = ?").bind(user.id));
    await db.batch(deletes);
    return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
  }

  if (action === "subscribe-push") {
    if (!pushConfigured(env)) {
      return json({ error: "Les notifications push ne sont pas encore configurées sur le site." }, 503);
    }
    const subscription = body.subscription && typeof body.subscription === "object" ? body.subscription : {};
    const endpoint = String(subscription.endpoint || "").trim().slice(0, 2048);
    const p256dh = String(subscription.keys?.p256dh || "").trim().slice(0, 200);
    const auth = String(subscription.keys?.auth || "").trim().slice(0, 100);
    try {
      await ensurePushSchema(db);
      let validKeys = false;
      try {
        validKeys = base64UrlToBytes(p256dh).length === 65 && base64UrlToBytes(auth).length === 16;
      } catch {
        validKeys = false;
      }
      if (!isTrustedPushEndpoint(endpoint) || !validKeys) {
        return json({ error: "Abonnement push invalide." }, 400);
      }
      const id = await digest(endpoint);
      const now = new Date().toISOString();
      await db.prepare(`
        INSERT INTO community_push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent, updated_at = excluded.updated_at
      `).bind(id, user.id, endpoint, p256dh, auth, String(request.headers.get("User-Agent") || "").slice(0, 300), now, now).run();
      return json({ ok: true, subscribed: true });
    } catch (error) {
      if (/community_push_subscriptions|no such table/i.test(String(error?.message || error))) {
        return json({ error: "La table des notifications push n'est pas encore configurée. Exécute community-push.sql dans D1.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "subscribe-fcm") {
    if (!fcmConfigured(env)) {
      return json({ error: "Le canal Firebase Android n'est pas encore configuré sur le serveur." }, 503);
    }
    const token = String(body.token || "").trim().slice(0, 4096);
    if (token.length < 20 || !/^[A-Za-z0-9_:.-]+$/.test(token)) {
      return json({ error: "Jeton Firebase Android invalide." }, 400);
    }
    await ensurePushSchema(db);
    const id = await digest(token);
    const now = new Date().toISOString();
    await db.prepare(`
      INSERT INTO community_fcm_tokens (id, user_id, token, device, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id, device = excluded.device, updated_at = excluded.updated_at
    `).bind(id, user.id, token, String(body.device || "Android").slice(0, 120), now, now).run();
    return json({ ok: true, subscribed: true });
  }

  if (action === "unsubscribe-fcm") {
    const token = String(body.token || "").trim().slice(0, 4096);
    await ensurePushSchema(db);
    if (token) {
      await db.prepare("DELETE FROM community_fcm_tokens WHERE user_id = ? AND token = ?").bind(user.id, token).run();
    } else {
      await db.prepare("DELETE FROM community_fcm_tokens WHERE user_id = ?").bind(user.id).run();
    }
    return json({ ok: true, subscribed: false });
  }

  if (action === "unsubscribe-push") {
    const endpoint = String(body.endpoint || "").trim().slice(0, 2048);
    try {
      if (endpoint) {
        await db.prepare("DELETE FROM community_push_subscriptions WHERE user_id = ? AND endpoint = ?").bind(user.id, endpoint).run();
      } else {
        await db.prepare("DELETE FROM community_push_subscriptions WHERE user_id = ?").bind(user.id).run();
      }
      return json({ ok: true, subscribed: false });
    } catch (error) {
      if (/community_push_subscriptions|no such table/i.test(String(error?.message || error))) {
        return json({ ok: true, subscribed: false });
      }
      throw error;
    }
  }

  if (action === "test-push") {
    const limited = await rateLimit(request, env, { scope: "community-push-test", limit: 3, windowSeconds: 300, subject: user.id });
    if (limited) return limited;
    const payload = {
      title: "Immigré App",
      body: "Tout fonctionne : les notifications sont bien activées sur cet appareil.",
      url: "/social-app/?view=settings",
      tag: `push-test-${user.id}`,
    };
    const endpoint = String(body.endpoint || "").trim().slice(0, 2048);
    const fcmToken = String(body.fcmToken || "").trim().slice(0, 4096);
    if (fcmToken) {
      const tokenRow = await db.prepare("SELECT id, token FROM community_fcm_tokens WHERE user_id = ? AND token = ? LIMIT 1")
        .bind(user.id, fcmToken)
        .first();
      if (!tokenRow) return json({ error: "Cet appareil Android n'est plus enregistré.", delivered: 0, repair: true }, 409);
      try {
        await sendFcmPush(env, tokenRow.token, payload);
        return json({ ok: true, delivered: 1, targeted: true, channel: "fcm" });
      } catch (error) {
        console.error("Targeted FCM test failed", tokenRow.id, error?.status || error?.message || "unknown", error?.responseBody || "");
        return json({ error: "Firebase n'a pas pu livrer la notification à cet Android.", delivered: 0 }, 502);
      }
    }
    if (!endpoint) {
      const delivered = await sendPushToUser(db, env, user.id, payload);
      return json({ ok: true, delivered, targeted: false });
    }
    if (!isTrustedPushEndpoint(endpoint)) return json({ error: "Destination push invalide." }, 400);
    const subscription = await db.prepare(`
      SELECT id, endpoint, p256dh, auth
      FROM community_push_subscriptions
      WHERE user_id = ? AND endpoint = ?
      LIMIT 1
    `).bind(user.id, endpoint).first();
    if (!subscription) {
      return json({ error: "Cet appareil n'est plus abonné aux notifications.", delivered: 0, repair: true }, 409);
    }
    try {
      await sendWebPush(env, {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, payload);
      return json({ ok: true, delivered: 1, targeted: true });
    } catch (error) {
      const status = Number(error?.status || 0);
      if ([404, 410].includes(status)) {
        await db.prepare("DELETE FROM community_push_subscriptions WHERE id = ?").bind(subscription.id).run();
      }
      console.error("Targeted push test failed", subscription.id, status || error?.message || "unknown");
      return json({
        error: "La liaison push de cet appareil doit être recréée.",
        delivered: 0,
        repair: true,
      }, 409);
    }
  }

  if (action === "mark-notifications-read") {
    const notificationId = String(body.notificationId || "").trim().slice(0, 100);
    try {
      if (notificationId) {
        await db.prepare("UPDATE community_notifications SET read_at = ? WHERE id = ? AND recipient_user_id = ?")
          .bind(new Date().toISOString(), notificationId, user.id).run();
      } else {
        await db.prepare("UPDATE community_notifications SET read_at = ? WHERE recipient_user_id = ? AND read_at IS NULL")
          .bind(new Date().toISOString(), user.id).run();
      }
      return json(await notificationRows(db, user.id));
    } catch (error) {
      if (/community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les notifications D1 ne sont pas encore configurées. Exécute community-notifications.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-post-reaction") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    const reaction = String(body.reaction || "").trim();
    if (!["keur", "ouinouin"].includes(reaction)) {
      return json({ error: "Réaction invalide." }, 400);
    }
    try {
      const post = await db.prepare("SELECT id, user_id FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Post introuvable." }, 404);
      }
      const existing = await db.prepare("SELECT reaction FROM community_post_reactions WHERE post_id = ? AND user_id = ?")
        .bind(postId, user.id).first();
      if (existing?.reaction === reaction) {
        await db.prepare("DELETE FROM community_post_reactions WHERE post_id = ? AND user_id = ?").bind(postId, user.id).run();
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type = ? AND post_id = ?")
          .bind(post.user_id, user.id, `reaction-${reaction}`, postId).run();
      } else {
        if (existing) {
          await db.prepare("UPDATE community_post_reactions SET reaction = ?, created_at = ? WHERE post_id = ? AND user_id = ?")
            .bind(reaction, new Date().toISOString(), postId, user.id).run();
        } else {
          await db.prepare("INSERT INTO community_post_reactions (post_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?)")
            .bind(postId, user.id, reaction, new Date().toISOString()).run();
        }
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type LIKE 'reaction-%' AND post_id = ?")
          .bind(post.user_id, user.id, postId).run();
        await createNotification(db, env, { recipientId: post.user_id, actorId: user.id, type: `reaction-${reaction}`, postId });
        if (post.user_id !== user.id) await awardKafpoints(db, { userId: post.user_id, action: "reaction-received", referenceKey: `${postId}:${user.id}`, points: reaction === "keur" ? 2 : 1, label: reaction === "keur" ? "Keur keur reçu" : "Ouin ouin reçu", maxAwardsPerDay: 20 }).catch(() => {});
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post_reactions|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les réactions D1 ne sont pas encore configurées. Exécute community-social-v2.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-comment-reaction") {
    const commentId = String(body.commentId || "").trim().slice(0, 100);
    const reaction = String(body.reaction || "").trim();
    if (!["keur", "ouinouin"].includes(reaction)) {
      return json({ error: "Réaction invalide." }, 400);
    }
    try {
      await ensureCommentReactionSchema(db);
      const comment = await db.prepare("SELECT id, post_id, user_id FROM community_post_comments WHERE id = ?").bind(commentId).first();
      if (!comment) {
        return json({ error: "Commentaire introuvable." }, 404);
      }
      const existing = await db.prepare("SELECT reaction FROM community_comment_reactions WHERE comment_id = ? AND user_id = ?")
        .bind(commentId, user.id).first();
      if (existing?.reaction === reaction) {
        await db.prepare("DELETE FROM community_comment_reactions WHERE comment_id = ? AND user_id = ?")
          .bind(commentId, user.id).run();
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type = ? AND comment_id = ?")
          .bind(comment.user_id, user.id, `comment-reaction-${reaction}`, commentId).run();
      } else {
        if (existing) {
          await db.prepare("UPDATE community_comment_reactions SET reaction = ?, created_at = ? WHERE comment_id = ? AND user_id = ?")
            .bind(reaction, new Date().toISOString(), commentId, user.id).run();
        } else {
          await db.prepare("INSERT INTO community_comment_reactions (comment_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?)")
            .bind(commentId, user.id, reaction, new Date().toISOString()).run();
        }
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type LIKE 'comment-reaction-%' AND comment_id = ?")
          .bind(comment.user_id, user.id, commentId).run();
        await createNotification(db, env, {
          recipientId: comment.user_id,
          actorId: user.id,
          type: `comment-reaction-${reaction}`,
          postId: comment.post_id,
          commentId,
          preview: "",
        });
        if (comment.user_id !== user.id) await awardKafpoints(db, { userId: comment.user_id, action: "reaction-received", referenceKey: `comment:${commentId}:${user.id}`, points: reaction === "keur" ? 2 : 1, label: reaction === "keur" ? "Keur keur reçu sur un commentaire" : "Ouin ouin reçu sur un commentaire", maxAwardsPerDay: 20 }).catch(() => {});
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_comment_reactions|community_post_comments|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les réactions de commentaires D1 ne sont pas encore configurées.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-post-bookmark") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    try {
      const post = await db.prepare("SELECT id FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Post introuvable." }, 404);
      }
      const existing = await db.prepare("SELECT post_id FROM community_post_bookmarks WHERE post_id = ? AND user_id = ?")
        .bind(postId, user.id).first();
      if (existing) {
        await db.prepare("DELETE FROM community_post_bookmarks WHERE post_id = ? AND user_id = ?").bind(postId, user.id).run();
      } else {
        await db.prepare("INSERT INTO community_post_bookmarks (post_id, user_id, created_at) VALUES (?, ?, ?)")
          .bind(postId, user.id, new Date().toISOString()).run();
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post_bookmarks|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les favoris D1 ne sont pas encore configurés. Exécute community-social-v2.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "vote-poll") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    const optionIndex = Number(body.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      return json({ error: "Choix de sondage invalide." }, 400);
    }
    try {
      const post = await db.prepare("SELECT id, poll_options_json FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Sondage introuvable." }, 404);
      }
      let options = [];
      try {
        options = JSON.parse(post.poll_options_json || "[]");
      } catch {
        options = [];
      }
      if (optionIndex >= options.length) {
        return json({ error: "Choix de sondage invalide." }, 400);
      }
      const existing = await db.prepare("SELECT post_id FROM community_poll_votes WHERE post_id = ? AND user_id = ?")
        .bind(postId, user.id).first();
      if (existing) {
        await db.prepare("UPDATE community_poll_votes SET option_index = ?, created_at = ? WHERE post_id = ? AND user_id = ?")
          .bind(optionIndex, new Date().toISOString(), postId, user.id).run();
      } else {
        await db.prepare("INSERT INTO community_poll_votes (post_id, user_id, option_index, created_at) VALUES (?, ?, ?, ?)")
          .bind(postId, user.id, optionIndex, new Date().toISOString()).run();
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_poll_votes|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les sondages D1 ne sont pas encore configurés. Exécute community-social-v2.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "create-post") {
    const limited = await rateLimit(request, env, { scope: "community-create-post", limit: 12, windowSeconds: 60, subject: user.id });
    if (limited) return limited;
    const postBody = normalizePostBody(body.body);
    const legacyMedia = normalizeMediaUrl(body.mediaUrl)
      ? [{ url: normalizeMediaUrl(body.mediaUrl), type: ["image", "video", "audio", "voice"].includes(body.mediaType) ? body.mediaType : "image", publicId: String(body.mediaPublicId || "").trim().slice(0, 220) }]
      : [];
    const mediaItems = Array.isArray(body.media) ? normalizeMediaItems(body.media) : legacyMedia;
    if (Array.isArray(body.media) && body.media.length > 4) return json({ error: "Maximum 4 médias par post." }, 400);
    if (Array.isArray(body.media) && mediaItems.length !== body.media.length) return json({ error: "Un média du post est invalide." }, 400);
    const mediaUrl = mediaItems.length > 1 ? JSON.stringify(mediaItems) : mediaItems[0]?.url || "";
    const mediaType = mediaItems.length > 1 ? "gallery" : mediaItems[0]?.type || "";
    const mediaPublicId = mediaItems.length > 1 ? JSON.stringify(mediaItems.map((item) => item.publicId)) : mediaItems[0]?.publicId || "";
    const sharedTrackId = String(body.sharedTrackId || "").trim().slice(0, 220);
    const linkPreviewUrl = normalizeYoutubeUrl(body.linkPreviewUrl);
    let quotePostId = String(body.quotePostId || "").trim().slice(0, 100);
    const rawPoll = body.poll && typeof body.poll === "object" ? body.poll : null;
    const pollQuestion = normalizePostBody(rawPoll?.question || "").slice(0, 160);
    const pollOptions = Array.isArray(rawPoll?.options)
      ? rawPoll.options.map((option) => normalizePostBody(option).slice(0, 80)).filter(Boolean).slice(0, 4)
      : [];
    const hasPoll = pollQuestion && pollOptions.length >= 2;
    if (quotePostId) {
      const quoted = await db.prepare("SELECT id, repost_of FROM community_posts WHERE id = ?").bind(quotePostId).first();
      if (!quoted) return json({ error: "Post cité introuvable." }, 404);
      quotePostId = quoted.repost_of || quoted.id;
    }
    if (!postBody && !mediaUrl && !sharedTrackId && !hasPoll && !linkPreviewUrl && !quotePostId) {
      return json({ error: "Ajoute un message, un média ou un titre à partager." }, 400);
    }
    try {
      const now = new Date().toISOString();
      const postId = crypto.randomUUID();
      await db.prepare(`
        INSERT INTO community_posts
          (id, user_id, body, media_url, media_type, media_public_id, shared_track_id, poll_question, poll_options_json, link_preview_url, repost_of, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(postId, user.id, postBody, mediaUrl, mediaType, mediaPublicId, sharedTrackId, hasPoll ? pollQuestion : null, hasPoll ? JSON.stringify(pollOptions) : null, linkPreviewUrl || null, quotePostId || null, now, now).run();
      if (quotePostId) {
        const target = await db.prepare("SELECT user_id FROM community_posts WHERE id = ?").bind(quotePostId).first();
        if (target) await createNotification(db, env, { recipientId: target.user_id, actorId: user.id, type: "quote", postId, preview: postBody });
      }
      await notifyMentionedUsers(db, env, { text: postBody, actorId: user.id, postId });
      await awardKafpoints(db, { userId: user.id, action: "social-post", referenceKey: postId, points: 30, label: "Publication sur le Social", maxAwardsPerDay: 1 }).catch(() => {});
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) }, 201);
    } catch (error) {
      if (/community_post|community_notifications|poll_question|no such column|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré. Exécute community-social-feed.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-post-like") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    try {
      const post = await db.prepare("SELECT id, user_id FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Post introuvable." }, 404);
      }
      const existing = await db.prepare("SELECT post_id FROM community_post_likes WHERE post_id = ? AND user_id = ?")
        .bind(postId, user.id).first();
      if (existing) {
        await db.prepare("DELETE FROM community_post_likes WHERE post_id = ? AND user_id = ?").bind(postId, user.id).run();
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type = 'like' AND post_id = ?")
          .bind(post.user_id, user.id, postId).run();
      } else {
        await db.prepare("INSERT INTO community_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)")
          .bind(postId, user.id, new Date().toISOString()).run();
        await createNotification(db, env, { recipientId: post.user_id, actorId: user.id, type: "like", postId });
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post|community_notifications|parent_comment_id|no such column|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré. Exécute community-social-feed.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-post-repost") {
    let postId = String(body.postId || "").trim().slice(0, 100);
    try {
      const post = await db.prepare("SELECT id, user_id, repost_of FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Post introuvable." }, 404);
      }
      postId = post.repost_of || post.id;
      const targetPost = post.repost_of
        ? await db.prepare("SELECT id, user_id FROM community_posts WHERE id = ?").bind(postId).first()
        : post;
      if (!targetPost) {
        return json({ error: "Post original introuvable." }, 404);
      }
      const existing = await db.prepare("SELECT id FROM community_posts WHERE user_id = ? AND repost_of = ?")
        .bind(user.id, postId).first();
      if (existing) {
        await db.prepare("DELETE FROM community_posts WHERE id = ?").bind(existing.id).run();
        await db.prepare("DELETE FROM community_notifications WHERE recipient_user_id = ? AND actor_user_id = ? AND type = 'repost' AND post_id = ?")
          .bind(targetPost.user_id, user.id, postId).run();
      } else {
        const now = new Date().toISOString();
        await db.prepare("INSERT INTO community_posts (id, user_id, body, created_at, updated_at, repost_of) VALUES (?, ?, '', ?, ?, ?)")
          .bind(crypto.randomUUID(), user.id, now, now, postId).run();
        await createNotification(db, env, { recipientId: targetPost.user_id, actorId: user.id, type: "repost", postId });
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré. Exécute community-social-feed.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "add-post-comment") {
    const limited = await rateLimit(request, env, { scope: "community-post-comment", limit: 30, windowSeconds: 60, subject: user.id });
    if (limited) return limited;
    const postId = String(body.postId || "").trim().slice(0, 100);
    const commentBody = normalizePostBody(body.body).slice(0, 500);
    const parentCommentId = String(body.parentCommentId || "").trim().slice(0, 100);
    const commentMediaUrl = normalizeMediaUrl(body.media?.url);
    const commentMediaType = ["image", "video", "voice"].includes(body.media?.type) ? body.media.type : "";
    const commentMediaPublicId = String(body.media?.publicId || "").trim().slice(0, 220);
    const commentLinkPreviewUrl = normalizeYoutubeUrl(body.linkPreviewUrl);
    if (body.media && (!commentMediaUrl || !commentMediaType)) return json({ error: "Le média de la réponse est invalide." }, 400);
    if (!commentBody && !commentMediaUrl && !commentLinkPreviewUrl) {
      return json({ error: "Le commentaire est vide." }, 400);
    }
    try {
      const post = await db.prepare("SELECT id, user_id FROM community_posts WHERE id = ?").bind(postId).first();
      if (!post) {
        return json({ error: "Post introuvable." }, 404);
      }
      let parent = null;
      if (parentCommentId) {
        parent = await db.prepare("SELECT id, user_id FROM community_post_comments WHERE id = ? AND post_id = ?")
          .bind(parentCommentId, postId).first();
        if (!parent) {
          return json({ error: "Réponse parente introuvable." }, 404);
        }
      }
      const commentId = crypto.randomUUID();
      await db.prepare("INSERT INTO community_post_comments (id, post_id, user_id, body, created_at, parent_comment_id, media_url, media_type, media_public_id, link_preview_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(commentId, postId, user.id, commentBody, new Date().toISOString(), parentCommentId || null, commentMediaUrl || null, commentMediaType || null, commentMediaPublicId || null, commentLinkPreviewUrl || null).run();
      await createNotification(db, env, { recipientId: post.user_id, actorId: user.id, type: parent ? "comment-reply" : "comment", postId, commentId, preview: commentBody });
      if (parent && parent.user_id !== post.user_id) {
        await createNotification(db, env, { recipientId: parent.user_id, actorId: user.id, type: "comment-reply", postId, commentId, preview: commentBody });
      }
      await awardKafpoints(db, { userId: user.id, action: "social-comment", referenceKey: commentId, points: 5, label: "Commentaire sur le Social", maxAwardsPerDay: 3 }).catch(() => {});
      await notifyMentionedUsers(db, env, { text: commentBody, actorId: user.id, postId, commentId });
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré. Exécute community-social-feed.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "update-post-comment") {
    const commentId = String(body.commentId || "").trim().slice(0, 100);
    const commentBody = normalizePostBody(body.body).slice(0, 500);
    if (!commentBody) {
      return json({ error: "Le commentaire est vide." }, 400);
    }
    try {
      const result = await db.prepare("UPDATE community_post_comments SET body = ? WHERE id = ? AND user_id = ?")
        .bind(commentBody, commentId, user.id).run();
      if (!result.meta?.changes) {
        return json({ error: "Commentaire introuvable ou non autorisé." }, 404);
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post_comments|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les commentaires D1 ne sont pas encore configurés." }, 503);
      }
      throw error;
    }
  }

  if (action === "delete-post-comment") {
    const commentId = String(body.commentId || "").trim().slice(0, 100);
    try {
      const comment = await db.prepare("SELECT id, post_id, parent_comment_id FROM community_post_comments WHERE id = ? AND user_id = ?")
        .bind(commentId, user.id).first();
      if (!comment) {
        return json({ error: "Commentaire introuvable ou non autorisé." }, 404);
      }
      await db.batch([
        db.prepare("UPDATE community_post_comments SET parent_comment_id = ? WHERE post_id = ? AND parent_comment_id = ?")
          .bind(comment.parent_comment_id || null, comment.post_id, comment.id),
        db.prepare("DELETE FROM community_post_comments WHERE id = ? AND user_id = ?").bind(comment.id, user.id),
      ]);
      await db.prepare("DELETE FROM community_notifications WHERE comment_id = ?").bind(comment.id).run();
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post_comments|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les commentaires D1 ne sont pas encore configurés." }, 503);
      }
      throw error;
    }
  }

  if (action === "toggle-pin-post") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    try {
      const post = await db.prepare("SELECT id FROM community_posts WHERE id = ? AND user_id = ?").bind(postId, user.id).first();
      if (!post) {
        return json({ error: "Tu ne peux épingler que tes propres posts." }, 403);
      }
      const existing = await db.prepare("SELECT post_id FROM community_post_pins WHERE user_id = ?").bind(user.id).first();
      if (existing?.post_id === postId) {
        await db.prepare("DELETE FROM community_post_pins WHERE user_id = ?").bind(user.id).run();
      } else {
        await db.prepare(`
          INSERT INTO community_post_pins (user_id, post_id, pinned_at) VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET post_id = excluded.post_id, pinned_at = excluded.pinned_at
        `).bind(user.id, postId, new Date().toISOString()).run();
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post_pins|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les posts épinglés D1 ne sont pas encore configurés." }, 503);
      }
      throw error;
    }
  }

  if (action === "delete-post") {
    const postId = String(body.postId || "").trim().slice(0, 100);
    try {
      const result = await db.prepare("DELETE FROM community_posts WHERE id = ? AND user_id = ?").bind(postId, user.id).run();
      if (!result.meta?.changes) {
        return json({ error: "Tu ne peux supprimer que tes propres posts." }, 403);
      }
      return json({ posts: await socialFeed(db, user.id), user: userPayload(user) });
    } catch (error) {
      if (/community_post|community_notifications|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le fil social D1 n'est pas encore configuré. Exécute community-social-feed.sql.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "daily-vote") {
    const choice = String(body.choice || "").trim();
    if (!["keur", "ouin"].includes(choice)) {
      return json({ error: "Choix de vote invalide." }, 400);
    }

    const day = dailyVoteDay();
    try {
      await normalizeDailyVoteDay(db, day);
      const existing = await db.prepare(
        "SELECT choice FROM community_daily_votes WHERE vote_day = ? AND user_id = ?"
      ).bind(day, user.id).first();
      if (existing) {
        return json({ ...(await dailyVotePayload(db, day, user)), alreadyVoted: true }, 409);
      }

      await db.prepare(
        "INSERT INTO community_daily_votes (vote_day, user_id, choice, created_at) VALUES (?, ?, ?, ?)"
      ).bind(day, user.id, choice, new Date().toISOString()).run();
      return json(await dailyVotePayload(db, day, user));
    } catch (error) {
      if (/community_daily_votes|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Le vote quotidien D1 n'est pas encore configuré. Exécute community-daily-vote.sql.", setupRequired: true }, 503);
      }
      if (/unique|constraint/i.test(String(error?.message || error))) {
        return json({ ...(await dailyVotePayload(db, day, user)), alreadyVoted: true }, 409);
      }
      throw error;
    }
  }

  if (action === "listen-start") {
    try {
      await ensureListeningEventSchema(db);
      const trackId = String(body.trackId || "").trim().slice(0, 200);
      const catalogResult = await catalogTrackForListening(env, trackId, body);
      if (catalogResult.error) return json({ error: catalogResult.error }, catalogResult.status);
      const officialDuration = Number(catalogResult.track.durationMs) / 1000;
      if (!(officialDuration > 0)) return json({ error: "Durée officielle indisponible. Réessaie plus tard." }, 503);
      const now = new Date();
      const sessionId = crypto.randomUUID();
      await db.prepare("DELETE FROM community_listening_sessions WHERE expires_at <= ?").bind(now.toISOString()).run();
      await db.prepare("INSERT INTO community_listening_sessions (id, user_id, track_id, track_title, listen_source, started_at, last_seen_at, expires_at, duration_seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(sessionId, user.id, String(catalogResult.track.id), String(catalogResult.track.title || trackId).trim().replace(/\s+/g, " ").slice(0, 140), listeningSource(body.source), now.toISOString(), now.toISOString(), new Date(now.getTime() + LISTEN_SESSION_TTL_MS).toISOString(), officialDuration)
        .run();
      return json({ ok: true, sessionId, expiresAt: new Date(now.getTime() + LISTEN_SESSION_TTL_MS).toISOString() }, 201);
    } catch (error) {
      if (/community_listening_events|community_listening_sessions|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Suivi d'écoute momentanément indisponible.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "listen-progress") {
    try {
      await ensureListeningEventSchema(db);
      const sessionId = listenSessionId(body.sessionId);
      if (!sessionId) return json({ error: "Session d'écoute invalide." }, 400);
      const session = await db.prepare("SELECT * FROM community_listening_sessions WHERE id = ? AND user_id = ? LIMIT 1").bind(sessionId, user.id).first();
      if (!session) return json({ error: "Session d'écoute introuvable." }, 404);
      if (!(Number(session.duration_seconds) > 0)) return json({ error: "Relance le titre pour renouveler la validation d'écoute." }, 409);
      const now = new Date();
      if (Date.parse(session.expires_at || "") <= now.getTime()) return json({ error: "Session d'écoute expirée. Relance le titre depuis le début." }, 409);
      const decision = listeningProgressDecision(session, { position: body.position, duration: body.duration }, now);
      if (decision.error) return json({ error: decision.error }, decision.status);
      const invalidatedAt = session.invalidated_at || (decision.invalidated ? now.toISOString() : null);
      await db.prepare("UPDATE community_listening_sessions SET last_seen_at = ?, last_position_seconds = ?, duration_seconds = COALESCE(duration_seconds, ?), listened_seconds = ?, invalidated_at = ? WHERE id = ? AND user_id = ?")
        .bind(now.toISOString(), decision.position, decision.duration, decision.listened, invalidatedAt, sessionId, user.id).run();
      const eligible = !invalidatedAt && decision.listened >= decision.duration / 2;
      let awarded = 0;
      if (eligible && !session.rewarded_at) {
        const updatedSession = { ...session, duration_seconds: decision.duration, listened_seconds: decision.listened };
        const reward = await finalizeVerifiedListeningSession(db, user.id, updatedSession, now);
        awarded = Number(reward.awarded || 0);
        await db.prepare("UPDATE community_listening_sessions SET rewarded_at = ? WHERE id = ? AND user_id = ? AND rewarded_at IS NULL")
          .bind(now.toISOString(), sessionId, user.id).run();
      }
      return json({ ok: true, eligible, invalidated: Boolean(invalidatedAt), kafpointsAwarded: awarded, listenedSeconds: Math.floor(decision.listened), requiredSeconds: Math.ceil(decision.duration / 2) });
    } catch (error) {
      if (/community_listening_events|community_listening_sessions|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Suivi d'écoute momentanément indisponible.", setupRequired: true }, 503);
      }
      throw error;
    }
  }

  if (action === "record-listen") {
    return json({ error: "La validation directe d'écoute n'est plus disponible." }, 410);
  }

  if (action === "update-profile") {
    const limited = await rateLimit(request, env, { scope: "community-profile", limit: 10, windowSeconds: 600, subject: user.id });
    if (limited) return limited;
    const displayName = normalizeName(body.displayName || "").slice(0, 40);
    const bio = String(body.bio || "").trim().replace(/\s+/g, " ").slice(0, 240);
    const requestedAvatar = normalizeCover(body.avatarUrl);
    // A linked feed avatar is a reference, never new content: keep the stored image.
    const avatarUrl = requestedAvatar.startsWith("/api/community?view=avatar") ? String(user.avatar_url || "") : requestedAvatar;
    if (!isValidCover(avatarUrl)) {
      return json({ error: "L’avatar est invalide ou trop lourd." }, 400);
    }
    const showcaseUpdates = [];
    if (Object.prototype.hasOwnProperty.call(body, "bannerUrl")) {
      const banner = String(body.bannerUrl || "").trim();
      if (!banner.startsWith("/api/community?view=banner")) {
        if (banner && !(/^data:image\/(?:jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(banner) && banner.length <= BANNER_MAX_LENGTH)) {
          return json({ error: "La bannière est invalide ou trop lourde." }, 400);
        }
        showcaseUpdates.push(["banner_url", banner]);
      }
    }
    if (Object.prototype.hasOwnProperty.call(body, "profileTrackId")) {
      showcaseUpdates.push(["profile_track_id", normalizeTrackId(body.profileTrackId)]);
    }
    try {
      await db.prepare("UPDATE community_users SET display_name = ?, bio = ?, avatar_url = ? WHERE id = ?")
        .bind(displayName, bio, avatarUrl, user.id)
        .run();
      if (showcaseUpdates.length) {
        await ensureProfileShowcaseSchema(db);
        await db.prepare(`UPDATE community_users SET ${showcaseUpdates.map(([column]) => `${column} = ?`).join(", ")} WHERE id = ?`)
          .bind(...showcaseUpdates.map(([, value]) => value), user.id)
          .run();
      }
    } catch (error) {
      if (/display_name|no such column/i.test(String(error?.message || error))) {
        return json({ error: "Les profils D1 ne sont pas encore activés. Exécute community-social-upgrade.sql." }, 503);
      }
      throw error;
    }
    return json({ ok: true, user: userPayload({ ...user, display_name: displayName, bio, avatar_url: avatarUrl }) });
  }

  if (action === "create-playlist") {
    const limited = await rateLimit(request, env, { scope: "community-playlist-create", limit: 10, windowSeconds: 3600, subject: user.id });
    if (limited) return limited;
    const playlistCount = await db.prepare("SELECT COUNT(*) AS count FROM community_playlists WHERE owner_id = ?").bind(user.id).first();
    if (Number(playlistCount?.count || 0) >= 30) return json({ error: "Limite de 30 playlists atteinte." }, 409);
    const name = normalizeName(body.name);
    const coverUrl = normalizeCover(body.coverUrl);
    if (name.length < 2) {
      return json({ error: "Le nom de la playlist est trop kourt." }, 400);
    }
    if (!isValidCover(coverUrl)) {
      return json({ error: "La pochette est invalide ou trop lourde." }, 400);
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    try {
      await db.prepare("INSERT INTO community_playlists (id, owner_id, name, cover_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, user.id, name, coverUrl, now, now)
        .run();
    } catch (error) {
      if (!/cover_url|no such column/i.test(String(error?.message || error))) {
        throw error;
      }
      if (coverUrl) {
        return json({ error: "La colonne des pochettes D1 n’est pas encore activée. Exécute community-playlist-upgrade.sql." }, 503);
      }
      await db.prepare("INSERT INTO community_playlists (id, owner_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .bind(id, user.id, name, now, now)
        .run();
    }
    await awardKafpoints(db, { userId: user.id, action: "playlist-create", referenceKey: id, points: 20, label: "Création d’une playlist", maxAwardsPerDay: 1 }).catch(() => {});
    return json({ ok: true, playlists: await playlistRows(db, user.id, user.id) }, 201);
  }

  const playlistId = String(body.playlistId || "");

  if (action === "toggle-like" || action === "toggle-favorite") {
    const table = action === "toggle-like" ? "community_playlist_likes" : "community_playlist_favorites";
    const existing = await db.prepare(`SELECT playlist_id FROM ${table} WHERE playlist_id = ? AND user_id = ?`).bind(playlistId, user.id).first().catch((error) => {
      if (/no such table/i.test(String(error?.message || error))) {
        return null;
      }
      throw error;
    });
    try {
      if (existing) {
        await db.prepare(`DELETE FROM ${table} WHERE playlist_id = ? AND user_id = ?`).bind(playlistId, user.id).run();
      } else {
        await db.prepare(`INSERT INTO ${table} (playlist_id, user_id, created_at) VALUES (?, ?, ?)`).bind(playlistId, user.id, new Date().toISOString()).run();
      }
    } catch (error) {
      if (/community_playlist_(likes|favorites)|no such table/i.test(String(error?.message || error))) {
        return json({ error: "Les réactions D1 ne sont pas encore activées. Exécute community-social-upgrade.sql." }, 503);
      }
      throw error;
    }
    return json({ ok: true, playlists: await playlistRows(db, null, user.id) });
  }

  if (action === "add-comment") {
    const target = await db.prepare("SELECT id FROM community_playlists WHERE id = ?").bind(playlistId).first();
    const commentBody = String(body.body || "").trim().replace(/\s+/g, " ").slice(0, 500);
    if (!target) {
      return json({ error: "Playlist introuvable." }, 404);
    }
    if (commentBody.length < 1) {
      return json({ error: "Le commentaire est vide." }, 400);
    }
    try {
      await db.prepare("INSERT INTO community_playlist_comments (id, playlist_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(crypto.randomUUID(), playlistId, user.id, commentBody, new Date().toISOString())
        .run();
    } catch (error) {
      if (/community_playlist_comments|no such table/i.test(String(error?.message || error))) {
        return json({ error: "La table des commentaires D1 n’est pas encore activée." }, 503);
      }
      throw error;
    }
    return json({ ok: true, playlists: await playlistRows(db, null, user.id) });
  }

  if (action === "delete-comment") {
    const commentId = String(body.commentId || "");
    const result = await db.prepare("DELETE FROM community_playlist_comments WHERE id = ? AND playlist_id = ? AND user_id = ?")
      .bind(commentId, playlistId, user.id)
      .run();
    if (!result.meta?.changes) {
      return json({ error: "Commentaire introuvable ou non autorisé." }, 404);
    }
    return json({ ok: true, playlists: await playlistRows(db, null, user.id) });
  }

  const playlist = await ownedPlaylist(db, playlistId, user.id);
  if (!playlist) {
    return json({ error: "Playlist introuvable ou non autorisée." }, 404);
  }

  if (action === "delete-playlist") {
    await db.batch([
      db.prepare("DELETE FROM community_playlist_tracks WHERE playlist_id = ?").bind(playlistId),
      db.prepare("DELETE FROM community_playlists WHERE id = ?").bind(playlistId),
    ]);
    return json({ ok: true, playlists: await playlistRows(db, user.id, user.id) });
  }

  if (action === "update-playlist") {
    const name = normalizeName(body.name || playlist.name);
    const trackIds = Array.isArray(body.trackIds) ? [...new Set(body.trackIds.map((id) => String(id).slice(0, 180)))].slice(0, 80) : [];
    const coverUrl = normalizeCover(body.coverUrl === undefined ? playlist.cover_url : body.coverUrl);
    if (name.length < 2) {
      return json({ error: "Le nom de la playlist est trop kourt." }, 400);
    }
    if (!isValidCover(coverUrl)) {
      return json({ error: "La pochette est invalide ou trop lourde." }, 400);
    }
    const now = new Date().toISOString();
    const trackStatements = [
      db.prepare("DELETE FROM community_playlist_tracks WHERE playlist_id = ?").bind(playlistId),
      ...trackIds.map((trackId, index) => db.prepare("INSERT INTO community_playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)").bind(playlistId, trackId, index)),
    ];
    try {
      await db.batch([
        db.prepare("UPDATE community_playlists SET name = ?, cover_url = ?, updated_at = ? WHERE id = ?").bind(name, coverUrl, now, playlistId),
        ...trackStatements,
      ]);
    } catch (error) {
      if (!/cover_url|no such column/i.test(String(error?.message || error))) {
        throw error;
      }
      if (coverUrl) {
        return json({ error: "La colonne des pochettes D1 n’est pas encore activée. Exécute community-playlist-upgrade.sql." }, 503);
      }
      await db.batch([
        db.prepare("UPDATE community_playlists SET name = ?, updated_at = ? WHERE id = ?").bind(name, now, playlistId),
        ...trackStatements,
      ]);
    }
    return json({ ok: true, playlists: await playlistRows(db, user.id, user.id) });
  }

  return json({ error: "Action inconnue." }, 400);
}
