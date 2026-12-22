/* Kafmonde — le sac à dos et les produits du supermarché. Chaque produit a son dessin (le même dans le rayon,
   dans le sac et dans le décor) et ce qu'il rend à la faim et à la soif (f, t : un salé donne soif, un sucre
   cale un peu). Les rayons du supermarché (maps/supermarche.js) l'ouvrent avec openShelf(rayon) : chaque produit
   se paie en Kafpoints (le site encaisse, les prix sont ceux de functions/api/_monde.js) et file dans le sac,
   dans la limite de sa place. Le sac se rouvre n'importe où (bouton en haut, près des jauges) : manger ou boire
   un produit remplit les jauges (besoins.js), et il reste 10, 20 ou 30 secondes dans la main selon sa taille (seconds),
   animé, vu de tout le lieu ;
   on ne prend le suivant qu'une fois la main libre.
   Le contenu du sac reste sur l'appareil, par compte, comme les jauges ; seul l'achat passe par le site. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const STORE = "monde-sac";
  const MAX_EACH = 6;    // de chaque produit
  const MAX_ALL = 20;    // au total
  const TAU = Math.PI * 2;
  const INK = "#2a1d33";

  // ---------- Le petit kit de dessin (grille de 64 × 64, contours encrés) ----------

  const rr = (x, y, w, h, r) => {
    const p = new Path2D();
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
    return p;
  };
  const circle = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const ell = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
  const poly = (points) => {
    const p = new Path2D();
    points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  };
  const paint = (c, path, color, width = 2.6) => {
    c.fillStyle = color;
    c.fill(path);
    c.lineWidth = width;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke(path);
  };
  const line = (c, points, color = INK, width = 2.4) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  };
  const shine = (c, x, y, w, h) => { c.fillStyle = "rgba(255, 255, 255, .6)"; c.fill(rr(x, y, w, h, Math.min(w, h) / 2)); };
  // Du volume : la forme peinte, puis la lumière (en haut à gauche) et l'ombre (en bas à droite) posées dedans, et le
  // contour par-dessus. (x, y, r) : le milieu de la forme et sa taille, à peu près.
  const vol = (c, path, color, x, y, r, width = 2.6, dark = 0.3) => {
    c.fillStyle = color;
    c.fill(path);
    c.save();
    c.clip(path);
    const g = c.createRadialGradient(x - r * 0.42, y - r * 0.48, r * 0.05, x, y, r * 1.18);
    g.addColorStop(0, "rgba(255, 255, 255, .42)");
    g.addColorStop(0.42, "rgba(255, 255, 255, 0)");
    g.addColorStop(0.72, "rgba(60, 20, 50, 0)");
    g.addColorStop(1, `rgba(60, 20, 50, ${dark})`);
    c.fillStyle = g;
    c.fillRect(-64, -64, 192, 192);
    c.restore();
    c.lineWidth = width;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke(path);
  };
  // Un reflet en virgule, comme sur une vitre ou un fruit verni.
  const gloss = (c, x, y, w, h, a = -0.5) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = "rgba(255, 255, 255, .78)";
    c.beginPath();
    c.ellipse(0, 0, w, h, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(w * 0.2, h + 2.6, Math.min(w, h) * 0.45, 0, TAU);
    c.fill();
    c.restore();
  };
  // Une forme à bord ondulé (une feuille de salade, un biscuit) : n bosses autour de (x, y).
  const frill = (x, y, rx, ry, n, depth, phase = 0) => {
    const p = new Path2D();
    for (let i = 0; i <= n * 6; i += 1) {
      const a = (i / (n * 6)) * TAU + phase;
      const k = 1 - depth * (0.5 - 0.5 * Math.cos(i * TAU / 6));
      if (i) p.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); else p.moveTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
    }
    p.closePath();
    return p;
  };

  const bottle = ({ body, cap, label, big = false }) => (c) => {
    const [x0, w, top, neck, nw] = big ? [12, 40, 15, 3, 18] : [19, 26, 18, 5, 12];
    const shape = new Path2D();
    shape.moveTo(32 - nw / 2, neck + 3);
    shape.lineTo(32 - nw / 2, top - 1);
    shape.bezierCurveTo(32 - nw / 2, top + 4, x0, top + 2, x0, top + 10);
    shape.lineTo(x0, 56);
    shape.quadraticCurveTo(x0, 60, x0 + 4, 60);
    shape.lineTo(x0 + w - 4, 60);
    shape.quadraticCurveTo(x0 + w, 60, x0 + w, 56);
    shape.lineTo(x0 + w, top + 10);
    shape.bezierCurveTo(x0 + w, top + 2, 32 + nw / 2, top + 4, 32 + nw / 2, top - 1);
    shape.lineTo(32 + nw / 2, neck + 3);
    shape.closePath();
    vol(c, shape, body, 32, 38, 24, 2.6, 0.22);
    // Le fond plus clair (la lumière qui traverse), et les cerclages du plastique.
    c.save();
    c.clip(shape);
    c.fillStyle = "rgba(255, 255, 255, .22)";
    c.fillRect(x0, 51, w, 10);
    c.restore();
    line(c, [[x0 + 2, 51], [x0 + w - 2, 51]], "rgba(42, 29, 51, .35)", 1.4);
    line(c, [[x0 + 2, top + 12], [x0 + w - 2, top + 12]], "rgba(42, 29, 51, .3)", 1.4);
    // L'étiquette, avec sa petite vague dessinée.
    const lab = rr(x0, big ? 30 : 32, w, big ? 17 : 15, 1.5);
    vol(c, lab, label, 32, 38, 16, 2.2, 0.18);
    c.save();
    c.clip(lab);
    line(c, [[x0 + 3, big ? 40 : 41], [x0 + w * 0.3, big ? 36 : 37.5], [x0 + w * 0.55, big ? 40 : 41], [x0 + w - 3, big ? 35.5 : 37]], body, 2.6);
    c.restore();
    // Le bouchon strié.
    const capX = 32 - (nw + 2) / 2;
    vol(c, rr(capX, 0, nw + 2, neck + 4, 2), cap, 32, 3, 8, 2.4, 0.35);
    for (let x = capX + 3; x < capX + nw; x += 3) line(c, [[x, 2], [x, neck + 2]], "rgba(0, 0, 0, .22)", 1);
    gloss(c, x0 + 5, top + 18, 1.6, 7, 0);
  };
  const can = ({ body, band, text = "#fff" }) => (c) => {
    const shape = new Path2D();
    shape.moveTo(19, 12);
    shape.lineTo(19, 53);
    shape.quadraticCurveTo(19, 57, 23, 57.5);
    shape.lineTo(41, 57.5);
    shape.quadraticCurveTo(45, 57, 45, 53);
    shape.lineTo(45, 12);
    shape.closePath();
    vol(c, shape, body, 32, 34, 22, 2.6, 0.3);
    // Les reflets verticaux du métal.
    c.save();
    c.clip(shape);
    c.fillStyle = "rgba(255, 255, 255, .35)";
    c.fillRect(22, 10, 3, 48);
    c.fillStyle = "rgba(0, 0, 0, .14)";
    c.fillRect(39, 10, 6, 48);
    c.restore();
    vol(c, rr(19, 27, 26, 13, 1), band, 32, 33, 14, 2.2, 0.2);
    c.fillStyle = text;
    c.beginPath();
    c.arc(32, 33.5, 3.4, 0, TAU);
    c.fill();
    c.fillStyle = body;
    c.beginPath();
    c.arc(32, 33.5, 1.5, 0, TAU);
    c.fill();
    // Le dessus en alu, son bord roulé et la languette.
    paint(c, ell(32, 11, 13, 4.5), "#d9dde6", 2.2);
    paint(c, ell(32, 11.5, 9.5, 2.8), "#bcc3cf", 1.4);
    paint(c, rr(29, 9, 7, 3.6, 1.8), "#eef1f6", 1.4);
    gloss(c, 23.5, 24, 1.2, 6, 0);
  };
  const carton = ({ body, dot }) => (c) => {
    // Le toit du carton (pignon plié), la soudure en haut, la face de devant et le côté dans l'ombre.
    paint(c, rr(25, 3, 14, 5, 1), "#f4ede0", 2);
    vol(c, poly([[16, 20], [24, 7], [40, 7], [48, 20]]), "#f4ede0", 32, 13, 14, 2.6, 0.2);
    line(c, [[32, 7], [32, 20]], "rgba(42, 29, 51, .35)", 1.4);
    vol(c, rr(16, 18, 32, 42, 3), body, 30, 38, 26, 2.6, 0.2);
    c.save();
    c.clip(rr(16, 18, 32, 42, 3));
    c.fillStyle = "rgba(60, 40, 90, .12)";
    c.fillRect(40, 18, 10, 44);
    c.fillStyle = dot;
    c.beginPath();
    c.moveTo(16, 54);
    c.quadraticCurveTo(26, 49, 34, 54);
    c.quadraticCurveTo(42, 59, 48, 53);
    c.lineTo(48, 62);
    c.lineTo(16, 62);
    c.fill();
    c.restore();
    paint(c, rr(16, 18, 32, 42, 3), "rgba(0,0,0,0)");
    paint(c, circle(32, 37, 9), dot, 2.2);
    paint(c, circle(32, 37, 4), "#fff", 1.8);
    gloss(c, 20.5, 28, 1.4, 6, 0);
  };
  const jar = ({ inside, lid }) => (c) => {
    const glass = rr(15, 17, 34, 42, 9);
    paint(c, glass, "#e5f4ff");
    vol(c, rr(18, 27, 28, 29, 6), inside, 30, 40, 18, 2, 0.28);
    // Des morceaux dans la compote, vus à travers le verre.
    for (const [x, y] of [[24, 38], [36, 44], [30, 50], [40, 34]]) paint(c, ell(x, y, 2.2, 1.6), "rgba(255, 230, 170, .85)", 0.8);
    c.save();
    c.clip(glass);
    c.fillStyle = "rgba(200, 230, 255, .25)";
    c.fillRect(15, 17, 34, 42);
    c.restore();
    paint(c, glass, "rgba(0,0,0,0)");
    vol(c, rr(18, 8, 28, 11, 3), lid, 32, 12, 14, 2.6, 0.3);
    for (let x = 22; x < 44; x += 4) line(c, [[x, 10], [x, 17]], "rgba(0, 0, 0, .2)", 1.2);
    // L'étiquette ronde, à petits carreaux.
    paint(c, ell(32, 41, 9, 6), "#fff8ec", 1.8);
    line(c, [[26, 41], [38, 41]], "#ee3b2f", 1.4);
    gloss(c, 19.5, 30, 1.5, 7, 0);
  };
  const bag = ({ body, accent }) => (c) => {
    const p = new Path2D();
    p.moveTo(12, 12);
    for (let i = 0; i < 6; i += 1) p.lineTo(12 + i * 8 + 4, 8), p.lineTo(12 + (i + 1) * 8, 12);
    p.lineTo(52, 56);
    for (let i = 6; i > 0; i -= 1) p.lineTo(12 + i * 8 - 4, 60), p.lineTo(12 + (i - 1) * 8, 56);
    p.closePath();
    vol(c, p, body, 30, 32, 28, 2.6, 0.3);
    // Les soudures du haut et du bas, et les plis du sachet gonflé.
    line(c, [[13, 15], [51, 15]], "rgba(42, 29, 51, .4)", 1.4);
    line(c, [[13, 53], [51, 53]], "rgba(42, 29, 51, .4)", 1.4);
    line(c, [[16, 18], [19, 24]], "rgba(255, 255, 255, .5)", 1.6);
    line(c, [[47, 48], [44, 51]], "rgba(0, 0, 0, .2)", 1.6);
    paint(c, ell(32, 34, 14, 13), accent, 2.2);
    paint(c, ell(32, 34, 10.5, 9.5), shadeHex(accent, 0.25), 1.2);
    // Une chips ondulée, posée sur le rond.
    const chip = frill(32, 35, 8, 6, 5, 0.12, 0.3);
    vol(c, chip, "#ffe27a", 32, 35, 8, 1.8, 0.35);
    line(c, [[27, 34], [30, 32], [33, 35], [36, 33]], "rgba(200, 130, 20, .7)", 1.2);
    gloss(c, 17, 22, 1.5, 7, 0.1);
  };
  const tin = ({ label }) => (c) => {
    vol(c, rr(14, 14, 36, 42, 5), "#cfd5df", 30, 34, 26, 2.6, 0.3);
    // Les cerclages du métal, en haut et en bas.
    for (const y of [19, 50]) line(c, [[15, y], [49, y]], "rgba(42, 29, 51, .3)", 1.3);
    vol(c, rr(14, 24, 36, 22, 1), label, 30, 34, 22, 2.2, 0.25);
    // Le dessin des haricots, dans leur sauce.
    paint(c, ell(32, 36, 9, 6), "#ffb347", 1.6);
    for (const [x, y, a] of [[28, 35, 0.4], [33, 38, -0.3], [36, 34, 0.2], [30, 39, 0]]) paint(c, ell(x, y, 2.4, 1.5, a), "#fff2d6", 1);
    paint(c, ell(32, 14, 18, 5), "#e8ecf3", 2.2);
    paint(c, ell(32, 14, 13, 3), "#d4d9e2", 1.2);
    gloss(c, 18.5, 31, 1.2, 7, 0);
  };

  // Une couleur plus claire (amount > 0) ou plus sombre.
  function shadeHex(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const mix = (v) => Math.round(amount > 0 ? v + (255 - v) * amount : v * (1 + amount));
    return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
  }

  const apple = (color) => (c) => {
    const p = new Path2D();
    p.moveTo(32, 25);
    p.bezierCurveTo(26, 17, 9, 19, 10, 37);
    p.bezierCurveTo(11, 50, 21, 57, 27.5, 55.5);
    p.bezierCurveTo(30, 55, 34, 55, 36.5, 55.5);
    p.bezierCurveTo(43, 57, 53, 50, 54, 37);
    p.bezierCurveTo(55, 19, 38, 17, 32, 25);
    p.closePath();
    vol(c, p, color, 32, 38, 23);
    // Des petites taches claires dans la peau, et le creux de la queue.
    c.fillStyle = "rgba(255, 236, 190, .5)";
    for (const [x, y] of [[40, 32], [44, 42], [36, 48], [22, 46], [46, 34]]) c.fillRect(x, y, 1.4, 1.4);
    line(c, [[28, 25.5], [32, 27.5], [36, 25.5]], shadeHex(color, -0.35), 1.6);
    line(c, [[32, 26], [34, 10]], "#6b4423", 3.4);
    const leaf = ell(42, 13, 8, 3.8, -0.5);
    vol(c, leaf, "#58b84a", 42, 13, 8, 2.2, 0.3);
    line(c, [[35.5, 16.5], [48, 9.5]], "#3f8f34", 1.2);
    gloss(c, 18.5, 33, 2.2, 5, 0.5);
  };
  const banana = (c) => {
    const p = new Path2D();
    p.moveTo(10, 24);
    p.bezierCurveTo(20, 56, 48, 58, 58, 30);
    p.lineTo(52, 26);
    p.bezierCurveTo(46, 44, 26, 46, 16, 20);
    p.closePath();
    vol(c, p, "#ffd83a", 34, 40, 26, 2.6, 0.32);
    // L'arête sur la longueur, quelques taches brunes de banane bien mûre, et le bout noir.
    c.save();
    c.clip(p);
    c.beginPath();
    c.moveTo(12, 23);
    c.bezierCurveTo(22, 52, 46, 54, 56, 29);
    c.lineWidth = 2;
    c.strokeStyle = "#e3b100";
    c.stroke();
    c.fillStyle = "rgba(120, 80, 20, .45)";
    for (const [x, y, r] of [[30, 47, 1.3], [41, 46, 1], [24, 41, 0.9], [47, 41, 1.1]]) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.restore();
    paint(c, ell(56, 29, 2.6, 2.2, 0.6), "#4a3418", 1.6);
    paint(c, poly([[7, 17], [14, 15], [17, 22], [11, 25]]), "#8b6a2a", 2);
    paint(c, rr(6, 13, 7, 6, 2), "#5c7a2a", 1.8);
    gloss(c, 22, 38, 1.4, 5, -0.9);
  };
  const tomato = (c) => {
    const body = ell(32, 38, 22, 19);
    vol(c, body, "#ee3b2f", 32, 38, 22);
    // Les côtes de la tomate, à peine marquées.
    c.save();
    c.clip(body);
    for (const x of [22, 42]) {
      c.beginPath();
      c.moveTo(32, 22);
      c.quadraticCurveTo(x, 34, 32 + (x - 32) * 0.6, 56);
      c.lineWidth = 1.6;
      c.strokeStyle = "rgba(150, 20, 20, .35)";
      c.stroke();
    }
    c.restore();
    vol(c, poly([[32, 20], [37, 24], [46, 21], [40, 28], [44, 34], [32, 30], [20, 34], [24, 28], [18, 21], [27, 24]]), "#58b84a", 32, 27, 12, 2.2, 0.3);
    line(c, [[32, 24], [33, 16]], "#3f8f34", 3);
    gloss(c, 18.5, 36, 2.4, 5, 0.6);
  };
  const carrot = (c) => {
    // Les fanes derrière, puis la carotte un peu bombée, ses stries et ses radicelles.
    for (const [x, y, a, col] of [[9, 12, 0.8, "#44a03a"], [14, 9, 1.1, "#58b84a"], [7, 18, 0.4, "#3f8f34"]]) {
      const leaf = ell(x, y, 7, 2.6, a);
      vol(c, leaf, col, x, y, 8, 1.8, 0.25);
    }
    const p = new Path2D();
    p.moveTo(9, 23);
    p.bezierCurveTo(10, 15, 17, 11, 22, 12);
    p.bezierCurveTo(36, 22, 50, 36, 57, 49);
    p.quadraticCurveTo(56, 53, 52, 52);
    p.bezierCurveTo(38, 43, 22, 34, 9, 23);
    p.closePath();
    vol(c, p, "#ff8a1e", 30, 30, 26, 2.6, 0.3);
    for (const [x, y] of [[20, 22], [29, 30], [38, 37], [46, 44]]) {
      line(c, [[x - 2, y + 2.6], [x + 2.4, y - 1.6]], "#d96a00", 1.8);
    }
    line(c, [[34, 36], [32, 40]], INK, 1.2);
    line(c, [[44, 41], [46, 38]], INK, 1.2);
    gloss(c, 16, 17, 1.2, 4, -0.8);
  };
  const salad = (c) => {
    // Une laitue : des feuilles frisées serrées, des plus foncées dehors aux plus claires au cœur, nervurées.
    vol(c, frill(20, 40, 13, 13, 6, 0.16, 0.2), "#58b84a", 20, 40, 13, 2.4, 0.3);
    vol(c, frill(44, 40, 13, 13, 6, 0.16, 0.6), "#4ea842", 44, 40, 13, 2.4, 0.3);
    vol(c, frill(32, 45, 14, 10, 7, 0.14, 0.1), "#6dc24b", 32, 45, 14, 2.4, 0.3);
    vol(c, frill(32, 29, 16, 14, 7, 0.13, 0.4), "#8fdc63", 32, 29, 16, 2.4, 0.25);
    vol(c, frill(32, 31, 9, 8, 5, 0.12, 0), "#c6f08e", 32, 31, 9, 2, 0.2);
    for (const [pts] of [[[[32, 39], [32, 22]]], [[[32, 33], [25, 25]]], [[[32, 33], [39, 25]]], [[[16, 46], [24, 38]]], [[[48, 46], [40, 38]]]]) line(c, pts, "rgba(240, 255, 220, .85)", 1.5);
    gloss(c, 24, 22, 1.4, 3.2, -0.6);
  };
  const orange = (c) => {
    const body = circle(32, 36, 21);
    vol(c, body, "#ff9a1f", 32, 36, 21);
    // La peau granuleuse.
    c.fillStyle = "rgba(200, 90, 0, .4)";
    for (const [x, y] of [[40, 30], [44, 40], [36, 46], [26, 48], [22, 40], [38, 38], [30, 30], [46, 32], [32, 52]]) c.fillRect(x, y, 1.2, 1.2);
    paint(c, circle(32, 17, 2.6), "#7aa83a", 1.6);
    const leaf = ell(39, 13, 8, 3.8, -0.4);
    vol(c, leaf, "#58b84a", 39, 13, 8, 2.2, 0.3);
    line(c, [[33, 15.5], [45, 10.5]], "#3f8f34", 1.2);
    gloss(c, 19.5, 30, 2.2, 5, 0.5);
  };
  const candy = (c) => {
    // Le papillote : les deux bouts plissés, le bonbon rond rayé au milieu.
    for (const side of [-1, 1]) {
      const p = poly([[32 + side * 28, 18], [32 + side * 12, 30], [32 + side * 12, 34], [32 + side * 28, 46], [32 + side * 24, 32]]);
      vol(c, p, "#ff5fb4", 32 + side * 21, 32, 12, 2.6, 0.3);
      for (const dy of [-6, 0, 6]) line(c, [[32 + side * 14, 32 + dy * 0.3], [32 + side * 25, 32 + dy]], "rgba(150, 20, 90, .4)", 1.2);
    }
    const ball = circle(32, 32, 17);
    vol(c, ball, "#ff8fd0", 32, 32, 17);
    c.save();
    c.clip(ball);
    for (const k of [-12, 0, 12]) line(c, [[18 + k, 14], [46 + k, 50]], "#fff", 3.4);
    c.restore();
    paint(c, ball, "rgba(0,0,0,0)");
    gloss(c, 24, 23, 2.2, 4, 0.7);
  };
  const loaf = (c) => {
    c.save();
    c.translate(32, 34);
    c.rotate(-0.55);
    const body = rr(-30, -9, 60, 18, 9);
    vol(c, body, "#e6a24a", 0, -2, 30, 2.6, 0.35);
    // Les grignes, ouvertes et plus claires, et un peu de farine.
    for (const x of [-18, -4, 10]) {
      c.save();
      c.translate(x + 3.5, 0);
      c.rotate(0.9);
      paint(c, ell(0, 0, 6.5, 2.4), "#f6d08a", 1.6);
      c.restore();
    }
    c.fillStyle = "rgba(255, 255, 255, .7)";
    for (const [x, y] of [[-24, -4], [-10, -6], [4, -5], [18, -6], [24, -2], [-2, 4]]) c.fillRect(x, y, 1.3, 1.3);
    c.restore();
  };
  const pie = (c) => {
    vol(c, ell(32, 44, 26, 12), "#c97a30", 32, 44, 26, 2.6, 0.35);
    // La bordure festonnée de la pâte.
    vol(c, frill(32, 38, 24, 11, 14, 0.1), "#f0953a", 32, 38, 24, 2.6, 0.25);
    const filling = ell(32, 38, 17, 7);
    vol(c, filling, "#f8b24e", 32, 38, 17, 2, 0.25);
    c.save();
    c.clip(filling);
    c.fillStyle = "#e88a20";
    for (const [x, y] of [[22, 37], [30, 40], [38, 35], [42, 39]]) {
      c.beginPath();
      c.ellipse(x, y, 2.6, 1.2, 0.2, 0, TAU);
      c.fill();
    }
    c.restore();
    // La part coupée, crème fouettée dessus.
    paint(c, poly([[32, 38], [56, 36], [50, 46]]), "#fff0c8", 2);
    paint(c, poly([[50, 46], [56, 36], [56, 41], [51, 49]]), "#e0a050", 1.8);
    paint(c, frill(30, 31, 5, 3.2, 4, 0.2), "#fffaf0", 1.6);
    gloss(c, 14, 36, 1.2, 3, 1.2);
  };
  const cookie = (c) => {
    // Un bord irrégulier, des craquelures dorées, et des pépites de chocolat qui dépassent.
    const p = new Path2D();
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * TAU;
      const r = 21 + Math.sin(a * 5 + 1) * 0.9 + Math.sin(a * 9) * 0.6;
      if (i) p.lineTo(32 + Math.cos(a) * r, 34 + Math.sin(a) * r); else p.moveTo(32 + Math.cos(a) * r, 34 + Math.sin(a) * r);
    }
    p.closePath();
    vol(c, p, "#d9a05b", 32, 34, 21);
    for (const pts of [[[22, 34], [27, 33], [29, 37]], [[37, 22], [40, 26]], [[36, 38], [41, 36], [44, 38]]]) line(c, pts, "#b37a3a", 1.4);
    for (const [x, y, r] of [[24, 26, 3.4], [38, 30, 3], [28, 42, 3.2], [42, 43, 2.8], [33, 19, 2.6], [20, 36, 2.2], [46, 33, 2.2]]) {
      paint(c, ell(x, y, r, r * 0.86, 0.4), "#5a3420", 1.5);
      c.fillStyle = "rgba(255, 220, 190, .45)";
      c.fillRect(x - r * 0.4, y - r * 0.5, 1.1, 1.1);
    }
  };
  // Les gourmandises du sapin de Noël (noel.js) : on ne les achète pas, elles sortent des paquets.
  const chocoCoin = (c) => {
    paint(c, circle(32, 34, 22), "#e7b23a");
    paint(c, circle(32, 34, 16), "#f6cf5a", 2.2);
    c.fillStyle = "#a8701a";
    c.font = "900 20px Oswald, Impact, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("K", 32, 35);
    line(c, [[18, 18], [22, 15]], "#fff6d0", 3);
    shine(c, 15, 26, 4, 10);
  };
  const gingerman = (c) => {
    const body = new Path2D();
    body.arc(32, 15, 9, 0, TAU);
    body.addPath(rr(22, 22, 20, 22, 8));
    body.addPath(rr(9, 25, 46, 9, 4.5));
    body.addPath(poly([[23, 40], [31, 40], [26, 60], [17, 58]]));
    body.addPath(poly([[33, 40], [41, 40], [47, 58], [38, 60]]));
    c.fillStyle = "#c97a3a";
    c.fill(body);
    c.lineWidth = 2.6;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.stroke(body);
    c.fillStyle = "#c97a3a";
    c.fill(body);
    for (const [x, y] of [[29, 13], [35, 13]]) paint(c, circle(x, y, 1.6), INK, 0.5);
    line(c, [[28, 18], [32, 20], [36, 18]], "#fff", 1.8);
    for (const y of [28, 35]) paint(c, circle(32, y, 2.2), "#e0262f", 1.2);
    line(c, [[12, 29], [16, 30]], "#fff", 1.8);
    line(c, [[48, 30], [52, 29]], "#fff", 1.8);
  };
  const clementine = (c) => {
    paint(c, circle(32, 38, 18), "#ff8a1a");
    paint(c, ell(40, 18, 9, 4, -0.5), "#2f9a44", 2.2);
    paint(c, ell(26, 19, 7, 3.4, 0.5), "#3fae52", 2.2);
    line(c, [[32, 20], [32, 23]], "#6b4423", 3);
    shine(c, 20, 30, 4, 10);
  };
  const cocoa = (c) => {
    paint(c, rr(14, 22, 32, 36, 6), "#e0262f");
    c.save();
    c.beginPath();
    c.arc(47, 40, 8, -Math.PI / 2, Math.PI / 2);
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 2.4;
    c.strokeStyle = "#e0262f";
    c.stroke();
    c.restore();
    paint(c, rr(14, 36, 32, 5, 2), "#fff", 1.6);
    paint(c, ell(30, 22, 16, 5), "#6b3b1f", 2.2);
    paint(c, ell(24, 18, 7, 5), "#fff8ef", 2);
    paint(c, ell(35, 17, 6, 4.4), "#ffe0ea", 2);
    shine(c, 18, 44, 3, 10);
  };
  const yuleLog = (c) => {
    paint(c, rr(6, 26, 46, 24, 12), "#6b3b1f");
    for (const y of [32, 38, 44]) line(c, [[14, y], [44, y + 1]], "#4a2614", 2);
    paint(c, ell(50, 38, 9, 12), "#f3e2c0");
    paint(c, ell(50, 38, 5, 7), "#8a4a24", 1.8);
    paint(c, ell(50, 38, 2, 3), "#f3e2c0", 1.2);
    paint(c, ell(22, 24, 6, 3, -0.4), "#2f9a44", 1.8);
    paint(c, ell(32, 24, 6, 3, 0.4), "#2f9a44", 1.8);
    for (const x of [26, 29]) paint(c, circle(x, 22, 2.4), "#e0262f", 1.2);
    for (const x of [12, 36]) paint(c, circle(x, 26, 1.6), "#fff", 0.8);
  };
  const candyCane = (c) => {
    const path = new Path2D();
    path.moveTo(28, 60);
    path.lineTo(28, 22);
    path.arc(38, 22, 10, Math.PI, 0);
    path.lineTo(48, 28);
    c.lineCap = "round";
    c.lineWidth = 13;
    c.strokeStyle = INK;
    c.stroke(path);
    c.lineWidth = 8;
    c.strokeStyle = "#fff";
    c.stroke(path);
    c.save();
    c.setLineDash([5, 5]);
    c.strokeStyle = "#e0262f";
    c.stroke(path);
    c.restore();
  };
  const kebab = (c) => {
    // Le pain qui s'ouvre en cône, la viande, la salade, la tomate et l'oignon qui dépassent, et un flocon : il est froid.
    paint(c, poly([[8, 24], [56, 24], [38, 61], [26, 61]]), "#f3dfb0");
    paint(c, ell(32, 24, 24, 8), "#a5622f", 2.2);
    for (const [x, y] of [[18, 20], [27, 17], [37, 17], [46, 20]]) paint(c, ell(x, y, 6, 4, (x - 32) * 0.03), "#6fc24e", 1.6);
    for (const [x, y] of [[23, 22], [40, 21]]) paint(c, circle(x, y, 3.6), "#ee3b2f", 1.4);
    paint(c, ell(32, 20, 4, 2.4), "#f4f0ff", 1.2);
    paint(c, poly([[8, 24], [20, 30], [44, 30], [56, 24], [44, 36], [20, 36]]), "#f8e6bd", 2.2);
    line(c, [[22, 44], [42, 44]], "#d9b77a", 2);
    line(c, [[26, 52], [38, 52]], "#d9b77a", 2);
    for (const a of [0, 1, 2]) {
      const r = a * Math.PI / 3;
      line(c, [[52 - Math.cos(r) * 5, 8 - Math.sin(r) * 5], [52 + Math.cos(r) * 5, 8 + Math.sin(r) * 5]], "#8fd3ff", 2);
    }
  };
  // Un croissant doré et une part de fraisier : ils ne se vendent plus en sac (au Kafé, tout se mange sur place),
  // mais ceux déjà achetés restent dans les sacs.
  const croissant = (c) => {
    // Cinq bourrelets feuilletés en arc, les bouts d'abord, le plus gros au milieu, dorés au four.
    const parts = [[-2, 5.5, 4.6, "#de8628"], [2, 5.5, 4.6, "#de8628"], [-1, 8.5, 6.4, "#ea9734"], [1, 8.5, 6.4, "#ea9734"], [0, 10.5, 7.4, "#f4ab45"]];
    const at = (k) => {
      const a = -Math.PI / 2 + k * 0.6;
      return [a, 32 + Math.cos(a) * 16, 46 + Math.sin(a) * 15];
    };
    for (const [k, radial, across, col] of parts) {
      const [a, x, y] = at(k);
      vol(c, ell(x, y, radial, across, a), col, x, y, radial, 2.4, 0.38);
    }
    // Le pli entre deux bourrelets, et les pointes plus foncées.
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const [a, x, y] = at(k);
      line(c, [[x - Math.cos(a) * 5, y - Math.sin(a) * 5], [x + Math.cos(a) * 4, y + Math.sin(a) * 4]], "rgba(120, 55, 5, .6)", 1.3);
    }
    gloss(c, 28, 33, 3.4, 1.3, -0.1);
  };
  const fraisier = (c) => {
    paint(c, poly([[8, 50], [56, 38], [56, 52], [8, 60]]), "#f3e2c0");
    paint(c, poly([[8, 50], [56, 38], [56, 42], [8, 54]]), "#ff9ac0", 2);
    paint(c, poly([[8, 36], [56, 24], [56, 38], [8, 50]]), "#fff6e8");
    for (const [x, y] of [[16, 42], [30, 38], [44, 35]]) paint(c, ell(x, y, 5, 4), "#ee3b4f", 1.6);
    paint(c, poly([[8, 36], [56, 24], [48, 18], [4, 30]]), "#ff7aa8", 2.4);
    paint(c, circle(34, 16, 7), "#ee3b4f", 2.2);
    paint(c, poly([[30, 10], [34, 6], [38, 10], [34, 12]]), "#58b84a", 1.6);
    shine(c, 30, 12, 3, 4);
  };
  const muffin = (c) => {
    // La caissette plissée, le dôme qui déborde, craquelé, des myrtilles et la cerise.
    const cup = poly([[15, 36], [49, 36], [44, 58], [20, 58]]);
    vol(c, cup, "#e9b46a", 32, 46, 18, 2.6, 0.3);
    for (const x of [21, 26.5, 32, 37.5, 43]) line(c, [[x, 37], [x + (32 - x) * 0.25, 57]], "#b57a36", 1.6);
    const top = frill(32, 30, 20, 14, 7, 0.06);
    vol(c, top, "#8a5b3a", 32, 30, 20);
    line(c, [[22, 26], [27, 24], [30, 27]], "#5e3a22", 1.4);
    line(c, [[35, 33], [40, 30], [43, 33]], "#5e3a22", 1.4);
    for (const [x, y] of [[20, 32], [27, 36], [41, 25], [44, 35], [33, 38]]) {
      paint(c, circle(x, y, 2.4), "#4b3c8a", 1.2);
      c.fillStyle = "rgba(255, 255, 255, .55)";
      c.fillRect(x - 1, y - 1.2, 0.9, 0.9);
    }
    paint(c, frill(32, 19, 8, 4.5, 5, 0.18), "#fff6ec", 1.8);
    vol(c, circle(32, 13, 4), "#ee3b2f", 32, 13, 4, 2, 0.35);
    line(c, [[32, 9], [35, 4]], "#5c7a2a", 1.4);
    gloss(c, 25, 22, 2.4, 1.2, -0.3);
  };
  const pizza = (c) => {
    // La part, sa croûte gonflée, le fromage qui coule sur les bords, chorizo, olives et basilic.
    const slice = poly([[8, 14], [56, 14], [32, 60]]);
    vol(c, slice, "#ffc94d", 32, 30, 26, 2.6, 0.25);
    c.save();
    c.clip(slice);
    c.fillStyle = "#ff9f3a";
    for (const [x, y, r] of [[18, 20, 2], [44, 22, 2.4], [34, 46, 1.8], [26, 34, 1.4]]) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.restore();
    // Une coulure de fromage sur le côté.
    paint(c, poly([[46, 33], [49, 33], [49.5, 39], [47.5, 41], [46, 38]]), "#ffd760", 1.6);
    vol(c, rr(7, 9, 50, 9, 4), "#c97a30", 32, 12, 26, 2.6, 0.35);
    for (const [x, y] of [[14, 12], [24, 11], [38, 12.5], [49, 11.5]]) {
      c.fillStyle = "rgba(255, 220, 150, .6)";
      c.beginPath();
      c.ellipse(x, y, 2.4, 1.2, 0, 0, TAU);
      c.fill();
    }
    for (const [x, y] of [[24, 24], [38, 24], [31, 38], [29, 28]]) {
      vol(c, circle(x, y, 4.4), "#d6362c", x, y, 4.4, 1.8, 0.35);
      c.fillStyle = "rgba(255, 230, 200, .55)";
      c.fillRect(x - 1.5, y - 1, 1, 1);
      c.fillRect(x + 1, y + 1, 1, 1);
    }
    for (const [x, y] of [[33, 20], [26, 44]]) paint(c, ell(x, y, 2, 1.6), "#2a2a2e", 1.2);
    for (const [x, y, a] of [[19, 19, -0.4], [42, 31, 0.5]]) paint(c, ell(x, y, 3.4, 1.7, a), "#3f9a3a", 1.2);
  };
  const iceCream = (c) => {
    // Le cornet gaufré, deux boules qui coulent un peu, et la cerise.
    const cone = poly([[21, 33], [43, 33], [32, 61]]);
    vol(c, cone, "#e0a45a", 32, 42, 14, 2.6, 0.3);
    c.save();
    c.clip(cone);
    for (let k = -24; k < 30; k += 6) {
      line(c, [[18 + k, 30], [38 + k, 64]], "#b8792f", 1.4);
      line(c, [[46 - k, 30], [26 - k, 64]], "#b8792f", 1.4);
    }
    c.restore();
    paint(c, cone, "rgba(0,0,0,0)");
    const low = frill(32, 28, 13.5, 11, 7, 0.08, 1.57);
    vol(c, low, "#ff9fd1", 32, 27, 13);
    paint(c, poly([[24, 35], [26.5, 35], [26.5, 41], [24.5, 41.5]]), "#ff9fd1", 1.6);
    vol(c, circle(32, 15, 10), "#fff2b8", 32, 15, 10);
    for (const [x, y] of [[27, 13], [35, 11], [33, 18], [29, 19]]) {
      c.fillStyle = "#6b3b1f";
      c.fillRect(x, y, 1.6, 1.1);
    }
    vol(c, circle(32, 5, 3), "#ee3b2f", 32, 5, 3, 2, 0.35);
    gloss(c, 26, 22, 1.4, 3.2, 0.7);
  };
  const popsicle = (c) => {
    paint(c, rr(28, 38, 8, 22, 3), "#e0b680");
    line(c, [[30, 46], [34, 46]], "rgba(150, 100, 40, .5)", 1);
    const body = rr(18, 4, 28, 40, 14);
    vol(c, body, "#58c8ff", 32, 24, 20);
    c.save();
    c.clip(body);
    // La couche rose ondulée en haut, et le givre.
    c.beginPath();
    c.moveTo(16, 2);
    c.lineTo(48, 2);
    c.lineTo(48, 20);
    c.quadraticCurveTo(43, 24, 38, 21);
    c.quadraticCurveTo(32, 18, 26, 22);
    c.quadraticCurveTo(21, 25, 16, 21);
    c.closePath();
    c.fillStyle = "#ff7aa8";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "rgba(255, 255, 255, .7)";
    for (const [x, y] of [[38, 30], [41, 36], [36, 40], [40, 12], [27, 9]]) c.fillRect(x, y, 1.2, 1.2);
    c.restore();
    paint(c, body, "rgba(0,0,0,0)");
    // Une goutte qui va tomber.
    paint(c, ell(44, 46, 1.8, 2.6), "#58c8ff", 1.4);
    gloss(c, 22.5, 18, 1.6, 8, 0);
  };
  const cheese = (c) => {
    // Une part d'emmental en coin : le dessus, la face avec ses trous creusés, la croûte au bout.
    const front = poly([[6, 40], [58, 28], [58, 46], [6, 46]]);
    vol(c, front, "#ffd23e", 30, 40, 26, 2.6, 0.28);
    const top = poly([[6, 40], [52, 22], [58, 28]]);
    vol(c, top, "#ffe891", 40, 28, 18, 2.4, 0.15);
    paint(c, poly([[58, 28], [52, 22], [52, 24], [58, 30.5]]), "#e9a91d", 1.6);
    paint(c, poly([[56, 28.5], [58, 28], [58, 46], [56, 46]]), "#e9a91d", 1.6);
    for (const [x, y, r] of [[20, 42, 3.4], [36, 37.5, 3], [46, 41, 2.4], [28, 44.5, 1.6]]) {
      paint(c, ell(x, y, r, r * 0.9), "#d99a10", 1.5);
      c.fillStyle = "rgba(120, 70, 0, .4)";
      c.beginPath();
      c.ellipse(x + r * 0.2, y + r * 0.25, r * 0.65, r * 0.5, 0, 0, TAU);
      c.fill();
    }
    // Un trou ouvert sur le dessus.
    paint(c, ell(34, 31, 2.6, 1.2, -0.38), "#d99a10", 1.4);
    gloss(c, 20, 37, 3, 0.9, -0.38);
  };
  const yogurt = (c) => {
    const pot = poly([[16, 16], [48, 16], [43, 58], [21, 58]]);
    vol(c, pot, "#fff", 32, 36, 24, 2.6, 0.22);
    for (const y of [50, 54]) line(c, [[21.5, y], [42.5, y]], "rgba(42, 29, 51, .2)", 1.2);
    const band = poly([[17, 28], [47, 28], [45, 44], [19, 44]]);
    vol(c, band, "#ff7aa8", 32, 36, 16, 2.2, 0.2);
    // Une fraise dessinée sur l'étiquette.
    paint(c, poly([[28, 33], [36, 33], [32, 41]]), "#ee3b2f", 1.6);
    paint(c, poly([[29, 33], [32, 30.5], [35, 33]]), "#58b84a", 1.2);
    c.fillStyle = "#ffe27a";
    for (const [x, y] of [[30.5, 35], [33, 36], [32, 38.5]]) c.fillRect(x, y, 0.9, 0.9);
    // L'opercule et sa languette.
    vol(c, rr(16, 8, 32, 8, 3), "#dfe5ef", 32, 12, 16, 2.6, 0.25);
    paint(c, poly([[44, 9], [52, 4], [54, 8], [46, 13]]), "#cfd6e2", 1.8);
    gloss(c, 20.5, 22, 1.4, 4, 0.1);
  };
  const sausage = (c) => {
    c.save();
    c.translate(32, 34);
    c.rotate(-0.5);
    // La ficelle nouée au bout, puis le saucisson, son gras, sa fleur blanche, et le bout entamé.
    line(c, [[-28, 0], [-33, -3], [-34, -8]], "#d9a05b", 2.2);
    line(c, [[-28, 0], [-33, 3], [-31, 7]], "#d9a05b", 2.2);
    const body = rr(-28, -9, 56, 18, 9);
    vol(c, body, "#b8402f", 0, -2, 28, 2.6, 0.35);
    c.save();
    c.clip(body);
    c.fillStyle = "rgba(255, 255, 255, .22)";
    for (const [x, y, r] of [[-20, -5, 3], [-6, -7, 2.6], [8, -6, 3], [20, -5, 2.4], [-14, 5, 2.2], [4, 6, 2.4]]) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    c.restore();
    for (const [x, y, r] of [[-14, -2, 2.2], [-3, 3, 1.8], [9, -3, 2], [16, 3, 1.6], [-21, 3, 1.4]]) paint(c, ell(x, y, r, r * 0.8), "#f1c9b8", 1.1);
    line(c, [[-26, 0], [-24, 0]], INK, 1.6);
    paint(c, ell(26, 0, 3.6, 8.2), "#d75a4c", 2);
    for (const [x, y] of [[25.5, -4], [26.5, 1], [25, 4]]) paint(c, circle(x, y, 1), "#ffe0d6", 0.6);
    c.restore();
  };

  // ---------- Les produits ----------
  // f : faim rendue, t : soif rendue (négatif : ça donne soif). drink : on boit, sinon on mange.

  const PRODUCTS = {
    "eau-s": { name: "Petite eau", t: 16, drink: true, draw: bottle({ body: "#bfe8ff", cap: "#2f7fd0", label: "#fff" }) },
    "eau-m": { name: "Bouteille d'eau", t: 28, drink: true, draw: bottle({ body: "#aee0ff", cap: "#1f6fc0", label: "#e9f7ff" }) },
    "eau-g": { name: "Grande bouteille d'eau", t: 50, drink: true, draw: bottle({ body: "#9ed8ff", cap: "#1f6fc0", label: "#e9f7ff", big: true }) },
    "jus-pomme": { name: "Jus de pomme", f: 5, t: 30, drink: true, draw: bottle({ body: "#ffd24e", cap: "#4aa83a", label: "#ee3b2f" }) },
    "jus-tomate": { name: "Jus de tomate", f: 7, t: 26, drink: true, draw: bottle({ body: "#e83a2f", cap: "#2a1d33", label: "#fff1d0" }) },
    "jus-orange": { name: "Jus d'orange", f: 5, t: 30, drink: true, draw: bottle({ body: "#ff9a1f", cap: "#58b84a", label: "#fff1d0" }) },
    lait: { name: "Lait", f: 10, t: 24, drink: true, draw: carton({ body: "#fff", dot: "#2f7fd0" }) },
    cola: { name: "Soda cola", f: 2, t: 26, drink: true, draw: can({ body: "#d6362c", band: "#fff" }) },
    "the-glace": { name: "Thé glacé", t: 32, drink: true, draw: can({ body: "#f0b34a", band: "#fff0c8" }) },
    "sirop-menthe": { name: "Sirop de menthe", t: 22, drink: true, draw: bottle({ body: "#5fd99a", cap: "#2a1d33", label: "#e9fff3" }) },
    "sirop-grenadine": { name: "Sirop de grenadine", t: 22, drink: true, draw: bottle({ body: "#ff4f6d", cap: "#2a1d33", label: "#ffe9ee" }) },
    pizza: { name: "Pizza surgelée", f: 55, t: -4, draw: pizza },
    glace: { name: "Glace", f: 12, t: 8, draw: iceCream },
    "glace-baton": { name: "Bâtonnet glacé", f: 8, t: 10, draw: popsicle },
    chips: { name: "Chips", f: 22, t: -6, draw: bag({ body: "#f0b030", accent: "#ee3b2f" }) },
    bonbons: { name: "Bonbons", f: 8, t: -3, draw: candy },
    compote: { name: "Compote", f: 16, t: 6, draw: jar({ inside: "#f6b25a", lid: "#58b84a" }) },
    conserve: { name: "Haricots en boîte", f: 32, t: -2, draw: tin({ label: "#ee3b2f" }) },
    saucisson: { name: "Saucisson", f: 24, t: -6, draw: sausage },
    baguette: { name: "Baguette", f: 30, t: -2, draw: loaf },
    tarte: { name: "Tarte aux courges", f: 48, t: -2, draw: pie },
    biscuits: { name: "Biscuits", f: 18, t: -3, draw: cookie },
    muffin: { name: "Muffin", f: 22, t: -2, draw: muffin },
    croissant: { name: "Croissant", f: 18, t: -3, draw: croissant },
    fraisier: { name: "Part de fraisier", f: 26, t: -2, draw: fraisier },
    pomme: { name: "Pomme", f: 13, t: 7, draw: apple("#e8362f") },
    banane: { name: "Banane", f: 17, t: 2, draw: banana },
    orange: { name: "Orange", f: 12, t: 12, draw: orange },
    tomate: { name: "Tomate", f: 8, t: 8, draw: tomato },
    carotte: { name: "Carotte", f: 9, t: 3, draw: carrot },
    salade: { name: "Salade", f: 10, t: 6, draw: salad },
    fromage: { name: "Fromage", f: 20, t: -2, draw: cheese },
    yaourt: { name: "Yaourt", f: 12, t: 8, draw: yogurt },
    // Ce qui sort des paquets du sapin de Noël (noel.js) : rien ne s'achète.
    "choco-kp": { name: "Kafpoint en chocolat", f: 10, t: -2, draw: chocoCoin },
    "pain-epices": { name: "Bonhomme en pain d'épices", f: 22, t: -3, draw: gingerman },
    clementine: { name: "Clémentine", f: 9, t: 12, draw: clementine },
    "chocolat-chaud": { name: "Chocolat chaud", f: 10, t: 26, drink: true, draw: cocoa },
    buche: { name: "Part de bûche", f: 34, t: -3, draw: yuleLog },
    "sucre-orge": { name: "Sucre d'orge", f: 6, t: -2, draw: candyCane },
    kebab: { name: "Kebab froid", f: 40, t: -8, draw: kebab },
  };

  // Les rayons du supermarché, dans l'ordre où l'on y passe.
  const SHELVES = {
    frigo: { title: "Boissons", items: ["eau-s", "eau-m", "eau-g", "jus-pomme", "jus-tomate", "jus-orange", "lait", "cola", "the-glace", "sirop-menthe", "sirop-grenadine"] },
    congelo: { title: "Congélateur", items: ["pizza", "glace", "glace-baton"] },
    epicerie: { title: "Épicerie", items: ["chips", "bonbons", "compote", "conserve", "saucisson", "biscuits"] },
    boulangerie: { title: "Boulangerie", items: ["baguette", "tarte", "biscuits", "muffin"] },
    primeurs: { title: "Primeurs", items: ["pomme", "banane", "orange", "tomate", "carotte", "salade"] },
    frais: { title: "Rayon frais", items: ["fromage", "yaourt", "lait"] },
  };

  // ---------- En main ----------
  // Le produit qu'on mange ou boit reste 10, 20 ou 30 secondes dans la main (le serveur online le montre à tout le lieu, sous l'id
  // « sac-<produit> », comme un verre du bar). Il se dessine à la taille d'un verre (art.js, drawDrink : le pied en
  // (0, 0), level = ce qu'il en reste), se croque au fil des secondes, et chacun a sa petite animation.
  // Le temps en main suit la taille du produit (ce qu'il rend de mieux, faim ou soif) : 10 s pour un petit (la petite eau,
  // un fruit), 20 s pour un moyen, 30 s pour un gros (la grande eau, la pizza). Jamais plus de 30 s. Le serveur online
  // tient la même liste (bot/online/src/world.js, BAG) : les deux changent ensemble.
  const seconds = (id) => { const p = PRODUCTS[id]; const most = Math.max(p?.f || 0, p?.t || 0); return most <= 16 ? 10 : most <= 30 ? 20 : 30; };

  const HELD = 0.3;           // grille de 64 → un peu plus qu'une canette en main
  // Le bas du dessin (là où la main le tient), quand il n'est pas en 60.
  const FOOT = { fromage: 47, bonbons: 47, biscuits: 56, saucisson: 52, baguette: 52, salade: 53, tomate: 58, orange: 58,
    pomme: 55, tarte: 57, banane: 54, carotte: 53, croissant: 41, pizza: 58, fraisier: 59 };
  // Les bouchées, une par quart du temps : [x, y, rayon], et la couleur de ce qu'on voit dedans.
  const BITES = {
    pizza: { at: [[32, 61, 9], [30, 52, 9], [34, 44, 9]], flesh: "#fff1b8" },
    glace: { at: [[32, 3, 7], [29, 12, 8], [35, 20, 8]], flesh: "#fff8de" },
    "glace-baton": { at: [[32, 3, 8], [29, 13, 9], [35, 23, 9]], flesh: "#c9f2ff" },
    saucisson: { at: [[57, 19, 8], [50, 23, 8], [43, 27, 8]], flesh: "#e0766a" },
    baguette: { at: [[57, 19, 9], [49, 24, 9], [41, 28, 9]], flesh: "#fff1cf" },
    tarte: { at: [[56, 38, 8], [50, 31, 8], [46, 44, 8]], flesh: "#ffd08a" },
    biscuits: { at: [[52, 22, 9], [52, 41, 9], [40, 14, 9]], flesh: "#ecc58c" },
    muffin: { at: [[50, 26, 8], [45, 16, 8], [52, 40, 8]], flesh: "#d6a878" },
    croissant: { at: [[58, 40, 8], [52, 30, 8], [45, 22, 8]], flesh: "#ffe6a8" },
    fraisier: { at: [[57, 30, 8], [57, 44, 8], [51, 53, 8]], flesh: "#fff6e8" },
    pomme: { at: [[51, 30, 9], [51, 45, 9], [42, 22, 8]], flesh: "#fff3c4" },
    banane: { at: [[58, 29, 7], [54, 40, 8], [46, 48, 8]], flesh: "#fff6c8" },
    orange: { at: [[53, 26, 9], [55, 42, 9], [44, 18, 8]], flesh: "#ffc56a" },
    tomate: { at: [[53, 31, 9], [55, 45, 9], [44, 23, 8]], flesh: "#ff8a6a" },
    carotte: { at: [[56, 49, 7], [49, 43, 8], [42, 37, 8]], flesh: "#ffb060" },
    salade: { at: [[51, 30, 9], [53, 44, 9], [40, 18, 8]], flesh: "#d4f4ac" },
    fromage: { at: [[58, 26, 8], [58, 41, 8], [50, 31, 7]], flesh: "#ffe58a" },
  };
  // Ouverts pour être mangés : le couvercle du pot, du yaourt et de la boîte de conserve s'en va.
  const OPEN = {
    compote(c) {
      c.globalCompositeOperation = "destination-out";
      c.fillRect(16, 5, 32, 13);
      c.globalCompositeOperation = "source-over";
      paint(c, ell(32, 19, 14, 4), "#f6b25a", 2.2);
    },
    yaourt(c) {
      c.globalCompositeOperation = "destination-out";
      c.fillRect(14, 5, 36, 10);
      c.globalCompositeOperation = "source-over";
      paint(c, ell(32, 16, 16, 4.5), "#fff", 2.4);
      paint(c, ell(32, 16.5, 12.5, 3), "#ffd0e2", 1.4);
    },
    conserve(c) {
      paint(c, ell(32, 14, 18, 5), "#7a3a22", 2.2);
      for (const [x, y] of [[25, 14], [31, 12.5], [37, 14], [33, 15.5], [28, 15.5]]) paint(c, ell(x, y, 3, 2), "#c8582c", 1.2);
    },
  };

  const bitten = new Map();
  function heldImage(id, stage) {
    const key = `${id}·${stage}`;
    if (bitten.has(key)) return bitten.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const c = canvas.getContext("2d");
    c.scale(2, 2);
    PRODUCTS[id].draw(c);
    OPEN[id]?.(c);
    const bites = BITES[id];
    if (bites) {
      for (const [x, y, r] of bites.at.slice(0, stage)) {
        // La chair autour de la bouchée, puis le trou (en festons, comme des dents), puis son bord encré.
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = bites.flesh;
        c.beginPath();
        c.arc(x, y, r + 3.4, 0, TAU);
        c.fill();
        c.globalCompositeOperation = "destination-out";
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
        for (let k = 0; k < 7; k += 1) {
          const a = (k / 7) * TAU;
          c.beginPath();
          c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.3, 0, TAU);
          c.fill();
        }
        c.globalCompositeOperation = "source-atop";
        c.lineWidth = 2.2;
        c.strokeStyle = INK;
        c.beginPath();
        c.arc(x, y, r + 1.6, 0, TAU);
        c.stroke();
      }
      c.globalCompositeOperation = "source-over";
    }
    bitten.set(key, canvas);
    return canvas;
  }

  // ----- Le petit kit des animations (grille de 64, t en secondes) -----
  const cycle = (t, speed, shift = 0) => (((t * speed + shift) % 1) + 1) % 1;
  function drop(c, x, y, r, color, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    const p = new Path2D();
    p.moveTo(x, y - r * 1.9);
    p.bezierCurveTo(x + r * 1.1, y - r * 0.4, x + r, y + r, x, y + r);
    p.bezierCurveTo(x - r, y + r, x - r * 1.1, y - r * 0.4, x, y - r * 1.9);
    paint(c, p, color, 1.6);
    c.restore();
  }
  function bubble(c, x, y, r, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    c.lineWidth = 1.4;
    c.strokeStyle = "rgba(255, 255, 255, .95)";
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    c.restore();
  }
  function sparkle(c, x, y, s, color = "#fff", alpha = 1) {
    if (s <= 0.05) return;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    const p = new Path2D();
    p.moveTo(0, -s);
    p.quadraticCurveTo(0, 0, s, 0);
    p.quadraticCurveTo(0, 0, 0, s);
    p.quadraticCurveTo(0, 0, -s, 0);
    p.quadraticCurveTo(0, 0, 0, -s);
    c.fillStyle = color;
    c.fill(p);
    c.restore();
  }
  function wisps(c, x, y, spread, t, color = "rgba(255, 255, 255, .85)", n = 3) {
    c.save();
    c.lineWidth = 2.6;
    c.strokeStyle = color;
    c.lineCap = "round";
    for (let k = 0; k < n; k += 1) {
      const rise = cycle(t, 0.55, k / n);
      c.globalAlpha = Math.sin(Math.PI * rise) * 0.9;
      c.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const yy = y - i * 3.4 - rise * 9;
        const xx = x + (k - (n - 1) / 2) * spread + Math.sin(t * 3.2 + i * 0.8 + k * 2) * 2.4;
        if (i) c.lineTo(xx, yy);
        else c.moveTo(xx, yy);
      }
      c.stroke();
    }
    c.restore();
  }
  function crumbs(c, x, y, t, color, n = 4, spread = 10) {
    for (let k = 0; k < n; k += 1) {
      const p = cycle(t, 0.7, k / n);
      const xx = x + Math.sin(k * 2.7) * spread * 0.5 + p * Math.cos(k * 1.9) * 4;
      const yy = y + p * p * 26;
      c.save();
      c.globalAlpha = 1 - p;
      c.translate(xx, yy);
      c.rotate(k + t * 3);
      paint(c, rr(-1.8, -1.4, 3.6, 2.8, 0.8), color, 1);
      c.restore();
    }
  }
  // Ce qui reste dans une bouteille transparente : le vide au-dessus du niveau, la vague, et des bulles.
  function liquid(c, body, level, t, { bubbles = 3, pulp = null } = {}) {
    const [x, y, w, h, r] = body;
    const top = y + 4;
    const surface = y + h - 3 - (h - 7) * Math.max(0.08, level);
    c.save();
    c.clip(rr(x + 1.3, y + 1.3, w - 2.6, h - 2.6, r - 1));
    c.fillStyle = "rgba(240, 250, 255, .55)";
    c.fillRect(x, top - 6, w, surface - top + 6);
    c.lineWidth = 2;
    c.strokeStyle = "rgba(255, 255, 255, .95)";
    c.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const xx = x + (w * i) / 10;
      const yy = surface + Math.sin(t * 4 + i * 0.9) * 1.3;
      if (i) c.lineTo(xx, yy);
      else c.moveTo(xx, yy);
    }
    c.stroke();
    for (let k = 0; k < bubbles; k += 1) {
      const p = cycle(t, 0.45, k / bubbles);
      const yy = y + h - 4 - p * (y + h - 4 - surface);
      bubble(c, x + 6 + ((k * 9) % (w - 12)) + Math.sin(t * 3 + k) * 1.5, yy, 1.4 + p, 1 - p * 0.6);
    }
    if (pulp) {
      c.fillStyle = pulp;
      for (let k = 0; k < 5; k += 1) {
        const xx = x + 5 + ((k * 7.3) % (w - 10));
        const yy = surface + 4 + ((k * 11) % Math.max(4, y + h - surface - 8)) + Math.sin(t * 1.6 + k * 2) * 2;
        if (yy < y + h - 3) c.fillRect(xx, yy, 2.2, 2.2);
      }
    }
    c.restore();
  }
  const SMALL_BODY = [19, 18, 26, 42, 9];
  const BIG_BODY = [12, 15, 40, 46, 12];

  // Une animation par produit : (c, t, level, stage), dans la grille de 64 du dessin.
  const FX = {
    "eau-s": (c, t, level) => { liquid(c, SMALL_BODY, level, t); sparkle(c, 41, 24, 2.6 * Math.max(0, Math.sin(t * 2.2)), "#fff"); },
    "eau-m": (c, t, level) => { liquid(c, SMALL_BODY, level, t, { bubbles: 4 }); drop(c, 44, 30 + cycle(t, 0.3) * 24, 1.6, "#d8f1ff", 1 - cycle(t, 0.3)); },
    "eau-g": (c, t, level) => { liquid(c, BIG_BODY, level, t, { bubbles: 5 }); drop(c, 50, 24 + cycle(t, 0.25) * 30, 1.8, "#d8f1ff", 1 - cycle(t, 0.25)); },
    "jus-pomme": (c, t, level) => { liquid(c, SMALL_BODY, level, t, { bubbles: 2, pulp: "rgba(255, 246, 190, .9)" }); sparkle(c, 44, 9, 3 * Math.max(0, Math.sin(t * 1.7)), "#bff58a"); },
    "jus-tomate": (c, t, level) => {
      liquid(c, SMALL_BODY, level, t, { bubbles: 1, pulp: "rgba(150, 20, 15, .8)" });
      const p = cycle(t, 0.4);
      drop(c, 26, 10 + p * p * 30, 1.8, "#e83a2f", p < 0.15 ? p / 0.15 : 1 - p);
    },
    "jus-orange": (c, t, level) => { liquid(c, SMALL_BODY, level, t, { bubbles: 2, pulp: "rgba(255, 220, 120, .95)" }); sparkle(c, 21, 12, 3 * Math.max(0, Math.sin(t * 2 + 1)), "#fff3a0"); },
    lait(c, t) {
      // Une goutte de lait qui saute du bec, et une petite moustache de mousse qui s'envole.
      const p = cycle(t, 0.6);
      drop(c, 18 - p * 8, 8 + p * p * 26, 2, "#fff", p < 0.1 ? p / 0.1 : 1 - p);
      bubble(c, 26 + Math.sin(t * 2) * 3, 4 - cycle(t, 0.5, 0.4) * 8, 1.6, 1 - cycle(t, 0.5, 0.4));
    },
    cola(c, t) {
      // Les bulles qui pétillent au-dessus de la canette ouverte.
      for (let k = 0; k < 6; k += 1) {
        const p = cycle(t, 1.1, k / 6);
        bubble(c, 32 + Math.sin(k * 2.3 + t * 3) * 7, 7 - p * 18, 1 + p * 1.6, 1 - p);
      }
      sparkle(c, 40, 4 - cycle(t, 0.8) * 6, 2.4, "#fff", 1 - cycle(t, 0.8));
    },
    "the-glace": (c, t) => {
      // La buée froide qui coule sur la canette, et un éclat de givre.
      for (let k = 0; k < 4; k += 1) {
        const p = cycle(t, 0.22, k * 0.27);
        drop(c, 22 + k * 6.5, 15 + p * 38, 1.5, "#eaf8ff", Math.sin(Math.PI * p));
      }
      sparkle(c, 44, 12, 3.4 * Math.max(0, Math.sin(t * 2.6)), "#dff6ff");
    },
    "sirop-menthe": (c, t, level) => {
      liquid(c, SMALL_BODY, level, t, { bubbles: 3 });
      // Une feuille de menthe qui s'envole en tournant.
      const p = cycle(t, 0.35);
      c.save();
      c.globalAlpha = Math.sin(Math.PI * p);
      c.translate(40 + Math.sin(t * 2.2) * 6, 6 - p * 16);
      c.rotate(t * 2);
      paint(c, ell(0, 0, 4.6, 2.4), "#5fd99a", 1.4);
      c.restore();
    },
    "sirop-grenadine": (c, t, level) => {
      liquid(c, SMALL_BODY, level, t, { bubbles: 3 });
      sparkle(c, 44, 8, 3.2 * Math.max(0, Math.sin(t * 2.4)), "#ffd0dc");
      sparkle(c, 20, 14, 2.4 * Math.max(0, Math.sin(t * 2.4 + 2)), "#ffd0dc");
    },
    pizza(c, t, level, stage) {
      // La vapeur, et le fil de fromage qui pend de la pointe croquée et se balance.
      wisps(c, 32, 12, 9, t);
      const tip = stage ? BITES.pizza.at[stage - 1] : [32, 60];
      const sway = Math.sin(t * 2.4) * 3;
      const long = 7 + Math.sin(t * 1.3) * 3;
      c.save();
      c.lineCap = "round";
      c.lineWidth = 4.4;
      c.strokeStyle = INK;
      c.beginPath();
      c.moveTo(tip[0] - 2, tip[1] - 1);
      c.quadraticCurveTo(tip[0] + sway, tip[1] + long, tip[0] + 2 + sway * 0.6, tip[1] + long * 1.4);
      c.stroke();
      c.lineWidth = 2.4;
      c.strokeStyle = "#ffe066";
      c.stroke();
      c.restore();
    },
    glace(c, t) {
      // La boule fond : une coulure rose qui descend le cornet, puis une goutte qui tombe.
      const p = cycle(t, 0.28);
      const y = 33 + Math.min(1, p / 0.75) * 16;
      c.save();
      c.lineCap = "round";
      c.lineWidth = 4.2;
      c.strokeStyle = INK;
      c.beginPath();
      c.moveTo(24, 33);
      c.lineTo(25 + (y - 33) * 0.12, y);
      c.stroke();
      c.lineWidth = 2.4;
      c.strokeStyle = "#ff9fd1";
      c.stroke();
      c.restore();
      if (p > 0.75) drop(c, 26.5, y + 4 + (p - 0.75) * 60, 1.8, "#ff9fd1", 1 - (p - 0.75) * 4);
    },
    "glace-baton": (c, t) => {
      const p = cycle(t, 0.33);
      drop(c, 24, 43 + Math.min(1, p / 0.6) * 3 + Math.max(0, p - 0.6) * 50, 1.8 + Math.min(1, p / 0.6) * 0.8, "#8fdcff", p > 0.6 ? 1 - (p - 0.6) * 2.5 : 1);
      sparkle(c, 44, 8, 3 * Math.max(0, Math.sin(t * 2.2)), "#fff");
      sparkle(c, 20, 30, 2.4 * Math.max(0, Math.sin(t * 2.2 + 2.4)), "#fff");
    },
    chips(c, t) {
      // Une chips saute du paquet et y retombe, des miettes autour.
      const p = cycle(t, 0.55);
      c.save();
      c.translate(32 + Math.sin(p * Math.PI) * 6, 8 - Math.sin(Math.PI * p) * 15);
      c.rotate(p * TAU);
      paint(c, ell(0, 0, 5.6, 3.8), "#ffd56a", 1.6);
      c.restore();
      crumbs(c, 32, 10, t, "#ffd56a", 3, 16);
    },
    bonbons(c, t) {
      // Les papillotes se tortillent et des étoiles roses tournent autour.
      for (let k = 0; k < 3; k += 1) {
        const a = t * 1.6 + (k * TAU) / 3;
        sparkle(c, 32 + Math.cos(a) * 24, 30 + Math.sin(a) * 18, 3.2, ["#ff8fd0", "#fff2a0", "#9fe6ff"][k], 0.95);
      }
      const flap = Math.sin(t * 7) * 2.4;
      paint(c, poly([[4, 18 - flap], [12, 28], [4, 46 + flap]]), "#ff8fd0", 1.6);
      paint(c, poly([[60, 18 + flap], [52, 28], [60, 46 - flap]]), "#ff8fd0", 1.6);
    },
    compote(c, t) { spoon(c, t, "#f6b25a"); },
    yaourt(c, t) { spoon(c, t, "#ff9ac0"); },
    conserve(c, t) {
      // Un haricot fait le saut de la boîte.
      const p = cycle(t, 0.45);
      c.save();
      c.translate(30 + p * 10, 12 - Math.sin(Math.PI * p) * 16);
      c.rotate(p * TAU * 1.5);
      paint(c, ell(0, 0, 3.4, 2.2), "#c8582c", 1.2);
      c.restore();
      wisps(c, 32, 10, 8, t, "rgba(255, 255, 255, .6)", 2);
    },
    saucisson(c, t, level, stage) {
      // Une rondelle tombe de la tranche entamée.
      const [x, y] = stage ? BITES.saucisson.at[stage - 1] : [56, 20];
      const p = cycle(t, 0.4);
      c.save();
      c.globalAlpha = 1 - p;
      c.translate(x - 4, y + 6 + p * p * 30);
      c.rotate(p * 5);
      paint(c, ell(0, 0, 4.2, 3.2), "#d9564a", 1.4);
      c.fillStyle = "#f1c9b8";
      c.fillRect(-1.5, -1, 1.6, 1.6);
      c.restore();
    },
    baguette(c, t, level, stage) {
      const [x, y] = stage ? BITES.baguette.at[stage - 1] : [56, 20];
      crumbs(c, x - 3, y + 4, t, "#e6a24a", 4, 10);
    },
    tarte(c, t) {
      wisps(c, 30, 30, 8, t);
      sparkle(c, 44, 36, 3 * Math.max(0, Math.sin(t * 2)), "#fff6c8");
    },
    biscuits(c, t, level, stage) {
      const [x, y] = stage ? BITES.biscuits.at[stage - 1] : [48, 30];
      crumbs(c, x, y + 4, t, "#d9a05b", 4, 12);
      sparkle(c, 25, 25, 2.4 * Math.max(0, Math.sin(t * 2.4)), "#fff");
    },
    muffin(c, t, level, stage) {
      wisps(c, 32, 10, 7, t, "rgba(255, 255, 255, .7)", 2);
      if (stage) crumbs(c, BITES.muffin.at[stage - 1][0], BITES.muffin.at[stage - 1][1] + 4, t, "#a87650", 3, 8);
    },
    croissant(c, t, level, stage) {
      const [x, y] = stage ? BITES.croissant.at[stage - 1] : [46, 30];
      crumbs(c, x - 2, y + 4, t, "#f7bf5a", 5, 14);
      sparkle(c, 30, 22, 2.8 * Math.max(0, Math.sin(t * 2.2)), "#fff6d0");
    },
    fraisier(c, t) {
      sparkle(c, 40, 12, 3 * Math.max(0, Math.sin(t * 2.4)), "#fff");
      sparkle(c, 18, 34, 2.4 * Math.max(0, Math.sin(t * 2.4 + 2)), "#fff");
    },
    pomme(c, t) {
      // Le reflet qui glisse sur la peau, et la feuille qui frémit.
      const p = cycle(t, 0.35);
      sparkle(c, 18 + p * 18, 30 - Math.sin(Math.PI * p) * 6, 3.4 * Math.sin(Math.PI * p), "#fff");
      c.save();
      c.translate(36, 12);
      c.rotate(Math.sin(t * 5) * 0.25);
      paint(c, ell(5, 1, 8, 4, -0.5), "#58b84a", 2);
      c.restore();
    },
    banane(c, t) {
      // La peau ouverte en trois pétales qui se balancent sous la queue.
      for (const [k, color] of [[-1, "#ffd83a"], [0, "#f2c62a"], [1, "#ffd83a"]]) {
        c.save();
        c.translate(13, 22);
        c.rotate(0.9 + k * 0.5 + Math.sin(t * 3 + k) * 0.18);
        paint(c, poly([[-2.6, 0], [2.6, 0], [1.6, 15], [0, 18], [-1.6, 15]]), color, 1.6);
        c.restore();
      }
    },
    orange(c, t, level, stage) {
      // Le jus gicle quand on croque.
      if (!stage) return sparkle(c, 22, 28, 3 * Math.max(0, Math.sin(t * 2)), "#fff");
      const [x, y] = BITES.orange.at[stage - 1];
      for (let k = 0; k < 3; k += 1) {
        const p = cycle(t, 0.8, k / 3);
        drop(c, x + 3 + p * 10 * Math.cos(k), y - 2 - Math.sin(Math.PI * p) * 8 + p * 6, 1.3, "#ffb43a", 1 - p);
      }
    },
    tomate(c, t, level, stage) {
      if (!stage) return sparkle(c, 21, 36, 3 * Math.max(0, Math.sin(t * 2)), "#fff");
      const [x, y] = BITES.tomate.at[stage - 1];
      const p = cycle(t, 0.4);
      drop(c, x - 2, y + 8 + p * p * 26, 1.8, "#ee3b2f", 1 - p);
    },
    carotte(c, t) {
      // Les fanes qui ondulent.
      for (const [k, color] of [[0, "#58b84a"], [1, "#44a03a"]]) {
        c.save();
        c.translate(11, 20);
        c.rotate(-2.3 + k * 0.6 + Math.sin(t * 4 + k * 1.7) * 0.22);
        paint(c, ell(8, 0, 9, 2.6), color, 1.6);
        c.restore();
      }
    },
    salade(c, t) {
      // Une feuille qui tombe en virevoltant.
      const p = cycle(t, 0.3);
      c.save();
      c.globalAlpha = 1 - p;
      c.translate(44 + Math.sin(p * 9) * 6, 40 + p * 26);
      c.rotate(Math.sin(p * 9) * 0.9);
      paint(c, ell(0, 0, 5, 3), "#9ae070", 1.4);
      c.restore();
    },
    fromage(c, t) {
      // L'odeur qui monte en vagues.
      c.save();
      c.lineWidth = 2.2;
      c.lineCap = "round";
      for (let k = 0; k < 3; k += 1) {
        const p = cycle(t, 0.45, k / 3);
        c.globalAlpha = Math.sin(Math.PI * p) * 0.85;
        c.strokeStyle = k === 1 ? "#c9e05a" : "#e7d24a";
        c.beginPath();
        for (let i = 0; i <= 5; i += 1) {
          const xx = 24 + k * 9 + Math.sin(t * 3 + i * 1.1 + k) * 2.4;
          const yy = 22 - i * 3 - p * 8;
          if (i) c.lineTo(xx, yy);
          else c.moveTo(xx, yy);
        }
        c.stroke();
      }
      c.restore();
    },
  };
  // La cuillère qui plonge dans le pot et en ressort chargée.
  function spoon(c, t, food) {
    const dip = Math.max(0, Math.sin(t * 2.4));
    c.save();
    c.translate(39, 4 + dip * 9);
    c.rotate(0.35);
    paint(c, rr(-1.4, -14, 2.8, 16, 1.4), "#cfd5df", 1.6);
    paint(c, ell(0, 3, 3.6, 4.6), "#cfd5df", 1.6);
    if (dip < 0.3) paint(c, ell(0, 2.4, 2.4, 2.4), food, 1);
    c.restore();
  }

  function drawHeld(ctx, style, level) {
    const id = style.id;
    if (!PRODUCTS[id]) return;
    const stage = PRODUCTS[id].drink ? 0 : Math.max(0, Math.min(3, Math.floor(((1 - level) / 0.9) * 4)));
    const t = performance.now() / 1000;
    ctx.save();
    ctx.scale(HELD, HELD);
    ctx.translate(-32, -(FOOT[id] || 60));
    ctx.drawImage(heldImage(id, stage), 0, 0, 64, 64);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (!window.WorldArt?.measuring?.()) FX[id]?.(ctx, t, level, stage);
    ctx.restore();
  }
  window.WorldArt?.defineDrinks?.(
    Object.fromEntries(Object.keys(PRODUCTS).map((id) => [`sac-${id}`, { glass: "sac", id, food: !PRODUCTS[id].drink }])),
    { sac: drawHeld },
  );

  // Le dessin d'un produit, en grand (une fois, puis recopié).
  const drawn = new Map();
  function icon(id, size = 64) {
    if (!drawn.has(id)) {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const c = canvas.getContext("2d");
      c.scale(2, 2);
      PRODUCTS[id]?.draw(c);
      drawn.set(id, canvas);
    }
    const copy = document.createElement("canvas");
    copy.width = size;
    copy.height = size;
    copy.getContext("2d").drawImage(drawn.get(id), 0, 0, size, size);
    return copy;
  }

  // ---------- Le sac ----------

  const Hud = () => window.WorldHud;
  let busy = false;
  const state = { id: "", items: {}, ready: false, shelf: "" };
  let hooks = { flash: () => {}, sound: () => {} };

  const total = () => Object.values(state.items).reduce((sum, n) => sum + n, 0);
  const count = (id) => state.items[id] || 0;

  function save() {
    if (!state.ready) return;
    try { localStorage.setItem(`${STORE}-${state.id}`, JSON.stringify(state.items)); } catch {}
  }

  function start(id) {
    const who = id || "anonyme";
    if (state.ready && state.id === who) return;
    state.id = who;
    state.items = {};
    try {
      const saved = JSON.parse(localStorage.getItem(`${STORE}-${who}`) || "null");
      for (const [key, n] of Object.entries(saved || {})) if (PRODUCTS[key] && n > 0) state.items[key] = Math.min(MAX_EACH, Math.floor(n));
    } catch {}
    state.ready = true;
    render();
  }

  // Le sac gardé a changé sans nous (un échange fait sur un autre appareil, compte.js) : on le relit.
  function reload() {
    if (!state.ready) return;
    const who = state.id;
    state.ready = false;
    start(who);
  }

  // De la place pour ce produit ? Renvoie le motif du refus, ou "".
  let reserved = null;
  function checkTransfer(out, incoming) {
    if (busy || reserved || !state.ready) return "Le sac est occupé.";
    if (out && !count(out)) return "Il te manque ce produit dans ton sac.";
    if (incoming && count(incoming) >= MAX_EACH) return "Tu as déjà six exemplaires de ce produit.";
    if (!out && total() >= MAX_ALL) return "Ton sac est plein.";
    return "";
  }

  function reserve(out, incoming) {
    const reason = checkTransfer(out, incoming);
    if (reason) return reason;
    reserved = { out, incoming };
    save();
    return "";
  }

  function settle(receipt) {
    const held = reserved;
    reserved = null;
    if (!held || !receipt) return;
    if (held.out && !--state.items[held.out]) delete state.items[held.out];
    if (held.incoming) state.items[held.incoming] = count(held.incoming) + 1;
    save();
    try { localStorage.setItem("monde-sac-rev-" + state.id, receipt); } catch {}
    window.WorldCompte?.traded(held.out, held.incoming);
    render();
    window.WorldCompte?.push();
  }

  function discard(id, amount) {
    if (!state.ready || !Object.hasOwn(PRODUCTS, id) || !Number.isInteger(amount) ||
        amount < 1 || amount > count(id) || reserved) return false;
    state.items[id] -= amount;
    if (!state.items[id]) delete state.items[id];
    save();
    render();
    window.WorldCompte?.push();
    return true;
  }

  function room(id) {
    if (!PRODUCTS[id] || !state.ready) return "Pas de sac pour l'instant.";
    if (reserved && ((!reserved.out && total() >= MAX_ALL - 1) || (reserved.incoming === id && count(id) >= MAX_EACH - 1))) return "Place réservée pour un échange.";
    if (total() >= MAX_ALL) return "Ton sac est plein.";
    if (count(id) >= MAX_EACH) return `Tu as déjà ${MAX_EACH} ${PRODUCTS[id].name.toLowerCase()}.`;
    return "";
  }

  const priceOf = (id) => Number(Hud()?.state.shop?.[id]) || 0;

  // Acheter un produit : le site encaisse (solde vérifié côté serveur), puis il entre dans le sac. Renvoie le motif du refus, ou "".
  async function buy(id) {
    if (busy) return "Un instant…";
    const refused = room(id);
    if (refused) return refused;
    const hud = Hud();
    const price = priceOf(id);
    if (!hud?.state.ready || !price) return "Le supermarché est fermé pour l'instant.";
    if (hud.state.balance < price) return `Il te faut ${price} Kafpoint${price > 1 ? "s" : ""}.`;
    busy = true;
    try {
      const response = await fetch("/api/monde", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", item: id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) return data.error || "La caisse ne répond pas. Réessaie.";
      hud.setBalance(data.balance);
      state.items[id] = count(id) + 1;
      save();
      return "";
    } catch {
      return "La caisse ne répond pas. Réessaie.";
    } finally {
      busy = false;
      render();
    }
  }

  const sign = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
  function effects(id) {
    const p = PRODUCTS[id];
    const parts = [];
    if (p.f) parts.push(`Faim ${sign(p.f)}`);
    if (p.t) parts.push(`Soif ${sign(p.t)}`);
    return parts.join(" · ");
  }

  // Un produit trouvé (repêché dans les Égouts…) : il entre dans le sac sans passer par la caisse. Renvoie le
  // motif du refus, ou "".
  function give(id) {
    const refused = room(id);
    if (refused) return refused;
    state.items[id] = count(id) + 1;
    save();
    render();
    return "";
  }

  // Manger ou boire un produit du sac : les jauges se remplissent (ou se vident un peu, pour un salé).
  function use(id) {
    const p = PRODUCTS[id];
    const needs = window.WorldNeeds;
    if (!p || !count(id) || !needs?.state.ready) return;
    if (reserved?.out === id && count(id) === 1) return hooks.flash("Produit réservé pour un échange.");
    if (hooks.holding?.()) {
      hooks.flash("Tu as déjà quelque chose en main. Finis-le d'abord.");
      return;
    }
    const helps = (p.f > 0 && needs.state.food < 99.5) || (p.t > 0 && needs.state.thirst < 99.5);
    if (!helps) {
      hooks.flash(p.drink ? "Tu n'as pas soif pour l'instant." : "Tu n'as pas faim pour l'instant.");
      return;
    }
    state.items[id] -= 1;
    if (!state.items[id]) delete state.items[id];
    save();
    needs.give({ f: p.f || 0, t: p.t || 0 });
    hooks.hold?.(id);
    openBag(false);
    hooks.sound(p.drink ? "slurp" : "crunch");
    hooks.flash(`${p.drink ? "Tu bois" : "Tu manges"} : ${p.name.toLowerCase()}. ${effects(id)}`);
    render();
  }

  // ---------- L'écran ----------

  function row({ id, action, label, disabled = false, badge = "" }) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-bar-item";
    button.disabled = disabled;
    const img = icon(id, 46);
    img.className = "monde-bar-icon";
    const text = document.createElement("span");
    text.className = "monde-bar-text";
    const head = document.createElement("span");
    head.className = "monde-bar-head";
    const strong = document.createElement("strong");
    strong.textContent = PRODUCTS[id].name;
    head.append(strong);
    if (badge) {
      const qty = document.createElement("b");
      qty.className = "monde-bar-qty";
      qty.textContent = badge;
      head.append(qty);
    }
    const small = document.createElement("small");
    small.textContent = effects(id) || "Rien de spécial";
    text.append(head, small);
    const pill = document.createElement("span");
    pill.className = "monde-bar-price";
    pill.textContent = label;
    button.append(img, text, pill);
    button.addEventListener("click", action);
    li.append(button);
    return li;
  }

  function render() {
    const badge = $("#mondeBagCount");
    if (badge) {
      badge.textContent = String(total());
      badge.hidden = !total();
    }
    if (!$("#mondeBag")?.hidden) renderBag();
    if (!$("#mondeShelf")?.hidden) renderShelf();
  }

  // Dans l'appli, une case par produit distinct. La capacité compte toutes les unités.
  function buildBagGrid(art) {
    const bag = $("#mondeBag");
    const header = bag.querySelector("header");
    const list = $("#mondeBagList");
    const note = $("#mondeBagNote");
    const wear = $("#mondeBagWear");
    const meter = document.createElement("div");
    meter.className = "bag-meter";
    meter.innerHTML = '<div aria-hidden="true"><i></i></div>';
    meter.append(header.querySelector(".monde-bar-wallet"));
    header.after(meter);
    $("#mondeBagTitle").insertAdjacentHTML("beforebegin", art("bag"));
    wear.replaceChildren(wear.querySelector("span"));
    header.append(wear, $("#mondeBagUfo"), $("#mondeBagSlice"), $("#mondeBagClose"));
    bag.classList.add("bag-grid");
    list.setAttribute("aria-label", "Produits du sac");
    const mouse = '<svg aria-hidden="true" viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="1.5" width="14" height="21" rx="7"/><path d="M10 6v4" stroke-linecap="round"/></svg>';
    const idle = mouse + '<span>Clic pour manger ou boire.<br>Clic droit pour donner, échanger ou jeter.</span>';
    const empty = art("bag") + '<strong>Ton sac est vide</strong><span>Retrouve le supermarché sur les Toits,<br>derrière la porte de la laverie.</span>';

    function describe(button) {
      const id = button?.dataset.product || button?.dataset.discard;
      if (!id) {
        note.innerHTML = list.childElementCount ? idle : empty;
        note.className = list.childElementCount ? "bag-hint" : "bag-empty";
        return;
      }
      const p = PRODUCTS[id];
      note.className = "bag-info";
      const effect = (key, label, value) => value
        ? '<span class="bag-effect' + (value < 0 ? ' loss' : '') + '">' + art(key) + label + ' ' + sign(value) + '</span>'
        : "";
      note.innerHTML = '<strong></strong><span class="bag-effects">' +
        effect("food", "Faim", p.f) + effect("water", "Soif", p.t) +
        '</span><span class="bag-action">' + mouse + (p.drink ? "Boire" : "Manger") + '</span>';
      note.querySelector("strong").textContent = p.name;
      if (button.dataset.discard) {
        const action = note.querySelector(".bag-action");
        action.classList.add("bag-delete-hint");
        action.textContent = "Jeter…";
      }
    }
    const show = event => {
      const item = event.target.closest("button");
      if (item && !item.contains(event.relatedTarget)) describe(item);
    };
    // Entrée et espace activent le bouton au clavier sans écrire dans le tchat ni sauter.
    bag.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") event.stopPropagation();
    });
    list.addEventListener("pointerover", show);
    list.addEventListener("focusin", show);
    list.addEventListener("pointerleave", () => describe(list.querySelector(":focus-visible")));
    list.addEventListener("focusout", event => {
      if (!list.contains(event.relatedTarget)) describe(list.querySelector("button:hover"));
    });

    let lastItems = "";
    return ids => {
      // Changer de tenue actualise les actions du sac, sans redessiner toutes les cases.
      const items = ids.map(id => id + ":" + count(id)).join(",");
      if (lastItems === items && list.childElementCount) {
        describe(list.querySelector("button:hover, button:focus-visible"));
        return;
      }
      lastItems = items;
      meter.querySelector("i").style.width = (100 * total() / MAX_ALL) + "%";
      const cells = document.createDocumentFragment();
      for (const id of ids) {
        const product = PRODUCTS[id];
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.product = id;
        button.className = product.drink ? "bag-item drink" : "bag-item";
        button.setAttribute("aria-label", (product.drink ? "Boire" : "Manger") + " · " +
          product.name + " ×" + count(id) + " · " + effects(id));
        const qty = document.createElement("b");
        if (count(id) === 1) qty.className = "single";
        qty.textContent = "×" + count(id);
        button.append(icon(id, 128), qty);
        button.addEventListener("click", () => use(id));
        const discard = document.createElement("button");
        discard.type = "button";
        discard.className = "bag-discard";
        discard.dataset.discard = id;
        discard.setAttribute("aria-label", "Jeter · " + product.name);
        li.append(button, discard);
        cells.append(li);
      }
      list.replaceChildren(cells);
      describe(list.querySelector("button:hover"));
    };
  }

  let drawBagGrid;

  function renderBag() {
    const list = $("#mondeBagList");
    const ids = Object.keys(PRODUCTS).filter((id) => count(id));
    if (drawBagGrid) drawBagGrid(ids);
    else {
      list.replaceChildren();
      for (const id of ids) list.append(row({ id, label: PRODUCTS[id].drink ? "Boire" : "Manger", badge: `×${count(id)}`, action: () => use(id) }));
    }
    $("#mondeBagCap").textContent = `${total()} / ${MAX_ALL}`;
    // Le sac sur le dos, montré aux autres, ou rangé (sa couleur se choisit dans l'apparence).
    const wear = $("#mondeBagWear");
    if (wear) {
      // Avec des ailes, le sac n'est pas sur le dos : le porter enlève les ailes.
      const on = Boolean(window.WorldGear?.shown(window.WorldLook?.get()));
      wear.hidden = !window.WorldLook || !window.WorldGear;
      wear.setAttribute("aria-pressed", String(on));
      wear.querySelector("span").textContent = drawBagGrid ? (on ? "Ranger" : "Porter") : on ? "Sur le dos · le ranger" : "Le porter sur le dos";
      wear.onclick = () => { window.WorldLook.set(on ? { bs: 0 } : { bs: 1, ai: 0 }); renderBag(); };
    }
    // Les affaires du perso, toujours dans le sac : la soucoupe du Petit gris (il file plus vite dedans), et la
    // Pastèque qui se coupe en tranche ou redevient ronde. Montrées aux autres (c'est l'apparence : look.sc, look.pf).
    const own = (sel, p, key, on, off) => {
      const button = $(sel);
      if (!button) return;
      const look = window.WorldLook?.get() || {};
      const mine = (look.p | 0) === p;
      button.hidden = !window.WorldLook || !mine;
      if (!mine) return;
      const active = (look[key] | 0) === 1;
      button.setAttribute("aria-pressed", String(active));
      button.querySelector("span").textContent = active ? on : off;
      if (drawBagGrid) {
        button.title = active ? on : off;
        button.setAttribute("aria-label", button.title);
      }
      button.onclick = () => { window.WorldLook.set({ [key]: active ? 0 : 1 }); renderBag(); };
    };
    own("#mondeBagUfo", 9, "sc", "Dans la soucoupe · en descendre", "Monter dans la soucoupe");
    own("#mondeBagSlice", 10, "pf", "En tranche · redevenir ronde", "Se couper en tranche");
    if (!drawBagGrid) $("#mondeBagNote").textContent = ids.length ? "Un clic : tu manges ou tu bois un produit. Le sac se remplit dans les rayons du supermarché, par la porte de la laverie, sur les Toits." : "Ton sac est vide. Le supermarché est derrière la porte de la laverie, sur les Toits.";
  }

  function renderShelf() {
    const shelf = SHELVES[state.shelf];
    if (!shelf) return;
    $("#mondeShelfTitle").textContent = shelf.title;
    const hud = Hud();
    $("#mondeShelfCap").textContent = `Sac ${total()}/${MAX_ALL}${hud?.state.ready ? ` · ${hud.format(hud.state.balance)} KP` : ""}`;
    const list = $("#mondeShelfList");
    list.replaceChildren();
    for (const id of shelf.items) {
      const own = count(id);
      const price = priceOf(id);
      list.append(row({
        id,
        label: price ? `${price} KP` : "—",
        badge: own ? `×${own}` : "",
        disabled: busy || !price || total() >= MAX_ALL || own >= MAX_EACH || (Hud()?.state.balance ?? 0) < price,
        action: async () => {
          const refused = await buy(id);
          const note = $("#mondeShelfNote");
          note.dataset.error = String(Boolean(refused));
          note.textContent = refused || `${PRODUCTS[id].name} : ${price} KP. Dans le sac.`;
          if (!refused) {
            hooks.sound("coin");
            shelfTaken?.(id);
          }
        },
      }));
    }
  }

  let shelfTaken = null;
  const bagOpen = () => !$("#mondeBag").hidden;
  const shelfOpen = () => !$("#mondeShelf").hidden;

  // L'apparence change (un autre perso choisi, le sac porté...) : le sac ouvert remet ses boutons à jour.
  window.addEventListener("monde:look", () => { if (bagOpen()) renderBag(); });

  function openBag(show = true) {
    if (show) {
      $("#mondeShelf").hidden = true;
      $("#mondeBag").hidden = false;
      renderBag();
    } else $("#mondeBag").hidden = true;
    $("#mondeBagOpen")?.setAttribute("aria-expanded", String(show));
  }

  // Un rayon : le sac est refermé, la liste s'affiche. taken(id) est appelé à chaque produit pris (animation du décor).
  function openShelf(id, taken) {
    if (!SHELVES[id] || !state.ready) return;
    state.shelf = id;
    shelfTaken = taken || null;
    openBag(false);
    $("#mondeShelf").hidden = false;
    $("#mondeShelfNote").textContent = "Chaque produit se paie en Kafpoints. Le sac contient 20 produits au plus, 6 de chaque.";
    $("#mondeShelfNote").dataset.error = "false";
    renderShelf();
  }

  function closeShelf() {
    $("#mondeShelf").hidden = true;
    state.shelf = "";
  }

  function build(config) {
    hooks = { ...hooks, ...config };
    if (window.WorldHeader?.icon) drawBagGrid = buildBagGrid(window.WorldHeader.icon);
    $("#mondeBagOpen")?.addEventListener("click", () => openBag(!bagOpen()));
    $("#mondeBagClose")?.addEventListener("click", () => openBag(false));
    $("#mondeShelfClose")?.addEventListener("click", closeShelf);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      openBag(false);
      closeShelf();
    });
    render();
    Hud()?.on?.("change", () => { if (shelfOpen()) renderShelf(); });
  }

  window.WorldInventory = { build, start, reload, buy, give, use, count, total, icon, checkTransfer, reserve, settle, discard, openShelf, closeShelf, openBag, isOpen: () => bagOpen() || shelfOpen(), seconds, products: PRODUCTS, shelves: SHELVES };
})();
