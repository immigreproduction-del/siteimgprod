import { authenticatedCommunityUser, rateLimit, sameOriginError } from "./_security.js";
import { linkedAvatarUrl } from "./_avatars.js";
import { mondeLevel } from "./_monde.js";

// Ticket d'entrée pour le serveur online (autre compte Cloudflare, sans accès à cette base) :
// il prouve qui est le joueur pendant deux minutes, le temps d'ouvrir la connexion.
const TICKET_SECONDS = 120;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

const base64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

async function sign(payload, secret) {
  const encoder = new TextEncoder();
  const body = base64Url(encoder.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return `${body}.${base64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(body)))}`;
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.ONLINE_TICKET_SECRET || !env.IMMIGRE_DB) return json({ error: "Le mode online est indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "online-ticket", limit: 20, windowSeconds: 60, subject: user.id });
  if (limited) return limited;

  const profile = await env.IMMIGRE_DB.prepare("SELECT COALESCE(display_name, username) AS name, avatar_url FROM community_users WHERE id = ?").bind(user.id).first();
  const ticket = await sign({
    sub: String(user.id),
    name: String(profile?.name || user.username || "Membre").slice(0, 40),
    avatar: linkedAvatarUrl(profile?.avatar_url, user.id).slice(0, 400),
    lvl: await mondeLevel(env.IMMIGRE_DB, user.id),   // niveau du Kafmonde, affiché à côté du pseudo
    exp: Math.floor(Date.now() / 1000) + TICKET_SECONDS,
  }, env.ONLINE_TICKET_SECRET);
  return json({ ticket, expiresIn: TICKET_SECONDS });
}
