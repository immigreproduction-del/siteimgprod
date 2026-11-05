/* Armadillo en 3D — ce qui pousse et ce qui traîne par terre. Les plantes sont dessinées, à l'encre, comme sur les illustrations du Kafmonde, puis posées debout et toujours tournées vers nous, comme les persos : ça ne casse pas le dessin.
   Toutes dans une seule planche et un seul appel de dessin. Elles projettent leur ombre : la silhouette dessinée, couchée dans le sens du soleil. Le vent les fait bouger un peu.
   Ce qui pousse où suit le vrai Cholla Springs : saguaros, figuiers de Barbarie et maquis partout, cholla et chamisa par endroits, l'arbre de Josué seulement au sud-ouest, des genévriers sur les mesas. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import * as R from "./relief.js";

const ENCRE = "#2a1910";
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- les dessins
// Une feuille pointue, de la base vers le bout, un peu courbée.
function feuille(g, x, y, a, l, e, couleur, trait = 3) {
  const fx = x + Math.cos(a) * l, fy = y + Math.sin(a) * l;
  const nx = -Math.sin(a) * e, ny = Math.cos(a) * e;
  const cx = x + Math.cos(a) * l * 0.5, cy = y + Math.sin(a) * l * 0.5;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(cx + nx, cy + ny, fx, fy);
  g.quadraticCurveTo(cx - nx, cy - ny, x, y);
  g.fillStyle = couleur;
  g.fill();
  if (trait) {
    g.strokeStyle = ENCRE;
    g.lineWidth = trait;
    g.lineJoin = "round";
    g.stroke();
  }
}
/* La sauge du dessin de la gare : des feuilles pointues en éventail, sombres au fond, claires devant. */
function buissonFeuilles(g, w, h, r, tons) {
  const bx = w / 2, by = h * 0.97;
  const couches = [[0.92, 22, tons[0]], [0.8, 22, tons[1]], [0.6, 18, tons[2]], [0.42, 12, tons[3]]];
  for (const [k, nb, c] of couches) {
    for (let i = 0; i < nb; i += 1) {
      const t = (i + r() * 0.8) / nb;
      const a = -Math.PI * (0.06 + 0.88 * t);
      const l = h * k * (0.62 + r() * 0.38) * (0.75 + Math.sin(t * Math.PI) * 0.3);
      feuille(g, bx + (t - 0.5) * w * 0.4, by, a, l, w * 0.042, c, 3.4);
    }
  }
}
/* Le maquis gris-vert du dessin du dispensaire : des lobes ronds et déchiquetés, plus clairs en haut. */
function buissonLobes(g, w, h, r, sombre, moyen, clair) {
  const lobes = [];
  for (let i = 0; i < 16; i += 1) {
    const t = r();
    lobes.push([w * (0.14 + t * 0.72), h * (0.92 - r() * 0.62 * Math.sin(t * Math.PI)), w * (0.08 + r() * 0.1)]);
  }
  lobes.sort((a, b) => a[1] - b[1]);
  const lobe = (x, y, ra, c, trait) => {
    g.beginPath();
    const n = 13;
    for (let k = 0; k <= n; k += 1) {
      const a = (k / n) * Math.PI * 2, q = ra * (k % 2 ? 0.78 : 1.06 + r() * 0.2);
      const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
    g.fillStyle = c;
    g.fill();
    if (trait) {
      g.strokeStyle = ENCRE;
      g.lineWidth = trait;
      g.lineJoin = "round";
      g.stroke();
    }
  };
  // Les branches, à peine.
  g.strokeStyle = ENCRE;
  g.lineWidth = 4;
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(w * (0.4 + r() * 0.2), h);
    g.lineTo(w * (0.2 + r() * 0.6), h * (0.5 + r() * 0.4));
    g.stroke();
  }
  for (const [x, y, ra] of lobes) lobe(x, y, ra * 1.06, sombre, 3.6);
  for (const [x, y, ra] of lobes) lobe(x - ra * 0.12, y - ra * 0.18, ra * 0.72, moyen, 0);
  for (const [x, y, ra] of lobes) if (r() > 0.25) lobe(x - ra * 0.24, y - ra * 0.34, ra * 0.36, clair, 0);
  // Les petites feuilles qui dépassent.
  g.fillStyle = sombre;
  for (let i = 0; i < 40; i += 1) {
    const [x, y, ra] = lobes[Math.floor(r() * lobes.length)];
    const a = r() * 6.28;
    feuille(g, x + Math.cos(a) * ra * 0.9, y + Math.sin(a) * ra * 0.9, a, ra * 0.42, ra * 0.09, r() > 0.5 ? clair : moyen, 2);
  }
}
/* L'herbe sèche, en brins jaunes à l'encre. */
function touffe(g, w, h, r, tons, nb = 16) {
  g.lineCap = "round";
  const brins = [];
  for (let i = 0; i < nb; i += 1) {
    const t = i / (nb - 1) - 0.5;
    brins.push([w / 2 + t * w * 0.28 + (r() - 0.5) * w * 0.05, t * w * 0.9 + (r() - 0.5) * w * 0.12, h * (0.92 - Math.abs(t) * 0.75 - r() * 0.22), tons[Math.floor(r() * tons.length)]]);
  }
  for (let couche = 0; couche < 2; couche += 1) {
    for (const [x0, dx, ht, c] of brins) {
      g.strokeStyle = couche ? c : ENCRE;
      g.lineWidth = couche ? w * 0.03 : w * 0.056;
      g.beginPath();
      g.moveTo(x0, h);
      g.quadraticCurveTo(x0 + dx * 0.15, h - ht * 0.72, x0 + dx * 0.75, h - ht);
      g.stroke();
    }
  }
}
/* Le saguaro : un tronc et ses bras arrondis, côtelés, l'ombre sur un côté, des épines. */
function saguaro(g, w, h, r, bras) {
  const tronc = w * 0.16;
  const cx = w * 0.5;
  // Une forme de bras : un chemin épais, tracé deux fois (encre, puis couleur, puis lumière).
  const formes = [];
  formes.push([[cx, h], [cx, h * 0.08]]);
  for (const [s, y0, sortie, haut] of bras) {
    const ax = cx + s * sortie;
    formes.push([[cx, y0], [cx + s * sortie * 0.55, y0 + h * 0.012], [ax, y0 - h * 0.02], [ax, y0 - haut]]);
  }
  const trace = (pts) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 2) g.lineTo(pts[1][0], pts[1][1]);
    else {
      g.quadraticCurveTo(pts[1][0], pts[1][1], (pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2);
      g.quadraticCurveTo(pts[2][0], pts[2][1], pts[2][0], pts[2][1] - h * 0.05);
      g.lineTo(pts[3][0], pts[3][1]);
    }
    g.stroke();
  };
  g.lineCap = "round";
  g.lineJoin = "round";
  const passes = [[ENCRE, 1.28, 0, 0], ["#47692f", 1, 0, 0], ["#6f8c3d", 0.74, -0.06, 0], ["#92a950", 0.32, -0.2, 0]];
  for (const [c, k, dec] of passes) {
    g.strokeStyle = c;
    formes.forEach((f, i) => {
      g.lineWidth = (i ? tronc * 0.7 : tronc) * k;
      const de = (i ? tronc * 0.7 : tronc) * dec;
      trace(f.map(([x, y]) => [x + de, y]));
    });
  }
  // Les côtes : de fins traits verticaux, serrés.
  g.lineWidth = 1.8;
  g.strokeStyle = "rgba(38, 50, 16, 0.75)";
  for (const k of [-0.3, -0.1, 0.1, 0.3]) {
    g.beginPath();
    g.moveTo(cx + k * tronc, h * 0.99);
    g.lineTo(cx + k * tronc, h * 0.1);
    g.stroke();
  }
  for (const [s, y0, sortie, haut] of bras) {
    for (const k of [-0.2, 0.2]) {
      g.beginPath();
      g.moveTo(cx + s * sortie + k * tronc * 0.7, y0 - h * 0.05);
      g.lineTo(cx + s * sortie + k * tronc * 0.7, y0 - haut);
      g.stroke();
    }
  }
  // Les épines.
  g.fillStyle = "rgba(240, 225, 180, 0.8)";
  for (let i = 0; i < 90; i += 1) g.fillRect(cx + (r() - 0.5) * tronc * 0.86, h * (0.1 + r() * 0.88), 1.6, 2.6);
}
/* Le figuier de Barbarie : des raquettes ovales empilées. */
function figuier(g, w, h, r) {
  const raquette = (x, y, a, l, c1, c2) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, -l, l * 0.68, l, 0, 0, 7);
    g.fillStyle = c1;
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = 3.6;
    g.stroke();
    g.beginPath();
    g.ellipse(-l * 0.14, -l * 1.08, l * 0.42, l * 0.66, 0, 0, 7);
    g.fillStyle = c2;
    g.fill();
    g.fillStyle = "#e6d9a0";
    for (let i = 0; i < 12; i += 1) {
      const u = (r() - 0.5) * l * 1.05, v = -l + (r() - 0.5) * l * 1.5;
      g.fillRect(u, v, 2, 2);
    }
    if (r() > 0.55) {
      // Une figue rouge au bord.
      g.fillStyle = "#b5392e";
      g.beginPath();
      g.ellipse(l * 0.28, -l * 1.92, l * 0.13, l * 0.18, 0, 0, 7);
      g.fill();
      g.strokeStyle = ENCRE;
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
  };
  const l = h * 0.22;
  const tons = [["#587a3a", "#7a9a48"], ["#4f7038", "#6e8f44"], ["#648442", "#8ba552"]];
  const pose = (x, y, a, k = 1) => { const t = tons[Math.floor(r() * 3)]; raquette(x, y, a, l * k, t[0], t[1]); };
  pose(w * 0.36, h * 0.98, -0.45);
  pose(w * 0.64, h * 0.98, 0.5);
  pose(w * 0.5, h * 0.98, 0.04, 1.1);
  pose(w * 0.28, h * 0.62, -0.7, 0.85);
  pose(w * 0.72, h * 0.6, 0.72, 0.85);
  pose(w * 0.48, h * 0.55, -0.12, 0.92);
  pose(w * 0.6, h * 0.34, 0.3, 0.7);
}
/* Le cholla : un petit arbuste de bras noueux, couverts d'épines pâles. */
function cholla(g, w, h, r) {
  const brins = [];
  const pousse = (x, y, a, l, n) => {
    const fx = x + Math.cos(a) * l, fy = y + Math.sin(a) * l;
    brins.push([x, y, fx, fy, n]);
    if (n > 0) for (let i = 0; i < 2 + (n > 1 ? 1 : 0); i += 1) pousse(fx, fy, a + (r() - 0.5) * 1.5, l * (0.62 + r() * 0.2), n - 1);
  };
  pousse(w / 2, h, -Math.PI / 2, h * 0.3, 3);
  g.lineCap = "round";
  const tracer = (c, k) => {
    g.strokeStyle = c;
    for (const [x, y, fx, fy, n] of brins) {
      g.lineWidth = (w * 0.034 + n * w * 0.014) * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(fx, fy);
      g.stroke();
    }
  };
  tracer(ENCRE, 1.42);
  tracer("#7c8a48", 1);
  tracer("#adb56a", 0.5);
  // Les épines, en poils pâles.
  g.strokeStyle = "rgba(244, 232, 180, 0.9)";
  g.lineWidth = 1.5;
  for (const [x, y, fx, fy] of brins) {
    for (let i = 0; i < 14; i += 1) {
      const u = r();
      const a = r() * 6.28;
      const px = x + (fx - x) * u, py = y + (fy - y) * u;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9);
      g.stroke();
    }
  }
}
/* La chamisa (rabbitbrush) : un buisson gris-vert couronné de fleurs jaunes. */
function chamisa(g, w, h, r) {
  buissonLobes(g, w, h * 0.95, r, "#5c6a3e", "#7f8b52", "#9aa362");
  g.fillStyle = "#e9c63e";
  g.strokeStyle = ENCRE;
  g.lineWidth = 1.6;
  for (let i = 0; i < 46; i += 1) {
    const t = r();
    const x = w * (0.16 + t * 0.68), y = h * (0.62 - r() * 0.46 * Math.sin(t * Math.PI)) - 4;
    g.beginPath();
    g.ellipse(x, y, 6 + r() * 7, 4 + r() * 4, r(), 0, 7);
    g.fill();
    g.stroke();
  }
}
/* Le yucca : une boule de longues feuilles fines, et sa hampe. */
function yucca(g, w, h, r) {
  g.lineCap = "round";
  g.strokeStyle = ENCRE;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(w / 2, h * 0.6);
  g.lineTo(w * 0.53, h * 0.12);
  g.stroke();
  g.strokeStyle = "#a07a3f";
  g.lineWidth = 2.6;
  g.stroke();
  for (let i = 0; i < 14; i += 1) {
    g.fillStyle = r() > 0.5 ? "#e8dcb0" : "#d2c292";
    g.beginPath();
    g.ellipse(w * 0.53 + (r() - 0.5) * 22, h * (0.12 + r() * 0.2), 7, 5, r(), 0, 7);
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = 1.5;
    g.stroke();
  }
  for (let couche = 0; couche < 3; couche += 1) {
    const n = 26 - couche * 7;
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      const a = -Math.PI * (0.02 + t * 0.96);
      feuille(g, w / 2, h * 0.98, a, h * (0.5 - couche * 0.1) * (0.8 + r() * 0.3), w * 0.018, ["#5d7a3a", "#74914a", "#8fa858"][couche], 2.4);
    }
  }
}
/* L'arbre de Josué : un tronc écailleux, des branches tordues, des pompons de feuilles. */
function josue(g, w, h, r) {
  const pompons = [];
  const branche = (x, y, a, l, e, n) => {
    const fx = x + Math.cos(a) * l, fy = y + Math.sin(a) * l;
    const mx = (x + fx) / 2 + Math.cos(a + 1.57) * l * 0.1, my = (y + fy) / 2 + Math.sin(a + 1.57) * l * 0.1;
    g.lineCap = "round";
    for (const [c, k] of [[ENCRE, 1.3], ["#6c5438", 1], ["#8a7048", 0.45]]) {
      g.strokeStyle = c;
      g.lineWidth = e * k;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(mx, my, fx, fy);
      g.stroke();
    }
    if (n > 0) {
      const nb = n > 1 ? 2 + Math.floor(r() * 2) : 2;
      for (let i = 0; i < nb; i += 1) branche(fx, fy, a + (i - (nb - 1) / 2) * (0.75 + r() * 0.35), l * (0.66 + r() * 0.18), e * 0.72, n - 1);
    } else pompons.push([fx, fy]);
  };
  branche(w / 2, h, -Math.PI / 2, h * 0.3, w * 0.075, 3);
  for (const [x, y] of pompons) {
    for (let i = 0; i < 16; i += 1) feuille(g, x, y, -Math.PI * (0.02 + (i / 15) * 0.96), w * 0.1 * (0.8 + r() * 0.5), w * 0.012, i % 2 ? "#6b8444" : "#82994f", 1.8);
    for (let i = 0; i < 6; i += 1) feuille(g, x, y, Math.PI * (0.2 + (i / 5) * 0.6), w * 0.07, w * 0.01, "#7a6a3e", 1.6);
  }
}
/* Le genévrier des mesas : une boule irrégulière, sombre dessous, jaune-vert dessus, posée sur un petit tronc. */
function genevrier(g, w, h, r, sombre = "#4f6530", moyen = "#7a8c3c", clair = "#a8ac4a") {
  g.strokeStyle = ENCRE;
  g.lineWidth = w * 0.06;
  g.beginPath();
  g.moveTo(w / 2, h);
  g.lineTo(w / 2, h * 0.7);
  g.stroke();
  g.strokeStyle = "#6e5236";
  g.lineWidth = w * 0.028;
  g.stroke();
  buissonLobes(g, w, h * 0.85, r, sombre, moyen, clair);
}
/* Les broussailles sèches, sans feuilles : un fouillis de brindilles. */
function broussaille(g, w, h, r) {
  g.lineCap = "round";
  const brins = [];
  const pousse = (x, y, a, l, n) => {
    const fx = x + Math.cos(a) * l, fy = y + Math.sin(a) * l;
    brins.push([x, y, fx, fy, n]);
    if (n > 0) for (let i = 0; i < 3; i += 1) pousse(fx, fy, a + (r() - 0.5) * 1.5, l * 0.68, n - 1);
  };
  for (let i = 0; i < 5; i += 1) pousse(w / 2 + (r() - 0.5) * 20, h, -Math.PI * (0.2 + r() * 0.6), h * 0.3, 3);
  for (const [c, k] of [[ENCRE, 1.6], ["#a07e50", 1]]) {
    g.strokeStyle = c;
    for (const [x, y, fx, fy, n] of brins) {
      g.lineWidth = (1.6 + n * 1.2) * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(fx, fy);
      g.stroke();
    }
  }
}
/* Le cactus tonneau. */
function barrique(g, w, h, r) {
  const cx = w / 2, cy = h * 0.6, rx = w * 0.3, ry = h * 0.38;
  g.fillStyle = "#567a3a";
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, 7);
  g.fill();
  g.strokeStyle = ENCRE;
  g.lineWidth = 5;
  g.stroke();
  g.lineWidth = 2.4;
  g.strokeStyle = "rgba(30, 44, 14, 0.85)";
  for (const k of [-0.75, -0.4, -0.1, 0.2, 0.5, 0.8]) {
    g.beginPath();
    g.ellipse(cx, cy, Math.abs(k) * rx, ry, 0, -Math.PI / 2, Math.PI / 2, k < 0);
    g.stroke();
  }
  g.fillStyle = "rgba(150, 175, 90, 0.5)";
  g.beginPath();
  g.ellipse(cx - rx * 0.3, cy - ry * 0.25, rx * 0.25, ry * 0.5, 0.2, 0, 7);
  g.fill();
  g.fillStyle = "#e0523a";
  for (let i = 0; i < 7; i += 1) {
    g.beginPath();
    g.arc(cx + (i - 3) * rx * 0.2, cy - ry + Math.abs(i - 3) * 4, 6, 0, 7);
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = 1.6;
    g.stroke();
  }
  void r;
}

