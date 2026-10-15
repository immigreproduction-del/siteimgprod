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
    const trustedHost = signedUrl.hostname.endsWith(".sndcdn.com") || signedUrl.hostname.endsWith(".media-streaming.soundcloud.cloud");
    if (signedUrl.protocol !== "https:" || !trustedHost) {
      return response(JSON.stringify({ error: "Invalid signed audio URL" }), 502);
    }
    if (requestUrl.searchParams.get("resolve") === "1") {
      return response(JSON.stringify({ url: signedUrl.href }), 200, { "Cache-Control": "no-store" });
    }

    // The native media element streams from SoundCloud's CDN directly. This
    // keeps Cloudflare out of the audio body and lets installed mobile apps
    // retain playback when they move to the background.
    return new Response(null, {
      status: 307,
      headers: {
        Location: signedUrl.href,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("SoundCloud audio resolution failed", error?.message || error);
    return response(JSON.stringify({ error: "Audio momentanément indisponible." }), 502);
  }
}
