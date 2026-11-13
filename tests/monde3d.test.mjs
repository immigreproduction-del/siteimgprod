import assert from "node:assert/strict";
import fs from "node:fs";

// Le code de la page est en modules de navigateur : on les charge tels quels.
const source = (nom) => fs.readFileSync(new URL(`../public/monde/3d/${nom}.js`, import.meta.url), "utf8");
// Le relief ne dépend de rien : on le lie tel quel ; les routes (routes.js) ne dépendent que de lui. Les autres importations (Three.js, le dessin) sont retirées.
const relie = (texte, liens) => texte
  .replace(/^import (.*) from "\.\/(relief|routes)\.js";\r?$/gm, (_, quoi, m) => `@@${quoi}@@${m}@@`)
  .replace(/^import .*$/gm, "")
  .replace(/@@(.*)@@(relief|routes)@@/g, (_, quoi, m) => `import ${quoi} from "${liens[m]}";`);
const charge = (nom) => {
  const relief = `data:text/javascript,${encodeURIComponent(source("relief"))}`;
  const routes = `data:text/javascript,${encodeURIComponent(relie(source("routes"), { relief }))}`;
  return import(`data:text/javascript,${encodeURIComponent(relie(source(nom), { relief, routes }))}`);
};
const P = await charge("plan");
/* L'import du relief, des routes et du plan ne fait pas la grille des hauteurs : c'était 800 ms à la sonnette du Kafmonde, et la grille gardée
   par le navigateur (memoire.js), que main.js reprend ensuite, ne servait plus. (Le même module que celui du plan : la même adresse.) */
{
  const R = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  assert.ok(!R.grilleFaite(), "rien, à l'import des modules, ne doit demander la grille des hauteurs");
}
const F = await charge("physique");
const solides = F.prepare(P.solides());

const marche = (corps, x, z, secondes, saut = false) => {
  for (let t = 0; t < secondes; t += 1 / 60) F.pas(corps, { x, z, saut }, solides, 1 / 60);
};
const depuis = (x, y) => F.creerCorps(...P.versMonde(x, y));
const enPlan = (c) => [c.x / P.ECHELLE + P.LARGEUR / 2, c.z / P.ECHELLE + P.HAUTEUR / 2];
// Le saloon est mesuré dans son propre repère, en mètres.
const auSaloon = (x, z) => F.creerCorps(x + P.ORIGINE_SALOON.x, z + P.ORIGINE_SALOON.z);
const enSaloon = (c) => [c.x - P.ORIGINE_SALOON.x, c.z - P.ORIGINE_SALOON.z];
const HP = P.SALOON.hDeck, HB = P.SALOON.hBalcon;

// Le départ est sur la terre, et la grande rue se traverse d'un bout à l'autre sans rien heurter.
{
  const c = depuis(P.DEPART.x, P.DEPART.y);
  assert.equal(F.solSous(solides, c.x, c.z, 0), 0, "le départ doit être au sol, dans la rue");
  marche(c, 1, 0, 25);
  const [x, y] = enPlan(c);
  assert.ok(x > 850, `la rue doit mener au shérif (arrivé à x = ${x})`);
  assert.ok(Math.abs(y - 365) < 1, "rien ne doit faire dévier dans la rue");
}

// Les murs arrêtent : on bute contre le saloon sans le traverser, et on glisse le long du mur en biais.
{
  const c = auSaloon(0.9, 14);
  marche(c, 0, -1, 6);
  assert.ok(enSaloon(c)[1] > 6.81, `on ne doit pas entrer dans le saloon (z = ${enSaloon(c)[1]})`);
  assert.ok(Math.abs(c.y - HP) < 0.01, "la terrasse du saloon doit porter le perso une fois les marches montées");
  const avant = c.x;
  marche(c, 0.7, -0.7, 0.5);
  assert.ok(c.x > avant + 0.5, "un mur abordé en biais laisse glisser");
}

// Une marche se monte en marchant ; une terrasse haute sans marches demande de sauter.
{
  const parLesMarches = auSaloon(0.9, 12.5);
  marche(parLesMarches, 0, -1, 3);
  assert.ok(Math.abs(parLesMarches.y - HP) < 0.01, `les marches mènent à la terrasse (y = ${parLesMarches.y})`);
  const sansMarches = auSaloon(5, 12.5);
  marche(sansMarches, 0, -1, 3);
  assert.equal(sansMarches.y, 0, "sans marches, la terrasse arrête");
  const auSaut = auSaloon(5, 11);
  marche(auSaut, 0, -1, 0.4);
  marche(auSaut, 0, -1, 1, true);
  assert.ok(Math.abs(auSaut.y - HP) < 0.01, "un saut monte sur la terrasse");
}

// Le saut retombe, et ne repart pas tant qu'on tient la touche.
{
  const c = depuis(P.DEPART.x, P.DEPART.y);
  let haut = 0, departs = 0, auSol = true;
  for (let t = 0; t < 3; t += 1 / 60) {
    F.pas(c, { x: 0, z: 0, saut: true }, solides, 1 / 60);
    haut = Math.max(haut, c.y);
    if (auSol && !c.sol) departs += 1;
    auSol = c.sol;
  }
  assert.ok(haut > 0.8 && haut < 1.3, `le saut fait environ un mètre (${haut})`);
  assert.equal(departs, 1, "tenir la touche ne resaute pas");
}

// Le dispensaire est sous le château d'eau, et sa façade regarde vers l'est, côté rue.
{
  const d = P.BATIMENTS.find((b) => b.id === "dispensaire");
  assert.equal(d.face.dir, "e");
  const ys = d.poly.map((p) => p[1]), xs = d.poly.map((p) => p[0]);
  assert.ok(Math.min(...ys) > P.CHATEAU.y + P.CHATEAU.r, "sous le château d'eau, sur le plan");
  assert.ok(Math.min(...xs) < P.CHATEAU.x && Math.max(...xs) > P.CHATEAU.x, "dans son axe");
  const devant = depuis(215, 484);
  marche(devant, -1, 0, 4);
  assert.ok(Math.abs(devant.y - 0.6) < 0.01, `ses marches, côté est, mènent au porche (y = ${devant.y})`);
  /* Le toit est plat partout, au même niveau sur le corps et sur l'annexe (captures 53, 41, 42) : l'annexe va jusqu'au quai comme le corps,
     et les deux se touchent sur toute la profondeur. Le corps a la largeur du vrai, mesurée à sa porte : neuf mètres. */
  const a = P.BATIMENTS.find((b) => b.id === "annexe");
  assert.equal(d.toit, "plat");
  assert.equal(a.toit, "plat");
  assert.equal(a.h, d.h, "le toit de l'annexe est au niveau de celui du corps");
  const xa = a.poly.map((p) => p[0]), ya = a.poly.map((p) => p[1]);
  assert.deepEqual([Math.min(...xa), Math.max(...xa)], [Math.min(...xs), Math.max(...xs)], "l'annexe a la profondeur du corps");
  assert.equal(Math.max(...ya), Math.min(...ys), "et le touche");
  const large = (Math.max(...ys) - Math.min(...ys)) * P.ECHELLE;
  assert.ok(large > 8 && large < 10, `le corps fait neuf mètres de large, comme sur le vrai (${large.toFixed(2)} m)`);
}

// La gare : on monte sur le grand quai par ses marches, puis sur le perron du hall ; le quai est long, et le train y tient en entier.
{
  const c = depuis(215, 299);
  marche(c, -1, 0, 3);
  assert.ok(Math.abs(c.y - P.BATIMENTS.find((b) => b.id === "gare").deckH) < 0.01, `les marches de la gare mènent au quai (y = ${c.y})`);
  const cote = depuis(108, 299);
  cote.y = 0.6;
  marche(cote, 1, 0, 1.2);
  assert.ok(Math.abs(cote.y - 0.84) < 0.01, `le perron se monte d'une marche (y = ${cote.y})`);
  const gare = P.BATIMENTS.find((b) => b.id === "gare");
  const ys = gare.porche.map((p) => p[1]);
  const longueurQuai = (Math.max(...ys) - Math.min(...ys)) * P.ECHELLE;
  assert.ok(longueurQuai >= 45, `le quai fait au moins la longueur du train (${longueurQuai} m)`);
  /* Sur le vrai (RDR2 depuis la voie, RDR1 depuis le quai), la gare est un hall et une petite aile, bien plus courts que le quai ;
     le quai est profond : près de sept mètres de planches entre son bord et le perron. */
  const xs = gare.poly.map((p) => p[0]), ysB = gare.poly.map((p) => p[1]);
  const longueurGare = (Math.max(...ysB) - Math.min(...ysB)) * P.ECHELLE;
  assert.ok(longueurGare > 18 && longueurGare < 26 && longueurGare < longueurQuai / 2, `la gare n'est pas plus longue que le vrai (${longueurGare} m)`);
  assert.ok((Math.max(...xs) - Math.min(...xs)) * P.ECHELLE >= 5.5, "et profonde");
  const perron = gare.marches[0].poly.map((p) => p[0]), bordQuai = Math.min(...gare.porche.map((p) => p[0]));
  assert.ok((Math.min(...perron) - bordQuai) * P.ECHELLE > 6.5, "le quai est profond devant le perron");
}

