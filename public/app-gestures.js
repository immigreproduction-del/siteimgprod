/* Navigation au doigt.
   - Sur la page d'accueil d'un onglet : balayer vers la droite ouvre l'onglet de gauche,
     balayer vers la gauche ouvre l'onglet de droite.
   - Dans un menu (tout le reste) : balayer vers la droite revient en arrière.
   Le bouton retour d'Android suit la même logique. */
(() => {
  "use strict";

  const kit = () => window.ImmigreSocialKit;
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);

  // Tab roots, in the order of the bottom bar (the Kommu tab has two pages: Social and Hub).
  const ROOTS = ["home", "music", "feed", "live", "games", "profile"];
  const ROOT_BUTTON = {
    home: '.app-bottom-nav [data-app-view="home"]',
    music: '.app-bottom-nav [data-app-view="music"]',
    feed: '#appKommuSwitcher [data-app-view="feed"]',
    live: '#appKommuSwitcher [data-app-view="live"]',
    games: '.app-bottom-nav [data-app-view="games"]',
    profile: '.app-bottom-nav [data-app-view="profile"]',
  };
  // Where "back" leads when there is no history yet (a menu opened from a notification, for example).
  const PARENT = { notifications: "feed", members: "live", settings: "profile", passport: "home", missions: "home", store: "home", cart: "store", contact: "home", calendar: "games", blindtest: "games", ideas: "live", admin: "profile" };

  const history = [];
  let currentView = document.body.dataset.appScreen || "home";
  window.addEventListener("immigre:viewchange", (event) => {
    const view = event.detail?.view;
    if (!view || view === currentView) return;
    if (history.at(-1) !== currentView) history.push(currentView);
    if (history.length > 30) history.shift();
    currentView = view;
    // Returning to a tab root starts a fresh trail.
    if (ROOTS.includes(view) && kit()?.navState?.().ownProfile !== false) history.length = 0;
  });

  function isRoot() {
    const state = kit()?.navState?.();
    if (!state) return ROOTS.includes(currentView);
    if (state.screen === "profile") return state.ownProfile;
    return ROOTS.includes(state.screen);
  }

  let lastBack = 0;
  function backTarget() {
    const screen = kit()?.navState?.()?.screen;
    return history.findLast?.((view) => view && view !== screen) || PARENT[screen] || "home";
  }
  function back() {
    if (performance.now() - lastBack < 500) return true;
    lastBack = performance.now();
    const state = kit()?.navState?.();
    if (state?.postDetailOpen) {
      document.querySelector("#appPostDetail [data-app-post-detail-close]")?.click();
      return true;
    }
    if (isRoot()) return false;
    let target = "";
    while (history.length && !target) {
      const candidate = history.pop();
      if (candidate && candidate !== state?.screen) target = candidate;
    }
    target = target || PARENT[state?.screen] || "home";
    kit()?.go?.(target, "back");
    return true;
  }

  function switchTab(step) {
    const state = kit()?.navState?.();
    const index = ROOTS.indexOf(state?.screen || currentView);
    const next = ROOTS[index + step];
    if (index < 0 || !next) return false;
    document.documentElement.dataset.appTransition = step > 0 ? "forward" : "back";
    document.querySelector(ROOT_BUTTON[next])?.click();
    return true;
  }

  // Anything that already uses horizontal moves, or covers the page, keeps the gesture for itself.
  const OWN_GESTURES = [
    "input", "textarea", "select", "[contenteditable]", "canvas", "video", "iframe",
    ".app-carousel", ".app-kapsules", ".hub-discovery-list", ".hub-mini-player", ".hub-player-screen",
    ".kqm-game.is-immersive", ".amt", ".kapsule-viewer", ".kapsule-studio", ".image-cropper", ".app-sheet",
    "[data-voice-player]", ".hub-live-members", "#hubLiveMembers", ".app-emote-tabs", ".app-profile-tabs",
  ].join(",");

  function scrollsHorizontally(element) {
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 4) {
        const overflow = getComputedStyle(node).overflowX;
        if (overflow === "auto" || overflow === "scroll") return true;
      }
    }
    return false;
  }

  function overlayOpen() {
    if (document.body.classList.contains("kqm-immersive")) return true;
    if (document.body.classList.contains("iw-open") || document.body.classList.contains("gt-open")) return true;
    return [...document.querySelectorAll('[role="dialog"]:not([hidden]), .app-sheet:not([hidden])')]
      .some((node) => node.id !== "appPostDetail" && node.offsetParent !== null && node.getBoundingClientRect().width > 0);
  }

  const DISTANCE = 72;      // minimum horizontal travel to change tab
  const BACK_RATIO = .3;    // in a menu, dragging past 30 % of the width goes back
  let touch = null;

  // "‹" bubble on the left edge that fills while dragging back.
  const hint = document.createElement("div");
  hint.className = "app-back-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = "<span>‹</span>";
  document.body.append(hint);

  function resetView(view, animate = true) {
    if (!view) return;
    view.style.transition = animate ? "transform .25s cubic-bezier(.2, .9, .3, 1), box-shadow .25s ease" : "";
    view.style.transform = "";
    view.style.boxShadow = "";
    setTimeout(() => { view.style.transition = ""; view.classList.remove("is-back-dragging"); }, 260);
    hint.style.setProperty("--back-progress", "0");
    hint.classList.remove("is-ready");
  }

  document.addEventListener("touchstart", (event) => {
    touch = null;
    if (event.touches.length !== 1) return;
    const point = event.touches[0];
    const target = event.target;
    if (!(target instanceof Element) || target.closest(OWN_GESTURES) || scrollsHorizontally(target)) return;
    if (overlayOpen()) return;
    // In a menu, going back starts from the left part of the screen (the edge included).
    const backMode = !isRoot();
    if (backMode && point.clientX > window.innerWidth * .6) return;
    touch = { x: point.clientX, y: point.clientY, at: performance.now(), view: document.querySelector(".app-view.is-active"), locked: false, backMode };
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!touch) return;
    const point = event.touches[0];
    const dx = point.clientX - touch.x, dy = point.clientY - touch.y;
    if (!touch.locked) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { touch = null; return; }
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) touch.locked = true;
      else return;
      // V4 : la page d'à côté est déjà là, et suit le doigt avec la page actuelle.
      const v4 = window.ImmigreV4?.drag;
      const index = ROOTS.indexOf(kit()?.navState?.()?.screen || currentView);
      const target = touch.backMode ? (dx > 0 ? backTarget() : "") : ROOTS[index + (dx > 0 ? -1 : 1)];
      touch.side = dx > 0 ? 1 : -1;
      touch.live = Boolean(v4 && index + 1 + touch.backMode && target && v4.start(target, touch.backMode ? "back" : dx > 0 ? "previous" : "next"));
      touch.from = dx;
    }
    if (!touch.view) return;
    if (touch.live) {
      const speed = (point.clientX - (touch.lastX ?? point.clientX)) / Math.max(1, event.timeStamp - (touch.lastAt || event.timeStamp));
      touch.speed = (touch.speed ?? speed) * .4 + speed * .6;
      touch.lastX = point.clientX;
      touch.lastAt = event.timeStamp;
      window.ImmigreV4.drag.move(dx - touch.from);
      return;
    }
    if (touch.backMode) {
      // The page slides away under the finger, like on iPhone, with the back bubble on the left.
      const offset = Math.max(0, dx);
      const progress = Math.min(1, offset / (window.innerWidth * BACK_RATIO));
      touch.view.classList.add("is-back-dragging");
      touch.view.style.transform = `translateX(${offset}px)`;
      touch.view.style.boxShadow = `-18px 0 40px rgba(0, 0, 0, ${.5 * progress})`;
      hint.style.setProperty("--back-progress", progress.toFixed(3));
      hint.classList.toggle("is-ready", progress >= 1);
      return;
    }
    // Tab pages follow the finger a little, so the gesture feels physical.
    touch.view.style.transform = `translateX(${Math.max(-48, Math.min(48, dx * .25))}px)`;
  }, { passive: true });

  const release = (event) => {
    if (!touch) return;
    const { view, locked, backMode, live, side, speed = 0, from = 0, lastAt = 0 } = touch;
    const point = event.changedTouches?.[0];
    const dx = point ? point.clientX - touch.x : 0;
    const dy = point ? point.clientY - touch.y : 0;
    const elapsed = performance.now() - touch.at;
    touch = null;
    if (live) {
      const travel = (dx - from) * side;
      // Un doigt posé avant de lâcher n'a plus d'élan ; un doigt qui repart en arrière annule.
      const push = event.timeStamp - lastAt > 90 ? 0 : speed;
      const commit = (travel > window.innerWidth * .34 && push * side > -.25) || (travel > 24 && push * side > .35);
      if (commit) haptic("light");
      window.ImmigreV4.drag.end(commit, () => { if (backMode) { lastBack = 0; back(); } else switchTab(side > 0 ? -1 : 1); }, push);
      return;
    }
    if (backMode) {
      const far = dx >= window.innerWidth * BACK_RATIO;
      const flick = dx > 50 && elapsed < 300;
      if (locked && (far || flick)) {
        // Finish the slide out to the right, then show the previous page.
        if (view) {
          view.style.transition = "transform .2s ease-in, box-shadow .2s ease-in";
          view.style.transform = `translateX(${window.innerWidth}px)`;
        }
        hint.classList.add("is-ready");
        haptic("light");
        setTimeout(() => {
          document.documentElement.dataset.appTransition = "back";
          back();
          resetView(view, false);
        }, 190);
      } else resetView(view);
      return;
    }
    resetView(view);
    if (!locked || elapsed > 700 || Math.abs(dx) < DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (switchTab(dx > 0 ? -1 : 1)) haptic("light");
  };
  document.addEventListener("touchend", release, { passive: true });
  document.addEventListener("touchcancel", () => {
    if (touch?.live) window.ImmigreV4.drag.end(false);
    else if (touch?.view) resetView(touch.view);
    touch = null;
  }, { passive: true });

  window.ImmigreNav = { back, isRoot };
})();
