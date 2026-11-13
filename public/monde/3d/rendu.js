/* Armadillo en 3D — le moteur du dessin. La scène n'est plus peinte éclairée : chaque matière dit seulement ce qu'elle est (sa couleur, son orientation, son poli),
   et la lumière vient ensuite, une seule fois par pixel. C'est ce qui permet à la même ville de changer entièrement d'allure :
   1. les ombres du soleil (ombres.js), le ciel et ses nuages ;
   2. les matières (trois toiles) et la profondeur ;
   3. l'ombre des recoins, ce qui est à couvert, le soleil, le ciel, le sol qui renvoie la lumière, les lanternes et les fenêtres ;
   4. l'encre, les hachures, puis ce qui est transparent (les persos, la poussière) ;
   5. l'air : la poussière que traversent les rayons, la brume ;
   6. l'image se reconstruit d'une image à l'autre, ce qui rend tout parfaitement net et sans escalier ;
   7. la mise au point, le halo, le film ou l'impression.
   Une « direction artistique » n'est qu'un jeu de réglages de toutes ces étapes. */
import * as THREE from "./vendor/three.module.min.js";
import { creerOmbres } from "./ombres.js";
import { envoyerToiles } from "./toiles.js";

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/* Les directions artistiques. La première est celle par défaut. mode : 0 dessin, 1 gravure, 2 encre noire, 3 découpage, 4 pixel, 5 sérigraphie, 6 plaque photographique. */
const BASE = {
  // Les matières : ce qu'on garde du dessin du bois (detail), du relief (relief), des salissures (patine).
  detail: 1, relief: 1, patine: 1,
  // La lumière. cel : combien elle est tranchée en aplats ; seuil et doux : où et comment ; tan : la largeur du soleil (0 : ombre franche) ;
  // aplat : le ciel éclaire pareil partout ; chaud : l'ombre tire vers le chaud ; brille : les reflets du soleil ; ao, couvert, rebond : les recoins, le dessous des auvents, la lumière renvoyée par le sol.
  cel: 0, seuil: 0.3, doux: 0.05, tan: 0.02, aplat: 0, chaud: 0, brille: 0.5, ao: 1, couvert: 1, rebond: 1, soleil: 1, ciel: 1,
  // gi : la lumière qui rebondit d'une surface à l'autre, avec sa couleur ; reflet : les planchers vernis, les métaux, les vitres, qui renvoient ce qu'ils voient.
  gi: 1, reflet: 1,
  // L'encre : force, épaisseur, épaisseur du contour, force des plis et des changements de matière ; teinte : le trait prend la couleur de ce qu'il borde.
  encre: 0, largeur: 1, contour: 1.6, plis: 0.8, idTrait: 0.7, teinte: 0, couleurEncre: "#1c100a", creux: 0.4, hach: 0, trame: 0, lames: 1,
  // L'air.
  vol: 0.6, brume: 1, chaleur: 0.4,
  // Le ciel : aplat 0 (des volumes) à 1 (des à-plats francs).
  cielAplat: 0, cielSat: 1,
  // L'image : exposition, courbe (0 douce, 1 film), saturation, contraste, vignette, grain, netteté, mise au point (ouverture), tilt (maquette), halo, éclat de lentille, bandes noires, couleur des ombres et des clairs.
  expo: 1, film: 0, sat: 1, contraste: 1, vignette: 0, grain: 0, nettete: 0.35, ouverture: 0, tilt: 0, bloom: 0.5, flare: 0, cadre: 0, ombresC: [1, 1, 1], clairsC: [1, 1, 1], bandes: 0, papier: 0,
  mode: 0,
};
const S = (o) => ({ ...BASE, ...o });
export const STYLES = {
  net: S({
    nom: "Kafmonde net — le dessin propre", resume: "Un trait sûr, des aplats francs, le soleil tranché : ce que le 2D fait de mieux.",
    detail: 0.75, relief: 0.35, patine: 0.4, cel: 0.8, seuil: 0.2, doux: 0.05, tan: 0.02, aplat: 0.35, chaud: 0.55, brille: 0.12, ao: 0.62, couvert: 0.55, rebond: 1.2,
    encre: 1, largeur: 1.15, contour: 1.7, plis: 0.85, idTrait: 0.9, teinte: 0.32, creux: 0.55, lames: 0.45,
    vol: 0.35, brume: 0.9, chaleur: 0, cielAplat: 0.85, cielSat: 1.05, expo: 1, sat: 1.1, contraste: 1.03, vignette: 0.05, nettete: 0.5, bloom: 0.34,
  }),
  ligneclaire: S({
    gi: 0.6, reflet: 0.4,
    nom: "Ligne claire — l'album de 1955", resume: "Hergé, Jacobs : un seul trait, partout le même, des couleurs posées à plat, l'ombre réduite à sa plus simple forme. Tout se lit du premier coup d'œil.",
    detail: 0, relief: 0, patine: 0, cel: 1, seuil: 0.14, doux: 0.006, tan: 0.0008, aplat: 1, chaud: 0.3, brille: 0, ao: 0, couvert: 0.25, rebond: 0.25,
    encre: 1, largeur: 0.82, contour: 1.25, plis: 1, idTrait: 1, teinte: 0, couleurEncre: "#120f0d", creux: 0,
    vol: 0, brume: 0.55, chaleur: 0, cielAplat: 1, cielSat: 0.92, sat: 1.04, contraste: 1.02, nettete: 0.6, bloom: 0,
  }),
  papier: S({
    gi: 0.5, reflet: 0,
    nom: "Papier découpé — le théâtre de carton", resume: "Plus aucun trait : la ville est faite de feuilles de couleur, chaque plan posé sur le suivant et lui jetant son ombre. Le 2D le plus franc, dans une vraie profondeur.",
    detail: 0, relief: 0, patine: 0, cel: 1, seuil: 0.14, doux: 0.01, tan: 0.0012, aplat: 0.9, chaud: 0.4, brille: 0, ao: 0, couvert: 0.5, rebond: 0.4, creux: 0,
    encre: 0, vol: 0, brume: 0.5, chaleur: 0, cielAplat: 1, cielSat: 0.9, sat: 1.02, contraste: 1, nettete: 0.3, bloom: 0, papier: 1, mode: 3,
  }),
  blueberry: S({
    nom: "Blueberry — la ligne de Giraud", resume: "La grande BD de western : un trait fin et précis, des hachures nettes dans l'ombre, des couleurs d'imprimerie, un ciel immense.",
    detail: 0.35, relief: 0.15, patine: 0.15, cel: 1, seuil: 0.16, doux: 0.012, tan: 0.0015, aplat: 0.85, chaud: 0.2, brille: 0, ao: 0.2, couvert: 0.3, rebond: 0.5,
    encre: 1, largeur: 0.72, contour: 1.9, plis: 1, idTrait: 1, teinte: 0, couleurEncre: "#14100e", creux: 0, hach: 1,
    vol: 0, brume: 0.8, chaleur: 0, cielAplat: 1, cielSat: 1.15, sat: 1.18, contraste: 1.06, nettete: 0.65, bloom: 0, bandes: 0,
  }),
  technicolor: S({
    nom: "Technicolor 1956 — le film", resume: "Plus un trait : la vraie lumière, la matière, la poussière dans les rayons, le grain et le format large de La Prisonnière du désert.",
    detail: 1, relief: 1, patine: 1, tan: 0.016, brille: 0.8, ao: 1, couvert: 1, rebond: 1.05, soleil: 1.22, ciel: 0.82, creux: 0.16,
    vol: 0.55, brume: 0.65, chaleur: 0.5, cielSat: 1.3, expo: 1.06, film: 1, sat: 1.1, contraste: 1.14, vignette: 0.2, grain: 0.022, nettete: 0.3, ouverture: 0.05, bloom: 0.5, flare: 0.45, cadre: 2.39, ombresC: [0.9, 0.97, 1.16], clairsC: [1.02, 1.0, 0.98],
  }),
  maquette: S({
    nom: "La maquette — un diorama vivant", resume: "Une ville miniature sous une lampe : les persos 2D dans un décor précieux, le flou de l'objectif macro, des lumières qui bavent, façon HD-2D.", vue: { tangage: 0.62, distance: 26 },
    detail: 0.9, relief: 0.8, patine: 0.55, tan: 0.03, brille: 1, ao: 1, couvert: 0.9, rebond: 1.4, soleil: 1.05, ciel: 1.05, creux: 0.6,
    vol: 0.5, brume: 0.4, chaleur: 0, expo: 1.0, film: 1, sat: 1.05, contraste: 1.05, vignette: 0.28, nettete: 0.3, tilt: 1, bloom: 0.9, ombresC: [0.96, 0.97, 1.1], clairsC: [1.03, 1.0, 0.97],
  }),
  serigraphie: S({
    gi: 0.3, reflet: 0,
    nom: "L'affiche — sérigraphie six encres", resume: "Une affiche de cinéma des années 60 : six encres, des trames, le papier, un calage imparfait. Chaque image est un poster.",
    detail: 0.15, relief: 0, patine: 0, cel: 1, seuil: 0.2, doux: 0.03, tan: 0.002, aplat: 0.9, brille: 0, ao: 0.35, couvert: 0.4, rebond: 0.4, encre: 0.85, largeur: 1, contour: 1.8, idTrait: 0.8, creux: 0, couleurEncre: "#17131f",
    vol: 0, brume: 0.7, chaleur: 0, cielAplat: 1, sat: 1, nettete: 0.3, bloom: 0, papier: 1, mode: 5,
  }),
  noire: S({
    nom: "Encre noire — tout en contraste", resume: "Du noir, du blanc, une seule couleur : le soleil découpe la ville au couteau. Les persos sont les seuls à vivre en couleur.",
    detail: 0, relief: 0, patine: 0, cel: 1, seuil: 0.14, doux: 0.01, tan: 0.001, aplat: 1, brille: 0, ao: 0, couvert: 0, rebond: 0, encre: 1, largeur: 0.9, contour: 2.2, plis: 1, idTrait: 1, creux: 0, couleurEncre: "#050505",
    vol: 0, brume: 0, chaleur: 0, cielAplat: 1, sat: 1, nettete: 0.4, bloom: 0, mode: 2,
  }),
  gravure: S({
    gi: 0.4, reflet: 0,
    nom: "Gravure 1880 — Harper's Weekly", resume: "Comme dans les journaux de l'époque : la ville gravée au burin, des tailles qui suivent les murs et s'enflent dans l'ombre, le papier jauni.",
    detail: 0.3, relief: 0.3, patine: 0.3, tan: 0.006, aplat: 0.3, brille: 0, ao: 1, couvert: 1, rebond: 0.8, encre: 1, largeur: 0.8, contour: 1.8, plis: 0.9, idTrait: 0.7, creux: 0, couleurEncre: "#231a12",
    vol: 0, brume: 1, chaleur: 0, cielAplat: 0.4, nettete: 0.4, bloom: 0, papier: 1, mode: 1,
  }),
  collodion: S({
    nom: "Plaque au collodion — la photo de 1880", resume: "Une vraie plaque de l'époque : le ciel brûlé, les bleus clairs, les rouges noirs, le bord de la plaque, le temps de pose.",
    detail: 1, relief: 1, patine: 1, tan: 0.02, brille: 0.5, ao: 1, couvert: 1, rebond: 0.9, vol: 0.5, brume: 1.3, chaleur: 0, expo: 1.15, film: 1, nettete: 0.1, ouverture: 0.08, bloom: 0.5, mode: 6,
  }),
  pixel: S({
    gi: 0.7, reflet: 0,
    nom: "Pixel art 16 bits", resume: "La même ville, comme sur une console de 1994.",
    detail: 0.8, relief: 0, patine: 0.4, cel: 0.8, seuil: 0.22, doux: 0.05, tan: 0, aplat: 0.5, brille: 0, ao: 0.5, couvert: 0.5, encre: 0.9, largeur: 1, contour: 1.2, idTrait: 0.8, creux: 0.3, couleurEncre: "#1c1014", vol: 0, chaleur: 0, cielAplat: 1, sat: 1.15, contraste: 1.05, nettete: 0, bloom: 0, mode: 4,
  }),
};

/* La qualité : ce qu'une machine modeste peut retirer sans changer le dessin. */
export const QUALITES = {
  ultra: { nom: "Ultra", echelle: 1, ao: 20, ombre: 8192, ssombres: 8, pcf: 22, vol: 28, nuages: 40, gi: [5, 10], ssr: 36 },
  haute: { nom: "Haute", echelle: 1, ao: 14, ombre: 4096, ssombres: 6, pcf: 14, vol: 18, nuages: 26, gi: [3, 8], ssr: 24 },
  moyenne: { nom: "Moyenne", echelle: 0.8, ao: 8, ombre: 4096, ssombres: 3, pcf: 8, vol: 10, nuages: 14, gi: [2, 6], ssr: 0 },
  basse: { nom: "Basse", echelle: 0.62, ao: 0, ombre: 2048, ssombres: 0, pcf: 4, vol: 0, nuages: 0 },
};

/* La force des grands effets, par-dessus la direction artistique (curseurs.js) : la plupart multiplient ce que dit le style (1 : le style tel
   quel), lus à chaque image. Un effet ramené à zéro ne coûte plus rien : sa passe n'est plus faite (les recoins, la lumière renvoyée, les
   reflets, l'air). L'image reconstruite (taa) : la part de l'image nouvelle mêlée à l'historique ; moins, l'image est plus lisse et traîne
   davantage derrière ce qui bouge. */
/* Ce qui doit se régler sur la caméra juste avant le passage des matières, et reprendre sa place juste après : { avant(scene, pv, marge, camera), apres() }.
   pv : la projection et la vue de la caméra, sans le décalage de l'image ; marge : de combien élargir le cadre (une fraction de l'écran) pour couvrir
   ce décalage ; camera : la caméra de l'image. Les plantes s'y rangent (flore.js, AU_CADRE), et les bâtiments cachés (occultation.js). */
export const AVANT_MATIERES = new Set();

/* Ce qui bouge de soi-même (les persos dessinés, leur ombre) : l'image reconstruite (TAA_FS) ne savait suivre que la caméra. Caméra posée, elle
   prenait le perso qui passe pour du décor immobile, gardait 95 % de l'image d'avant à chaque pixel et le laissait traîner derrière lui : un flou
   sur tout ce qui bouge, d'autant plus long que les images sont rares (à 30 images/s, deux fois plus long qu'à 60) ou l'image calculée petite
   (la qualité moyenne ou basse, la finesse qui baisse d'elle-même sur une machine qui peine). Ce qui est rangé ici est redessiné, après les
   transparents, dans une toile de vitesses (sa place à l'écran, moins celle de l'image d'avant) : la reconstruction va chercher l'histoire là où
   il était. o : un objet de la scène (ses enfants suivent) ; voile : il ne fait que se poser sur ce qui est dessous (une ombre au sol), on suit
   ce dessous (immobile) et l'on se méfie de l'histoire ; dessin : son dessin change sur place (la marche, les gestes), on n'en garde que peu d'images.
   Un objet sorti de la scène est oublié au bout de quelques secondes. */
export const MOBILES = new Map();
export function marquerMobile(o, { voile = false, dessin = false } = {}) {
  if (o) MOBILES.set(o, { voile, dessin, absent: 0 });
  return o;
}

export const REGLAGES_RENDU = {
  ao: { nom: "Ombre des recoins (AO), × du style", v: 1, min: 0, max: 2, pas: 0.05 },
  gi: { nom: "Lumière qui rebondit (GI), × du style", v: 1, min: 0, max: 2, pas: 0.05 },
  reflet: { nom: "Reflets des planchers, vitres et métaux (SSR), × du style", v: 1, min: 0, max: 2, pas: 0.05 },
  encre: { nom: "Encre : force des traits, × du style", v: 1, min: 0, max: 2, pas: 0.05 },
  largeur: { nom: "Encre : épaisseur des traits, × du style", v: 1, min: 0.4, max: 2.5, pas: 0.05 },
  contour: { nom: "Encre : contour des silhouettes, × du style", v: 1, min: 0.4, max: 2, pas: 0.05 },
  vol: { nom: "Air : rayons et poussière dans la lumière, halo des lampes, × du style", v: 1, min: 0, max: 2.5, pas: 0.05 },
  brume: { nom: "Air : brume, × du style", v: 1, min: 0, max: 3, pas: 0.05 },
  taa: { nom: "Image reconstruite (TAA) : part de l'image nouvelle (moins : plus lisse, plus de traînée)", v: 0.1, min: 0.03, max: 0.5, pas: 0.01 },
  expo: { nom: "Exposition, × du style", v: 1, min: 0.5, max: 1.6, pas: 0.01 },
  sat: { nom: "Saturation, × du style", v: 1, min: 0, max: 1.8, pas: 0.01 },
  contraste: { nom: "Contraste, × du style", v: 1, min: 0.6, max: 1.5, pas: 0.01 },
  bloom: { nom: "Halo des lumières vives, × du style", v: 1, min: 0, max: 3, pas: 0.05 },
  nettete: { nom: "Netteté de l'image, × du style", v: 1, min: 0, max: 3, pas: 0.05 },
  vignette: { nom: "Vignette : les bords qui s'assombrissent (ajoutée au style)", v: 0, min: 0, max: 0.6, pas: 0.01 },
  definition: { nom: "Définition de l'image calculée, × de celle de l'écran (moins : plus léger pour la carte graphique ; l'image se reconstruit à la définition de l'écran)", v: 1, min: 0.5, max: 1, pas: 0.05 },
};

const FONCTIONS = /* glsl */`
  uniform highp sampler2D tProf;
  uniform mat4 uInvPV;
  uniform float uNear, uFar, uImage;
  float izDe(float d) { return (uFar + uNear - (2.0 * d - 1.0) * (uFar - uNear)) / (2.0 * uNear * uFar); }
  vec3 mondeDe(vec2 uv, float d) { vec4 p = uInvPV * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p + 5.588238 * mod(uImage, 64.0), vec2(0.06711056, 0.00583715)))); }
`;

const COPIE_PROF_FS = "uniform highp sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).r, 0.0, 0.0, 1.0); }";

