(() => {
  "use strict";
  const LIMIT = 30;
  const escape = (value) => String(value || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const time = (seconds) => `0:${String(Math.floor(Math.max(0, Number(seconds) || 0))).padStart(2, "0")}`;
  const icon = (name) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({ play: '<path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>', mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>' })[name] || ''}</svg>`;
  let activeAudio = null;
  let composer = null;
  const controllers = new Set();
  const commentComposers = new WeakMap();

  function pauseOthers(audio) {
    if (activeAudio && activeAudio !== audio) activeAudio.pause();
    document.querySelectorAll("audio,video").forEach((other) => { if (other !== audio && !other.paused) other.pause(); });
    window.ImmigreHub?.pause?.();
    window.dispatchEvent(new CustomEvent("immigre:voice-play"));
    activeAudio = audio;
  }
  // Oscilloscope: the line follows the real voice. The file is decoded once (fetch + decodeAudioData)
  // and the samples under the playhead are drawn; playback itself never goes through Web Audio.
  // Until it is decoded (or if decoding is impossible), a calm envelope stands in for it.
  const SCOPE_BINS = 48;
  const scopes = new WeakMap();
  let decoder = null;

  function seededPeaks(url) {
    let seed = 2166136261;
    for (const char of String(url)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    return Array.from({ length: SCOPE_BINS }, (_, index) => {
      seed = Math.imul(seed ^ (seed >>> 13), 2246822507);
      const noise = ((seed >>> 0) % 1000) / 1000;
      return (Math.sin(Math.PI * (index + .5) / SCOPE_BINS) * .5 + .3) * (.4 + .6 * noise);
    });
  }

  function scopeFor(audio) {
    let scope = scopes.get(audio);
    if (!scope) { scope = { peaks: seededPeaks(audio.currentSrc || audio.src), samples: null, rate: 0, loading: false, frame: 0 }; scopes.set(audio, scope); }
    return scope;
  }

  function decodeVoice(audio) {
    const scope = scopeFor(audio);
    if (scope.loading || scope.samples) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || typeof fetch !== "function") return;
    scope.loading = true;
    fetch(audio.currentSrc || audio.src, { mode: "cors", credentials: "omit" })
      .then((response) => { if (!response.ok) throw new Error("audio"); return response.arrayBuffer(); })
      .then((data) => {
        decoder = decoder || new Context();
        return new Promise((resolve, reject) => { const result = decoder.decodeAudioData(data, resolve, reject); if (result?.then) result.then(resolve, reject); });
      })
      .then((buffer) => {
        const samples = buffer.getChannelData(0);
        const step = Math.max(1, Math.floor(samples.length / SCOPE_BINS));
        const peaks = Array.from({ length: SCOPE_BINS }, (_, bin) => {
          let peak = 0;
          for (let index = bin * step; index < Math.min(samples.length, (bin + 1) * step); index += 8) peak = Math.max(peak, Math.abs(samples[index]));
          return peak;
        });
        const loudest = Math.max(.05, ...peaks);
        Object.assign(scope, { samples, rate: buffer.sampleRate, peaks: peaks.map((peak) => Math.max(.06, peak / loudest)) });
        drawScope(audio);
      })
      .catch(() => {})
      .finally(() => { scope.loading = false; });
  }

  function drawScope(audio) {
    const card = audio.closest?.("[data-voice-player]");
    const canvas = card?.querySelector?.("[data-voice-scope]");
    if (!canvas?.getContext) return;
    const scope = scopeFor(audio);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const context = canvas.getContext("2d");
    const accent = getComputedStyle(card).getPropertyValue("--voice-accent").trim() || "#ff6a3d";
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.min(LIMIT, audio.duration) : LIMIT;
    const played = Math.min(1, (audio.currentTime || 0) / duration);
    const playing = !audio.paused && !audio.ended;
    const middle = height / 2;
    context.clearRect(0, 0, width, height);

    // The whole recording, quiet, with the part already heard in the accent colour.
    const bin = width / scope.peaks.length;
    context.globalAlpha = playing && scope.samples ? .35 : 1;
    scope.peaks.forEach((peak, index) => {
      const barHeight = Math.max(2 * ratio, peak * (height - 4 * ratio));
      context.fillStyle = (index + .5) / scope.peaks.length <= played ? accent : "rgba(255, 255, 255, .24)";
      context.fillRect(index * bin + bin * .2, middle - barHeight / 2, Math.max(1, bin * .6), barHeight);
    });
    context.globalAlpha = 1;

    // While it plays: the voice itself, as an oscilloscope line.
    if (playing && scope.samples) {
      const windowSize = Math.round(scope.rate * .045);
      const startSample = Math.max(0, Math.floor(audio.currentTime * scope.rate) - windowSize / 2);
      let loudest = .02;
      for (let index = 0; index < windowSize; index += 4) loudest = Math.max(loudest, Math.abs(scope.samples[startSample + index] || 0));
      const gain = Math.min(6, .9 / loudest);
      context.beginPath();
      for (let x = 0; x <= width; x += ratio) {
        const sample = scope.samples[startSample + Math.floor(x / width * windowSize)] || 0;
        const y = middle - sample * gain * (middle - 2 * ratio);
        if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
      }
      context.strokeStyle = accent;
      context.lineWidth = 2 * ratio;
      context.lineJoin = "round";
      context.shadowColor = accent;
      context.shadowBlur = 8 * ratio;
      context.stroke();
      context.shadowBlur = 0;
    }
  }

  function animateScope(audio) {
    const scope = scopeFor(audio);
    cancelAnimationFrame(scope.frame);
    const step = () => {
      drawScope(audio);
      if (!audio.paused && !audio.ended && audio.isConnected) scope.frame = requestAnimationFrame(step);
    };
    scope.frame = requestAnimationFrame(step);
  }

  function render(url, author = "", preview = false, duration = 0) {
    return `<div class="voice-player${preview ? " is-preview" : ""}" data-voice-player>
      <audio src="${escape(url)}" preload="${preview ? "metadata" : "none"}" playsinline data-voice-audio></audio>
      <button type="button" class="voice-play" data-voice-toggle aria-label="Écouter le message vocal${author ? ` de ${escape(author)}` : ""}" aria-pressed="false">${icon("play")}</button>
      <div class="voice-content"><strong>${preview ? "Ton vocal · aperçu" : "Message vocal"}</strong>
        <div class="voice-track"><canvas class="voice-scope" data-voice-scope aria-hidden="true"></canvas>
        <input type="range" data-voice-seek min="0" max="30" value="0" step="0.1" aria-label="Position du message vocal" /></div>
        <span class="voice-time" data-voice-time>${duration ? time(duration) : "—:—"}</span>
      </div><button type="button" class="voice-speed" data-voice-speed aria-label="Vitesse de lecture">1×</button>
    </div>`;
  }
  function updateAudio(audio) {
    const card = audio.closest("[data-voice-player]");
    if (!card) return;
    const knownDuration = Number.isFinite(audio.duration) && audio.duration > 0;
    const duration = knownDuration ? Math.min(LIMIT, audio.duration) : LIMIT;
    if (audio.currentTime >= LIMIT && !audio.paused) audio.pause();
    const progress = Math.min(100, (audio.currentTime / (duration || LIMIT)) * 100);
    card.style.setProperty("--progress", `${progress}%`);
    drawScope(audio);
    card.classList.toggle("is-playing", !audio.paused && !audio.ended);
    const button = card.querySelector("[data-voice-toggle]");
    const playState = audio.paused || audio.ended ? "play" : "pause";
    if (button.dataset.playState !== playState) { button.innerHTML = icon(playState); button.dataset.playState = playState; }
    button.setAttribute("aria-pressed", String(!audio.paused && !audio.ended));
    button.setAttribute("aria-label", audio.paused || audio.ended ? "Écouter le message vocal" : "Mettre le message vocal en pause");
    const seek = card.querySelector("[data-voice-seek]");
    seek.max = String(duration || LIMIT); seek.value = String(audio.currentTime || 0);
    card.querySelector("[data-voice-time]").textContent = audio.currentTime > 0 ? `${time(audio.currentTime)} / ${knownDuration ? time(duration) : "—:—"}` : knownDuration ? time(duration) : "—:—";
  }
  document.addEventListener("click", (event) => {
    const speed = event.target.closest?.("[data-voice-speed]");
    if (speed) {
      const audio = speed.closest("[data-voice-player]").querySelector("audio");
      const next = { 1: 1.5, 1.5: 2, 2: 1 }[audio.playbackRate] || 1;
      audio.playbackRate = next;
      speed.textContent = `${String(next).replace(".", ",")}×`;
      return;
    }
    const button = event.target.closest?.("[data-voice-toggle]");
    if (!button) return;
    const audio = button.closest("[data-voice-player]").querySelector("audio");
    if (!audio.paused) return audio.pause();
    pauseOthers(audio);
    audio.play().catch(() => { button.setAttribute("aria-label", "Lecture indisponible. Réessayer"); button.textContent = "↻"; });
  });
  document.addEventListener("input", (event) => {
    if (!event.target.matches?.("[data-voice-seek]")) return;
    const audio = event.target.closest("[data-voice-player]").querySelector("audio");
    if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(LIMIT, audio.duration, Number(event.target.value));
  });
  document.addEventListener("play", (event) => {
    if (!event.target.matches?.("[data-voice-audio]")) return;
    decodeVoice(event.target);
    animateScope(event.target);
  }, true);
  // Draw the resting envelope as soon as a player appears on screen.
  const paintNewScopes = () => document.querySelectorAll("[data-voice-player] audio").forEach((audio) => { if (!scopes.has(audio)) drawScope(audio); });
  let paintQueued = false;
  if (typeof MutationObserver === "function" && document.documentElement) new MutationObserver(() => {
    if (paintQueued) return;
    paintQueued = true;
    setTimeout(() => { paintQueued = false; paintNewScopes(); }, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });
  for (const type of ["play", "pause", "ended", "timeupdate", "loadedmetadata", "durationchange"]) {
    document.addEventListener(type, (event) => { if (event.target.matches?.("[data-voice-audio]")) updateAudio(event.target); }, true);
  }
  document.addEventListener("play", (event) => {
    if (activeAudio && event.target !== activeAudio && ["AUDIO", "VIDEO"].includes(event.target.tagName)) activeAudio.pause();
  }, true);
  new MutationObserver(() => { if (activeAudio && !activeAudio.isConnected) { activeAudio.pause(); activeAudio = null; } }).observe(document.documentElement, { childList: true, subtree: true });

  // Own the stream explicitly: permission prompts and recorder callbacks may finish after cancellation.
  class Recording {
    constructor(onTick, onReady, onError) { Object.assign(this, { onTick, onReady, onError, token: 0 }); }
    async start() {
      this.cancel(); const token = this.token;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
        if (token !== this.token) { stream.getTracks().forEach(track => track.stop()); return; }
        this.stream = stream;
        const mimeType = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
        const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 96000 });
        this.recorder = recorder; const chunks = []; this.startedAt = performance.now();
        let resolveStop;
        this.stopped = new Promise(resolve => { resolveStop = resolve; this.resolveStop = resolve; });
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => { if (token === this.token) { this.cancel(); this.onError(new Error("L’enregistrement a été interrompu. Réessaie.")); } };
        recorder.onstop = () => {
          if (token === this.token) this.release();
          else stream.getTracks().forEach(track => track.stop());
          if (token === this.token) {
            const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
            const duration = Math.min(LIMIT, (performance.now() - this.startedAt) / 1000);
            if (blob.size && duration >= .5) this.onReady(blob, duration);
            else this.onError(new Error("Enregistre au moins une demi-seconde."));
          }
          resolveStop();
        };
        recorder.start(250);
        this.onTick(0);
        this.timer = setInterval(() => { const seconds = (performance.now() - this.startedAt) / 1000; this.onTick(Math.min(LIMIT, seconds)); if (seconds >= LIMIT) void this.stop(); }, 100);
        this.deadline = setTimeout(() => { void this.stop(); }, LIMIT * 1000);
      } catch (error) {
        stream?.getTracks().forEach(track => track.stop());
        if (token === this.token) { this.release(); this.onError(error); }
      }
    }
    release() { clearInterval(this.timer); clearTimeout(this.deadline); this.stream?.getTracks().forEach(track => track.stop()); this.stream = null; }
    async stop() {
      if (this.recorder?.state === "recording") this.recorder.stop();
      // Stop the hardware immediately; the final data/stop callbacks still deliver the recording.
      this.release();
      await this.stopped;
    }
    cancel() { this.token += 1; if (this.recorder?.state === "recording") this.recorder.stop(); this.release(); this.resolveStop?.(); this.recorder = null; }
  }

  function mount(options) {
    const panel = options.panel || document.querySelector("#appVoiceComposer");
    const open = options.open || document.querySelector("#appVoiceOpen");
    if (!panel || !open) return;
    const target = options.target || "post";
    let file = null, objectUrl = "", mode = "idle", uploading = null, generation = 0, recordedOwner = options.owner();
    panel.innerHTML = `<div class="voice-heading"><div><span class="voice-eyebrow">CAPSULE VOCALE</span><strong>Fais entendre ta voix</strong></div><button type="button" class="voice-dismiss" data-voice-dismiss aria-label="Annuler le vocal et fermer">×</button></div>
      <div class="voice-record-stage"><span class="voice-mic-badge">${icon("mic")}</span><div><span class="voice-phase" data-voice-phase>Prêt à enregistrer</span><span class="voice-clock" data-voice-clock>0:00 <small>/ 0:30</small></span></div></div>
      <div class="voice-record-progress" aria-hidden="true"><i></i></div>
      <p data-voice-status role="status">30 secondes pour raconter, réécouter et partager.</p>
      <div data-voice-preview></div><div class="voice-actions">
        <button type="button" class="app-button voice-primary" data-voice-record>${icon("mic")} Enregistrer</button>
        <button type="button" class="app-button voice-primary" data-voice-attach hidden>Utiliser ce vocal</button>
        <button type="button" class="app-text-button voice-secondary" data-voice-clear hidden>Refaire</button>
      </div><details class="voice-import"><summary>Déjà un enregistrement ?</summary><label class="app-text-button voice-file">Choisir un fichier audio<input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm" data-voice-file /></label></details>`;
    const status = panel.querySelector("[data-voice-status]");
    const record = panel.querySelector("[data-voice-record]");
    const attachButton = panel.querySelector("[data-voice-attach]");
    const clearButton = panel.querySelector("[data-voice-clear]");
    const fileInput = panel.querySelector("[data-voice-file]");
    const dismiss = panel.querySelector("[data-voice-dismiss]");
    const clock = panel.querySelector("[data-voice-clock]");
    const phase = panel.querySelector("[data-voice-phase]");
    function setMode(next, message) {
      mode = next; panel.dataset.mode = next;
      record.innerHTML = `${icon(next === "recording" ? "stop" : "mic")} ${next === "recording" ? "Terminer" : next === "requesting" ? "Accès au micro…" : "Enregistrer"}`;
      record.hidden = ["ready", "uploading"].includes(next);
      record.disabled = ["requesting", "uploading", "ready"].includes(next);
      attachButton.hidden = next !== "ready"; clearButton.hidden = next !== "ready";
      fileInput.disabled = ["requesting", "recording", "uploading"].includes(next);
      if (dismiss) dismiss.disabled = next === "uploading";
      if (phase) phase.textContent = ({ idle: "Prêt à enregistrer", requesting: "Autorisation du micro", recording: "Enregistrement en cours", ready: "Prêt à partager", uploading: "Préparation du vocal…" })[next];
      panel.setAttribute("aria-busy", String(next === "uploading"));
      if (message && status.textContent !== message) status.textContent = message;
    }
    function discard() {
      generation++; recording.cancel();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      file = null; objectUrl = ""; panel.querySelector("[data-voice-preview]").innerHTML = "";
      setMode("idle", "Appuie sur le micro, puis raconte.");
      if (clock) clock.innerHTML = '0:00 <small>/ 0:30</small>';
      panel.style?.setProperty("--record-progress", "0%");
    }
    function preview(blob, duration, name = "") {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      const mime = blob.type.split(";")[0];
      const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
      file = new File([blob], name || `vocal-${Date.now()}.${extension}`, { type: blob.type });
      objectUrl = URL.createObjectURL(file);
      panel.querySelector("[data-voice-preview]").innerHTML = render(objectUrl, "", true, duration);
      setMode("ready", "Réécoute ton vocal. Tu peux le refaire ou le garder pour ta publication.");
    }
    const recording = new Recording(
      seconds => {
        setMode("recording", "Parle à ton rythme. Appuie sur Terminer quand tu as fini.");
        if (clock) clock.innerHTML = `${time(seconds)} <small>/ 0:30</small>`;
        panel.style?.setProperty("--record-progress", `${seconds / LIMIT * 100}%`);
      },
      preview,
      error => setMode("idle", ["NotAllowedError", "SecurityError"].includes(error.name)
        ? "Autorise le micro dans les réglages, ou utilise « Joindre un vocal »."
        : error.name === "NotFoundError" ? "Aucun micro détecté. Tu peux joindre un vocal." : error.message || "Micro indisponible. Tu peux joindre un vocal."),
    );
    async function attach() {
      if (uploading) return uploading;
      if (mode === "requesting") throw new Error("Attends l’autorisation du micro ou termine l’enregistrement.");
      const wasRecording = mode === "recording";
      if (wasRecording) await recording.stop();
      if (wasRecording && !file) throw new Error("L’enregistrement est trop court ou a été interrompu. Réessaie.");
      if (!file) return;
      if (recordedOwner !== options.owner()) throw new Error("Le compte a changé. Recommence ton vocal avec le compte connecté.");
      if (!options.canAttach()) throw new Error(options.limitMessage || "Maximum 4 médias par post. Retire un média avant d’ajouter le vocal.");
      const token = generation, owner = options.owner(); const currentFile = file;
      setMode("uploading", "Ajout du vocal en cours…");
      uploading = (async () => {
        try {
          const asset = await options.upload(currentFile);
          if (token !== generation || owner !== options.owner()) throw new Error("Le vocal n’a pas été ajouté : le formulaire a changé.");
          options.add({ ...asset, type: "voice" }); discard(); panel.hidden = true; open.setAttribute("aria-expanded", "false");
          options.toast(`Vocal ajouté. Tu peux envoyer ton ${target}.`);
        } catch (error) {
          if (token === generation) setMode("ready", "L’envoi a échoué. Ton vocal est conservé, tu peux réessayer.");
          throw error;
        } finally { uploading = null; }
      })();
      return uploading;
    }
    open.addEventListener("click", () => {
      if (mode === "uploading") return;
      panel.hidden = !panel.hidden; open.setAttribute("aria-expanded", String(!panel.hidden));
      if (panel.hidden) discard();
    });
    record.addEventListener("click", () => {
      if (mode === "recording") return void recording.stop();
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return setMode("idle", "Utilise « Joindre un vocal » pour ajouter un enregistrement du téléphone.");
      if (!options.canAttach()) return options.toast(options.limitMessage || "Maximum 4 médias par post.");
      controllers.forEach(other => { if (other.panel !== panel) other.background(); });
      recordedOwner = options.owner();
      pauseOthers(null); setMode("requesting", "Autorise l’accès au micro…"); void recording.start();
    });
    clearButton.addEventListener("click", discard);
    dismiss?.addEventListener("click", () => { discard(); panel.hidden = true; open.setAttribute("aria-expanded", "false"); });
    attachButton.addEventListener("click", () => { void attach().catch(error => options.toast(error.message)); });
    fileInput.addEventListener("change", () => {
      const selected = fileInput.files?.[0]; fileInput.value = "";
      if (!selected) return;
      if (selected.size > 10 * 1024 * 1024) return options.toast("Le vocal doit faire moins de 10 Mo.");
      discard(); recordedOwner = options.owner(); preview(selected, 0, selected.name);
      status.textContent = "Les 30 premières secondes seront ajoutées. Réécoute avant de publier.";
    });
    const controller = { panel, attach, pending: () => !!file || ["recording", "requesting", "uploading"].includes(mode), cancel: () => { discard(); panel.hidden = true; open.setAttribute("aria-expanded", "false"); }, background: () => { if (mode === "recording") void recording.stop(); else if (mode === "requesting") discard(); } };
    controllers.add(controller);
    if (!options.panel || options.primary) composer = controller;
    return controller;
  }
  function comments(options) {
    document.addEventListener("click", event => {
      const open = event.target.closest?.("[data-comment-voice]");
      const form = open?.closest(options.selector);
      if (!form || commentComposers.has(form)) return;
      const panel = document.createElement("div");
      panel.className = "voice-composer comment-voice-composer"; panel.hidden = true;
      form.append(panel);
      const controller = mount({ ...options, panel, open, target: "commentaire", canAttach: () => !!options.owner() && !options.media(form), limitMessage: "Retire le média déjà joint avant d’ajouter un vocal.", add: asset => options.add(form, asset) });
      commentComposers.set(form, controller);
      open.click();
    });
  }
  new MutationObserver(() => {
    controllers.forEach(controller => {
      if (!controller.panel.isConnected) { controller.cancel(); controllers.delete(controller); }
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
  function cancelAll() { controllers.forEach(controller => controller.cancel()); }
  function background() { controllers.forEach(controller => controller.background()); activeAudio?.pause(); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) background(); });
  window.addEventListener("pagehide", () => { cancelAll(); activeAudio?.pause(); });
  window.addEventListener("immigre:authchange", cancelAll);
  window.Capacitor?.Plugins?.App?.addListener?.("appStateChange", ({ isActive }) => { if (!isActive) background(); });
  window.ImmigreVoice = { render, mount, comments, Recording, prepare: () => composer?.attach(), pending: () => composer?.pending(), cancel: () => composer?.cancel(), prepareComment: form => commentComposers.get(form)?.attach(), pendingComment: form => commentComposers.get(form)?.pending(), cancelComment: form => commentComposers.get(form)?.cancel(), pauseComment: form => commentComposers.get(form)?.background() };
})();
