import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/tracks.js";

const originalFetch = globalThis.fetch;
const writes = [];
const stale = {
  updatedAt: new Date().toISOString(),
  tracks: [{ id: "old-track", streamUrl: "/api/audio?source=old" }],
};

globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.startsWith("https://soundcloud.com/")) {
    const html = 'window.__sc_hydration = [{"hydratable":"apiClient","data":{"id":"client-id"}},{"hydratable":"user","data":{"id":"user-id"}}];</script>';
    return new Response(html);
  }
  if (url.startsWith("https://api-v2.soundcloud.com/users/")) {
    return Response.json({ collection: [{
      kind: "track",
      id: 42,
      permalink: "track-42",
      permalink_url: "https://soundcloud.com/example/track-42",
      title: "Track 42",
      duration: 203456,
      media: { transcodings: [{ url: "https://api-v2.soundcloud.com/media/42", format: url.includes("limit=50") ? { protocol: "hls", mime_type: 'audio/mp4; codecs="mp4a.40.2"' } : { protocol: "progressive", mime_type: "audio/mpeg" } }] },
    }], next_href: null });
  }
  throw new Error(`Unexpected fetch: ${url}`);
};

try {
  const env = { PRODUCTS_KV: {
    async get() { return stale; },
    async put(key, value) { writes.push({ key, value: JSON.parse(value) }); },
  } };
  const response = await onRequestGet({ request: new Request("https://example.test/api/tracks"), env });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.source, "soundcloud", "a stale catalogue without durations must be refreshed");
  assert.equal(payload.tracks.length, 3);
  assert.ok(payload.tracks.every((track) => track.durationMs === 203456));
  assert.ok(payload.tracks.every((track) => track.streamUrl.startsWith("/api/audio?source=")));
  assert.ok(payload.tracks.every((track) => track.streamFormat === "hls"));
  assert.equal(payload.schemaVersion, 2, "An old MP3-only catalogue must not hide HLS-only tracks");
  assert.equal(writes.length, 1);
  assert.ok(writes[0].value.tracks.every((track) => track.durationMs === 203456));
  console.log("SoundCloud durations and stale catalogue refresh verified.");
} finally {
  globalThis.fetch = originalFetch;
}
