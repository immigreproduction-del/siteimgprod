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

  function ball(ctx, y, r) {
    const shine = ctx.createRadialGradient(-r * 0.35, y - r * 0.4, r * 0.1, 0, y, r);
    shine.addColorStop(0, "#ffffff");
    shine.addColorStop(1, "#cfe0f7");
    ctx.beginPath();
    ctx.ellipse(0, y, r, r * 0.93, 0, 0, TAU);
    ctx.fillStyle = shine;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1f1226";
    ctx.stroke();
  }
  function drawMan(ctx, now) {
    const n = size();
    const pop = 1 + 0.12 * Math.max(0, 1 - (now - grownAt) / 350);
    ctx.save();
    ctx.translate(MAN.x, MAN.y);
    ctx.fillStyle = "rgba(60, 90, 150, .22)";
    ctx.beginPath(); ctx.ellipse(0, 1, 27, 4.5, 0, 0, TAU); ctx.fill();
    ctx.scale(pop, pop);
    // Rien encore : un petit tas, pour donner l'idée.
    if (!n) {
      ctx.beginPath();
      ctx.moveTo(-19, 1); ctx.quadraticCurveTo(-10, -13, 0, -12); ctx.quadraticCurveTo(12, -12, 19, 1); ctx.closePath();
      ctx.fillStyle = "#f3f8ff"; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "#1f1226"; ctx.stroke();
      ctx.restore();
      return;
    }
    // Trois boules, quatre poignées chacune ; puis les détails, dans l'ordre où ils tiennent.
    const grow = (from) => clamp((n - from) / 4, 0, 1);
    const r1 = 12 + 11 * grow(0);
    ball(ctx, -r1 * 0.88, r1);
    const r2 = 7 + 9 * grow(4);
    const y2 = -r1 * 1.72 - r2 * 0.66;
    if (n > 4) ball(ctx, y2, r2);
    if (n > 8) {
      const r3 = 6 + 6 * grow(8);
      const y3 = y2 - r2 * 0.8 - r3 * 0.68;
      ball(ctx, y3, r3);
      ctx.fillStyle = "#1f1226";
      for (const x of [-0.36, 0.36]) { ctx.beginPath(); ctx.arc(x * r3, y3 - r3 * 0.18, 1.5, 0, TAU); ctx.fill(); }
      if (n >= 10) {
        ctx.beginPath(); ctx.moveTo(0, y3); ctx.lineTo(r3 * 1.15, y3 + 3); ctx.lineTo(0, y3 + 4); ctx.closePath();
        ctx.fillStyle = "#ff8b2b"; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
      }
      if (n >= 11) {
        ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.strokeStyle = "#d8344f";
        ctx.beginPath(); ctx.moveTo(-r2 * 0.75, y2 - r2 * 0.68); ctx.quadraticCurveTo(0, y2 - r2 * 0.35, r2 * 0.75, y2 - r2 * 0.68); ctx.lineTo(r2 * 0.95, y2 + 3); ctx.stroke();
      }
      if (n >= FULL) {
        ctx.fillStyle = "#2c1c3a"; ctx.strokeStyle = "#1f1226"; ctx.lineWidth = 1.5;
        ctx.fillRect(-r3 * 1.05, y3 - r3 * 0.92, r3 * 2.1, 3.4);
        ctx.fillRect(-r3 * 0.68, y3 - r3 * 1.95, r3 * 1.36, r3 * 1.1);
        ctx.fillStyle = "#ffd23e"; ctx.fillRect(-r3 * 0.68, y3 - r3 * 1.15, r3 * 1.36, 2.6);
      }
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