/* La voie ne se franchit pas (plan.js, BORD_VOIE ; physique.js, approcher et retenir) : depuis le quai, on ne descend pas sur la voie ; nulle part
   on ne passe de l'autre côté, ni aux passages à niveau, ni en sautant. Le long des quais, leur bord arrête net et l'on glisse le long ; ailleurs,
   sans clôture, on ralentit sans à-coup jusqu'au pied du ballast, et de biais on file le long des rails sans perdre son allure.
   La montée dans le train marche toujours. */
{
  const B = P.BORD_VOIE;
  const marcheL = (corps, x, z, secondes, saut = false, garde = null) => {
    for (let t = 0; t < secondes; t += 1 / 60) {
      F.pas(corps, { x, z, saut: saut && Math.floor(t * 3) % 2 === 0 }, solides, 1 / 60, P.LIMITES);
      if (garde) garde(corps);
    }
  };
  // De quel côté de l'axe de la voie : positif du côté de la ville.
  const cote = (x, z) => {
    let m = Infinity, s = 0;
    for (let i = 1; i < B.axe.length; i += 1) {
      const [ax, az] = B.axe[i - 1], [bx, bz] = B.axe[i];
      if (Math.abs(ax - x) > 40 || Math.abs(az - z) > 40) continue;
      const vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz), t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (l * l)));
      const d = Math.hypot(x - ax - vx * t, z - az - vz * t);
      if (d < m) { m = d; s = ((x - ax) * vz - (z - az) * vx) / l; }
    }
    return s;
  };
  const jamaisDeLAutreCote = (nom) => (c) => assert.ok(cote(c.x, c.z) > 0.5, `${nom} : le perso a passé la voie (${c.x.toFixed(2)}, ${c.z.toFixed(2)})`);

  // Depuis le quai, droit vers la voie : on s'arrête au bord des planches, sans en tomber ; poussé en biais, on glisse le long, sans à-coup.
  const bord = P.versMonde(66, 0)[0];
  const q = depuis(100, 300);
  q.y = 0.6;
  marcheL(q, -1, 0, 4, false, jamaisDeLAutreCote("quai"));
  assert.ok(Math.abs(q.x - (bord + F.RAYON)) < 0.02 && Math.abs(q.y - 0.6) < 0.01, `on s'arrête au bord du quai, dessus (x = ${q.x}, y = ${q.y})`);
  const z0 = q.z, xs = [];
  marcheL(q, -0.7, -0.7, 2, false, (c) => xs.push(c.x));
  assert.ok(q.z < z0 - 4, `poussé en biais, on glisse le long du bord (${(z0 - q.z).toFixed(2)} m)`);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 0.005, "sans trembler");

  /* Les terres d'en face (la porcherie, Odd Fellow's Rest, les Twin Rocks) : inatteignables, quel que soit l'endroit d'où l'on part, en marchant,
     en courant ou en sautant. Ni par les passages à niveau : la route y passe sur des planches, pas le perso. */
  const RLv = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  const cibles = [["la porcherie", ...P.versMonde(0, 130)], ["Odd Fellow's Rest", RLv.LIEUX.cimetiere.x, RLv.LIEUX.cimetiere.z], ["les Twin Rocks", RLv.LIEUX.jumeauxB.x, RLv.LIEUX.jumeauxB.z]];
  assert.ok(cote(cibles[0][1], cibles[0][2]) < -3, "la porcherie est bien de l'autre côté");
  assert.equal(B.passages.length, 4, "quatre passages à niveau, là où les routes de la carte de RDR2 croisent la voie (routes 5, 7, 14 et 15)");
  const departs = [[...P.versMonde(100, 300), 0.6], [...P.versMonde(80, 520), 0.6], [...P.versMonde(120, 20), 0], [...P.versMonde(100, 640), 0]];
  // Et devant chaque passage à niveau, côté ville : la route droit sur les rails, et vers chaque cible.
  for (const b of B.passages) departs.push([b.x + b.nx * 6, b.z + b.nz * 6, null, [-b.nx, -b.nz]], [b.x + b.nx * 6, b.z + b.nz * 6, null, [b.rx, b.rz]]);
  for (const [nom, px, pz] of cibles) {
    for (const [x, z, y, dir] of departs) {
      const c = F.creerCorps(x, z);
      c.y = y ?? F.solSous(solides, x, z, 50);
      const [vx, vz] = dir ?? [px - x, pz - z], l = Math.hypot(vx, vz);
      marcheL(c, vx / l, vz / l, 6, true, jamaisDeLAutreCote(`vers ${nom}, depuis (${x.toFixed(0)}, ${z.toFixed(0)})`));
      assert.ok(cote(c.x, c.z) > 2, `on reste du côté de la ville (${c.x.toFixed(2)}, ${c.z.toFixed(2)})`);
      if (dir) break;
    }
  }
  // Pas de mur sec : en courant droit sur la voie, loin des quais, on freine d'un ralentissement égal, pas d'un coup.
  {
    let n = 0;
    for (const b of B.passages) {
      const c = F.creerCorps(b.x + b.nx * 9, b.z + b.nz * 9);
      c.y = F.solSous(solides, c.x, c.z, 50);
      const v = [];
      let versRails = 0; // la vitesse vers les rails à la dernière image : dans une courbe, on glisse encore le long du bord, sans s'en approcher
      for (let t = 0; t < 4; t += 1 / 60) {
        const x0 = c.x, z0 = c.z;
        F.pas(c, { x: -b.nx, z: -b.nz, course: true }, solides, 1 / 60, P.LIMITES);
        v.push(Math.hypot(c.x - x0, c.z - z0) * 60);
        versRails = -((c.x - x0) * b.nx + (c.z - z0) * b.nz) * 60;
      }
      const frein = Math.max(...v.slice(10).map((w, k) => (v[k + 9] - w) * 60));
      assert.ok(frein < 16, `au passage ${b.i}, on freine sans à-coup (${frein.toFixed(1)} m/s² au plus)`);
      assert.ok(Math.abs(versRails) < 0.05 && Math.abs(cote(c.x, c.z) - (B.off[b.i] + F.RAYON)) < 0.12, `et l'on s'arrête au pied du ballast (${cote(c.x, c.z).toFixed(2)} m de l'axe, ${versRails.toFixed(3)} m/s vers les rails, passage ${b.i})`);
      n += 1;
    }
    assert.equal(n, B.passages.length);
  }
  /* Tout le long de la voie, aussi loin qu'on marche : poussé vers les rails, on s'arrête avant, au pied du ballast (sauf là où un tas, un rocher
     ou le relief arrête plus tôt) ; de biais, on file le long d'eux sans rien perdre de son allure. */
  let auPied = 0, essais = 0;
  for (let i = 0; i < B.pts.length; i += 150) {
    const [x, z] = B.pts[i], [nx, nz] = B.nor[i];
    if (Math.abs(x) > 1440 || Math.abs(z) > 1440) continue;
    const c = F.creerCorps(x + nx * 5, z + nz * 5);
    c.y = F.solSous(solides, c.x, c.z, 500);
    marcheL(c, -nx, -nz, 3, false, jamaisDeLAutreCote(`le long de la voie, au point ${i}`));
    if (!B.vu[i]) continue;
    essais += 1;
    if (Math.abs(cote(c.x, c.z) - (B.off[i] + F.RAYON)) < 0.12) auPied += 1;
    // De biais (35°), en courant.
    const [tx, tz] = [-nz, nx], k = Math.sin(0.61), j = Math.cos(0.61);
    const d = F.creerCorps(x + nx * 8 - tx * 7, z + nz * 8 - tz * 7);
    d.y = F.solSous(solides, d.x, d.z, 500);
    let w = 0;
    for (let t = 0; t < 3; t += 1 / 60) { const x0 = d.x, z0 = d.z; F.pas(d, { x: -nx * j + tx * k, z: -nz * j + tz * k, course: true }, solides, 1 / 60, P.LIMITES); w = Math.hypot(d.x - x0, d.z - z0) * 60; jamaisDeLAutreCote(`de biais, au point ${i}`)(d); }
    // (Loin du bord du pays, où le pas ralentit de toute façon : LIMITES.doux.)
    const auLarge = d.x > P.LIMITES.minX + P.LIMITES.doux && d.x < P.LIMITES.maxX - P.LIMITES.doux && d.z > P.LIMITES.minZ + P.LIMITES.doux && d.z < P.LIMITES.maxZ - P.LIMITES.doux;
    if (auLarge && Math.abs(cote(d.x, d.z) - (B.off[i] + F.RAYON)) < 0.12) assert.ok(w > F.MARCHE * 1.85 * 0.95, `de biais, au point ${i}, on file le long des rails (${w.toFixed(2)} m/s)`);
  }
  assert.ok(auPied >= essais * 0.8, `droit sur la voie, on s'arrête presque partout au pied du ballast (${auPied} sur ${essais})`);
  // Les tas de l'équipe de la voie (plan.js, tasDeLaVoie) : solides, juste au pied du ballast, loin des passages à niveau.
  const tas = P.tasDeLaVoie();
  assert.ok(tas.length >= 10, `des tas de loin en loin (${tas.length})`);
  assert.equal(P.solides().filter((s) => s.nom === "traverses" || s.nom === "rails de rechange").length, tas.length, "chaque tas arrête le perso");
  for (const t of tas) {
    const pres = Math.abs(cote(t.x, t.z)) - t.l / 2;
    assert.ok(pres > P.BORD_BALLAST + 0.4 && pres < P.BORD_BALLAST + 1.4, `un tas (${t.x.toFixed(0)}, ${t.z.toFixed(0)}) est au pied du ballast (${pres.toFixed(2)} m)`);
    assert.ok(B.passages.every((p) => Math.abs(p.s - B.s[t.i]) > t.L / 2 + 10), `un tas (${t.x.toFixed(0)}, ${t.z.toFixed(0)}) est loin des passages`);
  }

  /* La montée dans le train (main.js) : contre le bord du quai, on est à portée des portes d'une voiture à quai (porteProche : 2,3 m d'un point
     à ZV + 0,3 m de l'axe), et là où l'on en redescend (descendre : ZV + 1,05 m ; descendreSeul : 2,9 m), on reste où l'on est posé, à Armadillo
     comme à Mercer Station. */
  const [, LV, ZV] = source("train").match(/const LV = ([\d.]+), ZV = ([\d.]+)/).map(Number);
  assert.ok(LV > 10, "les mesures des voitures se lisent dans train.js");
  const axeQuai = B.axe.find(([x, z]) => Math.abs(z - q.z) < 0.6)[0];
  assert.ok(Math.abs(q.x - (axeQuai + ZV + 0.3)) < 2.3 - 0.5, `contre le bord du quai, la porte est à portée (${(q.x - axeQuai - ZV - 0.3).toFixed(2)} m)`);
  for (const [nom, lx, lz] of [["Armadillo", ...P.versMonde(80, 260)], ["Mercer Station", -851, 551]]) {
    let i = 0, m = Infinity;
    B.axe.forEach(([x, z], k) => { const d = Math.hypot(x - lx, z - lz); if (d < m) { m = d; i = k; } });
    for (const d of [ZV + 1.05, 2.9]) {
      const [ax, az] = B.axe[i], [nx, nz] = B.nor[i];
      const c = F.creerCorps(ax + nx * d, az + nz * d);
      c.y = F.solSous(solides, c.x, c.z, 500);
      const [x0, z0b] = [c.x, c.z];
      marcheL(c, 0, 0, 1);
      assert.ok(Math.hypot(c.x - x0, c.z - z0b) < 0.01, `${nom} : descendu à ${d.toFixed(2)} m de l'axe, on n'est pas déplacé`);
    }
  }
}

// Le bazar ne bouche ni la grande rue, ni les portes de la gare.
{
  const c = depuis(240, 365);
  marche(c, 1, 0, 20);
  assert.ok(Math.abs(enPlan(c)[1] - 365) < 1, "la grande rue reste libre");
  const devantLaPorte = depuis(187, 299);
  devantLaPorte.y = 0.6;
  assert.ok(F.solSous(solides, devantLaPorte.x, devantLaPorte.z, 1) < 0.7, "rien devant la porte du hall");
}

// L'escalier du saloon monte du sol au balcon, et le balcon se parcourt jusqu'au bout, sans en tomber.
{
  const c = auSaloon(-9.1, -11.2);
  marche(c, 0, 1, 2.2);
  assert.ok(Math.abs(c.y - HB) < 0.01, `l'escalier mène au balcon (y = ${c.y})`);
  marche(c, 0, 1, 2.5);
  marche(c, 0.7, 0.7, 3);
  marche(c, 1, 0, 6);
  assert.ok(Math.abs(c.y - HB) < 0.01, `on reste sur le balcon (y = ${c.y})`);
  assert.ok(enSaloon(c)[0] > 7, `on longe le balcon jusqu'au bout est (x = ${enSaloon(c)[0]})`);
  marche(c, 0, 1, 2);
  assert.ok(enSaloon(c)[1] < 10, "le garde-corps retient");
}

/* Les marches de la gare et du dispensaire ont un giron de bois ordinaire (moins de 40 cm, et plus d'un mètre), et les gens y passent aussi :
   leur grille (gens.js, batirCarte) ne lit la hauteur qu'au centre de chaque case, et refuse un pas de plus de MARCHE_MAX d'une case à l'autre.
   On refait cette lecture le long de chaque escalier, de la rue au porche. */
{
  const g = source("gens");
  const CELL = +g.match(/CELL = ([\d.]+)/)[1], X0 = +g.match(/X0 = (-?[\d.]+)/)[1], Z0 = +g.match(/Z0 = (-?[\d.]+)/)[1], MAX = +g.match(/MARCHE_MAX = ([\d.]+)/)[1];
  const PLANCHER = new RegExp(g.match(/const PLANCHER = \/(.*)\/;/)[1]);
  const planchers = P.solides().filter((s) => PLANCHER.test(s.nom || "") && s.y1 <= 1.3);
  const hCase = (x, z) => {
    const cx = X0 + (Math.floor((x - X0) / CELL) + 0.5) * CELL, cz = Z0 + (Math.floor((z - Z0) / CELL) + 0.5) * CELL;
    return planchers.reduce((h, s) => (F.dedans(s.poly, cx, cz) && Math.fround(s.y1) > h ? Math.fround(s.y1) : h), 0);
  };
  for (const id of ["gare", "dispensaire"]) {
    for (const m of P.BATIMENTS.find((b) => b.id === id).marches.filter((m) => m.h < 0.6)) {
      const xs = m.poly.map((p) => p[0]), ys = m.poly.map((p) => p[1]);
      const giron = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * P.ECHELLE;
      assert.ok(giron > 0.25 && giron < 0.4, `une marche de ${id} a un giron de ${giron.toFixed(2)} m`);
    }
  }
  // De la rue au porche, en plan : les deux escaliers côté rue, celui du nord-est, du nord, du sud, et celui du dispensaire ; au milieu et près des bords.
  const escaliers = [[[216, 299], [189, 299]], [[216, 286], [189, 286]], [[216, 412], [192, 418]], [[205, 184], [180, 184]], [[130, 50], [130, 80]], [[78, 580], [78, 550]], [[208, 484], [180, 484]], [[208, 493], [180, 493]], [[208, 475], [180, 475]]];
  for (const [a, b] of escaliers) {
    const [ax, az] = P.versMonde(...a), [bx, bz] = P.versMonde(...b), L = Math.hypot(bx - ax, bz - az);
    let avant = hCase(ax, az), pire = 0;
    for (let u = 0.05; u <= L; u += 0.05) { const h = hCase(ax + ((bx - ax) * u) / L, az + ((bz - az) * u) / L); pire = Math.max(pire, Math.abs(h - avant)); avant = h; }
    assert.ok(pire <= MAX, `les gens passent les marches de ${a} à ${b} (un pas de ${pire.toFixed(2)} m sur la grille)`);
    assert.ok(Math.abs(avant - 0.6) < 0.01, `et arrivent au porche (${avant})`);
    // Le perso, lui, les monte et les descend sans sauter.
    const c = F.creerCorps(ax, az);
    let saut = 0;
    for (let t = 0; t < L / 4 + 0.3; t += 1 / 60) { const y = c.y; F.pas(c, { x: (bx - ax) / L, z: (bz - az) / L }, solides, 1 / 60); saut = Math.max(saut, c.y - y); assert.ok(c.sol, "on monte sans décoller"); }
    assert.ok(Math.abs(c.y - 0.6) < 0.01 && saut <= 0.21, `le perso monte au porche (y = ${c.y}, une marche de ${saut.toFixed(2)} m)`);
    marche(c, -(bx - ax) / L, -(bz - az) / L, L / 4 + 0.3);
    assert.equal(c.y, 0, "et en redescend");
  }
}

// L'escalier de la potence se monte en marchant, de son pied jusque sur l'estrade, et se redescend.
{
  const c = depuis(915, 236);
  let saut = 0;
  for (let t = 0; t < 1; t += 1 / 60) { const y = c.y; F.pas(c, { x: 0, z: -1 }, solides, 1 / 60); saut = Math.max(saut, c.y - y); }
  assert.ok(Math.abs(c.y - P.POTENCE.h) < 0.01 && saut <= F.ENJAMBE, `on monte sur la potence par ses marches (y = ${c.y}, une marche de ${saut.toFixed(2)} m)`);
  marche(c, 0, 1, 2.5);
  assert.equal(c.y, 0, "et l'on en redescend");
}

// Le saloon fait l'angle : son entrée est sur le pan coupé, tournée vers le carrefour, et ses marches y mènent.
{
  const pan = P.SALOON.murs[P.SALOON.face], suite = P.SALOON.murs[(P.SALOON.face + 1) % P.SALOON.murs.length];
  const dx = suite[1] - pan[1], dy = -(suite[0] - pan[0]);
  assert.ok(dx < 0 && dy > 0, "le pan coupé regarde vers le sud-ouest, côté carrefour");
  const c = depuis(P.SALOON.entree.x - 49, P.SALOON.entree.y + 49);
  const [ex, ez] = P.versMonde(P.SALOON.entree.x, P.SALOON.entree.y);
  const n = Math.hypot(ex - c.x, ez - c.z);
  marche(c, (ex - c.x) / n, (ez - c.z) / n, 6);
  assert.ok(Math.abs(c.y - HP) < 0.01, `depuis le carrefour, on monte droit sur la terrasse (y = ${c.y})`);
  const [x, y] = enPlan(c);
  assert.ok(Math.hypot(x - P.SALOON.entree.x, y - P.SALOON.entree.y) < 8, `et on arrive aux battants (${x}, ${y})`);
}

// Les marches de l'ouest et du bout est mènent à la terrasse, et la porte de derrière a les siennes.
{
  const ouest = auSaloon(-13, -1.7);
  marche(ouest, 1, 0, 3);
  assert.ok(Math.abs(ouest.y - HP) < 0.01, `les marches de l'ouest mènent à la terrasse (y = ${ouest.y})`);
  const est = auSaloon(13.5, 5);
  marche(est, -1, 0, 3);
  assert.ok(Math.abs(est.y - HP) < 0.01, `les marches du bout est mènent à la terrasse (y = ${est.y})`);
  const arriere = auSaloon(3.85, -14);
  marche(arriere, 0, 1, 3);
  assert.ok(Math.abs(arriere.y - 0.4) < 0.01, `on monte jusqu'à la porte de derrière (y = ${arriere.y})`);
  assert.ok(enSaloon(arriere)[1] < -11.23, "et le mur arrête");
}

