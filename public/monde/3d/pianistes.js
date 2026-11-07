/* Armadillo en 3D — les pianistes du saloon : qui joue, quoi, et quand ; ce que ses mains font ; jusqu'où on l'entend.
   Rien que des nombres, sans Three.js ni son : envies.js et saloon-dedans.js mènent les figurants d'après l'état d'ici, perso.js et tenues.js
   dessinent les mains sur les notes, sons.js envoie la partition et l'écoute au moteur du Kafmonde (sound.js, piano3d), qui la joue telle quelle.
   Une seule source pour la musique et pour les gestes : les mains frappent les notes qu'on entend, à l'instant où on les entend.

   Deux pianistes :
   - l'habituel (le pianiste du Kafmonde 2D, l'œuf vert) : il ne sait qu'un air par série, de ceux qu'on entendait jusqu'ici (Oh! Susanna, Camptown Races,
     Clementine), qu'il joue en boucle, trop fort, en tapant tout, la pédale enfoncée. Lui demander un autre air le lui fait reprendre, plus fort.
     À la quatrième demande, il va bouder au comptoir : plusieurs minutes.
   - le professeur, meilleur : des airs du domaine public, arrangés ici, note à note, comme les jouaient les pianistes de saloon vers 1900 (REPERTOIRE).
   Ils alternent : l'un finit son air, se lève, s'en va ; le piano se tait un moment ; l'autre vient s'asseoir. Le jour (7 h – 18 h), les séries de
   l'habituel sont longues et celles du professeur courtes ; le soir (18 h – 1 h), c'est l'inverse. La nuit (1 h – 7 h), le professeur joue seul ses
   airs lents à une salle presque vide, et l'habituel est couché.
   Personne au piano, pas de musique : elle reprend quand quelqu'un se rassoit (le perso aussi, s'il prend le tabouret laissé libre). */

export const REGLAGES_PIANO = {
  serieLongue: { nom: "Une série de celui dont c'est l'heure (min) : l'habituel le jour, le professeur le soir", v: 7, min: 1, max: 20, pas: 0.5 },
  serieCourte: { nom: "Une série de l'autre (min)", v: 3.5, min: 0.5, max: 15, pas: 0.5 },
  silence: { nom: "Le piano reste muet entre deux pianistes (s)", v: 60, min: 5, max: 600, pas: 5 },
  chasse: { nom: "Chassé, l'habituel ne revient pas avant (min)", v: 5, min: 0.5, max: 30, pas: 0.5 },
  ecart: { nom: "Les durées varient de plus ou moins (part)", v: 0.3, min: 0, max: 0.8, pas: 0.05 },
  fort: { nom: "L'habituel joue plus fort que le professeur (dB)", v: 5, min: 0, max: 12, pas: 0.5 },
  porte: { nom: "Dehors, on n'entend plus rien à (m des battants)", v: 6, min: 1.5, max: 20, pas: 0.5 },
  etouffe: { nom: "Sur le porche, le piano étouffé (Hz)", v: 1400, min: 300, max: 6000, pas: 50 },
};

// ---------------------------------------------------------------------------------------- les airs
/* melodie : [note MIDI, durée en temps], 0 pour un silence (le format de RAGS, sound.js) ; accords : un par mesure, ou plusieurs séparés par « : »
   qui se partagent la mesure ; « N » : pas d'accord, la main gauche double la mélodie deux octaves plus bas (l'introduction de The Entertainer).
   gauche : ce que fait la main gauche (voir GAUCHE). coda : jouée une fois, après la dernière reprise. */
