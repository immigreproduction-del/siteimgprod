/* Les autres voyageurs d'Armadillo, par le réseau. Le serveur ne fait que relayer : chacun envoie son état (armadillo3d:position, relayé par la
   gare 2D comme un objet partagé, maps/armagare.js), le serveur le redonne aux autres avec son heure à lui (at, en ms). Tout se joue donc ici,
   chez celui qui regarde : on garde quelques instantanés datés par joueur et on le montre un peu dans le passé (≈ 120 ms), entre deux
   instantanés connus, plutôt que de courir après le dernier reçu (ce qui le faisait sauter). Pas de three.js : ce module se teste sous node.

   Un paquet (court, il part 10 fois par seconde) : { n, t, x, y, z, vx, vy, vz, l, f }, ou { n, t, p: 1 } quand on s'en va.
   n : son numéro (les doublons, les retards se jettent) ; t : l'heure de l'envoyeur (ms, performance.now de son cadre) ; x…vz : position et
   vitesse, au centimètre ; l : le lieu ("dehors", une pièce, "train") ; f : les drapeaux (DRAPEAUX). */

export const RESEAU = {
  /* LE réglage du débit : en mouvement, un envoi toutes les envoiMs. Le serveur limite peut-être les « prop » (app.js, case "slow") sans
     qu'on sache à combien : si les « Doucement » tombent, c'est ici qu'on ralentit (200 = 5 par seconde). Le retard d'affichage suit tout seul. */
  envoiMs: 100,
  battementMs: 2000, // au repos : un signe de vie, pour rester présent chez les autres
  reponseMs: 1000, // un nouveau venu : on lui répond vite, mais pas plus d'une fois par seconde
  absentMs: 7000, // sans nouvelles pendant trois battements (et un peu) : il est parti sans le dire
  delaiMin: 100, // le retard d'affichage, adapté à la gigue observée, reste entre ces bornes
  delaiMax: 400,
  pleineVitesseMs: 150, // à court d'instantanés : on continue sur sa lancée…
  arretMs: 300, // … puis on freine jusqu'à l'arrêt (soit 225 ms de chemin au plus)
  joueursMax: 40,
  fenetreMs: 10000, // les horloges : le plus petit écart vu sur cette fenêtre
};

export const DRAPEAUX = { sol: 1, echelle: 2, assis: 4, danse: 8, cheval: 16, derriere: 32 };
/* c (en plus, à cheval) : le numéro du cheval monté, parmi ceux des barres d'attache (vie.attaches) : chacun déplace le même chez soi.
   derriere : à deux, assis derrière celui qui le mène (chacun le pose sur la croupe de ce cheval-là). */
const CHEVAUX_MAX = 64;

const c2 = (n) => Math.round(n * 100) / 100;
const fini = (n, max) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= max;

// Ce qui arrive d'un autre : vérifié champ par champ, rendu propre, ou null.
export function lirePaquet(s) {
  if (!s || typeof s !== "object") return null;
  const { n, t } = s;
  if (!Number.isInteger(n) || n < 0 || n > 1e12 || !fini(t, 1e12)) return null;
  if (s.p === 1) return { n, t, parti: true };
  if (![s.x, s.y, s.z].every((v) => fini(v, 10000)) || ![s.vx, s.vy, s.vz].every((v) => fini(v, 100))) return null;
  if (typeof s.l !== "string" || s.l.length > 80 || !Number.isInteger(s.f) || s.f < 0 || s.f > 255) return null;
  const c = Number.isInteger(s.c) && s.c >= 0 && s.c < CHEVAUX_MAX ? s.c : undefined;
  return { n, t, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, l: s.l, f: s.f, ...(c !== undefined && { c }) };
}

/* Le plus petit d'une suite sur une fenêtre glissante (une file monotone). Le plus petit écart entre deux horloges, c'est celui du paquet
   qui a le moins traîné en route : les retards (la gigue) n'y entrent pas, et la fenêtre suit une lente dérive. */
