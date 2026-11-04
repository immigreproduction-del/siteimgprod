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
    ui.pips[0].parentElement.title = left > 0 ? `${left} son${left > 1 ? "s" : ""} disponible${left > 1 ? "s" : ""}` : `Encore ${wait()} s`;
    clearTimeout(timer);
    if (used.length) timer = setTimeout(render, Math.max(200, used[0] + LIMIT.window - Date.now() + 20));
  }

  // root : le bloc « Sons » de la colonne ; onPlay(index) quand on clique un son.
  function build(root, { onPlay }) {
    const head = document.createElement("p");
    head.className = "monde-side-title";
    head.textContent = "Sons";
    const pipsBox = document.createElement("span");
    pipsBox.className = "monde-board-pips";
    pipsBox.setAttribute("aria-hidden", "true");
    const pips = Array.from({ length: LIMIT.max }, () => pipsBox.appendChild(document.createElement("i")));
    head.append(pipsBox);
    const pads = document.createElement("div");
    pads.className = "monde-board-pads";
    SOUNDS.forEach((sound, index) => {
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
      pads.append(button);
    });
    root.append(head, pads);
    ui = { root, pips };
    render();
    // Une fois le son débloqué, on charge les sons pour qu'ils partent sans attendre.
    window.WorldSound?.onLock?.((locked) => { if (!locked) window.WorldSound.preload(SOUNDS.map((sound) => sound.files)); });
  }

  window.WorldBoard = { SOUNDS, LIMIT, build, take, charges, wait };
})();
