/* Le tchat du lieu : les bulles de chacun et ce qui s'y passe (arrivées, départs, gestes, amis), et
   les chuchotements (que soi seul voit). Le fil s'ouvre en écrivant ou par le bouton ; sur téléphone
   il reste ouvert sous la scène. L'appli de bureau propose aussi un historique filtrable. Un clic
   sur un pseudo ouvre sa fiche ; sur un chuchotement, on lui répond. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const isKafApp = () => document.documentElement.classList.contains("kafapp");
  const MAX = 80;
  const state = { lines: [], muted: new Set(), unread: 0, always: false, pinned: false, onName: null, onWhisper: null };
  const exchanges = { panel: null, mode: "preview", scope: "place", correspondent: "", whispers: [], favorites: [], waiting: 0, position: null };
  const formatTime = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
  const normalize = (value) => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");
  const escapePattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const whispering = () => $("#mondeWhisper")?.hidden === false;
  const archiveOpen = () => exchanges.panel?.hidden === false;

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
  const typing = () => document.activeElement === $("#mondeInput");
  const previewOpen = () => state.always || (exchanges.panel
    ? exchanges.mode === "open" || (exchanges.mode === "preview" && typing())
    : state.pinned || typing());
  const visible = () => archiveOpen() || previewOpen();

  function mentionPattern() {
    const mine = window.WorldPoses?.myName?.().trim();
    const names = new Set([mine, ...state.lines.filter((line) => line.kind === "say" && !hidden(line)).map((line) => line.name)]);
    const aliases = [...names].filter((name) => typeof name === "string" && name).sort((a, b) => b.length - a.length).map(escapePattern);
    return new RegExp(`(^|[^\\p{L}\\p{N}_@-])@(${[...aliases, "[\\p{L}\\p{N}_-]+"].join("|")})(?=$|[^\\p{L}\\p{N}_-])`, "giu");
  }

  function compose(text, { prefix = false } = {}) {
    const input = $("#mondeInput");
    const start = prefix ? 0 : (input.selectionStart ?? input.value.length);
    const end = prefix ? 0 : (input.selectionEnd ?? start);
    const before = input.value.slice(0, start);
    const after = input.value.slice(end);
    const leftSpace = before && !/\s$/.test(before) ? " " : "";
    const room = input.maxLength - before.length - after.length - leftSpace.length - text.length;
    const rightSpace = (after ? !/^\s/.test(after) : room > 0) ? " " : "";
    const insert = leftSpace + text + rightSpace;
    if (before.length + insert.length + after.length > input.maxLength) return false;
    input.setRangeText(insert, start, end, "end");
    input.focus();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }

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
    const archive = archiveOpen();
    const preview = previewOpen();
    const box = list();
    const wasHidden = box.hidden;
    box.hidden = archive || !preview;
    $("#mondeLogOpen").setAttribute("aria-expanded", String(exchanges.panel ? archive : preview));
    if (preview || archive) {
      setUnread(0);
      if (!archive && (wasHidden || !exchanges.panel)) box.scrollTop = box.scrollHeight;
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

  const handledActions = new WeakSet();
  function lineElement(line, mentions) {
    const item = document.createElement("li");
    item.className = "monde-line";
    if (isKafApp() && line.at) {
      const time = new Date(line.at);
      if (!Number.isNaN(time.getTime())) {
        item.dataset.time = formatTime.format(time);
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
        const text = line.text || "";
        const myName = normalize(window.WorldPoses?.myName?.().trim());
        let cursor = 0;
        body.append(" ");
        for (const match of text.matchAll(mentions)) {
          body.append(text.slice(cursor, match.index) + match[1]);
          const tag = document.createElement("mark");
          tag.className = "monde-mention";
          tag.textContent = `@${match[2]}`;
          if (myName && normalize(match[2]) === myName) tag.classList.add("is-self");
          body.append(tag);
          cursor = match.index + match[0].length;
        }
        body.append(text.slice(cursor));
      } else {
        body.textContent = ` ${line.text || ""}`;
      }
      item.append(body);
      // La réponse rapide reste une réponse publique et n'apparaît pas pendant un chuchotement.
      if (isKafApp() && !line.mine && line.name) {
        const reply = document.createElement("button");
        reply.type = "button";
        reply.className = "monde-line-reply";
        reply.textContent = "Répondre";
        reply.setAttribute("aria-label", `Répondre publiquement à ${line.name}`);
        reply.addEventListener("click", () => {
          const prefix = `@${line.name}`;
          if (whispering()) return;
          if (normalize($("#mondeInput").value).startsWith(`${normalize(prefix)} `)) $("#mondeInput").focus();
          else if (!compose(prefix, { prefix: true }) && archiveOpen()) exchanges.status.textContent = "Le brouillon est trop long pour y ajouter la mention.";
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
        button.disabled = isKafApp() && handledActions.has(part);
        button.addEventListener("click", () => {
          if ((isKafApp() && handledActions.has(part)) || part.onClick() !== false) {
            if (isKafApp()) handledActions.add(part);
            button.disabled = true;
          }
        });
        text.append(" ", button);
      } else text.append(nameButton(part.id, part.name, part.color, undefined, part.mob));
    }
    item.append(text);
    return item;
  }

  const hidden = (line) => (line.kind === "say" || line.kind === "wsp") && !line.mine && state.muted.has(line.id);

  function appendLine(box, line, mentions) {
    const item = lineElement(line, mentions);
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
    const mentions = isKafApp() ? mentionPattern() : undefined;
    for (const line of state.lines) if (!hidden(line)) appendLine(box, line, mentions);
    box.scrollTop = box.scrollHeight;
  }

  function add(line) {
    if (isKafApp() && !line.at) line.at = Date.now();
    state.lines.push(line);
    if (state.lines.length > MAX) state.lines.splice(0, state.lines.length - MAX);
    if (exchanges.panel && line.kind === "wsp") {
      exchanges.whispers.push(line);
      if (exchanges.whispers.length > 240) exchanges.whispers.shift();
    }
    if (hidden(line)) return;
    const box = list();
    // Collé en bas : on suit ; remonté pour relire : on ne bouge pas.
    const follow = box.hidden || box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    const mentions = isKafApp() ? mentionPattern() : undefined;
    appendLine(box, line, mentions);
    while (box.children.length > MAX) box.firstChild.remove();
    if (follow) box.scrollTop = box.scrollHeight;
    if (archiveOpen()) updateArchive(line, mentions);
    if (line.kind === "say" || line.kind === "wsp" || line.loud) wake();
    const notable = (line.kind === "say" || line.kind === "wsp" || line.loud) && !line.mine;
    if (notable && !visible()) setUnread(state.unread + 1);
    if (notable && isAway()) missed();
  }

  const PREFS = "kafapp-echanges-v1";
  function loadExchanges() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS));
      if (["preview", "open", "manual"].includes(saved?.mode)) exchanges.mode = saved.mode;
      if (Array.isArray(saved?.favorites)) {
        exchanges.favorites = [...new Set(saved.favorites.filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim().slice(0, 140)))].slice(0, 18);
      }
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
        exchanges.position = { x: Math.max(0, Math.min(1, saved.x)), y: Math.max(0, Math.min(1, saved.y)) };
      }
    } catch { /* Les réglages restent modifiables pendant la partie. */ }
  }

  function saveExchanges() {
    try { localStorage.setItem(PREFS, JSON.stringify({ mode: exchanges.mode, favorites: exchanges.favorites, ...(exchanges.position || {}) })); } catch {}
  }

  function applyArchivePosition() {
    const panel = exchanges.panel, position = exchanges.position;
    if (!panel || !position || panel.hidden) return;
    const parent = panel.offsetParent;
    if (!parent) return;
    const maxX = Math.max(0, parent.clientWidth - panel.offsetWidth);
    const maxY = Math.max(0, parent.clientHeight - panel.offsetHeight);
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.left = `${Math.round(position.x * maxX)}px`;
    panel.style.top = `${Math.round(position.y * maxY)}px`;
  }

  function moveArchive(dx, dy, persist = true) {
    const panel = exchanges.panel;
    if (!panel || panel.hidden || !panel.offsetParent) return;
    const parent = panel.offsetParent;
    const parentRect = parent.getBoundingClientRect(), panelRect = panel.getBoundingClientRect();
    const maxX = Math.max(0, parent.clientWidth - panel.offsetWidth);
    const maxY = Math.max(0, parent.clientHeight - panel.offsetHeight);
    const x = Math.max(0, Math.min(maxX, panelRect.left - parentRect.left + dx));
    const y = Math.max(0, Math.min(maxY, panelRect.top - parentRect.top + dy));
    exchanges.position = { x: maxX ? x / maxX : 0, y: maxY ? y / maxY : 0 };
    applyArchivePosition();
    if (persist) saveExchanges();
  }

  function enableArchiveMove(handle) {
    let drag = null;
    handle.tabIndex = 0;
    handle.title = "Déplacer l’historique ; les flèches du clavier le déplacent aussi";
    handle.setAttribute("role", "group");
    handle.setAttribute("aria-label", "Déplacer l’historique du tchat");
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button,select,input")) return;
      const box = exchanges.panel.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: box.left, top: box.top };
      handle.classList.add("is-moving");
      handle.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const box = exchanges.panel.getBoundingClientRect();
      moveArchive(drag.left + event.clientX - drag.x - box.left, drag.top + event.clientY - drag.y - box.top, false);
    });
    const stop = (event) => {
      if (!drag) return;
      drag = null;
      handle.classList.remove("is-moving");
      saveExchanges();
    };
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
    handle.addEventListener("keydown", (event) => {
      const moves = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
      const delta = moves[event.key];
      if (!delta) return;
      event.preventDefault();
      moveArchive(...delta);
    });
    window.addEventListener("resize", applyArchivePosition);
  }

  function setMode(mode) {
    exchanges.mode = mode;
    document.documentElement.dataset.echanges = mode;
    saveExchanges();
    sync();
  }

  function findable(line) {
    if (line.kind === "system") return line.parts.map((part) => typeof part === "string" ? part : part.name || part.action || "").join(" ");
    return `${line.name || ""} ${line.text || ""}`;
  }

  function matchesArchive(line, mentions, query, me) {
    if (hidden(line)) return false;
    const { scope, correspondent } = exchanges;
    if (scope === "private") {
      if (line.kind !== "wsp" || (correspondent && String(line.id) !== correspondent)) return false;
    } else {
      if (line.kind === "wsp") return false;
      if (scope === "mentions" && (!me || line.kind !== "say" || line.mine ||
          ![...(line.text || "").matchAll(mentions)].some((match) => normalize(match[2]) === me))) return false;
    }
    return !query || normalize(findable(line)).includes(query);
  }

  function resultLines(mentions) {
    const source = exchanges.scope === "private" ? exchanges.whispers : state.lines;
    const query = normalize(exchanges.search.value.trim());
    const me = normalize(window.WorldPoses?.myName?.().trim());
    return source.filter((line) => matchesArchive(line, mentions, query, me));
  }

  function syncCorrespondents() {
    const people = new Map();
    for (const line of exchanges.whispers) if (!hidden(line)) people.set(String(line.id), line.name);
    if (exchanges.correspondent && !people.has(exchanges.correspondent)) exchanges.correspondent = "";
    const sorted = [...people].sort((a, b) => a[1].localeCompare(b[1], "fr"));
    const fingerprint = JSON.stringify(sorted);
    if (exchanges.people === fingerprint) return;
    exchanges.people = fingerprint;
    const options = sorted.map(([id, name]) => new Option(name, id));
    exchanges.correspondents.replaceChildren(new Option("Tous les correspondants", ""), ...options);
    exchanges.correspondents.value = exchanges.correspondent;
  }

  function resultNote(count) {
    exchanges.status.textContent = count ? `${count} message${count > 1 ? "s" : ""}` : ({
      place: "Personne n’a encore parlé ici.",
      private: "Aucun chuchotement avec ce correspondant.",
      mentions: "Tu n’as pas encore été mentionné dans ce lieu.",
    })[exchanges.scope];
    if (!count && exchanges.search.value.trim()) exchanges.status.textContent = "Aucun message ne correspond à la recherche.";
    exchanges.waiting = 0;
    exchanges.newLines.hidden = true;
  }

  function renderArchive(mentions = mentionPattern()) {
    if (exchanges.scope === "favorites") return;
    syncCorrespondents();
    const results = resultLines(mentions);
    exchanges.results.replaceChildren();
    for (const line of results) appendLine(exchanges.results, line, mentions);
    exchanges.shown = results;
    resultNote(results.length);
    exchanges.results.scrollTop = exchanges.results.scrollHeight;
  }

  function updateArchive(line, mentions) {
    if (exchanges.scope === "favorites") return;
    if (line.kind === "wsp") syncCorrespondents();
    const { results, shown } = exchanges;
    const lines = resultLines(mentions);
    if (!lines.includes(line)) return;
    const following = !results.contains(document.activeElement) && results.scrollHeight - results.scrollTop - results.clientHeight < 38;
    if (!following) {
      const count = ++exchanges.waiting;
      exchanges.newLines.textContent = `${count} nouveau${count > 1 ? "x messages" : " message"} ↓`;
      exchanges.newLines.hidden = false;
      return;
    }
    if (lines.at(-1) === line && lines.at(-2) === shown.at(-1)) {
      appendLine(results, line, mentions);
      while (results.children.length > lines.length) results.firstElementChild.remove();
      results.firstElementChild?.classList.remove("is-stacked");
      exchanges.shown = lines;
      resultNote(lines.length);
      results.scrollTop = results.scrollHeight;
    } else renderArchive(mentions);
  }

  function renderFavorites() {
    const { favorites, favoriteList } = exchanges;
    favoriteList.replaceChildren();
    for (const [index, phrase] of favorites.entries()) {
      const row = document.createElement("li");
      const insert = document.createElement("button");
      insert.type = "button";
      insert.textContent = phrase;
      insert.title = "Insérer dans le brouillon";
      insert.addEventListener("click", () => {
        if (!compose(phrase)) exchanges.favoriteStatus.textContent = "Le brouillon est trop long pour y ajouter cette expression.";
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Retirer « ${phrase} » des favoris`);
      remove.addEventListener("click", () => {
        favorites.splice(index, 1);
        saveExchanges();
        renderFavorites();
        const next = favoriteList.children[Math.min(index, favorites.length - 1)];
        (next?.lastElementChild || exchanges.favoriteInput).focus();
      });
      row.append(insert, remove);
      favoriteList.append(row);
    }
    exchanges.favoriteStatus.textContent = favorites.length ? "" : "Tes expressions enregistrées s’affichent ici.";
  }

  function addFavorite() {
    const favorite = exchanges.favoriteInput.value.trim();
    if (!favorite) {
      exchanges.favoriteStatus.textContent = "Écris une expression à enregistrer.";
      exchanges.favoriteInput.focus();
      return;
    }
    if (exchanges.favorites.includes(favorite)) {
      exchanges.favoriteStatus.textContent = "Cette expression est déjà dans tes favoris.";
      return;
    }
    if (exchanges.favorites.length >= 18) {
      exchanges.favoriteStatus.textContent = "Tu peux garder jusqu’à 18 expressions. Retire-en une pour en ajouter une autre.";
      return;
    }
    exchanges.favorites.unshift(favorite);
    exchanges.favoriteInput.value = "";
    saveExchanges();
    renderFavorites();
    exchanges.favoriteStatus.textContent = "Expression ajoutée aux favoris.";
    exchanges.favoriteInput.focus();
  }

  function chooseScope(scope) {
    exchanges.scope = scope;
    for (const control of exchanges.panel.querySelectorAll("[data-scope]")) {
      control.setAttribute("aria-pressed", String(control.dataset.scope === scope));
    }
    exchanges.correspondents.hidden = scope !== "private";
    exchanges.messages.hidden = scope === "favorites";
    exchanges.expressions.hidden = scope !== "favorites";
    if (scope === "favorites") renderFavorites();
    else renderArchive();
  }

  function showExchanges(open) {
    const { panel } = exchanges;
    const restore = !open && panel.contains(document.activeElement);
    panel.hidden = !open;
    document.documentElement.classList.toggle("echanges-ouvert", open);
    if (open) {
      chooseScope(exchanges.scope);
      requestAnimationFrame(applyArchivePosition);
    }
    if (restore) $("#mondeLogOpen").focus();
    sync();
  }

  function buildExchanges(button) {
    loadExchanges();
    document.documentElement.dataset.echanges = exchanges.mode;
    const panel = document.createElement("section");
    panel.id = "kafEchanges";
    panel.className = "kaf-echanges";
    panel.setAttribute("aria-labelledby", "kafEchangesTitre");
    panel.hidden = true;
    panel.innerHTML = `
      <header class="echanges-entete">
        <h2 id="kafEchangesTitre">Tchat <span class="echanges-deplacer" aria-hidden="true">⠿</span></h2>
        <select class="echanges-visibilite" aria-label="Visibilité du tchat" title="Visibilité du tchat">
          <option value="preview">Aperçu discret</option>
          <option value="open">Fil toujours visible</option>
          <option value="manual">Fil sur demande</option>
        </select>
        <button type="button" class="echanges-close" aria-label="Fermer le tchat">×</button>
      </header>
      <div class="echanges-onglets" role="group" aria-label="Contenu du tchat">
        <button type="button" data-scope="place">Le lieu</button>
        <button type="button" data-scope="private">Chuchotements</button>
        <button type="button" data-scope="mentions">Mentions</button>
        <button type="button" data-scope="favorites">Expressions ★</button>
      </div>
      <div class="echanges-messages">
        <div class="echanges-filtres">
          <input class="echanges-recherche" type="search" placeholder="Rechercher un message, un pseudo…" aria-label="Rechercher dans les messages" autocomplete="off">
          <select class="echanges-correspondants" aria-label="Correspondant" hidden></select>
        </div>
        <ol class="echanges-resultats" aria-label="Messages" tabindex="0"></ol>
        <footer class="echanges-pied">
          <p class="echanges-etat" role="status"></p>
          <button type="button" class="echanges-nouveaux" hidden></button>
        </footer>
      </div>
      <div class="echanges-expressions" hidden>
        <div class="echanges-filtres">
          <input class="echanges-phrase" maxlength="140" placeholder="Ajouter une expression favorite…" aria-label="Nouvelle expression favorite" autocomplete="off">
          <button type="button" class="echanges-ajouter">Ajouter</button>
        </div>
        <ul class="echanges-favoris" aria-label="Expressions favorites"></ul>
        <p class="echanges-expression-etat" role="status"></p>
      </div>`;
    list().after(panel);
    enableArchiveMove(panel.querySelector("#kafEchangesTitre"));
    button.setAttribute("aria-controls", panel.id);
    const pick = (suffix) => panel.querySelector(`.echanges-${suffix}`);
    Object.assign(exchanges, {
      panel, messages: pick("messages"), expressions: pick("expressions"), visibility: pick("visibilite"),
      correspondents: pick("correspondants"), search: pick("recherche"), results: pick("resultats"),
      status: pick("etat"), newLines: pick("nouveaux"), favoriteInput: pick("phrase"),
      favoriteList: pick("favoris"), favoriteStatus: pick("expression-etat"),
      whispers: state.lines.filter((line) => line.kind === "wsp"),
    });
    exchanges.visibility.value = exchanges.mode;
    exchanges.visibility.addEventListener("change", () => setMode(exchanges.visibility.value));
    exchanges.correspondents.addEventListener("change", () => {
      exchanges.correspondent = exchanges.correspondents.value;
      renderArchive();
    });
    exchanges.search.addEventListener("input", () => renderArchive());
    exchanges.newLines.addEventListener("click", () => {
      renderArchive();
      exchanges.results.focus({ preventScroll: true });
    });
    pick("close").addEventListener("click", () => showExchanges(false));
    pick("ajouter").addEventListener("click", addFavorite);
    for (const control of panel.querySelectorAll("[data-scope]")) {
      control.addEventListener("click", () => chooseScope(control.dataset.scope));
    }
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        showExchanges(false);
      } else if (event.key === "Enter" && event.target === exchanges.favoriteInput) {
        event.preventDefault();
        addFavorite();
      }
      event.stopPropagation();
    });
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
      if (isKafApp()) {
        buildExchanges(button);
        button.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") event.stopPropagation();
        });
      }
      // Garde le focus dans le champ quand on clique le bouton pendant qu'on écrit.
      button.addEventListener("pointerdown", (event) => event.preventDefault());
      button.addEventListener("click", (event) => {
        if (exchanges.panel) {
          showExchanges(!archiveOpen());
          if (archiveOpen() && event.detail === 0) {
            (exchanges.scope === "favorites" ? exchanges.favoriteInput : exchanges.search).focus();
          }
        } else { state.pinned = !state.pinned; sync(); }
      });
      input.addEventListener("focus", sync);
      input.addEventListener("blur", sync);
      input.addEventListener("input", wake);
      document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        if (archiveOpen()) showExchanges(false);
        else if (state.pinned) { state.pinned = false; sync(); }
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
      if (archiveOpen() && exchanges.scope !== "private") renderArchive();
    },
    // Un chuchotement, reçu ou envoyé (mine : « À … »).
    whisper(line, { color = "", mine = false } = {}) { add({ kind: "wsp", ...line, color, mine }); },
    // Ouvert (on lit les lignes en direct) ou replié.
    isOpen: () => visible(),
    say(line, { color = "", mine = false } = {}) { add({ kind: "say", ...line, color, mine }); },
    // parts : textes, pseudos ({ id, name, color }) et boutons ({ action, onClick }) ; tone : join,
    // leave, info, friend. loud : compte comme un message pas lu.
    system(parts, { icon = "", tone = "info", loud = false } = {}) { add({ kind: "system", parts, icon, tone, loud }); },
    mute(muted) {
      state.muted = muted;
      render();
      if (archiveOpen()) renderArchive();
    },
    isMuted: (id) => state.muted.has(id),
    // Toujours ouvert (téléphone) ou en tiroir (ordi).
    keepOpen(open) {
      if (state.always === open) return;
      state.always = open;
      sync();
    },
  };
})();
