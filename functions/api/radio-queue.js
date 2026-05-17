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

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function cleanPseudo(value) {
  return String(value || "Anonyme").trim().replace(/\s+/g, " ").slice(0, 24) || "Anonyme";
}

function cleanUrl(value) {
  const rawUrl = String(value || "").trim();
  const parsedUrl = new URL(rawUrl);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid protocol");
  }
  return parsedUrl.toString().slice(0, 500);
}

function isBotAuthorized(request, env) {
  if (!env.RADIO_QUEUE_SECRET) {
    return true;
  }

  return request.headers.get("x-radio-secret") === env.RADIO_QUEUE_SECRET;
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
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  if (!isBotAuthorized(request, env)) {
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
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  const queue = await readQueue(env);
  const nextQueue = body.mode === "all" ? [] : queue.slice(1);
  await env.PRODUCTS_KV.put(RADIO_QUEUE_KEY, JSON.stringify(nextQueue));

  return json({ ok: true, queue: nextQueue });
}
