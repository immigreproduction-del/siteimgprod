/* Immigré App V4 : tout ce qui bouge.
   - Écrans : l'ancien et le nouveau se déplacent ensemble (onglets), s'empilent (sous-pages) ou s'ouvrent depuis la carte touchée.
   - Doigt : les pages suivent le geste, la page d'à côté est déjà là dessous.
   - Lancement : le logo de l'écran de démarrage rejoint l'en-tête.
   - Fenêtres : elles se ferment en mouvement, au lieu de disparaître.
   Seuls transform, opacity et clip-path sont animés. Rien ne tourne quand rien ne bouge.
   Aucune donnée ici : le compte, la musique et la navigation restent dans leurs modules. */
(() => {
  "use strict";

  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const canAnimate = typeof Element.prototype.animate === "function";
  const calm = () => !canAnimate || root.classList.contains("app-reduced-motion")
    || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const noel = () => Boolean(window.ImmigreNoel?.isActive?.());

  const GLIDE = "cubic-bezier(.22, .9, .24, 1)";
  const DROP = "cubic-bezier(.4, 0, .8, .4)";
  const SPRING = "cubic-bezier(.3, 1.45, .5, 1)";

  const TABS = ["home", "music", "feed", "live", "games", "profile"];
  const TITLES = {
    home: "Immigré App", music: "Musique", feed: "Social", live: "Hub", games: "Jeux", profile: "Profil",
    passport: "Passeport", missions: "Missions", store: "Boutique", cart: "Panier", contact: "Kontact",
    calendar: "Kalendar", blindtest: "Kafblindtest", kafbouffe: "Kafbouffe", ideas: "Kafidées",
    kafmillion: "QVGDK", notifications: "Notifications", members: "Membres", admin: "Contrôle", settings: "Réglages",
  };

  const main = $(".app-main");
  const viewOf = (name) => $(`.app-view[data-app-screen="${name}"]`);
  const innerScroll = () => root.classList.contains("app-standalone") && /app-(ios|android)/.test(root.className);
  const scrollTop = () => innerScroll() ? main.scrollTop : (document.scrollingElement || root).scrollTop;
  const savedScroll = new Map();

  // ---------- Écrans ----------
  // Un écran qui n'est plus actif est masqué par sa feuille de style. Pendant le mouvement, on le garde affiché,
  // posé exactement là où il était, et coupé au bas de l'écran pour ne pas allonger la page.
  let finishRunning = null;
  let skipNext = false;

  function float(view, top) {
    const bounds = main.getBoundingClientRect();
    view.classList.add("v4-floating");
    view.style.top = `${top - bounds.top + (innerScroll() ? main.scrollTop : 0)}px`;
    view.style.height = `${Math.max(120, window.innerHeight - top)}px`;
  }
  function land(view) {
    view.classList.remove("v4-floating", "v4-over", "v4-under");
    view.style.top = view.style.height = "";
  }

  // Une carte touchée devient l'écran suivant ; au retour, l'écran se replie dans la carte.
  let origin = null;
  const openedFrom = new Map();
  document.addEventListener("click", (event) => {
    const card = event.target.closest?.("button[data-app-view], [data-exp-go]");
    origin = null;
    if (!card || card.closest(".app-bottom-nav, .app-header, .app-kommu-switcher, .app-sheet")) return;
    const box = card.getBoundingClientRect();
    if (box.width > 90 && box.height > 40) origin = { card, box, at: performance.now() };
  }, { capture: true, passive: true });

  function insetOf(box, view) {
    const area = view.getBoundingClientRect();
    const bottom = Math.min(area.bottom, window.innerHeight);
    const px = (value) => `${Math.max(0, value).toFixed(1)}px`;
    const below = area.bottom - bottom;
    return {
      closed: `inset(${px(box.top - area.top)} ${px(area.right - box.right)} ${px(bottom - box.bottom + below)} ${px(box.left - area.left)} round 20px)`,
      open: `inset(0px 0px ${px(below)} 0px round 0px)`,
    };
  }

  function prepare(from, to, direction) {
    const leaving = viewOf(from);
    const entering = viewOf(to);
    savedScroll.set(from, scrollTop());
    finishRunning?.();
    if (skipNext) { skipNext = false; return null; }
    if (!leaving || !entering || leaving === entering || calm() || document.hidden) return null;
    if (document.body.classList.contains("app-v2-boot")) return null;

    const top = leaving.getBoundingClientRect().top;
    const back = direction === "back";
    const tabs = TABS.includes(from) && TABS.includes(to);
    const source = origin && performance.now() - origin.at < 900 ? origin : null;
    origin = null;

    return () => {
      float(leaving, top);
      entering.classList.add("v4-entering");
      const moves = [];
      const run = (element, frames, options) => { const move = element.animate(frames, { fill: "both", ...options }); moves.push(move); return move; };
      const memory = openedFrom.get(from);
      let lead;

      if (tabs) {
        // Onglets : deux pages côte à côte. L'ancienne recule un peu plus lentement, d'où la profondeur.
        const side = back ? -1 : 1;
        lead = run(entering, [{ transform: `translate3d(${100 * side}%, 0, 0)` }, { transform: "none" }], { duration: 440, easing: GLIDE });
        run(leaving, [{ transform: "none", opacity: 1 }, { transform: `translate3d(${-46 * side}%, 0, 0) scale(.94)`, opacity: 0 }], { duration: 440, easing: GLIDE });
      } else if (!back && source) {
        openedFrom.set(to, { card: source.card, parent: from });
        entering.classList.add("v4-over");
        const shape = insetOf(source.box, entering);
        lead = run(entering, [{ clipPath: shape.closed }, { clipPath: shape.open }], { duration: 460, easing: GLIDE });
        run(entering, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
        run(leaving, [{ transform: "none", opacity: 1 }, { transform: "scale(.95)", opacity: .25 }], { duration: 460, easing: GLIDE });
      } else if (back && memory?.parent === to && memory.card.isConnected && onScreen(memory.card)) {
        leaving.classList.add("v4-over");
        const shape = insetOf(memory.card.getBoundingClientRect(), leaving);
        lead = run(leaving, [{ clipPath: shape.open }, { clipPath: shape.closed }], { duration: 400, easing: GLIDE });
        run(leaving, [{ opacity: 1, offset: 0 }, { opacity: 1, offset: .45 }, { opacity: 0, offset: 1 }], { duration: 400 });
        run(entering, [{ transform: "scale(.95)", opacity: .25 }, { transform: "none", opacity: 1 }], { duration: 400, easing: GLIDE });
      } else if (back) {
        leaving.classList.add("v4-over");
        lead = run(leaving, [{ transform: "none" }, { transform: "translate3d(104%, 0, 0)" }], { duration: 380, easing: GLIDE });
        run(entering, [{ transform: "translate3d(-24%, 0, 0)", opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 380, easing: GLIDE });
      } else {
        entering.classList.add("v4-over");
        lead = run(entering, [{ transform: "translate3d(104%, 0, 0)" }, { transform: "none" }], { duration: 420, easing: GLIDE });
        run(leaving, [{ transform: "none", opacity: 1 }, { transform: "translate3d(-24%, 0, 0)", opacity: .3 }], { duration: 420, easing: GLIDE });
      }
      if (back) openedFrom.delete(from);

      const finish = () => {
        if (finishRunning !== finish) return;
        finishRunning = null;
        moves.forEach((move) => move.cancel());
        land(leaving);
        entering.classList.remove("v4-entering", "v4-over");
      };
      finishRunning = finish;
      lead.onfinish = finish;
      // Un onglet mis en arrière-plan peut ne jamais finir son animation.
      setTimeout(finish, 900);
      if (!back) cascade(entering, tabs ? 90 : 150);
    };
  }

  function onScreen(element) {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.bottom > 60 && box.top < window.innerHeight - 60;
  }

  // ---------- Pages qui suivent le doigt ----------
  let drag = null;
  function dragStart(target, kind) {
    const current = $(".app-view.is-active");
    const other = viewOf(target);
    if (!current || !other || current === other || calm()) return false;
    finishRunning?.();
    const width = window.innerWidth;
    const top = main.getBoundingClientRect().top + (innerScroll() ? 0 : scrollTop());
    // L'autre page apparaît à la hauteur où on l'avait laissée.
    float(other, Math.min(top, window.innerHeight) - (savedScroll.get(target) || 0));
    other.style.height = `${window.innerHeight + (savedScroll.get(target) || 0)}px`;
    if (kind === "back") { current.classList.add("v4-over"); other.classList.add("v4-under"); }
    current.classList.add("v4-entering");
    drag = { current, other, kind, width, side: kind === "next" ? 1 : -1, dx: 0 };
    dragMove(0);
    return true;
  }
  function dragFrames(dx) {
    const { kind, width, side } = drag;
    if (kind === "back") {
      const part = Math.min(1, Math.max(0, dx) / width);
      return [
        { transform: `translate3d(${Math.max(0, dx)}px, 0, 0)`, opacity: 1 },
        { transform: `translate3d(${(-24 * (1 - part)).toFixed(2)}%, 0, 0)`, opacity: (.3 + .7 * part).toFixed(3) },
      ];
    }
    // Dans le mauvais sens, la page résiste.
    const move = dx * side > 0 ? dx * .15 : dx;
    const part = Math.min(1, Math.abs(move) / width);
    return [
      { transform: `translate3d(${(move * .46).toFixed(1)}px, 0, 0) scale(${(1 - .06 * part).toFixed(3)})`, opacity: (1 - part).toFixed(3) },
      { transform: `translate3d(${(width * side + move).toFixed(1)}px, 0, 0)`, opacity: 1 },
    ];
  }
  function dragMove(dx) {
    if (!drag) return;
    drag.dx = dx;
    const [current, other] = dragFrames(dx);
    Object.assign(drag.current.style, current);
    Object.assign(drag.other.style, other);
  }
  function dragEnd(commit, done) {
    if (!drag) return;
    const { current, other, dx, width, side, kind } = drag;
    const start = dragFrames(dx);
    const end = dragFrames(commit ? (kind === "back" ? width : -width * side) : 0);
    drag = null;
    const left = commit ? width - Math.abs(dx) : Math.abs(dx);
    const options = { duration: Math.round(Math.min(340, Math.max(170, left * .9))), easing: GLIDE, fill: "both" };
    const moves = [current.animate([start[0], end[0]], options), other.animate([start[1], end[1]], options)];
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      if (finishRunning === finish) finishRunning = null;
      for (const view of [current, other]) { view.style.transform = view.style.opacity = ""; }
      if (commit) { skipNext = true; done?.(); skipNext = false; }
      moves.forEach((move) => move.cancel());
      land(other);
      current.classList.remove("v4-entering", "v4-over");
    };
    finishRunning = finish;
    moves[0].onfinish = finish;
    setTimeout(finish, options.duration + 160);
  }

  // ---------- Contenu : la première visite d'un écran monte en cascade, la suite se pose au défilement ----------
  const greeted = new Set();
  const BLOCKS = {
    home: "#hubV2Dashboard > :not([hidden]), #hubV2ProgramV2 .exp-mission",
    music: ":scope .hub-music-space.is-active > :not([hidden]):not(.hub-music-toolbar)",
    games: ".hub-v2-game-list > button:not([hidden])",
    feed: ".app-kapsules, .app-feed-topbar, .app-post",
    settings: ".app-settings-menu > button",
    passport: "#hubPassportPrivateContent > section",
    missions: ":scope > section",
  };
  function rise(element, delay = 0) {
    element.animate(
      [{ opacity: 0, transform: "translate3d(0, 34px, 0) scale(.97)" }, { opacity: 1, transform: "none" }],
      { duration: 520, delay, easing: GLIDE, fill: "backwards" },
    );
  }
  const later = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      later.unobserve(entry.target);
      if (!calm()) rise(entry.target);
    }
  }, { rootMargin: "0px 0px -20px 0px" }) : null;

  function cascade(view, delay = 0) {
    const name = view?.dataset.appScreen;
    if (!name || greeted.has(name) || calm()) return;
    greeted.add(name);
    const blocks = $$(BLOCKS[name] || ":scope > :not([hidden])", view).filter((block) => block.getClientRects().length).slice(0, 24);
    let step = 0;
    for (const block of blocks) {
      if (block.getBoundingClientRect().top < window.innerHeight) rise(block, delay + step++ * 55);
      else later?.observe(block);
    }
  }

  // ---------- En-tête : le titre roule, le logo laisse la place au retour ----------
  const brand = $(".app-brand");
  const title = $("#v4Title");
  const backButton = $("#v4Back");
  backButton?.addEventListener("click", () => {
    window.ImmigreFx?.haptic?.("light");
    if (!window.ImmigreNav?.back?.()) window.ImmigreSocialKit?.go?.("home", "back");
  });
  function setTitle(name, up = true) {
    const next = TITLES[name] || "Immigré App";
    const current = title?.lastElementChild;
    if (!title || current?.textContent === next) return;
    const line = document.createElement("span");
    line.textContent = next;
    $$("span", title).slice(0, -1).forEach((old) => old.remove());
    title.append(line);
    if (!current) return;
    if (calm()) { current.remove(); return; }
    const side = up ? 1 : -1;
    line.animate([{ transform: `translateY(${110 * side}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: GLIDE });
    const out = current.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-110 * side}%)`, opacity: 0 }], { duration: 300, easing: GLIDE, fill: "forwards" });
    out.onfinish = out.oncancel = () => current.remove();
    setTimeout(() => current.remove(), 400);
  }
  function syncHeader(name) {
    const nested = window.ImmigreNav ? !window.ImmigreNav.isRoot() : !TABS.includes(name);
    document.body.classList.toggle("v4-nested", nested);
    if (backButton) backButton.tabIndex = nested ? 0 : -1;
    setTitle(name, document.body.dataset.navDirection !== "back");
  }
  window.addEventListener("immigre:viewchange", (event) => {
    const name = event.detail?.view || "home";
    // app-gestures.js met d'abord son historique à jour.
    queueMicrotask(() => syncHeader(name));
    if (noel()) window.ImmigreNoel.gust?.(document.body.dataset.navDirection === "back" ? 1 : -1);
  });

  // ---------- Fenêtres : fermeture en mouvement ----------
  // Les modules posent simplement [hidden]. L'observateur passe avant l'affichage suivant : il garde la fenêtre
  // visible le temps de la faire descendre ou s'effacer.
  const PANELS = {
    ".app-sheet": null,
    ".app-sheet-backdrop": "fade",
    ".hub-more-sheet": ".hub-more-panel",
    ".hub-home-customize": ".hub-home-customize-panel",
    ".hub-passport-save-sheet": ".hub-passport-save-panel",
    ".app-post-detail": ".app-post-detail-panel",
    ".app-media-lightbox": "zoom",
    ".hub-passport-lightbox": "zoom",
    ".app-daily-vote": "zoom",
  };
  function closeInMotion(element, panelRule, display) {
    const panel = panelRule === null ? element : panelRule === "fade" || panelRule === "zoom" ? null : $(panelRule, element);
    // Déjà descendue au doigt (app-fx.js) : ne pas la faire remonter.
    if (panel?.style.transform && panel.style.transform !== "none") return;
    element.style.setProperty("display", display, "important");
    element.classList.add("v4-closing");
    const moves = [];
    if (panel) {
      const base = getComputedStyle(panel).transform;
      const rest = base === "none" ? "" : `${base} `;
      moves.push(panel.animate([{ transform: `${rest}translateY(0)` }, { transform: `${rest}translateY(105%)` }], { duration: 240, easing: DROP, fill: "forwards" }));
    }
    if (panel !== element) moves.push(element.animate(panelRule === "zoom" ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.04)" }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease-in", fill: "forwards" }));
    const end = () => {
      clearTimeout(timer);
      element.style.removeProperty("display");
      element.classList.remove("v4-closing");
      moves.forEach((move) => move.cancel());
      element.v4Close = null;
    };
    const timer = setTimeout(end, 250);
    element.v4Close = end;
  }
  for (const [selector, rule] of Object.entries(PANELS)) {
    for (const element of $$(selector)) {
      let display = "";
      new MutationObserver(() => {
        element.v4Close?.();
        if (!element.hidden) { display = getComputedStyle(element).display; return; }
        if (display && display !== "none" && !calm() && !document.hidden) closeInMotion(element, rule, display);
        display = "";
      }).observe(element, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  // ---------- Accueil : le disque du jour ----------
  const daily = $("#v4Daily");
  if (daily) {
    const cover = $("#v4DailyCover");
    const paint = () => {
      const art = $("#hubKommuDailyArtwork")?.getAttribute("src");
      const name = $("#hubDailyKafmusicTitle")?.textContent.trim();
      if (art && cover.getAttribute("src") !== art) cover.src = art;
      if (name) $("#v4DailyTitle").textContent = name;
      $("#v4DailyNote").textContent = $("#hubDailyKafmusicPlay")?.classList.contains("is-complete")
        ? "Déjà écoutée, tu peux la relancer" : "La moitié du titre, et c’est +20 KP";
    };
    for (const id of ["#hubKommuDailyArtwork", "#hubDailyKafmusic"]) {
      const source = $(id);
      if (source) new MutationObserver(paint).observe(source, { attributes: true, childList: true, characterData: true, subtree: true });
    }
    paint();
    const isDaily = () => window.ImmigreExperienceBridge?.current?.().track?.title === $("#v4DailyTitle").textContent;
    const syncDisc = () => daily.classList.toggle("is-playing", Boolean($("#hubMiniPlayer")?.classList.contains("is-playing")) && isDaily());
    const mini = $("#hubMiniPlayer");
    if (mini) new MutationObserver(syncDisc).observe(mini, { attributes: true, attributeFilter: ["class"], childList: true, characterData: true, subtree: true });
    daily.addEventListener("click", () => {
      window.ImmigreFx?.haptic?.("light");
      window.dispatchEvent(new CustomEvent("immigre:play-daily-kafmusic"));
    });
  }

  // ---------- Lancement : le logo rejoint l'en-tête, l'accueil monte derrière ----------
  const intro = $("#v4Intro");
  function endIntro() {
    root.classList.remove("app-intro-play");
    intro?.remove();
  }
  function playIntro() {
    if (!intro || !root.classList.contains("app-intro-play")) { intro?.remove(); return; }
    const logo = $("img", intro);
    const target = $(".app-brand img");
    const from = logo.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    if (calm() || !from.width || !to?.width) { endIntro(); cascade($(".app-view.is-active")); return; }
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);
    const size = to.width / from.width;
    target.style.opacity = "0";
    if (noel()) burst(from);
    $(".v4-intro-ring", intro).animate([{ transform: "scale(.5)", opacity: .9 }, { transform: "scale(7)", opacity: 0 }], { duration: 760, easing: GLIDE, fill: "both" });
    $(".v4-intro-veil", intro).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 190, easing: "ease-in-out", fill: "both" });
    const flight = logo.animate([
      { transform: "none", easing: "cubic-bezier(.4, 0, .6, 1)" },
      { transform: "scale(1.16)", offset: .24, easing: "cubic-bezier(.6, 0, .15, 1)" },
      { transform: `translate3d(${x}px, ${y}px, 0) scale(${size})` },
    ], { duration: 780, fill: "both" });
    setTimeout(() => cascade($(".app-view.is-active")), 260);
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      target.style.opacity = "";
      endIntro();
      if (brand && !calm()) target.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }], { duration: 320, easing: SPRING });
    };
    flight.onfinish = done;
    setTimeout(done, 1100);
  }
  // Noël : une poignée de neige part du logo.
  function burst(box) {
    for (let index = 0; index < 16; index += 1) {
      const flake = document.createElement("i");
      flake.className = "v4-flake";
      flake.style.left = `${box.left + box.width / 2}px`;
      flake.style.top = `${box.top + box.height / 2}px`;
      intro.append(flake);
      const angle = (index / 16) * Math.PI * 2 + Math.random() * .3;
      const reach = 90 + Math.random() * 110;
      flake.animate([
        { transform: "translate(0, 0) scale(.4)", opacity: 0 },
        { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) scale(1)`, opacity: 1, offset: .45 },
        { transform: `translate(${Math.cos(angle) * reach * 1.15}px, ${Math.sin(angle) * reach + 90}px) scale(.7)`, opacity: 0 },
      ], { duration: 900, easing: GLIDE, fill: "both" });
    }
  }
  function waitForHome() {
    const started = performance.now();
    const check = () => {
      if (!document.body.classList.contains("app-v2-boot") || performance.now() - started > 2600) requestAnimationFrame(playIntro);
      else setTimeout(check, 60);
    };
    check();
  }

  // ---------- Bienvenue dans la V4 ----------
  function welcome(config = {}, done) {
    if ($(".v4w")) return;
    const quiet = calm();
    const festive = noel();
    const lines = [
      ["Glisse", "Les pages suivent ton doigt, dans les deux sens."],
      ["Touche", "Chaque carte s’ouvre en grand, puis se range à sa place."],
      ["Écoute", "Le disque du jour t’attend dès l’accueil."],
    ];
    const sheet = document.createElement("div");
    sheet.className = "v4w";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "v4wTitle");
    sheet.innerHTML = `
      <div class="v4w-digit" aria-hidden="true"><span><b>3</b><b>4</b></span></div>
      <div class="v4w-copy">
        <h2 id="v4wTitle">${festive ? "La V4 arrive pour Noël" : "Bienvenue dans la V4"}</h2>
        <ul>${lines.map(([name, text]) => `<li><strong>${name}</strong><span>${text}</span></li>`).join("")}</ul>
        <button type="button" class="v4w-go">Entrer</button>
        <button type="button" class="v4w-notes">Voir le patch note</button>
      </div>`;
    document.body.append(sheet);
    document.body.classList.add("v4w-open");
    root.dataset.launchPromptShown = "1";
    const reel = $(".v4w-digit span", sheet);
    if (!quiet) {
      sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
      reel.animate([{ transform: "translateY(0)" }, { transform: "translateY(0)", offset: .3 }, { transform: "translateY(-50%)" }], { duration: 1250, easing: "cubic-bezier(.7, 0, .15, 1)" });
      $$(".v4w-copy > h2, .v4w-copy li, .v4w-copy > button", sheet).forEach((item, index) => rise(item, 760 + index * 70));
      setTimeout(() => window.ImmigreFx?.haptic?.("success"), 1000);
    }
    const onKey = (event) => { if (event.key === "Escape") close(); };
    let closing = false;
    function close(after) {
      if (closing) return;
      closing = true;
      document.removeEventListener("keydown", onKey);
      window.ImmigreFx?.haptic?.("light");
      const end = () => { sheet.remove(); document.body.classList.remove("v4w-open"); after?.(); done?.(); };
      if (quiet) return end();
      const area = `${Math.hypot(window.innerWidth, window.innerHeight)}px`;
      // L'accueil apparaît dans un cercle qui s'ouvre depuis le bouton.
      const button = $(".v4w-go", sheet).getBoundingClientRect();
      sheet.style.setProperty("--v4-hole-x", `${button.left + button.width / 2}px`);
      sheet.style.setProperty("--v4-hole-y", `${button.top + button.height / 2}px`);
      sheet.classList.add("is-opening");
      sheet.animate([{ "--v4-hole": "0px" }, { "--v4-hole": area }], { duration: 620, easing: "cubic-bezier(.6, 0, .3, 1)", fill: "forwards" });
      setTimeout(end, 600);
    }
    document.addEventListener("keydown", onKey);
    $(".v4w-go", sheet).addEventListener("click", () => close());
    $(".v4w-notes", sheet).addEventListener("click", () => close(() => window.dispatchEvent(new CustomEvent("immigre:open-version-history"))));
    setTimeout(() => $(".v4w-go", sheet)?.focus({ preventScroll: true }), quiet ? 0 : 1300);
  }

  window.ImmigreV4 = { prepare, welcome, drag: { start: dragStart, move: dragMove, end: dragEnd } };

  document.body.classList.toggle("v4-noel", noel());
  setTitle(document.body.dataset.appScreen || "home");
  setTimeout(() => syncHeader(document.body.dataset.appScreen || "home"), 0);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", waitForHome, { once: true });
  else waitForHome();
})();
