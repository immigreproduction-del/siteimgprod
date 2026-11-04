// Al Marj Target et le Juste Kafpoint s'ouvrent en plein écran par-dessus la page Jeux, dans la même page :
// le clic sur la carte compte alors pour le jeu, et le navigateur laisse le son de l'intro partir tout seul
// (une nouvelle page, elle, repart sans geste et le son serait bloqué).
(() => {
  const GAME = /^\/(al-marj-target|juste-kafpoint)\/?$/;
  let frame = null;
  const style = document.createElement("style");
  style.textContent = "html.game-frame-open body > :not(.game-frame) { visibility: hidden !important; } html.game-frame-open body * { animation-play-state: paused !important; }";
  document.head.append(style);

  function close(fromHistory) {
    if (!frame) return;
    frame.remove();
    frame = null;
    document.documentElement.style.overflow = "";
    document.documentElement.classList.remove("game-frame-open");
    if (!fromHistory && history.state?.gameFrame) history.back();
  }

  function open(path) {
    close(true);
    frame = document.createElement("iframe");
    frame.src = `${path}?embed=1`;
    frame.allow = "autoplay; fullscreen";
    frame.title = "Immigré Games";
    frame.className = "game-frame";
    frame.style.cssText = "position:fixed;inset:0;z-index:2147483000;width:100%;height:100%;border:0;background:#000";
    document.body.append(frame);
    document.documentElement.style.overflow = "hidden";
    // Le site reste chargé derrière le jeu : on arrête de le dessiner et on coupe ce qui joue, sinon le jeu rame.
    document.documentElement.classList.add("game-frame-open");
    document.querySelectorAll("audio, video").forEach((media) => media.pause());
    // L'adresse du jeu s'affiche comme pour QVGDK ; retour arrière ou fermeture reviennent sur la page Jeux.
    history.pushState({ ...(history.state || {}), gameFrame: true }, "", path);
    frame.focus();
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !GAME.test(url.pathname)) return;
    event.preventDefault();
    event.stopPropagation();
    open(url.pathname.replace(/\/+$/, ""));
  }, true);
  addEventListener("popstate", () => close(true));
  addEventListener("message", (event) => { if (event.origin === location.origin && event.data === "immigre-game-close") close(false); });
})();
