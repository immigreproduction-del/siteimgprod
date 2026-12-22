// Le climat du Kafmonde : le même chez tous, continu, et crédible selon la région et la saison.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const code = fs.readFileSync(new URL("../public/monde/climat.js", import.meta.url), "utf8");
function monde(season = "normal") {
  const env = vm.createContext({ URLSearchParams });
  env.window = env;
  env.WorldFete = { season: () => season };
  vm.runInContext(code, env);
  return env.WorldClimat;
}
const C = monde(), autre = monde(), noel = monde("noel");
const plain = (value) => JSON.parse(JSON.stringify(value));
const HIVER = Date.UTC(2026, 11, 22, 12) / 1000, ETE = Date.UTC(2027, 6, 10, 12) / 1000;
const LIEUX = Object.keys(C.LIEUX);

// Deux joueurs voient la même chose, quel que soit l'ordre dans lequel ils la demandent.
autre.a("plage", HIVER + 90000);
for (let i = 0; i < 60; i += 1) {
  const id = LIEUX[i % LIEUX.length], t = HIVER + i * 777;
  assert.deepEqual(plain(C.a(id, t)), plain(autre.a(id, t)));
  assert.deepEqual(plain(C.sol(id, t)), plain(autre.sol(id, t)));
}

// Rien ne saute : d'une seconde à l'autre, chaque réglage bouge à peine, et tout reste entre 0 et 1.
for (const depart of [HIVER, ETE]) for (const id of ["kafville", "sommet", "erg"]) {
  let avant = null;
  for (let t = depart; t < depart + 9000; t += 1) {
    const m = C.a(id, t);
    for (const [cle, v] of Object.entries(m.p)) {
      assert.ok(v >= 0 && v <= 1, `${cle} = ${v}`);
      if (avant) assert.ok(Math.abs(v - avant.p[cle]) < 0.03, `${id} : ${cle} saute à ${t}`);
    }
    if (avant) assert.ok(Math.abs(m.temperature - avant.temperature) < 0.2);
    avant = m;
  }
}

// Sur un mois : la variété, et rien d'absurde.
function mois(climat, id, depart) {
  const vus = {};
  for (let t = depart; t < depart + 30 * 86400; t += 600) { const k = climat.a(id, t).id; vus[k] = (vus[k] || 0) + 1; }
  return vus;
}
const villeEte = mois(C, "kafville", ETE), villeNoel = mois(noel, "kafville", HIVER - 20 * 86400), sable = mois(C, "erg", ETE), haut = mois(C, "sommet", HIVER);
assert.ok(villeEte.orage && villeEte.pluie && villeEte.beau, JSON.stringify(villeEte));
assert.ok(!villeEte.neige && !villeEte.blizzard && !villeEte.sable);
assert.ok(villeNoel.neige && villeNoel.blizzard && !villeNoel.pluie && !villeNoel.orage && !villeNoel.bruine && !villeNoel.tempete, JSON.stringify(villeNoel));
assert.ok(sable.sable && sable.canicule && !sable.neige && !sable.brouillard, JSON.stringify(sable));
assert.ok(haut.blizzard && !haut.pluie, JSON.stringify(haut));

// Les fronts vont d'ouest en est : la Plage reçoit ce que la Gare a eu quatre crans plus tôt.
{
  const { at } = C.previsions("gare", ETE, 1)[0], { at: apres } = C.previsions("plage", at - 1, 1)[0];
  assert.ok(apres > at || C.previsions("plage", at - 1, 2)[1].at > at);
}

// Les prévisions disent vrai.
for (const p of C.previsions("foret", ETE, 6)) assert.equal(C.a("foret", p.at + 300).id, p.id);

// Le sol : mouillé après la pluie, enneigé après le blizzard, sec au bout d'une longue éclaircie.
let mouille = 0, blanc = 0;
for (let t = ETE; t < ETE + 3 * 86400; t += 600) {
  const s = C.sol("kafville", t);
  for (const v of Object.values(s)) assert.ok(v >= 0 && v <= 1);
  mouille = Math.max(mouille, s.eau);
  assert.equal(s.neige, 0);
}
for (let t = HIVER; t < HIVER + 86400; t += 600) blanc = Math.max(blanc, noel.sol("kafville", t).neige);
assert.ok(mouille > 0.7, `eau ${mouille}`);
assert.ok(blanc > 0.6, `neige ${blanc}`);

// Le temps imposé : partout ou dans une région, adapté à l'endroit, puis on revient au climat.
C.imposer({ k: "blizzard", region: "", de: ETE, a: ETE + 600 });
assert.equal(C.a("erg", ETE + 60).id, "sable");
assert.equal(C.a("kafville", ETE + 60).id, "blizzard");
assert.equal(C.alerte("kafville", ETE - 60).id, "blizzard");
C.imposer({ k: "orage", region: "cote", de: ETE, a: ETE + 600 });
assert.equal(C.a("plage", ETE + 60).id, "orage");
assert.deepEqual(plain(C.a("kafville", ETE + 60)), plain(autre.a("kafville", ETE + 60)));
assert.ok(C.eclairs("plage", ETE + 300, 240).length > 5, "un orage a des éclairs");
C.imposer({ k: "n'importe quoi", de: 0, a: 1 });
assert.deepEqual(plain(C.a("plage", ETE + 60)), plain(autre.a("plage", ETE + 60)));

// Les Pistes : quatre parts, somme 1.
for (let t = HIVER; t < HIVER + 40000; t += 700) {
  const w = C.parts("piste", t);
  assert.ok(Math.abs(w.storm + w.fog + w.snow + w.clear - 1) < 1e-9);
}

const debut = performance.now();
for (let i = 0; i < 2000; i += 1) C.a("kafville", HIVER + i / 60);
const ms = (performance.now() - debut) / 2000;
assert.ok(ms < 0.2, `a() trop lente : ${ms} ms`);
console.log("climat ok", { villeEte, villeNoel, sable, haut, ms: ms.toFixed(4) });

// Le mur de sable et la tornade : les mêmes chez tous, seulement où il faut, et ils vont au bout de leur chemin.
{
  let murs = 0, tornades = 0, avant = null;
  for (let t = ETE; t < ETE + 86400 * 6; t += 5) {
    assert.equal(C.mur("kafville", t), null);
    const mur = C.mur("erg", t), tor = C.tornadeA("erg", t);
    assert.deepEqual(plain(mur), plain(autre.mur("erg", t)));
    assert.deepEqual(plain(tor), plain(autre.tornadeA("erg", t)));
    if (mur) { murs += 1; assert.ok(mur.passe >= 0 && mur.passe <= 1 && mur.loin >= 0 && mur.loin <= 1); }
    if (tor) { tornades += 1; assert.ok(tor.k >= 0 && tor.k <= 1); if (avant?.at === tor.at) assert.ok(tor.k > avant.k); }
    avant = tor;
  }
  assert.ok(murs > 0 && tornades > 0, `murs ${murs}, tornades ${tornades}`);
}

// ---------- La tornade annoncée (le widget) ----------
{
  let vues = 0, avant = null;
  for (let t = ETE; t < ETE + 86400 * 6; t += 5) {
    const tor = C.tornadeA("erg", t);
    if (tor && avant?.at !== tor.at) {
      vues += 1;
      // Annoncée avant, à l'heure juste ; plus rien une fois qu'elle est là.
      const dite = C.tornadeProche("erg", t - 30, 60);
      assert.ok(dite !== null && Math.abs(dite - t) <= 6, `annoncée à ${dite}, vue à ${t}`);
    }
    avant = tor;
  }
  assert.ok(vues > 0);
}
