/* Armadillo en 3D — l'heure qu'il est : le ciel peint, le soleil, la lune, les étoiles, les nuages, et ce que ça donne sur le monde.
   Les couleurs du ciel sont celles du Kafmonde en 2D (sky.js), un peu assagies pour le désert. Tout se règle sur la hauteur du soleil plutôt que sur l'heure.
   Comme dans le jeu en 2D : les lampes s'allument au crépuscule, les fenêtres s'éteignent vers 1 h, quand les gens dorment. */
import * as THREE from "./vendor/three.module.min.js";
import { BRUIT } from "./rendu.js";
import { creerMeteo, VENT } from "./meteo.js";
import { precalcule } from "./precalculs.js";

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lu = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;

/* Le paysage lointain : la perspective aérienne (rendu.js, l'air) et la neige des sommets du fond (terrain.js). Lu à chaque image : un curseur
   peut le changer en direct. Le défaut : l'air bleuit à partir d'un kilomètre, tout à fait vers cinq ; au fond, les montagnes gardent un quart
   de leur couleur, assez pour qu'on lise leur silhouette sur le ciel (dans les vues de RDR, elles sont un aplat gris-bleu, jamais effacées). */
export const REGLAGES_HORIZON = {
  debut: { nom: "Lointain : l'air bleuit à partir de (m)", v: 1000, min: 200, max: 4000, pas: 50 },
  fin: { nom: "Lointain : tout à fait bleu à (m)", v: 5200, min: 1500, max: 8000, pas: 100 },
  plafond: { nom: "Lointain : part de l'air au plus loin", v: 0.74, min: 0.3, max: 1, pas: 0.01 },
  bleu: { nom: "Lointain : force du bleuissement", v: 1, min: 0, max: 1, pas: 0.05 },
  teinte: { nom: "Lointain : du bleu du ciel (0) au ton de l'horizon (1)", v: 0.42, min: 0, max: 1, pas: 0.02 },
  sombre: { nom: "Lointain : clarté des montagnes du fond, le jour", v: 0.9, min: 0.5, max: 1.2, pas: 0.01 },
  sombreNuit: { nom: "Lointain : clarté des montagnes du fond, la nuit", v: 0.55, min: 0.2, max: 1, pas: 0.01 },
  gris: { nom: "Lointain : part de gris dans le bleu", v: 0.3, min: 0, max: 1, pas: 0.02 },
  neige: { nom: "Neige des sommets : altitude (m)", v: 700, min: 300, max: 1500, pas: 10 },
  neigeForce: { nom: "Neige des sommets : force", v: 0.85, min: 0, max: 1, pas: 0.05 },
};

const pal = (...c) => c.map((h) => new THREE.Color(h));
const NUIT = pal("#040a26", "#0a1a4a", "#14286a", "#24407e");
const CREPUSCULE = pal("#1a2360", "#4d4290", "#c0608a", "#ff8f60");
const DOREE = pal("#3d66bd", "#8ba2dd", "#f7b58e", "#ffd49a");
const JOUR = pal("#2f7fdc", "#6db6ec", "#bfe0ee", "#f6e4c0");

export function heureDeParis() {
  const texte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [h, m] = texte.split(":").map(Number);
  return h + m / 60;
}

/* [hauteur du soleil (sinus), sa couleur, sa force, ciel ambiant, sol ambiant, force ambiante, teinte des persos] */
const LUMIERES = [
  [-0.3, "#9ab8f0", 1.55, "#4a64b8", "#252c58", 1.75, 0.56],
  [-0.06, "#8a90d8", 0.95, "#6a60a8", "#3a3048", 1.35, 0.62],
  [0.03, "#ff8250", 1.5, "#d09aa8", "#7a5450", 1.1, 0.8],
  [0.14, "#ffa862", 2.5, "#f2c8a4", "#a8785a", 1.3, 0.94],
  [0.38, "#ffe2b4", 2.75, "#ffeed6", "#c4966a", 1.42, 1],
  [1, "#fff0d6", 2.85, "#fff4e2", "#c99c70", 1.48, 1],
];

/* Le bruit en trois dimensions d'où sortent les nuages : des boules (bruit de Worley) sculptées dans du bruit doux, à trois échelles. Calculé une fois, au chargement
   (dans le Kafmonde, à part, pendant le trajet : precalculs.js, atelier-pays.js). */
