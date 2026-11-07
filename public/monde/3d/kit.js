/* Armadillo en 3D — le kit de la région : les matières dessinées en code (planches, tuiles, sable) et les contours d'encre.
   Tous les bâtiments d'Armadillo puiseront ici : c'est ce qui les fera se ressembler, sans image.
   Les textures se répètent en mètres : uvMetres donne aux boîtes des coordonnées en mètres, comme ExtrudeGeometry. */
import * as THREE from "./vendor/three.module.min.js";
import { BRUIT } from "./rendu.js";

export const ENCRE = "#241610";

// Ce que toutes les matières partagent et que le ciel met à jour.
export const GLOB = {
  tBruitG: { value: BRUIT }, uFenetres: { value: 0 }, uLampesG: { value: 0 },
  uCielHaut: { value: new THREE.Color("#6db6ec") }, uCielBas: { value: new THREE.Color("#f6e4c0") }, uSolG: { value: new THREE.Color("#b98a5e") },
  uSoleilDirG: { value: new THREE.Vector3(0, 1, 0) }, uSoleilCG: { value: new THREE.Color("#fff0d6") }, tEnv: { value: null }, uEnvOk: { value: 0 },
  // Le style : ce qu'on garde du dessin des matières, de leur relief, de leurs salissures. Et si l'on prend une photo pour les reflets : là, chaque matière s'éclaire elle-même, grossièrement.
  uDetail: { value: 1 }, uRelief: { value: 1 }, uPatine: { value: 1 }, uCapture: { value: 0 },
  uCapSoleil: { value: new THREE.Color("#fff0d6") }, uCapCiel: { value: new THREE.Color("#ffffff") },
  /* Le trou : ce qui passe entre la caméra et le perso s'ouvre autour de lui, le reste ne bouge pas. C'est calculé dans le monde, pour chaque point de chaque matière : un poteau, un comptoir, une rampe.
     A : la caméra, B : le perso. P : x allumé ou non, y où s'arrêter le long du trajet (1 : au perso), z la hauteur de ses pieds (rien en dessous : son sol reste), w la trame de l'image. */
  uTrouA: { value: new THREE.Vector3() }, uTrouB: { value: new THREE.Vector3() }, uTrouP: { value: new THREE.Vector4() },
};

/* Les matières ne s'éclairent plus elles-mêmes : elles disent ce qu'elles sont, dans trois toiles (voir rendu.js). Tout ce qui est écrit pour three.js continue de marcher :
   une matière simple écrit sa couleur dans la première toile (elle brille par elle-même), et dit « pas de lumière » dans les deux autres. */
THREE.ShaderChunk.common = `${THREE.ShaderChunk.common}
#ifdef gl_FragColor
layout(location = 1) out highp vec4 gAlbedo;
layout(location = 2) out highp vec4 gNormal;
#endif
`;
THREE.ShaderChunk.opaque_fragment = `#ifdef OPAQUE
if (diffuseColor.a < 0.999) { float trOp = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (trOp >= diffuseColor.a) discard; }
#endif
${THREE.ShaderChunk.opaque_fragment}
gAlbedo = vec4(0.0);
gNormal = vec4(0.0);
`;

const G_DECL_VS = "varying vec3 vMonde; varying vec3 vNormM;";
const G_VS = `
  vec4 pMonde = vec4(transformed, 1.0);
  vec3 nObj = normal;
  #ifdef USE_SKINNING
    nObj = objectNormal;
  #endif
  #ifdef USE_INSTANCING
    pMonde = instanceMatrix * pMonde;
    vec3 ech = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
    nObj = mat3(instanceMatrix) * (nObj / max(ech, vec3(1e-6)));
  #endif
  vMonde = (modelMatrix * pMonde).xyz;
  vNormM = normalize(mat3(modelMatrix) * nObj);
`;
const G_DECL_FS = `
  uniform sampler2D tBruitG;
  uniform float uDetail, uRelief, uPatine, uCapture, uPied, uIdM, uRugueux, uEncreOk, uGarde, uTrouOk, uCoupe;
  uniform vec3 uTrouA, uTrouB;
  uniform vec4 uTrouP;
  uniform vec3 uEmissif, uSoleilDirG, uCapSoleil, uCapCiel;
  #ifdef A_RELIEF
  uniform sampler2D tRelief;
  #endif
  varying vec3 vMonde; varying vec3 vNormM;
`;
/* La patine : rien n'est d'un seul ton. Des nuances qui ne se répètent pas, la poussière qui remonte au pied des murs, le bois plus clair où le soleil tape.
   Écrit sur le monde et non sur l'objet : deux planches voisines se ressemblent, deux bâtiments non. */
