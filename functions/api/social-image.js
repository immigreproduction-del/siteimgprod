const CLOUDINARY_HOST = "res.cloudinary.com";

function errorResponse(status) {
  return new Response("Image indisponible", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function onRequestGet({ request }) {
  const source = new URL(request.url).searchParams.get("source") || "";
  let target;
  try {
    target = new URL(source);
  } catch {
    return errorResponse(400);
  }

  if (target.protocol !== "https:" || target.hostname !== CLOUDINARY_HOST || !target.pathname.includes("/image/upload/")) {
    return errorResponse(403);
  }

  let upstream;
  try {
    upstream = await fetch(target.toString(), {
      headers: { Accept: "image/avif,image/webp,image/jpeg,image/png,image/gif,*/*;q=0.8" },
      cf: { cacheEverything: true, cacheTtl: 86400 },
    });
  } catch {
    return errorResponse(502);
  }
  if (!upstream.ok || !String(upstream.headers.get("Content-Type") || "").startsWith("image/")) {
    return errorResponse(upstream.status || 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") || "image/jpeg",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