function minGlissant(fenetre) {
  const file = [];
  return {
    ajouter(t, v) {
      while (file.length && file[file.length - 1].v >= v) file.pop();
      file.push({ t, v });
      while (file[0].t < t - fenetre) file.shift();
    },
    get valeur() { return file.length ? file[0].v : null; },
  };
}

/* L'horloge du serveur vue d'ici : decalage = heure locale − heure du serveur (+ le trajet le plus court). Une pour tous les joueurs. */
export function creerHorloge(R = RESEAU) {
  const min = minGlissant(R.fenetreMs);
  return {
    noter(recu, at) { min.ajouter(recu, recu - at); },
    get decalage() { return min.valeur ?? 0; },
  };
}

/* Ce qu'on envoie, et quand : 10 fois par seconde tant que ça bouge ; tout de suite quand ça change d'un coup (le lieu, un saut, l'arrêt, le
   départ) ; un battement toutes les 2 s au repos ; page cachée, rien que le battement. */
export function creerEmetteur(R = RESEAU) {
  let n = 0, dernier = null, quand = -Infinity, reponse = -Infinity, forcer = false;
  const vitesse = (p) => Math.hypot(p.vx, p.vy, p.vz);
  const envoyer = (p, now) => { dernier = p; quand = now; forcer = false; return p; };
  return {
    // moi : { x, y, z, vx, vy, vz, l, f } ; rend le paquet à envoyer maintenant, ou null.
    etat(moi, now, cache = false) {
      const p = { n: 0, t: Math.round(now), x: c2(moi.x), y: c2(moi.y), z: c2(moi.z), vx: c2(moi.vx), vy: c2(moi.vy), vz: c2(moi.vz), l: String(moi.l), f: moi.f | 0 };
      if (Number.isInteger(moi.c)) p.c = moi.c;
      // Page cachée, on ne bouge plus pour les autres : immobile, et pas d'élan à prolonger chez eux.
      if (cache) p.vx = p.vy = p.vz = 0;
      const ecart = now - quand;
      let go;
      if (!dernier) go = true;
      else if (cache) go = ecart >= R.battementMs * 0.9;
      else {
        const bouge = vitesse(p) > 0.05, bougeait = vitesse(dernier) > 0.05;
        const change = p.x !== dernier.x || p.y !== dernier.y || p.z !== dernier.z || p.vx !== dernier.vx || p.vy !== dernier.vy || p.vz !== dernier.vz;
        const net = p.l !== dernier.l || p.f !== dernier.f || p.c !== dernier.c || bouge !== bougeait || forcer;
        // Le net part tout de suite, mais jamais deux fois par demi-période : un drapeau qui bat (une marche) ne fait pas une rafale.
        go = (net && ecart >= R.envoiMs / 2) || ((bouge || change) && ecart >= R.envoiMs) || ecart >= R.battementMs;
      }
      if (!go) return null;
      p.n = ++n;
      return envoyer(p, now);
    },
    // Quelqu'un qu'on ne connaissait pas : il ne nous voit pas encore, on se montre au prochain tour (une fois par seconde au plus).
    repondre(now) { if (now - reponse >= R.reponseMs) { reponse = now; forcer = true; } },
    // Le dernier mot : on quitte Armadillo, les autres nous retirent tout de suite au lieu d'attendre absentMs.
    parti(now) { return { n: ++n, t: Math.round(now), p: 1 }; },
  };
}

/* Un chemin entre deux instantanés : Hermite, avec les vitesses comme tangentes (un saut, une parabole, est rendu tel quel), sauf quand la
   vitesse annoncée contredit le chemin (contre un mur) : alors la corde. */
