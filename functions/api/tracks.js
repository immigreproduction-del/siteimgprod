import { rateLimit } from "./_security.js";

const TRACKS_KEY = "soundcloud-tracks-cache";
const CACHE_TTL = 120;

const ACCOUNTS = [
  { permalink: "immigreproduction3", account: "Immigré Production 3", accountNumber: 3, tag: "prod-3", activeUploadAccount: true },
  { permalink: "immigreproduction2", account: "Immigré Production 2", accountNumber: 2, tag: "prod-2", activeUploadAccount: false },
  { permalink: "immigreproduction", account: "Immigré Production", accountNumber: 1, tag: "prod-1", activeUploadAccount: false },
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function playerUrl(url) {
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`;
}

function artworkUrl(url) {
  return String(url || "").replace("-large.", "-t500x500.");
}

function progressiveStreamUrl(track, clientId) {
  const transcodings = (Array.isArray(track.media?.transcodings) ? track.media.transcodings : []).filter(item => !item.snipped);
  const progressive = transcodings.find((item) => item.format?.protocol === "progressive" && item.format?.mime_type === "audio/mpeg")
    || transcodings.find((item) => item.format?.protocol === "progressive");
  if (!progressive?.url) return null;
  const separator = progressive.url.includes("?") ? "&" : "?";
  return `${progressive.url}${separator}client_id=${encodeURIComponent(clientId)}`;
}

function nativeStreamUrl(track, clientId) {
  const progressive = progressiveStreamUrl(track, clientId);
  const hls = (track.media?.transcodings || []).find(item => !item.snipped && item.format?.protocol === "hls" && item.format?.mime_type?.startsWith("audio/mp4"))
    || (track.media?.transcodings || []).find(item => !item.snipped && item.format?.protocol === "hls");
  const source = progressive || hls?.url;
  if (!source) return { streamUrl: null, streamFormat: "unavailable" };
  const url = new URL(source);
  url.searchParams.set("client_id", clientId);
  if (track.track_authorization) url.searchParams.set("track_authorization", track.track_authorization);
  const streamFormat = progressive ? "mp3" : "hls";
  return { streamUrl: `/api/audio?source=${encodeURIComponent(url.href)}&format=${streamFormat}`, streamFormat };
}

function hydrationFromHtml(html) {
  const match = html.match(/window\.__sc_hydration\s*=\s*(\[.*?\]);<\/script>/s);
  if (!match) {
    throw new Error("SoundCloud hydration missing");
  }
  return JSON.parse(match[1]);
}

function hydrationData(items, name) {
  return items.find((item) => item.hydratable === name)?.data;
}

async function fetchAccountMeta(permalink) {
  const response = await fetch(`https://soundcloud.com/${permalink}/tracks`, {
    headers: { "User-Agent": "Mozilla/5.0 ImmigreProductionSite/1.0" },
  });
  if (!response.ok) {
    throw new Error(`SoundCloud profile failed: ${permalink}`);
  }

  const hydration = hydrationFromHtml(await response.text());
  const client = hydrationData(hydration, "apiClient");
  const user = hydrationData(hydration, "user");
  if (!client?.id || !user?.id) {
    throw new Error(`SoundCloud profile incomplete: ${permalink}`);
  }

  return { clientId: client.id, userId: user.id };
}

