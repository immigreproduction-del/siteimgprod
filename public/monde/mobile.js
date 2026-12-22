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
  const query = new URLSearchParams(location.search);
  const forced = query.has("tactile");
  const ua = navigator.userAgent || "";
  // Certains Android (Honor, Huawei, Samsung avec stylet) disent « survol possible » : on se fie aussi à l'appareil.
  const touch = forced
    || matchMedia("(hover: none) and (pointer: coarse)").matches
    || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(ua))
    || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const phone = forced ? query.get("tactile") !== "tablette" : touch && Math.min(screen.width, screen.height) <= 600;
  html.classList.toggle("is-touch", touch);
  html.classList.toggle("is-phone", phone);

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
  if (!phone) return;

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
    if (!button || !(button.closest("#mtabs") || button.closest("#mmenu"))) return;
    ACTIONS[button.dataset.m]?.();
  });
  $("#mhudBack").addEventListener("click", () => ACTIONS.quit());
  backdrop.addEventListener("click", closeAll);
  // Une émote, un geste, un son ou la danse choisis : la feuille se referme.
  side?.addEventListener("click", (event) => {
    if (!root.classList.contains("m-emotes")) return;
    const button = event.target.closest("button");
    if (button && !button.matches("#mondeEmotesOpen, .monde-gestes-open")) setTimeout(closeAll, 120);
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
  addEventListener("resize", orientation);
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
    const open = openSheet() || !menu.hidden || root.classList.contains("m-emotes") || root.classList.contains("m-chat") || (card && !card.hidden);
    if (!open) return false;
    if (root.classList.contains("m-chat")) ACTIONS.chat();
    if (card && !card.hidden) card.hidden = true;
    closeAll();
    document.activeElement?.blur?.();
    return true;
  };
})();
