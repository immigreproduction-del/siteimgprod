const CLOUDINARY_HOST = "res.cloudinary.com";
const MAX_SOURCE_LENGTH = 1800;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export function validCloudinaryImageSource(value) {
  const source = String(value || "").trim();
  if (!source || source.length > MAX_SOURCE_LENGTH) return null;
  try {
    const url = new URL(source);
    return url.protocol === "https:"
      && url.hostname === CLOUDINARY_HOST
      && /\/image\/upload\//i.test(url.pathname)
      ? url
      : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request }) {
  const source = validCloudinaryImageSource(new URL(request.url).searchParams.get("source"));
  if (!source) return json({ error: "Invalid image source" }, 400);

  try {
    const upstream = await fetch(source, {
      headers: { "User-Agent": "Immigre-App-Image-Cache/1.0" },
      cf: { cacheEverything: true, cacheTtl: 7 * 24 * 60 * 60 },
    });
    const contentType = String(upstream.headers.get("Content-Type") || "").toLowerCase();
    if (!upstream.ok || !contentType.startsWith("image/")) {
      return json({ error: "Image unavailable" }, 502);
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return json({ error: "Image temporarily unavailable" }, 502);
  }
}
