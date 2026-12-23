/* Kafmonde — le climat : le temps qu'il fait dans tout le Kafmonde, le même chez tous. Rien n'est demandé au serveur :
   tout se tire de l'horloge commune (t, en secondes), donc on connaît aussi l'avenir (les prévisions du Kafmétéo sont justes).

   Comment ça marche :
   - de grands systèmes se suivent (SYSTEMES : anticyclone, front, air instable, tempête…), un épisode toutes les 20 min ;
   - ils traversent le monde d'ouest en est : chaque lieu a sa place (LIEUX, x) et les reçoit RETARD secondes par cran après
     le précédent. Un orage passe sur la Gare, puis les Toits, l'Accueil, la Plage ;
   - chaque région les traduit à sa façon (local) : un front donne la pluie en ville, la neige à la montagne ou quand il
     gèle, un ciel voilé au désert ; une tempête, un blizzard ici, un mur de sable là ;
   - le sol se souvient (sol) : il se mouille, sèche, gèle, se couvre de neige, d'après les deux dernières heures.

   Aucun dessin ici : meteo.js dessine, sound.js fait le bruit. ?meteo=blizzard (un nom de TEMPS) force un temps, pour essayer.
   imposer({ k, region, de, a }) : le temps choisi dans le centre de contrôle, de l'heure « de » à l'heure « a ». */
