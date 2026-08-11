import { constantTimeEqual, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";

const RADIO_QUEUE_KEY = "radio-request-queue";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function cleanPseudo(value) {
  return String(value || "Anonyme").trim().replace(/\s+/g, " ").slice(0, 24) || "Anonyme";
}

function cleanUrl(value) {
  const rawUrl = String(value || "").trim();
  const parsedUrl = new URL(rawUrl);
  const host = parsedUrl.hostname.toLowerCase();
  const trustedHost = host === "youtube.com"
    || host.endsWith(".youtube.com")
    || host === "youtu.be"
    || host === "soundcloud.com"
    || host.endsWith(".soundcloud.com");
  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || parsedUrl.port || !trustedHost) throw new Error("Invalid url");
  parsedUrl.hash = "";
  return parsedUrl.toString().slice(0, 500);
}

function isBrowserRequest(request) {
  const site = String(request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  const origin = request.headers.get("Origin");
  return site === "same-origin" || Boolean(origin && origin === new URL(request.url).origin);
}

async function isAuthorizedWriter(request, env) {
  if (isBrowserRequest(request)) return !sameOriginError(request);
  const secret = String(env.RADIO_QUEUE_SECRET || "");
  return secret.length >= 32 && constantTimeEqual(request.headers.get("x-radio-secret") || "", secret);
}

async function readQueue(env) {
  if (!env.PRODUCTS_KV) {
    return [];
  }

  return (await env.PRODUCTS_KV.get(RADIO_QUEUE_KEY, "json")) || [];
}

export async function onRequestGet({ env }) {
  if (!env.PRODUCTS_KV) {
    return json({ queue: [], configured: false });
  }

  return json({ queue: await readQueue(env), configured: true });
}

export async function onRequestPost({ request, env }) {
  const body = await readLimitedJson(request, 4096);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  const limited = await rateLimit(request, env, { scope: "radio-post", limit: 20, windowSeconds: 60 });
  if (limited) return limited;
  if (!(await isAuthorizedWriter(request, env))) {
    return json({ error: "Unauthorized" }, 401);
  }

  let url;
  try {
    url = cleanUrl(body.url);
  } catch {
    return json({ error: "Invalid url" }, 400);
  }

  const queue = await readQueue(env);
  queue.push({
    id: crypto.randomUUID(),
    pseudo: cleanPseudo(body.pseudo),
    url,
    createdAt: new Date().toISOString(),
  });

  const nextQueue = queue.slice(-80);
  await env.PRODUCTS_KV.put(RADIO_QUEUE_KEY, JSON.stringify(nextQueue));

  return json({ ok: true, queue: nextQueue });
}

export async function onRequestDelete({ request, env }) {
  const body = await readLimitedJson(request, 4096);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  const limited = await rateLimit(request, env, { scope: "radio-delete", limit: 30, windowSeconds: 60 });
  if (limited) return limited;
  if (!(await isAuthorizedWriter(request, env))) return json({ error: "Unauthorized" }, 401);

  const queue = await readQueue(env);
  const nextQueue = body.mode === "all" ? [] : queue.slice(1);
  await env.PRODUCTS_KV.put(RADIO_QUEUE_KEY, JSON.stringify(nextQueue));

  return json({ ok: true, queue: nextQueue });
}