const G_PATINE = `
  if (uPatine > 0.001) {
    vec3 wp = vMonde;
    vec2 q = wp.xz + wp.y * vec2(0.71, 0.37);
    float m1 = texture2D(tBruitG, q * 0.019).r;
    float m2 = texture2D(tBruitG, q * 0.12).g;
    float m3 = texture2D(tBruitG, q * 0.61).b;
    float v = m1 * 0.5 + m2 * 0.32 + m3 * 0.18;
    diffuseColor.rgb *= mix(1.0, 0.8 + v * 0.42, uPatine);
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.04, 0.99, 0.94), vec3(0.97, 1.0, 1.03), m2), uPatine);
    // La poussière au pied des choses, qui monte par endroits.
    float pied = 1.0 - smoothstep(0.02, 1.15, wp.y + (m3 - 0.5) * 1.1 + (m2 - 0.5) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.39, 0.235), pied * 0.42 * uPied * uPatine);
  }
`;
// Le dessin de la matière : on peut en garder plus ou moins. Les toiles sont peintes autour de 0,77, ce qui donne la couleur de la matière.
const G_CARTE = `
  #ifdef USE_MAP
    vec4 texM = texture2D(map, vMapUv);
    diffuseColor.a *= texM.a;
    diffuseColor.rgb *= mix(vec3(0.77), texM.rgb, max(uDetail, uGarde));
  #endif
`;
const G_SORTIE = `
  {
    // Ce qui cache le perso est coupé à hauteur de hanche : il reste le plan de la pièce.
    if (vMonde.y > uCoupe && uCapture < 0.5) discard;
    // Tout contre l'objectif, on ne garde rien : on ne regarde pas à travers une planche floue. Le reste ne se troue pas : ce qui cache le perso est coupé (scene.js), et sa silhouette passe au travers (perso.js).
    if (uTrouP.x > 0.5 && uTrouOk > 0.5 && uCapture < 0.5 && length(vMonde - uTrouA) < 0.85) discard;
    if (diffuseColor.a < 0.999) {
      // S'effacer, sans jamais devenir transparent : quelques pixels en moins à chaque instant, l'image se recoud toute seule.
      float tr = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (tr >= diffuseColor.a) discard;
    }
    vec3 Ng = normalize(vNormM);
    #ifndef SANS_RETOURNE
    if (!gl_FrontFacing) Ng = -Ng;
    #endif
    vec3 Nf = Ng;
    float encreS = uEncreOk;
    #ifdef A_RELIEF
    if (uRelief > 0.001) {
      vec3 q0 = dFdx(vMonde), q1 = dFdy(vMonde);
      vec2 st0 = dFdx(vMapUv), st1 = dFdy(vMapUv);
      vec3 q1p = cross(q1, Ng), q0p = cross(Ng, q0);
      vec3 Tg = q1p * st0.x + q0p * st1.x;
      vec3 Bg = q1p * st0.y + q0p * st1.y;
      float inv = sqrt(max(dot(Tg, Tg), dot(Bg, Bg)));
      if (inv > 1e-8) {
        inv = 1.0 / inv;
        vec3 nm = texture2D(tRelief, vMapUv).xyz * 2.0 - 1.0;
        Nf = normalize(Tg * inv * nm.x * uRelief + Bg * inv * nm.y * uRelief + Ng * max(nm.z, 0.2));
      }
    }
    #endif
    /*CROCHET_NORMALE*/
    gAlbedo = vec4(diffuseColor.rgb, uIdM);
    gNormal = vec4(Nf, uRugueux);
    if (uCapture > 0.5) {
      vec3 ciel = mix(uCapCiel * 0.6, uCapCiel, Ng.y * 0.5 + 0.5);
      gl_FragColor = vec4(diffuseColor.rgb * (ciel + uCapSoleil * max(dot(Ng, uSoleilDirG), 0.0)) + uEmissif, 1.0);
    } else {
      gl_FragColor = vec4(uEmissif, encreS);
    }
  }
`;
let prochainId = 1;
const idSuivant = () => { prochainId += 1; return 0.04 + ((prochainId * 0.61803398875) % 1) * 0.95; };
/* Pose la sortie des trois toiles sur le shader d'une matière MeshBasicMaterial. o : { fs (ce qui remplace le dessin de la carte), normale (le code qui fixe vNormM dans le vertex) }. */
export function preparerG(s, m, o = {}) {
  const u = s.uniforms;
  u.tBruitG = GLOB.tBruitG;
  u.uDetail = GLOB.uDetail;
  u.uRelief = GLOB.uRelief;
  u.uPatine = GLOB.uPatine;
  u.uCapture = GLOB.uCapture;
  u.uCapSoleil = GLOB.uCapSoleil;
  u.uCapCiel = GLOB.uCapCiel;
  u.uSoleilDirG = GLOB.uSoleilDirG;
  u.uTrouA = GLOB.uTrouA;
  u.uTrouB = GLOB.uTrouB;
  u.uTrouP = GLOB.uTrouP;
  u.uTrouOk = { value: o.sansTrou || m.userData.sansTrou ? 0 : 1 };
  const g = m.userData.g || (m.userData.g = {});
  g.id = g.id ?? { value: idSuivant() };
  g.rugueux = g.rugueux ?? { value: 0.72 };
  g.encre = g.encre ?? { value: 1 };
  g.emissif = g.emissif ?? { value: new THREE.Color(0, 0, 0) };
  g.pied = g.pied ?? { value: 1 };
  g.garde = g.garde ?? { value: 0 };
  g.coupe = g.coupe ?? { value: 1e5 };
  u.uCoupe = g.coupe;
  u.uGarde = g.garde;
  u.uIdM = g.id;
  u.uRugueux = g.rugueux;
  u.uEncreOk = g.encre;
  u.uEmissif = g.emissif;
  u.uPied = g.pied;
  if (m.userData.relief) u.tRelief = { value: m.userData.relief };
  s.vertexShader = `${G_DECL_VS}\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>\n${G_VS}\n${o.normale || ""}`);
  s.fragmentShader = `${G_DECL_FS}\n${o.declFs || ""}\n${s.fragmentShader}`
    .replace("#include <map_fragment>", o.fs || `${G_CARTE}\n${G_PATINE}`)
    .replace("#include <opaque_fragment>", `${o.avantSortie || ""}\n${G_SORTIE}`.replace("/*CROCHET_NORMALE*/", o.normaleFs || ""));
}
function patiner(mat, o = {}) {
  mat.userData.g = { rugueux: { value: o.rugueux ?? 0.72 }, encre: { value: o.encre ?? 1 }, emissif: { value: new THREE.Color(o.emissif ?? 0x000000) }, pied: { value: o.pied ?? 1 }, garde: { value: o.garde ?? 0 } };
  if (o.relief) { mat.userData.relief = o.relief; mat.defines = { ...(mat.defines || {}), A_RELIEF: 1 }; }
  mat.onBeforeCompile = (s) => preparerG(s, mat);
  mat.customProgramCacheKey = () => (o.relief ? "g-relief" : "g");
  return mat;
}
/* La jumelle d'une matière : même dessin, mêmes réglages partagés (encre, reflets, lueur), mais sa propre coupe.
   La coupe est réglée sur la matière : un auvent et la façade qui partagent leurs boiseries se couperaient ensemble. */
