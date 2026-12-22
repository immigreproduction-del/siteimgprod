/* Site public — V4.
   1. Le mouvement : changement de page, onglets, thème, pochette qui file dans le lecteur, arrivée des cartes.
   2. La couleur vivante : le site prend la teinte de la pochette affichée ou du morceau en lecture.
   3. La scène d'accueil : une roue de pochettes à lancer (souris, doigt, clavier), puis trois panneaux.
   4. Le Social : arrivée des tweets et réactions animées.
   La lecture reste celle de script.js, appelée par window.ImmigreSite. */
(() => {
  "use strict";

  const site = window.ImmigreSite;
  const root = document.documentElement;
  const $ = (selector) => document.querySelector(selector);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!site) return;

  const artwork = (track, size) => String(track?.artwork || "").replace("-t500x500.", `-${size}.`);
  const plural = (count, word) => `${count.toLocaleString("fr-FR")} ${word}${count > 1 ? "s" : ""}`;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };


  /* ---------- Animations : oui ou non ----------
     Par défaut, le site suit le réglage du système (Windows : « Effets d'animation »). Le visiteur peut
     décider autrement ici ; son choix est retenu sur cet appareil et vaut pour toutes les feuilles de style. */
  const MOTION_KEY = "immigre-motion";
  const readMotion = () => { try { return localStorage.getItem(MOTION_KEY); } catch { return null; } };
  const calm = () => root.classList.contains("is-calm");
  const motionRules = [];
  const collectMotionRules = (rules) => {
    for (const rule of rules || []) {
      if (rule.media && /prefers-reduced-motion/.test(rule.media.mediaText)) motionRules.push([rule.media, rule.media.mediaText]);
      if (rule.cssRules) collectMotionRules(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { collectMotionRules(sheet.cssRules); } catch { /* feuille externe */ } }

  function applyMotion() {
    const choice = readMotion();
    const quiet = choice ? choice === "off" : reducedMotion.matches;
    root.classList.toggle("is-calm", quiet);
    for (const [media, original] of motionRules) {
      const wantsQuiet = !/no-preference/.test(original);
      const wanted = choice ? (wantsQuiet === quiet ? "all" : "not all") : original;
      if (media.mediaText !== wanted) media.mediaText = wanted;
    }
    document.querySelectorAll("[data-motion-toggle]").forEach((button) => {
      if (button.classList.contains("stage-motion")) button.hidden = !quiet || Boolean(choice);
      else button.textContent = quiet ? "Activer les animations" : "Couper les animations";
    });
  }
  applyMotion();
  reducedMotion.addEventListener("change", applyMotion);
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-motion-toggle]")) return;
    try { localStorage.setItem(MOTION_KEY, calm() ? "on" : "off"); } catch { return; }
    applyMotion();
    // On voit tout de suite l'effet : la roue s'élance.
    if (!calm() && document.body.dataset.page === "home" && window.scrollY < 80) go(4);
    window.dispatchEvent(new Event("scroll"));
  });

  const SPRING = "cubic-bezier(.2,1.25,.35,1)";
  const GLIDE = "cubic-bezier(.16,1,.3,1)";

  /* ---------- Mouvement : pages, onglets, thème ---------- */
  const PAGE_ORDER = ["home", "music", "clips", "playlist", "radio", "social", "profile", "game", "store", "cart", "payment", "account", "wrapped", "contact", "legal"];
  const SURFACE_ORDER = ["social", "hub", "calendar", "ideas", "members"];
  let moving = null;

  function run(update, kind, target) {
    const order = kind === "surface" ? SURFACE_ORDER : PAGE_ORDER;
    const current = kind === "surface" ? document.body.dataset.socialSurface || "social" : document.body.dataset.page || "home";
    if (!document.startViewTransition || calm() || (kind === "page" && current === target)) { update(); return; }
    root.style.setProperty("--way", order.indexOf(target) < order.indexOf(current) ? "-1" : "1");
    if (kind === "theme") {
      const from = $("#themeToggle").getBoundingClientRect();
      root.style.setProperty("--from", `${Math.round(from.left + from.width / 2)}px ${Math.round(from.top + from.height / 2)}px`);
    }
    root.dataset.moving = kind;
    const transition = document.startViewTransition(update);
    moving = transition;
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).then(() => { if (moving === transition) delete root.dataset.moving; });
  }
  window.ImmigreMotion = { run };

  // Une seule pastille par barre : elle glisse d'un onglet à l'autre.
  function slidingPill(bar, activeSelector) {
    if (!bar) return;
    const pill = element("i", "sliding-pill");
    pill.setAttribute("aria-hidden", "true");
    bar.prepend(pill);
    bar.classList.add("has-pill");
    let shown = false;
    const place = () => {
      const active = bar.querySelector(activeSelector);
      pill.style.opacity = active ? "1" : "0";
      if (!active || !active.offsetWidth) { shown = false; return; }
      pill.style.transition = shown ? "" : "none";
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      shown = true;
      if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: active.offsetLeft - (bar.clientWidth - active.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" });
    };
    new MutationObserver(place).observe(bar, { subtree: true, attributes: true, attributeFilter: ["class"] });
    new ResizeObserver(place).observe(bar);
    place();
  }

  /* ---------- Arrivée des cartes et des tweets ---------- */
  const CARDS = ".track-card, .album-card, .product-card, .web-game-banner-grid > a, .home-top-list > li, .daily-vote-card, .social-post, .social-side-card, .web-kommu-stats > div, .web-kommu-body > section, #webIdeasList > *, #webMembersList > *, .community-playlist-card, .legal-card, .account-login-card, .radio-station";
  const seen = new WeakSet();
  let batch = 0;
  const arrivals = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      arrivals.unobserve(entry.target);
      if (calm()) return;
      const delay = Math.min(batch++, 9) * 45;
      entry.target.animate(
        [{ opacity: 0, transform: "translateY(36px) scale(.97)" }, { opacity: 1, transform: "none" }],
        { duration: 620, delay, easing: GLIDE, fill: "backwards" },
      );
    });
    requestAnimationFrame(() => { batch = 0; });
  });
  function watchArrivals(scope = document.querySelector(".page-view.active")) {
    scope?.querySelectorAll(CARDS).forEach((card) => {
      if (seen.has(card)) return;
      seen.add(card);
      arrivals.observe(card);
    });
  }
  // Un fil redessiné ne rejoue pas l'arrivée des tweets déjà vus.
  const knownPosts = new Set();
  function watchFeed() {
    const feed = $("#socialFeed");
    if (!feed) return;
    const read = () => feed.querySelectorAll(".social-post").forEach((post) => {
      if (seen.has(post)) return;
      seen.add(post);
      if (knownPosts.has(post.dataset.socialPost)) return;
      knownPosts.add(post.dataset.socialPost);
      arrivals.observe(post);
    });
    new MutationObserver(read).observe(feed, { childList: true });
    read();
    ["#trackGrid", "#newTracksGrid", "#albumGrid", "#webIdeasList", "#webMembersList", "#storeGrid", "#communityPlaylistGrid"].forEach((selector) => {
      const list = $(selector);
      if (list) new MutationObserver(() => { if (list.closest(".page-view.active")) watchArrivals(list.parentElement); }).observe(list, { childList: true });
    });
  }

  /* ---------- Un son se lance : sa pochette file dans le lecteur ---------- */
  const player = $("#globalMusicPlayer");
  let playerWasOpen = false;
  let lastTap = null;
  const artworkKey = (url) => String(url || "").replace(/-t\d+x\d+\./, ".").split("?")[0];
  document.addEventListener("click", (event) => { lastTap = { x: event.clientX, y: event.clientY, time: performance.now() }; }, true);

  function flyToPlayer() {
    const active = site.active();
    const slot = $("#globalPlayerArtwork");
    if (!player || !active || !slot) return;
    const opening = !playerWasOpen;
    const end = slot.getBoundingClientRect();
    if (calm() || document.hidden) return;
    if (opening) player.animate([{ transform: "translateY(130%)" }, { transform: "none" }], { duration: 700, easing: GLIDE });
    if (!lastTap || performance.now() - lastTap.time > 1500 || !end.width) return;
    const key = artworkKey(active.artwork);
    const source = [...document.querySelectorAll(".page-view.active img")]
      .filter((image) => artworkKey(image.src) === key && image.offsetWidth > 30)
      .map((image) => ({ image, box: image.getBoundingClientRect() }))
      .filter(({ box }) => box.bottom > 0 && box.top < innerHeight)
      .sort((a, b) => Math.hypot(a.box.x + a.box.width / 2 - lastTap.x, a.box.y + a.box.height / 2 - lastTap.y) - Math.hypot(b.box.x + b.box.width / 2 - lastTap.x, b.box.y + b.box.height / 2 - lastTap.y))[0];
    if (!source) return;
    const { image, box } = source;
    const ghost = element("img", "flying-cover");
    ghost.src = image.src;
    ghost.alt = "";
    Object.assign(ghost.style, { left: `${end.left}px`, top: `${end.top}px`, width: `${end.width}px`, height: `${end.height}px` });
    document.body.append(ghost);
    const scale = box.width / end.width;
    const dx = box.left - end.left;
    const dy = box.top - end.top;
    slot.style.opacity = "0";
    const flight = ghost.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      { transform: `translate(${dx * 0.42}px, ${dy * 0.62 - 40}px) scale(${1 + (scale - 1) * 0.42}) rotate(-7deg)`, offset: 0.45 },
      { transform: "none" },
    ], { duration: 760, easing: "cubic-bezier(.5,0,.15,1)" });
    const land = () => {
      ghost.remove();
      slot.style.opacity = "";
      slot.animate([{ transform: "scale(1.22)" }, { transform: "none" }], { duration: 420, easing: SPRING });
    };
    flight.onfinish = land;
    flight.oncancel = land;
  }

  /* ---------- Couleur vivante ---------- */
  // Teinte (0-360) et force (0-1) par page quand aucun morceau n'est chargé.
  const PAGE_TINTS = {
    home: [48, 0.9], music: [320, 0.9], playlist: [320, 0.9], clips: [25, 1], radio: [160, 0.8],
    social: [240, 0.8], game: [90, 1], store: [60, 0.9], cart: [60, 0.9], payment: [60, 0.9],
    account: [275, 0.8], profile: [275, 0.8], wrapped: [95, 1], contact: [235, 0.7],
  };
  const tintCache = new Map();
  let stageTrack = null;

  function readTint(track) {
    const url = artwork(track, "t67x67");
    if (!url.includes("-t67x67.")) return Promise.resolve(null);
    if (!tintCache.has(url)) {
      tintCache.set(url, new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
          try { resolve(dominantTint(image)); } catch { resolve(null); }
        };
        image.onerror = () => { tintCache.delete(url); resolve(null); };
        image.src = url;
      }));
    }
    return tintCache.get(url);
  }

  // Teinte dominante en OKLCH : chaque pixel vote pour sa teinte, plus fort s'il est coloré.
  function dominantTint(image) {
    const size = 32;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    const bins = Array.from({ length: 24 }, () => ({ weight: 0, a: 0, b: 0, count: 0, chroma: 0 }));
    for (let index = 0; index < data.length; index += 4) {
      const r = linear(data[index] / 255);
      const g = linear(data[index + 1] / 255);
      const b = linear(data[index + 2] / 255);
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459085 * b);
      const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      const okA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
      const okB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
      const chroma = Math.hypot(okA, okB);
      if (chroma < 0.03) continue;
      const hue = (Math.atan2(okB, okA) * 180 / Math.PI + 360) % 360;
      const bin = bins[Math.floor(hue / 15) % 24];
      const weight = chroma ** 1.5;
      bin.weight += weight;
      bin.count += 1;
      bin.chroma += chroma;
      bin.a += okA * weight;
      bin.b += okB * weight;
    }
    const score = (index) => bins[index].weight + 0.5 * (bins[(index + 1) % 24].weight + bins[(index + 23) % 24].weight);
    const best = bins.reduce((winner, _, index) => (score(index) > score(winner) ? index : winner), 0);
    if (!bins[best].weight) return [60, 0.12];
    const hue = (Math.atan2(bins[best].b, bins[best].a) * 180 / Math.PI + 360) % 360;
