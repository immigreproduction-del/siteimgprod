/* Armadillo en 3D — le relief de Cholla Springs, sans aucun dessin (rien ici ne dépend de Three.js ni de la page).
   La ville est posée à plat dans la plaine de Cholla Springs. x vers l'est, z vers le sud, en mètres. Chaque lieu est à la place que lui donne la carte de RDR1 (LIEUX) :
   au nord la grande falaise par bancs (ESCARPE) et, à son pied, les deux tas de blocs des Twin Rocks ; au nord-nord-est les blocs roses de Hanging Rock ;
   au nord-est les buttes et les arêtes de Pike's Basin ; à l'est la mesa herbeuse de Mescalero et ses chênes, puis MacFarlane's Ranch ;
   au sud-est Coot's Chapel et le lac Don Julio ; au sud Two Crows, le canyon qui descend à la rivière San Luis, Del Lobo Rock les pieds dans l'eau ;
   au sud-ouest la voie vers Mercer Station, Fort Mercer dans sa plaine, Plainview et ses derricks ; à l'ouest Odd Fellow's Rest, Ridgewood Farm, puis Gaptooth Ridge.
   Partout dans la plaine, des tas de gros blocs ronds (les affleurements : de vrais rochers, voir tasDeBlocs) et de l'herbe sèche par plaques (couvert).
   Vu des rues, comme sur les vues plongeantes de RDR2 et de RDR1 (captures 60 et 63) : à l'est, à un demi-kilomètre, une longue falaise continue,
   le rebord des hautes terres de Hennigan's Stead (FALAISE_EST), avec à sa gauche, au nord-est, une grosse colline boisée (COLLINE) ;
   à l'ouest, au-delà de la gare, une plaine de broussailles, puis les collines de Springs, et un horizon lointain presque plat.

   Le calage sur la carte de RDR2 (docs/images/references/62-rdr2-carte-armadillo.webp, 1872 × 1732 px), mesuré à la passe dehors10 (CALAGE) :
   - l'orientation : le nord en haut des deux côtés, sans rotation. Le long de la gare, la voie de la carte est droite nord-sud (x = 724 px, de 880 à
     1140 px) comme la nôtre (x = -66 m) ; la grande rue va d'est en ouest sur les deux ;
   - l'échelle : 1,17 m par pixel. De la voie au bout est de la grande rue, la carte a 116 px et nous 136 m ; du nord des boutiques au sud de la banque,
     52 px et 61 m ; nos bâtiments tombent sur ceux de la carte (la banque en L sur son L, la ruine de biais sur le bâtiment de biais) ;
   - le point d'ancrage : le pixel (724, 1008), la voie au droit de la grande rue, tombe en (-66, 3,3).
   Les lieux relevés jadis sur la carte de RDR1 y tombent à moins de 100 m (Mercer Station, le lac, Coot's Chapel) : ils restent, sauf ceux qu'on voit
   de la ville (Hanging Rock sur la butte, les Twin Rocks). La voie, au sud, et les routes jusqu'à un kilomètre et demi sont relevées sur la carte
   calée (dehors10/outils : chaque trait accroché au milieu du trait sombre de la carte, puis passé en mètres). Au nord, la voie garde son tracé de RDR1
   (l'éperon, le tunnel, la corniche : l'arrivée en train) : la carte de RDR2 la fait monter droit au nord, puis tourner en boucle. */
export const CALAGE = { mParPixel: 1.17, rotation: 0, pixel: [724, 1008], monde: [-66, 3.3] };
// Un point de la carte de RDR2 (en pixels), chez nous (en mètres).
export const depuisLaCarte = ([px, py]) => [(px - CALAGE.pixel[0]) * CALAGE.mParPixel + CALAGE.monde[0], (py - CALAGE.pixel[1]) * CALAGE.mParPixel + CALAGE.monde[1]];

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------------------------------- le bruit
const TABLE = new Float32Array(4096);
{
  let g = 271828;
  for (let i = 0; i < 4096; i += 1) { g = (g * 16807) % 2147483647; TABLE[i] = g / 2147483647; }
}
const h2 = (i, j) => TABLE[((i * 73 + j * 179 + (i >> 3) * 31) & 4095 + 4096) & 4095];
function bruit(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i += 1) {
    s += bruit(x + i * 17.3, y - i * 9.1) * a;
    n += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return s / n;
}

// ---------------------------------------------------------------------------------------- les lieux
/* Relevés sur la carte de RDR1 (Map Genie, ses coordonnées propres), à l'échelle de la ville : environ 8 km par degré de la carte, Armadillo au centre.
   Le pays est à sa vraie place : au nord la grande falaise et les Twin Rocks à son pied ; au nord-nord-est Hanging Rock ; à l'est la mesa de Mescalero,
   Pike's Basin et MacFarlane's Ranch ; au sud-est Coot's Chapel puis le lac Don Julio ; au sud Two Crows, Riley's Charge, le canyon qui descend à la
   rivière San Luis et Del Lobo Rock sur sa rive ; au sud-ouest Mercer Station, Fort Mercer dans sa plaine, Plainview ; à l'ouest Odd Fellow's Rest,
   Ridgewood Farm, puis Gaptooth Ridge.
   Calés sur la carte de RDR2 (CALAGE) : Coot's Chapel au bout de son chemin, Hanging Rock sur la butte que la route du nord-est contourne,
   les Twin Rocks au nord de leur crête de roche, le lac un peu plus à l'est. */
export const LIEUX = {
  chapelle: { x: 410, z: 292, nom: "Coot's Chapel" },
  corbeaux: { x: -222, z: 560, nom: "Two Crows" },
  riley: { x: -167, z: 723, nom: "Riley's Charge" },
  mercer: { x: -851, z: 551.9, nom: "Mercer Station" }, // 2,9 m au sud de l'axe de la voie, comme son quai le veut
  ranch: { x: 1477, z: -238, nom: "MacFarlane's Ranch" },
  pike: { x: 1106, z: -254, nom: "Pike's Basin" },
  cimetiere: { x: -946, z: 93, nom: "Odd Fellow's Rest" },
  ferme: { x: -1362, z: 149, nom: "Ridgewood Farm" },
  fort: { x: -668, z: 1003, nom: "Fort Mercer" },
  pendu: { x: 288, z: -406, nom: "Hanging Rock" },
  jumeauxA: { x: -350, z: -572, nom: "Twin Rocks" },
  jumeauxB: { x: -292, z: -548, nom: "Twin Rocks" },
  crotale: { x: -902, z: -458, nom: "Rattlesnake Hollow" },
  lac: { x: 410, z: 730, nom: "Lake Don Julio" },
  delLobo: { x: 154, z: 1187, nom: "Del Lobo Rock" },
  plainview: { x: -1246, z: 1410, nom: "Plainview" },
  repentance: { x: -1204, z: 847, nom: "Repentance Rock" },
};

/* Les formes : x, z, demi-axes, hauteur, rotation. talus : la largeur de l'éboulis ; cime < 0.7 : un rocher qui finit en pointe ; rond : une colline ;
   bloc : un gros bloc arrondi, posé (les blocs roses de Hanging Rock, de Repentance Rock) : ce sont de vrais rochers (flore.js, pierres), pas du terrain ;
   socle : un bloc qui reste dans le terrain (celui de l'arbre de la corde). */