// ---------------------------------------------------------------------------------------- l'ombre des recoins
const AO_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tNorm;
  uniform vec2 uRes, uResP;
  uniform mat4 uProj, uInvProj, uVue;
  varying vec2 vUv;
  vec3 vuDe(vec2 uv0) { vec2 uv = (floor(uv0 * uResP) + 0.5) / uResP; float d = texture2D(tProf, uv).r; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  void main() {
    float d0 = texture2D(tProf, vUv).r;
    vec3 Nw = texture2D(tNorm, vUv).xyz;
    if (d0 >= 0.99999 || dot(Nw, Nw) < 0.01) { gl_FragColor = vec4(1.0); return; }
    vec3 P = vuDe(vUv);
    vec2 e = 1.0 / uRes;
    vec3 dx1 = vuDe(vUv + vec2(e.x, 0.0)) - P, dx2 = P - vuDe(vUv - vec2(e.x, 0.0));
    vec3 dy1 = vuDe(vUv + vec2(0.0, e.y)) - P, dy2 = P - vuDe(vUv - vec2(0.0, e.y));
    // La normale géométrique : celle du relief ferait des recoins dans chaque veine du bois.
    vec3 N = normalize(cross(dot(dx1, dx1) < dot(dx2, dx2) ? dx1 : dx2, dot(dy1, dy1) < dot(dy2, dy2) ? dy1 : dy2));
    float bruit = ign(gl_FragCoord.xy) * 6.2831853;
    float proche = 0.0, large = 0.0;
    float pxM = uProj[1][1] * uRes.y * 0.5 / -P.z;
    for (float i = 0.0; i < NB_AO; i += 1.0) {
      float t = (i + 0.5) / NB_AO;
      float a = i * 2.39996 + bruit;
      float grand = step(0.5, fract(i * 0.5));
      float Rm = mix(0.42, 2.1, grand);
      float rpx = clamp(Rm * pxM, 2.0, uRes.y * 0.16);
      vec2 s = vUv + vec2(cos(a), sin(a)) * sqrt(t) * rpx * e;
      vec3 v = vuDe(s) - P;
      float d2 = dot(v, v);
      float o = max(0.0, dot(v, N) + P.z * 0.0009) / (d2 + 0.03) * smoothstep(Rm * Rm * 3.0, 0.0, d2);
      if (grand > 0.5) large += o * Rm; else proche += o * Rm;
    }
    float pas = NB_AO * 0.5;
    float ao = clamp(1.0 - proche * 2.0 / pas, 0.0, 1.0) * clamp(1.0 - large * 0.85 / pas, 0.0, 1.0);
    gl_FragColor = vec4(ao, 0.0, 0.0, 1.0);
  }
`;
const AO_FLOU_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tAO;
  uniform vec2 uRes;
  varying vec2 vUv;
  void main() {
    float z0 = 1.0 / izDe(texture2D(tProf, vUv).r);
    float somme = 0.0, poids = 0.0;
    for (float x = -2.0; x <= 2.0; x += 1.0) for (float y = -2.0; y <= 2.0; y += 1.0) {
      vec2 uv = vUv + vec2(x, y) / uRes;
      float z = 1.0 / izDe(texture2D(tProf, uv).r);
      float w = 1.0 / (0.001 + abs(z - z0) / z0 * 80.0);
      somme += texture2D(tAO, uv).r * w;
      poids += w;
    }
    gl_FragColor = vec4(somme / poids, 0.0, 0.0, 1.0);
  }
`;

// ---------------------------------------------------------------------------------------- le soleil et le ciel, sur chaque pixel
const OMBRE_GLSL = /* glsl */`
  #include <packing>
  uniform sampler2D tO0, tO1, tO2, tO3, tCouv;
  uniform mat4 uOM0, uOM1, uOM2, uOM3, uCM;
  uniform vec4 uODemi, uOProf;
  uniform vec4 uOTexel;
  uniform float uTan, uCProf, uCOk;
  float lireO(sampler2D t, vec2 uv) { return unpackRGBAToDepth(texture2D(t, uv)); }
  // Le soleil a une largeur : l'ombre est franche au pied d'un poteau et floue au bout. On cherche d'abord ce qui bouche, à quelle distance, puis on floute d'autant.
  float pcss(sampler2D t, vec4 q, float demi, float prof, float texel, float pente, float bruit) {
    vec2 uv = q.xy;
    float z = q.z;
    float texM = 2.0 * demi * texel;
    float biais = texM * 1.1 / prof;
    float a0 = bruit * 6.2831853;
    float rayonUv = texel * 1.2;
    if (uTan > 0.0008) {
      float rRech = max(uTan * 26.0 / (2.0 * demi), texel * 2.0);
      float somme = 0.0, nb = 0.0;
      for (float i = 0.0; i < 8.0; i += 1.0) {
        float r = sqrt((i + 0.5) / 8.0) * rRech, a = i * 2.39996 + a0;
        vec2 o = vec2(cos(a), sin(a)) * r;
        float zb = lireO(t, uv + o);
        if (zb < z - biais - pente * r * 2.0 * demi / prof) { somme += zb; nb += 1.0; }
      }
      if (nb < 0.5) return 1.0;
      float dz = (z - somme / nb) * prof;
      rayonUv = max(rayonUv, uTan * dz / (2.0 * demi));
    }
    float lumiere = 0.0;
    for (float i = 0.0; i < NB_PCF; i += 1.0) {
      float r = sqrt((i + 0.5) / NB_PCF) * rayonUv, a = i * 2.39996 + a0;
      vec2 o = vec2(cos(a), sin(a)) * r;
      float zb = lireO(t, uv + o);
      lumiere += step(z - biais - pente * r * 2.0 * demi / prof, zb);
    }
    return lumiere / NB_PCF;
  }
  float ombreSoleil(vec3 P, vec3 N, float nl, float bruit) {
    float nl2 = clamp(nl, 0.08, 1.0);
    float pente = min(sqrt(1.0 - nl2 * nl2) / nl2, 5.0);
    float choix = bruit * 0.05;
    vec3 Q = P + N * (0.012 + 0.03 * (1.0 - nl2));
    vec4 q = uOM0 * vec4(Q, 1.0);
    vec2 b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) + choix < 0.97) return pcss(tO0, q, uODemi.x, uOProf.x, uOTexel.x, pente, bruit);
    Q = P + N * (0.03 + 0.09 * (1.0 - nl2));
    q = uOM1 * vec4(Q, 1.0);
    b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) + choix < 0.97) return pcss(tO1, q, uODemi.y, uOProf.y, uOTexel.y, pente, bruit);
    Q = P + N * (0.1 + 0.3 * (1.0 - nl2));
    q = uOM2 * vec4(Q, 1.0);
    b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) + choix < 0.97) return pcss(tO2, q, uODemi.z, uOProf.z, uOTexel.z, pente, bruit);
    Q = P + N * (0.7 + 1.8 * (1.0 - nl2));
    q = uOM3 * vec4(Q, 1.0);
    b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) < 0.99) return pcss(tO3, q, uODemi.w, uOProf.w, uOTexel.w, pente, bruit);
    return 1.0;
  }
  // Ce qui est à couvert : y a-t-il quelque chose au-dessus de ce point, autour de ce point ? Le ciel n'y arrive plus.
  float aCouvert(vec3 P, float bruit) {
    if (uCOk < 0.5) return 1.0;
    vec4 q = uCM * vec4(P, 1.0);
    if (q.x < 0.01 || q.x > 0.99 || q.y < 0.01 || q.y > 0.99) return 1.0;
    float s = 0.0;
    float a0 = bruit * 6.2831853;
    for (float i = 0.0; i < 9.0; i += 1.0) {
      float r = sqrt((i + 0.5) / 9.0) * (1.9 / 260.0), a = i * 2.39996 + a0;
      vec2 o = vec2(cos(a), sin(a)) * r;
      float zb = lireO(tCouv, q.xy + o);
      float dz = (q.z - zb) * uCProf;
      s += smoothstep(0.3, 0.9, dz);
    }
    return 1.0 - s / 9.0;
  }
`;
// ---------------------------------------------------------------------------------------- la lumière qui rebondit : des rayons dans l'écran, qui ramènent la couleur de ce qu'ils touchent, moyennés dans le temps
const GI_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tNorm, tLum, tHist;
  uniform mat4 uPV, uPVPrec;
  uniform float uMelange, uDebut;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tProf, vUv).r;
    vec4 nr = texture2D(tNorm, vUv);
    if (d >= 0.99999 || dot(nr.xyz, nr.xyz) < 0.01) { gl_FragColor = vec4(0.0); return; }
    vec3 N = normalize(nr.xyz);
    vec3 P = mondeDe(vUv, d);
    float zP = 1.0 / izDe(d);
    float b0 = ign(gl_FragCoord.xy), b1 = ign(gl_FragCoord.yx + 17.0), b2 = ign(gl_FragCoord.xy + 41.0);
    vec3 T = normalize(abs(N.y) < 0.9 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)));
    vec3 B = cross(N, T);
    vec3 cumul = vec3(0.0);
    float loin = 1.0 - smoothstep(55.0, 110.0, zP);
    float portee = max(4.5, zP * 0.14);
    if (loin > 0.0) for (float r = 0.0; r < float(RAYONS); r += 1.0) {
      // Une direction au hasard, plus souvent face à la surface.
      float xi1 = fract(b0 + r * 0.6180339), xi2 = fract(b1 + r * 0.7548777);
      float phi = xi1 * 6.2831853, sinT = sqrt(xi2), cosT = sqrt(1.0 - xi2);
      vec3 D = T * cos(phi) * sinT + B * sin(phi) * sinT + N * cosT;
      for (float s = 0.0; s < float(PAS); s += 1.0) {
        float u = (s + 0.2 + 0.8 * b2) / float(PAS);
        float t = 0.05 + portee * u * u;
        vec3 Q = P + N * 0.04 + D * t;
        vec4 c = uPV * vec4(Q, 1.0);
        if (c.w <= 0.1) break;
        vec2 q = c.xy / c.w * 0.5 + 0.5;
        if (q.x < 0.002 || q.x > 0.998 || q.y < 0.002 || q.y > 0.998) break;
        float zs = 1.0 / izDe(texture2D(tProf, q).r);
        float ecart = c.w - zs;
        if (ecart > 0.03 && ecart < 0.3 + t * 0.7) {
          vec3 vu = texture2D(tLum, q).rgb;
          // Une lampe ne doit pas tout brûler : on plafonne ce qu'un seul rayon ramène.
          cumul += min(vu, vec3(3.2));
          break;
        }
      }
    }
    cumul *= loin / float(RAYONS);
    // Ce qu'on en savait l'image d'avant, à sa place d'alors.
    vec4 c0 = uPVPrec * vec4(P, 1.0);
    vec2 uvH = c0.xy / c0.w * 0.5 + 0.5;
    vec4 h = texture2D(tHist, uvH);
    bool ok = uDebut < 0.5 && uvH.x > 0.0 && uvH.x < 1.0 && uvH.y > 0.0 && uvH.y < 1.0 && h.a > 0.0 && abs(h.a - c0.w) < 0.02 * c0.w + 0.06;
    gl_FragColor = vec4(mix(ok ? h.rgb : cumul, cumul, ok ? uMelange : 1.0), zP);
  }
`;
const GI_PLUS_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tGI, tAlbedo, tNorm;
  uniform vec2 uResG;
  uniform float uForce;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tProf, vUv).r;
    if (d >= 0.99999) discard;
    vec3 Nn = texture2D(tNorm, vUv).xyz;
    if (dot(Nn, Nn) < 0.01) discard;
    float z = 1.0 / izDe(d);
    vec2 base = floor(vUv * uResG);
    vec3 s = vec3(0.0);
    float w = 0.0;
    for (float j = -1.0; j <= 1.0; j += 1.0) for (float i = -1.0; i <= 1.0; i += 1.0) {
      vec4 g = texture2D(tGI, (base + vec2(i, j) + 0.5) / uResG);
      float pois = exp(-abs(g.a - z) / (0.015 * z + 0.03)) * (i == 0.0 && j == 0.0 ? 2.0 : 1.0);
      s += g.rgb * pois;
      w += pois;
    }
    if (w < 1e-3) discard;
    gl_FragColor = vec4(texture2D(tAlbedo, vUv).rgb * (s / w) * uForce, 0.0);
  }
`;
// ---------------------------------------------------------------------------------------- les reflets : ce que voit un plancher ciré, un métal, une vitre
const SSR_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tNorm, tLum, tCiel;
  uniform mat4 uPV;
  uniform vec3 uCam;
  uniform float uDehors;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tProf, vUv).r;
    vec4 nr = texture2D(tNorm, vUv);
    float rg = abs(nr.a);
    if (d >= 0.99999 || dot(nr.xyz, nr.xyz) < 0.01 || rg > 0.62) { gl_FragColor = vec4(0.0); return; }
    vec3 N = normalize(nr.xyz);
    vec3 P = mondeDe(vUv, d);
    vec3 V = normalize(P - uCam);
    float b0 = ign(gl_FragCoord.xy), b1 = ign(gl_FragCoord.yx + 9.0), b2 = ign(gl_FragCoord.xy + 23.0);
    vec3 R = normalize(reflect(V, N) + (vec3(b0, b1, b2) - 0.5) * rg * rg * 0.5);
    if (dot(R, N) <= 0.0) R = reflect(V, N);
    vec3 col = vec3(0.0);
    float pois = 0.0;
    float zP = 1.0 / izDe(d);
    float portee = max(9.0, zP * 0.9);
    float avant = 0.05;
    for (float s = 0.0; s < float(PAS_R); s += 1.0) {
      float u = (s + 0.2 + 0.8 * b0) / float(PAS_R);
      float t = 0.05 + portee * u * u;
      vec3 Q = P + N * 0.02 + R * t;
      vec4 c = uPV * vec4(Q, 1.0);
      if (c.w <= 0.1) break;
      vec2 q = c.xy / c.w * 0.5 + 0.5;
      if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
      float zs = 1.0 / izDe(texture2D(tProf, q).r);
      float ecart = c.w - zs;
      if (ecart > 0.0 && ecart < 0.25 + (t - avant) * 1.2) {
        // On resserre : trois coups entre le dernier point libre et celui-ci.
        float a = avant, b = t;
        for (int i = 0; i < 3; i += 1) {
          float m = (a + b) * 0.5;
          vec4 cm = uPV * vec4(P + N * 0.02 + R * m, 1.0);
          vec2 qm = cm.xy / cm.w * 0.5 + 0.5;
          if (cm.w > 1.0 / izDe(texture2D(tProf, qm).r)) { b = m; q = qm; } else a = m;
        }
        vec2 bord = min(q, 1.0 - q);
        pois = smoothstep(0.0, 0.07, bord.x) * smoothstep(0.0, 0.07, bord.y) * (1.0 - smoothstep(0.6, 1.0, t / portee));
        col = min(texture2D(tLum, q).rgb, vec3(3.0));
        break;
      }
      avant = t;
    }
    gl_FragColor = vec4(col, pois);
  }
`;
const SSR_PLUS_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tSSR, tAlbedo, tNorm;
  uniform vec3 uCam;
  uniform vec2 uResG;
  uniform float uForce;
  varying vec2 vUv;
  void main() {
    vec4 nr = texture2D(tNorm, vUv);
    float rg = abs(nr.a);
    float d = texture2D(tProf, vUv).r;
    if (rg > 0.62 || d >= 0.99999 || dot(nr.xyz, nr.xyz) < 0.01) discard;
    vec3 N = normalize(nr.xyz);
    vec3 V = normalize(uCam - mondeDe(vUv, d));
    vec2 px = 1.0 / uResG;
    vec4 s = texture2D(tSSR, vUv) * 0.4 + 0.15 * (texture2D(tSSR, vUv + vec2(px.x, 0.0)) + texture2D(tSSR, vUv - vec2(px.x, 0.0)) + texture2D(tSSR, vUv + vec2(0.0, px.y)) + texture2D(tSSR, vUv - vec2(0.0, px.y)));
    if (s.a < 0.01) discard;
    vec3 A = texture2D(tAlbedo, vUv).rgb;
    float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    vec3 F0 = nr.a < 0.0 ? clamp(A * 1.6, 0.04, 1.0) : vec3(0.06);
    vec3 F = F0 + (1.0 - F0) * fres;
    float lisse = 1.0 - smoothstep(0.08, 0.62, rg);
    gl_FragColor = vec4(s.rgb * F * lisse * lisse * s.a * uForce, 0.0);
  }
`;

const LUM_FS = /* glsl */`
  ${FONCTIONS}
  ${OMBRE_GLSL}
  uniform sampler2D tEmis, tAlbedo, tNorm, tAO, tCiel, tBruit;
  uniform vec3 uCam, uSoleilDir, uSoleilL, uAmbCiel, uAmbSol, uRebond, uFond;
  uniform float uDehors, uNuages, uTemps, uJour;
  uniform float uCel, uSeuil, uDoux, uAplat, uChaud, uBrille, uAoF, uAoOk, uCouvertF, uRebondF, uSoleilF, uCielF, uNuit;
  // La météo : combien le ciel a de nuages, le chemin qu'ils ont fait, le sol mouillé par l'averse.
  uniform float uNuagesCouv, uMouille;
  uniform vec2 uDerive;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tProf, vUv).r;
    if (d >= 0.99999) { gl_FragColor = vec4(uDehors > 0.5 ? texture2D(tCiel, vUv).rgb : uFond, 0.0); return; }
    vec4 emis = texture2D(tEmis, vUv);
    vec4 nr = texture2D(tNorm, vUv);
    if (dot(nr.xyz, nr.xyz) < 0.01) { gl_FragColor = vec4(emis.rgb, emis.a); return; }
    vec3 N = normalize(nr.xyz);
    vec3 A = texture2D(tAlbedo, vUv).rgb;
    vec3 P = mondeDe(vUv, d);
    vec3 V = normalize(uCam - P);
    float bruit = ign(gl_FragCoord.xy);
    float ao = 1.0;
    if (uAoOk > 0.5) ao = mix(1.0, texture2D(tAO, vUv).r, uAoF);
    vec3 lum = vec3(0.0);
    float ombre = 0.0, nl = 0.0;
    if (uDehors > 0.5) {
      nl = dot(N, uSoleilDir);
      ombre = nl > 0.0 ? ombreSoleil(P, N, nl, bruit) : 0.0;
      // L'ombre des nuages qui passent.
      if (uNuages > 0.001) {
        vec2 q = (P.xz + uSoleilDir.xz * 1800.0 / max(uSoleilDir.y, 0.12)) * 0.00034 - uDerive * 0.00095;
        float n = texture2D(tBruit, q).r * 0.6 + texture2D(tBruit, q * 2.3 + 0.4).g * 0.3 + texture2D(tBruit, q * 5.1 + 0.7).b * 0.1;
        // Plus le ciel a de nuages, plus leurs ombres couvrent le sol.
        float sN = 0.54 + (0.46 - uNuagesCouv) * 0.45;
        ombre *= 1.0 - smoothstep(sN, sN + 0.14, n) * uNuages * 0.62;
      }
    }
    float k = max(nl, 0.0) * ombre;
    if (uCel > 0.001) {
      float tranche = smoothstep(uSeuil - uDoux, uSeuil + uDoux, max(nl, 0.0));
      // Un soleil large (uTan) : l'ombre est franche au pied d'un poteau, douce au bout. Un soleil minuscule (les styles au trait) : elle reste coupée net.
      float porte = mix(smoothstep(0.42, 0.58, ombre), ombre, smoothstep(0.003, 0.01, uTan));
      k = mix(k, tranche * porte * mix(0.8, 1.0, smoothstep(0.35, 0.8, max(nl, 0.0))), uCel);
    }
    float abri = uDehors > 0.5 ? aCouvert(P, bruit) : 1.0;
    float couvert = uDehors > 0.5 ? mix(1.0, abri, uCouvertF) : 1.0;
    // Après l'averse, ce qui regarde le ciel et n'est pas à l'abri fonce : la terre mouillée, les planches, les toits.
    if (uMouille > 0.001 && uDehors > 0.5) A *= 1.0 - uMouille * 0.38 * smoothstep(0.45, 0.85, N.y) * smoothstep(0.55, 0.9, abri);
    // Le ciel éclaire d'en haut, le sol d'en bas.
    float h = N.y * 0.5 + 0.5;
    vec3 ciel = mix(uAmbSol, uAmbCiel, h);
    vec3 moyen = (uAmbSol + uAmbCiel) * 0.5;
    ciel = mix(ciel, moyen, uAplat);
    // Dans l'ombre, le ciel bleu refroidit ; un dessinateur la réchauffe souvent.
    float lc = dot(ciel, vec3(0.3, 0.59, 0.11));
    ciel = mix(ciel, lc * vec3(1.16, 0.97, 0.78), uChaud * uJour);
    ciel *= uCielF * ao * mix(0.3 + 0.7 * ao, 1.0, 0.2) * (0.25 + 0.75 * couvert);
    lum += ciel;
    if (uDehors > 0.5) {
      lum += uSoleilL * uSoleilF * k;
      // Le sol en plein soleil renvoie sa lumière vers tout ce qui le regarde : le dessous des auvents, le bas des murs.
      float versSol = clamp(0.5 - N.y * 0.5, 0.0, 1.0);
      float bas = exp(-max(P.y, 0.0) * 0.14);
      lum += uRebond * uRebondF * versSol * (0.4 + 0.6 * bas) * mix(0.55, 1.0, ao);
    }
    vec3 c = A * lum;
    // Le reflet du soleil sur ce qui est poli ou usé, et le ciel, de biais.
    if (uBrille > 0.001 && uDehors > 0.5) {
      float rg = clamp(abs(nr.a), 0.08, 1.0);
      float a2 = rg * rg; a2 *= a2;
      vec3 H = normalize(uSoleilDir + V);
      float noh = max(dot(N, H), 0.0), voh = max(dot(V, H), 0.0);
      float dd = noh * noh * (a2 - 1.0) + 1.0;
      float D = a2 / max(3.14159 * dd * dd, 1e-4);
      float F0 = nr.a < 0.0 ? 0.6 : 0.04;
      float F = F0 + (1.0 - F0) * pow(1.0 - voh, 5.0);
      c += uSoleilL * uSoleilF * ombre * max(nl, 0.0) * min(D * F * 0.25, 4.0) * uBrille * (nr.a < 0.0 ? A * 2.0 : vec3(1.0));
      float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
      c += uAmbCiel * fres * (1.0 - rg) * 0.7 * uBrille * couvert * ao;
    }
    gl_FragColor = vec4(c + emis.rgb, emis.a);
  }
`;

