/* Kafmonde — les feuilles qui tombent : de vraies feuilles (érable, chêne, hêtre, bouleau), avec leur découpe, leurs nervures et
   leur queue. Chacune est peinte une fois, puis posée en la faisant tourner sur elle-même : on en voit le dessus, la tranche,
   puis l'envers, plus pâle. */
(() => {
  "use strict";

  const Z = 5, BOX = 26;           // finesse ; côté du dessin (px), le milieu de la feuille au centre
  const smooth = (v) => Math.sin(Math.PI * v);
  // Le bord droit, de la pointe (0, -10) à la queue ; le gauche est son miroir. veins : les nervures de droite.
  const curve = (width, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const v = i / n; return [width(v), -10 + v * 15]; });
  const KINDS = {
    erable: {
      edge: [[0, -10], [1.3, -7.2], [2.9, -7.6], [2.5, -4.6], [4.3, -6.3], [5.1, -4.9], [8.8, -5.2], [7.5, -2.9], [8.4, -1.5], [4.7, 1.1], [5.2, 2.7], [1.4, 2.6], [0, 3.6]],
      veins: [[0, 3, 7.6, -4.4], [0, 3, 4.4, 2.2], [0, -2.4, 2.3, -6.2], [3.6, -0.6, 6.6, -1.6]], foot: 3,
    },
    chene: {
      edge: curve((v) => 5.1 * smooth(v ** 0.72) * (0.74 + 0.26 * Math.cos(v * Math.PI * 7 - 0.6))),
      veins: [[0, -5.6, 2.6, -7.4], [0, -2.4, 3.9, -4.4], [0, 0.8, 3.9, -1], [0, 3, 2.6, 1.8]], foot: 5,
    },
    hetre: {
      edge: curve((v) => 5 * smooth(v ** 0.8) * (1 + 0.035 * Math.cos(v * 60)), 44),
      veins: [[0, -6, 2.4, -8], [0, -3.6, 3.7, -6], [0, -1.2, 4.3, -3.6], [0, 1.2, 4, -1.2], [0, 3.2, 2.8, 1.4]], foot: 5,
    },
    bouleau: {
      edge: [[0, -9], [0.9, -6.4], [1.7, -6.2], [2.1, -4.4], [3.3, -3.8], [3.6, -1.8], [4.9, -0.8], [4.7, 0.9], [5, 2], [3.2, 3.5], [0, 4]],
      veins: [[0, -4, 1.9, -5.8], [0, -1.6, 3.2, -3.4], [0, 1, 4.3, -0.8], [0, 3, 3.6, 1.9]], foot: 4,
    },
  };
  // [clair, milieu, sombre, nervure]
  const COLORS = {
    or: ["#ffe07a", "#f0b02e", "#b8701a", "#8a4e12"],
    orange: ["#ffb35c", "#f0762a", "#a83c16", "#7a2810"],
    rouge: ["#ff8a66", "#d6402e", "#7e1a22", "#5a1018"],
    vert: ["#c4ec7c", "#76b944", "#3a7a34", "#28582a"],
    brun: ["#d9a878", "#a8703e", "#643a20", "#442412"],
  };

  const kept = new Map();
  function sprite(kind, color, under) {
    const key = `${kind} ${color} ${under}`;
    if (kept.has(key)) return kept.get(key);
    const spec = KINDS[kind], [light, mid, dark, vein] = COLORS[color];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = BOX * Z;
    const c = canvas.getContext("2d");
    c.setTransform(Z, 0, 0, Z, (BOX / 2) * Z, (BOX / 2 + 2) * Z);
    c.lineJoin = c.lineCap = "round";
    const outline = () => {
      c.beginPath();
      spec.edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      for (const [x, y] of [...spec.edge].reverse()) c.lineTo(-x, y);
      c.closePath();
    };
    // La queue, un peu courbée.
    c.beginPath(); c.moveTo(0, spec.foot - 1); c.quadraticCurveTo(0.2, spec.foot + 3, 1.7, spec.foot + 5);
    c.lineWidth = 1.5; c.strokeStyle = vein; c.stroke();
    c.lineWidth = 0.7; c.strokeStyle = mid; c.stroke();
    outline();
    const g = c.createLinearGradient(-6, -9, 6, 6);
    g.addColorStop(0, light); g.addColorStop(0.5, mid); g.addColorStop(1, dark);
    c.fillStyle = g; c.fill();
    c.save(); outline(); c.clip();
    // Une moitié prend moins la lumière que l'autre, et le bord a commencé à sécher.
    c.globalAlpha = 0.2; c.fillStyle = dark; c.fillRect(0, -14, 14, 28);
    c.globalAlpha = 0.3; c.fillStyle = vein;
    for (const [x, y, r] of [[-3.6, -2.6, 0.7], [2.7, 0.6, 0.9], [-1.7, 1.9, 0.5], [3.7, -4, 0.6]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.globalAlpha = 0.35; c.lineWidth = 2; c.strokeStyle = dark; outline(); c.stroke();
    if (under) { c.globalAlpha = 0.4; c.fillStyle = "#f6ead2"; c.fillRect(-14, -14, 28, 28); }
    c.restore();
    for (const [w, tone, dx, a] of [[0.75, vein, 0, 0.75], [0.35, light, -0.35, 0.8]]) {
      c.globalAlpha = a; c.strokeStyle = tone; c.lineWidth = w;
      c.beginPath(); c.moveTo(dx, spec.foot); c.lineTo(dx, spec.edge[0][1] + 1.2);
      for (const [x0, y0, x1, y1] of spec.veins) for (const s of [-1, 1]) { c.moveTo(s * x0 + dx, y0); c.quadraticCurveTo(s * (x0 + x1) * 0.5 + dx, (y0 + y1) / 2 + 0.5, s * x1 + dx, y1); }
      c.stroke();
    }
    c.globalAlpha = 1;
    outline(); c.lineWidth = 0.7; c.strokeStyle = vein; c.stroke();
    kept.set(key, canvas);
    return canvas;
  }

  // Au point (0, 0) de ctx. size : 1 = une quinzaine de px de long ; angle : son sens ; roll : où elle en est de sa culbute.
  function draw(ctx, { kind = "hetre", color = "or", size = 1, angle = 0, roll = 0 }) {
    const face = Math.cos(roll);
    ctx.save();
    ctx.rotate(angle);
    ctx.scale(size * (0.22 + 0.78 * Math.abs(face)), size);
    ctx.drawImage(sprite(kind, color, face < 0), -BOX / 2, -BOX / 2, BOX, BOX);
    ctx.restore();
  }
  // Un tirage stable : la même feuille pour le même numéro.
  const names = Object.keys(KINDS);
  const pick = (seed, colors = ["or", "orange", "rouge", "brun", "vert"]) => {
    const n = Math.abs(Math.floor(seed * 97.3));
    return { kind: names[n % names.length], color: colors[Math.floor(n / 7) % colors.length] };
  };

  window.WorldFeuilles = { draw, pick };
})();