const FORMES = [
  /* Les Twin Rocks : deux tas de gros blocs ronds, d'une douzaine de mètres, au nord de leur crête de roche (carte de RDR2 : le camp est là,
     au bout du chemin qui fait le tour de la crête). */
  { x: -350, z: -572, rx: 13, rz: 10, h: 12, rot: 0.4, bloc: true, s: 11 },
  { x: -362, z: -558, rx: 8, rz: 6.5, h: 8, rot: 1.2, bloc: true, s: 12 },
  { x: -336, z: -584, rx: 7, rz: 6, h: 6.5, rot: -0.3, bloc: true, s: 13 },
  { x: -368, z: -583, rx: 5.5, rz: 4.5, h: 4.5, rot: 0.2, bloc: true, s: 14 },
  { x: -292, z: -548, rx: 11, rz: 8.5, h: 10.5, rot: -0.3, bloc: true, s: 23 },
  { x: -280, z: -536, rx: 7, rz: 5.5, h: 7, rot: 0.6, bloc: true, s: 24 },
  { x: -305, z: -558, rx: 6, rz: 5, h: 5.5, rot: 1.4, bloc: true, s: 26 },
  /* La crête des Twin Rocks : une arête de roche nord-sud, à trois ou quatre cents mètres au nord-ouest de la gare, de l'autre côté de la voie ;
     les chemins en font le tour (carte de RDR2 : la tache ombrée entre les deux branches de la boucle). */
  { x: -202, z: -390, rx: 26, rz: 100, h: 20, rot: -0.12, talus: 0.8, cime: 0.6, s: 611 },
  { x: -172, z: -296, rx: 22, rz: 38, h: 13, rot: 0.3, talus: 0.8, cime: 0.6, s: 613 },
  /* Hanging Rock : la butte que la route du nord-est contourne (carte de RDR2 : la petite boucle, ses courbes serrées), semée de gros blocs ronds et
     roses ; l'arbre de la corde est sur le plus haut, au sommet. Derrière, au nord-est, la colline boisée (COLLINE, plus bas). */
  { x: 288, z: -406, rx: 24, rz: 18, h: 14, rot: 0.15, talus: 0.7, cime: 0.62, s: 601 },
  { x: 288, z: -397, rx: 9, rz: 7, h: 4.5, rot: 0.3, bloc: true, socle: true, s: 19 },
  { x: 302, z: -417, rx: 6, rz: 5, h: 3.4, rot: 1.1, bloc: true, s: 25 },
  { x: 271, z: -395, rx: 7, rz: 5, h: 3, rot: -0.4, bloc: true, s: 27 },
  { x: 310, z: -393, rx: 5, rz: 4, h: 2.6, rot: 0.8, bloc: true, s: 33 },
  { x: 276, z: -423, rx: 5.5, rz: 4.5, h: 2.8, rot: 0.1, bloc: true, s: 35 },
  { x: 318, z: -411, rx: 8, rz: 6, h: 3.8, rot: 0.6, bloc: true, s: 39 },
  { x: 258, z: -413, rx: 4, rz: 3.5, h: 2.2, rot: 1.4, bloc: true, s: 45 },
  /* Les collines de Springs, à l'ouest, au-delà de la plaine de la gare (carte de RDR2 : les courbes serrées sous « SPRINGS ») : des dos ronds et bas ;
     la route de l'ouest passe au pied de la première, celle de Springs au nord. */
  { x: -420, z: -60, rx: 120, rz: 80, h: 15, rot: 0.3, talus: 1, rond: true, s: 617 },
  { x: -590, z: 10, rx: 100, rz: 60, h: 12, rot: -0.2, talus: 1, rond: true, s: 619 },
  { x: -440, z: -420, rx: 90, rz: 70, h: 14, rot: 0.2, talus: 0.9, rond: true, s: 621 },
  // Au sud de la ville, entre la traverse et la voie : une ondulation large (carte de RDR2 : les courbes autour du « S » d'AUSTIN).
  { x: 45, z: 285, rx: 110, rz: 65, h: 9, rot: 0.25, talus: 0.9, rond: true, s: 623 },
  // Two Crows : un affleurement, à côté de la ruine.
  { x: -184, z: 610, rx: 56, rz: 30, h: 20, rot: 0.25, talus: 0.9, cime: 0.6, s: 29 },
  /* Pike's Basin : des badlands, des arêtes tordues et des buttes rongées entre des ravins, au nord-est, sur les hautes terres, au-dessus de la route
     de MacFarlane. (L'aiguille qui était au bord de la plaine, à 640 m, est partie : la route y monte par la brèche de la falaise.) */
  { x: 880, z: -420, rx: 90, rz: 26, h: 26, rot: 0.5, talus: 0.6, cime: 0.62, s: 241 },
  { x: 1010, z: -350, rx: 70, rz: 22, h: 30, rot: -0.4, talus: 0.6, cime: 0.6, s: 243 },
  { x: 1180, z: -400, rx: 80, rz: 30, h: 34, rot: 0.9, talus: 0.6, s: 247 },
  { x: 1300, z: -470, rx: 60, rz: 40, h: 38, rot: 0.2, talus: 0.6, s: 251 },
  { x: 960, z: -500, rx: 50, rz: 34, h: 32, rot: 1.3, talus: 0.6, s: 257 },
  { x: 1120, z: -520, rx: 64, rz: 22, h: 26, rot: -1.1, talus: 0.6, cime: 0.62, s: 263 },
  // Del Lobo Rock : un gros rocher en falaises, les pieds dans la rivière, le dessus plat un peu plus haut que la rive.
  { x: 154, z: 1187, rx: 46, rz: 30, h: 50, rot: 0.5, talus: 0.35, s: 37, piedsDansLEau: true },
  // Au Mexique, de l'autre côté de la rivière, au sud-est : Mesa del Sol, Mesa de la Luna, Alta Cabeza.
  { x: 1875, z: 1146, rx: 230, rz: 150, h: 92, rot: 0.3, talus: 0.5, s: 41 },
  { x: 1753, z: 1485, rx: 190, rz: 130, h: 108, rot: -0.2, talus: 0.5, s: 43 },
  { x: 1799, z: 1680, rx: 70, rz: 55, h: 120, rot: 0.6, talus: 0.6, cime: 0.4, s: 271 },
  /* Le Mexique, au sud, de l'autre côté de la rivière : d'abord des mesas à dessus plat (Nuevo Paraíso), à moins de trois kilomètres, puis les sierras.
     Deux plans, comme sur l'intro de RDR1 (capture 14) : une table de roche, et derrière elle des chaînes plus hautes et plus bleues. */
  { x: -500, z: 2450, rx: 520, rz: 240, h: 120, rot: 0.15, talus: 0.6, s: 273 },
  { x: 800, z: 2600, rx: 620, rz: 260, h: 150, rot: -0.1, talus: 0.6, s: 277 },
  { x: -1700, z: 2650, rx: 480, rz: 220, h: 130, rot: 0.3, talus: 0.6, s: 281 },
  // Le sud-ouest, le Rio Bravo : des collines au dos rond, des affleurements, pas de falaise.
  { x: -900, z: 1340, rx: 260, rz: 150, h: 40, rot: 0.7, talus: 1, rond: true, s: 53 },
  { x: -1450, z: 1130, rx: 300, rz: 180, h: 42, rot: -0.3, talus: 1, rond: true, s: 59 },
  // Repentance Rock : un champ de gros blocs.
  { x: -1204, z: 847, rx: 10, rz: 8, h: 6, rot: 0.2, bloc: true, s: 283 },
  { x: -1186, z: 862, rx: 8, rz: 6, h: 5, rot: 1.2, bloc: true, s: 287 },
  { x: -1222, z: 832, rx: 7, rz: 6, h: 4.5, rot: -0.6, bloc: true, s: 289 },
  { x: -1230, z: 868, rx: 6, rz: 5, h: 3.6, rot: 0.9, bloc: true, s: 293 },
  { x: -1170, z: 838, rx: 6, rz: 4, h: 3.2, rot: 0.3, bloc: true, s: 307 },
  { x: -1210, z: 885, rx: 5, rz: 4, h: 3, rot: -1.1, bloc: true, s: 311 },
  // Jorge's Gap : un passage entre deux collines de roche.
  { x: -560, z: 175, rx: 60, rz: 30, h: 22, rot: 0.4, talus: 0.9, cime: 0.6, s: 105 },
  { x: -640, z: 300, rx: 64, rz: 30, h: 20, rot: 0.6, talus: 0.9, cime: 0.6, s: 111 },
  // Ridgewood Farm : la ferme est dans un creux de collines rocheuses.
  { x: -1250, z: 305, rx: 70, rz: 40, h: 22, rot: 0.5, talus: 0.9, cime: 0.6, s: 313 },
  { x: -1175, z: 385, rx: 50, rz: 30, h: 16, rot: -0.2, talus: 0.9, cime: 0.6, s: 317 },
  { x: -1520, z: -30, rx: 60, rz: 35, h: 18, rot: 0.3, talus: 0.9, cime: 0.6, s: 331 },
  { x: -1440, z: 310, rx: 55, rz: 30, h: 20, rot: 1, talus: 0.9, cime: 0.6, s: 337 },
  { x: -770, z: 170, rx: 130, rz: 70, h: 18, rot: 0.3, talus: 1, rond: true, s: 107 },
  /* L'ouest, au-delà de la gare : des collines basses et arrondies, de plus en plus loin, de plus en plus pâles.
     Aucune ne monte à plus de deux degrés au-dessus de l'horizon : c'est la plaine qui domine, comme dans le jeu. */
  { x: -1720, z: 300, rx: 260, rz: 150, h: 30, rot: 0.3, talus: 1, rond: true, s: 221 },
  { x: -1950, z: 680, rx: 380, rz: 210, h: 50, rot: 0.15, talus: 0.9, rond: true, s: 227 },
  { x: -2350, z: -60, rx: 460, rz: 230, h: 60, rot: 0.4, talus: 0.9, rond: true, s: 229 },
  { x: -2700, z: 950, rx: 520, rz: 260, h: 80, rot: -0.3, talus: 0.9, rond: true, s: 239 },
  // Sur le haut plateau du nord, au loin : des buttes, puis le pays qui monte vers les montagnes.
  { x: -1900, z: -1780, rx: 780, rz: 170, h: 90, rot: 0.75, talus: 0.5, s: 61 },
  { x: -1100, z: -2300, rx: 520, rz: 150, h: 80, rot: 0.25, talus: 0.5, s: 67 },
  { x: 500, z: -2650, rx: 760, rz: 190, h: 110, rot: -0.1, talus: 0.5, s: 71 },
  { x: 2100, z: -2000, rx: 620, rz: 220, h: 130, rot: 0.6, talus: 0.5, s: 73 },
  // L'est lointain, au-delà de Hennigan's Stead.
  { x: 3000, z: 200, rx: 520, rz: 900, h: 150, rot: 0.05, talus: 0.5, s: 79 },
  /* Tout au loin, ce qui ferme l'horizon, à six kilomètres : des chaînes (chaine : une ligne de faîte, ses pics et ses selles, ses éperons).
     La perspective aérienne (rendu.js, ciel.js : REGLAGES_HORIZON) en fait des aplats bleutés, plus pâles que ce qui est devant, mais qui restent lisibles.
     Au sud, les sierras du Mexique, en deux plans ; au sud-ouest, le pays montagneux du Rio Bravo, au nord de la rivière. */
  { x: 1500, z: 5600, rx: 2300, rz: 640, h: 560, rot: 0.08, chaine: true, pics: 3, s: 139 },
  { x: -2300, z: 5300, rx: 1700, rz: 560, h: 470, rot: -0.3, chaine: true, pics: 2.5, s: 149 },
  { x: -2650, z: 1350, rx: 1000, rz: 330, h: 190, rot: 0.85, chaine: true, pics: 2.5, s: 153 },
  // À l'ouest, derrière Gaptooth Ridge : des collines rondes.
  { x: -5600, z: 1500, rx: 1250, rz: 360, h: 230, rot: 0.3, talus: 0.9, rond: true, s: 151 },
  /* Au nord, de hautes montagnes passent la tête au-dessus de la grande falaise ; aux deux coins, la neige : au nord-ouest, le coin de New Austin
     où il neige, au nord-est, celle qu'on trouve au nord de MacFarlane's Ranch (terrain.js, la neige des sommets). */
  { x: -5300, z: -2900, rx: 1500, rz: 780, h: 900, rot: -1.1, chaine: true, pics: 2.5, s: 157 },
  { x: 700, z: -6100, rx: 2300, rz: 800, h: 820, rot: 0.05, chaine: true, pics: 3.5, s: 163 },
  { x: 5100, z: -3100, rx: 1500, rz: 860, h: 900, rot: 1.05, chaine: true, pics: 2.5, s: 167 },
  { x: 3300, z: -5300, rx: 1100, rz: 640, h: 720, rot: 0.55, chaine: true, pics: 2, s: 169 },
  // Au sud-est, au-delà du lac et de la rivière, l'est du Mexique.
  { x: 4800, z: 4300, rx: 1500, rz: 560, h: 480, rot: -0.85, chaine: true, pics: 2.5, s: 171 },
  // À l'est, au-delà de Hennigan's Stead : un pays de collines, plus bas ; de la ville, la crête de l'est le cache.
  { x: 5600, z: 1800, rx: 1250, rz: 500, h: 380, rot: -0.2, talus: 0.9, rond: true, s: 173 },
];
/* L'éperon du tunnel : une arête de roche en travers de la voie, au nord-est. Le train la traverse en tunnel : c'est par là qu'on arrive à Armadillo,
   et c'est à la sortie qu'on découvre le pays. Il est à part : le profil de la voie ne le voit pas, elle passe dessous. */
export const EPERON = { x: 560, z: -850, rx: 150, rz: 34, h: 46, rot: 1.107, talus: 0.42, s: 191, horsProfil: true };
/* La falaise du nord : à la sortie du tunnel, elle continue l'éperon à main droite. La voie la longe sur sa corniche, comme dans l'intro du jeu :
   la paroi à droite, le vide et le bassin à gauche. */
export const FALAISE = { x: 382, z: -826, rx: 175, rz: 22, h: 38, rot: 2.678, talus: 0.2, s: 197, horsProfil: true };
/* L'épaule de l'éperon, côté est : la crête s'y épaissit, là où la voie y entre. Le tunnel en devient assez long pour que la rame entière
   y tienne au départ de l'arrivée, avec encore du noir derrière elle. La face ouest, celle de la sortie, ne bouge pas. */
export const EPAULE = { x: 593, z: -877, rx: 70, rz: 30, h: 42, rot: 1.107, talus: 0.42, s: 199, horsProfil: true };
/* La colline boisée du nord-est : sur la vue plongeante de RDR2 (60), à gauche de la falaise de l'est, une grosse colline ronde plantée d'arbres, plus
   haute qu'elle. Couchée le long de la voie, à plus de soixante mètres de son emprise (le profil des rails, le tunnel et la corniche n'en voient rien),
   entre la butte de Hanging Rock et l'éperon. Ses chênes : couvert. */
export const COLLINE = { x: 470, z: -540, rx: 200, rz: 110, h: 72, rot: -0.557, talus: 0.6, rond: true, doux: true, s: 607 };
FORMES.push(EPERON, FALAISE, EPAULE, COLLINE);
/* Les formes rangées par cases de 128 m : une hauteur en interrogeait plus de quatre-vingts, et presque toutes valent 0, exactement, hors de leur
   boîte (forme, chaine). Pour un point, on ne regarde que celles dont la boîte touche sa case, dans leur ordre : la même hauteur, au bit près.
   La boîte : celle du premier test de forme, ou plus serrée, celle de son ellipse (le rectangle d'une chaîne), à 4 m près. Un gros bloc posé
   n'est jamais du terrain (c'est un rocher, tasDeBlocs) : il vaut 0 partout, on ne le range pas. */
const CASE_F = 128, casesF = new Map(), AUCUNE_FORME = [];
const cleF = (i, j) => (i + 4000) * 8000 + j + 4000;
for (const f of FORMES) {
  f.cos = Math.cos(f.rot);
  f.sin = Math.sin(f.rot);
  if (f.bloc && !f.socle && !f.chaine) continue;
  const ac = Math.abs(f.cos), as = Math.abs(f.sin), k = 1.05 + (f.talus ?? 0.5) * 1.6;
  const ex = Math.min(f.rx * 3 + f.rz * 2, f.chaine ? 1.2 * f.rx * ac + 1.7 * f.rz * as : k * Math.hypot(f.rx * ac, f.rz * as)) + 4;
  const ez = Math.min(f.rx * 2 + f.rz * 3, f.chaine ? 1.2 * f.rx * as + 1.7 * f.rz * ac : k * Math.hypot(f.rx * as, f.rz * ac)) + 4;
  for (let i = Math.floor((f.x - ex) / CASE_F); i <= Math.floor((f.x + ex) / CASE_F); i += 1) {
    for (let j = Math.floor((f.z - ez) / CASE_F); j <= Math.floor((f.z + ez) / CASE_F); j += 1) {
      const c = cleF(i, j);
      if (!casesF.has(c)) casesF.set(c, []);
      casesF.get(c).push(f);
    }
  }
}
const formesEn = (x, z) => casesF.get(cleF(Math.floor(x / CASE_F), Math.floor(z / CASE_F))) || AUCUNE_FORME;
let sansEperon = false;
/* Le rebord du plateau. Au nord de la ville, le pays se relève d'un ressaut de seize mètres : c'est sur ce plateau qu'arrive la voie, du nord-est.
   Elle le longe, rebord à gauche, puis descend dans le bassin en courbe, vers la ville, qu'on voit de haut. La ligne va d'est en ouest ; le plateau est à sa droite. */
