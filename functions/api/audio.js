const SOURCE_HOST = "api-v2.soundcloud.com";

function response(message, status, headers = {}) {
  return new Response(message, { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

function validSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === SOURCE_HOST && url.pathname.startsWith("/media/") ? url : null;
  } catch {
    return null;
  }
}

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const source = validSource(requestUrl.searchParams.get("source"));
  if (!source) return response(JSON.stringify({ error: "Invalid audio source" }), 400);

  try {
    const resolver = await fetch(source, { headers: { "User-Agent": "Mozilla/5.0 ImmigreProductionApp/1.0" } });
    if (!resolver.ok) return response(JSON.stringify({ error: "SoundCloud stream unavailable" }), 502);
    const payload = await resolver.json();
    const signedUrl = new URL(payload.url);
    if (signedUrl.protocol !== "https:" || !signedUrl.hostname.endsWith("sndcdn.com")) {
      return response(JSON.stringify({ error: "Invalid signed audio URL" }), 502);
    }

    const headers = {};
    const range = request.headers.get("Range");
    if (range) headers.Range = range;
    const stream = await fetch(signedUrl, { headers });
    if (!stream.ok && stream.status !== 206) return response(JSON.stringify({ error: "Audio fetch failed" }), 502);

    return new Response(stream.body, {
      status: stream.status,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Accept-Ranges": stream.headers.get("Accept-Ranges") || "bytes",
        "Cache-Control": "no-store",
        "Content-Length": stream.headers.get("Content-Length") || "",
        "Content-Range": stream.headers.get("Content-Range") || "",
        "Content-Type": stream.headers.get("Content-Type") || "audio/mpeg",
      },
    });
  } catch (error) {
    return response(JSON.stringify({ error: String(error?.message || error) }), 502);
  }
}