const AXES = [["x", "vx"], ["y", "vy"], ["z", "vz"]];
function hermite(a, b, s, h, sortie) {
  const s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const d00 = 6 * s2 - 6 * s, d10 = 3 * s2 - 4 * s + 1, d01 = -6 * s2 + 6 * s, d11 = 3 * s2 - 2 * s;
  for (const [k, vk] of AXES) {
    const corde = (b[k] - a[k]) / h;
    const m0 = Math.abs(a[vk] - corde) > 2 + Math.abs(corde) ? corde : a[vk];
    const m1 = Math.abs(b[vk] - corde) > 2 + Math.abs(corde) ? corde : b[vk];
    sortie[k] = h00 * a[k] + h10 * h * m0 + h01 * b[k] + h11 * h * m1;
    sortie[vk] = (d00 * a[k] + d10 * h * m0 + d01 * b[k] + d11 * h * m1) / h;
  }
}
// Au-delà du dernier instantané : sur sa lancée pleineVitesseMs, puis un freinage régulier jusqu'à arretMs, puis immobile.
function prolonger(a, e, R, sortie) {
  const e1 = R.pleineVitesseMs / 1000, L = (R.arretMs - R.pleineVitesseMs) / 1000;
  const u = Math.min(Math.max(0, e - e1), L);
  const d = Math.min(e, e1) + u - (u * u) / (2 * L), k = e <= e1 ? 1 : Math.max(0, 1 - u / L);
  for (const [c, vc] of AXES) { sortie[c] = a[c] + a[vc] * d; sortie[vc] = a[vc] * k; }
}

/* Un autre joueur : ses instantanés, sur l'horloge de l'envoyeur (t), recalée sur celle du serveur par le plus petit écart at − t : la gigue
   de son envoi s'efface, il ne reste que celle de la descente, qui règle le retard d'affichage. */
