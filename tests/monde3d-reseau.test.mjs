import assert from "node:assert/strict";
import fs from "node:fs";

// Le réseau d'Armadillo 3D (public/monde/3d/reseau.js) ne dépend de rien : on le charge tel quel.
const texte = fs.readFileSync(new URL("../public/monde/3d/reseau.js", import.meta.url), "utf8");
const N = await import(`data:text/javascript,${encodeURIComponent(texte)}`);
const { RESEAU, DRAPEAUX, lirePaquet, creerHorloge, creerEmetteur, creerPiste } = N;

// Un hasard qui se répète : les mêmes gigues à chaque passage.
let graine = 7;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

/* Un envoyeur et un receveur sur trois horloges : celle de l'envoyeur (t), celle du serveur (at = t + 1000 + la montée), la nôtre
   (recu = at + 5000 + la descente). Les paquets arrivent dans l'ordre (une seule connexion), chacun avec sa gigue. */
const MONTEE = 1000, LOCAL = 5000;
function simulation({ trajet, envois, montee = () => 20 + hasard() * 30, descente = () => 30 + hasard() * 40 }) {
  const horloge = creerHorloge(), piste = creerPiste();
  const enRoute = envois.map((t, i) => {
    const at = t + MONTEE + montee();
    return { p: lirePaquet({ n: i + 1, t, ...trajet(t) }), at, recu: at + LOCAL + descente() };
  });
  let arrives = 0;
  return {
    horloge, piste,
    // Notre image à l'heure locale now : on reçoit d'abord ce qui est arrivé.
    lire(now) {
      while (arrives < enRoute.length && enRoute[arrives].recu <= now) {
        const { p, at, recu } = enRoute[arrives++];
        horloge.noter(recu, at);
        piste.ajouter(p, at, recu, horloge);
      }
      const r = piste.lire(now, horloge);
      return r && { ...r };
    },
  };
}
const marcheX = (v, l = "dehors") => (t) => ({ x: Math.round(v * t / 10) / 100, y: 0, z: 0, vx: v, vy: 0, vz: 0, l, f: DRAPEAUX.sol });
const tous = (de, a, pas) => { const l = []; for (let t = de; t <= a; t += pas) l.push(t); return l; };

// Les paquets : ce qui est faux, trop grand ou mal typé ne passe pas ; le dernier mot (p: 1) passe.
{
  const bon = { n: 3, t: 1200, x: 1, y: 0, z: -2, vx: 0.5, vy: 0, vz: 0, l: "dehors", f: 1 };
  assert.deepEqual(lirePaquet(bon), bon);
  for (const faux of [null, 5, { ...bon, x: NaN }, { ...bon, y: 1e6 }, { ...bon, vx: Infinity }, { ...bon, vz: 500 }, { ...bon, l: 4 },
    { ...bon, l: "x".repeat(81) }, { ...bon, f: 1.5 }, { ...bon, f: 999 }, { ...bon, n: -1 }, { ...bon, n: "3" }, { ...bon, t: "1" }]) {
    assert.equal(lirePaquet(faux), null, `paquet refusé : ${JSON.stringify(faux)}`);
  }
  assert.deepEqual(lirePaquet({ n: 4, t: 1300, p: 1 }), { n: 4, t: 1300, parti: true });
}

// L'horloge du serveur : malgré la gigue de l'arrivée, le décalage retenu est celui du trajet le plus court.
{
  const h = creerHorloge();
  for (let at = 0; at < 8000; at += 100) h.noter(at + 3000 + 40 + hasard() * 200, at);
  assert.ok(Math.abs(h.decalage - 3040) < 5, `décalage ≈ 3040 ms (vu ${h.decalage})`);
  // Et il suit une route devenue plus longue, une fois la fenêtre passée.
  for (let at = 8000; at < 20000; at += 100) h.noter(at + 3300 + hasard() * 20, at);
  assert.ok(Math.abs(h.decalage - 3300) < 5, `décalage recalé ≈ 3300 ms (vu ${h.decalage})`);
}

