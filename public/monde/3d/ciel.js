/* Armadillo en 3D — l'heure qu'il est : le ciel peint, le soleil, la lune, les étoiles, les nuages, et ce que ça donne sur le monde.
   Les couleurs du ciel sont celles du Kafmonde en 2D (sky.js), un peu assagies pour le désert. Tout se règle sur la hauteur du soleil plutôt que sur l'heure.
   Comme dans le jeu en 2D : les lampes s'allument au crépuscule, les fenêtres s'éteignent vers 1 h, quand les gens dorment. */
import * as THREE from "./vendor/three.module.min.js";
import { BRUIT } from "./rendu.js";

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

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

/* Le bruit en trois dimensions d'où sortent les nuages : des boules (bruit de Worley) sculptées dans du bruit doux, à trois échelles. Calculé une fois, au chargement. */
function bruit3D(n = 64) {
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
  varying vec3 vDir;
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
    float T = 1.0, prem = -1.0;
    vec2 vent = vec2(temps * 0.00032, temps * 0.00011);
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
        float ds = r * pas * sigma;
        float pasT = exp(-ds);
        acc += T * (1.0 - pasT) * col;
        T *= pasT;
        if (T < 0.02) break;
      }
      t += pas;
    }
    if (prem < 0.0) return vec4(0.0);
    // De loin, le nuage se fond dans l'air.
    float loin = smoothstep(14000.0, 50000.0, prem);
    vec3 c = acc / max(1.0 - T, 0.001);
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
    vec3 horizon = c3;
    float versSoleil = max(dot(d, soleilDir), 0.0);
    // La lueur autour du soleil ; le ciel se réchauffe de son côté, surtout quand il est bas.
    c += soleilC * (pow(versSoleil, 7.0) * mix(0.09, 0.34, 1.0 - clamp(hauteurSoleil * 1.6, 0.0, 1.0)) + pow(versSoleil, 90.0) * 0.5) * jour * mix(1.0, 0.45, uAplat);
    // Les étoiles et la voie lactée.
    if (nuit > 0.02 && y > 0.0) {
      vec3 axe = normalize(vec3(0.5, 0.35, 0.8));
      float n = bruit(d.xz * 2.0 + d.y);
      float bande = exp(-pow(dot(d, axe) * 3.4, 2.0)) * (0.3 + n);
      c += vec3(0.46, 0.5, 0.78) * bande * nuit * 0.22;
      c += vec3(1.0, 0.96, 0.86) * etoile(d) * nuit * 1.6 * smoothstep(0.0, 0.2, y);
    }
    // Le soleil : un disque franc, très lumineux. La lune, avec son côté sombre.
    float disque = smoothstep(0.99945, 0.99965, versSoleil);
    c = mix(c, vec3(9.0, 7.0, 4.6), disque * jour);
    float l = dot(d, luneDir);
    float disqueL = smoothstep(0.9993, 0.9995, l);
    if (disqueL > 0.0) {
      vec3 ar = normalize(cross(luneDir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(ar, luneDir);
      vec2 q = vec2(dot(d, ar), dot(d, up)) * 26.0;
      float cratere = bruit(q * 0.8 + 0.3) * 0.5 + 0.5;
      c = mix(c, vec3(1.9, 1.85, 1.6) * cratere, disqueL * nuit);
    }
    c += vec3(0.5, 0.55, 0.75) * pow(max(l, 0.0), 180.0) * 0.5 * nuit;

    // Les cirrus, très haut, très étirés.
    if (y > 0.015) {
      vec2 p = d.xz / (y + 0.13);
      vec2 vent = vec2(temps * 0.0011, temps * 0.0004);
      vec2 q = vec2(p.x * 0.42 + p.y * 0.2, p.y * 0.1 - p.x * 0.06);
      float cirrus = fbm(q * 0.4 + vent) + (bruit(q * 2.9 + vent) - 0.5) * 0.25;
      cirrus = smoothstep(mix(0.54, 0.6, uAplat), mix(0.8, 0.63, uAplat), cirrus) * smoothstep(0.02, 0.22, y);
      c = mix(c, mix(nuageClair, c, mix(0.25, 0.2, uAplat)), cirrus * mix(0.62, 0.5, uAplat));
    }
    vec3 L = jour > 0.1 ? soleilDir : luneDir;
    float cosL = dot(d, L);
    vec3 solC = jour > 0.1 ? soleilC : vec3(0.45, 0.55, 0.85) * 0.35;
    #if NB_N > 0
    vec4 n = nuages(d, L, cosL, solC * uForceL, horizon);
    #else
    vec4 n = vec4(0.0);
    if (y > 0.008) {
      vec2 p = d.xz / (y + 0.16);
      vec2 vent = vec2(temps * 0.0016, temps * 0.0005);
      vec2 u = p * 0.11 + vent;
      float dens = fbm(u) + (1.0 - abs(texture2D(tBruit, u * 3.4 + 0.3).g * 2.0 - 1.0)) * 0.11 - 0.05;
      n = vec4(nuageClair, smoothstep(0.52, 0.58, dens) * smoothstep(0.012, 0.09, y));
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
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms, vertexShader: CIEL_VS, fragmentShader: CIEL_FS, toneMapped: false, defines: { NB_N: qualite.nuages ? 1 : 0, NB_R: (qualite.nuages || 1).toFixed(1) } }));
  dome.name = "ciel";
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const direction = new THREE.Vector3(), derniere = new THREE.Vector3(), soleilV = new THREE.Vector3(), luneV = new THREE.Vector3();
  const a = new THREE.Color(), b = new THREE.Color();
  const etat = {
    nuit: 0, lampes: 0, fenetres: 0, teinte: 1, jour: 1, hauteur: 1,
    soleilDir: soleilV, soleilC: new THREE.Color(), brume: new THREE.Color(), brumeC: new THREE.Color(), loin: 0.0006, nuages: 0.6, rayons: 0, gain: 1, bloom: 0.5, dehors: true, temps: 0,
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
      etat.densAir = 0.0065 + 0.02 * (1 - lisse(0.03, 0.4, hs)) * jour + nuit * 0.003;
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

      // La brume : la couleur de l'horizon, tirée vers le rose-orangé du dessin.
      etat.brume.copy(uniforms.c3.value).lerp(b.set(nuit > 0.5 ? "#23264e" : "#eec2a0"), 0.45 * (1 - nuit));
      if (nuit > 0.3) etat.brume.lerp(uniforms.c3.value, 0.7);
      etat.brumeC.copy(uniforms.c3.value).lerp(soleil.color, 0.55);
      etat.loin = 0.00042 + 0.00016 * (1 - lisse(0.04, 0.3, hs));
      etat.nuages = 0.72 * lisse(0.0, 0.2, hs);
      // Les rayons : forts au ras du soleil, absents à midi.
      etat.rayons = lisse(-0.02, 0.05, hs) * (1 - lisse(0.22, 0.55, hs)) * 0.9;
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
