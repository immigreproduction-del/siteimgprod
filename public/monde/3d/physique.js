/* Armadillo en 3D — comment un perso se déplace. Le monde est fait de prismes (un contour vu de dessus, de y0 à y1, voir
   solides() dans plan.js). On marche sur le dessus de ceux qu'on peut enjamber, les autres arrêtent : une seule règle
   pour le sol, les porches, les marches, les caisses et les toits. Rien ici ne dépend de Three.js ni de la page. */

export const RAYON = 0.26;      // l'empreinte du perso, en mètres
export const TAILLE = 1.3;      // sa hauteur : comme dans le jeu en 2D, il fait un peu plus de la moitié d'une porte
export const ENJAMBE = 0.26;    // ce qu'on monte sans sauter : une marche
export const MARCHE = 4;        // m/s ; en courant, un peu moins du double
export const SAUT = 6.6;        // m/s : environ un mètre de haut
// À cheval : son allure, en multiple de la marche (au trot, et au galop en tenant Maj).
export const CHEVAL = { trot: 2.4, galop: 3.3 };
export const GRAVITE = 22;      // m/s²
const ACCEL = 34;               // m/s² : on démarre et on s'arrête vite, comme dans le jeu en 2D
export const ECHELLE_V = 1.9;   // m/s : la vitesse sur une échelle
const PAS = 1 / 120;

export const creerCorps = (x = 0, z = 0) => ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, sol: true, temps: 0, atterri: -9, saute: -9, chute: 0, sautDemande: false });

// Le point (x, z) est-il dans le contour ?
export function dedans(poly, x, z) {
  let oui = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) oui = !oui;
  }
  return oui;
}

// Le point du bord du contour le plus proche de (x, z).
function bordProche(poly, x, z) {
  let best = null;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { x: px, z: pz, d };
  }
  return best;
}

// Un cercle de rayon r touche-t-il le contour ?
const touche = (poly, x, z, r) => dedans(poly, x, z) || bordProche(poly, x, z).d < r;