// Entre deux instantanés : il marche à 2 m/s, montré un peu dans le passé, sans à-coups, à la vitesse vraie.
{
  const s = simulation({ trajet: marcheX(2), envois: tous(0, 6000, 100) });
  let avant = null, pire = 0;
  for (let now = LOCAL + MONTEE; now < LOCAL + MONTEE + 5000; now += 16) {
    const r = s.lire(now);
    if (!r || now < LOCAL + MONTEE + 1000) { avant = r; continue; }
    assert.equal(r.saute, false);
    assert.ok(Math.abs(r.vx - 2) < 0.15, `vitesse montrée ≈ 2 m/s (vu ${r.vx.toFixed(3)})`);
    if (avant) pire = Math.max(pire, Math.abs(r.x - avant.x - 2 * 0.016));
    avant = r;
  }
  assert.ok(pire < 0.01, `pas d'à-coup d'une image à l'autre (pire ${pire.toFixed(4)} m)`);
  const d = s.piste.delai;
  assert.ok(d >= RESEAU.delaiMin && d <= 250, `retard d'affichage raisonnable (${d.toFixed(0)} ms)`);
  // Ce qu'on voit est là où il était, il y a ce retard (plus les trajets les plus courts : 20 ms de montée, 30 de descente).
  const now = LOCAL + MONTEE + 5000, r = s.lire(now);
  const vu = (now - LOCAL - MONTEE - 50 - d) * 2 / 1000;
  assert.ok(Math.abs(r.x - vu) < 0.05, `position ≈ sa position d'il y a ${d.toFixed(0)} ms (${r.x.toFixed(2)} pour ${vu.toFixed(2)})`);
}

// À court d'instantanés (il ne dit plus rien) : sur sa lancée, puis il freine ; jamais plus de 250 ms de chemin au-delà du dernier.
{
  const s = simulation({ trajet: marcheX(3), envois: tous(0, 1000, 100) });
  let r;
  for (let now = LOCAL + MONTEE; now < LOCAL + MONTEE + 4000; now += 16) r = s.lire(now);
  assert.ok(r.x <= 3 + 3 * 0.25 + 1e-6, `prolongé au plus de 250 ms (x = ${r.x.toFixed(3)})`);
  assert.ok(r.x > 3.3, `mais prolongé un peu, sans s'arrêter net (x = ${r.x.toFixed(3)})`);
  assert.ok(Math.abs(r.vx) < 1e-6, "à l'arrêt, une fois le freinage fini");
}

// Une téléportation (une porte, le train) : on y saute d'un coup, sans glisser ; de même pour un changement de lieu.
{
  const trajet = (t) => (t < 1000 ? marcheX(1)(t) : t < 2000 ? { ...marcheX(1)(t), x: 80 + t / 1000 } : { ...marcheX(1, "saloon")(t), x: 0 });
  const s = simulation({ trajet, envois: tous(0, 3000, 100) });
  const sauts = [];
  for (let now = LOCAL + MONTEE; now < LOCAL + MONTEE + 3000; now += 16) {
    const r = s.lire(now);
    if (r?.saute) sauts.push(r);
    else if (r) assert.ok(r.x < 3 || (r.x > 80 && r.x < 83) || (r.l === "saloon" && r.x < 1), `jamais entre deux (x = ${r.x})`);
  }
  assert.equal(sauts.length, 3, "le premier instantané, la téléportation, le changement de lieu");
  assert.ok(Math.abs(sauts[1].x - 81) < 0.1, `posé là où il arrive (${sauts[1].x})`);
  assert.equal(sauts[2].l, "saloon");
}

// Il était immobile (un battement toutes les 2 s) et repart : il reste sur place jusqu'au départ, au lieu de glisser depuis le battement.
{
  const trajet = (t) => (t < 4000 ? { ...marcheX(0)(t), x: 5 } : { ...marcheX(2)(t), x: 5 + (t - 4000) * 0.002 });
  const s = simulation({ trajet, envois: [0, 2000, 4000, ...tous(4100, 5000, 100)] });
  for (let now = LOCAL + MONTEE; now < LOCAL + MONTEE + 3900; now += 16) {
    const r = s.lire(now);
    if (r) assert.equal(r.x, 5, `immobile avant de repartir (x = ${r.x} à ${now})`);
  }
}