export const REBORD = [[1900, -560], [1500, -640], [1150, -700], [880, -735], [650, -790], [548, -796], [470, -772], [392, -750], [324, -709], [253, -664], [187, -618], [128, -572], [60, -560], [-60, -572], [-240, -610], [-480, -700], [-760, -800], [-1100, -860]];
const HAUT_PLATEAU = 16;
function plateau(x, z) {
  if (z > -420 || z < -1500 || x > 2100 || x < -1300) return 0;
  let dm = Infinity, signe = 1;
  for (let i = 1; i < REBORD.length; i += 1) {
    const [ax, az] = REBORD[i - 1], [bx, bz] = REBORD[i];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
    const dx = x - ax - vx * t, dz = z - az - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) { dm = d2; signe = vx * (z - az) - vz * (x - ax) >= 0 ? 1 : -1; }
  }
  // Le rebord n'est pas tiré au cordeau : des avancées, des criques.
  const d = signe * Math.sqrt(dm) + (fbm(x * 0.011 + 3.3, z * 0.011, 3) - 0.5) * 30;
  // En gradins : un premier ressaut raide, un replat, puis le haut.
  return HAUT_PLATEAU * (lisse(-4, 5, d) * 0.62 + lisse(18, 30, d) * 0.38) * (1 - lisse(1700, 2050, x)) * lisse(-900, -650, x);
}
/* La baie du viaduc : juste après le tunnel, le rebord s'enfonce sous la voie ; elle la franchit sur un viaduc de bois, au pied de la falaise. */
export const BAIE = { x: 458, z: -786, ra: 74, rb: 50, rot: 2.678, prof: 15 };
// Son tour, une fois pour toutes ; et loin d'elle (plus que son ellipse u² + v² = 3, qui tient dans ce carré), rien à calculer : elle vaut 0.
const BAIE_C = Math.cos(BAIE.rot), BAIE_S = Math.sin(BAIE.rot), BAIE_LOIN = (BAIE.ra + BAIE.rb) * 1.8;
function baie(x, z) {
  const c = BAIE_C, s = BAIE_S, dx = x - BAIE.x, dz = z - BAIE.z;
  if (Math.abs(dx) > BAIE_LOIN || Math.abs(dz) > BAIE_LOIN) return 0;
  const u = (dx * c + dz * s) / BAIE.ra, v = (-dx * s + dz * c) / BAIE.rb;
  if (u * u + v * v > 3) return 0;
  const q = Math.hypot(u, v) * (1 + (fbm(x * 0.03, z * 0.03 + 9, 2) - 0.5) * 0.3);
  return q > 1.2 ? 0 : BAIE.prof * (1 - lisse(0.45, 1.05, q));
}
let sansBaie = false;
// La corniche : de la sortie du viaduc jusqu'au bas de la descente.
const corniche = (x, z) => x < 420 && x > 70 && z < -540 && z > -800;
// Gaptooth Ridge : une longue barre à l'ouest, et ses dents : des brèches régulières qui lui ont donné son nom.
/* De la ville, elle est au loin, derrière les collines rondes de l'ouest : une barre bleutée de deux ou trois degrés, assez haute pour qu'on lise
   ses dents sur le ciel quand on regarde au-delà de la gare (avant, à 120 m, la brume l'effaçait tout à fait). */
const GAPTOOTH = { x: -3600, z: -100, long: 2100, large: 300, h: 190, dents: 13 };

/* La falaise de l'est : le rebord des hautes terres de Hennigan's Stead, à cinq ou six cents mètres de la ville. Sur la carte de RDR2 (62), c'est la bande
   ombrée qui suit la limite des comtés, du nord au sud-est ; sur les vues plongeantes (60, 63), une longue paroi continue qui ferme l'horizon à l'est,
   rouge, par bancs, un éboulis de sauge au pied et quelques arbres sur le rebord. La grande route de l'est y arrive et la longe vers le sud-est ;
   celle de MacFarlane y monte par une brèche, au nord-est (carte : le canyon où elle passe la limite).
   Son pied, du nord au sud (z croît toujours) : x, z, H la hauteur du haut pays au rebord, k la part de H que fait la paroi (1 : une falaise ; moins :
   une brèche, et le haut pays remonte doucement derrière jusqu'à H). Le haut pays est à gauche quand on la descend vers le sud : à l'est. */
export const FALAISE_EST = {
  p: [[640, -560, 34, 1], [612, -480, 54, 1], [592, -410, 58, 1], [586, -340, 58, 0.75], [583, -290, 56, 0.3], [583, -240, 56, 0.3], [566, -195, 58, 0.8],
    [534, -145, 60, 1], [521, -95, 62, 1], [531, -50, 62, 1], [582, -40, 60, 1], [650, -15, 58, 1], [700, 22, 55, 1], [722, 62, 53, 1], [726, 112, 51, 1],
    [729, 162, 48, 1], [740, 206, 45, 1], [762, 252, 42, 1], [796, 310, 39, 1], [833, 366, 36, 1], [868, 428, 33, 1], [898, 492, 28, 1], [916, 560, 18, 1],
    [926, 625, 0, 1]],
  paroi: 22, eboulis: 46, s: 503,
};
// Les hautes terres s'abaissent passé trois kilomètres, derrière les collines de l'est lointain : au-delà des anneaux du terrain, plus rien.
FALAISE_EST.boite = [420, 3400, -760, 700];
/* Ses segments, une fois pour toutes, avec leur boîte. La distance au pied est celle de versBrisee, au bit près (le même segment gagne, à égalité le
   premier) ; mais on commence par le segment au z du point, presque toujours le plus proche, et l'on ne mesure les autres que si leur boîte est plus
   près : sur les hautes terres, il y en avait vingt-trois à mesurer pour chaque hauteur. */
const SEG_EST = FALAISE_EST.p.slice(1).map((b, k) => {
  const a = FALAISE_EST.p[k];
  return { ax: a[0], az: a[1], vx: b[0] - a[0], vz: b[1] - a[1], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) };
});
function versPiedEst(x, z, k0) {
  let dm = Infinity, signe = 1, km = -1;
  const essai = (k) => {
    const s = SEG_EST[k], L2 = s.vx * s.vx + s.vz * s.vz;
    const q = Math.max(0, Math.min(1, ((x - s.ax) * s.vx + (z - s.az) * s.vz) / L2));
    const dx = x - s.ax - s.vx * q, dz = z - s.az - s.vz * q, d2 = dx * dx + dz * dz;
    if (d2 < dm || (d2 === dm && k < km)) { dm = d2; km = k; signe = s.vx * (z - s.az) - s.vz * (x - s.ax) >= 0 ? 1 : -1; }
  };
  essai(k0);
  for (let k = 0; k < SEG_EST.length; k += 1) {
    if (k === k0) continue;
    const s = SEG_EST[k], bx = x < s.x0 ? s.x0 - x : x > s.x1 ? x - s.x1 : 0, bz = z < s.z0 ? s.z0 - z : z > s.z1 ? z - s.z1 : 0;
    if (bx * bx + bz * bz > dm) continue;
    essai(k);
  }
  return signe * Math.sqrt(dm);
}
/* Où l'on est par rapport à elle : e, la distance au pied (positive vers le haut pays, l'est ; négative dans la plaine), mangée de lobes et de ravines ;
   H et k au même z ; nord, ce qui en reste vers le nord (rien au-delà de z = -760 : l'éperon, le tunnel et la voie n'en voient rien). null hors de sa boîte. */
function versFalaiseEst(x, z) {
  const F = FALAISE_EST, B = F.boite;
  if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return null;
  /* H et k suivent z (la ligne descend vers le sud sans revenir) : pas de saut quand le point le plus proche change de segment ; et en douceur d'un
     point à l'autre (sans quoi chaque point de la ligne tirait, en travers du haut pays, un pli droit d'est en ouest). */
  let i = 1;
  while (i < F.p.length - 1 && F.p[i][1] < z) i += 1;
  const a = F.p[i - 1], b = F.p[i], t = lisse(a[1], b[1], z);
  const lobes = (fbm(x * 0.005 + F.s, z * 0.005, 3) - 0.5) * 40 + (fbm(x * 0.022, z * 0.022 + F.s, 3) - 0.5) * 16;
  const ravine = Math.pow(Math.max(0, fbm(x * 0.018 + 5.3, z * 0.018 + F.s * 0.01, 2) - 0.56) * 2.6, 1.4) * 40;
  return { e: -versPiedEst(x, z, i - 1) + lobes - ravine, H: mel(a[2], b[2], t), k: mel(a[3], b[3], t), nord: lisse(-760, -520, z) };
}
function falaiseEst(x, z) {
  const f = versFalaiseEst(x, z);
  if (!f || f.e < -FALAISE_EST.eboulis * 1.2 || f.H <= 0) return 0;
  const { e, H, k } = f, P = FALAISE_EST.paroi, Hp = H * k;
  let y;
  // L'éboulis : un tablier concave au pied ; la paroi, presque droite, par bancs ; le haut pays, à peine bosselé, qui monte encore un peu vers l'est.
  if (e < 0) y = Hp * 0.2 * Math.pow(1 - Math.min(1, -e / FALAISE_EST.eboulis), 1.8);
  else if (e < P) { const g = e / P, bancs = Math.floor(g * 7) / 7; y = Hp * (0.2 + 0.8 * (bancs * 0.4 + g * 0.6)); }
  else y = (Hp + (H - Hp) * lisse(P, P + 300, e)) * (1 + (fbm(x * 0.006 + FALAISE_EST.s, z * 0.006, 3) - 0.5) * 0.1) + 8 * lisse(P, 600, e);
  return y * f.nord * (1 - lisse(2600, 3400, x));
}

// La distance signée à une ligne brisée (positive à droite quand on la parcourt, sur une carte nord en haut), et où l'on est le long d'elle.
function versBrisee(pts, x, z) {
  let dm = Infinity, signe = 1, sm = 0, im = 1, tm = 0, s0 = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
    const dx = x - ax - vx * t, dz = z - az - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) { dm = d2; signe = vx * (z - az) - vz * (x - ax) >= 0 ? 1 : -1; sm = s0 + L * t; im = i; tm = t; }
    s0 += L;
  }
  return { d: signe * Math.sqrt(dm), s: sm, i: im, t: tm, L: s0 };
}

/* La grande falaise du nord. De la ville, c'est elle qui barre tout le nord, à moins d'un kilomètre : une paroi de roche grise et brune, en strates,
   haute d'une centaine de mètres, avec son éboulis au pied, et au-dessus le haut plateau. Elle vient de l'ouest (Rattlesnake Hollow est dans son coude),
   passe derrière les Twin Rocks, court au-dessus de la voie et de sa corniche, et touche l'éperon du tunnel, où elle tourne vers l'est, au nord de la voie.
   Chaque point : x, z, hauteur. Le plateau est à droite quand on la parcourt d'ouest en est (au nord). */
export const ESCARPE = {
  p: [[-2900, -470, 70], [-2000, -470, 80], [-1500, -440, 90], [-1150, -420, 95], [-960, -520, 100], [-830, -690, 104], [-720, -760, 106], [-525, -815, 108],
    [-416, -860, 110], [-290, -915, 112], [-127, -980, 112], [-36, -1005, 110], [145, -1000, 104], [290, -990, 92], [420, -1012, 74], [520, -1080, 58],
    [700, -1185, 46], [1000, -1265, 42], [1400, -1305, 40], [2000, -1335, 40], [2800, -1360, 36]],
  paroi: 22, eboulis: 52, s: 401,
};
ESCARPE.boite = [-3000, 2900, -1700, -300];
function escarpement(x, z) {
  const E = ESCARPE, B = E.boite;
  if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return 0;
  const v = versBrisee(E.p, x, z);
  // La hauteur suit x (la ligne va d'ouest en est sans revenir) : pas de saut quand le point le plus proche change de segment.
  let k = 1;
  while (k < E.p.length - 1 && E.p[k][0] < x) k += 1;
  const a = E.p[k - 1], b = E.p[k];
  const H = mel(a[2], b[2], Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))));
  // Côté plateau, d > 0 (le nord, à gauche en allant vers l'est : on retourne le signe). Le bord avance et recule : des avancées, des criques, des ravines.
  const lobes = (fbm(x * 0.004 + E.s, z * 0.004, 3) - 0.5) * 80 + (fbm(x * 0.02, z * 0.02 + E.s, 3) - 0.5) * 26;
  const ravine = Math.pow(Math.max(0, fbm(x * 0.016 + 3.1, z * 0.016 + E.s * 0.01, 2) - 0.56) * 2.6, 1.4) * 60;
  const d = -v.d + lobes - ravine;
  if (d < -E.eboulis * 1.2) return 0;
  // L'éboulis : un tablier concave au pied ; la paroi, presque droite, par bancs ; le haut, un plateau à peine bosselé.
  if (d < 0) return H * 0.2 * Math.pow(1 - Math.min(1, -d / E.eboulis), 1.8);
  if (d < E.paroi) {
    const f = d / E.paroi, bancs = Math.floor(f * 7) / 7;
    return H * (0.2 + 0.8 * (bancs * 0.4 + f * 0.6));
  }
  // Le haut plateau monte doucement vers le nord, vers les montagnes.
  return H * (1 + (fbm(x * 0.006 + E.s, z * 0.006, 3) - 0.5) * 0.1) + 40 * lisse(-1100, -2400, z) * lisse(0, 200, d);
}

