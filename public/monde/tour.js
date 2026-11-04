/* Le tuto de la première visite : quelques étapes, chacune entoure un bout de l'interface (le reste
   s'assombrit) avec une petite carte qui explique. On peut le passer, et le revoir depuis le « ? ».
   Le premier clic sur « Suivant » débloque aussi le son du navigateur.
   Le reste de la page reste cliquable pendant le tuto (on peut essayer le son tout de suite). */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  // Écran tactile sans souris : on parle des boutons sous la scène, pas du clavier.
  const touch = matchMedia("(hover: none) and (pointer: coarse)").matches;

  // open : panneau à ouvrir pendant l'étape (et à refermer après), en cliquant son bouton.
  const STEPS = [
    {
      title: "Bienvenue dans le Kafmonde",
      html: touch
        ? "Un monde en ligne : les autres joueurs sont là en même temps que toi.<br>Les boutons sous la scène : <b>‹ ›</b> marcher · <b>Sauter</b> · <b>⌃</b> grimper · <b>⌄</b> entrer par une porte, commander au bar ou s'asseoir."
        : "Un monde en ligne : les autres joueurs sont là en même temps que toi.<br><kbd>←</kbd><kbd>→</kbd> marcher · <kbd>Espace</kbd> sauter · <kbd>↑</kbd> grimper · <kbd>↓</kbd> entrer par une porte, commander au bar ou s'asseoir.",
      targets: touch ? ["#mondeMove"] : undefined,
    },
    {
      title: "Le son, c'est ici",
      targets: ["#mondeSoundOpen", "#mondeSound"],
      open: { button: "#mondeSoundOpen", panel: "#mondeSound" },
      html: "Musique ou bruitages trop forts ? Tout se règle en haut à droite : <b>Sons du monde</b>, <b>Musique</b> (la radio et l'écran de la Kafboîte) et <b>Soundboard</b>. Tu peux aussi tout couper.",
    },
    {
      title: "Danse, smileys et sons",
      targets: ["#mondeSide"],
      html: "À côté du tchat : <b>Danser</b> (ou <kbd>0</kbd>), les smileys (<kbd>1</kbd>…<kbd>9</kbd>) et la soundboard. Les sons, toute la carte les entend : 5 au plus toutes les 20 secondes, les pastilles se rechargent.",
    },
    {
      title: "Parler",
      targets: ["#mondeChat"],
      html: "Appuie sur <kbd>Entrée</kbd> et écris : ton message s'affiche en bulle au-dessus de ta tête, pour ceux qui sont dans le même lieu. Tape <b>:)</b> <b>:D</b> ou <b>&lt;3</b> et ton perso fait la tête qui va avec.",
    },
    {
      title: "Ton XP et tes Kafpoints",
      targets: ["#mondeMe"],
      html: "Bouge, parle, danse : trois minutes éveillées te rapportent <b>1 XP</b> (au dodo, rien). Tes Kafpoints se dépensent au <b>KafBar</b> de la Kafboîte (flèche du bas devant le comptoir) : bières, cocktails, tournée générale.",
    },
    {
      title: "Faim et soif",
      targets: ["#mondeNeeds"],
      html: "Tout le monde a faim et soif : les deux jauges se vident quand tu joues. Presque vides, tu traînes, et les autres le voient. Un verre ou un plat au <b>KafBar</b> ou au <b>Kebab des Sables</b> les remplit ; il y a aussi des canettes gratuites au frigo du studio, et une cuisse de poulet au banquet du Trône.",
    },
    {
      title: "Le plan et tes amis",
      targets: ["#mondeNav"],
      html: touch
        ? "<b>Plan</b> : tous les lieux du Kafmonde, combien de monde dans chacun, et où sont tes amis. <b>Amis</b> : combien sont en ligne. Touche quelqu'un dans le jeu pour l'ajouter en ami."
        : "<b>Plan</b> (ou <kbd>M</kbd>) : tous les lieux du Kafmonde, combien de monde dans chacun, et où sont tes amis. <b>Amis</b> : combien sont en ligne. Clique sur quelqu'un dans le jeu pour l'ajouter en ami.",
    },
    {
      title: "Ton perso",
      targets: ["#mondeLookOpen"],
      html: "Choisis ton perso, sa couleur, ses yeux, des oreilles, un nez, une queue, des accessoires et un chapeau. C'est gardé sur cet appareil.",
    },
    {
      title: "Besoin d'un rappel ?",
      targets: ["#mondeHelpOpen"],
      html: "Toutes les commandes sont sur le <b>?</b>, et tu peux y revoir ce tuto. Bonne visite… La Kafboîte est dans le bâtiment de droite, à Kafville.",
    },
  ];

  let tour = null;

  // Rectangle qui englobe les cibles visibles de l'étape (null : carte au centre).
  function targetRect(step) {
    const rects = (step.targets || [])
      .map((selector) => $(selector))
      .filter((element) => element && !element.hidden && element.getClientRects().length)
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width && rect.height);
    if (!rects.length) return null;
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  function layout() {
    if (!tour) return;
    const { spot, card } = tour;
    const step = STEPS[tour.index];
    const rect = targetRect(step);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    const margin = 16;
    if (!rect) {
      spot.classList.add("is-empty");
      Object.assign(spot.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: "0px", height: "0px" });
      card.style.left = `${Math.max(margin, (vw - card.offsetWidth) / 2)}px`;
      card.style.top = `${Math.max(margin, (vh - card.offsetHeight) / 2)}px`;
      return;
    }
    spot.classList.remove("is-empty");
    Object.assign(spot.style, { left: `${rect.left - pad}px`, top: `${rect.top - pad}px`, width: `${rect.width + pad * 2}px`, height: `${rect.height + pad * 2}px` });
    // La carte sous la cible si elle est en haut de l'écran, au-dessus sinon ; sinon à côté.
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let top = rect.top + rect.height / 2 < vh / 2 ? rect.bottom + pad + 14 : rect.top - pad - 14 - h;
    let left = rect.left + rect.width / 2 - w / 2;
    if (top < margin || top + h > vh - margin) {
      top = rect.top + rect.height / 2 - h / 2;
      left = rect.left - pad - 14 - w >= margin ? rect.left - pad - 14 - w : rect.right + pad + 14;
    }
    card.style.left = `${Math.min(Math.max(margin, left), vw - w - margin)}px`;
    card.style.top = `${Math.min(Math.max(margin, top), vh - h - margin)}px`;
  }

  function closeOpened() {
    const opened = tour?.opened;
    if (!opened) return;
    tour.opened = null;
    if (!$(opened.panel)?.hidden) $(opened.button)?.click();
  }

  function show(index) {
    closeOpened();
    tour.index = index;
    const step = STEPS[index];
    if (step.open && $(step.open.panel)?.hidden) {
      $(step.open.button)?.click();
      tour.opened = step.open;
    }
    const last = index === STEPS.length - 1;
    tour.card.querySelector(".monde-tour-title").textContent = step.title;
    tour.card.querySelector(".monde-tour-text").innerHTML = step.html;
    tour.card.querySelector(".monde-tour-count").textContent = `${index + 1} / ${STEPS.length}`;
    tour.next.textContent = last ? "C'est parti" : "Suivant";
    tour.skip.hidden = last;
    layout();
    tour.next.focus({ preventScroll: true });
  }

  function finish() {
    if (!tour) return;
    closeOpened();
    window.removeEventListener("resize", tour.onResize);
    document.removeEventListener("keydown", tour.onKey, true);
    tour.root.remove();
    const done = tour.onDone;
    tour = null;
    done?.();
  }

  function start({ onDone } = {}) {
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
          <button class="monde-tour-skip" type="button">Passer</button>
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
      opened: null,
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
  }

  window.WorldTour = { start, get running() { return Boolean(tour); } };
})();