// Doublons et retardataires sont jetés ; une reprise (un nouveau cadre 3D, les numéros recommencent) est reconnue.
{
  const h = creerHorloge(), p = creerPiste();
  const paquet = (n, t, x) => lirePaquet({ n, t, x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: "dehors", f: 1 });
  h.noter(1100, 1000);
  assert.equal(p.ajouter(paquet(1, 0, 0), 1000, 1100, h), "ok");
  assert.equal(p.ajouter(paquet(2, 100, 0.1), 1100, 1200, h), "ok");
  assert.equal(p.ajouter(paquet(2, 100, 0.1), 1100, 1210, h), "vieux", "un doublon");
  assert.equal(p.ajouter(paquet(1, 0, 9), 1120, 1220, h), "vieux", "un retardataire");
  assert.equal(p.taille, 2);
  assert.equal(p.ajouter(paquet(1, 0, 40), 30000, 30100, h), "reprise", "30 s plus tard, numéro 1 : un nouveau départ");
  assert.equal(p.taille, 1);
}

// L'envoi : tout de suite à l'arrivée ; 10 fois par seconde en marchant ; au repos, un battement ; le net (lieu, saut, arrêt) aussitôt.
{
  const e = creerEmetteur();
  const moi = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: "dehors", f: DRAPEAUX.sol };
  const envois = (de, a, maj = () => {}) => { const l = []; for (let now = de; now < a; now += 16) { maj(now); const p = e.etat(moi, now); if (p) l.push(p); } return l; };
  assert.ok(e.etat(moi, 0), "le premier état part tout de suite");
  assert.equal(envois(16, 5000).length, 2,"au repos : un battement toutes les 2 s");
  const enMarche = envois(6000, 8000, (now) => { moi.vx = 2; moi.x = (now - 6000) * 0.002; });
  assert.ok(enMarche.length >= 18 && enMarche.length <= 21, `en marche : ≈ 10 par seconde (vu ${enMarche.length} en 2 s)`);
  assert.ok(enMarche.every((p, i) => i === 0 || p.n > enMarche[i - 1].n), "numérotés dans l'ordre");
  assert.ok(enMarche.every((p) => lirePaquet(p)), "et lisibles par les autres");
  moi.vx = 0;
  assert.ok(e.etat(moi, 8060), "l'arrêt part aussitôt");
  moi.l = "saloon";
  assert.ok(e.etat(moi, 8120), "un autre lieu aussi");
  moi.f = 0; moi.vy = 4;
  assert.ok(e.etat(moi, 8180), "un saut aussi");
  moi.f = DRAPEAUX.sol; moi.vy = 0;
  e.etat(moi, 8240);
  assert.equal(envois(8256, 9000).length, 0, "puis plus rien, au repos");
  e.repondre(9000);
  assert.ok(e.etat(moi, 9016), "un nouveau venu : on se montre tout de suite");
  e.repondre(9100);
  assert.equal(e.etat(moi, 9116), null, "mais pas plus d'une fois par seconde");
  // Page cachée : rien que le battement, et immobile.
  moi.vx = 2;
  let caches = 0;
  for (let now = 9200; now < 15200; now += 500) { const p = e.etat(moi, now, true); if (p) { caches += 1; assert.equal(p.vx, 0); } }
  assert.ok(caches >= 2 && caches <= 3, `page cachée : un battement toutes les 2 s (vu ${caches})`);
  const fin = e.parti(16000);
  assert.deepEqual(lirePaquet(fin), { n: fin.n, t: 16000, parti: true }, "le dernier mot");
  assert.ok(JSON.stringify(enMarche[5]).length < 120, "un paquet reste court");
}

console.log("Armadillo 3D, le réseau : interpolation, prolongement borné, sauts, ordre, horloges, débit.");