async function fetchAccountTracks(account) {
  const { clientId, userId } = await fetchAccountMeta(account.permalink);
  let nextUrl = `https://api-v2.soundcloud.com/users/${userId}/tracks?client_id=${clientId}&limit=50&offset=0&linked_partitioning=1`;
  const tracks = [];

  while (nextUrl) {
    const response = await fetch(nextUrl, { headers: { "User-Agent": "Mozilla/5.0 ImmigreProductionSite/1.0" } });
    if (!response.ok) {
      throw new Error(`SoundCloud tracks failed: ${account.permalink}`);
    }

    const data = await response.json();
    const collection = Array.isArray(data.collection) ? data.collection : [];
    tracks.push(...collection.filter((track) => track.kind === "track" && track.permalink_url));
    nextUrl = data.next_href ? `${data.next_href}&client_id=${clientId}` : "";
  }

  return tracks.map((track) => ({
    id: `${account.tag}-${track.permalink || track.id}`,
    soundcloudId: String(track.id || ""),
    title: track.title || "Titre SoundCloud",
    tag: account.tag,
    account: account.account,
    accountNumber: account.accountNumber,
    activeUploadAccount: account.activeUploadAccount,
    date: track.display_date || track.created_at || new Date().toISOString(),
    plays: Number(track.playback_count || 0),
    // SoundCloud exposes the authoritative duration in milliseconds. Keep it
    // in the catalogue because redirected CDN streams can report Infinity (or
    // no duration at all) in Android WebView and iOS standalone mode.
    durationMs: Math.max(0, Number(track.duration || 0)),
    artwork: artworkUrl(track.artwork_url || track.user?.avatar_url),
    srcUrl: track.permalink_url,
    ...nativeStreamUrl(track, clientId),
    src: playerUrl(track.permalink_url),
  }));
}

async function refreshTracks(env) {
  const tracks = (await Promise.all(ACCOUNTS.map(fetchAccountTracks))).flat();
  tracks.sort((a, b) => b.accountNumber - a.accountNumber || new Date(b.date) - new Date(a.date));

  const payload = { schemaVersion: 2, updatedAt: new Date().toISOString(), tracks };
  if (env.PRODUCTS_KV) {
    await env.PRODUCTS_KV.put(TRACKS_KEY, JSON.stringify(payload), { expirationTtl: 60 * 60 * 24 * 7 });
  }
  return payload;
}

export async function getTrackCatalog(env, { forceRefresh = false } = {}) {
  const cached = env.PRODUCTS_KV ? await env.PRODUCTS_KV.get(TRACKS_KEY, "json") : null;
  const cachedHasDurations = cached?.tracks?.every((track) => Number(track.durationMs || 0) > 0);
  const cachedHasSourceIds = cached?.tracks?.every((track) => String(track.soundcloudId || "").length > 0);
  if (cached?.schemaVersion === 2 && cached?.tracks?.length && cachedHasDurations && cachedHasSourceIds && !forceRefresh) return cached;
  try {
    return await refreshTracks(env);
  } catch (error) {
    if (cached?.tracks?.length) return cached;
    throw error;
  }
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";
  if (forceRefresh) {
    const limited = await rateLimit(request, env, { scope: "tracks-refresh", limit: 3, windowSeconds: 600 });
    if (limited) return limited;
  }
  const cached = env.PRODUCTS_KV ? await env.PRODUCTS_KV.get(TRACKS_KEY, "json") : null;
  const cacheAge = cached?.updatedAt ? (Date.now() - Date.parse(cached.updatedAt)) / 1000 : Number.POSITIVE_INFINITY;

  const cachedHasNativeStreams = cached?.tracks?.some((track) => typeof track.streamUrl === "string" && track.streamUrl.startsWith("/api/audio"));
  const cachedHasDurations = cached?.tracks?.every((track) => Number(track.durationMs || 0) > 0);
  const cachedHasSourceIds = cached?.tracks?.every((track) => String(track.soundcloudId || "").length > 0);
  if (cached?.schemaVersion === 2 && cached?.tracks?.length && cachedHasNativeStreams && cachedHasDurations && cachedHasSourceIds && !forceRefresh && cacheAge < CACHE_TTL) {
    return json({ ...cached, source: "cache" });
  }

  try {
    const payload = await refreshTracks(env);
    return json({ ...payload, source: "soundcloud" });
  } catch (error) {
    console.error("SoundCloud refresh failed", error?.message || error);
    if (cached?.tracks?.length) {
      return json({ ...cached, source: "stale-cache", warning: "Actualisation momentanément indisponible." });
    }
    return json({ tracks: [], updatedAt: null, source: "fallback", error: "Catalogue momentanément indisponible." }, 502);
  }
}
