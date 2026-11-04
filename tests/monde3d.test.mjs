import assert from "node:assert/strict";
import fs from "node:fs";

// Le code de la page est en modules de navigateur : on les charge tels quels.
const charge = (nom) => import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL(`../public/monde/3d/${nom}.js`, import.meta.url), "utf8").replace(/^import .*$/gm, ""))}`);
const P = await charge("plan");
const F = await charge("physique");
const solides = F.prepare(P.solides());

const marche = (corps, x, z, secondes, saut = false) => {
  for (let t = 0; t < secondes; t += 1 / 60) F.pas(corps, { x, z, saut }, solides, 1 / 60);
};
const depuis = (x, y) => F.creerCorps(...P.versMonde(x, y));
const enPlan = (c) => [c.x / P.ECHELLE + P.LARGEUR / 2, c.z / P.ECHELLE + P.HAUTEUR / 2];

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
  const c = depuis(350, 345);
  marche(c, 0, -1, 6);
  const [, y] = enPlan(c);
  assert.ok(y > 282, `on ne doit pas entrer dans le saloon (y = ${y})`);
  assert.ok(c.y > 0.3, "le porche du saloon doit porter le perso une fois les marches montées");
  const avant = c.x;
  marche(c, 0.7, -0.7, 1);
  assert.ok(c.x > avant + 1, "un mur abordé en biais laisse glisser");
}

// Une marche se monte en marchant ; un porche haut sans marches demande de sauter.
{
  const parLesMarches = depuis(341, 335);
  marche(parLesMarches, 0, -1, 3);
  assert.ok(Math.abs(parLesMarches.y - 0.44) < 0.01, `les marches mènent au porche (y = ${parLesMarches.y})`);
  const sansMarches = depuis(380, 335);
  marche(sansMarches, 0, -1, 3);
  assert.equal(sansMarches.y, 0, "sans marches, le porche arrête");
  const auSaut = depuis(380, 335);
  marche(auSaut, 0, -1, 0.5);
  marche(auSaut, 0, -1, 1, true);
  assert.ok(Math.abs(auSaut.y - 0.44) < 0.01, "un saut monte sur le porche");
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
  const devant = depuis(215, 478);
  marche(devant, -1, 0, 4);
  assert.ok(Math.abs(devant.y - 0.6) < 0.01, `ses marches, côté est, mènent au porche (y = ${devant.y})`);
}

// L'escalier du saloon monte du sol au balcon, et le balcon se parcourt jusqu'au bout, sans en tomber.
{
  const c = depuis(256, 134);
  marche(c, 0, 1, 6);
  assert.ok(Math.abs(c.y - P.SALOON.hBalcon) < 0.01, `l'escalier mène au balcon (y = ${c.y})`);
  marche(c, 0.7, 0.7, 6);
  marche(c, 1, 0, 6);
  assert.ok(Math.abs(c.y - P.SALOON.hBalcon) < 0.01, `on reste sur le balcon (y = ${c.y})`);
  assert.ok(enPlan(c)[0] > 400, "on longe le balcon jusqu'au bout est");
  marche(c, 0, 1, 2);
  assert.ok(enPlan(c)[1] < 315, "le garde-corps retient");
}

// Le saloon fait l'angle : son entrée est sur le pan coupé, tournée vers le carrefour, et ses marches y mènent.
{
  const pan = P.SALOON.murs[P.SALOON.face], suite = P.SALOON.murs[(P.SALOON.face + 1) % P.SALOON.murs.length];
  const dx = suite[1] - pan[1], dy = -(suite[0] - pan[0]);
  assert.ok(dx < 0 && dy > 0, "le pan coupé regarde vers le sud-ouest, côté carrefour");
  const c = depuis(P.SALOON.entree.x - 49, P.SALOON.entree.y + 50);
  const [ex, ez] = P.versMonde(P.SALOON.entree.x, P.SALOON.entree.y);
  const n = Math.hypot(ex - c.x, ez - c.z);
  marche(c, (ex - c.x) / n, (ez - c.z) / n, 6);
  assert.ok(Math.abs(c.y - 0.44) < 0.01, `depuis le carrefour, on monte droit sur le porche (y = ${c.y})`);
  const [x, y] = enPlan(c);
  assert.ok(Math.hypot(x - P.SALOON.entree.x, y - P.SALOON.entree.y) < 8, `et on arrive aux battants (${x}, ${y})`);
}

// Les marches du bout est mènent au porche, et les portes de derrière ont les leurs.
{
  const est = depuis(440, 290);
  marche(est, -1, 0, 3);
  assert.ok(Math.abs(est.y - 0.44) < 0.01, `les marches du bout est mènent au porche (y = ${est.y})`);
  const arriere = depuis(288, 110);
  marche(arriere, 0, 1, 3);
  assert.ok(Math.abs(arriere.y - 0.3) < 0.01, `on monte jusqu'à la porte de derrière (y = ${arriere.y})`);
  assert.ok(enPlan(arriere)[1] < 131, "et le mur arrête");
}

// Personne ne sort du plan, tant que les sorties de la ville n'existent pas.
{
  const [minX, minZ] = P.versMonde(0, 0), [maxX, maxZ] = P.versMonde(P.LARGEUR, P.HAUTEUR);
  const limites = { minX, minZ, maxX, maxZ };
  const c = depuis(1070, 100);
  for (let t = 0; t < 3; t += 1 / 60) F.pas(c, { x: 1, z: 0, saut: false }, solides, 1 / 60, limites);
  assert.ok(c.x <= maxX, "la limite du plan arrête");
}

console.log("Armadillo 3D : plan, marche, murs, marches et sauts sont bons.");
