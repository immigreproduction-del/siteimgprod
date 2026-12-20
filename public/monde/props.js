/* Monde 2D — accessoires communs à toutes les cartes : bois (poteaux, planches, rambardes,
   échelles), panneaux de direction, petites bêtes (oiseau perché, papillons), notes de musique,
   éclats. */
(() => {
  "use strict";

  const Ink = window.Ink;
  const { INK, paint, hand, stroke, lerp } = Ink;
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

  // Papillon et oiseau : dessinés par faune.js (les animaux v2).
  function butterfly(ctx, x, y, color, t, vx) {
    window.Faune.butterfly(ctx, x, y, { color, t, dir: vx < 0 ? -1 : 1, seed: x * 0.01 });
  }

  // Oiseau (posé ou en vol), le bec du côté où il regarde (face -1 gauche, 1 droite).
  function bird(ctx, x, y, flying, t, { body = "#3a3f8f", wing = "#5a60b8", beak = "#ffb13b", face = -1 } = {}) {
    window.Faune.bird(ctx, x, y, { t, flying, face, body, wing, beak, phase: x * 0.01 });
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

  window.Props = { WOOD, post, board, railing, ladder, ropeLadder, signpost, note, sparkle, near, butterfly, bird, perchedBird };
})();
