const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const hlsInstances = [];
class Hls {
  static isSupported() { return true; }
  static Events = { ERROR: 'hlsError' };
  static ErrorTypes = { MEDIA_ERROR: 'mediaError' };
  constructor() { this.handlers = {}; hlsInstances.push(this); }
  on(type, fn) { this.handlers[type] = fn; }
  loadSource(url) { this.url = url; }
  attachMedia(audio) { this.audio = audio; }
  destroy() { this.destroyed = true; }
  recoverMediaError() { this.recovered = true; }
}
const window = { Hls };
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../public/audio-stream.js'), 'utf8'), { window, queueMicrotask, AbortController, fetch: async () => ({ ok: true, json: async () => ({ url: 'https://playback.media-streaming.soundcloud.cloud/song.m3u8' }) }) });
function audio(nativeHls = false) {
  const listeners = new Map();
  return { duration: 12, currentTime: 0, paused: true, volume: 1,
    canPlayType: () => nativeHls ? 'probably' : '', load() {},
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    emit(type) { for (const fn of [...(listeners.get(type) || [])]) fn(); },
    pause() { this.paused = true; this.emit('pause'); }, play() { this.paused = false; return Promise.resolve(); },
    removeAttribute() {},
  };
}
const engine = window.ImmigreAudio;
const a = audio(); let failures = 0;
engine.attach(a, { streamUrl: '/api/audio?format=hls', streamFormat: 'hls' }, () => failures++);
assert.equal(hlsInstances[0].audio, a);
engine.attach(a, { streamUrl: '/next.mp3', streamFormat: 'mp3' });
assert.ok(hlsInstances[0].destroyed); assert.equal(a.src, '/next.mp3');
hlsInstances[0].handlers.hlsError(null, { fatal: true }); assert.equal(failures, 0, 'Old HLS failures cannot interrupt a new track');
const ios = audio(true); engine.attach(ios, { streamUrl: '/playlist', streamFormat: 'hls' });
assert.equal(ios.src, '/playlist'); assert.equal(hlsInstances.length, 1, 'iOS uses native HLS');
const widget = engine.createWidget(a); let loaded = 0, finished = 0, progress;
widget.bind(engine.events.PLAY_PROGRESS, data => { progress = data; });
widget.bind(engine.events.FINISH, () => finished++);
widget.load('/song', { durationMs: 12000 }, () => loaded++);
a.emit('loadedmetadata'); a.emit('loadedmetadata'); assert.equal(loaded, 1);
a.currentTime = 12; a.emit('ended'); assert.equal(finished, 1); assert.equal(progress.currentPosition, 12000);
widget.destroy(); a.emit('ended'); assert.equal(finished, 1, 'Destroyed players have no live listeners');
console.log('HLS/native selection, stale stream cleanup, metadata readiness and end-of-track bridge passed.');
