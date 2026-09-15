const RATE_LIMIT_TABLE = "security_rate_limits";
const memoryLimits = new Map();
let rateLimitSchemaReady = false;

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

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function sha256(value) {
  const input = new TextEncoder().encode(String(value || ""));
  return bytesToBase64Url(await crypto.subtle.digest("SHA-256", input));
}

export async function readLimitedJson(request, maxBytes = 64 * 1024) {
  const limit = Math.max(1024, Number(maxBytes) || 64 * 1024);
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > limit || !request.body) return {};
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel("Request body too large");
        return {};
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return {};
  }
}

export async function constantTimeEqual(left, right) {
  const leftHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(left || ""))));
  const rightHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(right || ""))));
  let difference = leftHash.length ^ rightHash.length;
  for (let index = 0; index < Math.max(leftHash.length, rightHash.length); index += 1) {
    difference |= (leftHash[index] || 0) ^ (rightHash[index] || 0);
  }
  return difference === 0;
}

export function clientIdentifier(request) {
  const forwarded = String(request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "")
    .split(",")[0]
    .trim();
  return forwarded || "unknown";
}

export function sameOriginError(request) {
  const fetchSite = String(request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  if (fetchSite === "cross-site") return json({ error: "Cross-site request rejected" }, 403);

  const origin = request.headers.get("Origin");
  if (!origin) return null;
  try {
    return origin === new URL(request.url).origin
      ? null
      : json({ error: "Cross-site request rejected" }, 403);
  } catch {
    return json({ error: "Invalid request origin" }, 400);
  }
}

async function ensureRateLimitSchema(db) {
  if (rateLimitSchemaReady || !db) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ${RATE_LIMIT_TABLE} (
      bucket_key TEXT PRIMARY KEY,
      window_start INTEGER NOT NULL,
      count INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `).run();
  rateLimitSchemaReady = true;
}

function memoryRateLimit(key, windowStart, limit, now) {
  const current = memoryLimits.get(key);
  const nextCount = current?.windowStart === windowStart ? current.count + 1 : 1;
  memoryLimits.set(key, { windowStart, count: nextCount, updatedAt: now });
  if (memoryLimits.size > 2000) {
    for (const [entryKey, value] of memoryLimits) {
      if (now - value.updatedAt > 60 * 60 * 1000) memoryLimits.delete(entryKey);
    }
  }
  return nextCount > limit;
}

export async function rateLimit(request, env, {
  scope,
  limit,
  windowSeconds,
  subject = clientIdentifier(request),
} = {}) {
  const safeScope = String(scope || "api").slice(0, 80);
  const safeSubject = String(subject || "unknown").slice(0, 200);
  const max = Math.max(1, Number(limit) || 1);
  const windowMs = Math.max(1, Number(windowSeconds) || 60) * 1000;
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = await sha256(`${safeScope}:${safeSubject}`);
  let blocked = false;

  if (env.IMMIGRE_DB) {
    try {
      await ensureRateLimitSchema(env.IMMIGRE_DB);
      await env.IMMIGRE_DB.prepare(`
        INSERT INTO ${RATE_LIMIT_TABLE} (bucket_key, window_start, count, updated_at)
        VALUES (?, ?, 1, ?)
        ON CONFLICT(bucket_key) DO UPDATE SET
          count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
          window_start = excluded.window_start,
          updated_at = excluded.updated_at
      `).bind(key, windowStart, now).run();
      const row = await env.IMMIGRE_DB.prepare(`SELECT count FROM ${RATE_LIMIT_TABLE} WHERE bucket_key = ?`).bind(key).first();
      blocked = Number(row?.count || 0) > max;
    } catch {
      blocked = memoryRateLimit(key, windowStart, max, now);
    }
  } else {
    blocked = memoryRateLimit(key, windowStart, max, now);
  }

  if (!blocked) return null;
  const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
  return json({ error: "Too many requests", retryAfter }, 429, { "Retry-After": String(retryAfter) });
}

function readCookie(request, name) {
  const cookies = request.headers.get("Cookie") || "";
  const entry = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

export async function authenticatedCommunityUser(request, env) {
  const token = readCookie(request, "immigre_session");
  if (!token || !env.IMMIGRE_DB) return null;
  const tokenHash = await sha256(token);
  return env.IMMIGRE_DB.prepare(`
    SELECT u.id, u.username
    FROM community_sessions s
    JOIN community_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
    LIMIT 1
  `).bind(tokenHash, Date.now()).first();
}

export async function adminAuthorized(env, username, password) {
  if (!env.ADMIN_PASSWORD) return false;
  const userMatches = await constantTimeEqual(username, env.ADMIN_USER || "admin");
  const passwordMatches = await constantTimeEqual(password, env.ADMIN_PASSWORD);
  return userMatches && passwordMatches;
}

async function enrolledAdminId(db) {
  if (!db) return "";
  try {
    const owner = await db.prepare("SELECT user_id FROM community_admin_owner WHERE singleton = 1 LIMIT 1").first();
    return String(owner?.user_id || "");
  } catch (error) {
    if (/no such table/i.test(String(error?.message || error))) return "";
    throw error;
  }
}

export async function adminMemberState(request, env) {
  const user = await authenticatedCommunityUser(request, env);
  const ownerId = user ? await enrolledAdminId(env.IMMIGRE_DB) : "";
  const authorized = Boolean(user && ownerId === String(user.id));
  const eligible = authorized || String(user?.username || "").trim().toLowerCase() === "luigi";
  return {
    user: eligible ? user : null,
    eligible,
    enrolled: Boolean(eligible && ownerId),
    authorized,
  };
}

export async function adminRequestIdentity(request, env, username, password) {
  if (await adminAuthorized(env, username, password)) {
    return { actor: String(username || env.ADMIN_USER || "admin"), method: "password" };
  }
  const state = await adminMemberState(request, env);
  return state.authorized ? { actor: state.user.username, method: "member-session", userId: state.user.id } : null;
}

export function secureApiResponse(response) {
  const next = new Response(response.body, response);
  next.headers.set("X-Content-Type-Options", "nosniff");
  next.headers.set("X-XSS-Protection", "0");
  next.headers.set("X-Frame-Options", "DENY");
  next.headers.set("Strict-Transport-Security", "max-age=31536000");
  next.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  next.headers.set("Referrer-Policy", "no-referrer");
  next.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(), payment=(), usb=()");
  next.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  return next;
}
