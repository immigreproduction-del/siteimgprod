// Le Kafmonde dans l'app Immigré Prod (APK Android et web app de l'iPhone) : un clic sur [data-kafmonde-open]
// ouvre /monde/ en plein écran, par-dessus l'app, dans la même page. On reste ainsi dans l'app (sur iPhone,
// quitter /social-app/ ferait sortir de la web app) et le clic compte pour le son du jeu.
// Sur Android, on passe aussi l'écran en plein écran et on tente de le coucher (paysage) ; l'iPhone ne le
// permet pas : le Kafmonde demande lui-même de tourner le téléphone.
(() => {
  // Phase de test : seuls Luigi et Misty voient le Kafmonde dans l'app (mêmes comptes que les testeurs de QVGDK).
  // Pour l'ouvrir à tous : PUBLIC = true.
  const PUBLIC = false;
  const TESTERS = new Set(["luigi", "louisdegigi", "misty"]);
  const normalize = (value) => String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  let allowed = PUBLIC;
  function applyAccess(user) {
    allowed = PUBLIC || [user?.username, user?.displayName].some((name) => TESTERS.has(normalize(name)));
    document.querySelectorAll("[data-kafmonde-open]").forEach((entry) => { entry.hidden = !allowed; });
    if (!allowed) close(true);
  }

  let frame = null;
  const style = document.createElement("style");
  style.textContent = "html.kafmonde-open body > :not(.kafmonde-frame) { visibility: hidden !important; } html.kafmonde-open body * { animation-play-state: paused !important; }";
  document.head.append(style);

  async function immerse() {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {}
    try { await screen.orientation?.lock?.("landscape"); } catch {}
  }

  function release() {
    try { screen.orientation?.unlock?.(); } catch {}
    try { if (document.fullscreenElement) document.exitFullscreen?.(); } catch {}
    try { statusBar?.show?.(); } catch {}
    try { nativeScreen?.setImmersive?.({ enabled: false }); } catch {}
  }

  // Les barres du téléphone (heure, notifications, boutons ◁ ○ □) se dessinent par-dessus l'app. Une iframe ne
  // reçoit pas les marges env(safe-area-inset-*) : on les mesure ici et on les donne au Kafmonde (--host-safe-*,
  // monde/mobile.css). L'APK Android ne passe pas en vrai plein écran : on cache la barre d'état pendant le jeu,
  // et si le WebView ne donne aucune marge, on réserve la place de la barre de navigation.
  const androidApp = Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === "android");
  const statusBar = androidApp ? window.Capacitor?.Plugins?.StatusBar : null;
  // APK 2.0.5 et plus : vrai plein écran (barre d'état et boutons ◁ ○ □ cachés, un glissement les rappelle) et la
  // vraie place des barres. On garde quand même la marge de la barre de navigation : quand elle revient, elle ne
  // tombe pas sur les boutons du jeu.
  const nativeScreen = androidApp && window.Capacitor?.isPluginAvailable?.("ImmigreScreen") ? window.Capacitor.Plugins.ImmigreScreen : null;
  let nativeInsets = null;
  let statusHidden = false;
  function measureInsets() {
    if (nativeInsets) {
      const n = nativeInsets;
      return { top: n.cutoutTop || 0, right: Math.max(n.navRight || 0, n.cutoutRight || 0), bottom: n.navBottom || 0, left: Math.max(n.navLeft || 0, n.cutoutLeft || 0) };
    }
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const insets = { top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0, bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0 };
    probe.remove();
    if (androidApp && !insets.top && !insets.right && !insets.bottom && !insets.left) {
      const landscape = innerWidth > innerHeight;
      if (!statusHidden) insets.top = 28;
      if (!landscape) insets.bottom = 48;
      else if (/secondary/.test(screen.orientation?.type || "")) insets.left = 48;
      else insets.right = 48;
    }
    return insets;
  }
  function shareInsets() {
    const root = frame?.contentDocument?.documentElement;
    if (!root) return;
    const insets = measureInsets();
    for (const side of ["top", "right", "bottom", "left"]) root.style.setProperty(`--host-safe-${side}`, `${Math.round(insets[side])}px`);
    frame.contentWindow.dispatchEvent(new Event("resize"));
  }
  let insetTimer = 0;
  function shareInsetsSoon() {
    clearTimeout(insetTimer);
    // Après une rotation, les marges arrivent un peu après le redimensionnement.
    insetTimer = setTimeout(() => { refreshNative().then(shareInsets); insetTimer = setTimeout(() => refreshNative().then(shareInsets), 400); }, 120);
  }
  // Les barres changent de côté en tournant le téléphone : on redemande leur place.
  function refreshNative() {
    if (!nativeScreen || !frame) return Promise.resolve();
    return nativeScreen.getInsets().then((insets) => { nativeInsets = insets; }).catch(() => {});
  }
  addEventListener("resize", () => { if (frame) shareInsetsSoon(); });

  // iPhone : le clavier ne rétrécit pas la page, il la fait glisser. Le Kafmonde, dans son cadre, ne le voyait pas et le
  // champ du tchat finissait sous le clavier. Clavier ouvert : le cadre se cale sur la partie visible de l'écran.
  const viewport = window.visualViewport;
  function fitToKeyboard() {
    if (!frame || !viewport) return;
    const open = innerHeight - viewport.height > 120;
    frame.style.top = open ? `${Math.round(viewport.offsetTop)}px` : "0px";
    frame.style.height = open ? `${Math.round(viewport.height)}px` : "100%";
  }
  viewport?.addEventListener("resize", fitToKeyboard);
  viewport?.addEventListener("scroll", fitToKeyboard);
  screen.orientation?.addEventListener?.("change", () => { if (frame) shareInsetsSoon(); });

  function close(fromHistory) {
    if (!frame) return;
    frame.remove();
    frame = null;
    statusHidden = false;
    document.documentElement.style.overflow = "";
    document.documentElement.classList.remove("kafmonde-open");
    release();
    if (!fromHistory && history.state?.kafmonde) history.back();
  }

  // Avant d'entrer : Qualité (téléphone récent) ou Performance (vieux téléphone). Le dernier choix est mis en avant,
  // et le Kafmonde le garde (?rendu=, monde/app.js) ; il se change aussi dans Menu › Son et réglages.
  const RENDU_KEY = "immigre-kafmonde-rendu";
  let chooser = null;
  function choose() {
    if (chooser || frame || !allowed) return;
    let last = "";
    try { last = localStorage.getItem(RENDU_KEY) || ""; } catch {}
    chooser = document.createElement("div");
    chooser.className = "kafmonde-choice";
    chooser.setAttribute("role", "dialog");
    chooser.setAttribute("aria-modal", "true");
    chooser.setAttribute("aria-label", "Comment veux-tu jouer au Kafmonde ?");
    const option = (rendu, icon, title, hint) => `<button type="button" class="kafmonde-choice-option${last === rendu ? " is-last" : ""}" data-rendu="${rendu}">
      <span class="kafmonde-choice-icon" aria-hidden="true">${icon}</span>
      <span><strong>${title}</strong><small>${hint}</small></span>
      ${last === rendu ? "<em>Ton dernier choix</em>" : ""}</button>`;
    chooser.innerHTML = `<div class="kafmonde-choice-card">
      <img src="/assets/app-preview/kafmonde-banner.webp" alt="" />
      <h2>Comment tu veux jouer ?</h2>
      ${option("qualite", "✨", "Qualité", "(pour les téléphones récents) Image nette, 60 images par seconde")}
      ${option("perf", "⚡", "Performance", "(pour les vieux téléphones) Plus fluide, moins de batterie")}
      <p>Tu pourras changer plus tard dans Menu › Son et réglages.</p>
      <button type="button" class="kafmonde-choice-cancel">Annuler</button>
    </div>`;
    chooser.addEventListener("click", (event) => {
      const picked = event.target.closest("[data-rendu]");
      if (picked) {
        try { localStorage.setItem(RENDU_KEY, picked.dataset.rendu); } catch {}
        closeChooser();
        open(picked.dataset.rendu);
      } else if (event.target === chooser || event.target.closest(".kafmonde-choice-cancel")) closeChooser();
    });
    document.body.append(chooser);
  }
  function closeChooser() { chooser?.remove(); chooser = null; }

  function open(rendu = "") {
    if (frame || !allowed) return;
    // Sur ordinateur (le site, pas l'app), autant ouvrir la vraie page : plus de place, et l'appli Windows.
    if (!matchMedia("(pointer: coarse)").matches && !/Capacitor|wv\)/i.test(navigator.userAgent)) { location.href = "/monde/"; return; }
    void immerse();
    frame = document.createElement("iframe");
    frame.src = rendu ? `/monde/?rendu=${rendu}` : "/monde/";
    frame.allow = "autoplay; fullscreen; screen-wake-lock";
    frame.title = "Kafmonde";
    frame.className = "kafmonde-frame";
    frame.style.cssText = "position:fixed;inset:0;z-index:2147483000;width:100%;height:100%;border:0;background:#0d0a16";
    frame.addEventListener("load", shareInsetsSoon);
    // mobile.js lit les marges dès le début : on les donne aussi tôt que possible.
    frame.addEventListener("load", shareInsets);
    document.body.append(frame);
    if (nativeScreen) nativeScreen.setImmersive({ enabled: true }).then((insets) => { nativeInsets = insets; shareInsetsSoon(); }).catch(() => {});
    else if (statusBar?.hide) statusBar.hide().then(() => { statusHidden = true; shareInsetsSoon(); }).catch(() => {});
    document.documentElement.style.overflow = "hidden";
    // L'app reste chargée derrière : on arrête de la dessiner et on coupe ce qui joue, sinon le jeu rame.
    document.documentElement.classList.add("kafmonde-open");
    document.querySelectorAll("audio, video").forEach((media) => media.pause());
    // Le retour arrière (bouton Android, geste iPhone) ferme le Kafmonde et revient dans l'app.
    history.pushState({ ...(history.state || {}), kafmonde: true }, "");
    frame.focus();
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest?.("[data-kafmonde-open]")) return;
    event.preventDefault();
    event.stopPropagation();
    // Sur ordinateur, pas de choix à faire : la vraie page s'ouvre.
    if (!matchMedia("(pointer: coarse)").matches && !/Capacitor|wv\)/i.test(navigator.userAgent)) open();
    else choose();
  }, true);
  addEventListener("popstate", () => {
    // Un panneau ouvert dans le jeu (sac, plan, menu…) se ferme d'abord ; le Kafmonde ne se ferme qu'au retour suivant.
    let handled = false;
    try { handled = Boolean(frame?.contentWindow?.MondeMobile?.back?.()); } catch {}
    if (handled) { history.pushState({ ...(history.state || {}), kafmonde: true }, ""); return; }
    close(true);
  });
  addEventListener("message", (event) => { if (event.origin === location.origin && event.data === "immigre-game-close") close(false); });
  addEventListener("immigre:authchange", (event) => applyAccess(event.detail?.user || null));
  applyAccess(null);
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then((response) => (response.ok ? response.json() : null)).then((data) => applyAccess(data?.user || null)).catch(() => {});
  window.ImmigreKafmonde = {
    open: choose,
    close: () => { if (chooser) return closeChooser(); close(false); },
    isOpen: () => Boolean(frame || chooser),
  };
})();