(() => {
  "use strict";

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const lisse = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const TAU = Math.PI * 2;

  // Un hasard qui ne dépend que de ses deux nombres : le même pour tout le monde.
  function hache(n, sel = 0) {
    let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((sel | 0) + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  // Un bruit doux entre -1 et 1.
  const onde = (x, sel) => {
    const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return lerp(hache(i, sel), hache(i + 1, sel), s) * 2 - 1;
  };

  /* Chaque temps. nuage : la couverture du ciel ; gris : combien le ciel et le décor s'assombrissent ; pluie, neige, grele ;
     brume ; sable (la poussière dans l'air) ; vent (0,2 : la brise, 1 : la tempête) ; orage (les éclairs) ; chaud (l'air
     qui tremble) ; tornade (au loin). danger : on prévient avant. */
  const RIEN = { nuage: 0, gris: 0, pluie: 0, neige: 0, grele: 0, brume: 0, sable: 0, vent: 0.18, orage: 0, chaud: 0, tornade: 0 };
  const temps = (nom, icone, dit, p, danger = false) => ({ nom, icone, dit, danger, p: { ...RIEN, ...p } });
  const TEMPS = {
    beau: temps("Grand beau", "☀️", "Le ciel se dégage.", { nuage: 0.12 }),
    nuages: temps("Quelques nuages", "⛅", "Des nuages passent.", { nuage: 0.46, gris: 0.04, vent: 0.26 }),
    voile: temps("Ciel voilé", "🌤️", "Un voile glisse dans le ciel.", { nuage: 0.34, gris: 0.12, vent: 0.22, brume: 0.06 }),
    couvert: temps("Ciel couvert", "☁️", "Le ciel se couvre.", { nuage: 0.9, gris: 0.42, vent: 0.3, brume: 0.05 }),
    bruine: temps("Bruine", "🌦️", "Une petite pluie fine.", { nuage: 0.84, gris: 0.4, pluie: 0.24, vent: 0.24, brume: 0.16 }),
    pluie: temps("Pluie", "🌧️", "La pluie arrive.", { nuage: 0.95, gris: 0.58, pluie: 0.62, vent: 0.38, brume: 0.12 }),
    orage: temps("Orage", "⛈️", "L'orage est là.", { nuage: 1, gris: 0.82, pluie: 0.92, vent: 0.62, orage: 1, brume: 0.08 }, true),
    grele: temps("Orage de grêle", "🌩️", "Il grêle. Couvrez les têtes.", { nuage: 1, gris: 0.78, pluie: 0.35, grele: 0.9, vent: 0.58, orage: 0.7 }, true),
    tempete: temps("Tempête", "🌬️", "La tempête se lève.", { nuage: 1, gris: 0.7, pluie: 0.86, vent: 1, brume: 0.14 }, true),
    flocons: temps("Quelques flocons", "🌨️", "Quelques flocons.", { nuage: 0.66, gris: 0.2, neige: 0.3, vent: 0.2 }),
    neige: temps("Neige", "❄️", "La neige se met à tomber.", { nuage: 0.94, gris: 0.34, neige: 0.68, vent: 0.28, brume: 0.12 }),
    blizzard: temps("Blizzard", "🥶", "Le blizzard. On n'y voit plus rien.", { nuage: 1, gris: 0.5, neige: 1, vent: 1, brume: 0.52 }, true),
    brouillard: temps("Brouillard", "🌫️", "Le brouillard tombe.", { nuage: 0.6, gris: 0.26, brume: 0.92, vent: 0.08 }),
    canicule: temps("Grosse chaleur", "🥵", "L'air tremble.", { nuage: 0.05, chaud: 1, vent: 0.12, sable: 0.06 }),
    sable: temps("Tempête de sable", "🏜️", "Un mur de sable arrive.", { nuage: 0.5, gris: 0.3, sable: 1, vent: 1, brume: 0.12 }, true),
    foudre: temps("Orage sec", "🌩️", "Des éclairs, pas une goutte.", { nuage: 0.92, gris: 0.62, sable: 0.22, vent: 0.66, orage: 0.9 }, true),
  };
  const CLES = Object.keys(RIEN);

  // Les régions, et chaque lieu du dehors : sa région, sa place d'ouest en est, son altitude (0 à 1, elle refroidit).
  const REGIONS = {
    montagne: { nom: "La montagne", lieu: "station" },
    ville: { nom: "Kafville", lieu: "kafville" },
    cote: { nom: "La côte", lieu: "plage" },
    desert: { nom: "Le désert", lieu: "armaville" },
  };
  const LIEUX = {
    lac: ["montagne", 0, 0.6], piste: ["montagne", 0.2, 0.7], sommet: ["montagne", 0.4, 1], station: ["montagne", 0.5, 0.6],
    telesiege: ["montagne", 0.8, 0.5], pistes: ["montagne", 1, 0.3],
    gare: ["ville", 2, 0], toits: ["ville", 3, 0], foret: ["ville", 4, 0], kafville: ["ville", 5, 0],
    plage: ["cote", 6, 0],
    oasis: ["desert", 7, 0], erg: ["desert", 8, 0], sahara: ["desert", 9, 0], armadillo: ["desert", 10, 0], armaville: ["desert", 10.5, 0], armagare: ["desert", 11, 0],
  };
  const RETARD = 100;

  // Un lieu fermé a le temps du dehors le plus proche (par ses sorties) : on entend la pluie sur le toit du Kafé.
  const dehors = new Map();
  function dehorsDe(id) {
    if (LIEUX[id]) return id;
    if (dehors.has(id)) return dehors.get(id);
    const Maps = typeof window !== "undefined" ? window.WorldMaps : null;
    let file = [id];
    const vus = new Set(file);
    let trouve = "";
    for (let tour = 0; tour < 6 && !trouve && file.length; tour += 1) {
      const suite = [];
      for (const lieu of file) for (const sortie of Maps?.[lieu]?.exits || []) {
        if (vus.has(sortie.to)) continue;
        vus.add(sortie.to);
        if (LIEUX[sortie.to]) trouve ||= sortie.to;
        suite.push(sortie.to);
      }
      file = suite;
    }
    // Les cartes ne sont pas encore là : on ne retient pas cette réponse.
    if (!trouve) return "kafville";
    dehors.set(id, trouve);
    return trouve;
  }
  const lieuDe = (id) => LIEUX[dehorsDe(id)];

  // ---------- Les grands systèmes ----------

  const EPISODE = 1200;
  const INSTALLE = 240;
  const MUR = { vu: 60 };          // le temps qu'on a pour regarder venir le mur de sable
  const SUITE = {
    haut: { haut: 38, calme: 40, brume: 12, instable: 10 },
    calme: { calme: 28, front: 30, haut: 22, instable: 12, brume: 8 },
    front: { front: 24, calme: 30, instable: 18, tempete: 14, haut: 14 },
    instable: { instable: 14, front: 26, tempete: 16, calme: 34, haut: 10 },
    tempete: { front: 40, calme: 40, instable: 12, tempete: 8 },
    brume: { calme: 42, haut: 34, front: 24 },
  };
  // La saison change les chances : des orages l'été, de la brume l'automne, des tempêtes l'hiver.
  function penche(cible, ete) {
    if (cible === "instable") return 0.45 + 1.1 * ete;
    if (cible === "tempete") return 1.35 - 0.7 * ete;
    if (cible === "brume") return 1.25 - 0.6 * ete;
    if (cible === "haut") return 0.8 + 0.5 * ete;
    return 1;
  }
  const JOUR = 86400;
  // 0 à la mi-janvier, 1 à la mi-juillet.
  const eteA = (t) => 0.5 - 0.5 * Math.cos(TAU * ((t / JOUR - 14.5) / 365.2425 % 1));
  const debut = (k) => k * EPISODE + (hache(k, 3) - 0.5) * 360;

  const memo = new Map();
  function systeme(k) {
    if (memo.has(k)) return memo.get(k);
    // On part de 32 épisodes plus tôt, toujours du même : assez loin pour que le point de départ ne se voie plus.
    let s = "calme";
    for (let i = k - 31; i <= k; i += 1) {
      const ete = eteA(i * EPISODE);
      const choix = Object.entries(SUITE[s]).map(([nom, poids]) => [nom, poids * penche(nom, ete)]);
      let x = hache(i, 2) * choix.reduce((somme, [, poids]) => somme + poids, 0);
      for (const [nom, poids] of choix) { x -= poids; if (x < 0) { s = nom; break; } }
    }
    if (memo.size > 600) memo.clear();
    memo.set(k, s);
    return s;
  }
  function episode(u) {
    const k = Math.floor(u / EPISODE);
    if (u >= debut(k + 1)) return k + 1;
    return u < debut(k) ? k - 1 : k;
  }

  // ---------- La température ----------

  const MOYENNE = { montagne: [-7, 11], ville: [3, 21], cote: [7, 24], desert: [14, 35] };
  const AMPLITUDE = { montagne: 3, ville: 3.5, cote: 2.5, desert: 9 };
  // Le décor est sous la neige (Noël) : il gèle, sinon il pleuvrait sur la neige peinte. fete.js donne la saison.
  const enneige = () => Boolean(typeof window !== "undefined" && window.WorldFete?.season?.() === "noel");
  const heureParis = (t) => (typeof window !== "undefined" && window.WorldSky?.parisHour?.(t)) ?? ((t / 3600 + 1) % 24 + 24) % 24;
  function fond(id, t) {
    const [region, , altitude] = lieuDe(id);
    const [hiver, ete] = MOYENNE[region];
    let c = lerp(hiver, ete, eteA(t)) + AMPLITUDE[region] * Math.cos(TAU * (heureParis(t) - 15) / 24) - altitude * 5 + 2.5 * onde(t / 30000, 21);
    if (region !== "desert" && enneige()) c = Math.min(c - 3, -1.5);
    return c;
  }

  // ---------- Le temps d'un lieu ----------

  // Ce que donne un système ici (u : le tirage de l'épisode, froid : il gèle).
  function local(s, region, froid, u, ete) {
    if (region === "desert") {
      if (s === "haut") return ete > 0.35 && u < 0.7 ? "canicule" : "beau";
      if (s === "calme") return u < 0.55 ? "beau" : "nuages";
      if (s === "front") return froid && u < 0.12 ? "flocons" : u < 0.2 ? "pluie" : u < 0.6 ? "voile" : "couvert";
      if (s === "instable") return u < 0.7 ? "foudre" : "orage";
      if (s === "tempete") return "sable";
      return "voile";
    }
    if (s === "haut") return "beau";
    if (s === "calme") return froid && u < 0.4 ? "flocons" : u < 0.75 ? "nuages" : "voile";
    if (s === "front") return froid ? (u < 0.3 ? "flocons" : "neige") : u < 0.22 ? "couvert" : u < 0.48 ? "bruine" : "pluie";
    if (s === "instable") return froid ? (u < 0.65 ? "neige" : "flocons") : u < 0.24 ? "grele" : "orage";
    if (s === "tempete") return froid ? "blizzard" : "tempete";
    return "brouillard";
  }
  const GEL = 1.2;
  const nomDe = (id, k) => {
    const [region, x] = lieuDe(id);
    const t = debut(k) + x * RETARD;
    // Le désert enneigé : une fois de temps en temps, les nuits froides d'hiver.
    return local(systeme(k), region, fond(id, t) < (region === "desert" ? 6 : GEL), hache(k, 40 + Object.keys(REGIONS).indexOf(region)), eteA(t));
  };

  // Le temps choisi dans le centre de contrôle.
  let voulu = null;
  const force = (() => {
    try { const k = new URLSearchParams(location.search).get("meteo"); return TEMPS[k] ? k : null; } catch { return null; }
  })();
  function imposer(choix) {
    const ok = choix && TEMPS[choix.k] && Number.isFinite(choix.de) && Number.isFinite(choix.a) && choix.a > choix.de;
    voulu = ok ? { k: choix.k, region: REGIONS[choix.region] ? choix.region : "", de: choix.de, a: choix.a } : null;
    sols.clear();
  }
  // Le même ordre partout, mais chaque région le vit à sa façon : pas de mur de sable en ville, pas de blizzard sur les dunes.
  function adapte(k, region, froid) {
    if (region === "desert") return k === "blizzard" || k === "tempete" ? "sable" : k === "brouillard" ? "voile" : k;
    if (k === "sable") return froid ? "blizzard" : "tempete";
    if (k === "foudre") return froid ? "neige" : "orage";
    if (froid) return { pluie: "neige", bruine: "flocons", orage: "neige", grele: "neige", tempete: "blizzard", canicule: "beau" }[k] || k;
    return k === "canicule" && region === "montagne" ? "beau" : k;
  }
  function ordre(id, t) {
    if (force) return { k: force, poids: 1 };
    if (!voulu) return null;
    const [region] = lieuDe(id);
    if (voulu.region && voulu.region !== region) return null;
    const poids = lisse(voulu.de, voulu.de + 25, t) * (1 - lisse(voulu.a, voulu.a + 60, t));
    return poids > 0 ? { k: adapte(voulu.k, region, fond(id, t) < GEL), poids } : null;
  }

  /* Le temps dans ce lieu à l'heure t : { id, avant, k (l'installation, 0 à 1), depuis, p (les réglages mêlés), souffle (le vent
     signé, rafales comprises : vers la droite s'il est positif), rafale, temperature, ressenti, humidite, pression, arc, aurore }. */
  function a(mapId, t) {
    const lieu = dehorsDe(mapId);
    const [region, x] = LIEUX[lieu];
    const u = t - x * RETARD;
    const n = episode(u);
    let id = nomDe(lieu, n), avant = nomDe(lieu, n - 1);
    // Le sable n'arrive pas petit à petit : un mur, qu'on voit venir (mur, plus bas).
    const k = id === "sable" && avant !== "sable" ? lisse(MUR.vu, MUR.vu + 65, u - debut(n)) : lisse(0, INSTALLE, u - debut(n));
    const p = {};
    for (const cle of CLES) p[cle] = lerp(TEMPS[avant].p[cle], TEMPS[id].p[cle], k);
    // Rien n'est figé : les nuages vont et viennent, la pluie forcit et faiblit.
    const vague = onde(u / 150, 11);
    p.nuage = clamp(p.nuage + 0.08 * onde(u / 420, 12));
    p.pluie = clamp(p.pluie * (1 + 0.22 * vague));
    p.neige = clamp(p.neige * (1 + 0.2 * vague));
    p.brume = clamp(p.brume * (1 + 0.15 * onde(u / 200, 13)));
    // Une tornade, au loin, une tempête du désert sur quatre.
    if (region === "desert" && (id === "sable" || id === "foudre") && hache(n, 31) < 0.25) p.tornade = k;
    const o = ordre(lieu, t);
    if (o) {
      for (const cle of CLES) p[cle] = lerp(p[cle], TEMPS[o.k].p[cle], o.poids);
      if (o.poids > 0.5) id = o.k;
    }
    // Le vent : le plus souvent d'ouest, comme les fronts ; il tourne lentement. Les rafales courent d'un lieu à l'autre.
    const sens = clamp((0.55 + onde(u / 2600, 14)) * 3, -1, 1);
    const g = 0.5 + 0.3 * Math.sin(u * 0.41) + 0.2 * Math.sin(u * 0.97 + 1.3) + 0.22 * onde(u / 3.1, 15);
    const rafale = clamp(g);
    const souffle = sens * p.vent * (0.72 + 0.5 * rafale);
    // Un peu moins chaud sous la pluie et dans le vent.
    // Il neige : il gèle ; il pleut : il ne gèle pas (même quand le temps est imposé hors saison).
    const air = fond(lieu, t) - 2.5 * p.pluie - 1.5 * p.neige - 2 * p.vent + 4 * p.chaud;
    const gele = air + (Math.min(air, -1) - air) * Math.min(1, p.neige * 2);
    const temperature = gele + (Math.max(gele, 2) - gele) * Math.min(1, p.pluie * 2) * (1 - Math.min(1, p.neige * 2));
    const humidite = clamp((region === "desert" ? 0.16 : 0.5) + 0.42 * Math.max(p.pluie, p.brume, p.neige * 0.8) + 0.12 * p.nuage, 0.06, 0.99);
    const pression = 1024 - 14 * p.nuage - 16 * p.vent - 8 * p.orage;
    // L'arc-en-ciel : il pleuvait il y a peu, il ne pleut presque plus. meteo.js y ajoute le soleil.
    const pluvieux = TEMPS[avant].p.pluie > 0.4 && TEMPS[id].p.pluie < 0.3 ? Math.sin(Math.PI * clamp((u - debut(n) - 90) / 420)) : 0;
    // L'aurore : certaines nuits claires, à la montagne surtout.
    const nuit = Math.floor((t - 43200) / JOUR);
    const aurore = (region === "montagne" ? hache(nuit, 32) < 0.45 : region === "ville" && hache(nuit, 32) < 0.12) ? clamp(1 - p.nuage * 1.4) : 0;
    return {
      id, avant, k, depuis: debut(n) + x * RETARD, region, lieu, p, souffle, rafale, temperature,
      ressenti: temperature - (temperature < 12 ? 7 * p.vent : 0) + (temperature > 24 ? 5 * humidite : 0),
      humidite, pression, arc: Math.max(0, pluvieux), aurore,
    };
  }

  // ---------- Le sol se souvient ----------

  const PAS = 120, MEMOIRE = 7200;
  const sols = new Map();
  // { eau, neige, glace, sable } de 0 à 1. Recalculé toutes les deux minutes, mêlé entre deux.
  function solA(lieu, n) {
    const cle = `${lieu}·${n}`;
    if (sols.has(cle)) return sols.get(cle);
    let eau = 0, neige = 0, glace = 0, sable = 0;
    for (let t = n * PAS - MEMOIRE; t < n * PAS; t += PAS) {
      const m = a(lieu, t), dt = PAS / 60;
      eau = clamp(eau + dt * (m.p.pluie / 4 + m.p.grele / 14));
      neige = clamp(neige + dt * m.p.neige / 16);
      sable = clamp(sable + dt * (m.p.sable > 0.4 ? m.p.sable / 8 : -0.05));
      if (m.temperature > 0.5) {
        const fonte = Math.min(neige, dt * (0.012 + 0.006 * m.temperature + 0.05 * m.p.pluie));
        neige -= fonte;
        eau = clamp(eau + fonte * 1.6);
        glace = Math.max(0, glace - dt / 6);
      } else {
        const prise = Math.min(eau, dt / 14);
        eau -= prise;
        glace = clamp(glace + prise);
      }
      // Il sèche plus vite au soleil, au chaud et au vent.
      eau = Math.max(0, eau - dt * (1 - m.p.pluie) * (0.022 + 0.0016 * Math.max(0, m.temperature) + 0.03 * m.p.vent * (1 - m.humidite)));
      glace = Math.max(0, glace - dt * 0.006);
    }
    const s = { eau, neige, glace, sable };
    if (sols.size > 80) sols.clear();
    sols.set(cle, s);
    return s;
  }
  function sol(mapId, t) {
    const lieu = dehorsDe(mapId), n = Math.floor(t / PAS), k = t / PAS - n;
    const x = solA(lieu, n), y = solA(lieu, n + 1);
    return { eau: lerp(x.eau, y.eau, k), neige: lerp(x.neige, y.neige, k), glace: lerp(x.glace, y.glace, k), sable: lerp(x.sable, y.sable, k) };
  }

  // ---------- La foudre ----------

  const CASE = 3;
  // Les éclairs des dernières secondes : { at, x (0 à 1 dans le ciel), loin (km), graine }. Le tonnerre suit, à 340 m/s.
  function eclairs(mapId, t, recul = 24) {
    const [, x] = lieuDe(mapId);
    const liste = [];
    const n = Math.floor(t / CASE), sel = 60 + Math.round(x * 10);
    for (let i = n - Math.ceil(recul / CASE); i <= n; i += 1) {
      const u = hache(i, sel);
      if (u > 0.4) continue;
      const at = (i + hache(i, sel + 1) * 0.8) * CASE;
      if (at > t || u > 0.4 * a(mapId, at).p.orage) continue;
      liste.push({ at, x: 0.08 + 0.84 * hache(i, sel + 2), loin: 0.25 + 5.5 * hache(i, sel + 3) ** 1.6, graine: i });
    }
    return liste;
  }

  // ---------- Ce qui traverse la carte ----------

  // Le mur de sable d'une tempête du désert : { loin (il monte à l'horizon, 0 à 1), passe (il traverse la carte, 0 à 1) } ou null.
  function mur(mapId, t) {
    const lieu = dehorsDe(mapId), [region, x] = LIEUX[lieu];
    if (region !== "desert") return null;
    if (force) return null;
    if (voulu && (!voulu.region || voulu.region === region) && adapte(voulu.k, region, false) === "sable") {
      const age = t - voulu.de;
      if (age >= 0 && age < 32) return { loin: lisse(0, 6, age) * (1 - lisse(16, 26, age)), passe: clamp((age - 5) / 27) };
    }
    const u = t - x * RETARD, n = episode(u), age = u - debut(n);
    if (age > MUR.vu + 45 || nomDe(lieu, n) !== "sable" || nomDe(lieu, n - 1) === "sable") return null;
    return { loin: lisse(0, MUR.vu, age) * (1 - lisse(MUR.vu + 20, MUR.vu + 40, age)), passe: clamp((age - MUR.vu) / 45) };
  }

  // La tornade : dans une tempête (de pluie ou de sable), une case de quatre minutes sur trois environ, elle traverse la carte.
  // { k (son chemin, 0 à 1), at, graine } ou null.
  const TOURNEE = 240, TRAVERSE = 34;
  function tornadeA(mapId, t) {
    const lieu = dehorsDe(mapId), sel = 700 + Math.round(LIEUX[lieu][1] * 10), n = Math.floor(t / TOURNEE);
    if (hache(n, sel) > 0.36) return null;
    const at = (n + 0.1 + 0.7 * hache(n, sel + 1)) * TOURNEE;
    if (t < at || t > at + TRAVERSE) return null;
    // Le temps du départ décide : une fois partie, elle va au bout.
    const { p } = a(lieu, at);
    return p.vent > 0.85 && p.neige < 0.2 ? { k: (t - at) / TRAVERSE, at, graine: hache(n, sel + 2) * 100 } : null;
  }

  // La prochaine tornade ici dans moins de « delai » secondes : son heure, ou null.
  function tornadeProche(mapId, t, delai = 120) {
    const sel = 700 + Math.round(lieuDe(mapId)[1] * 10);
    for (let n = Math.floor(t / TOURNEE); n * TOURNEE < t + delai; n += 1) {
      if (hache(n, sel) > 0.36) continue;
      const at = (n + 0.1 + 0.7 * hache(n, sel + 1)) * TOURNEE;
      if (at > t && at < t + delai && tornadeA(mapId, at + 0.01)) return at;
    }
    return null;
  }

  // ---------- Les prévisions ----------

  // Les n prochains épisodes ici : { at, plein (l'heure où il est bien installé), id, temperature, vent, pluie }.
  function previsions(mapId, t, n = 6) {
    const lieu = dehorsDe(mapId), [, x] = LIEUX[lieu];
    const k = episode(t - x * RETARD);
    return Array.from({ length: n }, (_, i) => {
      const at = debut(k + 1 + i) + x * RETARD;
      const m = a(lieu, at + INSTALLE + 30);
      return { at, plein: at + INSTALLE + 30, id: m.id, temperature: m.temperature, vent: m.p.vent, pluie: Math.max(m.p.pluie, m.p.neige, m.p.grele) };
    });
  }
  // Le prochain temps dangereux dans moins de « delai » secondes, s'il change quelque chose : { id, at }, ou null.
  function alerte(mapId, t, delai = 600) {
    const ici = a(mapId, t).id;
    if (voulu && voulu.de > t && voulu.de - t < delai && (!voulu.region || voulu.region === lieuDe(mapId)[0])) {
      const id = a(mapId, voulu.de + 40).id;
      if (TEMPS[id].danger && id !== ici) return { id, at: voulu.de };
    }
    const [suivant] = previsions(mapId, t, 1);
    return suivant && TEMPS[suivant.id].danger && suivant.id !== ici && suivant.at - t < delai ? { id: suivant.id, at: suivant.at } : null;
  }

  // Les Pistes ont leur propre dessin de la neige, de la tempête et du brouillard (maps/piste.js) : leurs parts, somme 1.
  function parts(mapId, t) {
    const { p } = a(mapId, t);
    const storm = lisse(0.55, 0.95, p.vent) * lisse(0.3, 0.7, p.neige);
    const fog = (1 - storm) * lisse(0.3, 0.8, p.brume);
    const snow = (1 - storm - fog) * lisse(0.05, 0.6, p.neige);
    return { storm, fog, snow, clear: Math.max(0, 1 - storm - fog - snow) };
  }

  const vent = (v) => Math.round(8 + 82 * v ** 1.4);

  window.WorldClimat = { TEMPS, REGIONS, LIEUX, a, sol, eclairs, mur, tornadeA, tornadeProche, previsions, alerte, imposer, parts, dehorsDe, systeme, hache, onde, lisse, kmh: vent, get force() { return force; } };
})();