export function jumelle(mat) {
  const ud = mat.userData;
  mat.userData = {};
  const j = mat.clone();
  mat.userData = ud;
  j.userData = { ...ud, g: { ...ud.g, coupe: { value: 1e5 } } };
  if (mat.defines) j.defines = { ...mat.defines };
  const avant = mat.onBeforeCompile;
  j.onBeforeCompile = (s, r) => { avant.call(j, s, r); s.uniforms.uCoupe = j.userData.g.coupe; };
  j.customProgramCacheKey = mat.customProgramCacheKey;
  return j;
}
export const toon = (couleur, opts = {}) => {
  const { rugueux, relief, emissif, encreOk, pied, garde, gradientMap, ...reste } = opts;
  return patiner(new THREE.MeshBasicMaterial({ color: couleur, ...reste }), { rugueux, relief, emissif, encre: encreOk, pied, garde });
};
export const encre = () => new THREE.MeshBasicMaterial({ color: ENCRE, side: THREE.DoubleSide });

/* Trie ce qui se dessine avec les matières (couche 0) et ce qui passe après la lumière (couche 1 : ce qui est transparent, les persos, la poussière). Le ciel a sa couche. */
export function trierCouches(racine) {
  racine.traverse((o) => {
    if (o.name === "ciel") { o.layers.set(2); return; }
    const m = o.material;
    if (!m) return;
    const mm = Array.isArray(m) ? m[0] : m;
    if (o.isSprite || o.isPoints || o.isLine || mm.transparent) o.layers.set(1);
  });
}

/* Le verre : une vitre reflète le ciel selon l'angle, et derrière elle on devine une vraie pièce (on calcule où le regard touche le fond), sombre le jour, chaude le soir, jamais toutes pareilles. */
export function verre(couleurJour = "#2b3b55") {
  const m = new THREE.MeshBasicMaterial({ color: couleurJour });
  m.onBeforeCompile = (s) => {
    for (const k of ["tBruitG", "uFenetres", "uCielHaut", "uCielBas", "uSolG", "uSoleilDirG", "uSoleilCG"]) s.uniforms[k] = GLOB[k];
    s.vertexShader = `varying vec3 vMonde; varying vec3 vNormM;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormM = normalize(mat3(modelMatrix) * normal);`);
    s.fragmentShader = `uniform sampler2D tBruitG; uniform float uFenetres; uniform vec3 uCielHaut, uCielBas, uSolG, uSoleilDirG, uSoleilCG; varying vec3 vMonde; varying vec3 vNormM;\n${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        vec3 V = normalize(vMonde - cameraPosition);
        vec3 N = normalize(vNormM);
        if (dot(N, V) > 0.0) N = -N;
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
        // Le fond : une vraie pièce, 3,4 m de large, 3 m de haut, 4,2 m de profondeur. On calcule où le regard touche ses murs.
        vec3 rd = vec3(dot(V, T), V.y, dot(V, N));
        vec2 S = vec2(3.4, 3.0);
        vec2 cel = vec2(dot(vMonde, T), vMonde.y) / S;
        vec2 idCel = floor(cel);
        vec3 ro = vec3(fract(cel) * S, 0.0);
        vec2 tt = ((step(0.0, rd.xy)) * S - ro.xy) / (rd.xy + vec2(1e-4));
        float tz = -4.2 / min(rd.z, -1e-3);
        float t = min(min(tt.x, tt.y), tz);
        vec3 h = ro + rd * t;
        float id = fract(sin(dot(idCel + floor(dot(vMonde, N)), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 teint = mix(vec3(0.16, 0.1, 0.07), vec3(0.11, 0.1, 0.12), id);
        vec3 fond = t == tz ? teint : t == tt.y ? (rd.y < 0.0 ? teint * vec3(0.8, 0.62, 0.48) : teint * 0.55) : teint * 0.78;
        // Le jour qui entre : plus clair près de la vitre, sombre au fond.
        fond *= mix(1.25, 0.62, clamp(t * max(-rd.z, 0.1) / 4.2, 0.0, 1.0));
        float allumee = step(0.2, id) * uFenetres;
        vec3 lampe = vec3(1.0, 0.62, 0.3) * (0.42 + 0.9 * exp(-length((h.xy - S * vec2(0.5, 0.74)) * 0.55)));
        vec3 piece = fond * (1.0 + (1.0 - uFenetres) * 0.2) + fond * lampe * allumee * 9.0 + lampe * allumee * 0.07;
        // Le rideau : une bande claire de chaque côté, pliée.
        float bordR = smoothstep(0.34, 0.36, abs(fract(cel.x * 2.0 + id) - 0.5));
        float plisR = 0.8 + 0.2 * sin(cel.x * 80.0 + id * 9.0);
        piece = mix(piece, vec3(0.62, 0.54, 0.42) * plisR * (0.42 + allumee * 1.5), bordR * step(0.45, id) * 0.86);
        // Ce qu'elle reflète : le ciel et ses nuages, la silhouette de la maison d'en face, la rue. En plages nettes, comme on dessine une vitre.
        float F = 0.3 + 0.7 * pow(1.0 - max(dot(-V, N), 0.0), 3.0);
        vec3 R = reflect(V, N);
        float bosse = (texture2D(tBruitG, vMonde.xy * 0.37 + vMonde.zz * 0.37).r - 0.5) * 0.1;
        vec2 rq = vec2(atan(R.x, R.z) * 1.4, R.y) + bosse;
        vec3 ciel = mix(uCielBas, uCielHaut, smoothstep(0.02, 0.5, R.y));
        float nuage = smoothstep(0.5, 0.56, texture2D(tBruitG, rq * vec2(0.33, 0.9) + 0.21).g);
        ciel = mix(ciel, mix(uCielBas, vec3(1.0), 0.6) * max(uSoleilCG.g, 0.2), nuage * 0.8);
        float enFace = 0.16 + 0.08 * step(0.5, fract(rq.x * 2.3)) + 0.05 * step(0.5, fract(rq.x * 7.1));
        float sous = smoothstep(enFace - 0.012, enFace + 0.012, R.y);
        vec3 maison = mix(uSolG * vec3(0.5, 0.42, 0.42), vec3(0.04), uFenetres * 0.8);
        vec3 reflet = mix(R.y < -0.05 ? uSolG * 0.85 : maison, ciel, sous);
        // La vitre d'époque : de longs éclats obliques.
        float xO = dot(vMonde, T) * 0.92 + vMonde.y * 0.62;
        float e1 = fract(xO * 0.5 + 0.17 * floor(dot(vMonde, N) * 3.0));
        float eclat = smoothstep(0.0, 0.012, e1) * (1.0 - smoothstep(0.16, 0.172, e1)) + smoothstep(0.205, 0.215, e1) * (1.0 - smoothstep(0.255, 0.265, e1));
        reflet += eclat * 0.22 * (1.0 - uFenetres) * ciel;
        reflet += uSoleilCG * pow(max(dot(R, uSoleilDirG), 0.0), 300.0) * 7.0;
        outgoingLight = mix(piece, reflet, clamp(F, 0.0, 1.0) * (1.0 - allumee * 0.5));
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "verre";
  return m;
}

// Un hasard qui donne le même dessin à chaque chargement.
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const eclaircir = (hex, k) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, k);
  return `#${c.getHexString()}`;
};

