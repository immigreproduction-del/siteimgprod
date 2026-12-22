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
  const BOUNCE = "cubic-bezier(.2, 1.3, .36, 1)";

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
  function land(view, keepFilling = false) {
    view.classList.remove("v4-floating", "v4-over", "v4-under", "v4-parked");
    view.style.top = view.style.height = view.style.transform = view.style.opacity = "";
    if (view.inert) view.inert = false;
    parked.delete(view);
    // Arrivée au doigt sur une page pas encore remplie : elle finit de se remplir sur place, sans tout dessiner d'un coup.
    if (!keepFilling) {
      waiting.get(view)?.forEach((block) => block.classList.remove("v4-wait"));
      waiting.delete(view);
    }
    $$(".v4-near", view).forEach((block) => block.classList.remove("v4-near"));
  }

  // ---------- Pages voisines prêtes d'avance ----------
  // Construire une page au moment où le doigt part figeait le début du geste. Au repos, les deux onglets voisins sont donc
  // mis en page et peints juste à côté de l'écran : le geste n'a plus qu'à les déplacer.
  const parked = new Set();
  const touchScreen = Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  let parkTimer = 0;
  // Jamais pendant que le doigt est posé : ce serait reprendre le gel qu'on veut éviter.
  let touching = false;
  document.addEventListener("touchstart", () => { touching = true; }, { passive: true, capture: true });
  for (const name of ["touchend", "touchcancel"]) document.addEventListener(name, (event) => { touching = event.touches.length > 0; }, { passive: true, capture: true });
  function pose(view, name) {
    const saved = savedScroll.get(name) || 0;
    const top = main.getBoundingClientRect().top + (innerScroll() ? 0 : scrollTop());
    // À la hauteur où on l'avait laissée.
    float(view, Math.min(top, window.innerHeight) - saved);
    view.style.height = `${window.innerHeight + saved}px`;
  }
  // Une page neuve d'un seul bloc coûte cher (premier dessin de tous ses textes). Elle se remplit donc bloc par bloc,
  // de haut en bas, avec une pause entre chaque : un doigt qui se pose au milieu n'attend jamais longtemps.
  const waiting = new Map();
  function split(view) {
    if (waiting.has(view)) return;
    let blocks = [...view.children];
    for (let depth = 0; depth < 3; depth += 1) {
      blocks = blocks.flatMap((block) => (block.children.length > 1 && !block.matches(".app-post") && block.querySelectorAll("*").length > 40 ? [...block.children] : [block]));
    }
    // Les posts du fil attendent déjà d'être à l'écran pour se dessiner.
    blocks.forEach((block) => { if (!block.matches(".app-post")) block.classList.add("v4-wait"); });
    waiting.set(view, blocks);
  }
  function fill(view, budget = 4) {
    const blocks = waiting.get(view);
    if (!blocks) return false;
    const started = performance.now();
    while (blocks.length && performance.now() - started < budget) {
      const block = blocks.shift();
      if (block.matches(".app-post")) {
        if (view.classList.contains("is-active")) { blocks.length = 0; break; }
        const box = block.getBoundingClientRect();
        if (box.bottom < 0) continue;
        if (box.top > window.innerHeight) { blocks.length = 0; break; }
        block.classList.add("v4-near");
      } else block.classList.remove("v4-wait");
      void view.scrollHeight;   // mis en page tout de suite, pour compter dans le temps de ce morceau
    }
    if (blocks.length) return true;
    waiting.delete(view);
    return false;
  }

  function park(name) {
    const view = viewOf(name);
    const side = TABS.indexOf(name) > TABS.indexOf(document.body.dataset.appScreen) ? 1 : -1;
    if (!view || view.classList.contains("is-active")) return;
    if (!parked.has(view)) split(view);
    pose(view, name);
    view.classList.add("v4-parked");
    view.style.opacity = "";
    view.style.transform = `translate3d(${side * 104}vw, 0, 0)`;
    view.inert = true;
    parked.add(view);
  }
  function parkSoon(delay = 160) {
    clearTimeout(parkTimer);
    if (!touchScreen || calm()) return;
    parkTimer = setTimeout(() => {
      const index = TABS.indexOf(document.body.dataset.appScreen);
      const near = index < 0 ? [] : [TABS[index + 1], TABS[index - 1]].filter(Boolean);
      if (document.body.dataset.navDirection === "back" || root.dataset.appTransition === "back") near.reverse();   // on continue souvent dans le même sens
      for (const view of [...parked]) if (!near.includes(view.dataset.appScreen)) land(view);
      let filling = null;
      const next = () => {
        if (touching || drag || finishRunning || document.hidden) return parkSoon();
        if (filling && fill(filling)) { parkTimer = setTimeout(next, 24); return; }
        const name = near.shift();
        if (!name) return;
        park(name);
        filling = viewOf(name);
        parkTimer = setTimeout(next, 40);   // une page à la fois, pour laisser l'écran respirer
      };
      next();
    }, delay);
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
    if (entering) land(entering, skipNext && !savedScroll.get(to));
    parkSoon();
    if (skipNext) { skipNext = false; return null; }
    if (!leaving || !entering || leaving === entering || calm() || document.hidden) return null;
    if (document.body.classList.contains("app-v2-boot")) return null;

    const back = direction === "back";
    // Onglets : le nouvel écran est là, entier et lisible, dès la première image. Seuls ses blocs finissent leur course.
    if (TABS.includes(from) && TABS.includes(to)) {
      origin = null;
      return () => wave(entering, back ? -1 : 1);
    }
    const top = leaving.getBoundingClientRect().top;
    const source = origin && performance.now() - origin.at < 900 ? origin : null;
    origin = null;

    return () => {
      float(leaving, top);
      entering.classList.add("v4-entering");
      const moves = [];
      const run = (element, frames, options) => { const move = element.animate(frames, { fill: "both", ...options }); moves.push(move); return move; };
      const memory = openedFrom.get(from);
      let lead;

      if (!back && source) {
        openedFrom.set(to, { card: source.card, parent: from });
        entering.classList.add("v4-over");
        const shape = insetOf(source.box, entering);
        lead = run(entering, [{ clipPath: shape.closed }, { clipPath: shape.open }], { duration: 380, easing: GLIDE });
        run(entering, [{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: "ease-out" });
        run(leaving, [{ transform: "none", opacity: 1 }, { transform: "scale(.95)", opacity: .25 }], { duration: 380, easing: GLIDE });
      } else if (back && memory?.parent === to && memory.card.isConnected && onScreen(memory.card)) {
        leaving.classList.add("v4-over");
        const shape = insetOf(memory.card.getBoundingClientRect(), leaving);
        lead = run(leaving, [{ clipPath: shape.open }, { clipPath: shape.closed }], { duration: 340, easing: GLIDE });
        run(leaving, [{ opacity: 1, offset: 0 }, { opacity: 1, offset: .45 }, { opacity: 0, offset: 1 }], { duration: 340 });
        run(entering, [{ transform: "scale(.95)", opacity: .25 }, { transform: "none", opacity: 1 }], { duration: 340, easing: GLIDE });
      } else if (back) {
        leaving.classList.add("v4-over");
        lead = run(leaving, [{ transform: "none" }, { transform: "translate3d(104%, 0, 0)" }], { duration: 310, easing: GLIDE });
        run(entering, [{ transform: "translate3d(-24%, 0, 0)", opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 310, easing: GLIDE });
      } else {
        entering.classList.add("v4-over");
        lead = run(entering, [{ transform: "translate3d(104%, 0, 0)" }, { transform: "none" }], { duration: 330, easing: GLIDE });
        run(leaving, [{ transform: "none", opacity: 1 }, { transform: "translate3d(-24%, 0, 0)", opacity: .3 }], { duration: 330, easing: GLIDE });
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
      if (!back) cascade(entering);
    };
  }

  function onScreen(element) {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.bottom > 60 && box.top < window.innerHeight - 60;
  }

  // ---------- Pages qui suivent le doigt ----------
  let drag = null;
  let byFinger = false;   // la page vient d'arriver au doigt : la neige a déjà bougé avec elle
  function dragStart(target, kind) {
    const current = $(".app-view.is-active");
    const other = viewOf(target);
    if (!current || !other || current === other || calm()) return false;
    finishRunning?.();
    clearTimeout(parkTimer);
    const width = window.innerWidth;
    // Pas encore prête (geste dès l'ouverture) : elle se remplit pendant qu'elle arrive, sans figer le doigt.
    if (kind !== "back" && !parked.has(other)) split(other);
    pose(other, target);
    if (kind === "back") { current.classList.add("v4-over"); other.classList.add("v4-under"); }
    current.classList.add("v4-entering");
    drag = { current, other, kind, target, width, side: kind === "next" ? 1 : -1, dx: 0, pill: kind === "back" ? null : pillPath(target) };
    snow()?.hold();
    dragMove(0);
    const more = () => {
      if (other.matches(".v4-floating, .is-active") ? fill(other, 3) : false) requestAnimationFrame(more);
    };
    if (waiting.has(other)) requestAnimationFrame(more);
    return true;
  }
  const snow = () => (noel() ? window.ImmigreNoel.snow : null);
  // La pastille du bas accompagne le doigt, de l'onglet actuel vers le suivant.
  function pillPath(target) {
    const pill = $(".app-nav-blob");
    const active = $(".app-bottom-nav > button.is-active");
    const next = target === "live" || target === "feed" ? $("#appKommuNav") : $(`.app-bottom-nav > button[data-app-view="${target}"]`);
    if (!pill || !active || !next) return null;
    pill.dataset.held = "1";
    return { pill, from: active.offsetLeft, to: next.offsetLeft };
  }
  const pillAt = ({ from, to }, part) => `translateX(${(from + (to - from) * part).toFixed(1)}px)`;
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
    // Côte à côte, à la même vitesse : l'une sur l'autre en transparence, les deux pages se lisaient mal.
    return [
      { transform: `translate3d(${move.toFixed(1)}px, 0, 0)`, opacity: 1 },
      { transform: `translate3d(${(width * side + move).toFixed(1)}px, 0, 0)`, opacity: 1 },
    ];
  }
  function dragMove(dx) {
    if (!drag) return;
    drag.dx = dx;
    const [current, other] = dragFrames(dx);
    Object.assign(drag.current.style, current);
    Object.assign(drag.other.style, other);
    if (drag.pill) drag.pill.pill.style.transform = pillAt(drag.pill, Math.min(1, Math.max(0, (-dx * drag.side) / drag.width)));
    snow()?.follow(dx);
  }
  // L'élan du doigt au lâcher devient la vitesse de départ de l'animation : pas de cassure entre les deux.
  function throwOf(left, speed) {
    const duration = Math.round(Math.min(360, Math.max(190, speed > .3 ? (left / speed) * 1.9 : 300)));
    const slope = Math.min(3.6, Math.max(1.2, (speed * duration) / Math.max(1, left)));
    return { duration, easing: `cubic-bezier(.26, ${Math.min(1, slope * .26).toFixed(3)}, .3, 1)`, fill: "both" };
  }
  function dragEnd(commit, done, speed = 0) {
    if (!drag) return;
    const { current, other, dx, width, side, kind, pill, target } = drag;
    const start = dragFrames(dx);
    const end = dragFrames(commit ? (kind === "back" ? width : -width * side) : 0);
    drag = null;
    const left = commit ? width - Math.abs(dx) : Math.abs(dx);
    const direction = kind === "back" ? 1 : -side;
    const options = throwOf(left, commit ? speed * direction : 0);
    const moves = [current.animate([start[0], end[0]], options), other.animate([start[1], end[1]], options)];
    snow()?.settle(commit ? direction * width : 0, options.duration);
    if (pill) {
      const stop = pillAt(pill, commit ? 1 : 0);
      pill.pill.animate([{ transform: pill.pill.style.transform }, { transform: stop }], { duration: options.duration, easing: options.easing });
      pill.pill.style.transform = stop;
    }
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      if (finishRunning === finish) finishRunning = null;
      for (const view of [current, other]) { view.style.transform = view.style.opacity = ""; }
      if (commit) { byFinger = skipNext = true; done?.(); byFinger = skipNext = false; }
      moves.forEach((move) => move.cancel());
      // Geste annulé : la voisine retourne à sa place, déjà prête pour le prochain.
      if (!commit && kind !== "back" && touchScreen) { other.classList.remove("v4-over", "v4-under"); park(target); }
      else land(other, commit && !savedScroll.get(target));
      current.classList.remove("v4-entering", "v4-over");
      if (pill) setTimeout(() => { if (!drag) delete pill.pill.dataset.held; }, 60);
      parkSoon();
    };
    finishRunning = finish;
    moves[0].onfinish = finish;
    setTimeout(finish, options.duration + 160);
  }

  // ---------- Contenu : une vague à chaque onglet, puis chaque bloc se pose au défilement ----------
  // Jamais d'opacité ici : un bloc qui arrive reste lisible, sinon l'onglet paraît en retard.
  const greeted = new Set();
  const BLOCKS = {
    home: ".hub-preview-welcome > *, #hubV2Dashboard > :not([hidden]):not(.hub-preview-hero):not(#hubV2ProgramV2), #hubV2ProgramV2 .exp-mission",
    music: ".hub-music-heading, .hub-music-space.is-active > :not([hidden]):not(.hub-music-toolbar), .hub-track-card",
    games: ".hub-v2-game-list > button:not([hidden])",
    feed: ".app-kapsules, .app-feed-topbar, .app-post",
    settings: ".app-settings-menu > button",
    passport: "#hubPassportPrivateContent > section",
    missions: ":scope > section",
  };
  function rise(element, step = 0) {
    element.animate(
      [{ transform: `translate3d(0, ${54 + step * 16}px, 0) scale(.94)` }, { transform: "none" }],
      { duration: 420 + step * 35, easing: BOUNCE },
    );
  }
  // Les blocs déjà à l'écran, dans l'ordre de lecture ; le reste attend le défilement.
  function visibleBlocks(view, name) {
    const shown = [];
    const hidden = [];
    for (const block of $$(BLOCKS[name] || ":scope > :not([hidden])", view).slice(0, 40)) {
      const box = block.getBoundingClientRect();
      if (!box.width || box.bottom < 0) continue;
      (box.top < window.innerHeight ? shown : hidden).push(block);
    }
    return { shown: shown.slice(0, 12), hidden };
  }
  function wave(view, side) {
    const name = view.dataset.appScreen;
    const { shown, hidden } = visibleBlocks(view, name);
    shown.forEach((block, step) => block.animate(
      [{ transform: `translate3d(${side * (40 + Math.min(step, 5) * 20)}px, 0, 0) rotate(${side * .8}deg)` }, { transform: "none" }],
      { duration: 340 + Math.min(step, 7) * 34, easing: BOUNCE },
    ));
    if (!greeted.has(name)) { greeted.add(name); hidden.forEach((block) => later?.observe(block)); }
  }
  const later = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      later.unobserve(entry.target);
      if (!calm()) rise(entry.target);
    }
  }, { rootMargin: "0px 0px 30px 0px" }) : null;

  function cascade(view) {
    const name = view?.dataset.appScreen;
    if (!name || greeted.has(name) || calm()) return;
    greeted.add(name);
    const { shown, hidden } = visibleBlocks(view, name);
    shown.forEach(rise);
    hidden.forEach((block) => later?.observe(block));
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
    if (!title || (current?.dataset.title || current?.textContent) === next) return;
    const line = document.createElement("span");
    for (const letter of next) {
      const cell = document.createElement("i");
      cell.textContent = letter === " " ? "\u00a0" : letter;
      line.append(cell);
    }
    line.dataset.title = next;
    $$("span", title).slice(0, -1).forEach((old) => old.remove());
    title.append(line);
    if (!current) return;
    if (calm()) { current.remove(); return; }
    const side = up ? 1 : -1;
    [...line.children].forEach((cell, index) => cell.animate(
      [{ transform: `translateY(${105 * side}%) rotate(${14 * side}deg)` }, { transform: "none" }],
      { duration: 300 + index * 24, easing: BOUNCE },
    ));
    const out = current.animate([{ transform: "none", opacity: 1 }, { transform: `translateY(${-110 * side}%)`, opacity: 0 }], { duration: 150, easing: "ease-out", fill: "forwards" });
    out.onfinish = out.oncancel = () => current.remove();
    setTimeout(() => current.remove(), 260);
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
    if (noel() && !byFinger) window.ImmigreNoel.gust?.(document.body.dataset.navDirection === "back" ? 1 : -1);
  });

  // La recherche du catalogue n'a de fond qu'une fois collée en haut : sinon elle coupe la lumière de la page.
  const toolbar = $("#hubMusicView .hub-music-toolbar");
  if (toolbar && later) {
    const mark = document.createElement("i");
    mark.className = "v4-mark";
    toolbar.before(mark);
    new IntersectionObserver(([entry]) => toolbar.classList.toggle("is-stuck", !entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2), { rootMargin: "-104px 0px 0px 0px" }).observe(mark);
  }

  // Kafidées : même règle, l'en-tête ne prend un fond qu'une fois collé sous la barre du haut.
  // Mesuré à la première visite : la position collée dépend de l'habillage du moment.
  const ideas = $("#hubIdeasView > .app-view-heading");
  const watchIdeas = () => {
    if (document.body.dataset.appScreen !== "ideas") return;
    window.removeEventListener("immigre:viewchange", watchIdeas);
    const edge = Math.round(($(".app-header")?.getBoundingClientRect().height || 64) + (parseFloat(getComputedStyle(ideas).top) || 0)) + 1;
    new IntersectionObserver(([entry]) => ideas.classList.toggle("is-stuck", entry.intersectionRatio < 1 && entry.boundingClientRect.top <= edge), { rootMargin: `-${edge}px 0px 0px 0px`, threshold: [0, 1] }).observe(ideas);
  };
  if (ideas && later) { window.addEventListener("immigre:viewchange", watchIdeas); watchIdeas(); }

  // ---------- Barre du bas : chaque icône a son geste, et des éclats partent du doigt ----------
  const GESTURES = {
    home: [{ transform: "none" }, { transform: "translateY(-9px) scale(1.12, .94)", offset: .35 }, { transform: "translateY(2px) scale(1.16, .84)", offset: .68 }, { transform: "none" }],
    music: [{ transform: "none" }, { transform: "rotate(-24deg) translateY(-5px)", offset: .28 }, { transform: "rotate(18deg) translateY(-3px)", offset: .58 }, { transform: "rotate(-7deg)", offset: .8 }, { transform: "none" }],
    feed: [{ transform: "none" }, { transform: "scale(1.34)", offset: .28 }, { transform: "scale(.88)", offset: .55 }, { transform: "scale(1.12)", offset: .78 }, { transform: "none" }],
    games: [{ transform: "none" }, { transform: "translateX(-5px) rotate(-16deg)", offset: .22 }, { transform: "translateX(5px) rotate(16deg)", offset: .48 }, { transform: "translateX(-2px) rotate(-7deg)", offset: .74 }, { transform: "none" }],
    profile: [{ transform: "perspective(120px) rotateY(0)" }, { transform: "perspective(120px) rotateY(180deg) scale(1.15)", offset: .5 }, { transform: "perspective(120px) rotateY(360deg)" }],
  };
  const nav = $(".app-bottom-nav");
  function sparks(box) {
    const colors = noel() ? ["#fff", "#ffd66f", "#fff", "#ff4d5e", "#5fe39a"] : ["var(--tint)", "#fff", "var(--tint)"];
    const layer = document.createDocumentFragment();
    const bits = Array.from({ length: 9 }, (_, index) => {
      const bit = document.createElement("i");
      bit.className = "v4-spark";
      bit.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + 14}px;background:${colors[index % colors.length]}`;
      layer.append(bit);
      return bit;
    });
    document.body.append(layer);
    bits.forEach((bit, index) => {
      const x = (index - 4) * 13 + (Math.random() - .5) * 12;
      const y = -34 - Math.random() * 38;
      bit.animate([
        { transform: "scale(1.5)", opacity: 1, easing: "cubic-bezier(.1, .7, .4, 1)" },
        { transform: `translate3d(${x}px, ${y}px, 0)`, opacity: 1, offset: .5, easing: "cubic-bezier(.5, 0, .9, .6)" },
        { transform: `translate3d(${x * 1.25}px, ${y + 34}px, 0) scale(.3)`, opacity: 0 },
      ], { duration: 560, fill: "both" });
    });
    setTimeout(() => bits.forEach((bit) => bit.remove()), 600);
  }
  nav?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-app-view]");
    if (!button || calm()) return;
    $(".app-nav-icon svg", button)?.animate(GESTURES[button.dataset.appView] || GESTURES.feed, { duration: 480, easing: "ease-out" });
    // Après l'affichage de l'écran : l'onglet passe toujours en premier.
    requestAnimationFrame(() => sparks(button.getBoundingClientRect()));
  });
  const glow = $(".v4-glow");
  window.addEventListener("immigre:viewchange", () => {
    if (!calm()) glow?.animate([{ transform: "scale(1.25)", opacity: 1 }, { transform: "none" }], { duration: 620, easing: "ease-out" });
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
        ? "Déjà écoutée, tu peux la relancer" : "+20 KP dès la moitié du titre";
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

  // ---------- Noël ----------
  function dressForChristmas() {
    // Guirlande : le fil en deux arcs, puis deux jeux d'ampoules (un seul calque animé par jeu).
    const wire = (x) => 6 + 25 * Math.sin(((x % 50) / 50) * Math.PI);
    const colors = ["#ff3b50", "#ffd34d", "#37e07f", "#6ccbff", "#ff8a3d"];
    const bulb = (index) => {
      const x = 3 + index * 6.7;
      const color = colors[index % colors.length];
      return `<g transform="translate(${(x * 4).toFixed(1)} ${wire(x).toFixed(1)})"><circle cy="7" r="12" fill="${color}" opacity=".26"/><rect x="-2" y="-2" width="4" height="5" fill="#17402b"/><ellipse cy="7.5" rx="4.4" ry="6" fill="${color}"/><ellipse cx="-1.4" cy="5.4" rx="1.2" ry="2" fill="#fff" opacity=".8"/></g>`;
    };
    const set = (odd) => Array.from({ length: 15 }, (_, index) => index).filter((index) => index % 2 === odd).map(bulb).join("");
    const box = 'viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"';
    const garland = document.createElement("div");
    garland.className = "v4-garland";
    garland.setAttribute("aria-hidden", "true");
    garland.innerHTML = `<svg ${box}><path d="M0 6Q100 56 200 6Q300 56 400 6" fill="none" stroke="#17402b" stroke-width="2.4"/></svg><svg class="is-a" ${box}>${set(0)}</svg><svg class="is-b" ${box}>${set(1)}</svg>`;
    $(".app-header")?.append(garland);

    // Neige sur la barre du bas, bonnet sur la pastille.
    nav?.insertAdjacentHTML("afterbegin", `<svg class="v4-drift" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20V11C18 4 34 3 52 9S88 15 108 8 150 2 172 8s38 6 58 0 46-7 68 0 38 6 56 0 30-6 46 1V20Z" fill="#fff"/><path d="M0 20V16C40 11 70 18 110 14S190 12 230 15 320 11 400 15V20Z" fill="#cfe3f5"/></svg>`);
    const hang = () => {
      const blob = $(".app-nav-blob");
      if (!blob) { setTimeout(hang, 200); return; }
      blob.insertAdjacentHTML("beforeend", `<span class="noel-hat v4-hat">${window.ImmigreNoel.hat?.() || ""}</span>`);
    };
    hang();

    // Neige sur les cartes.
    for (const card of $$(".v4-daily, .kafmonde-teaser, .hub-daily-kafmusic, .hub-v2-game-list > button:not(.kafmonde-teaser), .iw-teaser")) {
      if ($(":scope > .v4-cap", card)) continue;
      card.insertAdjacentHTML("afterbegin", '<i class="v4-cap" aria-hidden="true"></i>');
    }

    // Boule du compte à rebours : un tap coupe ou remet la neige.
    const hero = $(".hub-preview-hero");
    if (hero) {
      const label = window.ImmigreNoel.countdown?.() || "";
      const parts = label.match(/^(J-\d+) (.+)$/) || label.match(/^(Bonne année) (.+)$/);
      const ball = document.createElement("button");
      ball.type = "button";
      ball.className = "v4-ball";
      ball.innerHTML = `<span><strong class="${/^J-/.test(label) ? "" : "is-long"}"></strong><small></small></span>`;
      $("strong", ball).textContent = parts ? parts[1] : label;
      $("small", ball).textContent = parts ? parts[2] : "";
      const name = () => ball.setAttribute("aria-label", `${label}. ${window.ImmigreNoel.snow?.on === false ? "Remettre la neige" : "Couper la neige"}`);
      name();
      ball.addEventListener("click", () => {
        window.ImmigreFx?.haptic?.("light");
        window.ImmigreNoel.snow?.toggle();
        name();
        if (!calm()) $("span", ball).animate([{ transform: "none" }, { transform: "rotate(-18deg) scale(1.08)" }, { transform: "rotate(14deg)" }, { transform: "rotate(-6deg)" }, { transform: "none" }], { duration: 900, easing: "ease-out" });
      });
      hero.append(ball);
    }

    // Dès qu'on défile, le contenu se fond sous la guirlande au lieu de passer derrière les ampoules.
    const veil = () => {
      const top = Math.max($(".app-main")?.scrollTop || 0, window.scrollY || 0);
      document.body.classList.toggle("v4-scrolled", top > 24);
    };
    document.addEventListener("scroll", veil, { passive: true, capture: true });

    window.addEventListener("immigre:viewchange", () => {
      // Lire le défilement ici obligeait à recalculer toute la page une fois de plus, en plein changement d'écran.
      requestAnimationFrame(veil);
      if (!TABS.includes(document.body.dataset.appScreen)) document.querySelectorAll(".v4-sleigh").forEach((sleigh) => sleigh.remove());
      if (calm()) return;
      const side = document.body.dataset.navDirection === "back" ? -1 : 1;
      garland.animate([{ transform: `translateX(${26 * side}px) skewX(${-16 * side}deg)` }, { transform: `translateX(${-9 * side}px) skewX(${8 * side}deg)`, offset: .4 }, { transform: `skewX(${-3 * side}deg)`, offset: .7 }, { transform: "none" }], { duration: 900, easing: "ease-out" });
    });

    // Traîneau : peu après l'ouverture, puis de temps en temps, jamais pendant un jeu ou une fenêtre.
    const deer = '<g><path d="M0 17c3-3 9-4 15-3l5-7 3-1 4 2-1 3-4 1-3 6-1 8-2 0 0-7-8 0-4 7-2 0 2-8Z"/><path d="M22 6l-1-5m1 3 3-3m-1 5 4-4" fill="none" stroke="#fff3cf" stroke-width="1.3" stroke-linecap="round"/></g>';
    const fly = () => {
      const blocked = calm() || document.hidden || !TABS.includes(document.body.dataset.appScreen)
        || root.classList.contains("kafmonde-open") || root.classList.contains("app-update-gate")
        || /(^|\s)\S*-open(\s|$)/.test(document.body.className);
      setTimeout(fly, blocked ? 6000 : 26000);
      if (blocked) return;
      const sleigh = document.createElement("div");
      sleigh.className = "v4-sleigh";
      sleigh.setAttribute("aria-hidden", "true");
      sleigh.innerHTML = `<svg viewBox="0 0 190 62"><g fill="#fff3cf"><g transform="translate(150 12)">${deer}</g><g transform="translate(108 17)">${deer}</g><circle cx="178" cy="21" r="2.6" fill="#ff3b50"/></g><path d="M62 35C90 30 120 34 152 27" fill="none" stroke="#f4c464" stroke-width="1.2"/><path d="M10 30c-2 12 5 18 16 18h26c9 0 14-6 13-15-5 5-10 5-16 5-12 0-13-9-23-10-6 0-11-1-16 2Z" fill="#e2233b"/><path d="M4 55h56c7 0 11-3 11-8M20 48v7m28-7v7" fill="none" stroke="#f4c464" stroke-width="2.4" stroke-linecap="round"/><path d="M12 30c-2-9 3-15 10-15 8 0 11 7 9 15Z" fill="#9a6a35"/><path d="M38 38c-2-9 1-15 8-15s9 6 8 14Z" fill="#c4152c"/><circle cx="47" cy="19" r="5" fill="#ffd9bd"/><path d="M42 20c0 7 11 8 11 0-3 2-8 2-11 0Z" fill="#fff"/><path d="M41 17c1-7 8-10 11-3l-1 3Z" fill="#e2233b"/><circle cx="40" cy="15" r="2" fill="#fff"/></svg>`;
      document.body.append(sleigh);
      const wide = window.innerWidth;
      const flight = sleigh.animate([
        { transform: "translate3d(-200px, 70px, 0) rotate(-9deg)" },
        { transform: `translate3d(${wide * .3}px, 14px, 0) rotate(-5deg)`, offset: .42 },
        { transform: `translate3d(${wide * .66}px, 18px, 0) rotate(3deg)`, offset: .7 },
        { transform: `translate3d(${wide + 20}px, -46px, 0) rotate(-12deg)` },
      ], { duration: 5200, easing: "linear" });
      flight.onfinish = () => sleigh.remove();
      setTimeout(() => sleigh.remove(), 6000);
    };
    setTimeout(fly, 3200);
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
      if (!document.body.classList.contains("app-v2-boot") || performance.now() - started > 2600) { requestAnimationFrame(playIntro); parkSoon(500); }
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
      $$(".v4w-copy > h2, .v4w-copy li, .v4w-copy > button", sheet).forEach((item, index) => item.animate(
        [{ opacity: 0, transform: "translate3d(0, 34px, 0)" }, { opacity: 1, transform: "none" }],
        { duration: 520, delay: 760 + index * 70, easing: GLIDE, fill: "backwards" },
      ));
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

  window.ImmigreV4 = { prepare, welcome, busy: () => Boolean(touching || drag || finishRunning), drag: { start: dragStart, move: dragMove, end: dragEnd } };

  document.body.classList.toggle("v4-noel", noel());
  if (noel()) dressForChristmas();
  setTitle(document.body.dataset.appScreen || "home");
  setTimeout(() => syncHeader(document.body.dataset.appScreen || "home"), 0);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", waitForHome, { once: true });
  else waitForHome();
})();
