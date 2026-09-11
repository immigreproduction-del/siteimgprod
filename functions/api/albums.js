import { getTrackCatalog } from "./tracks.js";

const ALBUMS_CACHE_KEY = "soundcloud-albums-cache";
const CACHE_TTL = 60 * 60 * 6;
const ALBUMS = [
  {
    id: "kronikes-anciennes",
    title: "Kronikes Anciennes",
    year: "Album",
    url: "https://soundcloud.com/immigreproduction2/sets/kronikes-anciennes",
    artwork: "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg",
    trackPermalinks: ["le-prelude-delzen-10", "la-commu-de-kafka-11", "son-envie-de-rager-12", "roulette-all-1", "ne-me-ban-pas-encore-2"],
  },
  {
    id: "summer-mix-2026",
    title: "Summer Mix 2026",
    year: "2026",
    url: "https://soundcloud.com/immigreproduction2/sets/summer-mix-2026",
    artwork: "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg",
    trackPermalinks: ["epic-aeem-2026-remix-1", "sup_nono-outrun-2026-remix-2", "k-kom-kanet-2026-remix-3", "synthwave-aeem2026-remix-4", "fafanou-grosse-merde-2026-remix-5"],
  },
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function artworkUrl(value) {
  return String(value || "").replace("-large.", "-t500x500.");
}

function hydrationFromHtml(html) {
  const match = String(html || "").match(/window\.__sc_hydration\s*=\s*(\[.*?\]);<\/script>/s);
  if (!match) throw new Error("SoundCloud hydration missing");
  return JSON.parse(match[1]);
}

function hydrationData(items, name) {
  return items.find((item) => item.hydratable === name)?.data;
}

async function resolveAlbum(definition) {
  const page = await fetch(definition.url, { headers: { "User-Agent": "Mozilla/5.0 ImmigreProductionSite/1.0" } });
  if (!page.ok) throw new Error(`SoundCloud album failed: ${definition.id}`);
  const hydration = hydrationFromHtml(await page.text());
  const clientId = hydrationData(hydration, "apiClient")?.id;
  if (!clientId) throw new Error(`SoundCloud client missing: ${definition.id}`);
  const resolved = await fetch(`https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(definition.url)}&client_id=${encodeURIComponent(clientId)}`, {
    headers: { "User-Agent": "Mozilla/5.0 ImmigreProductionSite/1.0" },
  });
  if (!resolved.ok) throw new Error(`SoundCloud album resolve failed: ${definition.id}`);
  const playlist = await resolved.json();
  const trackIds = [...new Set((Array.isArray(playlist.tracks) ? playlist.tracks : []).map((track) => String(track?.id || "")).filter(Boolean))];
  if (!trackIds.length) throw new Error(`SoundCloud album empty: ${definition.id}`);
  return {
    ...definition,
    title: playlist.title || definition.title,
    artwork: artworkUrl(playlist.artwork_url || playlist.user?.avatar_url || definition.artwork),
    trackIds,
  };
}

function fallbackAlbum(definition) {
  return { ...definition, trackIds: [], tracks: [] };
}

function attachTracks(albums, tracks) {
  const bySoundCloudId = new Map((Array.isArray(tracks) ? tracks : [])
    .filter((track) => track?.soundcloudId)
    .map((track) => [String(track.soundcloudId), track]));
  return albums.map((album) => ({
    ...album,
    tracks: (album.trackIds || []).map((id) => bySoundCloudId.get(String(id))).filter(Boolean),
  }));
}

async function refreshAlbums(env, tracks) {
  const albums = await Promise.all(ALBUMS.map(resolveAlbum));
  const payload = { updatedAt: new Date().toISOString(), albums };
  if (env.PRODUCTS_KV) await env.PRODUCTS_KV.put(ALBUMS_CACHE_KEY, JSON.stringify(payload), { expirationTtl: 60 * 60 * 24 * 7 });
  return { ...payload, albums: attachTracks(albums, tracks) };
}

export async function onRequestGet({ env }) {
  try {
    const catalog = await getTrackCatalog(env);
    const cached = env.PRODUCTS_KV ? await env.PRODUCTS_KV.get(ALBUMS_CACHE_KEY, "json") : null;
    const cacheAge = cached?.updatedAt ? (Date.now() - Date.parse(cached.updatedAt)) / 1000 : Number.POSITIVE_INFINITY;
    const cacheReady = cached?.albums?.length === ALBUMS.length && cached.albums.every((album) => Array.isArray(album.trackIds) && album.trackIds.length);
    if (cacheReady && cacheAge < CACHE_TTL) return json({ ...cached, albums: attachTracks(cached.albums, catalog.tracks), source: "cache" });
    const payload = await refreshAlbums(env, catalog.tracks);
    return json({ ...payload, source: "soundcloud" });
  } catch (error) {
    console.error("SoundCloud albums refresh failed", error?.message || error);
    return json({ updatedAt: null, albums: ALBUMS.map(fallbackAlbum), source: "fallback", warning: "Albums momentanément indisponibles." });
  }
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  return json({ error: "Method not allowed" }, 405);
}
