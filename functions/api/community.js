const SESSION_COOKIE = "immigre_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 100000;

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

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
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

async function verifyPassword(password, storedHash) {
  try {
    const [saltValue, expected] = String(storedHash).split(".");
    if (!saltValue || !expected) {
      return false;
    }
    const actual = await hashPassword(password, base64UrlToBytes(saltValue));
    return actual === `${saltValue}.${expected}`;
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

async function currentUser(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !env.IMMIGRE_DB) {
    return null;
  }

  const tokenHash = await digest(token);
  const result = await env.IMMIGRE_DB.prepare(`
    SELECT u.id, u.username
    FROM community_sessions s
    JOIN community_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).bind(tokenHash, Date.now()).first();
  return result || null;
}

async function createSession(db, userId) {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = bytesToBase64Url(tokenBytes);
  await db.prepare("INSERT INTO community_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await digest(token), userId, Date.now() + SESSION_MAX_AGE * 1000)
    .run();
  return token;
}

async function playlistRows(db, ownerId = null) {
  const query = ownerId
    ? `SELECT p.id, p.name, p.cover_url, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id WHERE p.owner_id = ? ORDER BY p.updated_at DESC`
    : `SELECT p.id, p.name, p.cover_url, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id ORDER BY p.updated_at DESC`;
  let result;
  try {
    result = ownerId ? await db.prepare(query).bind(ownerId).all() : await db.prepare(query).all();
  } catch (error) {
    if (!/cover_url|no such column/i.test(String(error?.message || error))) {
      throw error;
    }
    const legacyQuery = ownerId
      ? `SELECT p.id, p.name, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id WHERE p.owner_id = ? ORDER BY p.updated_at DESC`
      : `SELECT p.id, p.name, p.owner_id, p.created_at, p.updated_at, u.username FROM community_playlists p JOIN community_users u ON u.id = p.owner_id ORDER BY p.updated_at DESC`;
    result = ownerId ? await db.prepare(legacyQuery).bind(ownerId).all() : await db.prepare(legacyQuery).all();
  }
  const rows = result.results || [];
  if (!rows.length) {
    return [];
  }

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

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    coverUrl: row.cover_url || "",
    ownerId: row.owner_id,
    owner: row.username,
    trackIds: trackMap.get(row.id) || [],
    comments: commentMap.get(row.id) || [],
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

function adminAuthorized(env, username, password) {
  return Boolean(env.ADMIN_PASSWORD && username === (env.ADMIN_USER || "admin") && password === env.ADMIN_PASSWORD);
}

export async function onRequestGet({ request, env }) {
  const databaseError = requireDatabase(env);
  if (databaseError) {
    return databaseError;
  }

  const view = new URL(request.url).searchParams.get("view") || "playlists";
  const user = await currentUser(request, env);
  if (view === "session") {
    return json({ authenticated: Boolean(user), user: user ? { id: user.id, username: user.username } : null });
  }

  if (view === "mine") {
    return user ? json({ user: { id: user.id, username: user.username }, playlists: await playlistRows(env.IMMIGRE_DB, user.id) }) : json({ error: "Authentication required" }, 401);
  }

  return json({ playlists: await playlistRows(env.IMMIGRE_DB), user: user ? { id: user.id, username: user.username } : null });
}

export async function onRequestPost({ request, env }) {
  const databaseError = requireDatabase(env);
  if (databaseError) {
    return databaseError;
  }

  const body = await readJson(request);
  const action = String(body.action || "");
  const db = env.IMMIGRE_DB;

  if (action === "register") {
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
      return json({ error: `Erreur D1 lors de la kréation du kompte. ${message.slice(0, 180) || "Vérifie le binding IMMIGRE_DB et le schéma SQL."}` }, 500);
    }
    const token = await createSession(db, id);
    return json({ ok: true, user: { id, username } }, 201, { "Set-Cookie": sessionCookie(token) });
  }

  if (action === "login") {
    const username = normalizePseudo(body.username);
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
    if (!adminAuthorized(env, body.adminUsername, body.adminPassword)) {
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

  const user = await currentUser(request, env);
  if (!user) {
    return json({ error: "Konnection requise." }, 401);
  }

  if (action === "create-playlist") {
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
    return json({ ok: true, playlists: await playlistRows(db, user.id) }, 201);
  }

  const playlistId = String(body.playlistId || "");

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
    return json({ ok: true, playlists: await playlistRows(db) });
  }

  if (action === "delete-comment") {
    const commentId = String(body.commentId || "");
    const result = await db.prepare("DELETE FROM community_playlist_comments WHERE id = ? AND playlist_id = ? AND user_id = ?")
      .bind(commentId, playlistId, user.id)
      .run();
    if (!result.meta?.changes) {
      return json({ error: "Commentaire introuvable ou non autorisé." }, 404);
    }
    return json({ ok: true, playlists: await playlistRows(db) });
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
    return json({ ok: true, playlists: await playlistRows(db, user.id) });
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
    return json({ ok: true, playlists: await playlistRows(db, user.id) });
  }

  return json({ error: "Action inconnue." }, 400);
}