const SUSANNA_A = [[71, 0.5], [74, 0.5], [74, 0.75], [76, 0.25], [74, 0.5], [71, 0.5], [67, 0.75], [69, 0.25]];
const CAMPTOWN_A = [[74, 0.5], [74, 0.5], [71, 0.5], [74, 0.5], [76, 0.5], [74, 0.5], [71, 1]];
// The Entertainer : deux phrases de la première partie ; P1 revient deux fois, la seconde finit sur le do.
const ENT_P1 = [[64, 0.25], [72, 0.5], [64, 0.25], [72, 0.5], [64, 0.25], [72, 1.25], [72, 0.25], [74, 0.25], [75, 0.25], [76, 0.25], [72, 0.25], [74, 0.25], [76, 0.5], [71, 0.25], [74, 0.75]];
const ENT_P2 = [[64, 0.25], [72, 0.5], [64, 0.25], [72, 0.5], [64, 0.25], [72, 1.25], [69, 0.25], [67, 0.25], [66, 0.25], [69, 0.25], [72, 0.25], [76, 0.5], [74, 0.25], [72, 0.25], [69, 0.25], [74, 0.5]];
const ENT_LEVE = [[62, 0.25], [63, 0.25]];
const GALOP = [[72, 1], [74, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [79, 1], [79, 1], [79, 0.5], [81, 0.5], [76, 0.5], [77, 0.5], [74, 1],
  [74, 1], [74, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [84, 0.5], [83, 0.5], [81, 0.5], [79, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [72, 1]];
const DAISY = [[79, 3], [76, 3], [72, 3], [67, 3], [69, 1], [71, 1], [72, 1], [69, 2], [72, 1], [67, 6],
  [74, 3], [79, 3], [76, 3], [72, 3], [69, 1], [71, 1], [72, 1], [74, 2], [76, 1], [74, 6]];
const ALS_FIN = [[72, 1.5], [69, 0.5], [69, 1], [65, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1], [65, 1.5], [62, 0.5], [62, 1], [60, 1]];

export const AIRS = {
  // L'habituel : les trois airs du piano du Kafmonde (sound.js, RAGS), tels quels.
  susanna: { nom: "Oh! Susanna", auteur: "Stephen Foster, 1848", bpm: 116, temps: 2, gauche: "pompe", accords: "G G G G D7 G G D7 G C C G D7 G G D7 G", melodie: [
    [0, 1], [67, 0.5], [69, 0.5],
    ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [69, 1], [67, 0.5], [69, 0.5],
    ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [69, 0.5], [67, 2],
    [72, 1], [72, 1], [76, 0.5], [76, 1.5], [74, 0.5], [74, 0.5], [71, 0.5], [67, 0.5], [69, 1.5], [67, 0.25], [69, 0.25],
    ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [69, 0.5], [67, 2],
  ] },
  camptown: { nom: "Camptown Races", auteur: "Stephen Foster, 1850", bpm: 132, temps: 2, gauche: "pompe", accords: "G G D7 D7 G G D7 G G G C G G G D7 G", melodie: [
    ...CAMPTOWN_A, [71, 0.5], [69, 1.5], [71, 0.5], [69, 1.5],
    ...CAMPTOWN_A, [69, 0.5], [69, 0.5], [71, 0.5], [69, 0.5], [67, 1.5], [0, 0.5],
    [67, 0.75], [67, 0.25], [71, 0.5], [74, 0.5], [79, 2], [76, 0.75], [76, 0.25], [79, 0.5], [76, 0.5], [74, 1.5], [71, 0.5],
    [74, 0.5], [74, 0.5], [71, 0.25], [71, 0.25], [74, 0.25], [74, 0.25], [76, 0.5], [74, 0.5], [71, 0.5], [71, 0.25], [71, 0.25],
    [69, 0.5], [69, 0.5], [71, 0.5], [69, 0.5], [67, 2],
  ] },
  clementine: { nom: "Oh My Darling, Clementine", auteur: "air traditionnel, 1884", bpm: 138, temps: 3, gauche: "pompe", accords: "G G G G D7 D7 G D7 G", melodie: [
    [0, 2], [67, 0.75], [67, 0.25],
    [67, 1], [62, 1], [71, 0.75], [71, 0.25], [71, 1], [67, 1], [67, 0.75], [71, 0.25],
    [74, 1.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 2], [69, 0.75], [71, 0.25],
    [72, 1], [72, 1], [71, 0.75], [69, 0.25], [71, 1], [67, 1], [67, 0.75], [71, 0.25],
    [69, 1], [62, 1], [66, 0.75], [69, 0.25], [67, 3],
  ] },
  /* Le professeur. Joplin marque « pas vite » : 80 à la noire. L'introduction en octaves, des deux mains ; puis la main gauche en stride : la basse
     (en octave) sur le temps, l'accord sur le contretemps. */
  entertainer: { nom: "The Entertainer", auteur: "Scott Joplin, 1902", bpm: 80, temps: 2, gauche: "stride", reprises: 2,
    accords: "N N N G7 C C C:G7 C C C:D7 Am:D7 G:G7 C C C:G7 C C C C:G7 C", melodie: [
      [86, 0.25], [88, 0.25], [84, 0.25], [81, 0.5], [83, 0.25], [79, 0.5],
      [74, 0.25], [76, 0.25], [72, 0.25], [69, 0.5], [71, 0.25], [67, 0.5],
      [62, 0.25], [64, 0.25], [60, 0.25], [57, 0.5], [59, 0.25], [57, 0.25], [56, 0.25],
      [55, 1], [0, 0.5], ...ENT_LEVE,
      ...ENT_P1, [72, 1.5], ...ENT_LEVE,
      ...ENT_P2, [74, 1.5], ...ENT_LEVE,
      ...ENT_P1, [72, 1.5], ...ENT_LEVE,
      ...ENT_P1, [72, 1], [0, 1],
    ] },
  // Le galop des Enfers d'Orphée aux Enfers : le cancan des salles de bal. La seconde fois, la mélodie en octaves.
  galop: { nom: "Galop infernal (le cancan)", auteur: "Jacques Offenbach, 1858", bpm: 144, temps: 2, gauche: "stride", reprises: 3,
    accords: "C:G7 C C G7 G7 C G7 C C:G7 C C G7 G7 C G7 C", melodie: [...GALOP, ...GALOP] },
  // La valse de la bicyclette : la main gauche en « oum-pa-pa ».
  daisy: { nom: "Daisy Bell", auteur: "Harry Dacre, 1892", bpm: 168, temps: 3, gauche: "valse", reprises: 2,
    accords: "C C C C F D7 G G7 G7 G7 C C D7 D7 G G7", melodie: DAISY, coda: { accords: "C C", melodie: [[72, 6]] } },
  // Le vieil air de violon (Zip Coon, 1834), sa première partie : la pompe, vite.
  dinde: { nom: "Turkey in the Straw", auteur: "air traditionnel, 1834", bpm: 120, temps: 2, gauche: "pompe", reprises: 3,
    accords: "C C F C C C G7 C", melodie: [
      [76, 0.5], [74, 0.5], [72, 0.5], [74, 0.5], [76, 0.5], [72, 0.5], [76, 0.5], [79, 0.5], [81, 0.5], [79, 0.5], [81, 0.5], [83, 0.5], [84, 0.5], [84, 0.5], [83, 0.5], [81, 0.5],
      [79, 0.5], [76, 0.5], [72, 0.5], [74, 0.5], [76, 0.5], [74, 0.5], [76, 0.5], [72, 0.5], [69, 0.5], [72, 0.5], [72, 0.5], [71, 0.5], [72, 1], [0, 1],
    ] },
  // L'air de la fin de soirée : lent, la main gauche en arpèges, la pédale à chaque demi-mesure.
  auld: { nom: "Auld Lang Syne", auteur: "air traditionnel écossais", bpm: 66, temps: 4, gauche: "ballade", reprises: 2,
    accords: "F C7:F F Bb F C7:F Bb:Bb:Bb:C7 F:F:F:Bb F C7:C7:C7:Bb F Bb F C7:F Bb:Bb:Bb:C7 F", melodie: [
      [65, 1.5], [65, 0.5], [65, 1], [69, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1], [65, 1.5], [65, 0.5], [69, 1], [72, 1], [74, 3], [74, 1],
      ...ALS_FIN, [65, 3], [74, 1],
      [72, 1.5], [69, 0.5], [69, 1], [65, 1], [67, 1.5], [65, 0.5], [67, 1], [74, 1], [72, 1.5], [69, 0.5], [69, 1], [72, 1], [74, 3], [77, 1],
      ...ALS_FIN, [65, 3], [60, 1],
    ] },
};
export const REPERTOIRE = {
  habituel: ["susanna", "camptown", "clementine"],
  second: ["entertainer", "daisy", "galop", "dinde", "auld"],
  // La nuit, le professeur ne joue que ses airs lents.
  nuit: ["auld", "daisy"],
  // Le perso au tabouret : un air facile, de ceux de l'habituel.
  joueur: ["susanna", "clementine", "camptown"],
};

// ---------------------------------------------------------------------------------------- les accords
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITES = { "": [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], 6: [0, 4, 7, 9], maj7: [0, 4, 7, 11], aug: [0, 4, 8] };
export function accord(nom) {
  if (!nom || nom === "N") return null;
  const r = /^([A-G])([#b]?)(.*)$/.exec(nom);
  const iv = r && QUALITES[r[3]];
  if (!iv) throw new Error(`accord inconnu : ${nom}`);
  const racine = (NOTE[r[1]] + (r[2] === "#" ? 1 : r[2] === "b" ? -1 : 0) + 12) % 12;
  return { nom, racine, iv, pcs: iv.map((i) => (racine + i) % 12) };
}
// La basse : la fondamentale, de do1 à si1 (MIDI 36 à 47) ; la quinte pour le deuxième temps, au plus près.
const basse = (a) => 36 + a.racine;
const quinte = (a) => { const q = basse(a) + a.iv[2]; return q > 47 ? q - 12 : q; };
// L'accord du contretemps, serré autour du la grave (de fa2 à mi3).
const plaque = (a) => a.pcs.map((pc) => 53 + ((pc - 5 + 12) % 12)).sort((x, y) => x - y);

// Les mesures d'un air : pour chacune, ses accords (un ou plusieurs, qui se partagent la mesure).
export function mesures(air) {
  return air.accords.trim().split(/\s+/).map((m) => m.split(":").map(accord));
}
export function accordA(air, M, temps) {
  const bar = Math.floor(temps / air.temps + 1e-9), m = M[bar];
  if (!m) return null;
  return m[Math.min(m.length - 1, Math.floor(((temps - bar * air.temps) / air.temps) * m.length + 1e-9))];
}
export const longueurTemps = (air) => mesures(air).length * air.temps;

// ---------------------------------------------------------------------------------------- jouer un air
/* L'interprétation : la même partition, deux mains bien différentes.
   - « fin » (le professeur) : la basse sur le temps, l'accord léger et bref ; la mélodie liée, nuancée (les temps forts un peu plus), une tierce ou une
     sixte dessous sur les notes longues ; à la reprise, la mélodie en octaves.
   - « lourd » (l'habituel) : tout fort, tout égal ; la basse en octave, l'accord à quatre notes, la mélodie à l'octave avec une note de l'accord dessous,
     les notes qui traînent (la pédale enfoncée), et un peu en avance ou en retard sur le temps.
   - « joueur » : le perso, comme le professeur, plus simple et plus doux.
   Rend { n : [t (s), note, durée (s), force (0 à 1), main (0 gauche, 1 droite)] à plat, l : sa longueur (s) }. */
const GAUCHE = {
  // [moment dans la mesure (en temps), ce qu'on joue : B la basse, Q la quinte, C l'accord]
  stride: { 2: [[0, "B"], [0.5, "C"], [1, "Q"], [1.5, "C"]] },
  pompe: { 2: [[0, "B"], [1, "C"]], 3: [[0, "B"], [1, "C"], [2, "C"]], 4: [[0, "B"], [1, "C"], [2, "Q"], [3, "C"]] },
  valse: { 3: [[0, "B"], [1, "C"], [2, "C"]] },
  ballade: { 4: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((t, i) => [t, `A${[0, 1, 2, 3, 0, 1, 2, 3][i]}`]) },
};
function graine(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function hasardDe(g) { let a = g || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function interpreter(id, style = "fin", reprises = AIRS[id]?.reprises ?? 1) {
  const air = AIRS[id];
  const M = mesures(air), b = 60 / air.bpm, L = M.length * air.temps;
  const lourd = style === "lourd", joueur = style === "joueur";
  const h = hasardDe(graine(`${id}:${style}`));
  const ecartT = lourd ? 0.016 : 0.005;
  const notes = [];
  const jouer = (t, m, d, v, main) => { if (m >= 21 && m <= 108) notes.push([Math.max(0, t + (h() - 0.5) * 2 * ecartT), m, d, Math.min(1, v), main]); };
  const motif = (GAUCHE[lourd || joueur ? (air.gauche === "valse" ? "valse" : air.gauche === "ballade" ? "ballade" : "pompe") : air.gauche] || GAUCHE.pompe)[air.temps] || GAUCHE.pompe[air.temps];
  const uneFois = (melodie, Mm, T0, r) => {
    const n = Mm.length;
    // La main gauche, mesure après mesure.
    for (let bar = 0; bar < n; bar += 1) {
      const tb = T0 + bar * air.temps * b;
      const sansAccord = Mm[bar].every((a) => !a);
      if (sansAccord) continue;
      for (const [pos, quoi] of motif) {
        const a = accordA(air, Mm, bar * air.temps + pos);
        if (!a) continue;
        const t = tb + pos * b, fort = pos === 0 ? 1 : 0;
        if (quoi === "B" || quoi === "Q") {
          // Le stride alterne fondamentale et quinte d'un temps à l'autre ; le pompe, d'une mesure à l'autre.
          const mb = quoi === "Q" || (air.gauche !== "stride" && bar % 2 === 1) ? quinte(a) : basse(a);
          if (lourd) { jouer(t, mb, b * 0.95 * 1.35, 1, 0); jouer(t, mb + 12, b * 0.95 * 1.35, 0.9, 0); }
          else if (air.gauche === "stride" && !joueur) { jouer(t, mb, b * 0.42, 0.6 + 0.06 * fort, 0); jouer(t, mb + 12, b * 0.42, 0.5, 0); }
          else jouer(t, mb, b * (air.temps === 3 ? 0.9 : 0.8), joueur ? 0.5 : 0.58 + 0.06 * fort, 0);
        } else if (quoi === "C") {
          const p = plaque(a);
          if (lourd) { for (const m of [...p, p[0] + 12]) jouer(t, m, b * 0.8 * 1.35, 0.85, 0); }
          else for (const m of p) jouer(t, m, b * (air.gauche === "stride" && !joueur ? 0.28 : 0.42), joueur ? 0.32 : 0.36, 0);
        } else {
          // La ballade : la fondamentale, la quinte, l'octave, la dixième, tenues jusqu'à la demi-mesure (la pédale).
          const k = Number(quoi[1]), r0 = basse(a), tons = [r0, r0 + a.iv[2], r0 + 12, r0 + 12 + a.iv[1]];
          const reste = (air.temps / 2) - (pos % (air.temps / 2));
          jouer(t, tons[k], b * reste, (k === 0 ? 0.5 : 0.34) + 0.05 * fort, 0);
        }
      }
    }
    // La main droite.
    let pos = 0, avant = null;
    for (let i = 0; i < melodie.length; i += 1) {
      const [m, d] = melodie[i];
      if (m) {
        const t = T0 + pos * b + (lourd ? -0.01 : 0), dur = d * b;
        const surTemps = Math.abs(pos - Math.round(pos)) < 1e-6, bar0 = Math.abs((pos % air.temps)) < 1e-6;
        const a = accordA(air, Mm, pos);
        if (lourd) {
          jouer(t, m + 12, dur * 1.35, 0.95, 1);
          jouer(t, m, dur * 1.35, 0.78, 1);
          const dessous = a && sousLaNote(m, a, 3, 9);
          if (dessous) jouer(t, dessous, dur * 1.35, 0.62, 1);
        } else {
          // La phrase : un peu plus sur le temps fort, un peu moins sur les notes brèves.
          const v = (joueur ? 0.55 : 0.66) + (bar0 ? 0.08 : surTemps ? 0.04 : 0) - (d < 0.5 ? 0.05 : 0) + (avant && m > avant ? 0.02 : 0);
          jouer(t, m, dur * 0.96, v, 1);
          if (!joueur && r % 2 === 1 && m - 12 >= 55) jouer(t, m - 12, dur * 0.96, v * 0.72, 1);
          else if (!joueur && d >= 1 && a) { const dessous = sousLaNote(m, a, 3, 9); if (dessous) jouer(t, dessous, dur * 0.94, v * 0.62, 1); }
          // L'introduction en octaves : la main gauche double, deux octaves plus bas.
          if (!a && M[Math.floor(pos / air.temps + 1e-9)]?.every((x) => !x)) { jouer(t, m - 12, dur * 0.96, v * 0.8, 1); jouer(t, m - 24, dur * 0.96, v * 0.75, 0); }
        }
        avant = m;
      }
      pos += d;
    }
    return pos;
  };
  let T = 0;
  for (let r = 0; r < reprises; r += 1) { uneFois(air.melodie, M, T, r); T += L * b; }
  if (air.coda) {
    const Mc = air.coda.accords.trim().split(/\s+/).map((m) => m.split(":").map(accord));
    uneFois(air.coda.melodie, Mc, T, 0);
    T += Mc.length * air.temps * b;
  }
  notes.sort((x, y) => x[0] - y[0] || x[4] - y[4] || x[1] - y[1]);
  const n = new Float32Array(notes.length * 5);
  notes.forEach((x, i) => n.set(x, i * 5));
  return { id: `${id}.${style}.${reprises}`, air: id, n, l: T };
}
// La note de l'accord juste sous la mélodie (une tierce, une sixte) : entre de et a demi-tons plus bas.
function sousLaNote(m, a, de, a2) {
  for (let k = de; k <= a2; k += 1) if (a.pcs.includes((m - k + 120) % 12)) return m - k;
  return null;
}

// Les gestes d'une partition : pour chaque main, les instants où elle frappe (les notes jouées ensemble ne font qu'un coup) et la hauteur moyenne.
const gestesFaits = new Map();
export function gestesDe(p) {
  let g = gestesFaits.get(p.id);
  if (g) return g;
  const mains = [[], []];
  for (let i = 0; i < p.n.length; i += 5) {
    const t = p.n[i], m = p.n[i + 1], v = p.n[i + 3], main = p.n[i + 4];
    const l = mains[main], der = l[l.length - 1];
    if (der && t - der[0] < 0.03) { der[1] = (der[1] * der[3] + m) / (der[3] + 1); der[3] += 1; der[2] = Math.max(der[2], v); }
    else l.push([t, m, v, 1]);
  }
  g = mains.map((l) => ({ t: Float64Array.from(l, (x) => x[0]), m: Float32Array.from(l, (x) => x[1]), v: Float32Array.from(l, (x) => x[2]) }));
  gestesFaits.set(p.id, g);
  return g;
}

// ---------------------------------------------------------------------------------------- qui joue, et quand
const partitions = new Map();
export function partition(air, style, reprises) {
  const cle = `${air}.${style}.${reprises}`;
  let p = partitions.get(cle);
  if (!p) { p = interpreter(air, style, reprises); partitions.set(cle, p); }
  return p;
}
const STYLE = { habituel: "lourd", second: "fin", joueur: "joueur" };
const MARCHE = { habituel: 9, second: 12 };
export const nuitEn = (h) => h >= 1 && h < 7;
const soirEn = (h) => h >= 18 || h < 1;

/* L'état, le même pour tout le module (les figurants le lisent, le son aussi).
   etat : « joue » (qui est au piano et joue), « part » (qui se lève et s'en va), « vide » (personne, le piano se tait), « vient » (vient s'asseoir).
   jeu : ce qui est joué, [{ p (la partition), at (son début, ms), fin (ms, Infinity : en boucle) }], l'air en cours puis le suivant. */
export const PIANO = {
  pret: false, etat: "vide", qui: null, part: null, vient: null, t: 0, duree: 0, marche: 0, ms: 0, heure: 12,
  jeu: [], finit: 0, demandes: 0, derniereDemande: -1e12, insiste: 0, chasseJusqua: 0, joueurAssis: false,
  airHabituel: 0, airSecond: 0, dits: [], hasard: Math.random,
};
const ecart = () => 1 + (PIANO.hasard() * 2 - 1) * REGLAGES_PIANO.ecart.v;
const dire = (qui, texte) => { PIANO.dits.push({ qui, texte }); if (PIANO.dits.length > 8) PIANO.dits.shift(); };
// Ce que dure une série : celui dont c'est l'heure joue longtemps, l'autre moins ; la nuit, le professeur seul, ses séries courtes.
function dureeSerie(qui, h) {
  const R = REGLAGES_PIANO;
  const sienne = nuitEn(h) ? false : soirEn(h) ? qui === "second" : qui === "habituel";
  return 60 * (sienne ? R.serieLongue.v : R.serieCourte.v) * ecart();
}
function prochain() {
  const P = PIANO;
  if (nuitEn(P.heure)) return "second";
  const autre = P.dernier === "habituel" ? "second" : "habituel";
  // Chassé, l'habituel attend son heure au comptoir : le professeur rejoue.
  if (autre === "habituel" && P.ms < P.chasseJusqua) return "second";
  return autre;
}
// Le professeur choisit son air : la nuit ses airs lents, sinon le suivant de son répertoire.
function airDuSecond() {
  const P = PIANO, l = nuitEn(P.heure) ? REPERTOIRE.nuit : REPERTOIRE.second;
  P.airSecond = (P.airSecond + 1) % l.length;
  return l[P.airSecond];
}
function lancer(qui, at, air = null) {
  const P = PIANO;
  if (qui === "habituel") {
    const id = air || REPERTOIRE.habituel[P.airHabituel % REPERTOIRE.habituel.length];
    P.jeu = [{ p: partition(id, "lourd", 1), at, fin: Infinity }];
  } else if (qui === "joueur") {
    P.jeu = [{ p: partition(air || REPERTOIRE.joueur[0], "joueur", 1), at, fin: Infinity }];
  } else {
    const p = partition(air || airDuSecond(), "fin", undefined);
    P.jeu = [{ p, at, fin: at + p.l * 1000 }];
  }
}
function commencer(qui, ms) {
  const P = PIANO;
  Object.assign(P, { etat: "joue", qui, vient: null, part: null, t: 0, duree: qui === "joueur" ? Infinity : dureeSerie(qui, P.heure), finit: 0, demandes: 0, insiste: 0 });
  if (qui === "habituel") P.airHabituel += 1;
  lancer(qui, ms + 400);
}
// Il s'arrête de jouer (la musique cesse), se lève, s'en va.
function partir(ms, pourquoi = "fin") {
  const P = PIANO, qui = P.qui;
  P.dernier = qui === "joueur" ? P.dernier : qui;
  Object.assign(P, { etat: "part", part: qui, qui: null, t: 0, marche: MARCHE[qui] ?? 0, jeu: [], finit: 0 });
  // Le silence avant l'autre : plus court s'il a été chassé (la salle attend), plus long la nuit.
  P.duree = REGLAGES_PIANO.silence.v * ecart() * (pourquoi === "chasse" ? 0.6 : 1) * (nuitEn(P.heure) ? 2.5 : 1);
  if (pourquoi === "chasse") P.chasseJusqua = ms + REGLAGES_PIANO.chasse.v * 60000 * ecart();
  void ms;
}
// Le premier instant : quelqu'un joue déjà, depuis un moment (ou, une fois sur cinq, le piano est muet entre deux séries).
function demarrer(ms) {
  const P = PIANO;
  P.pret = true;
  const qui = nuitEn(P.heure) ? "second" : soirEn(P.heure) ? "second" : "habituel";
  if (P.hasard() < 0.2) {
    P.dernier = qui === "habituel" ? "second" : "habituel";
    Object.assign(P, { etat: "vide", qui: null, t: 0, duree: REGLAGES_PIANO.silence.v * P.hasard() });
    return;
  }
  P.airHabituel = Math.floor(P.hasard() * 3);
  P.airSecond = Math.floor(P.hasard() * 5);
  commencer(qui, ms);
  P.t = P.duree * P.hasard() * 0.6;
  // Il en est déjà au milieu d'un air.
  for (const j of P.jeu) { const d = P.hasard() * Math.min(j.p.l, 40) * 1000; j.at -= d; if (Number.isFinite(j.fin)) j.fin -= d; }
}

/* Chaque image (envies.js) : dt en secondes, ms l'heure (ms, celle de performance.timeOrigin + now : la même que le son), heure : l'heure du jeu. */
export function majPiano(dt, ms, heure) {
  const P = PIANO;
  P.ms = ms;
  P.heure = heure;
  if (!P.pret) demarrer(ms);
  P.t += dt;
  if (P.etat === "joue") {
    if (P.qui === "joueur") return;
    // Le professeur : l'air fini, quelques secondes (on applaudit), puis le suivant, sauf si sa série est finie.
    const j = P.jeu[0];
    if (P.qui === "second" && j && ms > j.fin - 2500 && P.jeu.length === 1 && !P.finit) {
      if (P.t >= P.duree) P.finit = j.fin;
      else { const p = partition(airDuSecond(), "fin", undefined), at = j.fin + 2500 + 1500 * P.hasard(); P.jeu.push({ p, at, fin: at + p.l * 1000 }); }
    }
    if (P.jeu.length > 1 && ms >= P.jeu[1].at) P.jeu.shift();
    // L'habituel : sa série finie, il finit le tour de son air et s'arrête.
    if (P.qui === "habituel" && P.t >= P.duree && !P.finit && j) {
      const l = j.p.l * 1000;
      P.finit = j.at + Math.ceil((ms - j.at) / l) * l;
      j.fin = P.finit;
    }
    if (P.finit && ms >= P.finit) partir(ms);
  } else if (P.etat === "part") {
    if (P.t >= P.marche) Object.assign(P, { etat: "vide", part: null, t: 0 });
  } else if (P.etat === "vide") {
    if (P.t >= P.duree && !P.joueurAssis) {
      const qui = prochain();
      Object.assign(P, { etat: "vient", vient: qui, t: 0, marche: MARCHE[qui] });
    }
  } else if (P.etat === "vient") {
    if (P.t >= P.marche) {
      const qui = P.vient;
      commencer(qui, ms);
      dire(qui, qui === "habituel" ? "Me revoilà. Vous m'avez manqué, hein ?" : "Bonsoir. On reprend.");
    }
  }
}

/* On demande un air (F près du piano). L'habituel reprend le sien, du début, plus fort ; à la quatrième demande de suite, il s'en va bouder au comptoir.
   Le professeur passe à l'air suivant et dit lequel. Rend ce qu'il répond. */
export function demanderAir(ms = PIANO.ms) {
  const P = PIANO;
  if (P.etat !== "joue" || !P.qui || P.qui === "joueur") return null;
  if (P.qui === "habituel") {
    P.demandes = ms - P.derniereDemande < 60000 ? P.demandes + 1 : 1;
    P.derniereDemande = ms;
    if (P.demandes >= 4) {
      partir(ms, "chasse");
      return { qui: "habituel", reponse: "chasse", texte: "Bon. Je vais boire un coup. Le piano est à toi." };
    }
    P.insiste = P.demandes;
    const id = P.jeu[0]?.p.air;
    lancer("habituel", ms + 500, id);
    const textes = ["Une autre ? C'est celle-là que je joue.", "Je la reprends. Plus fort, tu l'entendras mieux.", "Encore une, et je m'en vais."];
    return { qui: "habituel", reponse: "reprend", texte: textes[P.demandes - 1] };
  }
  const id = airDuSecond(), a = AIRS[id];
  P.finit = 0;
  lancer("second", ms + 900, id);
  return { qui: "second", reponse: "change", texte: `« ${a.nom} », ${a.auteur}.` };
}
// Le perso prend le tabouret laissé libre, ou le quitte.
export function joueurAuPiano(oui, ms = PIANO.ms) {
  const P = PIANO;
  P.joueurAssis = oui;
  if (oui && !P.qui && (P.etat === "vide" || P.etat === "part")) {
    Object.assign(P, { etat: "joue", qui: "joueur", part: null, t: 0, duree: Infinity, finit: 0 });
    lancer("joueur", ms + 300, REPERTOIRE.joueur[Math.floor(P.hasard() * REPERTOIRE.joueur.length)]);
  } else if (!oui && P.qui === "joueur") {
    // Il se lève : le piano se tait, et l'autre ne tarde pas.
    Object.assign(P, { etat: "vide", qui: null, t: 0, duree: 12 + 10 * P.hasard(), jeu: [] });
  }
}
// Où est chacun : « piano », « marche » (fraction du chemin, de là où il était vers où il va), « bar », « dehors ».
export function ouEst(qui) {
  const P = PIANO;
  if (P.qui === qui) return { ou: "piano" };
  if (P.part === qui) return { ou: "marche", vers: qui === "habituel" ? "bar" : "dehors", k: Math.min(1, P.t / P.marche) };
  if (P.vient === qui) return { ou: "marche", vers: "piano", de: qui === "habituel" ? "bar" : "dehors", k: Math.min(1, P.t / P.marche) };
  if (qui === "habituel") return { ou: nuitEn(P.heure) ? "dehors" : "bar" };
  return { ou: "dehors" };
}

// ---------------------------------------------------------------------------------------- ce que le son reçoit
/* Chaque image : qui joue, ce qu'il joue (l'air, son début, sa fin, en ms), sa force ; et, à l'occasion, les partitions elles-mêmes (en plat, Float32Array),
   quand elles changent et toutes les deux secondes (le Kafmonde peut avoir manqué un message). */
let envoyees = new Set(), compteur = 0;
/* Sa façon de taper fait déjà l'habituel plus fort que le professeur (plus de notes, toutes frappées fort, et qui traînent) : 7 dB de plus, mesurés hors ligne
   (moyenne des airs). On les retire, pour que le réglage dise ce qu'on entend : « fort » dB de plus, et un de plus à chaque fois qu'on lui redemande son air. */
const CHARGE_LOURD = 7;
export function messagePiano() {
  const P = PIANO;
  const qui = P.qui;
  const vol = qui === "habituel" ? REGLAGES_PIANO.fort.v - CHARGE_LOURD + 1.2 * P.insiste : qui === "joueur" ? -2 : 0;
  const m = { qui: qui ? ["", "habituel", "second", "joueur"].indexOf(qui) : 0, jeu: P.jeu.map((j) => [j.p.id, j.at, Number.isFinite(j.fin) ? j.fin : 0]), vol, dur: qui === "habituel" ? 1 : 0 };
  const neuves = P.jeu.filter((j) => !envoyees.has(j.p.id));
  if (neuves.length || compteur++ % 120 === 0) {
    m.airs = {};
    for (const j of P.jeu) { m.airs[j.p.id] = { n: j.p.n, l: j.p.l }; envoyees.add(j.p.id); }
  }
  return m;
}
export function oublierEnvois() { envoyees = new Set(); compteur = 0; }

// ---------------------------------------------------------------------------------------- les gestes
/* Ce que fait le pianiste à l'instant ms : pour chaque main, sa hauteur au-dessus des touches (0 : sur la touche, 1 : levée), où elle est sur le clavier
   (-1 les graves, 1 les aigus), le coup qu'elle vient de donner (1 à l'instant de la note, qui retombe) ; le buste qui balance, la tête qui marque le temps,
   et le regard vers la salle (0 : le clavier, 1 : la salle). Rien quand personne ne joue. */
export function gesteAuPiano(qui, ms) {
  const P = PIANO;
  const j = P.jeu.find((x) => ms >= x.at - 50 && ms < (x.fin || Infinity)) || P.jeu[0];
  if (!j || P.qui !== qui) return null;
  const p = j.p, air = AIRS[p.air], lourd = qui === "habituel";
  let tau = (ms - j.at) / 1000;
  // Avant l'air (il pose les mains), ou entre deux airs (on applaudit, il regarde la salle) : les mains au repos.
  const entre = Number.isFinite(j.fin) && ms >= j.fin, enAttente = tau < 0 || entre;
  tau = ((tau % p.l) + p.l) % p.l;
  const g = gestesDe(p);
  const mains = g.map((h, i) => {
    if (!h.t.length || enAttente) return { haut: 0.35, x: i ? 0.35 : -0.45, coup: 0 };
    let a = 0, z = h.t.length - 1;
    if (tau < h.t[0]) a = -1;
    else { while (a < z) { const c = (a + z + 1) >> 1; if (h.t[c] <= tau) a = c; else z = c - 1; } }
    const i0 = a < 0 ? h.t.length - 1 : a, t0 = a < 0 ? h.t[i0] - p.l : h.t[i0];
    const i1 = (i0 + 1) % h.t.length, t1 = i1 === 0 ? h.t[0] + p.l : h.t[i1];
    const u = tau - t0, w = t1 - tau, ecartN = Math.max(0.05, t1 - t0);
    // Levée entre deux coups, d'autant plus haut qu'on a le temps ; l'habituel lève haut et frappe sec.
    const ampl = Math.min(1, ecartN / (lourd ? 0.28 : 0.4)) * (lourd ? 1 : 0.6);
    const monte = Math.min(1, u / (lourd ? 0.05 : 0.08)), descend = Math.min(1, w / (lourd ? 0.04 : 0.1));
    const haut = ampl * Math.min(monte, descend) ** (lourd ? 0.6 : 1);
    // Où est la main : sur la note jouée, et glisse vers la suivante en l'air.
    const m0 = h.m[i0], m1 = h.m[i1], k = Math.min(1, Math.max(0, (u / ecartN - 0.3) / 0.6));
    const x = Math.max(-1, Math.min(1, (m0 + (m1 - m0) * k * k * (3 - 2 * k) - 64) / 26));
    return { haut, x, coup: Math.exp(-u / (lourd ? 0.06 : 0.09)) * h.v[i0] };
  });
  // Le temps : le buste balance sur deux temps, la tête marque chaque temps (l'habituel, lui, sautille sur chaque temps).
  const beat = (tau * air.bpm) / 60, ph = beat * Math.PI;
  const tete = lourd ? Math.abs(Math.sin(ph)) ** 0.4 : 0.5 + 0.5 * Math.cos(ph * 2);
  const balance = lourd ? 0.025 * Math.sin(ph) : 0.05 * Math.sin(ph / (air.temps === 3 ? 1.5 : 1)) + 0.02 * Math.sin(ms / 2300);
  // Un regard à la salle de temps en temps : 1,2 à 2 s toutes les 7 à 16 s (le même tirage pour une période donnée).
  const per = Math.floor(ms / 11000), r = ((per * 2654435761) >>> 0) / 4294967296, debut = per * 11000 + r * 6000, duree = 1200 + r * 800;
  const x = (ms - debut) / duree;
  const regard = entre ? 1 : x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 0.5 : 0;
  return { mains, tete, balance, regard, lourd, enAttente };
}

// ---------------------------------------------------------------------------------------- jusqu'où on l'entend
/* Ce qu'entend le perso, d'après sa place à lui (pas celle de la caméra). geo : le saloon dans son repère (murs, battants, piano), comme plan.js le donne.
   Dans la salle : plein (un peu moins loin du piano, dans l'aile ou à l'étage). Dehors : par les battants, et un peu au travers des murs près du piano,
   étouffé ; à « porte » mètres des battants, plus rien : rien depuis la grande rue. Dans une autre maison ou à bord du train : rien.
   Rend { k : la part du volume (0 à 1), f : la coupure du filtre (Hz) }. x, z : dans le repère du saloon. */
const lisse = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
function distanceAuPoly(poly, x, z) {
  let d = Infinity;
  for (let i = 0; i < poly.length; i += 1) {
    const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
    d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return d;
}
export function ecoute(geo, x, z, { dedans = false, y = 0 } = {}) {
  const [px, pz] = geo.piano, dPiano = Math.hypot(x - px, z - pz);
  if (dedans) {
    // La salle à double hauteur porte le son partout, jusqu'aux battants (à 12 m du piano) ; dans l'aile et les chambres, un peu moins, un peu sourd.
    const loin = lisse(13, 20, dPiano), haut = y > 2.5 ? 0.15 : 0;
    return { k: 1 - 0.45 * loin - haut, f: 9000 - 5500 * loin - (haut ? 2500 : 0) };
  }
  const R = REGLAGES_PIANO, b = geo.battants;
  const dPorte = Math.hypot(x - b.x, z - b.z);
  // Par les battants : étouffé dès le seuil, de moins en moins, plus rien à « porte » mètres.
  const kPorte = 0.6 * (1 - lisse(0.8, R.porte.v, dPorte));
  // Au travers des murs, collé contre eux, près du piano : à peine.
  const kMur = 0.22 * (1 - lisse(0.3, 2.2, distanceAuPoly(geo.murs, x, z))) * (1 - lisse(6, 12, dPiano));
  const k = Math.max(kPorte, kMur);
  const f = kPorte >= kMur ? R.etouffe.v * (0.7 + 0.6 * (1 - lisse(0.5, 3, dPorte))) : 650;
  return { k: k < 0.004 ? 0 : k, f };
}
