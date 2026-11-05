/* Armadillo en 3D — le sol et le relief. Une seule matière pour tout, écrite sur le monde : le sable peint dans la ville et jusqu'à l'horizon, les routes, les lits à sec, les falaises rose saumon et leurs strates.
   La toile fine de la ville dit où sont les rues et les ornières ; la grande carte dit où passent les routes et la voie dans le désert. Le maillage : une grille serrée autour de la ville, puis des anneaux, de plus en plus larges, jusqu'à 7 km. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import * as R from "./relief.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- ce qui est peint
// Le grain du sable, en multiplication autour de 1 : des traînées de pinceau, des taches, des tirets d'encre, de tout petits cailloux, des gerçures. Il se répète, mais deux fois à deux échelles : ça ne se voit pas.
function peintureGrain() {
  const n = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  const r = hasard(8821);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, n, n);
  const partout = (x, y, dessine) => {
    // Pour que le motif se raccorde, chaque tache se dessine aussi de l'autre côté.
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      if (x + ox < -220 || x + ox > n + 220 || y + oy < -220 || y + oy > n + 220) continue;
      g.save();
      g.translate(x + ox, y + oy);
      dessine();
      g.restore();
    }
  };
  // De grandes taches très douces.
  for (let i = 0; i < 90; i += 1) {
    const x = r() * n, y = r() * n, rx = 80 + r() * 150, ry = 26 + r() * 60, a = r() * 0.5 - 0.25, v = r() > 0.5;
    partout(x, y, () => {
      g.rotate(a);
      g.scale(1, ry / rx);
      const d = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      d.addColorStop(0, v ? "rgba(255, 240, 215, 0.22)" : "rgba(70, 35, 15, 0.2)");
      d.addColorStop(1, "rgba(128, 128, 128, 0)");
      g.fillStyle = d;
      g.fillRect(-rx, -rx, rx * 2, rx * 2);
    });
  }
  // Les coups de pinceau, longs et fins : le vent et la main.
  g.lineCap = "round";
  for (let i = 0; i < 620; i += 1) {
    const x = r() * n, y = r() * n, l = 40 + r() * 190, a = (r() - 0.5) * 0.5, v = r(), e = 1.5 + r() * 7;
    const c1 = v < 0.5 ? `rgba(255, 228, 185, ${0.05 + r() * 0.12})` : `rgba(82, 42, 18, ${0.05 + r() * 0.12})`;
    partout(x, y, () => {
      g.rotate(a);
      g.strokeStyle = c1;
      g.lineWidth = e;
      g.beginPath();
      g.moveTo(-l / 2, 0);
      g.quadraticCurveTo(0, (v - 0.5) * 14, l / 2, 0);
      g.stroke();
    });
  }
  // Les petits tirets d'encre, ceux qu'on voit sur tous les dessins.
  for (let i = 0; i < 520; i += 1) {
    const x = r() * n, y = r() * n, l = 4 + r() * 22, a = (r() - 0.5) * 0.7, e = 1.2 + r() * 2;
    partout(x, y, () => {
      g.rotate(a);
      g.strokeStyle = `rgba(52, 26, 12, ${0.28 + r() * 0.32})`;
      g.lineWidth = e;
      g.beginPath();
      g.moveTo(-l / 2, 0);
      g.lineTo(l / 2, (r() - 0.5) * 3);
      g.stroke();
    });
  }
  // Les points et le sable clair.
  for (let i = 0; i < 3400; i += 1) {
    const x = r() * n, y = r() * n, s = 0.7 + r() * 2.2, clair = r() > 0.45;
    g.fillStyle = clair ? `rgba(255, 235, 200, ${0.2 + r() * 0.3})` : `rgba(56, 28, 14, ${0.2 + r() * 0.42})`;
    g.fillRect(x, y, s, s * (0.6 + r() * 0.5));
  }
  for (let i = 0; i < 260; i += 1) {
    const x = r() * n, y = r() * n, rx = 1.6 + r() * 5, ry = rx * (0.4 + r() * 0.3);
    g.fillStyle = `rgba(44, 22, 12, ${0.25 + r() * 0.4})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.4, 0, 7);
    g.fill();
    g.fillStyle = "rgba(255, 238, 210, 0.22)";
    g.fillRect(x - rx * 0.4, y - ry - 1, rx * 0.9, 1.2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 12;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/* La ville, vue de dessus, à 14 pixels par mètre : le rouge dit la route (plus sombre, plus tassée), le vert dit les ornières et les traces, le bleu l'herbe rase, l'alpha ne sert pas. */
