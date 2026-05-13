const PRODUCT_KEY = "store-products";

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

function cleanProduct(product) {
  return {
    name: String(product.name || "").slice(0, 120),
    kind: String(product.kind || "").slice(0, 80),
    price: String(product.price || "").slice(0, 40),
    image: String(product.image || "").slice(0, 240),
    description: String(product.description || "").slice(0, 240),
  };
}

export async function onRequestGet({ env }) {
  if (!env.PRODUCTS_KV) {
    return json({ products: null, configured: false });
  }

  const storedProducts = await env.PRODUCTS_KV.get(PRODUCT_KEY, "json");
  return json({ products: storedProducts || null, configured: true });
}

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  if (!isAuthorized(env, body.username, body.password)) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (body.dryRun) {
    return json({ ok: true });
  }

  if (!Array.isArray(body.products)) {
    return json({ error: "Invalid products" }, 400);
  }

  const products = body.products.slice(0, 80).map(cleanProduct);
  await env.PRODUCTS_KV.put(PRODUCT_KEY, JSON.stringify(products));

  return json({ ok: true, products });
}

export async function onRequestDelete({ request, env }) {
  const body = await readJson(request);

  if (!env.PRODUCTS_KV) {
    return json({ error: "KV binding missing" }, 500);
  }

  if (!isAuthorized(env, body.username, body.password)) {
    return json({ error: "Unauthorized" }, 401);
  }

  await env.PRODUCTS_KV.delete(PRODUCT_KEY);
  return json({ ok: true });
}
