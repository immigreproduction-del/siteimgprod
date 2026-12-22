/* Kafmonde — les portes : on ne disparaît plus d'un coup. La porte peinte du décor pivote sur ses gonds, on y entre de dos en
   s'éloignant, elle se referme, et l'image se ferme en rond sur elle. À l'arrivée, l'image s'ouvre depuis la porte d'en face.
   Le battant est découpé dans le décor lui-même (chaque lieu garde sa porte) ; les passages déjà ouverts (arches, grilles,
   trappes) n'ont que la marche. Les autres nous voient partir de la même façon. */
(() => {
  "use strict";

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const OPEN = 380, WALK_IN = 620;      // ms : la porte s'ouvre ; on a fini d'entrer
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // « lieu>lieu » : [gauche, haut, droite, bas] du battant, depuis le pied de la porte (exit.door x, y) ; arch : le haut arrondi ;
  // two : deux battants. down : une trappe, on s'y enfonce. round : une porte ronde.
  const DOORS = {
    "kafville>boite": { box: [-38, -61, 17, 1], arch: 8, two: true },
    "kafville>kafkuisine": { down: true }, "kafville>oubliettes": { down: true }, "toits>egouts": { down: true },
    "foret>qg": { box: [-27, -61, 25, -10], round: true },
    "toits>plateau": { box: [-22, -52, 12, -6], arch: 16 },
    "toits>studio": { box: [-26, -117, 26, -11], arch: 25 },
    "toits>supermarche": { box: [-20, -128, 21, -12], arch: 9 },
    "toits>kafe": { box: [-17, -108, 26, -9], arch: 20 },
    "station>chalet": { box: [-35, -117, 31, -5], arch: 32 },
    "qg>foret": { box: [-71, -238, 78, -21], arch: 72 },
    "plateau>toits": { box: [-28, -113, 25, -6], arch: 1 },
  };

  // La porte d'une sortie : la sienne, ou le milieu d'une sortie du fond qu'on prend avec ↑ (le chalet, le saloon).
  const doorOf = (exit) => exit.door || (exit.side === "top" && (exit.aisle || exit.maskUp) && Number.isFinite(exit.x1) ? { x: (exit.x1 + exit.x2) / 2, y: exit.y, w: exit.x2 - exit.x1 } : null);

  let going = [];         // { person, exit, spec, at, mine }
  let leaf = null;
  const keyOf = (mapId, exit) => `${mapId}>${exit.to}`;

  // Quelqu'un part par cette porte. Rend le temps (ms) à lui laisser avant le fondu.
  function enter(person, mapId, exit, y, now, mine = true) {
    const door = doorOf(exit);
    if (calm.matches || !door) return 0;
    const spec = DOORS[keyOf(mapId, exit)] || {};
    going = going.filter((g) => g.person !== person);
    going.push({ person, spec, mapId, x: door.x, y: door.y ?? y, from: person.body.x, at: now, mine });
    return WALK_IN;
  }
  // Un autre joueur disparaît devant une porte : il est passé par là.
  function left(person, mapId, map, now) {
    const { body } = person;
    const exit = (map.exits || []).find((e) => { const door = doorOf(e); return door && Math.abs(body.x - door.x) < door.w / 2 + 6 && Math.abs(body.y - (door.y ?? body.y)) < 24; });
    if (!exit || body.sit || (body.climb && !body.aisle)) return 0;
    return enter(person, mapId, exit, body.y, now, false);
  }
  const of = (person) => going.find((g) => g.person === person);

  function shape(ctx, [x1, y1, x2, y2], spec) {
    ctx.beginPath();
    if (spec.round) ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2, 0, 0, Math.PI * 2);
    else ctx.roundRect(x1, y1, x2 - x1, y2 - y1, [spec.arch || 0, spec.arch || 0, 0, 0]);
  }

  // Derrière les persos : le noir de l'entrée, puis le battant qui pivote. ctx est en px de carte.
  function back(ctx, mapId, now) {
    going = going.filter((g) => g.mapId === mapId && now - g.at < WALK_IN + 700);
    for (const g of going) {
      const { spec } = g;
      if (!spec.box) continue;
      const age = now - g.at;
      const swing = ease(age / OPEN) * (g.mine ? 1 : 1 - ease((age - WALK_IN) / 350));
      if (swing <= 0.01) continue;
      const [x1, y1, x2, y2] = spec.box.map((v, i) => v + (i % 2 ? g.y : g.x));
      const m = ctx.getTransform(), s = m.a || 1;
      const w = Math.ceil((x2 - x1) * s), h = Math.ceil((y2 - y1) * s);
      // Le battant tel qu'il est peint, gardé avant de noircir l'entrée.
      leaf ||= document.createElement("canvas").getContext("2d");
      if (leaf.canvas.width < w || leaf.canvas.height < h) { leaf.canvas.width = Math.max(w, leaf.canvas.width); leaf.canvas.height = Math.max(h, leaf.canvas.height); }
      leaf.setTransform(1, 0, 0, 1, 0, 0);
      leaf.clearRect(0, 0, leaf.canvas.width, leaf.canvas.height);
      leaf.save();
      leaf.setTransform(s, 0, 0, s, -x1 * s, -y1 * s);
      shape(leaf, [x1, y1, x2, y2], spec);
      leaf.clip();
      leaf.setTransform(1, 0, 0, 1, 0, 0);
      leaf.drawImage(ctx.canvas, x1 * s + m.e, y1 * s + m.f, w, h, 0, 0, w, h);
      leaf.restore();
      ctx.save();
      shape(ctx, [x1, y1, x2, y2], spec);
      const dark = ctx.createLinearGradient(0, y1, 0, y2);
      dark.addColorStop(0, "#120a1f"); dark.addColorStop(0.7, "#2a1730"); dark.addColorStop(1, "#5a3428");
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.clip();
      // Une lueur chaude vient de l'intérieur.
      const glow = ctx.createRadialGradient(g.x, y2, 2, g.x, y2, (x2 - x1));
      glow.addColorStop(0, "rgba(255, 190, 104, .55)"); glow.addColorStop(1, "rgba(255, 190, 104, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
      ctx.restore();
      // Chaque battant s'ouvre vers nous : il s'amincit vers son gond, et son bord libre grandit un peu.
      const wings = spec.two ? [[0, 0.5, x1, 1], [0.5, 0.5, x2, -1]] : [[0, 1, x1, 1]];
      for (const [from, part, hinge, dir] of wings) {
        const full = (x2 - x1) * part, thin = Math.max(0.12, Math.cos(swing * 1.35));
        const strips = 12;
        for (let i = 0; i < strips; i += 1) {
          // k : du gond (0) au bord libre (1).
          const k = i / strips, grow = 1 + 0.12 * swing * (k + 0.5 / strips);
          const sx = dir > 0 ? (from + part * k) * w : (from + part * (1 - k - 1 / strips)) * w;
          const dx = dir > 0 ? hinge + full * thin * k : hinge - full * thin * (k + 1 / strips);
          const dh = (y2 - y1) * grow;
          ctx.drawImage(leaf.canvas, sx, 0, (part * w) / strips, h, dx, y2 - dh + (dh - (y2 - y1)) * 0.35, (full * thin) / strips + 0.4, dh);
        }
        ctx.save();
        ctx.globalAlpha = 0.35 * swing;
        ctx.fillStyle = "#120a1f";
        const x = dir > 0 ? hinge : hinge - full * thin;
        if (!spec.round) { ctx.beginPath(); ctx.roundRect(x, y1, full * thin, y2 - y1, [(spec.arch || 0) * thin, 2, 0, 0]); ctx.fill(); }
        ctx.restore();
      }
    }
  }

  // Sa pose pendant qu'il entre : vers le milieu de la porte, plus petit, de plus en plus sombre (fade).
  function move(person, now) {
    const g = going.length ? of(person) : null;
    if (!g) return null;
    const age = now - g.at;
    const walk = ease((age - OPEN * 0.45) / (WALK_IN - OPEN * 0.45));
    const middle = g.spec.box ? (g.spec.box[0] + g.spec.box[2]) / 2 : 0;
    const dx = (g.x + middle - g.from) * ease(age / OPEN);
    if (g.spec.down) return { dx, dy: 0, rot: 0, sx: 1 - 0.2 * walk, sy: 1 - 0.2 * walk, sunk: walk };
    const bob = Math.abs(Math.sin(age / 75)) * 2.4 * (walk < 1 ? 1 : 0);
    return { dx, dy: (g.spec.box ? g.spec.box[3] : -4) * walk - bob, rot: 0, sx: 1 - 0.28 * walk, sy: 1 - 0.28 * walk };
  }
  // Son opacité, et s'il nous tourne le dos.
  function look(person, now) {
    const g = going.length ? of(person) : null;
    if (!g) return null;
    const age = now - g.at;
    return { alpha: 1 - ease((age - WALK_IN * 0.62) / (WALK_IN * 0.38)), back: !g.spec.down && age > OPEN * 0.45, sunk: g.spec.down ? ease((age - OPEN * 0.45) / (WALK_IN - OPEN * 0.45)) : 0 };
  }

  // Le fondu en rond, autour d'un point (px de carte). open : de 0 (fermé) à 1 (ouvert). Rend faux si on ne fait pas le rond.
  function iris(ctx, at, open, ratio, w, h) {
    if (!at || calm.matches) return false;
    const x = at.x * ratio, y = (at.y - 34) * ratio;
    const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(x, y, Math.max(0.01, far * open ** 1.7), 0, Math.PI * 2, true);
    ctx.fillStyle = "#060412";
    ctx.fill();
    ctx.restore();
    return true;
  }

  window.WorldPortes = { doorOf, enter, left, back, move, look, iris, of, DOORS };
})();
