/* Platine : pendant un scratch, le vrai son du morceau est joué à la vitesse et dans le sens où la main
   fait tourner le disque (en avant, en arrière, au ralenti, silence si on le tient immobile).
   Quelques secondes autour de la position sont téléchargées et décodées à l'avance tant que le vinyle
   est affiché ; sans ce morceau prêt, le lecteur garde son ancien comportement. */
(() => {
  "use strict";
  const BEFORE = 6;
  const AFTER = 12;
  const windows = new Map();
  const loading = new Map();
  const resolved = new Map();
  let context = null;
  let active = 0;
  let sleepTimer = 0;

  function audioContext() {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      context = new Context();
    }
    return context;
  }
  // Must run inside a tap: phones only let sound start from a user gesture. Between scratches the audio
  // engine is put to sleep, so nothing of it keeps running (or holds the phone's audio) in the background.
  function sleepSoon() {
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => { if (!active) context?.suspend?.().catch?.(() => {}); }, 1500);
  }
  function unlock() {
    audioContext()?.resume?.().catch?.(() => {});
    sleepSoon();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" && !active) context?.suspend?.().catch?.(() => {});
  });

  const isHls = (track) => track.streamFormat === "hls" || /[?&]format=hls(?:&|$)/.test(track.streamUrl || "");

  async function resolveUrl(track) {
    const cached = resolved.get(track.id);
    if (cached && Date.now() - cached.at < 8 * 60_000) return cached.url;
    let url = track.streamUrl;
    if (/\/api\/audio(?:\?|$)/.test(url)) {
      const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}resolve=1`, { cache: "no-store" });
      if (!response.ok) throw new Error("Flux audio indisponible.");
      url = (await response.json()).url;
    }
    resolved.set(track.id, { url, at: Date.now() });
    return url;
  }

  const download = (url, init) => fetch(url, init).then((response) => {
    if (!response.ok) throw new Error(`Audio ${response.status}`);
    return response;
  });

  function concat(parts) {
    const size = parts.reduce((total, part) => total + part.byteLength, 0);
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { bytes.set(new Uint8Array(part), offset); offset += part.byteLength; }
    return bytes.buffer;
  }

  // HLS (AAC en fMP4) : l'en-tête du flux + les segments de 10 s qui couvrent la fenêtre.
  async function fetchHls(url, from, to) {
    const playlist = await (await download(url)).text();
    let init = "";
    let duration = 0;
    let time = 0;
    const segments = [];
    for (const line of playlist.split(/\r?\n/)) {
      if (line.startsWith("#EXT-X-MAP:")) init = new URL(line.match(/URI="([^"]+)"/)?.[1] || "", url).href;
      else if (line.startsWith("#EXTINF:")) duration = parseFloat(line.slice(8)) || 0;
      else if (line && !line.startsWith("#")) { segments.push({ url: new URL(line, url).href, start: time }); time += duration; }
    }
    const chosen = segments.filter((segment, index) => (segments[index + 1]?.start ?? time) > from && segment.start < to);
    if (!chosen.length) throw new Error("Segment introuvable.");
    const parts = await Promise.all([init, ...chosen.map((segment) => segment.url)].filter(Boolean).map((part) => download(part).then((response) => response.arrayBuffer())));
    return { data: concat(parts), start: chosen[0].start };
  }

  // MP3 à débit constant : on demande seulement les octets de la fenêtre.
  async function fetchMp3(url, from, to) {
    const bytesPerSecond = (Number(url.match(/\.(\d{2,3})\.mp3/)?.[1]) || 128) * 125;
    const first = Math.floor(from * bytesPerSecond);
    const response = await download(url, { headers: { Range: `bytes=${first}-${Math.ceil(to * bytesPerSecond)}` } });
    return { data: await response.arrayBuffer(), start: response.status === 206 ? first / bytesPerSecond : 0 };
  }

  function covers(track, seconds, before = 1, after = 4) {
    const span = windows.get(track?.id);
    return Boolean(span && seconds - before >= span.start && seconds + after <= span.end);
  }

  // Keeps a decoded window around the playback position. Cheap to call often: it only downloads when needed.
  function warm(track, seconds, duration = 0) {
    if (!track?.id || !track.streamUrl || !audioContext() || covers(track, seconds, 2, 6)) return Promise.resolve();
    if (loading.has(track.id)) return loading.get(track.id);
    const from = Math.max(0, seconds - BEFORE);
    const to = duration > 0 ? Math.min(duration, seconds + AFTER) : seconds + AFTER;
    const job = (async () => {
      const url = await resolveUrl(track);
      const { data, start } = isHls(track) ? await fetchHls(url, from, to) : await fetchMp3(url, from, to);
      const buffer = await new Promise((resolve, reject) => {
        const result = audioContext().decodeAudioData(data, resolve, reject);
        result?.catch?.(reject);
      });
      windows.clear();
      windows.set(track.id, { start, end: start + buffer.duration, buffer });
    })().catch(() => {}).finally(() => loading.delete(track.id));
    loading.set(track.id, job);
    return job;
  }

  // A scratch: the playhead chases the hand's position. Its speed is the hand's speed, so the sound slows,
  // speeds up and plays backwards with the disc.
  function start(track, seconds, volume = 1) {
    const span = windows.get(track?.id);
    const output = audioContext();
    if (!span || !output || seconds < span.start + .2 || seconds > span.end - .2) return null;
    clearTimeout(sleepTimer);
    output.resume?.().catch?.(() => {});
    active += 1;
    const { buffer } = span;
    const rate = buffer.sampleRate;
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    const last = left.length - 2;
    let playhead = (seconds - span.start) * rate;
    let target = playhead;
    let velocity = 0;
    let level = 1;
    let fading = false;
    const node = output.createScriptProcessor(1024, 1, 2);
    node.onaudioprocess = (event) => {
      const outLeft = event.outputBuffer.getChannelData(0);
      const outRight = event.outputBuffer.getChannelData(1);
      const chase = .03 * rate;
      for (let index = 0; index < outLeft.length; index += 1) {
        const wanted = Math.max(-8, Math.min(8, (target - playhead) / chase));
        velocity += (wanted - velocity) * .004;
        playhead = Math.max(0, Math.min(last, playhead + velocity));
        if (fading) level = Math.max(0, level - .002);
        const at = playhead | 0;
        const fraction = playhead - at;
        // Barely moving disc = silence, without clicks.
        const gain = Math.min(1, Math.abs(velocity) / .12) * volume * level;
        outLeft[index] = (left[at] + (left[at + 1] - left[at]) * fraction) * gain;
        outRight[index] = (right[at] + (right[at + 1] - right[at]) * fraction) * gain;
      }
    };
    node.connect(output.destination);
    return {
      setTarget(next) { target = Math.max(0, Math.min(last, (next - span.start) * rate)); },
      position: () => span.start + playhead / rate,
      stop() {
        if (fading) return span.start + playhead / rate;
        fading = true;
        setTimeout(() => { node.onaudioprocess = null; try { node.disconnect(); } catch {} active = Math.max(0, active - 1); sleepSoon(); }, 80);
        return span.start + playhead / rate;
      },
    };
  }

  // Read only the decoded scratch window. No capture, audio graph changes or extra requests.
  function readPeaks(id, seconds, output) {
    const span = windows.get(id);
    if (!span || !output.length || seconds < span.start || seconds >= span.end) return false;
    const { buffer } = span;
    const centre = Math.floor((seconds - span.start) * buffer.sampleRate);
    const step = Math.max(1, Math.round(.55 * buffer.sampleRate / output.length));
    const offset = centre - Math.floor(output.length * step / 2);
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    for (let i = 0; i < output.length; i++) {
      const first = offset + step * i;
      const end = Math.min(first + step, left.length);
      let energy = 0;
      for (let n = Math.max(0, first); n < end; n += 4) {
        energy += left[n] * left[n] + right[n] * right[n];
      }
      output[i] = Math.min(1, Math.sqrt(energy * 2 / step) * 2.8);
    }
    return true;
  }

  window.ImmigreScratch = { warm, start, unlock, covers, readPeaks };
})();
