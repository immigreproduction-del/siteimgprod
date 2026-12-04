/* La régie du studio Immigré (V2) : ↓ devant la console ouvre ce panneau, qui pilote le grand écran pour tout le
   studio. En haut, ce qui passe (vignette, titre, chaîne, qui l'a lancée) et les commandes (début, −10 s, pause,
   +10 s, suivante, tout couper). Dessous, trois onglets :
   - File : ce qui passera ensuite ; on peut remonter une vidéo ou la retirer. Avec la lecture auto, la vidéo
     qui viendra toute seule après la dernière est montrée en bas.
   - Rechercher : on tape ce qu'on veut (ou on colle un lien), les résultats arrivent avec leur durée et leur chaîne ;
     « Ajouter » (à la fin de la file), « Ensuite » (juste après celle qui passe) ou ▶ (tout de suite).
   - Suggestions : les vidéos qui vont avec celle qui passe (sinon, ce qui est déjà passé au studio).
   La lecture auto est partagée par tout le studio : quand la file est vide, une vidéo qui va avec la dernière passe.
   La file elle-même vit dans la carte (maps/studio.js), partagée par le lieu ; la recherche et les suggestions
   viennent de /api/youtube (functions/api/youtube.js), les titres des liens collés de noembed.com.
   Les touches du jeu ne passent pas par le panneau : on y tape sans faire marcher son perso. */
