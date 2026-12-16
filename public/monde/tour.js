/* Le tuto de la première visite : on joue tout de suite. Les premières étapes demandent de le faire pour de vrai
   (marcher, sauter, parler) et passent toutes seules dès que c'est fait ; les suivantes montrent un bout de
   l'interface (le reste s'assombrit) avec une petite carte. On peut le passer, et le revoir depuis le « ? ».
   Le premier clic sur « Suivant » débloque aussi le son du navigateur. Le reste de la page reste cliquable
   pendant le tuto, et les touches du jeu marchent (le bouton « Suivant » ne garde pas le clavier quand l'étape
   demande d'appuyer sur Espace ou Entrée).
   Sur téléphone (html.is-phone, mobile.js), on parle de la manette et des onglets du bas, pas du clavier.
   start({ game }) : app.js donne de quoi suivre le joueur (me : mon perso ; rect : où il est à l'écran). */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const html = document.documentElement;
  const DONE_DELAY = 900;   // le « Bien joué » reste un instant avant l'étape suivante

  // ?nouveau : revivre l'arrivée d'un nouveau joueur (le tuto, puis la carte de saison) sans perdre son perso ni
  // son sac. Lu ici, avant noel-bienvenue.js et app.js, qui regardent ces marques en se chargeant.
  {
    const url = new URL(location.href);
    if (url.searchParams.has("nouveau")) {
      try { ["monde-tuto-v1", "monde-help-seen", "kafmonde-noel-bienvenue"].forEach((key) => localStorage.removeItem(key)); } catch {}
      url.searchParams.delete("nouveau");
      history.replaceState(history.state, "", url);
    }
  }

  // Les étapes. text(touch), targets(touch) : ce qu'on entoure ; me : on entoure son perso ; until(g, s) : l'étape
  // passe toute seule quand c'est vrai (s : ce qu'on a noté en l'ouvrant) ; keys : elle se joue au clavier.
  const STEPS = [
    {
      title: "C'est toi !",
      me: true,
      keys: true,
      text: (touch) => `Bienvenue dans le Kafmonde : les autres joueurs sont là en même temps que toi.<br>${touch
        ? "Marche avec les boutons <b>‹</b> <b>›</b> en bas de l'écran."
        : "Marche avec <kbd>←</kbd> <kbd>→</kbd> (ou <kbd>Q</kbd> <kbd>D</kbd>)."}`,
      targets: (touch) => (touch ? ["#mondeMove"] : []),
      start: (g) => ({ x: g.me()?.body.x ?? 0 }),
      until: (g, s) => Math.abs((g.me()?.body.x ?? s.x) - s.x) > 90,
    },
    {
      title: "Saute",
      me: true,
      keys: true,
      text: (touch) => (touch
        ? "Appuie sur <b>Sauter</b>. La flèche <b>⌃</b> grimpe aux échelles, et <b>⌄</b> entre par une porte, s'assoit ou commande au bar."
        : "Appuie sur <kbd>Espace</kbd>. <kbd>↑</kbd> grimpe aux échelles, et <kbd>↓</kbd> entre par une porte, s'assoit ou commande au bar."),
      targets: (touch) => (touch ? ["#mondeMove"] : []),
      start: (g) => ({ jumped: g.me()?.body.jumped }),
      until: (g, s) => g.me()?.body.jumped !== s.jumped,
    },
    {
      title: "Dis bonjour",
      keys: true,
      text: (touch) => (touch
        ? "Touche le champ, écris et envoie : ton message s'affiche en bulle au-dessus de ta tête. Tape <b>:)</b> ou <b>&lt;3</b> et ton perso fait la tête qui va avec."
        : "Appuie sur <kbd>Entrée</kbd>, écris et renvoie <kbd>Entrée</kbd> : ton message s'affiche en bulle au-dessus de ta tête. Tape <b>:)</b> ou <b>&lt;3</b> et ton perso fait la tête qui va avec."),
      targets: () => ["#mondeChat"],
      start: (g) => ({ said: g.said() }),
      until: (g, s) => g.said() > s.said,
    },
    {
      title: "Danse et smileys",
      text: (touch) => (touch
        ? "L'onglet <b>Émotes</b> : danser, les smileys, les gestes et la soundboard (toute la carte l'entend)."
        : "<b>Danser</b> (ou <kbd>0</kbd>), les smileys (<kbd>1</kbd>…<kbd>9</kbd>), les gestes et la soundboard : toute la carte entend les sons."),
      targets: (touch) => (touch ? ["#mtabs [data-m='emotes']"] : ["#mondeSide"]),
      until: (g) => { const me = g.me(); return Boolean(me?.body.dance || (me?.emote && performance.now() < me.emote.until) || me?.gesture); },
    },
    {
      title: "Ton perso",
      text: (touch) => `${touch ? "L'onglet <b>Perso</b>" : "<b>Apparence</b>"} : choisis ton perso, sa couleur, ses yeux, des accessoires et un chapeau. Celui-là a été tiré au hasard !`,
      targets: (touch) => (touch ? ["#mtabs [data-m='look']"] : ["#mondeLookOpen"]),
    },
    {
      title: "Faim, soif et XP",
      text: () => "Les deux jauges se vident quand tu joues : un verre ou un plat au <b>KafBar</b> (la Kafboîte) ou au <b>Kebab des Sables</b> les remplit. Rester éveillé rapporte de l'<b>XP</b>, et les <b>Kafpoints</b> se dépensent au bar.",
      targets: (touch) => (touch ? ["#mhudStats"] : ["#mondeNeeds", "#mondeMe"]),
    },
    {
      title: "Le plan et tes amis",
      text: (touch) => (touch
        ? "<b>Plan</b> : tous les lieux, et qui est où. <b>Amis</b> : qui est en ligne. Touche quelqu'un dans le jeu pour l'ajouter."
        : "<b>Plan</b> (ou <kbd>M</kbd>) : tous les lieux, et qui est où. <b>Amis</b> : qui est en ligne. Clique sur quelqu'un dans le jeu pour l'ajouter."),
      targets: (touch) => (touch ? ["#mtabs [data-m='plan']", "#mtabs [data-m='friends']"] : ["#mondeNav", "#mondeFriendsOpen"]),
    },
    {
      title: "Tes missions du jour",
      text: (touch) => `Trois missions t'attendent chaque jour, avec des Kafpoints à la clé : c'est par là qu'on commence. ${touch
        ? "Elles sont dans le <b>Menu</b>, avec le son, les réglages et l'aide."
        : $(".head-game") ? "La roue dentée ouvre les réglages. Retrouve l’aide et ce tuto dans <b>…</b>."
        : "Le son et les réglages sont sur <b>🔊</b>, l'aide et ce tuto sur <b>?</b>."} Bonne visite !`,
      targets: (touch) => (touch ? ["#mtabs [data-m='menu']"] : ["#mondeMissionsOpen"]),
    },
  ];

  let tour = null;
  const isTouch = () => html.classList.contains("is-phone") || html.classList.contains("is-touch");

  // Rectangle qui englobe les cibles visibles de l'étape, et mon perso si l'étape le demande (null : carte au centre).
  function targetRect(step) {
    const rects = step.targets(tour.touch)
      .map((selector) => $(selector))
      .filter((element) => element && !element.hidden && element.getClientRects().length)
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height);
    const me = step.me ? tour.game?.rect?.() : null;
    if (!rects.length && !me) return null;
    // Mon perso tout seul (au clavier) ; avec la manette, la manette seule : on se voit au-dessus, éclairé.
    if (me && !rects.length) return me;
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  // card : replacer aussi la carte (à l'ouverture de l'étape) ; sinon, seul le halo suit (mon perso qui marche).
  function layout(card = true) {
    if (!tour) return;
    const { spot } = tour;
    const step = STEPS[tour.index];
    const rect = targetRect(step);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = step.me && !step.targets(tour.touch).length ? 14 : 8;
    const margin = 16;
    if (!rect) {
      spot.classList.add("is-empty");
      Object.assign(spot.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: "0px", height: "0px" });
      if (card) {
        tour.card.style.left = `${Math.max(margin, (vw - tour.card.offsetWidth) / 2)}px`;
        tour.card.style.top = `${Math.max(margin, (vh - tour.card.offsetHeight) / 2)}px`;
      }
      return;
    }
    spot.classList.remove("is-empty");
    Object.assign(spot.style, { left: `${rect.left - pad}px`, top: `${rect.top - pad}px`, width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px` });
    if (!card) return;
    // La carte sous la cible si elle est en haut de l'écran, au-dessus sinon ; sinon à côté.
    // Autour de mon perso, elle se met assez loin pour qu'il puisse marcher sans passer dessous.
    const w = tour.card.offsetWidth;
    const h = tour.card.offsetHeight;
    const gap = step.me ? 60 : 14;
    let top = rect.top + rect.height / 2 < vh / 2 ? rect.bottom + pad + gap : rect.top - pad - gap - h;
    let left = rect.left + rect.width / 2 - w / 2;
    if (top < margin || top + h > vh - margin) {
      top = rect.top + rect.height / 2 - h / 2;
      left = rect.left - pad - 14 - w >= margin ? rect.left - pad - 14 - w : rect.right + pad + 14;
    }
    tour.card.style.left = `${Math.max(margin, Math.min(left, vw - w - margin))}px`;
    tour.card.style.top = `${Math.max(margin, Math.min(top, vh - h - margin))}px`;
  }

  function show(index) {
    tour.index = index;
    tour.doneAt = 0;
    const step = STEPS[index];
    const last = index === STEPS.length - 1;
    tour.state = step.start && tour.game ? step.start(tour.game) : {};
    tour.card.classList.remove("is-done");
    tour.card.querySelector(".monde-tour-title").textContent = step.title;
    tour.card.querySelector(".monde-tour-text").innerHTML = step.text(tour.touch);
    tour.card.querySelector(".monde-tour-count").textContent = `${index + 1} / ${STEPS.length}`;
    // Une étape à faire : « Suivant » devient « Plus tard » (on peut la sauter), et ne prend pas le clavier.
    tour.next.textContent = last ? "C'est parti" : step.until && tour.game ? "Plus tard" : "Suivant";
    tour.next.classList.toggle("is-soft", Boolean(step.until && tour.game) && !last);
    tour.skip.hidden = last;
    layout();
    if (step.keys) {
      if (tour.root.contains(document.activeElement)) document.activeElement.blur();
    } else tour.next.focus({ preventScroll: true });
  }

  // Chaque instant : le halo suit mon perso, et une étape faite affiche « Bien joué » puis passe à la suivante.
  function tick() {
    if (!tour) return;
    tour.raf = requestAnimationFrame(tick);
    const step = STEPS[tour.index];
    if (step.me) layout(false);
    if (!step.until || !tour.game) return;
    const now = performance.now();
    if (!tour.doneAt) {
      let done = false;
      try { done = step.until(tour.game, tour.state); } catch {}
      if (!done) return;
      tour.doneAt = now;
      tour.card.classList.add("is-done");
      tour.card.querySelector(".monde-tour-title").textContent = "Bien joué !";
      window.WorldSound?.play("pop");
    } else if (now - tour.doneAt > DONE_DELAY) {
      if (tour.index < STEPS.length - 1) show(tour.index + 1); else finish();
    }
  }

  function finish() {
    if (!tour) return;
    cancelAnimationFrame(tour.raf);
    window.removeEventListener("resize", tour.onResize);
    document.removeEventListener("keydown", tour.onKey, true);
    tour.root.remove();
    const done = tour.onDone;
    tour = null;
    done?.();
  }

  function start({ onDone, game } = {}) {
    if (tour) finish();
    const root = document.createElement("div");
    root.className = "monde-tour";
    root.innerHTML = `
      <div class="monde-tour-spot" aria-hidden="true"></div>
      <section class="monde-tour-card" role="dialog" aria-modal="false" aria-labelledby="mondeTourTitle">
        <h2 class="monde-tour-title" id="mondeTourTitle"></h2>
        <p class="monde-tour-text"></p>
        <footer>
          <span class="monde-tour-count"></span>
          <button class="monde-tour-skip" type="button">Passer le tuto</button>
          <button class="monde-primary monde-tour-next" type="button"></button>
        </footer>
      </section>`;
    document.body.appendChild(root);
    tour = {
      root,
      spot: root.querySelector(".monde-tour-spot"),
      card: root.querySelector(".monde-tour-card"),
      next: root.querySelector(".monde-tour-next"),
      skip: root.querySelector(".monde-tour-skip"),
      index: 0,
      touch: isTouch(),
      game: game || null,
      state: {},
      onDone,
    };
    tour.next.addEventListener("click", () => (tour.index < STEPS.length - 1 ? show(tour.index + 1) : finish()));
    tour.skip.addEventListener("click", finish);
    tour.onResize = () => layout();
    // Échap ferme le tuto (avant les autres raccourcis de la page). Entrée sur un bouton du tuto
    // reste au tuto (sinon la page ouvrirait le tchat). Les flèches, elles, font bouger le perso.
    tour.onKey = (event) => {
      if (event.key === "Enter" && tour.root.contains(document.activeElement)) { event.stopPropagation(); return; }
      if (event.key !== "Escape") return;
      event.stopPropagation();
      finish();
    };
    window.addEventListener("resize", tour.onResize);
    document.addEventListener("keydown", tour.onKey, true);
    show(0);
    tour.raf = requestAnimationFrame(tick);
  }

  window.WorldTour = { start, get running() { return Boolean(tour); } };
})();
