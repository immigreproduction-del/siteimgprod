import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/audio.js';
const original = globalThis.fetch;
try {
  for (const [url, status] of [
    ['https://cf-media.sndcdn.com/song.mp3', 307],
    ['https://playback.media-streaming.soundcloud.cloud/song.m3u8', 307],
    ['https://evilsndcdn.com/song', 502],
    ['https://soundcloud.cloud.evil.test/song', 502],
    ['http://cf-media.sndcdn.com/song', 502],
  ]) {
    globalThis.fetch = async () => Response.json({ url });
    const response = await onRequestGet({ request: new Request('https://example.test/api/audio?source=' + encodeURIComponent('https://api-v2.soundcloud.com/media/42?client_id=public')) });
    assert.equal(response.status, status, url);
    assert.equal(response.headers.get('location'), status === 307 ? url : null);
  }
  globalThis.fetch = async () => Response.json({ url: 'https://playback.media-streaming.soundcloud.cloud/song.m3u8' });
  const resolved = await onRequestGet({ request: new Request('https://example.test/api/audio?resolve=1&source=' + encodeURIComponent('https://api-v2.soundcloud.com/media/42?client_id=public')) });
  assert.equal(resolved.status, 200);
  assert.equal((await resolved.json()).url, 'https://playback.media-streaming.soundcloud.cloud/song.m3u8');
  assert.equal(resolved.headers.get('cache-control'), 'no-store');
  console.log('Audio resolution accepts SoundCloud CDN hosts and rejects lookalike domains.');
} finally { globalThis.fetch = original; }
