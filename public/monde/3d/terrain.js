/* Armadillo en 3D — le sol et le relief. Une seule matière pour tout, écrite sur le monde : le sable peint dans la ville et jusqu'à l'horizon, les routes, les lits à sec, les falaises rose saumon et leurs strates.
   La toile fine de la ville dit où sont les rues et les ornières ; la grande carte dit où passent les routes et la voie dans le désert. Le maillage : une grille serrée autour de la ville, puis des anneaux, de plus en plus larges, jusqu'à 7 km. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import * as R from "./relief.js";
import { lire, garder } from "./memoire.js";
import { REGLAGES_HORIZON } from "./ciel.js";
import { REGLAGES_ROUTES } from "./routes.js";
import { precalcule } from "./precalculs.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- la matière du sol
/* Rien de peint à la main : des bruits qui se raccordent, rangés dans une seule image. Rouge : le relief fin. Vert : de grandes nappes. Bleu : les gerçures de la terre sèche. Alpha : les grains de sable.
   Le shader en fait des aplats nets, et un vrai relief que la lumière accroche. */
function bruitPeriodique(per, graine) {
  const T = new Float32Array(per * per);
  const r = hasard(graine);
  for (let i = 0; i < T.length; i += 1) T[i] = r();
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const m = (a) => ((a % per) + per) % per;
    const a = T[m(ix) + m(iy) * per], b = T[m(ix + 1) + m(iy) * per], c = T[m(ix) + m(iy + 1) * per], d = T[m(ix + 1) + m(iy + 1) * per];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// (Le calcul seul, sans la texture : dans le Kafmonde, l'atelier du pays le fait à part, pendant le trajet, precalculs.js.)
export function donneesDuSable() {
  const n = 1024;
  const d = new Uint8Array(n * n * 4);
  const fbmP = (per, oct, graine) => {
    const couches = [];
    for (let o = 0; o < oct; o += 1) couches.push([bruitPeriodique(per << o, graine + o * 13), per << o, 0.5 ** o]);
    let somme = 0;
    for (const c of couches) somme += c[2];
    return (u, v) => { let s = 0; for (const [f, p, a] of couches) s += f(u * p, v * p) * a; return s / somme; };
  };
  const relief = fbmP(14, 5, 4241), nappes = fbmP(5, 4, 907), grains = bruitPeriodique(256, 77);
  // Les gerçures : la frontière entre les cellules de Voronoï.
  const CEL = 22;
  const r = hasard(551);
  const pts = new Float32Array(CEL * CEL * 2);
  for (let i = 0; i < pts.length; i += 1) pts[i] = r();
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const u = i / n, v = j / n, k = (i + j * n) * 4;
      d[k] = Math.round(Math.min(1, Math.max(0, relief(u, v) * 1.6 - 0.3)) * 255);
      d[k + 1] = Math.round(Math.min(1, Math.max(0, nappes(u, v) * 1.7 - 0.35)) * 255);
      const cu = u * CEL, cv = v * CEL, ci = Math.floor(cu), cj = Math.floor(cv);
      let f1 = 9, f2 = 9;
      for (let y = -1; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) {
        const a = ((ci + x + CEL) % CEL) + ((cj + y + CEL) % CEL) * CEL;
        const dx = ci + x + pts[a * 2] - cu, dy = cj + y + pts[a * 2 + 1] - cv;
        const q = Math.hypot(dx, dy);
        if (q < f1) { f2 = f1; f1 = q; } else if (q < f2) f2 = q;
      }
      d[k + 2] = Math.round(Math.min(1, (f2 - f1) * 3.4) * 255);
      d[k + 3] = Math.round(grains(u * 256, v * 256) * 255);
    }
  }
  return d;
}
function matiereSable() {
  const n = 1024, pris = precalcule("sable");
  const d = pris instanceof Uint8Array && pris.length === n * n * 4 ? pris : donneesDuSable();
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 12;
  t.needsUpdate = true;
  return t;
}
/* La coupe de la roche : la même pile de couches partout, comme dans la vraie vie, sur 160 m de haut. Couleur, et en alpha ce qui ressort (les bancs durs) et ce qui rentre (les couches tendres). */
function pileDeStrates() {
  const n = 1024;
  const d = new Uint8Array(n * 4);
  const { bandes, tons } = pile();
  for (const b of bandes) {
    const ton = tons[b.k];
    for (let i = Math.floor(b.y0); i < b.y1; i += 1) {
      const fine = 1 + Math.sin(i * 0.92 + b.k) * 0.018 + Math.sin(i * 0.31 + b.y0) * 0.025;
      d[i * 4] = Math.round(ton.v.r * b.ton * fine * 255);
      d[i * 4 + 1] = Math.round(ton.v.g * b.ton * fine * 255);
      d[i * 4 + 2] = Math.round(ton.v.b * b.ton * fine * 255);
      d[i * 4 + 3] = Math.round(ton.dur * 255);
    }
  }
  const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
function pile() {
  const n = 1024;
  const r = hasard(1871);
  const tons = [
    { c: "#c75a3e", dur: 0.55 }, { c: "#e8926a", dur: 0.25 }, { c: "#a8432f", dur: 0.8 }, { c: "#efb48a", dur: 0.35 },
    { c: "#d46e4c", dur: 0.45 }, { c: "#f3cfa2", dur: 0.95 }, { c: "#b34f3a", dur: 0.2 }, { c: "#8c3a30", dur: 0.7 },
  ].map((x) => ({ ...x, v: new THREE.Color(x.c) }));
  const bandes = [];
  let y = 0;
  let dernier = -1;
  while (y < n) {
    let k = Math.floor(r() * tons.length);
    if (k === dernier) k = (k + 1) % tons.length;
    dernier = k;
    const dur = tons[k].dur;
    // Les bancs durs sont plus minces et nets, les couches tendres plus épaisses.
    const h = (dur > 0.6 ? 10 + r() * 22 : 22 + r() * 70);
    bandes.push({ y0: y, y1: Math.min(n, y + h), k, ton: 0.94 + r() * 0.12 });
    y += h;
  }
  return { bandes, tons };
}
/* Les couches elles-mêmes, en mètres de roche : la falaise taillée de la sortie du tunnel (tunnel.js) prend les mêmes que le relief peint.
   Le pixel i de la pile est à la hauteur (i / 1024 − 0,13) × 160 m (le décalage du shader, plus bas). */
export function bandesDeStrates() {
  const { bandes, tons } = pile();
  const m = (i) => (i / 1024 - 0.13) * 160;
  return bandes.map((b) => ({ y0: m(b.y0), y1: m(b.y1), c: tons[b.k].v.clone().multiplyScalar(b.ton), dur: tons[b.k].dur }));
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
  // Les routes qui s'en vont ne sont pas peintes ici : le shader les dessine jusqu'au bout des rues (routeEn), là où cette peinture s'arrête.
  // Les ornières : deux sillons parallèles qui ondulent, plusieurs passages qui se croisent. Le vert dit leur profondeur, le relief fait le reste.
  const traces = (pts, ecart, nb) => {
    for (let n = 0; n < nb; n += 1) {
      const dec = (r() - 0.5) * ecart * 2.6;
      const ph = r() * 7, frq = 0.04 + r() * 0.05;
      for (const cote of [-1, 1]) {
        t.beginPath();
        let parcouru = 0, premier = true;
        for (let i = 1; i < pts.length; i += 1) {
          const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
          const L = Math.hypot(bx - ax, bz - az);
          const nx = -(bz - az) / L, nz = (bx - ax) / L;
          for (let s = 0; s < L; s += 1.2) {
            const u = s / L;
            const ond = Math.sin((parcouru + s) * frq + ph) * 0.5 + Math.sin((parcouru + s) * frq * 2.7 + ph * 2) * 0.12;
            const x = ax + (bx - ax) * u + nx * (dec + ond + cote * 0.78), z = az + (bz - az) * u + nz * (dec + ond + cote * 0.78);
            if (premier) { t.moveTo(x, z); premier = false; } else t.lineTo(x, z);
          }
          parcouru += L;
        }
        t.strokeStyle = `rgba(0, ${Math.round(90 + r() * 80)}, 0, 1)`;
        t.lineWidth = 0.17 + r() * 0.1;
        t.filter = "blur(1px)";
        t.stroke();
        t.filter = "none";
      }
    }
  };
  // La grande rue a beaucoup roulé.
  const grande = chemins[0].p;
  traces(grande, 2.6, 5);
  for (let i = 1; i < chemins.length; i += 1) traces(chemins[i].p, chemins[i].l * 0.16, 2);
  // Les sabots et les bottes, partout dans les rues : de petits creux ronds.
  for (const ch of chemins) {
    for (let i = 1; i < ch.p.length; i += 1) {
      const [ax, az] = ch.p[i - 1], [bx, bz] = ch.p[i];
      const L = Math.hypot(bx - ax, bz - az);
      for (let n = 0; n < L * ch.l * 0.5; n += 1) {
        const u = r(), d = (r() - 0.5) * ch.l * 0.9;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        const x = ax + (bx - ax) * u + nx * d, z = az + (bz - az) * u + nz * d;
        t.fillStyle = `rgba(0, ${Math.round(50 + r() * 80)}, 0, 1)`;
        t.beginPath();
        t.ellipse(x, z, 0.06 + r() * 0.06, 0.05 + r() * 0.04, r() * 3, 0, 7);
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
  // Autour de la voie, le vert dit aussi « ici, pas de roche » : un talus n'est pas une falaise. Juste le talus : la falaise de la corniche, elle, reste de la roche.
  /* Pas sous l'éperon : le tunnel passe dessous, et la paroi au-dessus des bouches reste de la roche (sans quoi le ballast y peint une bande grise,
     du pied au sommet). Pas de ballast non plus sous le viaduc : la pente qu'il franchit reste de la terre. */
  const V = R.LIGNES.VOIE_FINE, T = R.TUNNEL;
  const morceaux = (trous) => {
    const out = [];
    let a = 0;
    for (const [i, j] of trous.sort((p, q) => p[0] - q[0])) { out.push(V.slice(a, i + 1)); a = j; }
    out.push(V.slice(a));
    return out.filter((p) => p.length > 1);
  };
  const sousTunnel = T ? [[T.ia, T.ib]] : [];
  for (const p of morceaux([...sousTunnel])) trace(p, 30, "rgb(0, 14, 0)", 4);
  for (const p of morceaux([...sousTunnel, ...R.PONTS.map((q) => [q.i0 - 1, q.i1])])) trace(p, 5.6, "rgb(0, 206, 0)");
  for (const a of R.LIGNES.ARROYOS) trace(a.p, a.l * 2.4, "rgb(0, 0, 200)", 2);
  // Le rouge : l'herbe sèche (relief.js, couvert), peinte en gros, un point tous les 12 m, puis étirée.
  if (R.couvert) {
    const m = 256, pc = document.createElement("canvas");
    pc.width = pc.height = m;
    const ct = pc.getContext("2d"), im = ct.createImageData(m, m);
    for (let j = 0; j < m; j += 1) for (let i = 0; i < m; i += 1) {
      const o = (j * m + i) * 4;
      im.data[o] = Math.round(R.couvert(((i + 0.5) / m) * 2 * CARTE - CARTE, ((j + 0.5) / m) * 2 * CARTE - CARTE).herbe * 255);
      im.data[o + 3] = 255;
    }
    ct.putImageData(im, 0, 0);
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.imageSmoothingEnabled = true;
    t.drawImage(pc, 0, 0, n, n);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

/* Les routes : pas une tache, une distance. Chaque point sait à combien de mètres il est du milieu de la route, sur 16 m ; c'est ce qui permet au shader de dessiner net, de tout près, les ornières, la crête d'herbe et les bords, avec un texel de 73 cm.
   Rouge : la distance au bord, ramenée à une route de 5,6 m (une route étroite part simplement de plus loin) ; c'est elle qui dit où finit la terre battue.
   Vert : la vraie distance au milieu, avec son signe (128 au milieu, 8 par mètre) : les ornières sont à leur place quelle que soit la largeur, et l'on sait de quel côté on est. */
const BORD_ROUTE = 2.8;
// (Le calcul seul, comme celui du sable : l'atelier du pays le fait aussi à part.)
export function donneesDesRoutes() {
  const n = 4096, RAMPE = 16, k = n / (CARTE * 2);
  const buf = new Uint8Array(n * n * 2);
  for (const ro of R.LIGNES.ROUTES) {
    const delta = Math.max(0, BORD_ROUTE - ro.l * 0.5), m = RAMPE - delta;
    for (let s = 1; s < ro.p.length; s += 1) {
      const [ax, az] = ro.p[s - 1], [bx, bz] = ro.p[s];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - m + CARTE) * k)), i1 = Math.min(n - 1, Math.ceil((Math.max(ax, bx) + m + CARTE) * k));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - m + CARTE) * k)), j1 = Math.min(n - 1, Math.ceil((Math.max(az, bz) + m + CARTE) * k));
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
      for (let j = j0; j <= j1; j += 1) {
        const z = (j + 0.5) / k - CARTE;
        for (let i = i0; i <= i1; i += 1) {
          const x = (i + 0.5) / k - CARTE;
          const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
          const vrai = Math.hypot(x - ax - vx * t, z - az - vz * t), d = vrai + delta;
          if (d >= RAMPE) continue;
          const v = Math.round(255 * (1 - d / RAMPE)), q = (i + j * n) * 2;
          if (v <= buf[q]) continue;
          buf[q] = v;
          // Le signe : à gauche ou à droite dans le sens de la route.
          const cote = vx * (z - az) - vz * (x - ax) >= 0 ? 1 : -1;
          buf[q + 1] = Math.max(1, Math.min(255, Math.round(128 + cote * vrai * 8)));
        }
      }
    }
  }
  return buf;
}
function peintureRoutes() {
  const n = 4096, pris = precalcule("routes");
  const buf = pris instanceof Uint8Array && pris.length === n * n * 2 ? pris : donneesDesRoutes();
  const tex = new THREE.DataTexture(buf, n, n, THREE.RGFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------------------- le shader
const SOL_DECL = /* glsl */`
  uniform sampler2D tGrain, tVille, tCarte, tStrates, tRoutes;
  uniform vec3 cOrange, cOcre, cRouge, cPale;
  uniform float uNeigeAlt, uNeigeF;
  uniform float uRouteLarge, uRouteUsure, uRoutePale, uRouteCrete, uRouteCaillou, uRouteSabot, uPaysPale;
  const float BORD_R = ${BORD_ROUTE.toFixed(2)};
  // La route du pays sous ce point : x, la distance au bord ramenée à une route de 5,6 m ; y, la vraie distance au milieu, signée ; z, la présence.
  vec3 routeEn(vec2 xz) {
    vec2 t = texture2D(tRoutes, xz / 3000.0 + 0.5).rg;
    return vec3((1.0 - t.r) * 16.0, (t.g * 255.0 - 128.0) / 8.0, t.r);
  }
  // Où sont les ornières, en travers : la paire des roues (1,5 m d'écartement), qui ondule à peine ; une seconde paire, plus légère, décalée d'un côté, par endroits.
  // flou : la largeur du bord des sillons (la couleur les veut nets, le relief les veut doux : la lumière rasante du soir en ferait des filets brillants).
  vec2 orniereEn(vec2 xz, float s, float flou) {
    float mouv = (texture2D(tBruitG, xz * 0.011).r - 0.5) * 0.5;
    float u = s - mouv;
    float a = 1.0 - smoothstep(0.06 * flou, 0.22 * flou, abs(abs(u) - 0.74));
    float dec = 0.95 + texture2D(tBruitG, xz * 0.006 + 0.4).g * 0.6;
    float b = (1.0 - smoothstep(0.05 * flou, 0.18 * flou, abs(abs(u - dec) - 0.74))) * smoothstep(0.45, 0.62, texture2D(tBruitG, xz * 0.0045 + 0.7).b);
    return vec2(a, b);
  }
  vec3 villeDe(vec2 xz) {
    vec2 uvV = xz / vec2(320.0, 240.0) + 0.5;
    if (uvV.x <= 0.0 || uvV.x >= 1.0 || uvV.y <= 0.0 || uvV.y >= 1.0) return vec3(0.0);
    vec2 bordV = min(uvV, 1.0 - uvV) * 12.0;
    return texture2D(tVille, vec2(uvV.x, 1.0 - uvV.y)).rgb * clamp(min(bordV.x, bordV.y), 0.0, 1.0);
  }
  // Le creux des ornières sur les routes du pays.
  float sillonRoute(vec2 xz, vec3 ro) {
    if (ro.z < 0.5 || ro.x > 3.6) return 0.0;
    vec2 o = orniereEn(xz, ro.y, 2.2);
    // Les ornières creusent ; la crête du milieu et les bourrelets du bord restent un peu plus haut.
    float bourrelet = (1.0 - smoothstep(0.0, 0.35, abs(ro.x - BORD_R * uRouteLarge - 0.1))) * 0.025;
    return ((o.x * 0.035 + o.y * 0.018) - bourrelet * 0.6) * uRouteUsure;
  }
  // Le relief du sol, en mètres : des bosses à plusieurs échelles, de petites rides de vent, les ornières et les empreintes.
  // kSillon : la part des ornières dans ce relief (on l'ôte sous le soleil rasant, voir plus bas).
  float solH(vec2 xz, float prochePres, float kSillon) {
    vec2 q2 = vec2(xz.x * 0.82 - xz.y * 0.57, xz.x * 0.57 + xz.y * 0.82);
    float a = texture2D(tGrain, xz / 7.0).r;
    float b = texture2D(tGrain, q2 / 23.0 + 0.37).r;
    float vent = sin((xz.x * 0.94 + xz.y * 0.34) * 7.0 + b * 16.0);
    // Sur la terre battue, les roues ont effacé les rides du vent.
    vec3 ro = routeEn(xz);
    float surR = ro.z > 0.004 ? 1.0 - smoothstep(BORD_R * uRouteLarge - 0.2, BORD_R * uRouteLarge + 0.8, ro.x) : 0.0;
    float rides = vent * vent * smoothstep(0.42, 0.62, texture2D(tGrain, q2 / 61.0).g) * (1.0 - surR);
    return (a - 0.5) * 0.05 * prochePres + (b - 0.5) * 0.1 + rides * 0.008 * prochePres - (villeDe(xz).g * 0.075 + sillonRoute(xz, ro)) * kSillon;
  }
`;
const SOL_FS = /* glsl */`
  vec3 sNp = normalize(vNormM);
  float sRoche = 0.0, sLoin = 0.0, sHors = 0.0;
  {
    vec3 wp = vMonde;
    vec3 Nw = normalize(vNormM);
    vec2 xz = wp.xz;
    float d = length(wp - cameraPosition);
    float det = mix(0.4, 1.0, uDetail);
    float fonduPres = 1.0 - smoothstep(50.0, 240.0, d);
    sLoin = smoothstep(150.0, 420.0, d);
    // Quatre nuages de couleur à quatre échelles, pour que le sable ne soit jamais d'un seul ton.
    float n1 = texture2D(tBruitG, xz * 0.0013).r;
    float n2 = texture2D(tBruitG, xz * 0.0061 + 0.31).g;
    float n3 = texture2D(tBruitG, xz * 0.031 + 0.67).b;
    float n4 = texture2D(tBruitG, xz * 0.17 + 0.13).a;
    vec3 c = mix(cOrange, cOcre, smoothstep(0.32, 0.68, n1));
    c = mix(c, cRouge, smoothstep(0.52, 0.8, n2) * 0.55);
    c = mix(c, cPale, smoothstep(0.56, 0.8, n3 * 0.6 + n1 * 0.4) * 0.42);
    // Hors de la ville, le pays n'est pas d'une seule terre : le gravier sombre du désert, le caliche pâle. Et un peu moins d'orange partout.
    float hors = smoothstep(0.0, 45.0, max(abs(xz.x) - 96.0, abs(xz.y) - 66.0));
    sHors = hors;
    float zA = texture2D(tBruitG, xz * 0.0027 + 0.5).g * 0.62 + n3 * 0.38;
    float zB = texture2D(tBruitG, xz * 0.0041 + 0.2).r * 0.7 + n3 * 0.3;
    c = mix(c, c * vec3(0.93, 0.98, 1.06), hors * 0.7);
    c = mix(c, c * vec3(0.72, 0.7, 0.66) + vec3(0.015, 0.016, 0.018), hors * smoothstep(0.5, 0.72, zA) * 0.42);
    c = mix(c, mix(cPale, vec3(0.82, 0.74, 0.6), 0.5), hors * smoothstep(0.5, 0.78, zB) * 0.26);
    /* Cholla Springs, là où l'on marche : sous le maquis, la terre est un beige de caliche, plus pâle et moins orange que le sable peint de la ville
       (comme en sortant d'Armadillo dans les deux jeux). Passé deux kilomètres et demi, le lointain garde sa couleur. */
    float lumP = dot(c, vec3(0.3, 0.55, 0.15));
    /* La ville garde sa terre chaude, le sable peint du Kafmonde : le caliche ne commence qu'à sa lisière (avant, il la pâlissait à moitié, rues comprises).
       Il gagne sur une centaine de mètres, sans bord : pas de tache orange découpée au bout des rues. */
    float horsL = smoothstep(-6.0, 110.0, max(abs(xz.x) - 96.0, abs(xz.y) - 66.0));
    c = mix(c, mix(vec3(lumP) * vec3(1.13, 1.0, 0.8), cPale, 0.3), horsL * uPaysPale * (1.0 - smoothstep(1500.0, 2600.0, length(xz))));

    // Les nappes : des aplats à bord net, comme un décor de bande dessinée. Trois niveaux, à trois tailles.
    vec2 q2 = vec2(xz.x * 0.82 - xz.y * 0.57, xz.x * 0.57 + xz.y * 0.82);
    float nap1 = texture2D(tGrain, q2 / 83.0).g, nap2 = texture2D(tGrain, xz / 31.0 + 0.21).g, nap3 = texture2D(tGrain, q2 / 11.0 + 0.53).g;
    float bord1 = 0.012 + d * 0.0002;
    c *= 1.0 + det * (mix(-0.035, 0.04, smoothstep(0.5 - bord1, 0.5 + bord1, nap1)) + mix(0.0, -0.045, smoothstep(0.56 - bord1, 0.56 + bord1, nap2)) + mix(0.0, 0.035, smoothstep(0.58 - bord1, 0.58 + bord1, nap3)) * fonduPres);
    // Les grains de sable, à peine.
    float gr = texture2D(tGrain, xz / 1.4).a;
    c *= 1.0 + (gr - 0.5) * 0.16 * det * (1.0 - smoothstep(6.0, 30.0, d));

    // Le relief : on le calcule ici, il sert deux fois.
    float pr = 1.0 - smoothstep(14.0, 60.0, d);
    float eH = max(0.035, d * 0.0016);
    /* Au soir, la lumière rasante (lumB, plus bas, est presque à plat) faisait du bord de chaque ornière un filet brillant, sur des centaines de mètres.
       Son relief s'efface quand le soleil descend sous 25° environ (aux trois quarts sous 7°) ; le creux, lui, fonce d'autant dans la couleur : il reste lisible. */
    float kSillon = mix(0.25, 1.0, smoothstep(0.12, 0.42, uSoleilDirG.y));
    float h0 = solH(xz, pr, kSillon), hX = solH(xz + vec2(eH, 0.0), pr, kSillon), hZ = solH(xz + vec2(0.0, eH), pr, kSillon);
    vec2 gH = vec2(hX - h0, hZ - h0) / eH * fonduPres;
    sNp = normalize(Nw - vec3(gH.x, 0.0, gH.y) * 1.2);
    // Dans les styles à aplats, la lumière est tranchée et ne verrait pas ce relief : on l'inscrit donc dans la couleur, ce qu'il faut.
    vec3 lumB = normalize(vec3(uSoleilDirG.x, uSoleilDirG.y * 0.3, uSoleilDirG.z));
    float bosselage = dot(sNp - Nw, lumB);
    float plat = smoothstep(-0.07, -0.03, bosselage) * 0.075 + smoothstep(0.035, 0.075, bosselage) * 0.075 - 0.08;
    c *= 1.0 + mix(plat, clamp(bosselage * 1.4, -0.3, 0.3), uRelief) * (1.0 - uRelief * 0.55);

    // Dans la ville et le pays : les rues, les ornières, les routes, la voie, les lits à sec.
    vec3 v = villeDe(xz);
    vec3 ca = texture2D(tCarte, vec2(xz.x / 3000.0 + 0.5, 0.5 - xz.y / 3000.0)).rgb;
    vec3 ro = routeEn(xz);
    float rR = ro.z, dR = ro.x, sR = ro.y;
    // Le bord de la terre battue : il va et vient d'un demi-mètre, comme là où les roues ont bien voulu passer.
    float bordR = BORD_R * uRouteLarge + (texture2D(tBruitG, xz * 0.021).g - 0.5) * 0.8;
    // Le raccord : la route prend la suite de la rue là où la peinture de la ville s'efface.
    float horsR = 1.0 - smoothstep(0.2, 0.7, v.r);
    float routeD = rR > 0.004 ? (1.0 - smoothstep(bordR - 0.3, bordR + 0.35 + n4 * 0.7, dR)) * horsR : 0.0;
    float route = max(v.r, routeD);
    // La terre tassée : plus claire, moins rouge ; le bord un peu sale.
    c = mix(c, c * vec3(0.93, 0.88, 0.8) + vec3(0.02, 0.016, 0.009), route * 0.72);
    c *= 1.0 - smoothstep(0.05, 0.7, route) * (1.0 - smoothstep(0.7, 1.0, route)) * 0.08;
    /* Sur les routes du pays, un vrai chemin de terre de 1880 : la terre battue pâle et poudreuse ; une paire d'ornières à l'écartement des roues,
       et par endroits une seconde, plus légère, d'un côté ; entre les roues, la crête d'herbe rase et les traces des sabots ; au bord, la terre meuble
       repoussée par les roues, plus sombre, semée de cailloux, avant que le pays reprenne. */
    if (rR > 0.004 && dR < bordR + 3.4 && horsR > 0.0) {
      float fR = 1.0 - smoothstep(40.0, 320.0, d);
      float pres = 1.0 - smoothstep(14.0, 50.0, d);
      vec3 battue = mix(cPale * vec3(1.0, 0.955, 0.89), c, 0.2);
      c = mix(c, battue, routeD * uRoutePale);
      vec2 o = orniereEn(xz, sR, 1.0);
      float orn = max(o.x, o.y * 0.6) * min(1.0, uRouteUsure);
      c = mix(c, c * vec3(0.8, 0.7, 0.6), min(1.0, orn * routeD * mix(0.3, 0.75, fR) * (1.0 + (1.0 - kSillon) * 0.8)));
      // La crête du milieu.
      float crete = 1.0 - smoothstep(0.2, 0.4, abs(sR - (texture2D(tBruitG, xz * 0.011).r - 0.5) * 0.5));
      float touffes = smoothstep(0.5, 0.64, texture2D(tGrain, xz / 2.3 + 0.17).g * 0.6 + n4 * 0.4);
      c = mix(c, c * vec3(0.72, 0.79, 0.45), crete * touffes * uRouteCrete * routeD * fR * 0.8);
      // Les sabots : de petits creux ronds, entre les roues, là où marchent les chevaux.
      float sab = smoothstep(0.8, 0.88, texture2D(tGrain, xz / 0.83 + 0.31).a);
      c *= 1.0 - sab * (1.0 - smoothstep(0.25, 0.6, abs(sR))) * 0.2 * uRouteSabot * pres * routeD;
      // Les bas-côtés : la terre meuble, plus sombre, et les cailloux que les roues ont chassés.
      float bas = smoothstep(bordR - 0.5, bordR + 0.1, dR) * (1.0 - smoothstep(bordR + 0.5, bordR + 2.4, dR));
      c *= 1.0 - bas * 0.13 * horsR * (1.0 - smoothstep(120.0, 500.0, d));
      float cail = texture2D(tGrain, xz / 0.71 + 0.53).r;
      float caillou = smoothstep(0.71, 0.75, cail) * smoothstep(bordR - 1.0, bordR + 0.1, dR) * (1.0 - smoothstep(bordR + 1.2, bordR + 3.2, dR)) * pres * horsR;
      c = mix(c, mix(vec3(0.46, 0.4, 0.35), vec3(0.8, 0.74, 0.64), step(0.5, fract(cail * 37.0))), caillou * uRouteCaillou * 0.8);
    }
    // Le fond des sillons, plus sombre et plus rouge ; pas d'encre ni de tirets.
    c = mix(c, c * vec3(0.72, 0.6, 0.5), smoothstep(0.1, 0.55, v.g) * mix(0.6, 0.34, uRelief) * (1.0 - smoothstep(30.0, 160.0, d) * 0.65));
    // L'herbe rase.
    c = mix(c, c * vec3(0.8, 0.86, 0.48), v.b * (0.3 + n4 * 0.5));
    // L'herbe sèche du pays (le rouge de la carte) : une prairie dorée sur Mescalero et vers MacFarlane, des plaques dans la plaine.
    float herbeS = ca.r * smoothstep(0.42, 0.62, texture2D(tBruitG, xz * 0.019).g * 0.6 + n3 * 0.25 + ca.r * 0.45);
    c = mix(c, c * vec3(0.9, 0.94, 0.6) + vec3(0.025, 0.03, 0.0), herbeS * (1.0 - route) * 0.8);
    // Le lit à sec : du sable blanc, de la terre craquelée sur les bords.
    float lit = ca.b;
    if (lit > 0.01) {
      vec3 clair = cPale * 1.06;
      c = mix(c, clair, lit * 0.72);
      float g = texture2D(tGrain, xz / 13.0).b;
      c *= 1.0 - (1.0 - smoothstep(0.02, 0.09, g)) * smoothstep(0.1, 0.45, lit) * (1.0 - smoothstep(0.55, 0.9, lit)) * 0.5 * fonduPres;
    }
    // Le ballast : des cailloux gris dans le sable.
    float ballast = smoothstep(0.1, 0.5, ca.g);
    if (ballast > 0.0) {
      float pierres = texture2D(tGrain, xz / 1.1).r;
      c = mix(c, mix(vec3(0.42, 0.37, 0.31), vec3(0.24, 0.2, 0.17), smoothstep(0.46, 0.58, pierres)), ballast * 0.85);
    }

    // Au loin, là où la flore finit, la terre se couvre de maquis : l'impression continue jusqu'à l'horizon.
    float maquis = smoothstep(0.58, 0.68, texture2D(tBruitG, xz * 0.13).b * 0.65 + n3 * 0.35);
    c = mix(c, vec3(0.2, 0.22, 0.09), maquis * smoothstep(420.0, 1400.0, d) * 0.5 * (1.0 - route));

    // La roche, dès que ça monte raide. La même pile de couches partout, presque à plat, avec ce qui ressort et ce qui rentre : la lumière fait le reste.
    // Mais un talus de voie ou de route, ou le bord d'un lit à sec, ça reste de la terre.
    sRoche = smoothstep(0.88, 0.74, Nw.y + (n3 - 0.5) * 0.05) * (1.0 - smoothstep(0.012, 0.05, ca.g)) * (1.0 - smoothstep(0.02, 0.2, rR));
    if (sRoche > 0.001) {
      float y = wp.y + (texture2D(tBruitG, xz * 0.0019).r - 0.5) * 7.0 + (texture2D(tBruitG, xz * 0.03).g - 0.5) * 0.5;
      vec4 co = texture2D(tStrates, vec2(y / 160.0 + 0.13, 0.5));
      vec3 st = co.rgb;
      // Les ravines, droites : l'érosion.
      float u = abs(Nw.x) > abs(Nw.z) ? wp.z : wp.x;
      float rav = texture2D(tBruitG, vec2(u * 0.031, wp.y * 0.0036)).r * 0.62 + texture2D(tBruitG, vec2(u * 0.13, wp.y * 0.014) + 0.3).g * 0.38;
      st *= mix(0.78, 1.07, smoothstep(0.3, 0.62, rav));
      // Le vernis du désert : de longues coulures sombres sous les bancs.
      float vernis = smoothstep(0.6, 0.72, texture2D(tBruitG, vec2(u * 0.07, wp.y * 0.0021) + 0.61).b);
      st = mix(st, st * vec3(0.66, 0.56, 0.56), vernis * 0.55 * (1.0 - smoothstep(600.0, 1600.0, d)));
      c = mix(c, st, sRoche);
      // Les bancs : ce qui ressort attrape le soleil dessus et fait de l'ombre dessous.
      float eY = max(0.32, d * 0.0012);
      float pA = texture2D(tStrates, vec2((y + eY) / 160.0 + 0.13, 0.5)).a, pB = texture2D(tStrates, vec2((y - eY) / 160.0 + 0.13, 0.5)).a;
      float dp = (pA - pB) / (2.0 * eY) * 3.2;
      float dRav = (texture2D(tBruitG, vec2((u + 1.5) * 0.031, wp.y * 0.0036)).r - texture2D(tBruitG, vec2((u - 1.5) * 0.031, wp.y * 0.0036)).r) * 4.0;
      vec3 Tr = abs(Nw.x) > abs(Nw.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      vec3 Nr = normalize(Nw - vec3(0.0, 1.0, 0.0) * clamp(dp, -1.6, 1.6) + Tr * dRav);
      sNp = normalize(mix(sNp, Nr, sRoche));
    } else {
      // Les éboulis au pied des pentes : de la terre plus sombre et plus grise.
      float ebouli = smoothstep(0.98, 0.9, Nw.y);
      if (ebouli > 0.0) c = mix(c, c * vec3(0.86, 0.76, 0.72), ebouli * smoothstep(0.42, 0.56, n4) * 0.6);
    }
    // Le dessus des mesas : de la terre plus claire, tachée de maquis.
    float hautP = smoothstep(32.0, 58.0, wp.y) * smoothstep(0.9, 0.97, Nw.y);
    if (hautP > 0.0) {
      c = mix(c, cPale * vec3(0.92, 0.82, 0.7), hautP * 0.5);
      float t = smoothstep(0.55, 0.66, texture2D(tBruitG, xz * 0.05).g * 0.6 + n3 * 0.4);
      c = mix(c, vec3(0.2, 0.22, 0.06), hautP * t * 0.72);
    }
    /* Les montagnes du fond, passé trois cents mètres d'altitude : une roche grise et brune plutôt que les bancs rouges de Cholla Springs ;
       et sur les plus hautes, au nord-ouest et au nord-est, la neige (ciel.js, REGLAGES_HORIZON : son altitude, sa force), par plaques,
       qui tient sur les pentes moyennes et lâche les parois. */
    // (Et, passé quatre kilomètres et demi, tout ce qui est roche : le pied des chaînes du fond aussi.)
    float mont = max(smoothstep(240.0, 420.0, wp.y), smoothstep(4500.0, 5800.0, d) * sRoche);
    if (mont > 0.0) {
      // Pas de bancs : à six kilomètres, les couches de 160 m feraient des rayures fines comme un défaut. Une roche par grandes plages ; le relief fait le reste.
      float nb = texture2D(tBruitG, xz * 0.0013 + 0.4).r * 0.7 + texture2D(tBruitG, xz * 0.006 + 0.1).g * 0.3;
      c = mix(c, vec3(0.6, 0.53, 0.47) * (0.86 + nb * 0.28), mont * 0.88);
      /* Au téléobjectif, les flancs n'étaient que de grands pans lisses (le maillage a un sommet tous les soixante-dix mètres, là-bas) :
         des côtes et des ravines qui descendent la pente, à l'échelle de quarante à cent mètres, dans la lumière et dans la couleur. */
      float raide = smoothstep(0.97, 0.75, Nw.y) * mont;
      if (raide > 0.01) {
        vec2 bas = normalize(Nw.xz + vec2(1e-4, 0.0)), tra = vec2(-bas.y, bas.x);
        float a0 = dot(xz, tra), b0 = dot(xz, bas) * 0.0016;
        float cot = texture2D(tBruitG, vec2(a0 * 0.011, b0) + 0.27).r * 0.65 + texture2D(tBruitG, vec2(a0 * 0.027, b0 * 2.0) + 0.61).g * 0.35;
        float dCot = (texture2D(tBruitG, vec2((a0 + 9.0) * 0.011, b0) + 0.27).r - texture2D(tBruitG, vec2((a0 - 9.0) * 0.011, b0) + 0.27).r) * 6.0;
        sNp = normalize(sNp + vec3(tra.x, 0.0, tra.y) * dCot * raide);
        c *= 1.0 + (cot - 0.5) * 0.7 * raide;
      }
      float neige = smoothstep(-25.0, 25.0, wp.y + (nb - 0.5) * 160.0 - uNeigeAlt) * smoothstep(0.42, 0.66, Nw.y) * uNeigeF;
      c = mix(c, vec3(0.9, 0.93, 0.97), neige);
    }
    diffuseColor.rgb = c;
  }
`;
// La vraie normale pour les styles qui ont de la matière, toujours pour la roche. Moins d'encre sur ce qui est loin ou rocheux : seuls les grands contours restent (voir rendu.js).
const SOL_NORMALE = /* glsl */`
  Nf = normalize(mix(Ng, sNp, max(uRelief, sRoche)));
  // Hors de la ville, la terre n'a pas de trait : une dune n'est pas dessinée à l'encre.
  encreS = mix(mix(1.0, 0.42, max(sRoche, sLoin)), sRoche * 0.42, sHors);
`;

// La grille fine de la ville (terrain) : son demi-côté, en mètres.
const GRILLE_X = 150, GRILLE_Z = 112;
// Les anneaux autour d'elle, de 90 m à 7,2 km, et leurs directions : PARTS sommets par anneau (selon la qualité).
function anneauxDe(qualite) {
  const PARTS = qualite.ao === 0 ? 300 : qualite.ao >= 16 ? 760 : 520;
  const pasA = (Math.PI * 2) / PARTS;
  const anneaux = [90];
  while (anneaux.at(-1) < 7200) anneaux.push(anneaux.at(-1) * (1 + pasA));
  const cosA = new Float32Array(PARTS), sinA = new Float32Array(PARTS);
  for (let i = 0; i < PARTS; i += 1) { cosA[i] = Math.cos(i * pasA); sinA[i] = Math.sin(i * pasA); }
  return { PARTS, anneaux, cosA, sinA };
}
// Leurs hauteurs, une par sommet : du calcul seul (l'atelier du pays le fait aussi, à part).
export function hauteursDesAnneaux(qualite) {
  const { PARTS, anneaux, cosA, sinA } = anneauxDe(qualite), m = anneaux.length;
  // Sous la grille de la ville, les anneaux plongent : la grille passe devant, le raccord ne se voit pas.
  const yAnneau = (x, z) => {
    const dentro = Math.abs(x) < GRILLE_X - 3 && Math.abs(z) < GRILLE_Z - 3;
    return R.hauteurPourMaillage(x, z) - (dentro ? 1.2 : 0);
  };
  const HA = new Float32Array(PARTS * m);
  for (let j = 0; j < m; j += 1) for (let i = 0; i < PARTS; i += 1) HA[i + j * PARTS] = yAnneau(cosA[i] * anneaux[j], sinA[i] * anneaux[j]);
  return HA;
}

// Le rang du sol parmi les matières : après tout l'opaque ordinaire (0), avant l'eau et ce qui se pose par-dessus (1).
export const ORDRE_SOL = 0.5;
export function terrain(qualite = { nom: "Haute" }) {
  const g = new THREE.Group();
  g.name = "terrain";
  const U = {
    tGrain: { value: matiereSable() }, tVille: { value: peintureVille() }, tCarte: { value: peintureCarte() }, tRoutes: { value: peintureRoutes() }, tStrates: { value: pileDeStrates() },
    cOrange: { value: new THREE.Color("#d99a60") }, cOcre: { value: new THREE.Color("#e2b273") }, cRouge: { value: new THREE.Color("#c98050") }, cPale: { value: new THREE.Color("#ebcda0") },
    // La neige des sommets du fond : lue à chaque image dans les réglages (un curseur la change en direct).
    uNeigeAlt: { get value() { return REGLAGES_HORIZON.neige.v; } }, uNeigeF: { get value() { return REGLAGES_HORIZON.neigeForce.v; } },
  };
  // Les réglages des routes (routes.js), lus à chaque image : un curseur les change en direct.
  for (const [u, k] of [["uRouteLarge", "largeur"], ["uRouteUsure", "usure"], ["uRoutePale", "paleur"], ["uRouteCrete", "crete"], ["uRouteCaillou", "cailloux"], ["uRouteSabot", "sabots"], ["uPaysPale", "pays"]]) {
    U[u] = { get value() { return REGLAGES_ROUTES[k].v; } };
  }
  const uPatch = { value: new THREE.Vector3(0, 0, 0) };
  const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  mat.userData.g = { rugueux: { value: 0.92 }, pied: { value: 0 } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uPatch });
    s.vertexShader = `attribute float aDessous; uniform vec3 uPatch;\n${s.vertexShader}`
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      // Sous le morceau de terrain fin qui suit le perso, le terrain grossier s'efface vers le bas.
      // Bien en dedans, il plonge de soixante mètres : ses grands triangles, qui coupent les falaises en biais, ne ressortent plus en pointes devant elles.
      float dPatch = uPatch.z - max(abs(position.x - uPatch.x), abs(position.z - uPatch.y));
      if (aDessous > 0.5 && dPatch > 0.0) transformed.y -= 3.0 + 57.0 * smoothstep(15.0, 70.0, dPatch);`);
    K.preparerG(s, mat, { fs: SOL_FS, declFs: SOL_DECL, normaleFs: SOL_NORMALE, sansTrou: true });
  };
  mat.customProgramCacheKey = () => "sol-peint";
  /* Le sol se peint après ce qui est posé dessus (ORDRE_SOL), et seulement là où rien n'est plus près (LessDepth) : son shader est le plus cher
     des matières, et peint en premier il l'était partout, même sous le train et les maisons qui le recouvrent ensuite (0,5 ms en 4K à la gare).
     Strict et non « inférieur ou égal » : là où un objet touche le sol à la même profondeur, c'est l'objet qui reste, comme quand le sol passait avant. */
  mat.depthFunc = THREE.LessDepth;

  // normales : déjà calculées (d'après les voisins de la grille), sinon on les prend sur le relief, quatre hauteurs de plus par sommet.
  const ajoute = (positions, index, dessous = 1, normales = null) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aDessous", new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(dessous), 1));
    geo.setIndex(index);
    const nor = normales || new Float32Array(positions.length);
    if (!normales) for (let i = 0; i < positions.length; i += 3) {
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
    m.renderOrder = ORDRE_SOL;
    g.add(m);
    return m;
  };

  // La grille de la ville.
  const X = GRILLE_X, Z = GRILLE_Z, PAS = qualite.ao === 0 ? 3 : 2;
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
    const nor = new Float32Array(p.length);
    for (let j = 0; j <= nz; j += 1) for (let i = 0; i <= nx; i += 1) {
      const y = (ii, jj) => p[(Math.max(0, Math.min(nx, ii)) + Math.max(0, Math.min(nz, jj)) * (nx + 1)) * 3 + 1];
      const hx = y(i + 1, j) - y(i - 1, j), hz = y(i, j + 1) - y(i, j - 1), l = Math.hypot(hx, 2 * PAS, hz), o = (i + j * (nx + 1)) * 3;
      nor[o] = -hx / l; nor[o + 1] = (2 * PAS) / l; nor[o + 2] = -hz / l;
    }
    ajoute(p, idx, 1, nor);
  }

  // Les anneaux, découpés en secteurs pour que la carte graphique n'en dessine que ce qui est devant nous.
  const SECTEURS = 24;
  const { PARTS, anneaux, cosA, sinA } = anneauxDe(qualite);
  /* Toutes les hauteurs des anneaux d'abord (une par sommet), puis les normales d'après les voisins, d'un anneau à l'autre et le long de chacun :
     le chargement ne demande plus quatre hauteurs de plus par sommet, et les secteurs se raccordent sans couture. */
  const m = anneaux.length;
  /* Les hauteurs ne changent pas d'une visite à l'autre : le navigateur les garde (memoire.js). La première fois, dans le Kafmonde, l'atelier du pays
     les a faites à part pendant le trajet (precalculs.js). */
  const prises = precalcule("anneaux");
  let HA = lire("terrain", `anneaux-${PARTS}-${m}`);
  if (!(HA instanceof Float32Array) || HA.length !== PARTS * m) {
    HA = prises instanceof Float32Array && prises.length === PARTS * m ? prises : hauteursDesAnneaux(qualite);
    garder("terrain", `anneaux-${PARTS}-${m}`, HA);
  }
  const NA = new Float32Array(PARTS * m * 3);
  for (let j = 0; j < m; j += 1) for (let i = 0; i < PARTS; i += 1) {
    const ip = (i + 1) % PARTS, im = (i + PARTS - 1) % PARTS, jp = Math.min(m - 1, j + 1), jm = Math.max(0, j - 1), r = anneaux[j];
    // Le long de l'anneau (ta) et vers l'extérieur (tr).
    const tax = (cosA[ip] - cosA[im]) * r, taz = (sinA[ip] - sinA[im]) * r, tay = HA[ip + j * PARTS] - HA[im + j * PARTS];
    const trx = cosA[i] * (anneaux[jp] - anneaux[jm]), trz = sinA[i] * (anneaux[jp] - anneaux[jm]), try_ = HA[i + jp * PARTS] - HA[i + jm * PARTS];
    let nx = try_ * taz - trz * tay, ny = trz * tax - trx * taz, nz = trx * tay - try_ * tax;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1, o = (i + j * PARTS) * 3;
    NA[o] = nx / l; NA[o + 1] = ny / l; NA[o + 2] = nz / l;
  }
  const parS = Math.ceil(PARTS / SECTEURS);
  for (let s = 0; s < SECTEURS; s += 1) {
    const iA = s * parS, iB = Math.min(PARTS, (s + 1) * parS);
    const n = iB - iA;
    const p = new Float32Array((n + 1) * m * 3), nor = new Float32Array((n + 1) * m * 3);
    let k = 0;
    for (let j = 0; j < m; j += 1) {
      for (let i = 0; i <= n; i += 1) {
        const ia = (iA + i) % PARTS, o = (ia + j * PARTS) * 3;
        nor[k] = NA[o]; nor[k + 1] = NA[o + 1]; nor[k + 2] = NA[o + 2];
        p[k++] = cosA[ia] * anneaux[j];
        p[k++] = HA[ia + j * PARTS];
        p[k++] = sinA[ia] * anneaux[j];
      }
    }
    const idx = [];
    for (let j = 0; j < m - 1; j += 1) for (let i = 0; i < n; i += 1) {
      const a = i + j * (n + 1), b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    ajoute(p, idx, 1, nor);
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
  fin.renderOrder = ORDRE_SOL;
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
