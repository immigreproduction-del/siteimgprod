/* Kafmonde — la soundboard : de vrais petits sons que toute la carte entend.
   5 sons au plus par tranche de 20 s (le serveur fait la même vérification), avec des pastilles
   qui se rechargent. Le volume se règle à part dans le panneau son. */
(() => {
  "use strict";

  const DIR = "/assets/monde/soundboard/";
  // Le numéro d'un son passe sur le réseau : on en ajoute à la fin, on n'en retire pas au milieu.
  // Fichiers : <id>.ogg (Ogg Opus) et <id>.m4a (AAC, pour les iPhone qui ne lisent pas l'Ogg).
  const SOUNDS = [
    { id: "ah", label: "AH", title: "AH !" },
    { id: "baltrink", label: "BALTRINK", title: "Baltrink" },
  ].map((sound) => ({ ...sound, files: [`${DIR}${sound.id}.ogg`, `${DIR}${sound.id}.m4a`] }));

  const LIMIT = { max: 5, window: 20_000 };
  const used = [];   // heures des derniers sons lancés
  let ui = null;
  let timer = 0;
  const isKafApp = () => document.documentElement.classList.contains("kafapp");
  const FAVORITES_KEY = "kafmonde.soundboard.favorites.v1";
  const COLORS_KEY = "kafmonde.soundboard.colors.v1";
  const COLORS = { violet: "Violet", mint: "Menthe", gold: "Doré", pink: "Rose", ice: "Glacier" };
  let favorites = new Set();
  const colors = new Map();
  if (isKafApp()) try { favorites = new Set(JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]")); } catch { /* stockage indisponible */ }
  if (isKafApp()) try {
    const saved = JSON.parse(localStorage.getItem(COLORS_KEY) || "{}");
    for (const { id } of SOUNDS) if (Object.hasOwn(COLORS, saved?.[id])) colors.set(id, saved[id]);
  } catch { /* stockage indisponible */ }

  function loadDiscussionStyle() {
    if (!isKafApp()) return;
    if (document.querySelector('link[data-monde-discussion]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/monde/discussion.css?v=2";
    link.dataset.mondeDiscussion = "";
    document.head.append(link);
  }

  const prune = (now = Date.now()) => { while (used.length && now - used[0] >= LIMIT.window) used.shift(); };
  const charges = () => { prune(); return LIMIT.max - used.length; };
  // Secondes avant la prochaine pastille rechargée.
  const wait = () => { prune(); return used.length ? Math.ceil((used[0] + LIMIT.window - Date.now()) / 1000) : 0; };

  function take() {
    if (charges() <= 0) { render(); return false; }
    used.push(Date.now());
    render();
    return true;
  }

  function render() {
    if (!ui) return;
    const left = charges();
    ui.pips.forEach((pip, index) => pip.classList.toggle("is-used", index >= left));
    ui.root.classList.toggle("is-empty", left <= 0);
    const status = left > 0 ? `${left} son${left > 1 ? "s" : ""} disponible${left > 1 ? "s" : ""}` : `Plus de son disponible. Prochain dans ${wait()} s.`;
    ui.pips[0].parentElement.title = status;
    if (ui.status) ui.status.textContent = status;
    clearTimeout(timer);
    if (used.length) timer = setTimeout(render, Math.max(200, used[0] + LIMIT.window - Date.now() + 20));
  }

  // root : le bloc « Sons » de la colonne ; onPlay(index) quand on clique un son.
  function build(root, { onPlay }) {
    loadDiscussionStyle();
    const desktop = isKafApp();
    const head = document.createElement("p");
    head.className = "monde-side-title";
    head.textContent = desktop ? "Soundboard" : "Sons";
    const pipsBox = document.createElement("span");
    pipsBox.className = "monde-board-pips";
    pipsBox.setAttribute("aria-hidden", "true");
    const pips = Array.from({ length: LIMIT.max }, () => pipsBox.appendChild(document.createElement("i")));
    head.append(pipsBox);
    const status = desktop ? document.createElement("span") : null;
    if (status) {
      status.className = "at-sr";
      status.setAttribute("role", "status");
      head.append(status);
    }
    const pads = document.createElement("div");
    pads.className = "monde-board-pads";
    const options = [];
    SOUNDS.forEach((sound, index) => {
      const pad = desktop ? document.createElement("div") : null;
      if (pad) pad.className = "monde-pad-wrap";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "monde-pad";
      button.textContent = sound.label;
      button.title = `${sound.title} (toute la carte l'entend)`;
      button.addEventListener("click", () => {
        onPlay(index);
        button.classList.remove("is-hit");
        void button.offsetWidth;
        button.classList.add("is-hit");
      });
      if (!desktop) { pads.append(button); return; }
      button.dataset.sound = sound.id;
      button.dataset.hue = colors.get(sound.id) || (index % 2 ? "gold" : "violet");
      const wave = document.createElement("span");
      wave.className = "at-pad-wave";
      wave.setAttribute("aria-hidden", "true");
      button.prepend(wave);
      const favorite = document.createElement("button");
      favorite.type = "button";
      favorite.className = "monde-pad-favorite";
      favorite.textContent = favorites.has(sound.id) ? "★" : "☆";
      favorite.setAttribute("aria-label", `${favorites.has(sound.id) ? "Retirer des" : "Ajouter aux"} favoris : ${sound.title}`);
      favorite.setAttribute("aria-pressed", String(favorites.has(sound.id)));
      favorite.title = favorite.getAttribute("aria-label");
      favorite.addEventListener("click", () => {
        if (favorites.has(sound.id)) favorites.delete(sound.id); else favorites.add(sound.id);
        try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites])); } catch { /* favoris utilisables jusqu'au rechargement */ }
        const active = favorites.has(sound.id);
        favorite.textContent = active ? "★" : "☆";
        favorite.setAttribute("aria-pressed", String(active));
        favorite.setAttribute("aria-label", `${active ? "Retirer des" : "Ajouter aux"} favoris : ${sound.title}`);
        favorite.title = favorite.getAttribute("aria-label");
        pad.classList.toggle("is-favorite", active);
      });
      pad.classList.toggle("is-favorite", favorites.has(sound.id));
      const panel = document.createElement("div");
      panel.className = "at-board-options";
      panel.id = `at-board-${sound.id}`;
      panel.hidden = true;
      const label = document.createElement("label");
      label.textContent = `Couleur · ${sound.title}`;
      const select = document.createElement("select");
      for (const [value, name] of Object.entries(COLORS)) select.add(new Option(name, value));
      select.value = button.dataset.hue;
      select.addEventListener("change", () => {
        colors.set(sound.id, select.value);
        button.dataset.hue = select.value;
        try { localStorage.setItem(COLORS_KEY, JSON.stringify(Object.fromEntries(colors))); } catch {}
      });
      label.append(select);
      const preview = document.createElement("button");
      preview.className = "monde-button";
      preview.type = "button";
      preview.textContent = "Écouter pour moi";
      preview.setAttribute("aria-label", `Écouter ${sound.title} pour moi`);
      preview.addEventListener("click", () => window.WorldSound?.sample(sound.files));
      panel.append(label, preview);
      options.push(panel);
      pad.append(button, favorite, panel);
      pads.append(pad);
    });
    root.append(head, pads);
    if (desktop) {
      const configure = document.createElement("button");
      configure.type = "button";
      configure.className = "monde-button at-board-config";
      configure.textContent = "Personnaliser les pads";
      configure.setAttribute("aria-expanded", "false");
      configure.setAttribute("aria-controls", options.map((panel) => panel.id).join(" "));
      configure.addEventListener("click", () => {
        const shown = configure.getAttribute("aria-expanded") !== "true";
        configure.setAttribute("aria-expanded", String(shown));
        configure.textContent = shown ? "Terminer" : "Personnaliser les pads";
        options.forEach((panel) => { panel.hidden = !shown; });
      });
      root.append(configure);
    }
    ui = { root, pips, status };
    render();
    // Une fois le son débloqué, on charge les sons pour qu'ils partent sans attendre.
    window.WorldSound?.onLock?.((locked) => { if (!locked) window.WorldSound.preload(SOUNDS.map((sound) => sound.files)); });
  }

  window.WorldBoard = { SOUNDS, LIMIT, build, take, charges, wait };
})();
