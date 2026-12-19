/* Social, couche vivante : double-tap KEUR, carrousel, partage du titre en écoute et Kapsules du jour (24 h). */
(() => {
  "use strict";

  const kit = () => window.ImmigreSocialKit;
  const fx = () => window.ImmigreFx;
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");

  // ---------------------------------------------------------------------------------------------
  // Double-tap a post (photo or text) to give it a KEUR, with a big heart where the finger landed.
  const DOUBLE_TAP_MS = 280;
  const KEUR_IMAGE = "/assets/daily-vote/keur-keur.png";
  let lastTap = null;
  let pendingMediaTap = null;

  function bigHeart(x, y) {
    if (reducedMotion()) return;
    const heart = document.createElement("img");
    heart.className = "app-big-heart";
    heart.src = "/assets/daily-vote/keur-keur.png";
    heart.alt = "";
    heart.setAttribute("aria-hidden", "true");
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    document.body.append(heart);
    heart.addEventListener("animationend", () => heart.remove(), { once: true });
    setTimeout(() => heart.remove(), 1200);
  }

  function keurPost(post, x, y) {
    bigHeart(x, y);
    const button = post.querySelector('.app-post-actions [data-action="toggle-post-reaction"][data-reaction="keur"]');
    if (button && !button.classList.contains("is-active")) button.click();
    else fx()?.haptic?.("light");
  }

  window.addEventListener("click", (event) => {
    if (event.immigreReplay) return;
    const post = event.target.closest?.("#appFeed .app-post, #appPostDetail .app-post, .app-profile-feed .app-post");
    if (!post) return;
    const media = event.target.closest(".app-post-media .app-media-open");
    const body = !media && event.target.closest(".app-post-body");
    if (!media && (!body || event.target.closest("button, a, input, textarea"))) { lastTap = null; return; }
    const now = performance.now();
    const isDouble = lastTap && lastTap.post === post && now - lastTap.at < DOUBLE_TAP_MS && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 40;
    if (isDouble) {
      lastTap = null;
      if (pendingMediaTap) { clearTimeout(pendingMediaTap.timer); pendingMediaTap = null; }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!kit()?.user?.()) { kit()?.openAuth?.("login"); return; }
      keurPost(post, event.clientX, event.clientY);
      return;
    }
    lastTap = { post, at: now, x: event.clientX, y: event.clientY };
    if (!media) return;
    // A photo opens in full screen on a single tap: wait a little to know whether a second tap follows.
    event.preventDefault();
    event.stopImmediatePropagation();
    if (pendingMediaTap) clearTimeout(pendingMediaTap.timer);
    pendingMediaTap = {
      timer: setTimeout(() => {
        pendingMediaTap = null;
        const replay = new MouseEvent("click", { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY });
        replay.immigreReplay = true;
        media.dispatchEvent(replay);
      }, DOUBLE_TAP_MS),
    };
  }, true);

  // ---------------------------------------------------------------------------------------------
  // Carousel: dots and counter follow the swipe.
  document.addEventListener("scroll", (event) => {
    const track = event.target;
    if (!(track instanceof Element) || !track.matches(".app-carousel > .app-post-gallery")) return;
    const index = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const carousel = track.parentElement;
    const dots = carousel.querySelectorAll(".app-carousel-dots > i");
    dots.forEach((dot, dotIndex) => dot.classList.toggle("is-active", dotIndex === index));
    const count = carousel.querySelector(".app-carousel-count");
    if (count) count.textContent = `${Math.min(index + 1, dots.length)}/${dots.length}`;
  }, true);

  // ---------------------------------------------------------------------------------------------
  // Player: "Partager" puts the title being played in a new post.
  function setupShareButton() {
    const row = window.ImmigrePlayerExtras?.();
    if (!row || row.querySelector(".hub-player-share")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hub-player-share";
    button.innerHTML = `<span aria-hidden="true">↗</span>Partager`;
    button.setAttribute("aria-label", "Partager ce titre dans un post");
    button.addEventListener("click", () => {
      const track = window.ImmigreExperienceBridge?.current?.()?.track;
      if (!track) return;
      if (!document.getElementById("hubPlayerScreen")?.hidden) document.getElementById("hubPlayerClose")?.click();
      window.dispatchEvent(new CustomEvent("immigre:navigate", { detail: { destination: "feed" } }));
      setTimeout(() => kit()?.shareTrack?.(track.id), 60);
    });
    row.append(button);
  }

  // ---------------------------------------------------------------------------------------------
  // Kapsules du jour.
  const SEEN_KEY = "immigre-kapsules-seen";
  const kapsules = { groups: [], loading: false, loadedAt: 0 };

  function seenMap() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {}; } catch { return {}; }
  }
  function markSeen(id) {
    const seen = seenMap();
    seen[id] = Date.now();
    const limit = Date.now() - 26 * 3600_000;
    for (const key of Object.keys(seen)) if (seen[key] < limit) delete seen[key];
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch {}
  }
  const groupSeen = (group, seen = seenMap()) => group.items.every((item) => seen[item.id]);

  async function loadKapsules({ force = false } = {}) {
    if (kapsules.loading || (!force && Date.now() - kapsules.loadedAt < 60_000)) return renderKapsules();
    kapsules.loading = true;
    try {
      const response = await fetch(`/api/community?view=kapsules${force ? `&t=${Date.now()}` : ""}`, { credentials: "same-origin", headers: { Accept: "application/json" } });
      const data = await response.json().catch(() => ({}));
      if (response.ok && Array.isArray(data.kapsules)) { kapsules.groups = data.kapsules; kapsules.loadedAt = Date.now(); }
    } catch {
      // The row simply stays as it was.
    } finally {
      kapsules.loading = false;
      renderKapsules();
    }
  }

  function avatarSrc(url) {
    return kit()?.avatar?.(url) || url || "/assets/logos/immigre-production-logo.png";
  }

  function renderKapsules() {
    const row = document.getElementById("appKapsules");
    if (!row) return;
    const user = kit()?.user?.();
    const seen = seenMap();
    const mine = user ? kapsules.groups.find((group) => String(group.userId) === String(user.id)) : null;
    const others = kapsules.groups.filter((group) => group !== mine)
      .sort((a, b) => Number(groupSeen(a, seen)) - Number(groupSeen(b, seen)));
    const home = document.getElementById("v4Stories");
    const cover = group => {
      const item = group.items.find(item => !seen[item.id]) || group.items[0];
      return home && item?.mediaType === "image" ? item.mediaUrl : avatarSrc(group.avatarUrl);
    };
    if (home) {
      const groups = mine ? [mine, ...others] : others;
      const add = '<button type="button" data-v4-create><span aria-hidden="true">＋</span>Créer</button>';
      const empty = '<button type="button" data-app-view="feed" class="v4-empty">Partage la première Kapsule du jour <b>›</b></button>';
      home.innerHTML = add + (groups.length ? groups.slice(0, 10).map(group =>
        `<button type="button" data-kapsule-open="${escape(group.userId)}" class="${groupSeen(group, seen) ? "" : "is-new"}"><span><img src="${escape(cover(group))}" alt="" loading="lazy" decoding="async" /></span><small>${escape(group === mine ? "Toi" : group.displayName)}</small></button>`
      ).join("") : empty);
    }
    // The website only shows Kapsules: creating one stays in the app.
    const canCreate = kit()?.canCreateKapsule !== false;
    if ((!user || (!canCreate && !mine)) && !others.length) { row.hidden = true; row.replaceChildren(); return; }
    const own = user && (canCreate || mine)
      ? `<div class="app-kapsule is-own${mine ? "" : " is-empty"}"><button type="button" class="app-kapsule-ring${mine && !groupSeen(mine, seen) ? " is-new" : ""}" ${mine ? `data-kapsule-open="${escape(mine.userId)}"` : "data-kapsule-create"} aria-label="${mine ? "Voir tes Kapsules" : "Créer une Kapsule"}"><img src="${escape(avatarSrc(user.avatarUrl))}" alt="" loading="lazy" decoding="async" /></button>${canCreate ? '<button type="button" class="app-kapsule-add" data-kapsule-create aria-label="Ajouter une Kapsule">+</button>' : ""}<small>Ta Kapsule</small></div>`
      : "";
    row.innerHTML = own + others.map((group) => `<div class="app-kapsule"><button type="button" class="app-kapsule-ring${groupSeen(group, seen) ? "" : " is-new"}" data-kapsule-open="${escape(group.userId)}" aria-label="Kapsules de ${escape(group.displayName)}"><img src="${escape(cover(group))}" alt="" loading="lazy" decoding="async" /></button><small>${escape(group.displayName)}</small></div>`).join("");
    row.hidden = false;
    // The first new Kapsule of the first circles is fetched in the background: opening one is then instant.
    clearTimeout(renderKapsules.preload);
    renderKapsules.preload = setTimeout(() => {
      others.slice(0, 3).forEach((group) => void preloadItem(group.items.find((item) => !seen[item.id]) || group.items[0]));
    }, 1500);
  }

  // Studio Kapsule, comme une story : l'appareil photo s'ouvre tout de suite, puis on écrit directement
  // sur la photo (texte déplaçable, couleur, fond). Le texte est incrusté dans l'image au moment de publier.
  // Une vidéo garde son texte en légende ; le vocal reste disponible.
  const BRUSH_SIZES = [4, 8, 16];
  const TEXT_COLORS = ["#ffffff", "#111111", "#ff6a3d", "#ff2fd0", "#2fe7ff", "#ffd66f", "#7dffb0"];
  let composer = null;
  function closeComposer() {
    composer?.recording?.cancel?.();
    composer?.stream?.getTracks().forEach((track) => track.stop());
    if (composer?.previewUrl) URL.revokeObjectURL(composer.previewUrl);
    composer?.node.remove();
    composer = null;
    document.body.classList.remove("kapsule-studio-open");
  }

  function openComposer({ camera = true } = {}) {
    const user = kit()?.user?.();
    if (!user) return kit()?.openAuth?.("login");
    closeComposer();
    const isIosNative = window.Capacitor?.getPlatform?.() === "ios";
    // L'app Android ouvre la caméra en mode vidéo dès qu'on accepte photo ET vidéo : la photo et la vidéo
    // ont donc chacune leur bouton là-bas.
    const isAndroidNative = window.Capacitor?.getPlatform?.() === "android";
    // Viseur intégré comme Instagram : le flux de la caméra en plein écran dans le studio (APK Android, et
    // iPhone via le site ajouté à l'écran d'accueil). Pas dans le projet Capacitor iOS, non distribué, qui
    // ne déclare pas l'usage de la caméra (l'accès le ferait planter).
    const canLive = !isIosNative && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);
    const node = document.createElement("div");
    node.className = "kapsule-studio";
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-modal", "true");
    node.setAttribute("aria-label", "Nouvelle Kapsule");
    node.innerHTML = `
      <input type="file" accept="${isAndroidNative ? "image/*" : "image/*,video/*"}" ${isIosNative ? "" : 'capture="environment"'} data-kapsule-camera hidden />
      <input type="file" accept="video/*" ${isIosNative ? "" : 'capture="environment"'} data-kapsule-video hidden />
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mov" data-kapsule-file hidden />
      <div class="kapsule-studio-stage" data-kapsule-stage>
        <video class="kapsule-studio-live" data-kapsule-live playsinline webkit-playsinline muted autoplay hidden></video>
        <div class="kapsule-studio-empty" data-kapsule-empty${camera && canLive ? " hidden" : ""}>
          <strong>Ta Kapsule</strong>
          <small>Visible 24 h en haut de « Pour toi »</small>
          <div class="kapsule-studio-sources">
            <button type="button" data-kapsule-shoot><i aria-hidden="true">📷</i><b>Photo</b></button>
            <button type="button" data-kapsule-film><i aria-hidden="true">🎥</i><b>Vidéo</b></button>
            <button type="button" data-kapsule-gallery><i aria-hidden="true">🖼</i><b>Galerie</b></button>
            <button type="button" data-kapsule-record><i aria-hidden="true">🎙</i><b>Vocal</b></button>
          </div>
        </div>
        <div class="kapsule-studio-media" data-kapsule-preview></div>
        <canvas class="kapsule-studio-draw" data-kapsule-draw></canvas>
        <div class="kapsule-studio-text" data-kapsule-text hidden><span data-kapsule-text-view></span></div>
      </div>
      <header class="kapsule-studio-top">
        <button type="button" data-kapsule-composer-close aria-label="Fermer">×</button>
        <div class="kapsule-studio-tools" data-kapsule-tools hidden>
          <button type="button" data-kapsule-pen aria-label="Dessiner sur la photo">✎</button>
          <button type="button" data-kapsule-write aria-label="Écrire sur la photo">Aa</button>
          <button type="button" data-kapsule-pill aria-label="Fond du texte" aria-pressed="true">▣</button>
        </div>
      </header>
      <div class="kapsule-studio-editor" data-kapsule-editor hidden>
        <input maxlength="120" placeholder="Écris quelque chose…" data-kapsule-caption enterkeyhint="done" />
        <div class="kapsule-studio-colors">${TEXT_COLORS.map((color, index) => `<button type="button" data-kapsule-color="${color}" style="--c:${color}" aria-label="Couleur ${index + 1}"${index === 0 ? ' aria-pressed="true"' : ""}></button>`).join("")}</div>
        <button type="button" class="kapsule-studio-done" data-kapsule-done>OK</button>
      </div>
      <div class="kapsule-studio-drawbar" data-kapsule-drawbar hidden>
        <div class="kapsule-studio-colors">${TEXT_COLORS.map((color, index) => `<button type="button" data-kapsule-ink="${color}" style="--c:${color}" aria-label="Couleur ${index + 1}"${index === 0 ? ' aria-pressed="true"' : ""}></button>`).join("")}</div>
        <div class="kapsule-studio-drawactions">
          <div class="kapsule-studio-sizes">${BRUSH_SIZES.map((size, index) => `<button type="button" data-kapsule-size="${size}" style="--s:${size}px" aria-label="Épaisseur ${index + 1}"${index === 1 ? ' aria-pressed="true"' : ""}><i></i></button>`).join("")}</div>
          <button type="button" class="kapsule-studio-undo" data-kapsule-undo disabled>Annuler</button>
          <button type="button" class="kapsule-studio-done" data-kapsule-draw-done>OK</button>
        </div>
      </div>
      <footer class="kapsule-studio-cam" data-kapsule-cambar hidden>
        <div class="kapsule-studio-modes">
          <button type="button" data-kapsule-film><b>Vidéo</b></button>
          <button type="button" class="is-active" disabled><b>Photo</b></button>
          <button type="button" data-kapsule-record><b>Vocal</b></button>
        </div>
        <div class="kapsule-studio-shots">
          <button type="button" class="kapsule-studio-round" data-kapsule-gallery aria-label="Galerie">🖼</button>
          <button type="button" class="kapsule-studio-shutter" data-kapsule-snap aria-label="Prendre la photo"><i></i></button>
          <button type="button" class="kapsule-studio-round" data-kapsule-flip aria-label="Changer de caméra">⟲</button>
        </div>
      </footer>
      <footer class="kapsule-studio-bottom" data-kapsule-bottom hidden>
        <button type="button" class="kapsule-studio-retake" data-kapsule-retake>Reprendre</button>
        <button type="button" class="kapsule-studio-publish" data-kapsule-publish><img src="${escape(avatarSrc(user.avatarUrl))}" alt="" /><span>Ta Kapsule</span><b>›</b></button>
      </footer>
      <p class="kapsule-status" data-kapsule-status role="status"></p>`;
    document.body.append(node);
    document.body.classList.add("kapsule-studio-open");
    composer = { node, file: null, kind: "", recording: null, previewUrl: "", text: { x: .5, y: .42, color: TEXT_COLORS[0], pill: true }, strokes: [], ink: { color: TEXT_COLORS[0], size: BRUSH_SIZES[1] }, frame: null, moved: false, stream: null, facing: "environment", liveFailed: false };
    const $in = (selector) => node.querySelector(selector);
    const preview = $in("[data-kapsule-preview]");
    const status = $in("[data-kapsule-status]");
    const textBox = $in("[data-kapsule-text]");
    const textView = $in("[data-kapsule-text-view]");
    const caption = $in("[data-kapsule-caption]");
    const editor = $in("[data-kapsule-editor]");
    const drawbar = $in("[data-kapsule-drawbar]");
    const pad = createDrawPad($in("[data-kapsule-draw]"), $in("[data-kapsule-stage]"), () => composer?.strokes || [], () => {
      if (composer) $in("[data-kapsule-undo]").disabled = !composer.strokes.length;
    });

    const paintText = () => {
      const value = caption.value.trim();
      textView.textContent = value;
      textBox.hidden = !value || composer.kind === "voice";
      textBox.style.left = `${composer.text.x * 100}%`;
      textBox.style.top = `${composer.text.y * 100}%`;
      textBox.style.setProperty("--c", composer.text.color);
      textBox.classList.toggle("has-pill", composer.text.pill);
      textBox.classList.toggle("is-dark", composer.text.color === "#111111");
    };
    const live = $in("[data-kapsule-live]");
    const cambar = $in("[data-kapsule-cambar]");
    const stopLive = () => {
      composer.liveToken = (composer.liveToken || 0) + 1;
      composer.stream?.getTracks().forEach((track) => track.stop());
      composer.stream = null;
      live.srcObject = null;
      live.hidden = true;
      cambar.hidden = true;
      node.classList.remove("is-live");
    };
    const showSources = (message = "") => {
      $in("[data-kapsule-empty]").hidden = false;
      status.textContent = message;
    };
    const startLive = async () => {
      stopLive();
      const token = composer.liveToken;
      $in("[data-kapsule-empty]").hidden = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: composer.facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (composer?.node !== node || composer.liveToken !== token || composer.file) { stream.getTracks().forEach((track) => track.stop()); return; }
        composer.stream = stream;
        live.srcObject = stream;
        live.classList.toggle("is-mirrored", composer.facing === "user");
        live.hidden = false;
        cambar.hidden = false;
        node.classList.add("is-live");
        status.textContent = "";
        await live.play().catch(() => {});
        // Android (galerie) et iPhone (app quittée) coupent la caméra : elle revient toute seule une fois
        // de retour à l'écran, pas avant (un iPhone refuse la caméra à une page cachée).
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
          const revive = () => { if (composer?.stream === stream && !composer.file) void startLive(); };
          if (document.visibilityState === "visible") setTimeout(revive, 400);
          else document.addEventListener("visibilitychange", revive, { once: true });
        });
      } catch (error) {
        if (composer?.node !== node || composer.liveToken !== token) return;
        composer.liveFailed = true;
        showSources(error?.name === "NotAllowedError"
          ? "Accès à la caméra refusé. Essaie Photo ou choisis un fichier dans Galerie."
          : "Viseur indisponible. Utilise Photo ou Galerie.");
      }
    };
    // Ce que montre le viseur, à l'identique : le cadre plein écran, en miroir pour la caméra selfie.
    const snap = async () => {
      const width = live.videoWidth;
      const height = live.videoHeight;
      if (!width || !height) return;
      const box = live.getBoundingClientRect();
      const scale = Math.max(box.width / width, box.height / height);
      const cropWidth = Math.round(Math.min(width, box.width / scale));
      const cropHeight = Math.round(Math.min(height, box.height / scale));
      const canvas = document.createElement("canvas");
      canvas.width = cropWidth;
      canvas.height = cropHeight;
      const context = canvas.getContext("2d");
      if (composer.facing === "user") { context.translate(cropWidth, 0); context.scale(-1, 1); }
      context.drawImage(live, (width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
      node.classList.add("is-flash");
      setTimeout(() => node.classList.remove("is-flash"), 200);
      fx()?.haptic?.("light");
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", .92));
      if (!blob || !composer || composer.node !== node) return;
      setFile(new File([blob], "kapsule.jpg", { type: "image/jpeg" }), "image");
    };
    // « Reprendre » : retour au viseur, la photo et ce qu'on avait écrit dessus sont oubliés.
    const resetMedia = () => {
      if (composer.previewUrl) URL.revokeObjectURL(composer.previewUrl);
      Object.assign(composer, { file: null, kind: "", previewUrl: "", strokes: [], frame: null });
      preview.innerHTML = "";
      preview.style.background = "";
      caption.value = "";
      node.classList.remove("has-media");
      $in("[data-kapsule-tools]").hidden = true;
      $in("[data-kapsule-bottom]").hidden = true;
      closeEditor();
      closeDrawing();
      pad.redraw();
    };
    const setFile = (file, kind) => {
      stopLive();
      if (composer.previewUrl) URL.revokeObjectURL(composer.previewUrl);
      composer.file = file;
      composer.kind = kind;
      composer.previewUrl = URL.createObjectURL(file);
      preview.innerHTML = kind === "image"
        ? `<img class="kapsule-studio-photo" src="${composer.previewUrl}" alt="" />`
        : kind === "video"
          ? `<video src="${composer.previewUrl}" muted playsinline autoplay loop></video>`
          : `<div class="kapsule-studio-voice">${window.ImmigreVoice?.render?.(composer.previewUrl, "", true) || "<span>Vocal prêt.</span>"}</div>`;
      node.classList.add("has-media");
      $in("[data-kapsule-empty]").hidden = true;
      $in("[data-kapsule-tools]").hidden = kind === "voice";
      $in("[data-kapsule-pen]").hidden = kind !== "image";
      composer.strokes = [];
      composer.frame = null;
      preview.style.background = "";
      if (kind === "image") void framePhoto();
      closeDrawing();
      pad.redraw();
      $in("[data-kapsule-bottom]").hidden = false;
      status.textContent = "";
      paintText();
    };
    // Comme Instagram : la photo entière, centrée, sur un fond fait de ses couleurs. Deux doigts pour
    // l'agrandir (jusqu'à remplir l'écran), un doigt pour la déplacer.
    const paintFrame = () => {
      const photo = preview.querySelector(".kapsule-studio-photo");
      const frame = composer.frame;
      if (!photo || !frame) return;
      const box = preview.getBoundingClientRect();
      const fit = Math.min(box.width / frame.width, box.height / frame.height);
      photo.style.width = `${frame.width * fit}px`;
      photo.style.height = `${frame.height * fit}px`;
      photo.style.transform = `translate(-50%, -50%) translate(${frame.x * box.width}px, ${frame.y * box.height}px) scale(${frame.scale})`;
    };
    const framePhoto = async () => {
      const file = composer.file;
      try {
        const bitmap = await createImageBitmap(file);
        if (composer?.file !== file) return bitmap.close?.();
        const colors = photoColors(bitmap);
        composer.frame = { width: bitmap.width, height: bitmap.height, scale: 1, x: 0, y: 0, colors };
        bitmap.close?.();
        preview.style.background = `linear-gradient(${colors[0]}, ${colors[1]})`;
        paintFrame();
      } catch {}
    };
    const pointers = new Map();
    let gesture = null;
    const startGesture = () => {
      const points = [...pointers.values()];
      const frame = composer.frame;
      const centre = points.length > 1 ? [(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2] : points[0];
      gesture = {
        centre,
        spread: points.length > 1 ? Math.hypot(points[0][0] - points[1][0], points[0][1] - points[1][1]) : 0,
        scale: frame.scale, x: frame.x, y: frame.y,
        box: preview.getBoundingClientRect(),
      };
    };
    preview.addEventListener("pointerdown", (event) => {
      if (!composer.frame || node.classList.contains("is-writing") || node.classList.contains("is-drawing")) return;
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      preview.setPointerCapture?.(event.pointerId);
      if (pointers.size === 1) composer.moved = false;
      startGesture();
    });
    preview.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId) || !gesture) return;
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      const points = [...pointers.values()];
      const frame = composer.frame;
      const centre = points.length > 1 ? [(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2] : points[0];
      const dx = centre[0] - gesture.centre[0];
      const dy = centre[1] - gesture.centre[1];
      if (!composer.moved && Math.hypot(dx, dy) < 6 && points.length < 2) return;
      composer.moved = true;
      if (points.length > 1 && gesture.spread) {
        const spread = Math.hypot(points[0][0] - points[1][0], points[0][1] - points[1][1]);
        frame.scale = Math.min(6, Math.max(.5, gesture.scale * spread / gesture.spread));
      }
      frame.x = Math.min(1, Math.max(-1, gesture.x + dx / gesture.box.width));
      frame.y = Math.min(1, Math.max(-1, gesture.y + dy / gesture.box.height));
      paintFrame();
    });
    const endPointer = (event) => {
      if (!pointers.delete(event.pointerId)) return;
      if (pointers.size) startGesture(); else gesture = null;
    };
    preview.addEventListener("pointerup", endPointer);
    preview.addEventListener("pointercancel", endPointer);
    const openEditor = () => {
      editor.hidden = false;
      node.classList.add("is-writing");
      caption.focus({ preventScroll: true });
    };
    const closeEditor = () => {
      editor.hidden = true;
      node.classList.remove("is-writing");
      caption.blur();
      paintText();
    };
    // Dessin au doigt : seulement sur les photos (il est incrusté dans l'image à la publication).
    const openDrawing = () => {
      closeEditor();
      node.classList.add("is-drawing");
      drawbar.hidden = false;
      pad.enable(composer.ink);
    };
    function closeDrawing() {
      node.classList.remove("is-drawing");
      drawbar.hidden = true;
      pad.disable();
    }
    const pickFrom = (selector) => { const input = $in(selector); input.value = ""; input.click(); };

    // Le texte se déplace au doigt sur la photo ; un simple appui le rouvre pour le modifier.
    textBox.addEventListener("pointerdown", (event) => {
      if (node.classList.contains("is-writing") || node.classList.contains("is-drawing")) return;
      event.preventDefault();
      const stage = $in("[data-kapsule-stage]").getBoundingClientRect();
      const start = [event.clientX, event.clientY];
      let dragged = false;
      const move = (moveEvent) => {
        if (!dragged && Math.hypot(moveEvent.clientX - start[0], moveEvent.clientY - start[1]) < 6) return;
        dragged = true;
        composer.text.x = Math.min(.92, Math.max(.08, (moveEvent.clientX - stage.left) / stage.width));
        composer.text.y = Math.min(.92, Math.max(.08, (moveEvent.clientY - stage.top) / stage.height));
        paintText();
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        if (!dragged && composer) openEditor();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    caption.addEventListener("input", paintText);
    caption.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); closeEditor(); } });

    node.addEventListener("click", async (event) => {
      const target = event.target;
      if (target.closest("[data-kapsule-composer-close]")) return closeComposer();
      if (target.closest("[data-kapsule-shoot]")) return canLive && !composer.liveFailed ? void startLive() : pickFrom("[data-kapsule-camera]");
      if (target.closest("[data-kapsule-snap]")) return void snap();
      if (target.closest("[data-kapsule-flip]")) {
        composer.facing = composer.facing === "user" ? "environment" : "user";
        return void startLive();
      }
      if (target.closest("[data-kapsule-gallery]")) return pickFrom("[data-kapsule-file]");
      if (target.closest("[data-kapsule-film]")) return pickFrom("[data-kapsule-video]");
      if (target.closest("[data-kapsule-retake]")) {
        if (canLive && !composer.liveFailed) { resetMedia(); return void startLive(); }
        return pickFrom(composer.kind === "voice" ? "[data-kapsule-file]" : composer.kind === "video" ? "[data-kapsule-video]" : "[data-kapsule-camera]");
      }
      if (target.closest("[data-kapsule-write]")) { closeDrawing(); return openEditor(); }
      if (target.closest("[data-kapsule-pen]")) return node.classList.contains("is-drawing") ? closeDrawing() : openDrawing();
      if (target.closest("[data-kapsule-draw-done]")) return closeDrawing();
      if (target.closest("[data-kapsule-undo]")) { composer.strokes.pop(); pad.redraw(); return; }
      const ink = target.closest("[data-kapsule-ink]");
      if (ink) {
        composer.ink.color = ink.dataset.kapsuleInk;
        node.querySelectorAll("[data-kapsule-ink]").forEach((button) => button.setAttribute("aria-pressed", String(button === ink)));
        return;
      }
      const size = target.closest("[data-kapsule-size]");
      if (size) {
        composer.ink.size = Number(size.dataset.kapsuleSize);
        node.querySelectorAll("[data-kapsule-size]").forEach((button) => button.setAttribute("aria-pressed", String(button === size)));
        return;
      }
      if (target.closest("[data-kapsule-done]")) return closeEditor();
      if (target.closest("[data-kapsule-pill]")) {
        composer.text.pill = !composer.text.pill;
        target.closest("[data-kapsule-pill]").setAttribute("aria-pressed", String(composer.text.pill));
        return paintText();
      }
      const color = target.closest("[data-kapsule-color]");
      if (color) {
        composer.text.color = color.dataset.kapsuleColor;
        node.querySelectorAll("[data-kapsule-color]").forEach((button) => button.setAttribute("aria-pressed", String(button === color)));
        return paintText();
      }
      // Toucher la photo ouvre l'écriture, comme sur Instagram.
      if (target.closest("[data-kapsule-preview]") && composer.kind && composer.kind !== "voice" && editor.hidden && !node.classList.contains("is-drawing")) {
        if (composer.moved) { composer.moved = false; return; }
        return openEditor();
      }
      if (target.closest("[data-kapsule-record]")) {
        const Recording = window.ImmigreVoice?.Recording;
        if (!Recording) return;
        const button = target.closest("[data-kapsule-record]");
        if (composer.recording?.recorder?.state === "recording") { await composer.recording.stop(); return; }
        composer.recording = new Recording(
          (seconds) => { button.querySelector("b").textContent = `Stop · ${Math.floor(seconds)} s`; button.classList.add("is-recording"); },
          (blob) => {
            button.classList.remove("is-recording");
            button.querySelector("b").textContent = "Vocal";
            const type = blob.type || "audio/webm";
            setFile(new File([blob], `kapsule.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`, { type }), "voice");
          },
          (error) => {
            button.classList.remove("is-recording");
            button.querySelector("b").textContent = "Vocal";
            status.textContent = error?.message || "Micro indisponible.";
          },
        );
        status.textContent = "";
        void composer.recording.start();
        return;
      }
      if (target.closest("[data-kapsule-publish]") && composer.file) {
        const publish = target.closest("[data-kapsule-publish]");
        const draft = composer;
        const { file, kind } = draft;
        publish.disabled = true;
        status.textContent = "Envoi de ta Kapsule…";
        try {
          const words = caption.value.trim();
          // Photo : réduite à la taille d'un écran avant l'envoi (une photo d'appareil fait souvent plusieurs Mo).
          // Avec du texte, il est incrusté dans l'image, pas besoin de légende en plus.
          const photo = kind === "image" && file.type !== "image/gif";
          const prepared = photo ? await burnText(file, words, draft.text, $in("[data-kapsule-stage]"), draft.strokes, draft.frame) : null;
          if (composer !== draft || draft.file !== file) return;
          const asset = await kit().upload(prepared || file, kind === "voice" ? { voice: true } : { allowAudio: false });
          // Une fermeture ou un nouvel essai pendant l’envoi annule cette publication.
          if (composer !== draft || draft.file !== file) return;
          const media = { ...asset, type: kind === "voice" ? "voice" : asset.type };
          const data = await kit().api({ action: "add-kapsule", media, caption: prepared ? "" : words });
          kapsules.groups = Array.isArray(data.kapsules) ? data.kapsules : kapsules.groups;
          kapsules.loadedAt = Date.now();
          renderKapsules();
          if (composer === draft && draft.file === file) closeComposer();
          fx()?.haptic?.("success");
          kit()?.toast?.("Kapsule publiée pour 24 h.");
        } catch (error) {
          if (composer === draft && draft.file === file) status.textContent = error?.message || "La Kapsule n'a pas pu être envoyée.";
        } finally {
          publish.disabled = false;
        }
      }
    });
    const onPicked = (event) => {
      let file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if ((!file.type || file.type === "application/octet-stream") && /\.mov$/i.test(file.name)) {
        file = new File([file], file.name, { type: "video/quicktime", lastModified: file.lastModified });
      }
      if (!file.type.startsWith("image/") && !["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) {
        status.textContent = "Choisis une photo ou une vidéo MP4, MOV ou WebM.";
        return;
      }
      if (file.size > 50 * 1024 * 1024) { status.textContent = "Le média doit faire moins de 50 Mo."; return; }
      setFile(file, file.type.startsWith("video/") ? "video" : "image");
    };
    $in("[data-kapsule-camera]").addEventListener("change", onPicked);
    $in("[data-kapsule-file]").addEventListener("change", onPicked);
    $in("[data-kapsule-video]")?.addEventListener("change", onPicked);
    // Un appui sur « + » ouvre directement le viseur ; sans lui, l'appareil photo du téléphone
    // (encore dans le geste de l'utilisateur).
    if (camera) canLive ? void startLive() : pickFrom("[data-kapsule-camera]");
  }

  // Un trait lissé : courbes entre les milieux des points, pour un rendu net même avec peu de points.
  function traceStroke(context, stroke, map, scale = 1) {
    const points = stroke.points.map(([x, y]) => map(x, y));
    if (!points.length) return;
    context.save();
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.lineWidth = stroke.size * scale;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    if (points.length === 1) {
      context.arc(points[0][0], points[0][1], stroke.size * scale / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      context.moveTo(points[0][0], points[0][1]);
      for (let index = 1; index < points.length - 1; index += 1) {
        const [x, y] = points[index];
        const [nextX, nextY] = points[index + 1];
        context.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
      }
      context.lineTo(points.at(-1)[0], points.at(-1)[1]);
      context.stroke();
    }
    context.restore();
  }

  // Calque de dessin de l'éditeur. Pendant le geste, seul le nouveau morceau du trait est peint (pas de
  // redessin complet) et les points intermédiaires du doigt (coalesced) sont gardés : le trait suit sans saccade.
  function createDrawPad(canvas, stage, strokes, onChange) {
    const context = canvas.getContext("2d");
    let ink = null;
    let current = null;
    let box = null;
    const resize = () => {
      box = stage.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(box.width * ratio));
      canvas.height = Math.max(1, Math.round(box.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const toStage = (x, y) => [x * box.width, y * box.height];
    const redraw = () => {
      resize();
      context.clearRect(0, 0, box.width, box.height);
      strokes().forEach((stroke) => traceStroke(context, stroke, toStage));
      onChange();
    };
    const pointAt = (event) => [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    const brush = () => {
      context.strokeStyle = current.color;
      context.fillStyle = current.color;
      context.lineWidth = current.size;
      context.lineCap = "round";
      context.lineJoin = "round";
    };
    canvas.addEventListener("pointerdown", (event) => {
      if (!ink || current) return;
      event.preventDefault();
      box = stage.getBoundingClientRect();
      try { canvas.setPointerCapture(event.pointerId); } catch {}
      const start = pointAt(event);
      current = { id: event.pointerId, color: ink.color, size: ink.size, points: [start], mid: start };
      brush();
      const [x, y] = toStage(...start);
      context.beginPath();
      context.arc(x, y, current.size / 2, 0, Math.PI * 2);
      context.fill();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!current || event.pointerId !== current.id) return;
      const coalesced = event.getCoalescedEvents?.() || [];
      brush();
      context.beginPath();
      context.moveTo(...toStage(...current.mid));
      for (const sample of coalesced.length ? coalesced : [event]) {
        const point = pointAt(sample);
        const last = current.points.at(-1);
        if (Math.hypot((point[0] - last[0]) * box.width, (point[1] - last[1]) * box.height) < 1.5) continue;
        current.points.push(point);
        const mid = [(last[0] + point[0]) / 2, (last[1] + point[1]) / 2];
        context.quadraticCurveTo(...toStage(...last), ...toStage(...mid));
        current.mid = mid;
      }
      context.stroke();
    });
    const finish = (event) => {
      if (!current || event.pointerId !== current.id) return;
      const { color, size, points, mid } = current;
      if (points.length > 1) {
        brush();
        context.beginPath();
        context.moveTo(...toStage(...mid));
        context.lineTo(...toStage(...points.at(-1)));
        context.stroke();
      }
      current = null;
      strokes().push({ color, size, points });
      onChange();
    };
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
    return {
      enable(nextInk) { ink = nextInk; redraw(); },
      disable() { ink = null; current = null; },
      redraw,
    };
  }

  // Deux couleurs de la photo (haut et bas) pour le fond, comme Instagram.
  function photoColors(bitmap) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 2;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(bitmap, 0, 0, 1, 2);
      const data = context.getImageData(0, 0, 1, 2).data;
      const shade = (index) => `rgb(${data.slice(index, index + 3).map((value) => Math.round(value * .7)).join(", ")})`;
      return [shade(0), shade(4)];
    } catch {
      return ["#16161c", "#0b0b10"];
    }
  }

  // La Kapsule publiée est exactement l'écran de l'éditeur : le fond de couleurs, la photo à la place
  // et à la taille choisies, le texte et les dessins au même endroit.
  async function burnText(file, words, text, stage, strokes = [], frame = null) {
    try {
      const bitmap = await createImageBitmap(file);
      const box = stage.getBoundingClientRect();
      const width = 1080;
      const height = Math.min(2400, Math.round(width * box.height / box.width));
      const k = width / box.width;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      const view = frame || { scale: 1, x: 0, y: 0, colors: photoColors(bitmap) };
      const background = context.createLinearGradient(0, 0, 0, height);
      background.addColorStop(0, view.colors[0]);
      background.addColorStop(1, view.colors[1]);
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
      const size = Math.min(width / bitmap.width, height / bitmap.height) * view.scale;
      const centreX = width / 2 + view.x * width;
      const centreY = height / 2 + view.y * height;
      context.drawImage(bitmap, centreX - bitmap.width * size / 2, centreY - bitmap.height * size / 2, bitmap.width * size, bitmap.height * size);
      bitmap.close?.();
      strokes.forEach((stroke) => traceStroke(context, stroke, (x, y) => [x * width, y * height], k));
      if (words) {
        const fontSize = 26 * k;
        context.font = `800 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        const maxWidth = width * .8;
        const lines = [];
        for (const word of words.split(/\s+/)) {
          const last = lines.at(-1);
          if (last && context.measureText(`${last} ${word}`).width <= maxWidth) lines[lines.length - 1] = `${last} ${word}`;
          else lines.push(word);
        }
        const lineHeight = fontSize * 1.25;
        const textX = text.x * width;
        const top = text.y * height - (lines.length * lineHeight) / 2;
        lines.forEach((line, index) => {
          const y = top + lineHeight * index + lineHeight / 2;
          if (text.pill) {
            const lineWidth = context.measureText(line).width + fontSize * .8;
            context.fillStyle = text.color === "#ffffff" ? "rgba(0, 0, 0, .55)" : text.color === "#111111" ? "rgba(255, 255, 255, .85)" : "rgba(0, 0, 0, .5)";
            context.beginPath();
            context.roundRect?.(textX - lineWidth / 2, y - lineHeight / 2, lineWidth, lineHeight, fontSize * .3);
            context.fill();
          } else {
            context.shadowColor = "rgba(0, 0, 0, .55)";
            context.shadowBlur = fontSize * .25;
          }
          context.fillStyle = text.color;
          context.fillText(line, textX, y);
          context.shadowBlur = 0;
        });
      }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", .88));
      return blob ? new File([blob], "kapsule.jpg", { type: "image/jpeg" }) : null;
    } catch {
      return null;
    }
  }

  // Viewer: full screen, progress bars, tap right / left, swipe down or × to close.
  let viewer = null;
  const IMAGE_DURATION = 5000;

  function closeViewer() {
    if (!viewer) return;
    cancelAnimationFrame(viewer.frame);
    viewer.node.querySelectorAll("audio, video").forEach((media) => media.pause());
    viewer.node.remove();
    viewer = null;
    renderKapsules();
  }

  function openViewer(userId) {
    const order = kapsules.groups;
    const groupIndex = order.findIndex((group) => String(group.userId) === String(userId));
    if (groupIndex < 0) return;
    closeViewer();
    const node = document.createElement("div");
    node.className = "kapsule-viewer";
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-modal", "true");
    document.body.append(node);
    const group = order[groupIndex];
    const seen = seenMap();
    const firstUnseen = group.items.findIndex((item) => !seen[item.id]);
    viewer = { node, groupIndex, itemIndex: firstUnseen < 0 ? 0 : firstUnseen, startedAt: 0, frame: 0, paused: false, elapsed: 0 };
    showItem();
    bindViewerGestures(node);
  }

  // Vues : envoyées par petits paquets au serveur (jamais pour ses propres Kapsules).
  const pendingViews = new Set();
  let viewTimer = 0;
  function queueView(id) {
    pendingViews.add(id);
    clearTimeout(viewTimer);
    viewTimer = setTimeout(() => {
      const kapsuleIds = [...pendingViews];
      pendingViews.clear();
      if (kapsuleIds.length) kit()?.api?.({ action: "view-kapsules", kapsuleIds }).catch(() => {});
    }, 1200);
  }
  const agoLabel = (date) => {
    const elapsed = Date.now() - new Date(date).getTime();
    return elapsed < 60_000 ? "à l'instant" : elapsed < 3_600_000 ? `${Math.floor(elapsed / 60_000)} min` : `${Math.floor(elapsed / 3_600_000)} h`;
  };

  async function loadViews(item) {
    const button = viewer?.node.querySelector("[data-kapsule-views]");
    if (!button) return;
    try {
      const data = await kit().api({ action: "kapsule-viewers", kapsuleId: item.id });
      item.viewers = Array.isArray(data.viewers) ? data.viewers : [];
      if (viewer?.node.querySelector("[data-kapsule-views]") !== button) return;
      const liked = item.viewers.filter((person) => person.liked).length;
      button.querySelector("b").textContent = `${item.viewers.length} vue${item.viewers.length > 1 ? "s" : ""}${liked ? ` · ${liked} KEUR` : ""}`;
    } catch {
      button.querySelector("b").textContent = "Vues";
    }
  }

  // KEUR sur une Kapsule : le grand cœur KEUR jaillit, le bouton bat. Gardé sur l'appareil pour l'afficher
  // tout de suite, envoyé au serveur pour que l'auteur le voie dans sa liste.
  const KEURS_KEY = "immigre-kapsule-keurs";
  function keurs() {
    try { return new Set(JSON.parse(localStorage.getItem(KEURS_KEY) || "[]")); } catch { return new Set(); }
  }
  function saveKeurs(set) {
    try { localStorage.setItem(KEURS_KEY, JSON.stringify([...set].slice(-300))); } catch {}
  }
  async function toggleKeur(button) {
    const item = kapsules.groups[viewer?.groupIndex]?.items[viewer.itemIndex];
    if (!item) return;
    const set = keurs();
    const liked = !set.has(item.id);
    if (liked) set.add(item.id); else set.delete(item.id);
    saveKeurs(set);
    button.classList.toggle("is-active", liked);
    button.setAttribute("aria-pressed", String(liked));
    button.classList.remove("is-beating");
    void button.offsetWidth;
    if (liked) {
      button.classList.add("is-beating");
      const box = viewer.node.querySelector(".kapsule-stage")?.getBoundingClientRect();
      if (box) bigHeart(box.left + box.width / 2, box.top + box.height / 2);
      fx()?.haptic?.("success");
    } else fx()?.haptic?.("light");
    try {
      await kit().api({ action: "like-kapsule", kapsuleId: item.id, liked });
    } catch {
      const undo = keurs();
      if (liked) undo.delete(item.id); else undo.add(item.id);
      saveKeurs(undo);
      if (button.isConnected) { button.classList.toggle("is-active", !liked); button.setAttribute("aria-pressed", String(!liked)); }
      kit()?.toast?.("Le KEUR n'est pas passé.", "error");
    }
  }

  function openViewersSheet(item) {
    setPaused(true);
    const viewers = item.viewers || [];
    const sheet = document.createElement("div");
    sheet.className = "kapsule-viewers";
    sheet.innerHTML = `<div class="kapsule-viewers-panel"><header><strong>👁 ${viewers.length} vue${viewers.length > 1 ? "s" : ""}</strong><button type="button" data-kapsule-viewers-close aria-label="Fermer">×</button></header>${viewers.length
      ? `<ul>${viewers.map((person) => `<li><img src="${escape(avatarSrc(person.avatarUrl))}" alt="" loading="lazy" /><span><strong>${escape(person.displayName)}</strong><small>@${escape(person.username)}</small></span>${person.liked ? `<img class="kapsule-viewer-keur" src="${KEUR_IMAGE}" alt="KEUR" />` : ""}<time>${agoLabel(person.viewedAt)}</time></li>`).join("")}</ul>`
      : "<p>Personne ne l'a encore vue.</p>"}</div>`;
    viewer.node.append(sheet);
    sheet.addEventListener("click", (event) => {
      event.stopPropagation();
      if (event.target === sheet || event.target.closest("[data-kapsule-viewers-close]")) { sheet.remove(); setPaused(false); }
    });
    sheet.addEventListener("pointerdown", (event) => event.stopPropagation());
  }

  // Images sized for a phone screen (an original photo can weigh several MB).
  function kapsuleImage(url) {
    const value = String(url || "");
    const sized = /res\.cloudinary\.com\/.+\/image\/upload\//.test(value) && !/\/image\/upload\/[^/]*w_\d/.test(value)
      ? value.replace("/image/upload/", "/image/upload/c_limit,w_1080,q_auto:good/")
      : value;
    return kit()?.image?.(sized) || sized;
  }
  const preloaded = new Map();
  function preloadItem(item) {
    if (!item || item.mediaType === "video" || item.mediaType === "voice") return Promise.resolve();
    const src = kapsuleImage(item.mediaUrl);
    if (!preloaded.has(src)) {
      const image = new Image();
      image.decoding = "async";
      image.src = src;
      preloaded.set(src, (image.decode ? image.decode() : Promise.resolve()).catch(() => {}));
      if (preloaded.size > 30) preloaded.delete(preloaded.keys().next().value);
    }
    return preloaded.get(src);
  }
  // The next two Kapsules load while this one is shown: tapping forward is then instant.
  function preloadAhead() {
    let { groupIndex, itemIndex } = viewer;
    for (let count = 0; count < 2; count += 1) {
      const group = kapsules.groups[groupIndex];
      if (itemIndex < group.items.length - 1) itemIndex += 1;
      else if (groupIndex < kapsules.groups.length - 1) { groupIndex += 1; itemIndex = 0; }
      else return;
      void preloadItem(kapsules.groups[groupIndex].items[itemIndex]);
    }
  }

  // The current Kapsule stays on screen until the next image is ready: no black flash between two.
  function showItem() {
    const group = kapsules.groups[viewer.groupIndex];
    const item = group?.items[viewer.itemIndex];
    if (!item) return closeViewer();
    cancelAnimationFrame(viewer.frame);
    const token = viewer.token = (viewer.token || 0) + 1;
    const ready = preloadItem(item);
    let settled = false;
    ready.then(() => { settled = true; });
    Promise.race([ready, new Promise((resolve) => setTimeout(resolve, settled ? 0 : 1500))]).then(() => {
      if (viewer && viewer.token === token) renderItem(group, item);
    });
  }

  function renderItem(group, item) {
    markSeen(item.id);
    const user = kit()?.user?.();
    const own = user && String(user.id) === String(group.userId);
    if (user && !own) queueView(item.id);
    const media = item.mediaType === "video"
      ? `<video src="${escape(item.mediaUrl)}" playsinline webkit-playsinline autoplay data-kapsule-media></video>`
      : item.mediaType === "voice"
        ? `<div class="kapsule-voice"><img src="${escape(avatarSrc(group.avatarUrl))}" alt="" /><audio src="${escape(item.mediaUrl)}" autoplay playsinline data-kapsule-media></audio><span>🎙 Vocal</span></div>`
        : `<img src="${escape(kapsuleImage(item.mediaUrl))}" alt="" decoding="sync" data-kapsule-media />`;
    const ago = agoLabel(item.createdAt);
    viewer.node.innerHTML = `<div class="kapsule-bars">${group.items.map((entry, index) => `<i><b style="width:${index < viewer.itemIndex ? 100 : 0}%"></b></i>`).join("")}</div>
      <header class="kapsule-head"><img src="${escape(avatarSrc(group.avatarUrl))}" alt="" /><strong>${escape(group.displayName)}</strong><small>${ago}</small>${own ? `<button type="button" data-kapsule-delete="${escape(item.id)}" aria-label="Supprimer cette Kapsule">Supprimer</button>` : ""}<button type="button" data-kapsule-close aria-label="Fermer">×</button></header>
      <div class="kapsule-stage">${media}</div>
      ${item.caption ? `<p class="kapsule-caption-text">${escape(item.caption)}</p>` : ""}
      ${own ? `<button type="button" class="kapsule-views" data-kapsule-views><span aria-hidden="true">👁</span><b>…</b></button>` : ""}
      ${user && !own ? `<button type="button" class="kapsule-keur${keurs().has(item.id) ? " is-active" : ""}" data-kapsule-keur aria-label="KEUR" aria-pressed="${keurs().has(item.id)}"><img src="${KEUR_IMAGE}" alt="" /></button>` : ""}
      <button type="button" class="kapsule-zone is-prev" data-kapsule-prev aria-label="Précédente"></button>
      <button type="button" class="kapsule-zone is-next" data-kapsule-next aria-label="Suivante"></button>`;
    viewer.elapsed = 0;
    viewer.startedAt = performance.now();
    const node = viewer.node.querySelector("[data-kapsule-media]");
    viewer.media = node;
    // Une Kapsule composée a déjà la forme d'un écran : elle le remplit. Les autres images restent entières.
    if (node?.tagName === "IMG") {
      const fill = () => {
        const box = node.parentElement.getBoundingClientRect();
        const ratio = (node.naturalWidth / node.naturalHeight) / (box.width / box.height);
        node.classList.toggle("is-screen", ratio > .85 && ratio < 1.18);
      };
      if (node.complete && node.naturalWidth) fill(); else node.addEventListener("load", fill, { once: true });
    }
    viewer.bar = viewer.node.querySelectorAll(".kapsule-bars b")[viewer.itemIndex];
    preloadAhead();
    if (node && node.tagName !== "IMG") {
      node.addEventListener("ended", () => next());
      // Un média illisible ne bloque pas la suite.
      node.addEventListener("error", () => setTimeout(() => { if (viewer?.media === node) next(); }, 800));
      // Lecture avec le son refusée (vidéo) : elle repart sans le son plutôt que de rester figée.
      node.play?.().catch(() => {
        if (node.tagName !== "VIDEO" || viewer?.media !== node) return;
        node.muted = true;
        node.play().catch(() => {});
      });
    }
    cancelAnimationFrame(viewer.frame);
    tick();
    if (own) void loadViews(item);
  }

  function itemDuration() {
    const node = viewer?.media;
    if (node && node.tagName !== "IMG" && Number.isFinite(node.duration) && node.duration > 0) return node.duration * 1000;
    return IMAGE_DURATION;
  }

  function tick() {
    if (!viewer) return;
    const now = performance.now();
    if (!viewer.paused) viewer.elapsed += now - viewer.startedAt;
    viewer.startedAt = now;
    const node = viewer.media;
    const progress = node && node.tagName !== "IMG" && node.duration > 0
      ? node.currentTime / node.duration
      : viewer.elapsed / IMAGE_DURATION;
    const bar = viewer.bar;
    if (bar) bar.style.width = `${Math.min(100, progress * 100)}%`;
    if ((!node || node.tagName === "IMG") && viewer.elapsed >= itemDuration()) return next();
    viewer.frame = requestAnimationFrame(tick);
  }

  function next() {
    if (!viewer) return;
    const group = kapsules.groups[viewer.groupIndex];
    if (viewer.itemIndex < group.items.length - 1) viewer.itemIndex += 1;
    else if (viewer.groupIndex < kapsules.groups.length - 1) { viewer.groupIndex += 1; viewer.itemIndex = 0; }
    else return closeViewer();
    showItem();
  }

  function previous() {
    if (!viewer) return;
    if (viewer.itemIndex > 0) viewer.itemIndex -= 1;
    else if (viewer.groupIndex > 0) { viewer.groupIndex -= 1; viewer.itemIndex = 0; }
    showItem();
  }

  function setPaused(paused) {
    if (!viewer) return;
    viewer.paused = paused;
    const media = viewer.node.querySelector("audio[data-kapsule-media], video[data-kapsule-media]");
    if (media) paused ? media.pause() : media.play?.().catch(() => {});
  }

  function bindViewerGestures(node) {
    let press = null;
    node.addEventListener("pointerdown", (event) => {
      if (event.target.closest("[data-kapsule-close], [data-kapsule-delete], [data-kapsule-views], [data-kapsule-keur], .kapsule-viewers")) return;
      press = { y: event.clientY, at: performance.now(), held: false };
      press.timer = setTimeout(() => { if (press) { press.held = true; setPaused(true); } }, 220);
    });
    node.addEventListener("pointermove", (event) => {
      if (!press) return;
      const dy = Math.max(0, event.clientY - press.y);
      node.style.transform = dy ? `translateY(${dy}px)` : "";
      node.style.opacity = dy ? String(Math.max(.4, 1 - dy / 600)) : "";
    });
    const release = (event) => {
      if (!press) return;
      clearTimeout(press.timer);
      const dy = event.clientY - press.y;
      const held = press.held;
      press = null;
      node.style.transform = "";
      node.style.opacity = "";
      if (held) setPaused(false);
      if (dy > 110) { closeViewer(); return; }
      node.dataset.suppressTap = held || Math.abs(dy) > 12 ? "1" : "";
    };
    node.addEventListener("pointerup", release);
    node.addEventListener("pointercancel", release);
    node.addEventListener("click", async (event) => {
      if (event.target.closest("[data-kapsule-close]")) return closeViewer();
      const keur = event.target.closest("[data-kapsule-keur]");
      if (keur) return toggleKeur(keur);
      if (event.target.closest("[data-kapsule-views]")) {
        const item = kapsules.groups[viewer.groupIndex]?.items[viewer.itemIndex];
        if (item) openViewersSheet(item);
        return;
      }
      const remove = event.target.closest("[data-kapsule-delete]");
      if (remove) {
        setPaused(true);
        if (!window.confirm("Supprimer cette Kapsule ?")) { setPaused(false); return; }
        try {
          const data = await kit().api({ action: "delete-kapsule", kapsuleId: remove.dataset.kapsuleDelete });
          kapsules.groups = Array.isArray(data.kapsules) ? data.kapsules : kapsules.groups;
          closeViewer();
        } catch (error) {
          kit()?.toast?.(error?.message || "Suppression impossible.", "error");
          setPaused(false);
        }
        return;
      }
      if (node.dataset.suppressTap === "1") { node.dataset.suppressTap = ""; return; }
      if (event.target.closest("[data-kapsule-next]")) next();
      else if (event.target.closest("[data-kapsule-prev]")) previous();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (viewer) {
      if (event.key === "Escape") closeViewer();
      else if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") previous();
    } else if (composer && event.key === "Escape") closeComposer();
  });

  // Bouton retour d'Android (social-hub.js) : il ferme d'abord le studio ou le visionneur.
  window.ImmigreKapsules = {
    close() {
      if (viewer) { closeViewer(); return true; }
      if (composer) { closeComposer(); return true; }
      return false;
    },
  };

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-kapsule-create], [data-v4-create]")) { if (kit()?.canCreateKapsule !== false) openComposer(); return; }
    const open = event.target.closest("[data-kapsule-open]");
    if (open) openViewer(open.dataset.kapsuleOpen);
  });

  window.addEventListener("immigre:viewchange", (event) => { if (event.detail?.view === "feed" || (event.detail?.view === "home" && document.getElementById("v4Stories"))) void loadKapsules(); });
  window.addEventListener("immigre:authchange", () => renderKapsules());
  // Website (site-app-extras.js): same row on its Social page.
  window.addEventListener("immigre:site-user", () => renderKapsules());
  window.addEventListener("immigre:kapsules-refresh", () => void loadKapsules());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && document.body.dataset.appScreen === "feed") void loadKapsules();
  });

  function setup() {
    setupShareButton();
    // The player extras row is created lazily: retry when the player opens.
    const playerScreen = document.getElementById("hubPlayerScreen");
    if (playerScreen) new MutationObserver(() => setupShareButton()).observe(playerScreen, { childList: true, subtree: true });
    void loadKapsules({ force: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();

// The best-reply preview is a div (it can contain buttons): keyboard support by hand.
document.addEventListener("keydown", (event) => {
  const peek = event.target.closest?.(".app-reply-peek");
  if (!peek || event.target !== peek || (event.key !== "Enter" && event.key !== " ")) return;
  event.preventDefault();
  peek.click();
});


/* Fenêtre de publication : aperçu en direct du post et anneau de caractères. */
(() => {
  "use strict";
  const body = document.getElementById("appComposeBody");
  const count = document.getElementById("appComposeCount");
  const writing = body?.closest(".compose-writing");
  if (!body || !count || !writing) return;
  const escapeText = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const preview = document.createElement("div");
  preview.className = "compose-live-preview";
  preview.hidden = true;
  preview.setAttribute("aria-live", "polite");
  writing.after(preview);

  function render() {
    const text = body.value;
    const length = text.length;
    const max = Number(body.maxLength) || 700;
    count.style.setProperty("--fill", String(Math.min(1, length / max)));
    count.classList.toggle("is-near", length >= max * .85 && length < max);
    count.classList.toggle("is-full", length >= max);
    const media = document.querySelectorAll("#appUploadPreview > *").length;
    if (!text.trim()) { preview.hidden = true; return; }
    const user = window.ImmigreSocialKit?.user?.() || {};
    const formatted = (window.ImmigreEmotes?.format ? window.ImmigreEmotes.format(text) : escapeText(text))
      .replace(/(^|\s)#([\p{L}\p{N}_]{2,40})/gu, "$1<b>#$2</b>")
      .replace(/(^|\s)@([\p{L}\p{N}_.-]{3,24})/gu, "$1<i>@$2</i>")
      .replace(/\n/g, "<br />");
    const avatar = window.ImmigreSocialKit?.avatar?.(user.avatarUrl) || "/assets/logos/immigre-production-logo.png";
    preview.innerHTML = `<small>APERÇU</small><header><img src="${escapeText(avatar)}" alt="" /><strong>${escapeText(user.displayName || user.username || "Toi")}</strong><span>@${escapeText(user.username || "toi")} · maintenant</span></header><p>${formatted}</p>${media ? `<em>+ ${media} média${media > 1 ? "s" : ""}</em>` : ""}`;
    preview.hidden = false;
  }
  body.addEventListener("input", render);
  new MutationObserver(render).observe(count, { childList: true, characterData: true, subtree: true });
  document.getElementById("appComposeForm")?.addEventListener("reset", () => setTimeout(render, 0));
})();
