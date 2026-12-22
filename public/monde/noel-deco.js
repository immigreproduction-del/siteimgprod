/* Kafmonde — Noël, les dessins (v3). noel.js décide où et quand ; ici, on dessine.
   - Le Kafsapin : six étages de vraies branches (aiguilles, ombre sous chaque étage, lumière à gauche), la neige
     posée au bout des branches dehors, le seau en bois cerclé, la perlée dorée, la guirlande d'ampoules en verre,
     les boules brillantes (rouge, or, argent, Kafpoint, Keur Keur et Ouin Ouin sous verre), deux cannes en sucre,
     l'étoile Kafky en or taillé et, au pied, les paquets en volume (papier à motifs, ruban satiné, gros nœud).
   - Le sapin-cactus du désert, la pile de cadeaux, le petit sapin triste.
   - Les guirlandes du décor (fil torsadé, ampoules en verre), la couronne de sapin (pommes de pin, houx, baies,
     nœud satiné), les chaussettes tricotées, la bûche, la banderole, le bonhomme de sable.
   - La neige qui tombe (trois profondeurs, de vrais cristaux devant, des rafales de vent) et la neige tenue
     (congères ombrées, reflets qui scintillent, petits glaçons au bout des corniches).
   Ce qui ne bouge pas est peint une fois, en grand, dans un petit canevas (baked), puis recopié à chaque image. */
