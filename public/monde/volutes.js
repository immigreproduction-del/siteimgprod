/* Kafmonde — les volutes : la fumée, la vapeur et la poussière qui flottent, les mêmes partout (cheminées, trains, jets,
   pipe du docteur, foudre…). Des bosses fondues, éclairées d'en haut, qui gonflent puis s'effilochent en vieillissant.
   Chaque nuage est peint une fois (par couleur, forme et âge), puis posé en image.
   draw(ctx, x, y, r, alpha, "r, g, b", graine, âge de 0 à 1). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SIZE = 128, HALF = SIZE / 2, SHAPES = 4, AGES = 6;
  const MOST = 420;              // images gardées ; les plus vieilles s'en vont
  const kept = new Map();
  const dice = (seed) => { let n = seed * 7919 + 13; return () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }; };

  function paint(rgb, shape, age) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const c = canvas.getContext("2d");
    const [r, g, b] = rgb.split(",").map(Number);
    const tone = (k, cool = 0) => (k > 0
      ? [r, g, b].map((v) => Math.round(v + (255 - v) * k))
      : [r * (1 + k), g * (1 + k), Math.min(255, b * (1 + k + cool))].map(Math.round)).join(", ");
    const light = tone(0.55), mid = `${r}, ${g}, ${b}`, dark = tone(-0.3, 0.12), rim = tone(-0.46, 0.16);
    const roll = dice(shape + 5);
    // Un cœur, et des bosses autour, plus petites vers le bas.
    const lumps = [{ x: HALF, y: HALF + 3, r: 24 }];
    for (let i = 0; i < 8; i += 1) {
      const a = (i + roll() * 0.7) / 8 * TAU;
      const far = 17 + roll() * 9;
      lumps.push({ x: HALF + Math.cos(a) * far * 1.12, y: HALF + 2 + Math.sin(a) * far * 0.86, r: 12 + roll() * 8 - Math.max(0, Math.sin(a)) * 3 });
    }
    const blob = (x, y, size, color, alpha, hard) => {
      const fill = c.createRadialGradient(x, y, 0, x, y, size);
      fill.addColorStop(0, `rgba(${color}, ${alpha})`);
      if (hard) fill.addColorStop(hard, `rgba(${color}, ${alpha})`);
      fill.addColorStop(1, `rgba(${color}, 0)`);
      c.fillStyle = fill;
      c.beginPath(); c.arc(x, y, size, 0, TAU); c.fill();
    };
    // Plus il est vieux, plus ses bords sont flous.
    const k = age / (AGES - 1), hard = 0.6 - k * 0.55;
    for (const l of lumps) blob(l.x, l.y + 1.2, l.r * 1.13, rim, 0.42 * (1 - k), hard);
    for (const l of lumps) blob(l.x, l.y, l.r * 1.07, mid, 1, hard);
    c.globalCompositeOperation = "source-atop";
    const under = c.createLinearGradient(0, HALF - 14, 0, HALF + 36);
    under.addColorStop(0, `rgba(${dark}, 0)`); under.addColorStop(1, `rgba(${dark}, ${0.8 - k * 0.35})`);
    c.fillStyle = under; c.fillRect(0, 0, SIZE, SIZE);
    // Un creux d'ombre sous chaque bosse, sa lumière en haut à gauche.
    for (const l of lumps.slice(1)) blob(l.x + l.r * 0.3, l.y + l.r * 0.55, l.r * 0.75, dark, 0.22 * (1 - k * 0.7), 0);
    for (const l of lumps) blob(l.x - l.r * 0.28, l.y - l.r * 0.36, l.r * 0.95, light, 0.62 - k * 0.3, 0);
    // Il s'use par les bords : le tour s'efface, et une ou deux trouées s'ouvrent vers la fin.
    if (k > 0) {
      c.globalCompositeOperation = "destination-out";
      for (const l of lumps.slice(1)) {
        const dx = l.x - HALF, dy = l.y - HALF, far = Math.hypot(dx, dy) || 1, out = 1.35 - k * 0.45 + roll() * 0.2;
        blob(HALF + dx * out + dx / far * 9, HALF + dy * out + dy / far * 9, l.r * (0.6 + k * 0.75), "0, 0, 0", 0.35 + k * 0.5, 0);
      }
      if (k > 0.55) blob(HALF + (roll() - 0.5) * 26, HALF + (roll() - 0.3) * 18, 26 * k, "0, 0, 0", k * 0.6, 0);
    }
    return canvas;
  }
  function image(rgb, shape, age) {
    const key = `${rgb}|${shape}|${age}`;
    let img = kept.get(key);
    if (!img) {
      if (kept.size >= MOST) kept.delete(kept.keys().next().value);
      kept.set(key, (img = paint(rgb, shape, age)));
    }
    return img;
  }

  function draw(ctx, x, y, r, alpha, rgb = "240, 240, 248", seed = 0, age = 0) {
    if (!(alpha > 0.01) || r < 0.5) return;
    const n = Math.abs(Math.floor(seed));
    const at = clamp(age, 0, 1) * (AGES - 1), i = Math.min(AGES - 1, Math.floor(at)), mix = at - i;
    const w = r * 2.7, before = ctx.globalAlpha;
    ctx.save();
    ctx.translate(x, y);
    // Il roule doucement sur lui-même, sans que sa lumière passe dessous.
    ctx.rotate(((n % 7) / 7 - 0.5) * 0.5 + (n % 2 ? 1 : -1) * age * 0.45);
    ctx.scale(1, 0.94 + (n % 3) * 0.05);
    ctx.globalAlpha = Math.min(1, before * alpha) * (1 - mix * 0.5);
    ctx.drawImage(image(rgb, n % SHAPES, i), -w / 2, -w / 2, w, w);
    if (i < AGES - 1 && mix > 0.05) { ctx.globalAlpha = Math.min(1, before * alpha) * mix * 0.65; ctx.drawImage(image(rgb, n % SHAPES, i + 1), -w / 2, -w / 2, w, w); }
    ctx.restore();
  }

  // Un petit éclat en vol, étiré dans le sens de sa course : une goutte et son reflet ("drop"), une
  // étincelle à cœur clair ("spark"), une miette de neige cabossée ("snow"). color : "r, g, b".
  function fly(ctx, kind, x, y, r, vx, vy, alpha, color) {
    if (!(alpha > 0.01) || !(r > 0.15)) return;
    const speed = Math.hypot(vx, vy);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = `rgb(${color})`;
    ctx.beginPath();
    if (kind === "spark") {
      const long = r * (2 + Math.min(4, speed / 60));
      ctx.moveTo(r, 0);
      ctx.quadraticCurveTo(0, -r * 1.1, -long, 0);
      ctx.quadraticCurveTo(0, r * 1.1, r, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.7, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#fffbe0";
    } else if (kind === "snow") {
      // Un petit amas : trois boules collées, et un peu d'ombre bleue dessous.
      const lump = (k) => { ctx.beginPath(); for (const [px, py, pr] of [[0.3, -0.1, 0.78], [-0.45, 0.2, 0.62], [0, -0.5, 0.5]]) { ctx.moveTo(px * r + pr * r * k, py * r); ctx.arc(px * r, py * r, pr * r * k, 0, Math.PI * 2); } };
      lump(1.14); ctx.fillStyle = "rgba(150, 172, 220, .55)"; ctx.fill();
      lump(0.95); ctx.fillStyle = `rgb(${color})`;
    } else {
      const long = r * (1.1 + Math.min(1.1, speed / 260));
      ctx.moveTo(r * 0.9, 0);
      ctx.bezierCurveTo(r * 0.9, -r, -r * 0.2, -r * 0.8, -long * 1.3, 0);
      ctx.bezierCurveTo(-r * 0.2, r * 0.8, r * 0.9, r, r * 0.9, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.25, -r * 0.25, r * 0.35, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, .85)";
    }
    ctx.fill();
    ctx.restore();
  }

  window.WorldVolutes = { draw, fly };
})();
