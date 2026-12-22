/* Site public — V4.
   1. La scène d'accueil : toutes les pochettes dans un bac en 3D qu'on feuillette (souris, doigt, clavier).
   2. La couleur vivante : le site prend la teinte de la pochette affichée ou du morceau en lecture.
   3. Les blocs d'accueil : classement, klips, lieux du Kafmonde.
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

  let tintRequest = 0;
  async function refreshTint() {
    const request = ++tintRequest;
    const page = document.body.dataset.page || "home";
    // Sur l'accueil, la scène décide ; ailleurs, le morceau chargé dans le lecteur.
    const track = page === "home" ? stageTrack || site.active() : site.active();
    const tint = (track && await readTint(track)) || PAGE_TINTS[page] || PAGE_TINTS.home;
    if (request !== tintRequest) return;
    root.style.setProperty("--live-h", String(tint[0]));
    root.style.setProperty("--live-c", String(tint[1]));
  }

  /* ---------- Scène : le bac à pochettes ---------- */
  const deck = $("#stageDeck");
  const stage = $("#stage");
  const REACH = 8; // pochettes dessinées de chaque côté
  let sleeves = [];
  let position = 0;
  let target = 0;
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
    if (!entrancePlayed && !reducedMotion.matches && document.body.dataset.page === "home") position = kept - 7;
    entrancePlayed = true;
    paint();
    wake();
  }

  function paint() {
    const length = sleeves.length;
    if (!length) return;
    const size = deck.clientHeight;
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
      const side = Math.sign(offset);
      const near = Math.min(distance, 1);
      const far = Math.max(distance - 1, 0);
      const x = side * (near * 0.74 + far * 0.27) * size;
      sleeve.node.style.transform = `translate3d(${x.toFixed(1)}px,0,${(-near * 0.42 * size - far * 14).toFixed(1)}px) rotateY(${(-side * near * 56).toFixed(2)}deg)`;
      sleeve.node.style.zIndex = String(100 - Math.round(distance * 10));
      sleeve.node.style.setProperty("--shade", Math.min(0.86, distance * 0.13).toFixed(3));
    });
    const nearest = modulo(Math.round(position), length);
    if (nearest !== front) setFront(nearest);
  }

  function setFront(index) {
    sleeves[front]?.node.classList.remove("is-front");
    front = index;
    const { track, count, node } = sleeves[front];
    node.classList.add("is-front");
    stageTrack = track;
    $("#stageTitle").textContent = track.title;
    const date = new Date(track.date);
    const when = Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    $("#stageMeta").textContent = [when, plural(track.plays, "écoute"), count > 1 ? `${count} titres sous cette pochette` : ""].filter(Boolean).join(", ");
    refreshPlaying();
    // Pendant un feuilletage rapide, on ne teinte qu'à l'arrivée.
    if (Math.abs(target - position) < 1.5) void refreshTint();
    sleeves.forEach((sleeve, near) => { if (Math.abs(offsetOf(near)) <= 2) void readTint(sleeve.track); });
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(step);
  }

  let previousTime = 0;
  function step(time) {
    frame = 0;
    const elapsed = Math.min(48, previousTime ? time - previousTime : 16);
    previousTime = time;
    const gap = target - position;
    if (Math.abs(gap) < 0.002) {
      position = target;
      previousTime = 0;
      paint();
      void refreshTint();
      return;
    }
    position += reducedMotion.matches ? gap : gap * (1 - Math.exp(-elapsed / 130));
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
      position = drag.start - distance / (deck.clientHeight * 0.42);
      target = position;
      paint();
    });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, speed } = drag;
      drag = null;
      deck.classList.remove("is-dragging");
      if (!moved) return;
      const throwDistance = event.type === "pointercancel" ? 0 : Math.max(-9, Math.min(9, -speed * 2.6));
      target = Math.round(position + throwDistance);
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
    $("#stageShuffle")?.addEventListener("click", () => site.shuffle());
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

  /* ---------- Klips ---------- */
  function renderKlips() {
    const grid = $("#homeKlips");
    const klips = window.ImmigreKlips?.all() || [];
    if (!grid) return;
    grid.replaceChildren(...klips.map((klip, index) => {
      const button = element("button", "home-klip");
      button.type = "button";
      button.dataset.homeKlip = String(index);
      const image = element("img");
      image.alt = "";
      image.loading = "lazy";
      image.src = `https://i.ytimg.com/vi/${klip.youtubeId}/hqdefault.jpg`;
      button.append(image, element("strong", "", klip.title));
      return button;
    }));
  }

  /* ---------- Kafmonde ---------- */
  const PLACES = [
    ["lac", "Lac gelé"], ["kafville", "Kafville"], ["kafe", "Le Kafé"],
    ["plage", "La plage"], ["armaville", "Armaville"], ["sommet", "Le sommet"],
  ];

  function renderMonde() {
    const section = $("#homeMonde");
    if (!section) return;
    const scenes = section.querySelector(".home-monde-scenes");
    const places = section.querySelector(".home-monde-places");
    section.dataset.period = window.ImmigreSun?.period?.() || "evening";
    const show = (id) => {
      let scene = scenes.querySelector(`[data-scene="${id}"]`);
      if (!scene) {
        scene = element("img");
        scene.dataset.scene = id;
        scene.alt = "";
        scene.decoding = "async";
        scene.src = `/assets/announcements/kafmonde/${id}.webp`;
        scenes.append(scene);
        void scene.offsetWidth;
      }
      scenes.querySelectorAll("img").forEach((image) => image.classList.toggle("is-shown", image === scene));
      places.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.place === id)));
    };
    places.replaceChildren(...PLACES.map(([id, label]) => {
      const button = element("button", "", label);
      button.type = "button";
      button.dataset.place = id;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => show(id));
      return button;
    }));
    // Le décor n'est chargé qu'à l'approche. L'hiver, on arrive par le lac gelé.
    const winter = [11, 0, 1].includes(new Date().getMonth());
    const first = winter ? "lac" : "kafville";
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      show(first);
    }, { rootMargin: "500px" }).observe(section);
  }

  /* ---------- Mise en route ---------- */
  document.addEventListener("click", (event) => {
    const row = event.target.closest("[data-top-track]");
    if (row) site.play(row.dataset.topTrack);
    const klip = event.target.closest("[data-home-klip]");
    if (klip) site.openClip(Number(klip.dataset.homeKlip));
  });

  window.addEventListener("immigre:catalog", () => { buildDeck(); renderTop(); });
  window.addEventListener("immigre:track", followPlayer);
  window.addEventListener("immigre:playing", refreshPlaying);
  new MutationObserver(() => {
    void refreshTint();
    if (document.body.dataset.page === "home") paint();
  }).observe(document.body, { attributes: true, attributeFilter: ["data-page"] });

  // Un membre connecté n'a pas besoin de l'invitation à rejoindre la kommu.
  window.ImmigreSessionOnce?.().then((session) => {
    if (session?.user) $("#stageJoin")?.setAttribute("hidden", "");
  });

  bindDeck();
  buildDeck();
  renderTop();
  renderKlips();
  renderMonde();
  void refreshTint();

  // Le changement de thème se fait d'un bloc : on coupe les fondus le temps d'une image.
  let themeTimer = 0;
  new MutationObserver(() => {
    root.classList.add("is-switching-theme");
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => root.classList.remove("is-switching-theme"), 80);
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-night"] });
})();
