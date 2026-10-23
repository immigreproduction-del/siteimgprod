/* La régie du studio Immigré : ↓ devant la console ouvre ce panneau, où l'on choisit ce que passe le grand
   écran : un lien YouTube collé (rien d'autre, pas de liste toute faite). Le choix part une seule fois au lieu
   (Maps.share), qui le relaie avec son heure : tout le studio voit et entend la même vidéo au même moment,
   ceux qui entrent après compris (screen.js se recale dessus). Rien n'est demandé au serveur ensuite.
   Les touches du jeu ne passent pas par le champ : on y tape sans faire marcher son perso. */
(() => {
  "use strict";

  const ID = /^[\w-]{11}$/;
  let panel = null;
  let options = null;
  let timer = 0;

  // L'identifiant de la vidéo dans ce qu'on a collé : youtu.be/…, youtube.com/watch?v=…, /shorts/…,
  // /embed/…, /live/…, music.youtube.com, ou l'identifiant tout seul.
  function videoId(text) {
    const value = String(text || "").trim();
    if (ID.test(value)) return value;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      const host = url.hostname.replace(/^(www|m|music)\./, "");
      let id = "";
      if (host === "youtu.be") id = url.pathname.slice(1, 12);
      else if (host === "youtube.com" || host === "youtube-nocookie.com") {
        id = url.searchParams.get("v") || (url.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/) || [])[1] || "";
      }
      id = id.slice(0, 11);
      return ID.test(id) ? id : null;
    } catch {
      return null;
    }
  }

  function note(text, error = false) {
    const line = panel.querySelector(".monde-bar-note");
    line.textContent = text;
    line.dataset.error = String(error);
  }

  function render() {
    if (!panel || panel.hidden || !options) return;
    const title = options.title() || "";
    const by = options.by() || "";
    panel.querySelector(".monde-regie-now b").textContent = title || (by ? "…" : "rien");
    panel.querySelector(".monde-regie-by").textContent = by ? `lancé par ${by}` : "l'écran est éteint";
    panel.querySelector(".monde-regie-stop").hidden = !by;
  }

  function launch(id) {
    const error = options.pick(id);
    if (error) return note(error, true);
    note("C'est parti : tout le studio la voit en même temps.");
    panel.querySelector(".monde-regie-link").value = "";
    setTimeout(render, 600);
  }

  function build() {
    if (panel) return;
    panel = document.createElement("section");
    panel.className = "monde-bar monde-panel monde-regie";
    panel.id = "mondeRegie";
    panel.hidden = true;
    panel.setAttribute("aria-labelledby", "mondeRegieTitle");
    panel.innerHTML = `
      <header>
        <h2 id="mondeRegieTitle">La régie</h2>
        <button class="monde-close" type="button" aria-label="Fermer">×</button>
      </header>
      <p class="monde-regie-now">À l'écran : <b>…</b><small class="monde-regie-by"></small></p>
      <form class="monde-regie-form">
        <input class="monde-regie-link" type="text" inputmode="url" autocomplete="off" spellcheck="false" maxlength="200" placeholder="Colle un lien YouTube" aria-label="Lien YouTube" />
        <button class="monde-regie-go" type="submit">Lancer</button>
      </form>
      <p class="monde-regie-hint">Tout le studio la voit et l'entend en même temps, ceux qui arrivent aussi.</p>
      <button class="monde-regie-stop" type="button" hidden>Couper la musique</button>
      <p class="monde-bar-note" role="status"></p>`;
    const stage = document.querySelector("#mondeStage") || document.body;
    stage.appendChild(panel);
    panel.querySelector(".monde-close").addEventListener("click", close);
    panel.querySelector(".monde-regie-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const field = panel.querySelector(".monde-regie-link");
      const id = videoId(field.value);
      if (!id) return note("Ce lien n'est pas une vidéo YouTube.", true);
      launch(id);
    });
    panel.querySelector(".monde-regie-stop").addEventListener("click", () => {
      const error = options.stop();
      if (error) return note(error, true);
      note("Musique coupée pour tout le studio.");
      setTimeout(render, 600);
    });
    // Le jeu écoute le clavier sur toute la page : ce qu'on tape ici ne le regarde pas (Échap ferme).
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
      event.stopPropagation();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  // config : { title(), by(), pick(id) → message d'erreur ou rien, stop() → pareil }.
  function open(config) {
    options = config;
    build();
    panel.hidden = false;
    note("");
    render();
    clearInterval(timer);
    timer = setInterval(render, 1000);
    // Au clavier, on peut coller tout de suite (sur téléphone, le clavier ne s'ouvre qu'au toucher).
    if (!matchMedia("(pointer: coarse)").matches) setTimeout(() => panel?.querySelector(".monde-regie-link").focus(), 50);
  }

  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    clearInterval(timer);
    if (panel.contains(document.activeElement)) document.activeElement.blur();
  }

  const isOpen = () => Boolean(panel && !panel.hidden);
  window.WorldRegie = { open, close, isOpen, videoId };
})();