(() => {
  "use strict";

  const Art = window.WorldArt;
  const Maps = window.WorldMaps;
  const { W, H, IMG } = Maps;
  const INK = Art.INK;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const rgb = ([r, g, b], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
  const mix = (c1, c2, k) => [0, 1, 2].map((i) => Math.round(c1[i] + (c2[i] - c1[i]) * k));
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const NIGHT = [20, 8, 30];
  const WHITE = [255, 255, 255];
  const REST = { turn: 0, spin: 0, lid: 0, age: 9 };

  // ---------- Peint une fois ----------

  const bakes = new Map();
  function baked(key, [x, y, w, h], scale, paint) {
    let b = bakes.get(key);
    if (b) return b;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(w * scale));
    canvas.height = Math.max(1, Math.ceil(h * scale));
    const g = canvas.getContext("2d");
    g.scale(scale, scale);
    g.translate(-x, -y);
    g.lineJoin = "round";
    g.lineCap = "round";
    paint(g);
    b = { canvas, x, y, w, h };
    bakes.set(key, b);
    return b;
  }
  const put = (ctx, b, dx = 0, dy = 0) => ctx.drawImage(b.canvas, b.x + dx, b.y + dy, b.w, b.h);

  // Un petit éclat en étoile à quatre branches.
  function sparkle(ctx, x, y, s, alpha = 1) {
    if (s <= 0 || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = "#fffef2";
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y);
    ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y);
    ctx.quadraticCurveTo(x, y, x, y - s);
    ctx.fill();
    ctx.restore();
  }

  // ---------- Les ampoules ----------

  // Rouge, or, bleu, rose, vert, et un blanc chaud.
  const BULBS = [[255, 70, 82], [255, 196, 58], [82, 182, 255], [255, 118, 208], [118, 238, 122], [255, 226, 168]];

  // Comment brillent les guirlandes : la même chose chez tout le monde (heure commune), un jeu de lumière
  // différent toutes les 8 s (scintillement, chenillard, tout allumé qui respire). sad : une sur deux a grillé.
  function glowOf(i, t, sad = false) {
    if (sad) return i % 2 ? 0 : 0.35 + 0.65 * (Math.sin(t * 9 + i) > -0.6 ? 1 : 0.2);
    const mode = Math.floor(t / 8) % 3;
    if (mode === 0) return 0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.1);
    if (mode === 1) return (i + Math.floor(t * 5)) % 3 === 0 ? 1 : 0.18;
    return 0.75 + 0.25 * Math.sin(t * 1.6);
  }

  // Le halo d'une ampoule : une tache de lumière toute faite par couleur.
  const glows = new Map();
  function glowSprite(color) {
    const key = color.join();
    let s = glows.get(key);
    if (s) return s;
    s = document.createElement("canvas");
    s.width = s.height = 64;
    const g = s.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, rgb(mix(color, WHITE, 0.6), 0.95));
    grad.addColorStop(0.12, rgb(color, 0.7));
    grad.addColorStop(0.4, rgb(color, 0.22));
    grad.addColorStop(1, rgb(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glows.set(key, s);
    return s;
  }
  function halo(ctx, x, y, color, strength, radius = 11) {
    if (strength < 0.03) return;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * clamp(strength, 0, 1) * 0.8;
    ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = a;
  }

  // Une ampoule C9 en verre, pendue par sa douille en (x, y) ; glow de 0 (éteinte) à 1 ; tilt : son inclinaison.
  // Peinte une fois par couleur et par palier d'éclat, à 5×, puis simplement posée.
  const BULB_DARK = [26, 18, 38];
  function paintBulb(g, color, lit) {
    // La lumière qui déborde du verre (seulement allumée).
    if (lit > 0.05) {
      const bloom = g.createRadialGradient(0, 6, 0.5, 0, 6, 9.5);
      bloom.addColorStop(0, rgb(mix(color, WHITE, 0.4), 0.42 * lit));
      bloom.addColorStop(0.45, rgb(color, 0.16 * lit));
      bloom.addColorStop(1, rgb(color, 0));
      g.fillStyle = bloom;
      g.fillRect(-10, -4, 20, 20);
    }
    // Le verre : rond en haut, en pointe en bas, à facettes.
    const glass = new Path2D();
    glass.moveTo(-1.9, 1.5);
    glass.bezierCurveTo(-3.4, 2.6, -3.5, 6.2, -1.2, 8.6);
    glass.quadraticCurveTo(0, 10.2, 1.2, 8.6);
    glass.bezierCurveTo(3.5, 6.2, 3.4, 2.6, 1.9, 1.5);
    glass.closePath();
    const body = g.createRadialGradient(-0.5, 5, 0.3, 0, 5.2, 5.2);
    body.addColorStop(0, rgb(mix(color, WHITE, 0.25 + 0.65 * lit)));
    body.addColorStop(0.35, rgb(mix(mix(color, WHITE, 0.15 * lit), BULB_DARK, 0.45 * (1 - lit))));
    body.addColorStop(1, rgb(mix(color, BULB_DARK, 0.62 - 0.3 * lit)));
    g.fillStyle = body;
    g.fill(glass);
    g.save();
    g.clip(glass);
    // Les facettes du verre.
    g.lineWidth = 0.35;
    g.strokeStyle = `rgba(255, 255, 255, ${0.12 + 0.14 * lit})`;
    for (const k of [-1.3, 0, 1.3]) {
      g.beginPath();
      g.moveTo(k, 1.6);
      g.quadraticCurveTo(k * 1.5, 5.5, k * 0.3, 9.6);
      g.stroke();
    }
    // Le filament : un cœur blanc chaud.
    if (lit > 0.15) {
      const core = g.createRadialGradient(0, 4.6, 0, 0, 4.6, 2.6);
      core.addColorStop(0, `rgba(255, 252, 235, ${0.95 * lit})`);
      core.addColorStop(1, rgb(mix(color, WHITE, 0.5), 0));
      g.fillStyle = core;
      g.fillRect(-3, 1.5, 6, 6.5);
    }
    // L'ombre du verre côté droit.
    const shade = g.createLinearGradient(-3, 0, 3.4, 0);
    shade.addColorStop(0.55, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, `rgba(10, 6, 20, ${0.35 - 0.2 * lit})`);
    g.fillStyle = shade;
    g.fillRect(-4, 0, 8, 11);
    g.restore();
    // Les reflets : un trait et un point.
    g.beginPath();
    g.moveTo(-1.8, 3.1);
    g.quadraticCurveTo(-2.5, 4.9, -1.5, 6.6);
    g.lineWidth = 0.65;
    g.strokeStyle = "rgba(255, 255, 255, .85)";
    g.stroke();
    g.beginPath();
    g.arc(1.3, 3, 0.4, 0, TAU);
    g.fillStyle = "rgba(255, 255, 255, .7)";
    g.fill();
    g.lineWidth = 0.5;
    g.strokeStyle = "rgba(24, 16, 34, .8)";
    g.stroke(glass);
    // La douille en plastique vert, avec ses deux bagues.
    const sock = g.createLinearGradient(-2, 0, 2, 0);
    sock.addColorStop(0, "#0f2416");
    sock.addColorStop(0.35, "#3f7a4c");
    sock.addColorStop(1, "#0c1d12");
    g.fillStyle = sock;
    g.beginPath();
    g.moveTo(-1.6, -1.8);
    g.lineTo(1.6, -1.8);
    g.lineTo(2.05, 1.9);
    g.lineTo(-2.05, 1.9);
    g.closePath();
    g.fill();
    g.lineWidth = 0.4;
    g.strokeStyle = "rgba(8, 14, 10, .9)";
    g.stroke();
    g.strokeStyle = "rgba(150, 210, 160, .35)";
    for (const y of [-0.4, 0.8]) {
      g.beginPath();
      g.moveTo(-1.8, y);
      g.lineTo(1.8, y);
      g.stroke();
    }
  }
  function bulb(ctx, x, y, color, glow, size = 1, tilt = 0) {
    const level = Math.round(clamp(glow, 0, 1) * 6);
    const sprite = baked(`bulb:${color.join()}:${level}`, [-10, -4, 20, 20], 5, (g) => paintBulb(g, color, level / 6));
    ctx.save();
    ctx.translate(x, y);
    if (tilt) ctx.rotate(tilt);
    const k = size * 0.82;
    ctx.scale(k, k);
    put(ctx, sprite, 0, 0);
    ctx.restore();
  }

  // ---------- Les guirlandes du décor ----------

  // Des points d'accroche ; le fil pend un peu entre deux ; une ampoule tous les 17 px. Calculé une fois.
  // sag : de combien le fil pend entre deux points (sinon un dixième de l'écart, 8 au moins). Le long d'un toit, des
  // points serrés et un fil presque tendu : la guirlande suit le bord de la neige au lieu de flotter dessous.
  const strands = new WeakMap();
  function strand(garland) {
    if (strands.has(garland)) return strands.get(garland);
    const wire = [];
    const bulbs = [];
    const points = garland.at;
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const sag = garland.sag ?? Math.max(8, Math.hypot(x1 - x0, y1 - y0) * 0.1);
      const steps = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
      for (let s = i === 1 ? 0 : 1; s <= steps; s += 1) {
        const k = s / steps;
        wire.push([lerp(x0, x1, k), lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag]);
      }
    }
    let run = 8;
    for (let i = 1; i < wire.length; i += 1) {
      run += Math.hypot(wire[i][0] - wire[i - 1][0], wire[i][1] - wire[i - 1][1]);
      if (run >= 17) {
        run = 0;
        bulbs.push({ x: wire[i][0], y: wire[i][1], color: BULBS[bulbs.length % BULBS.length], i: bulbs.length });
      }
    }
    // Le fil torsadé : deux brins qui s'enroulent l'un autour de l'autre (rééchantillonné finement).
    const strandA = new Path2D();
    const strandB = new Path2D();
    let dist = 0;
    for (let i = 1; i < wire.length; i += 1) {
      const [x0, y0] = wire[i - 1];
      const [x1, y1] = wire[i];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = -(y1 - y0) / len;
      const ny = (x1 - x0) / len;
      const steps = Math.max(1, Math.ceil(len / 1.1));
      for (let s = i === 1 ? 0 : 1; s <= steps; s += 1) {
        const k = s / steps;
        const px = lerp(x0, x1, k);
        const py = lerp(y0, y1, k);
        const d = dist + len * k;
        const o = 0.62 * Math.sin(d * 1.15);
        const move = i === 1 && s === 0;
        (move ? strandA.moveTo : strandA.lineTo).call(strandA, px + nx * o, py + ny * o);
        (move ? strandB.moveTo : strandB.lineTo).call(strandB, px - nx * o, py - ny * o);
      }
      dist += len;
    }
    for (const b of bulbs) b.tilt = (((b.i * 7) % 5) - 2) * 0.13;
    const made = { wire, bulbs, strandA, strandB, hooks: garland.at || [] };
    strands.set(garland, made);
    return made;
  }
  const setStrand = (garland, made) => strands.set(garland, made);

  // Le fil torsadé : une âme sombre, deux brins verts qui s'enroulent, un reflet ; un crochet à chaque attache.
  function wire(ctx, points, made) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = "rgba(8, 18, 12, .9)";
    ctx.stroke();
    if (made?.strandA) {
      ctx.lineWidth = 0.95;
      ctx.strokeStyle = "#2c5a36";
      ctx.stroke(made.strandA);
      ctx.strokeStyle = "#1b3d25";
      ctx.stroke(made.strandB);
      ctx.save();
      ctx.translate(-0.3, -0.45);
      ctx.lineWidth = 0.4;
      ctx.strokeStyle = "rgba(170, 225, 175, .35)";
      ctx.stroke(made.strandA);
      ctx.restore();
    }
    for (const [hx, hy] of made?.hooks || []) {
      ctx.beginPath();
      ctx.arc(hx, hy - 1.2, 1.5, Math.PI * 0.1, Math.PI * 1.25);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#5a5d66";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy - 3, 1.1, 0, TAU);
      ctx.fillStyle = "#3a3438";
      ctx.fill();
    }
  }

  function garland(ctx, item, t, lit) {
    const made = strand(item);
    const { wire: points, bulbs } = made;
    ctx.save();
    if (item.fir) put(ctx, firBake(item, made));
    else if (points.length) wire(ctx, points, made);
    const size = item.fir ? 0.95 : 1.15;
    for (const b of bulbs) bulb(ctx, b.x, b.y + (item.fir ? 1 : 0), b.color, glowOf(b.i, t, item.sad), size, b.tilt);
    if (lit > 0) {
      ctx.globalCompositeOperation = "lighter";
      for (const b of bulbs) halo(ctx, b.x, b.y + 5.5, b.color, glowOf(b.i, t, item.sad) * lit, 14);
    }
    ctx.restore();
  }

  // Le soir dehors : les ampoules rallumées par-dessus le voile, leur halo, et la lueur qu'elles posent sur le mur.
  function garlandLights(ctx, item, t, night) {
    const { bulbs } = strand(item);
    ctx.save();
    ctx.globalAlpha = night;
    for (const b of bulbs) {
      const glow = glowOf(b.i, t, item.sad);
      if (glow > 0.2) bulb(ctx, b.x, b.y + (item.fir ? 1 : 0), b.color, glow, item.fir ? 0.95 : 1.15, b.tilt);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    for (const b of bulbs) {
      const glow = glowOf(b.i, t, item.sad) * night;
      halo(ctx, b.x, b.y + 5.5, b.color, glow, 16);
      halo(ctx, b.x, b.y + 9, b.color, glow * 0.35, 32);
    }
    ctx.restore();
  }

  // ---------- La guirlande de branches de sapin ----------
  // Une corde de sapin bien fournie : des centaines d'aiguilles en trois verts (l'ombre dessous, le cœur, les
  // pointes claires), des pommes de pin, des grappes de houx rouges, un nœud de velours à chaque crochet.
  // Peinte une fois (à 3×) ; les ampoules, elles, s'allument par-dessus.
  const firs = new WeakMap();
  function firBake(item, made) {
    if (firs.has(item)) return firs.get(item);
    const pts = [];
    const w = made.wire;
    for (let i = 1; i < w.length; i += 1) {
      const [x0, y0] = w[i - 1];
      const [x1, y1] = w[i];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.6));
      for (let j = i === 1 ? 0 : 1; j <= n; j += 1) pts.push([lerp(x0, x1, j / n), lerp(y0, y1, j / n)]);
    }
    const xs = pts.map(([x]) => x);
    const ys = pts.map(([, y]) => y);
    const box = [Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) - Math.min(...xs) + 32, Math.max(...ys) - Math.min(...ys) + 34];
    const seed = (item.at[0][0] * 0.37 + item.at[0][1]) % 97;
    const sprite = baked(`fir:${item.at.flat().join()}`, box, 3, (g) => {
      const R = (n) => rnd(seed + n * 0.731);
      const needles = (pass, color, width, len, off) => {
        g.beginPath();
        pts.forEach(([x, y], i) => {
          const count = pass === 0 ? 3 : 4;
          for (let c = 0; c < count; c += 1) {
            const r = R(i * 7 + c * 13 + pass * 101);
            const a = r * TAU;
            const base = 1.2 + R(i * 3 + c + pass * 17) * 2.4;
            const L = len * (0.65 + 0.5 * R(i * 11 + c * 5 + pass));
            const bx = x + Math.cos(a) * base;
            const by = y + Math.sin(a) * base * 0.8 + off;
            const ex = bx + Math.cos(a) * L;
            const ey = by + Math.sin(a) * L * 0.85 + 0.9;
            g.moveTo(bx, by);
            g.quadraticCurveTo((bx + ex) / 2 + Math.sin(a) * 0.8, (by + ey) / 2 + 0.6, ex, ey);
          }
        });
        g.lineWidth = width;
        g.strokeStyle = color;
        g.stroke();
      };
      // L'ombre portée sur le mur, puis le cœur sombre, les aiguilles, les pointes.
      needles(0, "rgba(20, 8, 0, .28)", 2.2, 6, 2.4);
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineWidth = 6.5;
      g.strokeStyle = "#163f22";
      g.stroke();
      needles(1, "#1d5a2c", 1.25, 6.2, 0);
      needles(2, "#2f7d3e", 1, 5.6, -0.4);
      needles(3, "#59ad62", 0.7, 4.4, -0.9);
      needles(4, "#8fd48f", 0.45, 2.6, -1.3);
      // Les pommes de pin, de loin en loin.
      for (let d = 30, j = 0; d < pts.length - 10; d += 46 + Math.round(R(d) * 20), j += 1) {
        const [x, y] = pts[d];
        g.save();
        g.translate(x + (R(d + 1) - 0.5) * 4, y + 3);
        g.rotate((R(d + 2) - 0.5) * 0.9);
        g.beginPath();
        g.ellipse(0, 3, 2.6, 4, 0, 0, TAU);
        g.fillStyle = "#6a3c1a";
        g.fill();
        g.lineWidth = 0.6;
        g.strokeStyle = "#2a1408";
        g.stroke();
        g.strokeStyle = "#a8683a";
        g.lineWidth = 0.45;
        for (let r = 0; r < 4; r += 1) {
          g.beginPath();
          g.arc(0, 0.6 + r * 1.6, 2.2 - r * 0.25, 0.2, Math.PI - 0.2);
          g.stroke();
        }
        g.restore();
      }
      // Les grappes de houx : trois baies rouges et deux feuilles.
      for (let d = 12; d < pts.length - 6; d += 34 + Math.round(R(d * 3) * 14)) {
        const [x, y] = pts[d];
        holly(g, x - 2, y + 1, 0.55, -0.5);
        holly(g, x + 3, y + 1.5, 0.5, 0.6);
        berries(g, x, y + 2.5, 0.75);
      }
      // Un nœud de velours rouge à chaque crochet.
      for (const [hx, hy] of item.at) bow(g, hx, hy - 1, 7, 5, [200, 22, 40], 1.8);
    });
    firs.set(item, sprite);
    return sprite;
  }

  // ---------- Les flocons en papier découpé, pendus au plafond ----------
  function paintPaperFlake(g, r) {
    g.save();
    const arm = new Path2D();
    arm.moveTo(-r * 0.09, 0);
    arm.lineTo(-r * 0.07, -r * 0.98);
    arm.lineTo(0, -r * 1.08);
    arm.lineTo(r * 0.07, -r * 0.98);
    arm.lineTo(r * 0.09, 0);
    arm.closePath();
    const branch = (k, len) => {
      const p = new Path2D();
      p.moveTo(0, -r * k);
      p.lineTo(-r * len, -r * (k + len * 0.9));
      p.lineTo(-r * (len - 0.07), -r * (k + len * 0.9 + 0.08));
      p.lineTo(0, -r * (k + 0.12));
      p.lineTo(r * (len - 0.07), -r * (k + len * 0.9 + 0.08));
      p.lineTo(r * len, -r * (k + len * 0.9));
      p.closePath();
      return p;
    };
    const shapes = [arm, branch(0.38, 0.3), branch(0.66, 0.2)];
    for (const pass of [0, 1]) {
      for (let i = 0; i < 6; i += 1) {
        g.save();
        g.rotate((i * TAU) / 6);
        for (const shape of shapes) {
          if (pass === 0) {
            g.lineWidth = 1.4;
            g.strokeStyle = "rgba(60, 70, 120, .55)";
            g.stroke(shape);
          } else {
            g.fillStyle = "#fbfdff";
            g.fill(shape);
          }
        }
        g.restore();
      }
    }
    g.beginPath();
    g.arc(0, 0, r * 0.2, 0, TAU);
    g.fillStyle = "#fbfdff";
    g.fill();
    g.lineWidth = 0.6;
    g.strokeStyle = "rgba(60, 70, 120, .55)";
    g.stroke();
    g.beginPath();
    g.arc(0, 0, r * 0.08, 0, TAU);
    g.fillStyle = "#c9d6ee";
    g.fill();
    g.restore();
  }
  // Un flocon de rayon r au bout d'un fil qui descend de top ; il tourne lentement sur lui-même.
  function paperFlake(ctx, x, top, y, r, t, seed = 0) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, y - r);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "rgba(240, 240, 250, .55)";
    ctx.stroke();
    ctx.translate(x, y);
    ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(t * 0.45 + seed)), 1);
    ctx.rotate(Math.sin(t * 0.3 + seed) * 0.15);
    const R = Math.round(r);
    put(ctx, baked(`paperflake:${R}`, [-R - 2, -R - 2, R * 2 + 4, R * 2 + 4], 4, (g) => paintPaperFlake(g, R)));
    ctx.restore();
  }

  // ---------- Le givre dans les coins d'une vitre ----------
  // box : [x, y, w, h] ; le givre s'accroche aux coins du bas surtout, en dentelle.
  function frostPane(ctx, box, t, clip) {
    const [x, y, w, h] = box;
    ctx.save();
    if (clip) {
      ctx.beginPath();
      clip.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.clip();
    }
    const key = `frost:${box.map(Math.round).join()}`;
    put(ctx, baked(key, [x, y, w, h], 3, (g) => {
      const corner = (cx, cy, r, a) => {
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, `rgba(240, 248, 255, ${0.85 * a})`);
        grad.addColorStop(0.45, `rgba(225, 238, 255, ${0.45 * a})`);
        grad.addColorStop(1, "rgba(225, 238, 255, 0)");
        g.fillStyle = grad;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      };
      const m = Math.min(w, h);
      corner(x, y + h, m * 0.55, 1);
      corner(x + w, y + h, m * 0.5, 1);
      corner(x, y, m * 0.3, 0.6);
      corner(x + w, y, m * 0.28, 0.6);
      // Les fougères de givre : des branches fines qui partent des coins.
      g.lineCap = "round";
      g.strokeStyle = "rgba(255, 255, 255, .7)";
      g.lineWidth = 0.45;
      const fern = (sx, sy, a, len, depth, n) => {
        const ex = sx + Math.cos(a) * len;
        const ey = sy + Math.sin(a) * len;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(ex, ey);
        g.stroke();
        if (depth <= 0) return;
        for (let i = 1; i <= 3; i += 1) {
          const k = i / 4;
          const bx = sx + (ex - sx) * k;
          const by = sy + (ey - sy) * k;
          fern(bx, by, a - 0.7, len * 0.4, depth - 1, n + i);
          fern(bx, by, a + 0.7, len * 0.4, depth - 1, n + i * 2);
        }
      };
      for (let i = 0; i < 6; i += 1) fern(x, y + h, -0.2 - i * 0.25, m * (0.3 + rnd(i) * 0.15), 2, i);
      for (let i = 0; i < 6; i += 1) fern(x + w, y + h, -Math.PI + 0.2 + i * 0.25, m * (0.28 + rnd(i + 9) * 0.15), 2, i + 9);
    }), 0, 0);
    ctx.restore();
    for (let i = 0; i < 4; i += 1) {
      const tw = Math.sin(t * 1.7 + i * 2.3);
      if (tw > 0.75) sparkle(ctx, x + w * (i % 2 ? 0.88 : 0.1), y + h * (0.78 + 0.05 * i), 1 + (tw - 0.75) * 6, 0.9);
    }
  }

  // ---------- Le poinsettia (l'étoile de Noël) en pot ----------
  function paintPoinsettia(g) {
    // Le pot emballé de papier doré.
    g.beginPath();
    g.moveTo(-8, -9);
    g.lineTo(8, -9);
    g.lineTo(6, 0);
    g.lineTo(-6, 0);
    g.closePath();
    const foil = g.createLinearGradient(-8, 0, 8, 0);
    foil.addColorStop(0, "#a8761c");
    foil.addColorStop(0.35, "#ffe08a");
    foil.addColorStop(0.6, "#e0a832");
    foil.addColorStop(1, "#8a5c12");
    g.fillStyle = foil;
    g.fill();
    g.lineWidth = 0.8;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(-8.6, -9);
    for (let i = 0; i <= 8; i += 1) g.lineTo(-8.6 + i * 2.15, -9 - (i % 2 ? 2.2 : 0));
    g.lineWidth = 0.7;
    g.stroke();
    // Les feuilles vertes, puis deux étages de bractées rouges, et les petites fleurs jaunes.
    const leaf = (a, len, wdt, color) => {
      g.save();
      g.rotate(a);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(wdt, -len * 0.5, 0, -len);
      g.quadraticCurveTo(-wdt, -len * 0.5, 0, 0);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 0.55;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.moveTo(0, -1);
      g.lineTo(0, -len * 0.85);
      g.lineWidth = 0.35;
      g.strokeStyle = "rgba(0, 0, 0, .3)";
      g.stroke();
      g.restore();
    };
    g.save();
    g.translate(0, -14);
    for (let i = 0; i < 6; i += 1) leaf((i / 6) * TAU + 0.3, 11, 3.6, "#2e7a3a");
    for (let i = 0; i < 7; i += 1) leaf((i / 7) * TAU, 10, 3.4, i % 2 ? "#c4142c" : "#d81e36");
    for (let i = 0; i < 6; i += 1) leaf((i / 6) * TAU + 0.5, 6.5, 2.4, "#ee3a4c");
    for (let i = 0; i < 5; i += 1) {
      g.beginPath();
      g.arc(Math.cos(i * 1.3) * 1.4, Math.sin(i * 1.3) * 1.4, 0.75, 0, TAU);
      g.fillStyle = "#f4d03a";
      g.fill();
      g.lineWidth = 0.3;
      g.strokeStyle = INK;
      g.stroke();
    }
    g.restore();
  }
  function poinsettia(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    put(ctx, baked("poinsettia", [-16, -30, 32, 32], 4, paintPoinsettia));
    ctx.restore();
  }

  // ---------- Les boules ----------

  const GLASS = { red: [206, 28, 48], gold: [232, 172, 38], silver: [196, 206, 222], blue: [46, 104, 206], green: [36, 146, 86], pink: [255, 92, 170], purple: [140, 80, 200] };

  // L'attache dorée en haut d'une boule.
  function cap(ctx, r) {
    const w = Math.max(1.8, r * 0.62);
    const h = Math.max(1.2, r * 0.34);
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, "#8a6418");
    g.addColorStop(0.35, "#fff0a8");
    g.addColorStop(1, "#a07420");
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -r - h + 0.6, w, h);
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = INK;
    ctx.strokeRect(-w / 2, -r - h + 0.6, w, h);
  }

  // Une canne en sucre, accrochée par sa crosse.
  function cane(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, 0);
    ctx.arc(-2.5, 0, 2.5, 0, Math.PI, true);
    ctx.lineTo(-5, 1.6);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = "#fbf7f2";
    ctx.stroke();
    ctx.setLineDash([1.4, 1.5]);
    ctx.strokeStyle = "#d8202f";
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgba(255, 255, 255, .8)";
    ctx.beginPath();
    ctx.moveTo(-0.5, 9);
    ctx.lineTo(-0.5, 0.5);
    ctx.stroke();
  }

  // Une boule en verre qui brille (red, gold, silver, blue…), un Kafpoint, une emote du jour sous verre (keur,
  // ouin) ou une canne en sucre (cane) ; centrée sur (x, y), pendue à son crochet.
  function bauble(ctx, x, y, r, kind, t, seed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.7 + seed) * 0.1);
    if (kind === "cane") {
      cane(ctx);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(0, -r - 3.4);
    ctx.lineTo(0, -r - 0.6);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "#d9b44a";
    ctx.stroke();
    if (kind === "coin") {
      Art.kafCoin(ctx, 0, 0, r);
      cap(ctx, r);
      ctx.restore();
      return;
    }
    const image = kind === "keur" ? IMG.keur : kind === "ouin" ? IMG.ouin : null;
    const base = GLASS[kind] || (kind === "keur" ? [255, 111, 168] : [111, 183, 255]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    if (image) {
      ctx.fillStyle = rgb(base);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.drawImage(image, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
      const glass = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r);
      glass.addColorStop(0, "rgba(255, 255, 255, .2)");
      glass.addColorStop(0.7, "rgba(255, 255, 255, 0)");
      glass.addColorStop(1, "rgba(20, 10, 40, .5)");
      ctx.fillStyle = glass;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
      g.addColorStop(0, rgb(mix(base, WHITE, 0.78)));
      g.addColorStop(0.3, rgb(base));
      g.addColorStop(0.86, rgb(mix(base, NIGHT, 0.55)));
      g.addColorStop(1, rgb(mix(base, NIGHT, 0.35)));
      ctx.fillStyle = g;
      ctx.fill();
    }
    // Le reflet de la pièce en bas à droite, le contour, le point de lumière.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0.15, 1.35);
    ctx.lineWidth = r * 0.16;
    ctx.strokeStyle = "rgba(255, 255, 255, .28)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = Math.max(0.6, r * 0.15);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.27, r * 0.14, -0.7, 0, TAU);
    ctx.fillStyle = "rgba(255, 255, 255, .9)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.02, -r * 0.62, r * 0.07, 0, TAU);
    ctx.fill();
    cap(ctx, r);
    ctx.restore();
  }

  // ---------- L'étoile ----------

  // L'étoile Kafky : de l'or taillé (chaque branche a une face claire et une face sombre), et au milieu la
  // star, Kafkalino à lunettes. Un éclat passe de temps en temps.
  function star(ctx, x, y, size, t, spin = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.4) * 0.06 + spin);
    ctx.lineJoin = "round";
    const R = size * 0.62;
    const r = size * 0.28;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      const tip = [Math.cos(a) * R, Math.sin(a) * R];
      for (const side of [-1, 1]) {
        const ia = a + (side * Math.PI) / 5;
        const k = 0.5 + 0.5 * Math.cos(a + side * 0.6 + 2.35);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tip[0], tip[1]);
        ctx.lineTo(Math.cos(ia) * r, Math.sin(ia) * r);
        ctx.closePath();
        ctx.fillStyle = rgb(mix([170, 106, 10], [255, 246, 176], k));
        ctx.fill();
        ctx.lineWidth = 0.4;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.stroke();
      }
    }
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rr = i % 2 ? r : R;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.lineWidth = Math.max(1, size * 0.06);
    ctx.strokeStyle = INK;
    ctx.stroke();
    const m = size * 0.25;
    ctx.beginPath();
    ctx.arc(0, size * 0.02, m, 0, TAU);
    if (IMG.star) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(IMG.star, -m * 1.25, size * 0.02 - m * 1.2, m * 2.5, m * 2.5);
      ctx.restore();
    } else {
      ctx.fillStyle = "#ffd84a";
      ctx.fill();
    }
    ctx.lineWidth = Math.max(0.8, size * 0.05);
    ctx.strokeStyle = "#b07a10";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, size * 0.02, m + size * 0.035, 0, TAU);
    ctx.lineWidth = Math.max(0.5, size * 0.025);
    ctx.strokeStyle = INK;
    ctx.stroke();
    const tw = Math.max(0, Math.sin(t * 2.3) - 0.55) / 0.45;
    sparkle(ctx, -R * 0.5, -R * 0.66, size * 0.24 * tw, tw);
    ctx.restore();
  }

  // Sa lueur (à mettre en « lighter ») : un halo doré et de longs rayons qui tournent doucement.
  function starGlow(ctx, x, y, size, t, strength) {
    if (strength <= 0.02) return;
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 1.4);
    g.addColorStop(0, `rgba(255, 220, 110, ${0.55 * strength * (0.85 + Math.sin(t * 3) * 0.15)})`);
    g.addColorStop(1, "rgba(255, 200, 60, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-size * 1.4, -size * 1.4, size * 2.8, size * 2.8);
    ctx.rotate(t * 0.15);
    ctx.strokeStyle = `rgba(255, 232, 150, ${0.15 * strength})`;
    ctx.lineWidth = Math.max(0.6, size * 0.035);
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * TAU) / 8;
      const len = size * (i % 2 ? 0.85 : 1.25);
      ctx.moveTo(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.5);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Les paquets ----------

  const PAPERS = {
    red: { box: [198, 24, 46], ribbon: [242, 194, 80], pattern: "dots" },
    green: { box: [26, 110, 70], ribbon: [238, 232, 220], pattern: "stripes" },
    cream: { box: [246, 238, 222], ribbon: [200, 24, 46], pattern: "stars" },
    blue: { box: [40, 78, 152], ribbon: [232, 238, 248], pattern: "flakes" },
    purple: { box: [122, 63, 160], ribbon: [255, 211, 46], pattern: "plain" },
    pink: { box: [255, 79, 168], ribbon: [255, 228, 120], pattern: "dots" },
  };

  // Le motif du papier, dans la face déjà découpée (shade : la face à l'ombre).
  function paper(g, p, x, y, w, h, shade) {
    if (p.pattern === "plain") return;
    const tone = p.pattern === "stars" ? [214, 160, 40] : mix(p.box, WHITE, 0.72);
    g.fillStyle = rgb(mix(tone, NIGHT, shade), 0.9);
    g.strokeStyle = g.fillStyle;
    if (p.pattern === "dots") {
      g.beginPath();
      for (let row = 0, yy = y; yy < y + h; row += 1, yy += 3.1) {
        for (let xx = x + (row % 2) * 1.55; xx < x + w; xx += 3.1) {
          g.moveTo(xx + 0.65, yy);
          g.arc(xx, yy, 0.65, 0, TAU);
        }
      }
      g.fill();
    } else if (p.pattern === "stripes") {
      g.lineWidth = 1.1;
      g.beginPath();
      for (let k = -h; k < w + h; k += 3.4) {
        g.moveTo(x + k, y);
        g.lineTo(x + k - h, y + h);
      }
      g.stroke();
    } else if (p.pattern === "stars") {
      g.beginPath();
      for (let row = 0, yy = y; yy < y + h; row += 1, yy += 4.4) {
        for (let xx = x + (row % 2) * 2.2; xx < x + w; xx += 4.4) {
          for (let i = 0; i < 10; i += 1) {
            const rr = i % 2 ? 0.4 : 1;
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            if (i) g.lineTo(xx + Math.cos(a) * rr, yy + Math.sin(a) * rr);
            else g.moveTo(xx + Math.cos(a) * rr, yy + Math.sin(a) * rr);
          }
          g.closePath();
        }
      }
      g.fill();
    } else if (p.pattern === "flakes") {
      g.lineWidth = 0.35;
      g.beginPath();
      for (let row = 0, yy = y; yy < y + h; row += 1, yy += 4.2) {
        for (let xx = x + (row % 2) * 2.1; xx < x + w; xx += 4.2) {
          for (let i = 0; i < 3; i += 1) {
            const a = (i * Math.PI) / 3;
            g.moveTo(xx - Math.cos(a) * 1, yy - Math.sin(a) * 1);
            g.lineTo(xx + Math.cos(a) * 1, yy + Math.sin(a) * 1);
          }
        }
      }
      g.stroke();
    }
  }

  // Une bande de ruban satiné : le dégradé qui brille au milieu.
  function satin(g, x0, x1, color, shade = 0) {
    const s = g.createLinearGradient(x0, 0, x1, 0);
    s.addColorStop(0, rgb(mix(color, NIGHT, 0.3 + shade)));
    s.addColorStop(0.45, rgb(mix(mix(color, WHITE, 0.5), NIGHT, shade)));
    s.addColorStop(1, rgb(mix(color, NIGHT, 0.34 + shade)));
    return s;
  }

  // Une face de la boîte : sa couleur, son motif, ses ombres, son ruban, son contour.
  function face(g, path, p, shade, box, ribbon) {
    g.save();
    g.fillStyle = rgb(shade < 0 ? mix(p.box, WHITE, -shade) : mix(p.box, NIGHT, shade));
    g.fill(path);
    g.clip(path);
    paper(g, p, box[0], box[1], box[2], box[3], Math.max(0, shade));
    if (ribbon) {
      g.fillStyle = ribbon.fill;
      g.fill(ribbon.path);
    }
    g.restore();
  }

  function paintBox(g, w, h, dx, dy, p) {
    const x0 = -w / 2;
    const x1 = w / 2;
    const rw = Math.max(1.6, w * 0.16);
    // L'ombre au sol.
    g.save();
    g.translate(dx * 0.4, 0.6);
    g.scale(1, 0.18);
    const sh = g.createRadialGradient(0, 0, 1, 0, 0, w * 0.75);
    sh.addColorStop(0, "rgba(10, 6, 24, .35)");
    sh.addColorStop(1, "rgba(10, 6, 24, 0)");
    g.fillStyle = sh;
    g.fillRect(-w, -w, w * 2, w * 2);
    g.restore();
    const front = new Path2D();
    front.rect(x0, -h, w, h);
    const side = new Path2D();
    side.moveTo(x1, 0);
    side.lineTo(x1 + dx, dy);
    side.lineTo(x1 + dx, dy - h);
    side.lineTo(x1, -h);
    side.closePath();
    const band = new Path2D();
    band.rect(-rw / 2, -h, rw, h);
    face(g, front, p, 0, [x0, -h, w, h], { path: band, fill: satin(g, -rw / 2, rw / 2, p.ribbon) });
    const s0 = 0.5 - (rw * 0.32) / dx;
    const s1 = 0.5 + (rw * 0.32) / dx;
    const sideBand = new Path2D();
    sideBand.moveTo(x1 + dx * s0, dy * s0);
    sideBand.lineTo(x1 + dx * s1, dy * s1);
    sideBand.lineTo(x1 + dx * s1, dy * s1 - h);
    sideBand.lineTo(x1 + dx * s0, dy * s0 - h);
    sideBand.closePath();
    face(g, side, p, 0.34, [x1, dy - h, dx, h - dy], { path: sideBand, fill: rgb(mix(p.ribbon, NIGHT, 0.35)) });
    // Un peu d'ombre en bas de la face avant, la lumière sur l'arête de gauche.
    g.save();
    g.clip(front);
    const ao = g.createLinearGradient(0, -h, 0, 0);
    ao.addColorStop(0, "rgba(255, 255, 255, .1)");
    ao.addColorStop(0.6, "rgba(0, 0, 0, 0)");
    ao.addColorStop(1, "rgba(10, 6, 24, .25)");
    g.fillStyle = ao;
    g.fillRect(x0, -h, w, h);
    g.restore();
    g.lineWidth = 0.9;
    g.strokeStyle = INK;
    g.stroke(front);
    g.stroke(side);
  }

  // Un nœud de ruban satiné, deux boucles et deux pans, centré sur (cx, cy).
  function bow(g, cx, cy, bw, bh, color, droop = 1) {
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.quadraticCurveTo(cx + side * bw * 0.5, cy + bh * 0.5 * droop, cx + side * bw * 0.85, cy + bh * 1.15 * droop);
      g.lineWidth = bw * 0.5 + 1.1;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = bw * 0.5;
      g.strokeStyle = rgb(mix(color, NIGHT, 0.2));
      g.stroke();
    }
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.bezierCurveTo(cx + side * bw * 0.2, cy - bh * 1.5, cx + side * bw * 1.3, cy - bh * 1.2, cx + side * bw * 1.05, cy - bh * 0.2);
      g.bezierCurveTo(cx + side * bw * 0.95, cy + bh * 0.3, cx + side * bw * 0.4, cy + bh * 0.2, cx, cy);
      const lg = g.createRadialGradient(cx + side * bw * 0.4, cy - bh * 0.85, 0.2, cx + side * bw * 0.6, cy - bh * 0.4, bw * 1.1);
      lg.addColorStop(0, rgb(mix(color, WHITE, 0.55)));
      lg.addColorStop(0.5, rgb(color));
      lg.addColorStop(1, rgb(mix(color, NIGHT, 0.4)));
      g.fillStyle = lg;
      g.fill();
      g.lineWidth = 0.75;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.ellipse(cx + side * bw * 0.58, cy - bh * 0.55, bw * 0.2, bh * 0.26, side * 0.5, 0, TAU);
      g.fillStyle = rgb(mix(color, NIGHT, 0.6), 0.75);
      g.fill();
    }
    g.beginPath();
    g.ellipse(cx, cy - bh * 0.1, bw * 0.3, bh * 0.38, 0, 0, TAU);
    g.fillStyle = rgb(mix(color, NIGHT, 0.12));
    g.fill();
    g.lineWidth = 0.75;
    g.strokeStyle = INK;
    g.stroke();
  }

  function paintLid(g, w, h, dx, dy, lh, p) {
    const o = 0.9;
    const x0 = -w / 2 - o;
    const x1 = w / 2 + o;
    const yb = -h + 0.6;
    const yt = -h - lh + 0.6;
    const rw = Math.max(1.6, w * 0.16);
    const front = new Path2D();
    front.rect(x0, yt, x1 - x0, yb - yt);
    const side = new Path2D();
    side.moveTo(x1, yb);
    side.lineTo(x1 + dx, yb + dy);
    side.lineTo(x1 + dx, yt + dy);
    side.lineTo(x1, yt);
    side.closePath();
    const top = new Path2D();
    top.moveTo(x0, yt);
    top.lineTo(x1, yt);
    top.lineTo(x1 + dx, yt + dy);
    top.lineTo(x0 + dx, yt + dy);
    top.closePath();
    const band = new Path2D();
    band.rect(-rw / 2, yt, rw, yb - yt);
    face(g, front, p, 0.06, [x0, yt, x1 - x0, yb - yt], { path: band, fill: satin(g, -rw / 2, rw / 2, p.ribbon) });
    const s0 = 0.5 - (rw * 0.32) / dx;
    const s1 = 0.5 + (rw * 0.32) / dx;
    const sideBand = new Path2D();
    sideBand.moveTo(x1 + dx * s0, yb + dy * s0);
    sideBand.lineTo(x1 + dx * s1, yb + dy * s1);
    sideBand.lineTo(x1 + dx * s1, yt + dy * s1);
    sideBand.lineTo(x1 + dx * s0, yt + dy * s0);
    sideBand.closePath();
    face(g, side, p, 0.38, [x1, yt + dy, dx, yb - yt - dy], { path: sideBand, fill: rgb(mix(p.ribbon, NIGHT, 0.38)) });
    // Le dessus, plus clair, et le ruban qui s'y croise.
    const cross = new Path2D();
    cross.moveTo(-rw / 2, yt);
    cross.lineTo(rw / 2, yt);
    cross.lineTo(rw / 2 + dx, yt + dy);
    cross.lineTo(-rw / 2 + dx, yt + dy);
    cross.closePath();
    const q = 0.17;
    cross.moveTo(x0 + dx * (0.5 - q), yt + dy * (0.5 - q));
    cross.lineTo(x1 + dx * (0.5 - q), yt + dy * (0.5 - q));
    cross.lineTo(x1 + dx * (0.5 + q), yt + dy * (0.5 + q));
    cross.lineTo(x0 + dx * (0.5 + q), yt + dy * (0.5 + q));
    cross.closePath();
    face(g, top, p, -0.14, [x0, yt + dy, x1 - x0 + dx, -dy], { path: cross, fill: rgb(mix(p.ribbon, WHITE, 0.15)) });
    g.lineWidth = 0.9;
    g.strokeStyle = INK;
    g.stroke(front);
    g.stroke(side);
    g.stroke(top);
    const bw = clamp(w * 0.2, 2.4, 7);
    bow(g, dx / 2, yt + dy / 2, bw, bw * 0.8, p.ribbon);
  }

  // Un paquet posé sur (x, y), w de large, h de haut, vu un peu de trois quarts ; lid : le couvercle qui se soulève.
  function present(ctx, x, y, w, h, kind, lid = 0) {
    const p = PAPERS[kind] || PAPERS.red;
    const dx = w * 0.3;
    const dy = -w * 0.17;
    const lh = Math.max(2.4, h * 0.24);
    const bw = clamp(w * 0.2, 2.4, 7);
    const key = `${kind}:${w}:${h}`;
    const body = baked(`box:${key}`, [-w, -h + dy - 2, w * 2 + dx, h - dy + 4], 4, (g) => paintBox(g, w, h, dx, dy, p));
    const top = -h - lh + dy - bw * 1.6 - 3;
    const cover = baked(`lid:${key}`, [-w / 2 - 3, top, w + dx + 6, -h + 3 - top], 4, (g) => paintLid(g, w, h, dx, dy, lh, p));
    put(ctx, body, x, y);
    put(ctx, cover, x, y - lid);
  }

  // ---------- Le Kafsapin ----------
  // Sur 100 unités de haut, le pied en (0, 0) : [bas, pointe, demi-largeur] de chaque étage, du bas vers le haut.
  const TIERS = [[-19, -48, 44], [-30, -58, 37], [-41, -68, 30], [-52, -77, 23], [-63, -86, 16], [-73, -96, 9]];

  // Le contour d'un étage : la pointe, le flanc droit en touffes, le bas en touffes qui retombent, le flanc
  // gauche. [x, y, pointe ?]
  function tierOutline(i) {
    const [b, top, hw] = TIERS[i];
    const n = Math.max(2, Math.round((b - top) / 7));
    const flank = (side, seed) => {
      const out = [];
      for (let j = 1; j <= n; j += 1) {
        const k0 = (j - 0.55) / n;
        const k1 = j / n;
        const jit = rnd(seed + j) * 1.4;
        out.push([side * hw * k0 * 0.88, top + (b - top) * k0 - 0.6, 0]);
        out.push([side * (hw * k1 + 1.8 + jit), top + (b - top) * k1 + 1.6 + jit, 1]);
      }
      return out;
    };
    const right = flank(1, i * 31);
    const left = flank(-1, i * 31 + 17).reverse();
    const bottom = [];
    const m = Math.max(3, Math.round((hw * 2) / 7));
    for (let j = 0; j < m; j += 1) {
      bottom.push([hw - (2 * hw * (j + 0.5)) / m, b - 2.2 - rnd(i * 7 + j) * 1.6, 0]);
      if (j < m - 1) {
        const xt = hw - (2 * hw * (j + 1)) / m;
        bottom.push([xt, b + 2.4 + 2.6 * (xt / hw) ** 2 + rnd(i * 11 + j) * 1.4, 1]);
      }
    }
    return [[0, top - 1.2, 1], ...right, ...bottom, ...left];
  }

  // Un contour en touffes : chaque bout de branche est une courbe arrondie qui part d'un creux, va presque jusqu'à
  // la pointe et revient au creux suivant (la liste alterne pointe, creux, pointe… en commençant par le sommet).
  function tuftPath(points, hw, b) {
    const p = new Path2D();
    const n = points.length;
    p.moveTo(points[1][0], points[1][1]);
    for (let i = 1; i < n; i += 2) {
      const tip = points[(i + 1) % n];
      const next = points[(i + 2) % n];
      const prev = points[i];
      const mx = (prev[0] + next[0]) / 2;
      const my = (prev[1] + next[1]) / 2;
      // Pas de longue queue aux coins : la touffe ne dépasse pas l'étage de plus de 3.
      const cx = clamp(tip[0] + (tip[0] - mx) * 0.85, -hw - 3, hw + 3);
      const cy = Math.min(tip[1] + (tip[1] - my) * 0.85, b + 7);
      p.quadraticCurveTo(cx, cy, next[0], next[1]);
    }
    p.closePath();
    return p;
  }

  // Un paquet de neige posé sur une branche.
  function clump(g, x, y, r) {
    const shape = () => {
      g.beginPath();
      g.moveTo(x - r, y + r * 0.25);
      g.bezierCurveTo(x - r, y - r * 0.7, x - r * 0.2, y - r * 0.8, x, y - r * 0.5);
      g.bezierCurveTo(x + r * 0.3, y - r * 0.9, x + r, y - r * 0.6, x + r, y + r * 0.25);
      g.quadraticCurveTo(x, y + r * 0.6, x - r, y + r * 0.25);
      g.closePath();
    };
    shape();
    g.fillStyle = "#c9d7ef";
    g.fill();
    g.lineWidth = 0.6;
    g.strokeStyle = "rgba(60, 80, 140, .6)";
    g.stroke();
    g.save();
    g.translate(x, y - r * 0.12);
    g.scale(0.86, 0.8);
    g.translate(-x, -y);
    shape();
    g.fillStyle = "#f8fbff";
    g.fill();
    g.restore();
  }

  function paintTier(g, i, snowy) {
    const [b, top, hw] = TIERS[i];
    const points = tierOutline(i);
    const path = tuftPath(points, hw, b);
    const box = [-hw - 6, top - 2, hw * 2 + 12, b - top + 12];
    g.save();
    g.fillStyle = "#2a7a43";
    g.fill(path);
    g.clip(path);
    // L'ombre de l'étage du dessus, la lumière qui vient de la gauche, l'ombre à droite.
    let grad = g.createLinearGradient(0, top, 0, b + 5);
    grad.addColorStop(0, "rgba(5, 34, 22, .82)");
    grad.addColorStop(0.5, "rgba(5, 34, 22, .2)");
    grad.addColorStop(1, "rgba(5, 34, 22, 0)");
    g.fillStyle = grad;
    g.fillRect(...box);
    grad = g.createRadialGradient(-hw * 0.5, b - 2, 1, -hw * 0.5, b - 2, hw * 0.95);
    grad.addColorStop(0, "rgba(160, 232, 130, .5)");
    grad.addColorStop(1, "rgba(160, 232, 130, 0)");
    g.fillStyle = grad;
    g.fillRect(...box);
    grad = g.createLinearGradient(-hw, 0, hw, 0);
    grad.addColorStop(0.55, "rgba(3, 26, 16, 0)");
    grad.addColorStop(1, "rgba(3, 26, 16, .5)");
    g.fillStyle = grad;
    g.fillRect(...box);
    // Les rameaux et leurs aiguilles, clairs à la lumière, sombres dans l'ombre.
    const light = new Path2D();
    const dark = new Path2D();
    const count = Math.round(hw * 2.6 + 12);
    for (let k = 0; k < count; k += 1) {
      const v = Math.sqrt(rnd(i * 53 + k * 3.1));
      const py = lerp(top + 3, b + 3, v);
      const half = (hw * (py - top)) / (b - top);
      const px = (rnd(i * 97 + k * 1.7) * 2 - 1) * half;
      const side = px < 0 ? -1 : 1;
      const lit = px < hw * 0.15 && v > 0.45 && rnd(k + i * 5) > 0.25;
      const out = lit ? light : dark;
      const len = 3 + rnd(k * 5 + i) * 2.6;
      const ex = px + side * len * 0.8;
      const ey = py + len * 0.55;
      out.moveTo(px, py);
      out.lineTo(ex, ey);
      for (let s = 0.3; s < 1; s += 0.28) {
        const sx = lerp(px, ex, s);
        const sy = lerp(py, ey, s);
        out.moveTo(sx, sy);
        out.lineTo(sx + side * 1.3, sy + 1.9);
        out.moveTo(sx, sy);
        out.lineTo(sx - side * 0.5, sy + 2.1);
      }
    }
    g.lineWidth = 0.55;
    g.strokeStyle = "rgba(10, 48, 28, .75)";
    g.stroke(dark);
    g.strokeStyle = "rgba(134, 216, 122, .8)";
    g.stroke(light);
    g.restore();
    g.lineWidth = 1.4;
    g.strokeStyle = INK;
    g.stroke(path);
    if (!snowy) return;
    for (const [x, y, tip] of points) {
      if (!tip || y < b - 12) continue;
      clump(g, x * 0.93, y - 2.6, 3.4 - (Math.abs(x) / hw) * 0.9);
    }
    if (i === TIERS.length - 1) clump(g, 0, top + 2.6, 3);
  }

  // La guirlande d'ampoules et la perlée dorée, en spirale : un feston par étage.
  const qpoint = (sw, k) => {
    const cx = (sw.x0 + sw.x1) / 2;
    const cy = (sw.y0 + sw.y1) / 2 + sw.sag * 2;
    return [(1 - k) ** 2 * sw.x0 + 2 * (1 - k) * k * cx + k * k * sw.x1, (1 - k) ** 2 * sw.y0 + 2 * (1 - k) * k * cy + k * k * sw.y1];
  };
  const SWAGS = TIERS.slice(0, 5).map(([b, , hw], i) => {
    const s = i % 2 ? 1 : -1;
    return { x0: s * hw * 0.9, y0: b - 5, x1: -s * hw * 0.82, y1: b - 12, sag: 3.5 };
  });
  const BEADS = TIERS.slice(0, 5).map(([b, , hw], i) => {
    const s = i % 2 ? -1 : 1;
    return { x0: s * hw * 0.86, y0: b - 3, x1: -s * hw * 0.78, y1: b - 10, sag: 4.5 };
  });
  let bulbCount = 0;
  const TREE_BULBS = SWAGS.flatMap((sw) => {
    const n = Math.round(Math.abs(sw.x1 - sw.x0) / 11) + 1;
    return Array.from({ length: n }, (_, j) => {
      const [x, y] = qpoint(sw, (j + 0.5) / n);
      const i = bulbCount;
      bulbCount += 1;
      return { x, y: y - 1, color: BULBS[i % BULBS.length], i };
    });
  });
  function swagPath(g, sw) {
    g.beginPath();
    g.moveTo(sw.x0, sw.y0);
    g.quadraticCurveTo((sw.x0 + sw.x1) / 2, (sw.y0 + sw.y1) / 2 + sw.sag * 2, sw.x1, sw.y1);
  }
  function beads(g, sw) {
    swagPath(g, sw);
    g.setLineDash([0.01, 2.1]);
    g.lineWidth = 1.9;
    g.strokeStyle = "#8f5f14";
    g.stroke();
    g.lineWidth = 1.2;
    g.strokeStyle = "#ffd970";
    g.stroke();
    g.lineWidth = 0.45;
    g.strokeStyle = "#fffbe6";
    g.stroke();
    g.setLineDash([]);
  }

  // Le seau en bois cerclé de fer, et le bout de tronc.
  function bucket(g) {
    let grad = g.createLinearGradient(-4.5, 0, 4.5, 0);
    grad.addColorStop(0, "#4a2c16");
    grad.addColorStop(0.4, "#8a5a32");
    grad.addColorStop(1, "#3a2010");
    g.fillStyle = grad;
    g.fillRect(-4.5, -26, 9, 13);
    g.lineWidth = 1.2;
    g.strokeStyle = INK;
    g.strokeRect(-4.5, -26, 9, 13);
    g.beginPath();
    g.moveTo(-12, 0);
    g.lineTo(-15, -15);
    g.lineTo(15, -15);
    g.lineTo(12, 0);
    g.closePath();
    grad = g.createLinearGradient(-15, 0, 15, 0);
    grad.addColorStop(0, "#6e4122");
    grad.addColorStop(0.32, "#c08550");
    grad.addColorStop(0.6, "#9a6236");
    grad.addColorStop(1, "#52301a");
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.clip();
    g.beginPath();
    for (const x of [-10, -5, 0, 5, 10]) {
      g.moveTo(x, -15);
      g.lineTo(x * 0.8, 0);
    }
    g.lineWidth = 0.6;
    g.strokeStyle = "rgba(50, 25, 10, .5)";
    g.stroke();
    for (const hy of [-3.6, -11.6]) {
      grad = g.createLinearGradient(0, hy - 1.1, 0, hy + 1.1);
      grad.addColorStop(0, "#eef2f8");
      grad.addColorStop(0.5, "#a3abbd");
      grad.addColorStop(1, "#5c6375");
      g.fillStyle = grad;
      g.fillRect(-16, hy - 1.1, 32, 2.2);
      g.lineWidth = 0.4;
      g.strokeStyle = "rgba(20, 16, 30, .7)";
      g.strokeRect(-16, hy - 1.1, 32, 2.2);
    }
    g.restore();
    g.lineWidth = 1.4;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(-12, 0);
    g.lineTo(-15, -15);
    g.lineTo(15, -15);
    g.lineTo(12, 0);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.ellipse(0, -15, 15, 2.1, 0, 0, TAU);
    g.fillStyle = "#3b2414";
    g.fill();
    g.lineWidth = 1;
    g.stroke();
  }

  function groundShadow(g, w, alpha = 0.32) {
    g.save();
    g.translate(0, 1);
    g.scale(1, 0.15);
    const sh = g.createRadialGradient(0, 0, 2, 0, 0, w);
    sh.addColorStop(0, `rgba(10, 6, 24, ${alpha})`);
    sh.addColorStop(1, "rgba(10, 6, 24, 0)");
    g.fillStyle = sh;
    g.fillRect(-w, -w, w * 2, w * 2);
    g.restore();
  }

  function paintTree(g, snowy) {
    groundShadow(g, 50);
    bucket(g);
    TIERS.forEach((_, i) => {
      paintTier(g, i, snowy);
      if (i >= SWAGS.length) return;
      beads(g, BEADS[i]);
      swagPath(g, SWAGS[i]);
      g.lineWidth = 0.8;
      g.strokeStyle = "#10261a";
      g.stroke();
    });
  }

  const TREE_BAUBLES = [
    [-31, -24, "red", 4.6], [11, -21, "coin", 4.4], [34, -27, "gold", 4],
    [-21, -35, "keur", 5], [20, -36, "red", 4.4],
    [-14, -48, "gold", 3.8], [13, -47, "ouin", 4.8],
    [-9, -59, "coin", 3.8], [10, -61, "silver", 3.4], [-2, -71, "red", 3.4],
    [26, -46, "cane", 0], [-22, -57, "cane", 0],
  ];
  // Au pied : [x, largeur, hauteur, papier] ; le premier s'ouvre quand on sert le sapin.
  const TREE_PRESENTS = [[-25, 18, 13, "red"], [22, 17, 15, "green"], [-3, 12, 9, "cream"]];
  const STAR_Y = -101;

  // Le Kafsapin, dans son repère (100 de haut, le pied en 0, 0).
  function tree(ctx, t, { snowy = false, indoor = false, shake = REST, seed = 0 } = {}) {
    put(ctx, baked(`tree:${snowy}`, [-54, -106, 108, 116], 4, (g) => paintTree(g, snowy)));
    for (const b of TREE_BULBS) bulb(ctx, b.x, b.y, b.color, glowOf(b.i, t), 0.72);
    TREE_BAUBLES.forEach(([x, y, kind, r], i) => bauble(ctx, x, y, r, kind, t, seed + i));
    star(ctx, 0, STAR_Y, 23, t, shake.spin);
    for (const i of [1, 0, 2]) {
      const [x, w, h, kind] = TREE_PRESENTS[i];
      present(ctx, x, 0, w, h, kind, i === 0 ? shake.lid : 0);
    }
    if (indoor) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      treeGlow(ctx, TREE_BULBS, t, 0.75);
      starGlow(ctx, 0, STAR_Y, 23, t, 0.6);
      ctx.restore();
    }
  }

  // La lumière du sapin : le halo des ampoules, une lueur chaude sur les branches et au sol.
  function treeGlow(ctx, bulbs, t, strength) {
    for (const b of bulbs) halo(ctx, b.x, b.y + 4.5, b.color, glowOf(b.i, t) * strength, 13);
    const g = ctx.createRadialGradient(0, -50, 4, 0, -50, 58);
    g.addColorStop(0, `rgba(255, 196, 120, ${0.1 * strength})`);
    g.addColorStop(1, "rgba(255, 196, 120, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-58, -108, 116, 116);
    ctx.save();
    ctx.translate(0, 1);
    ctx.scale(1, 0.18);
    const pool = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
    pool.addColorStop(0, `rgba(255, 190, 120, ${0.2 * strength})`);
    pool.addColorStop(1, "rgba(255, 190, 120, 0)");
    ctx.fillStyle = pool;
    ctx.fillRect(-62, -62, 124, 124);
    ctx.restore();
  }

  // Le soir dehors, par-dessus le voile : les ampoules, l'étoile et leur lumière.
  function treeLights(ctx, t, night, spin = 0) {
    ctx.save();
    ctx.globalAlpha = night;
    for (const b of TREE_BULBS) {
      const glow = glowOf(b.i, t);
      if (glow > 0.2) bulb(ctx, b.x, b.y, b.color, glow, 0.72);
    }
    star(ctx, 0, STAR_Y, 23, t, spin);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    treeGlow(ctx, TREE_BULBS, t, night);
    starGlow(ctx, 0, STAR_Y, 23, t, night);
    ctx.restore();
  }

  // ---------- Le sapin du désert ----------
  // Un grand saguaro, même repère que le sapin : le tronc qui s'évase au pied, deux bras qui sortent à des hauteurs
  // différentes et remontent en coude arrondi, des sommets en dôme. Tout en courbes (un seul contour).
  function cactusPath() {
    const p = new Path2D();
    p.moveTo(-14.2, 0);
    p.bezierCurveTo(-13.6, -12, -12.7, -24, -12.4, -34);
    // Le bras gauche : le dessous du coude, le flanc, le dôme, l'intérieur, et le retour au tronc.
    p.bezierCurveTo(-17, -34.6, -39.6, -33.4, -39.6, -48.5);
    p.bezierCurveTo(-39.7, -58, -40, -63, -39.5, -67.5);
    p.bezierCurveTo(-39.4, -77.2, -24.6, -77.2, -24.5, -67.5);
    p.bezierCurveTo(-24.7, -60, -25, -53, -24.7, -49);
    p.bezierCurveTo(-24.5, -45.4, -20, -45, -12.2, -45.2);
    // Le haut du tronc et son dôme.
    p.bezierCurveTo(-12, -60, -12.2, -78, -11.7, -86);
    p.bezierCurveTo(-11.2, -99.5, 11.2, -99.5, 11.7, -86);
    p.bezierCurveTo(12, -75, 12.2, -66, 12.3, -60.4);
    // Le bras droit, plus haut et plus court.
    p.bezierCurveTo(17, -60.6, 20.7, -61.2, 20.9, -65.5);
    p.bezierCurveTo(21.1, -70, 21, -75, 21, -78.5);
    p.bezierCurveTo(21.1, -87.6, 35.1, -87.6, 35, -78.5);
    p.bezierCurveTo(35, -71, 35.5, -62, 34.8, -58);
    p.bezierCurveTo(34, -49.4, 24, -49.6, 12.6, -50);
    p.bezierCurveTo(12.8, -36, 13.4, -14, 14.2, 0);
    p.closePath();
    return p;
  }
  // Des points le long d'une courbe de Bézier (quadratique : 3 points, cubique : 4).
  function along(pts, n) {
    const out = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n, u = 1 - t;
      const w = pts.length === 3 ? [u * u, 2 * u * t, t * t] : [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([w.reduce((sum, k, j) => sum + k * pts[j][0], 0), w.reduce((sum, k, j) => sum + k * pts[j][1], 0)]);
    }
    return out;
  }
  // Les côtes : sur le tronc, elles se resserrent vers le dôme ; sur les bras, elles suivent le coude.
  const CACTUS_RIBS = [
    ...[-0.72, -0.36, 0, 0.36, 0.72].map((k) => along([[k * 13.8, 0], [k * 13, -40], [k * 12.4, -84], [k * 3.2, -98]], 40)),
    ...[-0.5, 0, 0.5].flatMap((k) => [
      [...along([[-12, -39.6 + k * 5.4], [-32 - k * 7, -39.6 + k * 5.4], [-32 - k * 7, -56]], 16), ...along([[-32 - k * 7, -56], [-32 - k * 7, -70], [-32 - k * 2.6, -76.4]], 10)],
      [...along([[12, -55.2 + k * 5], [28 + k * 7, -55.2 + k * 5], [28 + k * 7, -68]], 14), ...along([[28 + k * 7, -68], [28 + k * 7, -80], [28 + k * 2.6, -86.6]], 8)],
    ]),
  ];
  // La guirlande drapée : des brins qui tombent en arc d'un bord à l'autre (le fil passe derrière entre deux).
  const CACTUS_STRANDS = [
    [[-13.6, -11], [0, -11], [13.4, -22]],
    [[-12.4, -27], [0, -27.5], [12.8, -40.5]],
    [[-12.1, -50], [0, -50.5], [12.3, -64]],
    [[-11.9, -70], [0, -70.5], [11.8, -83]],
    [[-39.6, -54], [-32, -52.5], [-24.7, -60]],
    [[21, -66], [28, -64], [35, -72]],
  ];
  const CACTUS_BULBS = CACTUS_STRANDS.flatMap((strand, s) => (s < 4 ? [0.27, 0.73] : [0.5]).map((q) => {
    const [[x0, y0], [cx, cy], [x1, y1]] = strand, u = 1 - q;
    const x = u * u * x0 + 2 * u * q * cx + q * q * x1, y = u * u * y0 + 2 * u * q * cy + q * q * y1;
    // L'ampoule pend, un peu penchée dans le sens du fil.
    const dx = 2 * u * (cx - x0) + 2 * q * (x1 - cx), dy = 2 * u * (cy - y0) + 2 * q * (y1 - cy);
    return { x, y: y + 1.5, tilt: Math.atan2(dy, dx) * 0.35 };
  })).map((b, i) => ({ ...b, color: BULBS[i % BULBS.length], i }));
  const CACTUS_BAUBLES = [[-27, -28.6, "keur", 5.2], [20.5, -44.4, "coin", 5], [-1, -40.8, "ouin", 5.2], [-36.4, -33.4, "red", 3.6], [32, -46, "gold", 3.6]];

  function paintCactus(g) {
    const path = cactusPath();
    const k = g.getTransform().a;
    let grad = g.createLinearGradient(0, -100, 0, 0);
    grad.addColorStop(0, "#5cbf5f");
    grad.addColorStop(1, "#3e9a4a");
    g.fillStyle = grad;
    g.fill(path);
    g.save();
    g.clip(path);
    // Le volume, par ombres internes : ce qui est dehors, décalé et flouté, retombe sur les bords. L'ombre à droite
    // et sous les coudes, la lumière sur les flancs gauches et sur les dômes.
    const outside = new Path2D();
    outside.rect(-80, -140, 160, 180);
    outside.addPath(path);
    const inner = (color, dx, dy, blur) => {
      g.save();
      g.shadowColor = color;
      g.shadowOffsetX = dx * k;
      g.shadowOffsetY = dy * k;
      g.shadowBlur = blur * k;
      g.fillStyle = "#000";
      g.fill(outside, "evenodd");
      g.restore();
    };
    inner("rgba(6, 46, 22, .62)", -5.5, 0, 5);
    inner("rgba(6, 46, 22, .45)", 0, -3.5, 3);
    inner("rgba(214, 255, 190, .55)", 3.4, 0, 3.5);
    inner("rgba(240, 255, 220, .5)", 0, 2.6, 2.5);
    // Les côtes : un creux sombre, un fil de lumière à gauche.
    const ribs = (dx, color, width) => {
      g.beginPath();
      for (const rib of CACTUS_RIBS) rib.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y)));
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    };
    ribs(0, "rgba(14, 66, 30, .55)", 0.85);
    ribs(-1, "rgba(214, 255, 196, .3)", 0.55);
    // Les aréoles sur les côtes, en quinconce, chacune son petit bouquet d'épines.
    const tufts = new Path2D();
    const spines = new Path2D();
    CACTUS_RIBS.forEach((rib, r) => {
      for (let i = 3 + (r % 2) * 2; i < rib.length - 2; i += 5) {
        const [x, y] = rib[i];
        tufts.moveTo(x + 0.6, y);
        tufts.arc(x, y, 0.6, 0, TAU);
        for (let j = 0; j < 3; j += 1) {
          const a = -Math.PI / 2 + (j - 1) * 0.85 + (rnd(r * 31 + i) - 0.5) * 0.4;
          spines.moveTo(x, y);
          spines.lineTo(x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4);
        }
      }
    });
    g.fillStyle = "rgba(240, 230, 200, .85)";
    g.fill(tufts);
    g.lineWidth = 0.28;
    g.strokeStyle = "rgba(255, 250, 228, .7)";
    g.stroke(spines);
    g.restore();
    g.lineWidth = 1.6;
    g.strokeStyle = INK;
    g.stroke(path);
    cactusHat(g, 28, -84.6);
    // Le pied dans un petit tas de sable, des cailloux.
    g.beginPath();
    g.moveTo(-21, 0.6);
    g.bezierCurveTo(-16, -4.6, 16, -4.6, 21, 0.6);
    g.closePath();
    grad = g.createLinearGradient(0, -4, 0, 1);
    grad.addColorStop(0, "#f4d79c");
    grad.addColorStop(1, "#c8984f");
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 1.1;
    g.strokeStyle = INK;
    g.stroke();
    for (const [x, y, r] of [[-16, -0.6, 1.5], [15.5, -0.4, 1.2], [-9, -1.4, 0.9]]) {
      g.beginPath();
      g.ellipse(x, y, r * 1.3, r, 0, 0, TAU);
      g.fillStyle = "#b9a58a";
      g.fill();
      g.lineWidth = 0.6;
      g.stroke();
    }
    // Le fil de la guirlande : chaque brin passe devant, en arc.
    g.beginPath();
    for (const [[x0, y0], [cx, cy], [x1, y1]] of CACTUS_STRANDS) {
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx, cy, x1, y1);
    }
    g.lineWidth = 1.5;
    g.strokeStyle = "#0c1f14";
    g.stroke();
    g.lineWidth = 0.5;
    g.strokeStyle = "rgba(120, 170, 120, .5)";
    g.stroke();
  }
  // Un petit bonnet de Père Noël sur le bras droit, la pointe qui retombe, le pompon.
  function cactusHat(g, x, y) {
    g.save();
    g.translate(x, y);
    g.rotate(0.12);
    g.beginPath();
    g.moveTo(-7.4, 0.5);
    g.bezierCurveTo(-6.8, -9, 1, -13.5, 8, -10.5);
    g.bezierCurveTo(11.5, -9.2, 13.4, -6.4, 13.6, -3.4);
    g.bezierCurveTo(11.4, -5.4, 9, -6.6, 6.2, -6.2);
    g.bezierCurveTo(7.4, -4, 7.6, -1.6, 7.4, 0.5);
    g.closePath();
    const red = g.createLinearGradient(-7, -12, 8, 1);
    red.addColorStop(0, "#f0545a");
    red.addColorStop(0.6, "#c8262e");
    red.addColorStop(1, "#8e1820");
    g.fillStyle = red;
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(-3.6, -6);
    g.quadraticCurveTo(1.6, -10.4, 7.4, -9.4);
    g.lineWidth = 0.8;
    g.strokeStyle = "rgba(255, 210, 210, .45)";
    g.stroke();
    // Le revers en fourrure, festonné.
    g.beginPath();
    g.moveTo(-8.6, -1.6);
    for (let i = 1; i <= 6; i += 1) {
      const px = -8.6 + i * 2.95;
      g.quadraticCurveTo(px - 1.5, -3.6, px, -1.8 + (i % 2) * 0.3);
    }
    g.quadraticCurveTo(10.4, 1, 8.8, 2.8);
    g.quadraticCurveTo(0, 4.6, -8.8, 2.8);
    g.quadraticCurveTo(-10.4, 0.8, -8.6, -1.6);
    g.closePath();
    const fur = g.createLinearGradient(0, -3, 0, 3.6);
    fur.addColorStop(0, "#ffffff");
    fur.addColorStop(1, "#d9d4cf");
    g.fillStyle = fur;
    g.fill();
    g.lineWidth = 1.1;
    g.stroke();
    // Le pompon.
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      g.moveTo(13.6 + Math.cos(a) * 1.6 + 1.5, -2.8 + Math.sin(a) * 1.5);
      g.arc(13.6 + Math.cos(a) * 1.6, -2.8 + Math.sin(a) * 1.5, 1.5, 0, TAU);
    }
    g.fillStyle = "#f7f4ef";
    g.fill();
    g.beginPath();
    g.arc(13.6, -2.8, 2.6, 0, TAU);
    g.fill();
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = "rgba(0, 0, 0, .1)";
    g.beginPath();
    g.arc(14.3, -2, 1.3, 0, TAU);
    g.fill();
    g.restore();
  }

  function cactus(ctx, t, { shake = REST, seed = 0, indoor = false, again = false } = {}) {
    if (!again) put(ctx, baked("cactus:shadow", [-52, -8, 104, 16], 3, (g) => groundShadow(g, 46)));
    put(ctx, baked("cactus", [-50, -102, 104, 108], 4, paintCactus));
    for (const b of CACTUS_BULBS) bulb(ctx, b.x, b.y, b.color, glowOf(b.i, t), 1, b.tilt);
    CACTUS_BAUBLES.forEach(([x, y, kind, r], i) => bauble(ctx, x, y, r, kind, t, seed + i));
    star(ctx, 0, STAR_Y, 22, t, shake.spin);
    for (const i of [1, 0, 2]) {
      const [x, w, h, kind] = TREE_PRESENTS[i];
      present(ctx, x, 0, w, h, kind, i === 0 ? shake.lid : 0);
    }
    if (indoor) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const b of CACTUS_BULBS) halo(ctx, b.x, b.y + 4.5, b.color, glowOf(b.i, t) * 0.8, 12);
      ctx.restore();
    }
  }
  function cactusLights(ctx, t, night, spin = 0) {
    ctx.save();
    ctx.globalAlpha = night;
    for (const b of CACTUS_BULBS) {
      const glow = glowOf(b.i, t);
      if (glow > 0.2) bulb(ctx, b.x, b.y, b.color, glow, 1, b.tilt);
    }
    star(ctx, 0, STAR_Y, 22, t, spin);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    treeGlow(ctx, CACTUS_BULBS, t, night);
    starGlow(ctx, 0, STAR_Y, 22, t, night);
    ctx.restore();
  }

  // ---------- La pile de cadeaux (au pied du palmier de l'Oasis) ----------
  function pile(ctx, lid = 0) {
    put(ctx, baked("pile:shadow", [-50, -8, 100, 16], 3, (g) => groundShadow(g, 46, 0.3)));
    present(ctx, 14, 0, 20, 24, "purple");
    present(ctx, 33, 0, 12, 10, "blue");
    present(ctx, -15, 0, 24, 19, "pink", lid);
    present(ctx, -19, -23.5 - lid, 13, 10, "cream");
    present(ctx, 2, 0, 11, 8, "green");
  }

  // ---------- Le petit sapin triste (les Oubliettes) ----------
  function sadTree(ctx, t, lid = 0) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    put(ctx, baked("sad:shadow", [-26, -6, 52, 12], 3, (g) => groundShadow(g, 22, 0.35)));
    // Les aiguilles tombées par terre.
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const x = (rnd(i * 3.3) * 2 - 1) * 20;
      const a = rnd(i * 7.1) * Math.PI;
      ctx.moveTo(x, 0.5);
      ctx.lineTo(x + Math.cos(a) * 2.6, 0.5 - Math.abs(Math.sin(a)) * 1.2);
    }
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "#6f7a3a";
    ctx.stroke();
    // Le tronc, maigre et tordu.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-2, -45, 3, -82);
    ctx.quadraticCurveTo(9, -92, 16, -88);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#6e4426";
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(200, 150, 100, .45)";
    ctx.beginPath();
    ctx.moveTo(-1, -4);
    ctx.quadraticCurveTo(-2.6, -45, 2, -80);
    ctx.stroke();
    for (const [y, span] of [[-18, 26], [-36, 22], [-54, 17], [-70, 12]]) {
      for (const side of [-1, 1]) {
        const droop = 9 + Math.sin(t * 0.8 + y) * 0.6;
        ctx.beginPath();
        ctx.moveTo(side * 1.5, y);
        ctx.quadraticCurveTo(side * span * 0.6, y - 3, side * span, y + droop);
        ctx.lineWidth = 5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#3f8f49";
        ctx.stroke();
        // Les aiguilles qui restent, des deux côtés du rameau.
        ctx.beginPath();
        for (let k = 0.22; k < 1; k += 0.13) {
          const nx = side * span * k;
          const ny = y + droop * k * k - 1.5;
          ctx.moveTo(nx, ny);
          ctx.lineTo(nx + side * 1.8, ny + 4);
          if (rnd(k * 9 + y) > 0.4) {
            ctx.moveTo(nx, ny);
            ctx.lineTo(nx - side * 0.6, ny + 4.2);
          }
        }
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "#245e2e";
        ctx.stroke();
      }
    }
    // L'unique boule, au bout de la pointe qui plie sous son poids.
    bauble(ctx, 16, -80, 5, "red", t * 0.3, 0);
    present(ctx, -14, 0, 12, 9, "purple", lid);
    ctx.restore();
  }

  // ---------- La couronne de sapin ----------
  function holly(g, x, y, s, a) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(s, s);
    g.beginPath();
    g.moveTo(-5, 0);
    for (let i = 1; i <= 4; i += 1) g.quadraticCurveTo(-5 + i * 2.5 - 1.25, -0.4, -5 + i * 2.5, i % 2 ? -2.4 : -1.9);
    g.quadraticCurveTo(5.6, 0, 5, 0);
    for (let i = 3; i >= 0; i -= 1) g.quadraticCurveTo(-5 + i * 2.5 + 1.25, 0.4, -5 + i * 2.5, i % 2 ? 2.4 : 1.9);
    g.closePath();
    const lg = g.createLinearGradient(0, -2.4, 0, 2.4);
    lg.addColorStop(0, "#3ca552");
    lg.addColorStop(1, "#15502a");
    g.fillStyle = lg;
    g.fill();
    g.lineWidth = 0.5;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(-4.4, 0);
    g.lineTo(4.4, 0);
    g.lineWidth = 0.35;
    g.strokeStyle = "rgba(200, 255, 190, .55)";
    g.stroke();
    g.restore();
  }
  function berries(g, x, y, r) {
    for (const [dx, dy] of [[0, 0], [r * 1.7, r * 0.4], [r * 0.8, r * 1.5]]) {
      g.beginPath();
      g.arc(x + dx, y + dy, r, 0, TAU);
      const bg = g.createRadialGradient(x + dx - r * 0.35, y + dy - r * 0.4, r * 0.1, x + dx, y + dy, r);
      bg.addColorStop(0, "#ff7a82");
      bg.addColorStop(0.45, "#d0182c");
      bg.addColorStop(1, "#7a0814");
      g.fillStyle = bg;
      g.fill();
      g.lineWidth = Math.max(0.35, r * 0.25);
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(x + dx - r * 0.35, y + dy - r * 0.35, r * 0.25, 0, TAU);
      g.fillStyle = "rgba(255, 255, 255, .85)";
      g.fill();
    }
  }
  function cone(g, x, y, s, a) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, 0, s * 0.6, s, 0, 0, TAU);
    const cg = g.createLinearGradient(-s * 0.6, 0, s * 0.6, 0);
    cg.addColorStop(0, "#b47a44");
    cg.addColorStop(1, "#4e2c14");
    g.fillStyle = cg;
    g.fill();
    g.lineWidth = Math.max(0.4, s * 0.12);
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    for (let k = -0.7; k <= 0.75; k += 0.36) {
      g.moveTo(-s * 0.55 * Math.sqrt(1 - k * k), k * s);
      g.quadraticCurveTo(0, k * s + s * 0.3, s * 0.55 * Math.sqrt(1 - k * k), k * s);
    }
    g.lineWidth = Math.max(0.3, s * 0.08);
    g.strokeStyle = "rgba(40, 20, 6, .7)";
    g.stroke();
    g.restore();
  }
  function paintWreath(g, r, ring) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.lineWidth = ring + 2.6;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = ring;
    g.strokeStyle = "#174d2c";
    g.stroke();
    const tones = ["#0d3620", "#1b6436", "#2b8445", "#46a556", "#79cb72"];
    const paths = tones.map(() => new Path2D());
    const n = Math.round(r * 6.5 + 40);
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU + rnd(k) * 0.2;
      const off = (rnd(k * 3.7) - 0.5) * ring * 0.95;
      const px = Math.cos(a) * (r + off);
      const py = Math.sin(a) * (r + off);
      const dir = a + Math.PI / 2 + (rnd(k * 1.3) - 0.5) * 1;
      const len = ring * (0.35 + rnd(k * 2.1) * 0.3);
      const ex = px + Math.cos(dir) * len;
      const ey = py + Math.sin(dir) * len;
      const light = clamp(0.45 + 0.35 * Math.cos(a + 2.35) + (off / ring) * 0.3 + (rnd(k * 9.1) - 0.5) * 0.45, 0, 0.999);
      const out = paths[Math.floor(light * tones.length)];
      out.moveTo(px, py);
      out.lineTo(ex, ey);
      const nx = Math.cos(dir + Math.PI / 2);
      const ny = Math.sin(dir + Math.PI / 2);
      for (let s = 0.3; s < 1; s += 0.3) {
        const sx = lerp(px, ex, s);
        const sy = lerp(py, ey, s);
        const reach = ring * 0.14;
        out.moveTo(sx, sy);
        out.lineTo(sx + nx * reach + Math.cos(dir) * reach * 0.6, sy + ny * reach + Math.sin(dir) * reach * 0.6);
        out.moveTo(sx, sy);
        out.lineTo(sx - nx * reach + Math.cos(dir) * reach * 0.6, sy - ny * reach + Math.sin(dir) * reach * 0.6);
      }
    }
    g.lineWidth = Math.max(0.5, ring * 0.075);
    paths.forEach((path, i) => {
      g.strokeStyle = tones[i];
      g.stroke(path);
    });
    // Pommes de pin, houx et baies, petites boules dorées.
    for (const a of [0.45, 2.55, 4.35]) cone(g, Math.cos(a) * r, Math.sin(a) * r, ring * 0.36, a + 0.4);
    for (const a of [1.15, 3.3, 5.3, 6.05]) {
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      holly(g, x - ring * 0.2, y, ring * 0.12, a + 0.6);
      holly(g, x + ring * 0.2, y + ring * 0.1, ring * 0.11, a - 0.7);
      berries(g, x - ring * 0.08, y - ring * 0.12, Math.max(0.7, ring * 0.1));
    }
    for (const a of [1.85, 3.95, 5.75]) {
      const x = Math.cos(a) * (r - ring * 0.1);
      const y = Math.sin(a) * (r - ring * 0.1);
      const s = Math.max(0.9, ring * 0.16);
      g.beginPath();
      g.arc(x, y, s, 0, TAU);
      const bg = g.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.1, x, y, s);
      bg.addColorStop(0, "#fff4b8");
      bg.addColorStop(0.4, "#e3a92a");
      bg.addColorStop(1, "#7a5208");
      g.fillStyle = bg;
      g.fill();
      g.lineWidth = Math.max(0.35, s * 0.2);
      g.strokeStyle = INK;
      g.stroke();
    }
  }
  // La couronne autour de (x, y), de rayon r ; le nœud satiné en bas se balance.
  function wreath(ctx, x, y, r, t) {
    const R = Math.round(r);
    const ring = clamp(r * 0.42, 6, 15);
    const pad = ring + 6;
    put(ctx, baked(`wreath:${R}`, [-R - pad, -R - pad, (R + pad) * 2, (R + pad) * 2], 3, (g) => paintWreath(g, R, ring)), x, y);
    ctx.save();
    ctx.translate(x, y + R);
    ctx.rotate(Math.sin(t * 1.3) * 0.05);
    const bw = ring * 0.7 + 2.5;
    bow(ctx, 0, 0, bw, bw * 0.7, [208, 24, 44], 1.7);
    ctx.restore();
  }

  // ---------- La chaussette tricotée ----------
  function stockingPath() {
    const p = new Path2D();
    p.moveTo(-5, 4);
    p.lineTo(-5, 18);
    p.quadraticCurveTo(-5, 25, 2, 25);
    p.lineTo(9, 25);
    p.quadraticCurveTo(14, 25, 13, 20);
    p.quadraticCurveTo(12, 16, 6, 16);
    p.lineTo(5, 4);
    p.closePath();
    return p;
  }
  function paintStocking(g, color) {
    const base = hex(color);
    const alt = color === "#2f8f43" ? [224, 38, 47] : [47, 143, 67];
    const shape = stockingPath();
    g.save();
    g.fillStyle = rgb(base);
    g.fill(shape);
    g.clip(shape);
    g.fillStyle = rgb(alt);
    g.beginPath();
    g.ellipse(-3.6, 23.8, 4.2, 3.6, 0, 0, TAU);
    g.ellipse(13, 20.6, 4.4, 5.4, 0, 0, TAU);
    g.fill();
    // La bande jacquard, blanche à losanges.
    g.fillStyle = "#f7f4ef";
    g.fillRect(-7, 7.5, 22, 4.4);
    g.fillStyle = rgb(alt);
    g.beginPath();
    for (let x = -4.6; x < 7; x += 2.6) {
      g.moveTo(x, 8.7);
      g.lineTo(x + 1, 9.7);
      g.lineTo(x, 10.7);
      g.lineTo(x - 1, 9.7);
      g.closePath();
    }
    g.fill();
    // Les mailles.
    g.beginPath();
    for (let y = 5; y < 26; y += 1.7) {
      for (let x = -6 + ((y * 10) % 2) * 0.8; x < 15; x += 1.6) {
        g.moveTo(x - 0.6, y - 0.5);
        g.lineTo(x, y + 0.4);
        g.lineTo(x + 0.6, y - 0.5);
      }
    }
    g.lineWidth = 0.3;
    g.strokeStyle = "rgba(30, 10, 20, .28)";
    g.stroke();
    const sh = g.createLinearGradient(-5, 0, 14, 0);
    sh.addColorStop(0, "rgba(255, 255, 255, .22)");
    sh.addColorStop(0.35, "rgba(255, 255, 255, 0)");
    sh.addColorStop(1, "rgba(10, 4, 20, .38)");
    g.fillStyle = sh;
    g.fillRect(-7, 3, 23, 24);
    g.restore();
    g.lineWidth = 1.1;
    g.strokeStyle = INK;
    g.stroke(shape);
    // Le revers en fourrure, tout bosselé.
    const cuff = new Path2D();
    cuff.moveTo(-6.8, 0);
    for (let i = 0; i < 6; i += 1) cuff.quadraticCurveTo(-6.8 + i * 2.27 + 1.13, -1.8, -6.8 + (i + 1) * 2.27, -0.3 + (i % 2) * 0.4);
    cuff.quadraticCurveTo(8.2, 2.6, 6.8, 5.2);
    for (let i = 6; i > 0; i -= 1) cuff.quadraticCurveTo(-6.8 + i * 2.27 - 1.13, 6.8, -6.8 + (i - 1) * 2.27, 5.4 - (i % 2) * 0.4);
    cuff.quadraticCurveTo(-8.2, 2.6, -6.8, 0);
    cuff.closePath();
    const fur = g.createLinearGradient(0, -1, 0, 6);
    fur.addColorStop(0, "#ffffff");
    fur.addColorStop(1, "#d3dcea");
    g.fillStyle = fur;
    g.fill(cuff);
    g.save();
    g.clip(cuff);
    g.beginPath();
    for (let i = 0; i < 26; i += 1) {
      const x = -6.5 + rnd(i * 2.3) * 13;
      const y = rnd(i * 5.9) * 5;
      g.moveTo(x, y);
      g.lineTo(x + 0.7, y + 0.5);
    }
    g.lineWidth = 0.35;
    g.strokeStyle = "rgba(120, 140, 180, .55)";
    g.stroke();
    g.restore();
    g.lineWidth = 0.9;
    g.strokeStyle = INK;
    g.stroke(cuff);
    // La pince à linge en bois, son ressort.
    const wood = g.createLinearGradient(-1.4, 0, 1.4, 0);
    wood.addColorStop(0, "#e5b679");
    wood.addColorStop(1, "#9c6a34");
    g.fillStyle = wood;
    g.fillRect(-1.4, -6, 2.8, 6.4);
    g.lineWidth = 0.5;
    g.strokeStyle = INK;
    g.strokeRect(-1.4, -6, 2.8, 6.4);
    g.fillStyle = "#a9b0bf";
    g.fillRect(-1.7, -3.6, 3.4, 0.9);
  }
  // Une chaussette pendue par une pince à linge, qui se balance au vent.
  function stocking(ctx, x, y, t, seed, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.9 + seed) * 0.12);
    put(ctx, baked(`stocking:${color}`, [-9, -7, 25, 34], 4, (g) => paintStocking(g, color)));
    ctx.restore();
  }

  // ---------- La bûche ----------
  function paintBuche(g) {
    // Le carton doré.
    g.beginPath();
    g.ellipse(-3, 1, 31, 3.4, 0, 0, TAU);
    let grad = g.createLinearGradient(0, -2.4, 0, 4.4);
    grad.addColorStop(0, "#fbe39a");
    grad.addColorStop(1, "#a87a22");
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 0.8;
    g.strokeStyle = INK;
    g.stroke();
    // Le rondin de chocolat, ses stries d'écorce à la fourchette.
    const log = new Path2D();
    log.moveTo(-19, -17);
    log.arcTo(20, -17, 20, 0, 7);
    log.arcTo(20, 0, -26, 0, 7);
    log.arcTo(-26, 0, -26, -17, 7);
    log.arcTo(-26, -17, 20, -17, 7);
    log.closePath();
    grad = g.createLinearGradient(0, -17, 0, 0);
    grad.addColorStop(0, "#7e4626");
    grad.addColorStop(0.5, "#5e3018");
    grad.addColorStop(1, "#3e1c0c");
    g.fillStyle = grad;
    g.fill(log);
    g.save();
    g.clip(log);
    const groove = new Path2D();
    const shine = new Path2D();
    for (let row = 0; row < 8; row += 1) {
      const y0 = -15.5 + row * 2.1;
      for (const [out, dy] of [[groove, 0], [shine, -0.6]]) {
        out.moveTo(-26, y0 + dy);
        for (let x = -24; x <= 20; x += 2) out.lineTo(x, y0 + dy + Math.sin(x * 0.45 + row * 1.7) * 0.55);
      }
    }
    g.lineWidth = 0.7;
    g.strokeStyle = "rgba(30, 12, 4, .6)";
    g.stroke(groove);
    g.lineWidth = 0.45;
    g.strokeStyle = "rgba(200, 130, 80, .35)";
    g.stroke(shine);
    grad = g.createLinearGradient(0, -17, 0, -8);
    grad.addColorStop(0, "rgba(255, 210, 160, .22)");
    grad.addColorStop(1, "rgba(255, 210, 160, 0)");
    g.fillStyle = grad;
    g.fillRect(-27, -18, 48, 10);
    g.restore();
    g.lineWidth = 1.3;
    g.strokeStyle = INK;
    g.stroke(log);
    // Le petit nœud de branche coupé, sur le dessus.
    grad = g.createLinearGradient(-10, 0, -2, 0);
    grad.addColorStop(0, "#7e4626");
    grad.addColorStop(1, "#3e1c0c");
    g.fillStyle = grad;
    g.fillRect(-10, -21.5, 8, 5.5);
    g.lineWidth = 1;
    g.strokeRect(-10, -21.5, 8, 5.5);
    g.beginPath();
    g.ellipse(-6, -21.5, 4, 1.5, 0, 0, TAU);
    g.fillStyle = "#f0dcae";
    g.fill();
    g.stroke();
    // Le bout coupé : le biscuit roulé avec sa crème, en spirale.
    g.beginPath();
    g.ellipse(20, -8.5, 6, 8.5, 0, 0, TAU);
    g.fillStyle = "#4e2410";
    g.fill();
    g.beginPath();
    g.ellipse(20, -8.5, 4.9, 7.3, 0, 0, TAU);
    g.fillStyle = "#f2d9a2";
    g.fill();
    g.beginPath();
    for (let a = 0; a < TAU * 2.3; a += 0.25) g.lineTo(20 + Math.cos(a) * a * 0.33, -8.5 + Math.sin(a) * a * 0.48);
    g.lineWidth = 1.1;
    g.strokeStyle = "#6b3416";
    g.stroke();
    g.beginPath();
    g.ellipse(20, -8.5, 6, 8.5, 0, 0, TAU);
    g.lineWidth = 1.3;
    g.strokeStyle = INK;
    g.stroke();
    // Le sucre glace.
    g.fillStyle = "rgba(255, 255, 255, .85)";
    for (let k = 0; k < 70; k += 1) {
      const x = -24 + rnd(k * 1.9) * 42;
      const y = -17 + rnd(k * 4.3) ** 2 * 6;
      g.beginPath();
      g.arc(x, y, 0.3 + rnd(k * 2.7) * 0.4, 0, TAU);
      g.fill();
    }
    // Deux champignons en meringue, le houx et ses baies.
    for (const [x, s] of [[-20, 1], [-15.5, 0.75]]) {
      g.save();
      g.translate(x, -16.5);
      g.scale(s, s);
      g.fillStyle = "#fbf6ec";
      g.fillRect(-1.1, -4.2, 2.2, 4.4);
      g.lineWidth = 0.6;
      g.strokeStyle = INK;
      g.strokeRect(-1.1, -4.2, 2.2, 4.4);
      g.beginPath();
      g.ellipse(0, -4.2, 3.6, 2.6, 0, Math.PI, 0);
      g.closePath();
      const cap = g.createLinearGradient(0, -6.8, 0, -4.2);
      cap.addColorStop(0, "#c98a5a");
      cap.addColorStop(1, "#f1d8bc");
      g.fillStyle = cap;
      g.fill();
      g.stroke();
      g.restore();
    }
    holly(g, 11, -18.5, 0.75, -0.3);
    holly(g, 15.5, -18, 0.7, 0.5);
    berries(g, 12.6, -20, 0.85);
  }
  function buche(ctx, x, y, t) {
    put(ctx, baked("buche", [-35, -27, 63, 32], 4, paintBuche), x, y);
    Art.kafCoin(ctx, x + 3, y - 22 + Math.sin(t * 2) * 0.6, 4.2);
  }

  // ---------- La banderole du Plateau ----------
  function banner(ctx, x, y, w, h, t, text = "★ SPÉCIAL NOËL ★") {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const wave = (k) => Math.sin(k * 6 + t * 1.8) * 2;
    // Les cordons qui la tiennent.
    for (const [k, cx, dir] of [[0, 0, -1], [1, w, 1]]) {
      ctx.beginPath();
      ctx.moveTo(cx, wave(k) + 2);
      ctx.lineTo(cx + dir * 10, -24);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = "#e8b84a";
      ctx.stroke();
    }
    const cloth = new Path2D();
    cloth.moveTo(0, wave(0));
    for (let k = 0.05; k <= 1.001; k += 0.05) cloth.lineTo(w * k, wave(k));
    cloth.lineTo(w, h + wave(1));
    for (let k = 0.95; k >= -0.001; k -= 0.05) cloth.lineTo(w * k, h + wave(k));
    cloth.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#d8222f");
    g.addColorStop(1, "#8e101b");
    ctx.fillStyle = g;
    ctx.fill(cloth);
    // Les plis du velours : clair où le tissu fait face à la lumière, sombre dans le creux.
    ctx.save();
    ctx.clip(cloth);
    for (let i = 0; i < 40; i += 1) {
      const k = (i + 0.5) / 40;
      const slope = Math.cos(k * 6 + t * 1.8);
      ctx.fillStyle = slope > 0 ? `rgba(255, 220, 220, ${slope * 0.13})` : `rgba(20, 0, 10, ${-slope * 0.22})`;
      ctx.fillRect(w * (i / 40), -6, w / 40 + 0.6, h + 12);
    }
    // Le galon doré, en haut et en bas.
    ctx.beginPath();
    for (const off of [3, h - 3]) {
      ctx.moveTo(0, off + wave(0));
      for (let k = 0.05; k <= 1.001; k += 0.05) ctx.lineTo(w * k, off + wave(k));
    }
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#f2c14e";
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke(cloth);
    // La frange dorée.
    ctx.beginPath();
    for (let k = 0; k <= 1.0001; k += 1 / 80) {
      const fx = w * k;
      const fy = h + wave(k);
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.sin(t * 2 + k * 30) * 0.8, fy + 4.5);
    }
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#d9a632";
    ctx.stroke();
    ctx.font = `700 ${Math.round(h * 0.62)}px ${Maps.SIGN}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ty = h / 2 + wave(0.5);
    const gold = ctx.createLinearGradient(0, ty - h * 0.3, 0, ty + h * 0.3);
    gold.addColorStop(0, "#fff6c2");
    gold.addColorStop(0.55, "#f6cf5a");
    gold.addColorStop(1, "#c98a18");
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = INK;
    ctx.strokeText(text, w / 2, ty);
    ctx.fillStyle = gold;
    ctx.fillText(text, w / 2, ty);
    ctx.restore();
  }

  // ---------- Le bonhomme de sable (la Plage) ----------
  function paintSandman(g) {
    groundShadow(g, 30, 0.28);
    // Le seau et la pelle, à côté.
    g.save();
    g.translate(30, 0);
    g.beginPath();
    g.moveTo(-5, 0);
    g.lineTo(-6.5, -11);
    g.lineTo(6.5, -11);
    g.lineTo(5, 0);
    g.closePath();
    let grad = g.createLinearGradient(-6.5, 0, 6.5, 0);
    grad.addColorStop(0, "#ff6a5a");
    grad.addColorStop(0.4, "#e0262f");
    grad.addColorStop(1, "#8e101b");
    g.fillStyle = grad;
    g.fill();
    g.lineWidth = 1.1;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.arc(0, -11, 6.5, Math.PI, 0);
    g.lineWidth = 0.8;
    g.stroke();
    g.beginPath();
    g.moveTo(9, 0);
    g.lineTo(10.5, -16);
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = 1.1;
    g.strokeStyle = "#ffd32e";
    g.stroke();
    g.beginPath();
    g.ellipse(9.6, -2, 2.6, 3.4, 0.1, 0, TAU);
    g.fillStyle = "#ffd32e";
    g.fill();
    g.lineWidth = 0.8;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
    // Les trois boules de sable : grain, volume, petites bosses.
    for (const [cy, r] of [[-15, 16], [-38, 12], [-57, 9.5]]) {
      g.beginPath();
      g.arc(0, cy, r, 0, TAU);
      grad = g.createRadialGradient(-r * 0.35, cy - r * 0.4, r * 0.1, 0, cy, r);
      grad.addColorStop(0, "#fde8b4");
      grad.addColorStop(0.6, "#e3b86e");
      grad.addColorStop(1, "#b98a44");
      g.fillStyle = grad;
      g.fill();
      g.save();
      g.clip();
      for (let i = 0; i < r * 9; i += 1) {
        const a = rnd(i * 1.7 + r) * TAU;
        const d = Math.sqrt(rnd(i * 3.1 + r)) * r;
        g.fillStyle = rnd(i * 5.3) > 0.5 ? "rgba(140, 95, 35, .45)" : "rgba(255, 245, 215, .55)";
        g.fillRect(Math.cos(a) * d - 0.4, cy + Math.sin(a) * d - 0.4, 0.8, 0.8);
      }
      g.restore();
      g.lineWidth = 1.8;
      g.strokeStyle = INK;
      g.stroke();
    }
    // Une étoile de mer collée sur la base.
    g.save();
    g.translate(-7, -12);
    g.rotate(0.3);
    g.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rr = i % 2 ? 1.6 : 4.2;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = "#ff8a5c";
    g.fill();
    g.lineWidth = 0.7;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
    // Les coquillages en boutons.
    for (const cy of [-42, -34]) {
      g.beginPath();
      g.moveTo(-2.4, cy + 1);
      g.quadraticCurveTo(0, cy - 3.2, 2.4, cy + 1);
      g.closePath();
      g.fillStyle = "#ffb3cf";
      g.fill();
      g.lineWidth = 0.7;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      for (const dx of [-1.1, 0, 1.1]) {
        g.moveTo(0, cy + 0.8);
        g.lineTo(dx * 1.1, cy - 1.2);
      }
      g.lineWidth = 0.3;
      g.strokeStyle = "rgba(190, 70, 120, .7)";
      g.stroke();
    }
    // L'écharpe rayée, nouée au cou, un pan qui pend.
    g.beginPath();
    g.ellipse(0, -47.5, 10.5, 3.2, 0, 0, TAU);
    g.fillStyle = "#e0262f";
    g.fill();
    g.lineWidth = 1.1;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(4, -46);
    g.lineTo(9, -31);
    g.lineTo(4.5, -30);
    g.lineTo(1, -45);
    g.closePath();
    g.fillStyle = "#e0262f";
    g.fill();
    g.stroke();
    g.save();
    g.clip();
    g.fillStyle = "#2f8f43";
    for (const y of [-42, -37, -32.5]) g.fillRect(0, y, 10, 1.6);
    g.restore();
    g.beginPath();
    for (let k = 0; k <= 4; k += 1) {
      g.moveTo(4.5 + k * 1.1, -30.2 + k * -0.25);
      g.lineTo(4.4 + k * 1.1, -27.8);
    }
    g.lineWidth = 0.7;
    g.strokeStyle = "#e0262f";
    g.stroke();
    // Les lunettes noires (le reflet en biais), le nez carotte, le sourire en petits cailloux.
    for (const side of [-1, 1]) {
      Art.roundRect(g, side * 4.2 - 3.6 + 1, -61, 7.2, 5, 2);
      g.fillStyle = "#16131f";
      g.fill();
      g.lineWidth = 0.6;
      g.strokeStyle = "#c9a23a";
      g.stroke();
      g.beginPath();
      g.moveTo(side * 4.2 - 1.4, -60.2);
      g.lineTo(side * 4.2 + 0.4, -57.4);
      g.lineWidth = 0.9;
      g.strokeStyle = "rgba(255, 255, 255, .55)";
      g.stroke();
    }
    g.fillStyle = "#c9a23a";
    g.fillRect(-1, -59.8, 3, 1.1);
    g.beginPath();
    g.moveTo(0.5, -56.5);
    g.lineTo(8.5, -55);
    g.lineTo(0.5, -54);
    g.closePath();
    g.fillStyle = "#ff8a1e";
    g.fill();
    g.lineWidth = 0.7;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = "#3a3346";
    for (let i = 0; i < 6; i += 1) {
      const a = 0.35 + (i / 5) * (Math.PI - 0.7);
      g.beginPath();
      g.arc(1 + Math.cos(a) * 4, -53.5 + Math.sin(a) * 2.6, 0.6, 0, TAU);
      g.fill();
    }
  }
  function sandman(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Les bras en bois flotté, derrière ; le droit fait coucou.
    const wave = Math.sin(t * 2) * 2;
    ctx.beginPath();
    ctx.moveTo(-10, -36);
    ctx.lineTo(-27, -46);
    ctx.lineTo(-31, -52);
    ctx.moveTo(-27, -46);
    ctx.lineTo(-33, -45);
    ctx.moveTo(10, -36);
    ctx.lineTo(25, -44 + wave);
    ctx.lineTo(31, -42 + wave);
    ctx.moveTo(25, -44 + wave);
    ctx.lineTo(27, -50 + wave);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#a8865f";
    ctx.stroke();
    put(ctx, baked("sandman", [-34, -70, 82, 74], 4, paintSandman));
    ctx.translate(1, -64);
    ctx.scale(0.55, 0.55);
    Art.noelHat(ctx, t);
    ctx.restore();
  }

  // Téléphone debout : la tranche visible (app.js, visibleStrip), dans les coordonnées du dessin en cours.
  function viewSpan(ctx) {
    const view = window.kafView;
    if (!view || !view.layers.has(ctx.canvas)) return [-Infinity, Infinity];
    const m = ctx.getTransform();
    if (m.b || m.c || m.a <= 0) return [-Infinity, Infinity];
    return [(view.x0 - m.e) / m.a, (view.x1 - m.e) / m.a];
  }

  // ---------- La neige qui tombe ----------

  // Deux flocons tout faits : un flocon doux, et un vrai cristal à six branches (pour les gros, devant).
  let softFlake = null;
  let crystalFlake = null;
  function flakes() {
    if (softFlake) return;
    softFlake = document.createElement("canvas");
    softFlake.width = softFlake.height = 32;
    let g = softFlake.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.45, "rgba(255, 255, 255, .92)");
    grad.addColorStop(0.7, "rgba(214, 226, 248, .55)");
    grad.addColorStop(1, "rgba(214, 226, 248, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    crystalFlake = document.createElement("canvas");
    crystalFlake.width = crystalFlake.height = 64;
    g = crystalFlake.getContext("2d");
    g.translate(32, 32);
    g.lineCap = "round";
    const arms = new Path2D();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * TAU) / 6;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const at = (r, side, len) => {
        arms.moveTo(c * r, s * r);
        arms.lineTo(c * r + Math.cos(a + side * 0.9) * len, s * r + Math.sin(a + side * 0.9) * len);
      };
      arms.moveTo(0, 0);
      arms.lineTo(c * 26, s * 26);
      for (const side of [-1, 1]) {
        at(11, side, 8);
        at(19, side, 5);
      }
    }
    g.lineWidth = 6;
    g.strokeStyle = "rgba(110, 140, 200, .55)";
    g.stroke(arms);
    g.lineWidth = 3.4;
    g.strokeStyle = "#ffffff";
    g.stroke(arms);
    g.beginPath();
    g.arc(0, 0, 4.5, 0, TAU);
    g.fillStyle = "#ffffff";
    g.fill();
  }

  // Trois profondeurs : loin (petits, lents, pâles), au milieu, et tout près (gros, rapides, des cristaux).
  const LAYERS = [
    { n: 170, size: [0.8, 1.4], speed: [12, 20], alpha: 0.55, drift: 0.4 },
    { n: 120, size: [1.5, 2.5], speed: [24, 40], alpha: 0.82, drift: 0.7 },
    { n: 36, size: [2.8, 4.6], speed: [50, 74], alpha: 0.95, drift: 1 },
    // Tout près de l'œil : de gros flocons flous qui passent devant.
    { n: 7, size: [8, 13], speed: [90, 120], alpha: 0.32, drift: 1.4, blur: true },
  ];
  const FLAKES = LAYERS.flatMap((layer, l) => Array.from({ length: layer.n }, (_, i) => {
    const r = (n) => rnd(l * 1000 + i * 13.7 + n * 3.1);
    return {
      x: r(1) * (W + 120),
      off: r(2) * (H + 40),
      speed: lerp(layer.speed[0], layer.speed[1], r(3)),
      size: lerp(layer.size[0], layer.size[1], r(4)),
      sway: 0.5 + r(5) * 1.2,
      amp: 4 + r(6) * (8 + l * 8),
      phase: r(7) * TAU,
      alpha: layer.alpha * (0.8 + r(8) * 0.2),
      drift: layer.drift,
      crystal: l === 2 && r(9) > 0.4,
      blur: Boolean(layer.blur),
      spin: (r(10) - 0.5) * 1.6,
      order: r(11),
    };
  })).sort((a, b) => a.order - b.order);
  // Le vent : une brise qui pousse vers la droite, avec des rafales.
  const wind = (t) => t * 12 - Math.cos(t * 0.13) * 90 - Math.cos(t * 0.41 + 1) * 18;

  function snowfall(ctx, t, { melt = null, box = null, light = 1, count = FLAKES.length } = {}) {
    flakes();
    ctx.save();
    let area = { x: -60, y: -20, w: W + 120, h: H + 40 };
    if (box) {
      ctx.beginPath();
      box.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip();
      const xs = box.map(([x]) => x);
      const ys = box.map(([, y]) => y);
      area = { x: Math.min(...xs) - 10, y: Math.min(...ys) - 10, w: Math.max(...xs) - Math.min(...xs) + 20, h: Math.max(...ys) - Math.min(...ys) + 20 };
    }
    const push = wind(t);
    const base = ctx.globalAlpha;
    // La neige tombe plus ou moins fort, lentement (la même chose chez tout le monde : l'heure commune).
    const strength = 0.6 + 0.4 * Math.sin((t * TAU) / 300);
    const total = Math.min(count, FLAKES.length);
    const [left, right] = viewSpan(ctx);
    for (let i = 0; i < total; i += 1) {
      const f = FLAKES[i];
      if (f.blur && box) continue;
      // Chaque flocon a son rang : quand la neige faiblit, les derniers s'effacent en douceur.
      const fade = clamp((strength - f.order) * 20, 0, 1);
      if (fade <= 0 && !f.blur) continue;
      const y = area.y + ((t * f.speed + f.off) % area.h);
      const x = area.x + ((((f.x + push * f.drift + Math.sin(t * f.sway + f.phase) * f.amp) % area.w) + area.w) % area.w);
      if (x + f.size * 2 < left || x - f.size * 2 > right) continue;
      let alpha = f.alpha * (0.7 + 0.3 * light);
      let size = f.size * (box ? 0.8 : 1);
      if (melt) {
        const k = clamp((y - melt[0]) / (melt[1] - melt[0]), 0, 1);
        if (k >= 1) continue;
        alpha *= 1 - k;
        size *= 1 - k * 0.6;
      }
      ctx.globalAlpha = base * alpha * (f.blur ? strength : Math.max(fade, 0));
      if (f.crystal) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * f.spin + f.phase);
        ctx.drawImage(crystalFlake, -size * 1.5, -size * 1.5, size * 3, size * 3);
        ctx.restore();
      } else ctx.drawImage(softFlake, x - size * 1.5, y - size * 1.5, size * 3, size * 3);
    }
    ctx.restore();
  }

  // ---------- La neige tenue ----------

  // Sur les sols et les plateformes : une congère bosselée, ombrée en bleu dessous, des reflets qui scintillent,
  // et quelques glaçons au bout des corniches. Calculée une fois par carte.
  let covered = { map: null };
  function cover(map, bare = []) {
    if (covered.map === map) return covered;
    const drift = new Path2D();
    const white = new Path2D();
    const ice = new Path2D();
    const glints = [];
    const waters = map.waters || [];
    const list = (map.surfaces || []).filter((s) => {
      const dx = s.x2 - s.x1;
      if (s.move || s.slide || dx < 3 || Math.abs(s.y2 - s.y1) / dx > 1.1) return false;
      const mx = (s.x1 + s.x2) / 2;
      const my = (s.y1 + s.y2) / 2;
      if (bare.some(([x1, x2]) => mx > x1 && mx < x2)) return false;
      // Ni au fond de l'eau, ni sur ce qui flotte (bouée, nénuphars).
      return !waters.some((w) => mx > w.x1 && mx < w.x2 && my > w.y - 20);
    });
    for (const s of list) {
      const dx = s.x2 - s.x1;
      const yAt = (x) => s.y1 + (s.y2 - s.y1) * ((x - s.x1) / dx);
      const top = [];
      for (let x = s.x1; x <= s.x2 + 0.01; x += Math.min(3, dx / 2)) {
        const e = clamp(Math.min(x - s.x1, s.x2 - x) / 7, 0, 1);
        const th = (3.2 + 1.2 * Math.sin(x * 0.09) + 0.8 * Math.sin(x * 0.31 + 1)) * (0.3 + 0.7 * e);
        top.push([x, yAt(x) - 1.2 - th]);
      }
      for (const [path, low] of [[drift, 1.3], [white, -0.5]]) {
        path.moveTo(s.x1 - 1, yAt(s.x1) + low);
        for (const [x, y] of top) path.lineTo(x, y);
        path.lineTo(s.x2 + 1, yAt(s.x2) + low);
        path.closePath();
      }
      for (let x = s.x1 + 6; x < s.x2 - 4; x += 15 + rnd(x) * 10) glints.push([x, yAt(x) - 3.6, rnd(x * 1.7) * TAU]);
      // Des glaçons au bout d'une corniche (pas un sol plein, pas collée à une autre surface, pas au bord de l'écran).
      if (s.solid) continue;
      for (const [end, dir] of [[s.x1, 1], [s.x2, -1]]) {
        if (end < 14 || end > W - 14) continue;
        const ey = end === s.x1 ? s.y1 : s.y2;
        const joined = list.some((o) => o !== s && [[o.x1, o.y1], [o.x2, o.y2]].some(([ox, oy]) => Math.abs(ox - end) < 9 && Math.abs(oy - ey) < 12));
        if (joined) continue;
        [[2.5, 6], [6, 10], [9.5, 4.5]].forEach(([inset, len], k) => {
          const ix = end + dir * inset;
          const L = len * (0.75 + rnd(end * 0.7 + k) * 0.5);
          ice.moveTo(ix - 1.3, ey + 0.6);
          ice.quadraticCurveTo(ix - 0.4, ey + L * 0.6, ix, ey + L);
          ice.quadraticCurveTo(ix + 0.4, ey + L * 0.6, ix + 1.3, ey + 0.6);
          ice.closePath();
        });
      }
    }
    covered = { map, drift, white, ice, glints };
    return covered;
  }

  // iceOnly : la neige du sol vient du dessin (drawCaps) ; il ne reste ici que les glaçons des corniches.
  function drawCover(ctx, map, bare, t = 0, iceOnly = false) {
    const { drift, white, ice, glints } = cover(map, bare);
    ctx.save();
    if (iceOnly) {
      ctx.fillStyle = "rgba(226, 240, 255, .92)";
      ctx.fill(ice);
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = "rgba(90, 120, 180, .7)";
      ctx.stroke(ice);
      ctx.restore();
      return;
    }
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(40, 30, 70, .5)";
    ctx.stroke(drift);
    ctx.fillStyle = "#c4d3ee";
    ctx.fill(drift);
    ctx.fillStyle = "#f7faff";
    ctx.fill(white);
    ctx.fillStyle = "rgba(226, 240, 255, .92)";
    ctx.fill(ice);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "rgba(90, 120, 180, .7)";
    ctx.stroke(ice);
    for (const [x, y, seed] of glints) {
      const tw = Math.sin(t * 2.2 + seed * 6);
      if (tw > 0.8) sparkle(ctx, x, y, 0.6 + ((tw - 0.8) / 0.2) * 1.6, 0.9);
    }
    ctx.restore();
  }

  // ---------- La neige posée sur le décor peint ----------
  // Le décor de la carte (paintBack) est analysé une fois : chaque trait d'encre à peu près horizontal qui est le
  // DESSUS d'un objet (toit, rebord, branche, panneau, chapeau de champignon…) reçoit un coussin de neige qui en
  // suit la forme : épais au milieu, arrondi aux bouts, ombré de bleu dessous, cerné comme le reste du dessin.
  // On écarte : les bas d'objets (le trait remonte à ses deux bouts), les lignes de texture (même couleur dessus
  // et dessous : planches, briques), les aplats sombres, et les zones à ne pas toucher (photos, écrans : skip).
  const CAP_K = 1.5;
  const capped = new WeakMap();

  function findCaps(map, skip, bare = [], frost = true, sheet = false) {
    const k = CAP_K;
    const w = Math.round(W * k);
    const h = Math.round(H * k);
    const src = document.createElement("canvas");
    src.width = w;
    src.height = h;
    const g = src.getContext("2d", { willReadFrequently: true });
    g.setTransform(k, 0, 0, k, 0, 0);
    let data;
    try {
      map.paintBack(g, W, H);
      data = g.getImageData(0, 0, w, h).data;
    } catch {
      return null;
    } finally {
      src.width = 0;
      src.height = 0;
    }
    const n = w * h;
    const ink = new Uint8Array(n);
    let inked = 0;
    let solid = 0;
    for (let i = 0; i < n; i += 1) {
      const a = data[i * 4 + 3];
      if (a < 200) continue;
      solid += 1;
      if (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2] < 74) {
        ink[i] = 1;
        inked += 1;
      }
    }
    // L'image de la carte n'est pas encore là : on réessaiera.
    if (solid < n * 0.6 || inked < n * 0.004) return null;
    const blocked = (x, y) => skip.some(([x1, y1, x2, y2]) => x >= x1 * k && x <= x2 * k && y >= y1 * k && y <= y2 * k);
    // Les chaînes de « dessus de trait », colonne par colonne (un pas de ±1 px d'une colonne à l'autre).
    const chains = [];
    let prev = new Int32Array(h).fill(-1);
    let cur = new Int32Array(h).fill(-1);
    for (let x = 0; x < w; x += 1) {
      cur.fill(-1);
      for (let y = 4; y < h - 8; y += 1) {
        const i = y * w + x;
        if (!ink[i] || ink[i - w] || ink[i - 2 * w] || ink[i - 3 * w]) continue;
        // Un trait, pas un aplat : on ressort de l'encre en 7 px au plus.
        let thin = false;
        for (let d = 1; d <= 7; d += 1) {
          if (!ink[i + d * w]) {
            thin = true;
            break;
          }
        }
        if (!thin || blocked(x, y)) continue;
        let id = prev[y] >= 0 ? prev[y] : prev[y - 1] >= 0 ? prev[y - 1] : prev[y + 1];
        if (id < 0 || chains[id].lastX !== x - 1) {
          id = chains.length;
          chains.push({ xs: [], ys: [], lastX: x });
        }
        const chain = chains[id];
        if (chain.lastX === x && chain.xs.length && chain.xs[chain.xs.length - 1] === x) continue;
        chain.xs.push(x);
        chain.ys.push(y);
        chain.lastX = x;
        cur[y] = id;
      }
      [prev, cur] = [cur, prev];
    }
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? ink[y * w + x] : 0);
    const rgbAt = (x, y) => {
      const i = (clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    };
    const out = [];
    for (const chain of chains) {
      const len = chain.xs.length;
      if (len < 15 * k * 0.66) continue;
      const x0 = chain.xs[0];
      const x1 = chain.xs[len - 1];
      const y0 = chain.ys[0];
      const y1 = chain.ys[len - 1];
      if (Math.abs(y1 - y0) / Math.max(1, x1 - x0) > 0.6) continue;
      // Aux deux bouts, le trait descend-il (le dessus d'un objet) ou remonte-t-il (son dessous) ?
      let up = 0;
      let down = 0;
      for (const [ex, ey, dir] of [[x0, y0, -1], [x1, y1, 1]]) {
        for (let dx = -2; dx <= 4; dx += 1) {
          for (let dy = 3; dy <= 9; dy += 1) {
            up += at(ex + dir * dx, ey - dy);
            down += at(ex + dir * dx, ey + dy);
          }
        }
      }
      if (up > down * 1.3 + 4) continue;
      // Une ligne de texture : la même couleur juste au-dessus et juste au-dessous.
      let diff = 0;
      let clear = 0;
      const step = Math.max(1, Math.floor(len / 12));
      let samples = 0;
      for (let j = 0; j < len; j += step) {
        const x = chain.xs[j];
        const y = chain.ys[j];
        const a = rgbAt(x, y - 4);
        let below = y + 1;
        while (below < y + 9 && at(x, below)) below += 1;
        const b = rgbAt(x, below + 2);
        diff += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
        let free = 1;
        while (free < 16 && !at(x, y - free)) free += 1;
        clear += free;
        samples += 1;
      }
      if (diff / samples < 60) continue;
      out.push({ xs: chain.xs, ys: chain.ys, clear: clear / samples });
    }
    return { chains: out, ...blanket(map, data, ink, w, h, skip, bare, frost, sheet) };
  }

  // ---------- La neige tenue sur le sol peint ----------
  // Calculée dans le dessin lui-même, pixel par pixel, pour qu'elle épouse exactement ce qu'on voit :
  // - l'herbe et les feuillages : le haut de chaque masse verte devient une couche de neige (épaisse de
  //   quelques pixels, bosselée), qui garde les traits d'encre et le modelé de l'herbe dessous, bordée d'un
  //   liseré bleuté et d'une ombre fine ; plus bas, l'herbe reste verte.
  // - les sols qui ne sont pas de l'herbe (trottoirs, quais) : sous chaque ligne où l'on marche, la bande
  //   peinte entre deux traits d'encre (le pied du mur, le bord du trottoir) devient un tapis de neige où les
  //   joints des dalles se devinent encore ; son bord avant déborde en bourrelet (paintCaps).
  const SNOW_LO = [150, 168, 214];
  const SNOW_HI = [248, 251, 255];
  function snowTone(lum) {
    const u = clamp((lum - 40) / 150, 0, 1) ** 0.7;
    return [0, 1, 2].map((c) => SNOW_LO[c] + (SNOW_HI[c] - SNOW_LO[c]) * u);
  }

  function blanket(map, data, ink, w, h, skip, bare, frost, sheet) {
    const k = CAP_K;
    const n = w * h;
    const out = new Uint8ClampedArray(n * 4);
    const lumAt = (i) => 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
    // Les zones à ne pas toucher (photos, écrans, sous-sol…), en masque.
    const blocked = new Uint8Array(n);
    for (const [x1, y1, x2, y2] of skip) {
      for (let y = Math.max(0, Math.floor(y1 * k)); y < Math.min(h, Math.ceil(y2 * k)); y += 1) {
        blocked.fill(1, y * w + Math.max(0, Math.floor(x1 * k)), y * w + Math.min(w, Math.ceil(x2 * k)));
      }
    }
    // Vert : l'herbe, les buissons, les feuillages.
    const green = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      if (ink[i] || data[i * 4 + 3] < 200) continue;
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max < 50 || max - min < 0.22 * max) continue;
      let hue;
      if (max === g) hue = 60 * ((b - r) / (max - min)) + 120;
      else if (max === r) hue = 60 * ((g - b) / (max - min));
      else continue;
      if (hue >= 62 && hue <= 168) green[i] = 1;
    }
    const put = (i, rgb, a) => {
      const o = i * 4;
      out[o] = rgb[0];
      out[o + 1] = rgb[1];
      out[o + 2] = rgb[2];
      out[o + 3] = a;
    };
    // 1) L'herbe et les feuillages, colonne par colonne, de haut en bas.
    const EDGE = 1.3 * k;
    const SHADE = 1.8 * k;
    const GAP = 9 * k;
    // Pour chaque colonne, la ligne du sol où l'on marche (la plus basse des surfaces fixes), ou -1.
    const ground = new Float32Array(w).fill(-1);
    for (const sf of map.surfaces || []) {
      const span = sf.x2 - sf.x1;
      if (sf.move || span < 3 || Math.abs(sf.y2 - sf.y1) / span > 1.1) continue;
      for (let x = Math.max(0, Math.ceil(sf.x1 * k)); x <= Math.min(w - 1, Math.floor(sf.x2 * k)); x += 1) {
        const y = (sf.y1 + (sf.y2 - sf.y1) * ((x / k - sf.x1) / span)) * k;
        if (y > ground[x]) ground[x] = y;
      }
    }
    // Premier passage : pour chaque pixel vert, sa profondeur sous le haut de sa masse, et où ce haut commence.
    // gap : depuis combien de pixels on n'est plus dans le vert (une fleur, un caillou, un brin dans l'herbe ne
    // font pas repartir la neige ; le ciel, oui). Une touffe de feuillage devant une autre : sous son trait, elle
    // est cernée d'un trait épais (ou nettement plus claire que l'ombre juste au-dessus) : c'est le haut d'une
    // nouvelle touffe.
    const depthOf = new Int16Array(frost ? n : 0).fill(-1);
    const startOf = new Int16Array(frost ? n : 0);
    for (let x = 0; frost && x < w; x += 1) {
      let depth = -1;
      let start = 0;
      let gap = 0;
      let inked = 0;
      let above = 0;
      let prevLum = 0;
      for (let y = 0; y < h; y += 1) {
        const i = y * w + x;
        if (blocked[i]) {
          depth = -1;
          gap = GAP;
          continue;
        }
        if (ink[i]) {
          if (depth >= 0) depth += 1;
          if (!inked) above = prevLum;
          inked += 1;
          continue;
        }
        if (!green[i]) {
          if (depth >= 0) depth += 1;
          gap += 1;
          inked = 0;
          if (gap >= GAP) depth = -1;
          continue;
        }
        const lum = lumAt(i);
        const clump = gap === 0 && depth > 6 * k && (inked >= 2 * k || (inked >= 1.5 * k && lum > above + 16));
        if (depth >= 0 && !clump) depth += 1;
        else {
          depth = 0;
          start = y;
        }
        gap = 0;
        inked = 0;
        prevLum = lum;
        depthOf[i] = Math.min(depth, 32000);
        startOf[i] = start;
      }
    }
    // Second passage : la neige. Son épaisseur suit la pente du haut de la masse : pleine sur le plat, plus
    // mince quand ça descend, rien sur les flancs raides (pas de coulures le long des bords).
    const STEP = Math.round(3 * k);
    for (let x = 0; frost && x < w; x += 1) {
      const xw = x / k;
      const full = (7.5 + 2.4 * Math.sin(xw * 0.045 + 1.3) + 1.4 * Math.sin(xw * 0.13 + 0.4) + 0.7 * Math.sin(xw * 0.41)) * k;
      for (let y = 0; y < h; y += 1) {
        const i = y * w + x;
        const depth = depthOf[i];
        if (depth < 0) continue;
        let D = 0;
        if (depth < full + SHADE) {
          const st = startOf[i];
          const right = x + STEP < w && depthOf[i + STEP] >= 0 ? startOf[i + STEP] : -1;
          const left = x - STEP >= 0 && depthOf[i - STEP] >= 0 ? startOf[i - STEP] : -1;
          let slope = 9;
          if (right >= 0 && left >= 0) slope = Math.min(Math.abs(right - st), Math.abs(left - st), Math.abs(right - left) / 2) / STEP;
          else if (right >= 0 || left >= 0) slope = Math.abs((right >= 0 ? right : left) - st) / STEP;
          D = full * clamp(1 - (slope - 0.45) / 1.3, 0, 1);
          if (D < 1.6 * k) D = 0;
        }
        if (depth >= D + SHADE || !D) {
          if (depth < full) continue;
          // L'herbe où l'on marche reste poudrée : un voile de neige par plaques autour de la ligne du sol,
          // qui s'efface en s'en éloignant (rien sur les feuillages en hauteur).
          const near = ground[x];
          if (near < 0) continue;
          const yw = y / k;
          const off = (y - near) / k;
          const reach = off < 0 ? clamp(1 + off / 14, 0, 1) : clamp(1 - off / 60, 0, 1);
          const patch = clamp(0.5 + 0.3 * Math.sin(xw * 0.083 + yw * 0.031) + 0.3 * Math.sin(xw * 0.021 - yw * 0.113 + 2), 0, 1);
          const a = 0.55 * reach * patch;
          if (a > 0.03) put(i, snowTone(lumAt(i) + 70), a * 255);
          continue;
        }
        if (depth >= D) {
          put(i, [40, 52, 112], 0.3 * 255 * (1 - (depth - D) / SHADE));
          continue;
        }
        let tone = snowTone(lumAt(i) + 40);
        if (depth < 1.1 * k) tone = SNOW_HI;
        if (depth > D - EDGE) tone = tone.map((c, j) => c * 0.5 + [96, 108, 168][j] * 0.5);
        put(i, tone, 255);
      }
    }
    // 2) Les sols qui ne sont pas de l'herbe : la bande peinte autour de chaque ligne où l'on marche.
    const waters = map.waters || [];
    const fronts = [];
    const isInk = (x, y) => y >= 0 && y < h && ink[y * w + x];
    for (const s of sheet ? map.surfaces || [] : []) {
      const dx = s.x2 - s.x1;
      if (s.move || s.slide || dx < 3 || Math.abs(s.y2 - s.y1) / dx > 1.1) continue;
      const mx = (s.x1 + s.x2) / 2;
      const my = (s.y1 + s.y2) / 2;
      if (bare.some(([x1, x2]) => mx > x1 && mx < x2)) continue;
      if (waters.some((wt) => mx > wt.x1 && mx < wt.x2 && my > wt.y - 20)) continue;
      const cols = [];
      for (let x = Math.max(0, Math.ceil(s.x1 * k)); x <= Math.min(w - 1, Math.floor(s.x2 * k)); x += 1) {
        const yl = Math.round((s.y1 + (s.y2 - s.y1) * ((x / k - s.x1) / dx)) * k);
        if (yl < 2 || yl >= h - 2 || blocked[yl * w + x]) {
          cols.push(null);
          continue;
        }
        // De l'herbe sous la ligne : la couche du dessus s'en occupe déjà.
        let grass = 0;
        for (let d = 1; d <= 6 * k; d += 1) grass += yl + d < h ? green[(yl + d) * w + x] : 0;
        if (grass > 3 * k) {
          cols.push(null);
          continue;
        }
        let top = -1;
        for (let y = yl - 2; y > yl - 34 * k && y > 0; y -= 1) {
          if (isInk(x, y)) {
            top = y + 1;
            break;
          }
        }
        let bottom = -1;
        for (let y = yl + 1; y < yl + 26 * k && y < h; y += 1) {
          if (isInk(x, y)) {
            bottom = y;
            break;
          }
        }
        if (top < 0) {
          cols.push(null);
          continue;
        }
        const low = bottom < 0 ? yl + 3 * k : bottom;
        // Une bande faite d'herbe ou de fleurs n'est pas un trottoir.
        let leafy = 0;
        for (let y = top; y < low; y += 1) leafy += green[y * w + x];
        cols.push(leafy > (low - top) * 0.1 ? null : { x, top, bottom: low });
      }
      // Lissé (médiane) : un poteau, une fissure ne font ni trou ni pic.
      const med = (j, key) => {
        const v = [];
        for (let d = -4; d <= 4; d += 1) if (cols[j + d]) v.push(cols[j + d][key]);
        v.sort((a, b) => a - b);
        return v[v.length >> 1];
      };
      const run = [];
      const flush = () => {
        if (run.length > 6 * k) fronts.push(run.slice());
        run.length = 0;
      };
      cols.forEach((c, j) => {
        if (!c) return flush();
        const top = med(j, "top");
        const bottom = med(j, "bottom");
        // Un bord qui saute d'une colonne à l'autre : ce n'est pas un sol net, on n'y touche pas.
        if (bottom - top < 3 || Math.abs(c.top - top) > 2.5 * k || Math.abs(c.bottom - bottom) > 2.5 * k) return flush();
        for (let y = Math.round(top); y < bottom; y += 1) {
          const i = y * w + c.x;
          if (blocked[i]) continue;
          const fade = clamp((y - top) / (1.6 * k), 0, 1);
          const tone = snowTone(lumAt(i) * 0.45 + 125);
          const a = (ink[i] ? 0.84 : 0.95) * fade;
          const o = i * 4;
          put(i, [0, 1, 2].map((ch) => data[o + ch] * (1 - a) + tone[ch] * a), 255);
        }
        run.push([c.x, bottom]);
      });
      flush();
    }
    return { frost: new ImageData(out, w, h), fronts };
  }

  // Le coussin de neige d'une chaîne, à la taille du calque (k px par px du monde).
  function paintCaps({ chains, frost, fronts }) {
    const k = CAP_K;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.putImageData(frost, 0, 0);
    // Le bord avant du tapis de neige des trottoirs et des quais : un bourrelet qui déborde un peu.
    for (const run of fronts) {
      const lip = run.map(([x, y]) => [x, y + (1.2 + 0.7 * Math.sin(x * 0.11) + 0.5 * Math.sin(x * 0.37 + 2)) * k]);
      const p = new Path2D();
      p.moveTo(run[0][0], run[0][1] - 2.5 * k);
      for (const [x, y] of lip) p.lineTo(x, y);
      p.lineTo(run[run.length - 1][0], run[run.length - 1][1] - 2.5 * k);
      p.closePath();
      g.fillStyle = "rgba(30, 36, 90, .2)";
      g.save();
      g.translate(0, 1.2 * k);
      g.fill(p);
      g.restore();
      g.fillStyle = "#e9f0fb";
      g.fill(p);
      g.lineWidth = 1 * k;
      g.strokeStyle = "rgba(70, 76, 140, .75)";
      g.beginPath();
      lip.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    g.lineJoin = "round";
    g.lineCap = "round";
    const shapes = chains.map(({ xs, ys, clear }) => {
      const len = xs.length;
      // Le dessus du trait, lissé.
      const base = ys.map((_, j) => {
        let sum = 0;
        let count = 0;
        for (let d = -3; d <= 3; d += 1) {
          const v = ys[clamp(j + d, 0, len - 1)];
          sum += v;
          count += 1;
        }
        return sum / count;
      });
      const deep = Math.min(clear - 1.5, clamp(2.2 + (len / k) * 0.045, 2.4, 6.5) * k);
      const tops = xs.map((x, j) => {
        const u = len > 1 ? j / (len - 1) : 0.5;
        const lump = 1 + 0.12 * Math.sin(x * 0.21 + len) + 0.08 * Math.sin(x * 0.53);
        return base[j] + 0.6 * k - Math.max(0.8 * k, deep * Math.sin(Math.PI * u) ** 0.4 * lump);
      });
      return { xs, base, tops };
    });
    const outline = (shape, low) => {
      const p = new Path2D();
      const { xs, base, tops } = shape;
      p.moveTo(xs[0] - 0.8 * k, base[0] + low);
      xs.forEach((x, j) => p.lineTo(x, tops[j]));
      p.lineTo(xs[xs.length - 1] + 0.8 * k, base[base.length - 1] + low);
      for (let j = xs.length - 1; j >= 0; j -= 3) p.lineTo(xs[j], base[j] + low);
      p.closePath();
      return p;
    };
    const top = (shape) => {
      const p = new Path2D();
      shape.xs.forEach((x, j) => (j ? p.lineTo(x, shape.tops[j]) : p.moveTo(x, shape.tops[j])));
      return p;
    };
    // L'ombre portée juste sous la neige, le corps bleuté, le dessus blanc, le trait du dessus.
    g.fillStyle = "rgba(30, 36, 90, .22)";
    for (const shape of shapes) {
      g.save();
      g.translate(0, 1.4 * k);
      g.fill(outline(shape, 1.2 * k));
      g.restore();
    }
    g.fillStyle = "#c3d2ee";
    for (const shape of shapes) g.fill(outline(shape, 1.4 * k));
    g.fillStyle = "#f8fbff";
    for (const shape of shapes) {
      g.save();
      g.translate(0, -0.15 * k);
      g.fill(outline(shape, -0.9 * k));
      g.restore();
    }
    g.lineWidth = 1.1 * k;
    g.strokeStyle = "rgba(52, 48, 100, .8)";
    for (const shape of shapes) g.stroke(top(shape));
    // Un reflet clair le long du dessus.
    g.lineWidth = 0.7 * k;
    g.strokeStyle = "rgba(255, 255, 255, .9)";
    for (const shape of shapes) {
      g.save();
      g.translate(0, 1.1 * k);
      g.stroke(top(shape));
      g.restore();
    }
    return { canvas, glints: shapes.flatMap((shape) => shape.xs.filter((_, j) => j % 23 === 11).map((x, n) => [x / k, shape.tops[shape.xs.indexOf(x)] / k + 1, rnd(x + n) * TAU])) };
  }

  // La neige posée du décor : calculée à part (un instant après l'arrivée), puis elle apparaît en fondu.
  function drawCaps(ctx, map, skip = [], t = 0, bare = [], frost = true, sheet = false) {
    let entry = capped.get(map);
    if (!entry) {
      entry = { made: null, tries: 0, at: 0 };
      capped.set(map, entry);
      const run = () => {
        entry.tries += 1;
        const found = findCaps(map, skip, bare, frost, sheet);
        if (found) {
          entry.made = paintCaps(found);
          entry.at = performance.now();
        } else if (entry.tries < 10) setTimeout(run, 1200);
      };
      setTimeout(run, 120);
    }
    if (!entry.made) return;
    ctx.save();
    ctx.globalAlpha *= clamp((performance.now() - entry.at) / 900, 0, 1);
    ctx.drawImage(entry.made.canvas, 0, 0, W, H);
    for (const [x, y, seed] of entry.made.glints) {
      const tw = Math.sin(t * 1.9 + seed * 6);
      if (tw > 0.86) sparkle(ctx, x, y, 0.6 + ((tw - 0.86) / 0.14) * 1.5, 0.9);
    }
    ctx.restore();
  }

  // ---------- Les guirlandes peintes des cartes de Noël dessinées ----------
  // Chaque carte relève sur son dessin les cases claires de ses guirlandes (spots, une case tous les `cell`) ; ici,
  // elles deviennent des ampoules (les cases qui se touchent : une seule ampoule), qui vivent comme une vraie
  // guirlande, de jour comme de nuit : le boîtier change de programme toutes les neuf secondes (scintillement,
  // chenillard, deux circuits qui clignotent tour à tour, respiration, étincelles). Une ampoule éteinte est
  // assombrie sur le dessin ; allumée, elle brille et fait son halo, plus fort la nuit.
  function fairyBulbs(spots, cell, width) {
    const key = (gx, gy) => `${gx},${gy}`;
    const grid = new Map();
    const at = spots.map((spot, i) => {
      const g = [Math.round(spot.x / cell), Math.round(spot.y / cell)];
      grid.set(key(...g), i);
      return g;
    });
    const parent = spots.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    at.forEach(([gx, gy], i) => {
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const j = grid.get(key(gx + dx, gy + dy));
        if (j !== undefined) parent[find(i)] = find(j);
      }
    });
    const groups = new Map();
    spots.forEach((spot, i) => {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(spot);
    });
    const bulbs = [];
    const make = (list) => {
      const x = list.reduce((sum, spot) => sum + spot.x, 0) / list.length;
      const y = list.reduce((sum, spot) => sum + spot.y, 0) / list.length;
      bulbs.push({ x, y, r: cell * 0.55 * Math.sqrt(list.length), color: list[0].color });
    };
    // Une grande tache claire (une rangée d'ampoules collées, le sapin) : chaque case reste une ampoule.
    for (const list of groups.values()) {
      if (list.length > 6) list.forEach((spot) => make([spot]));
      else make(list);
    }
    bulbs.forEach((b, i) => {
      b.seed = rnd(i * 7.13 + b.x * 0.37 + b.y * 0.11);
      b.g = Math.floor(b.seed * 4);
      b.u = b.x / width;
    });
    return { bulbs, cell };
  }
  const FAIRY_PROGRAMS = [
    // Le scintillement : chaque ampoule à son rythme.
    (b, t) => 0.6 + 0.4 * Math.sin(t * (1.6 + b.g * 0.55) + b.seed * TAU),
    // Le chenillard : une vague de lumière qui court le long des guirlandes.
    (b, t) => 0.12 + 0.88 * Math.max(0, Math.sin((b.u * 7 - t * 0.9) * TAU)) ** 2,
    // Deux circuits qui s'allument tour à tour.
    (b, t) => (b.g % 2 === Math.floor(t * 1.4) % 2 ? 1 : 0.1),
    // La respiration : toutes ensemble, lentement.
    (b, t) => 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(t * 1.5)),
    // Les étincelles : allumées, et çà et là un éclat ou une ampoule qui saute.
    (b, t) => {
      const n = rnd(b.seed * 977 + Math.floor(t * 7));
      return n < 0.1 ? 1 : n > 0.92 ? 0.12 : 0.62;
    },
  ];
  const FAIRY_LEN = 9;
  let fairyDim = null;
  function dimSprite() {
    if (fairyDim) return fairyDim;
    fairyDim = document.createElement("canvas");
    fairyDim.width = fairyDim.height = 32;
    const g = fairyDim.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(124, 54, 16, .92)");
    grad.addColorStop(0.55, "rgba(110, 46, 14, .6)");
    grad.addColorStop(1, "rgba(110, 46, 14, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return fairyDim;
  }
  const FAIRY_WARM = [255, 214, 140];
  const FAIRY_CORE = [255, 246, 214];
  // Derrière les joueurs, à chaque image : l'état de chaque ampoule, les éteintes assombries, les allumées qui
  // brillent. night : 0 le jour, 1 la nuit (les halos grandissent) ; offset : deux cartes ne battent pas ensemble.
  // calm (0 à 1) : la nuit, une carte peut garder toutes ses ampoules allumées, qui ne font plus que scintiller.
  function fairy(ctx, set, t, night = 0, offset = 0, calm = 0) {
    if (!set?.bulbs?.length) return;
    const p = (t + offset) / FAIRY_LEN;
    const k = Math.floor(p);
    const from = FAIRY_PROGRAMS[((k % FAIRY_PROGRAMS.length) + FAIRY_PROGRAMS.length) % FAIRY_PROGRAMS.length];
    const to = FAIRY_PROGRAMS[(((k + 1) % FAIRY_PROGRAMS.length) + FAIRY_PROGRAMS.length) % FAIRY_PROGRAMS.length];
    const blend = clamp((p - k - 0.9) / 0.1, 0, 1);
    const strength = 0.5 + 0.45 * clamp(night, 0, 1);
    const dim = dimSprite();
    const [left, right] = viewSpan(ctx);
    const reach = set.cell * 2.2;
    const seen = left === -Infinity ? set.bulbs : set.bulbs.filter((b) => b.x + Math.max(reach, b.r * 3.2) > left && b.x - Math.max(reach, b.r * 3.2) < right);
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    for (const b of seen) {
      b.lv = clamp(lerp(from(b, t), to(b, t), blend), 0, 1);
      if (calm > 0) b.lv = lerp(b.lv, 0.78 + 0.22 * Math.sin(t * (1.3 + b.g * 0.4) + b.seed * TAU), clamp(calm, 0, 1));
      if (b.lv < 0.7) {
        const r = b.r * 1.5;
        ctx.globalAlpha = ((0.7 - b.lv) / 0.7) * 0.75;
        ctx.drawImage(dim, b.x - r, b.y - r, r * 2, r * 2);
      }
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    const glowR = reach;
    for (const b of seen) {
      if (b.lv < 0.05) continue;
      halo(ctx, b.x, b.y, b.color || FAIRY_WARM, b.lv * strength, Math.max(glowR, b.r * 3.2));
      halo(ctx, b.x, b.y, FAIRY_CORE, b.lv * strength * 0.9, Math.max(set.cell * 0.9, b.r * 1.4));
    }
    ctx.restore();
  }
  // Devant, la nuit (par-dessus la pénombre) : les pixels de chaque ampoule allumée, repris du dessin (pieces : les
  // calques des ampoules, dans le même repère que les spots), à son éclat du moment, et son halo. Rien n'est assombri
  // ici : ce qui passe devant les guirlandes n'est pas touché.
  function fairyFront(ctx, set, pieces, alpha, night = 1, reach = 1.7) {
    if (!set?.bulbs?.length || alpha < 0.01) return;
    if (set.pieces !== pieces) {
      set.pieces = pieces;
      for (const b of set.bulbs) b.piece = pieces.find((p) => p && b.x >= p.x && b.x < p.x + p.w && b.y >= p.y && b.y < p.y + p.h) || null;
    }
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    for (const b of set.bulbs) {
      const p = b.piece;
      if (!p?.canvas) continue;
      const kx = p.canvas.width / p.w;
      const ky = p.canvas.height / p.h;
      const r = b.r * reach;
      const x0 = Math.max(p.x, b.x - r);
      const y0 = Math.max(p.y, b.y - r);
      const x1 = Math.min(p.x + p.w, b.x + r);
      const y1 = Math.min(p.y + p.h, b.y + r);
      if (x1 <= x0 || y1 <= y0) continue;
      ctx.globalAlpha = alpha * (b.lv ?? 1);
      ctx.drawImage(p.canvas, (x0 - p.x) * kx, (y0 - p.y) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    const strength = 0.75 * clamp(night, 0, 1) * alpha;
    const glowR = set.cell * 2.4;
    for (const b of set.bulbs) {
      const lv = b.lv ?? 1;
      if (lv < 0.05) continue;
      halo(ctx, b.x, b.y, b.color || FAIRY_WARM, lv * strength, Math.max(glowR, b.r * 3.4));
    }
    ctx.restore();
  }

  // ---------- Petits dessins des cadeaux ----------

  // Une boule de neige : la vraie, en relief (vivant.js).
  function snowball(ctx, x, y, r, rot = 0) {
    if (window.WorldVivant) return window.WorldVivant.snowball(ctx, x, y, r, rot);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.6, "#eef3fc");
    g.addColorStop(1, "#b9c9e6");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    sparkle(ctx, x - r * 0.35, y - r * 0.35, r * 0.4, 0.9);
    ctx.restore();
  }

  window.NoelDeco = {
    BULBS, TIERS, TREE_BULBS, CACTUS_BULBS, STAR_Y, glowOf, halo, bulb, strand, setStrand, wire, garland, garlandLights,
    bauble, star, starGlow, present, tree, treeLights, cactus, cactusLights, pile, sadTree, wreath, stocking, buche,
    banner, sandman, snowfall, drawCover, drawCaps, sparkle, snowball, paperFlake, frostPane, poinsettia, clump: (ctx, x, y, r) => clump(ctx, x, y, r),
    fairyBulbs, fairy, fairyFront,
  };
})();