// Chaque pièce : la porte se pousse de dehors, on entre sans buter, et le chemin du retour est libre.
{
  globalThis.__PLAN = P;
  const source = fs.readFileSync(new URL("../public/monde/3d/interieurs-plan.js", import.meta.url), "utf8").replace(/^import ({[^}]*}) from .*$/m, "const $1 = globalThis.__PLAN;");
  const IP = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  for (const [id, p] of Object.entries(IP.PIECES)) {
    const e = p.entree;
    // Dehors : on part de trois mètres devant la porte, et on marche droit vers elle.
    const c = F.creerCorps(e.x - e.nx * 3, e.z - e.nz * 3);
    c.y = F.solSous(solides, c.x, c.z, 3);
    let pousse = false;
    for (let t = 0; t < 2.5 && !pousse; t += 1 / 60) {
      F.pas(c, { x: e.nx, z: e.nz, saut: false }, solides, 1 / 60, null);
      pousse = IP.pousseLaPorte(e, c);
    }
    assert.ok(pousse, `${id} : on atteint sa porte de dehors (${c.x}, ${c.z})`);
    // Le saloon a ses portes à lui, et sa pièce est faite sur mesure.
    if (p.entrees) {
      for (const q of p.entrees) {
        // Dans la pièce, on entre dans le sens ln quand elle n'est pas tournée comme la ville (la gare).
        const [nx, nz] = q.ln || [q.nx, q.nz];
        const dehors = { x: q.lx - nx * 0.5, y: q.ly, z: q.lz - nz * 0.5 };
        assert.equal(IP.sortDeLaPiece(p, dehors), q, `${id} : la porte (${q.lx}, ${q.lz}) mène dehors`);
        if (p.surMesure) continue;
        // Une pièce ordinaire à deux portes : chacune se pousse de dehors ; par chacune on entre, on avance, et l'on ressort.
        const c2 = F.creerCorps(q.x - q.nx * 3, q.z - q.nz * 3);
        c2.y = F.solSous(solides, c2.x, c2.z, 3);
        let pousse2 = false;
        for (let t = 0; t < 2.5 && !pousse2; t += 1 / 60) {
          F.pas(c2, { x: q.nx, z: q.nz, saut: false }, solides, 1 / 60, null);
          pousse2 = IP.pousseLaPorte(q, c2);
        }
        assert.ok(pousse2, `${id} : on atteint sa porte de dehors (${q.x}, ${q.z})`);
        const sp = F.prepare(IP.solidesPiece(p));
        const d = F.creerCorps(q.lx + nx, q.lz + nz);
        for (let t = 0; t < 2 && IP.sortDeLaPiece(p, d) !== q; t += 1 / 60) F.pas(d, { x: -nx, z: -nz, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
        assert.equal(IP.sortDeLaPiece(p, d), q, `${id} : on ressort par la porte (${q.lx}, ${q.lz})`);
        const m = F.creerCorps(q.lx + nx, q.lz + nz);
        for (let t = 0; t < 0.4; t += 1 / 60) F.pas(m, { x: nx, z: nz, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
        assert.ok((m.x - q.lx) * nx + (m.z - q.lz) * nz > 2, `${id} : on avance dans la pièce par la porte (${q.lx}, ${q.lz})`);
      }
      assert.equal(IP.sortDeLaPiece(p, { x: -1, y: 0, z: 0 }), null, "et le milieu de la salle, non");
      continue;
    }
    // Dedans : du seuil, on peut faire demi-tour et ressortir.
    const sp = F.prepare(IP.solidesPiece(p));
    const [x, z] = IP.entreeDansLaPiece(p);
    const d = F.creerCorps(x, z);
    for (const s of sp) assert.ok(!F.dedans(s.poly, x, z) || s.y1 <= 0.3 || s.y0 >= 2.5, `${id} : le seuil n'est pas dans un meuble (${s.nom})`);
    for (let t = 0; t < 2 && !IP.sortDeLaPiece(p, d); t += 1 / 60) F.pas(d, { x: 0, z: 1, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
    assert.ok(IP.sortDeLaPiece(p, d), `${id} : on ressort par la porte`);
    // Et on peut faire quelques pas dans la pièce.
    const m = F.creerCorps(x, z);
    for (let t = 0; t < 0.4; t += 1 / 60) F.pas(m, { x: 0, z: -1, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
    assert.ok(z - m.z > 1, `${id} : on avance dans la pièce`);
  }
}

/* Le dispensaire occupe tout le bâtiment : de la porte de la rue, on va jusqu'à la salle de soins de l'annexe par la porte de la cloison ;
   ailleurs, la cloison arrête. */
{
  const source = fs.readFileSync(new URL("../public/monde/3d/interieurs-plan.js", import.meta.url), "utf8").replace(/^import ({[^}]*}) from .*$/m, "const $1 = globalThis.__PLAN;");
  const IP = await import(`data:text/javascript,${encodeURIComponent(source + " /* dispensaire */")}`);
  const p = IP.PIECES.docteur, sp = F.prepare(IP.solidesPiece(p)), lim = IP.limitesPiece(p);
  const cl = p.meubles.filter((m) => m.t === "cloison");
  assert.equal(cl.length, 2, "une cloison en deux morceaux, et la porte entre eux");
  const xc = cl[0].x;
  // La pièce fait la largeur du corps et de l'annexe réunis (plan.js) ; la cloison tombe sur leur mur commun.
  const corps = P.BATIMENTS.find((b) => b.id === "dispensaire"), annexe = P.BATIMENTS.find((b) => b.id === "annexe");
  const ys = [...corps.poly, ...annexe.poly].map((q) => q[1]);
  assert.ok(Math.abs(p.w - (Math.max(...ys) - Math.min(...ys)) * P.ECHELLE) < 0.1, `la pièce a la largeur du bâtiment entier (${p.w} m)`);
  assert.ok(Math.abs(xc - (p.w / 2 - (Math.max(...annexe.poly.map((q) => q[1])) - Math.min(...annexe.poly.map((q) => q[1]))) * P.ECHELLE)) < 0.1, "la cloison est sur le mur entre le corps et l'annexe");
  const c = F.creerCorps(...IP.entreeDansLaPiece(p));
  const va = (x, z, s) => { for (let t = 0; t < s; t += 1 / 60) { const dx = x - c.x, dz = z - c.z, n = Math.hypot(dx, dz); if (n < 0.1) break; F.pas(c, { x: dx / n, z: dz / n, saut: false }, sp, 1 / 60, lim); } };
  va(p.u, 0.4, 4);
  va(xc + 2, 0.4, 3);
  assert.ok(c.x > xc + 1.5, `on passe dans la salle de soins (x = ${c.x.toFixed(2)})`);
  const mur = F.creerCorps(xc - 1, -1.5);
  for (let t = 0; t < 2; t += 1 / 60) F.pas(mur, { x: 1, z: 0, saut: false }, sp, 1 / 60, lim);
  assert.ok(mur.x < xc, "la cloison arrête");
}

// Les étages : on monte l'escalier d'une traite, on arrive sur le plancher, et on redescend.
{
  const source = fs.readFileSync(new URL("../public/monde/3d/interieurs-plan.js", import.meta.url), "utf8").replace(/^import ({[^}]*}) from .*$/m, "const $1 = globalThis.__PLAN;");
  const IP = await import(`data:text/javascript,${encodeURIComponent(source + " /* etages */")}`);
  for (const [id, p] of Object.entries(IP.PIECES)) {
    if (!p.etage) continue;
    const e = p.etage, s = e.esc;
    const sp = F.prepare(IP.solidesPiece(p));
    const sens = Math.sign(s.z1 - s.z0), xm = (s.x1 + s.x2) / 2;
    const c = F.creerCorps(xm, s.z0 - sens * 0.4);
    for (let t = 0; t < 5 && c.y < e.h - 0.01; t += 1 / 60) F.pas(c, { x: 0, z: sens, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
    assert.ok(Math.abs(c.y - e.h) < 0.05, `${id} : on arrive en haut (y = ${c.y})`);
    for (let t = 0; t < 0.4; t += 1 / 60) F.pas(c, { x: 0, z: sens, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
    assert.ok(Math.abs(c.y - e.h) < 0.05, `${id} : le palier porte (y = ${c.y})`);
    for (let t = 0; t < 6 && c.y > 0.01; t += 1 / 60) F.pas(c, { x: 0, z: -sens, saut: false }, sp, 1 / 60, IP.limitesPiece(p));
    assert.ok(c.y < 0.05, `${id} : on redescend (y = ${c.y})`);
  }
}

// Une échelle : on la saisit en la poussant, on monte, on arrive sur ce qu'elle dessert.
{
  const e = P.ECHELLES[0];
  assert.ok(e, "il y a des échelles");
  const c = F.creerCorps(e.x + e.nx * 0.6, e.z + e.nz * 0.6);
  c.y = F.solSous(solides, c.x, c.z, e.y0 + 1);
  for (let t = 0; t < 12 && c.y < e.y1 - 0.02; t += 1 / 60) F.pas(c, { x: -e.nx, z: -e.nz, saut: false, monte: 1 }, solides, 1 / 60, null, P.ECHELLES);
  assert.ok(c.y > e.y1 - 0.2, `on monte à l'échelle (${e.nom} : y = ${c.y} pour ${e.y1})`);
  // Et on l'atteint en marchant : rien n'encombre son pied. On part de quatre mètres, sur le quai, et on y va droit.
  const d = F.creerCorps(e.x + e.nx * 4, e.z + e.nz * 4);
  d.y = F.solSous(solides, d.x, d.z, 1);
  for (let t = 0; t < 4 && !d.echelle; t += 1 / 60) F.pas(d, { x: -e.nx, z: -e.nz, saut: false }, solides, 1 / 60, null, P.ECHELLES);
  assert.ok(d.echelle === e, `on arrive au pied de l'échelle du ${e.nom} en marchant (arrêté en ${enPlan(d).map((v) => v.toFixed(0))})`);
}

/* Ce qu'on voit, on s'y cogne : chaque objet du bazar et chaque meuble des porches a son solide, à sa place et à sa hauteur.
   Poussé contre lui depuis quatre côtés, le perso s'arrête au bord, ou monte dessus si c'est assez bas pour s'enjamber. */
{
  const sansSolide = new Set(["poule", "cochon", "ech", "linge"]);
  const pousse = (x, z, nom, hObjet) => {
    for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = F.creerCorps(x - ux * 2.2, z - uz * 2.2);
      c.y = F.solSous(solides, c.x, c.z, hObjet - 0.3);
      if (hObjet - c.y <= F.ENJAMBE) continue;
      // Il ne passe jamais par le milieu de l'objet plus bas que son dessus.
      for (let t = 0; t < 1.2; t += 1 / 60) {
        F.pas(c, { x: ux, z: uz, saut: false }, solides, 1 / 60);
        assert.ok(Math.hypot(c.x - x, c.z - z) > 0.15 || c.y > hObjet - 0.05, `${nom} (${(x / P.ECHELLE + P.LARGEUR / 2).toFixed(0)}, ${(z / P.ECHELLE + P.HAUTEUR / 2).toFixed(0)}) : le perso le traverse`);
      }
    }
  };
  let n = 0;
  for (const b of P.BAZAR) {
    if (sansSolide.has(b.t)) continue;
    const [x, z] = P.versMonde(b.x, b.y);
    const s = solides.filter((q) => q.nom === b.t && F.dedans(q.poly, x, z));
    assert.ok(s.length, `${b.t} du bazar en (${b.x}, ${b.y}) : pas de solide`);
    // Ce qui est posé sur un autre objet est au-dessus de la tête : on ne pousse que ce qui est au sol, ou sur le quai.
    if ((b.b || 0) <= 0.84) pousse(x, z, b.t, Math.max(...s.map((q) => q.y1)));
    n += 1;
  }
  for (const m of P.MEUBLES) {
    const [x, z] = m.t === "banc" ? P.versMonde((m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2) : P.versMonde(m.x, m.y);
    const s = solides.filter((q) => q.nom === m.t && F.dedans(q.poly, x, z));
    assert.ok(s.length, `${m.t} en (${m.x ?? m.a}, ${m.y ?? m.b}) : pas de solide`);
    pousse(x, z, m.t, Math.max(...s.map((q) => q.y1)));
    n += 1;
  }
  assert.ok(n > 120, `${n} objets éprouvés`);
}

// Personne ne sort du désert : on peut quitter la ville, pas le monde.
{
  const limites = P.LIMITES;
  assert.ok(limites.minX < P.versMonde(0, 0)[0] && limites.maxX > P.versMonde(P.LARGEUR, 0)[0], "on peut sortir de la ville");
  const c = F.creerCorps(limites.maxX - 3, -148);
  for (let t = 0; t < 3; t += 1 / 60) F.pas(c, { x: 1, z: 0, saut: false }, solides, 1 / 60, limites);
  assert.ok(c.x <= limites.maxX, "la limite du monde arrête");
}

// Sauter sous un plancher : la tête s'arrête dessous, sans être poussée vers son bord (et à travers le mur d'à côté).
{
  const plancher = F.prepare([{ poly: [[0, 0], [8, 0], [8, 8], [0, 8]], y0: 1.45, y1: 1.7, nom: "plancher" }]);
  const c = F.creerCorps(0.4, 4);
  for (let i = 0; i < 90; i += 1) F.pas(c, { x: 0, z: 0, saut: i < 2 }, plancher, 1 / 60);
  assert.ok(Math.abs(c.x - 0.4) < 1e-6 && Math.abs(c.z - 4) < 1e-6, "un plancher au-dessus de la tête ne doit pas pousser de côté");
  assert.ok(c.y < 0.3, "et il arrête le saut");
}

// Les envies : un whisky se dissipe en moins d'une minute, cinq en quelques minutes ; la vue tangue peu et revient droite ; la carte suit l'ardoise du saloon.
{
  const E = await charge("envies");
  const apres = (iv, s) => { for (let t = 0; t < s; t += 1 / 30) iv = E.ivresseApres(iv, 1 / 30); return iv; };
  const whisky = E.CARTE.find((a) => a.id === "whisky");
  assert.equal(whisky.prix, 2, "le whisky est à 2 KP, comme sur l'ardoise (et à 2 $ dans RDR1)");
  assert.ok(apres(whisky.ivresse, 50) === 0, "un whisky ne se sent plus au bout de 50 s");
  const cinq = whisky.ivresse * 5;
  assert.ok(apres(cinq, 60) > 0.3 && apres(cinq, 240) === 0, "cinq whiskies durent quelques minutes, pas plus");
  const sobre = E.vertige(0, 3.7);
  assert.ok(sobre.roulis === 0 && sobre.lacet === 0 && sobre.trouble === 0 && sobre.titube === 0, "à jeun, la vue est droite et nette");
  for (let t = 0; t < 60; t += 0.37) {
    const v = E.vertige(cinq, t);
    assert.ok(Math.abs(v.roulis) < 0.045 && Math.abs(v.lacet) < 0.02 && v.trouble <= 0.42, "même ivre, la vue tangue doucement");
  }
  assert.equal(E.vertige(whisky.ivresse, 1).titube, 0, "un verre ne fait pas tituber");
  for (const a of E.CARTE) assert.ok(a.dessin && (a.plat || (a.contenant && a.gorgees >= 1)), `${a.id} : de quoi le dessiner et le servir`);
}

// Les rochers : pas de tas de blocs en pleine ville, et aucun rocher gardé ne déborde dans le vide au bord d'une falaise.
{
  const R = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  const enVille = R.tasDeBlocs(-240, -240, 240, 240).filter((b) => Math.abs(b.x) < 240 && Math.abs(b.z) < 240);
  assert.equal(enVille.length, 0, "aucun tas de blocs à moins de 240 m du centre (la case (0, 0) en semait derrière H.R. Putnan's)");
  const N = P.plantes(), gardes = N.rochers.filter((b) => !b.ecarte);
  assert.ok(gardes.length > N.rochers.length * 0.9, "on n'écarte que les rochers du bord des falaises, pas le reste");
  const flottent = gardes.filter((b) => b.y - 0.32 * b.s - R.solSous(b.x, b.z, b.s * 0.85, 16) > Math.max(0.1 * b.s, 0.3));
  assert.equal(flottent.length, 0, `des rochers flottent au-dessus du sol : ${flottent.slice(0, 3).map((b) => `(${Math.round(b.x)}, ${Math.round(b.z)})`).join(" ")}`);
  assert.ok(N.rochers.every((b) => !b.ecarte || !b.solide), "un rocher écarté n'arrête plus le perso");
}

// La sonnette du train fantôme (Kafmonde 2D, gare d'Armadillo) parle peu : quelques mots, muette comme quand elle sonne
// (« Cette sonnette ne fonctionne pas » était déjà trop long).
{
  const carte = fs.readFileSync(new URL("../public/monde/maps/armagare.js", import.meta.url), "utf8");
  const bloc = carte.match(/const SONNETTE = (\{[\s\S]*?\r?\n\s*\});/);
  assert.ok(bloc, "la sonnette doit avoir ses phrases (SONNETTE, dans armagare.js)");
  const SONNETTE = Function(`return ${bloc[1]}`)();
  for (const quoi of ["muette", "appel"]) {
    assert.ok(SONNETTE[quoi]?.length >= 2, `la sonnette doit avoir plusieurs phrases « ${quoi} »`);
    for (const phrase of SONNETTE[quoi]) assert.ok(phrase.length <= 26, `« ${phrase} » (${quoi}) est trop long pour la sonnette`);
  }
}

// Le train fantôme est partagé : l'appel passe par le lieu (objet « fantome », gardé), le départ vient de l'heure du serveur, tout le monde peut y monter,
// le premier appel gagne, et sans réseau la sonnette garde son horaire local.
{
  const carte = fs.readFileSync(new URL("../public/monde/maps/armagare.js", import.meta.url), "utf8");
  assert.match(carte, /Maps\.share\?\.\("fantome", \{ n: 1 \}, true\)/, "l'appel du fantôme est partagé et gardé par le lieu");
  assert.match(carte, /if \(o === "fantome"\) return fantomePartage\(/, "onShare passe l'objet « fantome » à fantomePartage");
  assert.match(carte, /shared: fantomeGarde/, "ceux qui arrivent retrouvent l'appel en cours");
  assert.doesNotMatch(carte, /train\.fantome && !person\.isMe/, "le train fantôme n'est plus réservé à celui qui l'a appelé");
  const bloc = carte.match(/function fantomePartage\([\s\S]*?\r?\n  \}\r?\n/)?.[0] || "";
  assert.match(bloc, /at \+ PERIOD - T\.arrive \+ ATTENTE/, "le départ se déduit de l'heure du serveur");
  assert.match(bloc, /Number\.isFinite\(at\)/, "l'heure reçue est vérifiée");
  assert.match(bloc, /fantome\.retour/, "un appel reçu ne se mêle pas au retour");
}

// Les gens portent les persos du Kafmonde 2D : chacun de ceux qui ont un nom a sa tenue, les autres en tirent une de leur graine, tous les styles y passent,
// le chapeau de cowboy une fois sur deux à peu près, jamais sur le Bidule (son antenne passerait au travers).
{
  const T = await import(`data:text/javascript,${encodeURIComponent(source("tenues"))}`);
  const noms = (nom, re) => [...source(nom).matchAll(re)].map((m) => m[1]);
  const qui = [...noms("gens", /\{ nom: "([^"]+)", g: /g), ...noms("interieurs-plan", /\bqui: "([^"]+)"/g), ...noms("saloon-dedans", /\bqui: "([^"]+)"/g)];
  assert.ok(qui.includes("le shérif") && qui.length > 20, `on retrouve les gens et ceux des pièces (${qui.length})`);
  for (const n of qui) assert.ok(T.TENUES[n], `${n} : une tenue dans tenues.js`);
  assert.equal(T.TENUES["le shérif"].cowboy, "sherif", "le shérif a son chapeau");
  assert.ok(T.TENUES["le shérif"].etoile, "et son étoile");
  // Un seul shérif : le chat bleu. Personne d'autre n'a d'étoile, son feutre, ni l'air d'un chat bleu ; pas même un passant tiré au hasard.
  for (const [n, t] of Object.entries(T.TENUES)) if (n !== "le shérif") {
    assert.ok(!t.etoile && t.cowboy !== "sherif", `${n} : ni l'étoile ni le chapeau du shérif`);
    assert.ok(!T.sembleLeSherif(t.look), `${n} : pas un chat bleu`);
  }
  assert.ok(T.sembleLeSherif(T.TENUES["le shérif"].look), "le shérif est le chat bleu");
  assert.equal(qui.filter((n) => n === "le shérif").length, 2, "le shérif : en ville et à son bureau, rien d'autre");
  for (let g = 0; g < 2000; g += 1) assert.ok(!T.sembleLeSherif(T.tenueDe(g).look), `graine ${g} : pas un chat bleu`);
  const styles = new Set();
  let cowboys = 0;
  for (let g = 0; g < 200; g += 1) {
    const t = T.tenueDe(g);
    styles.add(t.look.p);
    if (t.cowboy) cowboys += 1;
    assert.ok(!(t.look.p === 6 && t.cowboy), `graine ${g} : pas de chapeau de cowboy au Bidule`);
    assert.ok(!(t.cowboy && t.look.h), `graine ${g} : un seul chapeau à la fois`);
    // Des oreilles, c'est tête nue : sous un chapeau, elles ne se lisaient plus que comme des bosses (capture 50).
    assert.ok(!(t.look.o && (t.cowboy || t.look.h)), `graine ${g} : pas de chapeau sur des oreilles`);
    assert.deepEqual(T.tenueDe(g), t, `graine ${g} : toujours la même tenue`);
  }
  assert.deepEqual([...styles].sort(), [0, 2, 3, 4, 5, 6, 7], "les sept persos du 2D");
  assert.ok(cowboys > 60 && cowboys < 130, `des chapeaux de cowboy, pas partout (${cowboys} sur 200)`);
}

// La météo : le même temps pour tout le monde, des voisins seulement d'un épisode au suivant, et rien qui change d'un coup.
{
  const M = await import(`data:text/javascript,${encodeURIComponent(source("meteo"))}`);
  const k0 = 1000000;
  const vus = {};
  for (let k = k0; k < k0 + 4000; k += 1) {
    const avant = M.tempsDeLEpisode(k - 1), id = M.tempsDeLEpisode(k);
    assert.ok(M.SUITE[avant][id] !== undefined, `épisode ${k} : ${avant} → ${id} n'est pas un passage permis`);
    vus[id] = (vus[id] || 0) + 1;
  }
  for (const id of Object.keys(M.SUITE)) assert.ok(vus[id] > 40, `le temps « ${id} » doit revenir de temps en temps`);
  assert.ok(vus.orage < 4000 * 0.12, "l'orage reste rare");
  // Le même tirage, d'une page à l'autre (une mémoire neuve, dans un autre module) : tout le monde voit le même ciel.
  const M2 = await import(`data:text/javascript,${encodeURIComponent(source("meteo") + "\n// bis")}`);
  for (let k = k0 + 3990; k < k0 + 4000; k += 1) assert.equal(M2.tempsDeLEpisode(k), M.tempsDeLEpisode(k), "le temps ne dépend que de l'heure");
  for (let t = k0 * M.EPISODE; t < (k0 + 200) * M.EPISODE; t += 7 * 60e3 + 13) {
    const k = M.episodeA(t);
    assert.ok(M.debutEpisode(k) <= t && t < M.debutEpisode(k + 1), "l'épisode d'un instant commence avant lui et finit après");
  }
  // Un jour au fil de l'horloge : chaque grandeur du temps bouge lentement (un nouveau temps prend au moins six minutes : moins d'un quart de son écart par minute).
  let t = k0 * M.EPISODE;
  const meteo = M.creerMeteo({ horloge: () => t });
  meteo.maj(1, 0, 0);
  const ecart = { couv: 1, gris: 1, pous: 1, soleil: 1, orage: 1, brume: 3 };
  const prec = { ...meteo.etat.p };
  let pire = 0, quoi = "";
  for (let s = 1; s <= 24 * 3600; s += 1) {
    t += 1000;
    const e = meteo.maj(1, 0, 0);
    assert.ok(e.pluie <= e.p.orage + 1e-9, "il ne pleut que sous un orage");
    if (s % 60 === 0) {
      for (const c of Object.keys(ecart)) {
        const v = Math.abs(e.p[c] - prec[c]) / ecart[c];
        if (v > pire) { pire = v; quoi = c; }
        prec[c] = e.p[c];
      }
    }
  }
  assert.ok(pire < 0.25, `le temps change trop vite : ${quoi} de ${(pire * 100).toFixed(0)} % de son écart en une minute`);
}

// Le vent : une seule source (meteo.js, VENT). Les rafales sont des fronts qui voyagent dans le sens du vent ; le shader des plantes a la même
// fonction que le reste ; et tout ce qui bouge au vent la lit, au lieu d'avoir son sinus à lui.
{
  const M = await import(`data:text/javascript,${encodeURIComponent(source("meteo") + "\n// vent")}`);
  const V = { x: Math.cos(2.3), z: Math.sin(2.3), fond: 0.6, s: 1234 };
  // Ce qui arrive en (x, z) arrive, d mètres plus loin sous le vent, quand le front a fait d mètres de plus.
  for (const [x, z, d] of [[0, 0, 17], [40, -25, 33], [-80, 60, 5]]) {
    const ici = M.rafaleEn(x, z, V), plusLoin = M.rafaleEn(x + V.x * d, z + V.z * d, { ...V, s: V.s + d });
    assert.ok(Math.abs(ici - plusLoin) < 1e-9, `le front de rafale doit voyager avec le vent (${ici} / ${plusLoin})`);
  }
  // Deux voisins (3 m en travers) reçoivent presque la même rafale ; il y a des rafales, et des accalmies.
  let rafales = 0, max = 0;
  for (let s = 0; s < 4000; s += 1) {
    const r = M.rafaleEn(0, 0, { ...V, s });
    assert.ok(Math.abs(r - M.rafaleEn(V.z * 3, -V.x * 3, { ...V, s })) < 0.35, "la rafale ne doit pas changer d'un voisin à l'autre");
    if (r > 0.5) rafales += 1;
    max = Math.max(max, r);
  }
  assert.ok(rafales > 200 && rafales < 1500 && max > 0.95, `des rafales de temps en temps (${rafales} sur 4000)`);
  // Le shader des plantes : les mêmes nombres que la fonction de meteo.js.
  const nombres = (t) => t.slice(t.indexOf("{")).match(/\d+\.\d+|\d+/g).map(Number).filter((n) => n !== 0 && n !== 1);
  assert.deepEqual(nombres(M.RAFALE_GLSL), nombres(M.profilRafale.toString()), "RAFALE_GLSL doit rester la copie de profilRafale");
  // La force suit le temps : à peine un souffle en rafale par temps calme, bien plus que la brise au vent de poussière.
  assert.ok(M.forceDe(1, { fond: 0.14 }) < 0.25 && M.forceDe(1, { fond: 1 }) > 1.3, "la rafale suit la force du temps");
  // Tout ce qui bouge au vent lit la source commune.
  for (const [nom, quoi] of [["betes", "forceEn"], ["vie", "rafaleEn"], ["flore", "RAFALE_GLSL"], ["ciel", "VENT"]]) {
    assert.match(source(nom), new RegExp(`import \\{[^}]*\\b${quoi}\\b[^}]*\\} from "\\./meteo\\.js"`), `${nom}.js doit lire le vent de meteo.js (${quoi})`);
  }
  assert.ok(!source("betes").includes("Math.sin(t * 0.31"), "le linge n'a plus son vent à lui");
  assert.ok(!source("vie").includes("0.38 * Math.sin(t * 0.071)"), "les virevoltants n'ont plus leur vent à eux");
}

// Les attelages : en ville, leurs trajets ne frôlent ni les chevaux attachés, ni les barres, ni les abreuvoirs, ni les poteaux ; pour leurs haltes,
// ils se rangent sur le côté de la grande rue (la diligence au nord, le long de l'hôtel ; le chariot au sud, à l'angle du magasin), pas au milieu.
{
  // La courbe de Three.js (CatmullRomCurve3, « catmullrom », tension 0,3), refaite ici : c'est elle que suivent les essieux et les chevaux.
  const courbe = (pts, n = 40) => {
    const p = pts.map(([x, y]) => P.versMonde(x, y)), out = [];
    for (let i = 0; i < p.length - 1; i += 1) {
      const a = p[i - 1] ?? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], b = p[i], c = p[i + 1], d = p[i + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1]];
      for (let k = 0; k < n; k += 1) {
        const t = k / n;
        out.push([0, 1].map((j) => {
          const t0 = 0.3 * (c[j] - a[j]), t1 = 0.3 * (d[j] - b[j]);
          return b[j] + t0 * t + (-3 * b[j] + 3 * c[j] - 2 * t0 - t1) * t * t + (2 * b[j] - 2 * c[j] + t0 + t1) * t * t * t;
        }));
      }
    }
    return out;
  };
  const gene = solides.filter((s) => ["cheval", "barre d'attache", "abreuvoir", "poteau du télégraphe"].includes(s.nom) && Math.abs(s.minX) < 85 && Math.abs(s.minZ) < 65);
  const distance = (s, x, z) => {
    let d = Infinity;
    for (let i = 0; i < s.poly.length; i += 1) {
      const [ax, az] = s.poly[i], [bx, bz] = s.poly[(i + 1) % s.poly.length], vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
      d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
    }
    return d;
  };
  for (const [nom, pts] of Object.entries(P.TRAJETS)) {
    const c = courbe(pts).filter(([x, z]) => Math.abs(x) < 82 && Math.abs(z) < 62);
    for (const s of gene) {
      const d = Math.min(...c.map(([x, z]) => distance(s, x, z)));
      assert.ok(d > 1.15, `${nom} : le trajet passe à ${d.toFixed(2)} m d'un ${s.nom} (il faut plus d'un mètre pour la voiture et ses chevaux)`);
    }
  }
  const auPlusPres = (nom, x, y) => courbe(P.TRAJETS[nom]).map(([wx, wz]) => [wx / P.ECHELLE + P.LARGEUR / 2, wz / P.ECHELLE + P.HAUTEUR / 2]).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0];
  const [, yDili] = auPlusPres("diligence", 528, 335), [, yChariot] = auPlusPres("chariot", 490, 404);
  assert.ok(yDili < 340, `la diligence se range au nord de la rue, devant l'hôtel (y = ${yDili.toFixed(0)}, le milieu est vers 357)`);
  assert.ok(yChariot > 398, `le chariot se range au sud de la rue, devant le magasin (y = ${yChariot.toFixed(0)})`);
}

// Un mur percé de trois fenêtres au même appui (le balcon du saloon, capture 57) : earcut tire une arête le long de la rangée, qui passe
// sur les coins des autres fenêtres. Une fois coupée, aucun sommet n'est plus posé au milieu d'une arête : tordu, le mur ne s'ouvre pas.
{
  const vendor = new URL("../public/monde/3d/vendor/three.module.min.js", import.meta.url).href;
  const THREE = await import(vendor);
  const texte = source("kit").replace(/^import \* as THREE from .*$/m, `import * as THREE from "${vendor}";`).replace(/^import \{ BRUIT \} from .*$/m, "const BRUIT = null;");
  const K = await import(`data:text/javascript,${encodeURIComponent(texte)}`);
  const forme = new THREE.Shape([new THREE.Vector2(-6, 3.45), new THREE.Vector2(6, 3.45), new THREE.Vector2(6, 6.8), new THREE.Vector2(-6, 6.8)]);
  for (const u of [-4, 0, 3.2]) forme.holes.push(new THREE.Path([new THREE.Vector2(u - 0.38, 4.52), new THREE.Vector2(u - 0.38, 5.58), new THREE.Vector2(u + 0.38, 5.58), new THREE.Vector2(u + 0.38, 4.52)]));
  const enT = (geo) => {
    const p = geo.attributes.position, n = p.count, v = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
    let nb = 0;
    for (let t = 0; t < n; t += 3) for (let e = 0; e < 3; e += 1) {
      const a = v(t + e), b = v(t + ((e + 1) % 3)), ab = b.clone().sub(a);
      for (let i = 0; i < n; i += 1) {
        const q = v(i).sub(a), s = q.dot(ab) / ab.lengthSq();
        if (s > 1e-3 && s < 1 - 1e-3 && q.sub(ab.clone().multiplyScalar(s)).length() < 1e-5) { nb += 1; break; }
      }
    }
    return nb;
  };
  const brut = new THREE.ExtrudeGeometry(forme, { depth: 0.14, bevelEnabled: false });
  assert.ok(enT(brut) > 0, "le mur brut doit avoir des jointures en T (sinon le test ne prouve rien)");
  const net = K.sansJointuresEnT(brut);
  assert.equal(enT(net), 0, "après coupe, aucune arête ne doit passer sur un sommet");
  const aire = (geo) => { const p = geo.attributes.position; let s = 0; for (let t = 0; t < p.count; t += 3) { const a = new THREE.Vector3().fromBufferAttribute(p, t), b = new THREE.Vector3().fromBufferAttribute(p, t + 1), c = new THREE.Vector3().fromBufferAttribute(p, t + 2); s += b.sub(a).cross(c.sub(a)).length() / 2; } return s; };
  assert.ok(Math.abs(aire(net) - aire(brut)) < 1e-6, "le mur couvre toujours la même surface");
}

// Un seul univers : la 3D du train fantôme est posée à la place de la toile du Kafmonde, sous son interface (pas par-dessus toute la page),
// et les raccourcis que la 3D lui renvoie sont ceux que la page laisse passer (sinon une touche se perdrait entre les deux).
{
  const lire = (chemin) => fs.readFileSync(new URL(`../public/monde/${chemin}`, import.meta.url), "utf8");
  const gare = lire("maps/armagare.js"), css = lire("monde.css"), main = source("main");
  assert.ok(/cadre\.className = "monde-3d"/.test(gare) && /getElementById\("mondeStage"\)[^;]*\.append\(cadre\)/.test(gare), "le cadre de la 3D doit aller dans la scène du Kafmonde");
  assert.ok(!/2147483000/.test(gare), "le cadre de la 3D ne doit plus couvrir l'en-tête ni le tchat");
  assert.ok(/\.monde-3d[^{]*\{[^}]*width: var\(--cw\)[^}]*height: var\(--ch\)/.test(css), "la 3D doit avoir la taille de la toile");
  const touches = (texte, nom) => texte.match(new RegExp(`const ${nom} = \\(e\\) => ([^;]*);`))?.[1];
  assert.ok(touches(gare, "toucheDuKafmonde"), "armagare.js doit dire quels sont les raccourcis du Kafmonde");
  assert.equal(touches(main, "SIENNES"), touches(gare, "toucheDuKafmonde"), "la 3D et le Kafmonde doivent s'entendre sur ses raccourcis");
}

// Le son du train 3D (sound.js) se cale sur le mouvement : il prolonge la marche du train et programme chaque coup à l'instant où
// elle atteint son quart de tour ou son joint. Ce calcul doit tomber juste, à vitesse constante, en accélérant, en freinant.
{
  const texte = fs.readFileSync(new URL("../public/monde/sound.js", import.meta.url), "utf8");
  const bloc = texte.match(/function quandAtteint\(x0, v, a, cible\) \{[\s\S]*?\r?\n  \}/)?.[0];
  assert.ok(bloc, "sound.js doit avoir quandAtteint");
  const quandAtteint = new Function(`${bloc}; return quandAtteint;`)();
  const x = (v, a, t) => v * t + (a * t * t) / 2;
  for (const [v, a] of [[15, 0], [2, 0.42], [6, -0.4], [0, 0.42]]) {
    for (const t of [0.01, 0.05, 0.11]) {
      const dt = quandAtteint(0, v, a, x(v, a, t));
      assert.ok(Math.abs(dt - t) < 1e-9, `quandAtteint(v = ${v}, a = ${a}) doit tomber à ${t} s, pas ${dt}`);
    }
  }
  assert.equal(quandAtteint(0, 1, -2, 1), Infinity, "un train qui s'arrête avant le joint ne le passe pas");
}

// Les joints des rails (sound.js, JOINTS) : joués secs, ils tombaient en rafales de quatre claques. Par défaut, un battement sourd, partout où roulent
// des trains (le moteur 3D, les gares et les trajets 2D, qui jouent « joint » et « cahot ») ; ?joints= pour comparer. Et la page seule de la 3D charge
// le même sound.js que le Kafmonde.
{
  const lire = (chemin) => fs.readFileSync(new URL(`../public/monde/${chemin}`, import.meta.url), "utf8");
  const son = lire("sound.js");
  const JOINTS = JSON.parse(son.match(/const JOINTS = (\[[^\]]*\]);/)?.[1] ?? "null");
  const init = son.match(/let joints = (\(\(\) => \{[\s\S]*?\}\)\(\));/)?.[1];
  assert.ok(JOINTS && init, "sound.js doit dire comment jouer les joints");
  const pour = (search) => new Function("JOINTS", "location", `return ${init};`)(JOINTS, { search });
  assert.equal(pour(""), "sourd", "par défaut, les joints sont sourds");
  assert.equal(pour("?joints=sec"), "sec", "?joints=sec rend l'ancienne claque");
  assert.equal(pour("?joints=aucun"), "aucun", "?joints=aucun les retire");
  assert.equal(pour("?joints=n-importe"), "sourd", "un choix inconnu laisse le défaut");
  for (const carte of ["maps/armagare.js", "maps/gare.js"]) {
    const t = lire(carte);
    assert.match(t, /play\("cahot"/, `${carte} : le compartiment bat sourd à chaque cahot`);
    assert.doesNotMatch(t, /play\("clac"/, `${carte} : plus de « clac » sec dans le compartiment`);
  }
  assert.match(lire("maps/gare.js"), /goods && [^\n]*sfx\("joint"/, "le marchandises de Kafville passe lui aussi sur des joints sourds");
  assert.equal(source("sons").match(/const SON_V = (\d+);/)?.[1], lire("index.html").match(/\/monde\/sound\.js\?v=(\d+)/)?.[1], "la 3D seule charge le sound.js du Kafmonde");
}

// Le tunnel de l'éperon : assez long pour que toute la rame (59 m) y tienne au départ de l'arrivée, la locomotive à 25 m de la sortie,
// avec encore du noir derrière elle ; sa sortie n'a pas bougé (le trajet jusqu'à la gare dure ce qu'il durait) ; rien du relief dans le boyau.
{
  const R = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  const T = R.TUNNEL;
  assert.ok(T, "le tunnel existe");
  assert.ok(T.dB - T.dA > 25 + 59.2 + 20, `le tunnel doit tenir la rame, et du noir derrière (${(T.dB - T.dA).toFixed(1)} m)`);
  assert.ok(Math.hypot(T.b[0] - 514.1, T.b[1] + 837.6) < 1, `la sortie reste où elle était (${T.b[0].toFixed(1)}, ${T.b[1].toFixed(1)})`);
  const [ax, az] = T.a, [bx, bz] = T.b;
  for (let k = 0.1; k < 0.95; k += 0.05) {
    const x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    assert.ok(R.hauteurPourMaillage(x, z) < R.hauteurVoie(x, z), `le relief ne doit pas traverser le boyau (à ${(k * 100).toFixed(0)} %)`);
  }
}

/* Le lointain, vu du château d'eau (12 m) : dans chaque direction, quelque chose ferme l'horizon (au moins un degré : plus de plaine qui file à l'infini),
   rien ne monte au-delà de onze degrés ; à l'est, la table de grès reste sous huit ; et tout le relief tient dans les anneaux du terrain (7,2 km). */
{
  const R = await import(`data:text/javascript,${encodeURIComponent(source("relief") + "\n// lointain")}`);
  for (let az = 0; az < 360; az += 10) {
    const dx = Math.sin((az * Math.PI) / 180), dz = -Math.cos((az * Math.PI) / 180);
    let haut = -90;
    for (let d = 120; d <= 7200; d *= 1.03) haut = Math.max(haut, (Math.atan2(R.hauteurPourMaillage(dx * d, dz * d) - 12, d) * 180) / Math.PI);
    assert.ok(haut > 1, `vers ${az}°, l'horizon doit monter d'au moins un degré (${haut.toFixed(2)}°)`);
    assert.ok(haut < 11, `vers ${az}°, rien ne doit monter à plus de onze degrés (${haut.toFixed(2)}°)`);
    if (az >= 80 && az <= 100) assert.ok(haut < 8, `la table de l'est reste sous huit degrés (${haut.toFixed(2)}°)`);
  }
  assert.ok(R.hauteurPourMaillage(7300, 0) < 60 && R.hauteurPourMaillage(0, -7300) < 60 && R.hauteurPourMaillage(-7300, 0) < 60 && R.hauteurPourMaillage(0, 7300) < 60, "au-delà des anneaux, plus de montagne");
}

/* Chaque pièce est posée sur son bâtiment : par sa porte, elle a la place, la taille et le sens de ce qu'on voit dehors. Ses murs tombent sur ceux de la façade,
   ses fenêtres et ses portes sur les leurs, à leur hauteur ; et la touche qu'on tient en passant la porte mène dedans du même côté que dehors.
   Les façades sont celles que dessinent batiments.js et sherif.js : on les fait tourner sans rien dessiner, en ne gardant que leurs murs percés. */
{
  const vendor = new URL("../public/monde/3d/vendor/three.module.min.js", import.meta.url).href;
  globalThis.__PLAN = P;
  const rien = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : rien), apply: () => rien, construct: () => rien, set: () => true });
  const facades = [];
  Object.assign(globalThis, { __rien: rien, __atelier: (groupe) => new Proxy({}, { get: (t, k) => (k === "volume" ? (o) => facades.push({ id: groupe.name, groupe, ...o }) : rien) }) });
  const sansDessin = (t) => t
    .replace(/^import \* as THREE from .*$/m, `import * as THREE from "${vendor}";`)
    .replace(/^import \* as P from .*$/m, "const P = globalThis.__PLAN;")
    .replace(/^import \{ ORIGINE_SHERIF \} from .*$/m, "const { ORIGINE_SHERIF } = globalThis.__PLAN;")
    .replace(/^import \{ atelier[^}]*\} from .*$/m, "const atelier = globalThis.__atelier, geoPoteauPorche = globalThis.__rien, geoPommeau = globalThis.__rien, geoBarreau = globalThis.__rien, MONDE = globalThis.__rien;")
    .replace(/^import \{ (Fabrique|afficheClouee) \} from .*$/m, "const $1 = globalThis.__rien;")
    .replace(/^import \* as K from .*$/m, "const K = globalThis.__rien;");
  const B = await import(`data:text/javascript,${encodeURIComponent(sansDessin(source("batiments")))}`);
  const S = await import(`data:text/javascript,${encodeURIComponent(sansDessin(source("sherif")))}`);
  B.batiments();
  S.sherif();
  // Dans la ville : le bureau du shérif est tourné dans son groupe (comme pieces.js le fait pour MONDE.facades).
  for (const f of facades) {
    f.groupe.updateWorldMatrix(true, false);
    const m = f.groupe.matrixWorld.elements;
    f.contour = f.contour.map(([x, z]) => [m[0] * x + m[8] * z + m[12], m[2] * x + m[10] * z + m[14]]);
  }
  const src = fs.readFileSync(new URL("../public/monde/3d/interieurs-plan.js", import.meta.url), "utf8").replace(/^import ({[^}]*}) from .*$/m, "const $1 = globalThis.__PLAN;");
  const IP = await import(`data:text/javascript,${encodeURIComponent(src + " /* façades */")}`);
  const auBord = (poly, x, z) => {
    let d = Infinity;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
      d = Math.min(d, Math.hypot(a[0] + ex * k - x, a[1] + ez * k - z));
    });
    return d;
  };
  for (const [id, p] of Object.entries(IP.PIECES)) {
    if (p.surMesure) continue;
    assert.ok(p.batiment?.length, `${id} : la pièce dit quel bâtiment elle est`);
    const e0 = p.entrees[0];
    // La pièce dans la ville, par sa porte (le chemin inverse de versLaPiece).
    const [lnx, lnz] = e0.ln, phi = Math.atan2(e0.nx, e0.nz) - Math.atan2(lnx, lnz), c = Math.cos(phi), s = Math.sin(phi);
    const enVille = ([x, z]) => [e0.x + (x - e0.lx) * c + (z - e0.lz) * s, e0.z - (x - e0.lx) * s + (z - e0.lz) * c];
    const murs = p.contour.map(enVille);
    const vols = facades.filter((f) => p.batiment.includes(f.id));
    // Le corps de chaque bâtiment : son premier volume (à la gare, le hall sans l'aile des marchandises ; au Feed & Seed, sans le grand corps du second plan).
    const corps = p.batiment.map((b) => vols.find((f) => f.id === b));
    assert.ok(corps.every(Boolean), `${id} : son bâtiment a une façade (${p.batiment})`);
    // Ses murs sont ceux du bâtiment : chaque angle de l'un est sur un mur de l'autre (l'aile de la gare touche le hall, sans en être).
    for (const f of corps) for (const [x, z] of f.contour) assert.ok(auBord(murs, x, z) < 0.15, `${id} : l'angle (${x.toFixed(2)}, ${z.toFixed(2)}) du bâtiment est sur un mur de la pièce (à ${auBord(murs, x, z).toFixed(2)} m)`);
    for (const [x, z] of murs) assert.ok(Math.min(...corps.map((f) => auBord(f.contour, x, z))) < 0.15, `${id} : l'angle (${x.toFixed(2)}, ${z.toFixed(2)}) de la pièce est sur un mur du bâtiment`);
    // Chaque porte d'entrée est dans la façade, à sa place dedans comme dehors.
    for (const e of p.entrees) {
      const [x, z] = enVille([e.lx, e.lz]);
      assert.ok(Math.hypot(x - e.x, z - e.z) < 0.15, `${id} : la porte (${e.lx}, ${e.lz}) de la pièce tombe sur celle de dehors`);
      const ouv = vols.flatMap((f) => f.ouvertures.filter((t) => t.type !== "fenetre").map((t) => {
        const a = f.contour[t.i], b = f.contour[(t.i + 1) % f.contour.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return Math.hypot((a[0] + b[0]) / 2 + (t.u * (b[0] - a[0])) / -L - e.x, (a[1] + b[1]) / 2 + (t.u * (b[1] - a[1])) / -L - e.z);
      }));
      assert.ok(Math.min(...ouv) < 0.15, `${id} : la façade a une porte là où l'on entre (à ${Math.min(...ouv).toFixed(2)} m)`);
    }
    // Les fenêtres et les portes fermées de la façade sont toutes dans la pièce, sur le mur qui leur fait face, à la même place.
    const o = IP.ouverturesPiece(p, vols);
    const enBas = [], enHaut = [];
    for (const f of vols) for (const t of f.ouvertures) {
      const a = f.contour[t.i], b = f.contour[(t.i + 1) % f.contour.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const X = (a[0] + b[0]) / 2 - (t.u * (b[0] - a[0])) / L, Z = (a[1] + b[1]) / 2 - (t.u * (b[1] - a[1])) / L;
      if (t.type !== "fenetre" && p.entrees.some((e) => Math.hypot(e.x - X, e.z - Z) < 0.9)) continue;
      if (auBord(murs, X, Z) > 0.6) continue;
      const y1 = t.y1 - o.sol, y0 = t.y0 - o.sol;
      if (p.etage && y0 > p.etage.h - 0.5) enHaut.push({ X, Z, t });
      else if (y1 <= p.h + 0.05) enBas.push({ X, Z, t, y0, y1 });
    }
    for (const q of enBas) {
      const m = o.meubles.find((v) => { const [x, z] = enVille([v.x, v.z]); return Math.hypot(x - q.X, z - q.Z) < 0.1; });
      assert.ok(m, `${id} : la ${q.t.type} de dehors en (${q.X.toFixed(2)}, ${q.Z.toFixed(2)}) est dans la pièce`);
      assert.equal(m.t, q.t.type === "fenetre" ? "fenetre" : "portePleine", `${id} : une ${q.t.type} reste une ${q.t.type}`);
      if (m.t === "fenetre") assert.ok(Math.abs(m.y0 - q.y0) < 0.01 && Math.abs(m.l - q.t.l) < 0.01, `${id} : la fenêtre a la largeur et l'appui de dehors`);
    }
    assert.equal(o.meubles.length, enBas.length, `${id} : pas de fenêtre ni de porte dedans qui ne soit pas dehors`);
    assert.equal(o.fenetres.length + o.portes.length, enHaut.length, `${id} : les fenêtres et les portes de l'étage sont celles de dehors`);
    // Plus aucune fenêtre posée à la main : elles viendraient en plus de celles de la façade.
    assert.ok(!p.meubles.some((m) => m.t === "fenetre") && !p.etage?.fenetres, `${id} : les fenêtres viennent de la façade`);
    // La touche tenue en passant la porte : la direction qu'elle donne dehors est, dans la pièce, celle que donne le lacet ramené par tourDe.
    for (const e of p.entrees) for (const L of [0, 0.43, 2, -2.5]) {
      const tour = IP.tourDe(e), dehors = [Math.sin(L), -Math.cos(L)], dedans = IP.versLaPiece(e, dehors[0], dehors[1], true);
      assert.ok(Math.hypot(dedans[0] - Math.sin(L - tour), dedans[1] + Math.cos(L - tour)) < 1e-6, `${id} : on continue tout droit en entrant (lacet ${L})`);
    }
    // Les meubles sont dans les murs.
    for (const m of p.meubles) {
      if (IP.SANS_OBSTACLE.has(m.t)) continue;
      const em = IP.emprise(m);
      for (const [x, z] of [[em.x1, em.z1], [em.x2, em.z1], [em.x2, em.z2], [em.x1, em.z2]]) assert.ok(F.dedans(p.contour, x, z) || IP.murDe(p.contour, x, z).dist < 0.03, `${id} : ${m.t} (${m.x}, ${m.z}) est dans la pièce`);
    }
  }
}

// La silhouette « ombre chinoise » est à tout joueur (le nôtre et ceux des autres, creerJoueur), pas aux figurants.
{
  const src = source("perso").replace(/\r\n/g, "\n");
  const corps = (nom) => { const i = src.indexOf(`export function ${nom}(`); return src.slice(i, src.indexOf("\n}\n", i)); };
  assert.ok(/export const creerJoueur = \(scene, o\) => creerPerso\(/.test(src), "un autre joueur se fait comme le nôtre (creerJoueur → creerPerso)");
  assert.ok(corps("creerPerso").includes("silhouetteDe(plan, texture)"), "tout joueur a sa silhouette");
  assert.ok(!corps("creerFigurant").includes("silhouetteDe"), "les figurants n'en ont pas");
}

// Les scènes du dehors (scenes.js) : chaque lieu se cadre, le perso reste à l'image où qu'il soit dans sa scène, la caméra n'est dans aucune maison,
// et l'on ne bascule pas d'une scène à l'autre en piétinant à la frontière.
{
  globalThis.__THREE = await import(new URL("../public/monde/3d/vendor/three.module.min.js", import.meta.url));
  globalThis.__P = P;
  globalThis.innerWidth = 1600;
  globalThis.innerHeight = 900;
  const texte = source("scenes").replace(/^import \* as THREE from .*$/m, "const THREE = globalThis.__THREE;").replace(/^import \{(.*)\} from "\.\/plan\.js";$/m, (_, q) => `const {${q}} = globalThis.__P;`);
  const S = await import(`data:text/javascript,${encodeURIComponent(texte)}`);
  for (const [, r] of Object.entries(S.REGLAGES_SCENES)) assert.ok(r.v >= r.min && r.v <= r.max && r.nom, `réglage des scènes hors bornes : ${r.nom}`);
  const V = globalThis.__THREE;
  const dansMaison = (x, z) => P.BATIMENTS.some((b) => F.dedans(b.poly.map(([a, c]) => P.versMonde(a, c)), x, z));
  for (const idProp of Object.keys(S.PROPOSITIONS)) {
    const sc = S.creerScenes({ bascule: () => 0 });
    const camera = new V.PerspectiveCamera(24, 16 / 9, 0.5, 9000);
    const vue = {};
    let t = 0;
    for (const q of sc.SCENES) {
      if ((q.pour && q.pour !== idProp) || q.sauf === idProp) continue;
      const xs = q.zone.map((p) => p[0]), ys = q.zone.map((p) => p[1]);
      let vus = 0;
      for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 14) for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 14) {
        const [wx, wz] = P.versMonde(x, y);
        if (!F.dedans(q.zone.map(([a, c]) => P.versMonde(a, c)), wx, wz) || dansMaison(wx, wz)) continue;
        const corps = { x: wx, z: wz, y: 0 };
        sc.oublier();
        t += 1000;
        sc.placer(camera, corps, vue, 1 / 30, idProp, t);
        if (sc.scene !== q) continue;
        vus += 1;
        const p = new V.Vector3(wx, 0.8, wz).project(camera);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, `${idProp}, ${q.id} : le perso (${x}, ${y}) doit être à l'image (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
        const c = camera.position;
        assert.ok(!P.BATIMENTS.some((b) => c.y < b.h + 1 && F.dedans(b.poly.map(([a, e]) => P.versMonde(a, e)), c.x, c.z)), `${idProp}, ${q.id} : la caméra ne doit pas être dans une maison (perso ${x}, ${y} ; caméra ${(c.x / P.ECHELLE + P.LARGEUR / 2).toFixed(0)}, ${(c.z / P.ECHELLE + P.HAUTEUR / 2).toFixed(0)}, ${c.y.toFixed(1)} m)`);
      }
      assert.ok(vus > 0, `${idProp}, ${q.id} : la scène doit servir quelque part`);
    }
    // À la frontière entre la grande rue et le devant du saloon (x = 340), un pas de part et d'autre ne change pas de scène.
    const corps = { x: P.versMonde(330, 365)[0], z: P.versMonde(330, 365)[1], y: 0 };
    sc.oublier();
    for (let i = 0; i < 90; i += 1) { t += 33; sc.placer(camera, corps, vue, 1 / 30, idProp, t); }
    const avant = sc.scene;
    for (let i = 0; i < 240; i += 1) {
      corps.x = P.versMonde(340 + 5 * Math.sin(i / 12), 365)[0];
      t += 33;
      sc.placer(camera, corps, vue, 1 / 30, idProp, t);
      assert.equal(sc.scene, avant, `${idProp} : on ne doit pas changer de scène en piétinant à la frontière`);
    }
  }
}

// La vue cavalière (cavaliere.js) : ses réglages restent dans leurs bornes, et le plan proche se pose loin devant l'objectif sans jamais
// passer le perso. À 270 m, avec le plan proche à 50 cm, la profondeur n'avait plus que quelques millimètres de finesse : les lettres des
// enseignes (peintes 6 mm devant leur planche) se battaient avec elle.
{
  const vendor = new URL("../public/monde/3d/vendor/three.module.min.js", import.meta.url).href;
  const THREE = await import(vendor);
  const texte = source("cavaliere").replace(/^import \* as THREE from .*$/m, `import * as THREE from "${vendor}";`).replace(/^import \{ plansDe \} from .*$/m, "const plansDe = () => [];");
  const C = await import(`data:text/javascript,${encodeURIComponent(texte)}`);
  for (const [cle, r] of Object.entries(C.REGLAGES_CAVALIERE)) {
    if (r.choix) { const connues = cle === "transition" ? C.TRANSITIONS_CAVALIERE : C.SOLUTIONS_CAVALIERE; assert.ok(r.choix.includes(r.v) && r.choix.every((id) => connues[id]), `${cle} : une solution connue`); continue; }
    assert.ok(r.nom && r.v >= r.min && r.v <= r.max && r.pas > 0, `le réglage ${cle} doit être dans ses bornes`);
  }
  const cam = new THREE.PerspectiveCamera(6.5, 16 / 9, 0.5, 9000);
  const t = Math.tan((6.5 * Math.PI) / 360), tg = 0.5, D = 270, horiz = Math.cos(tg) * D, haut = Math.sin(tg) * D + 0.35;
  const b = 0, horizon = -0.12 + Math.tan(Math.atan2(haut, horiz) - b) / t;
  cam.userData = { basAngle: b + Math.atan((horizon + 1) * t), bascule: b };
  C.serrerProfondeur(cam, haut, horiz);
  assert.ok(cam.near > 60 && cam.near < horiz * 0.8, `le plan proche de la cavalière (${cam.near.toFixed(1)} m) doit être loin devant l'objectif, et avant le perso (${horiz.toFixed(0)} m)`);
  // Ce qui est à hautMax au-dessus du perso, au bas de l'image, reste devant le plan proche.
  const zHaut = (haut - C.REGLAGES_CAVALIERE.hautMax.v) / Math.tan(cam.userData.basAngle);
  assert.ok(cam.near < zHaut, "un relief de hautMax au bas de l'image ne doit pas être coupé");
}

/* Les scènes de la ville (directeur.js) : leurs réglages ont tous un nom, une valeur dans leurs bornes et un pas (les curseurs viendront) ;
   ce que leurs acteurs ont en main est dessiné par tenues.js ; ceux qu'elles appellent existent en ville, et le dosage tient compte de l'heure. */
{
  const T = await import(`data:text/javascript,${encodeURIComponent(source("tenues") + "\n// objets")}`);
  const texte = source("directeur").replace(/\r\n/g, "\n");
  const bloc = texte.match(/export const REGLAGES_VIE = (\{[\s\S]*?\n\});/);
  assert.ok(bloc, "directeur.js exporte REGLAGES_VIE");
  const R = Function(`return ${bloc[1]}`)();
  for (const [k, r] of Object.entries(R)) assert.ok(r.nom && r.v >= r.min && r.v <= r.max && r.pas > 0, `REGLAGES_VIE.${k} : nom, valeur dans ses bornes, pas`);
  assert.ok(R.nuit.v < R.jour.v, "la nuit, moins de scènes en même temps que le jour");
  for (const [, o] of texte.matchAll(/objet: "([a-zA-Z]+)"/g)) assert.ok(T.OBJETS[o], `l'objet « ${o} » est dessiné (tenues.js)`);
  const gens = source("gens");
  for (const [, n] of texte.matchAll(/libre\("([^"]+)"/g)) assert.ok(gens.includes(`{ nom: "${n}"`), `« ${n} » vit à Armadillo (gens.js)`);
}

// Les routes : un embranchement touche la route qu'il quitte ; aucun poteau indicateur n'est sur la terre battue ; le bord du pays ralentit avant d'arrêter.
{
  const RL = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  const versLigne = (pts, x, z) => Math.min(...pts.slice(1).map((b, i) => {
    const a = pts[i], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
  }));
  const R2 = RL.LIGNES.ROUTES;
  R2.forEach((ro, i) => {
    if (ro.de !== undefined) assert.ok(versLigne(R2[ro.de].p, ...ro.p[0]) < 0.3, `la route ${i} part bien de la route ${ro.de}`);
    if (ro.vers !== undefined) assert.ok(versLigne(R2[ro.vers].p, ...ro.p.at(-1)) < 0.3, `la route ${i} arrive bien sur la route ${ro.vers}`);
  });
  const sols = P.solides().filter((s) => s.nom === "poteau indicateur");
  for (const s of sols) {
    const [x, z] = [s.poly.reduce((a, p) => a + p[0], 0) / s.poly.length, s.poly.reduce((a, p) => a + p[1], 0) / s.poly.length];
    for (const ro of R2) assert.ok(versLigne(ro.p, x, z) > ro.l * 0.5 + 0.5, `un poteau indicateur (${x.toFixed(0)}, ${z.toFixed(0)}) est sur une route`);
  }
  // On marche jusqu'à MacFarlane's Ranch ; plus loin, le pas ralentit et l'on s'arrête avant la clôture du bout des terres, sans à-coup.
  assert.ok(P.LIMITES.maxX > RL.LIEUX.ranch.x + 60, "MacFarlane's Ranch est dans la balade");
  const c = F.creerCorps(P.LIMITES.maxX - 80, -150);
  const lim = { ...P.LIMITES, ligne: null };
  const vitesses = [];
  for (let t = 0; t < 30; t += 1 / 60) { const x0 = c.x; F.pas(c, { x: 1, z: 0 }, [], 1 / 60, lim); vitesses.push((c.x - x0) * 60); }
  assert.ok(c.x <= P.LIMITES.maxX && c.x > P.LIMITES.maxX - 3, `on s'arrête au bord (x = ${c.x.toFixed(2)})`);
  for (let i = 1; i < vitesses.length; i += 1) assert.ok(vitesses[i] <= vitesses[i - 1] + 0.2 || vitesses[i - 1] < 4, "pas de coup d'arrêt contre le bord");
}

/* Le calage de la carte de RDR2 (docs/images/references/62) sur notre monde (relief.js, CALAGE) : 1,17 m par pixel, le nord en haut (pas de
   rotation), la voie à la gare (724, 1008 px) tombe sur la nôtre. Des points relevés sur les traits de la carte (au milieu du trait sombre), passés
   en mètres, tombent sur nos routes et sur notre voie au sud, à quelques mètres près (les routes ondulent encore un peu ; la route de Mercer de la
   carte, qui longe la voie, s'en tient à quinze mètres). */
{
  const RL = await import(`data:text/javascript,${encodeURIComponent(source("relief"))}`);
  const K = RL.CALAGE;
  assert.equal(K.mParPixel, 1.17, "l'échelle du calage : 1,17 m par pixel de la carte");
  assert.equal(K.rotation, 0, "la carte a le nord en haut, comme notre monde");
  const versLigne = (pts, x, z) => Math.min(...pts.slice(1).map((b, i) => {
    const a = pts[i], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
  }));
  const V = RL.LIGNES.VOIE, RO = RL.LIGNES.ROUTES;
  assert.ok(versLigne(V, ...RL.depuisLaCarte([724, 1008])) < 1, "la voie de la carte, à la gare, tombe sur la nôtre");
  // [x, y] en pixels de la carte, la route (son numéro, ou -1 pour la voie), l'écart permis en mètres.
  const points = [
    [[941, 1002], 0, 4], [[1044, 1033], 0, 4], [[1134, 1038], 0, 4], [[1362, 1113], 0, 4], [[1364, 1157], 0, 6],
    [[962, 922], 1, 5], [[965, 799], 1, 6], [[1009, 747], 1, 8], [[1169, 718], 1, 4], [[1261, 778], 1, 5],
    [[1039, 633], 9, 3], [[1015, 683], 11, 3], [[1085, 1104], 2, 5], [[899, 1135], 8, 3], [[823, 1075], 12, 5],
    [[730, 1100], 3, 3], [[717, 1083], 7, 3], [[323, 1082], 7, 4], [[636, 1182], 14, 3], [[298, 1487], 4, 3],
    [[740, 1522], 13, 3], [[888, 1539], 13, 4], [[646, 848], 5, 4], [[513, 700], 5, 3], [[673, 676], 16, 3], [[287, 709], 17, 3],
    [[468, 1309], 15, 9], [[655, 1221], -1, 6], [[456, 1332], -1, 6], [[308, 1469], -1, 6],
  ];
  for (const [px, i, e] of points) {
    const [x, z] = RL.depuisLaCarte(px), d = versLigne(i < 0 ? V : RO[i].p, x, z);
    assert.ok(d < e, `le point (${px}) de la carte tombe à ${d.toFixed(1)} m de ${i < 0 ? "la voie" : `la route ${i}`} (au plus ${e} m)`);
  }
}

/* Les réglages fins (curseurs.js). Chaque REGLAGES_* a un nom, des bornes, un pas, et son défaut dans ses bornes, sur la grille du pas (sans quoi le
   curseur ne pourrait pas y revenir) ; le panneau les trouve tous (chaque module qui en exporte est dans MODULES) ; copier puis coller redonne les
   mêmes valeurs ; chaque préréglage nommé ne parle que de réglages qui existent, dans leurs bornes. */
{
  const dossier = new URL("../public/monde/3d/", import.meta.url);
  const tous = new Map(), parModule = new Map();
  for (const f of fs.readdirSync(dossier).filter((f) => f.endsWith(".js"))) {
    const texte = fs.readFileSync(new URL(f, dossier), "utf8");
    for (const [, exporte, id, bloc] of texte.matchAll(/^(export )?const (REGLAGES_\w+) = (\{[\s\S]*?\r?\n\});/gm)) {
      const R = new Function(`return (${bloc});`)();
      tous.set(id, R);
      if (exporte) (parModule.get(f.replace(/\.js$/, "")) ?? parModule.set(f.replace(/\.js$/, ""), {}).get(f.replace(/\.js$/, "")))[id] = R;
      for (const [k, r] of Object.entries(R)) {
        assert.ok(typeof r.nom === "string" && r.nom.length > 3, `${id}.${k} : un nom`);
        if (r.choix) { assert.ok(r.choix.includes(r.v), `${id}.${k} : le défaut est l'un des choix`); continue; }
        assert.ok(r.min < r.max && r.pas > 0, `${id}.${k} : des bornes et un pas`);
        assert.ok(r.v >= r.min && r.v <= r.max, `${id}.${k} : le défaut ${r.v} est dans ses bornes [${r.min}, ${r.max}]`);
        const g = (r.v - r.min) / r.pas;
        assert.ok(Math.abs(g - Math.round(g)) < 1e-6, `${id}.${k} : le défaut ${r.v} est sur la grille du pas (${r.pas} depuis ${r.min})`);
      }
    }
  }
  for (const id of ["REGLAGES_SCENES", "REGLAGES_CAVALIERE", "REGLAGES_ENTREE", "REGLAGES_PORTES", "REGLAGES_VIE", "REGLAGES_ROUTES", "REGLAGES_HORIZON", "REGLAGES_RENDU", "REGLAGES_DECOR", "REGLAGES_EFFACEMENT", "REGLAGES_METEO", "REGLAGES_VUE"]) assert.ok(tous.has(id), `${id} existe`);
  const C = await import(`data:text/javascript,${encodeURIComponent(source("curseurs"))}`);
  for (const m of parModule.keys()) assert.ok(C.MODULES.includes(m), `${m}.js exporte des réglages : il doit être dans MODULES (curseurs.js)`);
  for (const m of C.MODULES) assert.ok(parModule.has(m), `${m}.js, dans MODULES, exporte des réglages`);
  const groupes = C.collecter([...parModule, ["main", { REGLAGES_VUE: tous.get("REGLAGES_VUE") }]]);
  assert.deepEqual(groupes.map((g) => g.id).sort(), [...tous.keys()].sort(), "le panneau trouve tous les groupes");
  assert.ok(groupes.every((g) => C.TITRES[g.id]), "chaque groupe a son titre");
  assert.ok(!groupes.find((g) => g.id === "REGLAGES_SCENES").cles.includes("transition"), "la transition reste au panneau R");
  const defauts = C.instantane(groupes);
  for (const [id, p] of Object.entries(C.PRESETS)) {
    for (const [gid, vg] of Object.entries(p.v)) for (const [k, v] of Object.entries(vg)) {
      const r = tous.get(gid)?.[k];
      assert.ok(r && v >= r.min && v <= r.max, `le préréglage ${id} : ${gid}.${k} = ${v} existe et tient dans ses bornes`);
    }
    C.remettre(groupes, defauts);
    C.appliquer(groupes, p.v);
    assert.equal(C.presetDe(groupes, defauts, C.instantane(groupes)), id, `le préréglage ${id} se reconnaît`);
  }
  // Copier puis coller : on part du préréglage Cinéma et de quelques curseurs à la main.
  C.remettre(groupes, defauts);
  C.appliquer(groupes, C.PRESETS.cinema.v);
  C.appliquer(groupes, { REGLAGES_DECOR: { focale: 30 }, REGLAGES_EFFACEMENT: { base: 1.1 }, REGLAGES_ROUTES: { telegraphe: 0 }, REGLAGES_CAVALIERE: { solution: "piece" } });
  const avantCopie = C.instantane(groupes);
  const texte = C.texteDe(C.ecarts(groupes, defauts), { camera: "scenes" });
  assert.ok(!texte.includes("REGLAGES_VIE"), "on ne copie que ce qui a changé");
  C.remettre(groupes, defauts);
  assert.deepEqual(C.ecarts(groupes, defauts), {}, "tout remis");
  const n = C.appliquer(groupes, C.lireTexte(`Voici mes réglages :\n${texte}\nMerci !`));
  assert.ok(n > 5, "le texte collé, même dans un message, s'applique");
  assert.deepEqual(C.instantane(groupes), avantCopie, "copier puis coller redonne les mêmes valeurs");
  // Ce qui n'a pas de sens est ignoré ou borné.
  C.appliquer(groupes, { REGLAGES_RENDU: { brume: 99, ao: "x" }, REGLAGES_INCONNU: { a: 1 } });
  assert.equal(tous.get("REGLAGES_RENDU").brume.v, tous.get("REGLAGES_RENDU").brume.max, "une valeur hors bornes est ramenée au bord");
  assert.equal(C.lireTexte("rien"), null);
  C.remettre(groupes, defauts);
  assert.ok(C.auChargement(tous.get("REGLAGES_ROUTES").telegraphe) && !C.auChargement(tous.get("REGLAGES_ROUTES").usure), "les réglages des routes qui posent des objets ne valent qu'au chargement");
}

// Les prismes rangés par cases (physique.js, prepare) : les mêmes réponses, au bit près, que la liste lue en entier ; et ceux qu'on ajoute ensuite,
// qui bougent, sont toujours lus.
{
  const entiere = (l) => { const c = [...l]; c.relief = l.relief; return c; };
  assert.ok(solides.grille, "prepare range les prismes par cases");
  const tous = entiere(solides);
  let graine = 7;
  const h = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const [cx, cz] = P.versMonde(P.DEPART.x, P.DEPART.y);
  for (let k = 0; k < 4000; k += 1) {
    const x = cx + (h() - 0.5) * 400, z = cz + (h() - 0.5) * 300, y = h() * 12 - 1, r = h() * 0.6;
    assert.equal(F.solSous(solides, x, z, y, r), F.solSous(tous, x, z, y, r), `le sol en (${x}, ${z}, ${y})`);
  }
  // On marche partout, de travers, en sautant : les deux corps restent l'un sur l'autre.
  for (let k = 0; k < 40; k += 1) {
    const [x0, z0] = [cx + (h() - 0.5) * 300, cz + (h() - 0.5) * 200];
    const a = F.creerCorps(x0, z0), b = F.creerCorps(x0, z0);
    a.y = b.y = F.solSous(solides, x0, z0, 50);
    for (let t = 0; t < 120; t += 1) {
      const envie = { x: Math.cos(k + t * 0.05), z: Math.sin(k * 1.7 + t * 0.03), saut: t % 40 === 0, course: k % 2 === 0 };
      F.pas(a, envie, solides, 1 / 60);
      F.pas(b, envie, tous, 1 / 60);
    }
    assert.deepEqual([a.x, a.y, a.z, a.vx, a.vy, a.vz], [b.x, b.y, b.z, b.vx, b.vy, b.vz], `la marche n° ${k}`);
  }
  // Un prisme ajouté après prepare (un passant, une voiture) arrête toujours, même s'il bouge.
  const mobile = { poly: [[cx - 1, cz - 1], [cx + 1, cz - 1], [cx + 1, cz + 1], [cx - 1, cz + 1]], y0: 0, y1: 3, minX: cx - 1, maxX: cx + 1, minZ: cz - 1, maxZ: cz + 1 };
  const avec = F.prepare(P.solides());
  avec.push(mobile);
  assert.equal(F.solSous(avec, cx, cz, 5), 3, "le prisme ajouté porte");
  Object.assign(mobile, { poly: mobile.poly.map(([x, z]) => [x + 50, z]), minX: cx + 49, maxX: cx + 51 });
  assert.equal(F.solSous(avec, cx + 50, cz, 5), 3, "il porte encore, ailleurs");
}

// Les cartes d'ombre : ce qui a des instances ou un squelette prend sa jumelle de profondeur, une par sorte (three.js ne change plus de programme
// d'un objet à l'autre). Ce dont la matière découpe sa transparence garde la copie que fait three.js ; une matière donnée à la main reste la sienne.
{
  const vendor = new URL("../public/monde/3d/vendor/three.module.min.js", import.meta.url).href;
  const THREE = await import(vendor);
  const avecThree = (t) => t.replace(/^import \* as THREE from .*$/m, `import * as THREE from "${vendor}";`);
  const G = `data:text/javascript,${encodeURIComponent(avecThree(source("ombres-groupees")))}`;
  const O = await import(`data:text/javascript,${encodeURIComponent(avecThree(source("ombres")).replace("./ombres-groupees.js", G))}`);
  const geo = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial();
  const a = new THREE.InstancedMesh(geo, mat, 4), b = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 9);
  assert.ok(a.customDepthMaterial?.isMeshDepthMaterial, "une plante (des instances) a sa jumelle de profondeur");
  assert.equal(a.customDepthMaterial.depthPacking, THREE.RGBADepthPacking, "la jumelle écrit la profondeur comme la matière commune");
  assert.equal(a.customDepthMaterial, b.customDepthMaterial, "une seule jumelle pour toutes les instances de la même sorte");
  b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(27), 3);
  assert.notEqual(a.customDepthMaterial, b.customDepthMaterial, "des instances colorées ont un autre programme : une autre jumelle");
  const s = new THREE.SkinnedMesh(geo, mat);
  assert.ok(s.customDepthMaterial && s.customDepthMaterial !== a.customDepthMaterial, "un cheval (un squelette) a la sienne");
  assert.equal(new THREE.Mesh(geo, mat).customDepthMaterial, undefined, "un objet simple garde la matière commune de three.js");
  const decoupe = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.Texture(), alphaTest: 0.5 }), 2);
  assert.equal(decoupe.customDepthMaterial, undefined, "une matière qui découpe sa transparence garde la copie de three.js");
  const propre = new THREE.MeshDepthMaterial();
  a.customDepthMaterial = propre;
  assert.equal(a.customDepthMaterial, propre, "une matière de profondeur donnée à la main reste la sienne");
  assert.equal(O.jumelleProfondeur(b), b.customDepthMaterial);
}

// Le sol se peint après l'opaque ordinaire et avant l'eau (renderOrder 1), en profondeur stricte : sous ce qui le recouvre, son shader ne tourne plus,
// et là où un objet le touche à la même profondeur, c'est l'objet qui reste (terrain.js, ORDRE_SOL).
{
  const T = source("terrain");
  const ordre = +T.match(/export const ORDRE_SOL = ([\d.]+);/)[1];
  assert.ok(ordre > 0 && ordre < 1, "le sol entre l'opaque (0) et l'eau (1)");
  assert.match(T, /mat\.depthFunc = THREE\.LessDepth;/, "le sol en profondeur stricte");
  assert.equal((T.match(/renderOrder = ORDRE_SOL;/g) || []).length, 2, "la grille, les anneaux et le terrain fin ont tous le rang du sol");
  assert.match(source("eau"), /renderOrder = 1;/, "l'eau reste après le sol");
}
// Ce qui est caché ne se dessine pas (occultation.js) : la caméra ne peut bouger, avant qu'on redessine, que bien moins que la marge des boîtes essayées ;
// rendu.js donne la caméra de l'image aux crochets des matières.
{
  const O = source("occultation");
  const lire = (nom) => +O.match(new RegExp(`\\b${nom} = ([\\d.]+)`))[1];
  assert.ok(lire("PAS_MAX") * 10 <= lire("MARGE"), "la caméra bouge bien moins que la marge en mètres");
  assert.ok(lire("ANGLE_MAX") * 3 <= lire("MARGE_ANGLE"), "et bien moins que la marge en angle");
  assert.match(source("rendu"), /h\.avant\(scene, pvSans, [^)]*\), camera\)/, "les crochets des matières reçoivent la caméra");
  // La cabane du chemin de Coot's est fondue, telle quelle.
  assert.match(source("environs"), /K\.fusionnerTelQuel\(cabane\(\)\)/, "la cabane est fondue");
}
/* Le piano du saloon (pianistes.js). Les partitions : chaque air tombe juste sur ses mesures, et chaque note longue posée sur un temps est dans l'accord,
   ou de passage (par degrés conjoints, des deux côtés) ; ce qui est joué reste sur le clavier. Les pianistes : qui joue quand, la musique qui s'arrête quand
   personne n'est au piano, l'habituel chassé qui reste parti, le professeur seul la nuit. L'écoute : pleine dans la salle, étouffée aux battants, rien dans la rue. */
{
  const Pi = await import(`data:text/javascript,${encodeURIComponent(source("pianistes"))}`);
  for (const [id, air] of Object.entries(Pi.AIRS)) {
    const M = Pi.mesures(air);
    assert.ok(Math.abs(air.melodie.reduce((s, [, d]) => s + d, 0) - M.length * air.temps) < 1e-9, `${air.nom} : la mélodie remplit ses ${M.length} mesures`);
    let pos = 0;
    const notes = air.melodie.map(([m, d]) => { const n = { m, d, pos }; pos += d; return n; }).filter((n) => n.m);
    notes.forEach((n, i) => {
      const a = Pi.accordA(air, M, n.pos);
      if (!a || n.d < 1 || Math.abs(n.pos - Math.round(n.pos)) > 1e-9 || a.pcs.includes(n.m % 12)) return;
      const pas = (x, y) => x && y && x.m !== y.m && Math.abs(x.m - y.m) <= 2;
      assert.ok(pas(notes[i - 1], n) && pas(n, notes[i + 1]), `${air.nom}, mesure ${Math.floor(n.pos / air.temps) + 1} : une note longue hors de l'accord ${a.nom}, et pas de passage`);
    });
    for (const style of ["fin", "lourd", "joueur"]) {
      const p = Pi.interpreter(id, style), n = p.n;
      assert.ok(n.length > 0 && n.length % 5 === 0 && p.l > 0, `${air.nom} (${style}) : une partition`);
      for (let i = 0; i < n.length; i += 5) {
        assert.ok(n[i] >= 0 && n[i] < p.l + 0.05 && (i === 0 || n[i] >= n[i - 5]), `${air.nom} (${style}) : les notes dans l'ordre, dans l'air`);
        assert.ok(n[i + 1] >= 24 && n[i + 1] <= 100 && n[i + 2] > 0 && n[i + 3] > 0 && n[i + 3] <= 1, `${air.nom} (${style}) : une note jouable`);
      }
    }
  }
  // L'habituel tape : à air égal, ses notes sont bien plus fortes que celles du professeur.
  const energie = (p) => { let s = 0; for (let i = 3; i < p.n.length; i += 5) s += p.n[i] ** 3; return s / p.l; };
  assert.ok(energie(Pi.interpreter("susanna", "lourd")) > 2 * energie(Pi.interpreter("susanna", "fin")), "l'habituel joue bien plus fort");

  // Les pianistes, minute après minute (le hasard fixé au milieu : les durées sont celles des réglages).
  const Pn = Pi.PIANO, R = Pi.REGLAGES_PIANO;
  const remettre = (heure) => { Object.assign(Pn, { pret: false, etat: "vide", qui: null, part: null, vient: null, jeu: [], chasseJusqua: 0, joueurAssis: false, dernier: null, hasard: () => 0.5 }); Pi.majPiano(0, 0, heure); };
  let ms = 0;
  const avancer = (s, heure, voir = () => {}) => { for (let t = 0; t < s; t += 0.5) { ms += 500; Pi.majPiano(0.5, ms, heure); voir(); } };
  const muet = () => { if (Pn.etat !== "joue") assert.equal(Pn.jeu.length, 0, `personne au piano (${Pn.etat}) : pas de musique`); };
  remettre(14);
  assert.equal(Pn.qui, "habituel", "l'après-midi, l'habituel joue");
  assert.ok(Number.isFinite(Pn.jeu[0].p.l) && Pn.jeu[0].fin === Infinity, "il joue son air en boucle");
  // Quatre demandes : il s'en va ; le piano se tait ; c'est le professeur qui vient, et l'habituel ne revient pas avant son heure.
  assert.equal(Pi.demanderAir(ms).reponse, "reprend");
  Pi.demanderAir(ms); Pi.demanderAir(ms);
  const chasse = Pi.demanderAir(ms);
  assert.equal(chasse.reponse, "chasse", "à la quatrième demande, il s'en va");
  assert.equal(Pi.messagePiano().qui, 0, "le son sait que personne ne joue");
  const parti = ms;
  let silence = 0, revenu = null, vu = new Set();
  avancer(R.chasse.v * 60 * 3, 14, () => { muet(); if (!Pn.qui) silence += 0.5; else vu.add(Pn.qui); if (Pn.qui === "habituel" && revenu === null) revenu = ms; });
  assert.ok(silence >= R.silence.v * 0.5, `le piano reste muet un vrai moment (${silence} s)`);
  assert.ok(vu.has("second"), "le professeur prend la suite");
  assert.ok(revenu !== null && revenu - parti >= R.chasse.v * 60000 * (1 - R.ecart.v), `l'habituel revient, mais pas avant son heure (${((revenu - parti) / 60000).toFixed(1)} min)`);
  // Le perso au tabouret : la musique reprend avec lui ; il se lève, elle s'arrête.
  remettre(14);
  Pi.demanderAir(ms); Pi.demanderAir(ms); Pi.demanderAir(ms); Pi.demanderAir(ms);
  Pi.joueurAuPiano(true, ms);
  assert.equal(Pn.qui, "joueur");
  assert.ok(Pn.jeu.length === 1, "le perso joue");
  avancer(300, 14);
  assert.equal(Pn.qui, "joueur", "tant qu'il est au piano, personne ne vient le déloger");
  Pi.joueurAuPiano(false, ms);
  assert.equal(Pn.jeu.length, 0, "il se lève : la musique s'arrête");
  // La nuit, le professeur seul, ses airs lents.
  remettre(3);
  vu = new Set();
  avancer(3600, 3, () => { muet(); if (Pn.qui) vu.add(Pn.qui); if (Pn.qui === "second") assert.ok(Pi.REPERTOIRE.nuit.includes(Pn.jeu[0]?.p.air), "la nuit, ses airs lents"); });
  assert.deepEqual([...vu], ["second"], "la nuit, seul le professeur joue");
  // Les mains frappent les notes : à l'instant d'une note, la main est sur la touche.
  remettre(20);
  const j = Pn.jeu[0], g = Pi.gestesDe(j.p), t = g[1].t[5];
  const geste = Pi.gesteAuPiano("second", j.at + t * 1000);
  assert.ok(geste.mains[1].haut < 0.05 && geste.mains[1].coup > 0.4, "à l'instant d'une note, la main droite frappe");

  // L'écoute, d'après la place du perso (repère du saloon).
  const geo = { murs: P.SALOON.m.murs, battants: P.SALOON.m.portes.battants, piano: [-4.4, -7.45] };
  const b = geo.battants, dehors = (d) => [b.x - Math.SQRT1_2 * d, b.z + Math.SQRT1_2 * d];
  assert.equal(Pi.ecoute(geo, -4.4, -6.5, { dedans: true }).k, 1, "près du piano : plein");
  assert.ok(Pi.ecoute(geo, 0, 0, { dedans: true }).k > 0.9, "dans la salle : plein");
  const seuil = Pi.ecoute(geo, ...dehors(0.6));
  assert.ok(seuil.k > 0.4 && seuil.k < 0.7 && seuil.f <= R.etouffe.v * 1.3, "devant les battants : étouffé");
  assert.ok(Pi.ecoute(geo, ...dehors(3)).k < seuil.k * 0.7, "sur le porche : plus loin, moins fort");
  assert.equal(Pi.ecoute(geo, ...dehors(R.porte.v + 0.5)).k, 0, "quelques mètres plus loin : plus rien");
  const [rx, rz] = P.versMonde(P.DEPART.x, P.DEPART.y);
  assert.equal(Pi.ecoute(geo, rx - P.ORIGINE_SALOON.x, rz - P.ORIGINE_SALOON.z).k, 0, "rien depuis la grande rue");
}
console.log("Armadillo 3D : plan, marche, murs, marches et sauts sont bons.");
