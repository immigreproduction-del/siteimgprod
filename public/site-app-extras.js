/* App features on the website, with the app's own modules: Kapsules (social-pulse.js), Kafmoments
   (kafmoments.js) and the vinyl deck (vinyl-scratch.js). This file only plugs them into the site:
   its player, its account and a small toast. Loaded after script.js, before kafmoments.js and social-pulse.js. */
(() => {
  "use strict";
  const site = window.ImmigreSiteBridge;
  const player = document.getElementById("globalMusicPlayer");
  if (!site || !player) return;
  const logo = "/assets/logos/immigre-production-logo.png";

  // Toasts sent by the shared modules ("Konnecte-toi…", "Kapsule publiée…").
  let toastNode = null;
  let toastTimer = 0;
  function toast(message, tone = "") {
    const text = typeof message === "string" ? message : message?.message;
    if (!text) return;
    if (!toastNode) {
      toastNode = document.createElement("div");
      toastNode.className = "site-shared-toast";
      toastNode.setAttribute("role", "status");
      document.body.append(toastNode);
    }
    toastNode.dataset.page = message?.page || "";
    toastNode.textContent = text;
    toastNode.classList.toggle("is-error", (tone || message?.tone) === "error");
    toastNode.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastNode.classList.remove("is-visible"), Number(message?.duration) || 3200);
  }
  window.addEventListener("immigre:toast", (event) => toast(event.detail));

  // What social-pulse.js expects from the app (social-app.js), answered by the site.
  window.ImmigreSocialKit ||= {
    api: (body) => site.api(body),
    // Kapsules are only watched on the website.
    canCreateKapsule: false,
    user: () => site.user(),
    openAuth: (mode) => site.openAuth(mode || "login"),
    toast,
    avatar: (url) => url || logo,
    image: (url) => url,
  };

  // Kapsules: refreshed each time the Social page opens.
  let lastPage = "";
  new MutationObserver(() => {
    const page = document.body.dataset.page || "";
    if (page === "social" && lastPage !== "social") window.dispatchEvent(new CustomEvent("immigre:kapsules-refresh"));
    if (toastNode?.dataset.page && toastNode.dataset.page !== page) toastNode.classList.remove("is-visible");
    lastPage = page;
  }).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

  // Player extras under the title, like the app: Vinyle and Kafmoment.
  const trackBox = player.querySelector(".global-player-track");
  const artwork = document.getElementById("globalPlayerArtwork");
  const progress = document.getElementById("globalPlayerProgress");
  if (!trackBox || !artwork || !progress) return;
  const extras = document.createElement("div");
  extras.className = "global-player-extras";
  trackBox.querySelector("div")?.append(extras);

  // The seek bar gets a wrapper so the Kafmoment markers line up with it.
  const seek = document.createElement("span");
  seek.className = "global-player-seek";
  progress.before(seek);
  seek.append(progress);

  // Kafmoment bubbles float just above the player.
  const bubbles = document.createElement("div");
  bubbles.className = "global-player-moments";
  bubbles.setAttribute("aria-hidden", "true");
  player.append(bubbles);

  window.ImmigreKafmomentsHost = () => ({
    stage: bubbles,
    timeline: seek,
    extras: () => extras,
    panel: player,
    seek: (seconds) => site.seek(seconds),
    user: () => site.user(),
  });

  // ---------------------------------------------------------------------------------------------
  // Vinyl mode: the cover becomes a spinning record. Holding it stops the music, turning it moves in the
  // track (one turn = 12 s) and the real sound follows the hand (vinyl-scratch.js) once a piece is ready.
  const VINYL_KEY = "immigre-site-vinyl";
  const disc = document.createElement("span");
  disc.className = "global-player-disc";
  artwork.before(disc);
  disc.append(artwork);
  let miniVinyl = false;
  try { miniVinyl = localStorage.getItem(VINYL_KEY) === "1"; } catch {}
  let vinyl = miniVinyl;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "hub-player-chip hub-vinyl-toggle";
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/></svg><span>Vinyle</span>';
  extras.append(toggle);
  const scratch = () => window.ImmigreScratch;
  const applyVinyl = () => {
    player.classList.toggle("is-vinyl", vinyl);
    toggle.setAttribute("aria-pressed", String(vinyl));
    toggle.setAttribute("aria-label", vinyl ? "Afficher la pochette" : "Mode vinyle");
    toggle.title = vinyl ? "Afficher la pochette" : "Mode vinyle : attrape le disque pour scratcher";
    disc.title = vinyl ? "Attrape le disque et tourne-le pour scratcher" : "";
  };
  toggle.addEventListener("click", () => {
    miniVinyl = vinyl = !vinyl;
    try { localStorage.setItem(VINYL_KEY, vinyl ? "1" : "0"); } catch {}
    applyVinyl();
    scratch()?.unlock();
    setTimeout(warm, 60);
  });
  applyVinyl();

  const spinSeconds = 6;
  const secondsPerTurn = 12;
  let drag = null;
  let frame = 0;
  let silent = false;
  const elapsed = document.getElementById("globalPlayerCurrentTime");
  const centre = () => { const box = disc.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
  const angleAt = (x, y, point) => Math.atan2(y - point.y, x - point.x);
  const discAngle = () => { try { const matrix = new DOMMatrixReadOnly(getComputedStyle(artwork).transform); return Math.atan2(matrix.b, matrix.a); } catch { return 0; } };
  const limit = (seconds) => drag.duration > 0 ? Math.min(drag.duration, Math.max(0, seconds)) : Math.max(0, seconds);
  const handOffset = () => drag.turned / (Math.PI * 2) * secondsPerTurn;
  const formatTime = (seconds) => { const total = Math.max(0, Math.floor(seconds)); return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`; };
  const setSilent = (value) => { silent = value; site.setSilent(value); };

  function warm() {
    const track = site.track();
    if (drag || !vinyl || !track || player.hidden || document.visibilityState !== "visible") return;
    if (!site.playing() && scratch()?.covers(track, site.position(), 0, 0)) return;
    void scratch()?.warm(track, site.position(), site.duration());
  }
  setInterval(warm, 2000);

  const paint = () => {
    frame = 0;
    if (!drag) return;
    artwork.style.transform = `rotate(${drag.rotation + drag.turned}rad)`;
    const current = drag.deck ? limit(drag.deck.position()) : limit(drag.base + handOffset());
    if (drag.duration > 0) progress.value = String((current / drag.duration) * 100);
    if (elapsed) elapsed.textContent = formatTime(current);
    if (expanded) drawGrooves(current);
  };

  disc.addEventListener("pointerdown", (event) => {
    const track = site.track();
    if (!vinyl || !track || event.button > 0 || drag) return;
    event.preventDefault();
    scratch()?.unlock();
    const point = centre();
    const base = site.position();
    const deck = scratch()?.start(track, base, site.volume() / 100) || null;
    drag = { id: event.pointerId, point, last: angleAt(event.clientX, event.clientY, point), rotation: discAngle(), turned: 0, duration: site.duration(), base, deck };
    try { disc.setPointerCapture(event.pointerId); } catch {}
    artwork.style.transform = `rotate(${drag.rotation}rad)`;
    player.classList.add("is-scratching");
    if (deck) setSilent(true);
  });
  disc.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const angle = angleAt(event.clientX, event.clientY, drag.point);
    let delta = angle - drag.last;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    drag.last = angle;
    drag.turned += delta;
    drag.deck?.setTarget(limit(drag.base + handOffset()));
    if (!frame) frame = requestAnimationFrame(paint);
  });
  // However the scratch ends (button up, gesture lost, tab hidden), the player is never left silent.
  function finish() {
    if (!drag) { if (silent) setSilent(false); return; }
    const { turned, rotation, deck } = drag;
    const target = deck ? limit(deck.stop()) : limit(drag.base + handOffset());
    drag = null;
    cancelAnimationFrame(frame); frame = 0;
    player.classList.remove("is-scratching");
    // The record spins on from where the hand left it.
    const degrees = (((rotation + turned) * 180 / Math.PI) % 360 + 360) % 360;
    artwork.style.removeProperty("transform");
    artwork.style.animationDelay = `${-degrees / 360 * spinSeconds}s`;
    if (deck || Math.abs(turned) > .02) site.seek(target);
    if (silent) setSilent(false);
  }
  const release = (event) => { if (drag && event.pointerId === drag.id) finish(); };
  disc.addEventListener("pointerup", release);
  disc.addEventListener("pointercancel", release);
  disc.addEventListener("lostpointercapture", release);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") finish(); });
  window.addEventListener("pagehide", finish);
  // A new title starts from the record's upright position.
  artwork.addEventListener("load", () => artwork.style.removeProperty("animation-delay"));

  // Keep the actual audio, iframe, scratch handlers and Kafmoments mounted.
  const launch = document.createElement("button");
  launch.type = "button";
  launch.id = "deckLaunch";
  launch.setAttribute("aria-label", "Ouvrir la platine");
  launch.setAttribute("aria-haspopup", "dialog");
  launch.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/></svg>Platine';
  extras.append(launch);
  const back = document.getElementById("deckBack");
  const share = document.getElementById("deckShare");
  const queue = document.getElementById("globalPlayerQueue");
  const queueToggle = document.getElementById("globalPlayerQueueToggle");
  const arm = player.querySelector(".deck-arm");
  let expanded = false;
  let previousFocus;

  // Mirror the track's waveform around the centre of the record. The audio element
  // is never rerouted through Web Audio (important for protected cross-origin streams).
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const nativeAudio = document.getElementById("globalPlayerAudio");
  const halo = document.createElement("canvas");
  halo.className = "deck-wave";
  halo.setAttribute("aria-hidden", "true");
  disc.append(halo);
  const pen = halo.getContext("2d");
  const bins = new Float32Array(108);
  const display = new Float32Array(bins.length);
  const rays = Array.from(bins, (_, i) => {
    const angle = Math.PI * i / bins.length;
    return [Math.sin(angle), Math.cos(angle)];
  });
  const switchWave = document.getElementById("deckWave");
  let waveEnabled = true;
  let waveFrame = 0;
  let lastPaint = 0;
  let lastSong = "";
  const glow = player.querySelector(".deck-radiance");
  let intensity = -1;
  function clearWave() {
    intensity = -1;
    glow?.style.removeProperty("opacity");
    halo.hidden = true;
    display.fill(0);
  }
  function drawGrooves(seconds) {
    if (!pen || !waveEnabled || motion.matches) return;
    const id = site.track()?.id;
    if (lastSong !== id) {
      lastSong = id;
      clearWave();
      switchWave.hidden = true;
    }
    if (!scratch()?.readPeaks?.(id, seconds, bins)) {
      if (!halo.hidden) clearWave();
      return;
    }
    switchWave.hidden = false;
    halo.hidden = false;
    const radius = halo.width / 2;
    pen.setTransform(1, 0, 0, 1, radius, radius);
    pen.clearRect(-radius, -radius, halo.width, halo.height);
    pen.lineWidth = radius * .009;
    pen.lineCap = "round";
    pen.strokeStyle = player.style.getPropertyValue("--groove-light") || "#f4cf88";
    let energy = 0;
    pen.beginPath();
    for (let i = 0; i < bins.length; i++) {
      const [x, y] = rays[i];
      const level = display[i] = Math.max(bins[i], display[i] * .82);
      energy += level * level;
      const inner = radius * .87;
      const outer = inner + radius * (.008 + .102 * level);
      pen.moveTo(x * inner, y * inner);
      pen.lineTo(x * outer, y * outer);
      pen.moveTo(-x * inner, y * inner);
      pen.lineTo(-x * outer, y * outer);
    }
    pen.stroke();
    const next = Math.round(Math.sqrt(energy / bins.length) * 12);
    if (glow && next !== intensity) {
      intensity = next;
      glow.style.opacity = Math.min(1, .52 + next * .055);
    }
  }
  function paintWave(time) {
    waveFrame = 0;
    if (!expanded || motion.matches || !waveEnabled || document.hidden || !site.playing() || nativeAudio.paused) return;
    if (!drag && time - lastPaint >= 33) {
      drawGrooves(nativeAudio.currentTime);
      lastPaint = time;
    }
    waveFrame = requestAnimationFrame(paintWave);
  }
  function syncWave() {
    cancelAnimationFrame(waveFrame);
    clearWave();
    if (!expanded || motion.matches || document.hidden || !pen) {
      switchWave.hidden = true;
      return;
    }
    const size = Math.min(1200, Math.ceil(disc.offsetWidth * Math.min(devicePixelRatio, 2)));
    if (size !== halo.width) halo.width = halo.height = size;
    if (!waveEnabled) switchWave.hidden = false;
    else waveFrame = requestAnimationFrame(paintWave);
  }
  switchWave.addEventListener("click", () => {
    waveEnabled = !waveEnabled;
    switchWave.setAttribute("aria-pressed", String(waveEnabled));
    syncWave();
  });
  nativeAudio.addEventListener("playing", syncWave);
  nativeAudio.addEventListener("pause", syncWave);
  nativeAudio.addEventListener("emptied", () => { switchWave.hidden = true; clearWave(); });
  document.addEventListener("visibilitychange", syncWave);
  motion.addEventListener("change", syncWave);
  if ("ResizeObserver" in window) new ResizeObserver(() => { if (expanded) syncWave(); }).observe(disc);
  // A native playing event can precede the player widget's state update.
  new MutationObserver(syncWave).observe(player, { attributes:true, attributeFilter:["class"] });
  const positionArm = () => {
    if (!expanded) return;
    const fraction = Math.min(1, site.position() / (site.duration() || Infinity));
    arm.style.setProperty("--groove", (fraction * 23).toFixed(2) + "deg");
  };
  window.addEventListener("immigre:player-progress", positionArm);
  function closePanel() {
    const close = player.querySelector(".kafmoment-composer:not([hidden]) [data-km-close]");
    if (close) {
      close.click();
      extras.querySelector(".kafmoment-open")?.focus();
    } else if (!queue.hidden) {
      queueToggle.click();
      queueToggle.focus();
    } else return false;
    return true;
  }
  function expand(value) {
    if (expanded === value) return;
    finish();
    if (value) previousFocus = document.activeElement;
    expanded = value;
    vinyl = expanded || miniVinyl;
    applyVinyl();
    player.classList.toggle("is-deck", expanded);
    document.documentElement.classList.toggle("deck-open", expanded);
    syncWave();
    if (expanded) {
      player.setAttribute("role", "dialog");
      player.setAttribute("aria-modal", "true");
      player.scrollTop = 0;
      positionArm();
      back.focus({ preventScroll: true });
      scratch()?.unlock();
      warm();
    } else {
      player.removeAttribute("role");
      player.removeAttribute("aria-modal");
      previousFocus?.focus({ preventScroll: true });
    }
  }
  launch.addEventListener("click", () => expand(true));
  // Swipe on the title only. The record, sliders and controls keep their own gestures.
  const title = document.getElementById("globalPlayerTitle");
  let swipe;
  title.addEventListener("pointerdown", event => {
    if (expanded || !event.isPrimary || event.pointerType !== "touch") return;
    title.setPointerCapture(event.pointerId);
    swipe = { id:event.pointerId, x:event.clientX, y:event.clientY };
  });
  title.addEventListener("pointercancel", () => { swipe = null; });
  title.addEventListener("pointerup", event => {
    if (swipe?.id !== event.pointerId) return;
    const dy = event.clientY - swipe.y;
    const dx = event.clientX - swipe.x;
    swipe = null;
    if (Math.abs(dy) < 34 || Math.abs(dy) < Math.abs(dx)) return;
    if (dy < 0) launch.click();
    else document.getElementById("globalPlayerClose").click();
  });
  back.addEventListener("click", () => expand(false));
  share.addEventListener("click", () => {
    if (!site.track()) return toast("Choisis un titre avant de le partager.");
    expand(false);
    if (!site.user()) return site.openAuth("login");
    setPage("social");
    setSocialSurface("social", { scroll: false });
    shareCurrentTrackToSocial();
    const input = document.getElementById("socialPostBody");
    input.focus({ preventScroll: true });
    const form = input.closest("form");
    form.scrollIntoView({ block:"start", behavior:"instant" });
  });
  player.addEventListener("click", event => {
    if (expanded && !queue.hidden && !queue.contains(event.target) && !queueToggle.contains(event.target)) queueToggle.click();
  });
  document.addEventListener("keydown", (event) => {
    if (!expanded) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      if (!closePanel()) expand(false);
    } else if (event.key === "Tab") {
      const buttons = [...player.querySelectorAll("button:enabled,input:enabled,a[href]")].filter(el => el.getClientRects().length);
      if (!player.contains(document.activeElement) || document.activeElement === (event.shiftKey ? buttons[0] : buttons.at(-1))) {
        event.preventDefault();
        (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
      }
    }
  }, true);
  // Also release the scroll lock on history navigation or when the player is cleared.
  new MutationObserver(() => expand(false)).observe(document.body, { attributes:true, attributeFilter:["data-page"] });
  new MutationObserver(() => { if (player.hidden) expand(false); }).observe(player, { attributes:true, attributeFilter:["hidden"] });
})();
