import { authenticatedCommunityUser } from "../api/_security.js";

const PRIVATE_PLAYERS = new Set(["luigi", "louisdegigi"]);

export function normalizeIdentity(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function accessPage(status, title, copy) {
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#090b0f"><title>${title}</title><style>html,body{min-height:100%;margin:0}body{display:grid;place-items:center;background:#090b0f;color:#f6f0df;font-family:Arial,sans-serif;text-align:center;padding:24px;box-sizing:border-box}.panel{width:min(520px,100%);padding:36px;border:1px solid #f2bd3f;border-radius:6px;background:#12161b;box-shadow:0 24px 70px #0009}.logo{width:82px;height:82px;object-fit:cover;border:1px solid #f2bd3f;border-radius:50%}small{color:#22c7b8;font-weight:900}h1{margin:16px 0 10px;font-family:Georgia,serif;font-size:clamp(30px,7vw,48px)}p{color:#aab2b8;line-height:1.6}a{display:inline-block;margin-top:18px;padding:14px 22px;border-radius:4px;background:#f2bd3f;color:#171208;font-weight:900;text-decoration:none;text-transform:uppercase}</style></head><body><main class="panel"><img class="logo" src="/assets/logos/immigre-production-logo.png" alt=""><p><small>KAFCASE · BÊTA PRIVÉE</small></p><h1>${title}</h1><p>${copy}</p><a href="${status === 401 ? "/account" : "/game"}">${status === 401 ? "Se konnecter" : "Retour aux jeux"}</a></main></body></html>`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function onRequest(context) {
  const user = await authenticatedCommunityUser(context.request, context.env);
  if (!user) return accessPage(401, "Plateau privé", "Konnecte-toi avec ton kompte Immigré Production pour entrer sur le plateau.");
  if (!PRIVATE_PLAYERS.has(normalizeIdentity(user.username))) {
    return accessPage(403, "Le banquier ne t'attend pas encore", "Kafcase est actuellement réservé à Luigi pendant sa bêta privée.");
  }

  const response = await context.next();
  const secured = new Response(response.body, response);
  secured.headers.set("Cache-Control", "private, no-store");
  secured.headers.set("X-Robots-Tag", "noindex, nofollow");
  return secured;
}
