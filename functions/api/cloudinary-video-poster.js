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

export function validCloudinaryVideoSource(value) {
  const source = String(value || "").trim();
  if (!source || source.length > MAX_SOURCE_LENGTH) return null;
  try {
    const url = new URL(source);
    return url.protocol === "https:"
      && url.hostname === CLOUDINARY_HOST
      && /\/video\/upload\//i.test(url.pathname)
      ? url
      : null;
  } catch {
    return null;
  }
}

export function cloudinaryVideoPosterUrl(source) {
  const marker = "/video/upload/";
  const markerIndex = source.pathname.indexOf(marker);
  if (markerIndex < 0) return null;
  const prefix = source.pathname.slice(0, markerIndex + marker.length);
  const path = source.pathname.slice(markerIndex + marker.length);
  const segments = path.split("/").filter(Boolean);
  if (!segments.length) return null;
  const versionIndex = segments.findIndex((segment) => /^v\d+$/i.test(segment));
  const assetSegments = versionIndex >= 0 ? segments.slice(versionIndex) : segments;
  const lastIndex = assetSegments.length - 1;
  const assetName = assetSegments[lastIndex].replace(/\.(mp4|webm|mov|m4v)$/i, "");
  assetSegments[lastIndex] = `${assetName}.jpg`;
  const poster = new URL(source.toString());
  poster.pathname = `${prefix}so_0,f_jpg,q_auto/${assetSegments.join("/")}`;
  return poster;
}

export async function onRequestGet({ request }) {
  const source = validCloudinaryVideoSource(new URL(request.url).searchParams.get("source"));
  if (!source) return json({ error: "Invalid video source" }, 400);
  const poster = cloudinaryVideoPosterUrl(source);
  if (!poster) return json({ error: "Invalid video poster" }, 400);

  try {
    const upstream = await fetch(poster, {
      headers: { "User-Agent": "Immigre-App-Video-Poster/1.0" },
      cf: { cacheEverything: true, cacheTtl: 7 * 24 * 60 * 60 },
    });
    const contentType = String(upstream.headers.get("Content-Type") || "").toLowerCase();
    if (!upstream.ok || !contentType.startsWith("image/")) {
      return json({ error: "Video poster unavailable" }, 502);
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
    return json({ error: "Video poster temporarily unavailable" }, 502);
  }
}
