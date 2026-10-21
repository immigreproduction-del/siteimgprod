import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { mondeState, orderDrink, orderEffect, signOnline } from "./_monde.js";

// Kafmonde : GET = mon niveau, mon solde de Kafpoints et la carte du KafBar ; POST = commander un verre.
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  if (!env.IMMIGRE_DB) return json({ error: "Base communautaire indisponible." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  return json(await mondeState(env.IMMIGRE_DB, user.id));
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request); if (originError) return originError;
  if (!env.IMMIGRE_DB || !env.ONLINE_TICKET_SECRET) return json({ error: "Le KafBar est fermé pour l'instant." }, 503);
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Konnection requise." }, 401);
  const limited = await rateLimit(request, env, { scope: "monde-bar", limit: 12, windowSeconds: 60, subject: user.id });
  if (limited) return json({ error: "Doucement au comptoir." }, 429);
  const body = await readLimitedJson(request, 2048);
  if (body.action !== "order" && body.action !== "effect") return json({ error: "Action inconnue." }, 400);
  try {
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
