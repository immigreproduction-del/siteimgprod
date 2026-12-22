/* Armadillo en 3D — le son. La 3D n'a pas de son à elle : c'est le moteur du Kafmonde (monde/sound.js, train3d) qui le joue, avec les
   réglages du Kafmonde (volume, coupure, panneau du son). Ici, on dit à chaque image ce que fait vraiment le train et où l'on écoute ;
   là-bas, on en fait le son, calé sur ce mouvement (les coups d'échappement sur les roues motrices, les joints sous chaque essieu…).
   - Dans le Kafmonde (le train fantôme), la page est un cadre : on poste l'état au Kafmonde (armadillo3d:son).
   - Ouverte seule (un lien, Win+R), la page charge sound.js pour elle et lui passe l'état directement : le son démarre au premier
     clic ou à la première touche (le navigateur le veut ainsi), au volume et à la coupure gardés par le navigateur pour le Kafmonde.
   On décide aussi ce qui se décide : le sifflet (avant le tunnel, en sortant du tunnel, en approchant de la gare, deux coups pour
   partir), la cloche (en entrant en gare, avant le départ), l'air des freins qu'on desserre, les portes. Et la loco crache une
   bouffée à chaque coup d'échappement quand elle tire à petite allure : le panache et le son vont ensemble. */
import * as THREE from "./vendor/three.module.min.js";
import * as PL from "./plan.js";
import { PIECES } from "./interieurs-plan.js";
import { messagePiano, ecoute } from "./pianistes.js";

