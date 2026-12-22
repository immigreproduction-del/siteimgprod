/* Visual effects only: holographic passport tilt and reaction bursts. No data or navigation logic. */
(() => {
  "use strict";

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    || document.documentElement.classList.contains("app-reduced-motion");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // Passport: the preview card tilts with the finger, the mouse or (Android) the phone, with a moving sheen.
  function setupPassportHolo() {
    const card = document.getElementById("hubPassportPreview");
    if (!card || card.dataset.holo === "1") return;
    card.dataset.holo = "1";
    card.classList.add("is-holo", "is-holo-idle");
    const sheen = document.createElement("i");
    sheen.className = "passport-holo-sheen";
    sheen.setAttribute("aria-hidden", "true");
    card.append(sheen);

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = 0;
    let idleTimer = 0;
    let visible = false;

    const render = () => {
      frame = 0;
      current.x += (target.x - current.x) * 0.16;
      current.y += (target.y - current.y) * 0.16;
      card.style.setProperty("--holo-x", current.x.toFixed(3));
      card.style.setProperty("--holo-y", current.y.toFixed(3));
      if (Math.abs(target.x - current.x) > 0.002 || Math.abs(target.y - current.y) > 0.002) frame = requestAnimationFrame(render);
    };
    const tilt = (x, y) => {
      target.x = clamp(x, -1, 1);
      target.y = clamp(y, -1, 1);
      card.classList.remove("is-holo-idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { tilt(0, 0); card.classList.add("is-holo-idle"); }, 2600);
      if (!frame) render();
    };

    const fromPoint = (clientX, clientY) => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tilt(((clientX - rect.left) / rect.width) * 2 - 1, ((clientY - rect.top) / rect.height) * 2 - 1);
    };
    const release = () => { card.style.setProperty("--holo-active", "0"); tilt(0, 0); };
    // Touch events keep flowing while the page scrolls, so the card follows the finger on phones.
    card.addEventListener("touchstart", (event) => { card.style.setProperty("--holo-active", "1"); const touch = event.touches[0]; if (touch) fromPoint(touch.clientX, touch.clientY); }, { passive: true });
    card.addEventListener("touchmove", (event) => { const touch = event.touches[0]; if (touch) fromPoint(touch.clientX, touch.clientY); }, { passive: true });
    card.addEventListener("touchend", release, { passive: true });
    card.addEventListener("touchcancel", release, { passive: true });
    card.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") { card.style.setProperty("--holo-active", "1"); fromPoint(event.clientX, event.clientY); } }, { passive: true });
    card.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") release(); }, { passive: true });

    // Phone motion (gyroscope): the card tilts in 3D when the phone moves. Angles are measured from
    // the way the phone is held when the passport appears, and that rest position slowly follows
    // the hand, so the effect works whatever the grip. iOS needs one explicit tap to allow it.
    const orientation = window.DeviceOrientationEvent;
    const canAsk = typeof orientation?.requestPermission === "function";
    let rest = null;
    let received = false;
    let motionButton = null;
    const onOrientation = (event) => {
      if (event.gamma == null || event.beta == null) return;
      if (!received) { received = true; motionButton?.remove(); motionButton = null; }
      if (!rest) rest = { beta: event.beta, gamma: event.gamma };
      rest.beta += (event.beta - rest.beta) * 0.015;
      rest.gamma += (event.gamma - rest.gamma) * 0.015;
      card.style.setProperty("--holo-active", "1");
      tilt((event.gamma - rest.gamma) / 14, (event.beta - rest.beta) / 14);
    };
    const showMotionButton = () => {
      if (received || motionButton || !canAsk) return;
      motionButton = document.createElement("button");
      motionButton.type = "button";
      motionButton.className = "passport-motion-button";
      motionButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3.5 9.5 2 12l1.5 2.5M20.5 9.5 22 12l-1.5 2.5"/></svg><span>Activer l\'effet 3D : bouge ton téléphone</span>';
      card.after(motionButton);
      motionButton.addEventListener("click", () => {
        orientation.requestPermission().then((state) => {
          if (state === "granted") { motionButton?.remove(); motionButton = null; return; }
          if (motionButton) motionButton.querySelector("span").textContent = "Mouvement refusé : autorise-le dans les réglages de Safari";
        }).catch(() => { if (motionButton) motionButton.querySelector("span").textContent = "Le mouvement n'est pas disponible ici"; });
      });
    };
    // Always listen while the passport is on screen: phones that send motion freely start at once,
    // and the permission button only appears when nothing arrives (iPhone).
    let askTimer = 0;
    const setVisible = (next) => {
      if (next === visible || !orientation) return;
      visible = next;
      if (visible) {
        rest = null;
        window.addEventListener("deviceorientation", onOrientation, { passive: true });
        clearTimeout(askTimer);
        askTimer = setTimeout(showMotionButton, 1200);
      } else {
        window.removeEventListener("deviceorientation", onOrientation);
        card.style.setProperty("--holo-active", "0");
      }
    };
    if (typeof IntersectionObserver === "function") {
      new IntersectionObserver((entries) => setVisible(entries.some((entry) => entry.isIntersecting))).observe(card);
    }
    // Also follow the app navigation, so motion starts with the Passport screen itself.
    window.addEventListener("immigre:viewchange", (event) => setVisible(event.detail?.view === "passport"));
    document.addEventListener("visibilitychange", () => { if (document.hidden) setVisible(false); });
  }

  // Reactions: KEUR pops with hearts, OUIN OUIN wobbles with tears. Drawn in a fixed layer so the
  // button can be re-rendered by the feed without cutting the animation.
  function reactionBurst(button) {
    if (!button) return;
    if (!/^toggle-(?:post|comment)-reaction$/.test(button.dataset.action || "")) return;
    if (button.classList.contains("is-active")) return;
    const kind = button.dataset.reaction === "keur" ? "keur" : "ouin";
    haptic(kind === "keur" ? "light" : "medium");
    if (reducedMotion()) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width) return;
    const layer = document.createElement("div");
    layer.className = `app-fx-burst app-fx-${kind}`;
    layer.setAttribute("aria-hidden", "true");
    layer.style.left = `${rect.left + rect.width / 2}px`;
    layer.style.top = `${rect.top + rect.height / 2}px`;
    const icon = button.querySelector("img");
    if (icon) {
      const ghost = document.createElement("img");
      ghost.className = "app-fx-ghost";
      ghost.src = icon.currentSrc || icon.src;
      ghost.alt = "";
      layer.append(ghost);
    }
    const count = kind === "keur" ? 8 : 5;
    for (let index = 0; index < count; index += 1) {
      const particle = document.createElement("i");
      const angle = kind === "keur"
        ? (-90 + (index - (count - 1) / 2) * 24 + (Math.random() * 12 - 6)) * Math.PI / 180
        : (60 + index * 15 + Math.random() * 10) * Math.PI / 180;
      const distance = kind === "keur" ? 34 + Math.random() * 22 : 22 + Math.random() * 14;
      particle.style.setProperty("--fx-x", `${Math.cos(angle) * distance}px`);
      particle.style.setProperty("--fx-y", `${Math.sin(angle) * distance}px`);
      particle.style.setProperty("--fx-r", `${Math.round(Math.random() * 50 - 25)}deg`);
      particle.style.setProperty("--fx-delay", `${index * 18}ms`);
      layer.append(particle);
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 950);
  }

  // Kafpoints: golden K coins fly from where the member last tapped to the balance badge.
  const lastTap = { x: 0, y: 0, at: 0 };
  document.addEventListener("pointerdown", (event) => { lastTap.x = event.clientX; lastTap.y = event.clientY; lastTap.at = Date.now(); }, { passive: true, capture: true });

  function visibleBalanceCoin() {
    return [...document.querySelectorAll("[data-kafpoints-balance]:not([hidden]) .kafpoints-coin")]
      .find((coin) => { const rect = coin.getBoundingClientRect(); return rect.width > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth; });
  }

  function coinShower(amount) {
    if (reducedMotion() || typeof Element.prototype.animate !== "function") return;
    const target = visibleBalanceCoin();
    if (!target) return;
    const end = target.getBoundingClientRect();
    const endX = end.left + end.width / 2, endY = end.top + end.height / 2;
    const recent = Date.now() - lastTap.at < 15000;
    const startX = recent ? lastTap.x : innerWidth / 2, startY = recent ? lastTap.y : innerHeight * 0.62;
    const count = Math.min(12, 4 + Math.round(Math.sqrt(Math.max(1, amount))));
    for (let index = 0; index < count; index += 1) {
      const coin = document.createElement("img");
      coin.className = "app-fx-coin";
      coin.src = target.currentSrc || target.src;
      coin.alt = "";
      coin.setAttribute("aria-hidden", "true");
      document.body.append(coin);
      const spreadX = (Math.random() - 0.5) * 90, spreadY = -40 - Math.random() * 70;
      const midX = (startX + endX) / 2 + spreadX * 1.4, midY = Math.min(startY, endY) - 60 + spreadY;
      const animation = coin.animate([
        { transform: `translate(${startX}px, ${startY}px) scale(.3) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${startX + spreadX}px, ${startY + spreadY}px) scale(1.15) rotate(${120 + index * 20}deg)`, opacity: 1, offset: 0.28 },
        { transform: `translate(${midX}px, ${midY}px) scale(1) rotate(${260 + index * 20}deg)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${endX}px, ${endY}px) scale(.45) rotate(${420 + index * 20}deg)`, opacity: 0.2 },
      ], { duration: 820 + index * 55, delay: index * 45, easing: "cubic-bezier(.45,.05,.35,1)", fill: "both" });
      animation.onfinish = () => coin.remove();
      animation.oncancel = () => coin.remove();
    }
  }

  window.addEventListener("immigre:kafpoints-gained", (event) => coinShower(Number(event.detail?.amount) || 0));

  // Bottom navigation: a liquid blob slides between tabs, the chosen icon draws itself, and the
  // next screen slides in from the side of the tab that was tapped.
  function setupLiquidNav() {
    const nav = document.querySelector(".app-bottom-nav");
    if (!nav || nav.dataset.liquid === "1") return;
    nav.dataset.liquid = "1";
    const buttons = () => [...nav.querySelectorAll(":scope > button")];
    nav.querySelectorAll(".app-nav-icon svg :is(path, circle)").forEach((shape) => shape.setAttribute("pathLength", "1"));
    const blob = document.createElement("i");
    blob.className = "app-nav-blob";
    blob.setAttribute("aria-hidden", "true");
    nav.prepend(blob);
    nav.classList.add("has-liquid");
    let current = null;

    const place = (button, animate) => {
      if (!button) { blob.style.opacity = "0"; current = null; return; }
      const navRect = nav.getBoundingClientRect(), rect = button.getBoundingClientRect();
      if (!rect.width) return;
      const left = rect.left - navRect.left, width = rect.width;
      const previous = current;
      current = { left, width };
      blob.style.opacity = "1";
      blob.style.width = `${width}px`;
      blob.style.transform = `translateX(${left}px)`;
      if (!animate || !previous || reducedMotion() || typeof blob.animate !== "function" || Math.abs(previous.left - left) < 1) return;
      if (window.ImmigreV4) {
        // V4 : seulement transform (la largeur animée recalculait la barre à chaque image) ; l'icône a son propre geste.
        const middle = (left + previous.left) / 2, stretch = 1 + Math.min(1.3, Math.abs(left - previous.left) / width * 0.5);
        blob.animate([
          { transform: `translateX(${previous.left}px)` },
          { transform: `translateX(${middle}px) scale(${stretch.toFixed(2)}, .72)`, offset: 0.34 },
          { transform: `translateX(${left}px) scale(.86, 1.14)`, offset: 0.68 },
          { transform: `translateX(${left}px)` },
        ], { duration: 340, easing: "ease-out" });
        return;
      }
      const span = Math.abs(left - previous.left) + width;
      const from = Math.min(previous.left, left);
      blob.animate([
        { transform: `translateX(${previous.left}px)`, width: `${previous.width}px` },
        { transform: `translateX(${from}px)`, width: `${span * 0.82}px`, offset: 0.45 },
        { transform: `translateX(${left}px)`, width: `${width}px` },
      ], { duration: 420, easing: "cubic-bezier(.3,.7,.2,1)" });
      const icon = button.querySelector(".app-nav-icon");
      if (icon) { icon.classList.remove("is-drawing"); void icon.offsetWidth; icon.classList.add("is-drawing"); setTimeout(() => icon.classList.remove("is-drawing"), 700); }
    };
    const sync = (animate) => place(buttons().find((button) => button.classList.contains("is-active")), animate);
    // Tenue par le doigt (app-v4.js) : elle est déjà arrivée, inutile de rejouer le trajet.
    new MutationObserver(() => sync(!blob.dataset.held)).observe(nav, { attributes: true, attributeFilter: ["class"], subtree: true });
    window.addEventListener("resize", () => sync(false), { passive: true });
    requestAnimationFrame(() => sync(false));
    // La barre est masquée pendant le lancement : sans ça, l'onglet actif restait sans pastille jusqu'au premier appui.
    if ("ResizeObserver" in window) new ResizeObserver(() => sync(false)).observe(nav);

    nav.addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target || target.parentElement !== nav) return;
      const list = buttons();
      const from = list.findIndex((button) => button.classList.contains("is-active"));
      const to = list.indexOf(target);
      if (from < 0 || to < 0 || from === to) return;
      // Le sens reste posé : le retirer changeait l'animation de l'écran et la rejouait une deuxième fois.
      document.body.dataset.navDirection = to > from ? "forward" : "back";
    }, { capture: true });
  }

  // Home sky: twinkling stars and a shooting star at night, drifting clouds by day, plus a light
  // parallax of the picture while scrolling. Layers sit between the picture and its shade.
  function setupLivingSky() {
    const hero = document.querySelector(".hub-preview-hero");
    const media = hero?.querySelector(".hub-preview-hero-media");
    if (!hero || !media || hero.querySelector(".hub-sky")) return;
    const sky = document.createElement("div");
    sky.className = "hub-sky";
    sky.setAttribute("aria-hidden", "true");
    const stars = Array.from({ length: 34 }, () => {
      const size = Math.random() < 0.18 ? 2.4 : 1.4;
      return `<i class="hub-sky-star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 58).toFixed(1)}%;width:${size}px;height:${size}px;animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(2.4 + Math.random() * 2.6).toFixed(2)}s"></i>`;
    }).join("");
    const bird = '<svg viewBox="0 0 24 10" aria-hidden="true"><path d="M1 6c3-3 6-3 11 1 5-4 8-4 11-1"/></svg>';
    sky.innerHTML = `${stars}<i class="hub-sky-shooting"></i><i class="hub-sky-cloud is-one"></i><i class="hub-sky-cloud is-two"></i><i class="hub-sky-cloud is-three"></i><i class="hub-sky-body"></i><i class="hub-sky-birds">${bird}${bird}${bird}</i>`;
    media.after(sky);

    // The sun (afternoon) and the moon (night) follow the real time; sunrise and sunset stay painted.
    // Above the legibility shade (so it stays luminous) but below the texts.
    const body = sky.querySelector(".hub-sky-body");
    (hero.querySelector(".hub-preview-hero-shade") || media).after(body);
    const placeBody = () => {
      const now = new Date();
      const hours = now.getHours() + now.getMinutes() / 60;
      const period = document.body.dataset.homePeriod;
      let x = null, y = null, kind = "";
      const sunProgress = window.ImmigreSun?.progress?.(now);
      if (period === "afternoon") {
        const progress = sunProgress ?? Math.min(1, Math.max(0, (hours - 12) / 6));
        x = 60 + progress * 28;
        y = 13 + Math.pow(progress, 1.6) * 36;
        kind = "sun";
      } else if (period === "night") {
        const since = hours >= 23 ? hours - 23 : hours + 1;
        const progress = sunProgress ?? Math.min(1, Math.max(0, since / 6));
        x = 56 + progress * 34;
        y = 13 + (1 - Math.sin(progress * Math.PI)) * 28;
        kind = "moon";
      }
      body.className = `hub-sky-body${kind ? ` is-${kind}` : ""}`;
      if (kind) { body.style.left = `${x.toFixed(2)}%`; body.style.top = `${y.toFixed(2)}%`; }
    };
    placeBody();
    setInterval(placeBody, 60_000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) placeBody(); });
    new MutationObserver(placeBody).observe(document.body, { attributes: true, attributeFilter: ["data-home-period"] });

    let frame = 0;
    const scrollRoots = [window, document.querySelector(".app-main")].filter(Boolean);
    const readScroll = () => Math.max(window.scrollY || 0, document.querySelector(".app-main")?.scrollTop || 0);
    const update = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      if (rect.bottom < 0 || !rect.height) return;
      hero.style.setProperty("--hero-scroll", Math.min(rect.height, readScroll()).toFixed(1));
    };
    const onScroll = () => { if (!frame && !reducedMotion()) frame = requestAnimationFrame(update); };
    scrollRoots.forEach((root) => root.addEventListener("scroll", onScroll, { passive: true }));
  }

  // Shared-element transitions: a copy of what was tapped travels to its place on the next screen.
  function flyImage(src, from, to, { fromRadius = "50%", toRadius = "50%", duration = 420, fadeOut = false } = {}) {
    if (!src || !from?.width || !to?.width || reducedMotion() || typeof Element.prototype.animate !== "function") return null;
    const clone = document.createElement("img");
    clone.className = "app-fx-flight";
    clone.src = src;
    clone.alt = "";
    clone.setAttribute("aria-hidden", "true");
    document.body.append(clone);
    const frame = (rect, radius, opacity) => ({ transform: `translate(${rect.left}px, ${rect.top}px)`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: radius, opacity });
    const animation = clone.animate([frame(from, fromRadius, 1), frame(to, toRadius, fadeOut ? 0 : 1)], { duration, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    const done = () => clone.remove();
    animation.onfinish = done; animation.oncancel = done;
    return animation;
  }

  function waitFor(find, timeout = 1600) {
    return new Promise((resolve) => {
      const started = performance.now();
      const check = () => {
        const found = find();
        if (found) resolve(found);
        else if (performance.now() - started > timeout) resolve(null);
        else requestAnimationFrame(check);
      };
      check();
    });
  }

  function setupSharedTransitions() {
    document.addEventListener("click", async (event) => {
      if (reducedMotion()) return;
      // Avatar of a post or comment -> header of the profile.
      const avatarButton = event.target.closest(".app-avatar-button[data-app-profile-id]");
      if (avatarButton) {
        const source = avatarButton.querySelector("img.app-avatar, img");
        const from = source?.getBoundingClientRect();
        const src = source?.currentSrc || source?.src;
        if (!from?.width) return;
        const target = await waitFor(() => {
          const image = document.querySelector(".app-view.is-active .app-profile-avatar");
          const rect = image?.getBoundingClientRect();
          return image?.complete && rect?.width ? image : null;
        });
        if (!target) return;
        target.style.visibility = "hidden";
        const flight = flyImage(src, from, target.getBoundingClientRect(), { duration: 460 });
        const reveal = () => { target.style.visibility = ""; };
        if (flight) { flight.finished.then(reveal, reveal); } else reveal();
        return;
      }
      // Game tile -> the game fills the screen.
      const tile = event.target.closest(".hub-v2-game-list > button[data-app-view]");
      if (tile && !window.ImmigreV4) {
        const image = tile.querySelector("img");
        const from = image?.getBoundingClientRect();
        flyImage(image?.currentSrc || image?.src, from, { left: 0, top: 0, width: innerWidth, height: innerHeight }, { fromRadius: "14px", toRadius: "0px", duration: 460, fadeOut: true });
      }
    }, { capture: true });

    // Passport series change: the card turns over to reveal the new series.
    document.addEventListener("click", (event) => {
      const option = event.target.closest("[data-passport-series]");
      const card = document.getElementById("hubPassportPreview");
      if (!option || !card || reducedMotion() || option.dataset.passportSeries === card.dataset.passportSeries) return;
      card.classList.remove("is-flipping");
      void card.offsetWidth;
      card.classList.add("is-flipping");
      setTimeout(() => card.classList.remove("is-flipping"), 760);
    }, { capture: true });
  }

  // Player: optional vinyl mode (the cover becomes a spinning record), remembered on this device.
  function setupVinylMode() {
    const screen = document.getElementById("hubPlayerScreen");
    const extras = playerExtrasRow();
    if (!screen || !extras || extras.querySelector(".hub-vinyl-toggle")) return;
    const key = "immigre-player-vinyl";
    let enabled = false;
    try { enabled = localStorage.getItem(key) === "1"; } catch {}
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hub-player-chip hub-vinyl-toggle";
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8"/></svg><span>Vinyle</span>';
    const apply = () => {
      screen.classList.toggle("is-vinyl", enabled);
      button.setAttribute("aria-pressed", String(enabled));
      button.setAttribute("aria-label", enabled ? "Afficher la pochette" : "Mode vinyle");
      button.title = enabled ? "Afficher la pochette" : "Mode vinyle";
    };
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      enabled = !enabled;
      try { localStorage.setItem(key, enabled ? "1" : "0"); } catch {}
      apply();
    });
    extras.append(button);
    apply();
  }

  // A quiet row of player extras under the title (vinyl, Kafmoments), never on top of the artwork.
  function playerExtrasRow() {
    const screen = document.getElementById("hubPlayerScreen");
    const copy = screen?.querySelector(".hub-player-copy");
    if (!copy) return null;
    let row = screen.querySelector(".hub-player-extras");
    if (!row) {
      row = document.createElement("div");
      row.className = "hub-player-extras";
      copy.after(row);
    }
    return row;
  }
  window.ImmigrePlayerExtras = playerExtrasRow;

  // Bottom sheets: drag the handle or the title down to close, with an elastic spring back.
  const SHEETS = [
    { panel: ".app-sheet", grip: ".app-sheet-handle, .app-sheet-heading", close: "[data-close-sheet], #appProfileEditClose" },
    { panel: ".kafpoints-panel", grip: ".kafpoints-panel > header", close: ".kafpoints-close" },
    { panel: ".hub-passport-save-panel", grip: ".hub-passport-save-panel > header, .hub-passport-save-panel > h2", close: "[data-passport-save-close]" },
    { panel: ".hub-home-customize-panel", grip: ".hub-home-customize-panel > header", close: "#hubHomeCustomizeClose" },
  ];

  function setupElasticSheets() {
    let drag = null;
    document.addEventListener("pointerdown", (event) => {
      if (event.button > 0 || event.target.closest("button, input, textarea, select, a, label")) return;
      for (const sheet of SHEETS) {
        const grip = event.target.closest(sheet.grip);
        const panel = grip?.closest(sheet.panel);
        if (!panel) continue;
        const closer = panel.querySelector(sheet.close) || panel.parentElement?.querySelector(sheet.close);
        if (!closer) return;
        drag = { panel, closer, id: event.pointerId, startY: event.clientY, lastY: event.clientY, lastAt: performance.now(), velocity: 0, dy: 0 };
        return;
      }
    }, { passive: true });
    document.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const now = performance.now();
      drag.velocity = (event.clientY - drag.lastY) / Math.max(1, now - drag.lastAt);
      drag.lastY = event.clientY; drag.lastAt = now;
      const raw = event.clientY - drag.startY;
      drag.dy = raw > 0 ? raw : raw * 0.2;
      if (Math.abs(raw) < 6) return;
      drag.panel.style.transition = "none";
      drag.panel.style.transform = `translateY(${drag.dy}px)`;
    }, { passive: true });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { panel, closer, dy, velocity } = drag;
      drag = null;
      const reset = () => { panel.style.transform = ""; panel.style.transition = ""; };
      if (Math.abs(dy) < 6) { reset(); return; }
      if (dy > 110 || velocity > 0.7) {
        const height = panel.getBoundingClientRect().height || 400;
        const out = typeof panel.animate === "function" && !reducedMotion()
          ? panel.animate([{ transform: `translateY(${dy}px)` }, { transform: `translateY(${height + 40}px)` }], { duration: 200, easing: "cubic-bezier(.4,0,1,1)" })
          : null;
        const finish = () => { closer.click(); requestAnimationFrame(reset); };
        if (out) { panel.style.transform = `translateY(${height + 40}px)`; out.onfinish = finish; } else finish();
        return;
      }
      if (typeof panel.animate === "function" && !reducedMotion()) {
        panel.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(-10px)", offset: 0.6 }, { transform: "translateY(3px)", offset: 0.82 }, { transform: "translateY(0)" }], { duration: 460, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
      reset();
    };
    document.addEventListener("pointerup", release, { passive: true });
    document.addEventListener("pointercancel", release, { passive: true });
  }

  // Haptics: the Capacitor Haptics plugin ships in the APK since the native app exists, so the web
  // layer can use it directly; browsers fall back to a short vibration when allowed.
  function hapticsPlugin() {
    const capacitor = window.Capacitor;
    if (!capacitor?.isNativePlatform?.()) return null;
    if (!hapticsPlugin.cached) hapticsPlugin.cached = capacitor.Plugins?.Haptics || capacitor.registerPlugin?.("Haptics") || null;
    return hapticsPlugin.cached;
  }

  const isIosDevice = /iphone|ipad|ipod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // iPhone web app (no native plugin, no Vibration API): since iOS 18, toggling a native
  // <input switch> plays the system haptic. It must happen inside the tap itself.
  function iosSwitchHaptic() {
    let label = iosSwitchHaptic.label;
    if (!label) {
      label = document.createElement("label");
      label.className = "app-fx-haptic";
      label.setAttribute("aria-hidden", "true");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.setAttribute("switch", "");
      input.tabIndex = -1;
      label.append(input);
      label.addEventListener("click", (event) => event.stopPropagation());
      input.addEventListener("click", (event) => event.stopPropagation());
      document.body.append(label);
      iosSwitchHaptic.label = label;
    }
    label.click();
  }

  // Vibrations are feedback, not motion: they work even when animations are reduced.
  // Resolves with a short description of what was done, used by the settings test.
  function haptic(kind = "light") {
    const plugin = hapticsPlugin();
    const platform = window.Capacitor?.getPlatform?.() || "web";
    const durations = { light: 24, medium: 36, success: 60 };
    const browserVibrate = () => {
      if (typeof navigator.vibrate !== "function") return "aucune API de vibration";
      return navigator.vibrate(kind === "success" ? [20, 70, 30] : durations[kind] || 24) ? "vibration du navigateur envoyée" : "vibration refusée par le navigateur";
    };
    if (!plugin && isIosDevice) {
      iosSwitchHaptic();
      return Promise.resolve("iPhone : retour haptique d'iOS déclenché (iOS 18 ou plus récent)");
    }
    // APK 2.1.0 : effets du téléphone, plus nets que la vibration simple.
    const native = window.ImmigreNative?.haptic?.(kind);
    if (native) return native.then(() => "Android (app) : vibration fine envoyée").catch(() => browserVibrate());
    if (plugin && platform === "android" && plugin.vibrate) {
      return Promise.resolve(plugin.vibrate({ duration: durations[kind] || 24 }))
        .then(() => "Android (app) : vibration envoyée")
        .catch((error) => `Android (app) : le plugin a refusé (${error?.message || error}) · ${browserVibrate()}`);
    }
    if (plugin) {
      const call = kind === "success" && plugin.notification ? plugin.notification({ type: "SUCCESS" }) : plugin.impact?.({ style: kind === "medium" ? "MEDIUM" : "LIGHT" });
      return Promise.resolve(call).then(() => `${platform} (app) : retour haptique envoyé`).catch((error) => `${platform} (app) : erreur (${error?.message || error})`);
    }
    return Promise.resolve(`Navigateur : ${browserVibrate()}`);
  }

  function setupHapticTest() {
    const button = document.getElementById("appHapticTest");
    const status = document.getElementById("appHapticStatus");
    if (!button || !status) return;
    button.addEventListener("click", () => {
      haptic("success").then((result) => {
        const reduced = reducedMotion() ? " · animations réduites activées" : "";
        status.textContent = `${result}${reduced}. Si rien ne vibre, vérifie les vibrations dans les réglages du téléphone.`;
      });
    });
  }

  function setupGameHaptics() {
    const game = document.getElementById("kqmGame");
    if (!game) return;
    let correct = game.classList.contains("is-correct");
    new MutationObserver(() => {
      const now = game.classList.contains("is-correct");
      if (now && !correct) haptic("success");
      correct = now;
    }).observe(game, { attributes: true, attributeFilter: ["class"] });
  }

  window.addEventListener("immigre:kafpoints-gained", () => setTimeout(() => haptic("success"), 900));

  window.ImmigreFx = { reactionBurst, coinShower, haptic };

  const setup = () => { setupPassportHolo(); setupLiquidNav(); setupLivingSky(); setupSharedTransitions(); setupVinylMode(); setupElasticSheets(); setupGameHaptics(); setupHapticTest(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup, { once: true });
  else setup();
})();
