// Kafmonde sur téléphone : une interface à part, debout comme couché (mobile.css).
// Chargé avant app.js : il dit si l'écran est tactile (html.is-touch) et si c'est un téléphone (html.is-phone),
// puis, sur téléphone, range l'en-tête de l'ordinateur dans une barre compacte et ajoute des onglets et un menu
// qui ouvrent les mêmes panneaux (on clique sur les vrais boutons, cachés : rien n'est dupliqué).
//   is-port : debout. En-tête, scène sur toute la largeur, fil du tchat, champ, manette, onglets.
//   is-land : couché. La scène prend toute la hauteur ; les onglets en colonnes sur les côtés, la manette dans
//             les coins bas, le tchat s'ouvre en haut (au-dessus du clavier).
// ?tactile : fait comme un téléphone sur ordinateur (essais) ; ?tactile=tablette : écran tactile seulement.
(() => {
  const html = document.documentElement;
  const ua = navigator.userAgent || "";
  // Tactile, téléphone : décidé avant la première image (ouverture.js).
  const { touch, phone } = window.MondeOuverture;

  const $ = (selector) => document.querySelector(selector);
  const typing = () => document.activeElement?.matches?.("input, textarea, [contenteditable]");
  let orient = null;
  // Debout ou couché. Pendant qu'on écrit, le clavier écrase la hauteur : on garde l'orientation d'avant.
  function orientation() {
    if (!phone) return null;
    if (!(orient && typing())) orient = innerWidth > innerHeight ? "land" : "port";
    html.classList.toggle("is-land", orient === "land");
    html.classList.toggle("is-port", orient === "port");
    return orient;
  }
  orientation();
  window.MondeMobile = { touch, phone, orientation, typing: () => phone && typing() };
  // Sur iOS, la sélection peut commencer avant contextmenu, notamment au double appui pour courir.
  // Seule la manette fonctionne entièrement par pointerdown/up. La scène et les actions gardent leur clic.
  if (touch && (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))) {
    const bloque = (event) => event.preventDefault();
    $("#mondeMove")?.addEventListener("touchstart", bloque, { passive: false });
    for (const zone of [$("#mondeCanvas"), $("#mondeMove"), $("#mondeAction")]) {
      zone?.addEventListener("selectstart", bloque);
      zone?.addEventListener("dblclick", bloque);
      zone?.addEventListener("contextmenu", bloque);
    }
  }
  if (!phone) return;

  // ---------- Vibrations ----------
  // Dans l'app Android, les effets fins du téléphone ; dans un navigateur Android, une vibration très courte. Sur iPhone,
  // seulement les appuis sur l'interface (« tap ») : iOS ne l'accepte que là. Un réglage les coupe.
  const VIBES = "monde-vibrations";
  let vibes = true;
  try { vibes = localStorage.getItem(VIBES) !== "0"; } catch {}
  const host = (() => { try { return parent !== window && parent.document ? parent : null; } catch { return null; } })();
  const iphone = /iPhone|iPad|iPod/.test(ua);
  const canVibrate = () => Boolean(host?.ImmigreNative?.haptic || (iphone ? host?.ImmigreFx?.haptic : navigator.vibrate));
  function haptic(kind = "selection", tap = false) {
    if (!vibes || document.hidden) return;
    try {
      const native = host?.ImmigreNative?.haptic;
      if (native) Promise.resolve(native(kind)).catch(() => {});
      else if (iphone) { if (tap) Promise.resolve(host?.ImmigreFx?.haptic?.("light")).catch(() => {}); }
      else navigator.vibrate?.(kind === "selection" ? 8 : kind === "light" ? 14 : 24);
    } catch {}
  }
  window.MondeMobile.haptic = haptic;

  // ---------- Ranger l'en-tête ----------
  // Mon niveau (XP, Kafpoints) et la faim / la soif passent dans la barre du téléphone.
  const stats = $("#mhudStats");
  const needs = $("#mondeNeeds");
  const me = $("#mondeMe");
  if (needs) stats.append(needs);
  if (me) stats.append(me);

  // Ce que l'en-tête affichait : le lieu, les présents, les pastilles (amis, sac, tchat).
  const mirror = (source, target, read) => {
    if (!source || !target) return;
    const copy = () => read(source, target);
    copy();
    new MutationObserver(copy).observe(source, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  };
  const text = (source, target) => { target.textContent = source.textContent.trim(); };
  const badge = (source, target) => { target.hidden = source.hidden || !source.textContent.trim(); target.textContent = source.textContent.trim(); };
  mirror($("#mondeMapName"), $("#mhudPlace"), text);
  mirror($("#mondeCountN"), $("#mhudCount"), text);
  mirror($("#mondeFriendsBadge"), $("#mtabFriendsBadge"), badge);
  mirror($("#mondeBagCount"), $("#mtabBagBadge"), badge);
  mirror($("#mondeLogBadge"), $("#mtabChatBadge"), badge);

  // ---------- Onglets et menu ----------
  const root = $("#monde");
  const menu = $("#mmenu");
  const backdrop = $("#mhudBackdrop");
  const side = $("#mondeSide");
  // Les grands panneaux : sur téléphone, des feuilles qui montent du bas (debout) ou glissent de la droite (couché).
  const SHEETS = ["#mondeLook", "#mondeSound", "#mondeHelp", "#mondeBag", "#mondeBar", "#mondeShelf", "#mondePlan", "#mondeFriends",
    "#mondeProfile", "#mondeCard", "#mondeAppli", "#mondeDuel", "#mondeMissions", "#mondeMeteo", ".monde-regie"];
  const openSheet = () => SHEETS.map((selector) => $(selector)).find((panel) => panel && !panel.hidden);

  function closeAll() {
    menu.hidden = true;
    root.classList.remove("m-emotes");
    if (openSheet()) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    sync();
  }
  // Un panneau à la fois : on ferme ce qui est ouvert, puis on clique sur le vrai bouton.
  const press = (selector) => { closeAll(); setTimeout(() => $(selector)?.click(), 0); };
  const ACTIONS = {
    menu: () => { const open = menu.hidden; closeAll(); menu.hidden = !open; sync(); },
    close: closeAll,
    plan: () => press("#mondeCount"),
    friends: () => press("#mondeFriendsOpen"),
    missions: () => press("#mondeMissionsOpen"),
    meteo: () => press("#mondeMeteoOpen"),
    bag: () => press("#mondeBagOpen"),
    look: () => press("#mondeLookOpen"),
    sound: () => press("#mondeSoundOpen"),
    help: () => press("#mondeHelpOpen"),
    profile: () => press("#mondeMe"),
    refresh: () => { closeAll(); $("#mondeRefresh")?.click(); },
    quit: () => { closeAll(); $("#mondeBack")?.click(); },
    emotes: () => { const open = !root.classList.contains("m-emotes"); closeAll(); root.classList.toggle("m-emotes", open); sync(); },
    // Couché : le fil du tchat et le champ s'ouvrent en haut ; debout, ils sont toujours là, on va au champ.
    chat: () => {
      if (orient === "port") { closeAll(); $("#mondeInput")?.focus(); return; }
      const open = !root.classList.contains("m-chat");
      closeAll();
      root.classList.toggle("m-chat", open);
      const log = $("#mondeLogOpen");
      if (log && (log.getAttribute("aria-expanded") === "true") !== open) log.click();
      if (open) $("#mondeInput")?.focus();
      sync();
    },
  };
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-m]");
    if (!button || !(button.closest("#mtabs") || button.closest("#mmenu") || button.closest(".m-side-head"))) return;
    haptic("selection", true);
    ACTIONS[button.dataset.m]?.();
  });
  $("#mhudBack").addEventListener("click", () => ACTIONS.quit());
  backdrop.addEventListener("click", () => leave());
  // Une émote, un geste, un son ou la danse choisis : la feuille se referme.
  side?.addEventListener("click", (event) => {
    if (!root.classList.contains("m-emotes")) return;
    const button = event.target.closest("button");
    if (!button || button.closest(".m-side-head")) return;
    haptic("light", true);
    // Les danses et les sons s'enchaînent : la feuille, basse, reste là et on voit son perso au-dessus.
    if (side.dataset.cat !== "danses" && side.dataset.cat !== "sons" && !button.matches("#mondeEmotesOpen, .monde-gestes-open")) setTimeout(closeAll, 120);
  });

  // Le fond assombri derrière une feuille ouverte, et l'onglet allumé qui va avec.
  let planShown = false;
  function sync() {
    const panel = openSheet();
    // Le plan qui s'ouvre : on fait défiler la rue jusqu'à l'endroit où je suis.
    const plan = panel?.id === "mondePlan";
    if (plan && !planShown) requestAnimationFrame(() => $("#mondePlan [data-here='true']")?.scrollIntoView({ block: "nearest", inline: "center" }));
    planShown = plan;
    const emotes = root.classList.contains("m-emotes");
    const sheet = Boolean(panel) || !menu.hidden || emotes;
    root.classList.toggle("m-sheet", sheet);
    backdrop.hidden = !sheet;
    const current = !menu.hidden ? "menu" : emotes ? "emotes" : root.classList.contains("m-chat") ? "chat"
      : panel?.id === "mondePlan" ? "plan" : panel?.id === "mondeFriends" ? "friends" : panel?.id === "mondeBag" ? "bag" : panel?.id === "mondeLook" ? "look" : "";
    for (const tab of document.querySelectorAll("#mtabs [data-m]")) tab.classList.toggle("is-on", tab.dataset.m === current);
  }
  // ---------- Émotes : une rubrique à la fois ----------
  // La feuille ne prend que le bas de l'écran : le perso reste visible pendant qu'on choisit.
  if (side) {
    const CATS = [["smileys", "Smileys"], ["danses", "Danses"], ["gestes", "Gestes"], ["sons", "Sons"], ["statut", "Statut"]];
    const head = document.createElement("header");
    head.className = "m-side-head";
    const chips = document.createElement("div");
    chips.className = "m-chips";
    chips.setAttribute("role", "tablist");
    const pick = (cat) => {
      side.dataset.cat = cat;
      side.scrollTop = 0;
      for (const chip of chips.children) {
        chip.setAttribute("aria-selected", String(chip.dataset.cat === cat));
        if (chip.dataset.cat === cat) chips.scrollLeft = chip.offsetLeft - chips.offsetLeft - 60;
      }
      try { localStorage.setItem("monde-emotes-rubrique", cat); } catch {}
    };
    for (const [cat, label] of CATS) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.dataset.cat = cat;
      chip.setAttribute("role", "tab");
      chip.textContent = label;
      chip.addEventListener("click", () => { haptic("selection", true); pick(cat); });
      chips.append(chip);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "monde-close";
    close.dataset.m = "close";
    close.setAttribute("aria-label", "Fermer");
    close.textContent = "×";
    head.append(chips, close);
    side.prepend(head);
    let last = "";
    try { last = localStorage.getItem("monde-emotes-rubrique") || ""; } catch {}
    pick(CATS.some(([cat]) => cat === last) ? last : "smileys");
  }

  // Une feuille sans croix (Son et réglages, sur ordinateur un menu déroulant) : on lui en met une.
  for (const selector of SHEETS) {
    const panel = $(selector);
    if (!panel || panel.querySelector(":scope > .monde-close, :scope > header .monde-close")) continue;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "monde-close mhud-sheet-close";
    close.setAttribute("aria-label", "Fermer");
    close.textContent = "×";
    close.addEventListener("click", closeAll);
    panel.prepend(close);
  }
  // ---------- Fermer une feuille d'un glissement ----------
  // Debout, vers le bas ; couché, vers la droite. Elle suit le doigt, puis part (assez loin, ou d'un coup sec) ou revient.
  const sheetNow = () => openSheet() || (!menu.hidden ? menu : root.classList.contains("m-emotes") ? side : null);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let leaving = null;
  function leave(panel = sheetNow(), from = 0) {
    if (leaving) return;
    // « Réduire les animations » : elle se ferme d'un coup, remise à sa place pour la prochaine fois.
    if (!panel || calm.matches || !panel.animate) {
      if (panel) panel.style.transform = panel.style.animation = "";
      return closeAll();
    }
    const axis = orient === "land" ? "X" : "Y";
    leaving = panel.animate([{ transform: `translate${axis}(${from}px)` }, { transform: `translate${axis}(100%)` }], { duration: from ? 150 : 190, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" });
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190 });
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      panel.style.transform = "";
      closeAll();
      leaving?.cancel();
      leaving = null;
    };
    leaving.onfinish = end;
    setTimeout(end, 260);
    setTimeout(() => { panel.style.animation = ""; }, 300);
  }
  let drag = null;
  // Un panneau qui se redessine (Missions, chaque seconde) enlève l'élément touché sous le doigt : ses événements ne remontent
  // alors plus jusqu'ici. On les écoute aussi sur lui, pour ce cas-là seulement.
  const follow = (target, on) => {
    const act = on ? "addEventListener" : "removeEventListener";
    target[act]("touchmove", orphan, { passive: false });
    target[act]("touchend", orphan);
    target[act]("touchcancel", orphan);
  };
  function orphan(event) {
    if (!event.currentTarget.isConnected) (event.type === "touchmove" ? pull : drop)(event);
    if (event.type !== "touchmove") follow(event.currentTarget, false);
  }
  const scrolls = (node, axis) => { const style = getComputedStyle(node); return /auto|scroll/.test(axis === "X" ? style.overflowX : style.overflowY); };
  root.addEventListener("touchstart", (event) => {
    drag = null;
    const panel = sheetNow();
    if (!panel || leaving || event.touches.length !== 1 || !panel.contains(event.target)) return;
    if (event.target.closest("input, textarea, select, .monde-photo")) return;
    const land = orient === "land";
    // Une liste déjà défilée remonte d'abord ; elle ne ferme la feuille qu'arrivée en haut.
    for (let node = event.target; node && node !== panel.parentElement; node = node.parentElement) {
      if (land ? node.scrollLeft > 0 && scrolls(node, "X") : node.scrollTop > 0 && scrolls(node, "Y")) return;
    }
    const touch0 = event.touches[0];
    drag = { panel, land, x: touch0.clientX, y: touch0.clientY, at: event.timeStamp, by: 0, on: false };
    follow(event.target, true);
  }, { passive: true });
  function pull(event) {
    if (!drag) return;
    const dx = event.touches[0].clientX - drag.x;
    const dy = event.touches[0].clientY - drag.y;
    const [main, cross] = drag.land ? [dx, dy] : [dy, dx];
    if (!drag.on) {
      if (Math.abs(main) < 5 && Math.abs(cross) < 5) return;
      if (main <= 0 || Math.abs(cross) > main) { drag = null; return; }
      drag.on = true;
      drag.start = main;
      drag.panel.style.animation = "none";
      drag.panel.getAnimations?.().forEach((animation) => animation.cancel());
    }
    if (event.cancelable) event.preventDefault();
    drag.by = Math.max(0, main - drag.start);
    drag.panel.style.transform = drag.land ? `translateX(${drag.by}px)` : `translateY(${drag.by}px)`;
  }
  function drop(event) {
    const last = drag;
    drag = null;
    if (!last?.on) return;
    const speed = last.by / Math.max(1, event.timeStamp - last.at);
    if (event.type === "touchend" && (last.by > Math.min(110, (last.land ? last.panel.offsetWidth : last.panel.offsetHeight) * 0.35) || (speed > 0.55 && last.by > 30))) { haptic("selection", true); leave(last.panel, last.by); return; }
    last.panel.animate?.([{ transform: last.panel.style.transform }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.2, .9, .3, 1)" });
    last.panel.style.transform = "";
  }

  // Écoutés d'avance sur toute la page : le navigateur décide dès le premier contact s'il peut faire défiler sans nous attendre.
  root.addEventListener("touchmove", pull, { passive: false });
  root.addEventListener("touchend", drop, { passive: true });
  root.addEventListener("touchcancel", drop, { passive: true });

  // ---------- L'ambiance du lieu ----------
  // Une copie minuscule de la scène, étirée derrière toute l'interface : l'étirement la floute tout seul. La forêt teinte
  // l'écran de vert, la Kafboîte de rose… Refaite à l'arrivée dans un lieu, puis de temps en temps (le jour tombe).
  const glow = document.createElement("canvas");
  glow.className = "m-ambiance";
  glow.setAttribute("aria-hidden", "true");
  document.body.prepend(glow);
  const glowCtx = glow.getContext("2d");
  // Réduite en deux temps : d'un coup, quelques points au hasard donneraient des rayures au lieu d'une moyenne.
  const half = document.createElement("canvas").getContext("2d");
  const scene = $("#mondeCanvas");
  const tint = (alpha) => {
    if (document.hidden || !scene?.width || !glowCtx) return;
    // Debout, seule la partie de la scène qui est à l'écran est dessinée : on ne copie qu'elle.
    const rect = scene.getBoundingClientRect();
    const k = scene.width / (rect.width || 1);
    const x = Math.max(0, -rect.left) * k;
    const width = Math.min(scene.width - x, innerWidth * k);
    if (!(width > 1)) return;
    const [cols, rows] = orient === "land" ? [10, 6] : [4, 7];
    if (glow.width !== cols) { glow.width = cols; glow.height = rows; alpha = 1; }
    half.canvas.width = cols * 8;
    half.canvas.height = rows * 8;
    half.imageSmoothingQuality = glowCtx.imageSmoothingQuality = "high";
    glowCtx.globalAlpha = alpha;
    try {
      half.drawImage(scene, x, 0, width, scene.height, 0, 0, cols * 8, rows * 8);
      glowCtx.drawImage(half.canvas, 0, 0, cols, rows);
    } catch {}
  };
  const arrived = () => { for (const [wait, alpha] of [[700, 0.5], [1300, 0.6], [2200, 0.7], [3600, 1]]) setTimeout(tint, wait, alpha); };
  arrived();
  new MutationObserver(arrived).observe($("#mondeMapName"), { childList: true, characterData: true, subtree: true });
  setInterval(tint, 12_000, 0.5);

  // ---------- Le fil du tchat, en grand ----------
  // Debout, le fil n'a que quelques lignes : un appui dessus l'ouvre par-dessus la scène, un autre le replie.
  const feed = $("#mondeHistory");
  const tall = (open) => {
    if (root.classList.contains("m-feed") === open) return;
    root.classList.toggle("m-feed", open);
    if (feed) feed.scrollTop = feed.scrollHeight;
  };
  feed?.addEventListener("click", (event) => {
    if (orient !== "port" || event.target.closest("button, a") || String(getSelection() || "")) return;
    haptic("selection", true);
    tall(!root.classList.contains("m-feed"));
  });
  $("#mondeStage")?.addEventListener("pointerdown", () => tall(false), { passive: true });
  $("#mondeMove")?.addEventListener("pointerdown", () => tall(false), { passive: true });

  // Le fil change de taille (clavier, rotation) : il reste sur le dernier message, sauf si on relisait plus haut.
  if (feed && window.ResizeObserver) {
    let low = true;
    let height = 0;
    feed.addEventListener("scroll", () => { if (feed.clientHeight === height) low = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40; }, { passive: true });
    new ResizeObserver(() => {
      height = feed.clientHeight;
      if (low) feed.scrollTop = feed.scrollHeight;
    }).observe(feed);
  }

  // Apparence : la rubrique choisie revient au milieu de la rangée.
  $("#mondeLook")?.addEventListener("click", (event) => {
    const tab = event.target.closest("button");
    if (!tab) return;
    haptic("selection", true);
    if (tab.matches(".monde-look-tabs button")) tab.scrollIntoView({ block: "nearest", inline: "center", behavior: calm.matches ? "auto" : "smooth" });
  });

  // Le réglage des vibrations, dans « Son et réglages ».
  if (canVibrate()) {
    const row = document.createElement("label");
    row.className = "monde-sound-row";
    const label = document.createElement("span");
    label.textContent = "Vibrations";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = vibes;
    box.addEventListener("change", () => {
      vibes = box.checked;
      try { localStorage.setItem(VIBES, vibes ? "1" : "0"); } catch {}
      haptic("light", true);
    });
    row.append(label, box);
    $("#mondeNetShow")?.closest("label")?.before(row);
  }

  const watch = new MutationObserver(sync);
  for (const selector of SHEETS) { const panel = $(selector); if (panel) watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] }); }
  // Les panneaux créés plus tard (la régie du studio…) : on regarde aussi la scène.
  watch.observe($("#mondeStage"), { childList: true });
  // Le tchat couché se referme quand on a fini d'écrire et que le fil est replié.
  $("#mondeHistory") && new MutationObserver(() => {
    if (orient === "land" && $("#mondeHistory").hidden && root.classList.contains("m-chat") && !typing()) { root.classList.remove("m-chat"); sync(); }
  }).observe($("#mondeHistory"), { attributes: true, attributeFilter: ["hidden"] });

  // Couché, tchat fermé : un nouveau message s'affiche quelques secondes sous la barre du haut (un appui ouvre le tchat).
  const history = $("#mondeHistory");
  const peek = document.createElement("button");
  peek.type = "button";
  peek.className = "mhud-peek";
  peek.hidden = true;
  peek.setAttribute("aria-label", "Ouvrir le tchat");
  root.append(peek);
  let peekTimer = 0;
  peek.addEventListener("click", () => { peek.hidden = true; ACTIONS.chat(); });
  history && new MutationObserver((records) => {
    if (orient !== "land" || root.classList.contains("m-chat") || root.classList.contains("m-sheet")) return;
    // Une ligne ajoutée (pas tout le fil redessiné, en changeant de lieu), et un message, pas une ligne du lieu.
    const record = records.findLast((entry) => entry.addedNodes.length === 1 && !entry.removedNodes.length);
    const line = record?.addedNodes[0];
    if (line?.nodeType !== 1 || line.classList.contains("is-system") || !line.textContent.trim()) return;
    const copy = line.cloneNode(true);
    // Les pseudos (des boutons dans le fil) deviennent du texte, avec leur couleur.
    copy.querySelectorAll("button").forEach((button) => {
      const span = document.createElement("span");
      span.className = button.className;
      span.style.cssText = button.style.cssText;
      span.append(...button.childNodes);
      button.replaceWith(span);
    });
    copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    peek.replaceChildren(...copy.childNodes);
    peek.hidden = false;
    peek.classList.remove("is-in");
    void peek.offsetWidth;
    peek.classList.add("is-in");
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => { peek.hidden = true; }, 4500);
  }).observe(history, { childList: true });

  // En train d'écrire : la manette et les onglets laissent la place au clavier.
  document.addEventListener("focusin", () => { if (typing()) html.classList.add("m-typing"); });
  document.addEventListener("focusout", () => setTimeout(() => {
    if (typing()) return;
    html.classList.remove("m-typing");
    orientation();
    dispatchEvent(new Event("resize"));
  }, 60));
  // Dans l'app, c'est le cadre du Kafmonde qui suit le clavier (kafmonde-app.js) ; ouvert seul dans Safari, le jeu le fait lui-même.
  const seen = self === top ? window.visualViewport : null;
  const fitKeyboard = () => {
    const open = html.classList.contains("m-typing") && seen.scale < 1.05 && innerHeight - seen.height > 120;
    html.classList.toggle("m-kb", open);
    if (open) {
      html.style.setProperty("--m-h", `${Math.round(seen.height)}px`);
      html.style.setProperty("--m-top", `${Math.round(seen.pageTop)}px`);
    } else {
      html.style.removeProperty("--m-h");
      html.style.removeProperty("--m-top");
    }
  };
  seen?.addEventListener("resize", fitKeyboard);
  seen?.addEventListener("scroll", fitKeyboard);
  if (seen) document.addEventListener("focusout", () => setTimeout(fitKeyboard, 80));
  addEventListener("resize", orientation);
  addEventListener("resize", () => setTimeout(tint, 500, 1));
  // Un appui long sur l'interface n'ouvre ni loupe ni menu du navigateur.
  for (const element of [$("#mtabs"), $("#mhudTop"), $("#mondeMove"), $("#mondeStage")]) element?.addEventListener("contextmenu", (event) => event.preventDefault());
  // L'écran reste allumé pendant qu'on joue (comme dans les jeux), même sans toucher : on discute, on regarde le live.
  // Demandé au premier toucher (le navigateur l'exige), redemandé au retour dans l'app ; relâché tout seul en arrière-plan.
  let wake = null;
  let asking = false;
  const keepAwake = async () => {
    if (wake || asking || document.hidden || !navigator.wakeLock?.request) return;
    asking = true;
    try {
      wake = await navigator.wakeLock.request("screen");
      wake.addEventListener("release", () => { wake = null; });
    } catch { wake = null; }
    asking = false;
  };
  addEventListener("pointerdown", keepAwake, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) keepAwake(); });
  // iPhone : pincer l'écran zoomait toute la page (Safari ignore « user-scalable=no ») et la manette sortait du cadre.
  for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  sync();
  // Retour arrière (bouton Android, geste iPhone, appelé par kafmonde-app.js) : on ferme d'abord ce qui est ouvert
  // (feuille, menu, émotes, tchat couché, fiche d'un joueur). Rien d'ouvert : false, et l'app ferme le Kafmonde.
  window.MondeMobile.back = () => {
    const card = $("#mondeCard");
    const open = openSheet() || !menu.hidden || root.classList.contains("m-emotes") || root.classList.contains("m-chat") || root.classList.contains("m-feed") || (card && !card.hidden);
    if (!open) return false;
    tall(false);
    if (root.classList.contains("m-chat")) ACTIONS.chat();
    if (card && !card.hidden) card.hidden = true;
    closeAll();
    document.activeElement?.blur?.();
    return true;
  };
})();