// Le ?v= de sound.js dans monde/index.html : la page seule charge le même fichier.
const SON_V = 83;
// Un rail tous les 30 pieds, comme en 1880 (9,14 m) : un joint, un battement (sourd, voir JOINTS dans sound.js) sous chaque essieu.
const RAIL = 9.144;
// Les essieux de chaque véhicule, s'ils ne sont pas dans son userData (train.js les y met) : leur place le long du véhicule.
const ESSIEUX = { locomotive: [3.125, 1.975, -0.05, -1.95], tender: [2.15, 0.95, -0.95, -2.15], fourgon: [5.15, 3.65, -3.65, -5.15], voiture: [5.15, 3.65, -3.65, -5.15] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const doux = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

export function creerSons({ vie, camera, courbe, tunnel, corps, abord, piece, actif, duKafmonde }) {
  const t = vie.train, rame = t.rame;
  let envoyer;
  if (duKafmonde) envoyer = (m) => { try { window.parent.postMessage(m, location.origin); } catch {} };
  else {
    if (!window.WorldSound) {
      const s = document.createElement("script");
      s.src = `/monde/sound.js?v=${SON_V}`;
      s.async = true;
      document.head.append(s);
    }
    envoyer = (m) => window.WorldSound?.train3d?.recevoir(m);
  }
  addEventListener("pagehide", () => envoyer({ type: "armadillo3d:son", fin: true }));

  // La rame : où sont ses essieux, sa cheminée, ses attelages, par rapport au nez de la locomotive (la distance t.d).
  const geo = (() => {
    const essieux = [], attelages = [];
    const V = rame.vehicules;
    V.forEach((w, i) => {
      for (const x of w.g.userData.essieux ?? ESSIEUX[w.type] ?? []) essieux.push(+(w.d + x).toFixed(3));
      if (i > 0) attelages.push(+(w.d + w.longueur / 2 + 0.25).toFixed(2));
    });
    const loco = V[0];
    return { essieux, attelages, cheminee: +(loco.d + (loco.g.userData.cheminee ?? 2.62)).toFixed(2), longueur: rame.longueurTotale, RM: rame.loco.userData.RM ?? 0.8, rail: RAIL };
  })();

  const idPiece = (p) => (p ? Object.keys(PIECES).find((k) => PIECES[k] === p.p) ?? "piece" : "");
  /* Le saloon et son piano (pianistes.js) : on l'entend d'après la place du perso, pas celle de la caméra. Dedans plein ; dehors par les battants, et un peu
     au travers des murs près du piano, étouffé ; à quelques mètres, plus rien. Tout dans le repère du saloon (dedans, le perso y est déjà). */
  const geoSaloon = { murs: PL.SALOON.m.murs, battants: PL.SALOON.m.portes.battants, piano: [-4.4, -7.45] };
  const O = PL.ORIGINE_SALOON;
  function ecouteDuPiano(ab) {
    const p = piece(), lieu = idPiece(p);
    if (ab || (p && lieu !== "saloon")) return { k: 0, f: 9000 };
    return p ? ecoute(geoSaloon, corps.x, corps.z, { dedans: true, y: corps.y }) : ecoute(geoSaloon, corps.x - O.x, corps.z - O.z);
  }
  const L = courbe.getLength();
  const P = new THREE.Vector3(), TG = new THREE.Vector3(), D = new THREE.Vector3(), OU = new THREE.Vector3();
  const point = (s) => courbe.getPointAt(clamp(s / L, 0, 1), P);
  const d2 = (s, o) => point(s).distanceToSquared(o);
  // Le point de la voie le plus proche de celui qui écoute : on cherche autour du dernier, et partout s'il a sauté (un autre plan).
  let sVu = null, global = 0;
  function projeter(o, now) {
    let s = sVu ?? 0, m = sVu === null ? Infinity : d2(s, o);
    const chercher = (de, a, pas) => { for (let x = de; x <= a; x += pas) { const e = d2(x, o); if (e < m) { m = e; s = x; } } };
    if (sVu !== null) for (const pas of [8, 2, 0.5]) chercher(s - pas * 6, s + pas * 6, pas);
    if ((sVu === null || m > 3600) && now - global > 400) {
      global = now;
      m = Infinity;
      chercher(0, L, 6);
      for (const pas of [2, 0.5]) chercher(s - pas * 4, s + pas * 4, pas);
    }
    sVu = clamp(s, 0, L);
    return sVu;
  }

  let ts = 0, vAvant = t.v, aL = 0, purgeT = -1, etatAvant = t.etat, attendAvant = t.attend, resteAvant = Infinity, dAvant = t.d;
  let abordAvant = null, sPorte = 0, sAvant = null, vsL = 0, n = 0, prem = true, clocheOn = false, clocheFin = -1, kVu = null, siffleSortie = false;
  const api = { journal: null, dernier: null };

  function maj(dt) {
    const ici = performance.timeOrigin + performance.now();
    // Ce qui change même quand on ne joue pas (avant que le Kafmonde nous montre) : pour ne rien annoncer de vieux au premier coup.
    const ab = abord();
    const a = dt > 0 ? (t.v - vAvant) / dt : 0;
    vAvant = t.v;
    aL += (clamp(a, -1.5, 1) - aL) * Math.min(1, dt / 0.25);
    if (!actif()) { abordAvant = ab; etatAvant = t.etat; attendAvant = t.attend; dAvant = t.d; prem = true; return; }
    ts += dt;
    const ev = [];
    const tun = tunnel();

    // Le mécanicien : il ouvre le régulateur pour tirer, le laisse entrouvert en ligne, le ferme pour freiner.
    const roule = t.etat === "roule" && !t.retenu && t.present;
    const reg = !roule ? 0 : aL > 0.06 ? clamp(0.55 + (0.45 * aL) / 0.42, 0, 1) : aL > -0.06 && t.v > 1.5 ? 0.3 : 0;
    const frein = roule && aL < -0.06 ? clamp(-aL / 0.4, 0, 1) : 0;
    if (etatAvant === "arret" && t.etat === "roule") purgeT = 0;
    if (purgeT >= 0) { purgeT += dt; if (purgeT > 7 || t.v > 3.2) purgeT = -1; }
    const purge = purgeT >= 0 ? clamp(1 - t.v / 3.2, 0, 1) : 0;

    // Où l'on écoute : dans la voiture si l'on est à bord (sauf les plans posés dehors du montage de l'arrivée), sinon à la caméra.
    const v = ab?.voyage, plan = v?.plans?.[v.i]?.plan;
    const dehors = !ab || (v && (v.descente || plan === "fixe" || plan === "roues" || plan === "tunnel"));
    const o = dehors ? camera.position : OU.set(corps.x, (corps.yVu ?? corps.y) + 1.4, corps.z);
    const s = projeter(o, ici);
    point(s);
    courbe.getTangentAt(clamp(s / L, 0, 1), TG);
    TG.y = 0;
    TG.normalize();
    const e = camera.matrixWorld.elements;
    const dx = e[0], dz = e[2], nd = Math.hypot(dx, dz) || 1;
    D.subVectors(P, o);
    const h = Math.max(0.8, D.length());
    const lat = (D.x * dx + D.z * dz) / nd, dr = (TG.x * dx + TG.z * dz) / nd;
    if (sAvant !== null && Math.abs(s - sAvant) < 4 && dt > 0) vsL += ((s - sAvant) / dt - vsL) * Math.min(1, dt / 0.15);
    else vsL = dehors ? 0 : t.v;
    sAvant = s;
    const dA = tun?.dA, dB = tun?.dB;
    const dansTunnel = (x) => (dA === undefined ? 0 : doux(dA - 3, dA + 9, x) * (1 - doux(dB - 9, dB + 3, x)));
    const tunE = dansTunnel(s) * (1 - doux(5, 9, h));
    const tunL = dansTunnel(t.d + geo.cheminee);
    // Contre la roche de l'éperon, aux bouches du tunnel : un écho.
    const ech = dA === undefined ? 0 : Math.max(1 - Math.abs(s - dA) / 110, 1 - Math.abs(s - dB) / 110, 0) * (1 - tunE) * (1 - doux(30, 70, h));

    // Le sifflet : en approchant d'une gare ; avant d'entrer dans le tunnel ; dans le tunnel, avant d'en sortir.
    const arret = t.arrets[t.cible];
    const reste = roule && arret ? arret.d - t.d : Infinity;
    if (prem) { prem = false; resteAvant = reste; kVu = null; }
    const passe = (avant, apres, seuil) => avant > seuil && apres <= seuil;
    if (roule && t.v > 3 && passe(resteAvant, reste, 430)) ev.push([ici, "sifflet", [[0, 2.6]]]);
    if (roule && dA !== undefined) {
      const nez = t.d, nezAvant = dAvant;
      if (Math.abs(nez - nezAvant) < 30 && passe(dA - 140 - nezAvant, dA - 140 - nez, 0)) ev.push([ici, "sifflet", [[0, 2.2]]]);
      // Une fois par traversée, à moins de 75 m de la sortie (ou dès qu'il repart, s'il y était retenu plus près) : deux longs, qui résonnent.
      if (tunL > 0.5 && !siffleSortie && dB - nez < 75) { siffleSortie = true; ev.push([ici, "sifflet", [[0, 1.4], [1.9, 2.6]]]); }
    }
    if (tunL === 0) siffleSortie = false;
    // La cloche : en entrant en gare jusqu'à l'arrêt ; avant de partir, jusqu'à ce qu'il ait pris de l'allure.
    let cloche = clocheOn;
    if (roule && reste < 170 && reste > 0.5) cloche = true;
    if (t.etat === "arret" && etatAvant === "roule") clocheFin = ts + 3.5;
    if (clocheFin >= 0 && ts > clocheFin && t.etat === "arret") { cloche = false; clocheFin = -1; }
    if (t.etat === "arret" && passe(attendAvant, t.attend, 8)) cloche = true;
    if (roule && t.v > 6 && reste > 170) cloche = false;
    if (!t.present) cloche = false;
    if (cloche !== clocheOn) { clocheOn = cloche; ev.push([ici, "cloche", cloche ? 1 : 0]); }
    // Le départ : deux coups de sifflet, puis il desserre les freins.
    if (t.etat === "arret" && passe(attendAvant, t.attend, 3.2)) ev.push([ici, "sifflet", [[0, 0.45], [0.75, 0.5]]]);
    if (t.etat === "arret" && passe(attendAvant, t.attend, 1.0)) ev.push([ici, "desserre", 0]);
    // Les portes : on monte, on descend.
    if (ab && !abordAvant) ev.push([ici, "porte", t.d + ab.w.d + (ab.c?.x ?? 0)]);
    if (!ab && abordAvant) ev.push([ici, "porte", sPorte]);
    if (ab) sPorte = t.d + ab.w.d + (ab.c?.x ?? 0);

    // Une bouffée par coup d'échappement, quand il tire à petite allure (plus vite, les coups se fondent en un panache).
    const Q = (Math.PI / 2) * geo.RM, k = Math.floor(t.angle / Q);
    if (kVu !== null && k !== kVu && Math.abs(k - kVu) < 6 && reg > 0.25 && t.v < 9 && t.present) {
      const q = rame.vehicules[0].g, c = Math.cos(q.rotation.y), sn = Math.sin(q.rotation.y);
      vie.bouffees.emettre(q.position.x + c * 2.62, q.position.y + 4.9, q.position.z - sn * 2.62, { duree: 2.8, vx: -c * t.v * 0.3 + 0.2, vy: 2.6 + reg * 2.4, vz: sn * t.v * 0.3, t0: 0.35, t1: 2.2, a: 0.9, c: [0.6, 0.57, 0.54] });
    }
    kVu = k;

    const m = {
      type: "armadillo3d:son", t: ici, ts, dt,
      tr: { d: t.d, v: t.v, a: aL, ang: t.angle, etat: t.etat, present: t.present, retenu: Boolean(t.retenu), reg, frein, purge },
      ec: { s, h, lat, dr, vs: vsL, dedans: dehors ? 0 : 1, piece: piece() ? 1 : 0, tun: tunE, tunL, ech, lieu: idPiece(piece()) },
      ev,
    };
    // Le piano du saloon : qui joue, quoi, depuis quand ; et ce qu'en entend le perso.
    { const e = ecouteDuPiano(ab); m.piano = { ...messagePiano(), k: +e.k.toFixed(3), f: Math.round(e.f) }; }
    if (n++ % 120 === 0) m.geo = geo;
    envoyer(m);
    api.dernier = m;
    if (api.journal) api.journal.push(m);
    abordAvant = ab; etatAvant = t.etat; attendAvant = t.attend; resteAvant = reste; dAvant = t.d;
  }
  api.maj = maj;
  api.geo = geo;
  return api;
}
