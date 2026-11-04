/* Kafmonde — dessin « cartoon » commun à toutes les cartes.
   Contours tremblés comme à la main, encre épaisse, ombre et reflet en aplats,
   sol vallonné avec sa lèvre d'herbe, îlots rocheux, nuages, collines.
   Les formes sont des listes de points [x, y] ; on les trace en Path2D. */
(() => {
  "use strict";

  const INK = "#1f1226";
  const TAU = Math.PI * 2;

  // Générateur pseudo-aléatoire : un décor identique à chaque chargement.
  function seeded(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- Géométrie ----------

  // Courbe lisse passant par les points de contrôle (Catmull-Rom), un point tous les ~step px.
  function spline(points, step = 8) {
    const out = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let j = 0; j < n; j += 1) {
        const t = j / n;
        const t2 = t * t;
        const t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(points[points.length - 1].slice());
    return out;
  }

  // Découpe chaque côté d'un polygone en petits morceaux (pour pouvoir les faire trembler).
  function densify(points, step = 14, closed = true) {
    const out = [];
    const count = closed ? points.length : points.length - 1;
    for (let i = 0; i < count; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let j = 0; j < n; j += 1) out.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
    }
    if (!closed) out.push(points[points.length - 1].slice());
    return out;
  }

  // Tremblement doux (basse fréquence) : le trait a l'air tracé à la main, sans être bruité.
  function wobble(points, amp = 1.5, seed = 1, keepEnds = false) {
    const random = seeded(seed);
    const a = random() * TAU;
    const b = random() * TAU;
    const f1 = 0.35 + random() * 0.3;
    const f2 = 0.9 + random() * 0.5;
    return points.map(([x, y], i) => {
      if (keepEnds && (i === 0 || i === points.length - 1)) return [x, y];
      return [x + Math.sin(i * f1 + a) * amp * 0.7 + Math.sin(i * f2 + b) * amp * 0.3, y + Math.cos(i * f1 * 1.1 + b) * amp * 0.7 + Math.sin(i * f2 * 0.8 + a) * amp * 0.3];
    });
  }

  // Coins arrondis à la façon d'un dessin animé (Chaikin).
  function soften(points, passes = 2, closed = true) {
    let current = points;
    for (let p = 0; p < passes; p += 1) {
      const next = closed ? [] : [current[0]];
      const count = closed ? current.length : current.length - 1;
      for (let i = 0; i < count; i += 1) {
        const a = current[i];
        const b = current[(i + 1) % current.length];
        next.push([lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)], [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]);
      }
      if (!closed) next.push(current[current.length - 1]);
      current = next;
    }
    return current;
  }

  // Polygone « dessiné » : côtés découpés, légèrement tremblés, coins adoucis.
  function hand(corners, { amp = 1.4, seed = 1, round = 1, step = 14, closed = true } = {}) {
    return soften(wobble(densify(corners, step, closed), amp, seed, !closed), round, closed);
  }

  // Tube de largeur variable le long d'une ligne (tronc, branche, liane, tuyau).
  function tube(line, w0, w1 = w0) {
    const left = [];
    const right = [];
    line.forEach(([x, y], i) => {
      const prev = line[Math.max(0, i - 1)];
      const next = line[Math.min(line.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const w = lerp(w0, w1, i / (line.length - 1)) / 2;
      left.push([x - (dy / len) * w, y + (dx / len) * w]);
      right.push([x + (dy / len) * w, y - (dx / len) * w]);
    });
    return left.concat(right.reverse());
  }

  function pathOf(points, closed = true) {
    const path = new Path2D();
    points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    if (closed) path.closePath();
    return path;
  }

  function circlesPath(circles) {
    const path = new Path2D();
    for (const [x, y, r] of circles) {
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
    }
    return path;
  }

  const shifted = (path, dx, dy) => {
    const out = new Path2D();
    out.addPath(path, new DOMMatrix().translateSelf(dx, dy));
    return out;
  };

  // ---------- Peinture ----------

  // Forme cartoon : aplat (ou dégradé), croissant d'ombre en bas à droite, reflet en haut à gauche,
  // texture éventuelle, puis contour d'encre un peu plus épais côté ombre.
  // union : la forme est faite de plusieurs morceaux (nuage, feuillage) ; on ne garde que le contour extérieur.
  function paint(ctx, shape, style = {}) {
    const path = shape instanceof Path2D ? shape : pathOf(shape, style.closed !== false);
    const line = style.line ?? 3;
    const ink = style.ink ?? INK;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (style.union && line > 0) {
      ctx.lineWidth = line * 2;
      ctx.strokeStyle = ink;
      ctx.stroke(path);
    }
    if (style.fill) {
      ctx.fillStyle = typeof style.fill === "function" ? style.fill(ctx) : style.fill;
      ctx.fill(path);
    }
    if (style.union && (style.dark || style.light)) {
      // Forme en boules : l'astuce « pair-impair » ferait apparaître les cercles internes,
      // on découpe donc les croissants sur une couche à part.
      ctx.save();
      ctx.clip(path);
      if (style.texture) style.texture(ctx);
      if (style.dark) crescent(ctx, path, -(style.shadow || [5, 6])[0], -(style.shadow || [5, 6])[1], style.dark);
      if (style.light) crescent(ctx, path, (style.shine || [4, 4])[0], (style.shine || [4, 4])[1], style.light);
      ctx.restore();
    } else if (style.dark || style.light || style.texture) {
      ctx.save();
      ctx.clip(path);
      if (style.texture) style.texture(ctx);
      if (style.dark) {
        const [dx, dy] = style.shadow || [5, 6];
        const mask = new Path2D();
        mask.rect(-4000, -4000, 9000, 9000);
        mask.addPath(shifted(path, -dx, -dy));
        ctx.fillStyle = style.dark;
        ctx.fill(mask, "evenodd");
      }
      if (style.light) {
        const [lx, ly] = style.shine || [4, 4];
        const mask = new Path2D();
        mask.rect(-4000, -4000, 9000, 9000);
        mask.addPath(shifted(path, lx, ly));
        ctx.fillStyle = style.light;
        ctx.fill(mask, "evenodd");
      }
      ctx.restore();
    }
    if (!style.union && line > 0) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = line;
      if (style.heavy !== false) {
        ctx.save();
        ctx.translate(0.7, 1.1);
        ctx.stroke(path);
        ctx.restore();
      }
      ctx.stroke(path);
    }
    ctx.restore();
    return path;
  }

  // Couleur partout sauf dans la forme décalée : il reste un croissant sur le bord opposé au décalage.
  let scratch = null;
  function crescent(ctx, path, dx, dy, color) {
    const { width, height } = ctx.canvas;
    if (!scratch) scratch = document.createElement("canvas");
    if (scratch.width !== width || scratch.height !== height) { scratch.width = width; scratch.height = height; }
    const sctx = scratch.getContext("2d");
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, width, height);
    sctx.setTransform(ctx.getTransform());
    sctx.fillStyle = color;
    sctx.fill(path);
    sctx.globalCompositeOperation = "destination-out";
    sctx.fill(shifted(path, dx, dy));
    sctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(scratch, 0, 0);
    ctx.restore();
  }

  // Trait seul (liane, tige, fissure), avec une couleur intérieure optionnelle.
  function stroke(ctx, points, { width = 3, color = INK, inner, innerWidth } = {}) {
    const path = pathOf(points, false);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
    if (inner) {
      ctx.strokeStyle = inner;
      ctx.lineWidth = innerWidth ?? Math.max(1, width - 3);
      ctx.stroke(path);
    }
    ctx.restore();
  }

  function vertical(ctx, y0, y1, stops) {
    const gradient = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(([at, color]) => gradient.addColorStop(at, color));
    return gradient;
  }

  // ---------- Terrain ----------

  // Sol : une courbe gauche → droite. Renvoie les points, la hauteur à une abscisse et les
  // surfaces de marche (petits segments en pente) pour la physique.
  function terrain(points, { solid = true, step = 8, every = 16 } = {}) {
    const samples = spline(points, step).filter((p, i, all) => i === 0 || p[0] > all[i - 1][0]);
    const heightAt = (x) => {
      if (x <= samples[0][0]) return samples[0][1];
      for (let i = 1; i < samples.length; i += 1) {
        if (samples[i][0] >= x) {
          const [x0, y0] = samples[i - 1];
          const [x1, y1] = samples[i];
          return lerp(y0, y1, (x - x0) / (x1 - x0));
        }
      }
      return samples[samples.length - 1][1];
    };
    const surfaces = [];
    const x0 = samples[0][0];
    const x1 = samples[samples.length - 1][0];
    for (let x = x0; x < x1; x += every) {
      const xe = Math.min(x1, x + every);
      // sink : on dessine les pieds un peu enfoncés dans l'herbe, sinon on a l'air de flotter sur la lèvre.
      surfaces.push({ x1: x, x2: xe, y1: heightAt(x), y2: heightAt(xe), solid, sink: 5 });
    }
    return { samples, heightAt, surfaces, x1: x0, x2: x1 };
  }

  // Lèvre d'herbe le long d'une crête : bande verte festonnée, gouttes qui pendent, brins sur le dessus.
  function grassLip(ctx, samples, { seed = 1, thick = 13, colors = GRASS, vines = 0.25, tufts = true } = {}) {
    const random = seeded(seed);
    const top = [];
    const bottom = [];
    for (let i = 0; i < samples.length; i += 2) {
      const [x, y] = samples[i];
      top.push([x, y - 3]);
      const drip = Math.max(0, Math.sin(x / 19 + seed) * 7) + (random() < 0.12 ? 6 + random() * 8 : 0);
      bottom.push([x, y + thick * 0.55 + Math.abs(Math.sin(x / 31 + seed * 2)) * thick * 0.45 + drip]);
    }
    const [lx, ly] = samples[0];
    const [rx, ry] = samples[samples.length - 1];
    const outline = soften([...top, [rx + 2, ry + 4], ...bottom.reverse(), [lx - 2, ly + 4]], 1);
    paint(ctx, outline, { fill: colors.base, dark: colors.dark, light: colors.light, shadow: [0, 6], shine: [0, 4], line: 2.6 });
    // Lianes qui pendent et s'enroulent.
    for (let i = 4; i < samples.length - 4; i += 6) {
      if (random() > vines * 0.35) continue;
      const [x, y] = samples[i];
      const length = 18 + random() * 34;
      const side = random() < 0.5 ? -1 : 1;
      const line = [];
      for (let t = 0; t <= 1.0001; t += 0.1) line.push([x + Math.sin(t * 2.4) * 6 * side, y + 8 + t * length]);
      const end = line[line.length - 1];
      for (let a = 0; a <= 1.6 * Math.PI; a += 0.4) line.push([end[0] + side * (5 - Math.cos(a) * 5) * (1 - a / 12), end[1] + Math.sin(a) * 5]);
      stroke(ctx, line, { width: 4.2, color: INK, inner: colors.base, innerWidth: 2 });
    }
    if (tufts) {
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < samples.length - 1; i += 1) {
        if (random() > 0.22) continue;
        const [x, y] = samples[i];
        const blades = 2 + Math.floor(random() * 3);
        for (let b = 0; b < blades; b += 1) {
          const bx = x + (b - blades / 2) * 3;
          const h = 6 + random() * 8;
          const lean = (random() - 0.5) * 6;
          ctx.beginPath();
          ctx.moveTo(bx, y - 1);
          ctx.quadraticCurveTo(bx + lean * 0.3, y - h * 0.6, bx + lean, y - h);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.2;
          ctx.stroke();
          ctx.strokeStyle = colors.light;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  const GRASS = { base: "#5fc23a", dark: "#2f8a2a", light: "#a6ea5a" };
  const DIRT = { top: "#e2a556", bottom: "#a8642e", dark: "rgba(110, 50, 20, .45)", light: "rgba(255, 220, 150, .5)" };

  // Masse de terre sous une crête (jusqu'en bas de l'écran) : strates, cailloux, gemmes, puis l'herbe.
  function ground(ctx, land, { seed = 1, bottom = 760, dirt = DIRT, grass = GRASS, gems = true, lip = true, vines = 0.25 } = {}) {
    const random = seeded(seed);
    const { samples } = land;
    const minY = Math.min(...samples.map((p) => p[1]));
    const body = [...samples, [samples[samples.length - 1][0] + 30, bottom], [samples[0][0] - 30, bottom]];
    paint(ctx, body, {
      fill: (c) => vertical(c, minY, bottom, [[0, dirt.top], [1, dirt.bottom]]),
      dark: dirt.dark,
      shadow: [0, -10],
      line: 3,
      texture: (c) => {
        // Strates qui suivent la pente.
        for (const depth of [36, 74, 120, 175]) {
          let open = false;
          c.beginPath();
          for (let i = 0; i < samples.length; i += 1) {
            const [x, y] = samples[i];
            const gap = Math.sin(x / 47 + depth) > 0.35;
            if (gap) { open = false; continue; }
            const yy = y + depth + Math.sin(x / 29 + depth) * 4;
            if (!open) { c.moveTo(x, yy); open = true; } else c.lineTo(x, yy);
          }
          c.strokeStyle = "rgba(120, 60, 25, .35)";
          c.lineWidth = 2;
          c.stroke();
        }
        // Cailloux et gemmes incrustés.
        const count = Math.round(samples.length / 6);
        for (let i = 0; i < count; i += 1) {
          const s = samples[Math.floor(random() * samples.length)];
          const x = s[0] + (random() - 0.5) * 20;
          const y = s[1] + 24 + random() * (bottom - s[1] - 30);
          if (gems && random() < 0.18) gem(c, x, y, 5 + random() * 4, GEMS[Math.floor(random() * GEMS.length)]);
          else pebble(c, x, y, 4 + random() * 7, seed + i);
        }
      },
    });
    if (lip) grassLip(ctx, samples, { seed: seed + 7, colors: grass, vines });
  }

  const GEMS = ["#5ad7ff", "#ff6a8e", "#ffd23e", "#9b7bff", "#53e0a1"];

  function pebble(ctx, x, y, r, seed = 1) {
    const random = seeded(seed * 13 + 5);
    const points = [];
    for (let a = 0; a < TAU; a += TAU / 7) {
      const rr = r * (0.75 + random() * 0.4);
      points.push([x + Math.cos(a) * rr * 1.25, y + Math.sin(a) * rr * 0.85]);
    }
    paint(ctx, soften(points, 2), { fill: "#c9b49a", dark: "#8f7a62", light: "#efe2cf", shadow: [2, 2], shine: [1.5, 1.5], line: 2 });
  }

  function gem(ctx, x, y, r, color) {
    const points = [[x, y - r * 1.2], [x + r, y - r * 0.2], [x + r * 0.6, y + r], [x - r * 0.6, y + r], [x - r, y - r * 0.2]];
    paint(ctx, points, { fill: color, dark: "rgba(0,0,30,.28)", light: "rgba(255,255,255,.7)", shadow: [2, 2], shine: [2, 2], line: 2, heavy: false });
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.4, r * 0.18, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Îlot rocheux flottant : dessus = courbe, dessous qui s'affine en pointe, avec des trous.
  // Renvoie les surfaces (traversables par en dessous).
  function islandShape(topPoints, depth, seed = 1) {
    const random = seeded(seed);
    const top = spline(topPoints, 8);
    const x0 = top[0][0];
    const x1 = top[top.length - 1][0];
    const under = [];
    const steps = Math.max(6, Math.round((x1 - x0) / 18));
    for (let i = steps; i >= 0; i -= 1) {
      const t = i / steps;
      const x = lerp(x0, x1, t) + (random() - 0.5) * 6;
      const sag = Math.pow(Math.sin(Math.PI * t), 0.75) * depth * (0.85 + random() * 0.3);
      const y = lerp(top[0][1], top[top.length - 1][1], t) + 10 + sag;
      under.push([x, y]);
    }
    return { top, under };
  }

  function island(ctx, topPoints, depth, { seed = 1, rock = ROCK, grass = GRASS, holes = true, vines = 0.5 } = {}) {
    const { top, under } = islandShape(topPoints, depth, seed);
    const random = seeded(seed + 3);
    const outline = soften([...top, ...under], 1);
    paint(ctx, outline, {
      fill: (c) => vertical(c, top[0][1], top[0][1] + depth, [[0, rock.top], [1, rock.bottom]]),
      dark: rock.dark,
      light: rock.light,
      shadow: [6, 8],
      line: 3,
      texture: (c) => {
        if (!holes) return;
        const x0 = top[0][0];
        const x1 = top[top.length - 1][0];
        const count = Math.max(2, Math.round((x1 - x0) / 60));
        for (let i = 0; i < count; i += 1) {
          const x = lerp(x0 + 20, x1 - 20, (i + 0.5) / count) + (random() - 0.5) * 16;
          const y = top[0][1] + 24 + random() * depth * 0.45;
          const r = 4 + random() * 6;
          c.beginPath();
          c.ellipse(x, y, r * 1.3, r, 0, 0, TAU);
          c.fillStyle = rock.hole;
          c.fill();
          c.beginPath();
          c.ellipse(x + 1.5, y + 1.5, r * 1.3, r, 0, 0, Math.PI);
          c.strokeStyle = rock.light;
          c.lineWidth = 2;
          c.stroke();
        }
      },
    });
    grassLip(ctx, top, { seed: seed + 11, colors: grass, vines, thick: 11 });
    return top;
  }

  const ROCK = { top: "#e7b066", bottom: "#b76f33", dark: "rgba(110, 50, 20, .45)", light: "rgba(255, 228, 170, .55)", hole: "#7a3f1c" };

  // Surfaces de marche d'une crête (îlot, branche, toit).
  function ledge(points, { solid = false, every = 14 } = {}) {
    return terrain(points, { solid, every }).surfaces;
  }

  // ---------- Ciel ----------

  // Nuage cartoon : boules fusionnées, contour coloré (pas noir), ombre bleutée dessous.
  function cloudShape(x, y, s, seed = 1) {
    const random = seeded(seed);
    const circles = [];
    const n = 4 + Math.floor(random() * 3);
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const r = (16 + Math.sin(t * Math.PI) * 18 + random() * 6) * s;
      circles.push([x + (t - 0.5) * 120 * s, y - Math.sin(t * Math.PI) * 10 * s + random() * 4 * s, r]);
    }
    circles.push([x, y + 8 * s, 30 * s]);
    return circles;
  }

  // Dessin mis en cache (à la résolution de l'écran) pour ce qui bouge sans changer de forme.
  const sprites = new Map();
  function sprite(ctx, key, w, h, draw) {
    const ratio = ctx.getTransform().a;
    const id = `${key}@${ratio}`;
    let canvas = sprites.get(id);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w * ratio);
      canvas.height = Math.ceil(h * ratio);
      const g = canvas.getContext("2d");
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(g);
      sprites.set(id, canvas);
    }
    return canvas;
  }

  function cloud(ctx, x, y, s, { seed = 1, fill = "#ffffff", dark = "rgba(150, 175, 230, .55)", ink = "rgba(70, 100, 170, .55)", line = 2.5 } = {}) {
    const w = 230 * s;
    const h = 130 * s;
    const image = sprite(ctx, `cloud-${seed}-${s}-${fill}-${dark}-${ink}`, w, h, (g) => {
      paint(g, circlesPath(cloudShape(w / 2, h * 0.6, s, seed)), { fill, dark, shadow: [6 * s, 9 * s], ink, line, union: true });
    });
    ctx.drawImage(image, x - w / 2, y - h * 0.6, w, h);
  }

  // Collines en couches avec un contour doux.
  function hills(ctx, points, { fill, dark, ink = "rgba(30, 60, 30, .45)", line = 2.5, bottom = 760 }) {
    const top = spline(points, 10);
    const body = [...top, [top[top.length - 1][0], bottom], [top[0][0], bottom]];
    paint(ctx, body, { fill, dark, shadow: [0, -14], ink, line, heavy: false });
    return top;
  }

  // Petit sapin ou arbre rond posé sur une colline lointaine.
  function tinyTree(ctx, x, y, s, kind, colors = { leaf: "#3f9a3a", dark: "#2a6e2a", trunk: "#6b4425" }) {
    ctx.save();
    ctx.fillStyle = colors.trunk;
    ctx.fillRect(x - 1.5 * s, y - 6 * s, 3 * s, 6 * s);
    if (kind === "pine") {
      paint(ctx, [[x, y - 34 * s], [x + 9 * s, y - 6 * s], [x - 9 * s, y - 6 * s]], { fill: colors.leaf, dark: colors.dark, shadow: [3 * s, 0], line: 1.5, ink: "rgba(20,40,20,.6)", heavy: false });
    } else {
      paint(ctx, circlesPath([[x, y - 14 * s, 8 * s], [x - 6 * s, y - 9 * s, 6 * s], [x + 6 * s, y - 9 * s, 6 * s]]), { fill: colors.leaf, dark: colors.dark, shadow: [3 * s, 3 * s], line: 1.5, ink: "rgba(20,40,20,.6)", union: true });
    }
    ctx.restore();
  }

  // ---------- Bois, tuiles, fenêtres ----------

  // Planches dans une forme (lignes parallèles un peu irrégulières + nœuds).
  function planks(ctx, x0, x1, y0, y1, { gap = 16, vertical: upright = true, color = "rgba(70, 35, 15, .45)", seed = 1 } = {}) {
    const random = seeded(seed);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    if (upright) {
      for (let x = x0 + gap; x < x1; x += gap + (random() - 0.5) * 3) {
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.quadraticCurveTo(x + (random() - 0.5) * 4, (y0 + y1) / 2, x + (random() - 0.5) * 3, y1);
        ctx.stroke();
        if (random() < 0.35) {
          ctx.beginPath();
          ctx.ellipse(x - gap / 2, lerp(y0, y1, random()), 2.5, 1.5, 0, 0, TAU);
          ctx.stroke();
        }
      }
    } else {
      for (let y = y0 + gap; y < y1; y += gap + (random() - 0.5) * 3) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.quadraticCurveTo((x0 + x1) / 2, y + (random() - 0.5) * 4, x1, y + (random() - 0.5) * 3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Tuiles arrondies en écailles (à appeler dans un clip de toit).
  function tiles(ctx, x0, x1, y0, y1, { size = 14, color = "rgba(0,0,0,.25)", light = "rgba(255,255,255,.25)" } = {}) {
    ctx.save();
    ctx.lineWidth = 2;
    for (let y = y0, row = 0; y < y1 + size; y += size * 0.75, row += 1) {
      for (let x = x0 - size + (row % 2) * size / 2; x < x1 + size; x += size) {
        ctx.beginPath();
        ctx.arc(x + size / 2, y, size / 2, 0, Math.PI);
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + size / 2, y + 2, size / 2 - 3, Math.PI * 0.15, Math.PI * 0.55);
        ctx.strokeStyle = light;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Fenêtre de travers : cadre, vitre (allumée ou non), croisillon, reflet.
  function windowPane(ctx, corners, { lit = false, frame = "#7a4a2a", glass, seed = 1 } = {}) {
    const outer = hand(corners, { amp: 0.8, seed, round: 1, step: 10 });
    paint(ctx, outer, { fill: frame, dark: "rgba(0,0,0,.25)", shadow: [3, 3], line: 2.6 });
    const cx = corners.reduce((s, p) => s + p[0], 0) / corners.length;
    const cy = corners.reduce((s, p) => s + p[1], 0) / corners.length;
    const inner = corners.map(([x, y]) => [lerp(x, cx, 0.2), lerp(y, cy, 0.2)]);
    const pane = paint(ctx, hand(inner, { amp: 0.5, seed: seed + 1, round: 1, step: 10 }), {
      fill: glass || (lit ? "#ffe08a" : "#5f86c9"),
      light: lit ? "rgba(255,255,255,.6)" : "rgba(200,230,255,.6)",
      shine: [3, 3],
      dark: lit ? "rgba(255,140,40,.45)" : "rgba(20,30,80,.45)",
      shadow: [3, 3],
      line: 2,
      heavy: false,
    });
    ctx.save();
    ctx.clip(pane);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    const top = [lerp(inner[0][0], inner[1][0], 0.5), lerp(inner[0][1], inner[1][1], 0.5)];
    const bottom = [lerp(inner[3][0], inner[2][0], 0.5), lerp(inner[3][1], inner[2][1], 0.5)];
    const left = [lerp(inner[0][0], inner[3][0], 0.5), lerp(inner[0][1], inner[3][1], 0.5)];
    const right = [lerp(inner[1][0], inner[2][0], 0.5), lerp(inner[1][1], inner[2][1], 0.5)];
    ctx.beginPath();
    ctx.moveTo(...top);
    ctx.lineTo(...bottom);
    ctx.moveTo(...left);
    ctx.lineTo(...right);
    ctx.stroke();
    ctx.restore();
    if (lit) {
      ctx.save();
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
      glow.addColorStop(0, "rgba(255, 210, 120, .28)");
      glow.addColorStop(1, "rgba(255, 210, 120, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 60, cy - 60, 120, 120);
      ctx.restore();
    }
  }

  // Texte peint à la main sur une enseigne (contour d'encre, léger tremblé lettre par lettre).
  function signText(ctx, text, x, y, { size = 24, color = "#fff6d8", ink = INK, font = '"Monde Oswald", Impact, sans-serif', tilt = 0, seed = 1, line } = {}) {
    const random = seeded(seed);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.font = `700 ${size}px ${font}`;
    ctx.textBaseline = "middle";
    const widths = [...text].map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0);
    let cursor = -total / 2;
    [...text].forEach((ch, i) => {
      const dy = (random() - 0.5) * size * 0.08;
      const rot = (random() - 0.5) * 0.08;
      ctx.save();
      ctx.translate(cursor + widths[i] / 2, dy);
      ctx.rotate(rot);
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = line ?? Math.max(3, size * 0.16);
      ctx.strokeStyle = ink;
      ctx.strokeText(ch, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      cursor += widths[i];
    });
    ctx.restore();
  }

  window.Ink = {
    INK, GRASS, DIRT, ROCK, GEMS, seeded, lerp, spline, densify, wobble, soften, hand, tube, pathOf, circlesPath,
    paint, stroke, vertical, terrain, ledge, ground, grassLip, pebble, gem, islandShape, island,
    cloud, cloudShape, sprite, crescent, hills, tinyTree, planks, tiles, windowPane, signText,
  };
})();
