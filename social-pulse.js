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
    if (!user && !others.length) { row.hidden = true; row.replaceChildren(); return; }
    const own = user
      ? `<div class="app-kapsule is-own${mine ? "" : " is-empty"}"><button type="button" class="app-kapsule-ring${mine && !groupSeen(mine, seen) ? " is-new" : ""}" ${mine ? `data-kapsule-open="${escape(mine.userId)}"` : "data-kapsule-create"} aria-label="${mine ? "Voir tes Kapsules" : "Créer une Kapsule"}"><img src="${escape(avatarSrc(user.avatarUrl))}" alt="" loading="lazy" decoding="async" /></button><button type="button" class="app-kapsule-add" data-kapsule-create aria-label="Ajouter une Kapsule">+</button><small>Ta Kapsule</small></div>`
      : "";
    row.innerHTML = own + others.map((group) => `<div class="app-kapsule"><button type="button" class="app-kapsule-ring${groupSeen(group, seen) ? "" : " is-new"}" data-kapsule-open="${escape(group.userId)}" aria-label="Kapsules de ${escape(group.displayName)}"><img src="${escape(avatarSrc(group.avatarUrl))}" alt="" loading="lazy" decoding="async" /></button><small>${escape(group.displayName)}</small></div>`).join("");
    row.hidden = false;
  }

  // Composer: a photo, a video or a voice note, with a short caption.
  let composer = null;
  function closeComposer() {
    composer?.recording?.cancel?.();
    composer?.node.remove();
    composer = null;
  }

  function openComposer() {
    const user = kit()?.user?.();
    if (!user) return kit()?.openAuth?.("login");
    closeComposer();
    const node = document.createElement("div");
    node.className = "kapsule-composer";
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-modal", "true");
    node.setAttribute("aria-label", "Nouvelle Kapsule");
    node.innerHTML = `<div class="kapsule-composer-panel">
      <header><strong>Nouvelle Kapsule</strong><small>Visible 24 h en haut de « Pour toi »</small><button type="button" data-kapsule-composer-close aria-label="Fermer">×</button></header>
      <div class="kapsule-composer-preview" data-kapsule-preview><span>Choisis une photo, une vidéo ou enregistre un vocal.</span></div>
      <div class="kapsule-composer-tools">
        <label class="kapsule-tool"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" data-kapsule-file hidden /><span aria-hidden="true">🖼</span>Photo / vidéo</label>
        <button type="button" class="kapsule-tool" data-kapsule-record><span aria-hidden="true">🎙</span><b>Vocal</b></button>
      </div>
      <input class="kapsule-caption" maxlength="120" placeholder="Un petit mot (facultatif)" data-kapsule-caption />
      <button type="button" class="app-button kapsule-publish" data-kapsule-publish disabled>Publier la Kapsule</button>
      <p class="kapsule-status" data-kapsule-status role="status"></p>
    </div>`;
    document.body.append(node);
    composer = { node, file: null, kind: "", recording: null, previewUrl: "" };
    const preview = node.querySelector("[data-kapsule-preview]");
    const publish = node.querySelector("[data-kapsule-publish]");
    const status = node.querySelector("[data-kapsule-status]");
    const recordButton = node.querySelector("[data-kapsule-record]");

    const setFile = (file, kind) => {
      if (composer.previewUrl) URL.revokeObjectURL(composer.previewUrl);
      composer.file = file;
      composer.kind = kind;
      composer.previewUrl = URL.createObjectURL(file);
      preview.innerHTML = kind === "image"
        ? `<img src="${composer.previewUrl}" alt="" />`
        : kind === "video"
          ? `<video src="${composer.previewUrl}" muted playsinline autoplay loop></video>`
          : window.ImmigreVoice?.render?.(composer.previewUrl, "", true) || "<span>Vocal prêt.</span>";
      publish.disabled = false;
    };

    node.addEventListener("click", async (event) => {
      if (event.target === node || event.target.closest("[data-kapsule-composer-close]")) return closeComposer();
      if (event.target.closest("[data-kapsule-record]")) {
        const Recording = window.ImmigreVoice?.Recording;
        if (!Recording) return;
        if (composer.recording?.recorder?.state === "recording") { await composer.recording.stop(); return; }
        composer.recording = new Recording(
          (seconds) => { recordButton.querySelector("b").textContent = `Stop · ${Math.floor(seconds)} s`; recordButton.classList.add("is-recording"); },
          (blob) => {
            recordButton.classList.remove("is-recording");
            recordButton.querySelector("b").textContent = "Refaire";
            const type = blob.type || "audio/webm";
            setFile(new File([blob], `kapsule.${type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"}`, { type }), "voice");
          },
          (error) => {
            recordButton.classList.remove("is-recording");
            recordButton.querySelector("b").textContent = "Vocal";
            status.textContent = error?.message || "Micro indisponible.";
          },
        );
        status.textContent = "";
        void composer.recording.start();
        return;
      }
      if (event.target.closest("[data-kapsule-publish]") && composer.file) {
        publish.disabled = true;
        status.textContent = "Envoi de ta Kapsule...";
        try {
          const asset = await kit().upload(composer.file, composer.kind === "voice" ? { voice: true } : { allowAudio: false });
          const media = { ...asset, type: composer.kind === "voice" ? "voice" : asset.type };
          const caption = node.querySelector("[data-kapsule-caption]").value.trim();
          const data = await kit().api({ action: "add-kapsule", media, caption });
          kapsules.groups = Array.isArray(data.kapsules) ? data.kapsules : kapsules.groups;
          kapsules.loadedAt = Date.now();
          renderKapsules();
          closeComposer();
          fx()?.haptic?.("success");
          kit()?.toast?.("Kapsule publiée pour 24 h.");
        } catch (error) {
          status.textContent = error?.message || "La Kapsule n'a pas pu être envoyée.";
          publish.disabled = false;
        }
      }
    });
    node.querySelector("[data-kapsule-file]").addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 50 * 1024 * 1024) { status.textContent = "Le média doit faire moins de 50 Mo."; return; }
      status.textContent = "";
      setFile(file, file.type.startsWith("video/") ? "video" : "image");
    });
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

  function showItem() {
    const group = kapsules.groups[viewer.groupIndex];
    const item = group?.items[viewer.itemIndex];
    if (!item) return closeViewer();
    markSeen(item.id);
    const user = kit()?.user?.();
    const own = user && String(user.id) === String(group.userId);
    const media = item.mediaType === "video"
      ? `<video src="${escape(item.mediaUrl)}" playsinline webkit-playsinline autoplay data-kapsule-media></video>`
      : item.mediaType === "voice"
        ? `<div class="kapsule-voice"><img src="${escape(avatarSrc(group.avatarUrl))}" alt="" /><audio src="${escape(item.mediaUrl)}" autoplay playsinline data-kapsule-media></audio><span>🎙 Vocal</span></div>`
        : `<img src="${escape(kit()?.image?.(item.mediaUrl) || item.mediaUrl)}" alt="" data-kapsule-media />`;
    const elapsed = Date.now() - new Date(item.createdAt).getTime();
    const ago = elapsed < 3_600_000 ? `${Math.max(1, Math.floor(elapsed / 60_000))} min` : `${Math.floor(elapsed / 3_600_000)} h`;
    viewer.node.innerHTML = `<div class="kapsule-bars">${group.items.map((entry, index) => `<i><b style="width:${index < viewer.itemIndex ? 100 : 0}%"></b></i>`).join("")}</div>
      <header class="kapsule-head"><img src="${escape(avatarSrc(group.avatarUrl))}" alt="" /><strong>${escape(group.displayName)}</strong><small>${ago}</small>${own ? `<button type="button" data-kapsule-delete="${escape(item.id)}" aria-label="Supprimer cette Kapsule">Supprimer</button>` : ""}<button type="button" data-kapsule-close aria-label="Fermer">×</button></header>
      <div class="kapsule-stage">${media}</div>
      ${item.caption ? `<p class="kapsule-caption-text">${escape(item.caption)}</p>` : ""}
      <button type="button" class="kapsule-zone is-prev" data-kapsule-prev aria-label="Précédente"></button>
      <button type="button" class="kapsule-zone is-next" data-kapsule-next aria-label="Suivante"></button>`;
    viewer.elapsed = 0;
    viewer.startedAt = performance.now();
    const node = viewer.node.querySelector("[data-kapsule-media]");
    if (node && node.tagName !== "IMG") {
      node.addEventListener("ended", () => next());
      node.play?.().catch(() => {});
    }
    cancelAnimationFrame(viewer.frame);
    tick();
  }

  function itemDuration() {
    const node = viewer?.node.querySelector("[data-kapsule-media]");
    if (node && node.tagName !== "IMG" && Number.isFinite(node.duration) && node.duration > 0) return node.duration * 1000;
    return IMAGE_DURATION;
  }

  function tick() {
    if (!viewer) return;
    const now = performance.now();
    if (!viewer.paused) viewer.elapsed += now - viewer.startedAt;
    viewer.startedAt = now;
    const node = viewer.node.querySelector("[data-kapsule-media]");
    const progress = node && node.tagName !== "IMG" && node.duration > 0
      ? node.currentTime / node.duration
      : viewer.elapsed / IMAGE_DURATION;
    const bar = viewer.node.querySelectorAll(".kapsule-bars b")[viewer.itemIndex];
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
      if (event.target.closest("[data-kapsule-close], [data-kapsule-delete]")) return;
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

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-kapsule-create]")) { openComposer(); return; }
    const open = event.target.closest("[data-kapsule-open]");
    if (open) openViewer(open.dataset.kapsuleOpen);
  });

  window.addEventListener("immigre:viewchange", (event) => { if (event.detail?.view === "feed") void loadKapsules(); });
  window.addEventListener("immigre:authchange", () => renderKapsules());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && document.body.dataset.appScreen === "feed") void loadKapsules();
  });

  function setup() {
    setupShareButton();
    // The player extras row is created lazily: retry when the player opens.
    new MutationObserver(() => setupShareButton()).observe(document.getElementById("hubPlayerScreen") || document.body, { childList: true, subtree: true });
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
