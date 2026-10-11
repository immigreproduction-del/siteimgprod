(() => {
  "use strict";
  const LIMIT = 30;
  const escape = (value) => String(value || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const time = (seconds) => `0:${String(Math.floor(Math.max(0, Number(seconds) || 0))).padStart(2, "0")}`;
  const bars = [28, 52, 38, 76, 60, 92, 48, 70, 36, 82, 56, 100, 68, 42, 86, 58, 74, 34, 62, 44];
  const waveform = () => bars.map((height, index) => `<i style="--height:${height}%;--delay:${index * 35}ms"></i>`).join("");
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
  function render(url, author = "", preview = false) {
    return `<div class="voice-player" data-voice-player>
      <audio src="${escape(url)}" preload="${preview ? "metadata" : "none"}" playsinline data-voice-audio></audio>
      <button type="button" class="voice-play" data-voice-toggle aria-label="Écouter le message vocal${author ? ` de ${escape(author)}` : ""}" aria-pressed="false">▶</button>
      <div class="voice-content"><strong>${preview ? "Écouter avant de publier" : "Message vocal"}</strong>
        <div class="voice-wave" aria-hidden="true">${waveform()}</div>
        <input type="range" data-voice-seek min="0" max="30" value="0" step="0.1" aria-label="Position du message vocal" />
      </div><span class="voice-time" data-voice-time>0:00</span>
    </div>`;
  }
  function updateAudio(audio) {
    const card = audio.closest("[data-voice-player]");
    if (!card) return;
    const duration = Number.isFinite(audio.duration) ? Math.min(LIMIT, audio.duration) : LIMIT;
    if (audio.currentTime >= LIMIT && !audio.paused) audio.pause();
    const progress = Math.min(100, (audio.currentTime / (duration || LIMIT)) * 100);
    card.querySelectorAll(".voice-wave i").forEach((bar, index) => bar.classList.toggle("is-heard", progress > index * 5));
    card.classList.toggle("is-playing", !audio.paused && !audio.ended);
    const button = card.querySelector("[data-voice-toggle]");
    button.textContent = audio.paused || audio.ended ? "▶" : "Ⅱ";
    button.setAttribute("aria-pressed", String(!audio.paused && !audio.ended));
    button.setAttribute("aria-label", audio.paused || audio.ended ? "Écouter le message vocal" : "Mettre le message vocal en pause");
    const seek = card.querySelector("[data-voice-seek]");
    seek.max = String(duration || LIMIT); seek.value = String(audio.currentTime || 0);
    card.querySelector("[data-voice-time]").textContent = audio.currentTime > 0 ? `${time(audio.currentTime)} / ${time(duration)}` : time(duration);
  }
  document.addEventListener("click", (event) => {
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
    panel.innerHTML = `<div class="voice-heading"><strong>Un message avec ta voix</strong><span>30 secondes maximum</span></div>
      <p data-voice-status role="status">Appuie sur le micro, puis raconte.</p>
      <div class="voice-record-wave voice-wave" aria-hidden="true">${waveform()}</div>
      <div data-voice-preview></div><div class="voice-actions">
        <button type="button" class="app-button" data-voice-record>● Enregistrer</button>
        <button type="button" class="app-text-button" data-voice-attach hidden>Ajouter au ${target}</button>
        <button type="button" class="app-text-button" data-voice-clear hidden>Recommencer</button>
        <label class="app-text-button voice-file">Joindre un vocal<input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm" capture="microphone" data-voice-file /></label>
      </div>`;
    const status = panel.querySelector("[data-voice-status]");
    const record = panel.querySelector("[data-voice-record]");
    const attachButton = panel.querySelector("[data-voice-attach]");
    const clearButton = panel.querySelector("[data-voice-clear]");
    const fileInput = panel.querySelector("[data-voice-file]");
    function setMode(next, message) {
      mode = next; panel.dataset.mode = next;
      record.textContent = next === "recording" ? "■ Terminer" : "● Enregistrer";
      record.disabled = ["requesting", "uploading", "ready"].includes(next);
      attachButton.hidden = next !== "ready"; clearButton.hidden = next !== "ready";
      fileInput.disabled = ["requesting", "recording", "uploading"].includes(next);
      if (message && status.textContent !== message) status.textContent = message;
    }
    function discard() {
      generation++; recording.cancel();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      file = null; objectUrl = ""; panel.querySelector("[data-voice-preview]").innerHTML = "";
      setMode("idle", "Appuie sur le micro, puis raconte.");
    }
    function preview(blob, duration, name = "") {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      const mime = blob.type.split(";")[0];
      const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
      file = new File([blob], name || `vocal-${Date.now()}.${extension}`, { type: blob.type });
      objectUrl = URL.createObjectURL(file);
      panel.querySelector("[data-voice-preview]").innerHTML = render(objectUrl, "", true);
      setMode("ready", `${duration ? time(duration) + " · " : ""}Réécoute ton vocal, puis ajoute-le au ${target}.`);
    }
    const recording = new Recording(
      seconds => setMode("recording", `${time(seconds)} / 0:30 · Enregistrement en cours`),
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
  window.ImmigreVoice = { render, mount, comments, Recording, prepare: () => composer?.attach(), pending: () => composer?.pending(), cancel: () => composer?.cancel(), prepareComment: form => commentComposers.get(form)?.attach(), pendingComment: form => commentComposers.get(form)?.pending(), cancelComment: form => commentComposers.get(form)?.cancel() };
})();