/* Les matières sont peintes une seule fois, en neutre : la couleur vient ensuite de la matière. Le dessin reste net : pas de coup de pinceau, pas de trait tremblé.
   Chaque toile a sa carte de relief, tirée d'une toile des hauteurs dessinée en même temps. */
export let RESOLUTION = 2048;
export const reglerResolution = (n) => { RESOLUTION = n; };
const caches = new Map();
const NEUTRE = 196;
function carteDesHauteurs(c, force, largeurM, hauteurM) {
  // Le relief se lit dans la pente des hauteurs : on en tire une normale par pixel, le motif se raccorde sur ses bords.
  const n = c.width;
  const src = c.getContext("2d").getImageData(0, 0, n, n).data;
  const dst = new Uint8Array(n * n * 4);
  const fx = (force * (n / largeurM) * 0.012) / 255, fy = (force * (n / hauteurM) * 0.012) / 255;
  // Les voisins se lisent par lignes (le motif se raccorde : la ligne d'après la dernière est la première) ; c'est la boucle la plus chaude du chargement.
  for (let y = 0; y < n; y += 1) {
    const ici = y * n, haut = ((y + 1) % n) * n, bas = ((y + n - 1) % n) * n;
    for (let x = 0; x < n; x += 1) {
      const xd = x === n - 1 ? 0 : x + 1, xg = x === 0 ? n - 1 : x - 1;
      const dx = (src[(ici + xd) * 4] - src[(ici + xg) * 4]) * fx;
      const dy = (src[(haut + x) * 4] - src[(bas + x) * 4]) * fy;
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (ici + x) * 4;
      dst[i] = -dx * il * 127 + 128;
      // Le canvas descend quand la texture monte.
      dst[i + 1] = dy * il * 127 + 128;
      dst[i + 2] = il * 127 + 128;
      dst[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(dst, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.flipY = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.repeat.set(1 / largeurM, 1 / hauteurM);
  t.needsUpdate = true;
  return t;
}
function texture(cle, largeurM, hauteurM, dessine, forceRelief = 1) {
  if (caches.has(cle)) return caches.get(cle);
  const c = document.createElement("canvas"), ch = document.createElement("canvas");
  c.width = c.height = ch.width = ch.height = RESOLUTION;
  const g = c.getContext("2d"), gh = ch.getContext("2d", { willReadFrequently: true });
  const k = RESOLUTION / 1024;
  g.scale(k, k);
  gh.scale(k, k);
  gh.fillStyle = "#808080";
  gh.fillRect(0, 0, 1024, 1024);
  dessine(g, gh, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / largeurM, 1 / hauteurM);
  t.anisotropy = 12;
  const res = { map: t, relief: carteDesHauteurs(ch, forceRelief, largeurM, hauteurM) };
  caches.set(cle, res);
  return res;
}
// Une teinte neutre, un peu chaude ou un peu froide, un peu claire ou un peu sombre.
const neutre = (r, base = NEUTRE, ecart = 18, chaleur = 5) => {
  const l = base + (r() - 0.5) * ecart, ch = (r() - 0.5) * chaleur;
  return `rgb(${Math.round(l + ch)}, ${Math.round(l)}, ${Math.round(l - ch)})`;
};
const aFond = (hex) => { const c = new THREE.Color(hex); c.multiplyScalar(1.3); return c; };
const TRAIT = "rgba(38, 22, 14, 0.9)";
// Dessine une forme aussi de l'autre côté des bords : le motif se raccorde.
function partout(g, n, x, y, marge, dessine) {
  for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
    if (x + ox < -marge || x + ox > n + marge || y + oy < -marge || y + oy > n + marge) continue;
    g.save();
    g.translate(x + ox, y + oy);
    dessine();
    g.restore();
  }
}
// Le fil du bois : de longues fibres nettes, très fines. Elles suivent le sens de la texture (x). Quelques nœuds, autour desquels le fil s'écarte.
function dessinerFil(g, gh, r, n, densite = 1, y0 = 0, y1 = n) {
  const noeuds = [];
  for (let k = 0; k < 8 * densite; k += 1) noeuds.push({ x: r() * n, y: y0 + r() * (y1 - y0), rx: 8 + r() * 14, ry: 3 + r() * 5 });
  const nb = Math.round(760 * densite);
  for (let k = 0; k < nb; k += 1) {
    const x = r() * n, y = y0 + r() * (y1 - y0), l = 120 + r() * 620, a = 0.05 + r() * 0.2, e = 0.5 + r() * 0.9;
    const pts = [];
    const ph = r() * 7;
    for (let s = 0; s <= 12; s += 1) {
      const px = x + (s / 12) * l;
      let py = y + Math.sin(px * 0.012 + ph) * 1.1;
      for (const q of noeuds) {
        const dx = (px - q.x) / (q.rx * 4), dy = py - q.y;
        if (Math.abs(dy) < q.ry * 5) py += Math.sign(dy || 1) * Math.exp(-dx * dx) * q.ry * 1.6 * Math.exp(-Math.abs(dy) / (q.ry * 3));
      }
      pts.push([px, py]);
    }
    const trace = (ctx, style, largeur) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = largeur;
      ctx.beginPath();
      pts.forEach(([a1, b1], i) => (i ? ctx.lineTo(a1, b1) : ctx.moveTo(a1, b1)));
      ctx.stroke();
      if (x + l > n) { ctx.beginPath(); pts.forEach(([a1, b1], i) => (i ? ctx.lineTo(a1 - n, b1) : ctx.moveTo(a1 - n, b1))); ctx.stroke(); }
    };
    trace(g, r() > 0.16 ? `rgba(70, 40, 22, ${a})` : `rgba(255, 244, 226, ${a * 0.7})`, e);
    trace(gh, `rgba(40, 40, 40, ${a * 0.9})`, e);
  }
  for (const q of noeuds) {
    partout(g, n, q.x, q.y, 40, () => {
      g.fillStyle = "rgba(66, 36, 18, 0.62)";
      g.beginPath();
      g.ellipse(0, 0, q.rx * 0.5, q.ry * 0.6, 0, 0, 7);
      g.fill();
      g.strokeStyle = "rgba(60, 32, 16, 0.42)";
      g.lineWidth = 0.9;
      for (const f of [0.85, 1.25, 1.75]) { g.beginPath(); g.ellipse(0, 0, q.rx * f * 0.7, q.ry * f, 0, 0, 7); g.stroke(); }
    });
    partout(gh, n, q.x, q.y, 40, () => {
      gh.fillStyle = "rgba(30, 30, 30, 0.7)";
      gh.beginPath();
      gh.ellipse(0, 0, q.rx * 0.5, q.ry * 0.6, 0, 0, 7);
      gh.fill();
    });
  }
}
// Le bois nu, sans joint : ce qui couvre chaque planche taillée en géométrie (lames.js).
export const grainBois = () => texture("grain", 4, 2, (g, gh, n) => {
  const r = hasard(5501);
  g.fillStyle = `rgb(${NEUTRE}, ${NEUTRE}, ${NEUTRE})`;
  g.fillRect(0, 0, n, n);
  dessinerFil(g, gh, r, n, 1);
}, 0.7);

// Des planches peintes sur une surface plate : pour tout ce qui reste une simple boîte (les montants, les caisses, les portes). Un joint net, un ton par planche.
function texturePlanches(debout, nb) {
  return texture(`planches-${debout}-${nb}`, debout ? 2 : 4, debout ? 4 : 2, (g, gh, n) => {
    const r = hasard(nb * 131 + (debout ? 7 : 3));
    const pas = n / nb;
    if (debout) { g.translate(n, 0); g.rotate(Math.PI / 2); gh.translate(n, 0); gh.rotate(Math.PI / 2); }
    for (let i = 0; i < nb; i += 1) {
      const y0 = i * pas;
      const coupes = [0];
      for (let x = 120 + r() * 300; x < n - 60; x += 280 + r() * 500) coupes.push(x);
      coupes.push(n);
      for (let k = 1; k < coupes.length; k += 1) {
        g.fillStyle = neutre(r);
        g.fillRect(coupes[k - 1], y0, coupes[k] - coupes[k - 1], pas);
      }
      g.save();
      g.beginPath();
      g.rect(0, y0, n, pas);
      g.clip();
      gh.save();
      gh.beginPath();
      gh.rect(0, y0, n, pas);
      gh.clip();
      dessinerFil(g, gh, r, n, 0.32 / nb * 8, y0, y0 + pas);
      gh.restore();
      g.restore();
      if (nb <= 2) continue;
      g.fillStyle = TRAIT;
      g.fillRect(0, y0 - 1, n, 2);
      gh.fillStyle = "#101010";
      gh.fillRect(0, y0 - 2, n, 4);
      for (let k = 1; k < coupes.length - 1; k += 1) {
        const x = coupes[k];
        g.fillRect(x - 0.8, y0, 1.6, pas);
        gh.fillRect(x - 1.2, y0, 2.4, pas);
      }
    }
  }, 0.9);
}
export const planches = (base, { debout = false, nb = 8 } = {}) => {
  const t = texturePlanches(debout, nb);
  const m = toon(aFond(base), { map: t.map, relief: t.relief });
  // Si c'est un mur, on le refera planche par planche (voir lames.js).
  m.userData.lames = { sens: debout ? "v" : "h", pas: 2 / nb, clin: false, couleur: base };
  return m;
};

// Des clins : des planches qui se recouvrent. La façade verte, la bleue, la blanche.
function textureClins(nb) {
  return texture(`clins-${nb}`, 3, 2, (g, gh, n) => {
    const r = hasard(613 + nb * 37);
    const pas = n / nb;
    for (let i = 0; i < nb; i += 1) {
      const y0 = i * pas;
      g.fillStyle = neutre(r, NEUTRE, 10, 3);
      g.fillRect(0, y0, n, pas);
      g.fillStyle = TRAIT;
      g.fillRect(0, y0 + pas - 1.2, n, 2.4);
      const d = gh.createLinearGradient(0, y0, 0, y0 + pas);
      d.addColorStop(0, "#606060");
      d.addColorStop(1, "#a0a0a0");
      gh.fillStyle = d;
      gh.fillRect(0, y0, n, pas);
    }
  }, 0.6);
}
export const clins = (base, { nb = 10 } = {}) => {
  const t = textureClins(nb);
  const m = toon(aFond(base), { map: t.map, relief: t.relief });
  m.userData.lames = { sens: "h", pas: 2 / nb, clin: true, couleur: base };
  return m;
};

// Des briques : un rang sur deux décalé, le mortier en retrait, des briques plus cuites que d'autres.
export const briques = (base) => {
  const t = texture("briques", 1.6, 1.2, (g, gh, n) => {
    const r = hasard(271);
    const rangs = 16, cols = 8, h = n / rangs, w = n / cols;
    g.fillStyle = "#8d8074";
    g.fillRect(0, 0, n, n);
    gh.fillStyle = "#282828";
    gh.fillRect(0, 0, n, n);
    for (let y = 0; y < rangs; y += 1) {
      for (let x = -1; x < cols + 1; x += 1) {
        const px = x * w + (y % 2) * w / 2 + 2.5, py = y * h + 2.5;
        g.fillStyle = neutre(r, NEUTRE, 40, 12);
        g.fillRect(px, py, w - 5, h - 5);
        gh.fillStyle = "#b0b0b0";
        gh.fillRect(px + 1, py + 1, w - 7, h - 7);
      }
    }
  }, 1.4);
  return toon(aFond(base), { map: t.map, relief: t.relief });
};

// De l'enduit : une pâte claire, reprise à la truelle, à peine fissurée.
export const enduit = (base) => {
  const t = texture("enduit", 4, 4, (g, gh, n) => {
    const r = hasard(449);
    g.fillStyle = `rgb(${NEUTRE}, ${NEUTRE}, ${NEUTRE})`;
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 240; k += 1) {
      const x = r() * n, y = r() * n, rx = 18 + r() * 90, ry = 10 + r() * 46, a = r() * 3, clair = r() > 0.5, f = 0.03 + r() * 0.05;
      partout(g, n, x, y, 120, () => {
        g.rotate(a);
        g.fillStyle = `rgba(${clair ? "255, 250, 238" : "96, 74, 56"}, ${f})`;
        g.beginPath();
        g.ellipse(0, 0, rx, ry, 0, 0, 7);
        g.fill();
      });
      partout(gh, n, x, y, 120, () => {
        gh.rotate(a);
        gh.fillStyle = `rgba(${clair ? "255, 255, 255" : "0, 0, 0"}, ${f * 1.3})`;
        gh.beginPath();
        gh.ellipse(0, 0, rx, ry, 0, 0, 7);
        gh.fill();
      });
    }
    g.lineCap = gh.lineCap = "round";
    for (let k = 0; k < 6; k += 1) {
      let x = r() * n, y = r() * n;
      const pts = [[x, y]];
      for (let s = 0; s < 6; s += 1) { x += (r() - 0.5) * 60; y += r() * 46; pts.push([x, y]); }
      for (const [ctx, st, l] of [[g, "rgba(60, 40, 28, 0.55)", 1.2], [gh, "#202020", 1.6]]) {
        ctx.strokeStyle = st;
        ctx.lineWidth = l;
        ctx.beginPath();
        pts.forEach(([a1, b1], i) => (i ? ctx.lineTo(a1, b1) : ctx.moveTo(a1, b1)));
        ctx.stroke();
      }
    }
  }, 1);
  return toon(aFond(base), { map: t.map, relief: t.relief });
};

// Des bardeaux : le fond du toit, sous les vrais bardeaux taillés en géométrie (lames.js).
export const tuiles = (base) => {
  const t = texture("bardeaux", 2.4, 2.4, (g, gh, n) => {
    const r = hasard(991);
    const rangs = 12, h = n / rangs;
    for (let y = 0; y < rangs; y += 1) {
      let x = -r() * 40;
      while (x < n) {
        const w = 42 + r() * 70;
        g.fillStyle = neutre(r, NEUTRE, 26, 6);
        g.fillRect(x, y * h, w, h);
        g.fillStyle = TRAIT;
        g.fillRect(x + w - 1, y * h, 2, h);
        x += w;
      }
      g.fillStyle = TRAIT;
      g.fillRect(0, y * h + h - 1.5, n, 3);
    }
  }, 0.5);
  const m = toon(aFond(base), { map: t.map, relief: t.relief, rugueux: 0.9 });
  m.userData.bardeaux = { couleur: base };
  return m;
};
// La matière d'une planche taillée : le fil du bois, et une teinte par planche.
export function matiereLame(m) {
  if (m.userData.matLame) return m.userData.matLame;
  const t = grainBois();
  // 0,7 : les joints des planches, que chaque style encre plus ou moins (voir uLames dans rendu.js).
  const l = toon(m.color.clone(), { map: t.map, relief: t.relief, vertexColors: true, rugueux: m.userData.g?.rugueux?.value ?? 0.72, encreOk: 0.7 });
  l.side = THREE.FrontSide;
  m.userData.matLame = l;
  return l;
}
export function matiereBardeau(m) {
  if (m.userData.matBardeau) return m.userData.matBardeau;
  const t = grainBois();
  const l = toon(m.color.clone(), { map: t.map, relief: t.relief, vertexColors: true, rugueux: m.userData.g?.rugueux?.value ?? 0.72 });
  l.side = THREE.FrontSide;
  m.userData.matBardeau = l;
  return l;
}

export const sable = () => toon("#e6be82");

// Donne à une boîte des coordonnées de texture en mètres (les planches gardent leur taille, quelle que soit la boîte).
export function uvMetres(geo, w, h, d) {
  const uv = geo.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f += 1) {
    for (let v = 0; v < 4; v += 1) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * faces[f][0], uv.getY(i) * faces[f][1]);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// L'encre n'est plus une coque autour des objets : le rendu la tire de la profondeur (voir rendu.js). Ces deux fonctions restent pour ne pas tout réécrire.
export function encrer(mesh) { return mesh; }
export function encrerInstances() { return {}; }

// Ce qui ne bouge pas n'a pas besoin d'être mille objets : on fond tout ce qui partage une matière en un seul, ce qui évite au
// processeur mille appels de dessin par image. Restent à part : les instances, ce qui est marqué userData.vivant (ce qui s'anime)
// et l'auvent du groupe, qui s'efface seul et se fusionne de son côté.
const ATTRIBUTS = [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]];
// Un bruit doux dans l'espace, pour tordre un peu ce qui est construit.
// (Un hachage entier : le sinus de chaque coin coûtait cher, une seconde ou plus au chargement, pour des milliers de planches.)
const hacheCoin = (i, j, k) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function bruit3(x, y, z) {
  const h = hacheCoin;
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), u), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w) - 0.5;
}
const AMPLEUR = 1;
function tordre(geo, m) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).applyMatrix4(m);
    const { x, y, z } = v;
    // Une grande ondulation (le bâtiment a travaillé), et une petite (la charpente n'est pas d'équerre).
    const a = 0.15, b = 0.85;
    v.set(
      bruit3(x * a, y * a, z * a + 3) * 0.14 + bruit3(x * b, y * b, z * b + 7) * 0.03,
      bruit3(x * a + 9, y * a, z * a) * 0.1 + bruit3(x * b + 2, y * b, z * b) * 0.022,
      bruit3(x * a, y * a + 5, z * a) * 0.14 + bruit3(x * b, y * b + 4, z * b) * 0.03,
    ).multiplyScalar(AMPLEUR);
    p.setXYZ(i, p.getX(i) + v.x, p.getY(i) + Math.max(v.y, -p.getY(i) * 0.05), p.getZ(i) + v.z);
  }
}
/* Les jointures en T. Un mur percé est triangulé par earcut : quand plusieurs fenêtres ont le même appui, une arête longe toute
   la rangée et passe sur les coins des autres trous sans s'y arrêter. Les triangles de part et d'autre ne partagent plus leurs sommets ;
   dès que tordre() déplace chaque sommet à sa façon, l'arête reste droite et le coin bouge : une fente s'ouvre le long de l'appui, par où
   l'on voyait l'intérieur éclairé (du « jour dans les murs », capture 57). On coupe chaque arête aux sommets posés dessus.
   geo : sans index. Rend une géométrie sans index, la même s'il n'y avait rien à couper. */
