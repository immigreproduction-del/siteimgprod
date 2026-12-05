/* Armadillo en 3D — le directeur des scènes. La ville a sa vie de tous les jours (gens.js : chacun son métier, son emploi du temps) ; par-dessus,
   de loin en loin, une scène : le télégraphiste qui court porter un télégramme, la blanchisseuse qui étend ses draps, deux vieux qui jouent aux dames
   sur un banc, le colporteur et sa carriole d'élixirs, le croque-mort qui prend vos mesures…
   La règle est celle de l'utilisateur : peu de choses en même temps, beaucoup sur la durée. C'est une petite ville perdue au milieu de rien.
   Le directeur compte les scènes qui se jouent autour du perso, selon l'heure (REGLAGES_VIE : le jour, le soir, la nuit, le petit matin) ; quand il en
   manque, il en lance une, choisie parmi celles qui ne viennent pas de se jouer, de préférence dans un coin où il ne s'est rien passé depuis un moment,
   à une bonne distance du perso (on la voit en arrivant, pas sous son nez). En se promenant, on voit donc des choses différentes ; en restant planté,
   la ville continue de tourner, sans jamais s'agiter. La nuit est calme : une scène à la fois, à la lanterne. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique } from "./fabrique.js";
import { tailleRoue } from "./attelages.js";
import { hauteurFine } from "./relief.js";

/* Les réglages (des curseurs viendront) : on lit .v à chaque usage. */
export const REGLAGES_VIE = {
  jour: { nom: "Scènes en même temps, le jour (8 h – 19 h)", v: 3, min: 0, max: 8, pas: 1 },
  soir: { nom: "Scènes en même temps, le soir (19 h – 22 h)", v: 2, min: 0, max: 6, pas: 1 },
  nuit: { nom: "Scènes en même temps, la nuit (22 h – 5 h)", v: 1, min: 0, max: 4, pas: 1 },
  matin: { nom: "Scènes en même temps, au petit matin (5 h – 8 h)", v: 2, min: 0, max: 6, pas: 1 },
  rayon: { nom: "Rayon où l'on compte les scènes autour du perso (m)", v: 60, min: 20, max: 200, pas: 5 },
  // Une scène à la fois, de loin en loin : lancées toutes ensemble dès qu'une place se libère, elles se reposaient toutes ensemble, et la rue restait vide un quart d'heure.
  intervalle: { nom: "Temps entre deux lancements (s)", v: 35, min: 1, max: 240, pas: 1 },
  /* Planté au même endroit, on revoyait chaque scène quatre à six fois par heure : des scènes d'une ou deux minutes, dix minutes de repos.
     Elles durent maintenant plus longtemps (on balaie, on lave une vitre, on refait une roue pour de bon), reposent un quart d'heure et plus, et la lassitude
     fait passer avant celles qu'on n'a pas encore vues dans l'heure : deux ou trois fois par heure au plus, une pour les rares. */
  repos: { nom: "Repos d'une scène avant qu'elle revienne (s ; les rares, le colporteur, le prêcheur, trois fois plus)", v: 1000, min: 0, max: 3600, pas: 10 },
  lassitude: { nom: "Poids d'une scène déjà jouée dans l'heure (multiplié à chaque fois)", v: 0.35, min: 0, max: 1, pas: 0.05 },
  finFenetre: { nom: "Une scène ne part plus dans les dernières minutes de ses heures (min)", v: 10, min: 0, max: 30, pas: 1 },
  reposLieu: { nom: "Repos d'un lieu après une scène (s)", v: 150, min: 0, max: 1200, pas: 10 },
  dureeMax: { nom: "Durée maximale d'une scène (s)", v: 360, min: 60, max: 1200, pas: 10 },
  coupsDOeil: { nom: "Coups d'œil de ceux qui attendent (par minute)", v: 8, min: 0, max: 30, pas: 1 },
  corpsTourne: { nom: "Part des coups d'œil où tout le corps se tourne", v: 0.12, min: 0, max: 1, pas: 0.01 },
  rencontres: { nom: "Envie de s'arrêter pour parler en se croisant (par seconde)", v: 0.35, min: 0, max: 2, pas: 0.05 },
  saloonMatin: { nom: "Clients du saloon le matin (part de la salle)", v: 0.4, min: 0, max: 1, pas: 0.05 },
  saloonJour: { nom: "Clients du saloon l'après-midi (part de la salle)", v: 0.7, min: 0, max: 1, pas: 0.05 },
};
// L'heure de la ville, pour ceux qui ne la reçoivent pas (les clients du saloon, dedans).
export const VIE = { heure: 12 };

const dansHeure = (h, a, b) => (a < b ? h >= a && h < b : h >= a || h < b);
const hasard = (a, b) => a + Math.random() * (b - a);
const unDe = (l) => l[Math.floor(Math.random() * l.length)];
const lisse = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

// Combien de scènes en même temps, à cette heure.
export function scenesVoulues(h) {
  const R = REGLAGES_VIE;
  if (dansHeure(h, 22, 5)) return R.nuit.v;
  if (dansHeure(h, 5, 8)) return R.matin.v;
  if (dansHeure(h, 19, 22)) return R.soir.v;
  return R.jour.v;
}

