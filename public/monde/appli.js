/* Kafmonde — l'interface de l'appli Windows (html.kafapp, posé dans index.html quand le jeu tourne dans l'appli).
   Le jeu reste le même ; cette couche change sa présentation et ajoute ce qu'une fenêtre à soi permet :
   - la barre du haut devient la barre de titre (on y attrape la fenêtre, Windows y garde ses trois boutons) ;
   - la scène prend toute la place, et ses marges reprennent ses couleurs, floutées (l'ambiance) ;
   - les fiches (amis, missions, sac, réglages…) s'ouvrent une à la fois sur le côté ; les grandes fenêtres
     (apparence, plan, aide, comptoir) au milieu, sur un voile qu'un clic referme ;
   - Ctrl+K : la palette, pour tout faire au clavier (lieux du menu, danses, smileys, gestes, réglages) ;
   - la roue des expressions se vise : la souris pointe une direction, le clic lance ce qui est sous la visée ;
   - le tchat replié laisse passer les dernières lignes quelques secondes au bas de la scène ;
   - un chuchotement quand l'appli est derrière : notification Windows et pastille sur l'icône de la barre des tâches.
   Sur le site (navigateur), rien de tout ça ne se charge. */
(() => {
  "use strict";

  const html = document.documentElement;
  if (!html.classList.contains("kafapp")) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const Native = window.kafmondeApp || null;
  const REDUCED_STORE = "kafapp-reduced-motion";
  const reducedQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let reducedChoice = null;
  try {
    const saved = localStorage.getItem(REDUCED_STORE);
    if (saved === "0" || saved === "1") reducedChoice = saved === "1";
  } catch {}
  const setReduced = (value) => { window.kafMotionReduced = Boolean(value); html.classList.toggle("kaf-reduced", Boolean(value)); };
  setReduced(reducedChoice ?? Boolean(reducedQuery?.matches));
  reducedQuery?.addEventListener?.("change", (event) => { if (reducedChoice === null) setReduced(event.matches); });
  const modifier = /Mac/.test(navigator.platform) ? "⌘" : "Ctrl";
  const make = (tag, className = "", text = "") => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const icon = (path, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${path}</svg>`;
  const ICONS = {
    search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    keys: '<rect x="2.5" y="6" width="19" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.5 10h1M10 10h1M13.5 10h1M17 10h.5M7.5 14h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    exit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    go: '<path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  };

  // ---------------------------------------------------------------- la fenêtre
  // Sans cadre (appli 1.1 et plus) : la place des trois boutons de Windows est gardée à droite de la barre,
  // sauf en plein écran où ils disparaissent. Sur Mac, les trois boutons ronds sont à gauche.
  const mac = /Macintosh|Mac OS X/.test(navigator.userAgent);
  html.classList.toggle("kafapp-mac", mac);
  let fullButton = null;
  const frame = { frameless: Boolean(Native?.frameless), fullscreen: false, maximized: false, focused: true };
  function applyFrame(state = {}) {
    const wake = frame.wakeCount != null && state.wakeCount != null && frame.wakeCount !== state.wakeCount;
    const density = frame.scaleFactor && state.scaleFactor && frame.scaleFactor !== state.scaleFactor;
    Object.assign(frame, state);
    html.classList.toggle("kafapp-frameless", frame.frameless);
    html.classList.toggle("kafapp-full", Boolean(frame.fullscreen || document.fullscreenElement));
    html.classList.toggle("kafapp-blur", !frame.focused);
    const room = frame.frameless && !frame.fullscreen;
    html.style.setProperty("--caption", room && !mac ? "138px" : "0px");
    html.style.setProperty("--caption-left", room && mac ? "74px" : "0px");
    syncFullButton();
    if (wake || density) window.dispatchEvent(new CustomEvent("kaf-display", { detail: { wake } }));
  }
  applyFrame();
  Native?.state?.().then((state) => state && applyFrame(state)).catch(() => {});
  Native?.onState?.((state) => applyFrame(state));
  // Au cas où un changement de la fenêtre se perdrait : on relit son état après chaque redimensionnement.
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => Native?.state?.().then((state) => state && applyFrame(state)).catch(() => {}), 250);
  });
  window.addEventListener("focus", () => applyFrame({ focused: true }));
  window.addEventListener("blur", () => applyFrame({ focused: false }));
  document.addEventListener("fullscreenchange", () => applyFrame());
  const toggleFullscreen = () => {
    if (Native?.window) return Native.window("fullscreen");
    if (document.fullscreenElement) document.exitFullscreen?.();
    else html.requestFullscreen?.().catch(() => {});
  };
  function syncFullButton() {
    if (!fullButton) return;
    const on = html.classList.contains("kafapp-full");
    fullButton.innerHTML = icon(on ? ICONS.exit : ICONS.full);
    fullButton.title = on ? "Quitter le plein écran (F11)" : "Plein écran (F11)";
    fullButton.setAttribute("aria-label", fullButton.title);
  }

  // Ce qu'app.js construit après coup (la roue, les menus) : la fonction attend qu'il soit là.
  function whenThere(selector, run) {
    const found = document.querySelector(selector);
    if (found) return run(found);
    const watch = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (!element) return;
      watch.disconnect();
      run(element);
    });
    watch.observe(document.body, { childList: true, subtree: true });
  }

  // ---------------------------------------------------------------- les fenêtres du jeu
  // Les fiches du côté : une seule à la fois. Les grandes fenêtres : au milieu, sur le voile.
  const SHEETS = ["mondeFriends", "mondeMissions", "mondeProfile", "mondeSound", "mondeBag", "mondeAppli"];
  const MODALS = ["mondeLook", "mondePlan", "mondeHelp", "mondeBar", "mondeShelf", "appKeys"];
  function closePanel(panel) {
    if (!panel || panel.hidden) return;
    if (panel.id === "mondeSound") return $("#mondeSoundOpen")?.click();
    if (panel.id === "mondeAppli") return $("#mondeAppliOpen")?.click();
    if (panel.id === "mondeHelp") return $("#mondeHelpClose")?.click();
    const close = $(":scope > .monde-close, :scope > header .monde-close", panel);
    if (close) close.click();
    else panel.hidden = true;
  }

  // ---------------------------------------------------------------- les images par seconde (30, 60, 144, l'écran)
  // Le jeu avance à pas fixes (app.js) : en dessiner moins ou plus ne change pas sa vitesse. Toutes les images de la
  // page passent par requestAnimationFrame : on le plafonne ici. Au-delà de la fréquence de l'écran, l'appli 1.2
  // lève la limite de Chromium au lancement (main.js) et c'est ce plafond qui tient le rythme.
  const Frames = (() => {
    const nativeFrame = window.requestAnimationFrame.bind(window);
    const nativeCancel = window.cancelAnimationFrame.bind(window);
    const STORE = "kafapp-hz";
    const CHOICES = ["30", "60", "144", "ecran"];
    let choice = "ecran";
    try { if (CHOICES.includes(localStorage.getItem(STORE))) choice = localStorage.getItem(STORE); } catch {}
    let interval = 0;
    let next = 0;
    let pumping = false;
    let seq = 1e9;
    const queue = new Map();
    let shown = 0;
    let since = performance.now();
    let rate = 0;
    let stamp = -1;
    const count = (now) => {
      // Plusieurs animations par image (le jeu, l'ambiance…) : une image, c'est un instant.
      if (now === stamp) return;
      stamp = now;
      shown += 1;
      if (now - since >= 1000) { rate = Math.round((shown * 1000) / (now - since)); shown = 0; since = now; }
    };
    // Le rythme réel des images (écran, ou machine si elle est plus lente) : on ne retient une image que s'il dépasse
    // le plafond. Sinon on en jetterait pour rien (les images n'arrivent pas à intervalles réguliers).
    let lastNative = 0;
    let gap = 1000 / 60;
    function pump(now) {
      pumping = false;
      if (lastNative && now > lastNative) gap += (Math.min(100, now - lastNative) - gap) * 0.08;
      lastNative = now;
      if (!queue.size) return;
      const above = 1000 / gap > (1000 / interval) * 1.08;
      if (above && now + Math.min(2, interval * 0.15) < next) { pumping = true; nativeFrame(pump); return; }
      next += interval;
      if (next < now - interval) next = now + interval;
      const list = [...queue.values()];
      queue.clear();
      count(now);
      for (const callback of list) {
        try { callback(now); } catch (error) { setTimeout(() => { throw error; }); }
      }
    }
    window.requestAnimationFrame = (callback) => {
      if (!interval) return nativeFrame((now) => { count(now); callback(now); });
      seq += 1;
      queue.set(seq, callback);
      if (!pumping) { pumping = true; nativeFrame(pump); }
      return seq;
    };
    window.cancelAnimationFrame = (id) => { if (id > 1e9) queue.delete(id); else nativeCancel(id); };
    const apply = () => {
      interval = choice === "ecran" ? 0 : 1000 / Number(choice);
      next = performance.now();
      html.dataset.hz = choice;
    };
    apply();
    // Renvoie ce que l'appli répond : { restart } quand il faut la relancer pour dépasser l'écran.
    const set = async (value) => {
      if (!CHOICES.includes(value)) return null;
      choice = value;
      try { localStorage.setItem(STORE, value); } catch {}
      apply();
      try { return (await Native?.frameRate?.(value === "ecran" ? 0 : Number(value))) || null; } catch { return null; }
    };
    // Au lancement : l'appli apprend le choix gardé (une mise à jour de l'appli ne le perd pas).
    if (choice !== "ecran") Native?.frameRate?.(Number(choice))?.catch?.(() => {});
    return { CHOICES, set, get: () => choice, rate: () => rate };
  })();

  function start() {
    const root = $("#monde");
    const stage = $("#mondeStage");
    const canvas = $("#mondeCanvas");
    if (!root || !stage || !canvas) return;

    Keys.build(stage);

    // Le voile des grandes fenêtres : un clic dessus referme celle qui est ouverte.
    const scrim = make("div", "app-scrim");
    scrim.hidden = true;
    stage.append(scrim);
    scrim.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      for (const id of MODALS) closePanel(document.getElementById(id));
    });
    // Le chemin de la fiche du joueur et du comptoir : un clic à côté de la carte du bar la referme aussi.
    let lastSheet = "";
    const watch = new MutationObserver((records) => {
      const opened = records.map((record) => record.target).filter((panel) => !panel.hidden);
      // Une fiche s'ouvre : les autres se ferment (elles sont au même endroit). La dernière ouverte gagne.
      const sheet = [...opened].reverse().find((panel) => SHEETS.includes(panel.id));
      if (sheet && lastSheet !== sheet.id) for (const id of SHEETS) {
        const other = document.getElementById(id);
        if (id !== sheet.id && !other?.classList.contains("km-pinned")) closePanel(other);
      }
      if (sheet) lastSheet = sheet.id;
      // Une grande fenêtre s'ouvre : les fiches se rangent.
      if (opened.some((panel) => MODALS.includes(panel.id))) for (const id of SHEETS) closePanel(document.getElementById(id));
      for (const panel of opened) {
        if (panel.hidden) continue;
        panel.classList.remove("app-enter");
        void panel.offsetWidth;
        panel.classList.add("app-enter");
      }
      for (const record of records) if (record.target.hidden && record.target.id === lastSheet) lastSheet = "";
      const modal = MODALS.some((id) => document.getElementById(id) && !document.getElementById(id).hidden);
      scrim.hidden = !modal;
      html.classList.toggle("app-has-modal", modal);
      const sheetOpen = SHEETS.some((id) => document.getElementById(id) && !document.getElementById(id).hidden);
      html.classList.toggle("app-has-sheet", sheetOpen);
    });
    for (const id of [...SHEETS, ...MODALS, "mondeCard", "mondePhoto"]) {
      const panel = document.getElementById(id);
      if (panel) watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    }

    // Échap ferme la fenêtre du dessus : une grande fenêtre d'abord, sinon la fiche du côté (pas pendant qu'on écrit).
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.target?.closest?.("input, textarea") || $(".app-palette:not([hidden])")) return;
      const modal = MODALS.map((id) => document.getElementById(id)).find((panel) => panel && !panel.hidden);
      if (modal) return closePanel(modal);
      const sheet = SHEETS.map((id) => document.getElementById(id)).find((panel) => panel && !panel.hidden);
      if (sheet) closePanel(sheet);
    });

    // ---------------------------------------------------------------- la barre du haut
    const top = $(".monde-top");
    const tools = $(".monde-tools");
    // La palette et le plein écran rejoignent les outils.
    const searchButton = make("button", "monde-tool app-search");
    searchButton.type = "button";
    searchButton.innerHTML = `${icon(ICONS.search, 16)}<span>Rechercher</span><kbd>${modifier} K</kbd>`;
    searchButton.title = "Tout faire au clavier (" + modifier + "+K)";
    searchButton.setAttribute("aria-label", "Rechercher une action");
    searchButton.addEventListener("click", () => palette.open());
    tools?.prepend(searchButton);
    fullButton = make("button", "monde-tool app-full");
    fullButton.type = "button";
    fullButton.addEventListener("click", toggleFullscreen);
    tools?.append(fullButton);
    // Les touches : un bouton à elles, à côté de l'aide.
    const keysButton = make("button", "monde-tool app-keys-open");
    keysButton.type = "button";
    keysButton.innerHTML = icon(ICONS.keys, 19);
    keysButton.title = "Touches : donne une action à n'importe quelle touche";
    keysButton.setAttribute("aria-label", "Assigner les touches");
    keysButton.addEventListener("click", () => (Keys.isOpen() ? closePanel($("#appKeys")) : Keys.open()));
    const helpButton = $("#mondeHelpOpen");
    if (helpButton?.parentElement === tools) helpButton.before(keysButton);
    else tools?.append(keysButton);
    // Le bouton des réglages : une molette (il ouvre le son, l'affichage, la fluidité et les touches).
    const settingsButton = $("#mondeSoundOpen");
    if (settingsButton) {
      settingsButton.innerHTML = icon('<path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>', 19);
      settingsButton.title = "Réglages : son, affichage, fluidité, touches";
      settingsButton.setAttribute("aria-label", "Réglages");
    }
    // Et une ligne dans les réglages.
    const settings = $("#mondeSound");
    if (settings) {
      const box = make("div", "app-pet app-accessibility");
      box.innerHTML = `<p class="monde-sound-head">Affichage</p>
        <label class="app-pet-row"><input type="checkbox" class="app-reduced-motion" /><span>Réduire les animations</span></label>`;
      const check = $(".app-reduced-motion", box);
      check.checked = html.classList.contains("kaf-reduced");
      check.addEventListener("change", () => {
        reducedChoice = check.checked;
        setReduced(reducedChoice);
        try { localStorage.setItem(REDUCED_STORE, reducedChoice ? "1" : "0"); } catch {}
      });
      reducedQuery?.addEventListener?.("change", (event) => {
        if (reducedChoice === null) { setReduced(event.matches); check.checked = event.matches; }
      });
      settings.append(box);
      const row = make("button", "monde-button app-keys-row");
      row.type = "button";
      row.innerHTML = `${icon(ICONS.keys, 18)}<span>Assigner les touches</span><small>&amp; é " … A Z</small>`;
      row.addEventListener("click", () => Keys.open());
      settings.append(row);
    }

    // Une touche donnée dans Touches : son action. Les autres touches restent au jeu ; la roue ouverte garde ses chiffres.
    document.addEventListener("keydown", (event) => {
      if (event.target.closest?.("dialog") || event.repeat || event.ctrlKey || event.metaKey || event.altKey || !Keys.has(event.code)) return;
      if (event.target?.closest?.("input, textarea, select") || Keys.isOpen() || $(".app-palette:not([hidden])")) return;
      const wheelBox = $(".monde-wheel");
      if (wheelBox && !wheelBox.hidden && /^(Digit|Numpad)\d$/.test(event.code)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      Keys.runCode(event.code);
    }, true);
    syncFullButton();
    // Le lien du logo quitte le jeu : dans l'appli, il ouvrirait le site dans le navigateur. Il reste,
    // mais l'en-tête entier sert à déplacer la fenêtre (double-clic : agrandir).
    top?.setAttribute("data-drag", "");

    // ---------------------------------------------------------------- l'ambiance des marges
    const ambient = make("canvas", "app-ambient");
    ambient.width = 64;
    ambient.height = 36;
    ambient.setAttribute("aria-hidden", "true");
    root.prepend(ambient);
    const ambientCtx = ambient.getContext("2d", { alpha: false });
    let ambientAt = 0;
    const paintAmbient = (now) => {
      requestAnimationFrame(paintAmbient);
      if (now - ambientAt < 180 || document.hidden || $("#mondeLite")?.checked) return;
      ambientAt = now;
      // En 3D (Armadillo), la scène est ailleurs : on prend la toile qui se voit.
      const source = $(".monde-3d canvas, canvas.monde-3d") && root.classList.contains("en-3d") ? $(".monde-3d canvas, canvas.monde-3d") : canvas;
      if (!source.width || !source.height) return;
      try { ambientCtx.drawImage(source, 0, 0, 64, 36); } catch {}
    };
    requestAnimationFrame(paintAmbient);

    // ---------------------------------------------------------------- les bords prolongés
    // Ce qui dépasse de la toile sur les côtés (fenêtre agrandie, pas tout à fait en 16:9) : le bord de la carte en miroir.
    const edges = ["left", "right"].map((side) => {
      const edge = make("canvas", `app-edge app-edge-${side}`);
      edge.hidden = true;
      edge.setAttribute("aria-hidden", "true");
      stage.prepend(edge);
      return { side, edge, ctx: edge.getContext("2d") };
    });
    // À chaque image du jeu (le reflet suit les persos), sur de toutes petites toiles : ça ne coûte presque rien.
    const paintEdges = () => {
      requestAnimationFrame(paintEdges);
      if (document.hidden) return;
      const box = canvas.getBoundingClientRect();
      const host = stage.getBoundingClientRect();
      const left = box.left - host.left;
      const right = host.right - box.right;
      for (const item of edges) {
        const band = item.side === "left" ? left : right;
        item.edge.hidden = band < 1 || root.classList.contains("en-3d");
        if (item.edge.hidden || !canvas.width) continue;
        // Un peu plus large que la marge, pour que le flou ne laisse pas de bord net contre la carte.
        const width = Math.ceil(band) + 12;
        item.edge.style.left = item.side === "left" ? `${left + 12 - width}px` : `${box.right - host.left - 12}px`;
        item.edge.style.width = `${width}px`;
        item.edge.style.top = `${box.top - host.top}px`;
        item.edge.style.height = `${box.height}px`;
        const w = Math.max(2, Math.round(width / 3));
        const h = Math.max(2, Math.round(box.height / 3));
        if (item.edge.width !== w || item.edge.height !== h) { item.edge.width = w; item.edge.height = h; }
        // La bande de la carte de même largeur, retournée : la carte semble continuer.
        const k = canvas.width / box.width;
        const sw = Math.max(1, Math.round(width * k));
        const sx = item.side === "left" ? 0 : canvas.width - sw;
        try {
          item.ctx.setTransform(-1, 0, 0, 1, w, 0);
          item.ctx.drawImage(canvas, sx, 0, sw, canvas.height, 0, 0, w, h);
        } catch {}
      }
    };
    requestAnimationFrame(paintEdges);

    // ---------------------------------------------------------------- les bulles d'aide
    // Les titres des boutons deviennent de vraies bulles, tout de suite, avec la touche quand il y en a une.
    const KEYS = { mondeCount: "M", mondeHelpOpen: "H", "": "", mondeRefresh: "F5", mondeLogOpen: "Entrée", mondeEmotesOpen: "E", mondeLookOpen: "", mondeSoundOpen: "" };
    const tip = make("div", "app-tip");
    tip.hidden = true;
    document.body.append(tip);
    let tipFor = null;
    let tipTimer = 0;
    const showTip = (target) => {
      const text = target.dataset.tip;
      if (!text) return;
      const key = target.dataset.key || (target.classList.contains("monde-dance") ? Keys.slotOf("danse") : target === searchButton ? "" : KEYS[target.id] || "");
      tip.replaceChildren(document.createTextNode(text));
      if (key) tip.append(make("kbd", "", key));
      tip.hidden = false;
      const box = target.getBoundingClientRect();
      const below = box.top < innerHeight / 2;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const x = Math.min(innerWidth - w - 8, Math.max(8, box.left + box.width / 2 - w / 2));
      const y = below ? box.bottom + 8 : box.top - h - 8;
      tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      tip.dataset.side = below ? "below" : "above";
    };
    const hideTip = () => { clearTimeout(tipTimer); tipFor = null; tip.hidden = true; };
    document.addEventListener("pointerover", (event) => {
      const target = event.target.closest?.(".monde-top [title], .monde-bottom [title], .monde-top [data-tip], .monde-bottom [data-tip]");
      if (!target || target === tipFor) return;
      if (target.title) { target.dataset.tip = target.id === "mondeSoundOpen" && target.title === "Son" ? "Réglages : son, affichage, fluidité, touches" : target.title; target.removeAttribute("title"); }
      tipFor = target;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => { if (tipFor === target && target.isConnected) showTip(target); }, tip.hidden ? 260 : 0);
    });
    document.addEventListener("pointerout", (event) => {
      if (!tipFor) return;
      if (event.relatedTarget && tipFor.contains(event.relatedTarget)) return;
      hideTip();
    });
    document.addEventListener("pointerdown", hideTip, true);
    document.addEventListener("keydown", hideTip, true);

    // ---------------------------------------------------------------- le fil du tchat, replié
    const history = $("#mondeHistory");
    const ticker = make("ol", "app-ticker");
    ticker.setAttribute("aria-hidden", "true");
    stage.append(ticker);
    const pushTicker = (line) => {
      if (!history.hidden) return;
      const copy = line.cloneNode(true);
      copy.querySelectorAll("button").forEach((button) => { button.tabIndex = -1; });
      ticker.append(copy);
      while (ticker.children.length > 5) ticker.firstChild.remove();
      setTimeout(() => copy.classList.add("is-gone"), 7000);
      setTimeout(() => copy.remove(), 7600);
    };
    const stopTicker = () => ticker.replaceChildren();

    // ---------------------------------------------------------------- ne pas déranger
    // Plus de notification, de pastille ni de nouvelles du perso du bureau (il dort). Les autres joueurs voient une
    // petite lune à côté du pseudo (look.dd, art.js) : réglé ici seulement, jamais gardé hors de l'appli (app.js).
    const DND_STORE = "kafapp-dnd";
    let dnd = false;
    try { dnd = localStorage.getItem(DND_STORE) === "1"; } catch {}
    html.classList.toggle("kafapp-dnd", dnd);
    let sendNeeds = () => {};
    const dndListeners = [];
    // Une tenue mise en entier (apparence) remplace tout le look : on y remet la lune.
    const showDnd = () => {
      const look = window.WorldLook?.get?.();
      if (!look || !Number.isInteger(look.c)) return;
      if ((look.dd | 0) !== (dnd ? 1 : 0)) window.WorldLook.set({ dd: dnd ? 1 : 0 });
    };
    window.addEventListener("monde:look", showDnd);
    // Tous les sons du Kafmonde se taisent (alertes et écran de la Kafboîte compris), sans changer les réglages du son.
    const hush = () => { window.WorldSound?.setHush?.(dnd); window.WorldScreen?.refresh?.(); };
    hush();
    // La lune dans la barre du haut : un clic, et c'est « Ne pas déranger » (Ctrl+Maj+D aussi).
    const moon = make("button", "monde-tool app-dnd-btn");
    moon.type = "button";
    moon.setAttribute("aria-label", "Ne pas déranger");
    const showMoon = () => {
      moon.classList.toggle("is-on", dnd);
      moon.setAttribute("aria-pressed", String(dnd));
      moon.innerHTML = icon(`<path d="M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z" ${dnd ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"'}/>`, 18);
      moon.dataset.tip = dnd ? "Ne pas déranger : activé (plus de son ni de notification)" : "Ne pas déranger : coupe les sons et les notifications";
      moon.dataset.key = modifier + " Maj D";
    };
    showMoon();
    moon.addEventListener("click", () => setDnd(!dnd));
    const gear = $("#mondeSoundOpen");
    if (gear?.parentElement === tools) gear.before(moon);
    else tools?.append(moon);
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.code === "KeyD") { event.preventDefault(); setDnd(!dnd); }
    });
    const setDnd = (on) => {
      dnd = Boolean(on);
      try { localStorage.setItem(DND_STORE, dnd ? "1" : "0"); } catch {}
      html.classList.toggle("kafapp-dnd", dnd);
      hush();
      showMoon();
      window.WorldAmis?.flash?.(dnd ? "🌙 Ne pas déranger : plus de son ni de notification." : "Ne pas déranger : désactivé.");
      if (dnd && missed) { missed = 0; badge(0); delete html.dataset.appMissed; }
      showDnd();
      sendNeeds(true);
      dndListeners.forEach((listener) => listener());
    };
    window.kafappDnd = { get: () => dnd, set: setDnd };

    // ---------------------------------------------------------------- les messages quand l'appli est derrière
    let missed = 0;
    const badge = (count) => {
      if (!Native?.badge) return;
      let image = "";
      if (count) {
        const c = document.createElement("canvas");
        c.width = c.height = 32;
        const g = c.getContext("2d");
        g.fillStyle = "#ff3d7f";
        g.beginPath();
        g.arc(16, 16, 15, 0, Math.PI * 2);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "#fff";
        g.stroke();
        g.fillStyle = "#fff";
        g.font = `800 ${count > 9 ? 15 : 19}px "Segoe UI", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(count > 9 ? "9+" : String(count), 16, 17);
        image = c.toDataURL("image/png");
      }
      Native.badge(count, image);
    };
    window.addEventListener("focus", () => { if (missed) { missed = 0; badge(0); delete html.dataset.appMissed; } });
    const away = () => document.hidden || !document.hasFocus();
    const lineText = (line) => line.textContent.replace(/\s+/g, " ").trim();
    // Les mentions sont facultatives. La notification reste discrète sur un écran partagé.
    const mentions = make("input");
    mentions.type = "checkbox";
    try { mentions.checked = localStorage.getItem("kafapp-mentions") === "1"; } catch {}
    if (Native?.notify) {
      const row = make("label", "monde-sound-row");
      row.append("Notifications de mentions @", mentions);
      $("#mondeSoundMute")?.before(row);
      mentions.onchange = () => {
        try { localStorage.setItem("kafapp-mentions", mentions.checked ? "1" : "0"); } catch {}
      };
    }
    const notifyPref=(key,text,initial=false)=>{
      const check=make("input");check.type="checkbox";check.checked=initial;
      try{const saved=localStorage.getItem("kaf-notice-"+key);if(saved!==null)check.checked=saved==="1"}catch{}
      if(Native?.notify){
        const label=make("label","monde-sound-row");
        label.append(text,check);$("#mondeSoundMute")?.before(label);
        check.onchange=()=>{try{localStorage.setItem("kaf-notice-"+key,check.checked?"1":"0")}catch{}};
      }
      return check;
    };
    const whispers=notifyPref("private","Messages privés sur le bureau",true);
    const arrivals=notifyPref("friends","Arrivée d’un ami");
    const meetings=notifyPref("agenda","Rendez-vous du monde");
    let lastEvent=window.KafAgenda?.eventAt(Date.now()/1000).slot;
    if(Native?.notify)setInterval(()=>{
      const next=window.KafAgenda?.eventAt(window.KafAgenda.now?.()??Date.now()/1000);
      if(!next||next.slot===lastEvent)return;
      lastEvent=next.slot;
      if(!next.active||dnd||!away()||!meetings.checked)return;
      Native.notify(next.title,window.WorldMaps[next.id].name+" • Le rendez-vous commence.","agenda");
    },30000);
    let lastMention = -Infinity;
    const noticeLine = (line) => {
      if (!away() || dnd) return;
      const whisper = line.classList.contains("is-whisper") && /te chuchote/.test(line.textContent);
      const friend = line.dataset.tone === "friend" && line.querySelector(".monde-line-action");
      // Comme Discord : tout message d'un autre joueur compte ; seuls les chuchotements et les demandes d'ami font une notification.
      const said = line.dataset.kind === "say" && !line.classList.contains("is-mine");
      if (!whisper && !friend && !said) return;
      missed += 1;
      html.dataset.appMissed = String(missed);
      badge(missed);
      if (said && mentions.checked && performance.now() - lastMention > 20000) {
        const mine = window.WorldPoses?.myName()?.trim().toLowerCase();
        if (mine && $$(".monde-mention", line).some(el => el.textContent.slice(1).toLowerCase() === mine)) {
          lastMention = performance.now();
          Native?.notify?.("Kafmonde", "On t’a mentionné dans le tchat.", "mention");
        }
      }
      if (!whisper && !friend) return;
      const name = $(".monde-line-name", line)?.textContent || "Kafmonde";
      if (whisper) {
        if(!whispers.checked)return;
        const said = lineText(line).replace(/^.*?te chuchote\s*:\s*/, "");
        Native?.notify?.(`${name} te chuchote`, said, "whisper");
        // Le perso du bureau apporte la lettre.
        Native?.petEvent?.("letter", { name, text: said.slice(0, 280) });
      }
      else Native?.notify?.("Demande d'ami", lineText(line), "friends");
    };
    Native?.onOpen?.((tag) => { if (tag === "friends") $("#mondeFriendsOpen")?.click(); else if(tag==="agenda")window.KafJeux?.open(); else $("#mondeInput")?.focus(); });

    // ---------------------------------------------------------------- le perso du bureau (appli réduite)
    // Le jeu lui raconte ce qui se passe (petEvent) et répond à ce qu'il demande (onPetAsk) ; l'appli fait le relais.
    let petOn = true;
    // Le perso est-il sur le bureau en ce moment ? C'est lui qui le dit (here), plus sûr que document.hidden dans l'appli.
    let petHere = false;
    if (Native?.petEvent) {
      // La fenêtre du perso est gardée d'une réduction à l'autre : à chaque chargement du jeu, on la jette pour que la
      // prochaine reprenne la dernière version du perso (bureau.js), comme le jeu.
      Native.pet?.().then((on) => {
        petOn = on !== false;
        if (petOn && !document.hidden) Native.pet(false).then(() => Native.pet(true)).catch(() => {});
      }).catch(() => {});
      window.addEventListener("focus", () => { petHere = false; });
      // Un ami qui arrive dans le Kafmonde : il fait coucou. (Seulement les arrivées, pas ceux déjà là.)
      let online = null;
      setInterval(() => {
        const friends = window.WorldAmis?.friends?.();
        if (!friends) return;
        const now = new Set(friends.filter((friend) => friend.map).map((friend) => friend.id));
        if (online && away() && !dnd) {
          const joined=friends.filter(friend=>now.has(friend.id)&&!online.has(friend.id));
          for(const friend of joined)Native.petEvent("friend",{name:friend.name});
          if(arrivals.checked&&joined.length)Native.notify?.("Kafmonde",joined.length===1?joined[0].name+" vient d’arriver.":joined.length+" amis viennent d’arriver.","friends");
        }
        online = now;
        sendNeeds();
      }, 3000);
      const Inventory = () => window.WorldInventory;
      const foods = () => {
        const inv = Inventory();
        const items = inv ? Object.keys(inv.products).filter((id) => inv.count(id) > 0).map((id) => ({ id, name: inv.products[id].name, n: inv.count(id), drink: Boolean(inv.products[id].drink) })) : [];
        const needs = window.WorldNeeds?.state || {};
        return { items, food: Math.round(needs.food ?? 100), thirst: Math.round(needs.thirst ?? 100) };
      };
      // Sa faim et sa soif sont celles du perso du jeu (il traîne des pieds pareil) ; quiet : ne pas déranger.
      let sentNeeds = "";
      sendNeeds = (force = false) => {
        const state = window.WorldNeeds?.state || {};
        const data = { food: Math.round(state.food ?? 100), thirst: Math.round(state.thirst ?? 100), tier: window.WorldNeeds?.tier?.() || 0, quiet: dnd };
        const key = `${data.tier}|${data.quiet}|${Math.round(data.food / 5)}|${Math.round(data.thirst / 5)}`;
        if (!force && key === sentNeeds) return;
        sentNeeds = key;
        Native.petEvent("needs", data);
      };
      Native.onPetAsk?.((type, data = {}) => {
        if (type === "hello") { petHere = true; sendNeeds(true); }
        else if (type === "here") petHere = Boolean(data.on);
        else if (type === "foods") Native.petEvent("foods", foods());
        else if (type === "eat") {
          const inv = Inventory();
          const id = String(data.id || "");
          if (!inv?.products[id]) return;
          const before = inv.count(id);
          inv.use(id);
          const product = inv.products[id];
          if (inv.count(id) < before) Native.petEvent("ate", { id, drink: Boolean(product.drink), seconds: inv.seconds(id), ...foods() });
          else Native.petEvent("full", { id, drink: Boolean(product.drink) });
        } else if (type === "friends") $("#mondeFriendsOpen")?.click();
        else if (type === "whisper") $("#mondeInput")?.focus();
      });

      // Les visites : mon perso va se promener sur le bureau d'un autre joueur qui a l'appli réduite (le bouton 🚶 de
      // sa fiche ou de la liste d'amis), et le sien sur le mien. De temps en temps, rarement, entre amis réduits tous
      // les deux, ça se fait tout seul (auto). Jamais chez quelqu'un en « Ne pas déranger » ou sans perso du bureau.
      const VISIT_MS = 75000;
      let hosting = 0;                  // la fin de la visite en cours sur mon bureau
      let autoAt = Date.now();          // la dernière visite partie toute seule d'ici
      const asked = new Map();          // id → { name, at, auto } : les visites demandées, sans réponse encore
      const Friends = () => window.WorldAmis;
      const NO = {
        dnd: (name) => `🌙 ${name} est en « Ne pas déranger ».`,
        off: (name) => `${name} n'est pas en ligne.`,
        slow: () => "Doucement : réessaie dans un moment.",
        full: (name) => `${name} a déjà de la visite.`,
      };
      const busy = (name) => `${name} n'a pas l'appli du Kafmonde réduite : ton perso ne peut pas y aller.`;
      window.kafappVisit = {
        send(person, auto = false) {
          if (!person?.id) return;
          const name = String(person.name || "Quelqu'un").slice(0, 24);
          const last = asked.get(person.id);
          if (last && Date.now() - last.at < 10000) return auto ? undefined : Friends()?.flash("Ton perso attend sa réponse…");
          if (!Friends()?.send({ t: "pv", k: "ask", to: person.id, ...(auto && { auto: true }) })) return;
          const entry = { name, at: Date.now(), auto };
          asked.set(person.id, entry);
          if (!auto) Friends()?.flash(`🚶 Ton perso frappe chez ${name}…`);
          // Sur le site (pas l'appli), personne ne répond.
          setTimeout(() => {
            if (asked.get(person.id) !== entry) return;
            asked.delete(person.id);
            if (!auto) Friends()?.flash(busy(name));
          }, 8000);
        },
        receive(message) {
          if (message.k === "ask") {
            const why = dnd ? "dnd" : !petHere || !petOn ? "busy" : Date.now() < hosting ? "full" : "";
            Friends()?.send({ t: "pv", k: why ? "no" : "yes", to: message.id, ...(why && { why }) });
            if (why) return;
            hosting = Date.now() + VISIT_MS;
            Native.petEvent("visit", { name: String(message.name || "Quelqu'un").slice(0, 24), look: message.look || {}, ms: VISIT_MS });
            return;
          }
          const mine = asked.get(message.id);
          if (!mine) return;
          asked.delete(message.id);
          if (message.k === "yes") {
            // Mon perso est sur mon bureau à moi (appli réduite) : il s'en va le temps de la visite.
            if (petHere) Native.petEvent("leave", { name: mine.name, ms: VISIT_MS });
            if (!mine.auto) Friends()?.flash(`🚶 Ton perso est sur le bureau de ${mine.name} ! Il revient dans une minute.`);
          } else if (!mine.auto) Friends()?.flash((NO[message.why] || busy)(mine.name));
        },
      };
      setInterval(() => {
        if (!petHere || !petOn || dnd || Date.now() < hosting || Date.now() - autoAt < 20 * 60000 || Math.random() > 0.15) return;
        const friends = (Friends()?.friends?.() || []).filter((friend) => friend.map);
        if (!friends.length) return;
        autoAt = Date.now();
        window.kafappVisit.send(friends[Math.floor(Math.random() * friends.length)], true);
      }, 60000);
    }
    if (history) {
      new MutationObserver((records) => {
        let added = [];
        for (const record of records) added.push(...[...record.addedNodes].filter((node) => node.nodeType === 1));
        // Toute la liste refaite (arrivée dans un lieu) : rien à annoncer.
        if (added.length > 3) return;
        for (const line of added) { pushTicker(line); noticeLine(line); }
      }).observe(history, { childList: true });
      new MutationObserver(() => { if (!history.hidden) stopTicker(); }).observe(history, { attributes: true, attributeFilter: ["hidden"] });
    }

    // ---------------------------------------------------------------- la roue, à viser
    // Elle est construite par app.js au démarrage. Hors des boutons, la direction de la souris choisit le plus
    // proche ; le clic (gauche, ou le droit qui l'a ouverte) lance ce qui est visé.
    // app.js la construit une fois le monde chargé (après la sauvegarde du kompte) : on l'attend.
    whenThere(".monde-wheel", (wheelBox) => {
      let aimed = null;
      const ring = $(".monde-wheel-ring", wheelBox);
      const aim = (event) => {
        const items = $$(".monde-wheel-item", wheelBox);
        if (!items.length) return null;
        const box = ring.getBoundingClientRect();
        const cx = box.left + box.width / 2;
        const cy = box.top + box.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const far = Math.hypot(dx, dy);
        if (far < 92) return null;
        const angle = Math.atan2(dy, dx);
        let best = null;
        let bestGap = Infinity;
        for (const item of items) {
          const r = item.getBoundingClientRect();
          const a = Math.atan2(r.top + r.height / 2 - cy, r.left + r.width / 2 - cx);
          const gap = Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a)));
          if (gap < bestGap) { bestGap = gap; best = item; }
        }
        return best;
      };
      const setAim = (item) => {
        if (item === aimed) return;
        aimed?.classList.remove("is-aim");
        aimed = item;
        if (item) {
          item.classList.add("is-aim");
          item.dispatchEvent(new PointerEvent("pointerenter"));
        }
        // La flèche du centre suit la visée.
        if (item) {
          const box = ring.getBoundingClientRect();
          const r = item.getBoundingClientRect();
          const a = Math.atan2(r.top + r.height / 2 - (box.top + box.height / 2), r.left + r.width / 2 - (box.left + box.width / 2));
          ring.style.setProperty("--aim", `${a}rad`);
          ring.classList.add("is-aiming");
        } else ring.classList.remove("is-aiming");
      };
      wheelBox.addEventListener("pointermove", (event) => {
        if (event.target.closest(".monde-wheel-item, .monde-wheel-tabs button")) {
          setAim(event.target.closest(".monde-wheel-item"));
          return;
        }
        setAim(aim(event));
      });
      // Le clic sur la roue hors d'un bouton : on lance la visée (le voile autour referme, comme avant).
      wheelBox.addEventListener("pointerdown", (event) => {
        if (event.button > 2 || event.target.closest("button")) return;
        const item = aim(event);
        if (!item) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        item.click();
      }, true);
      new MutationObserver(() => { if (wheelBox.hidden) setAim(null); }).observe(wheelBox, { attributes: true, attributeFilter: ["hidden"] });
      // Changer d'onglet refait les boutons : la visée repart de zéro.
      new MutationObserver(() => { if (aimed && !aimed.isConnected) setAim(null); }).observe(ring, { childList: true });
    });

    // ---------------------------------------------------------------- le carnet des commandes : ce que l'appli ajoute
    const helpFoot = $("#mondeHelp footer");
    if (helpFoot) {
      const title = make("h3", "app-help", "Dans l'appli");
      const list = make("ul", "app-help");
      for (const html of [
        "Clique sur <b>l’horloge du lieu</b> pour voir les sept prochains spectacles et, à Noël, suivre la tournée des quatre sapins.",
        "Le <b>trophée</b> ouvre les dix jeux libres. Choisis un lieu et suis les flèches. Retrouve toutes les étapes sur le plan avec <kbd>M</kbd>.",
        "Ouvre le <b>carnet</b> pour tes découvertes et l’<b>appareil photo</b> pour ta galerie. Tes photos restent sur cet appareil.",
        "<kbd>F8</kbd> masque les commandes. Ramène la souris vers un bord ou appuie de nouveau sur <kbd>F8</kbd> pour les retrouver.",
        "<kbd>" + modifier + "</kbd><kbd>K</kbd> ou <kbd>F1</kbd> : la palette, pour tout faire au clavier (danses, smileys, gestes, lieux du menu, réglages).",
        "Roue des expressions (<kbd>E</kbd> ou clic droit) : vise avec la souris, clique n'importe où dans la direction choisie.",
        "Dans <b>…</b> puis <b>Touches</b>, associe tes commandes au clavier. La rangée du haut (<kbd>&amp;</kbd> <kbd>é</kbd>…) et le pavé numérique sont séparés. Dans la barre du bas, fais un clic droit pour changer une action ou glisse-la sur une autre pour les échanger.",
        "<kbd>F11</kbd> plein écran · <kbd>F5</kbd> actualiser · <kbd>" + modifier + "</kbd><kbd>+</kbd> / <kbd>" + modifier + "</kbd><kbd>−</kbd> la taille de tout.",
        "Appli en arrière-plan : un chuchotement ou une demande d'ami t'arrive en notification Windows, avec une pastille sur l'icône.",
      ]) {
        const item = document.createElement("li");
        item.innerHTML = html;
        list.append(item);
      }
      helpFoot.before(title, list);
    }

    // ---------------------------------------------------------------- la barre d'actions (1 à 0)
    // Au milieu, en bas : dix cases, comme dans un jeu PC. Chacune montre ce que fait sa touche ; un clic la lance,
    // un clic droit (ou une case vide) ouvre Touches sur elle, on glisse une case sur une autre pour les échanger.
    const bottom = $(".monde-bottom");
    const side = $("#mondeSide");
    const hotbar = make("div", "app-hotbar");
    hotbar.setAttribute("role", "toolbar");
    hotbar.setAttribute("aria-label", "Tes touches");
    const COMMANDS_STORE = "kafapp-commands-collapsed";
    try { html.classList.toggle("app-commands-collapsed", localStorage.getItem(COMMANDS_STORE) === "1"); } catch {}
    const hotbarToggle = make("button", "app-slot app-slot-toggle");
    hotbarToggle.type = "button";
    const hotbarToggleMark = make("span", "app-hotbar-toggle-mark");
    hotbarToggle.append(hotbarToggleMark);
    const syncHotbarToggle = () => {
      const collapsed = html.classList.contains("app-commands-collapsed");
      hotbarToggleMark.textContent = collapsed ? "+" : "−";
      hotbarToggle.setAttribute("aria-expanded", String(!collapsed));
      hotbarToggle.setAttribute("aria-label", collapsed ? "Afficher les commandes" : "Replier les commandes");
      hotbarToggle.title = hotbarToggle.getAttribute("aria-label");
    };
    hotbarToggle.addEventListener("click", () => {
      html.classList.toggle("app-commands-collapsed");
      syncHotbarToggle();
      try { localStorage.setItem(COMMANDS_STORE, html.classList.contains("app-commands-collapsed") ? "1" : "0"); } catch {}
    });
    hotbar.append(hotbarToggle);
    syncHotbarToggle();
    if (bottom && side) bottom.insertBefore(hotbar, side);
    const renderHotbar = () => {
      hotbar.replaceChildren(hotbarToggle);
      Keys.list().forEach(({ code, id, item }, index) => {
        const key = Keys.short(code);
        const button = make("button", "app-slot");
        button.type = "button";
        button.dataset.slot = String(index);
        button.dataset.key = key;
        button.dataset.id = id;
        button.draggable = true;
        if (item) {
          button.append(glyphFor(item));
          button.dataset.tip = item.keyLabel || item.label;
          button.setAttribute("aria-label", `${key} : ${item.keyLabel || item.label}`);
        } else {
          button.classList.add("is-empty");
          button.append(make("span", "app-slot-plus", "+"));
          button.dataset.tip = "Touche sans action : clique pour lui en donner une";
          button.setAttribute("aria-label", `${key} : rien`);
        }
        button.append(make("b", "app-slot-key", key));
        hotbar.append(button);
      });
      // Au bout : ajouter une touche.
      const add = make("button", "app-slot app-slot-add");
      add.type = "button";
      add.append(make("span", "app-slot-plus", "+"));
      add.dataset.tip = "Ajouter une touche";
      add.setAttribute("aria-label", "Ajouter une touche");
      add.draggable = false;
      hotbar.append(add);
    };
    hotbar.addEventListener("click", (event) => {
      const button = event.target.closest(".app-slot");
      if (!button || button.classList.contains("app-slot-toggle")) return;
      if (button.classList.contains("app-slot-add")) Keys.open(undefined, true);
      else if (button.classList.contains("is-empty")) Keys.open(Number(button.dataset.slot));
      else Keys.run(Number(button.dataset.slot));
    });
    hotbar.addEventListener("contextmenu", (event) => {
      const button = event.target.closest(".app-slot");
      if (button?.classList.contains("app-slot-toggle")) return;
      event.preventDefault();
      event.stopPropagation();
      Keys.open(button?.dataset.slot ? Number(button.dataset.slot) : undefined);
    });
    hotbar.addEventListener("dragstart", (event) => {
      const button = event.target.closest(".app-slot");
      if (!button || button.classList.contains("app-slot-toggle")) return;
      event.dataTransfer.setData("text/kafapp-slot", button.dataset.slot);
      event.dataTransfer.effectAllowed = "move";
      button.classList.add("is-dragged");
    });
    hotbar.addEventListener("dragend", () => $$(".app-slot", hotbar).forEach((button) => button.classList.remove("is-dragged", "is-drop")));
    hotbar.addEventListener("dragover", (event) => {
      const button = event.target.closest(".app-slot");
      if (!button || !event.dataTransfer.types.includes("text/kafapp-slot")) return;
      event.preventDefault();
      $$(".app-slot", hotbar).forEach((other) => other.classList.toggle("is-drop", other === button));
    });
    hotbar.addEventListener("drop", (event) => {
      const button = event.target.closest(".app-slot");
      const from = event.dataTransfer.getData("text/kafapp-slot");
      if (!button || button.classList.contains("app-slot-toggle") || !from) return;
      event.preventDefault();
      Keys.swap(Number(from), Number(button.dataset.slot));
    });
    // La case lancée (clic ou touche) s'allume un instant.
    // La barre du bas se repose en transparence ; une touche donnée la réveille trois secondes.
    let awake = 0;
    window.addEventListener("kafapp:slot", () => {
      html.classList.add("app-hud-awake");
      clearTimeout(awake);
      awake = setTimeout(() => html.classList.remove("app-hud-awake"), 3000);
    });
    window.addEventListener("kafapp:slot", (event) => {
      const button = $(`.app-slot[data-slot="${event.detail}"]`, hotbar);
      if (!button) return;
      button.classList.remove("is-hit");
      void button.offsetWidth;
      button.classList.add("is-hit");
    });
    Keys.onChange(renderHotbar);
    renderHotbar();
    // Les smileys, danses et gestes existent une fois le monde chargé : la barre se refait à ce moment-là.
    whenThere(".monde-wheel", () => renderHotbar());
    window.addEventListener("monde:look", () => setTimeout(renderHotbar, 50));
    // En train de danser : la case de la danse reste allumée.
    setInterval(() => {
      const dancing = Boolean(window.WorldPoses?.dancing?.());
      $$(".app-slot", hotbar).forEach((button) => button.classList.toggle("is-on", dancing && /^danse/.test(button.dataset.id)));
      html.classList.toggle("app-dancing", dancing);
    }, 300);

    // ---------------------------------------------------------------- à droite : des icônes, les sons dans une bulle
    if (side) {
      // Les boutons gardent leur nom en bulle d'aide (leur texte ne s'affiche plus).
      const label = () => $$(":scope > button", side).forEach((button) => {
        const text = button.getAttribute("aria-label") || button.textContent.trim();
        if (text && !button.title && !button.dataset.tip) button.dataset.tip = text;
      });
      label();
      new MutationObserver(label).observe(side, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"] });
      // La soundboard est construite par app.js une fois le monde chargé.
      whenThere("#mondeBoard .monde-pad", () => {
        const board = $("#mondeBoard");
        if (!board || board.hidden || $(".app-sons-open", side)) return;
        const open = make("button", "monde-quick app-sons-open");
        open.type = "button";
        open.innerHTML = `${icon('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', 20)}<b class="app-sons-count"></b>`;
        open.setAttribute("aria-label", "Sons");
        open.dataset.tip = "Sons : toute la carte les entend";
        open.setAttribute("aria-expanded", "false");
        const pop = make("div", "monde-panel app-sons-pop");
        pop.hidden = true;
        pop.append(board);
        side.append(open, pop);
        const show = (shown) => { pop.hidden = !shown; open.setAttribute("aria-expanded", String(shown)); };
        open.addEventListener("click", () => show(pop.hidden));
        document.addEventListener("pointerdown", (event) => { if (!pop.hidden && !pop.contains(event.target) && !open.contains(event.target)) show(false); });
        document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !pop.hidden) show(false); });
        // La pastille : combien de sons il reste (ils se rechargent).
        const count = $(".app-sons-count", open);
        const syncCount = () => {
          const left = window.WorldBoard?.charges?.() ?? 0;
          count.textContent = String(left);
          open.classList.toggle("is-empty", left <= 0);
        };
        new MutationObserver(syncCount).observe(board, { subtree: true, attributes: true, attributeFilter: ["class"] });
        syncCount();
      });
    }

    // ---------------------------------------------------------------- le tchat au repos
    // Personne ne parle et on n'écrit pas : la ligne du tchat s'efface presque (le décor reste à nous), et le fil, même
    // ouvert, perd son cadre (on ne voit plus que les lignes). Tout revient dès qu'on y va (survol), qu'on tape Entrée
    // ou qu'un message arrive.
    const input = $("#mondeInput");
    let lastLine = 0;
    let idleTimer = 0;
    const syncIdle = () => {
      clearTimeout(idleTimer);
      const quiet = performance.now() - lastLine;
      const idle = input && document.activeElement !== input && !input.value && $("#mondeWhisper")?.hidden !== false && quiet > 9000;
      html.classList.toggle("app-chat-idle", Boolean(idle));
      if (!idle && document.activeElement !== input) idleTimer = setTimeout(syncIdle, Math.max(500, 9000 - quiet + 50));
    };
    input?.addEventListener("focus", syncIdle);
    input?.addEventListener("blur", () => setTimeout(syncIdle, 0));
    input?.addEventListener("input", syncIdle);
    if (history) {
      new MutationObserver((records) => {
        if (records.some((record) => record.addedNodes.length && record.addedNodes.length <= 3)) lastLine = performance.now();
        syncIdle();
      }).observe(history, { childList: true });
      new MutationObserver(syncIdle).observe(history, { attributes: true, attributeFilter: ["hidden"] });
    }
    lastLine = -1e9;
    syncIdle();

    // ---------------------------------------------------------------- les images par seconde, dans les réglages
    if (settings) {
      const box = make("div", "app-hz");
      box.innerHTML = `<p class="monde-sound-head">Fluidité</p>
        <div class="app-hz-choices" role="radiogroup" aria-label="Images par seconde"></div>
        <p class="app-hz-note"><span class="app-hz-rate"></span><span class="app-hz-hint"></span></p>
        <div class="app-hz-restart" hidden><span>Pour dépasser la fréquence de ton écran, l'appli doit redémarrer.</span><button class="monde-button app-hz-now" type="button">Redémarrer</button></div>`;
      const choices = $(".app-hz-choices", box);
      const LABELS = { 30: "30", 60: "60", 144: "144", ecran: "Écran" };
      const TIPS = { 30: "30 images par seconde : économise la batterie", 60: "60 images par seconde", 144: "144 images par seconde : le plus fluide", ecran: "Au rythme de ton écran" };
      for (const value of Frames.CHOICES) {
        const button = make("button", "app-hz-choice", LABELS[value]);
        button.type = "button";
        button.dataset.hz = value;
        button.title = TIPS[value];
        button.setAttribute("role", "radio");
        choices.append(button);
      }
      const sync = () => $$(".app-hz-choice", box).forEach((button) => button.setAttribute("aria-checked", String(button.dataset.hz === Frames.get())));
      const hint = $(".app-hz-hint", box);
      const move = make("button", "monde-button app-hz-move", "Changer d’écran");
      move.type = "button";
      move.hidden = true;
      move.onclick = () => Native?.window?.("next-display");
      box.append(move);
      const showHint = (state) => {
        const next = state?.nextDisplay;
        move.hidden = !next;
        move.disabled = Boolean(state?.fullscreen || state?.maximized);
        if (next) move.textContent = move.disabled ? "Repasse en fenêtre pour changer d’écran" :
          `Écran suivant · ${next.width} × ${next.height} · ${next.hz} Hz`;
        if (!state?.displayHz) { hint.textContent = ""; return; }
        hint.textContent = ` · ton écran : ${state.displayHz} Hz${state.unlocked ? " (limite levée)" : ""}`;
      };
      choices.addEventListener("click", async (event) => {
        const button = event.target.closest(".app-hz-choice");
        if (!button) return;
        const answer = await Frames.set(button.dataset.hz);
        sync();
        $(".app-hz-restart", box).hidden = !answer?.restart;
      });
      $(".app-hz-now", box).addEventListener("click", () => Native?.relaunch?.());
      sync();
      Native?.state?.().then(showHint).catch(() => {});
      Native?.onState?.(showHint);
      // Le compteur ne tourne que réglages ouverts.
      const rateBox = $(".app-hz-rate", box);
      setInterval(() => { if (!settings.hidden) rateBox.textContent = `${Frames.rate()} images/s`; }, 500);
      const keysRow = $(".app-keys-row", settings);
      if (keysRow) keysRow.before(box);
      else settings.append(box);
    }

    // ---------------------------------------------------------------- ne pas déranger, dans les réglages
    if (settings) {
      const box = make("div", "app-pet app-dnd");
      box.innerHTML = `<p class="monde-sound-head">Ne pas déranger</p>
        <label class="app-pet-row"><input type="checkbox" class="app-dnd-on" /><span>Plus de notifications ni de pastille, ton perso du bureau dort. Les autres voient une petite lune à côté de ton pseudo.</span></label>`;
      const check = $(".app-dnd-on", box);
      check.checked = dnd;
      check.addEventListener("change", () => setDnd(check.checked));
      dndListeners.push(() => { check.checked = dnd; });
      const keysRow = $(".app-keys-row", settings);
      if (keysRow) keysRow.before(box);
      else settings.append(box);
    }

    // ---------------------------------------------------------------- le perso sur le bureau, dans les réglages
    if (settings && Native?.pet) {
      const box = make("div", "app-pet");
      box.innerHTML = `<p class="monde-sound-head">Sur le bureau</p>
        <label class="app-pet-row"><input type="checkbox" class="app-pet-on" /><span>Quand l'appli est réduite, ton perso se promène sur la barre des tâches. Clic : retour au jeu ; clic droit : il se range.</span></label>`;
      const check = $(".app-pet-on", box);
      Native.pet().then((on) => { check.checked = on !== false; }).catch(() => {});
      check.addEventListener("change", () => { petOn = check.checked; if (!petOn) petHere = false; Native.pet(check.checked).catch(() => {}); });
      const keysRow = $(".app-keys-row", settings);
      if (keysRow) keysRow.before(box);
      else settings.append(box);
    }

    // ---------------------------------------------------------------- les cartes gardées sur le disque
    // Dans l'appli, les décors et les sons de toutes les cartes sont téléchargés une fois, doucement et un par un, en
    // fond : changer de carte ne les attend plus. Le cache de l'appli les garde (main.js). La liste est lue dans les
    // scripts du jeu eux-mêmes (les adresses /assets/… et ${DOSSIER}fichier.webp), elle suit donc les nouvelles cartes
    // toute seule ; ce qui est fabriqué autrement se garde la première fois qu'on le voit.
    const prepareMaps = async () => {
      const STORE = "kafapp-cartes";
      const WEEK = 7 * 864e5;
      let done = {};
      try { done = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch {}
      const FILE = /["'`]((?:\/(?:assets|monde)\/|\$\{[A-Za-z_$][\w$]*\})[^"'`\s]*?\.(?:webp|png|jpe?g|mp3|m4a|ogg|webm|mp4)(?:\?v=\d+)?)["'`]/g;
      const DIR = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*["'`](\/(?:assets|monde)\/[^"'`$]*\/)["'`]/g;
      const urls = new Set();
      const scripts = Array.from(document.scripts).filter(s => s.src && new URL(s.src).origin === location.origin && /^\/monde\/.+\.js$/.test(new URL(s.src).pathname));
      const key = "kafapp-catalogue-v1";
      let cache = {};
      try { cache = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch {}
      const next = Object.create(null);
      for (const script of scripts) {
        let text = "";
        const saved = cache[script.src];
        if (Array.isArray(saved) && saved.every(url => typeof url === "string" && /^\/(assets|monde)\//.test(url) && new URL(url, location.href).origin === location.origin)) {
          for (const url of saved) urls.add(url);
          next[script.src] = saved;
          continue;
        }
        try {
          const response = await fetch(script.src, { cache: "force-cache", priority: "low" });
          if (!response.ok) continue;
          text = await response.text();
        } catch { continue; }
        next[script.src] = [];
        const dirs = {};
        for (const [, name, dir] of text.matchAll(DIR)) dirs[name] = dir;
        for (const [, raw] of text.matchAll(FILE)) {
          const url = raw.replace(/^\$\{([A-Za-z_$][\w$]*)\}/, (_, name) => dirs[name] ?? "\u0000");
          if (!url.includes("\u0000") && !url.includes("${")) {
            urls.add(url);
            next[script.src].push(url);
          }
        }
      }
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      const now = Date.now();
      let fresh = 0;
      for (const url of urls) {
        if (now - (done[url] || 0) < WEEK) continue;
        try {
          const response = await fetch(url, { priority: "low" });
          if (response.ok) {
            // Vider le flux progressivement, sans retenir une vidéo entière en mémoire.
            const reader = response.body?.getReader();
            if (reader) while (!(await reader.read()).done) { /* cache Chromium */ }
            done[url] = Date.now();
          }
        } catch {}
        if (++fresh % 10 === 0) try { localStorage.setItem(STORE, JSON.stringify(done)); } catch {}
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      // Les anciennes versions (un ?v= monté depuis) sont oubliées.
      for (const url of Object.keys(done)) if (!urls.has(url)) delete done[url];
      try { localStorage.setItem(STORE, JSON.stringify(done)); } catch {}
      return { files: urls.size, fetched: fresh };
    };
    let warming;
    const warmMaps = () => warming ||= prepareMaps().finally(() => { warming = null; });
    if (Native && !navigator.connection?.saveData) setTimeout(() => warmMaps().catch(() => {}), 12000);
    window.kafappWarm = warmMaps;

    // ---------------------------------------------------------------- la palette
    const palette = buildPalette();
    window.KafBoussole?.mount();
    window.addEventListener("keydown", (event) => {
      if ($(".souvenir-veil, .wc-panel:not([hidden])")) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === "KeyK" || event.key === "k" || event.key === "K")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        palette.toggle();
      } else if (event.key === "F1") {
        event.preventDefault();
        palette.open();
      }
    }, true);
  }

  // ---------------------------------------------------------------- la palette (Ctrl+K)
  const fold = (text) => String(text).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  // ---------------------------------------------------------------- tout ce qu'on peut faire (palette et touches)
  // Une action a un id stable quand on peut la mettre sur une touche (smiley:3, danse:2, geste:1, son:…).
  const click = (selector) => () => $(selector)?.click();
  const say = (text) => () => { const field = $("#mondeInput"); if (!field) return; field.value = text; field.focus(); field.setSelectionRange(text.length, text.length); };
  const GLYPHS = { Aller: "🧭", Parler: "💬", Bouger: "💃", Danses: "🪩", Sons: "🔊", Réglages: "⚙️", Fenêtre: "🪟" };
  const DANCE_ICONS = ["✨", "🤖", "🪩", "⚡", "🌀", "🌙", "🤘", "💃", "🐇", "🌊", "🍭", "🎎"];
  function actions() {
    const list = [
      { id: "aller:carnet", group: "Aller", label: "Carnet d’exploration", words: "titres secrets lieux", run: () => window.WorldCarnet.open() },
      { id: "aller:agenda", group: "Aller", label: "Programme des spectacles", words: "agenda noel sapins cadeaux concerts rendez-vous", run: () => window.KafJeux?.agenda() },
      { id: "aller:jeux", group: "Aller", label: "Jeux libres", words: "activites records defis trophee", run: () => window.KafJeux?.open() },
      { id: "aller:photo", group: "Aller", label: "Prendre une photo", words: "souvenir capture image", run: () => window.WorldSouvenir.open() },
      { id: "aller:plan", group: "Aller", label: "Le plan du Kafmonde", hint: "Qui est où, tous les lieux", key: "M", words: "carte map lieux", run: click("#mondeCount") },
      { id: "aller:amis", group: "Aller", label: "Tes amis", hint: "En ligne, demandes, chuchoter", words: "ami friends", run: click("#mondeFriendsOpen") },
      { id: "aller:missions", group: "Aller", label: "Missions du jour", hint: "Trois par jour, des Kafpoints", words: "quete defi kp", run: click("#mondeMissionsOpen") },
      { id: "aller:xp", group: "Aller", label: "Ton expérience et le classement", hint: "XP, Kafpoints", words: "xp profil rang top", run: click("#mondeMe") },
      { id: "aller:sac", group: "Aller", label: "Ton sac à dos", hint: "Manger, boire", words: "inventaire bouffe boire faim soif sac", run: click("#mondeBagOpen") },
      { id: "aller:look", group: "Aller", label: "Ton apparence", hint: "Perso, habits, tenues", words: "look perso skin habits chapeau couleur", run: click("#mondeLookOpen") },
      { id: "aller:fil", group: "Aller", label: "Le fil du tchat", hint: "Relire ce qui s'est dit", words: "historique messages log", run: click("#mondeLogOpen") },
      { id: "aller:reglages", group: "Aller", label: "Son et réglages", words: "volume musique options parametres", run: click("#mondeSoundOpen") },
      { group: "Aller", label: "Assigner les touches", hint: "N'importe quelle touche, n'importe quelle action", words: "touches clavier raccourcis keybindings bind assigner chiffres pave numerique", run: () => Keys.open() },
      { group: "Aller", label: "Le carnet des commandes", hint: "L'aide", key: "H", words: "aide help touches controles", run: click("#mondeHelpOpen") },
      { group: "Aller", label: "Revoir le tuto", words: "tutoriel visite guide", run: click("#mondeHelpTour") },
      { group: "Parler", label: "Parler dans le lieu", key: "Entrée", words: "tchat chat ecrire dire", run: say("") },
      { group: "Parler", label: "Répondre au dernier chuchotement", hint: "/r", words: "chuchoter whisper mp prive", run: say("/r ") },
      { group: "Parler", label: "Changer mon statut", hint: "/statut", words: "statut status afk occupe pseudo", run: say("/statut ") },
      { id: "dire:love", group: "Parler", label: "!love — une aura d'amour", hint: "Une minute", words: "coeur amour", run: say("!love") },
      { id: "dire:prison", group: "Parler", label: "!prison — direct au cachot", hint: "Une minute aux Oubliettes", words: "cachot oubliettes", run: say("!prison") },
    ];
    const poses = window.WorldPoses;
    if (poses) {
      list.push({ id: "danse", group: "Bouger", label: poses.dancing() ? "Arrêter de danser" : "Danser", keyLabel: "Danser / arrêter", words: "danse dance", run: () => (poses.dancing() ? poses.stop() : poses.dance()) });
      (window.WorldPersos?.DANCES || []).forEach((dance, index) => list.push({ id: `danse:${index}`, group: "Danses", emoji: DANCE_ICONS[index], label: index ? `Danse : ${dance.label}` : "Danser à sa façon", words: `danse ${dance.short || ""}`, run: () => poses.dance(index) }));
      (window.WorldArt?.EMOTES || []).forEach((emote, index) => list.push({ id: `smiley:${index}`, group: "Smileys", label: `Smiley : ${emote.label}`, words: "emote tete visage", draw: (c) => window.WorldArt.drawEmoteIcon(c, index, 16, 16, 13), run: () => poses.emote(index) }));
      (window.WorldGestes?.LIST || []).forEach((geste, index) => geste && list.push({ id: `geste:${index}`, group: "Gestes", label: `Geste : ${geste.label}`, emoji: geste.short, hint: "Au joueur le plus proche", words: `geste ${geste.tag || ""}`, run: () => poses.gesture(index) }));
    }
    $$(".monde-pad").forEach((pad) => list.push({ id: `son:${fold(pad.textContent.trim())}`, group: "Sons", label: `Son : ${pad.textContent.trim()}`, words: "soundboard bruit", run: () => pad.click() }));
    const check = (id, on, off, words) => {
      const box = document.getElementById(id);
      if (box) list.push({ group: "Réglages", label: box.checked ? off : on, words, run: () => box.click() });
    };
    check("mondeNamesHide", "Masquer les pseudos", "Montrer les pseudos", "noms pseudo cacher");
    check("mondeBigText", "Gros textes", "Textes normaux", "taille police lisible");
    check("mondeLite", "Mode performance", "Qualité maximale", "fps lag rapide perf lite");
    list.push({id:"jeux",group:"Aller",label:"Jeux libres et rendez-vous",words:"activites peche glisse musique horaires",run:()=>window.KafJeux?.open()});
    check("mondeNetShow", "Afficher la connexion", "Cacher la connexion", "ping reseau latence");
    check("mondeSoundAlerts", "Sons des messages", "Couper les sons des messages", "clochette notification");
    const Dnd = window.kafappDnd;
    if (Dnd) list.push({ group: "Réglages", label: Dnd.get() ? "Quitter « Ne pas déranger »" : "Ne pas déranger", emoji: "🌙", words: "dnd occupe silence notifications lune pas deranger", run: () => Dnd.set(!Dnd.get()) });
    const mute = $("#mondeSoundMute");
    if (mute) list.push({ group: "Réglages", label: mute.textContent.trim() || "Couper le son", words: "muet silence son", run: () => mute.click() });
    for (const value of Frames.CHOICES) if (value !== Frames.get()) list.push({ group: "Réglages", label: value === "ecran" ? "Fluidité : au rythme de l'écran" : `Fluidité : ${value} images par seconde`, words: "fps hz images seconde fluide 144 60 30 frequence", run: () => Frames.set(value) });
    list.push({ group: "Fenêtre", label: html.classList.contains("kafapp-full") ? "Quitter le plein écran" : "Plein écran", key: "F11", words: "fullscreen ecran", run: toggleFullscreen });
    list.push({ group: "Fenêtre", label: "Actualiser le jeu", hint: "Sans perdre ta place", key: "F5", words: "recharger reload", run: click("#mondeRefresh") });
    // La touche de chaque action, d'après ce que le joueur a assigné.
    for (const item of list) if (item.id && Keys.slotOf(item.id)) item.key = Keys.slotOf(item.id);
    return list;
  }
  function glyphFor(item) {
    const glyph = make("span", "app-palette-glyph");
    if (item.draw) {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      try { item.draw(c.getContext("2d")); } catch {}
      glyph.append(c);
    } else glyph.textContent = item.emoji || GLYPHS[item.group] || "›";
    return glyph;
  }

  // ---------------------------------------------------------------- les touches
  // Autant de touches qu'on veut, chacune avec son action. On lit l'emplacement de la touche (event.code) : la rangée
  // du haut (« & » sur un AZERTY) et le pavé numérique sont des touches différentes. Le pavé sans action garde ce
  // qu'il fait dans le jeu (les smileys, 0 la danse).
  const Keys = (() => {
    // Les touches du jeu (marcher, sauter, courir, la roue, le plan, l'aide, trinquer, parler) ne se donnent pas.
    const RESERVED = {
      ArrowLeft: "marcher", ArrowRight: "marcher", ArrowUp: "sauter, grimper", ArrowDown: "agir", KeyA: "marcher", KeyQ: "marcher", KeyD: "marcher",
      KeyS: "agir", KeyW: "grimper", KeyZ: "grimper", Space: "sauter", ShiftLeft: "courir", ShiftRight: "courir", KeyE: "la roue",
      KeyM: "le plan", KeyH: "l'aide", KeyT: "trinquer", Enter: "parler", NumpadEnter: "parler", Escape: "fermer", Tab: "", F1: "la palette",
      F5: "actualiser", F11: "plein écran", F12: "", ControlLeft: "", ControlRight: "", AltLeft: "", AltRight: "", MetaLeft: "", MetaRight: "",
      CapsLock: "", Backspace: "", ContextMenu: "",
    };
    const STORE = "kafapp-touches-2";
    const defaults = () => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((digit, index) => ({ code: `Digit${digit}`, id: index < 9 ? `smiley:${index}` : "danse" }));
    let binds = defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (Array.isArray(saved)) binds = saved.filter((bind) => bind && typeof bind.code === "string" && !(bind.code in RESERVED)).map((bind) => ({ code: bind.code, id: String(bind.id || "") }));
      else {
        // L'ancienne version (une case par chiffre) : on garde ce qui avait été choisi.
        const old = JSON.parse(localStorage.getItem("kafapp-touches") || "null");
        if (old && typeof old === "object") binds = defaults().map((bind) => ({ ...bind, id: bind.code.slice(-1) in old ? String(old[bind.code.slice(-1)] || "") : bind.id }));
      }
    } catch {}
    const listeners = [];
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(binds)); } catch {} listeners.forEach((listener) => listener()); };
    // Le nom d'une touche tel qu'il est écrit sur le clavier (AZERTY : « & » pour la touche 1 de la rangée du haut).
    let layout = null;
    if (window.top === window) Promise.resolve().then(() => navigator.keyboard?.getLayoutMap?.()).then((map) => { if (!map) return; layout = map; listeners.forEach((listener) => listener()); if (panel && !panel.hidden) render(); }).catch(() => {});
    const FALLBACK = { Digit1: "&", Digit2: "é", Digit3: "\"", Digit4: "'", Digit5: "(", Digit6: "-", Digit7: "è", Digit8: "_", Digit9: "ç", Digit0: "à" };
    const NAMES = { Minus: ")", Equal: "=", BracketLeft: "^", BracketRight: "$", Semicolon: "m", Quote: "ù", Backslash: "*", Comma: ";", Period: ":", Slash: "!", IntlBackslash: "<", Backquote: "²", Insert: "Inser", Delete: "Suppr", Home: "Début", End: "Fin", PageUp: "Pg ↑", PageDown: "Pg ↓", NumpadAdd: "+", NumpadSubtract: "−", NumpadMultiply: "×", NumpadDivide: "÷", NumpadDecimal: "." };
    const cap = (code) => {
      const digit = /^Digit(\d)$/.exec(code);
      if (digit) return { main: layout?.get(code) || FALLBACK[code] || digit[1], sub: digit[1] };
      const pad = /^Numpad(\d)$/.exec(code);
      if (pad) return { main: pad[1], sub: "pavé" };
      if (/^Numpad/.test(code)) return { main: NAMES[code] || code.slice(6), sub: "pavé" };
      if (/^F\d+$/.test(code)) return { main: code, sub: "" };
      const key = layout?.get(code);
      if (key && key.trim()) return { main: key.toUpperCase(), sub: "" };
      if (/^Key[A-Z]$/.test(code)) return { main: code.slice(3), sub: "" };
      return { main: NAMES[code] || code, sub: "" };
    };
    // En une ligne, pour la barre et les bulles : « & », « P1 » (pavé), « F2 ».
    const short = (code) => {
      const { main, sub } = cap(code);
      return sub === "pavé" ? `P${main}` : main;
    };
    const find = (id) => actions().find((item) => item.id === id) || null;
    const slotOf = (id) => { const bind = binds.find((one) => one.id === id); return bind ? short(bind.code) : ""; };
    const has = (code) => binds.some((bind) => bind.code === code && bind.id);
    const run = (index) => {
      const bind = binds[index];
      const item = bind?.id && find(bind.id);
      if (!item) return;
      item.run();
      window.dispatchEvent(new CustomEvent("kafapp:slot", { detail: index }));
    };
    const runCode = (code) => run(binds.findIndex((bind) => bind.code === code && bind.id));
    // Glisser une case de la barre sur une autre : leurs actions s'échangent (les touches restent).
    const swap = (from, to) => {
      if (from === to || !binds[from] || !binds[to]) return;
      [binds[from].id, binds[to].id] = [binds[to].id, binds[from].id];
      save();
    };
    let panel = null;
    let picked = 0;
    let capturing = null;   // null, "new", ou l'index dont on change la touche

    function build(stage) {
      panel = make("section", "monde-panel app-keys");
      panel.id = "appKeys";
      panel.hidden = true;
      panel.setAttribute("aria-labelledby", "appKeysTitle");
      panel.innerHTML = `
        <header class="app-keys-head">
          <div><h2 id="appKeysTitle">Touches</h2><p>Autant de touches que tu veux, chacune avec son action. La rangée du haut (<kbd>&amp;</kbd> <kbd>é</kbd> <kbd>"</kbd>…) et le pavé numérique sont des touches à part.</p></div>
          <button class="monde-close" type="button" aria-label="Fermer">×</button>
        </header>
        <div class="app-keys-body">
          <div class="app-keys-left">
            <ol class="app-keys-slots" aria-label="Tes touches"></ol>
            <button class="app-keys-add" type="button"><span>+</span> Ajouter une touche</button>
          </div>
          <div class="app-keys-pick">
            <label class="app-keys-search"><input type="search" placeholder="Chercher une action à mettre sur la touche…" aria-label="Chercher une action" maxlength="40" /></label>
            <ul class="app-keys-list" role="listbox"></ul>
          </div>
        </div>
        <div class="app-keys-listen" hidden><div><b>Appuie sur une touche</b><small></small><button class="monde-button" type="button">Annuler</button></div></div>
        <footer class="app-keys-foot">
          <div class="app-keys-fixed"></div>
          <button class="monde-button app-keys-reset" type="button">Par défaut</button>
        </footer>`;
      stage.append(panel);
      $(".monde-close", panel).addEventListener("click", () => { listen(null); panel.hidden = true; });
      $(".app-keys-reset", panel).addEventListener("click", () => { binds = defaults(); picked = 0; save(); render(); });
      $(".app-keys-add", panel).addEventListener("click", () => listen("new"));
      $(".app-keys-listen .monde-button", panel).addEventListener("click", () => listen(null));
      const fixed = $(".app-keys-fixed", panel);
      for (const [keys, what] of [[["←", "→"], "marcher"], [["↑"], "sauter"], [["↓"], "agir"], [["Maj"], "courir"], [["E"], "la roue"], [["Entrée"], "parler"], [["M"], "le plan"], [["H"], "l'aide"], [[modifier + " K"], "la palette"]]) {
        const chip = make("span", "app-keys-chip");
        for (const key of keys) chip.append(make("kbd", "", key));
        chip.append(make("small", "", what));
        fixed.append(chip);
      }
      $(".app-keys-search input", panel).addEventListener("input", renderList);
      // Panneau ouvert : en écoute, la touche suivante est prise ; sinon une touche déjà donnée choisit sa ligne.
      window.addEventListener("keydown", (event) => {
        if (!panel || panel.hidden) return;
        if (capturing === null) {
          if (event.target?.closest?.("input")) return;
          const index = binds.findIndex((bind) => bind.code === event.code);
          if (index < 0) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          picked = index;
          render();
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        if (event.code === "Escape") return listen(null);
        if (/^(Control|Alt|Meta|Shift)/.test(event.code) && !(event.code in RESERVED && RESERVED[event.code])) return;
        if (event.code in RESERVED) {
          const why = RESERVED[event.code];
          $(".app-keys-listen small", panel).textContent = why ? `« ${event.key === " " ? "Espace" : event.key} » sert déjà à ${why} dans le jeu. Une autre ?` : "Celle-là, le jeu la garde. Une autre ?";
          return;
        }
        const existing = binds.findIndex((bind) => bind.code === event.code);
        if (capturing === "new") {
          if (existing >= 0) picked = existing;
          else { binds.push({ code: event.code, id: "" }); picked = binds.length - 1; }
        } else if (binds[capturing]) {
          if (existing >= 0 && existing !== capturing) { [binds[existing].code, binds[capturing].code] = [binds[capturing].code, binds[existing].code]; }
          else binds[capturing].code = event.code;
          picked = capturing;
        }
        save();
        listen(null);
        render();
        $(".app-keys-search input", panel).focus();
      }, true);
    }
    function listen(what) {
      capturing = what;
      const box = $(".app-keys-listen", panel);
      box.hidden = what === null;
      $(".app-keys-listen small", panel).textContent = what === "new" ? "Une lettre, un chiffre du haut ou du pavé, F2… Échap pour annuler." : "La nouvelle touche pour cette ligne. Échap pour annuler.";
      if (what !== null) document.activeElement?.blur?.();
    }
    function render() {
      if (!panel) return;
      const slots = $(".app-keys-slots", panel);
      slots.replaceChildren();
      picked = Math.max(0, Math.min(picked, binds.length - 1));
      binds.forEach((bind, index) => {
        const item = bind.id ? find(bind.id) : null;
        const row = make("li", "app-keys-row-item");
        const button = make("button", "app-keys-slot");
        button.type = "button";
        button.setAttribute("aria-pressed", String(index === picked));
        const key = make("span", "app-keys-cap");
        const { main, sub } = cap(bind.code);
        key.append(make("b", "", main));
        if (sub) key.append(make("small", "", sub));
        key.title = "Changer de touche";
        key.addEventListener("click", (event) => { event.stopPropagation(); picked = index; render(); listen(index); });
        const text = make("span", "app-keys-what");
        text.append(make("strong", "", item ? item.keyLabel || item.label : "Rien"), make("small", "", item ? item.group : "Choisis une action à droite"));
        button.append(key, item ? glyphFor(item) : make("span", "app-palette-glyph", "·"), text);
        button.addEventListener("click", () => { picked = index; render(); $(".app-keys-search input", panel).focus(); });
        const remove = make("button", "app-keys-remove", "×");
        remove.type = "button";
        remove.title = "Retirer cette touche";
        remove.setAttribute("aria-label", `Retirer la touche ${main}`);
        remove.addEventListener("click", () => { binds.splice(index, 1); if (picked >= index) picked = Math.max(0, picked - 1); save(); render(); });
        row.append(button, remove);
        slots.append(row);
      });
      if (!binds.length) slots.append(make("li", "app-palette-empty", "Aucune touche. Ajoutes-en une."));
      $(".app-keys-slot[aria-pressed=\"true\"]", panel)?.scrollIntoView({ block: "nearest" });
      renderList();
    }
    function renderList() {
      const list = $(".app-keys-list", panel);
      const words = fold($(".app-keys-search input", panel).value).split(/\s+/).filter(Boolean);
      // Ce qu'on met le plus sur une touche d'abord : smileys, danses, gestes, sons ; puis les lieux du menu.
      const ORDER = ["Smileys", "Bouger", "Danses", "Gestes", "Sons", "Parler", "Aller"];
      const all = actions()
        .filter((item) => item.id && (!words.length || words.every((word) => fold(`${item.label} ${item.group} ${item.words || ""}`).includes(word))))
        .map((item, order) => ({ item, order }))
        .sort((a, b) => ORDER.indexOf(a.item.group) - ORDER.indexOf(b.item.group) || a.order - b.order)
        .map((row) => row.item);
      list.replaceChildren();
      if (!binds.length) { list.append(make("li", "app-palette-empty", "Ajoute une touche à gauche, puis choisis ce qu'elle fait.")); return; }
      let group = "";
      for (const item of all) {
        if (item.group !== group) { group = item.group; list.append(make("li", "app-palette-group", group)); }
        const row = make("li", "app-palette-item");
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(binds[picked]?.id === item.id));
        const text = make("span", "app-palette-text");
        text.append(make("strong", "", item.keyLabel || item.label));
        if (item.hint) text.append(make("small", "", item.hint));
        row.append(glyphFor(item), text);
        const on = binds.filter((bind) => bind.id === item.id).map((bind) => short(bind.code)).join(" ");
        if (on) row.append(make("kbd", "", on));
        row.addEventListener("click", () => assign(item.id));
        list.append(row);
      }
      if (!all.length) list.append(make("li", "app-palette-empty", "Rien de ce nom."));
    }
    function assign(id) {
      if (!binds[picked]) return;
      binds[picked].id = id;
      save();
      // On passe à la touche suivante qui n'a rien, s'il y en a une.
      const free = binds.findIndex((bind, index) => index > picked && !bind.id);
      if (free >= 0) picked = free;
      render();
    }
    function open(index, add = false) {
      if (!panel) return;
      if (Number.isInteger(index)) picked = index;
      $(".app-keys-search input", panel).value = "";
      render();
      panel.hidden = false;
      if (add) listen("new");
    }
    return {
      build, open, run, runCode, has, slotOf, swap, short,
      list: () => binds.map((bind) => ({ ...bind, item: bind.id ? find(bind.id) : null })),
      onChange: (listener) => listeners.push(listener),
      isOpen: () => Boolean(panel && !panel.hidden),
    };
  })();

  function buildPalette() {
    const box = make("div", "app-palette");
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Palette d'actions");
    const card = make("div", "app-palette-card");
    const field = make("label", "app-palette-field");
    field.innerHTML = icon(ICONS.search, 18);
    const input = make("input");
    input.placeholder = "Que veux-tu faire ? Danser, plan, amis, smiley…";
    input.setAttribute("aria-label", "Rechercher une action");
    input.maxLength = 60;
    const esc = make("kbd", "", "Échap");
    field.append(input, esc);
    const list = make("ul", "app-palette-list");
    list.setAttribute("role", "listbox");
    const foot = make("p", "app-palette-foot");
    foot.innerHTML = "<span><kbd>↑</kbd><kbd>↓</kbd> choisir</span><span><kbd>Entrée</kbd> lancer</span><span><kbd>" + modifier + " K</kbd> ouvrir / fermer</span>";
    card.append(field, list, foot);
    box.append(card);
    document.body.append(box);

    let items = [];
    let shown = [];
    let index = 0;
    let before = null;
    const render = () => {
      const words = fold(input.value).split(/\s+/).filter(Boolean);
      // Sans recherche : tout, rangé par groupe. Avec : ce qui a le mot dans son nom d'abord (au début, mieux encore).
      const score = (item) => {
        const label = fold(item.label);
        let total = 0;
        for (const word of words) {
          if (label.startsWith(word)) total += 4;
          else if (label.includes(` ${word}`)) total += 3;
          else if (label.includes(word)) total += 2;
          else if (fold(`${item.group} ${item.hint || ""} ${item.words || ""}`).includes(word)) total += 1;
          else return 0;
        }
        return total;
      };
      shown = words.length
        ? items.map((item, order) => ({ item, order, s: score(item) })).filter((row) => row.s).sort((a, b) => b.s - a.s || a.order - b.order).map((row) => row.item).slice(0, 40)
        : items.slice(0, 80);
      index = Math.min(index, Math.max(0, shown.length - 1));
      list.replaceChildren();
      let group = "";
      shown.forEach((item, i) => {
        if (!words.length && item.group !== group) {
          group = item.group;
          list.append(make("li", "app-palette-group", group));
        }
        const row = make("li", "app-palette-item");
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(i === index));
        const text = make("span", "app-palette-text");
        text.append(make("strong", "", item.label));
        const hint = words.length ? [item.group, item.hint].filter(Boolean).join(" · ") : item.hint;
        if (hint) text.append(make("small", "", hint));
        row.append(glyphFor(item), text);
        if (item.key) row.append(make("kbd", "", item.key));
        row.addEventListener("pointermove", () => { if (index !== i) { index = i; mark(); } });
        row.addEventListener("click", () => run(i));
        list.append(row);
      });
      if (!shown.length) list.append(make("li", "app-palette-empty", "Rien de ce nom. Essaie « danse », « plan », « smiley »…"));
    };
    const mark = () => {
      $$(".app-palette-item", list).forEach((row, i) => row.setAttribute("aria-selected", String(i === index)));
      $$(".app-palette-item", list)[index]?.scrollIntoView({ block: "nearest" });
    };
    const run = (i) => {
      const item = shown[i];
      if (!item) return;
      close();
      setTimeout(() => { try { item.run(); } catch (error) { console.error(error); } }, 30);
    };
    const open = () => {
      if (!box.hidden) return;
      before = document.activeElement;
      items = actions();
      input.value = "";
      index = 0;
      render();
      box.hidden = false;
      requestAnimationFrame(() => input.focus());
    };
    const close = () => {
      if (box.hidden) return;
      box.hidden = true;
      input.blur();
      if (before && before !== document.body && before.isConnected && before.id !== "mondeInput") before.focus?.();
    };
    input.addEventListener("input", () => { index = 0; render(); });
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") { index = Math.min(shown.length - 1, index + 1); mark(); }
      else if (event.key === "ArrowUp") { index = Math.max(0, index - 1); mark(); }
      else if (event.key === "Enter") run(index);
      else if (event.key === "Escape") close();
      else if (event.key === "Tab") { index = (index + (event.shiftKey ? -1 : 1) + shown.length) % Math.max(1, shown.length); mark(); }
      else { event.stopPropagation(); return; }
      event.preventDefault();
      event.stopPropagation();
    });
    // Les touches tapées dans la palette ne font rien dans le jeu (ni marcher, ni ouvrir le plan).
    box.addEventListener("keyup", (event) => event.stopPropagation());
    box.addEventListener("pointerdown", (event) => { if (event.target === box) close(); });
    return { open, close, toggle: () => (box.hidden ? open() : close()), isOpen: () => !box.hidden };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start));
  else setTimeout(start);
})();
