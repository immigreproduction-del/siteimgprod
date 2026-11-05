/* Armadillo en 3D — le kit de la région : les matières dessinées en code (planches, tuiles, sable) et les contours d'encre.
   Tous les bâtiments d'Armadillo puiseront ici : c'est ce qui les fera se ressembler, sans image.
   Les textures se répètent en mètres : uvMetres donne aux boîtes des coordonnées en mètres, comme ExtrudeGeometry. */
import * as THREE from "./vendor/three.module.min.js";
import { BRUIT } from "./rendu.js";

export const ENCRE = "#241610";

// Les ombres du dessin : quatre tons fondus, jamais le passage brutal d'un jeu de construction.
export const DEGRADE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([96, 132, 205, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

// Ce que toutes les matières partagent et que le ciel met à jour.
export const GLOB = {
  tBruitG: { value: BRUIT }, uFenetres: { value: 0 }, uLampesG: { value: 0 },
  uCielHaut: { value: new THREE.Color("#6db6ec") }, uCielBas: { value: new THREE.Color("#f6e4c0") }, uSolG: { value: new THREE.Color("#b98a5e") },
  uSoleilDirG: { value: new THREE.Vector3(0, 1, 0) }, uSoleilCG: { value: new THREE.Color("#fff0d6") }, tEnv: { value: null }, uEnvOk: { value: 0 },
};

/* La patine : rien n'est d'un seul ton. Des nuances qui ne se répètent pas, la poussière qui remonte au pied des murs, le bois plus clair où le soleil tape.
   Écrit sur le monde et non sur l'objet : deux planches voisines se ressemblent, deux bâtiments non. */
const PATINE_VS = `
  vec4 pMonde = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    pMonde = instanceMatrix * pMonde;
  #endif
  vMonde = (modelMatrix * pMonde).xyz;
  vNormM = normalize(mat3(modelMatrix) * objectNormal);
`;
const PATINE_FS = `
  {
    vec3 wp = vMonde;
    vec2 q = wp.xz + wp.y * vec2(0.71, 0.37);
    float m1 = texture2D(tBruitG, q * 0.019).r;
    float m2 = texture2D(tBruitG, q * 0.12).g;
    float m3 = texture2D(tBruitG, q * 0.61).b;
    float v = m1 * 0.5 + m2 * 0.32 + m3 * 0.18;
    diffuseColor.rgb *= 0.8 + v * 0.42;
    diffuseColor.rgb *= mix(vec3(1.04, 0.99, 0.94), vec3(0.97, 1.0, 1.03), m2);
    // La poussière au pied des choses, qui monte par endroits.
    float pied = 1.0 - smoothstep(0.02, 1.15, wp.y + (m3 - 0.5) * 1.1 + (m2 - 0.5) * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.39, 0.235), pied * 0.42 * uPied);
    // Ce qui regarde le ciel blanchit un peu au soleil.
    float haut = smoothstep(0.55, 0.95, vNormM.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.06, 1.0) + vec3(0.012), haut * 0.6);
  }
`;
function patiner(mat, pied = 1) {
  const uPied = { value: pied };
  mat.onBeforeCompile = (s) => {
    s.uniforms.tBruitG = GLOB.tBruitG;
    s.uniforms.uPied = uPied;
    s.vertexShader = `varying vec3 vMonde; varying vec3 vNormM;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>\n${PATINE_VS}`);
    s.fragmentShader = `uniform sampler2D tBruitG; uniform float uPied; varying vec3 vMonde; varying vec3 vNormM;\n${s.fragmentShader}`.replace("#include <map_fragment>", `#include <map_fragment>\n${PATINE_FS}`);
  };
  mat.customProgramCacheKey = () => "patine";
  return mat;
}
export const toon = (couleur, opts = {}) => patiner(new THREE.MeshToonMaterial({ color: couleur, gradientMap: DEGRADE, ...opts }));
export const encre = () => new THREE.MeshBasicMaterial({ color: ENCRE, side: THREE.DoubleSide });

/* Le verre : une vitre reflète le ciel selon l'angle, et derrière elle on devine une vraie pièce (on calcule où le regard touche le fond), sombre le jour, chaude le soir, jamais toutes pareilles. */
export function verre(couleurJour = "#2b3b55") {
  const m = new THREE.MeshBasicMaterial({ color: couleurJour });
  m.onBeforeCompile = (s) => {
    for (const k of ["tBruitG", "uFenetres", "uCielHaut", "uCielBas", "uSolG", "uSoleilDirG", "uSoleilCG", "tEnv", "uEnvOk"]) s.uniforms[k] = GLOB[k];
    s.vertexShader = `varying vec3 vMonde; varying vec3 vNormM;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormM = normalize(mat3(modelMatrix) * normal);`);
    s.fragmentShader = `uniform sampler2D tBruitG; uniform samplerCube tEnv; uniform float uFenetres, uEnvOk; uniform vec3 uCielHaut, uCielBas, uSolG, uSoleilDirG, uSoleilCG; varying vec3 vMonde; varying vec3 vNormM;\n${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        vec3 V = normalize(vMonde - cameraPosition);
        vec3 N = normalize(vNormM);
        if (dot(N, V) > 0.0) N = -N;
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
        // Le fond : une pièce de 3,4 m de large et 3 m de haut, 4,2 m derrière la vitre.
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
        vec3 fond = t == tz ? vec3(0.1, 0.09, 0.09) : t == tt.y ? (rd.y < 0.0 ? vec3(0.08, 0.055, 0.04) : vec3(0.05, 0.05, 0.055)) : vec3(0.075, 0.07, 0.075);
        // Un soupçon de meuble ou de rideau au fond, selon la pièce.
        fond *= 0.72 + 0.5 * texture2D(tBruitG, h.xy * 0.13 + id).r;
        float allumee = step(0.2, id) * uFenetres;
        vec3 lampe = vec3(1.0, 0.62, 0.3) * (0.42 + 0.9 * exp(-length((h.xy - S * vec2(0.5, 0.74)) * 0.55)));
        vec3 piece = fond * (1.0 + (1.0 - uFenetres) * 0.2) + fond * lampe * allumee * 26.0 + lampe * allumee * 0.14;
        // Le rideau : une bande claire de chaque côté.
        float bord = smoothstep(0.34, 0.5, abs(fract(cel.x * 2.0 + id) - 0.5));
        piece = mix(piece, (vec3(0.42, 0.36, 0.28) * (0.32 + allumee * 2.6)), bord * step(0.45, id) * 0.72);
        // Ce qu'elle reflète : le ciel au-dessus, le sol en dessous, un éclat de soleil.
        float F = 0.1 + 0.9 * pow(1.0 - max(dot(-V, N), 0.0), 3.5);
        vec3 R = reflect(V, N);
        vec3 reflet = R.y > 0.0 ? mix(uCielBas, uCielHaut, pow(clamp(R.y, 0.0, 1.0), 0.55)) : uSolG * 0.8;
        if (uEnvOk > 0.5) reflet = textureCube(tEnv, R).rgb;
        reflet += uSoleilCG * pow(max(dot(R, uSoleilDirG), 0.0), 240.0) * 6.0;
        // Le verre d'époque n'est pas plat : le reflet ondule.
        float onde = (texture2D(tBruitG, vMonde.xy * 0.33 + vMonde.zz * 0.33).r - 0.5) * 0.34;
        outgoingLight = mix(piece, reflet * (0.72 + onde), clamp(F + onde * 0.25, 0.0, 1.0) * (1.0 - allumee * 0.45));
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

/* Les matières sont peintes une seule fois, en neutre : la couleur vient ensuite de la matière. Dix toiles pour toute la ville, au lieu d'une par teinte. */
export let RESOLUTION = 1024;
export const reglerResolution = (n) => { RESOLUTION = n; };
const caches = new Map();
function texture(cle, largeurM, hauteurM, dessine) {
  if (caches.has(cle)) return caches.get(cle);
  const c = document.createElement("canvas");
  c.width = c.height = RESOLUTION;
  const g = c.getContext("2d");
  const k = RESOLUTION / 1024;
  g.scale(k, k);
  dessine(g, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / largeurM, 1 / hauteurM);
  t.anisotropy = 8;
  caches.set(cle, t);
  return t;
}
// Une teinte neutre, un peu chaude ou un peu froide, un peu claire ou un peu sombre.
const neutre = (r, base = 216, ecart = 26, chaleur = 7) => {
  const l = base + (r() - 0.5) * ecart, ch = (r() - 0.5) * chaleur;
  return `rgb(${Math.round(l + ch)}, ${Math.round(l)}, ${Math.round(l - ch)})`;
};
const aFond = (hex) => { const c = new THREE.Color(hex); c.multiplyScalar(1.3); return c; };

// Un trait d'encre pas tout à fait droit.
function traitMain(g, r, x0, y0, x1, y1, e, couleur = ENCRE) {
  g.strokeStyle = couleur;
  g.lineWidth = e;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  const n = 6;
  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    g.lineTo(x0 + (x1 - x0) * t + (r() - 0.5) * 2.4, y0 + (y1 - y0) * t + (r() - 0.5) * 2.4);
  }
  g.stroke();
}
// Le fil du bois : de longues fibres, deux ou trois nœuds, des griffures claires, des taches sombres.
function filDuBois(g, r, y0, pas, n) {
  for (let k = 0; k < 16; k += 1) {
    const y = y0 + r() * pas, x = r() * n, l = 90 + r() * 420;
    g.strokeStyle = r() > 0.28 ? `rgba(50, 28, 14, ${0.06 + r() * 0.16})` : `rgba(255, 244, 222, ${0.08 + r() * 0.15})`;
    g.lineWidth = 0.9 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + l * 0.3, y + (r() - 0.5) * 7, x + l * 0.7, y + (r() - 0.5) * 7, x + l, y + (r() - 0.5) * 4);
    g.stroke();
  }
  if (r() < 0.32) {
    const x = r() * n, y = y0 + pas * (0.3 + r() * 0.4), rx = 7 + r() * 11, ry = Math.min(pas * 0.28, 3 + r() * 5);
    g.fillStyle = "rgba(60, 32, 16, 0.55)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
    g.strokeStyle = "rgba(50, 26, 12, 0.45)";
    g.lineWidth = 1.2;
    for (const f of [1.5, 2.1, 2.8]) {
      g.beginPath();
      g.ellipse(x, y, rx * f, ry * f, 0, 0, 7);
      g.stroke();
    }
  }
  // Le bois gris à la longue, là où l'eau a coulé.
  for (let k = 0; k < 2; k += 1) {
    if (r() > 0.55) continue;
    const x = r() * n, l = 50 + r() * 180;
    const d = g.createLinearGradient(x, 0, x + l, 0);
    const clair = r() > 0.5;
    const c = clair ? "255, 245, 225" : "30, 16, 8";
    d.addColorStop(0, `rgba(${c}, 0)`);
    d.addColorStop(0.5, `rgba(${c}, ${clair ? 0.13 : 0.14})`);
    d.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = d;
    g.fillRect(x, y0 + 2, l, pas - 4);
  }
}

// Des planches : un ton par planche, du fil dans le bois, les joints à l'encre, la lumière sur l'arête, quelques clous aux aboutements.
function texturePlanches(debout, nb) {
  return texture(`planches-${debout}-${nb}`, debout ? 2 : 4, debout ? 4 : 2, (g, n) => {
    const r = hasard(nb * 131 + (debout ? 7 : 3));
    const pas = n / nb;
    if (debout) { g.translate(n, 0); g.rotate(Math.PI / 2); }
    for (let i = 0; i < nb; i += 1) {
      const y0 = i * pas;
      // Une planche est faite de deux ou trois longueurs, chacune son ton.
      const coupes = [0];
      for (let k = 0, x = 120 + r() * 300; x < n - 60; k += 1, x += 280 + r() * 500) coupes.push(x);
      coupes.push(n);
      for (let k = 1; k < coupes.length; k += 1) {
        g.fillStyle = neutre(r);
        g.fillRect(coupes[k - 1], y0, coupes[k] - coupes[k - 1], pas);
      }
      filDuBois(g, r, y0, pas, n);
      // L'arête du haut prend la lumière, le bas s'assombrit.
      g.fillStyle = "rgba(255, 248, 232, 0.2)";
      g.fillRect(0, y0 + 2, n, 2.5);
      const d = g.createLinearGradient(0, y0 + pas * 0.62, 0, y0 + pas);
      d.addColorStop(0, "rgba(30, 14, 6, 0)");
      d.addColorStop(1, "rgba(30, 14, 6, 0.3)");
      g.fillStyle = d;
      g.fillRect(0, y0 + pas * 0.62, n, pas * 0.38);
      traitMain(g, r, 0, y0, n, y0, 3.4 + r() * 2.2);
      for (let k = 1; k < coupes.length - 1; k += 1) {
        const x = coupes[k];
        traitMain(g, r, x, y0, x + (r() - 0.5) * 3, y0 + pas, 2.6);
        g.fillStyle = "rgba(22, 11, 6, 0.85)";
        for (const dx of [11, -11]) for (const t of [0.26, 0.74]) {
          g.beginPath();
          g.arc(x + dx, y0 + pas * t, 2.4, 0, 7);
          g.fill();
        }
      }
    }
  });
}
export const planches = (base, { debout = false, nb = 8 } = {}) => toon(aFond(base), { map: texturePlanches(debout, nb) });

// Des clins : des planches qui se recouvrent, l'ombre sous chacune, la peinture usée aux bords. La façade verte, la bleue, la blanche.
function textureClins(nb) {
  return texture(`clins-${nb}`, 3, 2, (g, n) => {
    const r = hasard(613 + nb * 37);
    const pas = n / nb;
    for (let i = 0; i < nb; i += 1) {
      const y0 = i * pas;
      g.fillStyle = neutre(r, 218, 14, 3);
      g.fillRect(0, y0, n, pas);
      const d = g.createLinearGradient(0, y0, 0, y0 + pas);
      d.addColorStop(0, "rgba(255, 250, 235, 0.26)");
      d.addColorStop(0.2, "rgba(255, 250, 235, 0)");
      d.addColorStop(0.72, "rgba(24, 12, 8, 0)");
      d.addColorStop(1, "rgba(24, 12, 8, 0.46)");
      g.fillStyle = d;
      g.fillRect(0, y0, n, pas);
      // Le coup de pinceau et le fil sous la peinture.
      for (let k = 0; k < 7; k += 1) {
        const y = y0 + r() * pas, x = r() * n, l = 70 + r() * 260;
        g.strokeStyle = r() > 0.4 ? `rgba(40, 24, 14, ${0.05 + r() * 0.1})` : `rgba(255, 248, 230, ${0.05 + r() * 0.1})`;
        g.lineWidth = 1 + r() * 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + l, y + (r() - 0.5) * 3);
        g.stroke();
      }
      // La peinture écaillée : le bois nu apparaît par plaques.
      for (let k = 0; k < 3; k += 1) {
        if (r() > 0.6) continue;
        const x = r() * n, y = y0 + r() * pas * 0.7, w = 12 + r() * 60, h = 2 + r() * 7;
        g.fillStyle = "rgba(92, 58, 34, 0.5)";
        g.fillRect(x, y, w, h);
      }
      traitMain(g, r, 0, y0 + pas - 1, n, y0 + pas - 1, 3.2 + r() * 1.6);
      if (r() < 0.65) {
        const x = r() * n;
        traitMain(g, r, x, y0, x, y0 + pas, 2.6);
      }
    }
  });
}
export const clins = (base, { nb = 10 } = {}) => toon(aFond(base), { map: textureClins(nb) });

// Des briques : un rang sur deux décalé, le mortier à l'encre pâle, des briques plus cuites que d'autres.
export const briques = (base) => toon(aFond(base), {
  map: texture("briques", 1.6, 1.2, (g, n) => {
    const r = hasard(271);
    const rangs = 16, cols = 8, h = n / rangs, w = n / cols;
    g.fillStyle = "#6a5c50";
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < rangs; y += 1) {
      for (let x = -1; x < cols + 1; x += 1) {
        const px = x * w + (y % 2) * w / 2 + 2.5, py = y * h + 2.5;
        g.fillStyle = neutre(r, 210, 52, 14);
        g.fillRect(px, py, w - 5, h - 5);
        g.fillStyle = "rgba(255, 240, 220, 0.16)";
        g.fillRect(px, py, w - 5, 2.2);
        g.fillStyle = "rgba(30, 14, 8, 0.25)";
        g.fillRect(px, py + h - 7.5, w - 5, 2.5);
        if (r() > 0.6) {
          g.fillStyle = `rgba(40, 20, 12, ${r() * 0.2})`;
          g.fillRect(px + r() * w * 0.6, py + r() * h * 0.5, 5 + r() * 18, 2 + r() * 7);
        }
      }
    }
  }),
});

// De l'enduit : une pâte claire, reprise à la truelle, fissurée, qui laisse voir sa brique par endroits.
export const enduit = (base) => toon(aFond(base), {
  map: texture("enduit", 4, 4, (g, n) => {
    const r = hasard(449);
    g.fillStyle = "#d8d8d8";
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 110; k += 1) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255, 250, 238" : "86, 64, 46"}, ${0.03 + r() * 0.09})`;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 18 + r() * 110, 10 + r() * 60, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.lineCap = "round";
    for (let k = 0; k < 8; k += 1) {
      let x = r() * n, y = r() * n;
      g.strokeStyle = "rgba(45, 28, 18, 0.62)";
      g.lineWidth = 2 + r();
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 7; s += 1) { x += (r() - 0.5) * 66; y += r() * 52; g.lineTo(x, y); }
      g.stroke();
    }
    // Là où l'enduit est tombé, la brique apparaît.
    for (let k = 0; k < 3; k += 1) {
      const x = r() * n * 0.9, y = r() * n * 0.9, w = 46 + r() * 60, h = 24 + r() * 30;
      g.fillStyle = "#b07a5c";
      g.fillRect(x, y, w, h);
      g.strokeStyle = ENCRE;
      g.lineWidth = 2.6;
      g.strokeRect(x, y, w, h);
      g.lineWidth = 1.6;
      g.beginPath();
      for (let yy = y + 11; yy < y + h; yy += 11) { g.moveTo(x, yy); g.lineTo(x + w, yy); }
      g.stroke();
    }
  }),
});