// ---------------------------------------------------------------------------------------- les accessoires : ce qui n'est pas dans la main (tenues.js) mais dans le monde
function cerceau() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.014, 6, 28), K.toon("#8a6238", { rugueux: 0.6 }));
  m.castShadow = true;
  m.visible = false;
  return m;
}
// La carriole du colporteur : une caisse peinte sur deux grandes roues, ses fioles, son enseigne, deux bras pour la pousser. L'avant (les bras) vers +x.
function carriole() {
  const g = new THREE.Group();
  const F = new Fabrique();
  F.boite("peint", 1.05, 0.62, 0.78, { x: -0.1, y: 0.86, c: "#2f5d62", ch: 0.02 });
  F.boite("peint", 1.12, 0.05, 0.84, { x: -0.1, y: 1.19, c: "#c9a24a", ch: 0.01 });
  F.boite("peint", 0.95, 0.42, 0.04, { x: -0.1, y: 1.48, z: -0.3, c: "#efe2c0", ch: 0.01 });
  for (const x of [-0.5, 0.3]) F.boite("bois", 0.05, 0.5, 0.05, { x, y: 1.4, z: -0.3, c: "#5a3a22", ch: 0.004 });
  // Les fioles d'élixir, en rang sur le couvercle.
  for (let i = 0; i < 6; i += 1) F.boite("verre", 0.07, 0.16, 0.07, { x: -0.45 + i * 0.14, y: 1.3, z: 0.18, c: ["#7a3a22", "#3a6a2a", "#a0762a"][i % 3], ch: 0.01 });
  for (const s of [-1, 1]) F.poutre("bois", [0.35, 0.72, s * 0.3], [1.15, 0.86, s * 0.3], 0.04, 0.05, { c: "#6a4a2a" });
  F.boite("bois", 0.05, 0.05, 0.66, { x: 1.13, y: 0.86, c: "#6a4a2a", fil: "z", ch: 0.006 });
  F.finir(g);
  // L'enseigne, peinte : « ÉLIXIR DU Dr KAF ».
  const c = document.createElement("canvas");
  c.width = 256; c.height = 112;
  const x = c.getContext("2d");
  x.fillStyle = "#efe2c0"; x.fillRect(0, 0, 256, 112);
  x.fillStyle = "#7a2a1e"; x.font = "900 34px Georgia, serif"; x.textAlign = "center"; x.fillText("ÉLIXIR", 128, 46);
  x.fillStyle = "#2f3d4a"; x.font = "700 19px Georgia, serif"; x.fillText("du Dr KAF · remède à tout", 128, 86, 240);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const pan = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.4), new THREE.MeshBasicMaterial({ map: t }));
  pan.position.set(-0.1, 1.48, -0.33);
  pan.rotation.y = Math.PI;
  g.add(pan);
  const roues = [];
  for (const s of [-1, 1]) {
    const R = new Fabrique();
    tailleRoue(R, 0.5, { c: "#a0432e", rayons: 10, large: 0.05, moyeu: 0.07, lod: 1 });
    const r = R.finir();
    r.position.set(-0.1, 0.5, s * 0.47);
    g.add(r);
    roues.push(r);
  }
  g.userData.roues = roues;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.visible = false;
  return g;
}
// Le damier, posé sur le banc entre les deux joueurs : huit cases sur huit, et quelques pions.
function damier() {
  const F = new Fabrique();
  const c = 0.04;
  F.boite("bois", c * 8 + 0.03, 0.02, c * 8 + 0.03, { y: 0.01, c: "#5a3a22", ch: 0.004 });
  for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) F.boite("peint", c, 0.006, c, { x: (i - 3.5) * c, y: 0.022, z: (j - 3.5) * c, c: (i + j) % 2 ? "#2a1e18" : "#d9c39a", ch: 0 });
  for (let i = 0; i < 8; i += 1) for (const [j, coul] of [[0, "#efe8da"], [1, "#efe8da"], [6, "#7a2a1e"], [7, "#7a2a1e"]]) if ((i + j) % 2) F.boite("peint", c * 0.7, 0.012, c * 0.7, { x: (i - 3.5) * c, y: 0.03, z: (j - 3.5) * c, c: coul, ch: 0.003 });
  const g = F.finir();
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------------------------------- le directeur
export function creerDirecteur(scene, o) {
  const { gens: G, betes, train, attaches, solides } = o;
  // Une tâche de scène : où, quoi, sa durée (de a à b secondes), et ce qu'elle a de plus (gens.js : objet, face, dire, vit, siege…).
  const T = (lieu, quoi, a, b, plus = null) => G.T(lieu, quoi, a, b, 1, plus);
  const L = (k) => G.LIEUX[k];
  const pt = (k) => L(k).p;
  // Un point devant un lieu, du côté où il regarde (la vitre, le poteau) : vers quoi l'on se tourne.
  const devant = (k, d = 2) => { const l = L(k); return [l.p[0] + l.f[0] * d, l.p[1] + l.f[1] * d]; };
  const qui = (nom) => G.trouver(nom);
  const libre = (nom, chezSoi = false) => { const q = qui(nom); return q && G.disponible(q, chezSoi) && !occupes.has(q) ? q : null; };

  // ---- les accessoires
  const leCerceau = cerceau(), laCarriole = carriole(), leDamier = damier();
  scene.add(leCerceau, laCarriole, leDamier);
  // La roue à refaire, à côté de la forge, couchée sur deux billots : elle y reste, le forgeron vient s'en occuper de temps en temps. Basse, on le voit derrière.
  const laRoue = (() => {
    const g = new THREE.Group();
    const F = new Fabrique();
    for (const s of [-1, 1]) F.boite("bois", 0.26, 0.3, 0.3, { x: s * 0.36, y: 0.15, c: "#7a5a3a", ch: 0.02 });
    F.finir(g);
    const R = new Fabrique();
    tailleRoue(R, 0.62, { c: "#b0432e", rayons: 12, large: 0.07, moyeu: 0.09, lod: 1 });
    const r = R.finir();
    r.rotation.x = Math.PI / 2;
    r.position.y = 0.34;
    g.add(r);
    const [x, z] = devant("roue", 1.0);
    g.position.set(x, hauteurFine(x, z), z);
    g.rotation.y = 0.4;
    g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    scene.add(g);
    return g;
  })();
  // La carriole arrête le perso, quand elle est là.
  const solCarriole = { poly: [[0, 0], [0, 0], [0, 0], [0, 0]], y0: -1, y1: 1.6, nom: "carriole", minX: 1e9, maxX: 1e9, minZ: 1e9, maxZ: 1e9 };
  solides.push(solCarriole);

  /* ---- les scènes. Chacune : id, nom, ses heures, son poids, sec (pas sous la pluie), et monter(), qui regarde si elle peut se jouer maintenant
     (ses acteurs sont libres, sa place aussi) et rend { lieu: [x, z], ou: nom du lieu, roles: [[acteur, tâches]], maj(dt), fin() }, ou null. */
  const occupes = new Set();
  const loco = () => train.rame.vehicules[0].g.position;
  const CATALOGUE = [
    {
      id: "courrier", nom: "Le courrier du train", heures: [6, 23], poids: 0, train: true,
      monter() {
        const q = libre("le télégraphiste");
        if (!q || !(train.etat === "arret" && train.cible === 0)) return null;
        return { lieu: pt("quai2"), ou: "le quai", roles: [[q, [
          T("quai2", "geste", 5, 8, { face: () => [loco().x, loco().z], lanterne: true }),
          T("porte:poste", "dedans", 40, 80, { objet: "courrier", lanterne: true, finScene: true }),
        ]]] };
      },
    },
    {
      id: "crieur", nom: "Le crieur de journaux", heures: [7, 19], poids: 0, train: true, sec: true,
      monter() {
        const q = libre("le gamin");
        if (!q) return null;
        const crie = ["Le journal ! Le journal !", "Les nouvelles de Mercer !", "Extra ! Un ours à Tucson !", "Demandez le journal !"];
        return { lieu: pt("rue1"), ou: "la grande rue", roles: [[q, [
          T("garePorche", "geste", 3, 5, { objet: "journal", face: devant("garePorche", 3) }),
          ...["rue1", "rue2", "rue3", "rue2"].map((k) => T(k, "courir", 2, 5, { objet: "journal", vit: 1.5, crie, tDire: 4, portee: 26 })),
        ]]] };
      },
    },
    {
      id: "telegramme", nom: "Un télégramme urgent", heures: [7, 21], poids: 1.2,
      monter() {
        const q = libre("le télégraphiste");
        if (!q) return null;
        const [porte, pour] = unDe([["porte:sherif", "le shérif"], ["porte:banque", "la banque"], ["porte:hotel", "l'hôtel"], ["porte:saloon", "le saloon"], ["porte:magasin", "le magasin"], ["porte:docteur", "le docteur"]]);
        const crie = [`Télégramme ! Pour ${pour} !`, "Place ! Télégramme !", "Urgent ! Urgent !"];
        return { lieu: pt(porte), ou: porte.slice(6), roles: [[q, [
          T(porte, "dedans", 5, 9, { objet: "lettre", vit: 2.5, crie, tDire: 3, portee: 28, lanterne: true }),
          T("porte:poste", "dedans", 300, 600, { lanterne: true, finScene: true }),
        ]]] };
      },
    },
    {
      id: "fourrage", nom: "Le fourrage du Feed & Seed", heures: [7, 18], poids: 1,
      monter() {
        const q = libre("le palefrenier");
        if (!q) return null;
        return { lieu: pt("batCPorche"), ou: "le Feed & Seed", roles: [[q, [
          T("porte:feed", "dedans", 8, 14), T("grangePorte", "cacher", 5, 9, { objet: "sac" }),
          T("porte:feed", "dedans", 8, 14), T("grangePorte", "cacher", 5, 9, { objet: "fourche" }),
        ]]] };
      },
    },
    {
      id: "abreuver", nom: "Les chevaux à l'abreuvoir", heures: [6, 19], poids: 1.1,
      monter() {
        const q = libre("le palefrenier") || libre("l'adjoint");
        // Seulement ceux qui sont encore à la barre (monture.js : un cheval monté, ou laissé ailleurs, n'y est plus).
        const aLaBarre = attaches.filter((c) => !c.libre);
        if (!q || !aLaBarre.length) return null;
        const h = unDe(aLaBarre);
        // Le nez du cheval (il regarde la barre), et l'on se tient à côté de sa tête, côté rue.
        const nez = () => [h.x + Math.cos(h.cap) * 1.05, h.z - Math.sin(h.cap) * 1.05];
        const [nx, nz] = nez(), cx = Math.sin(h.cap), cz = Math.cos(h.cap);
        const ici = [nx + cx * 0.75 - Math.cos(h.cap) * 0.6, nz + cz * 0.75 + Math.sin(h.cap) * 0.6];
        const boire = () => { h.baisseVise = 1; h.tTete = 1; h.regardVise = 0; };
        return { lieu: ici, ou: "une barre d'attache", roles: [[q, [
          T("chateauPied", "geste", 4, 6, { objet: "seau", precis: true, face: devant("chateauPied", 3) }),
          T(ici, "geste", 20, 35, { objet: "seauPlein", precis: true, face: nez, pendant: boire }),
        ]]] };
      },
    },
    {
      id: "balayer", nom: "On balaie le porche", heures: [7, 18], poids: 1,
      monter() {
        const c = [["le croque-mort", "pompesPorche"], ["l'adjoint", "sherifPorche"], ["madame Weeks", "maisonSPorche"], ["la blanchisseuse", "hotelPorche"], ["le banquier", "banquePorche"]].filter(([n]) => libre(n));
        if (!c.length) return null;
        const [n, k] = unDe(c);
        return { lieu: pt(k), ou: k, roles: [[libre(n), [T(k, "balayer", 90, 160)]]] };
      },
    },
    {
      id: "roue", nom: "Le forgeron refait une roue", heures: [8, 17], poids: 1,
      monter() {
        const q = libre("le forgeron");
        if (!q) return null;
        return { lieu: pt("roue"), ou: "la forge", roles: [[q, [T("roue", "geste", 180, 300, { objet: "marteau", assis: true, precis: true, face: () => [laRoue.position.x, laRoue.position.z] })]]] };
      },
    },
    {
      id: "affiche", nom: "L'adjoint cloue une affiche", heures: [8, 18], poids: 0.8, sec: true,
      monter() {
        const q = libre("l'adjoint") || libre("le shérif");
        if (!q) return null;
        const k = unDe(["poteau1", "poteau2", "poteau3"]);
        return { lieu: pt(k), ou: "un poteau du télégraphe", roles: [[q, [
          T(k, "geste", 18, 28, { objet: "affiche", precis: true, face: devant(k, 1), dire: ["Encore un.", "Mort ou vif.", "Cinquante mille. Rien que ça."], tDire: 5 }),
          T("porte:sherif", "dedans", 30, 70, { finScene: true }),
        ]]] };
      },
    },
    {
      id: "vitre", nom: "On lave les vitres", heures: [8, 17], poids: 1,
      monter() {
        const c = [["l'épicier", "vitreBanque"], ["la blanchisseuse", "vitreHotel"], ["madame Finch", "vitreBoutique"], ["la blanchisseuse", "vitreBanque"]].filter(([n]) => libre(n));
        if (!c.length) return null;
        const [n, k] = unDe(c);
        return { lieu: pt(k), ou: k, roles: [[libre(n), [T(k, "geste", 90, 150, { objet: "chiffon", precis: true, face: devant(k, 2) })]]] };
      },
    },
    {
      id: "eau", nom: "L'eau du château d'eau", heures: [6, 18], poids: 0.9,
      monter() {
        const q = libre("la blanchisseuse") || libre("l'épicier") || libre("le gamin");
        if (!q) return null;
        const vers = unDe(["porte:saloon", "porte:hotel", "porte:magasin"]);
        return { lieu: pt("chateauPied"), ou: "le château d'eau", roles: [[q, [
          T("chateauPied", "geste", 6, 10, { objet: "seau", precis: true, face: devant("chateauPied", 3) }),
          T(vers, "dedans", 6, 12, { objet: "seauPlein", finScene: true }),
        ]]] };
      },
    },
    {
      id: "linge", nom: "On étend le linge", heures: [8, 16], poids: 1, rare: 1.5, sec: true,
      monter() {
        const c = [["madame Finch", "lingeN"], ["la blanchisseuse", "lingeE"], ["madame Weeks", "lingeS"], ["la blanchisseuse", "lingeS"]].filter(([n]) => libre(n));
        if (!c.length) return null;
        const [n, k] = unDe(c);
        return { lieu: pt(k), ou: k, roles: [[libre(n), [T(k, "geste", 120, 200, { objet: (q) => (q.arrive && !q.chemin ? "drap" : "panier"), precis: true, face: devant(k, 2) })]]] };
      },
    },
    {
      id: "dames", nom: "Une partie de dames sur un banc", heures: [10, 19], poids: 1.1, rare: 1.5,
      monter() {
        const paires = [["le shérif", "l'adjoint"], ["le docteur", "le banquier"], ["le forgeron", "le palefrenier"], ["le maçon", "le maçon 2"], ["madame Finch", "madame Weeks"], ["l'épicier", "le croque-mort"]];
        const p = unDe(paires.filter(([a, b]) => libre(a) && libre(b)));
        if (!p) return null;
        // Deux places voisines d'un même banc, libres, hors du perron de la gare (les voyageurs y attendent leur train).
        const xGare = pt("gareQuaiPorte")[0] + 2;
        const S = G.sieges.filter((s) => !s.pris && s.dossier && s.dossier.dos < 0.25 && s.x > xGare);
        const couples = [];
        for (let i = 0; i < S.length; i += 1) for (let j = i + 1; j < S.length; j += 1) {
          const a = S[i], b = S[j], d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d > 0.6 && d < 1.7 && Math.abs(a.y - b.y) < 0.05) couples.push([a, b]);
        }
        if (!couples.length) return null;
        const [sa, sb] = unDe(couples);
        const cartes = p[0].startsWith("madame") || Math.random() < 0.35;
        const qa = libre(p[0]), qb = libre(p[1]);
        const D = hasard(150, 240);
        const milieu = [(sa.x + sb.x) / 2, (sa.z + sb.z) / 2];
        const dire = cartes ? ["Je relance.", "Tu bluffes.", "Pique !", "Encore toi ?", "J'ai rien vu."] : ["À toi.", "Dame !", "Tu triches.", "Hmm…", "Je prends."];
        let assis = false;
        const autourDuDamier = () => {
          const ux = sb.x - sa.x, uz = sb.z - sa.z, l = Math.hypot(ux, uz) || 1, ax = (ux / l) * 0.3, az = (uz / l) * 0.3, fx = sa.fx * 0.6, fz = sa.fz * 0.6, [x, z] = milieu;
          return [[x - ax, z - az], [x + ax, z + az], [x + ax + fx, z + az + fz], [x - ax + fx, z - az + fz]];
        };
        const maj = () => {
          const oui = !cartes && qa.assis && qb.assis && qa.place === sa && qb.place === sb && qa.tache?.quoi === "geste";
          if (oui && !assis) { leDamier.position.set(milieu[0], sa.y + 0.005, milieu[1]); leDamier.rotation.y = Math.atan2(sb.x - sa.x, sb.z - sa.z); }
          // Le banc arrête déjà les passants ; le damier, et les genoux des joueurs devant lui, aussi.
          if (oui !== assis) G.bloquer?.("damier", oui ? autourDuDamier() : null, 0.25);
          assis = oui;
          leDamier.visible = oui;
        };
        return {
          lieu: milieu, ou: "un banc", maj, fin: () => { leDamier.visible = false; G.bloquer?.("damier", null); },
          avant: () => { sa.pris = qa; sb.pris = qb; },
          roles: [
            [qa, [T(milieu, "geste", D, D + 4, { siege: sa, objet: cartes ? "cartes" : (q) => (q.assis ? null : "damier"), face: () => [qb.x, qb.z], dire, tDire: 9, mimiques: [1, 6, 4] })]],
            [qb, [T(milieu, "geste", D, D + 4, { siege: sb, objet: cartes ? "cartes" : null, face: () => [qa.x, qa.z], dire, tDire: 11, mimiques: [1, 7] })]],
          ],
        };
      },
    },
    {
      id: "cerceau", nom: "Les enfants et le cerceau", heures: [9, 18], poids: 1.2, rare: 1.5, sec: true,
      monter() {
        const f = libre("la fillette");
        if (!f) return null;
        const g = libre("le gamin");
        const tour = unDe([["rue2", "rue3", "bout1", "rue3", "boutiquePorche"], ["bout2", "rue2", "rue3", "rue2", "maisonNPorche"], ["rue3", "bout1", "rue4", "rue3", "maisonNPorche"]]);
        const course = (v) => tour.map((k, i) => T(k, i === tour.length - 1 ? "attendre" : "courir", i === tour.length - 1 ? 6 : 0.2, i === tour.length - 1 ? 12 : 1.5, { vit: v }));
        // Le cerceau roule devant elle, il tourne d'autant qu'il avance ; à l'arrêt, il reste debout contre sa jambe.
        let roule = 0, cap = 0;
        const maj = (dt) => {
          const vu = !f.cache && f.fondu > 0.5 && f.programme;
          leCerceau.visible = vu;
          if (!vu) return;
          const v = Math.hypot(f.vx, f.vz);
          if (v > 0.2) cap = Math.atan2(f.vx, f.vz);
          roule += v * dt / 0.3;
          const ux = Math.sin(cap), uz = Math.cos(cap), d = v > 0.2 ? 0.75 : 0.45;
          const x = f.x + ux * d + uz * 0.18, z = f.z + uz * d - ux * 0.18;
          leCerceau.position.set(x, hauteurFine(x, z) + 0.3 + Math.max(0, f.y - hauteurFine(f.x, f.z)), z);
          leCerceau.rotation.set(0, cap + Math.PI / 2, 0);
          leCerceau.rotateZ(-roule);
        };
        const roles = [[f, course(2.1)]];
        if (g) roles.push([g, course(2.0)]);
        return { lieu: pt(tour[1]), ou: "la grande rue", maj, fin: () => { leCerceau.visible = false; }, roles };
      },
    },
    {
      id: "colporteur", nom: "Le colporteur et ses élixirs", heures: [9, 17], poids: 1.3, rare: 3, sec: true,
      monter() {
        const q = libre("le colporteur");
        if (!q) return null;
        const dire = ["Élixir du docteur Kaf ! Remède à tout !", "Un dollar la fiole ! Guérit la toux, le mal de dents, la mélancolie !", "Approchez ! Approchez !", "Même les chevaux en redemandent !", "Testé sur le shérif !"];
        // Un client vient voir, un peu après : il s'approche et lui parle.
        const client = unDe(["madame Weeks", "madame Finch", "le banquier", "le poivrot", "le maçon 2"].map((n) => libre(n)).filter(Boolean)) || null;
        const ici = pt("colporteur");
        // La carriole : devant lui, poussée par les bras, ses roues tournent ; à l'arrêt, elle se pose et l'arrête le perso.
        let cap = 0, pose = false, bloquee = false;
        const maj = (dt) => {
          const vu = !q.cache && q.fondu > 0.05 && q.programme;
          laCarriole.visible = vu;
          if (!vu) { solCarriole.minX = solCarriole.maxX = 1e9; return; }
          const v = Math.hypot(q.vx, q.vz);
          // Elle tourne avec lui, sans à-coup (une demi-seconde pour un quart de tour).
          if (v > 0.15) { const e = ((Math.atan2(q.vz, q.vx) - cap + Math.PI * 3) % (Math.PI * 2)) - Math.PI; cap += Math.max(-dt * 3, Math.min(dt * 3, e)); }
          const x = q.x + Math.cos(cap) * 1.45, z = q.z + Math.sin(cap) * 1.45;
          laCarriole.position.set(x, hauteurFine(x, z), z);
          laCarriole.rotation.y = -cap + Math.PI;
          for (const r of laCarriole.userData.roues) r.rotation.z += (v * dt) / 0.5;
          pose = v < 0.05 && q.tache?.quoi === "geste";
          if (pose) {
            const c = Math.cos(cap), s = Math.sin(cap), a = [x - c * 0.75, z - s * 0.75], b = [x + c * 0.65, z + s * 0.65], nx = -s * 0.5, nz = c * 0.5;
            solCarriole.poly = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
            solCarriole.minX = Math.min(a[0], b[0]) - 0.6; solCarriole.maxX = Math.max(a[0], b[0]) + 0.6; solCarriole.minZ = Math.min(a[1], b[1]) - 0.6; solCarriole.maxZ = Math.max(a[1], b[1]) + 0.6;
            solCarriole.y0 = hauteurFine(x, z) - 0.5; solCarriole.y1 = hauteurFine(x, z) + 1.6;
          } else solCarriole.minX = solCarriole.maxX = 1e9;
          // Posée (il est arrivé à son coin), elle arrête aussi les passants : ils en font le tour. Pas à chaque piétinement : tant qu'il y est.
          const garee = pose || (bloquee && q.arrive && !q.chemin && q.tache?.quoi === "geste");
          if (garee !== bloquee) { bloquee = garee; G.bloquer?.("carriole", garee ? solCarriole.poly.map((p) => [...p]) : null, 0.5); }
        };
        const roles = [[q, [
          // Il s'arrête au bord de la rue, la carriole tournée vers les passants.
          T("colporteur", "geste", 150, 240, { precis: true, face: [ici[0] - 3, ici[1] + 2], dire, tDire: 7, portee: 30 }),
          T("sortieEst", "cacher", 300, 600, { finScene: true }),
        ]]];
        if (client) roles.push([client, [T("colporteur", "attendre", 18, 30, { precis: true, face: ici }), T(() => [q.x + 1.1, q.z + 0.6], "parler", 10, 16, { precis: true })]]);
        return { lieu: ici, ou: "devant le barbier", maj, fin: () => { laCarriole.visible = false; solCarriole.minX = solCarriole.maxX = 1e9; G.bloquer?.("carriole", null); }, roles };
      },
    },
    {
      id: "precheur", nom: "Le prêcheur au carrefour", heures: [10, 19], poids: 1, rare: 3, sec: true,
      monter() {
        const q = libre("le prêcheur");
        if (!q) return null;
        const dire = ["Repentez-vous !", "Le désert est grand, mes frères, mais le Seigneur est plus grand !", "Le whisky est l'eau du diable !", "Shérif ! Vous aussi, repentez-vous !", "La fin est proche ! Enfin… assez proche.", "Amen !"];
        const ici = pt("precheur");
        const ecoute = unDe(["le poivrot", "madame Finch", "le maçon", "l'épicier"].map((n) => libre(n)).filter(Boolean)) || null;
        const roles = [[q, [T("precheur", "geste", 120, 200, { objet: "bible", precis: true, face: devant("precheur", 3), dire, tDire: 6, portee: 34 }), T("sortieSud", "cacher", 300, 600, { finScene: true })]]];
        if (ecoute) roles.push([ecoute, [T([ici[0] + hasard(-1.5, 1.5), ici[1] - 3.2], "geste", 25, 45, { precis: true, face: ici, dire: ecoute.nom === "le poivrot" ? ["Amen ! Hic.", "Moi, je me repens tous les matins."] : ["Hmm.", "Il n'a pas tort."], tDire: 14 })]]);
        return { lieu: ici, ou: "le carrefour", roles };
      },
    },
    {
      id: "mesures", nom: "Le croque-mort prend des mesures", heures: [9, 19], poids: 0.9,
      monter(corps) {
        const q = libre("le croque-mort");
        if (!q) return null;
        // Qui mesurer : quelqu'un d'assis ou qui attend, pas trop loin ; ou le perso, s'il traîne près de chez lui sans bouger.
        const pompes = pt("pompesPorche");
        const immobile = Math.hypot(corps.vx, corps.vz) < 0.2 && !corps.abord && Math.hypot(corps.x - pompes[0], corps.z - pompes[1]) < 28;
        const cibles = G.liste.filter((o) => o !== q && !o.cache && !o.chemin && !o.seuil && !o.programme && o.arrive && !o.voyage && Math.hypot(o.x - pompes[0], o.z - pompes[1]) < 55);
        const c = immobile && Math.random() < 0.5 ? null : unDe(cibles);
        if (!c && !immobile) return null;
        const lui = () => (c ? [c.x, c.z] : [corps.x, corps.z]);
        const ici = () => { const [x, z] = lui(), dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1; return [x + (dx / d) * 0.95, z + (dz / d) * 0.95]; };
        const dire = c ? ["Ne bougez pas.", "Un mètre trente… et des poussières.", "Je prends note. Pour plus tard.", "Simple formalité."] : ["Vous, je vous fais un prix.", "Un mètre trente. Je note.", "Ne bougez pas, c'est pour le catalogue."];
        const reagit = c ? () => { c.f.mimique(5, performance.now(), 2200); c.oeilVise = [q.x, q.z]; c.tOeil = 6; } : null;
        return { lieu: lui(), ou: c ? `auprès de ${c.nom}` : "auprès du perso", roles: [[q, [
          T(ici, "geste", 8, 12, { objet: "metre", precis: true, face: lui, dire, tDire: 4, arrivee: reagit }),
          T("porte:pompes", "dedans", 60, 140, { finScene: true }),
        ]]] };
      },
    },
    {
      id: "visite", nom: "Le docteur en visite", heures: [9, 18], poids: 0.9,
      monter() {
        const q = libre("le docteur");
        if (!q) return null;
        const [k, quoi] = unDe([["maisonE1", "cacher"], ["maisonSPorche", "cacher"], ["porte:hotel", "dedans"], ["maisonNPorche", "cacher"]]);
        return { lieu: pt(k), ou: k, roles: [[q, [T(k, quoi, 40, 80, { objet: "sacoche" }), T("porte:docteur", "dedans", 60, 140, { objet: "sacoche", finScene: true })]]] };
      },
    },
    {
      id: "commerages", nom: "Deux voisins bavardent", heures: [8, 19], poids: 1,
      monter() {
        const paires = [["madame Finch", "madame Weeks"], ["le banquier", "le docteur"], ["l'épicier", "le forgeron"], ["le chef de gare", "le palefrenier"], ["madame Weeks", "la blanchisseuse"]];
        const p = paires.filter(([a, b]) => libre(a) && libre(b));
        if (!p.length) return null;
        const [a, b] = unDe(p);
        const k = unDe(["magasinPorche", "banquePorche", "hotelBanc", "carrefour", "rue3", "maisonSPorche"]);
        return { lieu: pt(k), ou: k, roles: [[libre(a), [T(k, "parler", 80, 140)]], [libre(b), [T(k, "parler", 80, 140)]]] };
      },
    },
    {
      id: "chien", nom: "Un chien suit quelqu'un", heures: [7, 20], poids: 0.8,
      monter() {
        const chiens = (betes?.chiens || []).filter((c) => c.etat !== "suit" && c.etat !== "aboie" && c.etat !== "accompagne");
        const marcheurs = G.liste.filter((q) => q.chemin && !q.cache && !q.voyage && q.chemin.length > 2);
        if (!chiens.length || !marcheurs.length) return null;
        const q = unDe(marcheurs);
        const c = chiens.reduce((m, c) => (Math.hypot(c.c.x - q.x, c.c.z - q.z) < Math.hypot(m.c.x - q.x, m.c.z - q.z) ? c : m));
        if (Math.hypot(c.c.x - q.x, c.c.z - q.z) > 40) return null;
        return { lieu: [q.x, q.z], ou: `derrière ${q.nom}`, roles: [], lancer: () => betes.accompagner?.(c, q, hasard(45, 90)), finie: () => c.etat !== "accompagne" };
      },
    },
    // ---- le soir et la nuit
    {
      id: "fetards", nom: "Les fêtards sortent du saloon", heures: [21, 2], poids: 1.2, rare: 1.5,
      monter() {
        const ns = ["le forgeron", "le maçon 2", "l'épicier", "le docteur"].filter((n) => libre(n, true));
        if (ns.length < 2) return null;
        const [a, b] = [ns.splice(Math.floor(Math.random() * ns.length), 1)[0], unDe(ns)];
        const qa = libre(a, true), qb = libre(b, true);
        const dire = ["♪ Oh my darling, Clementine… ♪", "Hic !", "Chut ! Le shérif…", "Encore une !", "Je t'aime, toi, tu sais.", "♪ … lost and gone forever… ♪"];
        const ici = pt("saloonSud");
        return { lieu: ici, ou: "devant le saloon", roles: [
          [qa, [T("porte:saloon", "dedans", 1, 2), T("saloonSud", "geste", 25, 40, { titube: true, face: () => [qb.x, qb.z], dire, tDire: 5, mimiques: [1, 9], lanterne: true })]],
          [qb, [T("porte:saloon", "dedans", 2, 4), T([ici[0] + 1.2, ici[1] + 0.4], "geste", 25, 40, { titube: true, face: () => [qa.x, qa.z], dire, tDire: 6, mimiques: [1] })]],
        ] };
      },
    },
    {
      id: "nuitDocteur", nom: "On vient chercher le docteur, la nuit", heures: [22, 4], poids: 0.8, rare: 5,
      monter() {
        const t = libre("le télégraphiste"), d = libre("le docteur", true);
        if (!t || !d) return null;
        const k = unDe(["maisonE1", "maisonSPorche", "maisonNPorche"]);
        return { lieu: pt("docteurPorche"), ou: "le dispensaire", roles: [
          [t, [T("porte:docteur", "attendre", 6, 10, { vit: 2.3, lanterne: true, crie: ["Docteur ! Docteur !"], tDire: 3, portee: 30 }), T("porte:poste", "dedans", 300, 600, { lanterne: true, finScene: true })]],
          [d, [T("porte:docteur", "dedans", 10, 14), T(k, "cacher", 60, 120, { objet: "sacoche", lanterne: true }), T("porte:docteur", "dedans", 300, 600, { lanterne: true, finScene: true })]],
        ] };
      },
    },
    {
      id: "poivrot", nom: "Le poivrot cherche sa maison", heures: [22, 2], poids: 1, rare: 1.5,
      monter() {
        const q = libre("le poivrot", true);
        if (!q) return null;
        const crie = ["Où… où j'habite, moi ?", "Hic !", "C'est pas cette rue-là…", "Bonsoir, madame la lanterne."];
        return { lieu: pt("rue2"), ou: "la grande rue", roles: [[q, ["rue1", "rue2", "rue3", "rue2", "carrefour"].map((k, i) => T(k, i === 4 ? "attendre" : "courir", 2, 6, { titube: true, vit: 0.7, crie, tDire: 6, portee: 26 }))]] };
      },
    },
    {
      id: "veillee", nom: "La veillée sur un banc", heures: [20, 23], poids: 1, rare: 1.5,
      monter() {
        const q = ["madame Weeks", "le banquier", "l'épicier", "le croque-mort", "le maçon"].map((n) => libre(n, true)).filter(Boolean);
        const xGare = pt("gareQuaiPorte")[0] + 2;
        const s = unDe(G.sieges.filter((s) => !s.pris && s.dossier && s.x > xGare));
        if (!q.length || !s) return null;
        const p = unDe(q);
        return { lieu: [s.x, s.z], ou: "un banc", avant: () => { s.pris = p; }, roles: [[p, [T([s.x, s.z], "geste", 120, 240, { siege: s, lanterne: true, dire: ["Belle nuit.", "Écoute les coyotes.", "Pas un nuage.", "Demain, il fera chaud."], tDire: 14 })]]] };
      },
    },
    {
      id: "insomnie", nom: "Le chef de gare veille sur le quai", heures: [22, 5], poids: 0.8, rare: 1.5,
      monter() {
        const q = libre("le chef de gare", true);
        if (!q) return null;
        return { lieu: pt("quai2"), ou: "le quai", roles: [[q, [T("quai2", "geste", 90, 160, { lanterne: true, face: devant("quai2", 4) }), T("porte:gare", "dedans", 300, 600, { finScene: true })]]] };
      },
    },
  ];
  const PAR_ID = Object.fromEntries(CATALOGUE.map((s) => [s.id, s]));

  // ---- l'état : les scènes en cours, quand chacune et chaque lieu se sont joués pour la dernière fois, et le journal (pour le relevé du banc).
  const actives = [];
  const finieA = new Map(), lieuA = [];
  const journal = [], releve = [];
  let horloge = 0, tDernier = -1e9, tChoix = 0, tReleve = 0, aQuaiAvant = false, roueBloquee = false;

  function lancer(s, m, force = false) {
    const sc = { s, id: s.id, nom: s.nom, x: m.lieu[0], z: m.lieu[1], ou: m.ou, debut: horloge, maj: m.maj, fin: m.fin, finie: m.finie, acteurs: new Set(), force };
    m.avant?.();
    for (const [q, taches] of m.roles) {
      occupes.add(q);
      sc.acteurs.add(q);
      G.donner(q, taches, () => { sc.acteurs.delete(q); occupes.delete(q); });
    }
    m.lancer?.();
    actives.push(sc);
    tDernier = horloge;
    journal.push({ t: Math.round(horloge), h: Number(G.heure.toFixed(2)), id: s.id, nom: s.nom, ou: m.ou, x: Math.round(m.lieu[0]), z: Math.round(m.lieu[1]), acteurs: m.roles.map(([q]) => q.nom) });
    return sc;
  }
  function terminer(sc, i) {
    sc.fin?.();
    for (const q of sc.acteurs) { G.annuler(q); }
    actives.splice(i, 1);
    finieA.set(sc.id, horloge);
    lieuA.push({ x: sc.x, z: sc.z, t: horloge });
    const e = journal.findLast((j) => j.id === sc.id && j.fin === undefined);
    if (e) e.fin = Math.round(horloge);
  }
  // Ce qui compte : à moins de rayon du perso, ou n'importe où s'il est loin de tout.
  const proche = (sc, corps) => Math.hypot(sc.x - corps.x, sc.z - corps.z) < REGLAGES_VIE.rayon.v;
  // Le poids d'une scène là où elle se jouerait : mieux à bonne distance (on la découvre en marchant), moins sous le nez ou très loin, et pas dans un coin qui vient de servir.
  function poidsLieu(x, z, corps) {
    const d = Math.hypot(x - corps.x, z - corps.z);
    let w = d < 8 ? 0.45 : d < 65 ? 1 : d < 120 ? 0.45 : 0.15;
    for (const l of lieuA) if (horloge - l.t < REGLAGES_VIE.reposLieu.v && Math.hypot(l.x - x, l.z - z) < 12) w *= 0.15;
    for (const a of actives) if (Math.hypot(a.x - x, a.z - z) < 12) w *= 0.05;
    return w;
  }
  function choisir(corps, filtre) {
    const h = G.heure, pluie = G.pluie > 0.2;
    const essais = [];
    for (const s of CATALOGUE) {
      if (!filtre(s) || actives.some((a) => a.id === s.id) || !dansHeure(h, ...s.heures) || (s.sec && pluie)) continue;
      // Pas dans ses dernières minutes : la veillée lancée à 22 h 58 s'installait sur son banc passé 23 h.
      if (!dansHeure((h + REGLAGES_VIE.finFenetre.v / 60) % 24, ...s.heures)) continue;
      if (horloge - (finieA.get(s.id) ?? -1e9) < REGLAGES_VIE.repos.v * (s.rare ?? 1)) continue;
      const m = s.monter(corps);
      if (!m) continue;
      // La lassitude : chaque fois qu'elle s'est jouée dans l'heure, elle pèse moins (les autres passent avant).
      let vues = 0;
      for (let i = journal.length - 1; i >= 0 && horloge - journal[i].t < 3600; i -= 1) if (journal[i].id === s.id) vues += 1;
      const w = (s.poids || 1) * poidsLieu(m.lieu[0], m.lieu[1], corps) * REGLAGES_VIE.lassitude.v ** vues;
      if (w > 0) essais.push([s, m, w]);
    }
    if (!essais.length) return null;
    let t = Math.random() * essais.reduce((a, e) => a + e[2], 0);
    for (const e of essais) { t -= e[2]; if (t <= 0) return e; }
    return essais[essais.length - 1];
  }

  return {
    REGLAGES_VIE, CATALOGUE, actives, journal, releve, accessoires: { cerceau: leCerceau, carriole: laCarriole, damier: leDamier, roue: laRoue },
    // Pour les essais et les images : lancer une scène tout de suite, quoi qu'il en soit. Rend la scène, ou null si ses acteurs ne sont pas libres.
    forcer(id, corps) {
      const s = PAR_ID[id];
      if (!s) return null;
      const m = s.monter(corps);
      return m ? lancer(s, m, true) : null;
    },
    maj(dt, now, corps) {
      horloge += dt;
      VIE.heure = G.heure;
      if (!G.pret) return;
      // La roue couchée devant la forge : on en fait le tour (la carte des chemins est prête).
      if (!roueBloquee) { roueBloquee = true; const { x, z } = laRoue.position; G.bloquer?.("roue", Array.from({ length: 8 }, (_, k) => [x + Math.cos((k * Math.PI) / 4) * 0.62, z + Math.sin((k * Math.PI) / 4) * 0.62]), 0.4); }
      // Les accessoires suivent leurs acteurs ; une scène finit quand tous ont fini, ou au bout du compte.
      for (let i = actives.length - 1; i >= 0; i -= 1) {
        const sc = actives[i];
        sc.maj?.(dt);
        const fini = sc.finie ? sc.finie() : sc.acteurs.size === 0;
        // Ses heures sont passées (la veillée, à 23 h) : chacun rend la main à sa journée, qui le ramène chez lui. Sauf celle qu'on a lancée exprès.
        const horsHeures = !sc.force && !dansHeure(G.heure, ...sc.s.heures);
        if (fini || horsHeures || horloge - sc.debut > REGLAGES_VIE.dureeMax.v || (sc.s.sec && G.pluie > 0.2 && !sc.arretee)) {
          if (!fini && sc.s.sec && G.pluie > 0.2) { sc.arretee = true; for (const q of sc.acteurs) G.annuler(q); continue; }
          terminer(sc, i);
        }
      }
      // Le train entre en gare : le courrier, et le crieur, passent avant tout.
      const aQuai = train.etat === "arret" && train.cible === 0;
      if (aQuai && !aQuaiAvant) for (const id of ["courrier", "crieur"]) {
        if (actives.length >= scenesVoulues(G.heure) + 1) break;
        const e = choisir(corps, (s) => s.id === id);
        if (e) lancer(e[0], e[1]);
      }
      aQuaiAvant = aQuai;
      // Faut-il une scène de plus ? On regarde deux fois par seconde.
      tChoix -= dt;
      if (tChoix <= 0) {
        tChoix = 0.5;
        const voulu = scenesVoulues(G.heure), ici = actives.filter((a) => proche(a, corps)).length;
        if (ici < voulu && actives.length < voulu + 1 && horloge - tDernier >= REGLAGES_VIE.intervalle.v) {
          const e = choisir(corps, (s) => !s.train);
          if (e) lancer(e[0], e[1]);
          else tDernier = horloge - REGLAGES_VIE.intervalle.v + 3;
        }
      }
      // Le relevé, toutes les dix secondes : combien de scènes, où, et combien de gens dehors autour du perso.
      tReleve -= dt;
      if (tReleve <= 0) {
        tReleve = 10;
        const dehors = G.liste.filter((q) => !q.cache && Math.hypot(q.x - corps.x, q.z - corps.z) < REGLAGES_VIE.rayon.v).length;
        releve.push({ t: Math.round(horloge), h: Number(G.heure.toFixed(2)), n: actives.length, ici: actives.filter((a) => proche(a, corps)).length, voulu: scenesVoulues(G.heure), dehors, ids: actives.map((a) => a.id) });
        if (releve.length > 2000) releve.splice(0, 500);
      }
      void now;
    },
  };
}
export { lisse };
