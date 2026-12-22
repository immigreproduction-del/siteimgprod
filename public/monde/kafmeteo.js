/* Kafmonde — le Kafmétéo : le widget du temps qu'il fait (à côté du plan ; sur la scène, au téléphone), son bulletin (le lieu, le
   radar et un curseur pour avancer de deux heures, les prochains temps, les régions) et les alertes avant un temps dangereux.
   Les tableaux animés : meteo-vignette.js. Seulement dans les applis (WorldMeteo.active) ; les prévisions sont justes : le climat
   se calcule d'avance (climat.js). */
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
  const heure = (t) => HEURE.format(new Date(t * 1000)).replace(":", " h ");
  const degres = (c) => `${Math.round(c) || 0}°`.replace("-", "−");

  let options = null, panel = null, bouton = null, alertes = true;
  let dit = "", prevenu = "", lieu = "", tornadeDite = 0;
  try { alertes = localStorage.getItem(KEY) !== "0"; } catch {}

  // La nuit, pas de soleil dans les pictogrammes.
  function icone(id, t) {
    const h = window.WorldSky?.parisHour?.(t) ?? 12, jour = Climat.a("kafville", t) && h > 7.5 && h < 19;
    if (jour) return Climat.TEMPS[id].icone;
    return { beau: "🌙", nuages: "☁️", voile: "🌙", canicule: "🌙" }[id] || Climat.TEMPS[id].icone;
  }

  const CONSEILS = {
    orage: "Reste loin des arbres. Ou pas.", grele: "Trouve un toit.", tempete: "Garde Saut appuyé : ton parapluie te porte.", blizzard: "Le Chalet est ouvert, et il y a une fondue.",
    sable: "Ferme la bouche.", foudre: "Ne lève pas les bras.", canicule: "Bois quelque chose.", brouillard: "Marche doucement.", neige: "Couvre-toi.",
    pluie: "Le parapluie s'ouvre tout seul.", beau: "Rien à signaler. C'est louche.",
  };

  // ---------- Le temps qui passe : les tableaux ----------

  const Vignette = window.WorldMeteoVignette;
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  let avance = 0, joue = false, vue = null, debut = performance.now(), peintA = 0, rubanA = "";
  const heureVue = () => options.clock() + avance * 60;
  // Le ciel à l'heure regardée.
  const cielA = () => (avance ? window.WorldSky.state(Date.now() + avance * 60000) : window.WorldSky.state());
  function prepare(canvas) {
    const box = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (!w || !h || !box.width) return null;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return [ctx, canvas.clientWidth, canvas.clientHeight];
  }
  // L'éclair du jeu, au même instant (une seule lueur douce quand les animations sont réduites).
  function eclairA(id, t, m) {
    if (m.p.orage < 0.05) return null;
    for (const e of Climat.eclairs(id, t, 3)) { const age = t - e.at; if (age >= 0 && age < 0.6) return { eclair: calme.matches ? 0.35 * Math.sin((Math.PI * age) / 0.6) : Math.max(Math.exp(-(((age - 0.06) / 0.06) ** 2)), 0.6 * Math.exp(-(((age - 0.24) / 0.08) ** 2))), eclairX: e.x, graine: e.graine }; }
    return null;
  }
  function tableau(canvas, t, S, perso) {
    const place = canvas && prepare(canvas);
    if (!place) return;
    const id = options.mapId(), m = Climat.a(id, t), tor = Climat.tornadeA(m.lieu, t);
    Vignette.tableau(...place, { m, S, s: Climat.sol(id, t), a: ((performance.now() - debut) / 1000) * (calme.matches ? 0.4 : 1), perso, ...eclairA(id, t, m), tornade: tor ? (m.souffle < 0 ? 1 - tor.k : tor.k) : null });
  }
  function anime(now) {
    requestAnimationFrame(anime);
    const ouvert = !panel.hidden, tel = window.MondeMobile?.phone;
    // Le petit tableau n'a pas besoin de 60 images par seconde.
    if (document.hidden || !options.mapId() || now - peintA < (tel ? (ouvert ? 50 : 110) : ouvert ? 30 : 50)) return;
    const dt = Math.min(0.2, (now - peintA) / 1000);
    peintA = now;
    try {
      tableau(vue, options.clock(), window.WorldSky.state(), 0.38);
      if (!ouvert) return;
      if (joue) { avance += dt * 7; if (avance >= 120) { avance = 120; joue = false; } regle(); }
      const S = cielA(), t = heureVue(), r = prepare($(".meteo-radar canvas", panel));
      tableau($("#mondeMeteoVue"), t, S, 0.62);
      if (r) Vignette.radar(...r, { t, S, a: (now - debut) / 1000 * (calme.matches ? 0.4 : 1), ici: Climat.dehorsDe(options.mapId()) });
    } catch (error) { console.warn("Kafmétéo :", error); peintA = Infinity; }
  }

  // ---------- Le curseur ----------

  let regleA = -1;
  function regle() {
    const champ = $(".meteo-ruban input", panel), n = Math.round(avance), t = heureVue();
    champ.value = String(n);
    champ.parentElement.style.setProperty("--la", `${(n / 120) * 100}%`);
    const dit = n ? `Dans ${n < 60 ? `${n} min` : `1 h${n > 60 ? ` ${String(n - 60).padStart(2, "0")}` : ""}`.replace("1 h 60", "2 h")}` : "Maintenant";
    $(".meteo-temps output", panel).textContent = n ? `${dit} · ${heure(t)}` : dit;
    champ.setAttribute("aria-valuetext", dit);
    const bouton_ = $(".meteo-joue", panel);
    bouton_.textContent = joue ? "❚❚" : "▶"; bouton_.setAttribute("aria-pressed", String(joue));
    if (regleA !== n) { regleA = n; dessine(); }
  }
  // Le ruban sous le curseur : la couleur du temps, minute après minute.
  const COULEURS = { beau: "#ffd23e", nuages: "#b9d4f5", voile: "#d9d3b4", couvert: "#8a93ad", bruine: "#83b7de", pluie: "#4a8fe0", orage: "#8a4fe0", grele: "#a48af0", tempete: "#3e55c4", flocons: "#dbe9fb", neige: "#ffffff", blizzard: "#7fd6f5", brouillard: "#a9b0c4", canicule: "#ff8a3c", sable: "#d98a3a", foudre: "#b061d8" };
  function ruban() {
    const id = options.mapId(), t = options.clock(), cle = `${id}·${Math.floor(t / 60)}`;
    if (cle === rubanA) return;
    rubanA = cle;
    const tons = Array.from({ length: 41 }, (_, i) => `${COULEURS[Climat.a(id, t + i * 180).id]} ${((i / 40) * 100).toFixed(1)}%`);
    $(".meteo-ruban i", panel).style.background = `linear-gradient(90deg, ${tons.join(", ")})`;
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

  function dessine() {
    if (!panel || panel.hidden) return;
    const t = heureVue(), id = options.mapId(), m = Climat.a(id, t), T = Climat.TEMPS[m.id];
    ruban();
    const titre = $(".meteo-titre", panel);
    $("strong", titre).textContent = degres(m.temperature);
    $("span", titre).textContent = T.nom;
    $("small", titre).textContent = options.mapName(m.lieu);

    const corps = $(".meteo-corps", panel);
    corps.replaceChildren(make("p", "meteo-conseil", CONSEILS[m.id] || T.dit));
    const alerte = Climat.alerte(id, t);
    if (alerte) corps.append(make("p", "meteo-alerte", `⚠️ ${Climat.TEMPS[alerte.id].nom} vers ${heure(alerte.at)}`));

    const mesures = make("dl", "meteo-mesures");
    const fleche = Math.abs(m.souffle) < 0.03 ? "" : m.souffle > 0 ? " →" : " ←";
    for (const [nom, valeur] of [["Ressenti", degres(m.ressenti)], ["Vent", `${Climat.kmh(m.p.vent)} km/h${fleche}`], ["Humidité", `${Math.round(m.humidite * 100)} %`], ["Pression", `${Math.round(m.pression)} hPa`]]) {
      const case_ = make("div");
      case_.append(make("dt", "", nom), make("dd", "", valeur));
      mesures.append(case_);
    }
    corps.append(mesures, make("h3", "", "Ensuite, ici"));

    const suite = make("ol", "meteo-suite");
    for (const p of Climat.previsions(id, t, 6)) {
      const item = make("li");
      item.title = Climat.TEMPS[p.id].nom;
      item.dataset.danger = String(Climat.TEMPS[p.id].danger);
      item.append(make("small", "", heure(p.at)), make("span", "", icone(p.id, p.at)), make("b", "", degres(p.temperature)), make("em", "", Climat.TEMPS[p.id].nom));
      suite.append(item);
    }
    corps.append(suite, make("h3", "", "Dans le Kafmonde"));

    // D'ouest en est, dans le sens où passent les fronts.
    const regions = make("ul", "meteo-regions");
    for (const [cle, region] of Object.entries(Climat.REGIONS)) {
      const r = Climat.a(region.lieu, t), item = make("li");
      item.dataset.ici = String(cle === m.region);
      const nom = make("div");
      nom.append(make("strong", "", region.nom), make("small", "", Climat.TEMPS[r.id].nom));
      item.append(make("span", "", icone(r.id, t)), nom, make("b", "", degres(r.temperature)));
      regions.append(item);
    }
    corps.append(regions);
  }

  function montre(ouvert) {
    panel.hidden = !ouvert;
    // On rouvre toujours sur maintenant.
    avance = 0; joue = false; regleA = -1;
    regle();
    panel.scrollTop = 0;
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
    if (panel && !panel.hidden && !joue && Math.floor(t) % 5 === 0 && !panel.contains(document.activeElement?.closest?.(".meteo-corps"))) dessine();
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
    $(".meteo-ruban input", panel).addEventListener("input", (event) => { joue = false; avance = Number(event.target.value); regle(); });
    $(".meteo-joue", panel).addEventListener("click", () => { joue = !joue; if (joue && avance >= 119) avance = 0; regle(); });
    const box = $("#mondeMeteoAlertes");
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
