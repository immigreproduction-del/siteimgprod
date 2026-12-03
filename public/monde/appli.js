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
  // sauf en plein écran où ils disparaissent.
  let fullButton = null;
  const frame = { frameless: Boolean(Native?.frameless), fullscreen: false, maximized: false, focused: true };
  function applyFrame(state = {}) {
    Object.assign(frame, state);
    html.classList.toggle("kafapp-frameless", frame.frameless);
    html.classList.toggle("kafapp-full", Boolean(frame.fullscreen || document.fullscreenElement));
    html.classList.toggle("kafapp-blur", !frame.focused);
    html.style.setProperty("--caption", frame.frameless && !frame.fullscreen ? "138px" : "0px");
    syncFullButton();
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
      if (sheet && lastSheet !== sheet.id) for (const id of SHEETS) if (id !== sheet.id) closePanel(document.getElementById(id));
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
    searchButton.innerHTML = `${icon(ICONS.search, 16)}<span>Rechercher</span><kbd>Ctrl K</kbd>`;
    searchButton.title = "Tout faire au clavier (Ctrl+K)";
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
    keysButton.title = "Touches : ce que font 1, 2, 3… 0";
    keysButton.setAttribute("aria-label", "Assigner les touches");
    keysButton.addEventListener("click", () => (Keys.isOpen() ? closePanel($("#appKeys")) : Keys.open()));
    const helpButton = $("#mondeHelpOpen");
    if (helpButton?.parentElement === tools) helpButton.before(keysButton);
    else tools?.append(keysButton);
    // Et une ligne dans les réglages.
    const settings = $("#mondeSound");
    if (settings) {
      const row = make("button", "monde-button app-keys-row");
      row.type = "button";
      row.innerHTML = `${icon(ICONS.keys, 18)}<span>Assigner les touches</span><small>1 2 3 … 0</small>`;
      row.addEventListener("click", () => Keys.open());
      settings.append(row);
    }

    // Les chiffres (rangée du haut ou pavé numérique) : l'action assignée. La roue ouverte garde les siens.
    document.addEventListener("keydown", (event) => {
      const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
      if (!digit || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target?.closest?.("input, textarea, select") || Keys.isOpen() || $(".app-palette:not([hidden])")) return;
      const wheelBox = $(".monde-wheel");
      if (wheelBox && !wheelBox.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      Keys.run(digit[1]);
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

    // ---------------------------------------------------------------- les bulles d'aide
    // Les titres des boutons deviennent de vraies bulles, tout de suite, avec la touche quand il y en a une.
    const KEYS = { mondeCount: "M", mondeHelpOpen: "H", "": "", mondeRefresh: "F5", mondeLogOpen: "Entrée", mondeEmotesOpen: "1 – 9", mondeLookOpen: "", mondeSoundOpen: "" };
    const tip = make("div", "app-tip");
    tip.hidden = true;
    document.body.append(tip);
    let tipFor = null;
    let tipTimer = 0;
    const showTip = (target) => {
      const text = target.dataset.tip;
      if (!text) return;
      const key = target.classList.contains("monde-dance") ? "0" : target === searchButton ? "" : KEYS[target.id] || "";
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
      if (target.title) { target.dataset.tip = target.title; target.removeAttribute("title"); }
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
    const noticeLine = (line) => {
      if (!away()) return;
      const whisper = line.classList.contains("is-whisper") && /te chuchote/.test(line.textContent);
      const friend = line.dataset.tone === "friend" && line.querySelector(".monde-line-action");
      if (!whisper && !friend) return;
      missed += 1;
      html.dataset.appMissed = String(missed);
      badge(missed);
      const name = $(".monde-line-name", line)?.textContent || "Kafmonde";
      if (whisper) Native?.notify?.(`${name} te chuchote`, lineText(line).replace(/^.*?te chuchote\s*:\s*/, ""), "whisper");
      else Native?.notify?.("Demande d'ami", lineText(line), "friends");
    };
    Native?.onOpen?.((tag) => { if (tag === "friends") $("#mondeFriendsOpen")?.click(); else $("#mondeInput")?.focus(); });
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
        "<kbd>Ctrl</kbd><kbd>K</kbd> ou <kbd>F1</kbd> : la palette, pour tout faire au clavier (danses, smileys, gestes, lieux du menu, réglages).",
        "Roue des expressions (<kbd>E</kbd> ou clic droit) : vise avec la souris, clique n'importe où dans la direction choisie.",
        "<kbd>1</kbd> à <kbd>0</kbd> (rangée du haut ou pavé numérique) : l'action que tu leur donnes dans <b>Touches</b> (l'icône du clavier, en haut).",
        "<kbd>F11</kbd> plein écran · <kbd>F5</kbd> actualiser · <kbd>Ctrl</kbd><kbd>+</kbd> / <kbd>Ctrl</kbd><kbd>−</kbd> la taille de tout.",
        "Appli en arrière-plan : un chuchotement ou une demande d'ami t'arrive en notification Windows, avec une pastille sur l'icône.",
      ]) {
        const item = document.createElement("li");
        item.innerHTML = html;
        list.append(item);
      }
      helpFoot.before(title, list);
    }

    // ---------------------------------------------------------------- la palette
    const palette = buildPalette();
    window.addEventListener("keydown", (event) => {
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
      { id: "aller:plan", group: "Aller", label: "Le plan du Kafmonde", hint: "Qui est où, tous les lieux", key: "M", words: "carte map lieux", run: click("#mondeCount") },
      { id: "aller:amis", group: "Aller", label: "Tes amis", hint: "En ligne, demandes, chuchoter", words: "ami friends", run: click("#mondeFriendsOpen") },
      { id: "aller:missions", group: "Aller", label: "Missions du jour", hint: "Trois par jour, des Kafpoints", words: "quete defi kp", run: click("#mondeMissionsOpen") },
      { id: "aller:xp", group: "Aller", label: "Ton expérience et le classement", hint: "XP, Kafpoints", words: "xp profil rang top", run: click("#mondeMe") },
      { id: "aller:sac", group: "Aller", label: "Ton sac à dos", hint: "Manger, boire", words: "inventaire bouffe boire faim soif sac", run: click("#mondeBagOpen") },
      { id: "aller:look", group: "Aller", label: "Ton apparence", hint: "Perso, habits, tenues", words: "look perso skin habits chapeau couleur", run: click("#mondeLookOpen") },
      { id: "aller:fil", group: "Aller", label: "Le fil du tchat", hint: "Relire ce qui s'est dit", words: "historique messages log", run: click("#mondeLogOpen") },
      { id: "aller:reglages", group: "Aller", label: "Son et réglages", words: "volume musique options parametres", run: click("#mondeSoundOpen") },
      { group: "Aller", label: "Assigner les touches", hint: "Ce que font 1, 2, 3… 0", words: "touches clavier raccourcis keybindings bind assigner chiffres", run: () => Keys.open() },
      { group: "Aller", label: "Le carnet des commandes", hint: "L'aide", key: "H", words: "aide help touches controles", run: click("#mondeHelpOpen") },
      { group: "Aller", label: "Revoir le tuto", words: "tutoriel visite guide", run: click("#mondeHelpTour") },
      { group: "Parler", label: "Parler dans le lieu", key: "Entrée", words: "tchat chat ecrire dire", run: say("") },
      { group: "Parler", label: "Répondre au dernier chuchotement", hint: "/r", words: "chuchoter whisper mp prive", run: say("/r ") },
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
    check("mondeNetShow", "Afficher la connexion", "Cacher la connexion", "ping reseau latence");
    check("mondeSoundAlerts", "Sons des messages", "Couper les sons des messages", "clochette notification");
    const mute = $("#mondeSoundMute");
    if (mute) list.push({ group: "Réglages", label: mute.textContent.trim() || "Couper le son", words: "muet silence son", run: () => mute.click() });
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

  // ---------------------------------------------------------------- les touches 1 à 0
  // Chaque chiffre lance l'action qu'on lui a donnée. La rangée du haut compte comme le pavé numérique : sur un
  // clavier AZERTY, « & » est la touche 1 (on lit l'emplacement de la touche, pas le caractère).
  const Keys = (() => {
    const SLOTS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
    const AZERTY = { 1: "&", 2: "é", 3: "\"", 4: "'", 5: "(", 6: "-", 7: "è", 8: "_", 9: "ç", 0: "à" };
    const STORE = "kafapp-touches";
    const defaults = () => ({ ...Object.fromEntries(SLOTS.slice(0, 9).map((slot, index) => [slot, `smiley:${index}`])), 0: "danse" });
    let binds = defaults();
    try { binds = { ...binds, ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch {}
    const save = () => { try { localStorage.setItem(STORE, JSON.stringify(binds)); } catch {} };
    const slotOf = (id) => SLOTS.find((slot) => binds[slot] === id) || "";
    const find = (id) => actions().find((item) => item.id === id) || null;
    const run = (slot) => { const item = binds[slot] && find(binds[slot]); if (item) item.run(); };
    let panel = null;
    let picked = "1";

    function build(stage) {
      panel = make("section", "monde-panel app-keys");
      panel.id = "appKeys";
      panel.hidden = true;
      panel.setAttribute("aria-labelledby", "appKeysTitle");
      panel.innerHTML = `
        <header class="app-keys-head">
          <div><h2 id="appKeysTitle">Touches</h2><p>Donne une action à chaque chiffre. La rangée du haut du clavier (<kbd>&amp;</kbd> <kbd>é</kbd> <kbd>"</kbd>…) et le pavé numérique font la même chose.</p></div>
          <button class="monde-close" type="button" aria-label="Fermer">×</button>
        </header>
        <div class="app-keys-body">
          <ol class="app-keys-slots" aria-label="Les touches"></ol>
          <div class="app-keys-pick">
            <label class="app-keys-search"><input type="search" placeholder="Chercher une action à mettre sur la touche…" aria-label="Chercher une action" maxlength="40" /></label>
            <ul class="app-keys-list" role="listbox"></ul>
          </div>
        </div>
        <footer class="app-keys-foot">
          <div class="app-keys-fixed"></div>
          <button class="monde-button app-keys-reset" type="button">Par défaut</button>
        </footer>`;
      stage.append(panel);
      $(".monde-close", panel).addEventListener("click", () => { panel.hidden = true; });
      $(".app-keys-reset", panel).addEventListener("click", () => { binds = defaults(); save(); render(); });
      const fixed = $(".app-keys-fixed", panel);
      for (const [keys, what] of [[["←", "→"], "marcher"], [["↑"], "sauter"], [["↓"], "agir"], [["E"], "la roue"], [["Entrée"], "parler"], [["M"], "le plan"], [["H"], "l'aide"], [["Ctrl K"], "la palette"]]) {
        const chip = make("span", "app-keys-chip");
        for (const key of keys) chip.append(make("kbd", "", key));
        chip.append(make("small", "", what));
        fixed.append(chip);
      }
      $(".app-keys-search input", panel).addEventListener("input", renderList);
      // Panneau ouvert : taper un chiffre choisit sa touche (hors du champ de recherche).
      document.addEventListener("keydown", (event) => {
        if (panel.hidden || event.target?.closest?.("input")) return;
        const digit = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
        if (!digit) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        picked = digit[1];
        render();
      }, true);
    }
    function render() {
      if (!panel) return;
      const slots = $(".app-keys-slots", panel);
      slots.replaceChildren();
      for (const slot of SLOTS) {
        const item = binds[slot] && find(binds[slot]);
        const row = make("li");
        const button = make("button", "app-keys-slot");
        button.type = "button";
        button.setAttribute("aria-pressed", String(slot === picked));
        const cap = make("span", "app-keys-cap");
        cap.append(make("b", "", slot), make("small", "", AZERTY[slot]));
        const text = make("span", "app-keys-what");
        text.append(make("strong", "", item ? item.keyLabel || item.label : "Rien"), make("small", "", item ? item.group : "Touche libre"));
        button.append(cap, item ? glyphFor(item) : make("span", "app-palette-glyph", "·"), text);
        button.addEventListener("click", () => { picked = slot; render(); $(".app-keys-search input", panel).focus(); });
        row.append(button);
        slots.append(row);
      }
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
      const none = make("li", "app-palette-item app-keys-none");
      const noneText = make("span", "app-palette-text");
      noneText.append(make("strong", "", "Ne rien faire"), make("small", "", "La touche reste libre"));
      none.append(make("span", "app-palette-glyph", "∅"), noneText);
      none.addEventListener("click", () => assign(""));
      if (!words.length) list.append(none);
      let group = "";
      for (const item of all) {
        if (item.group !== group) { group = item.group; list.append(make("li", "app-palette-group", group)); }
        const row = make("li", "app-palette-item");
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(binds[picked] === item.id));
        const text = make("span", "app-palette-text");
        text.append(make("strong", "", item.keyLabel || item.label));
        if (item.hint) text.append(make("small", "", item.hint));
        row.append(glyphFor(item), text);
        const on = slotOf(item.id);
        if (on) row.append(make("kbd", "", on));
        row.addEventListener("click", () => assign(item.id));
        list.append(row);
      }
      if (!all.length) list.append(make("li", "app-palette-empty", "Rien de ce nom."));
    }
    function assign(id) {
      // Une action n'a qu'une touche : si elle en avait une autre, celle-ci se libère.
      if (id) for (const slot of SLOTS) if (binds[slot] === id) binds[slot] = "";
      binds[picked] = id;
      save();
      const next = SLOTS[(SLOTS.indexOf(picked) + 1) % SLOTS.length];
      picked = next;
      render();
      $(".app-keys-slot[aria-pressed=\"true\"]", panel)?.classList.add("is-next");
    }
    function open(slot) {
      if (!panel) return;
      if (slot) picked = slot;
      $(".app-keys-search input", panel).value = "";
      render();
      panel.hidden = false;
    }
    return { build, open, run, slotOf, isOpen: () => Boolean(panel && !panel.hidden) };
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
    foot.innerHTML = "<span><kbd>↑</kbd><kbd>↓</kbd> choisir</span><span><kbd>Entrée</kbd> lancer</span><span><kbd>Ctrl K</kbd> ouvrir / fermer</span>";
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