// ---------------------------------------------------------------------------------------- les lumières locales : une sphère par lumière, qui n'allume que les pixels qu'elle touche
/* La flamme. Elle respire lentement, ne frémit que par moments, et elle bouge : la source se déplace de quelques centimètres et sa lueur n'est pas la même dans toutes les directions.
   La lumière ne pulse donc plus d'un bloc depuis un point fixe : la flaque change un peu de forme, les ombres remuent à peine. a : la phase propre à chaque lampe. */
const FLAMME = /* glsl */`
  float flammeForce(float t, float a) {
    float lent = sin(t * 1.13 + a * 7.0) * 0.5 + sin(t * 2.27 + a * 3.0) * 0.3 + sin(t * 0.47 + a * 11.0) * 0.2;
    float coup = smoothstep(0.62, 0.96, sin(t * 0.31 + a * 5.0) * 0.5 + 0.5);
    float vif = sin(t * 6.1 + a * 2.0) * 0.6 + sin(t * 9.7 + a * 9.0) * 0.4;
    return 0.975 + lent * 0.04 + coup * vif * 0.022;
  }
  vec3 flammeDecal(float t, float a) {
    return vec3(sin(t * 1.31 + a * 2.1) + 0.5 * sin(t * 3.17 + a * 5.3), 0.8 * sin(t * 1.73 + a * 4.7) + 0.4 * sin(t * 4.1 + a * 1.3), sin(t * 1.57 + a * 3.7) + 0.5 * sin(t * 2.83 + a * 6.1)) * 0.01;
  }
  float flammeForme(vec3 L, float t, float a) {
    return 1.0 + 0.055 * sin(dot(L, vec3(2.3, 1.1, -1.7)) * 2.6 + t * 0.9 + a * 1.7) + 0.035 * sin(dot(L, vec3(-1.3, 2.1, 1.9)) * 4.3 - t * 1.37 + a * 4.1);
  }
`;
const LUMIERE_VS = /* glsl */`
  attribute vec4 aPos;   // où, et son rayon
  attribute vec4 aCoul;  // sa couleur, et sa phase (le tremblement de la flamme)
  attribute vec4 aFen;   // la normale de la fenêtre, et sa demi-largeur (0 : une lampe ; -1 : un phare, qui éclaire vers aFen.xyz)
  attribute vec4 aFen2;  // sa demi-hauteur, les croisillons (x, y), et le recul de la source ; un phare : le cône (cos dedans, cos dehors) et sa portée ; w, pour une lampe ou un phare : 1 s'il bouge
  uniform float uTemps;
  varying vec4 vPos; varying vec4 vCoul; varying vec4 vFen; varying vec4 vFen2;
  /* Le souffle de la flamme (sa force, et de combien la source se déplace) ne dépend que de l'instant et de la phase de la lampe : on le calcule ici,
     une fois par sommet de la boule, et non plus à chaque pixel qu'elle touche (vingt sinus par pixel et par lampe, même pour ceux qu'elle n'éclaire pas). */
  flat varying vec4 vFlamme;
  ${FLAMME}
  void main() {
    vPos = aPos; vCoul = aCoul; vFen = aFen; vFen2 = aFen2;
    vFlamme = aCoul.a > 0.0 ? vec4(flammeForce(uTemps, aCoul.a), flammeDecal(uTemps, aCoul.a)) : vec4(1.0, 0.0, 0.0, 0.0);
    #ifdef PYRAMIDE
    /* Une fenêtre : la source et le plan où l'on mesure l'ouverture, comme dans LUMIERE_FS. Chaque arête part de la source et passe par un coin de
       l'ouverture élargie d'un dixième (la lumière s'éteint à 1,06) ; le fond est à la portée de la lumière, mesurée le long de la normale. */
    vec3 nF = aFen.xyz, W = aPos.xyz, Y = vec3(0.0, 1.0, 0.0);
    float recul = aFen2.w;
    vec3 Lp = W - nF * recul + (aCoul.a < 0.0 ? vec3(0.25 * recul, recul * 1.15, 0.0) : vec3(0.0, -aFen2.x * 0.42, 0.0));
    vec3 uF = normalize(cross(Y, nF));
    vec3 o = Lp - W + nF * recul;
    vec3 arete = nF * recul + uF * (position.x * 1.1 * aFen.w - dot(o, uF)) + Y * (position.y * 1.1 * aFen2.x - o.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(Lp + arete * (position.z * (aPos.w + 0.05) / recul), 1.0);
    return;
    #endif
    // Un phare n'éclaire que devant lui : sa boule est poussée en avant, deux fois plus petite (deux fois moins de pixels à passer).
    vec3 centre = aPos.xyz;
    float rayon = aPos.w * 1.2;
    if (aFen.w < 0.0) { centre += aFen.xyz * aPos.w * 0.5; rayon = aPos.w * 0.75; }
    gl_Position = projectionMatrix * viewMatrix * vec4(position * rayon + centre, 1.0);
  }
`;
const LUMIERE_FS = /* glsl */`
  ${FONCTIONS}
  ${FLAMME}
  uniform sampler2D tAlbedo, tNorm;
  uniform vec2 uRes;
  uniform vec3 uCam;
  uniform float uTemps, uPas, uCel, uDirect;
  varying vec4 vPos; varying vec4 vCoul; varying vec4 vFen; varying vec4 vFen2;
  flat varying vec4 vFlamme;
  uniform mat4 uPV;
  // Ce que l'ombre retire de la lumière : il s'accumule d'une image à l'autre (OMBRE_L_FS), la lumière elle-même reste celle de l'instant.
  layout(location = 1) out highp vec4 gOmbre;
  /* Une ombre tirée de l'écran, vers une lampe qui a une taille (une flamme, un globe : 14 cm). On marche vers deux points de la flamme, à l'opposé l'un de l'autre,
     et les pas sont serrés près du point éclairé, là où passent les pieds de chaise. Au pied d'un objet, les deux rayons sont bouchés : l'ombre est nette.
     Plus loin, l'un passe et l'autre non : la pénombre s'élargit d'elle-même. Ce qui est loin devant le rayon (vu de l'œil) n'est pas sur son chemin : ça ne compte pas,
     sinon l'ombre d'une chaise changeait de forme quand on tournait autour. */
  float occulte(vec3 P, vec3 N, vec3 Lp, float bruit) {
    #if NB_PAS_L < 1
    return 1.0;
    #else
    P += N * 0.02;
    vec3 w = normalize(Lp - P);
    vec3 u = normalize(cross(w, abs(w.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 v = cross(w, u);
    float t0 = 0.03 / max(length(Lp - P), 0.1);
    // La projection est linéaire : un pas entre le point éclairé et la flamme se projette entre leurs deux projections. Deux produits par rayon, au lieu d'un par pas.
    vec4 cP = uPV * vec4(P, 1.0);
    float vu = 0.0;
    for (int r = 0; r < 2; r += 1) {
      float a = (bruit + float(r) * 0.5) * 6.2831853;
      vec3 S = Lp + (u * cos(a) + v * sin(a)) * 0.14;
      vec4 cS = uPV * vec4(S, 1.0);
      float dec = fract(bruit * 1.618 + float(r) * 0.5);
      /* Les profondeurs de tout le rayon d'abord, d'un seul coup : la carte graphique les attend ensemble, et non plus l'une après l'autre (chaque
         lecture attendait la précédente, pour savoir s'il fallait continuer). La marche elle-même, avec ses arrêts, est la même. */
      float zs[NB_PAS_L], cw[NB_PAS_L], hors[NB_PAS_L];
      for (int i = 0; i < NB_PAS_L; i += 1) {
        float s = (float(i) + dec) / float(NB_PAS_L);
        vec4 c = mix(cP, cS, mix(t0, 0.92, s * s));
        vec2 uvR = c.xy / c.w * 0.5 + 0.5;
        hors[i] = uvR.x < 0.0 || uvR.x > 1.0 || uvR.y < 0.0 || uvR.y > 1.0 ? 1.0 : 0.0;
        zs[i] = texture2D(tProf, uvR).r;
        cw[i] = c.w;
      }
      float vis = 1.0;
      for (int i = 0; i < NB_PAS_L; i += 1) {
        if (hors[i] > 0.5) break;
        float e = cw[i] - 1.0 / izDe(zs[i]);
        vis = min(vis, 1.0 - smoothstep(0.03, 0.08, e) * (1.0 - smoothstep(0.4, 0.8, e)));
        if (vis < 0.01) break;
      }
      vu += vis;
    }
    return mix(0.1, 1.0, vu * 0.5);
    #endif
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    float d = texture2D(tProf, uv).r;
    if (d >= 0.99999) discard;
    vec3 P = mondeDe(uv, d);
    vec3 Lp = vPos.xyz;
    float R = vPos.w;
    /* Une source n'éclaire rien au-delà de son rayon (k1 s'y annule) : tout ce qui ne dépend que de la profondeur se décide d'abord, et la normale, la
       couleur, l'ombre ne sont lues que pour les pixels vraiment éclairés. Une lampe ou un phare : dès le début (la flamme ne déplace la source que de
       deux centimètres). */
    vec3 loinL = P - Lp;
    if (vFen.w <= 0.0 && dot(loinL, loinL) > (R + 0.05) * (R + 0.05)) discard;
    float flamme = 1.0;
    if (vCoul.a > 0.0) {
      flamme = vFlamme.x;
      Lp += vFlamme.yzw;
    }
    float masque = 1.0;
    if (vFen.w > 0.0) {
      // La fenêtre : on regarde par où passe le rayon, de la source au point éclairé.
      vec3 n = vFen.xyz;
      vec3 W = vPos.xyz;
      float dehors = dot(P - W, n);
      if (dehors < 0.01) discard;
      float recul = vFen2.w;
      Lp = W - n * recul + (vCoul.a < 0.0 ? vec3(0.25 * recul, recul * 1.15, 0.0) : vec3(0.0, -vFen2.x * 0.42, 0.0));
      vec3 rel = P - Lp;
      float k = recul / dot(rel, n);
      vec3 q = Lp + rel * k - W;
      vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), n));
      vec2 f = vec2(dot(q, u) / vFen.w, q.y / vFen2.x);
      vec2 b = smoothstep(vec2(1.06), vec2(0.94), abs(f));
      masque = b.x * b.y;
      if (masque <= 0.001) discard;
      // Les croisillons.
      vec2 cr = abs(fract((f * 0.5 + 0.5) * (vFen2.yz + 1.0)) - 0.5) / (vFen2.yz + 1.0);
      if (vFen2.y > 0.5) masque *= smoothstep(0.012, 0.032, cr.x);
      if (vFen2.z > 0.5) masque *= smoothstep(0.012, 0.032, cr.y);
    }
    vec3 Lv = Lp - P;
    float dist = length(Lv);
    if (dist > R * 1.1) discard;
    float k1 = clamp(1.0 - (dist * dist) / (R * R), 0.0, 1.0);
    if (k1 <= 0.0) discard;
    vec3 L = Lv / dist;
    // Le phare : son réflecteur rassemble la flamme dans un cône. Elle porte loin dans l'axe (portée), et le bord du cône est franc mais doux.
    float portee = 0.42;
    if (vFen.w < 0.0) {
      masque = smoothstep(vFen2.y, vFen2.x, dot(-L, vFen.xyz));
      if (masque <= 0.001) discard;
      portee *= vFen2.z;
    }
    vec4 nr = texture2D(tNorm, uv);
    if (dot(nr.xyz, nr.xyz) < 0.01) discard;
    vec3 N = normalize(nr.xyz);
    if (vCoul.a > 0.0) flamme *= flammeForme(L, uTemps, vCoul.a);
    float att = k1 * k1 / (1.9 + dist * dist * portee);
    float nl = smoothstep(-0.12, 0.55, dot(N, L));
    float force = att * nl * masque;
    if (force < 0.004) discard;
    float bruit = ign(gl_FragCoord.xy);
    // Le phare est posé sur son verre, collé au coffre de la lanterne : vue de l'écran, la lanterne le cacherait à tout ce qu'il éclaire.
    // Ses ombres partent d'un peu plus loin devant, hors du coffre.
    float ombre = (vFen.w > 0.0 || R < 6.0) ? 1.0 : occulte(P, N, vFen.w < 0.0 ? Lp + vFen.xyz * 0.6 : Lp, bruit);
    vec3 albedo = texture2D(tAlbedo, uv).rgb;
    force *= flamme;
    // À l'aplat, la flaque de lumière a un bord dessiné. L'ombre portée vient après : elle garde sa pénombre, sans marches.
    if (uCel > 0.001) {
      float marque = dot(vCoul.rgb, vec3(0.33));
      float t = force * marque;
      force = mix(force, (smoothstep(0.1, 0.14, t) * 0.34 + smoothstep(0.32, 0.38, t) * 0.5 + smoothstep(0.75, 0.9, t) * 0.5), uCel * 0.8);
    }
    vec3 sans = albedo * vCoul.rgb * force;
    // Une lampe qui voyage garde l'ombre de l'instant : moyennée sur place, elle traînerait derrière elle.
    bool direct = uDirect > 0.5 || (vFen.w <= 0.0 && vFen2.w > 0.5);
    gl_FragColor = vec4(direct ? sans * ombre : sans, 1.0);
    gOmbre = vec4(direct ? vec3(0.0) : sans * (1.0 - ombre), 0.0);
  }
`;
/* L'ombre des lampes, reconstruite d'une image à l'autre. Elle est tirée de l'écran par deux rayons de six pas : d'une image à l'autre, le
   bruit change, et surtout le décalage de l'image fait apparaître ou disparaître d'un pixel un pied de chaise, un barreau, un montant
   dans la profondeur où marchent les rayons. Le TAA ne pouvait pas en faire la moyenne : ce qu'il voit autour d'un pixel, à l'instant, est
   tout clair ou tout sombre, et il bride l'histoire dessus ; l'ombre sous la chaise grésillait (capture 58).
   On garde donc, à part, ce que l'ombre retire à la lumière (et non la lumière : la flamme respire, elle ne doit pas traîner) ; on le retrouve
   à sa place de l'image d'avant (la profondeur dit si c'est bien le même point), on le moyenne. Une lampe qui bouge (le phare, les lanternes
   de la diligence) ne laisse pas de fantôme : l'histoire ne s'écarte jamais beaucoup de ce que montrent les voisins à l'instant. */
const OMBRE_L_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tLampes, tOmbre, tHist;
  uniform mat4 uPVPrec;
  uniform vec2 uRes;
  uniform float uDebut, uMelange, uMarge;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tProf, vUv).r;
    vec3 o = texture2D(tOmbre, vUv).rgb;
    vec3 L = texture2D(tLampes, vUv).rgb;
    if (d >= 0.99999 || dot(L, L) < 1e-10) { gl_FragColor = vec4(0.0); return; }
    vec3 P = mondeDe(vUv, d);
    float zP = 1.0 / izDe(d);
    // L'ombre des voisins, à l'instant.
    vec3 mn = o, mx = o;
    for (float x = -1.0; x <= 1.0; x += 1.0) for (float y = -1.0; y <= 1.0; y += 1.0) {
      vec3 v = texture2D(tOmbre, vUv + vec2(x, y) / uRes).rgb;
      mn = min(mn, v); mx = max(mx, v);
    }
    vec4 c0 = uPVPrec * vec4(P, 1.0);
    vec2 uvH = c0.xy / c0.w * 0.5 + 0.5;
    vec4 h = texture2D(tHist, uvH);
    bool ok = uDebut < 0.5 && uvH.x > 0.0 && uvH.x < 1.0 && uvH.y > 0.0 && uvH.y < 1.0 && h.a > 0.0 && abs(h.a - c0.w) < 0.02 * c0.w + 0.06;
    // La moitié de la lumière d'écart au plus : assez pour que la pénombre se moyenne (un quart ne suffisait pas), trop peu pour qu'une ombre partie reste.
    vec3 marge = L * uMarge;
    vec3 hs = clamp(h.rgb, max(mn - marge, 0.0), mx + marge);
    gl_FragColor = vec4(ok ? mix(hs, o, uMelange) : o, zP);
  }
`;
const LAMPES_PLUS_FS = /* glsl */`
  uniform sampler2D tLampes, tOmbreL;
  varying vec2 vUv;
  void main() {
    vec4 l = texture2D(tLampes, vUv);
    if (l.a <= 0.0) discard;
    gl_FragColor = vec4(max(l.rgb - texture2D(tOmbreL, vUv).rgb, 0.0), l.a);
  }
`;
// La lueur dans l'air autour d'une lampe : l'intégrale exacte le long du regard.
const HALO_FS = /* glsl */`
  ${FONCTIONS}
  uniform vec2 uRes;
  uniform vec3 uCam;
  uniform float uHalo;
  varying vec4 vPos; varying vec4 vCoul; varying vec4 vFen; varying vec4 vFen2;
  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    vec3 Lp = vPos.xyz;
    if (vFen.w > 0.0) Lp += vFen.xyz * 0.6;
    vec3 q = uCam - Lp;
    {
      /* Un regard qui passe loin de la lampe n'en reçoit rien (la lueur s'éteint à 0,7 fois son rayon ; un phare, hors de sa boule et loin de son verre) :
         la direction du regard ne dépend que du pixel, on l'écarte donc avant de lire la profondeur. Une marge couvre l'arrondi. */
      vec3 v0 = normalize(mondeDe(uv, 1.0) - uCam);
      float b0 = dot(v0, q);
      float s0 = dot(q, q) - b0 * b0;
      float bout = vFen.w < 0.0 ? max(1.4, vPos.w * vPos.w) : vPos.w * vPos.w * 0.5;
      if (s0 > bout + 0.01 + dot(q, q) * 1e-4) discard;
    }
    float d = texture2D(tProf, uv).r;
    vec3 P = mondeDe(uv, d);
    vec3 v = P - uCam;
    float tMax = length(v);
    v /= tMax;
    float b = dot(v, q);
    float s = max(dot(q, q) - b * b, 0.03);
    float ss = sqrt(s);
    float i = (atan((tMax + b) / ss) - atan(b / ss)) / ss;
    if (vFen.w < 0.0) {
      /* Le phare : une lueur serrée autour du verre, et le faisceau dans l'air. On marche le long du regard, là où il traverse la boule
         de la lampe ; chaque pas compte ce que le cône y envoie (doux sur ses bords, plus faible au loin). Le pas de départ change d'un pixel
         à l'autre et d'une image à l'autre : le lissage des images (TAA) fond les marches. */
      float R = vPos.w;
      float delta = b * b - (dot(q, q) - R * R);
      float faisceau = 0.0;
      if (delta > 0.0) {
        float t0 = max(0.0, -b - sqrt(delta)), t1 = min(tMax, -b + sqrt(delta));
        float pasT = (t1 - t0) / 10.0, t = t0 + pasT * ign(gl_FragCoord.xy);
        for (int k = 0; k < 10; k++) {
          vec3 r = uCam + v * t - Lp;
          float dd = length(r) + 1e-3;
          float k1 = max(0.0, 1.0 - dd * dd / (R * R));
          faisceau += smoothstep(vFen2.y, vFen2.x, dot(r / dd, vFen.xyz)) * k1 * k1 / (2.5 + dd * dd * 0.05);
          t += pasT;
        }
        faisceau *= max(0.0, pasT);
      }
      float verre = i * smoothstep(1.4, 0.0, s);
      gl_FragColor = vec4(vCoul.rgb * (verre * 0.5 + faisceau * 12.0) * uHalo, 1.0);
      return;
    }
    float bord = smoothstep(vPos.w * vPos.w * 0.5, 0.0, s);
    gl_FragColor = vec4(vCoul.rgb * i * bord * uHalo * (vFen.w > 0.0 ? 0.35 : 1.0), 1.0);
  }