export function creerPiste(R = RESEAU) {
  let snaps = [], dernierN = -1, dernierAt = -Infinity, decal = minGlissant(R.fenetreMs), gigue = 0, delai = null;
  let avant = null; // ce qu'on a montré la fois d'avant : { T, x, y, z } brut, sans la correction
  let coupeVue = null; // le dernier instantané « coupé » (téléporté, changé de lieu) auquel on a sauté
  const erreur = { x: 0, y: 0, z: 0 };
  const sortie = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: "", f: 0, saute: false };

  // La position brute (sans correction) à l'heure T de l'envoyeur, dans o ; rend l'instantané de base.
  function evaluer(T, o) {
    let i = snaps.length - 1;
    while (i > 0 && snaps[i].t > T) i -= 1;
    const a = snaps[i], b = snaps[i + 1];
    if (T < a.t) { for (const [c, vc] of AXES) { o[c] = a[c]; o[vc] = 0; } return a; }
    if (!b || b.coupe) prolonger(a, (T - a.t) / 1000, R, o);
    else hermite(a, b, (T - a.t) / (b.t - a.t), (b.t - a.t) / 1000, o);
    return a;
  }

  return {
    get gigue() { return gigue; },
    get delai() { return delai; },
    get taille() { return snaps.length; },
    // Rend "vieux" (doublon ou en retard : jeté), "ok", ou "reprise" (l'envoyeur a recommencé : un nouveau cadre 3D).
    ajouter(p, at, recu, horloge) {
      if (p.n <= dernierN) {
        if (at - dernierAt < 1500 && dernierN - p.n < 100) return "vieux";
        snaps = []; decal = minGlissant(R.fenetreMs); gigue = 0; delai = null; avant = null; dernierN = -1;
        this.ajouter(p, at, recu, horloge);
        return "reprise";
      }
      dernierN = p.n; dernierAt = at;
      decal.ajouter(at, at - p.t);
      const s = { t: p.t, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, l: p.l, f: p.f, c: p.c, coupe: false };
      const prec = snaps[snaps.length - 1];
      if (!prec) s.coupe = true;
      else {
        const ecart = (s.t - prec.t) / 1000, d = Math.hypot(s.x - prec.x, s.y - prec.y, s.z - prec.z);
        // Un autre lieu, ou plus loin qu'on ne court : il a été transporté (une porte, le train) ; on y saute, sans glisser.
        if (s.l !== prec.l || d > 3 + 15 * ecart) s.coupe = true;
        else if (Math.hypot(prec.vx, prec.vy, prec.vz) < 0.1 && ecart * 1000 > R.envoiMs * 1.5) {
          /* Il était immobile depuis un battement, et repart : il est resté sur place jusqu'au départ (le premier paquet en mouvement part
             aussitôt), et non glissé depuis le battement. Un instantané immobile juste avant le départ le dit. */
          const v = Math.hypot(s.vx, s.vy, s.vz), duree = v > 0.1 ? Math.min(ecart, d / v) : 0;
          if (s.t - duree * 1000 > prec.t + 1) snaps.push({ ...prec, t: s.t - duree * 1000, coupe: false });
        }
      }
      snaps.push(s);
      if (snaps.length > 32) snaps.splice(0, snaps.length - 32);
      // Son retard sur la meilleure route possible : la gigue. On la suit vite quand elle monte, lentement quand elle se calme.
      const retard = Math.max(0, recu - (p.t + decal.valeur + horloge.decalage));
      gigue += (retard - gigue) * (retard > gigue ? 0.3 : 0.02);
      return "ok";
    },
    /* Ce qu'on montre maintenant (now : l'heure locale, ms), une fois par image : { x, y, z, vx, vy, vz, l, f, saute }, toujours le même objet
       (à lire tout de suite). saute : vrai quand il faut y être d'un coup (le premier instantané, une coupure). */
    lire(now, horloge) {
      if (!snaps.length) return null;
      const cible = Math.min(R.delaiMax, Math.max(R.delaiMin, R.envoiMs + gigue));
      const T0 = now - horloge.decalage - decal.valeur;
      // Le retard change doucement (le temps des autres ralentit ou accélère de 10 % au plus), pour qu'ils ne fassent pas de bond.
      if (delai === null || !avant) delai = cible;
      else { const pas = 0.1 * Math.max(0, T0 - avant.T0); delai += Math.max(-pas, Math.min(pas, cible - delai)); }
      const T = T0 - delai;
      const a = evaluer(T, sortie);
      sortie.l = a.l; sortie.f = a.f; sortie.c = a.c;
      let saute = !avant || (a.coupe && a !== coupeVue);
      if (a.coupe) coupeVue = a;
      const dt = avant ? Math.max(0.001, (T0 - avant.T0) / 1000) : 0;
      if (saute) erreur.x = erreur.y = erreur.z = 0;
      else {
        /* Un paquet arrivé entre-temps a pu changer le passé (on le prolongeait, il avait tourné) : ce qu'on montrait la fois d'avant n'est plus
           ce que les instantanés disent pour ce moment-là. L'écart passe dans une correction qui s'efface vite, au lieu d'un bond. */
        const refait = {};
        evaluer(avant.T, refait);
        for (const c of ["x", "y", "z"]) erreur[c] += avant[c] - refait[c];
        const k = Math.exp(-dt * 10);
        if (Math.hypot(erreur.x, erreur.y, erreur.z) > 2) { erreur.x = erreur.y = erreur.z = 0; saute = true; }
        for (const [c, vc] of AXES) {
          const e = erreur[c] * k;
          // La vitesse montrée est celle du mouvement montré : l'animation de marche colle à ce qu'on voit.
          sortie[vc] += (e - erreur[c]) / dt;
          erreur[c] = e;
        }
      }
      avant = { T, T0, x: sortie.x, y: sortie.y, z: sortie.z };
      sortie.x += erreur.x; sortie.y += erreur.y; sortie.z += erreur.z;
      sortie.saute = saute;
      // Les instantanés tout à fait passés ne servent plus : on garde le dernier avant T, d'où l'on repart.
      while (snaps.length > 2 && snaps[1].t <= T) snaps.shift();
      return sortie;
    },
  };
}
