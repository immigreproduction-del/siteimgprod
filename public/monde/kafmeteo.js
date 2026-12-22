/* Kafmonde — le Kafmétéo : le widget du temps qu'il fait (à côté du plan ; sur la scène, au téléphone), sa fiche (un lieu sous son
   vrai ciel, les deux prochaines heures à faire glisser, les quatre régions) et les alertes avant un temps dangereux.
   Les images : meteo-vignette.js. Un lieu où l'on n'est jamais allé reste flou : on le découvre en y allant (plan.js).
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
  let dit = "", prevenu = "", lieu = "", tornadeDite = 0, lieuRange = "";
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
    canicule: () => soleil(18, 13, 6.5, "#ff8a3c") + fil("M6 28q3-3 6 0t6 0 6 0 6 0", "#ffc15c"),
    sable: () => fil("M4 12h18a4 4 0 1 0-4-4M3 19h27M7 26h14a3.500 3.500 0 1 1-3.500 3.500", "#f2b45c", 2.6),
    foudre: () => nuee("#8d86a8", -4) + eclair,
  };
  const picto = (id, nuit) => `<svg viewBox="0 0 36 36" aria-hidden="true">${PICTOS[id](nuit)}</svg>`;

  const CONSEILS = {
    orage: "Reste loin des arbres. Ou pas.", grele: "Trouve un toit.", tempete: "Garde Saut appuyé : ton parapluie te porte.", blizzard: "Le Chalet est ouvert, et il y a une fondue.",
    sable: "Ferme la bouche.", foudre: "Ne lève pas les bras.", canicule: "Bois quelque chose.", brouillard: "Marche doucement.", neige: "Couvre-toi.",
    pluie: "Le parapluie s'ouvre tout seul.", beau: "Rien à signaler. C'est louche.",
  };

  // ---------- Les images ----------

  // Où regarder dans chaque décor. grand : x et largeur, toute la hauteur ; bande : x, y et largeur ; mini : le widget.
  const CADRES = {
    lac: { grand: 250, bande: [0, 170], mini: [560, 190] }, piste: { grand: 260, bande: [0, 120], mini: [600, 170] }, sommet: { grand: 130, bande: [0, 190], mini: [250, 170] },
    station: { grand: 0, bande: [0, 150], mini: [60, 130] }, telesiege: { grand: 200, bande: [0, 100], mini: [500, 200] }, pistes: { grand: 60, bande: [0, 160], mini: [420, 230] },
    gare: { grand: 90, bande: [0, 110], mini: [200, 100] }, toits: { grand: 60, bande: [0, 90], mini: [20, 60] }, foret: { grand: 130, bande: [0, 130], mini: [560, 60] },
    kafville: { grand: 0, bande: [0, 90], mini: [0, 60] }, plage: { grand: 0, bande: [0, 190], mini: [40, 110] }, oasis: { grand: 180, bande: [0, 170], mini: [440, 150] },
    erg: { grand: 220, bande: [0, 200], mini: [560, 190] }, sahara: { grand: 60, bande: [0, 190], mini: [0, 180] }, armadillo: { grand: 60, bande: [0, 90], mini: [120, 70] },
    armaville: { grand: 60, bande: [0, 110], mini: [130, 50] }, armagare: { grand: 230, bande: [0, 110], mini: [180, 90] },
  };
  const Vignette = window.WorldMeteoVignette;
  const VUS = "kafmonde-meteo-vus";
  let vus = new Set(["kafville"]);
  try { vus = new Set(["kafville", ...JSON.parse(localStorage.getItem(VUS) || "[]")]); } catch {}
  const connu = (id) => vus.has(id);
  function decouvre(id) {
    if (vus.has(id)) return;
    vus.add(id);
    try { localStorage.setItem(VUS, JSON.stringify([...vus])); } catch {}
  }

  let avance = 0, joue = false, vue = null, peintA = 0, choisi = "", rang = 0, rangees = [];
  const ici = () => Climat.dehorsDe(options.mapId());
  const lieuVu = () => choisi || ici();
  const heureVue = () => options.clock() + avance * 60;
  // Le ciel à l'heure regardée.
  const cielVu = () => window.WorldSky.state(avance ? Date.now() + avance * 60000 : 0);
  function anime(now) {
    requestAnimationFrame(anime);
    const ouvert = !panel.hidden, tel = window.MondeMobile?.phone;
    // Ces petites images n'ont pas besoin de 60 images par seconde.
    if (document.hidden || !options.mapId() || now - peintA < (ouvert ? (tel ? 45 : 30) : tel ? 120 : 60)) return;
    const dt = Math.min(0.2, (now - peintA) / 1000);
    peintA = now;
    try {
      const id = ici(), [x, y] = CADRES[id].mini;
      if (!ouvert || rang % 3 === 0) Vignette.peint(vue, { id, t: options.clock(), S: window.WorldSky.state(), x, y, l: 620, gros: 2.6, attente: 300 });
      if (!ouvert) { rang += 1; return; }
      if (joue) { avance += dt * 7; if (avance >= 120) { avance = 120; joue = false; } regle(); }
      const S = cielVu(), t = heureVue(), grand = $("#mondeMeteoVue"), lieu = lieuVu(), l = Math.min(1280, (720 * grand.clientWidth) / Math.max(1, grand.clientHeight));
      Vignette.peint(grand, { id: lieu, t, S, x: Math.min(CADRES[lieu].grand, 1280 - l), y: 0, l, ombre: !connu(lieu), gros: 1.7, attente: tel ? 160 : 60 });
      // Les régions : une par image, chacune son tour.
      const r = rangees[rang % rangees.length];
      if (r) Vignette.peint(r.canvas, { id: r.id, t, S, x: CADRES[r.id].bande[0], y: CADRES[r.id].bande[1], l: 1280, ombre: !connu(r.id), gros: 2.4, attente: 600 });
      rang += 1;
    } catch (error) { console.warn("Kafmétéo :", error); peintA = Infinity; }
  }

  // ---------- Les deux prochaines heures ----------

  const FENETRE = 7200, HAUT = 138;
  const COULEURS = { beau: "#ffd23e", nuages: "#b9d4f5", voile: "#e6dcae", couvert: "#97a1bd", bruine: "#83b7de", pluie: "#4a8fe0", orage: "#9a5cf0", grele: "#a48af0", tempete: "#5a78f0", flocons: "#dbe9fb", neige: "#ffffff", blizzard: "#7fd6f5", brouillard: "#b9c0d4", canicule: "#ff8a3c", sable: "#e89a42", foudre: "#b061d8" };
  let courbeA = "", yDe = () => 80, largeur = 0, regleA = "";
  const pas = (n) => n.toFixed(1);
  function courbe() {
    const hote = $(".km-courbe", panel), w = hote.clientWidth, t = options.clock(), id = lieuVu(), cle = `${id}·${Math.floor(t / 60)}·${w}`;
    if (!w || cle === courbeA) return;
    courbeA = cle; largeur = w;
    const x = (at) => ((at - t) / FENETRE) * w;
    const temps = Array.from({ length: 41 }, (_, i) => Climat.a(id, t + (i * FENETRE) / 40).temperature);
    // Au moins quatre degrés de haut : un demi-degré d'écart ne fait pas une montagne.
    const milieu = (Math.min(...temps) + Math.max(...temps)) / 2, demi = Math.max(2, (Math.max(...temps) - Math.min(...temps)) / 2);
    const y = (c) => 82 - ((c - milieu) / demi) * 13;
    yDe = (k) => { const i = Math.min(39, Math.floor(k * 40)), f = k * 40 - i; return y(temps[i] + (temps[i + 1] - temps[i]) * f); };
    const ligne = temps.map((c, i) => `${i ? "L" : "M"}${pas((i / 40) * w)} ${pas(y(c))}`).join("");

    // Un morceau par temps : son pictogramme, sa température, l'heure où il commence.
    const debuts = [{ at: t, id: Climat.a(id, t).id }, ...Climat.previsions(id, t, 8).filter((p) => p.at < t + FENETRE)];
    const morceaux = [];
    for (const p of debuts) if (morceaux.at(-1)?.id !== p.id) morceaux.push({ ...p });
    morceaux.forEach((p, i) => { p.fin = morceaux[i + 1]?.at ?? t + FENETRE; });
    let tons = "", dessus = "", bandes = "", heures = "", libre = 74;
    for (const p of morceaux) {
      const a = x(p.at), b = x(p.fin), c = (a + b) / 2, fondu = Math.min(3, ((b - a) / w) * 40);
      tons += `<stop offset="${pas((a / w) * 100 + fondu)}%" stop-color="${COULEURS[p.id]}"/><stop offset="${pas((b / w) * 100 - fondu)}%" stop-color="${COULEURS[p.id]}"/>`;
      if (Climat.TEMPS[p.id].danger) bandes += `<rect x="${pas(a)}" y="0" width="${pas(b - a)}" height="114" fill="url(#kmDanger)"/>`;
      if (b - a > 24) {
        const cx = Math.max(17, Math.min(w - 17, c));
        dessus += `<g transform="translate(${pas(cx - 15)} 5) scale(.84)">${PICTOS[p.id](nuitA((p.at + p.fin) / 2))}</g><text class="km-deg" x="${pas(cx)}" y="${pas(yDe(cx / w) - 11)}">${degres(Climat.a(id, (p.at + p.fin) / 2).temperature)}</text>`;
      }
      if (p.at > t && a > libre && a < w - 22) { heures += `<text x="${pas(a)}" y="131">${heure(p.at)}</text><path d="M${pas(a)} 114v5" stroke="#fff" stroke-opacity=".35"/>`; libre = a + 56; }
    }
    $(".km-dessin", hote).innerHTML = `<svg width="${w}" height="${HAUT}" viewBox="0 0 ${w} ${HAUT}" aria-hidden="true"><defs><linearGradient id="kmTons">${tons}</linearGradient><linearGradient id="kmFond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient><linearGradient id="kmDanger" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d3b" stop-opacity="0"/><stop offset="1" stop-color="#ff9d3b" stop-opacity=".3"/></linearGradient><mask id="kmMasque"><rect y="60" width="${w}" height="54" fill="url(#kmFond)"/></mask></defs>${bandes}<g mask="url(#kmMasque)"><path d="${ligne}V114H0Z" fill="url(#kmTons)"/></g><path d="${ligne}" fill="none" stroke="url(#kmTons)" stroke-width="3" stroke-linejoin="round"/>${dessus}<g class="km-heures-txt"><text x="0" y="131" class="km-la">Maintenant</text>${heures}</g></svg>`;
  }
  const DUREE = (n) => (n < 60 ? `${n} min` : n === 60 ? "1 h" : n >= 120 ? "2 h" : `1 h ${String(n - 60).padStart(2, "0")}`);
  function regle() {
    courbe();
    const champ = $(".km-courbe input", panel), n = Math.round(avance), dit = n ? `Dans ${DUREE(n)}` : "Maintenant";
    champ.value = String(n);
    champ.setAttribute("aria-valuetext", n ? `${dit}, ${heure(heureVue())}` : dit);
    const tete = $(".km-curseur", panel);
    tete.style.transform = `translateX(${pas((avance / 120) * largeur)}px)`;
    tete.style.setProperty("--y", `${pas(yDe(avance / 120))}px`);
    const bouton_ = $(".km-joue", panel);
    bouton_.dataset.joue = String(joue); bouton_.setAttribute("aria-pressed", String(joue));
    const cle = `${n}·${lieuVu()}`;
    if (regleA !== cle) { regleA = cle; dessine(); }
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
    if (!suite || Climat.force) return { texte: Climat.TEMPS[m.id].nom, vite: false };
    const minutes = Math.max(1, Math.round((suite.at - t) / 60));
    // Une fois sur deux le temps qu'il fait, une fois sur deux ce qui vient ; tout près d'un danger, seulement lui.
    const danger = Climat.TEMPS[suite.id].danger && minutes <= 10;
    return Math.floor(t / 6) % 2 || danger ? { texte: `${COURTS[suite.id] || Climat.TEMPS[suite.id].nom} ${minutes} min`, vite: danger } : { texte: COURTS[m.id] || Climat.TEMPS[m.id].nom, vite: false };
  }
  const COURTS = { nuages: "Nuages", voile: "Voilé", couvert: "Couvert", grele: "Grêle", flocons: "Flocons", canicule: "Canicule", sable: "Sable", foudre: "Orage sec", beau: "Beau" };

  // La suite, en une phrase : les deux prochains changements.
  function phrase(id, t, m) {
    if (Climat.tornadeA(id, t)) return "Une tornade passe ici.";
    const suite = [];
    for (const p of Climat.previsions(id, t, 5)) if (p.id !== (suite.at(-1)?.id || m.id)) suite.push(p);
    if (!suite.length || Climat.force) return CONSEILS[m.id] || Climat.TEMPS[m.id].dit;
    const dit = suite.slice(0, 2).map((p, i) => `${i ? "puis " : ""}${Climat.TEMPS[p.id].nom[i ? "toLowerCase" : "toString"]()} ${i ? "à" : "vers"} ${heure(p.at)}`);
    return `${dit.join(", ")}.`;
  }

  function dessine() {
    if (!panel || panel.hidden) return;
    const t = heureVue(), id = lieuVu(), m = Climat.a(id, t);
    $(".km-lieu", panel).textContent = options.mapName(id);
    $(".km-moment", panel).textContent = avance >= 0.5 ? `${heure(t)}, dans ${DUREE(Math.round(avance))}` : !connu(id) ? "Tu n'y es pas encore allé" : "En ce moment";
    $(".km-temp", panel).textContent = degres(m.temperature);
    $(".km-nom", panel).textContent = Climat.TEMPS[m.id].nom;
    $(".km-phrase", panel).textContent = phrase(id, t, m);
    const vent = $(".km-vent", panel);
    $(".km-ressenti", panel).textContent = `Ressenti ${degres(m.ressenti)}`;
    vent.lastChild.textContent = `${Climat.kmh(m.p.vent)} km/h`;
    vent.firstElementChild.style.transform = `scaleX(${m.souffle < 0 ? -1 : 1})`;
    for (const r of rangees) {
      const q = Climat.a(r.id, t);
      r.temp.textContent = degres(q.temperature);
      r.nom.textContent = Climat.TEMPS[q.id].nom;
      if (r.dessin !== `${q.id}${nuitA(t)}`) { r.dessin = `${q.id}${nuitA(t)}`; r.picto.innerHTML = picto(q.id, nuitA(t)); }
      r.bouton.setAttribute("aria-pressed", String(r.id === id));
      r.bouton.dataset.danger = String(Climat.TEMPS[q.id].danger);
    }
  }

  // Les quatre régions, d'ouest en est ; la mienne montre le lieu où je suis.
  function range() {
    const moi = ici(), mienne = Climat.a(moi, options.clock()).region;
    rangees = Object.entries(Climat.REGIONS).map(([cle, region]) => {
      const id = cle === mienne ? moi : region.lieu, item = make("li"), bouton_ = make("button", "km-region"), canvas = document.createElement("canvas");
      bouton_.type = "button";
      const texte = make("span", "km-region-texte"), titre = make("strong", "", cle === mienne ? options.mapName(moi) : region.nom), nom = make("small"), dessin = make("span", "km-region-picto"), temp = make("b");
      if (cle === mienne) titre.append(make("em", "", "Tu es là"));
      texte.append(titre, nom);
      bouton_.append(canvas, texte, dessin, temp);
      bouton_.addEventListener("click", () => { choisi = id; regle(); panel.querySelector(".km-corps").scrollTo({ top: 0, behavior: calme.matches ? "auto" : "smooth" }); });
      item.append(bouton_);
      return { id, item, canvas, nom, temp, picto: dessin, bouton: bouton_, dessin: "" };
    });
    $(".km-regions", panel).replaceChildren(...rangees.map((r) => r.item));
  }
  const calme = matchMedia("(prefers-reduced-motion: reduce)");

  function montre(ouvert) {
    panel.hidden = !ouvert;
    // On rouvre toujours sur maintenant.
    avance = 0; joue = false; choisi = ""; regleA = "";
    if (ouvert) { range(); regle(); $(".km-corps", panel).scrollTop = 0; }
    bouton.setAttribute("aria-expanded", String(ouvert));
  }

  // Chaque seconde : le bouton, le changement de temps dit dans le tchat, l'alerte.
  function veille() {
    const id = options.mapId();
    if (!id) return;
    const t = options.clock(), m = Climat.a(id, t), T = Climat.TEMPS[m.id];
    $(".meteo-degres", bouton).textContent = degres(m.temperature);
    const vient = suivi(id, t, m);
    $(".meteo-suivi", bouton).textContent = vient.texte;
    // data-tip : la bulle d'aide de l'appli (appli.js) ; ailleurs, title.
    const bulle = `Kafmétéo : ${T.nom}, ${degres(m.temperature)}`;
    if (document.documentElement.classList.contains("kafapp")) bouton.dataset.tip = bulle; else bouton.title = bulle;
    bouton.setAttribute("aria-label", bulle);

    decouvre(m.lieu);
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
    if (!panel.hidden && !joue) { if (lieuRange !== m.lieu) { lieuRange = m.lieu; range(); } if (Math.floor(t) % 5 === 0) regleA = ""; regle(); }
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
    $(".km-courbe input", panel).addEventListener("input", (event) => { joue = false; avance = Number(event.target.value); regle(); });
    $(".km-joue", panel).addEventListener("click", () => { joue = !joue; if (joue && avance >= 119) avance = 0; regle(); });
    const box = $("#mondeMeteoAlertes");
    box.checked = alertes;
    box.addEventListener("change", () => { alertes = box.checked; try { localStorage.setItem(KEY, alertes ? "1" : "0"); } catch {} });
    document.addEventListener("pointerdown", (event) => { if (!panel.hidden && !panel.contains(event.target) && !bouton.contains(event.target) && !event.target.closest?.("[data-m]")) montre(false); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !panel.hidden) montre(false); });
    veille();
    setInterval(veille, 1000);
    // Après le décor du jeu, qui passe d'abord.
    setTimeout(() => { for (const region of Object.values(Climat.REGIONS)) Vignette.charge(region.lieu); }, 6000);
    requestAnimationFrame(anime);
  }

  window.WorldKafmeteo = { build };
})();