/* Où pousse quoi, pour la flore : les chênes de la colline boisée du nord-est, ceux du rebord de la falaise de l'est (des boules sombres sur le ciel,
   vues de la ville, comme dans RDR2), des bosquets épars sur les hautes terres, et autour de MacFarlane's Ranch ; l'herbe haute de Hennigan's Stead.
   (La mesa de Mescalero, qui était là, est devenue ces hautes terres : la falaise de l'est en est le rebord.) */
const COL_C = Math.cos(COLLINE.rot), COL_S = Math.sin(COLLINE.rot);
export function couvert(x, z) {
  let chene = 0;
  // La colline boisée : des chênes jusqu'au pied, plus clairs vers le bas.
  const dx = x - COLLINE.x, dz = z - COLLINE.z;
  if (Math.abs(dx) < 420 && Math.abs(dz) < 420) {
    const u = (dx * COL_C + dz * COL_S) / COLLINE.rx, w = (-dx * COL_S + dz * COL_C) / COLLINE.rz;
    chene = 0.95 * (1 - lisse(0.85, 1.45, Math.hypot(u, w)));
  }
  // Le rebord de la falaise, juste derrière la paroi, et le haut pays derrière lui.
  const f = versFalaiseEst(x, z);
  if (f && f.e > 0 && f.H > 0) chene = Math.max(chene, (0.42 * lisse(14, 30, f.e) * (1 - lisse(70, 200, f.e)) + 0.14 * lisse(150, 400, f.e)) * f.nord);
  const dr = Math.hypot(x - LIEUX.ranch.x, z - LIEUX.ranch.z);
  chene = Math.max(chene, 0.55 * (1 - lisse(120, 420, dr)), 0.3 * lisse(1150, 1500, x) * (1 - lisse(-700, -500, z)) * lisse(900, 600, z));
  // L'herbe sèche : une prairie sur les hautes terres et sous les chênes ; des plaques dans toute la plaine de Cholla Springs, hors de la ville.
  const haut = f && f.e > 0 ? 0.62 * lisse(20, 120, f.e) * f.nord : 0;
  return { chene, herbe: Math.max(chene, haut, lisse(1000, 1400, x), 0.34 * lisse(330, 700, Math.hypot(x, z))) };
}

/* Le sud : la plaine descend vers la rivière San Luis, la frontière, au fond de son canyon, à un peu plus d'un kilomètre. Au sud de Two Crows, un canyon
   y descend, sa paroi de roche au sud-ouest (le Rio Bravo, plus haut, où est Fort Mercer). Au sud-est, le lac Don Julio, ses rives de roche. */
export const RIVIERE = {
  p: [[-2900, 1990], [-2300, 1900], [-1717, 1806], [-1200, 1720], [-700, 1520], [-300, 1335], [-127, 1255], [150, 1215], [420, 1185], [575, 1075], [640, 880],
    [870, 740], [1110, 712], [1360, 692], [1580, 622], [1800, 552], [2100, 495], [2700, 420], [3400, 300]],
  eau: 58, rives: 34, niveau: -38, fond: -42, s: 419,
};
export const GORGE = { p: [[-262, 600], [-245, 720], [-180, 860], [-60, 1010], [60, 1112], [150, 1205]], fond: 30, s: 421 };
export const LAC = { x: 410, z: 730, rx: 205, rz: 108, rot: -0.08, profondeur: 6, s: 431, niveau: 0 };
const LAC_C = Math.cos(LAC.rot), LAC_S = Math.sin(LAC.rot);
let sansLac = false;
const boiteRiv = [-3000, 3500, 200, 2100];
/* Une même hauteur la demande jusqu'à trois fois (le creusement, les formes au bord de l'eau, Gaptooth) : on garde la dernière.
   La distance elle-même n'a pas besoin de son signe : le plus petit carré, sa racine (la même que celle de versBrisee, au bit près). */
let rivX = NaN, rivZ = NaN, rivD = Infinity;
function versRiviere(x, z) {
  if (x < boiteRiv[0] || x > boiteRiv[1] || z < boiteRiv[2] || z > boiteRiv[3]) return Infinity;
  if (x === rivX && z === rivZ) return rivD;
  const px = x + (fbm(x * 0.004, z * 0.004 + 7, 2) - 0.5) * 60, pz = z + (fbm(z * 0.004, x * 0.004 + 3, 2) - 0.5) * 60;
  const P = RIVIERE.p;
  let dm = Infinity;
  for (let i = 1; i < P.length; i += 1) {
    const ax = P[i - 1][0], az = P[i - 1][1], vx = P[i][0] - ax, vz = P[i][1] - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    const dx = px - ax - vx * t, dz = pz - az - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) dm = d2;
  }
  rivX = x;
  rivZ = z;
  rivD = Math.sqrt(dm);
  return rivD;
}
// Le Rio Bravo, au sud-ouest du canyon, est un peu plus haut que la plaine : c'est ce qui fait la paroi du canyon.
function rioBravo(x, z) {
  if (x > 300 || z < 350 || x < -2200 || z > 2000) return 0;
  const v = versBrisee(GORGE.p, x, z);
  // Le côté sud-ouest est à droite quand on descend le canyon (d > 0).
  const prolonge = lisse(450, 650, z) * (1 - lisse(1250, 1500, z));
  return 14 * lisse(4, 60, v.d) * prolonge * (1 - lisse(-1800, -2100, x));
}
// Ce que la rivière, le canyon et le lac creusent dans le terrain y (déjà monté).
function creuser(x, z, y) {
  // La rivière : l'eau, puis des rives en falaises par bancs, et des ravines qui y descendent.
  const R0 = RIVIERE, dR = versRiviere(x, z);
  if (dR < R0.eau + R0.rives + 220) {
    const bord = R0.eau + R0.rives * (0.7 + fbm(x * 0.02, z * 0.02 + R0.s, 2) * 0.6);
    // Avant la paroi, le pays s'abaisse un peu, raviné : des badlands.
    const ravins = Math.max(0, fbm(x * 0.018 + R0.s, z * 0.018, 3) - 0.48) * 40 * (1 - lisse(bord + 60, bord + 220, dR));
    y -= ravins + 8 * (1 - lisse(bord, bord + 200, dR));
    if (dR < bord) {
      const f = lisse(R0.eau * 0.85, bord, dR), bancs = Math.floor(f * 5) / 5;
      y = mel(R0.fond, y, bancs * 0.45 + f * f * 0.55);
    }
  }
  // Le canyon de Two Crows : son fond descend de la plaine à la rivière ; la paroi sud-ouest est raide, l'autre rive plus douce.
  if (x > -400 && x < 260 && z > 520 && z < 1260) {
    const v = versBrisee(GORGE.p, x, z);
    const u = v.s / v.L, fond = mel(-3, R0.niveau - 1, Math.pow(u, 1.3));
    const large = GORGE.fond * (0.6 + u * 0.8) * (0.85 + fbm(v.s * 0.02, GORGE.s, 2) * 0.3);
    const ad = Math.abs(v.d), raide = v.d > 0 ? 22 : 70;
    if (ad < large + raide) {
      const f = lisse(large * 0.5, large + raide, ad);
      const g = v.d > 0 ? Math.floor(f * 4) / 4 * 0.5 + f * 0.5 : f;
      y = Math.min(y, mel(fond, y, g));
    }
  }
  // Le lac : une cuvette, ses rives de roche à l'est et au sud. Son niveau se calcule d'après ses rives, une fois (sansLac).
  if (sansLac) return y;
  const L = LAC, dx = x - L.x, dz = z - L.z;
  if (Math.abs(dx) < L.rx * 2 && Math.abs(dz) < L.rz * 2.6) {
    const c = LAC_C, s = LAC_S;
    const u = (dx * c + dz * s) / L.rx, w = (-dx * s + dz * c) / L.rz, a = Math.atan2(w, u);
    const q = Math.hypot(u, w) / (1 + (fbm(Math.cos(a) * 1.4 + L.s, Math.sin(a) * 1.4, 3) - 0.5) * 0.5);
    const rive = Math.max(0, Math.cos(a - 0.4)) * 7 * lisse(0.95, 1.12, q) * (1 - lisse(1.4, 1.9, q));
    y += rive * (0.6 + fbm(x * 0.05, z * 0.05 + L.s, 2) * 0.8);
    // La berge : là où le pays est plus bas que l'eau (une ravine, l'abord de la rivière), une levée de terre la retient.
    if (q < 1.7) y = Math.max(y, mel(L.niveau + 1.6, y, lisse(1.12, 1.7, q)));
    if (q < 1.15) y = Math.min(y, mel(L.niveau - L.profondeur, y, lisse(0.72, 1.1, q)));
  }
  return y;
}
// Le niveau de l'eau là où il y en a (sinon -Infinity) : le lac et la rivière.
export function niveauEau(x, z) {
  if (versRiviere(x, z) < RIVIERE.eau + RIVIERE.rives) return RIVIERE.niveau;
  const L = LAC, dx = x - L.x, dz = z - L.z;
  if (Math.abs(dx) < L.rx * 1.4 && Math.abs(dz) < L.rz * 1.4) {
    const c = LAC_C, s = LAC_S;
    if (Math.hypot((dx * c + dz * s) / L.rx, (-dx * s + dz * c) / L.rz) < 1.3) return L.niveau;
  }
  return -Infinity;
}
export const dansEau = (x, z, marge = 0) => hauteurPourMaillage(x, z) < niveauEau(x, z) - marge;

/* Les affleurements : partout dans Cholla Springs, des tas de gros blocs ronds posés dans la plaine (les taches sombres de la carte du jeu),
   de 2 à 8 m de haut. Plus serrés à l'ouest et autour des Twin Rocks ; jamais en ville, ni sur une route, ni sur la voie (on les écarte une fois pour toutes, case par case). */
