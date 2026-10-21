/* Le tchat du lieu : les bulles de chacun et ce qui s'y passe (arrivées, départs, verres, tournées,
   niveaux). Sur un grand écran il reste ouvert à droite de la toile ; sinon c'est un tiroir au-dessus
   du message, ouvert quand on écrit ou épinglé par le bouton. Un clic sur un pseudo ouvre sa fiche. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const MAX = 80;
  const state = { lines: [], muted: new Set(), unread: 0, wide: false, pinned: false, onName: null };

  const list = () => $("#mondeHistory");
  const visible = () => state.wide || state.pinned || document.activeElement === $("#mondeInput");

  function setUnread(count) {
    state.unread = count;
    const badge = $("#mondeLogBadge");
    badge.hidden = !count;
    badge.textContent = count > 9 ? "9+" : String(count);
  }

  function sync() {
    const open = visible();
    list().hidden = !open;
    $("#mondeLogOpen").setAttribute("aria-expanded", String(open));
    if (open) {
      setUnread(0);
      list().scrollTop = list().scrollHeight;
    }
  }

  function nameButton(id, name, color) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-line-name";
    button.textContent = name;
    if (color) button.style.setProperty("--c", color);
    button.addEventListener("click", () => state.onName?.(id));
    return button;
  }

  function lineElement(line) {
    const item = document.createElement("li");
    item.className = "monde-line";
    if (line.kind === "say") {
      item.append(nameButton(line.id, line.name, line.color), document.createTextNode(` ${line.text}`));
      return item;
    }
    // Ligne du lieu : des bouts de texte et des pseudos cliquables.
    item.classList.add("is-system");
    item.dataset.tone = line.tone || "info";
    if (line.icon) {
      const icon = document.createElement("span");
      icon.className = "monde-line-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = line.icon;
      item.append(icon);
    }
    const text = document.createElement("span");
    for (const part of line.parts) text.append(typeof part === "string" ? document.createTextNode(part) : nameButton(part.id, part.name, part.color));
    item.append(text);
    return item;
  }

  const hidden = (line) => line.kind === "say" && state.muted.has(line.id);

  function render() {
    list().replaceChildren(...state.lines.filter((line) => !hidden(line)).map(lineElement));
    list().scrollTop = list().scrollHeight;
  }

  function add(line) {
    state.lines.push(line);
    if (state.lines.length > MAX) state.lines.splice(0, state.lines.length - MAX);
    if (hidden(line)) return;
    const box = list();
    // Collé en bas : on suit ; remonté pour relire : on ne bouge pas.
    const follow = box.hidden || box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.append(lineElement(line));
    while (box.children.length > MAX) box.firstChild.remove();
    if (follow) box.scrollTop = box.scrollHeight;
    if (line.kind === "say" && !line.mine && !visible()) setUnread(state.unread + 1);
  }

  window.WorldChat = {
    build({ onName }) {
      state.onName = onName;
      const button = $("#mondeLogOpen");
      const input = $("#mondeInput");
      // Garde le focus dans le champ quand on clique le bouton pendant qu'on écrit.
      button.addEventListener("pointerdown", (event) => event.preventDefault());
      button.addEventListener("click", () => { state.pinned = !state.pinned; sync(); });
      input.addEventListener("focus", sync);
      input.addEventListener("blur", sync);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.pinned) { state.pinned = false; sync(); }
      });
      sync();
    },
    // En arrivant dans un lieu : les dernières bulles gardées par le serveur.
    reset(lines = [], colorOf = () => "") {
      state.lines = lines.map((line) => ({ kind: "say", ...line, color: colorOf(line.id) }));
      setUnread(0);
      render();
    },
    say(line, { color = "", mine = false } = {}) { add({ kind: "say", ...line, color, mine }); },
    // parts : textes et pseudos ({ id, name, color }) ; tone : join, leave, drink, level, info.
    system(parts, { icon = "", tone = "info" } = {}) { add({ kind: "system", parts, icon, tone }); },
    mute(muted) { state.muted = muted; render(); },
    setPlace(name) { $("#mondeChatPlace").textContent = name; },
    setWide(wide) {
      if (state.wide === wide) return;
      state.wide = wide;
      sync();
    },
  };
})();
