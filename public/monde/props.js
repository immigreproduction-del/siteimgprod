/* Monde 2D — accessoires communs à toutes les cartes : bois (poteaux, planches, rambardes,
   échelles), panneaux de direction, petites bêtes (oiseau perché, papillons), notes de musique,
   éclats, et l'eau animée (surface, ronds autour des nageurs, éclaboussures). */
(() => {
  "use strict";

  const Ink = window.Ink;
  const { INK, paint, hand, stroke, vertical, lerp } = Ink;
  const TAU = Math.PI * 2;

  // ---------- Bois ----------

  const WOOD = { fill: "#b9773e", dark: "rgba(90, 40, 10, .45)", light: "rgba(255, 210, 150, .45)" };

  function post(ctx, x, top, bottom, w = 12, seed = 1, fill = "#8f5428") {
    paint(ctx, hand([[x - w / 2, top], [x + w / 2, top - 1], [x + w / 2 + 1, bottom], [x - w / 2 - 1, bottom]], { seed, amp: 0.8 }), { ...WOOD, fill, shadow: [4, 0], shine: [3, 0], line: 2.6 });
  }

  // Planche épaisse posée de (x1, y1) à (x2, y2), dessus = ligne de marche.
  function board(ctx, x1, y1, x2, y2, thick = 12, seed = 1, colors = WOOD) {
    const shape = hand([[x1, y1], [x2, y2], [x2 + 2, y2 + thick], [x1 - 2, y1 + thick]], { seed, amp: 1, step: 16 });
    paint(ctx, shape, { ...colors, shadow: [0, 5], shine: [0, 3], line: 2.8 });
    Ink.planks(ctx, Math.min(x1, x2), Math.max(x1, x2), y1 + 3, y1 + thick - 2, { gap: 28, seed, color: "rgba(80, 35, 10, .35)" });
  }

  function railing(ctx, x1, x2, y, h = 26, seed = 1) {
    for (let x = x1 + 4; x <= x2 - 2; x += (x2 - x1 - 6) / Math.round((x2 - x1) / 18)) post(ctx, x, y - h, y + 2, 6, seed + x);
    board(ctx, x1 - 4, y - h - 6, x2 + 4, y - h - 4, 7, seed + 3);
  }

  function ladder(ctx, x1, y1, x2, y2, { rung = "#c98a4a", rail = "#a8692f" } = {}) {
    for (let y = y1 + 14; y < y2 - 4; y += 18) {
      const t = (y - y1) / (y2 - y1);
      stroke(ctx, [[lerp(x1, x1 - 3, t), y], [lerp(x2, x2 - 2, t), y + 1]], { width: 5.5, color: INK, inner: rung, innerWidth: 2.6 });
    }
    stroke(ctx, [[x1, y1], [x1 - 3, y2]], { width: 7, color: INK, inner: rail, innerWidth: 3.6 });
    stroke(ctx, [[x2, y1 + 2], [x2 - 2, y2]], { width: 7, color: INK, inner: rail, innerWidth: 3.6 });
  }

  // Échelle de corde : deux cordes qui pendent et des barreaux de bois, légèrement bombés.
  function ropeLadder(ctx, x1, y1, x2, y2, sway = 0) {
    const bend = (y) => Math.sin(((y - y1) / (y2 - y1)) * Math.PI) * sway;
    for (let y = y1 + 12; y < y2 - 4; y += 17) stroke(ctx, [[x1 + bend(y), y], [x2 + bend(y), y + 1]], { width: 5.5, color: INK, inner: "#b77a3e", innerWidth: 2.6 });
    for (const x of [x1, x2]) {
      const line = [];
      for (let y = y1; y <= y2; y += 10) line.push([x + bend(y), y]);
      stroke(ctx, line, { width: 4.4, color: INK, inner: "#e2c28f", innerWidth: 2.2 });
    }
  }

  // Panneau de direction planté dans le sol : une flèche par lieu voisin (dir -1 gauche, 1 droite).
  function signpost(ctx, x, ground, arrows, { seed = 1, font = '"Monde Oswald", Impact, sans-serif' } = {}) {
    post(ctx, x, ground - 34 - arrows.length * 30, ground + 4, 9, seed);
    arrows.forEach(({ text, dir, color = "#f3dcae" }, i) => {
      const y = ground - 52 - i * 30;
      const w = 18 + text.length * 7.6;
      const x0 = dir > 0 ? x - 8 : x + 8;
      const x1 = x0 + dir * w;
      const shape = hand([[x0, y - 11], [x1, y - 11 + (i % 2 ? 1 : -1)], [x1 + dir * 12, y], [x1, y + 11], [x0, y + 11]], { seed: seed + i * 7, amp: 0.7, step: 14 });
      paint(ctx, shape, { fill: color, dark: "rgba(110, 60, 20, .35)", light: "rgba(255, 255, 255, .5)", shadow: [0, 3], shine: [0, 2], line: 2.4 });
      ctx.save();
      ctx.fillStyle = INK;
      ctx.font = `700 13px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, (x0 + x1) / 2 + dir * 3, y + 1);
      ctx.restore();
    });
  }

  // ---------- Petits effets ----------

  function note(ctx, x, y, alpha, i) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 1.4));
    ctx.translate(x, y);
    ctx.rotate(Math.sin(i * 2.3) * 0.25);
    ctx.fillStyle = ["#ff5c8a", "#ffd23e", "#8e69ff", "#62d9ff"][i % 4];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 4.5, -0.4, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, -2);
    ctx.lineTo(5, -18);
    ctx.quadraticCurveTo(10, -14, 13, -10);
    ctx.stroke();
    ctx.restore();
  }

  function sparkle(ctx, x, y, r, color = "#fffbe0") {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const rr = i % 2 ? r * 0.25 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Quelqu'un à moins de r du point (x, y) (on vise le milieu du corps) ?
  function near(crowd, x, y, r) {
    for (const person of crowd) if (Math.hypot(person.body.x - x, person.body.y - 30 - y) < r) return person;
    return null;
  }

  function butterfly(ctx, x, y, color, t, vx) {
    const flap = Math.abs(Math.sin(t * 18 + x));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(vx < 0 ? -1 : 1, 1);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, 0.4 + flap * 0.6);
      ctx.beginPath();
      ctx.ellipse(side * 5, -4, 6, 8, side * 0.5, 0, TAU);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = INK;
    ctx.fillRect(-1, -6, 2, 10);
    ctx.restore();
  }

  // Oiseau (posé ou en vol), le bec du côté où il regarde (face -1 gauche, 1 droite).
  function bird(ctx, x, y, flying, t, { body = "#3a3f8f", wing = "#5a60b8", beak = "#ffb13b", face = -1 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (face > 0) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 7, 0, 0, TAU);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.lineTo(-15, -3);
    ctx.lineTo(-9, 2);
    ctx.fillStyle = beak;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4, -2, 1.6, 0, TAU);
    ctx.fillStyle = "#fff";
    ctx.fill();
    const flap = flying ? Math.sin(t * 22) * 9 : 0;
    ctx.beginPath();
    ctx.moveTo(-1, -2);
    ctx.quadraticCurveTo(6, -10 - flap, 11, -2 - flap * 0.4);
    ctx.quadraticCurveTo(6, 2, -1, -2);
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.stroke();
    if (!flying) {
      ctx.beginPath();
      ctx.moveTo(-2, 6);
      ctx.lineTo(-2, 10);
      ctx.moveTo(3, 6);
      ctx.lineTo(3, 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Oiseau perché : s'envole quand quelqu'un approche, revient se poser plus tard.
  function perchedBird(home, { flee = [180, -120], back = [-30, 80], scare = 120, face = -1, colors } = {}) {
    const state = { x: home[0], y: home[1], mode: "perched", since: 0, vx: 0, vy: 0 };
    return {
      update(dt, t, crowd) {
        if (state.mode === "perched" && near(crowd, home[0], home[1], scare)) {
          state.mode = "flying";
          window.WorldSound?.play("flap", { x: home[0], y: home[1] });
          state.since = t;
          [state.vx, state.vy] = flee;
        }
        if (state.mode === "flying") {
          state.vy += 20 * dt;
          state.x += state.vx * dt;
          state.y += state.vy * dt + Math.sin(t * 12) * 0.6;
          if (t - state.since > 9 && !near(crowd, home[0], home[1], scare * 1.3)) {
            state.mode = "returning";
            [state.x, state.y] = back;
          }
        } else if (state.mode === "returning") {
          state.x += (home[0] - state.x) * Math.min(1, dt * 1.2);
          state.y += (home[1] - state.y) * Math.min(1, dt * 1.2);
          if (Math.hypot(state.x - home[0], state.y - home[1]) < 2) state.mode = "perched";
        }
      },
      draw(ctx, t) {
        if (state.x < -60 || state.x > 1340 || state.y < -60) return;
        const facing = state.mode === "perched" ? face : state.mode === "returning" ? Math.sign(home[0] - state.x) || face : Math.sign(state.vx) || face;
        bird(ctx, state.x, state.y, state.mode !== "perched", t, { ...colors, face: facing });
      },
    };
  }

  // ---------- Eau ----------

  // Surface ondulée d'une zone d'eau à l'instant t (wave = amplitude des vagues).
  const surface = (zone, x, t, wave = 1) => zone.y + (Math.sin(x / 26 + t * 2.2) * 1.6 + Math.sin(x / 11 - t * 3.1) * 0.6) * wave;

  const splashLists = new WeakMap();
  // Eau dessinée devant les personnages : on voit ceux qui nagent à travers. bed = points du fond
  // (de gauche à droite), colors = [haut, bas] de la transparence.
  function water(ctx, t, dt, crowd, zone, bed, { wave = 1, colors = ["rgba(90, 200, 230, .62)", "rgba(30, 110, 160, .82)"], line = "rgba(230, 250, 255, .9)", glints = 6 } = {}) {
    const top = (x) => surface(zone, x, t, wave);
    // Fond à l'abscisse x (interpolé entre les points du fond), ou le bas de la zone s'il n'y en a pas.
    const bedAt = (x) => {
      for (let i = 1; i < bed.length; i += 1) {
        if (bed[i][0] >= x && bed[i - 1][0] <= x) return lerp(bed[i - 1][1], bed[i][1], (x - bed[i - 1][0]) / (bed[i][0] - bed[i - 1][0] || 1));
      }
      return zone.bottom;
    };
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(zone.x1, top(zone.x1));
    for (let x = zone.x1; x <= zone.x2; x += 6) ctx.lineTo(x, top(x));
    ctx.lineTo(zone.x2, top(zone.x2));
    ctx.lineTo(zone.x2, Math.max(top(zone.x2), Math.min(zone.bottom, bedAt(zone.x2))));
    bed.filter(([x]) => x > zone.x1 && x < zone.x2).reverse().forEach(([x, y]) => ctx.lineTo(x, Math.max(top(x), Math.min(zone.bottom, y))));
    ctx.lineTo(zone.x1, Math.max(top(zone.x1), Math.min(zone.bottom, bedAt(zone.x1))));
    ctx.closePath();
    ctx.fillStyle = vertical(ctx, zone.y, zone.bottom, [[0, colors[0]], [1, colors[1]]]);
    ctx.fill();
    ctx.restore();
    // Ligne de surface claire.
    ctx.beginPath();
    for (let x = zone.x1 + 4; x <= zone.x2 - 4; x += 6) (x === zone.x1 + 4 ? ctx.moveTo(x, top(x)) : ctx.lineTo(x, top(x)));
    ctx.strokeStyle = line;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Reflets qui glissent.
    const span = Math.max(1, zone.x2 - zone.x1 - 60);
    for (let i = 0; i < glints; i += 1) {
      const x = zone.x1 + 30 + ((t * 14 + i * 53) % span);
      ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.fillRect(x, top(x) + 8 + (i % 3) * 7, 12 + (i % 2) * 8, 1.6);
    }
    // Ronds autour de ceux qui nagent, éclaboussures à l'entrée dans l'eau.
    let splashes = splashLists.get(zone);
    if (!splashes) splashLists.set(zone, (splashes = []));
    for (const person of crowd) {
      const b = person.body;
      if (b.x < zone.x1 || b.x > zone.x2) continue;
      if (b.swim || (b.y > zone.y && b.ground && b.y < zone.bottom)) {
        const r = 18 + ((t * 30) % 14);
        ctx.beginPath();
        ctx.ellipse(b.x, top(b.x) + 1, r, 3, 0, 0, TAU);
        ctx.strokeStyle = `rgba(255,255,255,${0.55 - (r - 18) / 30})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      if (b.splashed && b.splashed !== person.splashSeen) {
        person.splashSeen = b.splashed;
        const strength = Math.min(1.6, 0.7 + Math.abs(b.vy) / 600);
        for (let i = 0; i < 12; i += 1) splashes.push({ x: b.x + (Math.random() - 0.5) * 16, y: top(b.x), vx: (Math.random() - 0.5) * 240, vy: (-150 - Math.random() * 220) * strength, life: 0.8 });
      }
    }
    for (let i = splashes.length - 1; i >= 0; i -= 1) {
      const s = splashes[i];
      s.life -= dt;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0 || (s.vy > 0 && s.y > top(s.x) + 4)) { splashes.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.6, 0, TAU);
      ctx.fillStyle = `rgba(220, 245, 255, ${Math.min(1, s.life * 2)})`;
      ctx.fill();
    }
  }

  window.Props = { WOOD, post, board, railing, ladder, ropeLadder, signpost, note, sparkle, near, butterfly, bird, perchedBird, surface, water };
})();
