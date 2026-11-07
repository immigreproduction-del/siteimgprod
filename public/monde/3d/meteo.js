/* Armadillo en 3D — le temps qu'il fait. Le Kafmonde en 2D n'a pas de météo (sky.js ne connaît que l'heure) : celle-ci suit, comme lui, l'horloge
   réelle. Le temps se tire d'un hasard réglé sur l'heure qu'il est vraiment : tout le monde voit le même ciel au même moment, et on le retrouve
   en rechargeant la page. Il va par épisodes d'une demi-heure environ, souvent le même d'un épisode à l'autre ; un nouveau temps s'installe
   en six à onze minutes, jamais d'un coup. Rien ici ne dépend de Three.js : ciel.js en tire la lumière et les nuages, rendu.js l'air et la
   pluie, flore.js, vie.js et betes.js le vent (VENT, plus bas).
   Les temps d'un désert : le grand beau, quelques beaux cumulus, le voile de chaleur, les nuages hauts, le vent de poussière, le ciel couvert,
   et rarement un orage, qu'on voit au loin. Une fois sur quatre, il passe sur la ville : c'est l'averse. */

/* Chaque temps : couv, les cumulus (0 : aucun, 0,85 : le ciel en est plein) ; cirrus, les voiles d'altitude (1 : ceux d'avant) ; voile, le ciel
   laiteux de la chaleur ; gris, la nappe d'un ciel couvert ; pous, la poussière dans l'air ; vent, sa force (0,35 : la brise ordinaire) ;
   orage, la cellule d'orage ; soleil, ce qui passe du soleil ; brume, combien l'horizon se voile (1 : comme avant). */
export const TEMPS = {
  beau: { nom: "Grand beau", dit: ["Le ciel se dégage", "Grand beau sur Armadillo : le soleil tape, les ombres sont franches."], couv: 0.3, cirrus: 0.55, voile: 0.04, gris: 0, pous: 0.04, vent: 0.25, orage: 0, soleil: 1, brume: 0.85 },
  cumulus: { nom: "Beaux nuages", dit: ["Des nuages arrivent", "De beaux cumulus ; leurs ombres passent sur la ville."], couv: 0.58, cirrus: 0.75, voile: 0.08, gris: 0.04, pous: 0.04, vent: 0.38, orage: 0, soleil: 1, brume: 1 },
  chaleur: { nom: "Voile de chaleur", dit: ["La chaleur monte", "Le ciel blanchit, l'air tremble au loin, l'horizon se perd dans la poussière."], couv: 0.12, cirrus: 0.4, voile: 1, gris: 0, pous: 0.32, vent: 0.14, orage: 0, soleil: 0.92, brume: 2 },
  hauts: { nom: "Nuages hauts", dit: ["Des voiles d'altitude", "Le ciel se strie de nuages hauts ; la lumière s'adoucit un peu."], couv: 0.2, cirrus: 1.7, voile: 0.22, gris: 0.14, pous: 0.02, vent: 0.3, orage: 0, soleil: 0.86, brume: 1.1 },
  vent: { nom: "Vent de poussière", dit: ["Le vent se lève", "La poussière court dans la rue, l'horizon s'efface dans le jaune."], couv: 0.32, cirrus: 0.95, voile: 0.3, gris: 0.08, pous: 1, vent: 1, orage: 0, soleil: 0.78, brume: 3.4 },
  couvert: { nom: "Ciel couvert", dit: ["Le ciel se couvre", "Une grande nappe grise ; plus d'ombres franches, une lumière égale."], couv: 0.86, cirrus: 1.5, voile: 0.18, gris: 0.88, pous: 0.04, vent: 0.45, orage: 0, soleil: 0.26, brume: 1.5 },
  orage: { nom: "Orage au loin", dit: ["Un orage au loin", "Le ciel noircit vers l'horizon, on voit l'averse tomber là-bas ; le vent fraîchit."], couv: 0.48, cirrus: 1.25, voile: 0.12, gris: 0.42, pous: 0.18, vent: 0.7, orage: 1, soleil: 0.74, brume: 1.4 },
  // L'averse : l'orage qui passe sur la ville. Au fil des heures, c'est un orage dont la route passe près d'ici ; on peut aussi la choisir.
  averse: { nom: "Averse", dit: ["L'averse arrive", "Quelques minutes de pluie sur la poussière ; le sol fonce, puis sèche."], couv: 0.62, cirrus: 1.3, voile: 0.1, gris: 0.62, pous: 0.08, vent: 0.75, orage: 1, soleil: 0.5, brume: 1.7, pres: true },
};
const CLES = ["couv", "cirrus", "voile", "gris", "pous", "vent", "orage", "soleil", "brume"];

