import { clientIdentifier, rateLimit, sameOriginError } from "./_security.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function clean(value, maxLength) {
  return String(value || "").trim().replace(/\r\n?/g, "\n").slice(0, maxLength);
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  const limited = await rateLimit(request, env, { scope: "contact", limit: 5, windowSeconds: 3600, subject: clientIdentifier(request) });
  if (limited) return limited;

  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > 32000) return json({ error: "Message trop volumineux." }, 413);
  const accessKey = String(env.SPLITFORMS_ACCESS_KEY || "").trim();
  if (!accessKey) return json({ error: "Le formulaire de contact n'est pas configuré." }, 503);

  let incoming;
  try {
    incoming = await request.formData();
  } catch {
    return json({ error: "Formulaire invalide." }, 400);
  }
  if (clean(incoming.get("botcheck"), 200)) return json({ ok: true });

  const name = clean(incoming.get("name"), 80);
  const email = clean(incoming.get("email"), 254);
  const subject = clean(incoming.get("subject"), 120);
  const message = clean(incoming.get("message"), 4000);
  if (!name || !subject || message.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Les informations du formulaire sont invalides." }, 400);
  }

  const outgoing = new FormData();
  outgoing.set("access_key", accessKey);
  outgoing.set("_to", "immigreproduction@gmail.com");
  outgoing.set("name", name);
  outgoing.set("email", email);
  outgoing.set("subject", subject);
  outgoing.set("message", message);
  outgoing.set("botcheck", "");
  const response = await fetch("https://splitforms.com/api/submit", {
    method: "POST",
    body: outgoing,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) return json({ error: "Envoi momentanément indisponible." }, 502);
  return json({ ok: true });
}
