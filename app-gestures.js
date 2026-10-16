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

  function back() {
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
    ".kqm-game.is-immersive", ".kapsule-viewer", ".kapsule-composer", ".image-cropper", ".app-sheet",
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
    return [...document.querySelectorAll('[role="dialog"]:not([hidden]), .app-sheet:not([hidden])')]
      .some((node) => node.id !== "appPostDetail" && node.offsetParent !== null && node.getBoundingClientRect().width > 0);
  }

  const EDGE = 22;          // system gestures live on the screen edges
  const DISTANCE = 72;      // minimum horizontal travel
  let touch = null;

  document.addEventListener("touchstart", (event) => {
    touch = null;
    if (event.touches.length !== 1) return;
    const point = event.touches[0];
    if (point.clientX < EDGE || point.clientX > window.innerWidth - EDGE) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest(OWN_GESTURES) || scrollsHorizontally(target)) return;
    if (overlayOpen()) return;
    touch = { x: point.clientX, y: point.clientY, at: performance.now(), view: document.querySelector(".app-view.is-active"), locked: false };
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!touch) return;
    const point = event.touches[0];
    const dx = point.clientX - touch.x, dy = point.clientY - touch.y;
    if (!touch.locked) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { touch = null; return; }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.5) touch.locked = true;
      else return;
    }
    // The page follows the finger a little, so the gesture feels physical.
    if (touch.view) touch.view.style.transform = `translateX(${Math.max(-48, Math.min(48, dx * .25))}px)`;
  }, { passive: true });

  const release = (event) => {
    if (!touch) return;
    const { view, locked } = touch;
    const point = event.changedTouches?.[0];
    const dx = point ? point.clientX - touch.x : 0;
    const dy = point ? point.clientY - touch.y : 0;
    const quick = performance.now() - touch.at < 700;
    touch = null;
    if (view) {
      view.style.transition = "transform .2s ease";
      view.style.transform = "";
      setTimeout(() => { view.style.transition = ""; }, 220);
    }
    if (!locked || !quick || Math.abs(dx) < DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    let moved = false;
    if (isRoot()) moved = switchTab(dx > 0 ? -1 : 1);
    else if (dx > 0) moved = back();
    if (moved) haptic("light");
  };
  document.addEventListener("touchend", release, { passive: true });
  document.addEventListener("touchcancel", () => {
    if (touch?.view) touch.view.style.transform = "";
    touch = null;
  }, { passive: true });

  window.ImmigreNav = { back, isRoot };
})();
