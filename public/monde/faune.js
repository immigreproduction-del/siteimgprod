/* Monde 2D — la faune (v2) : ce qui sert à dessiner les animaux du Kafmonde, d'une carte à l'autre, dans le même
   style cartoon que les persos (contour encré, volume en dégradé, reflet, grands yeux brillants).

   - Faune.shade(couleur, k) : la couleur éclaircie (k > 0, vers le blanc) ou assombrie (k < 0, vers l'encre).
   - Faune.eye(ctx, x, y, r, { look, blink, lid, white }) : un œil rond, sa pupille qui regarde (look : [-1..1, -1..1]),
     deux reflets ; blink de 0 (ouvert) à 1 (fermé) ; white: false pour un œil tout noir (petits animaux).
   - Faune.blush(ctx, x, y, rx, ry, a) : une joue rose, fondue.
   - Faune.body(ctx, path, couleur, { line, belly, shine, light }) : une forme en volume (dégradé du dos au ventre,
     liseré de lumière, reflet), contour encré.
   - Faune.fish(ctx, x, y, { color, dir, tilt, size, t, phase, fin, stripes, alpha }) : un poisson qui nage (la queue
     et les nageoires battent avec t).
   - Faune.bird(ctx, x, y, { t, flying, flap, face, size, body, belly, wing, beak, crest, perched, look, blink }) :
     un oiseau de profil, posé ou en vol (flap de -1 à 1 si on le pilote, sinon il bat des ailes avec t).
   - Faune.butterfly(ctx, x, y, { color, t, dir, size, seed }) : un papillon, ailes à motifs qui battent.
   - Faune.firefly(ctx, x, y, { t, size, glow }) : une luciole, son ventre qui luit.
   - Faune.cat(ctx, x, y, { t, walk, size, face, color, iris, blink, look, tail }) : un chat de profil qui marche
     (pattes sur x, y) ; Faune.catFace(ctx, x, y, { size, color, blink, look }) : sa tête de face.
   - Faune.fly(ctx, x, y, { t, size, dir }) : une mouche, ses ailes qui vibrent.
   - Faune.spider(ctx, x, y, { t, size, color, eyes }) : une araignée pendue, de face, les pattes qui gigotent.
   Tout se dessine centré sur (x, y), à la taille 1 pour la carte (1280 de large). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = window.Ink?.INK || "#1b1424";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Couleurs ----------
  const parsed = new Map();
  function rgb(color) {
    if (parsed.has(color)) return parsed.get(color);
    let out = [128, 128, 128];
    if (color[0] === "#") {
      let h = color.slice(1);
      if (h.length === 3) h = [...h].map((c) => c + c).join("");
      out = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    } else {
      const m = color.match(/[\d.]+/g);
      if (m) out = m.slice(0, 3).map(Number);
    }
    parsed.set(color, out);
    return out;
  }
  function shade(color, k) {
    const [r, g, b] = rgb(color);
    const to = k > 0 ? [255, 255, 250] : [27, 20, 36];
    const a = Math.abs(k);
    return `rgb(${Math.round(r + (to[0] - r) * a)}, ${Math.round(g + (to[1] - g) * a)}, ${Math.round(b + (to[2] - b) * a)})`;
  }
  const alphaOf = (color, a) => { const [r, g, b] = rgb(color); return `rgba(${r}, ${g}, ${b}, ${a})`; };

  // ---------- Petits morceaux ----------
  function eye(ctx, x, y, r, { look = [0.25, 0], blink = 0, white = true, lid = null, ink = INK } = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (blink > 0.85) {
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.lineWidth = Math.max(1, r * 0.45);
      ctx.lineCap = "round";
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.scale(1, 1 - blink * 0.85);
    if (white) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = Math.max(0.9, r * 0.32);
      ctx.strokeStyle = ink;
      ctx.stroke();
      const p = r * 0.62;
      ctx.beginPath();
      ctx.arc(look[0] * r * 0.32, look[1] * r * 0.3, p, 0, TAU);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(look[0] * r * 0.32 + p * 0.38, look[1] * r * 0.3 - p * 0.4, p * 0.42, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(look[0] * r * 0.32 - p * 0.35, look[1] * r * 0.3 + p * 0.4, p * 0.18, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(r * 0.35, -r * 0.35, r * 0.4, 0, TAU);
      ctx.fill();
    }
    // Une paupière (lid : la couleur de la peau) qui tombe à moitié : l'air blasé ou endormi.
    if (lid) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.4, Math.PI, TAU);
      ctx.closePath();
      ctx.fillStyle = lid;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.lineWidth = Math.max(0.9, r * 0.32);
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.restore();
  }
  function blush(ctx, x, y, rx, ry, a = 0.5, color = "255, 110, 130") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${color}, ${a})`);
    g.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Une forme en volume. path : Path2D (ou une fonction qui trace le chemin courant). top/bottom : la hauteur
  // couverte (pour le dégradé du dos, plus sombre, au ventre, plus clair).
  function body(ctx, path, color, { top = -10, bottom = 10, line = 2, belly = 0.35, back = -0.18, rim = true, shine = null, ink = INK } = {}) {
    const p = typeof path === "function" ? (() => { const q = new Path2D(); path(q); return q; })() : path;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, shade(color, back));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, belly));
    ctx.save();
    ctx.fillStyle = g;
    ctx.fill(p);
    if (rim) {
      ctx.save();
      ctx.clip(p);
      ctx.lineWidth = Math.max(1.4, (bottom - top) * 0.12);
      ctx.strokeStyle = "rgba(255, 255, 240, .35)";
      ctx.translate(0.8, 1.6);
      ctx.stroke(p);
      ctx.restore();
    }
    if (shine) {
      const [sx, sy, sr] = shine;
      ctx.save();
      ctx.clip(p);
      ctx.translate(sx, sy);
      ctx.rotate(-0.5);
      ctx.fillStyle = "rgba(255, 255, 255, .7)";
      ctx.beginPath();
      ctx.ellipse(0, 0, sr, sr * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (line > 0) {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = line;
      ctx.strokeStyle = ink;
      ctx.stroke(p);
    }
    ctx.restore();
    return p;
  }

  // ---------- Le poisson ----------
  // Tête vers +x, ~26 px de long à la taille 1. fin : la couleur des nageoires (sinon la couleur, foncée) ;
  // stripes : des bandes blanches (poisson-clown) ; t et phase : le battement de la queue et des nageoires.
  function fish(ctx, x, y, { color = "#ffb13b", dir = 1, tilt = 0, size = 1, t = 0, phase = 0, wag = null, fin = null, stripes = false, alpha = 1, spots = false } = {}) {
    const finColor = fin || shade(color, -0.22);
    const sway = wag ?? Math.sin(t * 9 + phase) * 0.35;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.scale(dir * size, size);
    ctx.rotate(tilt * dir);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // La queue, qui bat depuis le pédoncule.
    ctx.save();
    ctx.translate(-9.5, 0);
    ctx.rotate(sway);
    const tail = new Path2D();
    tail.moveTo(1, 0);
    tail.quadraticCurveTo(-4, -3, -8.5, -7.5);
    tail.quadraticCurveTo(-6, -1, -6.5, 0);
    tail.quadraticCurveTo(-6, 1, -8.5, 7.5);
    tail.quadraticCurveTo(-4, 3, 1, 0);
    body(ctx, tail, finColor, { top: -8, bottom: 8, line: 1.6, belly: 0.25, back: -0.1, rim: false });
    ctx.strokeStyle = alphaOf("#1b1424", 0.35);
    ctx.lineWidth = 0.8;
    for (const k of [-0.6, 0, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(-1, k * 1.2);
      ctx.lineTo(-6.2, k * 6);
      ctx.stroke();
    }
    ctx.restore();
    // La nageoire du dos.
    const dorsal = new Path2D();
    dorsal.moveTo(-6, -4);
    dorsal.quadraticCurveTo(-5 + Math.sin(t * 6 + phase) * 0.8, -12.5, 5, -6.5);
    dorsal.lineTo(4, -4);
    dorsal.closePath();
    body(ctx, dorsal, finColor, { top: -11, bottom: -5, line: 1.5, belly: 0.2, back: 0, rim: false });
    // Le corps en goutte : dos foncé, ventre clair, écailles, bandes, ouïe.
    const shape = new Path2D();
    shape.moveTo(11.5, 0.5);
    shape.bezierCurveTo(11, -5, 5, -7.2, -1, -6.4);
    shape.bezierCurveTo(-6, -5.6, -10, -2.5, -10, 0);
    shape.bezierCurveTo(-10, 2.5, -6, 5.4, -1, 6);
    shape.bezierCurveTo(5, 6.6, 11, 4.6, 11.5, 0.5);
    shape.closePath();
    body(ctx, shape, color, { top: -7, bottom: 6.5, line: 0, belly: 0.55, back: -0.2, rim: false });
    ctx.save();
    ctx.clip(shape);
    if (stripes) {
      ctx.fillStyle = "#fffaf2";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      for (const sx of [5, -3]) {
        ctx.beginPath();
        ctx.ellipse(sx, 0, 1.8, 8, 0.12, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (spots) {
      ctx.fillStyle = shade(color, -0.35);
      for (const [sx, sy, sr] of [[-4, -2.5, 1.2], [0, -3.5, 1], [-6.5, 0.5, 0.9], [2, -1, 0.8]]) { ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill(); }
    }
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.beginPath();
    ctx.ellipse(2, -4.4, 4.5, 1.1, -0.08, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke(shape);
    // L'ouïe, la nageoire de côté qui rame, l'œil, la bouche.
    ctx.beginPath();
    ctx.arc(9.5, 0, 5.2, Math.PI * 0.72, Math.PI * 1.28);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = alphaOf("#1b1424", 0.55);
    ctx.stroke();
    eye(ctx, 6.2, -1.6, 2.5, { look: [0.5, 0] });
    ctx.beginPath();
    ctx.arc(11, 1.6, 1.4, Math.PI * 0.55, Math.PI * 1.05);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // ---------- L'oiseau ----------
  // De profil, le bec vers face (1 : à droite, -1 : à gauche), ~26 px de long à la taille 1. En vol, les ailes
  // pivotent à l'épaule (flap de -1, en haut, à 1, en bas ; sinon elles battent avec t).
  function wingPath(long) {
    const w = new Path2D();
    w.moveTo(2, -1.5);
    w.bezierCurveTo(-2, -3, -8, -2, -long, 1);
    // Trois plumes au bout.
    w.quadraticCurveTo(-long + 1, 3.2, -long + 3.6, 2.6);
    w.quadraticCurveTo(-long + 4, 4.6, -long + 6.6, 3.8);
    w.quadraticCurveTo(-long + 7.5, 5.6, -long + 10, 4.6);
    w.bezierCurveTo(-4, 6, 1, 4.5, 3, 2);
    w.closePath();
    return w;
  }
  function featherLines(ctx, long) {
    ctx.strokeStyle = "rgba(27, 20, 36, .32)";
    ctx.lineWidth = 0.8;
    for (const k of [3.6, 6.6]) {
      ctx.beginPath();
      ctx.moveTo(-long + k, 2.8 + k * 0.15);
      ctx.quadraticCurveTo(-long + k + 4, 2, -long + k + 8, 1.2);
      ctx.stroke();
    }
  }
  function bird(ctx, x, y, { t = 0, flying = false, flap = null, face = 1, size = 1, body: color = "#4a5bd6", belly = null, wing = null, beak = "#ffb13b", crest = false, perched = !flying, look = [0.4, 0], blink = 0, legs = "#e08a2a", tail = null, phase = 0, glossy = false, cheek = true } = {}) {
    const bellyColor = belly || shade(color, 0.6);
    const wingColor = wing || shade(color, -0.15);
    const tailColor = tail || shade(color, -0.25);
    const beat = clamp(flap ?? (flying ? Math.sin(t * 20 + phase) : 0), -1, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face * size, size);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (flying) ctx.rotate(-0.08);
    // Les pattes (posé) : un trait d'encre, la couleur dedans, les doigts.
    if (perched && !flying) {
      for (const lx of [-2, 2]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx, 10); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx - 1.8, 10.4); ctx.lineTo(lx + 2.4, 10.4); ctx.stroke();
        ctx.strokeStyle = legs;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx, 10); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx - 1.8, 10.4); ctx.lineTo(lx + 2.4, 10.4); ctx.stroke();
      }
    }
    // L'aile du fond (en vol), plus sombre.
    if (flying) {
      ctx.save();
      ctx.translate(-1.5, -3);
      ctx.rotate(Math.PI / 2 + beat * 1.05 + 0.25);
      ctx.scale(0.85, 0.85);
      body(ctx, wingPath(15), shade(wingColor, -0.25), { top: -2, bottom: 5, line: 1.6, rim: false, belly: 0.1 });
      ctx.restore();
    }
    // La queue en éventail.
    const tl = new Path2D();
    tl.moveTo(-7, -1.5);
    tl.lineTo(-15.5, -5);
    tl.quadraticCurveTo(-16.5, -1.5, -15, 1);
    tl.quadraticCurveTo(-16, 3, -14, 4.5);
    tl.lineTo(-7, 3.5);
    tl.closePath();
    body(ctx, tl, tailColor, { top: -5, bottom: 4.5, line: 1.6, rim: false });
    // Le corps et la tête d'un seul trait : une goutte qui s'arrondit en tête.
    const b = new Path2D();
    b.moveTo(-9, 1);
    b.bezierCurveTo(-9, -4.5, -3, -6.5, 1, -6.2);
    b.bezierCurveTo(2.5, -10, 10, -10.5, 10.5, -4.5);
    b.bezierCurveTo(11, -1, 8.5, 1, 8, 2);
    b.bezierCurveTo(7, 6.5, 1, 7.8, -3, 7);
    b.bezierCurveTo(-7, 6.3, -9, 4, -9, 1);
    b.closePath();
    body(ctx, b, color, { top: -10, bottom: 7.5, line: 0, back: -0.12, belly: 0.08, rim: false });
    ctx.save();
    ctx.clip(b);
    // Le ventre clair et la gorge.
    const bg = ctx.createLinearGradient(0, -2, 0, 8);
    bg.addColorStop(0, shade(bellyColor, -0.05));
    bg.addColorStop(1, shade(bellyColor, 0.3));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(3, 4.5, 8.5, 5, -0.35, 0, TAU);
    ctx.fill();
    if (glossy) {
      ctx.strokeStyle = "rgba(150, 175, 255, .5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(1, 2, 7.5, Math.PI * 1.1, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.beginPath();
    ctx.ellipse(5.5, -8, 2.6, 1, -0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke(b);
    // La huppe.
    if (crest) {
      ctx.fillStyle = typeof crest === "string" ? crest : color;
      ctx.beginPath();
      ctx.moveTo(6, -9.2);
      ctx.quadraticCurveTo(4, -14.5, 0.5, -14);
      ctx.quadraticCurveTo(3.5, -12, 3.6, -10);
      ctx.quadraticCurveTo(2, -12.6, -1.5, -11.5);
      ctx.quadraticCurveTo(1.5, -10.5, 2.5, -8.8);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Le bec en deux parties.
    ctx.beginPath();
    ctx.moveTo(9.8, -5.6);
    ctx.quadraticCurveTo(14.5, -4.8, 16, -3);
    ctx.lineTo(10.4, -2.6);
    ctx.closePath();
    ctx.fillStyle = beak;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10.4, -2.6);
    ctx.lineTo(14.6, -2.6);
    ctx.quadraticCurveTo(12.5, -0.8, 10, -1);
    ctx.closePath();
    ctx.fillStyle = shade(beak, -0.22);
    ctx.fill();
    ctx.stroke();
    eye(ctx, 6.4, -5.6, 2.3, { look, blink });
    if (cheek) blush(ctx, 7.2, -1.6, 2.4, 1.3, 0.5);
    // L'aile de devant : repliée sur le flanc, ou qui bat depuis l'épaule.
    ctx.save();
    if (flying) {
      ctx.translate(-1.5, -3);
      ctx.rotate(Math.PI / 2 + beat * 1.15);
      body(ctx, wingPath(16), wingColor, { top: -2, bottom: 5, line: 1.7, rim: false, belly: 0.15 });
      featherLines(ctx, 16);
    } else {
      ctx.translate(3, 0.5);
      ctx.rotate(-0.12);
      body(ctx, wingPath(13), wingColor, { top: -2, bottom: 5, line: 1.6, rim: false, belly: 0.15 });
      featherLines(ctx, 13);
    }
    ctx.restore();
    ctx.restore();
  }

  // ---------- Le papillon ----------
  function butterfly(ctx, x, y, { color = "#ff7ac8", t = 0, dir = 1, size = 1, seed = 0, flap = null } = {}) {
    const open = flap ?? Math.abs(Math.sin(t * 16 + seed * 3.1));
    const dark = shade(color, -0.35);
    const light = shade(color, 0.45);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * size, size);
    ctx.rotate(Math.sin(t * 3 + seed) * 0.1);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * (0.25 + open * 0.75), 1);
      // Aile du haut, grande ; aile du bas, plus petite. Des taches claires et un liseré foncé.
      const up = new Path2D();
      up.moveTo(0, -1);
      up.bezierCurveTo(3, -10, 11, -12, 10.5, -5);
      up.bezierCurveTo(10, -1.5, 5, 0, 0, 0);
      up.closePath();
      const low = new Path2D();
      low.moveTo(0, 0);
      low.bezierCurveTo(6, 0, 9, 4, 6.5, 7.5);
      low.bezierCurveTo(4, 9.5, 1, 6, 0, 1.5);
      low.closePath();
      for (const [p, top, bottom] of [[low, 0, 8], [up, -11, 0]]) {
        const g = ctx.createRadialGradient(2, 0, 1, 2, 0, 12);
        g.addColorStop(0, light);
        g.addColorStop(0.5, color);
        g.addColorStop(1, dark);
        ctx.fillStyle = g;
        ctx.fill(p);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = INK;
        ctx.stroke(p);
      }
      ctx.fillStyle = "rgba(255, 255, 255, .85)";
      for (const [sx, sy, sr] of [[7.5, -6, 1.5], [5, -8.5, 0.9], [5, 4.5, 1.1]]) { ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    // Le corps, les antennes.
    ctx.fillStyle = "#3a2a4a";
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 1.4, 5, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -4, 1.8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 0.9;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.quadraticCurveTo(side * 1.5, -9, side * 3.5, -10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side * 3.5, -10, 0.9, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- La luciole ----------
  function firefly(ctx, x, y, { t = 0, size = 1, glow = 1, seed = 0 } = {}) {
    const on = glow * (0.55 + 0.45 * Math.sin(t * 4 + seed * 2.3));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    const g = ctx.createRadialGradient(0, 2, 0, 0, 2, 14);
    g.addColorStop(0, `rgba(250, 255, 170, ${0.85 * on})`);
    g.addColorStop(0.3, `rgba(200, 255, 120, ${0.35 * on})`);
    g.addColorStop(1, "rgba(200, 255, 120, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-14, -12, 28, 28);
    // Les ailes qui frémissent, le corps, le ventre lumineux.
    const buzz = Math.sin(t * 40 + seed) * 0.3;
    ctx.fillStyle = "rgba(220, 235, 255, .7)";
    ctx.strokeStyle = "rgba(27, 20, 36, .6)";
    ctx.lineWidth = 0.7;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 2.4, -1.5, 2.6, 1.4, side * (0.5 + buzz), 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#3b3346";
    ctx.beginPath();
    ctx.ellipse(0, -1, 1.5, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgb(${Math.round(200 + 55 * on)}, 255, ${Math.round(110 + 60 * on)})`;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 1.7, 2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- Le chat ----------
  // Un œil de chat : l'iris doré, la pupille fendue (ronde quand il fixe quelqu'un), un reflet ; blink de 0 à 1.
  function catEye(ctx, x, y, r, { look = [0.2, 0], blink = 0, iris = "#ffd23e", round = false } = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (blink > 0.85) {
      ctx.beginPath();
      ctx.arc(0, -r * 0.3, r, Math.PI * 0.2, Math.PI * 0.8);
      ctx.lineWidth = Math.max(1, r * 0.4);
      ctx.lineCap = "round";
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.scale(1, 1 - blink * 0.85);
    const g = ctx.createRadialGradient(-r * 0.2, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, shade(iris, 0.45));
    g.addColorStop(1, shade(iris, -0.15));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(0.9, r * 0.3);
    ctx.strokeStyle = INK;
    ctx.stroke();
    const px = look[0] * r * 0.3, py = look[1] * r * 0.25;
    ctx.fillStyle = INK;
    ctx.beginPath();
    if (round) ctx.arc(px, py, r * 0.55, 0, TAU);
    else ctx.ellipse(px, py, r * 0.22, r * 0.78, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px + r * 0.32, py - r * 0.38, r * 0.24, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Les oreilles (pointes vers le haut), l'intérieur rose.
  function catEar(ctx, x, y, w, h, tilt, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const ear = new Path2D();
    ear.moveTo(-w, 0);
    ear.quadraticCurveTo(-w * 0.6, -h * 0.75, -w * 0.05, -h);
    ear.quadraticCurveTo(w * 0.5, -h * 0.6, w, 0);
    ear.closePath();
    body(ctx, ear, color, { top: -h, bottom: 0, line: Math.max(1.3, w * 0.3), belly: 0.2, back: -0.1, rim: false });
    ctx.fillStyle = "rgba(255, 150, 170, .8)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h * 0.12);
    ctx.quadraticCurveTo(-w * 0.3, -h * 0.6, -w * 0.05, -h * 0.72);
    ctx.quadraticCurveTo(w * 0.25, -h * 0.45, w * 0.45, -h * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Un chat de profil, tête vers +x, les pattes sur (x, y) ; ~34 px de long à la taille 1. walk : la phase du pas
  // (null : immobile), tail : le balancement de la queue (de -1 à 1).
  function cat(ctx, x, y, { t = 0, walk = null, size = 1, face = 1, color = "#2a2234", iris = "#ffd23e", blink = 0, look = [0.5, 0], tail = null } = {}) {
    const far = shade(color, -0.25);
    const swing = tail ?? Math.sin(t * 2.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face * size, size);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const leg = (lx, ph, c) => {
      const k = walk === null ? 0 : Math.sin(walk + ph);
      const fx = lx + k * 3.2, lift = walk === null ? 0 : Math.max(0, -Math.cos(walk + ph)) * 1.6;
      // La patte en deux segments (le genou plie quand elle se lève), et le coussinet arrondi au bout.
      const kx = (lx + fx) / 2 + (lx < 0 ? -0.8 : 0.8) * (0.4 + lift * 0.5), ky = -4.6 - lift * 0.6;
      const limb = () => { ctx.beginPath(); ctx.moveTo(lx, -8); ctx.quadraticCurveTo(kx, ky, fx, -1.4 - lift); };
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.2;
      limb(); ctx.stroke();
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.8;
      limb(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(fx + 0.6, -1 - lift, 2.1, 1.25, 0, 0, TAU);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    };
    // Les pattes d'en face, plus sombres, derrière le corps.
    leg(-6, Math.PI, far);
    leg(8, 0, far);
    // La queue, levée en crosse.
    const tailPath = () => {
      ctx.beginPath();
      ctx.moveTo(-10, -11);
      ctx.bezierCurveTo(-17, -13, -19 + swing * 1.5, -20, -15 + swing * 2.5, -27);
      ctx.quadraticCurveTo(-13 + swing * 3, -29.5, -11 + swing * 3.2, -27.5);
    };
    tailPath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.6;
    ctx.stroke();
    tailPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    // Un liseré de lumière sur le dessus de la queue.
    tailPath();
    ctx.strokeStyle = alphaOf(shade(color, 0.45), 0.55);
    ctx.lineWidth = 0.9;
    ctx.setLineDash([5, 30]);
    ctx.lineDashOffset = -2;
    ctx.stroke();
    ctx.setLineDash([]);
    // Le corps.
    const torso = new Path2D();
    torso.moveTo(-11, -9);
    torso.bezierCurveTo(-12, -15, -4, -15.5, 2, -14);
    torso.bezierCurveTo(8, -13, 12, -12, 11, -8);
    torso.bezierCurveTo(10, -5, 3, -4.5, -2, -5);
    torso.bezierCurveTo(-7, -5.2, -10.5, -6, -11, -9);
    torso.closePath();
    body(ctx, torso, color, { top: -15.5, bottom: -4.5, line: 2, belly: 0.3, back: -0.1, shine: [-2, -13, 3.5] });
    leg(-9, 0, color);
    leg(6, Math.PI, color);
    // La tête : les oreilles, la face ronde, le museau clair, les yeux, le nez rose, les moustaches.
    ctx.save();
    ctx.translate(12, -16 + (walk === null ? 0 : Math.sin(walk * 2) * 0.4));
    catEar(ctx, -3.2, -3.5, 2.8, 5.5, -0.3, color);
    catEar(ctx, 2.6, -3.8, 2.8, 5.5, 0.25, color);
    const head = new Path2D();
    head.ellipse(0, 0, 6.4, 5.4, 0, 0, TAU);
    body(ctx, head, color, { top: -5.4, bottom: 5.4, line: 2, belly: 0.3, back: -0.08, shine: [-2.4, -3, 1.8] });
    ctx.fillStyle = alphaOf(shade(color, 0.5), 0.75);
    ctx.beginPath();
    ctx.ellipse(3.6, 2.2, 2.9, 2.1, 0, 0, TAU);
    ctx.fill();
    catEye(ctx, 2.6, -1.4, 2.1, { look, blink, iris });
    blush(ctx, 0.5, 2.6, 2.2, 1.3, 0.45);
    ctx.fillStyle = "#ff9fb4";
    ctx.beginPath();
    ctx.moveTo(5.6, 0.9); ctx.lineTo(7.1, 0.9); ctx.lineTo(6.4, 2); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, .7)";
    ctx.lineWidth = 0.6;
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(5, 2.6);
      ctx.quadraticCurveTo(8, 2.2 + k * 0.8, 10.5, 1.8 + k * 1.6);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  // La tête d'un chat de face (centrée sur x, y ; ~32 px de large à la taille 1), qui regarde look et cligne.
  function catFace(ctx, x, y, { size = 1, color = "#2a2234", iris = "#ffd23e", blink = 0, look = [0, 0] } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    catEar(ctx, -9, -8, 6, 13, -0.35, color);
    catEar(ctx, 9, -8, 6, 13, 0.35, color);
    const head = new Path2D();
    head.moveTo(-16, 1);
    head.bezierCurveTo(-16, -9, -8, -13, 0, -13);
    head.bezierCurveTo(8, -13, 16, -9, 16, 1);
    head.bezierCurveTo(16, 9, 8, 13, 0, 13);
    head.bezierCurveTo(-8, 13, -16, 9, -16, 1);
    head.closePath();
    body(ctx, head, color, { top: -13, bottom: 13, line: 2.4, belly: 0.25, back: -0.08, shine: [-7, -8, 3] });
    for (const side of [-1, 1]) catEye(ctx, side * 6 + look[0] * 1.5, -1, 4, { look, blink, iris });
    blush(ctx, -9.5, 5, 3.4, 2, 0.45);
    blush(ctx, 9.5, 5, 3.4, 2, 0.45);
    ctx.fillStyle = "#ff9fb4";
    ctx.beginPath();
    ctx.moveTo(-1.6, 4); ctx.lineTo(1.6, 4); ctx.lineTo(0, 5.8); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 5.8); ctx.quadraticCurveTo(-1.2, 7.8, -2.8, 7);
    ctx.moveTo(0, 5.8); ctx.quadraticCurveTo(1.2, 7.8, 2.8, 7);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 255, 255, .65)";
    ctx.lineWidth = 0.7;
    for (const side of [-1, 1]) for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5, 6 + k * 0.6);
      ctx.lineTo(side * 18, 5 + k * 2.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- La mouche ----------
  // Une mouche vue de profil (~8 px à la taille 1) : le corps rond à reflets verts, deux gros yeux rouges, les ailes
  // translucides qui vibrent.
  function fly(ctx, x, y, { t = 0, size = 1, dir = 1 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * size, size);
    const buzz = Math.abs(Math.sin(t * 60));
    ctx.fillStyle = "rgba(225, 240, 255, .55)";
    ctx.strokeStyle = "rgba(60, 70, 110, .5)";
    ctx.lineWidth = 0.5;
    for (const [wx, a] of [[-1, -0.5 - buzz * 0.5], [0.6, -0.2 - buzz * 0.4]]) {
      ctx.save();
      ctx.translate(wx, -2);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(-2.6, 0, 3.2, 1.6, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const bodyPath = new Path2D();
    bodyPath.ellipse(-0.6, 0, 3.2, 2.4, 0, 0, TAU);
    body(ctx, bodyPath, "#2f3a3c", { top: -2.4, bottom: 2.4, line: 0.9, belly: -0.1, back: 0.15, rim: false, shine: [-1, -1.2, 1.1] });
    ctx.fillStyle = "#c8323c";
    ctx.beginPath();
    ctx.arc(2.6, -0.6, 1.6, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(3, -1.1, 0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- L'araignée ----------
  // Une araignée vue de face, pendue à son fil (centrée sur l'abdomen ; ~24 px de large à la taille 1) : huit
  // pattes articulées qui gigotent, l'abdomen rond en volume, la tête et ses yeux brillants, les joues roses.
  function spider(ctx, x, y, { t = 0, size = 1, color = "#2a1d38", eyes = "#ffffff" } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const wiggle = Math.sin(t * 6 + i * 1.3 + side) * 1.2;
        const a = -0.9 + i * 0.6;
        const leg = new Path2D();
        leg.moveTo(side * 3, 0);
        leg.quadraticCurveTo(side * (8 + i), a * 5 - 4 + wiggle, side * (12 + i * 0.6), a * 7 + 4 + wiggle);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke(leg);
        ctx.strokeStyle = shade(color, 0.2);
        ctx.lineWidth = 1;
        ctx.stroke(leg);
      }
    }
    const abdomen = new Path2D();
    abdomen.ellipse(0, 2.5, 5.4, 6.2, 0, 0, TAU);
    body(ctx, abdomen, color, { top: -3.7, bottom: 8.7, line: 1.4, belly: 0.25, back: 0.1, shine: [-2, -0.5, 1.8] });
    const head = new Path2D();
    head.arc(0, -3.6, 3.6, 0, TAU);
    body(ctx, head, color, { top: -7.2, bottom: 0, line: 1.4, belly: 0.25, back: 0.1, rim: false });
    for (const side of [-1, 1]) {
      if (eyes === "#ffffff") eye(ctx, side * 1.4, -4, 1.2, { look: [0, 0.3] });
      else {
        ctx.fillStyle = eyes;
        ctx.beginPath();
        ctx.arc(side * 1.4, -4, 1, 0, TAU);
        ctx.fill();
      }
    }
    blush(ctx, -2.4, -2, 1.1, 0.7, 0.55);
    blush(ctx, 2.4, -2, 1.1, 0.7, 0.55);
    ctx.restore();
  }

  window.Faune = { shade, alphaOf, eye, blush, body, fish, bird, butterfly, firefly, cat, catFace, catEye, fly, spider, INK };
})();
