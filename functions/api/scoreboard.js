const SCOREBOARD_KEY = "minigame-scoreboard";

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

function isAuthorized(env, username, password) {
  const expectedUser = env.ADMIN_USER || "admin";
  return Boolean(env.ADMIN_PASSWORD && username === expectedUser && password === env.ADMIN_PASSWORD);
}

function normalizePseudo(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 24);
}

function sortScores(scores) {
  return scores
    .sort((a, b) => b.score - a.score || new Date(a.updatedAt) - new Date(b.updatedAt))
    .slice(0, 100);
}

async function readScores(env) {
  if (!env.PRODUCTS_KV) {
    return [];
  }

  return (await env.PRODUCTS_KV.get(SCOREBOARD_KEY, "json")) || [];
}

export async function onRequestGet({ env }) {
  if (!env.PRODUCTS_KV) {
    return json({ scores: [], configured: false });
  }

  const scores = sortScores(await readScores(env));
  return json({ scores, configured: true });
}

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  const pseudo = normalizePseudo(body.pseudo);
  const score = Math.max(0, Number.parseInt(body.score, 10) || 0);

  if (!pseudo) {
    return json({ error: "Pseudo required" }, 400);
  }

  const scores = await readScores(env);
  const existingIndex = scores.findIndex((entry) => entry.pseudo.toLowerCase() === pseudo.toLowerCase());
  const existing = existingIndex >= 0 ? scores[existingIndex] : null;

  if (existing && score <= existing.score) {
    return json({ accepted: false, previous: existing, scores: sortScores(scores) });
  }

  const entry = {
    pseudo,
    score,
    updatedAt: new Date().toISOString(),
  };

  if (existingIndex >= 0) {
    scores[existingIndex] = entry;
  } else {
    scores.push(entry);
  }

  const sortedScores = sortScores(scores);
  await env.PRODUCTS_KV.put(SCOREBOARD_KEY, JSON.stringify(sortedScores));

  return json({ accepted: true, previous: existing, entry, scores: sortedScores });
}

export async function onRequestDelete({ request, env }) {
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  if (!isAuthorized(env, body.username, body.password)) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (body.pseudo) {
    const pseudo = normalizePseudo(body.pseudo).toLowerCase();
    const scores = (await readScores(env)).filter((entry) => entry.pseudo.toLowerCase() !== pseudo);
    await env.PRODUCTS_KV.put(SCOREBOARD_KEY, JSON.stringify(sortScores(scores)));
    return json({ ok: true, scores: sortScores(scores) });
  }

  await env.PRODUCTS_KV.delete(SCOREBOARD_KEY);
  return json({ ok: true, scores: [] });
}
