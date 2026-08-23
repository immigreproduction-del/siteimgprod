import { authenticatedCommunityUser } from "../api/_security.js";

const PRIVATE_PLAYERS = new Set(["luigi", "louisdegigi"]);

function normalizeIdentity(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function accessPage(status, title, copy) {
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#050520"><title>${title}</title><style>html,body{min-height:100%;margin:0}body{display:grid;place-items:center;background:#030318;color:#fff;font-family:Arial,sans-serif;text-align:center;padding:24px;box-sizing:border-box}.card{width:min(520px,100%);padding:36px;border:1px solid #36caff;border-radius:8px;background:#090833;box-shadow:0 0 45px #6a2cff55}.logo{width:96px;border-radius:50%;box-shadow:0 0 32px #8e3dff}h1{margin:22px 0 10px;font-size:clamp(28px,7vw,48px)}p{color:#c9c8e8;line-height:1.6}a{display:inline-block;margin-top:18px;padding:14px 22px;border-radius:5px;background:#ffb700;color:#070414;font-weight:900;text-decoration:none;text-transform:uppercase}</style></head><body><main class="card"><img class="logo" src="/kafpoints-web/assets/logo.jpg" alt=""><h1>${title}</h1><p>${copy}</p><a href="/account">Se konnecter</a></main></body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export async function onRequest(context) {
  const user = await authenticatedCommunityUser(context.request, context.env);
  if (!user) return accessPage(401, "Plateau privé", "Konnecte-toi avec ton kompte Immigré Production pour entrer sur le plateau.");

  const identities = [user.username, user.displayName].map(normalizeIdentity);
  if (!identities.some((identity) => PRIVATE_PLAYERS.has(identity))) {
    return accessPage(403, "Bêta privée", "Qui veut gagner des Kafpoints est réservé à Luigi pendant les essais.");
  }

  const response = await context.next();
  const secured = new Response(response.body, response);
  secured.headers.set("Cache-Control", "private, no-store");
  secured.headers.set("X-Robots-Tag", "noindex, nofollow");
  return secured;
}
