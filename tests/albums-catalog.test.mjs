import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/albums.js";

const originalFetch = globalThis.fetch;
const firstAlbumIds = Array.from({ length: 13 }, (_, index) => String(100 + index));
const secondAlbumIds = Array.from({ length: 6 }, (_, index) => String(200 + index));
const tracks = [...firstAlbumIds, ...secondAlbumIds].map((soundcloudId) => ({
  id: `prod-2-track-${soundcloudId}`,
  soundcloudId,
  title: `Titre ${soundcloudId}`,
  durationMs: 180000,
  streamUrl: `/api/audio?source=${soundcloudId}`,
}));
const trackCatalog = { updatedAt: new Date().toISOString(), tracks };

globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.startsWith("https://soundcloud.com/immigreproduction2/sets/")) {
    const hydration = 'window.__sc_hydration = [{"hydratable":"apiClient","data":{"id":"public-client"}}];</script>';
    return new Response(hydration);
  }
  if (url.startsWith("https://api-v2.soundcloud.com/resolve")) {
    const decoded = decodeURIComponent(new URL(url).searchParams.get("url") || "");
    const ids = decoded.includes("kronikes-anciennes") ? firstAlbumIds : secondAlbumIds;
    return Response.json({ kind: "playlist", title: decoded.includes("kronikes-anciennes") ? "Kronikes Anciennes" : "Summer Mix 2026", tracks: ids.map((id) => ({ id })) });
  }
  throw new Error(`Unexpected request: ${url}`);
};

try {
  const writes = [];
  const env = { PRODUCTS_KV: {
    async get(key) { return key === "soundcloud-tracks-cache" ? trackCatalog : null; },
    async put(key, value) { writes.push({ key, value: JSON.parse(value) }); },
  } };
  const response = await onRequestGet({ env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.albums[0].tracks.length, 13, "all Kronikes tracks must stay in the app");
  assert.equal(payload.albums[1].tracks.length, 6, "all Summer Mix tracks must stay in the app");
  assert.deepEqual(payload.albums[0].tracks.map((track) => track.soundcloudId), firstAlbumIds);
  assert.equal(writes.filter((write) => write.key === "soundcloud-albums-cache").length, 1);
  console.log("Complete SoundCloud album catalog stays in the Immigré player.");
} finally {
  globalThis.fetch = originalFetch;
}