// Des bardeaux : des rangs décalés, de largeurs inégales, un ton par bardeau, certains plus clairs, l'ombre sous chaque rang.
export const tuiles = (base) => toon(aFond(base), {
  map: texture("bardeaux", 2.4, 2.4, (g, n) => {
    const r = hasard(991);
    const rangs = 11, h = n / rangs;
    for (let y = 0; y < rangs; y += 1) {
      let x = -r() * 40;
      while (x < n) {
        const w = 42 + r() * 70;
        const clair = r();
        g.fillStyle = neutre(r, clair > 0.86 ? 248 : clair < 0.12 ? 150 : 205, 34, 8);
        g.fillRect(x, y * h, w, h + 2);
        for (let k = 0; k < 4; k += 1) {
          const fx = x + r() * w;
          g.strokeStyle = `rgba(30, 16, 10, ${0.1 + r() * 0.18})`;
          g.lineWidth = 1 + r();
          g.beginPath();
          g.moveTo(fx, y * h);
          g.lineTo(fx + (r() - 0.5) * 3, y * h + h);
          g.stroke();
        }
        traitMain(g, r, x + w, y * h, x + w + (r() - 0.5) * 2, y * h + h, 2.6);
        x += w;
      }
      const d = g.createLinearGradient(0, y * h + h * 0.55, 0, y * h + h);
      d.addColorStop(0, "rgba(20, 10, 6, 0)");
      d.addColorStop(1, "rgba(20, 10, 6, 0.42)");
      g.fillStyle = d;
      g.fillRect(0, y * h + h * 0.55, n, h * 0.45);
      traitMain(g, r, 0, y * h + h - 1, n, y * h + h - 1, 3.2);
    }
  }),
});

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
const ATTRIBUTS = [["position", 3], ["normal", 3], ["uv", 2]];
// Un bruit doux dans l'espace, pour tordre un peu ce qui est construit.
function bruit3(x, y, z) {
  const h = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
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
      if (!lots.has(cle)) lots.set(cle, { exemple: o, geos: [] });
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      // Les poutres, les lisses, les barreaux : chacun posé à la main, jamais tout à fait droit.
      if (!racine.userData.precis) {
        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const t = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].sort((a, b) => a - b);
        if (t[2] < 7 && t[1] < 0.7 && t[2] > t[1] * 2.2) {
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
      const valeurs = new Float32Array(total * taille);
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
  t.anisotropy = 8;
  return t;
}
export const POLICE = '"Oswald", Impact, "Arial Narrow", sans-serif';