const CASE_A = 80, casesA = new Map();
const hA = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
function affleurementsDe(i, j) {
  const c = (i + 500) * 1000 + j + 500;
  let l = casesA.get(c);
  if (l) return l;
  l = [];
  const cx = (i + 0.5) * CASE_A, cz = (j + 0.5) * CASE_A;
  const r = Math.hypot(cx, cz);
  // Leur densité : nulle près de la ville et sur les plateaux, forte à l'ouest et au nord-ouest.
  const ouest = lisse(-150, -900, cx), nordOuest = lisse(-200, -700, cz) * lisse(200, -300, cx);
  const dens = lisse(260, 520, r) * (0.18 + ouest * 0.4 + nordOuest * 0.35) * (1 - lisse(1200, 1500, cx)) * (1 - lisse(-700, -900, cz) * 0.8) * (1 - lisse(1000, 1300, cz));
  /* Densité nulle : la case reste vide. Sans ce garde-fou, le tirage de la case (0, 0) vaut exactement 0 (le sinus de 0) et passe le test hA > dens :
     un tas de gros blocs tombait en pleine ville, derrière H.R. Putnan's. */
  if (dens <= 0) { casesA.set(c, l); return l; }
  for (let k = 0; k < 2; k += 1) {
    if (hA(i, j, k) > dens) continue;
    const x = cx + (hA(i, j, k + 3) - 0.5) * CASE_A * 0.8, z = cz + (hA(i, j, k + 5) - 0.5) * CASE_A * 0.8;
    // Un tas : un gros bloc et ses voisins, plus petits, serrés contre lui.
    const h0 = 2.2 + Math.pow(hA(i, j, k + 11), 1.5) * 6, r0 = h0 * (1.1 + hA(i, j, k + 9) * 0.5);
    const n = 1 + Math.floor(hA(i, j, k + 7) * 4.5);
    const tas = [{ x, z, r: r0, h: h0, g: k * 7 + i * 3 + j }];
    for (let q = 1; q <= n; q += 1) {
      const a = hA(i, j, k + 13 + q) * 6.283, f = 0.35 + hA(i, j, k + 19 + q) * 0.55;
      tas.push({ x: x + Math.cos(a) * r0 * (0.7 + f * 0.6), z: z + Math.sin(a) * r0 * (0.7 + f * 0.6), r: r0 * f, h: h0 * f * (0.8 + hA(i, j, k + 23 + q) * 0.3), g: k * 7 + i * 3 + j + q * 13 });
    }
    const etendue = r0 * 2.2;
    let loin = true;
    for (const ro of ROUTES) if (versLigne(ro.p, x, z) < etendue + 14) { loin = false; break; }
    if (loin && versLigne(VOIE, x, z) < etendue + 30) loin = false;
    for (const p of PLATS) if (Math.hypot(x - p.x, z - p.z) < p.r * 2 + etendue) loin = false;
    if (loin) l.push(...tas);
  }
  casesA.set(c, l);
  return l;
}
// Les blocs posés (les tas des affleurements et les blocs des FORMES) dans un cadre : de vrais rochers, que plan.js range avec les autres.
export function tasDeBlocs(x0, z0, x1, z1) {
  const l = [];
  for (let i = Math.floor(x0 / CASE_A); i <= Math.floor(x1 / CASE_A); i += 1) for (let j = Math.floor(z0 / CASE_A); j <= Math.floor(z1 / CASE_A); j += 1) l.push(...affleurementsDe(i, j));
  for (const f of FORMES) if (f.bloc && !f.socle && f.x >= x0 && f.x <= x1 && f.z >= z0 && f.z <= z1) l.push({ x: f.x, z: f.z, r: Math.max(f.rx, f.rz), h: f.h, g: f.s, forme: true });
  return l;
}
// Est-on dans un bloc (à la marge près) ? Pour que rien ne pousse dedans.
const BLOCS_FORMES = FORMES.filter((f) => f.bloc && !f.socle);
export function dansBloc(x, z, m = 0) {
  if (Math.abs(x) < 240 && Math.abs(z) < 240) return false;
  const i0 = Math.floor(x / CASE_A), j0 = Math.floor(z / CASE_A);
  // (Plus loin que son rayon sur l'un des deux axes, un bloc ne touche pas : on ne mesure la distance que tout près.)
  const pres = (bx, bz, e) => { const dx = x - bx, dz = z - bz; return Math.abs(dx) < e && Math.abs(dz) < e && Math.hypot(dx, dz) < e; };
  for (let i = i0 - 1; i <= i0 + 1; i += 1) for (let j = j0 - 1; j <= j0 + 1; j += 1) for (const b of affleurementsDe(i, j)) if (pres(b.x, b.z, b.r * 0.85 + m)) return true;
  for (const f of BLOCS_FORMES) if (pres(f.x, f.z, Math.max(f.rx, f.rz) * 0.85 + m)) return true;
  return false;
}

// Le dessin d'une forme : le talus, puis la falaise, puis le plateau. Le bord est mangé par le bruit.
function forme(f, x, z) {
  const dx = x - f.x, dz = z - f.z;
  if (Math.abs(dx) > f.rx * 3 + f.rz * 2 || Math.abs(dz) > f.rx * 2 + f.rz * 3) return 0;
  // Le cosinus et le sinus de son tour : calculés une fois pour toutes (plus bas, avec le rangement des formes par cases).
  const c = f.cos, s = f.sin;
  const u = (dx * c + dz * s) / f.rx, v = (-dx * s + dz * c) / f.rz;
  if (f.chaine) return chaine(f, u, v);
  const q = Math.hypot(u, v);
  const talus = f.talus ?? 0.5;
  if (q > 1.05 + talus * 1.6) return 0;
  // Un gros bloc posé n'est pas du terrain : c'est un rocher (tasDeBlocs). Rien à tirer de son contour.
  if (f.bloc && !f.socle) return 0;
  // Le contour : des lobes, des baies, des éperons.
  const a = Math.atan2(v, u);
  // doux : une grande colline ronde ; ses lobes sont larges et peu marqués (le bruit fin de l'angle, sur deux cents mètres, y traçait des rayons).
  const bord = f.doux ? 1 + (fbm(Math.cos(a) * 0.9 + f.s, Math.sin(a) * 0.9 - f.s, 2) - 0.5) * 0.4 + (fbm(x * 0.005 + f.s, z * 0.005, 2) - 0.5) * 0.3
    : 1 + (fbm(Math.cos(a) * 1.6 + f.s, Math.sin(a) * 1.6 - f.s, 4) - 0.5) * 0.85 + (fbm(x * 0.012 + f.s, z * 0.012, 3) - 0.5) * 0.45;
  const r = q / bord;
  // Un bloc : un gros caillou arrondi, posé, un peu aplati dessus et bosselé ; pas d'éboulis.
  if (f.bloc) return r >= 1 ? 0 : f.h * Math.pow(1 - r * r, 0.42) * (0.9 + fbm(x * 0.4 + f.s, z * 0.4, 2) * 0.2);
  // Une colline : pas de falaise ni de talus, un dos rond qui se fond dans la plaine.
  if (f.rond) return f.h * lisse(1 + talus, 0, r) * (1 + (fbm(x * 0.009 + f.s, z * 0.009, 3) - 0.5) * 0.35);
  const cime = f.cime ?? 0.92;
  // Les couches : la falaise tombe par ressauts.
  const hPied = f.h * 0.3 * lisse(1 + talus * 1.1, 1, r);
  const fal = lisse(1, 0.9, r);
  const ressauts = fal <= 0 ? 0 : Math.min(1, Math.floor(fal * 5) / 5 * 0.32 + fal * 0.68);
  let y = hPied + (f.h - hPied) * ressauts;
  if (r < 0.92) {
    if (cime < 0.7) y = f.h * (0.92 + (1 - lisse(0, 0.92, r)) * 0.08 + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.4); // les rochers qui finissent en pointe
    else y = f.h * (1 + (fbm(x * 0.012 + f.s, z * 0.012, 3) - 0.5) * 0.08);
  }
  return y;
}
/* Une chaîne de montagnes, au loin. u : le long de la chaîne (de −1 à 1), v : en travers. On la voit à six kilomètres, où le maillage a un sommet
   tous les soixante-dix mètres : tout y est à grands traits. Une ligne de faîte, des pics (un bruit « en crêtes ») et des selles sur de grandes
   ondulations, les bouts qui s'abaissent ; en travers, des éperons et des ravines ; des flancs raides en haut, adoucis au pied. */
function chaine(f, u, v) {
  if (Math.abs(u) > 1.2 || Math.abs(v) > 1.7) return 0;
  const t = u * (f.pics ?? 5) + f.s * 0.13;
  const grand = fbm(t * 0.27, 1.3 + f.s * 0.01, 2);
  // Des sommets arrondis, massifs (comme ceux, bleutés, des vues de RDR1), pas des dents : au loin, une pointe se lit comme une erreur.
  const n = fbm(t, 4.7 + f.s * 0.01, 2) * 2 - 1, pic = 1 - n * n;
  // Et, à plus petite échelle, des épaules et des brèches, pour que le faîte ne soit pas un dos de baleine.
  const r2 = 1 - Math.abs(fbm(t * 3.1, 6.3 + f.s * 0.01, 2) * 2 - 1);
  // Et plus fin encore, des dents de deux à trois cents mètres : au téléobjectif, le faîte était trop lisse (le maillage, là-bas, en tient tout juste).
  const r3 = 1 - Math.abs(fbm(t * 7.4, 8.7 + f.s * 0.01, 2) * 2 - 1);
  const hC = f.h * (0.25 + 0.38 * grand + 0.36 * pic + 0.14 * r2 + 0.07 * r3) * (1 - lisse(0.62, 1.15, Math.abs(u)));
  // Le faîte n'est pas tiré au cordeau, et la chaîne s'élargit aux éperons, s'étrécit aux ravines.
  const axe = (fbm(t * 0.35, 9.1 + f.s * 0.01, 2) - 0.5) * 0.5;
  const large = 1 + (fbm(t * 2.3, 2.9 + f.s * 0.01, 2) - 0.5) * 0.8;
  const q = Math.abs(v - axe) / large;
  if (q >= 1.3) return 0;
  // Un faîte arrondi, des flancs qui s'adoucissent vers le pied, creusés de ravines qui descendent droit (plus marquées à mi-pente).
  const ravine = Math.max(0, fbm(t * 7.3, 3.9 + v * 0.8 + f.s * 0.01, 2) - 0.45) * 2.2;
  return hC * lisse(0, 1, 1 - q / 1.3) * (1 - ravine * 0.22 * Math.min(1, q * 1.6));
}
function gaptooth(x, z) {
  const g = GAPTOOTH;
  const dz = (z - g.z) / g.long;
  if (Math.abs(dz) > 1.2) return 0;
  const ax = g.x + Math.sin(dz * 2.4) * 240;
  const dx = Math.abs(x - ax) / (g.large * (1 + (fbm(z * 0.002, 3.1, 3) - 0.5) * 0.6));
  if (dx > 2.3) return 0;
  const fin = lisse(1.15, 0.95, Math.abs(dz));
  const hPied = g.h * 0.3 * lisse(2.1, 1, dx);
  const fal = lisse(1, 0.86, dx);
  // Les dents : une brèche sur deux, plus ou moins profonde.
  const tw = dz * 0.5 + 0.5;
  const t = Math.max(0, tw + (fbm(tw * 6.3, 2.2, 2) - 0.5) * 0.12) * g.dents;
  const it = Math.floor(t), ft = t - it;
  const aleaA = fbm(it * 2.7 + 0.4, 4.1, 2), aleaB = fbm(it * 5.3 + 0.9, 8.3, 2), aleaC = fbm(it * 1.9 + 0.2, 13.7, 2);
  // Des brèches étroites dans une barre continue (c'est une crête ébréchée, pas une rangée de pyramides).
  const creux = 0.05 + aleaB * 0.13;
  const dent = lisse(creux + 0.14, creux, Math.abs(ft - 0.5));
  const penche = 1 + (ft - 0.5) * (aleaC - 0.5) * 1.3;
  const hd = g.h * (0.54 + aleaA * 0.88) * penche * (1 - dent * (0.36 + aleaC * 0.5)) * (1 + (fbm(z * 0.006, 1.3, 3) - 0.5) * 0.3);
  return (hPied + (hd - hPied) * fal) * fin;
}

// ---------------------------------------------------------------------------------------- les lignes : la voie, les routes, les lits de rivière à sec
// La voie : elle longe la ville à l'ouest ; au nord, elle s'en va vers l'est (MacFarlane's Ranch) ; au sud, vers le sud-ouest (Two Crows, Mercer Station, Benedict Point).
export const VOIE = [
  [2600, -1050], [1900, -1130], [1250, -1090], [760, -950], [340, -740], [90, -560], [-34, -380], [-58, -240], [-66, -106], [-66, -60], [-66, -18], [-66, 19], [-66, 37], [-66, 60], [-67, 90], [-69, 127],
  /* Au sud, relevée sur la carte de RDR2 calée (CALAGE ; les points blancs de la voie, de 1133 à 1476 px) : passé la ville, elle tourne tôt vers
     l'ouest-sud-ouest, file vers le sud-ouest, puis droit vers l'ouest devant Mercer Station, et s'en va vers Benedict Point. */
  [-72, 160], [-80, 190], [-96, 216], [-122, 238], [-155, 253], [-195, 264], [-240, 278], [-287, 301], [-332, 334], [-370, 374], [-407, 421], [-442, 464],
  [-480, 501], [-525, 530], [-575, 545], [-640, 548], [-703, 548], [-790, 548], [-851, 549], [-915, 549], [-1050, 580], [-1260, 680], [-1560, 840], [-1839, 1018], [-2300, 1300],
];
/* Les routes, relevées sur la carte de RDR2 calée sur la ville (CALAGE, plus haut) : chaque trait de la carte, accroché au milieu de son trait sombre,
   passé en mètres, puis tenu à l'écart de notre voie là où elle ne suit pas celle de la carte (au nord). carte : relevée, elle ondule à peine (ses
   courbes sont celles de la carte). Jusqu'à un kilomètre et demi de la ville, et plus loin là où l'on voit loin.
   - à l'est, la grande route (0) sort par le bout de la grande rue, monte doucement vers la falaise, en touche le pied et la longe vers le sud-est ;
     la traverse du sud (8) et le chemin de Coot's Chapel (2) s'en détachent ;
   - au nord-est, la route de MacFarlane (1) quitte la grande route, monte au nord jusqu'à la butte de Hanging Rock, passe la falaise par sa brèche
     et file sur les hautes terres vers Pike's Basin et le ranch ;
   - au nord, la route qui longe la voie côté ville (9) tourne au nord-est vers la butte, dont elle fait le tour avec (11) ;
   - au sud, sous la ville, deux chemins (3, 12) et la traverse font une boucle, comme sur la carte ; le chemin du sud (3) file vers Two Crows,
     la route de Mercer (4) et celle du lac (13) partent de son carrefour ; de l'autre côté de la voie, la route de Mercer de la carte (15) la longe ;
   - à l'ouest, on passe la voie au sud de la gare (7), vers Odd Fellow's Rest ; un chemin y revient en repassant la voie (14) ;
   - au nord-ouest, on passe la voie au nord de la gare (5) vers les Twin Rocks, en faisant le tour de leur crête (16), et la route de Springs (17).
   l : la largeur de terre battue, en mètres. de / vers : la route qu'elle quitte ou rejoint (on y raccorde son bout, après les méandres, plus bas).
   Les numéros gardent leur rôle (environs.js, plan.js et routes.js y posent poteaux, épaves, clôtures) : 0 la grande route de l'est, 1 celle de
   MacFarlane, 2 Coot's Chapel, 3 le sud, 4 Mercer, 5 les Twin Rocks, 6 l'allée du ranch, 7 l'ouest, 8 la traverse, 9 le nord, 10 Mercer Station. */