`;

// ---------------------------------------------------------------------------------------- l'encre et ce qui se dessine par-dessus la lumière
const COMPOSE_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tLum, tAlbedo, tNorm, tEmis, tBruit;
  uniform vec2 uRes;
  uniform vec3 uCam, uEncreC;
  uniform float uEncre, uLargeur, uContour, uPlis, uIdTrait, uTeinte, uCreux, uHach, uMode, uNuit, uTanFov, uLames;
  varying vec2 vUv;

  float izA(vec2 uv) { return izDe(texture2D(tProf, uv).r); }
  float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
  float gSaut = 0.0;
  // L'arête entre deux voisins opposés : sur un plan, 1/z varie en ligne droite à l'écran, donc la différence seconde est nulle.
  void arete(float c, float a, float b, inout float bosse, inout float creux) {
    float l = (2.0 * c - a - b) / c;
    float pente = abs(a - b) / c;
    gSaut = max(gSaut, abs(l));
    float force = abs(l) / (pente + 0.0009);
    float seuil = smoothstep(0.00012, 0.00034, abs(l));
    force = smoothstep(0.22, 0.62, force) * seuil;
    if (l > 0.0) bosse = max(bosse, force); else creux = max(creux, force * (1.0 - smoothstep(0.012, 0.05, -l)));
  }
  vec2 aretes(vec2 uv, vec2 r, float c) {
    float bosse = 0.0, creux = 0.0;
    arete(c, izA(uv + vec2(r.x, 0.0)), izA(uv - vec2(r.x, 0.0)), bosse, creux);
    arete(c, izA(uv + vec2(0.0, r.y)), izA(uv - vec2(0.0, r.y)), bosse, creux);
    arete(c, izA(uv + r), izA(uv - r), bosse, creux);
    arete(c, izA(uv + vec2(r.x, -r.y)), izA(uv + vec2(-r.x, r.y)), bosse, creux);
    return vec2(bosse, creux);
  }
  // Deux matières se touchent : un trait, même si elles sont dans le même plan.
  float bordId(vec2 uv, vec2 r) {
    float i0 = texture2D(tAlbedo, uv).a;
    float z0 = izA(uv);
    float t = 0.0;
    for (int k = 0; k < 4; k++) {
      vec2 o = k == 0 ? vec2(r.x, 0.0) : k == 1 ? vec2(-r.x, 0.0) : k == 2 ? vec2(0.0, r.y) : vec2(0.0, -r.y);
      float i1 = texture2D(tAlbedo, uv + o).a;
      float z1 = izA(uv + o);
      // Du côté le plus proche seulement, pour que le trait ne soit pas doublé.
      if (abs(i1 - i0) > 0.002 && z0 >= z1 * 0.9995) t = 1.0;
    }
    return t;
  }

  // Une taille de gravure ancrée sur le monde : les traits collent aux murs, leur écart reste le même à l'écran (ils se dédoublent quand on s'éloigne).
  float taille(vec2 q, float pxM, float px, float tonFort) {
    float large = px * max(max(abs(dFdx(q.x)), abs(dFdy(q.x))), pxM * 0.35);
    float oct = log2(max(large, 1e-4) / 0.012);
    float f = fract(oct);
    float w0 = 0.012 * pow(2.0, floor(oct));
    float a0 = abs(fract(q.x / w0) - 0.5) * 2.0;
    float a1 = abs(fract(q.x / (w0 * 2.0)) - 0.5) * 2.0;
    float l0 = 1.0 - smoothstep(tonFort - 0.14, tonFort + 0.14, a0);
    float l1 = 1.0 - smoothstep(tonFort - 0.14, tonFort + 0.14, a1);
    return mix(l0, l1, smoothstep(0.1, 0.9, f));
  }
  vec2 plan(vec3 P, vec3 N, float angle) {
    vec2 q;
    if (abs(N.y) > 0.72) q = P.xz; else if (abs(N.x) > abs(N.z)) q = vec2(P.z, P.y); else q = vec2(P.x, P.y);
    float co = cos(angle), si = sin(angle);
    return vec2(co * q.x + si * q.y, -si * q.x + co * q.y);
  }

  void main() {
    vec2 uv = vUv;
    vec4 base = texture2D(tLum, uv);
    vec3 c = base.rgb;
    float masque = base.a;
    float d = texture2D(tProf, uv).r;
    float ciel = step(0.99999, d);
    float echelle = uRes.y / 1080.0;
    vec2 pxU = 1.0 / uRes;
    float taillePixel = 1.0;

    float izC = izA(uv);
    float zC = 1.0 / izC;
    float loin = smoothstep(16.0, 150.0, zC);
    float rayon = uLargeur * echelle * mix(1.0, 0.7, loin);
    float r1 = max(1.0, floor(rayon));
    float rf = clamp(rayon - r1, 0.0, 1.0);
    vec2 ar = aretes(uv, r1 * pxU, izC);
    if (rf > 0.02) ar = mix(ar, aretes(uv, (r1 + 1.0) * pxU, izC), rf);
    // Les formes se détachent plus gras.
    float r2 = max(r1 + 1.0, floor(rayon * uContour + 0.5));
    gSaut = 0.0;
    vec2 ar2 = aretes(uv, r2 * pxU, izC);
    float idT = uIdTrait > 0.01 ? bordId(uv, r1 * pxU) : 0.0;
    // Le masque de la matière : tout (1), ou seulement les grandes silhouettes (0,4), ou rien (0).
    float tout = (masque > 0.6 && masque < 0.8) ? uLames : smoothstep(0.62, 0.9, masque);
    float grand = smoothstep(0.2, 0.36, masque) * smoothstep(0.004, 0.016, gSaut);
    float trait = max(max(ar.x * uPlis, ar.y * 0.82 * uPlis) * tout, max(ar2.x * max(tout, grand), idT * uIdTrait * (1.0 - loin * 0.6) * tout));
    float encre = clamp(trait * uEncre, 0.0, 1.0);

    vec3 albedo = texture2D(tAlbedo, uv).rgb;
    vec3 Nb = texture2D(tNorm, uv).xyz;
    bool eclaire = dot(Nb, Nb) > 0.01;

    if (ciel < 0.5) {
      // Les arêtes qui ressortent attrapent la lumière, les creux s'assombrissent : tout de suite, le bois a de l'épaisseur.
      if (uCreux > 0.001) {
        float bosse = ar2.x * (1.0 - encre);
        c += c * bosse * 0.34 * uCreux * (1.0 - loin);
        c *= 1.0 - ar2.y * 0.26 * uCreux * (1.0 - ar.y);
      }
    }

    vec3 couleurEncre = mix(uEncreC, albedo * 0.2 + uEncreC * 0.3, uTeinte) * mix(vec3(1.0), vec3(0.62, 0.72, 1.2), uNuit);

    // Les hachures de la BD : nettes, ancrées sur les murs, seulement dans l'ombre.
    if (uHach > 0.001 && ciel < 0.5 && eclaire) {
      vec3 N = normalize(Nb);
      vec3 P = mondeDe(uv, d);
      float pxM = zC * 2.0 * uTanFov / uRes.y;
      float l = lum(c) / max(lum(albedo) + 0.02, 0.02);
      float noir = smoothstep(0.46, 0.2, l) * (1.0 - smoothstep(30.0, 90.0, zC));
      if (noir > 0.01) {
        float h = taille(plan(P, N, 0.72), pxM, 5.5 * echelle, 0.2);
        c = mix(c, couleurEncre, h * noir * 0.72 * uHach);
      }
    }

    if (uMode > 0.5 && uMode < 1.5) {
      // La gravure : le papier, des tailles qui s'enflent dans le sombre et se croisent, rien d'autre.
      vec3 papier = vec3(0.86, 0.76, 0.57);
      float noir;
      if (ciel > 0.5) {
        float l = pow(clamp(lum(c), 0.0, 1.0), 0.8);
        vec2 p = uv * uRes / echelle;
        float a = abs(fract(p.y / 5.0) - 0.5) * 2.0;
        float dens = smoothstep(0.86, 0.42, l);
        noir = (1.0 - smoothstep(dens * 0.6 - 0.1, dens * 0.6 + 0.1, a)) * step(0.02, dens);
      } else {
        vec3 N = eclaire ? normalize(Nb) : vec3(0.0, 1.0, 0.0);
        vec3 P = mondeDe(uv, d);
        float pxM = zC * 2.0 * uTanFov / uRes.y;
        float l = pow(clamp(lum(c) * 1.05, 0.0, 1.0), 0.62);
        float a1 = 1.0 - l;
        float s1, s2, s3;
        if (abs(N.y) > 0.72) {
          vec2 pE = uv * uRes / echelle;
          float ond = (texture2D(tBruit, P.xz * 0.21).r - 0.5) * 2.4;
          float t1 = abs(fract((pE.y + ond) / 5.0) - 0.5) * 2.0;
          float t2 = abs(fract((pE.y + pE.x * 0.42 + ond) / 5.0) - 0.5) * 2.0;
          float t3 = abs(fract((pE.y - pE.x * 0.42 + ond) / 5.0) - 0.5) * 2.0;
          s1 = 1.0 - smoothstep(a1 * 0.92 - 0.14, a1 * 0.92 + 0.14, t1);
          s2 = 1.0 - smoothstep((a1 - 0.45) * 1.1 - 0.14, (a1 - 0.45) * 1.1 + 0.14, t2);
          s3 = 1.0 - smoothstep((a1 - 0.68) * 1.3 - 0.14, (a1 - 0.68) * 1.3 + 0.14, t3);
        } else {
          s1 = taille(plan(P, N, 1.5708), pxM, 5.0 * echelle, a1 * 0.92);
          s2 = taille(plan(P, N, 0.78), pxM, 5.0 * echelle, (a1 - 0.45) * 1.1);
          s3 = taille(plan(P, N, -0.78), pxM, 5.0 * echelle, (a1 - 0.68) * 1.3);
        }
        noir = max(s1 * smoothstep(0.03, 0.12, a1), max(s2 * step(0.45, a1), s3 * step(0.68, a1)));
        noir = max(noir, smoothstep(0.95, 1.0, a1));
      }
      c = mix(papier, couleurEncre, clamp(max(noir, encre), 0.0, 1.0));
      c = pow(c, vec3(2.2));
    } else if (uMode > 2.5 && uMode < 3.5) {
      // Le papier découpé : des aplats, trois niveaux de lumière, et chaque forme jette son ombre sur ce qui est derrière elle.
      float om = 0.0;
      for (float k = 1.0; k < 8.0; k += 1.0) {
        // La lumière vient d'en haut à gauche : l'ombre tombe en bas à droite, comme une feuille posée sur une autre.
        vec2 o = vec2(-0.7, 0.72) * k * 3.4 * echelle * pxU;
        float z2 = 1.0 / izA(uv + o);
        float devant = ciel > 0.5 ? step(z2, 8000.0) : smoothstep(0.01, 0.04, (zC - z2) / zC) * step(0.3, zC - z2);
        om = max(om, devant * (1.0 - smoothstep(4.0, 8.0, k) * 0.7));
      }
      vec3 plat;
      if (ciel > 0.5) {
        // Le ciel : cinq feuilles de bleu, découpées d'un seul geste.
        float l = lum(c);
        float nv = max(floor(pow(clamp(l, 0.0, 1.5), 0.7) * 6.0 + 0.5) / 6.0, 0.5 * pow(clamp(l, 0.001, 1.5), 0.7));
        plat = c * nv / max(pow(clamp(l, 0.001, 1.5), 0.7), 0.02);
      } else if (!eclaire) {
        plat = c;
      } else {
        float l = lum(c) / max(lum(albedo) + 0.02, 0.02);
        float nv = l < 0.32 ? 0.42 : l < 0.62 ? 0.62 : l < 1.05 ? 0.9 : 1.1;
        plat = albedo * nv * vec3(1.02, 1.0, 0.96);
        // La couleur de la feuille reste franche : une feuille par matière.
      }
      // Le bord de la feuille attrape un rien de lumière.
      float bordF = clamp(ar2.x * 0.7, 0.0, 1.0);
      plat *= 1.0 + bordF * 0.18;
      c = mix(plat, plat * vec3(0.3, 0.26, 0.38), om * 0.8);
    } else if (uMode > 1.5 && uMode < 2.5) {
      // L'encre noire : ce qui est au soleil est blanc, le reste est noir, le ciel a la seule couleur.
      if (ciel > 0.5) {
        float y = clamp(uv.y * 1.2 - 0.1, 0.0, 1.0);
        c = mix(vec3(0.93, 0.32, 0.1), vec3(0.42, 0.04, 0.03), y);
        c = mix(c, vec3(1.0, 0.92, 0.72), smoothstep(0.8, 3.0, lum(base.rgb)));
        if (uNuit > 0.5) c = mix(vec3(0.02), vec3(0.08, 0.1, 0.2), step(1.0, lum(base.rgb) * 3.0));
      } else {
        float l = lum(c) / max(lum(albedo) + 0.05, 0.05);
        float seuilN = mix(0.6, 0.45, uNuit);
        float blanc = smoothstep(seuilN - 0.02, seuilN + 0.02, l);
        vec3 tons = mix(vec3(0.015), vec3(0.95, 0.92, 0.84), blanc);
        // L'albédo décide encore un peu : un mur foncé au soleil reste plus gris.
        tons = mix(tons, tons * mix(0.68, 1.0, smoothstep(0.08, 0.34, lum(albedo))), blanc);
        // Le feu des lampes : la seule autre couleur.
        vec3 em = texture2D(tEmis, uv).rgb;
        c = mix(tons, vec3(1.0, 0.55, 0.08), smoothstep(0.5, 1.2, lum(em)));
      }
      c = mix(c, couleurEncre, encre);
    } else {
      c = mix(c, couleurEncre, encre);
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

// ---------------------------------------------------------------------------------------- l'air
const VOL_FS = /* glsl */`
  ${FONCTIONS}
  #include <packing>
  uniform sampler2D tO1, tO2, tBruit;
  uniform mat4 uOM1, uOM2;
  uniform vec3 uCam, uSoleilDir, uSoleilC, uAirC;
  uniform float uDens, uTemps, uPortee;
  uniform vec2 uVentAir;
  varying vec2 vUv;
  float lumiereEn(vec3 P) {
    vec4 q = uOM1 * vec4(P, 1.0);
    vec2 b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) < 0.98) return step(q.z - 0.0008, unpackRGBAToDepth(texture2D(tO1, q.xy)));
    q = uOM2 * vec4(P, 1.0);
    b = abs(q.xy * 2.0 - 1.0);
    if (max(b.x, b.y) < 0.98) return step(q.z - 0.0008, unpackRGBAToDepth(texture2D(tO2, q.xy)));
    return 1.0;
  }
  void main() {
    float d = texture2D(tProf, vUv).r;
    vec3 P = mondeDe(vUv, d);
    vec3 v = P - uCam;
    float L = length(v);
    v /= L;
    float tMax = min(L, uPortee);
    float cosT = dot(v, uSoleilDir);
    float g = 0.62;
    float phase = (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * cosT, 1.5)) * 12.566 * 0.32 + 0.18;
    float pas = tMax / NB_VOL;
    float t = pas * ign(gl_FragCoord.xy);
    vec3 acc = vec3(0.0);
    float trans = 1.0;
    for (float i = 0.0; i < NB_VOL; i += 1.0) {
      vec3 Q = uCam + v * t;
      float h = exp(-max(Q.y, 0.0) * 0.085);
      // La poussière file avec le vent (uVentAir : le chemin qu'il a fait, x et z, plus long quand il souffle fort) ; les deux voiles vont du même côté.
      vec2 vent = -uVentAir * 0.23;
      float n = texture2D(tBruit, (Q.xz + Q.y * 0.3 + vent) * 0.018).r * 0.65 + texture2D(tBruit, (Q.xz + vent * 1.6) * 0.07).g * 0.35;
      float dens = uDens * h * (0.3 + 1.5 * n * n);
      float tp = exp(-dens * pas);
      float ls = lumiereEn(Q);
      acc += trans * (1.0 - tp) * (uSoleilC * ls * phase + uAirC * 0.28);
      trans *= tp;
      t += pas;
    }
    gl_FragColor = vec4(acc, trans);
  }
`;
const AIR_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tComp, tVol, tHalos;
  uniform vec3 uCam, uSoleilDir, uBrume, uBrumeC, uBrumeL;
  uniform float uLoin, uDehors, uBrumeF, uVolOk, uHalosOk, uDebutBrume;
  // Le lointain (ciel.js, REGLAGES_HORIZON) : x, y, d'où à où l'air bleuit ; z, ce qu'il couvre au plus loin ; w, combien il bleuit.
  uniform vec4 uLointain;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tComp, vUv).rgb;
    float d = texture2D(tProf, vUv).r;
    float ciel = step(0.99999, d);
    if (uVolOk > 0.5) {
      vec4 v = texture2D(tVol, vUv);
      c = c * v.a + v.rgb;
    }
    if (uDehors > 0.5 && ciel < 0.5 && uBrumeF > 0.001) {
      vec3 P = mondeDe(vUv, d);
      vec3 vue = P - uCam;
      float dist = length(vue);
      vue /= dist;
      float h = clamp(P.y / 280.0, 0.0, 1.0);
      float dens = 1.0 - exp(-max(dist - uDebutBrume, 0.0) * uLoin * uBrumeF * (1.0 - h * 0.65));
      float vs = clamp(dot(vue, uSoleilDir), 0.0, 1.0);
      vec3 air = mix(uBrume, uBrumeC, pow(vs, 5.0));
      /* La perspective aérienne : de près, la poussière chaude ; à quelques kilomètres, l'air bleuit, et les montagnes du fond deviennent des
         aplats bleutés, plus pâles à chaque plan, sans jamais se fondre tout à fait dans le ciel : leur silhouette reste, comme sur un décor peint. */
      float kL = smoothstep(uLointain.x, uLointain.y, dist) * uLointain.w;
      if (kL > 0.0) {
        c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), kL * 0.5);
        air = mix(air, uBrumeL, kL);
        dens = mix(dens, uLointain.z, kL);
      }
      c = mix(c, air, dens);
    }
    if (uHalosOk > 0.5) c += texture2D(tHalos, vUv).rgb;
    gl_FragColor = vec4(c, 1.0);
  }
`;

