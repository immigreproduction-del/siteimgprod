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
  let vinyl = false;
  try { vinyl = localStorage.getItem(VINYL_KEY) === "1"; } catch {}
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
    vinyl = !vinyl;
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
})();