export const ROUTES = [
  { l: 5.6, carte: true, p: [[60, 3], [78, -14], [105, -22], [135, -19], [168, -9], [205, 3], [245, 15], [290, 26], [330, 35], [380, 41], [415, 39], [462, 28], [500, 10], [530, -4],
    [557, -13], [581, -13], [602, -4], [645, 20], [666, 40], [677, 63], [678, 100], [680, 140], [684, 175], [698, 200], [709, 230], [731, 275], [760, 322], [795, 368],
    [830, 420], [860, 480], [880, 540], [890, 600]] },
  { l: 4.8, carte: true, de: 0, p: [[178, -5], [183, -30], [192, -55], [205, -75], [211, -100], [214, -125], [222, -150], [224, -175], [220, -205], [216, -235], [225, -252],
    [240, -275], [258, -293], [280, -300], [298, -310], [307, -330], [313, -355], [318, -375], [326, -396], [340, -396], [376, -391], [420, -377], [446, -352], [456, -330],
    [466, -310], [482, -299], [526, -296], [548, -287], [562, -268], [580, -260], [592, -243], [625, -218], [661, -202], [690, -181], [720, -168], [775, -162], [850, -175],
    [930, -200], [1010, -225], [1106, -246], [1200, -245], [1300, -260], [1380, -295], [1440, -318], [1520, -330], [1600, -335], [1900, -300], [2400, -240]] },
  { l: 4.2, carte: true, de: 0, p: [[318, 36], [330, 63], [337, 80], [352, 110], [366, 150], [378, 190], [392, 230], [402, 256], [408, 272]] },
  { l: 4.6, carte: true, p: [[-31, 46], [-46, 61], [-55, 86], [-59, 111], [-57, 135], [-48, 165], [-30, 187], [-48, 214], [-85, 250], [-128, 278], [-162, 298], [-177, 330],
    [-184, 358], [-200, 383], [-238, 391], [-270, 398], [-293, 412], [-305, 435], [-312, 487], [-322, 525], [-326, 552], [-300, 595], [-262, 640], [-240, 700], [-235, 730],
    [-170, 860], [-55, 1000], [55, 1100], [118, 1172]] },
  { l: 4.4, carte: true, de: 3, p: [[-326, 552], [-360, 565], [-410, 568], [-455, 575], [-504, 568], [-545, 558], [-595, 572], [-645, 574], [-695, 580], [-740, 584], [-765, 580],
    [-790, 612], [-778, 700], [-740, 820], [-690, 940]] },
  { l: 3.6, carte: true, de: 9, p: [[-46, -105], [-58, -120], [-70, -128], [-82, -134], [-95, -146], [-109, -157], [-127, -177], [-152, -183], [-170, -197], [-187, -205],
    [-220, -212], [-238, -223], [-249, -237], [-255, -255], [-274, -271], [-284, -292], [-302, -310], [-306, -330], [-313, -357], [-321, -380], [-332, -407], [-337, -440],
    [-335, -470], [-325, -488], [-322, -500], [-328, -520], [-322, -540]] },
  { l: 4, de: 1, p: [[1478, -324], [1478, -292], [1477, -262]] },
  { l: 4.4, carte: true, de: 3, p: [[-41, 56], [-59, 70], [-74, 90], [-90, 103], [-115, 122], [-135, 123], [-181, 128], [-240, 131], [-288, 130], [-310, 118], [-333, 95],
    [-360, 82], [-385, 60], [-406, 51], [-433, 52], [-460, 47], [-497, 64], [-520, 83], [-545, 95], [-593, 99], [-614, 98], [-657, 111], [-700, 112], [-738, 110], [-769, 100],
    [-794, 93], [-829, 100], [-911, 120], [-1080, 120], [-1250, 122], [-1470, 112], [-1750, 90], [-2100, 40]] },
  { l: 3.8, carte: true, de: 0, vers: 3, p: [[245, 15], [234, 38], [222, 62], [205, 82], [186, 102], [165, 127], [139, 152], [106, 175], [78, 186], [48, 187], [16, 181],
    [-10, 184], [-30, 187]] },
  { l: 4.6, carte: true, vers: 1, p: [[-46, -48], [-47, -100], [-48, -160], [-46, -215], [-40, -262], [-28, -305], [-12, -345], [8, -385], [30, -420], [52, -452], [75, -478],
    [100, -492], [135, -484], [178, -459], [225, -430], [248, -421], [256, -428], [280, -431], [302, -435], [322, -430], [330, -411], [328, -396]] },
  { l: 3.6, de: 4, p: [[-765, 580], [-805, 572], [-842, 567]] },
  // 11. Le tour de la butte de Hanging Rock, par le sud.
  { l: 4, carte: true, de: 9, vers: 1, p: [[248, -421], [247, -403], [254, -388], [274, -377], [302, -383], [318, -392], [326, -396]] },
  // 12. Le chemin du milieu, sous la ville : du bout de la grande rue à la traverse.
  { l: 3.6, carte: true, de: 0, vers: 8, p: [[64, 6], [76, 22], [80, 42], [72, 62], [55, 80], [35, 100], [22, 125], [16, 155], [16, 181]] },
  // 13. La route du lac : du carrefour de Mercer, par Two Crows, au nord du lac Don Julio, jusqu'à la grande route, au pied de la falaise.
  { l: 4.2, carte: true, de: 3, vers: 0, p: [[-326, 552], [-300, 553], [-273, 546], [-245, 538], [-222, 535], [-200, 545], [-188, 568], [-177, 594], [-141, 594], [-90, 600],
    [-48, 604], [-24, 614], [-8, 635], [6, 658], [36, 657], [65, 658], [92, 651], [110, 640], [128, 622], [142, 600], [163, 573], [180, 562], [200, 555], [253, 555], [310, 560],
    [350, 558], [430, 556], [500, 555], [560, 552], [604, 562], [640, 565], [700, 573], [760, 575], [820, 568], [875, 558]] },
  // 14. De la route de l'ouest au chemin du sud, en repassant la voie (carte : la route qui croise deux fois la voie au sud de la ville).
  { l: 4, carte: true, de: 7, vers: 3, p: [[-115, 122], [-128, 138], [-151, 159], [-162, 176], [-167, 195], [-169, 230], [-169, 260], [-170, 290], [-175, 315], [-177, 330]] },
  // 15. La route de Mercer de la carte, de l'autre côté de la voie : elle la passe sous la ville et la longe à quinze mètres jusqu'au-delà de Mercer Station.
  { l: 4, carte: true, de: 3, p: [[-30, 187], [-52, 195], [-76, 199], [-102, 201], [-130, 225], [-172, 243], [-210, 253], [-258, 269], [-295, 288], [-331, 313], [-363, 343],
    [-389, 374], [-419, 412], [-444, 444], [-471, 473], [-510, 504], [-553, 525], [-601, 532], [-640, 533], [-690, 533], [-740, 533], [-790, 533], [-839, 534], [-888, 533],
    [-928, 536], [-967, 542], [-1010, 552], [-1055, 566], [-1091, 580], [-1128, 597]] },
  // 16. Le tour de la crête des Twin Rocks, par l'est, le long de la voie de la carte.
  { l: 3.6, carte: true, de: 5, vers: 5, p: [[-95, -146], [-100, -185], [-110, -215], [-115, -250], [-117, -285], [-123, -320], [-124, -368], [-130, -400], [-142, -430],
    [-155, -462], [-175, -476], [-205, -494], [-235, -498], [-268, -503], [-322, -488]] },
  // 17. La route de Springs, vers l'ouest, entre les collines.
  { l: 3.6, carte: true, de: 5, p: [[-284, -292], [-312, -280], [-336, -273], [-360, -285], [-403, -291], [-454, -307], [-501, -338], [-525, -352], [-578, -346], [-632, -336],
    [-673, -313], [-700, -275], [-708, -230], [-709, -190]] },
];
// Les lits à sec : une ravine qui descend de la plaine du nord-ouest à la tête du canyon de Two Crows ; une autre qui coule de la falaise de l'est au lac ;
// une qui descend de la colline boisée, au pied de la butte de Hanging Rock, vers la ville.
export const ARROYOS = [
  { l: 9, prof: 2.6, p: [[-700, -200], [-560, -40], [-450, 120], [-380, 300], [-320, 460], [-262, 600]] },
  { l: 7, prof: 2, p: [[660, 240], [570, 380], [480, 520], [425, 610]] },
  { l: 6, prof: 1.8, p: [[420, -470], [360, -400], [322, -330], [272, -250], [215, -185], [160, -120], [120, -75]] },
];
function versSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)));
  const dx = px - ax - vx * t, dz = pz - az - vz * t;
  return dx * dx + dz * dz;
}
function versLigne(pts, x, z) {
  let m = Infinity;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1], b = pts[i];
    const minx = Math.min(a[0], b[0]), maxx = Math.max(a[0], b[0]), minz = Math.min(a[1], b[1]), maxz = Math.max(a[1], b[1]);
    const r = Math.sqrt(m);
    if (x < minx - r || x > maxx + r || z < minz - r || z > maxz + r) continue;
    const d = versSegment(x, z, a[0], a[1], b[0], b[1]);
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
// Les méandres : un peu de bruit sur la distance fait onduler le lit. Le point déplacé est le même pour tous les lits (de 35 m au plus).
const meandre = (x, z) => [x + (fbm(x * 0.009, z * 0.009, 2) - 0.5) * 70, z + (fbm(z * 0.009, x * 0.009, 2) - 0.5) * 70];
/* Loin de la boîte d'un lit, de plus de ce qu'on y regarde, sa distance n'importe pas : on ne la mesure pas (ni, plus loin encore, les méandres).
   Ce qu'on en tire ne change pas d'un bit. */
for (const a of ARROYOS) {
  const xs = a.p.map((q) => q[0]), zs = a.p.map((q) => q[1]);
  a.boite = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
}
const loinDuLit = (a, x, z, d) => x < a.boite[0] - d || x > a.boite[1] + d || z < a.boite[2] - d || z > a.boite[3] + d;