export function sansJointuresEnT(geo) {
  const P = geo.attributes.position, n = P.count;
  const pts = [], vus = new Set();
  for (let i = 0; i < n; i += 1) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    if (!vus.has(k)) { vus.add(k); pts.push(x, y, z); }
  }
  const noms = Object.keys(geo.attributes), attrs = noms.map((nm) => geo.attributes[nm]);
  const lire = (i) => attrs.map((a) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)));
  const entre = (A, B, t) => A.map((v, k) => v.map((x, c) => x + (B[k][c] - x) * t));
  // Pour chaque triangle, ses trois coins et ce qui est posé sur ses arêtes, dans l'ordre du tour.
  const sortie = attrs.map(() => []);
  const pousser = (S) => S.forEach((v, k) => sortie[k].push(...v));
  let coupe = false;
  const sur = [];
  for (let t = 0; t + 2 < n; t += 3) {
    const S = [lire(t), lire(t + 1), lire(t + 2)];
    const bord = [];
    for (let e = 0; e < 3; e += 1) {
      const A = S[e], B = S[(e + 1) % 3], a = A[0], b = B[0];
      bord.push(A);
      const ab0 = b[0] - a[0], ab1 = b[1] - a[1], ab2 = b[2] - a[2], l2 = ab0 * ab0 + ab1 * ab1 + ab2 * ab2;
      if (l2 < 1e-10) continue;
      sur.length = 0;
      for (let q = 0; q < pts.length; q += 3) {
        const q0 = pts[q] - a[0], q1 = pts[q + 1] - a[1], q2 = pts[q + 2] - a[2];
        const s = (q0 * ab0 + q1 * ab1 + q2 * ab2) / l2;
        if (s <= 1e-4 || s >= 1 - 1e-4) continue;
        const d0 = q0 - ab0 * s, d1 = q1 - ab1 * s, d2 = q2 - ab2 * s;
        if (d0 * d0 + d1 * d1 + d2 * d2 < 4e-10) sur.push(s);
      }
      sur.sort((s1, s2) => s1 - s2);
      for (const s of sur) bord.push(entre(A, B, s));
    }
    if (bord.length === 3) { for (const v of S) pousser(v); continue; }
    // Un éventail depuis le milieu du triangle : aucun petit triangle n'est plat, le tour reste dans le même sens.
    coupe = true;
    const M = entre(entre(S[0], S[1], 0.5), S[2], 1 / 3);
    for (let k = 0; k < bord.length; k += 1) { pousser(M); pousser(bord[k]); pousser(bord[(k + 1) % bord.length]); }
  }
  if (!coupe) return geo;
  const g = new THREE.BufferGeometry();
  noms.forEach((nm, k) => g.setAttribute(nm, new THREE.Float32BufferAttribute(sortie[k], attrs[k].itemSize)));
  return g;
}
const gauchir = new THREE.Matrix4(), axeG = new THREE.Vector3();
export function fusionner(racine) {
  racine.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(racine.matrixWorld).invert();
  const relatif = new THREE.Matrix4();
  const lots = new Map(), retires = [];
  const visite = (o) => {
    if (o === racine.userData.auvent || o.userData.vivant) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const cle = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
      // Les planches taillées n'ont que des faces : elles restent telles quelles, sans les gauchir une à une.
      if (!lots.has(cle)) lots.set(cle, { exemple: o, geos: [] });
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      // Les formes percées ou découpées (murs, pignons, battants vitrés) : pas de fente quand on les tord.
      if (o.geometry.type === "ExtrudeGeometry" || o.geometry.type === "ShapeGeometry") geo = sansJointuresEnT(geo);
      // Les poutres, les lisses, les barreaux : chacun posé à la main, jamais tout à fait droit.
      if (!racine.userData.precis) {
        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const t = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].sort((a, b) => a - b);
        // Sauf ce qui porte une peinture : la planche et sa peinture se gauchiraient chacune à sa façon et se couperaient en biais.
        if (!o.userData.lames && !o.userData.peint && t[2] < 7 && t[1] < 0.7 && t[2] > t[1] * 2.2) {
          o.getWorldPosition(axeG);
          const s = Math.sin(axeG.x * 12.9898 + axeG.y * 78.233 + axeG.z * 37.719) * 43758.5453;
          const h1 = s - Math.floor(s), h2 = (h1 * 7.13) % 1, h3 = (h1 * 13.7) % 1;
          const c = bb.getCenter(new THREE.Vector3());
          const k = Math.min(0.012, 0.03 / t[2]);
          gauchir.makeRotationFromEuler(new THREE.Euler((h1 - 0.5) * k, (h2 - 0.5) * k, (h3 - 0.5) * k));
          geo.translate(-c.x, -c.y, -c.z);
          geo.applyMatrix4(gauchir);
          geo.translate(c.x, c.y, c.z);
        }
      }
      geo.applyMatrix4(relatif.multiplyMatrices(inverse, o.matrixWorld));
      if (!racine.userData.precis) tordre(geo, racine.matrixWorld);
      lots.get(cle).geos.push(geo);
      retires.push(o);
    }
    o.children.forEach(visite);
  };
  racine.children.forEach(visite);
  for (const o of retires) o.parent?.remove(o);
  for (const { exemple, geos } of lots.values()) {
    const total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
    const geo = new THREE.BufferGeometry();
    for (const [nom, taille] of ATTRIBUTS) {
      if (nom === "color" && !geos.some((g) => g.attributes.color)) continue;
      const valeurs = new Float32Array(total * taille);
      if (nom === "color") valeurs.fill(1);
      let ici = 0;
      for (const g of geos) {
        const a = g.attributes[nom];
        if (a) for (let i = 0; i < a.count; i += 1) for (let k = 0; k < taille; k += 1) valeurs[ici + i * taille + k] = a.array[i * a.itemSize + k];
        ici += g.attributes.position.count * taille;
      }
      geo.setAttribute(nom, new THREE.BufferAttribute(valeurs, taille));
    }
    const m = new THREE.Mesh(geo, exemple.material);
    m.castShadow = exemple.castShadow;
    m.receiveShadow = exemple.receiveShadow;
    m.renderOrder = exemple.renderOrder;
    m.matrixAutoUpdate = false;
    racine.add(m);
  }
  // Les groupes vidés par la fusion ne servent plus à rien.
  const vide = (o) => {
    for (const c of [...o.children]) vide(c);
    if (o !== racine && o.isGroup && o.children.length === 0 && !o.userData.vivant && o !== racine.userData.auvent) o.parent?.remove(o);
  };
  vide(racine);
  return racine;
}

