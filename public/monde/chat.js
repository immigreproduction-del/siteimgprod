/* Le tchat du lieu : les bulles de chacun et ce qui s'y passe (arrivées, départs, gestes, amis), et
   les chuchotements (que soi seul voit). Sur ordi c'est un tiroir sur le bas de la scène, ouvert quand
   on écrit ou épinglé par le bouton ; sur téléphone il reste ouvert sous la scène. Un clic sur un
   pseudo ouvre sa fiche ; sur un chuchotement, on lui répond. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const isKafApp = () => document.documentElement.classList.contains("kafapp");
  const MAX = 80;
  const state = { lines: [], muted: new Set(), unread: 0, always: false, pinned: false, onName: null, onWhisper: null };

  function loadDiscussionStyle() {
    if (!isKafApp()) return;
    if (document.querySelector('link[data-monde-discussion]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/monde/discussion.css?v=2";
    link.dataset.mondeDiscussion = "";
    document.head.append(link);
  }

  const list = () => $("#mondeHistory");
  const visible = () => state.always || state.pinned || document.activeElement === $("#mondeInput");

  function setUnread(count) {
    state.unread = count;
    const badge = $("#mondeLogBadge");
    badge.hidden = !count;
    badge.textContent = count > 9 ? "9+" : String(count);
  }

  // Onglet ou fenêtre pas au premier plan : un message manqué se voit dans l'onglet (« (2) Nouveau message »,
  // qui clignote, et une pastille sur l'icône) jusqu'au retour sur la page.
  const away = { count: 0, timer: 0, flip: false, title: "", icon: null, iconHref: "" };
  const isAway = () => document.hidden || !document.hasFocus();

  function dotIcon(href) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 64;
        const c = canvas.getContext("2d");
        c.drawImage(image, 0, 0, 64, 64);
        c.fillStyle = "#ff3d7f";
        c.strokeStyle = "#fff";
        c.lineWidth = 5;
        c.beginPath();
        c.arc(47, 17, 14, 0, Math.PI * 2);
        c.stroke();
        c.fill();
        try { resolve(canvas.toDataURL("image/png")); } catch { resolve(""); }
      };
      image.onerror = () => resolve("");
      image.src = href;
    });
  }

  function awayTitle() {
    document.title = away.flip ? `(${away.count}) ${away.count > 1 ? "Nouveaux messages" : "Nouveau message"}` : away.title;
  }

  async function missed() {
    if (!away.count) {
      away.title = document.title;
      away.flip = true;
      away.timer = setInterval(() => { away.flip = !away.flip; awayTitle(); }, 1200);
      away.icon = document.querySelector('link[rel="icon"]');
      if (away.icon) {
        away.iconHref = away.icon.href;
        dotIcon(away.iconHref).then((href) => { if (href && away.count && away.icon) away.icon.href = href; });
      }
    }
    away.count++;
    away.flip = true;
    awayTitle();
  }

  function back() {
    if (!away.count || isAway()) return;
    clearInterval(away.timer);
    away.count = 0;
    document.title = away.title;
    if (away.icon && away.iconHref) away.icon.href = away.iconHref;
  }
  document.addEventListener("visibilitychange", back);
  window.addEventListener("focus", back);

  // Ouvert mais au calme (on n'écrit pas, personne n'a parlé depuis quelques secondes) : le tchat devient
  // transparent, on ne voit plus que les lignes, posées sur la scène. Il revient au survol, en écrivant, ou
  // dès qu'arrive un message.
  const QUIET_MS = 9000;
  let quietTimer = 0;
  function wake() {
    const box = list();
    const bar = $("#mondeChatBox");
    box.classList.remove("is-quiet");
    bar?.classList.remove("is-quiet");
    clearTimeout(quietTimer);
    if (document.activeElement === $("#mondeInput")) return;
    quietTimer = setTimeout(() => {
      if (document.activeElement === $("#mondeInput")) return;
      box.classList.add("is-quiet");
      bar?.classList.add("is-quiet");
    }, QUIET_MS);
  }

  function sync() {
    wake();
    const open = visible();
    list().hidden = !open;
    $("#mondeLogOpen").setAttribute("aria-expanded", String(open));
    if (open) {
      setUnread(0);
      list().scrollTop = list().scrollHeight;
    }
  }

  // mob : il joue sur téléphone, un petit 📱 devant son pseudo (au doigt, c'est plus galère).
  function nameButton(id, name, color, onClick = () => state.onName?.(id), mob = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-line-name";
    if (mob) {
      const phone = document.createElement("span");
      phone.className = "monde-line-mob";
      phone.textContent = "📱";
      phone.title = "Joue sur téléphone";
      button.append(phone);
    }
    button.append(document.createTextNode(name));
    if (color) button.style.setProperty("--c", color);
    button.addEventListener("click", onClick);
    return button;
  }

  function lineElement(line) {
    const item = document.createElement("li");
    item.className = "monde-line";
    if (isKafApp() && line.at) {
      const time = new Date(line.at);
      if (!Number.isNaN(time.getTime())) {
        item.dataset.time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(time);
        item.title = `Envoyé à ${item.dataset.time}`;
      }
    }
    // Pour l'appli Windows : un message d'un autre joueur compte dans la pastille de la barre des tâches.
    item.dataset.kind = line.kind || "info";
    if (line.kind === "say") {
      item.dataset.author = String(line.id ?? "");
      if (Number.isFinite(Number(line.at))) item.dataset.at = String(Number(line.at));
    }
    if (line.mine) item.classList.add("is-mine");
    if (line.kind === "say") {
      item.append(nameButton(line.id, line.name, line.color, undefined, line.mob));
      const body = document.createElement("span");
      body.className = "monde-line-text";
      if (isKafApp()) {
        const mention = /(^|\s)@[\p{L}\p{N}_-]+/gu;
        let cursor = 0;
        for (const match of (line.text || "").matchAll(mention)) {
          body.append(document.createTextNode((cursor ? "" : " ") + line.text.slice(cursor, match.index) + match[1]));
          const tag = document.createElement("mark");
          tag.className = "monde-mention";
          tag.textContent = match[0].slice(match[1].length);
          body.append(tag);
          cursor = match.index + match[0].length;
        }
        body.append(document.createTextNode((cursor ? line.text.slice(cursor) : ` ${line.text || ""}`)));
      } else {
        body.textContent = ` ${line.text || ""}`;
      }
      item.append(body);
      // La réponse rapide reste une réponse publique et n'apparaît pas pendant un chuchotement.
      const whispering = Boolean($("#mondeWhisper") && !$("#mondeWhisper").hidden);
      if (isKafApp() && !line.mine && !whispering && line.name) {
        const reply = document.createElement("button");
        reply.type = "button";
        reply.className = "monde-line-reply";
        reply.textContent = "Répondre";
        reply.setAttribute("aria-label", `Répondre publiquement à ${line.name}`);
        reply.addEventListener("click", () => {
          const input = $("#mondeInput");
          const draft = input.value;
          const prefix = `@${line.name}`;
          input.value = `${prefix}${draft ? ` ${draft}` : " "}`;
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        item.append(reply);
      }
      return item;
    }
    // Chuchotement : reçu (« Bobette te chuchote ») ou envoyé (« À Bobette »). Le pseudo sert à répondre.
    if (line.kind === "wsp") {
      item.classList.add("is-whisper");
      const name = nameButton(line.id, line.name, line.color, () => state.onWhisper?.({ id: line.id, name: line.name }));
      name.title = `Chuchoter à ${line.name}`;
      const icon = document.createElement("span");
      icon.className = "monde-line-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "🤫";
      if (line.mine) item.append(icon, document.createTextNode("À "), name, document.createTextNode(` : ${line.text}`));
      else item.append(icon, name, document.createTextNode(` te chuchote : ${line.text}`));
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
    for (const part of line.parts) {
      if (typeof part === "string") text.append(document.createTextNode(part));
      // Un petit bouton dans la ligne (accepter une demande d'ami…).
      else if (part.action) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "monde-line-action";
        button.textContent = part.action;
        button.addEventListener("click", () => { if (part.onClick() !== false) button.disabled = true; });
        text.append(" ", button);
      } else text.append(nameButton(part.id, part.name, part.color, undefined, part.mob));
    }
    item.append(text);
    return item;
  }

  const hidden = (line) => (line.kind === "say" || line.kind === "wsp") && !line.mine && state.muted.has(line.id);

  function appendLine(box, line) {
    const item = lineElement(line);
    const previous = box.lastElementChild;
    const gap = Number(item.dataset.at) - Number(previous?.dataset.at);
    if (isKafApp() && line.kind === "say" && previous?.dataset.kind === "say" &&
        item.dataset.author === previous.dataset.author && gap >= 0 && gap <= 45_000) {
      item.classList.add("is-stacked");
      previous.classList.add("has-stacked");
    }
    box.append(item);
  }

  function render() {
    const box = list();
    box.replaceChildren();
    for (const line of state.lines) if (!hidden(line)) appendLine(box, line);
    box.scrollTop = box.scrollHeight;
  }

  function add(line) {
    if (isKafApp() && !line.at) line.at = Date.now();
    state.lines.push(line);
    if (state.lines.length > MAX) state.lines.splice(0, state.lines.length - MAX);
    if (hidden(line)) return;
    const box = list();
    // Collé en bas : on suit ; remonté pour relire : on ne bouge pas.
    const follow = box.hidden || box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    appendLine(box, line);
    while (box.children.length > MAX) box.firstChild.remove();
    if (follow) box.scrollTop = box.scrollHeight;
    if (line.kind === "say" || line.kind === "wsp" || line.loud) wake();
    const notable = (line.kind === "say" || line.kind === "wsp" || line.loud) && !line.mine;
    if (notable && !visible()) setUnread(state.unread + 1);
    if (notable && isAway()) missed();
  }

  window.WorldChat = {
    // Le titre de la page (le nom du lieu) : mis de côté pendant qu'un message manqué clignote.
    setTitle(title) { if (away.count) away.title = title; else document.title = title; },
    build({ onName, onWhisper }) {
      loadDiscussionStyle();
      state.onName = onName;
      state.onWhisper = onWhisper;
      const button = $("#mondeLogOpen");
      const input = $("#mondeInput");
      // Garde le focus dans le champ quand on clique le bouton pendant qu'on écrit.
      button.addEventListener("pointerdown", (event) => event.preventDefault());
      button.addEventListener("click", () => { state.pinned = !state.pinned; sync(); });
      input.addEventListener("focus", sync);
      input.addEventListener("blur", sync);
      input.addEventListener("input", wake);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && state.pinned) { state.pinned = false; sync(); }
      });
      sync();
    },
    // En arrivant dans un lieu : les dernières bulles gardées par le serveur. Les chuchotements
    // suivent d'un lieu à l'autre (le serveur ne les garde pas).
    reset(lines = [], colorOf = () => "") {
      const whispers = state.lines.filter((line) => line.kind === "wsp").slice(-10);
      state.lines = [...lines.map((line) => ({ kind: "say", ...line, color: colorOf(line.id) })), ...whispers];
      setUnread(0);
      render();
    },
    // Un chuchotement, reçu ou envoyé (mine : « À … »).
    whisper(line, { color = "", mine = false } = {}) { add({ kind: "wsp", ...line, color, mine }); },
    // Ouvert (on lit les lignes en direct) ou replié.
    isOpen: () => visible(),
    say(line, { color = "", mine = false } = {}) { add({ kind: "say", ...line, color, mine }); },
    // parts : textes, pseudos ({ id, name, color }) et boutons ({ action, onClick }) ; tone : join,
    // leave, info, friend. loud : compte comme un message pas lu.
    system(parts, { icon = "", tone = "info", loud = false } = {}) { add({ kind: "system", parts, icon, tone, loud }); },
    mute(muted) { state.muted = muted; render(); },
    isMuted: (id) => state.muted.has(id),
    // Toujours ouvert (téléphone) ou en tiroir (ordi).
    keepOpen(open) {
      if (state.always === open) return;
      state.always = open;
      sync();
    },
  };
})();