// Pré-calcule un cadre par prisme : c'est lui qui écarte vite ceux qui sont loin. Et les range par cases (voir ranger).
export function prepare(solides) {
  const prets = solides.map((s) => {
    const xs = s.poly.map((p) => p[0]), zs = s.poly.map((p) => p[1]);
    return { ...s, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  Object.defineProperty(prets, "grille", { value: ranger(prets), writable: true, configurable: true });
  return prets;
}
const pres = (s, x, z, r) => x > s.minX - r && x < s.maxX + r && z > s.minZ - r && z < s.maxZ + r;

/* Dehors, il y a plus de quatre mille prismes, et chaque image en lisait la liste entière une vingtaine de fois (le sol sous le perso, ce qui
   l'arrête, les boules d'herbe…) : un quart de milliseconde pour n'en garder que trois ou quatre. Ceux que prepare a reçus ne bougent plus : ils
   sont rangés par cases de huit mètres, et une question ne lit que ceux des cases qu'elle touche, dans l'ordre de la liste. Ceux qu'on ajoute
   ensuite (les passants, les attelages, les wagons, la carriole) bougent : ils sont lus tous, à la fin, comme avant. Les réponses sont les mêmes,
   au bit près : un prisme écarté par sa case l'aurait été par son cadre (pres). */
const CASE_S = 8, AUCUN = [];
const cleCase = (i, j) => (i + 4096) * 8192 + j + 4096;
function ranger(solides) {
  const cases = new Map();
  solides.forEach((s, n) => {
    if (!(Number.isFinite(s.minX) && Number.isFinite(s.maxX) && Number.isFinite(s.minZ) && Number.isFinite(s.maxZ))) return;
    for (let i = Math.floor(s.minX / CASE_S); i <= Math.floor(s.maxX / CASE_S); i += 1) {
      for (let j = Math.floor(s.minZ / CASE_S); j <= Math.floor(s.maxZ / CASE_S); j += 1) {
        const k = cleCase(i, j);
        if (!cases.has(k)) cases.set(k, []);
        cases.get(k).push(n);
      }
    }
  });
  // Un prisme sans cadre fini (il n'y en a pas) serait lu à chaque fois, avec ceux qui bougent.
  const toujours = solides.map((s, n) => n).filter((n) => !(Number.isFinite(solides[n].minX) && Number.isFinite(solides[n].maxX) && Number.isFinite(solides[n].minZ) && Number.isFinite(solides[n].maxZ)));
  return { n: solides.length, cases, toujours, vu: new Uint32Array(solides.length), marque: 0 };
}
// La grille, si la question s'y prête (une liste préparée, un point fini).
const grilleDe = (solides, x, z) => (solides.grille && Number.isFinite(x) && Number.isFinite(z) ? solides.grille : null);
// Les numéros des prismes rangés dont une case touche le carré (x ± r, z ± r), dans l'ordre de la liste.
function autour(G, x, z, r) {
  const i0 = Math.floor((x - r) / CASE_S), i1 = Math.floor((x + r) / CASE_S), j0 = Math.floor((z - r) / CASE_S), j1 = Math.floor((z + r) / CASE_S);
  if (i0 === i1 && j0 === j1 && !G.toujours.length) return G.cases.get(cleCase(i0, j0)) || AUCUN;
  G.marque = (G.marque + 1) >>> 0;
  if (G.marque === 0) { G.vu.fill(0); G.marque = 1; }
  const liste = [];
  for (let i = i0; i <= i1; i += 1) {
    for (let j = j0; j <= j1; j += 1) {
      const l = G.cases.get(cleCase(i, j));
      if (l) for (const n of l) if (G.vu[n] !== G.marque) { G.vu[n] = G.marque; liste.push(n); }
    }
  }
  for (const n of G.toujours) if (G.vu[n] !== G.marque) { G.vu[n] = G.marque; liste.push(n); }
  return liste.sort((a, b) => a - b);
}
/* Chacun des prismes qu'un cercle (p.x, p.z, r) peut toucher, dans l'ordre de la liste, ceux qui bougent à la fin : f(s) les reçoit, comme le
   ferait une boucle sur la liste entière. f rend vrai quand elle a déplacé p : la suite se reprend autour de la nouvelle place, après s. */
export function parcourir(solides, p, r, f) {
  const G = grilleDe(solides, p.x, p.z);
  if (!G) { for (const s of solides) f(s); return; }
  let liste = autour(G, p.x, p.z, r), apres = -1;
  for (let k = 0; k < liste.length; k += 1) {
    const n = liste[k];
    if (n <= apres) continue;
    if (f(solides[n]) && Number.isFinite(p.x) && Number.isFinite(p.z)) { apres = n; liste = autour(G, p.x, p.z, r); k = -1; }
  }
  for (let n = G.n; n < solides.length; n += 1) f(solides[n]);
}

// La hauteur du sol sous le perso : le plus haut dessus qu'il peut atteindre depuis y.
export function solSous(solides, x, z, y, r = RAYON * 0.7) {
  let h = solides.relief ? solides.relief(x, z) : 0;
  const G = grilleDe(solides, x, z);
  if (G) {
    // Le plus haut, quel que soit l'ordre : seuls comptent ceux qui touchent.
    for (const n of autour(G, x, z, r)) {
      const s = solides[n];
      if (s.y1 <= h || s.y1 > y + ENJAMBE || !pres(s, x, z, r)) continue;
      if (touche(s.poly, x, z, r)) h = s.y1;
    }
    for (let n = G.n; n < solides.length; n += 1) {
      const s = solides[n];
      if (s.y1 <= h || s.y1 > y + ENJAMBE || !pres(s, x, z, r)) continue;
      if (touche(s.poly, x, z, r)) h = s.y1;
    }
    return h;
  }
  for (const s of solides) {
    if (s.y1 <= h || s.y1 > y + ENJAMBE || !pres(s, x, z, r)) continue;
    if (touche(s.poly, x, z, r)) h = s.y1;
  }
  return h;
}

// Écarte le perso de ce qui l'arrête à sa hauteur, en le laissant glisser le long des murs.
function repousse(solides, c) {
  for (let tour = 0; tour < 3; tour += 1) {
    let bouge = false;
    parcourir(solides, c, RAYON, (s) => {
      if (s.y1 <= c.y + ENJAMBE || s.y0 >= c.y + TAILLE || s.y0 > c.y + 0.5 || !pres(s, c.x, c.z, RAYON)) return false;
      const bord = bordProche(s.poly, c.x, c.z);
      if (dedans(s.poly, c.x, c.z)) {
        const d = bord.d || 1e-4;
        c.x = bord.x + ((bord.x - c.x) / d) * RAYON;
        c.z = bord.z + ((bord.z - c.z) / d) * RAYON;
        return (bouge = true);
      } else if (bord.d < RAYON) {
        const d = bord.d || 1e-4;
        c.x = bord.x + ((c.x - bord.x) / d) * RAYON;
        c.z = bord.z + ((c.z - bord.z) / d) * RAYON;
        return (bouge = true);
      }
      return false;
    });
    if (!bouge) break;
  }
}

/* Une ligne qu'on ne franchit pas (plan.js, BORD_VOIE : le bord de la voie). pts : ses points, dans l'ordre ; le côté permis est à leur gauche
   (d'un point (ax, az) au suivant (bx, bz), la normale qui y mène est (bz - az, ax - bx)). Le perso s'arrête à son RAYON de la ligne et glisse le long,
   comme contre un mur, sans y perdre de vitesse ; loin d'elle, rien ne se passe. Les segments sont rangés par cases : on ne lit que ceux de la sienne.
   Avant d'y arriver, la retenue douce (approcher, plus bas) l'a déjà ralenti et détourné : le mur n'est plus qu'une garde, qu'on ne sent pas en marchant.
   Le long des quais (quai : un drapeau par point), le bord des planches arrête net, comme avant : on le voit, et l'on y attend le train. */
export const REGLAGES_VOIE = {
  bande: { nom: "Bord de la voie : on ralentit sur les derniers mètres (m)", v: 3, min: 0.5, max: 8, pas: 0.25 },
  detour: { nom: "Bord de la voie : ce qu'on pousse vers les rails tourne le long d'eux (0 : on s'arrête, 1 : on garde son allure)", v: 1, min: 0, max: 1, pas: 0.05 },
};
const CASE_LIGNE = 16;
const cleLigne = (x, z) => (Math.floor(x / CASE_LIGNE) + 3000) * 8000 + Math.floor(z / CASE_LIGNE) + 3000;
function grilleDeLigne({ pts, quai }) {
  const segs = [];
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az) || 1e-6;
    segs.push({ ax, az, bx, bz, nx: (bz - az) / L, nz: (ax - bx) / L, net: Boolean(quai && (quai[i - 1] || quai[i])) });
  }
  // Au sommet de deux segments, le côté se lit sur la moyenne de leurs normales.
  segs.forEach((g, i) => {
    const av = segs[i - 1] ?? g, ap = segs[i + 1] ?? g;
    const sa = [g.nx + av.nx, g.nz + av.nz], sb = [g.nx + ap.nx, g.nz + ap.nz], la = Math.hypot(...sa) || 1, lb = Math.hypot(...sb) || 1;
    g.na = [sa[0] / la, sa[1] / la];
    g.nb = [sb[0] / lb, sb[1] / lb];
  });
  // Chaque case tient les segments à portée de la retenue douce, la plus large qu'on puisse régler.
  const cases = new Map(), m = REGLAGES_VOIE.bande.max + 1;
  for (const g of segs) {
    for (let i = Math.floor((Math.min(g.ax, g.bx) - m) / CASE_LIGNE); i <= Math.floor((Math.max(g.ax, g.bx) + m) / CASE_LIGNE); i += 1) {
      for (let j = Math.floor((Math.min(g.az, g.bz) - m) / CASE_LIGNE); j <= Math.floor((Math.max(g.az, g.bz) + m) / CASE_LIGNE); j += 1) {
        const c = (i + 3000) * 8000 + j + 3000;
        if (!cases.has(c)) cases.set(c, []);
        cases.get(c).push(g);
      }
    }
  }
  return cases;
}
/* Le point de la ligne le plus proche de (x, z) : où il est (qx, qz), de quel côté l'on est et à quelle distance (cote, positive du côté permis),
   la direction qui s'en éloigne vers ce côté (ux, uz), et si l'on y est le long d'un quai (net). null loin de la ligne. */
const PROCHE = { qx: 0, qz: 0, cote: 0, ux: 0, uz: 0, net: false };
function plusProche(cases, x, z) {
  const liste = cases.get(cleLigne(x, z));
  if (!liste) return null;
  let mieux = null, d2 = Infinity, qx = 0, qz = 0, n = null;
  for (const g of liste) {
    const vx = g.bx - g.ax, vz = g.bz - g.az;
    const t = Math.max(0, Math.min(1, ((x - g.ax) * vx + (z - g.az) * vz) / (vx * vx + vz * vz || 1)));
    const px = g.ax + vx * t, pz = g.az + vz * t, e = (x - px) ** 2 + (z - pz) ** 2;
    if (e < d2) { d2 = e; mieux = g; qx = px; qz = pz; n = t <= 0 ? g.na : t >= 1 ? g.nb : [g.nx, g.nz]; }
  }
  if (!mieux) return null;
  const dist = Math.sqrt(d2), cote = (x - qx) * n[0] + (z - qz) * n[1] >= 0 ? dist : -dist;
  Object.assign(PROCHE, { qx, qz, cote, ux: cote > 1e-4 ? (x - qx) / dist : n[0], uz: cote > 1e-4 ? (z - qz) / dist : n[1], net: mieux.net });
  return PROCHE;
}
export function retenir(ligne, c) {
  const cases = (ligne.cases ??= grilleDeLigne(ligne));
  for (let tour = 0; tour < 2; tour += 1) {
    const b = plusProche(cases, c.x, c.z);
    // Au-delà de deux mètres de l'autre côté, on n'y touche pas : on n'y arrive pas en marchant.
    if (!b || b.cote >= RAYON || b.cote < -2) return;
    const { ux, uz } = b;
    c.x = b.qx + ux * RAYON;
    c.z = b.qz + uz * RAYON;
    const vn = c.vx * ux + c.vz * uz;
    if (vn < 0) { c.vx -= vn * ux; c.vz -= vn * uz; }
  }
}

/* La retenue douce, avant le pas. Dans la bande (REGLAGES_VOIE.bande) qui précède la ligne, k va de 1 à son entrée à 0 contre elle ; ce qu'on pousse
   vers les rails n'y passe qu'à proportion de √k : on freine d'un ralentissement égal, comme qui hésite, et l'on s'arrête juste au pied du ballast,
   sans buter. Ce qu'on perd ainsi tourne le long de la ligne (detour), du côté où l'on allait déjà, sans jamais aller plus vite qu'on ne voulait :
   de biais, on est détourné et l'on file le long de la voie ; droit dessus, on n'a pas de côté, on s'arrête. vise : la vitesse voulue, retouchée.
   Rend de quoi borner la vraie vitesse après l'élan (borner, plus bas), ou null. */
function approcher(ligne, c, vise) {
  const b = plusProche((ligne.cases ??= grilleDeLigne(ligne)), c.x, c.z);
  if (!b || b.net || b.cote < 0) return null;
  const k = (b.cote - RAYON) / REGLAGES_VOIE.bande.v;
  if (k >= 1) return null;
  const f = Math.sqrt(Math.max(0, k)), { ux, uz } = b, tx = -uz, tz = ux;
  const wn = vise.x * ux + vise.z * uz;
  if (wn < 0) {
    const w = Math.hypot(vise.x, vise.z), wt = vise.x * tx + vise.z * tz, reste = -wn * f, perdu = -wn - reste;
    // Presque droit sur la voie, on ne choisit pas de côté : le détour vient avec le biais, sans à-coup d'un côté à l'autre.
    const biais = Math.min(1, Math.max(0, (Math.abs(wt) / (w || 1) - 0.04) / 0.26));
    const t = Math.min(Math.abs(wt) + perdu * biais * biais * (3 - 2 * biais) * REGLAGES_VOIE.detour.v, Math.sqrt(Math.max(0, w * w - reste * reste)));
    vise.x = tx * Math.sign(wt) * t - ux * reste;
    vise.z = tz * Math.sign(wt) * t - uz * reste;
  }
  BORNE.ux = ux;
  BORNE.uz = uz;
  BORNE.v = MARCHE * 1.85 * f;
  return BORNE;
}
const BORNE = { ux: 0, uz: 0, v: 0 };
// Après l'élan, la vitesse vers la voie ne dépasse pas ce que la bande permet là où l'on est (un saut, une course lancée y compris).
function borner(c, b) {
  const vn = c.vx * b.ux + c.vz * b.uz;
  if (vn < -b.v) { c.vx -= (vn + b.v) * b.ux; c.vz -= (vn + b.v) * b.uz; }
}

/* Une échelle : un point au pied (x, z), une normale qui en sort (nx, nz), deux hauteurs, et le point où l'on prend pied en haut (sx, sz). On s'y accroche en poussant vers elle, on monte et on descend avec les flèches, Espace pour sauter à terre. */
function surLEchelle(c, envie, solides, dt) {
  const e = c.echelle;
  c.temps += dt;
  const vers = -(envie.x * e.nx + envie.z * e.nz);
  const v = envie.monte ? Math.sign(envie.monte) : Math.abs(vers) > 0.3 ? Math.sign(vers) : 0;
  c.vy = v * ECHELLE_V * (envie.course ? 1.6 : 1);
  c.y += c.vy * dt;
  c.vx = c.vz = 0;
  const px = e.x + e.nx * 0.2, pz = e.z + e.nz * 0.2;
  c.x += (px - c.x) * Math.min(1, dt * 14);
  c.z += (pz - c.z) * Math.min(1, dt * 14);
  c.sol = false;
  if (envie.saut && !c.sautDemande) {
    c.echelle = null;
    c.vy = 2.6;
    c.vx = e.nx * 2.6;
    c.vz = e.nz * 2.6;
  }
  c.sautDemande = Boolean(envie.saut);
  if (!c.echelle) return;
  if (c.y >= e.y1) {
    // En haut : un dernier pas, on prend pied sur le plancher.
    c.ox = c.x - e.sx;
    c.oz = c.z - e.sz;
    c.x = e.sx;
    c.z = e.sz;
    c.y = e.y1;
    c.vy = 0;
    c.sol = true;
    c.echelle = null;
    c.quitte = c.temps;
    return;
  }
  const bas = Math.max(e.y0, solSous(solides, c.x, c.z, e.y0 + 0.3));
  if (c.y <= bas && v <= 0) {
    c.y = bas;
    c.vy = 0;
    c.sol = true;
    c.echelle = null;
    c.quitte = c.temps;
  }
}
function saisirEchelle(c, envie, echelles) {
  if (c.temps - (c.quitte ?? -9) < 0.35) return;
  for (const e of echelles) {
    const d2 = (c.x - e.x) ** 2 + (c.z - e.z) ** 2;
    const vers = -(envie.x * e.nx + envie.z * e.nz);
    // Par le bas : on est au pied, on pousse vers l'échelle.
    if (d2 < 0.5 && c.y >= e.y0 - 0.4 && c.y < e.y1 - 0.5 && (vers > 0.5 || (envie.monte > 0 && d2 < 0.3))) { c.echelle = e; c.vx = c.vz = 0; return; }
    // Par le haut : on est au bord, on pousse vers le vide.
    const dh = (c.x - e.sx) ** 2 + (c.z - e.sz) ** 2;
    if (dh < 0.5 && Math.abs(c.y - e.y1) < 0.3 && vers < -0.5) { c.echelle = e; c.y = e.y1 - 0.12; c.vx = c.vz = 0; return; }
  }
}

function petitPas(c, envie, solides, limites, echelles, dt = PAS) {
  if (c.echelle) { surLEchelle(c, envie, solides, dt); return; }
  // À cheval (monture.js : c.cheval) : ni échelle ni saut, et l'allure du cheval (CHEVAL).
  if (echelles && !c.cheval) saisirEchelle(c, envie, echelles);
  if (c.echelle) return;
  c.temps += dt;
  // envie : la direction voulue, de longueur 0 à 1.
  const allure = c.cheval ? (envie.course ? CHEVAL.galop : CHEVAL.trot) : envie.course ? 1.85 : 1;
  const vise = { x: envie.x * MARCHE * allure, z: envie.z * MARCHE * allure };
  // Près de la voie, on ralentit et l'on se détourne avant d'y être (approcher).
  const borne = limites?.ligne ? approcher(limites.ligne, c, vise) : null;
  const dvx = vise.x - c.vx, dvz = vise.z - c.vz;
  const d = Math.hypot(dvx, dvz);
  const max = ACCEL * (c.sol ? 1 : 0.45) * dt;
  if (d > max) { c.vx += (dvx / d) * max; c.vz += (dvz / d) * max; }
  else { c.vx = vise.x; c.vz = vise.z; }
  if (borne) borner(c, borne);

  if (envie.saut && c.sol && !c.sautDemande && !c.cheval) {
    c.vy = SAUT;
    c.sol = false;
    c.saute = c.temps;
  }
  c.sautDemande = Boolean(envie.saut);

  const avantX = c.x, avantZ = c.z;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  repousse(solides, c);
  // Une paroi trop raide arrête : on ne grimpe pas une falaise en marchant.
  if (solides.relief) {
    const ici = solides.relief(avantX, avantZ), la = solides.relief(c.x, c.z);
    const d = Math.hypot(c.x - avantX, c.z - avantZ);
    if (d > 0 && (la - ici) / d > 1.25) { c.x = avantX; c.z = avantZ; c.vx = 0; c.vz = 0; }
  }
  // L'eau profonde arrête aussi : on s'y avance jusqu'aux genoux, on en ressort toujours.
  if (solides.eau) {
    const p = solides.eau(c.x, c.z);
    if (p > 0.55 && p > solides.eau(avantX, avantZ)) { c.x = avantX; c.z = avantZ; c.vx = 0; c.vz = 0; }
  }
  if (limites) {
    /* Le bord du pays (doux : en mètres) : dans les derniers mètres, la vitesse vers le dehors est bornée, de moins en moins (la course d'abord,
       la marche ensuite, jusqu'au pas lent) ; on arrive au bord doucement et l'on s'y arrête, sans buter contre un mur. Vers l'intérieur, rien ne retient. */
    if (limites.doux) {
      const D = limites.doux, vMax = MARCHE * (c.cheval ? CHEVAL.galop : 1.85);
      const borne = (v, reste) => Math.min(v, vMax * Math.max(0.12, Math.min(1, reste / D)));
      const freiner = (axe, avant, bas, haut) => {
        const v = axe === "x" ? c.vx : c.vz;
        const w = v > 0 ? borne(v, haut - avant) : -borne(-v, avant - bas);
        if (w === v || v === 0) return;
        const p = axe === "x" ? "x" : "z";
        c[p] = avant + (c[p] - avant) * (w / v);
        if (axe === "x") c.vx = w; else c.vz = w;
      };
      freiner("x", avantX, limites.minX, limites.maxX);
      freiner("z", avantZ, limites.minZ, limites.maxZ);
    }
    c.x = Math.max(limites.minX, Math.min(limites.maxX, c.x));
    c.z = Math.max(limites.minZ, Math.min(limites.maxZ, c.z));
    if (limites.ligne) retenir(limites.ligne, c);
  }

  c.vy -= GRAVITE * dt;
  c.y += c.vy * dt;
  // Un plafond (le dessous d'un auvent n'en est pas un : seuls les prismes comptent).
  if (c.vy > 0) {
    parcourir(solides, c, RAYON, (s) => {
      if (s.y0 > 0 && s.y0 < c.y + TAILLE && s.y0 > c.y + 0.5 && pres(s, c.x, c.z, RAYON) && touche(s.poly, c.x, c.z, RAYON * 0.7)) c.vy = 0;
      return false;
    });
  }
  const sol = solSous(solides, c.x, c.z, c.y);
  c.solY = sol;
  if (c.y <= sol) {
    if (!c.sol && c.vy < -2) { c.atterri = c.temps; c.chute = -c.vy; }
    c.y = sol;
    c.vy = 0;
    c.sol = true;
  } else if (c.sol && c.y - sol < ENJAMBE && c.vy <= 0) {
    // On descend une marche sans décoller.
    c.y = sol;
    c.vy = 0;
  } else {
    c.sol = false;
  }
}

export function pas(c, envie, solides, dt, limites = null, echelles = null) {
  /* Le temps de l'image, tout entier, en petits pas égaux d'au plus PAS (un rien de plus, pour l'imprécision des horloges). Avant, on faisait
     round(dt / PAS) pas de PAS : le temps joué n'était celui de l'image qu'à 60 et 30 images/s. À 50 Hz (2 pas pour 20 ms), on marchait à 83 %
     de son allure ; à 75 Hz, ou quand la cadence hésite entre deux et trois pas (48 images/s), l'allure sautait d'une image à l'autre de ±20 %.
     À 60 images/s, rien ne change : deux pas de 1/120 s. */
  const n = Math.max(1, Math.min(24, Math.ceil(dt / PAS - 0.05)));
  const h = Math.min(dt, PAS * 24) / n;
  for (let i = 0; i < n; i += 1) petitPas(c, envie, solides, limites, echelles, h);
  // Pour l'œil : le corps rejoint la marche d'un mouvement souple, l'ombre aussi. La vraie hauteur reste la vraie (celle de la physique).
  if (c.yVu === undefined) { c.yVu = c.y; c.solVu = c.solY ?? c.y; }
  if (c.echelle || !c.sol) c.yVu += (c.y - c.yVu) * (1 - Math.exp(-dt * 40));
  else c.yVu += (c.y - c.yVu) * (1 - Math.exp(-dt * 15));
  c.solVu += ((c.solY ?? c.y) - c.solVu) * (1 - Math.exp(-dt * 15));
  // Le pas de côté en quittant une échelle se fond aussi.
  if (c.ox || c.oz) {
    const k = Math.exp(-dt * 12);
    c.ox *= k;
    c.oz *= k;
    if (Math.abs(c.ox) + Math.abs(c.oz) < 0.003) c.ox = c.oz = 0;
  }
}
