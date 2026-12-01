import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { buyProduct, makeWish, mondeLeaderboard, mondeState, orderDrink, orderEffect, signOnline } from "./_monde.js";

// Kafmonde : GET = mon XP, mon solde de Kafpoints et la carte du KafBar (?vue=classement : le classement XP) ; POST = commander un verre, un
// effet du DJ, ou payer un vœu dans le bassin de l'Oasis.
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  // ?vue=classement : le classement XP de tout le Kafmonde (la fiche XP du monde, hud.js).
  if (new URL(request.url).searchParams.get("vue") === "classement") return json(await mondeLeaderboard(env.IMMIGRE_DB, user.id));
  return json(await mondeState(env.IMMIGRE_DB, user.id));
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.IMMIGRE_DB || !env.ONLINE_TICKET_SECRET) return json({ error: "Le KafBar est fermé pour l'instant." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const body = await readLimitedJson(request, 2048);
  if (body.action !== "order" && body.action !== "effect" && body.action !== "wish" && body.action !== "buy") return json({ error: "Action inconnue." }, 400);
  // Les vœux ont leur propre limite : jeter des pièces ne ferme pas le bar.
  const wish = body.action === "wish";
  const shop = body.action === "buy";
  const limited = await rateLimit(request, env, { scope: wish ? "monde-wish" : shop ? "monde-shop" : "monde-bar", limit: shop ? 40 : 12, windowSeconds: 60, subject: user.id });
  if (limited) return json({ error: wish ? "Doucement avec les pièces." : shop ? "Doucement dans les rayons." : "Doucement au comptoir." }, 429);
  try {
    if (wish) return json({ ok: true, ...(await makeWish(env.IMMIGRE_DB, user.id)) });
    if (shop) return json({ ok: true, ...(await buyProduct(env.IMMIGRE_DB, user.id, String(body.item || ""))), item: String(body.item || "") });
    if (body.action === "effect") {
      const { effect, receipt, balance } = await orderEffect(env.IMMIGRE_DB, user.id, String(body.item || ""), String(body.map || ""));
      return json({ ok: true, item: effect.id, balance, receipt: await signOnline(receipt, env.ONLINE_TICKET_SECRET) });
    }
    const { drink, receipt, balance } = await orderDrink(env.IMMIGRE_DB, user.id, String(body.item || ""), String(body.map || ""), String(body.to || ""));
    return json({ ok: true, item: drink.id, balance, receipt: await signOnline(receipt, env.ONLINE_TICKET_SECRET) });
  } catch (error) {
    return json({ error: String(error?.message || "Commande impossible.") }, 400);
  }
}