// ---------------------------------------------------------------------------------------- la hauteur
// Le rectangle de la ville, où tout reste à plat. Passé cela, le terrain se met à vivre.
const VILLE = { x: 92, z: 62 };
export function masqueVille(x, z) {
  const dx = Math.max(0, Math.abs(x) - VILLE.x), dz = Math.max(0, Math.abs(z) - VILLE.z);
  return lisse(0, 125, Math.hypot(dx, dz));
}
function ondulations(x, z) {
  // Au nord, le bassin reste presque plat. Au sud-ouest, les collines se lèvent ; à l'est, la grande côte.
  const nord = lisse(-200, -700, z);
  const sudOuest = lisse(150, 900, -x + z * 0.8);
  const est = lisse(200, 750, x);
  // À l'ouest, au-delà de la voie, la plaine de broussailles : à peine ondulée jusqu'aux collines rondes du fond, comme quand on quitte la ville à cheval dans le jeu.
  const plaine = lisse(-110, -420, x) * (1 - lisse(250, 750, z)) * lisse(-1000, -650, z) * (1 - lisse(-1500, -2100, x));
  const ampleur = (mel(1, 0.42, nord) + sudOuest * 1.5 + est * 1.1) * mel(1, 0.35, plaine);
  let y = (fbm(x * 0.0032 + 7, z * 0.0032, 4) - 0.5) * 44 * ampleur;
  y += (fbm(x * 0.012, z * 0.012 + 3, 3) - 0.5) * 9 * ampleur;
  y += (fbm(x * 0.05 + 11, z * 0.05, 2) - 0.5) * 1.5;
  // Les dunes basses : du sable poussé par le vent d'ouest.
  y += Math.sin((x + z * 0.4) * 0.05 + fbm(x * 0.01, z * 0.01, 2) * 8) * 0.28 * (1 - nord * 0.5);
  /* La grande côte de l'est. Et, de la ville au pied de la falaise, le pays monte doucement (carte de RDR2 : les courbes serrées entre la ville et
     la limite des comtés) ; la marche elle-même, c'est la falaise (falaiseEst). Rien au nord de z = -560 : la voie et sa corniche n'en voient rien. */
  y += est * 26 * lisse(450, 1100, x) + 9 * lisse(140, 540, x) * lisse(-560, -440, z) * (1 - lisse(520, 800, z));
  y -= 2;
  return y;
}

function hauteurSansPlat(x, z) {
  const m = masqueVille(x, z);
  let y = 0;
  if (m > 0) {
    y = ondulations(x, z) + plateau(x, z) + escarpement(x, z) + falaiseEst(x, z) + rioBravo(x, z);
    if (!sansBaie) y -= baie(x, z);
    // La rivière, son canyon, le lac : creusés avant qu'on y pose les rochers (Del Lobo a les pieds dans l'eau).
    y = creuser(x, z, y);
    let dessus = 0;
    // Rien ne comble le lit de la rivière : elle traverse collines et mesas en canyon (sauf Del Lobo Rock, qui a les pieds dans l'eau).
    let lit = -1;
    for (const f of formesEn(x, z)) {
      if (sansEperon && f.horsProfil) continue;
      let h = forme(f, x, z);
      // (Seules les formes assez près de la rivière la regardent : on le sait une fois pour toutes.)
      if (h > 0 && !f.piedsDansLEau && (f.presRiv ??= versLigne(RIVIERE.p, f.x, f.z) < Math.max(f.rx, f.rz) * (2.2 + (f.talus ?? 0.5) * 2) + RIVIERE.eau + RIVIERE.rives + 120)) {
        if (lit < 0) lit = lisse(RIVIERE.eau * 0.9, RIVIERE.eau + RIVIERE.rives + 60, versRiviere(x, z));
        h *= lit;
      }
      dessus = Math.max(dessus, h);
    }
    if (x < -2100) dessus = Math.max(dessus, gaptooth(x, z) * (z > 1300 ? lisse(RIVIERE.eau * 0.9, RIVIERE.eau + RIVIERE.rives + 60, versRiviere(x, z)) : 1));
    // Les formes se posent sur le sol, sans s'y ajouter à plat ; dans un creux (le lit de la rivière), elles partent du fond.
    y = Math.max(y, (y > 0 ? y * 0.5 : y) + dessus);
    // Les lits à sec.
    let ax = NaN, az = NaN;
    for (const a of ARROYOS) {
      if (loinDuLit(a, x, z, a.l * 2.4 + 36)) continue;
      if (ax !== ax) [ax, az] = meandre(x, z);
      if (loinDuLit(a, ax, az, a.l * 2.4 + 1)) continue;
      const d = versLigne(a.p, ax, az);
      if (d < a.l * 2.4) y -= a.prof * (1 - lisse(a.l * 0.45, a.l * 2.4, d));
    }
    y *= m;
  }
  // Les routes et la voie aplanissent ce qu'elles traversent.
  return y;
}

// Là où l'on a bâti, le terrain s'aplanit : une cour, une butte arasée.
const PLATS = [
  { x: LIEUX.chapelle.x + 8, z: LIEUX.chapelle.z, r: 38 }, { x: LIEUX.corbeaux.x, z: LIEUX.corbeaux.z, r: 22 }, { x: LIEUX.cimetiere.x, z: LIEUX.cimetiere.z, r: 30 },
  { x: LIEUX.ferme.x - 20, z: LIEUX.ferme.z, r: 82 }, { x: LIEUX.mercer.x, z: LIEUX.mercer.z, r: 46, quai: true }, { x: LIEUX.ranch.x, z: LIEUX.ranch.z, r: 74 },
  { x: LIEUX.fort.x, z: LIEUX.fort.z, r: 92 }, { x: LIEUX.pendu.x, z: LIEUX.pendu.z, r: 5 }, { x: LIEUX.plainview.x, z: LIEUX.plainview.z, r: 70 },
];
// Le niveau du lac : un peu sous la plaine qui l'entoure (le bas de ses abords, sans ses ravines) ; sa berge (creuser) le retient ailleurs.
{
  sansLac = true;
  const L = LAC, c = Math.cos(L.rot), s = Math.sin(L.rot), h = [];
  for (let k = 0; k < 72; k += 1) {
    const a = (k / 72) * 6.283, u = Math.cos(a) * L.rx * 1.3, w = Math.sin(a) * L.rz * 1.3;
    h.push(hauteurSansPlat(L.x + u * c - w * s, L.z + u * s + w * c));
  }
  sansLac = false;
  h.sort((p, q) => p - q);
  L.niveau = h[Math.floor(h.length * 0.3)] - 1.2;
}
for (const p of PLATS) p.y = p.yFixe ?? hauteurSansPlat(p.x, p.z);
export function hauteurBrute(x, z) {
  let y = hauteurSansPlat(x, z);
  for (const p of PLATS) {
    // Plus loin qu'elle sur l'un des deux axes, une cour ne compte pas : la distance ne serait pas plus petite.
    const dx = x - p.x, dz = z - p.z, r = p.r * 1.8;
    if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue;
    const d = Math.hypot(dx, dz);
    if (d < r) y += (p.y - y) * lisse(r, p.r, d);
  }
  return y;
}

// Une courbe : Catmull-Rom centripète, la même que celle qui pose les rails. De longs segments droits ne font pas une route.
export function affiner(pts, pas = 20) {
  const out = [pts[0]];
  const dis = (a, b) => Math.max(1e-4, Math.pow((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, 0.25));
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i], p2 = pts[i + 1];
    const p0 = i > 0 ? pts[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3 = i + 2 < pts.length ? pts[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const d0 = dis(p0, p1), d1 = dis(p1, p2), d2 = dis(p2, p3);
    const tan = (a, b, c, da, db) => [0, 1].map((k) => ((b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db) * d1);
    const t1 = tan(p0, p1, p2, d0, d1), t2 = tan(p1, p2, p3, d1, d2);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(1, Math.ceil(L / pas));
    for (let k = 1; k <= n; k += 1) {
      const t = k / n, t2c = t * t, t3 = t2c * t;
      const h00 = 2 * t3 - 3 * t2c + 1, h10 = t3 - 2 * t2c + t, h01 = -2 * t3 + 3 * t2c, h11 = t3 - t2c;
      out.push([0, 1].map((c) => h00 * p1[c] + h10 * t1[c] + h01 * p2[c] + h11 * t2[c]));
    }
  }
  return out;
}
export const VOIE_FINE = affiner(VOIE, 14);
// Les routes serpentent un peu entre les points qu'on leur a donnés : elles vont où les roues ont bien voulu aller. Jamais dans la ville.
ROUTES.forEach((ro, i) => {
  const brut = affiner(ro.p, 22);
  let L = 0;
  for (let k = 1; k < brut.length; k += 1) L += Math.hypot(brut[k][0] - brut[k - 1][0], brut[k][1] - brut[k - 1][1]);
  let s = 0;
  ro.ctrl = ro.p;
  ro.p = brut.map(([x, z], k) => {
    const a = brut[Math.max(0, k - 1)], b = brut[Math.min(brut.length - 1, k + 1)];
    const ln = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (k) s += Math.hypot(x - brut[k - 1][0], z - brut[k - 1][1]);
    const onde = (fbm(s * 0.0085 + i * 9.7, 3.3 + i, 2) - 0.5) * 2 * ro.l * 1.7 + (fbm(s * 0.03, 7.7 + i, 2) - 0.5) * ro.l * 0.5;
    // Une route relevée sur la carte a déjà les courbes de la carte : elle n'ondule plus que d'un tiers.
    const ampleur = ro.carte ? 0.3 : 1;
    const f = masqueVille(x, z) * lisse(0, 70, s) * lisse(0, 70, L - s) * ampleur;
    return [x - ((b[1] - a[1]) / ln) * onde * f, z + ((b[0] - a[0]) / ln) * onde * f];
  });
});
/* Les embranchements : la route qui en quitte une autre (de) ou la rejoint (vers) y est raccordée après les méandres. Son bout va au point le plus proche
   de l'autre, et les cinquante premiers mètres suivent en douceur : pas de route qui s'arrête à deux mètres d'une autre. */
ROUTES.forEach((ro) => {
  const raccorder = (autre, debut) => {
    const q = debut ? ro.p[0] : ro.p[ro.p.length - 1];
    let m = Infinity, cible = q;
    for (let i = 1; i < autre.p.length; i += 1) {
      const [ax, az] = autre.p[i - 1], [bx, bz] = autre.p[i], vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((q[0] - ax) * vx + (q[1] - az) * vz) / (vx * vx + vz * vz || 1)));
      const d = Math.hypot(q[0] - ax - vx * t, q[1] - az - vz * t);
      if (d < m) { m = d; cible = [ax + vx * t, az + vz * t]; }
    }
    const dx = cible[0] - q[0], dz = cible[1] - q[1];
    const n = ro.p.length;
    let s = 0;
    for (let k = 0; k < n; k += 1) {
      const i = debut ? k : n - 1 - k;
      if (k) s += Math.hypot(ro.p[i][0] - ro.p[debut ? i - 1 : i + 1][0], ro.p[i][1] - ro.p[debut ? i - 1 : i + 1][1]);
      if (s > 50) break;
      const f = 1 - lisse(0, 50, s);
      ro.p[i] = [ro.p[i][0] + dx * f, ro.p[i][1] + dz * f];
    }
  };
  if (ro.de !== undefined) raccorder(ROUTES[ro.de], true);
  if (ro.vers !== undefined) raccorder(ROUTES[ro.vers], false);
});