/* Fondre sans rien changer : ce qui partage une matière (et ses ombres, son rang, ses couches, ses attributs) devient un seul objet, tel quel,
   sans le gauchir ni le tordre comme fusionner. Pour un lieu qui ne l'avait jamais été (la cabane du chemin de Coot's, 237 objets) : il garde
   sa forme exacte, et ne coûte plus que quelques appels de dessin. Restent à part : les instances, ce qui a plusieurs matières, ce qui est vivant. */
export function fusionnerTelQuel(racine) {
  racine.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(racine.matrixWorld).invert();
  const relatif = new THREE.Matrix4();
  const lots = new Map(), retires = [];
  const visite = (o) => {
    if (o.userData.vivant) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.visible) {
      const noms = Object.keys(o.geometry.attributes).sort();
      const cle = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, o.frustumCulled, noms.join("+")].join();
      if (!lots.has(cle)) lots.set(cle, { exemple: o, noms, geos: [] });
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(relatif.multiplyMatrices(inverse, o.matrixWorld));
      lots.get(cle).geos.push(geo);
      retires.push(o);
    }
    o.children.forEach(visite);
  };
  racine.children.forEach(visite);
  for (const { exemple, noms, geos } of lots.values()) {
    if (geos.length < 2) continue;
    const total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
    const geo = new THREE.BufferGeometry();
    for (const nom of noms) {
      const taille = geos[0].attributes[nom].itemSize;
      const valeurs = new Float32Array(total * taille);
      let ici = 0;
      for (const g of geos) {
        const at = g.attributes[nom];
        for (let i = 0; i < at.count; i += 1) for (let c = 0; c < taille; c += 1) valeurs[ici + i * taille + c] = at.getComponent(i, c);
        ici += at.count * taille;
      }
      geo.setAttribute(nom, new THREE.BufferAttribute(valeurs, taille, geos[0].attributes[nom].normalized));
    }
    const m = new THREE.Mesh(geo, exemple.material);
    m.castShadow = exemple.castShadow;
    m.receiveShadow = exemple.receiveShadow;
    m.renderOrder = exemple.renderOrder;
    m.layers.mask = exemple.layers.mask;
    m.frustumCulled = exemple.frustumCulled;
    m.matrixAutoUpdate = false;
    racine.add(m);
    for (const g of geos) g.dispose();
  }
  // Ce qui était seul de sa matière reste tel quel, à sa place.
  const seuls = new Set([...lots.values()].filter((l) => l.geos.length < 2).map((l) => l.exemple));
  for (const o of retires) if (!seuls.has(o)) o.parent?.remove(o);
  const vide = (o) => {
    for (const c of [...o.children]) vide(c);
    if (o !== racine && o.isGroup && o.children.length === 0 && !o.userData.vivant) o.parent?.remove(o);
  };
  vide(racine);
  return racine;
}