// D'un temps au suivant : on reste souvent, on passe à un temps voisin, jamais du grand beau à l'orage.
export const SUITE = {
  beau: { beau: 50, cumulus: 18, hauts: 12, chaleur: 12, vent: 8 },
  cumulus: { cumulus: 45, beau: 20, hauts: 10, couvert: 10, orage: 7, vent: 8 },
  hauts: { hauts: 40, beau: 20, cumulus: 15, couvert: 15, chaleur: 10 },
  chaleur: { chaleur: 45, beau: 25, vent: 15, hauts: 15 },
  vent: { vent: 40, beau: 30, chaleur: 10, cumulus: 10, couvert: 10 },
  couvert: { couvert: 40, hauts: 20, cumulus: 20, orage: 15, beau: 5 },
  orage: { orage: 30, couvert: 30, cumulus: 30, beau: 10 },
};
export const EPISODE = 30 * 60e3;

// Un hasard qui ne dépend que de ses deux nombres : le même pour tout le monde.
export function hache(n, sel = 0) {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((sel | 0) + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const tirer = (table, u) => {
  const total = Object.values(table).reduce((s, v) => s + v, 0);
  let x = u * total;
  for (const [k, v] of Object.entries(table)) { x -= v; if (x < 0) return k; }
  return Object.keys(table)[0];
};
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Un bruit doux à une dimension : il ondule, sans à-coup, autour de 0 (entre -1 et 1).
const onde = (x, sel) => {
  const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
  return (hache(i, sel) * (1 - s) + hache(i + 1, sel) * s) * 2 - 1;
};

/* Le temps de l'épisode k. Une chaîne : chaque épisode tire le suivant parmi les voisins du précédent, avec le même tirage quel que soit
   le temps d'avant. Ainsi, d'où qu'on parte, toutes les chaînes finissent par suivre le même chemin (en moins de quarante-huit pas, à l'essai) :
   on part de trente-deux heures plus tôt, d'un temps quelconque, sans avoir à remonter au début des temps, et deux épisodes qui se suivent
   sont toujours voisins (jamais du grand beau à l'orage). */
const memo = new Map();
const RECUL = 64;
export function tempsDeLEpisode(k) {
  if (memo.has(k)) return memo.get(k);
  let t = "beau";
  for (let i = k - RECUL + 1; i <= k; i += 1) t = tirer(SUITE[t], hache(i, 2));
  if (memo.size > 256) memo.clear();
  memo.set(k, t);
  return t;
}
// Où commence l'épisode k : à peu près toutes les demi-heures, à cinq minutes près, pour que le temps ne tourne pas pile à l'heure.
export const debutEpisode = (k) => k * EPISODE + (hache(k, 3) - 0.5) * 10 * 60e3;
// Le temps qu'il met à s'installer : de six à onze minutes.
export const installation = (k) => (6 + 5 * hache(k, 4)) * 60e3;
export function episodeA(t) {
  const k = Math.floor(t / EPISODE);
  if (t >= debutEpisode(k + 1)) return k + 1;
  return t < debutEpisode(k) ? k - 1 : k;
}

/* L'orage : une cellule de quelques kilomètres qui traverse le pays d'un bord à l'autre de sa série d'épisodes, sans à-coup. Le plus souvent,
   elle passe à six ou treize kilomètres ; une fois sur quatre, sur la ville. Rend sa position (x, z, en mètres, la ville au centre). */
function serieDOrage(k) {
  let a = k, b = k;
  while (a > k - 8 && tempsDeLEpisode(a - 1) === "orage") a -= 1;
  while (b < k + 8 && tempsDeLEpisode(b + 1) === "orage") b += 1;
  return [a, b];
}
function celluleDOrage(t, k) {
  const [a, b] = serieDOrage(k);
  const t0 = debutEpisode(a), t1 = debutEpisode(b + 1) + installation(b + 1);
  const duree = Math.max(20 * 60, (t1 - t0) / 1000);
  const az = hache(a, 5) * Math.PI * 2;
  const pres = hache(a, 6) < 0.25;
  const dmin = pres ? 300 + 600 * hache(a, 7) : 6000 + 7000 * hache(a, 7);
  const v = Math.max(4, Math.min(14, 26000 / duree)) * (hache(a, 8) < 0.5 ? 1 : -1);
  const s = (t - t0) / 1000 - duree / 2;
  return { x: Math.cos(az) * dmin - Math.sin(az) * v * s, z: Math.sin(az) * dmin + Math.cos(az) * v * s, pres };
}

/* Le vent, la seule source pour tout ce qui bouge avec lui (le linge, l'enseigne, les fumées, la poussière, les virevoltants, les plantes, l'air,
   les nuages, la pluie) : qu'ils disent tous la même chose. x, z : où il va (unitaire ; la poussière part de ce côté). fond : sa force sans les
   rafales (0,35 : la brise ordinaire ; 1 : le vent de poussière). force et k : la force là où l'on est, rafale comprise, et rapportée à la brise
   (1 : la brise ; 2 : deux fois plus). vitesse : celle de l'air au ras du sol, en m/s, là où l'on est. rafale : la rafale là où l'on est (0 à 1).
   s : le chemin fait par les fronts de rafale, en mètres (voir rafaleEn). Mis à jour par la météo, à chaque image du dehors. */
export const VENT = { x: -1, z: 0, fond: 0.35, force: 0.35, k: 1, vitesse: 2, rafale: 0, s: 0 };
/* Le vent, réglé à la main (curseurs.js), lu à chaque image : sa force, en part de celle du temps qu'il fait (1 : telle quelle) ; et son cap,
   libre (au fil du temps, autour de l'ouest) ou imposé. Le cap dit vers où il va, en degrés : 0 l'est, 90 le sud, 180 l'ouest, 270 le nord. */
export const REGLAGES_METEO = {
  vent: { nom: "Vent : force, × de celle du temps qu'il fait", v: 1, min: 0, max: 3, pas: 0.05 },
  capImpose: { nom: "Vent : cap imposé (1) ou libre, au fil du temps (0)", v: 0, min: 0, max: 1, pas: 1 },
  cap: { nom: "Vent : cap imposé, vers où il va (degrés : 0 l'est, 90 le sud, 180 l'ouest, 270 le nord)", v: 180, min: 0, max: 355, pas: 5 },
};

/* Les rafales ne tombent pas partout à la fois : ce sont des fronts, larges d'une trentaine de mètres, espacés d'une centaine, qui traversent la
   ville dans le sens du vent. Ce qui est proche les reçoit ensemble ; ce qui est sous le vent, un peu après. Le front n'est pas tout droit : il
   ondule sur sa longueur. s : la distance le long du vent (VENT.s moins la position projetée), q : en travers. Rend de 0 à 1. La même fonction
   existe pour les shaders (RAFALE_GLSL) : les plantes se couchent sous la même rafale que le linge. */
export function profilRafale(s, q) {
  const a = s + 9 * Math.sin(q * 0.029) + 5 * Math.sin(q * 0.071 + 2);
  const g = 0.55 * Math.sin(a * 0.047) + 0.32 * Math.sin(a * 0.113 + 1.7) + 0.22 * Math.sin(a * 0.0213 + 4.2);
  const r = Math.min(1, Math.max(0, (g - 0.2) / 0.75));
  return r * r * (3 - 2 * r);
}
export const RAFALE_GLSL = `float profilRafale(float s, float q) {
    float a = s + 9.0 * sin(q * 0.029) + 5.0 * sin(q * 0.071 + 2.0);
    float g = 0.55 * sin(a * 0.047) + 0.32 * sin(a * 0.113 + 1.7) + 0.22 * sin(a * 0.0213 + 4.2);
    float r = clamp((g - 0.2) / 0.75, 0.0, 1.0);
    return r * r * (3.0 - 2.0 * r);
  }`;
// La rafale au point (x, z), à cet instant.
export const rafaleEn = (x, z, V = VENT) => profilRafale(V.s - (x * V.x + z * V.z), z * V.x - x * V.z);
// La force du vent pour une rafale donnée (même échelle que VENT.force), et au point (x, z).
export const forceDe = (rafale, V = VENT) => V.fond * (0.85 + 0.55 * rafale);
export const forceEn = (x, z, V = VENT) => forceDe(rafaleEn(x, z, V), V);
// La vitesse de l'air au ras du sol (m/s) pour une force : un souffle par temps de chaleur, deux mètres par seconde à la brise, plus de cinq au vent de poussière.
export const vitesseAir = (force) => 0.3 + 5 * force;

export function creerMeteo(o = {}) {
  const horloge = o.horloge || (() => Date.now());
  const p = Object.fromEntries(CLES.map((c) => [c, TEMPS.beau[c]]));
  const vise = { ...p };
  const etat = {
    p, id: "beau", choix: o.choix && TEMPS[o.choix] ? o.choix : "auto", decalage: 0,
    // La cellule d'orage (en mètres, monde), la pluie ici, l'éclair, le sol mouillé.
    orageX: 0, orageZ: -9000, pluie: 0, eclair: 0, eclairX: 0, eclairZ: -9000, mouille: 0, rafale: 0, cap: null,
    annoncer: null,
  };
  let premier = true, tau = 1.5, dernierAnnonce = null, averseAnnoncee = false, depuisChoix = 0;
  const cell = { x: 6000, z: -7000 };
  const ici = { x: 0, z: 0 };

  // Ce que vise le temps à l'instant t, au fil des heures : le temps de l'épisode, mêlé à celui d'avant pendant qu'il s'installe.
  function viser(t) {
    const k = episodeA(t), id = tempsDeLEpisode(k), avant = tempsDeLEpisode(k - 1);
    const u = lisse(0, 1, (t - debutEpisode(k)) / installation(k));
    for (const c of CLES) vise[c] = TEMPS[avant][c] + (TEMPS[id][c] - TEMPS[avant][c]) * u;
    // Dans un épisode, rien n'est figé : les nuages vont et viennent, le vent monte et retombe, lentement.
    const m = t / (7 * 60e3);
    vise.couv = Math.max(0, vise.couv + 0.07 * onde(m, 11));
    vise.cirrus = Math.max(0, vise.cirrus + 0.25 * onde(m * 0.7, 12));
    vise.vent = Math.max(0.05, vise.vent * (1 + 0.25 * onde(m * 1.3, 13)));
    if (id === "orage" || avant === "orage") {
      const c = celluleDOrage(t, id === "orage" ? k : k - 1);
      cell.x = c.x;
      cell.z = c.z;
    }
    // Celui qui domine, et celui qui arrive (on l'annonce dès qu'il commence à s'installer).
    return [u < 0.5 ? avant : id, u > 0.02 ? id : avant];
  }

  return {
    etat,
    TEMPS,
    // Choisir un temps (ou « auto », au fil des heures). Il s'installe en une vingtaine de secondes ; tout de suite, pour les essais.
    choisir(id, toutDeSuite = false) {
      if (id !== "auto" && !TEMPS[id]) return;
      etat.choix = id;
      tau = 6;
      depuisChoix = 0;
      if (toutDeSuite) premier = true;
    },
    // Décaler l'horloge du temps (en minutes) : pour voir venir les épisodes suivants sans attendre.
    decaler(minutes) { etat.decalage += minutes * 60e3; },
    // dt en secondes ; x, z : où l'on est (pour l'averse et le tonnerre).
    maj(dt, x = 0, z = 0) {
      ici.x = x;
      ici.z = z;
      const t = horloge() + etat.decalage;
      let id, vers;
      if (etat.choix === "auto") [id, vers] = viser(t);
      else {
        id = vers = etat.choix;
        const T = TEMPS[id];
        for (const c of CLES) vise[c] = T[c];
        // Choisi à la main, l'orage reste au nord-est, à neuf kilomètres ; l'averse est sur nous. La cellule dérive lentement.
        const s = (t / 1000) % 3600;
        if (T.pres) { cell.x = x + 600 + Math.sin(s * 0.002) * 400; cell.z = z - 300; }
        else { cell.x = 8200 + Math.sin(s * 0.0017) * 2500; cell.z = -8200 + Math.cos(s * 0.0013) * 1500; }
      }
      depuisChoix += dt;
      if (tau > 1.5 && depuisChoix > 25) tau = 1.5;
      const k = premier ? 1 : Math.min(1, dt / tau);
      for (const c of CLES) p[c] += (vise[c] - p[c]) * k;
      // La cellule glisse vers sa place (elle n'apparaît pas d'un coup quand on change de temps).
      etat.orageX += (cell.x - etat.orageX) * (premier ? 1 : Math.min(1, dt * 0.3));
      etat.orageZ += (cell.z - etat.orageZ) * (premier ? 1 : Math.min(1, dt * 0.3));
      etat.id = id;

      // La pluie : sous la cellule, à quelques kilomètres près.
      const dOrage = Math.hypot(etat.orageX - x, etat.orageZ - z);
      etat.pluie = p.orage * lisse(5200, 1800, dOrage);
      // Le sol se mouille en une minute, sèche en huit : le désert boit vite.
      if (premier) etat.mouille = etat.pluie;
      else if (etat.pluie > 0.05) etat.mouille = Math.min(1, etat.mouille + (dt * etat.pluie) / 60);
      else etat.mouille = Math.max(0, etat.mouille - dt / 480);

      // Les éclairs : seulement au cœur d'un orage installé. Chaque seconde a sa chance ; un éclair, ce sont deux ou trois lueurs très brèves.
      etat.eclair = 0;
      if (p.orage > 0.6) {
        const sec = t / 1000, i = Math.floor(sec), f = sec - i;
        const chance = (0.05 + 0.1 * lisse(9000, 2000, dOrage)) * (p.orage - 0.6) / 0.4;
        if (hache(i, 9) < chance) {
          const o0 = hache(i, 10) * 0.6;
          const e = Math.exp(-(((f - o0) / 0.045) ** 2)) + 0.65 * Math.exp(-(((f - o0 - 0.17) / 0.035) ** 2)) + 0.35 * Math.exp(-(((f - o0 - 0.31) / 0.05) ** 2));
          etat.eclair = Math.min(1, e);
          // Où, dans la cellule : chaque éclair a sa place.
          etat.eclairX = etat.orageX + (hache(i, 11) - 0.5) * 3600;
          etat.eclairZ = etat.orageZ + (hache(i, 12) - 0.5) * 3600;
        }
      }
      etat.proche = lisse(12000, 2500, dOrage);

      // Le vent : sa direction flotte autour de l'ouest (là où la poussière s'en va, voir vie.js) ; des rafales passent, en fronts qui voyagent
      // avec lui (rafaleEn). On peut lui donner un cap (etat.cap, en radians, 0 : vers +x ; null : au fil du temps), pour les essais.
      const sv = t / 1000;
      const RM = REGLAGES_METEO, fond = p.vent * RM.vent.v;
      const a = etat.cap ?? (RM.capImpose.v ? (RM.cap.v * Math.PI) / 180 : Math.PI + 0.35 * onde(sv / 900, 14) + 0.12 * onde(sv / 40, 15));
      VENT.x = Math.cos(a);
      VENT.z = Math.sin(a);
      VENT.fond = fond;
      // Les fronts vont à la vitesse du vent d'en haut, plus vite que l'air au ras du sol : cinq mètres par seconde à la brise, dix au vent de
      // poussière ; une rafale toutes les vingt secondes environ, plus souvent quand il souffle.
      VENT.s += Math.min(dt, 0.25) * (2 + 8 * fond);
      const rafale = rafaleEn(x, z);
      etat.rafale = VENT.rafale = rafale;
      VENT.force = forceDe(rafale);
      VENT.k = Math.max(0.35, Math.min(3, VENT.force / 0.35));
      VENT.vitesse = vitesseAir(VENT.force);

      // On dit ce qui arrive : un nouveau temps qui s'installe, l'averse.
      etat.vers = vers;
      if (!premier && vers !== dernierAnnonce && etat.annoncer) etat.annoncer(...TEMPS[vers].dit);
      if (!premier && etat.pluie > 0.25 && !averseAnnoncee && id !== "averse" && etat.annoncer) { averseAnnoncee = true; etat.annoncer(...TEMPS.averse.dit); }
      if (etat.pluie < 0.05) averseAnnoncee = false;
      dernierAnnonce = vers;
      premier = false;
      return etat;
    },
  };
}