export function donneesDesNuages(n = 64) {
  const data = new Uint8Array(n * n * n * 4);
  let g = 41731;
  const rd = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const grille = (c) => {
    const p = new Float32Array(c * c * c * 3);
    for (let i = 0; i < p.length; i += 1) p[i] = rd();
    return { c, p };
  };
  const worley = ({ c, p }, x, y, z) => {
    const fx = x * c, fy = y * c, fz = z * c;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    let m = 9;
    for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let d = -1; d <= 1; d += 1) {
      const qx = (ix + a + c) % c, qy = (iy + b + c) % c, qz = (iz + d + c) % c;
      const k = (qx + qy * c + qz * c * c) * 3;
      const dx = ix + a + p[k] - fx, dy = iy + b + p[k + 1] - fy, dz = iz + d + p[k + 2] - fz;
      const e = dx * dx + dy * dy + dz * dz;
      if (e < m) m = e;
    }
    return 1 - Math.min(1, Math.sqrt(m));
  };
  const valeur = (c) => {
    const v = new Float32Array(c * c * c);
    for (let i = 0; i < v.length; i += 1) v[i] = rd();
    return (x, y, z) => {
      const fx = x * c, fy = y * c, fz = z * c;
      const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
      const tx = fx - ix, ty = fy - iy, tz = fz - iz;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), sz = tz * tz * (3 - 2 * tz);
      const V = (a, b, d) => v[((ix + a) % c) + ((iy + b) % c) * c + ((iz + d) % c) * c * c];
      const l = (a, b, t) => a + (b - a) * t;
      return l(l(l(V(0, 0, 0), V(1, 0, 0), sx), l(V(0, 1, 0), V(1, 1, 0), sx), sy), l(l(V(0, 0, 1), V(1, 0, 1), sx), l(V(0, 1, 1), V(1, 1, 1), sx), sy), sz);
    };
  };
  const w1 = grille(5), w2 = grille(10), w3 = grille(20), w4 = grille(14), w5 = grille(28);
  const v1 = valeur(4), v2 = valeur(8), v3 = valeur(16);
  let i = 0;
  for (let z = 0; z < n; z += 1) for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const u = x / n, w = y / n, s = z / n;
    const doux = v1(u, w, s) * 0.56 + v2(u, w, s) * 0.3 + v3(u, w, s) * 0.14;
    const boules = worley(w1, u, w, s) * 0.62 + worley(w2, u, w, s) * 0.27 + worley(w3, u, w, s) * 0.11;
    // Le doux sculpté par les boules : les choux-fleurs d'un cumulus.
    const pw = Math.max(0, Math.min(1, (doux - (1 - boules)) / Math.max(boules, 0.001) * 0.7 + boules * 0.42));
    const fin = worley(w4, u, w, s) * 0.68 + worley(w5, u, w, s) * 0.32;
    data[i] = pw * 255;
    data[i + 1] = fin * 255;
    data[i + 2] = doux * 255;
    data[i + 3] = 255;
    i += 4;
  }
  return data;
}
function bruit3D(n = 64) {
  const pris = precalcule("nuages");
  const data = pris instanceof Uint8Array && pris.length === n * n * n * 4 ? pris : donneesDesNuages(n);
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const CIEL_VS = "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }";
const CIEL_FS = /* glsl */`
  uniform vec3 c0, c1, c2, c3, soleilDir, luneDir, soleilC, nuageClair, nuageOmbre, nuageMoyen;
  uniform sampler2D tBruit;
  uniform highp sampler3D tN3;
  uniform float temps, nuit, jour, hauteurSoleil, uAplat, uCouv, uImage, uSatCiel, uForceL;
  // La météo (meteo.js) : les voiles d'altitude, le ciel laiteux, la nappe grise, la poussière, l'orage, l'éclair, la pluie ; uDerive, le chemin fait par les nuages (x, z : ils vont où va le vent).
  uniform float uCirrus, uVoile, uGris, uPous, uOrage, uEclair, uPluie, uHorizonF;
  uniform vec2 uDerive;
  uniform vec3 uPousC, uBrumeH;
  uniform vec2 uOrageP, uEclairP;
  varying vec3 vDir;
  // La cellule d'orage, vue d'ici : 1 en son cœur, 0 à huit kilomètres et demi.
  float cellule(vec2 q) { return uOrage < 0.001 ? 0.0 : uOrage * smoothstep(6200.0, 1800.0, length(q - uOrageP)); }
  // Ce que les nuages qu'on voit doivent à l'orage (pour l'à-plat, qui ne garde que trois tons).
  float gOrage = 0.0, gEclair = 0.0;
  // L'éclair s'allume en un point de la cellule, et la lueur s'étend à deux ou trois kilomètres autour, dans le nuage.
  float lueur(vec2 q) { return uEclair < 0.001 ? 0.0 : uEclair * (0.2 + 0.8 * smoothstep(3400.0, 300.0, length(q - uEclairP))); }
  const float H0 = 1500.0, H1 = 3500.0;
  float bruit(vec2 p) { return texture2D(tBruit, p).r; }
  float fbm(vec2 p) { return bruit(p) * 0.52 + bruit(p * 2.13 + 0.17) * 0.28 + texture2D(tBruit, p * 4.31 + 0.41).g * 0.13 + texture2D(tBruit, p * 8.7 + 0.67).b * 0.07; }
  float etoile(vec3 d) {
    vec3 p = d * 190.0;
    vec3 i = floor(p), f = fract(p) - 0.5;
    float h = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float s = fract(h * 91.7);
    if (h < 0.982) return 0.0;
    float sc = sin(temps * (1.0 + s * 3.0) + s * 40.0) * 0.25 + 0.75;
    return smoothstep(0.32, 0.0, length(f)) * (0.35 + s * 0.65) * sc;
  }
  #if NB_N > 0
  // Où il y a des nuages, à grande échelle.
  float couverture(vec2 q, vec2 vent) {
    vec2 w = q / 30000.0 + vent;
    return texture2D(tBruit, w).r * 0.62 + texture2D(tBruit, w * 2.9 + 0.31).g * 0.38;
  }
  float densite(vec3 p, vec2 vent, bool fin) {
    float h = (p.y - H0) / (H1 - H0);
    if (h < 0.0 || h > 1.0) return 0.0;
    float wc = smoothstep(1.0 - uCouv, 1.0 - uCouv + 0.2, couverture(p.xz, vent));
    // L'orage : une tour de nuages serrés, plus haute que les autres.
    wc = max(wc, cellule(p.xz) * 0.96);
    if (wc < 0.002) return 0.0;
    // Une base plate, un sommet en dôme, d'autant plus haut que le nuage est dense.
    float sommet = mix(0.28, 1.0, wc);
    float prof = smoothstep(0.0, 0.07, h) * smoothstep(sommet, sommet * 0.45, h);
    vec3 q = vec3(p.x, p.y * 1.5, p.z) / 5400.0 + vec3(vent.x * 2.0, 0.0, vent.y * 2.0);
    float base = texture(tN3, q).r;
    float seuil = 1.0 - wc * prof;
    float d = clamp((base - seuil) / max(1.0 - seuil, 0.05), 0.0, 1.0);
    if (d <= 0.0 || !fin) return d * 1.1;
    float e = texture(tN3, q * 5.1 + 0.3).g;
    d = clamp((d - e * 0.32 * (1.0 - h * 0.4)) / 0.68, 0.0, 1.0);
    return d;
  }
  // Les nuages, en volume : on avance dans la couche, et à chaque pas on regarde ce qui reste de soleil.
  vec4 nuages(vec3 d, vec3 L, float cosL, vec3 solC, vec3 horizon) {
    float y = d.y;
    if (y < 0.012) return vec4(0.0);
    float t0 = H0 / y, t1 = min(H1 / y, 52000.0);
    if (t0 > 52000.0) return vec4(0.0);
    float pas = (t1 - t0) / NB_R;
    float bruitPas = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(uImage, 64.0), vec2(0.06711056, 0.00583715))));
    float t = t0 + pas * bruitPas;
    vec3 acc = vec3(0.0);
    float T = 1.0, prem = -1.0, accO = 0.0, accE = 0.0;
    vec2 vent = -uDerive * 0.00034;
    float g1 = 0.55, g2 = -0.2;
    float hg1 = (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * cosL, 1.5), hg2 = (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * cosL, 1.5);
    float phase = (hg1 * 0.7 + hg2 * 0.3) * 0.5;
    float sigma = 0.0024;
    for (float i = 0.0; i < NB_R; i += 1.0) {
      vec3 p = d * t;
      float r = densite(p, vent, true);
      if (r > 0.004) {
        if (prem < 0.0) prem = t;
        // Vers le soleil.
        float som = 0.0;
        float lp = 95.0;
        vec3 q = p;
        for (float k = 0.0; k < 5.0; k += 1.0) {
          q += L * lp;
          som += densite(q, vent, false) * lp;
          lp *= 1.45;
        }
        float tl = exp(-som * sigma * 0.5);
        float poudre = 1.0 - exp(-r * pas * sigma * 3.0 - som * sigma * 0.15);
        float h = (p.y - H0) / (H1 - H0);
        vec3 amb = mix(nuageOmbre, nuageMoyen, smoothstep(0.0, 0.7, h));
        vec3 col = amb + solC * tl * mix(0.9, poudre * 1.5, 0.6) * phase * 1.5;
        // Sous l'orage, le nuage est lourd, son pied presque noir ; l'éclair l'allume de l'intérieur.
        // Sous l'averse, tout ce qu'on voit du ciel est de la même eau.
        float ce = max(cellule(p.xz), uPluie * 0.8);
        col *= 1.0 - ce * mix(0.62, 0.3, h);
        float le = lueur(p.xz) * ce;
        col += vec3(0.62, 0.66, 0.9) * le * (1.5 - h);
        float ds = r * pas * sigma;
        float pasT = exp(-ds);
        acc += T * (1.0 - pasT) * col;
        accO += T * (1.0 - pasT) * ce;
        accE += T * (1.0 - pasT) * le;
        T *= pasT;
        if (T < 0.02) break;
      }
      t += pas;
    }
    if (prem < 0.0) return vec4(0.0);
    // De loin, le nuage se fond dans l'air.
    float loin = smoothstep(14000.0, 50000.0, prem);
    vec3 c = acc / max(1.0 - T, 0.001);
    gOrage = accO / max(1.0 - T, 0.001) * (1.0 - loin * 0.5);
    gEclair = accE / max(1.0 - T, 0.001);
    c = mix(c, horizon, loin * 0.75);
    return vec4(c, (1.0 - T) * (1.0 - loin * loin));
  }
  #endif
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    // Le ciel en quatre tons : le zénith, le haut, le bas, l'horizon.
    float t = pow(clamp(y, 0.0, 1.0), 0.62);
    vec3 c = t < 0.2 ? mix(c3, c2, t / 0.2) : t < 0.52 ? mix(c2, c1, (t - 0.2) / 0.32) : mix(c1, c0, (t - 0.52) / 0.48);
    if (y < 0.0) c = mix(c3, c3 * 0.78, clamp(-y * 8.0, 0.0, 1.0));
    // La chaleur : le bleu pâlit, laiteux, et l'horizon blanchit.
    if (uVoile > 0.001) {
      vec3 pale = mix(c3, vec3(dot(c3, vec3(0.3, 0.59, 0.11))), 0.3) * 1.05;
      c = mix(c, pale, uVoile * mix(0.8, 0.32, clamp(y * 1.6, 0.0, 1.0)));
    }
    // La poussière : un ocre qui monte de l'horizon, et teinte un peu tout le ciel.
    if (uPous > 0.001) c = mix(c, uPousC, uPous * (0.16 + 0.78 * (1.0 - smoothstep(-0.04, 0.5, y))));
    // Le ciel couvert : une nappe grise, un peu plus claire à l'horizon.
    if (uGris > 0.001) {
      float g = dot(c, vec3(0.3, 0.59, 0.11));
      vec3 nappe = vec3(g) * vec3(0.88, 0.93, 1.03) * mix(0.56, 0.74, 1.0 - clamp(y * 1.4, 0.0, 1.0));
      c = mix(c, nappe, uGris * 0.86);
    }
    vec3 horizon = c3;
    if (uPous > 0.001) horizon = mix(horizon, uPousC, uPous * 0.8);
    if (uGris > 0.001) horizon = mix(horizon, vec3(dot(horizon, vec3(0.3, 0.59, 0.11))), uGris * 0.7);
    // Quand l'air est chargé, le ras de l'horizon prend la couleur de la brume du rendu : les lointains s'y fondent au lieu de s'en détacher.
    if (uHorizonF > 0.001) {
      float k = uHorizonF * (1.0 - smoothstep(-0.02, 0.24, y));
      c = mix(c, uBrumeH, k);
      horizon = mix(horizon, uBrumeH, uHorizonF);
    }
    float versSoleil = max(dot(d, soleilDir), 0.0);
    // Ce qui passe encore du soleil à travers la nappe ou la poussière : un disque pâle, une lueur plus large.
    float perce = (1.0 - uGris * 0.82) * (1.0 - uPous * 0.45);
    // La lueur autour du soleil ; le ciel se réchauffe de son côté, surtout quand il est bas.
    c += soleilC * (pow(versSoleil, mix(7.0, 3.0, max(uGris, uPous * 0.6))) * mix(0.09, 0.34, 1.0 - clamp(hauteurSoleil * 1.6, 0.0, 1.0)) + pow(versSoleil, 90.0) * 0.5 * perce) * jour * mix(1.0, 0.45, uAplat) * mix(1.0, 0.6, uGris);
    // Les étoiles et la voie lactée.
    // Sous la nappe ou dans la poussière, les étoiles s'éteignent.
    float clair = (1.0 - uGris * 0.92) * (1.0 - uPous * 0.75);
    if (nuit > 0.02 && y > 0.0 && clair > 0.02) {
      vec3 axe = normalize(vec3(0.5, 0.35, 0.8));
      float n = bruit(d.xz * 2.0 + d.y);
      float bande = exp(-pow(dot(d, axe) * 3.4, 2.0)) * (0.3 + n);
      c += vec3(0.46, 0.5, 0.78) * bande * nuit * 0.22 * clair;
      c += vec3(1.0, 0.96, 0.86) * etoile(d) * nuit * 1.6 * smoothstep(0.0, 0.2, y) * clair;
    }
    // Le soleil : un disque franc, très lumineux. La lune, avec son côté sombre.
    float disque = smoothstep(0.99945, 0.99965, versSoleil);
    c = mix(c, mix(vec3(1.6, 1.5, 1.35), vec3(9.0, 7.0, 4.6), perce), disque * jour * mix(1.0, 0.5, uGris));
    float l = dot(d, luneDir);
    float disqueL = smoothstep(0.9993, 0.9995, l);
    if (disqueL > 0.0) {
      vec3 ar = normalize(cross(luneDir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(ar, luneDir);
      vec2 q = vec2(dot(d, ar), dot(d, up)) * 26.0;
      float cratere = bruit(q * 0.8 + 0.3) * 0.5 + 0.5;
      c = mix(c, vec3(1.9, 1.85, 1.6) * cratere, disqueL * nuit * mix(1.0, 0.25, uGris));
    }
    c += vec3(0.5, 0.55, 0.75) * pow(max(l, 0.0), 180.0) * 0.5 * nuit;

    // Les cirrus, très haut, très étirés. Les jours de nuages hauts, ils couvrent le ciel de longues stries.
    if (y > 0.015 && uCirrus > 0.01) {
      vec2 p = d.xz / (y + 0.13);
      vec2 vent = vec2(temps * 0.0011, temps * 0.0004);
      vec2 q = vec2(p.x * 0.42 + p.y * 0.2, p.y * 0.1 - p.x * 0.06);
      float cirrus = fbm(q * 0.4 + vent) + (bruit(q * 2.9 + vent) - 0.5) * 0.25;
      float plus = (uCirrus - 1.0) * 0.075;
      cirrus = smoothstep(mix(0.54, 0.6, uAplat) - plus, mix(0.8, 0.63, uAplat) - plus, cirrus) * smoothstep(0.02, 0.22, y);
      // Sous la nappe grise, les voiles d'altitude ne blanchissent plus le ciel : ils sont de la même grisaille.
      vec3 voileC = mix(nuageClair, c, mix(0.25, 0.2, uAplat)) * (1.0 - 0.35 * uGris);
      c = mix(c, voileC, cirrus * mix(0.62, 0.5, uAplat) * min(1.0, 0.35 + uCirrus * 0.65));
    }
    // L'averse de l'orage, au loin : un rideau gris sous la cellule, du sol au pied des nuages, strié, penché par le vent.
    if (uOrage > 0.001) {
      float D = length(uOrageP);
      vec2 dh = normalize(d.xz + vec2(1e-5)), az = uOrageP / max(D, 1.0);
      float devant = dot(dh, az);
      if (devant > 0.05) {
        float lat = (dh.x * az.y - dh.y * az.x) * D / devant;
        float pied = 1500.0 / max(D, 1500.0);
        float stries = texture2D(tBruit, vec2(lat * 0.0011 + y * 3.0 + uDerive.x * 0.0006, y * 0.35)).r;
        float rideau = uOrage * smoothstep(3600.0, 1400.0, abs(lat + y * D * 0.25)) * smoothstep(pied * 1.08, pied * 0.6, y) * smoothstep(-0.03, 0.0, y);
        rideau *= mix(0.55, 0.95, smoothstep(0.35, 0.65, stries)) * smoothstep(52000.0, 20000.0, D);
        vec3 gris = mix(nuageOmbre * 0.55, horizon, 0.25);
        c = mix(c, gris, rideau);
        c += vec3(0.6, 0.65, 0.85) * uEclair * rideau * 0.8;
      }
    }
    // Sous l'averse, on y est : tout autour, l'horizon se perd dans la pluie.
    if (uPluie > 0.001) c = mix(c, horizon, uPluie * 0.8 * (1.0 - smoothstep(-0.05, 0.45, y)));
    vec3 L = jour > 0.1 ? soleilDir : luneDir;
    float cosL = dot(d, L);
    vec3 solC = jour > 0.1 ? soleilC : vec3(0.45, 0.55, 0.85) * 0.35;
    #if NB_N > 0
    vec4 n = nuages(d, L, cosL, solC * uForceL, horizon);
    #else
    vec4 n = vec4(0.0);
    if (y > 0.008) {
      vec2 p = d.xz / (y + 0.16);
      vec2 vent = -uDerive * 0.00168;
      vec2 u = p * 0.11 + vent;
      float dens = fbm(u) + (1.0 - abs(texture2D(tBruit, u * 3.4 + 0.3).g * 2.0 - 1.0)) * 0.11 - 0.05;
      // Sans volumes, l'orage n'est qu'un pan de ciel plus chargé, plus sombre, de son côté.
      float ceB = uOrage > 0.001 ? uOrage * smoothstep(0.2, 0.9, dot(normalize(d.xz + vec2(1e-5)), normalize(uOrageP + vec2(1e-5)))) * smoothstep(30000.0, 6000.0, length(uOrageP)) : 0.0;
      ceB = max(ceB, uPluie * 0.8);
      float seuil = 0.75 - uCouv * 0.5 - ceB * 0.25;
      n = vec4(mix(nuageClair, nuageOmbre * 0.7, ceB), smoothstep(seuil, seuil + 0.06, dens) * smoothstep(0.012, 0.09, y));
      gOrage = ceB;
      gEclair = uEclair * ceB * 0.6;
    }
    #endif
    if (uAplat > 0.001) {
      // À l'aplat : un dessin de nuage. Le bord est franc, trois tons seulement, pris dans la lumière calculée.
      float a = smoothstep(0.3, 0.36, n.a);
      float lu = dot(n.rgb, vec3(0.3, 0.59, 0.11));
      float seuilH = dot(mix(nuageOmbre, nuageClair, 0.62), vec3(0.3, 0.59, 0.11));
      float seuilB = dot(mix(nuageOmbre, nuageClair, 0.28), vec3(0.3, 0.59, 0.11));
      vec3 tons = mix(nuageOmbre, nuageMoyen, smoothstep(seuilB - 0.012, seuilB + 0.012, lu));
      tons = mix(tons, nuageClair, smoothstep(seuilH - 0.012, seuilH + 0.012, lu));
      // Les trois tons ne disent pas l'orage : on les fonce d'un cran, franchement, là où il est ; l'éclair les rallume.
      tons *= 1.0 - 0.5 * smoothstep(0.25, 0.45, gOrage) - 0.18 * smoothstep(0.55, 0.75, gOrage);
      tons += vec3(0.62, 0.66, 0.9) * gEclair * 1.1;
      n.rgb = mix(n.rgb, tons, uAplat);
      n.a = mix(n.a, a, uAplat);
    }
    c = mix(c, n.rgb, n.a);
    if (uSatCiel != 1.0) { float g = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(g), c, uSatCiel); }
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function creerCiel(scene, soleil, ambiance, qualite = { nuages: 26 }) {
  const uniforms = {
    c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() },
    soleilDir: { value: new THREE.Vector3(0, 1, 0) }, luneDir: { value: new THREE.Vector3(0, 1, 0) }, soleilC: { value: new THREE.Color() },
    nuageClair: { value: new THREE.Color() }, nuageOmbre: { value: new THREE.Color() }, nuageMoyen: { value: new THREE.Color() },
    tBruit: { value: BRUIT }, temps: { value: 0 }, nuit: { value: 0 }, jour: { value: 1 }, hauteurSoleil: { value: 1 },
    tN3: { value: qualite.nuages ? bruit3D(64) : null }, uAplat: { value: 0 }, uCouv: { value: 0.46 }, uImage: { value: 0 }, uSatCiel: { value: 1 }, uForceL: { value: 1 },
    uCirrus: { value: 1 }, uVoile: { value: 0 }, uGris: { value: 0 }, uPous: { value: 0 }, uOrage: { value: 0 }, uEclair: { value: 0 }, uDerive: { value: new THREE.Vector2() }, uPluie: { value: 0 },
    uPousC: { value: new THREE.Color() }, uOrageP: { value: new THREE.Vector2(0, -9000) }, uEclairP: { value: new THREE.Vector2(0, -9000) }, uHorizonF: { value: 0 }, uBrumeH: { value: new THREE.Color() },
  };
  // Le temps qu'il fait (meteo.js) : il suit l'horloge réelle, comme l'heure ; main.js peut en choisir un.
  const meteo = creerMeteo();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms, vertexShader: CIEL_VS, fragmentShader: CIEL_FS, toneMapped: false, defines: { NB_N: qualite.nuages ? 1 : 0, NB_R: (qualite.nuages || 1).toFixed(1) } }));
  dome.name = "ciel";
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const direction = new THREE.Vector3(), derniere = new THREE.Vector3(), soleilV = new THREE.Vector3(), luneV = new THREE.Vector3();
  const a = new THREE.Color(), b = new THREE.Color();
  const etat = {
    nuit: 0, lampes: 0, fenetres: 0, teinte: 1, jour: 1, hauteur: 1,
    soleilDir: soleilV, soleilC: new THREE.Color(), brume: new THREE.Color(), brumeC: new THREE.Color(), brumeL: new THREE.Color(), lointain: new THREE.Vector4(), loin: 0.0006, nuages: 0.6, rayons: 0, gain: 1, bloom: 0.5, dehors: true, temps: 0,
    ombreX: 0, ombreZ: 0, forceOmbre: 1,
    // Ce que lit le rendu : la lumière du soleil (ou de la lune), celle du ciel et du sol, ce que renvoie le sable au soleil.
    soleilL: new THREE.Color(), ambCiel: new THREE.Color(), ambSol: new THREE.Color(), rebond: new THREE.Color(), dirOmbre: direction, soleilDirVrai: direction, densAir: 0.008,
  };
  const mix4 = (A, B, k, sortie) => { sortie.forEach((c, i) => c.copy(A[i]).lerp(B[i], k)); };
  const sortie = [uniforms.c0.value, uniforms.c1.value, uniforms.c2.value, uniforms.c3.value];
  const temp = pal("#000", "#000", "#000", "#000");

  return {
    etat,
    uniforms,
    meteo,
    // La direction artistique décide de l'allure du ciel : des volumes, ou de francs à-plats.
    regler(style) {
      uniforms.uAplat.value = style.cielAplat ?? 0;
      uniforms.uSatCiel.value = style.cielSat ?? 1;
    },
    maj(heure, camera, dt = 0) {
      const h = ((heure % 24) + 24) % 24;
      const course = ((h - 6.6) / 14.2) * Math.PI; // de 6 h 36 à 20 h 48
      soleilV.set(Math.cos(course), Math.sin(course), 0.42).normalize();
      const hs = soleilV.y; // sa hauteur, négative la nuit
      const jour = lisse(-0.04, 0.05, hs);
      const nuit = 1 - lisse(-0.2, 0.02, hs);
      etat.jour = jour;
      etat.nuit = nuit;
      etat.hauteur = hs;
      etat.temps += dt;

      // La lune, à l'opposé.
      const nocturne = (((h + 24 - 20.5) % 24) / 10.5) * Math.PI;
      luneV.set(-Math.cos(nocturne) * 0.8, Math.max(0.3, Math.sin(nocturne)), 0.42).normalize();

      // Le ciel.
      if (hs < -0.1) mix4(NUIT, CREPUSCULE, lisse(-0.28, -0.1, hs), sortie);
      else if (hs < 0.04) mix4(CREPUSCULE, DOREE, lisse(-0.1, 0.04, hs) , sortie);
      else { mix4(DOREE, JOUR, lisse(0.04, 0.34, hs), temp); sortie.forEach((c, i) => c.copy(temp[i])); }

      // La lumière directe et l'ambiance, selon la hauteur du soleil. La nuit, c'est la lune qui éclaire et projette les ombres.
      let i = 0;
      while (i < LUMIERES.length - 2 && hs >= LUMIERES[i + 1][0]) i += 1;
      const K = LUMIERES[i], L = LUMIERES[i + 1];
      const k = Math.max(0, Math.min(1, (hs - K[0]) / (L[0] - K[0])));
      soleil.color.copy(a.set(K[1])).lerp(b.set(L[1]), k);
      soleil.intensity = K[2] + (L[2] - K[2]) * k;
      ambiance.color.copy(a.set(K[3])).lerp(b.set(L[3]), k);
      ambiance.groundColor.copy(a.set(K[4])).lerp(b.set(L[4]), k);
      ambiance.intensity = K[5] + (L[5] - K[5]) * k;
      etat.teinte = K[6] + (L[6] - K[6]) * k;
      // Le temps qu'il fait, sur la lumière : le soleil voilé ou caché, le ciel qui prend le relais, la poussière qui roussit tout.
      const M = meteo.maj(dt, camera.position.x, camera.position.z), m = M.p;
      soleil.intensity *= m.soleil * (1 - 0.3 * M.pluie);
      const gS = lu(soleil.color);
      soleil.color.lerp(a.set("#ffbe86"), m.pous * 0.3).lerp(b.setRGB(gS, gS, gS * 1.03), m.gris * 0.5);
      ambiance.intensity *= 1 + 0.04 * m.gris + 0.1 * m.pous - 0.12 * M.pluie;
      const gA = lu(ambiance.color), gG = lu(ambiance.groundColor);
      ambiance.color.lerp(a.setRGB(gA * 0.95, gA * 0.98, gA * 1.05), m.gris * 0.6).lerp(b.setRGB(gA * 1.16, gA * 0.98, gA * 0.76), m.pous * 0.35);
      ambiance.groundColor.lerp(a.setRGB(gG, gG * 0.97, gG * 0.94), m.gris * 0.35);
      etat.teinte *= 1 - 0.1 * m.gris - 0.08 * M.pluie;

      // La direction de l'ombre : le soleil le jour, la lune la nuit, jamais trop rasante pour que la carte reste nette.
      const astre = jour > 0.15 ? soleilV : luneV;
      direction.copy(astre);
      if (direction.y < 0.16) { direction.y = 0.16; direction.normalize(); }
      soleil.position.copy(soleil.target.position).addScaledVector(direction, 220);
      const PI = Math.PI;
      etat.soleilL.copy(soleil.color).multiplyScalar((soleil.intensity * 1.12) / PI);
      etat.ambCiel.copy(ambiance.color).multiplyScalar((ambiance.intensity * 1.3) / PI);
      etat.ambSol.copy(ambiance.groundColor).multiplyScalar((ambiance.intensity * 1.3) / PI);
      etat.rebond.copy(etat.soleilL).multiply(a.setRGB(0.62, 0.36, 0.18)).multiplyScalar(Math.max(direction.y, 0.06) * 0.9);
      // L'éclair : un instant, tout le pays s'allume d'un bleu blanc ; la nuit surtout, et d'autant plus que l'orage est proche.
      if (M.eclair > 0.001) {
        const f = M.eclair * (0.3 + 2.4 * M.proche) * (0.5 + 1.6 * nuit);
        etat.ambCiel.multiplyScalar(1 + f).add(a.setRGB(0.06, 0.07, 0.1).multiplyScalar(f));
        etat.ambSol.multiplyScalar(1 + f * 0.5);
      }
      etat.densAir = 0.0065 + 0.02 * (1 - lisse(0.03, 0.4, hs)) * jour + nuit * 0.003;
      /* Dans la poussière, la chaleur, la pluie, l'air se charge : les rayons se voient de près. Un peu seulement : trop épais, cet air-là
         (rendu.js, l'air) assombrirait le ciel derrière lui ; c'est la brume, accordée au ciel, qui fait le gros de la poussière. */
      etat.densAir *= 1 + 0.7 * m.pous + 0.2 * m.voile * jour + 0.5 * M.pluie;
      etat.ombreX = -direction.x / direction.y;
      etat.ombreZ = -direction.z / direction.y;
      etat.forceOmbre = Math.max(0.15, Math.min(1, soleil.intensity / 2.4));

      etat.soleilC.copy(soleil.color).multiplyScalar(jour > 0.1 ? 1 : 0.3);
      uniforms.soleilDir.value.copy(soleilV);
      uniforms.luneDir.value.copy(luneV);
      uniforms.soleilC.value.copy(soleil.color);
      uniforms.temps.value = performance.now() / 1000;
      uniforms.uImage.value += 1;
      uniforms.nuit.value = nuit;
      uniforms.jour.value = jour;
      uniforms.hauteurSoleil.value = hs;
      // Les nuages prennent la couleur du moment.
      uniforms.nuageClair.value.copy(a.set("#fffaf0")).lerp(b.set("#ffd4a4"), 1 - lisse(0.04, 0.3, hs)).lerp(b.set("#46609e"), nuit);
      uniforms.nuageMoyen.value.copy(a.set("#d6dbe6")).lerp(b.set("#d99a9a"), 1 - lisse(0.04, 0.3, hs)).lerp(b.set("#26366e"), nuit);
      uniforms.nuageOmbre.value.copy(a.set("#8b95ac")).lerp(b.set("#7d5a86"), 1 - lisse(0.04, 0.3, hs)).lerp(b.set("#0c1636"), nuit);
      // Sous la nappe grise, les nuages perdent leur couleur et foncent ; dans la poussière, ils roussissent.
      for (const u of [uniforms.nuageClair, uniforms.nuageMoyen, uniforms.nuageOmbre]) {
        const g = lu(u.value);
        u.value.lerp(a.setRGB(g * 0.93, g * 0.96, g * 1.02).multiplyScalar(1 - 0.36 * m.gris), m.gris * 0.8).lerp(b.setRGB(g * 1.15, g * 0.97, g * 0.78), m.pous * 0.45);
      }
      // Le temps, pour le ciel peint.
      uniforms.uCouv.value = m.couv;
      uniforms.uCirrus.value = m.cirrus;
      uniforms.uVoile.value = m.voile * (0.35 + 0.65 * jour);
      uniforms.uGris.value = m.gris;
      uniforms.uPous.value = m.pous;
      uniforms.uOrage.value = m.orage;
      uniforms.uOrageP.value.set(M.orageX - camera.position.x, M.orageZ - camera.position.z);
      uniforms.uEclairP.value.set(M.eclairX - camera.position.x, M.eclairZ - camera.position.z);
      uniforms.uEclair.value = M.eclair;
      uniforms.uPluie.value = M.pluie;
      // Le chemin des nuages : ils vont avec le vent (meteo.js, VENT), plus vite quand il souffle (une vitesse changée d'un coup les ferait sauter).
      uniforms.uDerive.value.x += dt * (0.45 + 1.6 * m.vent) * VENT.x;
      uniforms.uDerive.value.y += dt * (0.45 + 1.6 * m.vent) * VENT.z;
      uniforms.uPousC.value.setRGB(0.92, 0.7, 0.47).multiplyScalar((lu(uniforms.c3.value) / 0.74) * 0.97);

      // La brume : la couleur de l'horizon, tirée vers le rose-orangé du dessin.
      etat.brume.copy(uniforms.c3.value).lerp(b.set(nuit > 0.5 ? "#23264e" : "#eec2a0"), 0.45 * (1 - nuit));
      if (nuit > 0.3) etat.brume.lerp(uniforms.c3.value, 0.7);
      etat.brumeC.copy(uniforms.c3.value).lerp(soleil.color, 0.55);
      etat.loin = 0.00042 + 0.00016 * (1 - lisse(0.04, 0.3, hs));
      etat.nuages = 0.72 * lisse(0.0, 0.2, hs);
      // Le temps, dans l'air : la poussière jaunit l'horizon et le rapproche, la nappe grise l'éteint, la pluie le noie.
      {
        const gB = lu(etat.brume), gC = lu(etat.brumeC);
        etat.brume.lerp(a.setRGB(0.92, 0.7, 0.47).multiplyScalar(gB / 0.74), m.pous * 0.8).lerp(b.setRGB(gB * 0.96, gB * 0.98, gB * 1.03), m.gris * 0.55);
        etat.brumeC.lerp(a.setRGB(0.98, 0.74, 0.46).multiplyScalar(gC / 0.77), m.pous * 0.6).lerp(etat.brume, m.gris * 0.6);
        // Sous la nappe, sous la pluie, l'air est gris et sombre aussi.
        const gP = lu(etat.brume);
        etat.brume.lerp(b.setRGB(gP * 0.92, gP * 0.96, gP * 1.04), M.pluie * 0.6).multiplyScalar(1 - 0.22 * m.gris - 0.3 * M.pluie);
        etat.brumeC.lerp(etat.brume, M.pluie * 0.6).multiplyScalar(1 - 0.22 * m.gris - 0.3 * M.pluie);
        /* L'air proche (rendu.js, la poussière des rayons) : d'habitude, il prend la lumière du ciel ; chargé de poussière ou de pluie, il prend
           celle de la brume, sans quoi, épais, il assombrirait le ciel derrière lui alors que les lointains s'éclaircissent. */
        etat.airVol = (etat.airVol || new THREE.Color()).copy(etat.ambCiel).lerp(a.copy(etat.brume).multiplyScalar(0.9 / 0.28), Math.min(1, Math.max(m.pous, M.pluie * 0.8, m.voile * 0.5 * jour)));
        // Le ciel, au ras de l'horizon, prend cette couleur-là quand l'air est chargé (voir le ciel peint).
        uniforms.uBrumeH.value.copy(etat.brume);
        uniforms.uHorizonF.value = Math.min(1, Math.max(m.voile * 0.8 * jour, m.pous, m.gris * 0.8, M.pluie)) * 0.9;
        etat.loin *= m.brume * (1 + 1.4 * M.pluie);
        // Où commence la brume : à soixante mètres d'habitude ; de tout près dans la poussière ou sous l'averse.
        etat.debutBrume = 60 * (1 - 0.8 * m.pous) * (1 - 0.6 * M.pluie);
        /* Le lointain : le bleu du ciel, tiré vers l'horizon, grisé, un peu plus sombre que lui ; le soir il mauvit, la nuit il devient un bleu
           d'encre plus sombre que le ciel : les montagnes du fond se lisent toujours en silhouette. Dans la poussière, sous la nappe ou l'averse,
           il prend la couleur de la brume et couvre tout : le fond disparaît, comme il se doit. */
        const RH = REGLAGES_HORIZON;
        const bL = etat.brumeL.copy(uniforms.c1.value).lerp(uniforms.c3.value, RH.teinte.v);
        const gL = lu(bL);
        bL.lerp(a.setRGB(gL, gL, gL * 1.04), RH.gris.v).multiplyScalar(RH.sombre.v + (RH.sombreNuit.v - RH.sombre.v) * nuit);
        const charge = Math.min(1, Math.max(m.pous * 1.2, M.pluie, m.gris * 0.6, m.voile * 0.5 * jour));
        bL.lerp(etat.brume, charge);
        etat.lointain.set(RH.debut.v * (1 - 0.5 * charge), Math.max(RH.debut.v + 100, RH.fin.v * (1 - 0.4 * charge)), RH.plafond.v + (1 - RH.plafond.v) * charge, RH.bleu.v);
        // Les ombres des nuages : plus de nuages, plus d'ombres ; sous la nappe grise, plus rien de franc.
        etat.nuages *= Math.max(0.25, Math.min(1.3, (m.couv - 0.08) / 0.4)) * (1 - 0.75 * m.gris) + 0.6 * m.orage * (1 - m.gris);
        etat.nuagesCouv = m.couv;
        etat.derive = uniforms.uDerive.value;
        // L'air qui bouge (la poussière des rayons) : il file avec le vent.
        etat.ventAir = etat.ventAir || new THREE.Vector2();
        etat.ventAir.x += dt * (0.35 + 2.6 * VENT.force) * VENT.x;
        etat.ventAir.y += dt * (0.35 + 2.6 * VENT.force) * VENT.z;
        etat.vent = VENT.force;
        // Où il va : la pluie penche de ce côté (rendu.js).
        etat.ventX = VENT.x;
        etat.ventZ = VENT.z;
        etat.pluie = M.pluie;
        etat.mouille = M.mouille;
        // L'air qui tremble au-dessus du sol, aux heures chaudes d'un jour de chaleur.
        etat.chaleurAir = m.voile * lisse(0.2, 0.55, hs) * 0.9;
        // Ce que les fenêtres laissent entrer de jour dans les maisons (main.js, lumieresDedans).
        etat.clarte = (0.45 + 0.55 * m.soleil) * (1 - 0.3 * M.pluie);
      }
      // Les rayons : forts au ras du soleil, absents à midi.
      etat.rayons = lisse(-0.02, 0.05, hs) * (1 - lisse(0.22, 0.55, hs)) * 0.9 * (1 - 0.8 * m.gris);
      // La nuit, les couleurs de la scène sont très assombries : on les remonte pour retrouver la matière sous la lampe.
      etat.gain = 1 + nuit * 5.5;
      etat.bloom = 0.42 + nuit * 0.1;

      dome.position.copy(camera.position);
      dome.scale.setScalar(1);

      // Lampes du crépuscule à l'aube ; fenêtres du crépuscule à 1 h.
      etat.lampes = 1 - lisse(7, 7.8, h) * (1 - lisse(19.2, 20.2, h));
      etat.fenetres = lisse(19.2, 20.2, h) + (1 - lisse(0.8, 1.3, h)) > 1 ? 1 : Math.max(lisse(19.2, 20.2, h), 1 - lisse(0.8, 1.3, h));
    },
  };
}
