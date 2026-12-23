/* Kafmonde — les traces de passage. Les pas restent un moment dans la neige (chez soi seulement : chacun voit ceux qui
   marchent devant lui). Et le bonhomme de neige de la Forêt, monté à plusieurs : ↓ devant lui pose une poignée de neige,
   tout le lieu le voit grandir (l'objet partagé « bonhomme », gardé par le serveur), et il fond à minuit.
   Ici aussi : ce dont les habitants se souviennent (WorldFamilier). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DOWN = window.WorldPhysics.KEY.down;

  // ---------- Les pas ----------

  const STEP = 26;
  const LIFE = 45_000;
  const MAX = 260;
  let steps = [];
  let where = null;
  const last = new WeakMap();

  // Une foulée : appelé à chaque image pour qui marche sur de la neige (app.js).
  function walk(person, mapId, size, now) {
    if (where !== mapId) { where = mapId; steps = []; }
    const x = person.body.x + (person.offsetX || 0);
    const y = person.body.y + (person.offsetY || 0) + (person.sink || 0);
    const before = last.get(person);
    if (before && before.mapId === mapId && Math.hypot(x - before.x, y - before.y) < STEP * size) return;
    last.set(person, { x, y, mapId, foot: !before?.foot });
    // Une arrivée, un saut : pas de trace au milieu de rien.
    if (!before || before.mapId !== mapId || Math.hypot(x - before.x, y - before.y) > STEP * 3) return;
    steps.push({ x, y: y - 1 + (before.foot ? 2.4 : 0), tilt: clamp((y - before.y) / (x - before.x || 1), -0.7, 0.7), size, at: now });
    if (steps.length > MAX) steps.shift();
  }

  function drawSteps(ctx, mapId, now) {
    if (where !== mapId || !steps.length) return;
    steps = steps.filter((s) => now - s.at < LIFE);
    ctx.save();
    ctx.fillStyle = "#7f9cc9";
    for (const s of steps) {
      ctx.globalAlpha = 0.5 * clamp((LIFE - (now - s.at)) / 12_000, 0, 1);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 5.5 * s.size, 1.9 * s.size, Math.atan(s.tilt), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Le bonhomme de neige ----------

  const NAME = "bonhomme";
  const MAN = { map: "foret", x: 322, y: 521, reach: 40 };
  const FULL = 12;
  const WAIT = 3000;
  const PARIS = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" });
  const today = () => PARIS.format(new Date());
  let man = { d: "", n: 0 };
  let grownAt = -Infinity;
  let held = false;
  let mine = -Infinity;
  let options = {};

  const here = (mapId) => mapId === MAN.map && Boolean(window.WorldNoel?.on?.());
  const size = () => (man.d === today() ? man.n : 0);
  const near = (me) => Boolean(me?.body.ground) && !me.body.sit && Math.abs(me.body.vx) < 60 && Math.abs(me.body.x - MAN.x) < MAN.reach && Math.abs(me.body.y - MAN.y) < 30;

  function receive(state) {
    if (!state || typeof state.d !== "string" || !Number.isInteger(state.n)) return;
    const before = size();
    man = { d: state.d.slice(0, 10), n: clamp(state.n, 0, FULL) };
    if (size() > before) grownAt = performance.now();
  }
  // En arrivant : tel que le lieu l'a laissé.
  function shared(props) {
    man = { d: "", n: 0 };
    receive(props?.[NAME]?.s || props?.[NAME]);
    grownAt = -Infinity;
  }

  function add(now) {
    if (size() >= FULL) return options.flash?.("Il est fini. Il fond à minuit.");
    if (now - mine < WAIT) return options.flash?.("Doucement, la neige colle mal.");
    mine = now;
    const next = { d: today(), n: size() + 1 };
    receive(next);
    options.share?.(NAME, next, true);
    options.sound?.("splat");
    options.flash?.(next.n >= FULL ? "⛄ Le bonhomme de neige est fini !" : `⛄ Une poignée de plus · ${next.n}/${FULL}`);
  }

  // Le corps : de la neige roulée à la main, d'un seul relief (vivant.js), les boules bien tassées l'une sur l'autre. Mesures en px,
  // les pieds en (0, 0). Dessiné une fois par poignée, avec tout ce qui ne bouge pas ; l'écharpe flotte à part.
  const U = 58, MID = -56;       // le relief : ±1 = 58 px autour de (0, -56)
  const PLUS = 3;                // finesse du dessin gardé
  const SEEN = { w: 132, h: 176, x: 66, y: 164 };
  function balls(n) {
    const grow = (from, steps) => clamp((n - from) / steps, 0, 1);
    const r1 = 13 + 14 * grow(0, 4), y1 = -r1 * 0.86;
    const out = [[0, y1, r1 * 1.04, r1]];
    if (n > 4) {
      const r2 = 10 + 10 * grow(4, 4), y2 = y1 - r1 * 0.74 - r2 * 0.66;
      out.push([0.8, y2, r2 * 1.03, r2]);
      if (n > 8) { const r3 = 11 + 4.5 * grow(8, 2); out.push([-0.4, y2 - r2 * 0.74 - r3 * 0.68, r3 * 1.02, r3]); }
    }
    return out;
  }
  function relief(n) {
    const parts = balls(n).map(([x, y, rx, ry]) => [x / U, (y - MID) / U, rx / U, ry / U]);
    return window.WorldVivant?.relief(`bonhomme-${n}`, 340, (x, y) => {
      let h = 0;
      for (const [cx, cy, rx, ry] of parts) {
        const a = Math.atan2(y - cy, x - cx);
        // Jamais tout à fait rondes : on les a roulées.
        const wave = 1 + 0.018 * Math.sin(a * 3 + cy * 9) + 0.012 * Math.sin(a * 7 + cy * 20);
        const q = 1 - ((x - cx) / (rx * wave)) ** 2 - ((y - cy) / (ry * wave)) ** 2;
        if (q > 0) h = Math.max(h, Math.sqrt(q) * ry);
      }
      // La neige accumulée au pied.
      const foot = 1 - (x / 0.62) ** 2 - ((y - 0.99) / 0.1) ** 2;
      return Math.max(h, foot > 0 ? Math.sqrt(foot) * 0.13 : 0);
    });
  }
  const coal = (c, x, y, r) => {
    c.beginPath(); c.ellipse(x, y + r * 0.35, r * 1.25, r * 1.05, 0, 0, TAU); c.fillStyle = "rgba(70, 100, 170, .35)"; c.fill();
    const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "#6d6880"); g.addColorStop(0.45, "#2b2636"); g.addColorStop(1, "#12101a");
    c.beginPath(); c.ellipse(x, y, r, r * 0.94, 0.3, 0, TAU); c.fillStyle = g; c.fill();
  };
  function twig(c, d, x, y) {
    const branch = (points, w) => {
      for (const [color, width, dx] of [["#3a2217", w + 1.1, 0], ["#7a4e30", w, 0], ["#b07c4e", w * 0.35, -0.45]]) {
        c.beginPath(); c.moveTo(points[0][0] + dx, points[0][1] + dx);
        for (const [px, py] of points.slice(1)) c.lineTo(px + dx, py + dx);
        c.lineWidth = width; c.strokeStyle = color; c.stroke();
      }
    };
    c.lineCap = c.lineJoin = "round";
    branch([[x + d * 18, y - 15], [x + d * 19, y - 22]], 1.3);
    branch([[x + d * 20, y - 16.5], [x + d * 27, y - 17]], 1.3);
    branch([[x, y], [x + d * 9, y - 6], [x + d * 15, y - 12.5], [x + d * 24, y - 23]], 2.2);
    // Un peu de neige posée dessus.
    c.beginPath(); c.moveTo(x + d * 5, y - 4.6); c.quadraticCurveTo(x + d * 9, y - 9.6, x + d * 14, y - 12.6);
    c.lineWidth = 1.7; c.strokeStyle = "#f4f8ff"; c.stroke();
  }
  // Une bande de laine : la maille en côtes, l'ombre en bas.
  function wool(c, path, top, bottom) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, "#f0506a"); g.addColorStop(0.55, "#d32f4b"); g.addColorStop(1, "#8f1a35");
    path(); c.fillStyle = g; c.fill();
    c.save(); path(); c.clip();
    c.lineWidth = 0.7;
    for (let x = -30; x < 34; x += 2.1) {
      c.beginPath(); c.moveTo(x, top - 3); c.quadraticCurveTo(x + 1.6, (top + bottom) / 2, x, bottom + 3);
      c.strokeStyle = "rgba(90, 8, 30, .35)"; c.stroke();
      c.beginPath(); c.moveTo(x + 0.8, top - 3); c.quadraticCurveTo(x + 2.4, (top + bottom) / 2, x + 0.8, bottom + 3);
      c.strokeStyle = "rgba(255, 190, 200, .22)"; c.stroke();
    }
    c.restore();
    path(); c.lineWidth = 0.9; c.strokeStyle = "#6a1028"; c.stroke();
  }
  function hat(c, x, y, r) {
    c.save();
    c.translate(x, y); c.rotate(-0.09);
    const w = r * 0.78, h = r * 1.35;
    // Son ombre sur le front.
    c.beginPath(); c.ellipse(0.8, 2.6, r * 1.02, 3.4, 0, 0, TAU); c.fillStyle = "rgba(64, 90, 160, .35)"; c.fill();
    const felt = c.createLinearGradient(-w, 0, w, 0);
    felt.addColorStop(0, "#4b3f63"); felt.addColorStop(0.28, "#6b5c88"); felt.addColorStop(0.6, "#352b49"); felt.addColorStop(1, "#1d1629");
    const brim = c.createLinearGradient(0, -3, 0, 4);
    brim.addColorStop(0, "#5d4f78"); brim.addColorStop(1, "#1f182c");
    c.beginPath(); c.ellipse(0, 0, r * 1.24, 3.7, 0, 0, TAU); c.fillStyle = brim; c.fill();
    c.lineWidth = 0.9; c.strokeStyle = "#140f1e"; c.stroke();
    c.beginPath(); c.moveTo(-w * 0.94, -1); c.lineTo(-w * 1.06, -h); c.quadraticCurveTo(0, -h - 3.4, w * 1.06, -h); c.lineTo(w * 0.94, -1); c.quadraticCurveTo(0, 2.6, -w * 0.94, -1); c.closePath();
    c.fillStyle = felt; c.fill(); c.stroke();
    // Le ruban jaune et sa boucle.
    const ribbon = c.createLinearGradient(-w, 0, w, 0);
    ribbon.addColorStop(0, "#d9a01c"); ribbon.addColorStop(0.3, "#ffe27a"); ribbon.addColorStop(0.7, "#f2b526"); ribbon.addColorStop(1, "#a8700e");
    c.beginPath(); c.moveTo(-w * 0.95, -1.6); c.lineTo(-w * 0.99, -6.6); c.quadraticCurveTo(0, -3.6, w * 0.99, -6.6); c.lineTo(w * 0.95, -1.6); c.quadraticCurveTo(0, 1.6, -w * 0.95, -1.6); c.closePath();
    c.fillStyle = ribbon; c.fill();
    // De la neige sur le dessus et sur le bord.
    c.fillStyle = "#f3f7ff";
    c.beginPath(); c.moveTo(-w * 1.08, -h + 0.6); c.quadraticCurveTo(-w * 0.6, -h - 6, 0, -h - 5); c.quadraticCurveTo(w * 0.7, -h - 5.6, w * 1.08, -h + 0.4); c.quadraticCurveTo(w * 0.5, -h + 2.8, w * 0.1, -h + 1.2); c.quadraticCurveTo(-w * 0.5, -h + 3.4, -w * 1.08, -h + 0.6); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(r * 0.98, -1.6, 3.6, 1.7, 0.1, 0, TAU); c.fill();
    c.fillStyle = "rgba(120, 156, 220, .4)";
    c.beginPath(); c.ellipse(0, -h + 0.6, w * 0.8, 1, 0, 0, TAU); c.fill();
    c.restore();
  }
  const drawn = [];
  function figure(n) {
    if (drawn[n]) return drawn[n];
    const body = relief(n);
    if (!body) return null;
    const canvas = drawn[n] = document.createElement("canvas");
    canvas.width = SEEN.w * PLUS; canvas.height = SEEN.h * PLUS;
    const c = canvas.getContext("2d");
    c.setTransform(PLUS, 0, 0, PLUS, SEEN.x * PLUS, SEEN.y * PLUS);
    const parts = balls(n), [, torso, head] = parts;
    if (n >= 8) for (const d of [-1, 1]) twig(c, d, d * (torso[2] - 3), torso[1] - 1);
    c.drawImage(body, -U * 1.15, MID - U * 1.15, U * 2.3, U * 2.3);
    // L'ombre de chaque boule sur celle d'en dessous.
    c.save();
    c.globalCompositeOperation = "source-atop";
    for (const [k, [x, y, rx, ry]] of parts.entries()) if (k) {
      const seam = y + ry * 0.66;
      c.save();
      c.translate(x + 1.5, seam); c.scale(1, 0.34);
      const g = c.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx * 1.05);
      g.addColorStop(0, "rgba(72, 104, 178, .6)"); g.addColorStop(1, "rgba(72, 104, 178, 0)");
      c.fillStyle = g; c.fillRect(-40, -rx * 1.4, 80, rx * 2.8); c.restore();
    }
    c.restore();
    if (n >= 8) for (const dy of [-0.28, 0.12, 0.5]) coal(c, torso[0] + 1.2, torso[1] + torso[3] * dy, 1.9);
    if (head) {
      const [x, y, , r] = head;
      if (n >= 10) {
        for (const d of [-1, 1]) {
          c.beginPath(); c.ellipse(x + d * r * 0.62, y + r * 0.24, 2.7, 1.8, 0, 0, TAU); c.fillStyle = "rgba(255, 120, 150, .38)"; c.fill();
          coal(c, x + d * r * 0.36, y - r * 0.2, 2.1);
          c.beginPath(); c.arc(x + d * r * 0.36 - 0.6, y - r * 0.2 - 0.7, 0.6, 0, TAU); c.fillStyle = "#ffffff"; c.fill();
        }
        for (let i = -2; i <= 2; i += 1) coal(c, x + i * r * 0.19, y + r * (0.55 - Math.abs(i) * Math.abs(i) * 0.045), 0.95);
        // La carotte, avec ses stries.
        c.beginPath(); c.ellipse(x + 4, y + r * 0.3, 6.5, 1.5, 0.12, 0, TAU); c.fillStyle = "rgba(70, 100, 170, .3)"; c.fill();
        const g = c.createLinearGradient(0, y - 2.4, 0, y + 3.6);
        g.addColorStop(0, "#ffc06a"); g.addColorStop(0.45, "#ff8a2a"); g.addColorStop(1, "#c8500e");
        c.beginPath(); c.moveTo(x - 1.4, y - 2); c.quadraticCurveTo(x + 7, y - 2, x + 16, y + 2.4); c.quadraticCurveTo(x + 7, y + 4, x - 0.8, y + 3.2); c.quadraticCurveTo(x - 3, y + 0.6, x - 1.4, y - 2); c.closePath();
        c.fillStyle = g; c.fill(); c.lineWidth = 0.7; c.strokeStyle = "#8a3608"; c.stroke();
        c.beginPath(); for (const [px, a, b] of [[2, -1.5, 0.3], [5.4, 1.2, 3], [8.6, -0.6, 0.9]]) { c.moveTo(x + px, y + a); c.lineTo(x + px + 0.5, y + b); }
        c.lineWidth = 0.6; c.strokeStyle = "rgba(130, 48, 8, .65)"; c.stroke();
      }
      if (n >= 11) {
        const ny = y + r * 0.8, w = r * 0.98;
        c.beginPath(); c.ellipse(x + 1, ny + 6, w * 0.95, 3, 0, 0, TAU); c.fillStyle = "rgba(70, 100, 170, .4)"; c.fill();
        wool(c, () => { c.beginPath(); c.moveTo(x - w, ny - 4); c.quadraticCurveTo(x, ny + 2.6, x + w, ny - 4); c.quadraticCurveTo(x + w + 2.4, ny, x + w - 0.6, ny + 3.4); c.quadraticCurveTo(x, ny + 9.6, x - w + 0.6, ny + 3.4); c.quadraticCurveTo(x - w - 2.4, ny, x - w, ny - 4); c.closePath(); }, ny - 4, ny + 8);
      }
      if (n >= FULL) hat(c, x - 0.6, y - r * 0.62, r);
    }
    return canvas;
  }
  // Le pan de l'écharpe, noué sur le côté : il se balance.
  function scarfTail(ctx, n, now) {
    const [x, y, , r] = balls(n)[2];
    const blow = Math.sin(now / 900) * 1.3 + Math.sin(now / 370) * 0.5;
    const x0 = x + r * 0.5, y0 = y + r * 0.8 + 3, len = 19, tx = x0 + 3 + blow, ty = y0 + len;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) { const fx = tx - 3 + i * 1.7; ctx.moveTo(fx, ty - 1); ctx.lineTo(fx + blow * 0.35, ty + 3.4); }
    ctx.lineWidth = 1.1; ctx.strokeStyle = "#b8253f"; ctx.stroke();
    wool(ctx, () => { ctx.beginPath(); ctx.moveTo(x0 - 3.4, y0 - 2); ctx.quadraticCurveTo(x0 - 3.4 + blow * 0.2, y0 + len * 0.5, tx - 4, ty); ctx.lineTo(tx + 4.6, ty - 0.6); ctx.quadraticCurveTo(x0 + 5 + blow * 0.2, y0 + len * 0.5, x0 + 3.6, y0 - 2); ctx.closePath(); }, y0 - 3, ty + 4);
    ctx.beginPath(); ctx.moveTo(tx - 3.6, ty - 4.4); ctx.lineTo(tx + 4.4, ty - 5); ctx.lineWidth = 1.5; ctx.strokeStyle = "#ffe9d8"; ctx.stroke();
    // Le nœud.
    const g = ctx.createRadialGradient(x0 - 1.4, y0 - 3, 0.5, x0, y0 - 1.6, 5);
    g.addColorStop(0, "#ff7288"); g.addColorStop(0.5, "#d32f4b"); g.addColorStop(1, "#8f1a35");
    ctx.beginPath(); ctx.ellipse(x0, y0 - 1.6, 4.4, 3.9, 0.2, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 0.9; ctx.strokeStyle = "#6a1028"; ctx.stroke();
  }
  function drawMan(ctx, now) {
    const n = size();
    const pop = 1 + 0.12 * Math.max(0, 1 - (now - grownAt) / 350);
    ctx.save();
    ctx.translate(MAN.x, MAN.y);
    const wide = n ? 20 + 13 * clamp(n / 4, 0, 1) : 22;
    ctx.fillStyle = "rgba(60, 90, 150, .24)";
    ctx.beginPath(); ctx.ellipse(3, 1.5, wide, 4.6, 0, 0, TAU); ctx.fill();
    ctx.scale(pop, pop);
    // Rien encore : un petit tas, pour donner l'idée.
    if (!n) {
      const heap = window.WorldVivant?.relief("tas", 120, (x, y) => { const q = 1 - (x / 1.02) ** 2 - ((y - 0.5) / 0.92) ** 2; return y < 0.62 && q > 0 ? Math.sqrt(q) * 0.62 : 0; });
      if (heap) ctx.drawImage(heap, -23, -33, 46, 46);
    } else {
      const canvas = figure(n);
      if (canvas) ctx.drawImage(canvas, -SEEN.x, -SEEN.y, SEEN.w, SEEN.h);
      if (n >= 11) scarfTail(ctx, n, now);
    }
    ctx.restore();
  }

  // Derrière les joueurs, à chaque image. Les pas (drawSteps, app.js) : après le décor de devant, dont la neige cache les pieds.
  function back(ctx, mapId, me, now) {
    if (!here(mapId)) return;
    drawMan(ctx, now);
    const down = Boolean(me?.body.k & DOWN);
    if (down && !held && near(me)) add(now);
    held = down;
  }
  // Par-dessus : la petite flèche ↓ quand on est devant.
  function top(ctx, mapId, me, now) {
    if (here(mapId) && near(me) && size() < FULL) window.WorldFete?.tools?.chip(ctx, me.body.x, me.body.y - 92 + Math.sin(now / 160) * 4);
  }

  // ---------- Ils se souviennent ----------

  const MEMORY = "kafmonde-familier";
  const DAY = 86_400_000;
  // On parle à quelqu'un (who) : ce qu'il a à dire de nous, ou null (il dit sa phrase habituelle). Une fois toutes les 10 min.
  function greet(who, at = Date.now()) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(MEMORY) || "{}") || {}; } catch {}
    const known = all[who];
    if (known && at - known.at < 600_000) return null;
    const day = PARIS.format(new Date(at));
    const same = known?.day === day;
    const now = { at, day, days: (known?.days || 0) + (same ? 0 : 1), times: same ? known.times + 1 : 1 };
    all[who] = now;
    try { localStorage.setItem(MEMORY, JSON.stringify(all)); } catch {}
    if (!known) return null;
    const pick = (lines) => lines[now.days % lines.length];
    if (at - known.at > 7 * DAY) return pick(["Ça faisait longtemps.", "Tiens. Tu existes encore."]);
    if (now.times >= 3) return pick(["Encore toi.", "Tu habites ici, maintenant ?"]);
    if (!same && now.days >= 5) return pick(["Comme d'habitude ?", "Je savais que tu viendrais."]);
    return null;
  }

  window.WorldTraces = { build: (config) => { options = config; }, walk, drawSteps, back, top, receive, shared, NAME };
  window.WorldFamilier = { greet };
})();
