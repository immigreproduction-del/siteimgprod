(() => {
  "use strict";
  const sessions = new WeakMap();
  const events = { READY: "ready", PLAY: "play", PAUSE: "pause", PLAY_PROGRESS: "playProgress", FINISH: "finish", ERROR: "error" };
  function detach(audio) {
    const session = sessions.get(audio);
    sessions.delete(audio);
    session?.destroy();
  }
  let hlsLoading = null;
  function loadHls() {
    hlsLoading ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/assets/vendor/hls.light.min.js?v=1";
      script.onload = resolve;
      script.onerror = () => { hlsLoading = null; script.remove(); reject(new Error("hls.js indisponible")); };
      document.head.append(script);
    });
    return hlsLoading;
  }
  function attach(audio, track, onError = () => {}, onAttached = () => {}) {
    detach(audio);
    const session = { destroy() {} };
    sessions.set(audio, session);
    const fail = error => { if (sessions.get(audio) === session) onError(error); };
    const hls = track.streamFormat === "hls" || /[?&]format=hls(?:&|$)/.test(track.streamUrl || "");
    // hls.js weighs 380 KB: it is only fetched the first time a browser really needs it.
    if (hls && !window.Hls && !audio.canPlayType("application/vnd.apple.mpegurl")) {
      loadHls().then(() => {
        if (sessions.get(audio) !== session) return;
        if (window.Hls) attach(audio, track, onError, onAttached);
        else fail(new Error("Le format HLS est indisponible sur ce navigateur."));
      }, () => fail(new Error("Le lecteur HLS n'a pas pu se charger.")));
      return false;
    }
    if (!hls || audio.canPlayType("application/vnd.apple.mpegurl")) {
      audio.removeAttribute("crossorigin");
      audio.src = track.streamUrl;
      audio.load();
      return true;
    } else if (window.Hls?.isSupported()) {
      audio.crossOrigin = "anonymous";
      const engine = new window.Hls({ maxBufferLength: 30, backBufferLength: 20 });
      const controller = new AbortController();
      session.destroy = () => { controller.abort(); engine.destroy(); };
      engine.on(window.Hls.Events.MEDIA_ATTACHED, () => { if (sessions.get(audio) === session) onAttached(); });
      let mediaRecovery = false;
      engine.on(window.Hls.Events.ERROR, (_, data) => {
        if (!data.fatal || sessions.get(audio) !== session) return;
        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && !mediaRecovery) {
          mediaRecovery = true; engine.recoverMediaError();
        } else fail(Object.assign(new Error(`Le flux HLS est indisponible (${data.details || data.type}).`), { status: data.response?.code || 0, cause: data.error }));
      });
      engine.attachMedia(audio);
      // Resolve same-origin first: XHR manifest loading must use the final CDN URL.
      if (/\/api\/audio(?:\?|$)/.test(track.streamUrl)) {
        const separator = track.streamUrl.includes("?") ? "&" : "?";
        fetch(`${track.streamUrl}${separator}resolve=1`, { signal: controller.signal, cache: "no-store" })
          .then(response => { if (!response.ok) throw new Error("Résolution audio indisponible."); return response.json(); })
          .then(data => { if (sessions.get(audio) === session) engine.loadSource(data.url); })
          .catch(error => { if (error.name !== "AbortError") fail(error); });
      } else engine.loadSource(track.streamUrl);
      return false;
    } else queueMicrotask(() => fail(new Error("Le format HLS est indisponible sur ce navigateur.")));
  }
  // Bridge the site's existing controls and verified listening to HTML audio.
  function createWidget(audio, onError) {
    const handlers = new Map();
    let generation = 0, durationMs = 0, ready = null;
    // One failing listener must never swallow the next event (e.g. "finish" right after the last progress).
    const emit = (type, payload) => [...(handlers.get(type) || [])].forEach(fn => { try { fn(payload); } catch (error) { console.error(error); } });
    const duration = () => Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : durationMs;
    const progress = () => emit(events.PLAY_PROGRESS, { currentPosition: audio.currentTime * 1000, duration: duration() });
    const listeners = {
      playing: () => emit(events.PLAY), pause: () => emit(events.PAUSE), timeupdate: progress,
      loadedmetadata: () => { const callback = ready; ready = null; callback?.(); },
      ended: () => { progress(); emit(events.FINISH); }, error: () => onError?.(audio.error),
    };
    for (const [type, fn] of Object.entries(listeners)) audio.addEventListener(type, fn);
    const widget = {
      nativeAudio: true,
      bind(type, fn) { if (!handlers.has(type)) handlers.set(type, new Set()); handlers.get(type).add(fn); },
      unbind(type, fn) { if (fn) handlers.get(type)?.delete(fn); else handlers.delete(type); },
      load(url, options, callback) {
        const token = ++generation;
        audio.pause(); durationMs = Number(options.durationMs || 0); ready = callback;
        const attached = attach(audio, { streamUrl: url, streamFormat: options.streamFormat }, error => { if (token === generation) onError?.(error); }, () => { if (token === generation && options.auto_play) widget.play(); });
        if (attached && options.auto_play) widget.play();
      },
      play() { const token = generation; audio.play()?.catch(error => { if (token === generation && error.name !== "AbortError" && error.name !== "NotAllowedError") onError?.(error); }); },
      pause() { audio.pause(); }, seekTo(ms) { try { audio.currentTime = Math.max(0, Number(ms) / 1000); } catch {} },
      getDuration(fn) { fn(duration()); }, getPosition(fn) { fn(audio.currentTime * 1000); },
      isPaused(fn) { fn(audio.paused); }, setVolume(value) { audio.volume = Math.min(1, Math.max(0, value / 100)); },
      destroy() { generation++; ready = null; handlers.clear(); for (const [type, fn] of Object.entries(listeners)) audio.removeEventListener(type, fn); detach(audio); audio.pause(); audio.removeAttribute("src"); audio.load(); },
    };
    return widget;
  }
  window.ImmigreAudio = { attach, detach, createWidget, events };
})();