const VILLE_X = 160, VILLE_Z = 120;
function peintureVille() {
  const w = 4096, h = Math.round((w * VILLE_Z) / VILLE_X);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const t = c.getContext("2d", { willReadFrequently: false });
  const k = w / (VILLE_X * 2);
  t.fillStyle = "#000";
  t.fillRect(0, 0, w, h);
  t.setTransform(k, 0, 0, k, VILLE_X * k, VILLE_Z * k);
  t.lineCap = t.lineJoin = "round";
  t.globalCompositeOperation = "lighter";
  const r = hasard(315);
  const chemin = (pts, largeur, style) => {
    t.strokeStyle = style;
    t.lineWidth = largeur;
    t.beginPath();
    pts.forEach(([x, z], i) => (i ? t.lineTo(x, z) : t.moveTo(x, z)));
    t.stroke();
  };
  // Les rues : un bord flou, un cœur tassé.
  const chemins = P.CHEMINS.map((ch) => ({ l: ch.l * S, p: prolonger(ch.p).map(([x, y]) => M(x, y)) }));
  for (const ch of chemins) {
    t.filter = `blur(${Math.round(k * 1.6)}px)`;
    chemin(ch.p, ch.l + 4, "rgba(150, 0, 0, 1)");
    t.filter = "none";
  }
  // Les routes qui s'en vont.
  for (const ro of R.LIGNES.ROUTES) {
    t.filter = `blur(${Math.round(k * 1.2)}px)`;
    chemin(ro.p, ro.l + 1, "rgba(120, 0, 0, 1)");
    t.filter = "none";
  }
  // Les ornières : deux tirets parallèles, comme les traces de roues du dessin. On en met plusieurs, qui se croisent un peu.
  const traces = (pts, ecart, nb) => {
    for (let n = 0; n < nb; n += 1) {
      const dec = (r() - 0.5) * ecart * 2.6;
      for (const cote of [-1, 1]) {
        for (let i = 1; i < pts.length; i += 1) {
          const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
          const L = Math.hypot(bx - ax, bz - az);
          const nx = -(bz - az) / L, nz = (bx - ax) / L;
          const ph = r() * 7;
          for (let s = 0; s < L; s += 0.42 + r() * 0.2) {
            const u = s / L;
            const ond = Math.sin(s * 0.09 + ph) * 0.55;
            const x = ax + (bx - ax) * u + nx * (dec + ond + cote * 0.78), z = az + (bz - az) * u + nz * (dec + ond + cote * 0.78);
            if (r() < 0.2) continue;
            const a = Math.atan2(bz - az, bx - ax) + (r() - 0.5) * 0.5;
            t.save();
            t.translate(x, z);
            t.rotate(a);
            t.fillStyle = `rgba(0, ${Math.round(110 + r() * 110)}, 0, 1)`;
            t.fillRect(-0.13, -0.05, 0.22 + r() * 0.12, 0.08 + r() * 0.05);
            t.restore();
          }
        }
      }
    }
  };
  // La grande rue a beaucoup roulé.
  const grande = chemins[0].p;
  traces(grande, 2.6, 5);
  for (let i = 1; i < chemins.length; i += 1) traces(chemins[i].p, chemins[i].l * 0.16, 2);
  for (const ro of R.LIGNES.ROUTES) traces(ro.p.filter(([x, z]) => Math.abs(x) < 170 && Math.abs(z) < 130), ro.l * 0.2, 2);
  // Les sabots et les bottes, partout dans les rues.
  for (const ch of chemins) {
    for (let i = 1; i < ch.p.length; i += 1) {
      const [ax, az] = ch.p[i - 1], [bx, bz] = ch.p[i];
      const L = Math.hypot(bx - ax, bz - az);
      for (let n = 0; n < L * ch.l * 0.34; n += 1) {
        const u = r(), d = (r() - 0.5) * ch.l * 0.9;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        const x = ax + (bx - ax) * u + nx * d, z = az + (bz - az) * u + nz * d;
        t.fillStyle = `rgba(0, ${Math.round(60 + r() * 90)}, 0, 1)`;
        t.beginPath();
        t.ellipse(x, z, 0.05 + r() * 0.06, 0.04 + r() * 0.04, r() * 3, 0, 7);
        t.fill();
      }
    }
  }
  // L'herbe rase là où le plan en met, et au pied de ce qui ne bouge pas.
  t.filter = `blur(${Math.round(k * 1.4)}px)`;
  for (const he of P.HERBES) {
    const [x, z] = M(he.x, he.y);
    t.fillStyle = "rgba(0, 0, 160, 1)";
    t.beginPath();
    t.ellipse(x, z, he.rx * S, he.ry * S, 0, 0, 7);
    t.fill();
  }
  t.filter = "none";
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalCompositeOperation = "source-over";
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
function prolonger(p) {
  const out = [...p];
  const bord = ([x, y]) => x <= 0 || y <= 0 || x >= LARGEUR || y >= HAUTEUR;
  const [a, b] = [p[0], p[1]], [y, z] = [p.at(-2), p.at(-1)];
  if (bord(a)) out.unshift([a[0] + (a[0] - b[0]) * 0.4, a[1] + (a[1] - b[1]) * 0.4]);
  if (bord(z)) out.push([z[0] + (z[0] - y[0]) * 0.4, z[1] + (z[1] - y[1]) * 0.4]);
  return out;
}
/* Le pays, sur 3 km de côté : les routes (rouge), le ballast de la voie (vert), les lits à sec (bleu). */
const CARTE = 1500;
function peintureCarte() {
  const n = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const t = c.getContext("2d");
  const k = n / (CARTE * 2);
  t.fillStyle = "#000";
  t.fillRect(0, 0, n, n);
  t.setTransform(k, 0, 0, k, CARTE * k, CARTE * k);
  t.lineCap = t.lineJoin = "round";
  t.globalCompositeOperation = "lighter";
  const trace = (p, l, style, flou = 1) => {
    t.filter = `blur(${flou}px)`;
    t.strokeStyle = style;
    t.lineWidth = l;
    t.beginPath();
    p.forEach(([x, z], i) => (i ? t.lineTo(x, z) : t.moveTo(x, z)));
    t.stroke();
    t.filter = "none";
  };
  for (const ro of R.LIGNES.ROUTES) trace(ro.p, ro.l, "rgb(200, 0, 0)");
  trace(R.LIGNES.VOIE, 7, "rgb(0, 220, 0)");
  for (const a of R.LIGNES.ARROYOS) trace(a.p, a.l * 2.4, "rgb(0, 0, 200)", 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------------------- la matière
const SOL_VS = `
  vec4 pMonde = vec4(transformed, 1.0);
  vMonde = (modelMatrix * pMonde).xyz;
  vNormM = normalize(mat3(modelMatrix) * objectNormal);
`;
const SOL_FS = /* glsl */`
  {
    vec3 wp = vMonde;
    vec3 Nw = normalize(vNormM);
    vec2 xz = wp.xz;
    float d = length(wp - cameraPosition);
    // Quatre nuages de couleur à quatre échelles, pour que le sable ne soit jamais d'un seul ton.
    float n1 = texture2D(tBruitG, xz * 0.0013).r;
    float n2 = texture2D(tBruitG, xz * 0.0061 + 0.31).g;
    float n3 = texture2D(tBruitG, xz * 0.031 + 0.67).b;
    float n4 = texture2D(tBruitG, xz * 0.17 + 0.13).a;
    vec3 c = mix(cOrange, cOcre, smoothstep(0.32, 0.68, n1));
    c = mix(c, cRouge, smoothstep(0.52, 0.8, n2) * 0.55);
    c = mix(c, cPale, smoothstep(0.56, 0.8, n3 * 0.6 + n1 * 0.4) * 0.42);

    // Le grain : le même dessin, deux fois, à deux tailles, tourné.
    vec3 g1 = texture2D(tGrain, xz / 11.0).rgb;
    vec2 q2 = vec2(xz.x * 0.82 - xz.y * 0.57, xz.x * 0.57 + xz.y * 0.82);
    vec3 g2 = texture2D(tGrain, q2 / 27.0 + 0.37).rgb;
    float fonduPres = 1.0 - smoothstep(60.0, 300.0, d);
    vec3 grain = mix(g2 * 2.0, g1 * g2 * 4.0, fonduPres);
    c *= mix(vec3(1.0), grain, 0.9);

    // Le creux et la bosse, éclairés selon le soleil : de faux reliefs, tout petits, sans aucun sommet de plus.
    vec2 s2 = uSoleilDirG.xz * 0.05;
    float b0 = dot(g1, vec3(0.33));
    float b1 = dot(texture2D(tGrain, (xz + s2) / 11.0).rgb, vec3(0.33));
    c *= 1.0 + clamp((b1 - b0) * 2.6, -0.16, 0.16) * fonduPres;

    // Dans la ville et le pays : les rues, les ornières, les routes, la voie, les lits à sec.
    vec2 uvV = xz / vec2(320.0, 240.0) + 0.5;
    vec3 v = vec3(0.0);
    if (uvV.x > 0.0 && uvV.x < 1.0 && uvV.y > 0.0 && uvV.y < 1.0) {
      v = texture2D(tVille, vec2(uvV.x, 1.0 - uvV.y)).rgb;
      vec2 bordV = min(uvV, 1.0 - uvV) * 12.0;
      v *= clamp(min(bordV.x, bordV.y), 0.0, 1.0);
    }
    vec3 ca = texture2D(tCarte, vec2(xz.x / 3000.0 + 0.5, 0.5 - xz.y / 3000.0)).rgb;
    float route = max(v.r, ca.r * 0.92);
    // La terre tassée : plus claire, moins rouge ; le bord un peu sale.
    c = mix(c, c * vec3(0.9, 0.84, 0.76) + vec3(0.016, 0.012, 0.006), route * 0.72);
    c *= 1.0 - smoothstep(0.05, 0.7, route) * (1.0 - smoothstep(0.7, 1.0, route)) * 0.1;
    // Les traces de roues : de petits tirets très sombres, comme à l'encre.
    c = mix(c, vec3(0.135, 0.06, 0.03), smoothstep(0.2, 0.85, v.g) * 0.78);
    // L'herbe rase.
    c = mix(c, c * vec3(0.8, 0.86, 0.48), v.b * (0.3 + n4 * 0.5));
    // Le lit à sec : des galets clairs, du sable blanc.
    float lit = ca.b;
    if (lit > 0.01) {
      float galets = smoothstep(0.42, 0.62, texture2D(tBruitG, xz * 0.38).g);
      c = mix(c, mix(cPale * 1.05, cPale * 0.68, galets), lit * 0.72);
    }
    // Le ballast : des cailloux gris dans le sable.
    float ballast = smoothstep(0.1, 0.5, ca.g);
    if (ballast > 0.0) {
      float pierres = texture2D(tBruitG, xz * 1.9).r;
      c = mix(c, mix(vec3(0.27, 0.22, 0.19), vec3(0.08, 0.055, 0.05), step(0.54, pierres)), ballast * 0.85);
    }

    // Au loin, la terre se couvre de petits points de maquis : la flore s'arrête, pas l'impression.
    float maquis = smoothstep(0.58, 0.68, texture2D(tBruitG, xz * 0.13).b * 0.65 + n3 * 0.35);
    c = mix(c, vec3(0.18, 0.2, 0.07), maquis * smoothstep(240.0, 700.0, d) * 0.5 * (1.0 - route));

    // La roche, dès que ça monte raide. Des strates selon la hauteur, qui ondulent, coupées de fentes verticales.
    float roche = smoothstep(0.86, 0.6, Nw.y + (n3 - 0.5) * 0.12);
    if (roche > 0.001) {
      // Les couches restent presque à plat : c'est ce qui fait une falaise de grès, pas un dessin de chevrons.
      float y = wp.y + (texture2D(tBruitG, xz * 0.0028).r - 0.5) * 26.0 + (n3 - 0.5) * 1.1;
      float bande = fract(y * 0.021);
      float bande2 = fract(y * 0.067 + 0.3);
      float bande3 = fract(y * 0.23);
      vec3 st = mix(cStrate1, cStrate2, smoothstep(0.26, 0.3, bande) * (1.0 - smoothstep(0.62, 0.66, bande)));
      st = mix(st, cStrate3, smoothstep(0.82, 0.86, bande) * 0.8);
      st *= 0.88 + 0.24 * smoothstep(0.3, 0.34, bande2) * (1.0 - smoothstep(0.7, 0.74, bande2));
      st *= 1.0 - 0.2 * smoothstep(0.0, 0.05, bande3) * (1.0 - smoothstep(0.05, 0.12, bande3)) * (1.0 - smoothstep(500.0, 1800.0, d));
      // Les fentes : de longs traits verticaux, l'érosion.
      vec2 qv = vec2((wp.x + wp.z) * 0.05, wp.y * 0.0032);
      float fente = texture2D(tBruitG, qv).r * 0.7 + texture2D(tBruitG, qv * vec2(3.1, 1.4) + 0.2).g * 0.3;
      st *= mix(0.62, 1.12, smoothstep(0.28, 0.58, fente));
      st = mix(st, vec3(0.1, 0.035, 0.03), smoothstep(0.022, 0.0, abs(fente - 0.47)) * (1.0 - smoothstep(350.0, 1100.0, d)) * 0.75);
      c = mix(c, st, roche);
    } else {
      // Les éboulis et les pierres au pied des pentes.
      float ebouli = smoothstep(0.98, 0.9, Nw.y);
      if (ebouli > 0.0) c = mix(c, c * vec3(0.84, 0.72, 0.68), ebouli * smoothstep(0.42, 0.56, n4) * 0.75);
    }
    // Le dessus des mesas : de la terre plus claire, tachée de maquis.
    float hautP = smoothstep(32.0, 58.0, wp.y) * smoothstep(0.9, 0.97, Nw.y);
    if (hautP > 0.0) {
      c = mix(c, cPale * vec3(0.92, 0.82, 0.7), hautP * 0.5);
      float t = smoothstep(0.55, 0.66, texture2D(tBruitG, xz * 0.05).g * 0.6 + n3 * 0.4);
      c = mix(c, vec3(0.2, 0.22, 0.06), hautP * t * 0.72);
    }
    diffuseColor.rgb = c;
  }
`;

export function terrain(qualite = { nom: "Haute" }) {
  const g = new THREE.Group();
  g.name = "terrain";
  const U = {
    tGrain: { value: peintureGrain() }, tVille: { value: peintureVille() }, tCarte: { value: peintureCarte() },
    cOrange: { value: new THREE.Color("#dc8f4c") }, cOcre: { value: new THREE.Color("#e4a95a") }, cRouge: { value: new THREE.Color("#c9713e") }, cPale: { value: new THREE.Color("#e9c189") },
    cStrate1: { value: new THREE.Color("#c9573c") }, cStrate2: { value: new THREE.Color("#e77f5e") }, cStrate3: { value: new THREE.Color("#a33f2e") },
  };
  const uPatch = { value: new THREE.Vector3(0, 0, 0) };
  const mat = K.toon("#ffffff");
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { tBruitG: K.GLOB.tBruitG, uSoleilDirG: K.GLOB.uSoleilDirG, uPatch });
    s.vertexShader = `attribute float aDessous; uniform vec3 uPatch; varying vec3 vMonde; varying vec3 vNormM;\n${s.vertexShader}`
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      // Sous le morceau de terrain fin qui suit le perso, le terrain grossier s'efface vers le bas.
      if (aDessous > 0.5 && max(abs(position.x - uPatch.x), abs(position.z - uPatch.y)) < uPatch.z) transformed.y -= 3.0;`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${SOL_VS}`);
    s.fragmentShader = `uniform sampler2D tBruitG, tGrain, tVille, tCarte; uniform vec3 uSoleilDirG, cOrange, cOcre, cRouge, cPale, cStrate1, cStrate2, cStrate3; varying vec3 vMonde; varying vec3 vNormM;\n${s.fragmentShader}`.replace("#include <map_fragment>", SOL_FS);
  };
  mat.customProgramCacheKey = () => "sol-peint";

  const ajoute = (positions, index, dessous = 1) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aDessous", new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(dessous), 1));
    geo.setIndex(index);
    const nor = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], z = positions[i + 2];
      const e = Math.max(0.8, Math.hypot(x, z) * 0.006);
      const hx = R.hauteurPourMaillage(x + e, z) - R.hauteurPourMaillage(x - e, z), hz = R.hauteurPourMaillage(x, z + e) - R.hauteurPourMaillage(x, z - e);
      const n = Math.hypot(hx, 2 * e, hz);
      nor[i] = -hx / n;
      nor[i + 1] = 2 * e / n;
      nor[i + 2] = -hz / n;
    }
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    g.add(m);
    return m;
  };

  // La grille de la ville.
  const X = 150, Z = 112, PAS = qualite.ao === 0 ? 3 : 2;
  const nx = Math.round((2 * X) / PAS), nz = Math.round((2 * Z) / PAS);
  {
    const p = new Float32Array((nx + 1) * (nz + 1) * 3);
    let k = 0;
    for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) {
      const x = -X + i * PAS, z = -Z + j * PAS;
      p[k++] = x;
      p[k++] = R.hauteurPourMaillage(x, z);
      p[k++] = z;
    }
    const idx = [];
    for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) {
      const a = i + j * (nx + 1), b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    ajoute(p, idx);
  }

  // Les anneaux, découpés en secteurs pour que la carte graphique n'en dessine que ce qui est devant nous.
  const SECTEURS = 24;
  const PARTS = qualite.ao === 0 ? 300 : qualite.ao >= 16 ? 760 : 520;
  const pasA = (Math.PI * 2) / PARTS;
  const anneaux = [90];
  while (anneaux.at(-1) < 7200) anneaux.push(anneaux.at(-1) * (1 + pasA));
  // Sous la grille de la ville, les anneaux plongent : la grille passe devant, le raccord ne se voit pas.
  const yAnneau = (x, z) => {
    const dentro = Math.abs(x) < X - 3 && Math.abs(z) < Z - 3;
    return R.hauteurPourMaillage(x, z) - (dentro ? 1.2 : 0);
  };
  const parS = Math.ceil(PARTS / SECTEURS);
  for (let s = 0; s < SECTEURS; s += 1) {
    const iA = s * parS, iB = Math.min(PARTS, (s + 1) * parS);
    const n = iB - iA, m = anneaux.length;
    const p = new Float32Array((n + 1) * m * 3);
    let k = 0;
    for (let j = 0; j < m; j += 1) {
      for (let i = 0; i <= n; i += 1) {
        const a = (iA + i) * pasA, r = anneaux[j];
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        p[k++] = x;
        p[k++] = yAnneau(x, z);
        p[k++] = z;
      }
    }
    const idx = [];
    for (let j = 0; j < m - 1; j += 1) for (let i = 0; i < n; i += 1) {
      const a = i + j * (n + 1), b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    ajoute(p, idx);
  }

  /* Le terrain fin : une grille qui suit le perso, refaite peu à peu quand il s'éloigne. De loin, les anneaux suffisent ; de près, on marche sur un sol détaillé partout, pas seulement en ville. */
  const CASES = qualite.ao === 0 ? 120 : 240, COTE = qualite.ao === 0 ? 3.2 : 2.2, N1 = CASES + 1, DEMI = (CASES * COTE) / 2;
  const posF = new Float32Array(N1 * N1 * 3), norF = new Float32Array(N1 * N1 * 3);
  const idxF = new Uint32Array(CASES * CASES * 6);
  {
    let k = 0;
    for (let j = 0; j < CASES; j += 1) for (let i = 0; i < CASES; i += 1) {
      const a = i + j * N1, b = a + 1, c = a + N1, d = c + 1;
      idxF[k++] = a; idxF[k++] = c; idxF[k++] = b; idxF[k++] = b; idxF[k++] = c; idxF[k++] = d;
    }
  }
  const geoF = new THREE.BufferGeometry();
  geoF.setAttribute("position", new THREE.BufferAttribute(posF, 3));
  geoF.setAttribute("normal", new THREE.BufferAttribute(norF, 3));
  geoF.setAttribute("aDessous", new THREE.BufferAttribute(new Float32Array(N1 * N1), 1));
  geoF.setIndex(new THREE.BufferAttribute(idxF, 1));
  const fin = new THREE.Mesh(geoF, mat);
  fin.receiveShadow = true;
  fin.matrixAutoUpdate = false;
  fin.frustumCulled = false;
  fin.visible = false;
  g.add(fin);
  const ys = new Float32Array(N1 * N1);
  let travail = null, cx = 1e9, cz = 1e9;
  const finir = (t) => {
    for (let j = 0; j < N1; j += 1) for (let i = 0; i < N1; i += 1) {
      const k = i + j * N1, x = t.x + (i - CASES / 2) * COTE, z = t.z + (j - CASES / 2) * COTE;
      posF[k * 3] = x;
      posF[k * 3 + 1] = ys[k];
      posF[k * 3 + 2] = z;
      const hx = ys[Math.min(CASES, i + 1) + j * N1] - ys[Math.max(0, i - 1) + j * N1];
      const hz = ys[i + Math.min(CASES, j + 1) * N1] - ys[i + Math.max(0, j - 1) * N1];
      const n = Math.hypot(hx, 2 * COTE, hz);
      norF[k * 3] = -hx / n;
      norF[k * 3 + 1] = (2 * COTE) / n;
      norF[k * 3 + 2] = -hz / n;
    }
    geoF.attributes.position.needsUpdate = true;
    geoF.attributes.normal.needsUpdate = true;
    uPatch.value.set(t.x, t.z, DEMI - COTE * 3);
    fin.visible = true;
    cx = t.x;
    cz = t.z;
  };
  g.userData.maj = (x, z, budget = 3) => {
    if (!travail) {
      if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) < DEMI * 0.3) return;
      // Un point de la grille reste toujours au même endroit : le sol ne frémit pas quand la grille change.
      travail = { x: Math.round(x / COTE) * COTE, z: Math.round(z / COTE) * COTE, j: 0 };
    }
    const debut = performance.now();
    const t = travail;
    while (t.j < N1 && performance.now() - debut < budget) {
      const z0 = t.z + (t.j - CASES / 2) * COTE;
      for (let i = 0; i < N1; i += 1) ys[i + t.j * N1] = R.hauteurPourMaillage(t.x + (i - CASES / 2) * COTE, z0);
      t.j += 1;
    }
    if (t.j >= N1) { finir(t); travail = null; }
  };
  return g;
}