(() => {
  "use strict";

  const ID = /^[\w-]{11}$/;
  let panel = null;
  let options = null;
  let timer = 0;
  let tab = "file";

  // L'identifiant de la vidéo dans ce qu'on a collé : youtu.be/…, youtube.com/watch?v=…, /shorts/…,
  // /embed/…, /live/…, music.youtube.com, ou l'identifiant tout seul.
  function videoId(text) {
    const value = String(text || "").trim();
    if (ID.test(value)) return value;
    if (!/[./]/.test(value)) return null;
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

  // ---------------------------------------------------------------- ce qu'on sait des vidéos
  // id → { title, channel, len, views, live } : rempli par la recherche et les suggestions, sinon par noembed.
  const meta = new Map();
  const learn = (list) => { for (const item of list || []) if (item?.id && !meta.get(item.id)?.title) meta.set(item.id, item); };
  const asked = new Set();
  function infoOf(id) {
    if (!meta.has(id) && !asked.has(id)) {
      asked.add(id);
      fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${id}`)
        .then((response) => response.json())
        .then((data) => {
          if (typeof data?.title !== "string" || meta.get(id)?.title) return;
          meta.set(id, { id, title: data.title.slice(0, 140), channel: String(data.author_name || "").slice(0, 60), len: "", views: "", live: false });
          render(true);
        })
        .catch(() => {});
    }
    return meta.get(id) || null;
  }
  const api = (query) => fetch(`/api/youtube?${query}`).then((response) => response.json()).then((data) => (Array.isArray(data?.items) ? data.items : []));

  // Les vidéos qui vont avec une autre : demandées une fois (null tant qu'elles ne sont pas là). La lecture auto s'en sert.
  const relatedCache = new Map();
  function related(id) {
    if (!ID.test(String(id || ""))) return [];
    if (relatedCache.has(id)) return relatedCache.get(id);
    relatedCache.set(id, null);
    api(`related=${id}`)
      .then((list) => { learn(list); relatedCache.set(id, list); render(true); })
      .catch(() => relatedCache.set(id, []));
    return null;
  }

  // Ce qui est déjà passé au studio (sur cet appareil) : les suggestions quand l'écran est éteint.
  const SEEN_KEY = "monde-regie-vues";
  let seen = [];
  try { seen = (JSON.parse(localStorage.getItem(SEEN_KEY) || "[]") || []).filter((item) => ID.test(item?.id)).slice(0, 30); } catch {}
  function remember(id) {
    const info = meta.get(id);
    if (!info?.title || seen[0]?.id === id) return;
    seen = [info, ...seen.filter((item) => item.id !== id)].slice(0, 30);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch {}
  }

  // ---------------------------------------------------------------- petits outils
  const make = (tag, className = "", text = "") => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const clock = (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    return h ? `${h}:${String(mm).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${mm}:${String(s % 60).padStart(2, "0")}`;
  };
  const thumb = (id, size = "mqdefault") => `https://i.ytimg.com/vi/${id}/${size}.jpg`;
  function note(text, error = false) {
    const line = panel.querySelector(".monde-bar-note");
    line.textContent = text;
    line.dataset.error = String(error);
    clearTimeout(note.timer);
    if (text) note.timer = setTimeout(() => { if (line.textContent === text) line.textContent = ""; }, 5000);
  }
  const call = (fn, ...args) => (typeof fn === "function" ? fn(...args) : "Mets à jour le jeu (F5) pour ça.");

  // ---------------------------------------------------------------- ce qui passe
  let dragging = false;
  function renderNow() {
    const id = options.current?.() || "";
    const by = options.by() || "";
    const info = id ? infoOf(id) : null;
    const title = info?.title || options.title() || (by ? "…" : "");
    if (id && info?.title) remember(id);
    const now = panel.querySelector(".rg-now");
    now.classList.toggle("is-off", !by);
    const img = now.querySelector(".rg-now-img");
    if (id && img.dataset.id !== id) { img.dataset.id = id; img.src = thumb(id, "hqdefault"); }
    img.hidden = !id;
    now.querySelector(".rg-now-title").textContent = by ? title || "Vidéo YouTube" : "L'écran est éteint";
    now.querySelector(".rg-now-meta").textContent = by
      ? [info?.channel, by === "Lecture auto" ? "lecture auto" : `lancée par ${by}`].filter(Boolean).join(" · ")
      : "Cherche une vidéo ou colle un lien : tout le studio la verra en même temps.";

    const pos = options.position?.();
    const seek = panel.querySelector(".rg-seek");
    seek.hidden = !pos;
    panel.querySelector(".rg-keys").hidden = !by;
    if (pos) {
      const bar = panel.querySelector(".rg-bar");
      const live = !pos.dur && info?.live;
      bar.disabled = !pos.dur;
      bar.max = String(Math.max(1, Math.floor(pos.dur)));
      if (!dragging) bar.value = String(Math.min(Math.floor(pos.at), Number(bar.max)));
      bar.style.setProperty("--fill", `${pos.dur ? (Number(bar.value) / Number(bar.max)) * 100 : 0}%`);
      panel.querySelector(".rg-time").textContent = live ? "EN DIRECT" : pos.dur ? `${clock(Number(bar.value))} / ${clock(pos.dur)}` : clock(pos.at);
      const play = panel.querySelector(".rg-play");
      play.textContent = pos.paused ? "▶" : "❚❚";
      play.setAttribute("aria-label", pos.paused ? "Reprendre la lecture" : "Mettre en pause");
    }
    const auto = Boolean(options.auto?.());
    const box = panel.querySelector(".rg-auto input");
    box.checked = auto;
    panel.querySelector(".rg-auto").hidden = typeof options.setAuto !== "function";
    const queue = options.queue() || [];
    panel.querySelector('[data-tab="file"] span').textContent = queue.length ? String(queue.length) : "";
  }
  function jump(to) {
    const error = call(options.seek, Math.max(0, to));
    if (error) note(error, true);
    setTimeout(render, 600);
  }

  // ---------------------------------------------------------------- les listes
  // Une ligne : vignette (avec sa durée), titre, chaîne ; puis les boutons.
  function row(item, buttons, extra = "") {
    const li = make("li", `rg-item ${extra}`.trim());
    const pic = make("span", "rg-pic");
    const img = make("img");
    img.src = thumb(item.id);
    img.alt = "";
    img.loading = "lazy";
    pic.append(img);
    if (item.live) pic.append(make("em", "rg-len is-live", "DIRECT"));
    else if (item.len) pic.append(make("em", "rg-len", item.len));
    const text = make("span", "rg-text");
    text.append(make("strong", "", item.title || "Vidéo YouTube"));
    const sub = [item.channel, item.views, item.by].filter(Boolean).join(" · ");
    if (sub) text.append(make("small", "", sub));
    const tools = make("span", "rg-tools");
    for (const [label, aria, run, kind] of buttons) {
      const button = make("button", `rg-btn ${kind || ""}`.trim(), label);
      button.type = "button";
      button.title = aria;
      button.setAttribute("aria-label", aria);
      button.addEventListener("click", (event) => { event.stopPropagation(); run(); });
      tools.append(button);
    }
    li.append(pic, text, tools);
    return li;
  }
  function put(item, where) {
    learn([item]);
    const playing = Boolean(options.by());
    const error = call(options.add, item.id, where);
    if (error) return note(error, true);
    note(!playing || where === "now" ? `▶ « ${short(item.title)} » passe tout de suite.` : where === "next" ? `« ${short(item.title)} » passera juste après.` : `« ${short(item.title)} » ajoutée à la file.`);
    setTimeout(() => render(true), 500);
  }
  const short = (text) => { const t = String(text || "ta vidéo"); return t.length > 42 ? `${t.slice(0, 40)}…` : t; };
  const pickButtons = (item) => {
    const playing = Boolean(options.by());
    if (!playing) return [["▶ Lancer", "La lancer pour tout le studio", () => put(item, "end"), "is-main"]];
    return [
      ["+ File", "Ajouter à la fin de la file", () => put(item, "end"), "is-main"],
      ["Ensuite", "La passer juste après celle-ci", () => put(item, "next")],
      ["▶", "La passer tout de suite", () => put(item, "now")],
    ];
  };
  function empty(list, text) {
    list.replaceChildren(make("li", "rg-empty", text));
  }

  // File : ce qui passera, puis ce que la lecture auto mettra.
  function renderFile() {
    const list = panel.querySelector('[data-pane="file"] .rg-list');
    const queue = options.queue() || [];
    const rows = queue.map((video, i) => {
      const info = infoOf(video.id) || {};
      const buttons = [];
      if (typeof options.up === "function" && i > 0) buttons.push(["↑", "La remonter d'un cran", () => { const e = options.up(i); if (e) note(e, true); setTimeout(() => render(true), 500); }]);
      if (typeof options.drop === "function") buttons.push(["✕", "La retirer de la file", () => { const e = options.drop(i); if (e) note(e, true); else note("Retirée de la file."); setTimeout(() => render(true), 500); }]);
      return row({ ...info, id: video.id, by: `${i + 1}. ${video.name === "Lecture auto" ? "lecture auto" : `mise par ${video.name || "quelqu'un"}`}` }, buttons);
    });
    const next = options.upNext?.();
    if (next) { learn([next]); rows.push(row({ ...next, by: "lecture auto, ensuite" }, [], "is-ghost")); }
    if (rows.length) list.replaceChildren(...rows);
    else empty(list, options.by() ? (options.auto?.() ? "La file est vide : la lecture auto choisira la suite." : "La file est vide. Ajoute des vidéos depuis Rechercher ou Suggestions.") : "Rien en file pour l'instant.");
  }

  // Rechercher : le texte tapé (ou un lien collé).
  let results = [];
  let searched = "";
  let searching = 0;
  function search(text) {
    const value = String(text || "").trim();
    if (!value) { results = []; searched = ""; render(true); return; }
    const id = videoId(value);
    if (id) {
      // Un lien : une seule réponse, la vidéo elle-même.
      searched = value;
      results = [{ id, ...(infoOf(id) || {}), title: infoOf(id)?.title || "La vidéo de ton lien" }];
      render(true);
      return;
    }
    if (value === searched) return;
    searched = value;
    const ticket = ++searching;
    panel.querySelector('[data-pane="search"]').classList.add("is-loading");
    api(`q=${encodeURIComponent(value)}`)
      .then((list) => { if (ticket !== searching) return; learn(list); results = list; render(true); })
      .catch(() => { if (ticket === searching) { results = []; note("La recherche ne répond pas. Colle un lien à la place.", true); render(true); } })
      .finally(() => { if (ticket === searching) panel.querySelector('[data-pane="search"]').classList.remove("is-loading"); });
  }
  function renderSearch() {
    const list = panel.querySelector('[data-pane="search"] .rg-list');
    if (!searched) return empty(list, "Tape un artiste, un titre, une ambiance… ou colle un lien YouTube.");
    if (!results.length) return empty(list, panel.querySelector('[data-pane="search"]').classList.contains("is-loading") ? "Recherche…" : "Rien trouvé.");
    const live = videoId(searched);
    list.replaceChildren(...results.map((item) => row(live ? { ...item, ...(infoOf(item.id) || {}) } : item, pickButtons(item))));
  }

  // Suggestions : ce qui va avec la vidéo qui passe ; écran éteint : ce qui est déjà passé.
  function renderSuggest() {
    const pane = panel.querySelector('[data-pane="suggest"]');
    const list = pane.querySelector(".rg-list");
    const id = options.current?.() || "";
    const head = pane.querySelector(".rg-pane-head");
    if (id) {
      const info = infoOf(id);
      head.textContent = info?.title ? `Ça va avec « ${short(info.title)} »` : "Ça va avec la vidéo qui passe";
      const items = related(id);
      if (items === null) return empty(list, "Je cherche ce qui va avec…");
      const inQueue = new Set((options.queue() || []).map((video) => video.id));
      const shown = items.filter((item) => !inQueue.has(item.id));
      if (!shown.length) return empty(list, "Pas de suggestion pour celle-ci.");
      return list.replaceChildren(...shown.map((item) => row(item, pickButtons(item))));
    }
    head.textContent = seen.length ? "Déjà passées au studio" : "Pour commencer";
    if (seen.length) return list.replaceChildren(...seen.map((item) => row(item, pickButtons(item))));
    // Rien encore : quelques idées, cherchées une fois.
    const items = starter();
    if (!items) return empty(list, "Je cherche des idées…");
    list.replaceChildren(...items.map((item) => row(item, pickButtons(item))));
  }
  let starters = null;
  function starter() {
    if (starters) return starters.length ? starters : null;
    starters = [];
    api(`q=${encodeURIComponent("rap français clip officiel")}`).then((list) => { learn(list); starters = list; render(true); }).catch(() => {});
    return null;
  }

  // ---------------------------------------------------------------- dessin
  let listKey = "";
  function render(force = false) {
    if (!panel || panel.hidden || !options) return;
    renderNow();
    // Les listes : redessinées seulement quand quelque chose change (pas à chaque seconde).
    const queue = options.queue() || [];
    const id = options.current?.() || "";
    const key = [tab, id, options.by(), options.auto?.(), queue.map((v) => v.id + v.name).join(","), options.upNext?.()?.id || "",
      searched, results.length, meta.size, relatedCache.get(id)?.length ?? "-", starters?.length ?? "-"].join("|");
    if (!force && key === listKey) return;
    listKey = key;
    panel.querySelectorAll(".rg-tabs button").forEach((button) => {
      const on = button.dataset.tab === tab;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-selected", String(on));
    });
    panel.querySelectorAll(".rg-pane").forEach((pane) => { pane.hidden = pane.dataset.pane !== tab; });
    if (tab === "file") renderFile();
    else if (tab === "search") renderSearch();
    else renderSuggest();
  }
  function show(name) {
    tab = name;
    render(true);
    if (name === "search" && !matchMedia("(pointer: coarse)").matches) setTimeout(() => panel.querySelector(".rg-field").focus(), 30);
  }

  function build() {
    if (panel) return;
    panel = document.createElement("section");
    panel.className = "monde-bar monde-panel monde-regie rg";
    panel.id = "mondeRegie";
    panel.hidden = true;
    panel.setAttribute("aria-labelledby", "mondeRegieTitle");
    panel.innerHTML = `
      <header class="rg-head">
        <h2 id="mondeRegieTitle">La régie</h2>
        <label class="rg-auto" title="Quand la file est vide, une vidéo qui va avec la dernière passe toute seule (pour tout le studio)">
          <input type="checkbox" /><span class="rg-switch" aria-hidden="true"></span><span>Lecture auto</span>
        </label>
        <button class="monde-close" type="button" aria-label="Fermer">×</button>
      </header>
      <div class="rg-now">
        <span class="rg-now-pic"><img class="rg-now-img" alt="" hidden /><b class="rg-now-off" aria-hidden="true">IMMIGRÉ</b></span>
        <span class="rg-now-text"><small class="rg-now-kicker">À l'écran</small><strong class="rg-now-title"></strong><small class="rg-now-meta"></small></span>
      </div>
      <div class="rg-seek" hidden>
        <input class="rg-bar" type="range" min="0" max="1" step="1" value="0" aria-label="Position dans la vidéo" />
        <span class="rg-time" aria-live="off">0:00</span>
      </div>
      <div class="rg-keys" hidden>
        <button class="rg-start" type="button" aria-label="Revenir au début" title="Revenir au début">⏮</button>
        <button class="rg-back" type="button" aria-label="Reculer de 10 secondes" title="Reculer de 10 s">−10</button>
        <button class="rg-play" type="button" aria-label="Mettre en pause">❚❚</button>
        <button class="rg-fwd" type="button" aria-label="Avancer de 10 secondes" title="Avancer de 10 s">+10</button>
        <button class="rg-skip" type="button" aria-label="Passer à la suivante" title="Passer à la suivante">⏭</button>
        <button class="rg-stop" type="button" aria-label="Tout couper" title="Tout couper (et vider la file)">■</button>
      </div>
      <nav class="rg-tabs" role="tablist">
        <button type="button" role="tab" data-tab="file">File <span></span></button>
        <button type="button" role="tab" data-tab="search">Rechercher</button>
        <button type="button" role="tab" data-tab="suggest">Suggestions</button>
      </nav>
      <div class="rg-pane" data-pane="file"><ol class="rg-list"></ol></div>
      <div class="rg-pane" data-pane="search" hidden>
        <form class="rg-form">
          <input class="rg-field" type="search" autocomplete="off" spellcheck="false" maxlength="200" placeholder="Cherche une vidéo ou colle un lien" aria-label="Chercher une vidéo YouTube" />
          <button class="rg-go" type="submit" aria-label="Chercher">Chercher</button>
        </form>
        <ol class="rg-list"></ol>
      </div>
      <div class="rg-pane" data-pane="suggest" hidden><p class="rg-pane-head"></p><ol class="rg-list"></ol></div>
      <p class="monde-bar-note" role="status"></p>`;
    const stage = document.querySelector("#mondeStage") || document.body;
    stage.appendChild(panel);
    const $ = (selector) => panel.querySelector(selector);
    $(".monde-close").addEventListener("click", close);
    panel.querySelectorAll(".rg-tabs button").forEach((button) => button.addEventListener("click", () => show(button.dataset.tab)));
    $(".rg-auto input").addEventListener("change", (event) => {
      const on = event.target.checked;
      const error = call(options.setAuto, on);
      if (error) { note(error, true); event.target.checked = !on; return; }
      note(on ? "Lecture auto : quand la file est vide, une vidéo qui va avec passe toute seule." : "Lecture auto coupée.");
      setTimeout(() => render(true), 500);
    });
    // Chercher : en tapant (une petite pause), ou Entrée ; un lien collé + Entrée la met directement.
    const field = $(".rg-field");
    let typing = 0;
    field.addEventListener("input", () => {
      clearTimeout(typing);
      const value = field.value.trim();
      if (videoId(value)) return search(value);
      if (value.length >= 3) typing = setTimeout(() => search(value), 450);
      else if (!value) search("");
    });
    $(".rg-form").addEventListener("submit", (event) => {
      event.preventDefault();
      clearTimeout(typing);
      const value = field.value.trim();
      const id = videoId(value);
      if (id) {
        put({ id, ...(infoOf(id) || {}), title: infoOf(id)?.title || "ta vidéo" }, "end");
        field.value = "";
        search("");
        return;
      }
      if (value) { searched = ""; search(value); }
    });
    const bar = $(".rg-bar");
    $(".rg-start").addEventListener("click", () => jump(0));
    $(".rg-play").addEventListener("click", () => {
      const error = call(options.toggle);
      if (error) note(error, true);
      setTimeout(render, 600);
    });
    $(".rg-back").addEventListener("click", () => jump((options.position?.()?.at || 0) - 10));
    $(".rg-fwd").addEventListener("click", () => jump((options.position?.()?.at || 0) + 10));
    bar.addEventListener("input", () => {
      dragging = true;
      bar.style.setProperty("--fill", `${(Number(bar.value) / Number(bar.max)) * 100}%`);
      $(".rg-time").textContent = `${clock(Number(bar.value))} / ${clock(options.position?.()?.dur || 0)}`;
    });
    bar.addEventListener("change", () => {
      dragging = false;
      jump(Number(bar.value));
    });
    $(".rg-skip").addEventListener("click", () => {
      const error = call(options.skip);
      if (error) return note(error, true);
      note("On passe à la suivante.");
      setTimeout(() => render(true), 600);
    });
    $(".rg-stop").addEventListener("click", () => {
      const error = call(options.stop);
      if (error) return note(error, true);
      note("Écran éteint et file vidée pour tout le studio.");
      setTimeout(() => render(true), 600);
    });
    // Le jeu écoute le clavier sur toute la page : ce qu'on tape ici ne le regarde pas (Échap ferme).
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") close();
      event.stopPropagation();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  // config (maps/studio.js) : { title(), by(), queue() → [{ id, name }] (à suivre), position() → { at, dur, paused }
  // en secondes (ou null), current() → l'id qui passe, add(id, where: end | next | now), seek(s), toggle(), skip(),
  // stop(), drop(i), up(i), auto(), setAuto(on), upNext() → ce que la lecture auto mettra (ou null) }.
  // Chaque action rend un message d'erreur, ou rien.
  function open(config) {
    options = config;
    listKey = "";
    dragging = false;
    build();
    panel.hidden = false;
    note("");
    // Écran éteint : on arrive sur la recherche ; sinon sur la file.
    tab = options.by() ? "file" : "search";
    show(tab);
    clearInterval(timer);
    timer = setInterval(render, 1000);
  }

  function close() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    clearInterval(timer);
    if (panel.contains(document.activeElement)) document.activeElement.blur();
  }

  const isOpen = () => Boolean(panel && !panel.hidden);
  window.WorldRegie = { open, close, isOpen, videoId, related, meta: (id) => meta.get(id) || null };
})();