// Une lueur douce autour d'une lampe, pour la nuit.
export function lueur(couleur, taille) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const d = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  d.addColorStop(0, couleur);
  d.addColorStop(1, "rgba(255, 180, 90, 0)");
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.scale.setScalar(taille);
  return s;
}

// Du texte peint, sur une planche ou sur une affiche.
export function peinture(largeurPx, hauteurPx, dessine) {
  const c = document.createElement("canvas");
  c.width = largeurPx;
  c.height = hauteurPx;
  dessine(c.getContext("2d"), largeurPx, hauteurPx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 12;
  return t;
}
/* Le papier peint de la salle d'attente de la gare, comme dans l'intro de RDR1 : un fond crème, un treillis de losanges fins, une petite fleur dans chacun.
   Les coordonnées de texture sont en mètres : un motif fait 40 cm. */
let papierLosangesFait = null;
export function papierLosanges() {
  if (papierLosangesFait) return papierLosangesFait;
  const t = peinture(256, 256, (g, W) => {
    g.fillStyle = "#cdb98f";
    g.fillRect(0, 0, W, W);
    g.strokeStyle = "rgba(122, 94, 58, 0.55)";
    g.lineWidth = 3;
    g.beginPath();
    for (const [a, b, c, d] of [[0, W / 2, W / 2, 0], [W / 2, 0, W, W / 2], [W, W / 2, W / 2, W], [W / 2, W, 0, W / 2]]) { g.moveTo(a, b); g.lineTo(c, d); }
    g.stroke();
    g.fillStyle = "rgba(140, 82, 52, 0.7)";
    for (const [x, y] of [[W / 2, W / 2], [0, 0], [W, 0], [0, W], [W, W]]) {
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 4, a, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 0.4, 1 / 0.4);
  papierLosangesFait = t;
  return t;
}
export const POLICE = '"Oswald", Impact, "Arial Narrow", sans-serif';