// La planche : chaque dessin a sa case, en cases de 256 px (un saguaro en prend deux de haut).
const CASES = [];
const CASE = 256, LARGEUR_P = 4096, HAUTEUR_P = 4096;
function planche() {
  const c = document.createElement("canvas");
  c.width = LARGEUR_P;
  c.height = HAUTEUR_P;
  const g = c.getContext("2d");
  let x = 0, y = 0, rangee = 0;
  const ajoute = (nom, cw, ch, dessine) => {
    const w = cw * CASE, h = ch * CASE;
    if (x + w > LARGEUR_P) { x = 0; y += rangee; rangee = 0; }
    rangee = Math.max(rangee, h);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x + 6, y + 6);
    dessine(g, w - 12, h - 12);
    g.restore();
    CASES.push({ nom, u0: (x + 6) / LARGEUR_P, v0: 1 - (y + h - 6) / HAUTEUR_P, du: (w - 12) / LARGEUR_P, dv: (h - 12) / HAUTEUR_P, rapport: (w - 12) / (h - 12) });
    x += w;
  };
  const tonsSauge = [["#3f5a24", "#587a30", "#7c9a3a", "#a8b84a"], ["#46602c", "#5f7f38", "#86a044", "#b4be52"], ["#54662e", "#76883c", "#9aa548", "#c4c45a"]];
  tonsSauge.forEach((t, i) => ajoute(`sauge${i}`, 2, 2, (g2, w, h) => buissonFeuilles(g2, w, h, hasard(11 + i * 7), t)));
  [["#55644a", "#7c8a64", "#a4ac82"], ["#4f5f40", "#6f8254", "#96a26a"], ["#5e6a4c", "#88906a", "#b0b48c"], ["#616a40", "#8f9456", "#b8b86a"]].forEach((t, i) => ajoute(`maquis${i}`, 2, 2, (g2, w, h) => buissonLobes(g2, w, h, hasard(211 + i * 9), t[0], t[1], t[2])));
  const tonsHerbe = [["#e2c04e", "#c9a23a", "#f0d874"], ["#d8b444", "#b8922e", "#eacb60"], ["#c9ae56", "#a98e3e", "#e0cc7a"], ["#d9c26a", "#bea048", "#ece096"]];
  tonsHerbe.forEach((t, i) => ajoute(`herbe${i}`, 1, 1, (g2, w, h) => touffe(g2, w, h, hasard(401 + i * 13), t, 14 + i * 2)));
  tonsHerbe.slice(0, 2).forEach((t, i) => ajoute(`grande${i}`, 2, 1, (g2, w, h) => touffe(g2, w, h, hasard(451 + i * 13), t, 26)));
  ajoute("broussaille0", 2, 2, (g2, w, h) => broussaille(g2, w, h, hasard(511)));
  ajoute("broussaille1", 2, 2, (g2, w, h) => broussaille(g2, w, h, hasard(521)));
  const brasSag = (h) => [
    [[1, h * 0.52, 88, h * 0.22], [-1, h * 0.62, 78, h * 0.2]],
    [[1, h * 0.42, 92, h * 0.26]],
    [[-1, h * 0.46, 86, h * 0.2], [1, h * 0.6, 84, h * 0.17], [1, h * 0.36, 96, h * 0.14]],
    [],
  ];
  for (let i = 0; i < 4; i += 1) ajoute(`saguaro${i}`, 2, 4, (g2, w, h) => saguaro(g2, w, h, hasard(601 + i * 7), brasSag(h)[i]));
  for (let i = 0; i < 3; i += 1) ajoute(`figuier${i}`, 2, 2, (g2, w, h) => figuier(g2, w, h, hasard(701 + i * 11)));
  for (let i = 0; i < 3; i += 1) ajoute(`cholla${i}`, 2, 2, (g2, w, h) => cholla(g2, w, h, hasard(801 + i * 17)));
  for (let i = 0; i < 2; i += 1) ajoute(`chamisa${i}`, 2, 2, (g2, w, h) => chamisa(g2, w, h, hasard(901 + i * 19)));
  for (let i = 0; i < 2; i += 1) ajoute(`yucca${i}`, 2, 2, (g2, w, h) => yucca(g2, w, h, hasard(1001 + i * 23)));
  for (let i = 0; i < 3; i += 1) ajoute(`josue${i}`, 3, 4, (g2, w, h) => josue(g2, w, h, hasard(1101 + i * 29)));
  for (let i = 0; i < 3; i += 1) ajoute(`genevrier${i}`, 2, 2, (g2, w, h) => genevrier(g2, w, h, hasard(1201 + i * 31)));
  ajoute("barrique0", 1, 1, (g2, w, h) => barrique(g2, w, h, hasard(1301)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---------------------------------------------------------------------------------------- les plantes debout
const uTemps = { value: 0 };
const uPerso = { value: new THREE.Vector2() };
const AFFICHE_VS = /* glsl */`
  vec3 origine = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec2 versCam = normalize(cameraPosition.xz - origine.xz + vec2(1e-3));
  float vent = sin(uTemps * 1.6 + origine.x * 0.31 + origine.z * 0.23) * 0.5 + sin(uTemps * 3.7 + origine.x * 0.8) * 0.2;
  vec3 transformed = vec3(position.x * versCam.y, position.y, -position.x * versCam.x);
  float souple = position.y * position.y * aSouple;
  transformed.x += vent * souple * 0.09;
  transformed.z += vent * souple * 0.05;
`;
function materiauAffiche(tex, ombrage) {
  const pose = (s) => {
    s.uniforms.uTemps = uTemps;
    s.vertexShader = `attribute vec4 aCase; attribute float aSouple; uniform float uTemps;\n${s.vertexShader}`
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n  vMapUv = aCase.xy + uv * aCase.zw;")
      .replace("#include <begin_vertex>", AFFICHE_VS);
    if (s.vertexShader.includes("#include <beginnormal_vertex>")) {
      s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", `
        vec3 org0 = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 vc0 = normalize(cameraPosition.xz - org0.xz + vec2(1e-3));
        vec3 objectNormal = normalize(vec3(vc0.x * 0.5, 1.0, vc0.y * 0.5));`);
    }
  };
  if (ombrage) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
    m.onBeforeCompile = pose;
    m.customProgramCacheKey = () => "affiche-ombre";
    return m;
  }
  const m = new THREE.MeshToonMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, gradientMap: K.DEGRADE });
  m.onBeforeCompile = (s) => {
    pose(s);
    // Un grand cactus entre la caméra et le perso n'est pas dessiné : son ombre reste au sol, comme pour un bâtiment.
    s.uniforms.uPerso = uPerso;
    s.vertexShader = (`uniform vec2 uPerso;
${s.vertexShader}`).replace("#include <project_vertex>", `#include <project_vertex>
      {
        float hPlante = length(instanceMatrix[1].xyz);
        if (hPlante > 1.0) {
          vec2 aP = cameraPosition.xz, bP = uPerso - aP;
          float qP = clamp(dot(origine.xz - aP, bP) / max(dot(bP, bP), 0.001), 0.0, 1.0);
          vec2 eP = origine.xz - aP - bP * qP;
          float rP = 0.7 + hPlante * 0.14;
          if (qP > 0.02 && qP < 0.97 && dot(eP, eP) < rP * rP) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }
      }`);
    // Marquées : le rendu n'y repasse pas d'encre, elles ont déjà la leur.
    s.fragmentShader = s.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  gl_FragColor.a = 0.5;");
  };
  m.customProgramCacheKey = () => "affiche";
  return m;
}

export function flore(libre, qualite = {}) {
  const tex = planche();
  const par = Object.fromEntries(CASES.map((c) => [c.nom, c]));
  const r = hasard(777);
  const liste = [];
  const pose = (nom, x, z, hauteur, souple = 1) => {
    const c = par[nom];
    if (!c) return;
    const y = R.hauteurFine(x, z);
    liste.push({ c, x, y: y - 0.03, z, h: hauteur, l: hauteur * c.rapport, s: souple * (r() > 0.5 ? 1 : -1) });
  };
  const densite = qualite.ao === 0 ? 0.45 : qualite.ao >= 16 ? 1.5 : 1;
  const nb = (n) => Math.round(n * densite);
  // Le sol décide : en plaques, jamais de manière uniforme.
  const plaques = (x, z, e, s) => R.fbm(x * e + 41, z * e - 17, 3) > s;
  const tirer = (n, rMin, rMax, marge, test, fait) => {
    let faits = 0;
    for (let essai = 0; essai < n * 7 && faits < n; essai += 1) {
      const a = r() * Math.PI * 2, d = rMin + (rMax - rMin) * r() ** 1.5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!libre(x, z, marge)) continue;
      if (R.pente(x, z) > 0.42) continue;
      if (test && !test(x, z)) continue;
      fait(x, z);
      faits += 1;
    }
  };

  // Le maquis et la sauge : le fond du paysage.
  tirer(nb(5200), 70, 1600, 0.5, (x, z) => plaques(x, z, 0.012, 0.42), (x, z) => pose(r() < 0.45 ? `sauge${Math.floor(r() * 3)}` : `maquis${Math.floor(r() * 4)}`, x, z, 0.7 + r() * 1, 1));
  // L'herbe sèche, partout, très nombreuse.
  tirer(nb(14000), 50, 900, 0.2, (x, z) => plaques(x, z, 0.03, 0.34), (x, z) => pose(r() < 0.75 ? `herbe${Math.floor(r() * 4)}` : `grande${Math.floor(r() * 2)}`, x, z, 0.35 + r() * 0.42, 1.4));
  // Les broussailles.
  tirer(nb(900), 60, 800, 0.5, null, (x, z) => pose(`broussaille${Math.floor(r() * 2)}`, x, z, 0.6 + r() * 0.7, 0.6));
  // Les saguaros : ils restent à distance des rues, de plus en plus nombreux quand on s'éloigne, et par colonies.
  const N = P.plantes();
  for (const s of N.saguaros) pose(`saguaro${s.v}`, s.x, s.z, s.h, 0);
  for (const s of N.josues) pose(`josue${s.v}`, s.x, s.z, s.h, 0.04);
  // Les figuiers de Barbarie, en colonies.
  tirer(nb(320), 85, 1300, 1, (x, z) => plaques(x, z, 0.008, 0.46), (x, z) => {
    const n = 2 + Math.floor(r() * 5);
    for (let i = 0; i < n; i += 1) {
      const a = r() * 6.28, d = r() * 3.6;
      if (libre(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) pose(`figuier${Math.floor(r() * 3)}`, x + Math.cos(a) * d, z + Math.sin(a) * d, 0.8 + r() * 0.7, 0.1);
    }
  });
  // Le cholla, plutôt au sud et à l'est.
  tirer(nb(520), 85, 1300, 1, (x, z) => plaques(x + z * 0.5, z, 0.006, 0.47), (x, z) => pose(`cholla${Math.floor(r() * 3)}`, x, z, 1 + r() * 1.3, 0.1));
  // La chamisa, en tache jaune, surtout le long des lits à sec.
  tirer(nb(520), 90, 1200, 0.6, (x, z) => R.dansArroyo(x, z) > 0.04 || r() < 0.12, (x, z) => pose(`chamisa${Math.floor(r() * 2)}`, x, z, 0.8 + r() * 0.7, 0.8));
  tirer(nb(320), 100, 1200, 0.6, null, (x, z) => pose(`yucca${Math.floor(r() * 2)}`, x, z, 1 + r() * 1.1, 0.3));
  tirer(nb(160), 100, 900, 0.6, null, (x, z) => pose("barrique0", x, z, 0.45 + r() * 0.35, 0));
  // Les genévriers, sur le haut des mesas, et quelques-uns en plaine vers le nord.
  for (let i = 0; i < nb(2600); i += 1) {
    const a = r() * Math.PI * 2, d = 260 + r() * 2500;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = R.hauteur(x, z);
    if (y < 34 || R.pente(x, z, 8) > 0.4) continue;
    if (!plaques(x, z, 0.01, 0.48)) continue;
    pose(`genevrier${Math.floor(r() * 3)}`, x, z, 6 + r() * 7, 0.01);
  }

  // Au pied des maisons, comme sur les dessins : des touffes et de petits buissons le long des murs et des planchers.
  const bords = P.BATIMENTS.flatMap((b) => [b.porche, b.poly].filter(Boolean));
  for (const poly of bords) {
    for (let i = 0; i < poly.length; i += 1) {
      const [ax, az] = P.versMonde(...poly[i]), [bx, bz] = P.versMonde(...poly[(i + 1) % poly.length]);
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 0.9 + r() * 1.6) {
        if (r() < 0.25) continue;
        const u = s / L;
        const nx = (bz - az) / L, nz = -(bx - ax) / L;
        const dec = 0.25 + r() * r() * 1.6;
        for (const c of [1, -1]) {
          const x = ax + (bx - ax) * u + nx * dec * c, z = az + (bz - az) * u + nz * dec * c;
          if (!libre(x, z, 0.06)) continue;
          const t = r();
          if (t < 0.72) pose(`herbe${Math.floor(r() * 4)}`, x, z, 0.26 + r() * 0.34, 1.4);
          else if (t < 0.92) pose(`grande${Math.floor(r() * 2)}`, x, z, 0.3 + r() * 0.3, 1.4);
          else pose(`sauge${Math.floor(r() * 3)}`, x, z, 0.45 + r() * 0.45, 1);
        }
      }
    }
  }

  const geo = new THREE.InstancedBufferGeometry();
  const plan = new THREE.PlaneGeometry(1, 1);
  plan.translate(0, 0.5, 0);
  geo.index = plan.index;
  geo.setAttribute("position", plan.attributes.position);
  geo.setAttribute("normal", plan.attributes.normal);
  geo.setAttribute("uv", plan.attributes.uv);
  const aCase = new Float32Array(liste.length * 4), aSouple = new Float32Array(liste.length);
  liste.forEach((p, i) => {
    aCase.set([p.c.u0, p.c.v0, p.c.du, p.c.dv], i * 4);
    aSouple[i] = p.s;
  });
  geo.setAttribute("aCase", new THREE.InstancedBufferAttribute(aCase, 4));
  geo.setAttribute("aSouple", new THREE.InstancedBufferAttribute(aSouple, 1));
  const inst = new THREE.InstancedMesh(geo, materiauAffiche(tex, false), liste.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  liste.forEach((p, i) => {
    pos.set(p.x, p.y, p.z);
    sc.set(p.l, p.h, 1);
    m.compose(pos, q, sc);
    inst.setMatrixAt(i, m);
  });
  inst.frustumCulled = false;
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.customDepthMaterial = materiauAffiche(tex, true);
  return { inst, nb: liste.length, maj(t, corps) { uTemps.value = t; if (corps) uPerso.value.set(corps.x, corps.z); } };
}

// ---------------------------------------------------------------------------------------- les pierres : des vraies, en relief, que l'encre du rendu détoure
function geoCaillou(graine, details = 2) {
  const g = new THREE.IcosahedronGeometry(1, details);
  const p = g.attributes.position;
  const r = hasard(graine);
  const dep = [r() * 10, r() * 10, r() * 10];
  const n3 = (x, y, z) => Math.sin(x * 2.1 + dep[0]) * Math.sin(y * 2.7 + dep[1]) * Math.sin(z * 1.9 + dep[2]);
  const vu = new Map();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const cle = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!vu.has(cle)) {
      const k = 1 + n3(x, y, z) * 0.34 + Math.sin(x * 5 + dep[1]) * Math.sin(z * 5 + dep[2]) * 0.09;
      vu.set(cle, [x * k, Math.max(y * k * 0.78, -0.3), z * k]);
    }
    p.setXYZ(i, ...vu.get(cle));
  }
  g.computeVertexNormals();
  return g;
}
export function pierres(libre, qualite = {}) {
  const groupe = new THREE.Group();
  groupe.name = "pierres";
  const r = hasard(1999);
  const tons = ["#7d5f60", "#93705f", "#6c5362", "#8a6a56"];
  const N = P.plantes();
  const lots = [[], [], [], []];
  const densite = qualite.ao === 0 ? 0.5 : 1;
  const ajoute = (x, z, s) => { lots[Math.floor(r() * 4)].push({ x, y: R.hauteur(x, z), z, s, a: r() * 6.28, b: r() }); };
  // Les gros : ce sont aussi des obstacles (plan.js).
  for (const b of N.rochers) ajoute(b.x, b.z, b.s);
  // Le petit gravier, en grappes, en ville et au dehors.
  const grappe = (x, z, n, s) => {
    for (let i = 0; i < n; i += 1) {
      const a = r() * 6.28, d = r() * r() * s * 8;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (libre(px, pz, 0.05)) ajoute(px, pz, s * (0.3 + r() * r() * 1.2));
    }
  };
  for (let i = 0; i < 620 * densite; i += 1) {
    const a = r() * 6.28, d = 30 + r() ** 1.4 * 700;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9;
    if (!libre(x, z, 0.1)) continue;
    grappe(x, z, 2 + Math.floor(r() * 7), 0.12 + r() * r() * 0.55);
  }
  // Au bord des rues.
  for (const c of P.CAILLOUX) {
    const [x, z] = P.versMonde(c.x, c.y);
    grappe(x, z, 6, 0.28);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  lots.forEach((lot, v) => {
    if (!lot.length) return;
    const inst = new THREE.InstancedMesh(geoCaillou(31 + v * 19), K.toon(tons[v]), lot.length);
    lot.forEach((b, i) => {
      pos.set(b.x, b.y + b.s * 0.14, b.z);
      e.set(b.a * 0.08, b.a, b.b * 0.2);
      q.setFromEuler(e);
      sc.set(b.s * (0.85 + b.b * 0.5), b.s * (0.6 + b.b * 0.35), b.s);
      m.compose(pos, q, sc);
      inst.setMatrixAt(i, m);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    groupe.add(inst);
  });
  return groupe;
}