// ---------------------------------------------------------------------------------------- l'image se reconstruit
const TAA_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tCourant, tHist;
  uniform vec2 uRes;
  uniform mat4 uPVPrec, uInvSans;
  uniform vec3 uCamT, uCamPrecT;
  uniform float uDebut, uMelange;
  // Les vitesses de ce qui bouge de soi-même (MOBILES) : xy, le chemin à l'écran depuis l'image d'avant ; z, il y en a ; w, c'est un dessin qui s'anime.
  uniform sampler2D tVit;
  uniform float uMobiles, uCadence;
  varying vec2 vUv;
  /* Ce qui bouge suit sa vitesse plutôt que celle de la caméra. Puis le dosage : la bride (combien l'histoire peut s'écarter des voisins) et k
     (la part de l'image nouvelle), comme avant pour le décor. Un dessin qui s'anime ne garde que peu d'images, bridé serré. Et ce qui bouge
     oublie au même rythme par seconde à toute cadence : k est celui de 60 images/s (uCadence : la durée de l'image, en 60es de seconde). */
  vec2 suivre(vec4 vit, vec2 uv, vec2 uvP) { return vit.z > 0.5 ? uv - vit.xy : uvP; }
  float doser(float k, float vitesse, vec4 vit) {
    float mobile = step(0.5, vit.z), dessin = mobile * vit.w;
    k = max(k, 0.22 * dessin);
    return mix(k, 1.0 - pow(1.0 - k, uCadence), max(smoothstep(0.0, 1.5, vitesse), mobile));
  }
  vec3 vers(vec3 c) { return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
  vec3 depuis(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
  vec3 tasse(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 detasse(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.001); }
  vec3 histoire(vec2 uv) {
    // Catmull-Rom à cinq lectures : l'histoire reste nette.
    vec2 pos = uv * uRes - 0.5, f = fract(pos);
    vec2 i = (floor(pos) + 0.5) / uRes;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 t0 = i - 1.0 / uRes, t3 = i + 2.0 / uRes, t12 = i + (w2 / w12) / uRes;
    vec3 s = texture2D(tHist, vec2(t12.x, t0.y)).rgb * w12.x * w0.y;
    s += texture2D(tHist, vec2(t0.x, t12.y)).rgb * w0.x * w12.y;
    s += texture2D(tHist, vec2(t12.x, t12.y)).rgb * w12.x * w12.y;
    s += texture2D(tHist, vec2(t3.x, t12.y)).rgb * w3.x * w12.y;
    s += texture2D(tHist, vec2(t12.x, t3.y)).rgb * w12.x * w3.y;
    float somme = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(s / somme, vec3(0.0));
  }
  #ifndef AGRANDI
  void main() {
    vec2 px = 1.0 / uRes;
    vec3 c = tasse(texture2D(tCourant, vUv).rgb);
    vec3 m1 = vec3(0.0), m2 = vec3(0.0), mn = vec3(1e9), mx = vec3(-1e9);
    float dMin = 1.0;
    vec2 oMin = vec2(0.0);
    for (float x = -1.0; x <= 1.0; x += 1.0) for (float y = -1.0; y <= 1.0; y += 1.0) {
      vec2 o = vec2(x, y) * px;
      vec3 s = vers(tasse(texture2D(tCourant, vUv + o).rgb));
      m1 += s; m2 += s * s;
      mn = min(mn, s); mx = max(mx, s);
      float dS = texture2D(tProf, vUv + o).r;
      if (dS < dMin) { dMin = dS; oMin = o; }
    }
    m1 /= 9.0; m2 /= 9.0;
    vec3 sigma = sqrt(max(m2 - m1 * m1, vec3(0.0)));
    // La vitesse du voisin le plus proche de l'objectif : le bord de ce qui bouge déborde d'un pixel sur le fond, et l'emmène avec lui.
    vec4 vit = uMobiles > 0.5 ? texture2D(tVit, vUv + oMin) : vec4(0.0);
    vec4 pS = uInvSans * vec4(vUv * 2.0 - 1.0, dMin * 2.0 - 1.0, 1.0);
    vec3 Pw = pS.xyz / pS.w;
    vec4 q = uPVPrec * vec4(Pw, 1.0);
    vec2 uvP = suivre(vit, vUv, q.xy / q.w * 0.5 + 0.5);
    // La distance de ce point à l'objectif, gardée avec l'image : à l'image suivante, elle dit si on voyait déjà ce point.
    float dIci = length(Pw - uCamT);
    // Caméra immobile : l'histoire a raison, on la bride moins. Sinon le décalage de chaque image la bouscule, et les traits fins grésillent.
    float vitesse = length((uvP - vUv) * uRes);
    if (uDebut > 0.5 || uvP.x < 0.0 || uvP.x > 1.0 || uvP.y < 0.0 || uvP.y > 1.0) {
      gl_FragColor = vec4(detasse(c), dIci);
      return;
    }
    // Découvert : ce point était caché à l'image d'avant (le trou qui avance, un mur qu'on vient de couper, un perso qui passe). Ce que l'histoire montre à cet endroit, c'est l'autre chose : on l'oublie, sinon elle traîne derrière.
    // Ce qui bouge de soi-même était ailleurs : on ne sait pas à quelle distance, on la suppose à peu près la même (plus de marge).
    float dAvant = texture2D(tHist, uvP).a;
    float dAttendu = vit.z > 0.5 ? dIci : length(Pw - uCamPrecT);
    float ecartD = abs(dAvant - dAttendu) / max(dAttendu, 0.3);
    float decouvert = vit.z > 0.5 ? smoothstep(0.06, 0.15, ecartD) : smoothstep(0.02, 0.06, ecartD);
    float bride = mix(mix(2.2, 1.15, smoothstep(0.0, 1.5, vitesse)), 0.5, decouvert);
    bride = mix(bride, min(bride, 1.0), step(0.5, vit.z) * vit.w);
    // Jamais au-delà de ce que montrent les voisins : une couleur qui n'y est plus ne survit pas.
    vec3 bas = max(m1 - sigma * bride, mn), hauts = min(m1 + sigma * bride, mx);
    vec3 h = vers(tasse(histoire(uvP)));
    h = clamp(h, bas, hauts);
    float k = mix(mix(uMelange * 0.5, min(uMelange * 2.4, 0.5), smoothstep(0.0, 14.0, vitesse)), 0.65, decouvert);
    k = doser(k, vitesse, vit);
    vec3 s = mix(h, vers(c), k);
    gl_FragColor = vec4(detasse(depuis(s)), dIci);
  }
  #else
  /* L'image calculée plus petite que l'écran (la définition, la qualité, la finesse qui s'adapte) : l'histoire, elle, garde la définition de
     l'écran (uRes), et chaque image nouvelle (uResC) y dépose ses points là où le décalage de l'image les a pris (uJit). Un pixel de l'écran prend
     d'autant plus de l'image nouvelle que l'un de ses points tombe près de lui ; image après image, les décalages les font passer partout, et le
     détail revient. uPoids : ce qu'il faut pour qu'en moyenne, il en prenne autant qu'à pleine définition. */
  uniform vec2 uResC, uJit;
  uniform float uPoids;
  void main() {
    vec2 px = 1.0 / uResC;
    vec2 uvN = (floor((vUv - uJit) * uResC) + 0.5) * px;
    vec2 ecart = (vUv - uvN - uJit) * uRes;
    float w = exp(-2.0 * dot(ecart, ecart));
    vec3 c = tasse(texture2D(tCourant, uvN).rgb);
    // L'image nouvelle, lissée : pour ce qui n'a pas d'histoire.
    vec3 cL = tasse(texture2D(tCourant, vUv - uJit).rgb);
    vec3 m1 = vec3(0.0), m2 = vec3(0.0), mn = vec3(1e9), mx = vec3(-1e9);
    float dMin = 1.0;
    vec2 oMin = vec2(0.0);
    for (float x = -1.0; x <= 1.0; x += 1.0) for (float y = -1.0; y <= 1.0; y += 1.0) {
      vec2 o = vec2(x, y) * px;
      vec3 s = vers(tasse(texture2D(tCourant, uvN + o).rgb));
      m1 += s; m2 += s * s;
      mn = min(mn, s); mx = max(mx, s);
      float dS = texture2D(tProf, uvN + o).r;
      if (dS < dMin) { dMin = dS; oMin = o; }
    }
    m1 /= 9.0; m2 /= 9.0;
    vec3 sigma = sqrt(max(m2 - m1 * m1, vec3(0.0)));
    // La toile des vitesses est à la définition de l'image calculée, comme la profondeur.
    vec4 vit = uMobiles > 0.5 ? texture2D(tVit, uvN + oMin) : vec4(0.0);
    vec4 pS = uInvSans * vec4(vUv * 2.0 - 1.0, dMin * 2.0 - 1.0, 1.0);
    vec3 Pw = pS.xyz / pS.w;
    vec4 q = uPVPrec * vec4(Pw, 1.0);
    vec2 uvP = suivre(vit, vUv, q.xy / q.w * 0.5 + 0.5);
    float dIci = length(Pw - uCamT);
    float vitesse = length((uvP - vUv) * uRes);
    if (uDebut > 0.5 || uvP.x < 0.0 || uvP.x > 1.0 || uvP.y < 0.0 || uvP.y > 1.0) {
      gl_FragColor = vec4(detasse(cL), dIci);
      return;
    }
    float dAvant = texture2D(tHist, uvP).a;
    float dAttendu = vit.z > 0.5 ? dIci : length(Pw - uCamPrecT);
    float ecartD = abs(dAvant - dAttendu) / max(dAttendu, 0.3);
    float decouvert = vit.z > 0.5 ? smoothstep(0.06, 0.15, ecartD) : smoothstep(0.02, 0.06, ecartD);
    float bride = mix(mix(2.2, 1.15, smoothstep(0.0, 1.5, vitesse)), 0.5, decouvert);
    bride = mix(bride, min(bride, 1.0), step(0.5, vit.z) * vit.w);
    vec3 bas = max(m1 - sigma * bride, mn), hauts = min(m1 + sigma * bride, mx);
    vec3 h = vers(tasse(histoire(uvP)));
    h = clamp(h, bas, hauts);
    float k = mix(mix(uMelange * 0.5, min(uMelange * 2.4, 0.5), smoothstep(0.0, 14.0, vitesse)), 0.65, decouvert);
    k = doser(k, vitesse, vit);
    /* Ce qui vient d'être découvert prend l'image lissée, tout de suite. Ce qui bouge aussi, pour une bonne part : un point de l'image nouvelle
       ne tombe qu'à peu de pixels de l'écran (w), et l'histoire qu'il remplace, même suivie, est celle d'un dessin qui a changé. */
    float kN = mix(min(k * w * uPoids, 0.9), k, max(decouvert, step(0.5, vit.z) * 0.5));
    vec3 s = mix(h, vers(mix(c, cL, decouvert)), kN);
    gl_FragColor = vec4(detasse(depuis(s)), dIci);
  }
  #endif
`;

// ---------------------------------------------------------------------------------------- le halo
const SEUIL_FS = /* glsl */`
  uniform sampler2D tCouleur; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tCouleur, vUv).rgb;
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(1.0, 1.9, l);
    gl_FragColor = vec4(min(c, vec3(12.0)) * k, 1.0);
  }
`;
const DESCEND_FS = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
    c += texture2D(tSrc, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uPx * vec2(1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uPx * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }
`;
const REMONTE_FS = /* glsl */`
  uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uPx; uniform float uFort; varying vec2 vUv;
  void main() {
    vec3 c = vec3(0.0);
    for (float x = -1.0; x <= 1.0; x += 1.0) for (float y = -1.0; y <= 1.0; y += 1.0) c += texture2D(tSrc, vUv + uPx * vec2(x, y)).rgb * (2.0 - abs(x)) * (2.0 - abs(y));
    gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0 * uFort, 1.0);
  }
`;
// L'éclat de lentille anamorphique : le halo étiré à l'horizontale, bleuté.
const FLARE_FS = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
  void main() {
    vec3 c = vec3(0.0);
    float somme = 0.0;
    for (float i = -24.0; i <= 24.0; i += 1.0) {
      float w = exp(-abs(i) * 0.09);
      c += texture2D(tSrc, vUv + vec2(i * uPx.x * 3.0, 0.0)).rgb * w;
      somme += w;
    }
    float l = dot(c / somme, vec3(0.3, 0.59, 0.11));
    gl_FragColor = vec4(vec3(0.3, 0.5, 1.0) * l, 1.0);
  }
`;

// ---------------------------------------------------------------------------------------- la mise au point
const DOF_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tImg;
  uniform vec2 uRes;
  uniform float uFocus, uOuverture, uTilt, uRayonMax, uBande;
  varying vec2 vUv;
  float coc(vec2 uv) {
    float z = 1.0 / izDe(texture2D(tProf, uv).r);
    float c = clamp(abs(z - uFocus) / max(z, 0.5) * uOuverture, 0.0, 1.0);
    if (uTilt > 0.001) {
      // La maquette : le net est une bande de l'écran, le reste part vite dans le flou, comme un objectif macro.
      float b = abs(uv.y - uBande);
      c = max(c * 0.25, smoothstep(0.2, 0.62, b) * uTilt);
    }
    return c;
  }
  void main() {
    float c0 = coc(vUv);
    vec3 somme = texture2D(tImg, vUv).rgb;
    float poids = 1.0;
    vec2 px = 1.0 / uRes;
    float a0 = ign(gl_FragCoord.xy) * 6.2831853;
    for (float i = 0.0; i < 32.0; i += 1.0) {
      float t = sqrt((i + 0.5) / 32.0);
      float a = i * 2.39996 + a0;
      vec2 o = vec2(cos(a), sin(a)) * t * uRayonMax * px;
      float rs = t * uRayonMax;
      float cs = coc(vUv + o);
      float w = smoothstep(rs - 1.5, rs + 1.5, max(min(cs, c0 + 0.1), cs * step(c0, cs)) * uRayonMax);
      vec3 s = texture2D(tImg, vUv + o).rgb;
      // Le bokeh : ce qui brille pèse plus lourd.
      float l = max(s.r, max(s.g, s.b));
      w *= 1.0 + smoothstep(1.0, 3.0, l) * 3.0;
      somme += s * w;
      poids += w;
    }
    gl_FragColor = vec4(somme / poids, c0);
  }
`;

// ---------------------------------------------------------------------------------------- l'image finale : le film ou l'impression
const FINAL_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tImg, tBloom, tFlare, tDof, tBruit;
  uniform vec2 uRes;
  uniform vec3 uCam, uOmbresC, uClairsC;
  uniform float uTemps, uBloom, uFlare, uExpo, uFilm, uSat, uContraste, uVignette, uGrain, uNettete, uDofOk, uCadre, uChaleur, uPapier, uMode, uNuit, uJour, uAspectEcran;
  uniform float uLavis, uLavisR, uLavisOr;
  uniform vec2 uLavisC;
  // L'averse (meteo.js) : sa force, où regarde la caméra (pour que la pluie ne tourne pas avec elle), sa couleur.
  uniform float uPluie, uPluieLacet, uPluiePente;
  uniform vec3 uPluieC;
  varying vec2 vUv;
  float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
  // Une nappe de pluie : un trait fin par case (pas dans toutes), qui tombe.
  float traits(vec2 p, float graine) {
    vec2 i = floor(p), f = fract(p);
    float h = fract(sin(dot(i, vec2(12.9898, 78.233)) + graine) * 43758.5453);
    if (h > 0.55) return 0.0;
    float x = abs(f.x - (0.15 + 0.7 * fract(h * 7.31)));
    float y = fract(f.y + h * 3.7);
    return smoothstep(0.05, 0.0, x) * smoothstep(0.0, 0.25, y) * smoothstep(0.8, 0.4, y);
  }
  // Quatre nappes, de trois à vingt-quatre mètres de l'objectif : une nappe ne passe pas derrière ce qui est plus près qu'elle.
  vec3 pluie(vec3 c, vec2 uv, float d) {
    float z = d >= 0.99999 ? 1e6 : 1.0 / izDe(d);
    vec2 q = uv * vec2(uAspectEcran, 1.0);
    float s = 0.0;
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      if (z < 3.0 * pow(2.0, fk)) continue;
      float cols = 30.0 * (1.0 + fk * 1.15), rangs = cols * 0.07;
      vec2 p = vec2((q.x + uPluieLacet * (1.0 - fk * 0.12) + q.y * uPluiePente) * cols, q.y * rangs + uTemps * rangs * (1.7 - fk * 0.28));
      s += traits(p, fk * 17.0) * (0.55 / (1.0 + fk * 0.5));
    }
    return mix(c, uPluieC, min(1.0, s) * uPluie * 0.45);
  }
  // La courbe du film (ACES simplifiée, teinte conservée en partie) ; ou une épaule très douce pour que les aplats gardent leur couleur.
  vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  vec3 epaule(vec3 c) { vec3 s = max(c - 0.8, 0.0); return min(c, vec3(0.8)) + s / (1.0 + s * 1.6); }
  // Les trames de l'imprimeur : des points réguliers, tournés.
  float point(vec2 p, float angle, float pas, float encrage) {
    float co = cos(angle), si = sin(angle);
    vec2 q = vec2(co * p.x + si * p.y, -si * p.x + co * p.y) / pas;
    vec2 f = fract(q) - 0.5;
    float r = length(f) * 1.414;
    return 1.0 - smoothstep(encrage - 0.09, encrage + 0.09, r);
  }
  vec3 encrer(vec3 teinte, vec2 p) {
    // Six encres : le papier, l'ocre, l'orange brûlé, le sarcelle, l'indigo, le noir bleu. Le chaud et le froid ne prennent pas les mêmes.
    float l = lum(teinte);
    float froid = smoothstep(-0.03, 0.09, teinte.b - teinte.r);
    vec3 papier = vec3(0.96, 0.9, 0.76);
    vec3 C0 = vec3(0.09, 0.07, 0.15);
    vec3 CH1 = vec3(0.56, 0.16, 0.12), CH2 = vec3(0.89, 0.39, 0.12), CH3 = vec3(0.98, 0.72, 0.28);
    vec3 CF1 = vec3(0.1, 0.27, 0.36), CF2 = vec3(0.16, 0.5, 0.56), CF3 = vec3(0.56, 0.78, 0.72);
    vec3 T1 = mix(CH1, CF1, froid), T2 = mix(CH2, CF2, froid), T3 = mix(CH3, CF3, froid);
    float t = pow(clamp(l, 0.0, 1.0), 0.72) * 4.0;
    float ang = froid > 0.5 ? 1.05 : 0.26;
    float pas = 7.0;
    vec3 c;
    if (t < 1.0) c = mix(C0, T1, point(p, ang, pas, t));
    else if (t < 2.0) c = mix(T1, T2, point(p, ang, pas, t - 1.0));
    else if (t < 3.0) c = mix(T2, T3, point(p, ang, pas, t - 2.0));
    else c = mix(T3, papier, point(p, ang, pas, t - 3.0));
    return c;
  }
  void main() {
    vec2 uv = vUv;
    float d = texture2D(tProf, uv).r;
    float ciel = step(0.99999, d);
    // La chaleur qui monte, au loin : un frémissement au ras du sol.
    if (uChaleur > 0.001 && ciel < 0.5) {
      float z = 1.0 / izDe(d);
      float force = smoothstep(90.0, 500.0, z) * uChaleur * uJour;
      if (force > 0.001) {
        vec2 q = uv * vec2(uAspectEcran, 1.0);
        float n = texture2D(tBruit, q * vec2(3.0, 16.0) + vec2(0.0, -uTemps * 0.09)).r - 0.5;
        uv.x += n * force * 0.0028;
        uv.y += (texture2D(tBruit, q * vec2(4.0, 14.0) + vec2(0.31, -uTemps * 0.13)).g - 0.5) * force * 0.0014;
      }
    }
    if (uMode > 3.5 && uMode < 4.5) {
      float t = floor(max(2.0, uRes.y / 270.0));
      uv = (floor(uv * uRes / t) + 0.5) * t / uRes;
    }
    vec3 c = texture2D(tImg, uv).rgb;
    // La netteté, comme au tirage.
    if (uNettete > 0.001) {
      vec2 px = 1.0 / uRes;
      vec3 v = texture2D(tImg, uv + vec2(px.x, 0.0)).rgb + texture2D(tImg, uv - vec2(px.x, 0.0)).rgb + texture2D(tImg, uv + vec2(0.0, px.y)).rgb + texture2D(tImg, uv - vec2(0.0, px.y)).rgb;
      c = max(c + (c - v * 0.25) * uNettete * 1.4, vec3(0.0));
    }
    if (uDofOk > 0.5) {
      vec4 f = texture2D(tDof, uv);
      c = mix(c, f.rgb, smoothstep(0.015, 0.14, f.a));
    }
    c += texture2D(tBloom, uv).rgb * uBloom;
    if (uFlare > 0.001) c += texture2D(tFlare, uv).rgb * uFlare;
    if (uPluie > 0.001) c = pluie(c, uv, d);
    c *= uExpo;
    vec3 sortie = uFilm > 0.5 ? aces(c * 0.72) : epaule(c);
    // La couleur : ombres et clairs ont chacun leur teinte, comme au tirage.
    float l0 = lum(sortie);
    sortie *= mix(uOmbresC, uClairsC, smoothstep(0.08, 0.72, l0));
    float g = lum(sortie);
    sortie = mix(vec3(g), sortie, uSat);
    sortie = pow(max(sortie, vec3(0.0)), vec3(uContraste));
    vec3 fin = pow(max(sortie, vec3(0.0)), vec3(1.0 / 2.2));
    vec2 ecran = uv * uRes * (1080.0 / uRes.y);
    if (uMode > 3.5 && uMode < 4.5) {
      // Le pixel art : une palette courte, tramée.
      vec2 q = mod(floor(uv * uRes / floor(max(2.0, uRes.y / 270.0))), 4.0);
      int i = int(q.x) + int(q.y) * 4;
      float t[16];
      t[0]=0.;t[1]=8.;t[2]=2.;t[3]=10.;t[4]=12.;t[5]=4.;t[6]=14.;t[7]=6.;t[8]=3.;t[9]=11.;t[10]=1.;t[11]=9.;t[12]=15.;t[13]=7.;t[14]=13.;t[15]=5.;
      fin = floor(fin * 18.0 + (t[i] / 16.0 - 0.5) * 0.9 + 0.5) / 18.0;
    } else if (uMode > 4.5 && uMode < 5.5) {
      // La sérigraphie. Le noir au trait est tiré à part, un peu décalé : un calage de vraie affiche.
      vec3 base = fin;
      vec2 dec = vec2(1.6, -1.1) / uRes * (uRes.y / 1080.0);
      vec3 decale = pow(max(texture2D(tImg, uv + dec).rgb, vec3(0.0)), vec3(1.0 / 2.2));
      fin = encrer(mix(base, decale, 0.5), ecran);
      float keyLine = smoothstep(0.1, 0.05, lum(decale));
      fin = mix(fin, vec3(0.09, 0.07, 0.15), keyLine);
    } else if (uMode > 5.5 && uMode < 6.5) {
      // Le collodion : il ne voit que le bleu. Le ciel brûle, les rouges et la peau noircissent, l'argent du tirage.
      vec3 lin = sortie;
      float v = clamp(lin.b * 0.55 + lin.g * 0.42 + lin.r * 0.08, 0.0, 1.0);
      v = pow(v, 0.6);
      v = smoothstep(0.03, 0.92, v);
      fin = mix(vec3(0.07, 0.05, 0.035), vec3(0.93, 0.85, 0.7), v);
      // Le bord de la plaque : le produit n'a pas pris partout.
      vec2 b = abs(vUv - 0.5) * 2.0;
      float n = texture2D(tBruit, vUv * 1.3).r;
      float bord = smoothstep(0.84, 1.0, max(b.x, b.y) + (n - 0.5) * 0.14);
      fin = mix(fin, vec3(0.05, 0.04, 0.03), bord);
      float tache = smoothstep(0.8, 0.86, texture2D(tBruit, vUv * vec2(1.3, 0.9) + 0.3).g) * 0.035;
      fin += tache * vec3(0.8, 0.7, 0.5);
      // Les rayures de la plaque.
      float rayure = smoothstep(0.965, 0.975, texture2D(tBruit, vec2(vUv.x * 13.0 + 0.13, vUv.y * 0.01 + 0.2)).r) * smoothstep(0.45, 0.62, texture2D(tBruit, vec2(vUv.x * 1.1, vUv.y * 0.9 + 0.4)).g);
      fin = mix(fin, vec3(0.92, 0.86, 0.7), rayure * 0.22);
    }
    /* L'encre du train fantôme (l'arrivée du Kafmonde) : un dessin à la craie sur un fond bleu de nuit, comme le train pâle du quai ;
       seul ce qu'une lanterne éclaire vraiment reprend sa couleur. La couleur revient par un
       lavis : un disque qui grandit depuis uLavisC (en hauteurs d'écran, uLavisR), au bord doux. */
    if (uLavis > 0.001) {
      vec2 dv = (uv - uLavisC) * vec2(uAspectEcran, 1.0);
      float k = uLavis * smoothstep(uLavisR - 0.45, uLavisR, length(dv));
      if (k > 0.001) {
        vec2 px = 1.5 / uRes;
        float l0 = lum(texture2D(tImg, uv).rgb);
        float lx = lum(texture2D(tImg, uv + vec2(px.x, 0.0)).rgb) - lum(texture2D(tImg, uv - vec2(px.x, 0.0)).rgb);
        float ly = lum(texture2D(tImg, uv + vec2(0.0, px.y)).rgb) - lum(texture2D(tImg, uv - vec2(0.0, px.y)).rgb);
        float bord = smoothstep(0.3, 0.8, length(vec2(lx, ly)) / (l0 + 0.03));
        // Et les arêtes du relief, lues dans la profondeur : elles restent, même dans le noir complet.
        float iz0 = izDe(texture2D(tProf, uv).r);
        float pX = izDe(texture2D(tProf, uv + vec2(px.x, 0.0)).r) + izDe(texture2D(tProf, uv - vec2(px.x, 0.0)).r);
        float pY = izDe(texture2D(tProf, uv + vec2(0.0, px.y)).r) + izDe(texture2D(tProf, uv - vec2(0.0, px.y)).r);
        bord = max(bord, smoothstep(0.006, 0.03, max(abs(2.0 * iz0 - pX), abs(2.0 * iz0 - pY)) / iz0));
        float l = lum(fin);
        // Le fond : un bleu de nuit qui garde un peu des volumes ; le trait, pâle, comme à la craie.
        vec3 fant = mix(vec3(0.018, 0.024, 0.048), vec3(0.15, 0.19, 0.29), smoothstep(0.02, 0.7, l));
        fant = mix(fant, vec3(0.62, 0.75, 0.95), bord * 0.9);
        // Ce qu'une lanterne éclaire vraiment (clair et chaud) reprend sa couleur.
        float eclat = smoothstep(0.45, 0.9, l) * smoothstep(0.04, 0.22, fin.r - fin.b);
        fant = mix(fant, fin, eclat * 0.85 * uLavisOr);
        fin = mix(fin, fant, k);
      }
    }
    // Le papier.
    if (uPapier > 0.001) {
      vec2 p = uv * vec2(uAspectEcran, 1.0);
      float fibre = texture2D(tBruit, p * vec2(7.0, 21.0)).r * 0.5 + texture2D(tBruit, p * vec2(37.0, 11.0)).g * 0.5;
      fin *= 1.0 + (fibre - 0.5) * 0.16 * uPapier;
      fin *= 1.0 - (1.0 - texture2D(tBruit, p * 44.0).b) * 0.05 * uPapier;
    }
    if (uGrain > 0.0001) {
      // Un grain de film : plus marqué dans les demi-tons.
      float gr = texture2D(tBruit, uv * uRes / 256.0 + fract(uTemps * 3.17) * vec2(0.7, 0.3)).r - 0.5;
      fin += gr * uGrain * (0.5 + 2.0 * g * (1.0 - g));
    }
    if (uVignette > 0.001) {
      vec2 v = (vUv - 0.5) * vec2(1.0, 1.1);
      float o = smoothstep(0.36, 0.86, length(v));
      fin *= mix(vec3(1.0), vec3(0.62, 0.5, 0.42), o * uVignette * 2.0);
    }
    // Le format large du cinéma : deux bandes noires.
    if (uCadre > 0.5) {
      float h = clamp(uAspectEcran / uCadre, 0.0, 1.0);
      float marge = (1.0 - h) * 0.5;
      if (vUv.y < marge || vUv.y > 1.0 - marge) fin = vec3(0.0);
    }
    gl_FragColor = vec4(fin, 1.0);
  }