// La voie et les routes : on adoucit ce qu'elles traversent. On lit la hauteur le long de la ligne, très lissée, puis on y ramène le terrain tout près, en pente douce.
const lignesPlates = (() => {
  const faire = (pts, largeur, lissage, fen, voie = false, rails = null) => {
    sansEperon = sansBaie = voie;
    const hs = pts.map(([x, z]) => hauteurBrute(x, z));
    sansEperon = sansBaie = false;
    const ys = hs.map((_, i) => {
      let s = 0, c = 0;
      for (let k = -fen; k <= fen; k += 1) if (hs[i + k] !== undefined) { s += hs[i + k]; c += 1; }
      return s / c;
    });
    // Devant un quai, la voie est à la hauteur du quai.
    pts.forEach(([x, z], i) => {
      for (const p of PLATS) {
        if (!p.quai) continue;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r + 260) ys[i] = mel(p.y, ys[i], lisse(p.r, p.r + 260, d));
      }
    });
    // Un passage à niveau : la route monte ou descend à la hauteur des rails, en rampe, au lieu de passer dessous.
    if (rails) {
      pts.forEach(([x, z], i) => {
        let dm = Infinity, yv = 0;
        for (const s of rails.seg) {
          if (s.tube || s.pont || (Math.abs(x - s.a[0]) > 200 && Math.abs(x - s.b[0]) > 200)) continue;
          const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
          const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
          const d2 = (x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2;
          if (d2 < dm) { dm = d2; yv = mel(s.ya, s.yb, t); }
        }
        if (dm < 120 * 120) ys[i] = mel(yv, ys[i], lisse(12, 120, Math.sqrt(dm)));
      });
    }
    const seg = [];
    let d = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push({ a: pts[i - 1], b: pts[i], ya: ys[i - 1], yb: ys[i], d0: d, d1: d + L, i, lis: voie && corniche(pts[i - 1][0], pts[i - 1][1]) ? 9 : lissage });
      d += L;
    }
    const l = { seg, largeur, lissage, voie };
    if (voie) {
      // Le tunnel : les segments où l'éperon passe 8 m au-dessus du sol d'origine. Ses deux bouches, à la distance où ça commence et finit.
      const vrai = pts.map(([x, z]) => hauteurBrute(x, z));
      const dans = pts.map(([x, z], i) => Math.max(forme(EPERON, x, z), forme(EPAULE, x, z)) > 8 && vrai[i] - ys[i] > 9);
      // Seulement dans la baie : ailleurs, un remblai suffit (le terrain est ramené à la voie).
      for (const s of seg) s.pont = !dans[s.i] && (baie(...s.a) > 1 || baie(...s.b) > 1) && vrai[s.i] < s.yb - 2.5 && vrai[s.i - 1] < s.ya - 2.5;
      const i0 = dans.indexOf(true), i1 = dans.lastIndexOf(true);
      if (i0 > 0) {
        for (const s of seg) s.tube = s.i > i0 && s.i <= i1 + 1;
        const dA = seg[i0 - 1].d1, dB = seg[i1].d1;
        l.tunnel = { dA, dB, a: [...pts[i0], ys[i0]], b: [...pts[i1 + 1] ?? pts[i1], ys[i1 + 1] ?? ys[i1]], ia: i0, ib: i1 + 1 };
      }
    }
    return l;
  };
  const voie = faire(VOIE_FINE, 7, 34, 24, true);
  return [voie, ...ROUTES.map((r) => faire(r.p, r.l * 1.3, r.l * 5, 6, false, voie))];
})();
const CASE_L = 96, grilleLignes = new Map();
const cleL = (i, j) => (i + 2000) * 5000 + j + 2000;
for (const l of lignesPlates) {
  const m = l.largeur + l.lissage;
  for (const s of l.seg) {
    const i0 = Math.floor((Math.min(s.a[0], s.b[0]) - m) / CASE_L), i1 = Math.floor((Math.max(s.a[0], s.b[0]) + m) / CASE_L);
    const j0 = Math.floor((Math.min(s.a[1], s.b[1]) - m) / CASE_L), j1 = Math.floor((Math.max(s.a[1], s.b[1]) + m) / CASE_L);
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) {
      const c = cleL(i, j);
      let e = grilleLignes.get(c);
      if (!e) grilleLignes.set(c, (e = []));
      let b = e[e.length - 1];
      if (!b || b.l !== l) e.push((b = { l, segs: [] }));
      b.segs.push(s);
    }
  }
}
function aplanir(x, z, y) {
  const e = grilleLignes.get(cleL(Math.floor(x / CASE_L), Math.floor(z / CASE_L)));
  if (!e) return y;
  let res = y;
  for (const { l, segs } of e) {
    let dm = Infinity, ym = 0, sm = null, tm = 0;
    for (const s of segs) {
      const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
      const dx = x - s.a[0] - vx * t, dz = z - s.a[1] - vz * t, d2 = dx * dx + dz * dz;
      if (d2 < dm) { dm = d2; ym = mel(s.ya, s.yb, t); sm = s; tm = t; }
    }
    const lat = Math.sqrt(dm);
    if (sm?.tube) {
      const T = l.tunnel, d = mel(sm.d0, sm.d1, tm), bout = Math.min(d - T.dA, T.dB - d);
      /* Les premiers mètres sous la roche restent dans la tranchée : la bouche et sa paroi taillée sont dehors. La tranchée est large (une
         plate-forme de 50 m au pied de la paroi) : l'éboulis ne vient pas enterrer les flancs de la bouche.
         Elle va jusqu'à 7,5 m sous la roche, au milieu du bloc de la paroi (tunnel.js : sa face à 4 m, 4,5 m d'épaisseur) : à 4,5 m, le maillage fin
         (2,2 m, qui ne suit pas la voie) tirait la marche de l'éperon au travers de la face, en pointes de terre pâle devant la bouche de l'est. */
      if (bout < 7.5) { const k = 1 - lisse(l.largeur + 18, l.largeur + 24, lat); if (k > 0) res = mel(res, ym, k); continue; }
      /* Au-dessus du boyau, d'une bouche à l'autre, une saignée : sans elle, le maillage passerait d'un sommet sous la voie à un sommet
         sur l'éperon au travers du boyau. Le bouchon de roche du tunnel (tunnel.js) la referme par-dessus. */
      if (lat < 3.4) res = Math.min(res, ym - 0.4);
      else if (lat < 6.5) res = Math.max(res, ym + 8.5);
      continue;
    }
    // Sous le viaduc, le sol reste où il est : c'est le vide qu'il franchit.
    if (sm?.pont) continue;
    // Devant les bouches, la plate-forme de la tranchée se prolonge une dizaine de mètres avant de reprendre la largeur de la voie.
    let large = l.largeur;
    if (l.tunnel) { const d = mel(sm.d0, sm.d1, tm), hors = Math.min(Math.abs(d - l.tunnel.dB), Math.abs(l.tunnel.dA - d)); if (hors < 14) large += 18 * (1 - lisse(4, 14, hors)); }
    const k = 1 - lisse(large, large + (sm.lis ?? l.lissage), lat);
    if (k > 0) res = mel(res, ym, k);
  }
  return res;
}
const LIGNE_VOIE = lignesPlates[0];
export const TUNNEL = LIGNE_VOIE.tunnel ?? null;
export function hauteurVoie(x, z) {
  if (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z) return 0;
  let dm = Infinity, ym = 0;
  for (const s of LIGNE_VOIE.seg) {
    const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
    if (Math.abs(x - s.a[0]) > 400 && Math.abs(x - s.b[0]) > 400) continue;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
    const dx = x - s.a[0] - vx * t, dz = z - s.a[1] - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) { dm = d2; ym = mel(s.ya, s.yb, t); }
  }
  return ym * masqueVille(x, z);
}
// Les viaducs : les suites de segments au-dessus du vide, en distance le long de la voie, avec leurs bouts.
export const PONTS = (() => {
  const out = [];
  let cur = null;
  for (const s of LIGNE_VOIE.seg) {
    if (s.pont) { if (!cur) out.push((cur = { dA: s.d0, a: s.a, i0: s.i })); cur.dB = s.d1; cur.b = s.b; cur.i1 = s.i; }
    else cur = null;
  }
  return out;
})();
export function dansPont(x, z, marge = 7) {
  for (const P0 of PONTS) {
    for (let i = P0.i0; i <= P0.i1; i += 1) {
      const s = LIGNE_VOIE.seg[i - 1];
      const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
      if ((x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2 < marge * marge) return true;
    }
  }
  return false;
}
// Dans le tunnel ? Le point de la voie le plus proche est-il sous la roche.
export function dansTunnel(x, z) {
  if (!TUNNEL) return false;
  let dm = Infinity, tube = false;
  for (let i = Math.max(1, TUNNEL.ia - 3); i <= Math.min(LIGNE_VOIE.seg.length, TUNNEL.ib + 3); i += 1) {
    const s = LIGNE_VOIE.seg[i - 1];
    const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
    const d2 = (x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2;
    if (d2 < dm) { dm = d2; tube = Boolean(s.tube); }
  }
  return tube && dm < 49;
}
export const hauteurPourMaillage = (x, z) => aplanir(x, z, hauteurBrute(x, z)) * masqueVille(x, z);
// La hauteur exacte, pour le pied du perso.
export const hauteurFine = (x, z) => (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z ? 0 : hauteurPourMaillage(x, z));

// ---------------------------------------------------------------------------------------- la hauteur en jeu : une grille lue à la volée, pour le perso et ce qu'on pose au sol
const N = 512, COTE = 3000; // ±1500 m
let grille = null;
function preparer() {
  grille = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j += 1) {
    for (let i = 0; i <= N; i += 1) {
      grille[i + j * (N + 1)] = hauteurPourMaillage((i / N - 0.5) * COTE, (j / N - 0.5) * COTE);
    }
  }
}
// La grille toute faite, pour la garder d'une visite à l'autre (memoire.js), ou pour la reprendre.
export function grilleDesHauteurs() {
  if (!grille) preparer();
  return grille;
}
export function poserGrilleDesHauteurs(g) {
  if (g instanceof Float32Array && g.length === (N + 1) * (N + 1)) grille = g;
}
// Faite ou reprise ? (Pour les essais : rien, à l'import des modules, ne doit la demander.)
export const grilleFaite = () => grille !== null;
export function hauteur(x, z) {
  if (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z) return 0;
  if (!grille) preparer();
  const u = (x / COTE + 0.5) * N, v = (z / COTE + 0.5) * N;
  if (u < 0 || v < 0 || u >= N || v >= N) return hauteurPourMaillage(x, z);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = grille[i + j * (N + 1)], b = grille[i + 1 + j * (N + 1)], c = grille[i + (j + 1) * (N + 1)], d = grille[i + 1 + (j + 1) * (N + 1)];
  return (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv) * (masqueVille(x, z) > 0 ? 1 : 0);
}
// La pente, pour éviter de poser un cactus sur une falaise.
export function pente(x, z, e = 4) {
  return Math.hypot(hauteur(x + e, z) - hauteur(x - e, z), hauteur(x, z + e) - hauteur(x, z - e)) / (2 * e);
}
/* Le vrai sol le plus bas sous un pied rond : au centre et sur un cercle (plus, pour un grand pied, un second à mi-rayon). La grille de hauteur() lisse les falaises
   sur six mètres ; au bord d'une paroi, seul le vrai sol (celui du maillage) dit si ce qu'on pose déborde dans le vide. Plus le pied est large, plus on regarde de points :
   quatre pour un caillou, huit pour une plante, seize (et huit au milieu) pour un gros bloc, dont le pied fait jusqu'à dix mètres. */
const CERCLES = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]);
export function solSous(x, z, rayon, n = 8, centre = hauteurFine(x, z)) {
  let m = centre;
  for (let k = 0; k < 16; k += 16 / n) {
    const [c, s] = CERCLES[k];
    m = Math.min(m, hauteurFine(x + c * rayon, z + s * rayon));
    if (n === 16 && k % 2 === 0) m = Math.min(m, hauteurFine(x + c * rayon * 0.5, z + s * rayon * 0.5));
  }
  return m;
}
/* L'assise d'une pierre (flore.js, pierres) : une pierre d'échelle s a une base plate 0,32 s sous son centre, d'environ 0,85 s de rayon. Posée à y,
   elle flotte si le vrai sol passe sous sa base : au bord d'une falaise, sur une pente raide, ou là où la grille ment. Ce qu'on rend :
   - y, si elle tient (le cas presque partout : rien ne bouge) ;
   - un peu plus bas, si le sol ne tombe guère sous elle (moins de la moitié de sa taille) : on l'enfonce dans la pente, sa base touche le point le plus bas ;
   - null, si elle déborde dans le vide : on l'écarte.
   Sur une pente régulière, une pierre ne flotte que passé 0,3 de pente (le sol descend alors de plus de 0,25 s sous son bord) : là où la grille, d'accord avec le vrai sol,
   ne voit pas plus de 0,12 de pente sur sa largeur ni sur le double, elle tient, et on ne regarde pas autour. Il y en a des dizaines de milliers. */
export function assise(x, z, s, y) {
  const rayon = s * 0.85, tolere = Math.max(0.03 * s, 0.04), c = hauteurFine(x, z);
  if (y - 0.32 * s - c <= tolere && pente(x, z, Math.max(4, rayon)) < 0.12 && pente(x, z, Math.max(8, rayon * 2)) < 0.12 && Math.abs(c - hauteur(x, z)) < 0.1) return y;
  const m = solSous(x, z, rayon, rayon < 0.5 ? 4 : rayon < 3 ? 8 : 16, c);
  if (y - 0.32 * s - m <= tolere) return y;
  if (c - m > 0.5 * s) return null;
  return m + 0.3 * s;
}
// À quel point on est dans un lit de rivière à sec (0 à 1) : sert au dessin du sol et à la flore.
export function dansArroyo(x, z) {
  let k = 0, ax = NaN, az = NaN;
  for (const a of ARROYOS) {
    if (loinDuLit(a, x, z, a.l * 1.5 + 36)) continue;
    if (ax !== ax) [ax, az] = meandre(x, z);
    if (loinDuLit(a, ax, az, a.l * 1.5 + 1)) continue;
    const d = versLigne(a.p, ax, az);
    if (d < a.l * 1.5) k = Math.max(k, 1 - lisse(a.l * 0.5, a.l * 1.5, d));
  }
  return k;
}
export const LIGNES = { VOIE, VOIE_FINE, ROUTES, ARROYOS, versLigne };