// Force : l'éclat moyen de la teinte gagnante, atténué si elle n'occupe qu'un coin de l'image.
    const vivid = bins[best].chroma / bins[best].count / 0.1;
    const presence = Math.min(1, (bins[best].count / (size * size)) / 0.08);
    const strength = Math.min(1, Math.max(0.2, vivid * (0.35 + 0.65 * presence)));
    return [Math.round(hue), Number(strength.toFixed(2))];
  }

  // Sur l'accueil, la nouvelle couleur part de la pochette et recouvre la scène.
  let wave = null;
  function spreadColor(apply) {
    const layer = $(".stage-wave");
    if (!layer || !stage || calm() || document.body.dataset.page !== "home" || window.scrollY > innerHeight * 0.6) { apply(); return; }
    const before = getComputedStyle(root).getPropertyValue("--field");
    const probe = getComputedStyle(stage).backgroundColor;
    wave?.cancel();
    apply();
    if (getComputedStyle(root).getPropertyValue("--field") === before) return;
    stage.style.backgroundColor = probe;
    wave = layer.animate([{ transform: "scale(.12)" }, { transform: "scale(1)" }], { duration: 850, easing: "cubic-bezier(.3,.7,.2,1)" });
    layer.classList.add("is-spreading");
    const mine = wave;
    const settle = () => {
      if (wave !== mine) return;
      wave = null;
      layer.classList.remove("is-spreading");
      stage.style.backgroundColor = "";
    };
    mine.onfinish = settle;
    mine.oncancel = settle;
  }

  let tintRequest = 0;
  async function refreshTint() {
    const request = ++tintRequest;
    const page = document.body.dataset.page || "home";
    // Sur l'accueil, la scène décide ; ailleurs, le morceau chargé dans le lecteur.
    const track = page === "home" ? stageTrack || site.active() : site.active();
    const tint = (track && await readTint(track)) || PAGE_TINTS[page] || PAGE_TINTS.home;
    if (request !== tintRequest) return;
    if (root.style.getPropertyValue("--live-h") === String(tint[0]) && root.style.getPropertyValue("--live-c") === String(tint[1])) return;
    spreadColor(() => {
      root.style.setProperty("--live-h", String(tint[0]));
      root.style.setProperty("--live-c", String(tint[1]));
    });
  }

  /* ---------- Scène : le bac à pochettes ---------- */
  const deck = $("#stageDeck");
  const stage = $("#stage");
  const wordmark = $("#stageWordmark");
  const REACH = 3.4; // pochettes visibles de chaque côté
  let sleeves = [];
  let position = 0;
  let target = 0;
  let velocity = 0; // pochettes par seconde
  let frame = 0;
  let front = -1;
  let deckSignature = "";
  let entrancePlayed = false;

  const modulo = (value, length) => ((value % length) + length) % length;
  const offsetOf = (index) => {
    const length = sleeves.length;
    const raw = modulo(index - position, length);
    return raw > length / 2 ? raw - length : raw;
  };

  // Une pochette par visuel : un album dont les titres partagent la même image n'occupe qu'une place,
  // tenue par son titre le plus écouté.
  function uniqueSleeves(tracks) {
    const byArtwork = new Map();
    for (const track of tracks) {
      const known = byArtwork.get(track.artwork);
      if (!known) byArtwork.set(track.artwork, { track, count: 1 });
      else {
        known.count += 1;
        if (track.plays > known.track.plays) known.track = track;
      }
    }
    return [...byArtwork.values()];
  }

  function buildDeck() {
    const next = uniqueSleeves(site.tracks());
    const signature = next.map(({ track }) => track.id).join("|");
    if (!deck || !next.length || signature === deckSignature) return;
    deckSignature = signature;
    const keptId = sleeves[front]?.track.id;
    sleeves = next.map(({ track, count }) => {
      const node = element("div", "sleeve");
      const image = element("img");
      image.alt = "";
      image.draggable = false;
      image.decoding = "async";
      node.append(image);
      return { track, count, node, image, visible: null };
    });
    deck.replaceChildren(...sleeves.map(({ node }) => node));
    front = -1;
    const kept = Math.max(0, sleeves.findIndex(({ track }) => track.id === keptId));
    target = kept;
    position = kept;
    // Entrée : le bac défile une fois jusqu'au dernier son sorti.
    if (!entrancePlayed && !calm() && document.body.dataset.page === "home") position = kept - 5;
    entrancePlayed = true;
    paint();
    wake();
  }

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  // Les pochettes sont posées sur une grande roue dont l'axe est sous l'écran ; la vitesse les couche.
  function paint() {
    const length = sleeves.length;
    if (!length) return;
    const size = deck.clientHeight;
    const narrow = deck.clientWidth < 700;
    const gap = size * (narrow ? 0.93 : 1.0);
    const lean = clamp(velocity * -3.2, -26, 26);
    sleeves.forEach((sleeve, index) => {
      const offset = offsetOf(index);
      const distance = Math.abs(offset);
      const visible = distance < REACH;
      if (visible !== sleeve.visible) {
        sleeve.visible = visible;
        sleeve.node.hidden = !visible;
      }
      if (!visible) return;
      if (!sleeve.image.src) sleeve.image.src = artwork(sleeve.track, "t500x500");
      const near = Math.min(distance, 1);
      const scale = 1 - near * 0.3 - Math.max(0, distance - 1) * 0.07;
      const x = Math.sign(offset) * (near * 0.94 + Math.max(0, distance - 1) * 0.74) * gap;
      const y = offset * offset * size * 0.045;
      sleeve.node.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(offset * 5.5).toFixed(2)}deg) rotateY(${lean.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      sleeve.node.style.opacity = clamp((REACH - distance) / 1.1, 0, 1).toFixed(3);
      sleeve.node.style.zIndex = String(100 - Math.round(distance * 10));
    });
    if (wordmark) wordmark.style.transform = `translate3d(${clamp(velocity * -9, -90, 90).toFixed(1)}px,0,0)`;
    const nearest = modulo(Math.round(position), length);
    if (nearest !== front) setFront(nearest);
  }

  function setFront(index) {
    sleeves[front]?.node.classList.remove("is-front");
    front = index;
    const { track, count, node } = sleeves[front];
    node.classList.add("is-front");
    stageTrack = track;
    const title = $("#stageTitle");
    title.textContent = track.title;
    const date = new Date(track.date);
    const when = Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    $("#stageMeta").textContent = [when, plural(track.plays, "écoute"), count > 1 ? `${count} titres sous cette pochette` : ""].filter(Boolean).join(", ");
    if (!calm() && Math.abs(velocity) < 9) {
      const way = velocity < 0 ? -1 : 1;
      title.parentElement.animate([{ opacity: 0, transform: `translateX(${way * 34}px)` }, { opacity: 1, transform: "none" }], { duration: 480, easing: GLIDE });
    }
    refreshPlaying();
    // Pendant un feuilletage rapide, on ne teinte qu'à l'arrivée.
    if (Math.abs(target - position) < 1.5) void refreshTint();
    sleeves.forEach((sleeve, near) => { if (Math.abs(offsetOf(near)) <= 2) void readTint(sleeve.track); });
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(step);
  }

  // Ressort légèrement souple : la roue garde son élan, dépasse un peu, puis se cale.
  let previousTime = 0;
  function step(time) {
    frame = 0;
    let left = Math.min(0.05, previousTime ? (time - previousTime) / 1000 : 0.016);
    previousTime = time;
    if (calm()) { position = target; velocity = 0; }
    while (left > 0) {
      const slice = Math.min(left, 0.008);
      velocity += ((target - position) * 95 - velocity * 15.5) * slice;
      position += velocity * slice;
      left -= slice;
    }
    if (Math.abs(target - position) < 0.001 && Math.abs(velocity) < 0.01) {
      position = target;
      velocity = 0;
      previousTime = 0;
      paint();
      void refreshTint();
      return;
    }
    paint();
    wake();
  }

  function go(delta) {
    target = Math.round(target) + delta;
    wake();
  }

  function goTo(index) {
    target = Math.round(position + offsetOf(index));
    wake();
  }

  function playFront() {
    const track = sleeves[front]?.track;
    if (track) site.play(track.id);
  }

  function refreshPlaying() {
    const active = site.active();
    const same = Boolean(active && sleeves[front]?.track.id === active.id);
    const playing = same && site.playing();
    stage?.classList.toggle("is-playing", playing);
    $("#stagePlay")?.setAttribute("aria-label", playing ? "Mettre en pause" : `Écouter ${sleeves[front]?.track.title || ""}`.trim());
    root.classList.toggle("is-music-playing", site.playing());
    document.querySelectorAll("[data-top-track]").forEach((row) => {
      row.classList.toggle("is-current", row.dataset.topTrack === active?.id);
    });
  }

  function bindDeck() {
    if (!deck) return;
    let drag = null;
    deck.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      drag = { id: event.pointerId, x: event.clientX, start: position, last: event.clientX, time: event.timeStamp, speed: 0, moved: false };
      // On attrape la roue en plein élan.
      if (Math.abs(velocity) > 0.6) target = position;
    });
    window.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const distance = event.clientX - drag.x;
      if (!drag.moved && Math.abs(distance) < 7) return;
      if (!drag.moved) {
        drag.moved = true;
        deck.classList.add("is-dragging");
        deck.setPointerCapture?.(event.pointerId);
      }
      const span = Math.max(1, event.timeStamp - drag.time);
      drag.speed = drag.speed * 0.6 + ((event.clientX - drag.last) / span) * 0.4;
      drag.last = event.clientX;
      drag.time = event.timeStamp;
      const grip = deck.clientHeight * 0.9;
      position = drag.start - distance / grip;
      target = position;
      velocity = clamp(-drag.speed * 1000 / grip, -14, 14);
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      previousTime = 0;
      paint();
    });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved } = drag;
      if (event.type === "pointercancel" || event.timeStamp - drag.time > 90) velocity = 0;
      drag = null;
      deck.classList.remove("is-dragging");
      if (!moved) { target = Math.round(target); wake(); return; }
      target = Math.round(position + clamp(velocity * 0.42, -7, 7));
      deck.dataset.dragged = "1";
      window.setTimeout(() => delete deck.dataset.dragged, 60);
      wake();
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    deck.addEventListener("click", (event) => {
      if (deck.dataset.dragged) return;
      // Le clic vise la pochette sous le pointeur ; en dehors, il ne fait rien.
      const node = event.target.closest(".sleeve");
      const index = sleeves.findIndex((sleeve) => sleeve.node === node);
      if (index < 0) return;
      if (index === front) playFront();
      else goTo(index);
    });
    deck.addEventListener("keydown", (event) => {
      const moves = { ArrowLeft: -1, ArrowRight: 1, PageUp: -5, PageDown: 5 };
      if (moves[event.key]) go(moves[event.key]);
      else if (event.key === "Enter" || event.key === " ") playFront();
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
    let wheel = 0;
    deck.addEventListener("wheel", (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      wheel += event.deltaX;
      if (Math.abs(wheel) > 45) { go(Math.sign(wheel)); wheel = 0; }
    }, { passive: false });
    $("#stagePrevious")?.addEventListener("click", () => go(-1));
    $("#stageNext")?.addEventListener("click", () => go(1));
    $("#stagePlay")?.addEventListener("click", playFront);
    // La pochette du milieu suit doucement le pointeur.
    stage.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || drag || calm()) return;
      stage.style.setProperty("--tilt-y", `${((event.clientX / innerWidth - 0.5) * 16).toFixed(2)}deg`);
      stage.style.setProperty("--tilt-x", `${((0.5 - event.clientY / innerHeight) * 12).toFixed(2)}deg`);
    }, { passive: true });
    new ResizeObserver(paint).observe(deck);
  }

  // Le lecteur change de morceau (suivant, aléatoire, fin de titre) : le bac le rejoint.
  function followPlayer() {
    const active = site.active();
    if (active && sleeves.length) {
      const index = sleeves.findIndex(({ track }) => track.artwork === active.artwork);
      if (index >= 0) {
        if (sleeves[index].track.id !== active.id) {
          sleeves[index].track = active;
          if (index === front) front = -1;
        }
        goTo(index);
      }
    }
    refreshPlaying();
    void refreshTint();
    flyToPlayer();
  }

  /* ---------- Classement ---------- */
  function renderTop() {
    const list = $("#homeTopList");
    if (!list) return;
    const top = [...site.tracks()].sort((a, b) => b.plays - a.plays).slice(0, 10);
    const most = Math.max(1, top[0]?.plays || 1);
    list.replaceChildren(...top.map((track, index) => {
      const row = element("li");
      const button = element("button", "home-top-row");
      button.type = "button";
      button.dataset.topTrack = track.id;
      button.style.setProperty("--share", (track.plays / most).toFixed(3));
      button.setAttribute("aria-label", `Écouter ${track.title}, ${plural(track.plays, "écoute")}`);
      const image = element("img");
      image.src = artwork(track, "t120x120");
      image.alt = "";
      image.loading = "lazy";
      button.append(element("span", "home-top-rank", String(index + 1)), image, element("strong", "", track.title), element("span", "home-top-plays", track.plays.toLocaleString("fr-FR")));
      row.append(button);
      return row;
    }));
    refreshPlaying();
  }

  /* ---------- Les trois panneaux ---------- */
  // Un diaporama lent : fondu et léger zoom, seulement quand le panneau est à l'écran.
  function slideshow(section, slides, onShow) {
    const frame = section?.querySelector(".scene-pictures");
    if (!frame || !slides.length) return;
    let index = -1;
    let timer = 0;
    const picture = (slide) => {
      if (slide.node) return slide.node;
      const image = element("img");
      image.alt = "";
      image.decoding = "async";
      // YouTube renvoie une vignette grise de 120 px quand la grande n'existe pas.
      const fallback = () => { if (slide.fallback && image.src !== slide.fallback) image.src = slide.fallback; };
      image.addEventListener("load", () => { if (image.naturalWidth < 200) fallback(); });
      image.addEventListener("error", fallback);
      image.src = slide.src;
      frame.append(image);
      void image.offsetWidth;
      slide.node = image;
      return image;
    };
    const next = () => {
      index = (index + 1) % slides.length;
      const shown = picture(slides[index]);
      slides.forEach((slide) => slide.node?.classList.toggle("is-shown", slide.node === shown));
      onShow?.(index);
      if (slides.length > 1) picture(slides[(index + 1) % slides.length]);
    };
    new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (!entry.isIntersecting) return;
      if (index < 0) next();
      if (!calm()) timer = window.setInterval(() => { if (!document.hidden) next(); }, 5200);
    }, { rootMargin: "300px" }).observe(section);
  }

  function renderScenes() {
    const klips = window.ImmigreKlips?.all() || [];
    let klip = 0;
    slideshow($("#sceneKlips"), klips.map(({ youtubeId }) => ({
      src: `https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`,
      fallback: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
    })), (index) => {
      klip = index;
      const name = $("#sceneKlipName");
      name.textContent = klips[index].title;
      if (!calm()) name.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: GLIDE });
    });
    $("#sceneKlipPlay")?.addEventListener("click", () => site.openClip(klip));

    const monde = $("#sceneMonde");
    if (monde) monde.dataset.period = window.ImmigreSun?.period?.() || "evening";
    const winter = [11, 0, 1].includes(new Date().getMonth());
    const places = winter ? ["lac", "kafville", "sommet", "kafe"] : ["kafville", "plage", "kafe", "sommet"];
    slideshow(monde, places.map((place) => ({ src: `/assets/announcements/kafmonde/${place}.webp` })));

    // Les affiches des jeux défilent sans fin : la rangée est doublée pour boucler sans saut.
    const belt = $("#sceneJeux .scene-pictures");
    const posters = [...document.querySelectorAll(".web-game-banner-grid img")];
    if (belt && posters.length) {
      const strip = element("div", "poster-belt");
      for (let copy = 0; copy < 2; copy += 1) {
        posters.forEach((poster) => {
          const image = element("img");
          image.alt = "";
          image.loading = "lazy";
          image.decoding = "async";
          image.src = poster.getAttribute("src");
          strip.append(image);
        });
      }
      belt.append(strip);
      new IntersectionObserver(([entry]) => strip.classList.toggle("is-rolling", entry.isIntersecting)).observe(belt);
    }
  }

  // Au défilement, chaque panneau glisse par-dessus le précédent, qui recule.
  function bindScroll() {
    const home = $("#homePage");
    const header = $(".site-header");
    if (!home || !header) return;
    const layers = [{ box: stage, inner: null }, ...[...home.querySelectorAll(".scene")].map((box) => ({ box, inner: box.querySelector(".scene-inner"), picture: box.querySelector(".scene-pictures") }))];
    const measure = () => root.style.setProperty("--head", `${header.offsetHeight}px`);
    let queued = 0;
    const update = () => {
      queued = 0;
      if (document.body.dataset.page !== "home") return;
      const head = header.offsetHeight;
      const height = innerHeight;
      const entered = layers.map(({ box }, index) => (index ? clamp((height - box.getBoundingClientRect().top) / (height - head), 0, 1) : 1));
      layers.forEach((layer, index) => {
        const covered = calm() ? 0 : entered[index + 1] || 0;
        if (index) {
          layer.inner.style.transform = covered ? `scale(${(1 - covered * 0.08).toFixed(4)})` : "";
          layer.inner.style.opacity = covered ? (1 - covered * 0.55).toFixed(3) : "";
          layer.picture.style.transform = calm() ? "" : `translate3d(0,${((1 - entered[index]) * -22).toFixed(2)}%,0) scale(${(1.22 - entered[index] * 0.22).toFixed(4)})`;
          layer.box.classList.toggle("is-in", entered[index] > 0.5);
        } else if (deck) {
          stage.style.setProperty("--leave", covered.toFixed(3));
        }
      });
      root.classList.toggle("is-past-home", home.getBoundingClientRect().bottom < height - 2);
    };
    const queue = () => { if (!queued) queued = requestAnimationFrame(update); };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", () => { measure(); queue(); });
    new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });
    measure();
    update();
  }

  /* ---------- Social : réactions ---------- */
  function burst(button) {
    const picture = button.querySelector("img");
    const glyph = button.querySelector("b")?.textContent || "";
    const box = (picture || button).getBoundingClientRect();
    const layer = element("div", "reaction-burst");
    layer.setAttribute("aria-hidden", "true");
    layer.style.left = `${box.left + box.width / 2}px`;
    layer.style.top = `${box.top + box.height / 2}px`;
    document.body.append(layer);
    const flights = Array.from({ length: 12 }, (_, index) => {
      const piece = picture ? element("img") : element("b", "", glyph);
      if (picture) { piece.src = picture.src; piece.alt = ""; }
      layer.append(piece);
      const angle = -Math.PI / 2 + (index / 11 - 0.5) * 2.5;
      const reach = 70 + Math.random() * 80;
      const x = Math.cos(angle) * reach;
      const y = Math.sin(angle) * reach;
      const spin = (Math.random() - 0.5) * 200;
      return piece.animate([
        { transform: "translate(-50%,-50%) scale(.3)", opacity: 1 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${0.8 + Math.random() * 0.6}) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.45, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(calc(-50% + ${x * 1.25}px), calc(-50% + ${y + 130}px)) scale(.5) rotate(${spin}deg)`, opacity: 0 },
      ], { duration: 950 + Math.random() * 250, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" }).finished;
    });
    Promise.allSettled(flights).then(() => layer.remove());
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-social-reaction], [data-social-comment-reaction], [data-social-repost]");
    if (!button || calm()) return;
    (button.querySelector("img, b") || button).animate([{ transform: "scale(1)" }, { transform: "scale(.6)", offset: 0.2 }, { transform: "scale(1.55) rotate(-12deg)", offset: 0.55 }, { transform: "none" }], { duration: 520, easing: "ease-out" });
    const guest = $("#socialComposerGuest");
    if (!button.classList.contains("is-active") && (!guest || guest.hidden)) burst(button);
  }, true);

  /* ---------- Mise en route ---------- */
  document.addEventListener("click", (event) => {
    const row = event.target.closest("[data-top-track]");
    if (row) site.play(row.dataset.topTrack);
  });

  window.addEventListener("immigre:catalog", () => { buildDeck(); renderTop(); });
  window.addEventListener("immigre:track", followPlayer);
  window.addEventListener("immigre:playing", refreshPlaying);
  new MutationObserver(() => {
    void refreshTint();
    if (document.body.dataset.page === "home") paint();
    requestAnimationFrame(() => watchArrivals());
  }).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

  // Missions du jour : le score vient de l'espace membre, qui reste masqué pour un visiteur.
  const missions = $("#stageMissions");
  const missionScore = $("#webAppMissionScore");
  const dashboard = $("#webAppDashboard");
  if (missions && missionScore && dashboard) {
    const syncMissions = () => {
      missions.hidden = dashboard.hidden;
      missions.querySelector("b").textContent = missionScore.textContent.replace(/\s/g, "");
    };
    new MutationObserver(syncMissions).observe(dashboard, { attributes: true, attributeFilter: ["hidden"] });
    new MutationObserver(syncMissions).observe(missionScore, { childList: true });
    syncMissions();
  }

  if (player) {
    const readPlayer = () => { playerWasOpen = !player.hidden && !player.classList.contains("is-collapsed"); };
    new MutationObserver(readPlayer).observe(player, { attributes: true, attributeFilter: ["hidden", "class"] });
    readPlayer();
  }

  bindDeck();
  buildDeck();
  renderTop();
  renderScenes();
  bindScroll();
  slidingPill($(".site-header .main-nav"), ".nav-link.active");
  slidingPill($(".social-surface-tabs"), ".is-active");
  watchFeed();
  watchArrivals();
  void refreshTint();

  // Le changement de thème se fait d'un bloc : on coupe les fondus le temps d'une image.
  let themeTimer = 0;
  new MutationObserver(() => {
    root.classList.add("is-switching-theme");
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => root.classList.remove("is-switching-theme"), 80);
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-night"] });
})();
