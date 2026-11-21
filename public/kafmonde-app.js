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
  }

  function close(fromHistory) {
    if (!frame) return;
    frame.remove();
    frame = null;
    document.documentElement.style.overflow = "";
    document.documentElement.classList.remove("kafmonde-open");
    release();
    if (!fromHistory && history.state?.kafmonde) history.back();
  }

  function open() {
    if (frame || !allowed) return;
    // Sur ordinateur (le site, pas l'app), autant ouvrir la vraie page : plus de place, et l'appli Windows.
    if (!matchMedia("(pointer: coarse)").matches && !/Capacitor|wv\)/i.test(navigator.userAgent)) { location.href = "/monde/"; return; }
    void immerse();
    frame = document.createElement("iframe");
    frame.src = "/monde/";
    frame.allow = "autoplay; fullscreen";
    frame.title = "Kafmonde";
    frame.className = "kafmonde-frame";
    frame.style.cssText = "position:fixed;inset:0;z-index:2147483000;width:100%;height:100%;border:0;background:#0d0a16";
    document.body.append(frame);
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
    open();
  }, true);
  addEventListener("popstate", () => close(true));
  addEventListener("message", (event) => { if (event.origin === location.origin && event.data === "immigre-game-close") close(false); });
  addEventListener("immigre:authchange", (event) => applyAccess(event.detail?.user || null));
  applyAccess(null);
  fetch("/api/community?view=session", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then((response) => (response.ok ? response.json() : null)).then((data) => applyAccess(data?.user || null)).catch(() => {});
  window.ImmigreKafmonde = { open, close: () => close(false), isOpen: () => Boolean(frame) };
})();
