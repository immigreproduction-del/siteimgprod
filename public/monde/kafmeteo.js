/* Kafmonde — le Kafmétéo : le widget du temps qu'il fait (à côté du plan ; sur la scène, au téléphone), sa petite fiche (le ciel, la
   température, les trois prochains temps, les quatre régions en gros ; on touche un temps ou une région pour en voir le ciel) et les alertes avant un temps dangereux. Volontairement court, et sans aucune image des
   lieux : on les découvre en y allant (plan.js). Le ciel : meteo-vignette.js.
   Seulement dans les applis (WorldMeteo.active) ; les prévisions sont justes : le climat se calcule d'avance (climat.js). */
(() => {
  "use strict";

  const Climat = window.WorldClimat;
  const Meteo = window.WorldMeteo;
  const KEY = "kafmonde-meteo-alertes";
  const $ = (selector, root = document) => root.querySelector(selector);
  const make = (tag, className = "", text = "") => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const HEURE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  const heure = (t) => HEURE.format(new Date(t * 1000)).replace(":", "\u00a0h\u00a0");
  const degres = (c) => `${Math.round(c) || 0}°`.replace("-", "−");

  let options = null, panel = null, bouton = null, alertes = true;
  let dit = "", prevenu = "", lieu = "", tornadeDite = 0;
  try { alertes = localStorage.getItem(KEY) !== "0"; } catch {}

  // ---------- Les pictogrammes, au trait du jeu ----------

  const nuitA = (t) => window.WorldSky.state(t === undefined ? 0 : Date.now() + (t - options.clock()) * 1000).light < 0.35;
  const NUEE = "M10 24.5a5.8 5.8 0 0 1 .4-11.6 8.3 8.3 0 0 1 15.7-1.1A6.4 6.4 0 0 1 26.5 24.5z";
  const forme = (d, fond, trait = 1.8) => `<path d="${d}" fill="${fond}" stroke="#1f1226" stroke-width="${trait}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const fil = (d, couleur, large = 2.4) => `<path d="${d}" fill="none" stroke="#1f1226" stroke-width="${large + 2.2}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${couleur}" stroke-width="${large}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const nuee = (fond, dy = 0) => `<g transform="translate(0 ${dy})">${forme(NUEE, fond)}<path d="M12.500 15.500q1.500-1.800 3.600-1.400" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" stroke-linecap="round"/></g>`;
  const rond = (x, y, r, fond) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fond}" stroke="#1f1226" stroke-width="1.4"/>`;
  const soleil = (x, y, r, fond = "#ffcb2e") => fil(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, c = Math.cos(a), q = Math.sin(a); return `M${(x + c * (r + 3.2)).toFixed(1)} ${(y + q * (r + 3.2)).toFixed(1)}l${(c * 2.2).toFixed(1)} ${(q * 2.2).toFixed(1)}`; }).join(""), fond, 2) + rond(x, y, r, fond);
  const lune = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${forme("M4-11C-6-12-13-4-12 5C-10 17 7 20 14 6C3 10-4-2 4-11Z", "#ffe9a8", 1.8 / k)}</g>`;
  const eclair = forme("M19 19l-5 8h4l-2 7 8-10h-4.500l3-5z", "#ffd23e", 1.5);
  const PICTOS = {
    beau: (n) => (n ? lune(18, 17, 1) : soleil(18, 18, 7.5)),
    nuages: (n) => (n ? lune(24, 11, 0.62) : soleil(24, 12, 5)) + nuee("#f4f8ff", 5),
    voile: (n) => (n ? lune(18, 15, 0.9) : soleil(18, 15, 6.5)) + fil("M7 25h15M14 30h15", "#dfe8fa"),
    couvert: () => `<g transform="translate(7 -3) scale(.8)">${nuee("#a9b4cf")}</g>` + nuee("#dbe3f3", 6),
    bruine: () => nuee("#dbe3f3", -1) + fil("M14 28l-1 3M22 28l-1 3", "#7cc4ff", 2),
    pluie: () => nuee("#aebbd8", -2) + fil("M12 27l-1.500 5M18.500 27l-1.500 5M25 27l-1.500 5", "#4fa6ff", 2.2),
    orage: () => nuee("#7f86ab", -4) + eclair + fil("M11 25l-1.500 5M27 25l-1.500 5", "#4fa6ff", 2),
    grele: () => nuee("#98a3c6", -3) + rond(12, 28, 2.5, "#eef8ff") + rond(19, 31, 2.5, "#eef8ff") + rond(25, 27, 2.5, "#eef8ff"),
    tempete: () => fil("M5 13h17a4 4 0 1 0-4-4M4 19h25a4 4 0 1 1-4 4M8 25h9a3.500 3.500 0 1 1-3.500 3.500", "#a9d4ff", 2.6),
    flocons: () => nuee("#e8effc", -2) + rond(13, 29, 2.1, "#fff") + rond(23, 30, 2.1, "#fff"),
    neige: () => nuee("#cfdaf0", -3) + rond(11, 27, 2.1, "#fff") + rond(18, 31, 2.3, "#fff") + rond(25, 27, 2.1, "#fff"),
    blizzard: () => fil("M4 27h19a3.700 3.700 0 1 1-3.700 3.700M3 21h9", "#a9e4ff", 2.4) + fil("M21 4v15M14.500 7.800l13 7.500M27.500 7.800l-13 7.500", "#fff", 2.4),
    brouillard: () => nuee("#d5dbe9", -4) + fil("M6 26h20M11 31h19", "#c3cbe0"),
    canicule: (n) => (n ? lune(18, 12, 0.72) : soleil(18, 13, 6.5, "#ff8a3c")) + fil("M6 28q3-3 6 0t6 0 6 0 6 0", "#ffc15c"),
    sable: () => fil("M4 12h18a4 4 0 1 0-4-4M3 19h27M7 26h14a3.500 3.500 0 1 1-3.500 3.500", "#f2b45c", 2.6),
    foudre: () => nuee("#8d86a8", -4) + eclair,
  };
  const picto = (id, nuit) => `<svg viewBox="0 0 36 36" aria-hidden="true">${PICTOS[id](nuit)}</svg>`;

  const CONSEILS = {
    orage: "Reste loin des arbres. Ou pas.", grele: "Trouve un toit.", tempete: "Garde Saut appuyé : ton parapluie te porte.", blizzard: "Le Chalet est ouvert, et il y a une fondue.",
    sable: "Ferme la bouche.", foudre: "Ne lève pas les bras.", canicule: "Bois quelque chose.", brouillard: "Marche doucement.", neige: "Couvre-toi.",
    pluie: "Le parapluie s'ouvre tout seul.", beau: "Rien à signaler. C'est louche.",
  };

  // ---------- Le ciel ----------

  const Vignette = window.WorldMeteoVignette;
  let vue = null, peintA = 0;
  function anime(now) {
    requestAnimationFrame(anime);
    const ouvert = !panel.hidden, tel = window.MondeMobile?.phone;
    // Le petit bouton peut suivre le ciel à 8 Hz. Garder la fiche réactive au défilement.
    const intervalle = tel && !ouvert ? 125 : tel || options.lite?.() ? 28 : 0;
    if (document.hidden || !options.mapId() || now - peintA < intervalle) return;
    peintA = now;
    try {
      const id = Climat.dehorsDe(options.mapId()), t = options.clock();
      if (!tel || !ouvert) Vignette.peint(vue, { id, t, l: 510, place: 0.2, gros: 2.2, direct: tel });
      if (ouvert) fiche(id, t, now);
    } catch (error) { console.warn("Kafmétéo :", error); peintA = Infinity; }
  }

  /* La fiche montre ici et maintenant ; en touchant un des prochains temps, l'heure défile jusqu'à lui (le ciel, le nom, les degrés) ;
     en touchant une région, on passe sous son ciel. Toucher encore ramène ici, maintenant. */
  const DEFILE = 1300;
  let teinte = "", ailleurs = null, but = 0, depart = 0, depuis = -1e9;
  const doux = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
  const file = (now) => now - depuis < DEFILE;
  const decalage = (now) => { const fin = but ? but - options.clock() : 0; return file(now) && !immobile.matches ? depart + (fin - depart) * doux((now - depuis) / DEFILE) : fin; };
  function vers(quand) { const now = performance.now(); depart = decalage(now); depuis = now; if (immobile.matches) fondu(); but = quand; tac(); dessine(); }
  const tac = () => window.MondeMobile?.haptic?.("selection", true);
  // L'ancien ciel s'efface sur le nouveau (un simple fondu : aussi avec « moins d'animations », où l'heure ne défile pas).
  function fondu() {
    const ciel = $("#mondeMeteoVue");
    if (!ciel.width) return;
    const copie = make("canvas", "km-fondu");
    copie.width = ciel.width; copie.height = ciel.height;
    copie.getContext("2d").drawImage(ciel, 0, 0);
    ciel.after(copie);
    copie.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-out", fill: "forwards" });
    setTimeout(() => copie.remove(), 460);
  }
  function region(nom) {
    fondu(); tac();
    const t = options.clock();
    if (!nom || ailleurs?.region === nom) ailleurs = null;
    else { const { id } = enGros(nom, t); ailleurs = { region: nom, id: lieux(nom).find((l) => Climat.a(l, t).id === id) }; }
    // Les prochains temps ne sont plus les mêmes : on revient à maintenant, sans défiler.
    but = 0; depuis = -1e9;
    dessine();
  }
  function fiche(id, t, now) {
    const dec = decalage(now), la = ailleurs?.id || id, quand = t + dec, defile = file(now);
    const m = Climat.a(la, quand);
    window.WorldSky.aLHeure(dec ? Date.now() + dec * 1000 : 0, () => {
      Vignette.peint($("#mondeMeteoVue"), { id: la, t: quand, l: 520, place: 0.8, haute: 0.27, gros: 1.4, file: defile });
      const fond = Vignette.teinte(window.WorldSky.state(), m.p);
      if (fond !== teinte) panel.style.setProperty("--ciel", (teinte = fond));
    });
    const liste = $(".km-coins", panel);
    Vignette.vitre($("#mondeMeteoVitre"), {
      id: la, pluie: m.p.pluie, neige: Climat.sol(la, quand).neige, gel: 0.6 * Climat.lisse(0, 9, -m.temperature), calme: immobile.matches,
      ligne: { x0: liste.offsetLeft, x1: liste.offsetLeft + liste.offsetWidth, y: liste.offsetTop + 1 },
    });
    if (defile) dessine();
  }

  // Ce qui vient : la tornade, sinon le prochain changement. { texte, vite (danger tout proche) }
  function suivi(id, t, m) {
    const la = Climat.tornadeA(m.lieu, t);
    if (la) return { texte: "Tornade !", vite: true };
    const tor = Climat.tornadeProche(id, t, 90);
    if (tor) return { texte: `Tornade ${Math.ceil(tor - t)} s`, vite: true };
    const mur = Climat.mur(m.lieu, t);
    if (mur && mur.passe < 1) return { texte: mur.passe > 0 ? "Mur de sable !" : "Sable en vue", vite: true };
    const suite = Climat.previsions(id, t, 4).find((p) => p.id !== m.id);
    if (!suite || Climat.force) return { texte: court(m.id), vite: false };
    const minutes = Math.max(1, Math.round((suite.at - t) / 60));
    // Une fois sur deux le temps qu'il fait, une fois sur deux ce qui vient ; tout près d'un danger, seulement lui.
    const danger = Climat.TEMPS[suite.id].danger && minutes <= 10;
    return Math.floor(t / 6) % 2 || danger ? { texte: `${court(suite.id)} ${minutes} min`, vite: danger } : { texte: court(m.id), vite: false };
  }
  const COURTS = { nuages: "Nuages", brouillard: "Brume", voile: "Voilé", couvert: "Couvert", grele: "Grêle", flocons: "Flocons", canicule: "Canicule", sable: "Sable", foudre: "Orage sec", beau: "Beau" };
  const court = (id) => COURTS[id] || Climat.TEMPS[id].nom;
  // Un autre mot glisse à sa place ; les minutes, elles, changent sans bouger.
  const immobile = matchMedia("(prefers-reduced-motion: reduce)");
  function ecrit(element, texte) {
    if (element.textContent === texte) return;
    const autre = element.textContent && element.textContent.replace(/\d+/g, "") !== texte.replace(/\d+/g, "");
    element.textContent = texte;
    if (autre && !immobile.matches) element.animate([{ opacity: 0, translate: "0 5px" }, { opacity: 1, translate: "0 0" }], { duration: 320, easing: "cubic-bezier(.2, .8, .3, 1)" });
  }

  // Le reste du monde, en gros : une région, c'est plusieurs cartes, donc le temps qu'il fait à la plupart et la moyenne des degrés.
  const COINS = [["ville", "Accueil"], ["cote", "Plages"], ["desert", "Désert"], ["montagne", "Montagnes"]];
  const lieux = (region) => Object.keys(Climat.LIEUX).filter((id) => Climat.LIEUX[id][0] === region);
  function enGros(region, t) {
    const la = lieux(region).map((id) => Climat.a(id, t));
    const combien = (id) => la.filter((m) => m.id === id).length;
    return { id: la.reduce((a, m) => (combien(m.id) > combien(a) ? m.id : a), la[0].id), temperature: la.reduce((s, m) => s + m.temperature, 0) / la.length };
  }
  // Un bouton qui ne prend pas le clavier au jeu quand on le touche (Espace doit rester « sauter »).
  function touche(clic) {
    const item = make("li"), bouton = make("button");
    bouton.type = "button";
    bouton.addEventListener("pointerdown", (event) => event.preventDefault());
    bouton.addEventListener("mousedown", (event) => event.preventDefault());
    bouton.addEventListener("click", clic);
    item.append(bouton);
    return { item, bouton };
  }
  let rangs = null;
  function coins(t, nuit) {
    if (!rangs) {
      rangs = COINS.map(([cle, nom]) => {
        const { item, bouton } = touche(() => region(cle)), dessin = make("i"), degre = make("b");
        bouton.append(make("span", "", nom), dessin, degre);
        return { cle, nom, item, bouton, dessin, degre, vu: "" };
      });
      $(".km-coins", panel).replaceChildren(...rangs.map((r) => r.item));
    }
    for (const r of rangs) {
      const m = enGros(r.cle, t), vu = `${m.id}${nuit}${degres(m.temperature)}`;
      r.bouton.setAttribute("aria-pressed", String(ailleurs?.region === r.cle));
      if (vu === r.vu) continue;
      r.vu = vu;
      r.dessin.innerHTML = picto(m.id, nuit);
      r.degre.textContent = degres(m.temperature);
      r.bouton.title = Climat.TEMPS[m.id].nom;
      r.bouton.setAttribute("aria-label", `${r.nom} : ${Climat.TEMPS[m.id].nom}, environ ${degres(m.temperature)}`);
    }
  }

  let suiteA = "", boutons = [];
  function dessine() {
    if (panel.hidden) return;
    const t = options.clock(), id = ailleurs?.id || options.mapId();
    if (but && but < t) { but = 0; depuis = -1e9; }
    const quand = t + decalage(performance.now()), m = Climat.a(id, quand);
    // Une région est donnée en gros : les mêmes degrés en haut que sur sa ligne.
    $(".km-temp", panel).textContent = degres(ailleurs ? enGros(ailleurs.region, quand).temperature : m.temperature);
    ecrit($(".km-nom", panel), Climat.TEMPS[m.id].nom);
    coins(quand, nuitA(quand));
    // Les trois prochains changements : un dessin, une heure.
    const suite = [], ici = Climat.a(id, t).id;
    for (const p of Climat.previsions(id, t, 8)) if (suite.length < 3 && p.id !== (suite.at(-1)?.id || ici)) suite.push(p);
    const cle = id + suite.map((p) => `${p.id}${Math.round(p.at)}`).join();
    if (cle !== suiteA) {
      suiteA = cle;
      boutons = suite.map((p) => {
        const nom = Climat.TEMPS[p.id].nom, { item, bouton } = touche(() => vers(but === p.plein ? 0 : p.plein));
        bouton.title = nom;
        bouton.setAttribute("aria-label", `${nom} à ${heure(p.at)}`);
        bouton.innerHTML = picto(p.id, nuitA(p.at + 60));
        bouton.append(make("span", "", heure(p.at)));
        return { item, bouton, plein: p.plein };
      });
      $(".km-suite", panel).replaceChildren(...boutons.map((b) => b.item));
    }
    for (const b of boutons) b.bouton.setAttribute("aria-pressed", String(but === b.plein));
  }

  function montre(ouvert) {
    panel.hidden = !ouvert;
    ailleurs = null; but = 0; depuis = -1e9;
    // À l'ouverture, le nom est là tout de suite : seuls les changements suivants glissent.
    $(".km-nom", panel).textContent = "";
    dessine();
    bouton.setAttribute("aria-expanded", String(ouvert));
  }

  // Chaque seconde : le bouton, le changement de temps dit dans le tchat, l'alerte.
  function veille() {
    const id = options.mapId();
    if (!id) return;
    const t = options.clock(), m = Climat.a(id, t), T = Climat.TEMPS[m.id];
    $(".meteo-degres", bouton).textContent = degres(m.temperature);
    const vient = suivi(id, t, m);
    ecrit($(".meteo-suivi", bouton), vient.texte);
    // data-tip : la bulle d'aide de l'appli (appli.js) ; ailleurs, title.
    const bulle = `Kafmétéo : ${T.nom}, ${degres(m.temperature)}`;
    if (document.documentElement.classList.contains("kafapp")) bouton.dataset.tip = bulle; else bouton.title = bulle;
    bouton.setAttribute("aria-label", bulle);

    const vers = `${m.lieu}·${m.id}`;
    // En changeant de lieu, on découvre le temps qu'il y fait : rien à annoncer.
    if (lieu !== m.lieu) { lieu = m.lieu; dit = vers; } else if (dit !== vers && m.k > 0.12) { dit = vers; options.say(T.dit, T.icone); }

    const alerte = alertes && Climat.alerte(id, t);
    const cle = alerte && `${m.region}·${alerte.id}·${Math.round(alerte.at / 600)}`;
    bouton.dataset.alerte = String(Boolean(alerte) || vient.vite);
    if (alerte && cle !== prevenu) {
      prevenu = cle;
      const minutes = Math.max(1, Math.round((alerte.at - t) / 60)), nom = Climat.TEMPS[alerte.id].nom;
      options.say(`Alerte Kafmétéo : ${nom.toLowerCase()} dans ${minutes} min.`, "⚠️");
      // L'appli Windows ne la montre que si sa fenêtre n'est pas devant.
      window.kafmondeApp?.notify?.(`${nom} dans ${minutes} min`, CONSEILS[alerte.id] || "Kafmétéo", "meteo");
    }
    // La tornade : trente secondes avant, le temps de courir (ou d'y aller).
    const tor = alertes && Climat.tornadeProche(id, t, 30);
    if (tor && tor !== tornadeDite) { tornadeDite = tor; options.say("Une tornade arrive ici. Cours. Ou pas.", "🌪️"); }
    dessine();
  }

  function build(config) {
    if (!Meteo?.active) return;
    options = config;
    bouton = $("#mondeMeteoOpen");
    panel = $("#mondeMeteo");
    if (!bouton || !panel) return;
    vue = $(".meteo-vue", bouton);
    // À côté du plan dans l'appli ; au téléphone, posé en haut de la scène ; sinon il reste dans la barre d'outils.
    if ($(".head-game")) $("#mondeNav").append(bouton);
    else if (window.MondeMobile?.phone) $("#mondeStage").append(bouton);
    bouton.classList.add("meteo-widget");
    bouton.hidden = false;
    document.querySelector("[data-m='meteo']")?.removeAttribute("hidden");
    bouton.addEventListener("click", () => montre(panel.hidden));
    $("#mondeMeteoClose").addEventListener("click", () => montre(false));
    const box = $("#mondeMeteoAlertes");
    $("#mondeMeteoReglage").hidden = false;
    box.checked = alertes;
    box.addEventListener("change", () => { alertes = box.checked; try { localStorage.setItem(KEY, alertes ? "1" : "0"); } catch {} });
    document.addEventListener("pointerdown", (event) => { if (!panel.hidden && !panel.contains(event.target) && !bouton.contains(event.target) && !event.target.closest?.("[data-m]")) montre(false); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !panel.hidden) montre(false); });
    veille();
    setInterval(veille, 1000);
    requestAnimationFrame(anime);
  }

  window.WorldKafmeteo = { build };
})();
