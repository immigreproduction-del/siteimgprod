const ALLOWED_HOST = "res.cloudinary.com";

function json(message, status = 400) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const rawTarget = requestUrl.searchParams.get("url") || "";
  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return json("URL média invalide.");
  }

  if (target.protocol !== "https:" || target.hostname !== ALLOWED_HOST || !target.pathname.includes("/image/upload/")) {
    return json("Source média non autorisée.", 403);
  }

  const upstream = await fetch(target.toString(), {
    headers: { Accept: "image/avif,image/webp,image/jpeg,image/png,image/gif,*/*;q=0.8" },
    cf: { cacheEverything: true, cacheTtl: 86400 },
  });
  if (!upstream.ok) return new Response("", { status: upstream.status });

  const headers = new Headers(upstream.headers);
  headers.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
  headers.set("Content-Disposition", "inline");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(upstream.body, { status: 200, headers });
}