`;

function bruitTexture() {
  // Du bruit doux qui se répète, quatre canaux différents. Sert aux nuages, à la poussière, au papier, au grain.
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let g = 90127;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const couche = (cellules) => {
    const v = new Float32Array(cellules * cellules);
    for (let i = 0; i < v.length; i += 1) v[i] = r();
    return (x, y) => {
      const fx = (x / n) * cellules, fy = (y / n) * cellules;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = v[(ix % cellules) + (iy % cellules) * cellules], b = v[((ix + 1) % cellules) + (iy % cellules) * cellules];
      const c = v[(ix % cellules) + ((iy + 1) % cellules) * cellules], d = v[((ix + 1) % cellules) + ((iy + 1) % cellules) * cellules];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  };
  for (let canal = 0; canal < 4; canal += 1) {
    const c1 = couche(8), c2 = couche(16), c3 = couche(32), c4 = couche(64), c5 = couche(128);
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      const v = c1(x, y) * 0.42 + c2(x, y) * 0.26 + c3(x, y) * 0.16 + c4(x, y) * 0.1 + c5(x, y) * 0.06;
      // On étire le contraste : ce bruit s'entasse autour de 0,5.
      data[(x + y * n) * 4 + canal] = Math.max(0, Math.min(255, ((v - 0.5) * 2.1 + 0.5) * 255));
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const BRUIT = bruitTexture();

// Les décalages de l'image, jamais deux fois les mêmes : c'est de là que vient la finesse.
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const DECALAGES = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

/* Le ciel et ce qui est transparent ne sont qu'une poignée d'objets (le dôme ; les persos, la poussière, les lueurs), mais chacun de ces deux passages
   parcourait toute la scène, près de 3 000 objets, pour les trouver. Chacun a donc sa liste : les objets de sa couche, les plus hauts seulement (three.js
   descend dans leurs enfants), refaite quand la scène change de forme : un objet ajouté ou retiré n'importe où, ou qui entre dans l'une de ces deux
   couches ou en sort (un objet de la scène, vu à la dernière liste : un objet neuf y entrera par un ajout). À chaque image, on n'en garde que ceux dont les parents sont tous visibles ; three.js fait le reste comme avant (visible,
   couche, cadre, tri). Un groupe qui impose son ordre (renderOrder) à ce qu'il contient : on reprend toute la scène, l'ordre resterait celui-là. */
let formeDesScenes = 0;
const camerasDuRendu = new WeakSet(), couchesSuivies = new WeakSet();
for (const nom of ["add", "remove"]) {
  const f = THREE.Object3D.prototype[nom];
  THREE.Object3D.prototype[nom] = function (...a) { formeDesScenes += 1; return f.apply(this, a); };
}
// Les couches 1 et 2 (6 = leurs deux bits) ; celles des caméras de l'image changent à chaque passage, elles ne comptent pas (ni les drapeaux que three.js range en couches).
for (const nom of ["set", "enable", "enableAll", "toggle", "disable", "disableAll"]) {
  const f = THREE.Layers.prototype[nom];
  THREE.Layers.prototype[nom] = function (...a) {
    const avant = this.mask & 6;
    const r = f.apply(this, a);
    if ((this.mask & 6) !== avant && couchesSuivies.has(this) && !camerasDuRendu.has(this)) formeDesScenes += 1;
    return r;
  };
}
const LISTES = new WeakMap();
// La scène à donner à three.js pour le passage d'une couche : une scène de façade dont les enfants sont la liste (leurs vrais parents ne changent pas).
function sceneDeLaCouche(scene, couche) {
  if (!scene.visible) return scene;
  let L = LISTES.get(scene);
  if (!L) LISTES.set(scene, (L = {}));
  let l = L[couche];
  if (!l) {
    l = L[couche] = { forme: -1, racines: [], repli: false, facade: new THREE.Scene() };
    l.facade.matrixWorldAutoUpdate = false;
  }
  if (l.forme !== formeDesScenes) {
    l.forme = formeDesScenes;
    l.racines = [];
    l.repli = false;
    const bit = 1 << couche;
    const chercher = (o) => {
      couchesSuivies.add(o.layers);
      if (o !== scene && o.layers.mask & bit) {
        l.racines.push(o);
        for (let p = o.parent; p && p !== scene; p = p.parent) if (p.isGroup && p.renderOrder) l.repli = true;
        return;
      }
      for (const e of o.children) chercher(e);
    };
    chercher(scene);
  }
  if (l.repli) return scene;
  const vus = l.facade.children;
  vus.length = 0;
  for (const o of l.racines) {
    let p = o.parent;
    while (p && p !== scene && p.visible) p = p.parent;
    if (p === scene) vus.push(o);
  }
  return l.facade;
}

export function creerRendu(renderer, qualiteId = "haute", styleId = "net") {
  let q = QUALITES[qualiteId] || QUALITES.haute;
  let style = STYLES[styleId] || STYLES.net;
  const camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sceneQuad = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  sceneQuad.add(quad);
  const passe = (materiau, cible) => {
    quad.material = materiau;
    renderer.setRenderTarget(cible);
    renderer.render(sceneQuad, camQuad);
  };
  const plein = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
  const flottant = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...extra });

  let W = 2, H = 2;
  const profondeur = new THREE.DepthTexture(2, 2, THREE.FloatType);
  profondeur.minFilter = profondeur.magFilter = THREE.NearestFilter;
  // Les trois toiles des matières : 0, ce qui brille par soi-même (et si l'on y met de l'encre) ; 1, la couleur (et le numéro de la matière) ; 2, l'orientation (et le poli).
  const rtG = new THREE.WebGLRenderTarget(2, 2, { count: 3, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: profondeur, generateMipmaps: false });
  const rtProf = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const rtCiel = flottant(2, 2);
  const rtLum = flottant(2, 2);
  const rtComp = flottant(2, 2, { depthBuffer: true, depthTexture: profondeur });
  const rtAir = flottant(2, 2);
  const rtVol = flottant(2, 2);
  const rtHalos = flottant(2, 2);
  let rtHist = [flottant(2, 2), flottant(2, 2)];
  const rtDof = flottant(2, 2);
  const rtFlare = flottant(2, 2);
  // Les vitesses de ce qui bouge de soi-même (MOBILES), testées contre la profondeur de l'image (persos compris), sans y écrire.
  const rtVit = flottant(2, 2, { depthBuffer: true, depthTexture: profondeur, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtAO = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const rtAO2 = rtAO.clone();
  const niveaux = 6;
  const rtBas = Array.from({ length: niveaux }, () => flottant(2, 2));
  const rtHaut = Array.from({ length: niveaux }, () => flottant(2, 2));
  const NOIR = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  NOIR.needsUpdate = true;

  const commun = { tProf: { value: rtProf.texture }, uInvPV: { value: new THREE.Matrix4() }, uNear: { value: 0.5 }, uFar: { value: 8000 }, uImage: { value: 0 } };
  /* Après ce qui est transparent, la profondeur (persos compris) est lue telle quelle : plus rien ne s'y dessine jusqu'à l'image suivante. Avant, on la
     recopiait d'abord dans une toile à part, une passe plein écran de plus (33 Mo lus et écrits en 4K). Avant les transparents, la copie reste : ils
     se dessinent dans cette profondeur tout en lisant celle du décor (la fumée qui se fond dans ce qu'elle touche). */
  const communApres = { ...commun, tProf: { value: profondeur } };
  const mCopie = plein(COPIE_PROF_FS, { tSrc: { value: profondeur } });
  const mCopieCoul = plein("uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }", { tSrc: { value: null } });

  const faireAO = (nb) => plein(AO_FS, { ...commun, tNorm: { value: rtG.textures[2] }, uRes: { value: new THREE.Vector2() }, uResP: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uVue: { value: new THREE.Matrix4() } }, { NB_AO: nb.toFixed(1) });
  let mAO = q.ao ? faireAO(q.ao) : null;
  const mAOFlou = plein(AO_FLOU_FS, { ...commun, tAO: { value: rtAO.texture }, uRes: { value: new THREE.Vector2() } });

  // Le soleil, le ciel, les ombres.
  const uLum = { uFond: { value: new THREE.Color(0, 0, 0) },
    ...commun, tEmis: { value: rtG.textures[0] }, tAlbedo: { value: rtG.textures[1] }, tNorm: { value: rtG.textures[2] }, tAO: { value: rtAO2.texture }, tCiel: { value: rtCiel.texture }, tBruit: { value: BRUIT },
    tO0: { value: null }, tO1: { value: null }, tO2: { value: null }, tO3: { value: null }, tCouv: { value: null },
    uOM0: { value: new THREE.Matrix4() }, uOM1: { value: new THREE.Matrix4() }, uOM2: { value: new THREE.Matrix4() }, uOM3: { value: new THREE.Matrix4() }, uCM: { value: new THREE.Matrix4() },
    uODemi: { value: new THREE.Vector4() }, uOProf: { value: new THREE.Vector4() }, uOTexel: { value: new THREE.Vector4() }, uTan: { value: 0.01 }, uCProf: { value: 299 }, uCOk: { value: 0 },
    uCam: { value: new THREE.Vector3() }, uSoleilDir: { value: new THREE.Vector3(0, 1, 0) }, uSoleilL: { value: new THREE.Color() }, uAmbCiel: { value: new THREE.Color() }, uAmbSol: { value: new THREE.Color() }, uRebond: { value: new THREE.Color() },
    uDehors: { value: 1 }, uNuages: { value: 0 }, uTemps: { value: 0 }, uJour: { value: 1 }, uNuit: { value: 0 },
    uCel: { value: 0 }, uSeuil: { value: 0.3 }, uDoux: { value: 0.05 }, uAplat: { value: 0 }, uChaud: { value: 0 }, uBrille: { value: 0 }, uAoF: { value: 1 }, uAoOk: { value: 1 }, uCouvertF: { value: 1 }, uRebondF: { value: 1 }, uSoleilF: { value: 1 }, uCielF: { value: 1 },
    uNuagesCouv: { value: 0.46 }, uDerive: { value: new THREE.Vector2() }, uMouille: { value: 0 },
  };
  const faireLum = () => plein(LUM_FS, uLum, { NB_PCF: q.pcf.toFixed(1) });
  let mLum = faireLum();

  // L'encre.
  const uComp = { uLames: { value: 1 },
    ...commun, tLum: { value: rtLum.texture }, tAlbedo: { value: rtG.textures[1] }, tNorm: { value: rtG.textures[2] }, tEmis: { value: rtG.textures[0] }, tBruit: { value: BRUIT }, uRes: { value: new THREE.Vector2() },
    uCam: { value: new THREE.Vector3() }, uEncreC: { value: new THREE.Color() }, uEncre: { value: 1 }, uLargeur: { value: 1 }, uContour: { value: 1.6 }, uPlis: { value: 1 }, uIdTrait: { value: 1 }, uTeinte: { value: 0 }, uCreux: { value: 1 }, uHach: { value: 0 }, uMode: { value: 0 }, uNuit: { value: 0 }, uTanFov: { value: 0.27 },
  };
  const mComp = plein(COMPOSE_FS, uComp);

  // L'air.
  const uVentAir = { value: new THREE.Vector2() };
  const faireVol = (nb) => plein(VOL_FS, {
    ...communApres, tO1: { value: null }, tO2: { value: null }, tBruit: { value: BRUIT }, uOM1: uLum.uOM1, uOM2: uLum.uOM2, uCam: { value: new THREE.Vector3() }, uSoleilDir: uLum.uSoleilDir, uSoleilC: { value: new THREE.Color() }, uAirC: { value: new THREE.Color() }, uDens: { value: 0.01 }, uTemps: uLum.uTemps, uPortee: { value: 190 }, uVentAir: uVentAir,
  }, { NB_VOL: nb.toFixed(1) });
  let mVol = q.vol ? faireVol(q.vol) : null;
  const uAir = { ...communApres, tComp: { value: rtComp.texture }, tVol: { value: rtVol.texture }, tHalos: { value: rtHalos.texture }, uCam: { value: new THREE.Vector3() }, uSoleilDir: uLum.uSoleilDir, uBrume: { value: new THREE.Color() }, uBrumeC: { value: new THREE.Color() }, uBrumeL: { value: new THREE.Color() }, uLointain: { value: new THREE.Vector4(1e5, 2e5, 1, 0) }, uLoin: { value: 0.0005 }, uDehors: uLum.uDehors, uBrumeF: { value: 1 }, uVolOk: { value: 0 }, uHalosOk: { value: 0 }, uDebutBrume: { value: 60 } };
  const mAir = plein(AIR_FS, uAir);

  // La reconstruction.
  const uTaa = { ...communApres, tCourant: { value: rtAir.texture }, tHist: { value: rtHist[0].texture }, uRes: { value: new THREE.Vector2() }, uPVPrec: { value: new THREE.Matrix4() }, uInvSans: { value: new THREE.Matrix4() }, uCamT: { value: new THREE.Vector3() }, uCamPrecT: { value: new THREE.Vector3() }, uDebut: { value: 1 }, uMelange: { value: 0.1 },
    tVit: { value: rtVit.texture }, uMobiles: { value: 0 }, uCadence: { value: 1 } };
  const mTaa = plein(TAA_FS, uTaa);
  const uTaaA = { ...uTaa, uResC: { value: new THREE.Vector2() }, uJit: { value: new THREE.Vector2() }, uPoids: { value: 1 } };
  const mTaaA = plein(TAA_FS, uTaaA, { AGRANDI: 1 });
  /* Les vitesses (voir MOBILES). Chaque objet est redessiné tel quel, avec aussi sa place à l'image d'avant (uModeleAvant, gardée d'une image
     à l'autre) : la différence des deux à l'écran, sans le décalage de l'image. Le test de profondeur ne garde que ce qu'on voit : tiré d'un rien
     vers l'objectif (0,2 % de sa distance, sans bouger à l'écran), il passe là où l'objet s'est dessiné, pas derrière ce qui le cache. Un dessin
     ne marque que sa forme (l'alpha de sa carte), pas le carré de sa toile. */
  const BLANC = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  BLANC.needsUpdate = true;
  const uVit = { uPVSans: { value: new THREE.Matrix4() }, uPVAvant: uTaa.uPVPrec, uModeleAvant: { value: new THREE.Matrix4() }, tCarte: { value: BLANC }, uSeuilA: { value: -1 }, uDessin: { value: 0 } };
  const mVit = new THREE.ShaderMaterial({
    uniforms: uVit,
    vertexShader: /* glsl */`
      #include <common>
      #include <skinning_pars_vertex>
      uniform mat4 uPVSans, uPVAvant, uModeleAvant;
      varying vec4 vIci, vAvant;
      varying vec2 vUvC;
      void main() {
        #include <begin_vertex>
        #include <skinbase_vertex>
        #include <skinning_vertex>
        vec4 p = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        p = instanceMatrix * p;
        #endif
        vUvC = uv;
        vIci = uPVSans * modelMatrix * p;
        vAvant = uPVAvant * uModeleAvant * p;
        vec4 mv = modelViewMatrix * p;
        mv.xyz *= 0.998;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tCarte;
      uniform float uSeuilA, uDessin;
      varying vec4 vIci, vAvant;
      varying vec2 vUvC;
      void main() {
        if (uSeuilA >= 0.0 && texture2D(tCarte, vUvC).a < uSeuilA) discard;
        // Derrière l'objectif à l'image d'avant, ou un saut (une porte, une téléportation) : pas d'histoire du tout (hors de l'écran, voir TAA_FS).
        vec2 v = vAvant.w > 1e-4 ? (vIci.xy / vIci.w - vAvant.xy / vAvant.w) * 0.5 : vec2(2.0);
        if (!(abs(v.x) < 1.0 && abs(v.y) < 1.0)) v = vec2(2.0);
        gl_FragColor = vec4(v, 1.0, uDessin);
      }`,
    side: THREE.DoubleSide, depthTest: true, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  });
  // La place de chacun à l'image d'avant ; un objet qu'on n'a pas vu à l'image d'avant (il vient d'apparaître, d'entrer) part de là où il est.
  const placesAvant = new WeakMap();
  mVit.onBeforeRender = (r, s, c, g, o) => {
    let p = o, info;
    while (p && !(info = MOBILES.get(p))) p = p.parent;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const carte = m?.map || null;
    uVit.tCarte.value = carte || BLANC;
    uVit.uSeuilA.value = carte ? Math.max(m.alphaTest || 0, 0.04) : -1;
    uVit.uDessin.value = info?.dessin ? 1 : 0;
    let a = placesAvant.get(o);
    if (!a) placesAvant.set(o, (a = { m: new THREE.Matrix4(), image: -9 }));
    // Un voile (une ombre au sol) est suivi comme ce qui est dessous : immobile, seule la caméra le déplace à l'écran.
    uVit.uModeleAvant.value.copy(a.image === image - 1 && !info?.voile ? a.m : o.matrixWorld);
    a.m.copy(o.matrixWorld);
    a.image = image;
    mVit.uniformsNeedUpdate = true;
  };
  const facadeMobiles = new THREE.Scene();
  facadeMobiles.matrixWorldAutoUpdate = false;
  facadeMobiles.overrideMaterial = mVit;
  // La lumière qui rebondit, et les reflets : ce qu'on ajoute à la lumière du dessous, avant l'encre.
  const ajout = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true };
  let rtGI = null, mGI = null, mGIPlus = null;
  const uGI = { ...commun, tNorm: { value: rtG.textures[2] }, tLum: { value: rtLum.texture }, tHist: { value: null }, uPV: { value: new THREE.Matrix4() }, uPVPrec: uTaa.uPVPrec, uMelange: { value: 0.1 }, uDebut: { value: 1 } };
  if (q.gi) {
    rtGI = [flottant(2, 2), flottant(2, 2)];
    mGI = plein(GI_FS, uGI, { RAYONS: q.gi[0], PAS: q.gi[1] });
    mGIPlus = plein(GI_PLUS_FS, { ...commun, tGI: { value: null }, tAlbedo: { value: rtG.textures[1] }, tNorm: { value: rtG.textures[2] }, uResG: { value: new THREE.Vector2(1, 1) }, uForce: { value: 1 } });
    Object.assign(mGIPlus, ajout);
  }
  let rtSSR = null, mSSR = null, mSSRPlus = null;
  if (q.ssr) {
    rtSSR = flottant(2, 2);
    mSSR = plein(SSR_FS, { ...commun, tNorm: { value: rtG.textures[2] }, tLum: { value: rtLum.texture }, tCiel: { value: rtCiel.texture }, uPV: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uDehors: { value: 1 } }, { PAS_R: q.ssr });
    mSSRPlus = plein(SSR_PLUS_FS, { ...commun, tSSR: { value: rtSSR.texture }, tAlbedo: { value: rtG.textures[1] }, tNorm: { value: rtG.textures[2] }, uCam: { value: new THREE.Vector3() }, uResG: { value: new THREE.Vector2(1, 1) }, uForce: { value: 1 } });
    Object.assign(mSSRPlus, ajout);
  }

  const mDof = plein(DOF_FS, { ...communApres, tImg: { value: null }, uRes: { value: new THREE.Vector2() }, uFocus: { value: 15 }, uOuverture: { value: 0 }, uTilt: { value: 0 }, uRayonMax: { value: 10 }, uBande: { value: 0.3 } });
  const mSeuil = plein(SEUIL_FS, { tCouleur: { value: null } });
  const mDescend = plein(DESCEND_FS, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
  const mRemonte = plein(REMONTE_FS, { tSrc: { value: null }, tBase: { value: null }, uPx: { value: new THREE.Vector2() }, uFort: { value: 1 } });
  const mFlare = plein(FLARE_FS, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });

  const uF = {
    ...communApres, tImg: { value: null }, tBloom: { value: NOIR }, tFlare: { value: rtFlare.texture }, tDof: { value: rtDof.texture }, tBruit: { value: BRUIT }, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uOmbresC: { value: new THREE.Vector3(1, 1, 1) }, uClairsC: { value: new THREE.Vector3(1, 1, 1) },
    uTemps: uLum.uTemps, uBloom: { value: 0.5 }, uFlare: { value: 0 }, uExpo: { value: 1 }, uFilm: { value: 0 }, uSat: { value: 1 }, uContraste: { value: 1 }, uVignette: { value: 0 }, uGrain: { value: 0 }, uNettete: { value: 0.3 }, uDofOk: { value: 0 }, uCadre: { value: 0 }, uChaleur: { value: 0 }, uPapier: { value: 0 }, uMode: { value: 0 }, uNuit: uLum.uNuit, uJour: uLum.uJour, uAspectEcran: { value: 1 }, uLavis: { value: 0 }, uLavisR: { value: 0 }, uLavisOr: { value: 1 }, uLavisC: { value: new THREE.Vector2(0.5, 0.5) },
    uPluie: { value: 0 }, uPluieLacet: { value: 0 }, uPluiePente: { value: 0.1 }, uPluieC: { value: new THREE.Color() },
  };
  // Où regarde la caméra, d'une image à l'autre, sans saut au demi-tour : la pluie glisse quand elle tourne.
  const regardPluie = new THREE.Vector3();
  let lacetPluie = 0, lacetPluiePrec = null;
  const mFinal = plein(FINAL_FS, uF);

  // Les lumières locales.
  const MAX = 256;
  const ico = new THREE.IcosahedronGeometry(1, 1);
  /* La pyramide d'une fenêtre : sa pointe à la source (derrière la vitre), ses arêtes par les coins de l'ouverture (un peu plus large que ce que la
     lumière en laisse passer), son fond à la portée de la lumière. x, y : le coin (-1 ou 1), z : 0 à la pointe, 1 au fond (voir LUMIERE_VS). */
  const pyramide = new THREE.BufferGeometry();
  {
    const C = [[0, 0, 0], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
    const T = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [1, 2, 3], [1, 3, 4]];
    const pos = [];
    // Chaque face tournée vers le dehors (on dessine les faces arrière, comme pour les boules).
    for (const t of T) {
      const [a, b, c] = t.map((i) => new THREE.Vector3(...C[i]));
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      const m = a.clone().add(b).add(c).multiplyScalar(1 / 3).sub(new THREE.Vector3(0, 0, 0.6));
      for (const p of n.dot(m) > 0 ? [a, b, c] : [a, c, b]) pos.push(p.x, p.y, p.z);
    }
    pyramide.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }
  /* Trois lots. Les lampes : tout ce qu'elles éclairent tient dans leur boule. Les fenêtres : dans leur pyramide, bien plus petite que leur boule
     (le faisceau qui passe par la vitre). Les deux ne sont donc dessinées que là où leur volume passe derrière le décor : le test de profondeur sur
     leurs faces arrière écarte d'avance les pixels plus loin qu'elles, qui n'en recevaient rien. Les phares (et une fenêtre qui ne serait pas
     d'aplomb) : leur boule ne contient pas tout ce qu'ils éclairent, ils passent partout, comme avant. Les lueurs dans l'air (HALO_FS) gardent les
     boules, pour tous. */
  const lot = (base) => {
    const faire = (forme) => {
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = forme.index;
      geo.setAttribute("position", forme.attributes.position);
      geo.instanceCount = 0;
      return geo;
    };
    const L = { geo: faire(base) };
    L.geoH = base === ico ? L.geo : faire(ico);
    for (const n of ["aPos", "aCoul", "aFen", "aFen2"]) {
      L[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      L[n].setUsage(THREE.DynamicDrawUsage);
      L.geo.setAttribute(n, L[n]);
      if (L.geoH !== L.geo) L.geoH.setAttribute(n, L[n]);
    }
    return L;
  };
  const lots = [lot(ico), lot(pyramide), lot(ico)];
  let nLampes = 0;
  const addition = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.BackSide, toneMapped: false };
  const uL = { ...commun, tAlbedo: { value: rtG.textures[1] }, tNorm: { value: rtG.textures[2] }, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uTemps: uLum.uTemps, uPas: { value: q.ssombres }, uPV: { value: new THREE.Matrix4() }, uCel: uLum.uCel, uDirect: { value: 1 } };
  // L'ombre des lampes, à part : la lumière sans ombre et ce que l'ombre en retire (deux toiles), puis ce qu'on en retient d'une image à l'autre.
  // Elle porte la profondeur du décor (lue, jamais écrite) : le test des boules des lampes s'y fait.
  const rtLampes = new THREE.WebGLRenderTarget(2, 2, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: profondeur, generateMipmaps: false });
  let rtOmbreL = [flottant(2, 2), flottant(2, 2)];
  let ombreLSuite = false;
  const pvJPrec = new THREE.Matrix4();
  const lampesAvant = { cles: new Set(), pos: [] };
  const mOmbreL = plein(OMBRE_L_FS, { ...commun, tLampes: { value: rtLampes.textures[0] }, tOmbre: { value: rtLampes.textures[1] }, tHist: { value: null }, uPVPrec: { value: pvJPrec }, uRes: uL.uRes, uDebut: { value: 1 }, uMelange: { value: 0.1 }, uMarge: { value: 0.5 } });
  const mLampesPlus = plein(LAMPES_PLUS_FS, { tLampes: { value: rtLampes.textures[0] }, tOmbreL: { value: null } });
  Object.assign(mLampesPlus, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  // Le nombre de pas des ombres des lampes est fixé à la compilation (la qualité le change : voir reglerQualite).
  const mL = new THREE.ShaderMaterial({ vertexShader: LUMIERE_VS, fragmentShader: LUMIERE_FS, uniforms: uL, defines: { NB_PAS_L: q.ssombres }, ...addition });
  const mLP = new THREE.ShaderMaterial({ vertexShader: LUMIERE_VS, fragmentShader: LUMIERE_FS, uniforms: uL, defines: { NB_PAS_L: q.ssombres }, ...addition, depthTest: true, depthFunc: THREE.GreaterEqualDepth });
  const mLF = new THREE.ShaderMaterial({ vertexShader: LUMIERE_VS, fragmentShader: LUMIERE_FS, uniforms: uL, defines: { NB_PAS_L: q.ssombres, PYRAMIDE: 1 }, ...addition, depthTest: true, depthFunc: THREE.GreaterEqualDepth });
  const uH = { ...communApres, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uHalo: { value: 0.018 } };
  const mHalo = new THREE.ShaderMaterial({ vertexShader: LUMIERE_VS, fragmentShader: HALO_FS, uniforms: uH, ...addition });
  const maillage = (geo, m) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; return o; };
  const volumes = [maillage(lots[0].geo, mLP), maillage(lots[1].geo, mLF), maillage(lots[2].geo, mL)];
  const volumesH = lots.map((L) => maillage(L.geoH, mHalo));
  const sceneL = new THREE.Scene();
  sceneL.add(...volumes);
  const sceneH = new THREE.Scene();
  sceneH.add(...volumesH);

  const ombres = { gestion: null };
  const pvSans = new THREE.Matrix4(), pvJ = new THREE.Matrix4();
  const centre = new THREE.Vector3();
  let image = 0, debut = true, jx = 0, jy = 0, tRenduPrec = 0;
  /* La définition : ce que demande l'écran (redim), la part retenue (REGLAGES_RENDU.definition), et ce qui sort de la reconstruction : la
     définition de l'écran quand l'image est calculée plus petite (agrandi), celle de l'image sinon (tout comme avant). */
  const demande = [2, 2], tampon = new THREE.Vector2();
  let defFaite = 1, agrandi = false, Ws = 2, Hs = 2, netteteEnPlus = 0;
  // La moyenne de exp(-2 x²) pour x tiré dans un segment de longueur L centré (le poids d'un point de l'image nouvelle, voir TAA_FS).
  const erf = (x) => { const t = 1 / (1 + 0.3275911 * x); return 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x); };
  const moyenne = (L) => (Math.sqrt(Math.PI / 2) * erf(Math.SQRT2 * L * 0.5)) / L;

  const obj = {
    get style() { return style; },
    get qualite() { return q; },
    // Ce que les matières doivent savoir du style.
    GLOB_STYLE: { uDetail: { value: 1 }, uRelief: { value: 1 }, uPatine: { value: 1 } },
    regler(id) { if (STYLES[id]) { style = STYLES[id]; debut = true; } },
    reglerQualite(id) {
      if (!QUALITES[id]) return;
      q = QUALITES[id];
      mAO = q.ao ? faireAO(q.ao) : null;
      mVol = q.vol ? faireVol(q.vol) : null;
      mLum = faireLum();
      uL.uPas.value = q.ssombres;
      for (const m of [mL, mLP, mLF]) { m.defines.NB_PAS_L = q.ssombres; m.needsUpdate = true; }
      this.redim(demande[0], demande[1]);
    },
    redim(w, h) {
      demande[0] = w;
      demande[1] = h;
      defFaite = REGLAGES_RENDU.definition.v;
      W = Math.max(2, Math.round(w * q.echelle * defFaite));
      H = Math.max(2, Math.round(h * q.echelle * defFaite));
      // La sortie : le tampon de l'écran, si l'image est calculée nettement plus petite ; sinon l'image elle-même.
      renderer.getDrawingBufferSize(tampon);
      agrandi = W < tampon.x - 1 || H < tampon.y - 1;
      Ws = agrandi ? tampon.x : W;
      Hs = agrandi ? tampon.y : H;
      if (agrandi) {
        uTaaA.uResC.value.set(W, H);
        uTaaA.uPoids.value = 1 / (moyenne(Ws / W) * moyenne(Hs / H));
      }
      // Un peu plus de netteté au tirage, quand l'image est reconstruite.
      netteteEnPlus = agrandi ? (1 - Math.sqrt((W * H) / (Ws * Hs))) * 0.3 : 0;
      const dw = Math.max(2, W >> 1), dh = Math.max(2, H >> 1);
      rtG.setSize(W, H);
      rtComp.setSize(W, H);
      rtProf.setSize(W, H);
      rtLum.setSize(W, H);
      rtAir.setSize(W, H);
      rtVit.setSize(W, H);
      rtHist[0].setSize(Ws, Hs);
      rtHist[1].setSize(Ws, Hs);
      rtLampes.setSize(W, H);
      rtOmbreL[0].setSize(W, H);
      rtOmbreL[1].setSize(W, H);
      rtCiel.setSize(dw, dh);
      rtVol.setSize(dw, dh);
      rtHalos.setSize(dw, dh);
      rtDof.setSize(dw, dh);
      rtAO.setSize(dw, dh);
      rtAO2.setSize(dw, dh);
      if (rtGI) {
        rtGI[0].setSize(dw, dh);
        rtGI[1].setSize(dw, dh);
        mGIPlus.uniforms.uResG.value.set(dw, dh);
      }
      if (rtSSR) {
        rtSSR.setSize(dw, dh);
        mSSRPlus.uniforms.uResG.value.set(dw, dh);
      }
      // Le halo part de l'image reconstruite : sa première moitié est celle de la sortie (sinon il sauterait des pixels, et scintillerait).
      rtFlare.setSize(Math.max(2, Ws >> 3), Math.max(2, Hs >> 3));
      for (let i = 0; i < niveaux; i += 1) {
        const k = 2 ** (i + 1);
        rtBas[i].setSize(Math.max(2, Math.round(Ws / k)), Math.max(2, Math.round(Hs / k)));
        rtHaut[i].setSize(Math.max(2, Math.round(Ws / k)), Math.max(2, Math.round(Hs / k)));
      }
      uF.uRes.value.set(Ws, Hs);
      uL.uRes.value.set(W, H);
      uH.uRes.value.set(dw, dh);
      uComp.uRes.value.set(W, H);
      uTaa.uRes.value.set(Ws, Hs);
      mDof.uniforms.uRes.value.set(dw, dh);
      mAOFlou.uniforms.uRes.value.set(dw, dh);
      if (mAO) { mAO.uniforms.uRes.value.set(dw, dh); mAO.uniforms.uResP.value.set(W, H); }
      debut = true;
    },
    /* lampes : [{ x, y, z, r, c: Color ou [r, g, b], i, phase }] ; une fenêtre ajoute n: [x, y, z], hl, hh, nx, ny, recul ;
       un phare : cone: [x, y, z] (où il éclaire, unitaire), ouverture: [demi-angle franc, demi-angle du bord], portee (1 : comme une lampe ; moins : plus loin). */
    lumieres(lampes) {
      const n = Math.min(MAX, lampes.length);
      const nb = [0, 0, 0];
      // Ce qui a bougé depuis la fois d'avant : une lampe qui n'est plus à sa place, mais qu'on retrouve à deux mètres près (une lampe nouvelle, en entrant dans une pièce, ne bouge pas).
      const ici = new Set(), cle = (l) => `${Math.round(l.x * 200)},${Math.round(l.y * 200)},${Math.round(l.z * 200)}`;
      const bouge = (l) => !lampesAvant.cles.has(cle(l)) && lampesAvant.pos.some(([x, y, z]) => (x - l.x) ** 2 + (y - l.y) ** 2 + (z - l.z) ** 2 < 4);
      for (let k = 0; k < n; k += 1) {
        const l = lampes[k];
        ici.add(cle(l));
        // Une fenêtre d'aplomb dans sa pyramide ; un phare, ou une fenêtre penchée, avec sa boule et sans test de profondeur.
        const j = l.cone || (l.n && Math.abs(l.n[1]) > 1e-3) ? 2 : l.n ? 1 : 0, { aPos, aCoul, aFen, aFen2 } = lots[j];
        // Sa place dans son lot.
        const m = nb[j]++;
        aPos.setXYZW(m, l.x, l.y, l.z, l.r);
        const [r, g, b] = Array.isArray(l.c) ? l.c : [l.c.r, l.c.g, l.c.b];
        const i = l.i ?? 1;
        aCoul.setXYZW(m, r * i, g * i, b * i, l.phase ?? 0);
        if (l.n) {
          aFen.setXYZW(m, l.n[0], l.n[1], l.n[2], l.hl);
          aFen2.setXYZW(m, l.hh, l.nx ?? 1, l.ny ?? 2, l.recul ?? 1.5);
        } else if (l.cone) {
          aFen.setXYZW(m, l.cone[0], l.cone[1], l.cone[2], -1);
          aFen2.setXYZW(m, Math.cos(l.ouverture[0]), Math.cos(l.ouverture[1]), l.portee ?? 1, bouge(l) ? 1 : 0);
        } else {
          aFen.setXYZW(m, 0, 0, 0, 0);
          aFen2.setXYZW(m, 0, 0, 0, bouge(l) ? 1 : 0);
        }
      }
      lampesAvant.cles = ici;
      lampesAvant.pos = lampes.slice(0, n).map((l) => [l.x, l.y, l.z]);
      lots.forEach((L, j) => {
        L.aPos.needsUpdate = L.aCoul.needsUpdate = L.aFen.needsUpdate = L.aFen2.needsUpdate = true;
        L.geo.instanceCount = L.geoH.instanceCount = nb[j];
        volumes[j].visible = volumesH[j].visible = nb[j] > 0;
      });
      nLampes = n;
    },
    /* e : { temps, jour, nuit, nuages, dehors, soleilDir, soleilC, soleilL, ambCiel, ambSol, rebond, brume, brumeC, loin, lampes, bloom, dirOmbre, centre } */
    rendre(scene, camera, e, cible) {
      const info = renderer.info;
      camerasDuRendu.add(camera.layers);
      info.autoReset = false;
      info.reset();
      renderer.autoClear = false;
      // Les dessins repeints depuis l'image d'avant (le perso, les passants) rejoignent leur texture : ils servent dès le passage des matières.
      envoyerToiles(renderer);
      image += 1;
      commun.uImage.value = communApres.uImage.value = image;
      // La durée de l'image, en 60es de seconde (de 1 à 4) : ce qui bouge s'oublie au même rythme par seconde à toute cadence (TAA_FS, doser).
      const tRendu = performance.now();
      uTaa.uCadence.value = tRenduPrec ? Math.min(4, Math.max(1, (tRendu - tRenduPrec) * 0.06)) : 1;
      tRenduPrec = tRendu;
      const s = style;
      // Les grands effets, tels que les curseurs les règlent (REGLAGES_RENDU) : à 1, exactement ceux du style.
      const RR = REGLAGES_RENDU;
      if (RR.definition.v !== defFaite) obj.redim(demande[0], demande[1]);
      const ao = s.ao * RR.ao.v, gi = s.gi * RR.gi.v, reflet = s.reflet * RR.reflet.v, vol = s.vol * RR.vol.v, bloom = s.bloom * RR.bloom.v;
      const G = obj.GLOB_STYLE;
      G.uDetail.value = s.detail;
      G.uRelief.value = s.relief;
      G.uPatine.value = s.patine;
      const dehors = !!e.dehors;
      // Une scène avec une couleur de fond se ferait effacer à chaque passage : le fond passe par la lumière, et seulement là où il n'y a rien.
      const fondScene = scene.background;
      // Les positions dans le monde, une fois pour toute l'image : three les recalculerait à chaque passage de la scène (le ciel, les matières, ce qui est transparent).
      scene.updateMatrixWorld();
      const majAuto = scene.matrixWorldAutoUpdate;
      scene.matrixWorldAutoUpdate = false;
      scene.background = null;
      if (fondScene && fondScene.isColor) uLum.uFond.value.copy(fondScene); else uLum.uFond.value.setRGB(0, 0, 0);

      // Les ombres d'abord : elles n'ont besoin d'aucun décalage.
      if (dehors) {
        if (!ombres.gestion) ombres.gestion = creerOmbres(renderer, scene, q);
        centre.set(e.centre?.x ?? 0, e.centre?.y ?? 0, e.centre?.z ?? 0);
        ombres.gestion.preparer(e.dirOmbre || e.soleilDir, centre.x, centre.y, centre.z);
      } else uLum.uCOk.value = 0;

      // Le décalage de l'image : un rien, jamais le même.
      const fige = s.mode === 4;
      const dj = fige ? [0, 0] : DECALAGES[image % DECALAGES.length];
      camera.updateMatrixWorld();
      if (!camera.view || !camera.view.enabled) camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight);
      const v = camera.view;
      const bx = v.offsetX, by = v.offsetY;
      pvSans.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uTaa.uInvSans.value.copy(pvSans).invert();
      uTaa.uCamT.value.setFromMatrixPosition(camera.matrixWorld);
      jx = (dj[0] * v.fullWidth) / W;
      jy = (dj[1] * v.fullHeight) / H;
      uTaaA.uJit.value.set(dj[0] / W, -dj[1] / H);
      v.offsetX = bx + jx;
      v.offsetY = by + jy;
      camera.updateProjectionMatrix();

      pvJ.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      commun.uInvPV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      communApres.uInvPV.value.copy(commun.uInvPV.value);
      commun.uNear.value = communApres.uNear.value = camera.near;
      commun.uFar.value = communApres.uFar.value = camera.far;

      // Le ciel.
      if (dehors) {
        camera.layers.set(2);
        renderer.setRenderTarget(rtCiel);
        renderer.render(sceneDeLaCouche(scene, 2), camera);
      }

      // Les matières.
      camera.layers.set(0);
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(rtG);
      renderer.clear();
      for (const h of AVANT_MATIERES) h.avant(scene, pvSans, 4 / Math.min(W, H), camera);
      try { renderer.render(scene, camera); } finally { for (const h of AVANT_MATIERES) h.apres(); }
      mCopie.uniforms.tSrc.value = profondeur;
      passe(mCopie, rtProf);
      if (dehors) {
        ombres.gestion.finir();
        const C = ombres.gestion.cartes;
        uLum.tO0.value = C[0].l.shadow.map.texture;
        uLum.tO1.value = C[1].l.shadow.map.texture;
        uLum.tO2.value = C[2].l.shadow.map.texture;
        uLum.tO3.value = C[3].l.shadow.map.texture;
        uLum.uOM0.value.copy(C[0].matrice);
        uLum.uOM1.value.copy(C[1].matrice);
        uLum.uOM2.value.copy(C[2].matrice);
        uLum.uOM3.value.copy(C[3].matrice);
        uLum.uODemi.value.set(C[0].demi, C[1].demi, C[2].demi, C[3].demi);
        uLum.uOProf.value.set(C[0].portee * 2 - 1, C[1].portee * 2 - 1, C[2].portee * 2 - 1, C[3].portee * 2 - 1);
        uLum.uOTexel.value.set(1 / C[0].taille, 1 / C[1].taille, 1 / C[2].taille, 1 / C[3].taille);
        const K = ombres.gestion.couvert;
        if (K.ok) {
          uLum.tCouv.value = K.l.shadow.map.texture;
          uLum.uCM.value.copy(K.matrice);
          uLum.uCOk.value = 1;
        }
      }

      // Les recoins.
      if (mAO && ao > 0.01) {
        mAO.uniforms.uProj.value.copy(camera.projectionMatrix);
        mAO.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        passe(mAO, rtAO);
        passe(mAOFlou, rtAO2);
        uLum.uAoOk.value = 1;
      } else uLum.uAoOk.value = 0;

      // La lumière.
      uLum.uCam.value.copy(camera.position);
      uLum.uSoleilDir.value.copy(e.soleilDirVrai || e.soleilDir);
      uLum.uSoleilL.value.copy(e.soleilL);
      uLum.uAmbCiel.value.copy(e.ambCiel);
      uLum.uAmbSol.value.copy(e.ambSol);
      uLum.uRebond.value.copy(e.rebond);
      uLum.uDehors.value = dehors ? 1 : 0;
      uLum.uNuages.value = e.nuages;
      uLum.uTemps.value = e.temps;
      uLum.uJour.value = e.jour;
      uLum.uNuit.value = e.nuit;
      uLum.uNuagesCouv.value = e.nuagesCouv ?? 0.46;
      if (e.derive) uLum.uDerive.value.copy(e.derive);
      else uLum.uDerive.value.set(-(e.temps ?? 0), 0);
      uLum.uMouille.value = dehors ? e.mouille ?? 0 : 0;
      uLum.uCel.value = s.cel;
      uLum.uSeuil.value = s.seuil;
      uLum.uDoux.value = s.doux;
      uLum.uAplat.value = s.aplat;
      uLum.uChaud.value = s.chaud;
      uLum.uBrille.value = s.brille;
      uLum.uAoF.value = ao;
      uLum.uCouvertF.value = s.couvert;
      uLum.uRebondF.value = s.rebond;
      uLum.uSoleilF.value = s.soleil;
      uLum.uCielF.value = s.ciel;
      uLum.uTan.value = s.tan;
      passe(mLum, rtLum);
      if (nLampes > 0 && (e.lampes > 0.01 || (e.tunnel ?? 0) > 0.01)) {
        uL.uCel.value = dehors ? s.cel : s.cel * 0.45;
        uL.uCam.value.copy(camera.position);
        uL.uPV.value.copy(pvJ);
        if (uL.uPas.value >= 1) {
          // Les ombres des lampes se moyennent dans le temps (voir OMBRE_L_FS).
          uL.uDirect.value = 0;
          renderer.setRenderTarget(rtLampes);
          renderer.setClearColor(0x000000, 0);
          renderer.clear(true, false, false);
          renderer.render(sceneL, camera);
          const [oa, ob] = rtOmbreL;
          mOmbreL.uniforms.tHist.value = oa.texture;
          mOmbreL.uniforms.uDebut.value = debut || !ombreLSuite ? 1 : 0;
          passe(mOmbreL, ob);
          rtOmbreL = [ob, oa];
          mLampesPlus.uniforms.tOmbreL.value = ob.texture;
          passe(mLampesPlus, rtLum);
          ombreLSuite = true;
        } else {
          uL.uDirect.value = 1;
          renderer.setRenderTarget(rtLum);
          renderer.render(sceneL, camera);
          ombreLSuite = false;
        }
      } else ombreLSuite = false;
      pvJPrec.copy(pvJ);

      // La lumière renvoyée : les murs se teintent du sol qu'ils regardent, le dessous des auvents s'allume, les lampes débordent sur ce qu'elles touchent.
      if (mGI && gi > 0.01) {
        const [ga, gb] = rtGI;
        uGI.uPV.value.copy(pvJ);
        uGI.tHist.value = ga.texture;
        uGI.uDebut.value = debut ? 1 : 0;
        passe(mGI, gb);
        rtGI[0] = gb;
        rtGI[1] = ga;
        mGIPlus.uniforms.tGI.value = gb.texture;
        mGIPlus.uniforms.uForce.value = gi * (dehors ? 0.72 : 0.72) * (1 - s.cel * 0.18);
        passe(mGIPlus, rtLum);
      }
      // Les reflets.
      if (mSSR && reflet > 0.01) {
        mSSR.uniforms.uPV.value.copy(pvJ);
        mSSR.uniforms.uCam.value.copy(camera.position);
        mSSR.uniforms.uDehors.value = dehors ? 1 : 0;
        passe(mSSR, rtSSR);
        mSSRPlus.uniforms.uCam.value.copy(camera.position);
        mSSRPlus.uniforms.uForce.value = reflet * 1.7;
        passe(mSSRPlus, rtLum);
      }

      // L'encre.
      uComp.uCam.value.copy(camera.position);
      uComp.uEncre.value = s.encre * RR.encre.v;
      uComp.uLames.value = s.lames;
      uComp.uLargeur.value = s.largeur * RR.largeur.v;
      uComp.uContour.value = s.contour * RR.contour.v;
      uComp.uPlis.value = s.plis;
      uComp.uIdTrait.value = s.idTrait;
      uComp.uTeinte.value = s.teinte;
      uComp.uCreux.value = s.creux;
      uComp.uHach.value = s.hach;
      uComp.uMode.value = s.mode;
      uComp.uNuit.value = e.nuit;
      uComp.uEncreC.value.set(s.couleurEncre);
      uComp.uTanFov.value = Math.tan((camera.fov * Math.PI) / 360);
      passe(mComp, rtComp);

      // Ce qui est transparent : les persos, la poussière, les lueurs.
      camera.layers.set(1);
      renderer.setRenderTarget(rtComp);
      renderer.render(sceneDeLaCouche(scene, 1), camera);
      camera.layers.set(0);

      // Ce qui bouge de soi-même (MOBILES) : ses vitesses, maintenant que la profondeur a les persos. Ceux de cette scène, visibles.
      const mobiles = facadeMobiles.children;
      mobiles.length = 0;
      for (const [o, info] of MOBILES) {
        if (!o.parent) { if ((info.absent += 1) > 600) MOBILES.delete(o); continue; }
        info.absent = 0;
        let p = o;
        while (p && p !== scene && p.visible) p = p.parent;
        if (p === scene) mobiles.push(o);
      }
      uTaa.uMobiles.value = mobiles.length && !fige ? 1 : 0;
      if (uTaa.uMobiles.value) {
        uVit.uPVSans.value.copy(pvSans);
        renderer.setRenderTarget(rtVit);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        // Leurs enfants aussi, quelle que soit leur couche (le perso est dans la 1, sa silhouette aussi).
        camera.layers.enableAll();
        try { renderer.render(facadeMobiles, camera); } finally { camera.layers.set(0); }
      }

      // L'air.
      uAir.uVolOk.value = 0;
      if (mVol && vol > 0.01 && dehors) {
        const C = ombres.gestion.cartes;
        mVol.uniforms.tO1.value = C[1].l.shadow.map.texture;
        mVol.uniforms.tO2.value = C[2].l.shadow.map.texture;
        mVol.uniforms.uCam.value.copy(camera.position);
        mVol.uniforms.uSoleilC.value.copy(e.soleilL).multiplyScalar(s.soleil);
        mVol.uniforms.uAirC.value.copy(e.airVol ?? e.ambCiel);
        // Plus d'air quand le soleil est bas, c'est là qu'on voit les rayons.
        mVol.uniforms.uDens.value = vol * (e.densAir ?? 0.008);
        if (e.ventAir) uVentAir.value.copy(e.ventAir);
        else uVentAir.value.set(-(e.temps ?? 0), 0);
        passe(mVol, rtVol);
        uAir.uVolOk.value = 1;
      }
      uAir.uHalosOk.value = 0;
      if (nLampes > 0 && (e.lampes > 0.01 || (e.tunnel ?? 0) > 0.01) && vol > 0.01 && q.vol) {
        renderer.setRenderTarget(rtHalos);
        renderer.setClearColor(0x000000, 1);
        renderer.clear(true, false, false);
        uH.uCam.value.copy(camera.position);
        uH.uHalo.value = 0.0035 * vol * (dehors ? 1 : 0.5);
        renderer.render(sceneH, camera);
        uAir.uHalosOk.value = 1;
      }
      uAir.uCam.value.copy(camera.position);
      uAir.uBrume.value.copy(e.brume);
      uAir.uBrumeC.value.copy(e.brumeC);
      uAir.uLoin.value = e.loin;
      uAir.uBrumeF.value = s.brume * RR.brume.v;
      uAir.uDebutBrume.value = e.debutBrume ?? 60;
      // Le lointain qui bleuit (ciel.js) ; dedans, il n'y en a pas.
      if (e.brumeL) { uAir.uBrumeL.value.copy(e.brumeL); uAir.uLointain.value.copy(e.lointain); } else uAir.uLointain.value.w = 0;
      passe(mAir, rtAir);

      // L'image se reconstruit.
      let img;
      if (fige) img = rtAir;
      else {
        const [hA, hB] = rtHist;
        uTaa.tHist.value = hA.texture;
        uTaa.uDebut.value = debut ? 1 : 0;
        uTaa.uMelange.value = RR.taa.v;
        passe(agrandi ? mTaaA : mTaa, hB);
        rtHist = [hB, hA];
        img = hB;
      }
      uTaa.uPVPrec.value.copy(pvSans);
      uTaa.uCamPrecT.value.copy(uTaa.uCamT.value);
      debut = false;

      // La mise au point. Après quelques verres (e.trouble, envies.js), elle se fait mal : tout ce qui n'est pas à la distance du perso se trouble.
      uF.uDofOk.value = 0;
      const trouble = e.trouble || 0;
      if (s.ouverture > 0.001 || s.tilt > 0.001 || trouble > 0.001) {
        mDof.uniforms.tImg.value = img.texture;
        mDof.uniforms.uOuverture.value = (s.ouverture + trouble) * 1.5;
        mDof.uniforms.uTilt.value = s.tilt;
        mDof.uniforms.uFocus.value = e.focus ?? 15;
        mDof.uniforms.uBande.value = e.bandeNette ?? 0.3;
        mDof.uniforms.uRayonMax.value = Math.max(4, (H / 2) * (s.tilt > 0.001 ? 0.012 : 0.016));
        passe(mDof, rtDof);
        uF.uDofOk.value = 1;
      }

      // Le halo.
      uF.tBloom.value = NOIR;
      uF.uFlare.value = 0;
      if (bloom > 0.001 || s.flare > 0.001) {
        mSeuil.uniforms.tCouleur.value = img.texture;
        passe(mSeuil, rtBas[0]);
        for (let i = 1; i < niveaux; i += 1) {
          mDescend.uniforms.tSrc.value = rtBas[i - 1].texture;
          mDescend.uniforms.uPx.value.set(1 / rtBas[i - 1].width, 1 / rtBas[i - 1].height);
          passe(mDescend, rtBas[i]);
        }
        let dernier = rtBas[niveaux - 1];
        for (let i = niveaux - 2; i >= 0; i -= 1) {
          mRemonte.uniforms.tSrc.value = dernier.texture;
          mRemonte.uniforms.tBase.value = rtBas[i].texture;
          mRemonte.uniforms.uPx.value.set(1 / dernier.width, 1 / dernier.height);
          mRemonte.uniforms.uFort.value = 1;
          passe(mRemonte, rtHaut[i]);
          dernier = rtHaut[i];
        }
        uF.tBloom.value = dernier.texture;
        if (s.flare > 0.001) {
          mFlare.uniforms.tSrc.value = rtBas[2].texture;
          mFlare.uniforms.uPx.value.set(1 / rtBas[2].width, 1 / rtBas[2].height);
          passe(mFlare, rtFlare);
          uF.uFlare.value = s.flare;
        }
      }

      uF.tImg.value = img.texture;
      uF.uBloom.value = bloom * (e.bloom ?? 0.5);
      uF.uExpo.value = s.expo * RR.expo.v * (e.expoAuto ?? 1);
      uF.uFilm.value = s.film;
      uF.uSat.value = s.sat * RR.sat.v;
      uF.uContraste.value = s.contraste * RR.contraste.v;
      uF.uVignette.value = s.vignette + RR.vignette.v + (e.trouble || 0) * 0.3;
      uF.uGrain.value = s.grain;
      uF.uNettete.value = s.nettete * RR.nettete.v + netteteEnPlus;
      uF.uCadre.value = s.cadre;
      // L'air qui tremble : celui du style, et celui d'un jour de chaleur (pas sur le pixel art, qui n'a pas de demi-mesure).
      uF.uChaleur.value = dehors ? s.chaleur + (s.mode === 4 ? 0 : e.chaleurAir ?? 0) : 0;
      // L'averse.
      uF.uPluie.value = dehors ? e.pluie ?? 0 : 0;
      if (uF.uPluie.value > 0.001) {
        camera.getWorldDirection(regardPluie);
        const l = Math.atan2(regardPluie.x, -regardPluie.z);
        if (lacetPluiePrec !== null) lacetPluie += Math.atan2(Math.sin(l - lacetPluiePrec), Math.cos(l - lacetPluiePrec));
        lacetPluiePrec = l;
        uF.uPluieLacet.value = lacetPluie / (2 * Math.tan((camera.fov * Math.PI) / 360));
        // Elle penche avec le vent (meteo.js) : du côté où il va, vu de la caméra, d'autant plus qu'il souffle.
        const lx = Math.hypot(regardPluie.x, regardPluie.z) || 1;
        uF.uPluiePente.value = (((e.ventX ?? 1) * -regardPluie.z + (e.ventZ ?? 0) * regardPluie.x) / lx) * (0.06 + 0.3 * (e.vent ?? 0.35));
        uF.uPluieC.value.copy(e.brume).multiplyScalar(1.15);
      }
      uF.uPapier.value = s.papier;
      uF.uMode.value = s.mode;
      uF.uOmbresC.value.set(...s.ombresC);
      uF.uClairsC.value.set(...s.clairsC);
      uF.uAspectEcran.value = W / H;
      passe(mFinal, cible || null);
      renderer.setRenderTarget(null);

      // On rend la caméra telle qu'on l'a trouvée.
      v.offsetX = bx;
      v.offsetY = by;
      camera.updateProjectionMatrix();
      renderer.autoClear = true;
      scene.background = fondScene;
      scene.matrixWorldAutoUpdate = majAuto;
    },
    oublierOmbres() { ombres.gestion?.oublier(); debut = true; },
    // L'encre du train fantôme : sa force (0 : la couleur), le centre du lavis qui la lave (uv), son rayon (hauteurs d'écran), et si ce que
    // la lumière dore garde sa couleur (les lanternes du tunnel, à l'aller ; pas au retour).
    lavis(k, cx = 0.5, cy = 0.5, r = 0, or = 1) { uF.uLavis.value = k; uF.uLavisC.value.set(cx, cy); uF.uLavisR.value = r; uF.uLavisOr.value = or; },
    get ombres() { return ombres.gestion; },
    get profondeurDecor() { return rtProf.texture; },
    get tailleImage() { return [W, H]; },
  };
  return obj;
}
