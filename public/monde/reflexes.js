/* Kafmonde — les réflexes : ce que le corps fait tout seul, et qui se déduit de ce que chacun voit déjà (rien ne part en ligne).
   - ce qui pend ou dépasse (pompon, antenne, oreilles, queue, foulard) suit avec un temps de retard, puis se balance ;
   - les yeux vont vers celui qui parle, et suivent celui qui passe en courant ;
   - un gros bruit tout près (soundboard, prout, quelqu'un qui CRIE) : on sursaute, et on regarde d'où ça vient ;
   - au repos, on remet son chapeau droit ;
   - les ombres au sol : longues et couchées à l'opposé du soleil, de la lune ou de la lampe la plus proche. */
(() => {
  "use strict";

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const phone = () => Boolean(window.MondeMobile?.phone);
  const JUMP = 0.42;          // la durée d'un sursaut (s)

  const states = new WeakMap();
  const of = (person) => {
    let s = states.get(person);
    if (!s) states.set(person, (s = { x: 0, vx: 0, lift: 0, startled: -1e9, side: 1, hatAt: 0 }));
    return s;
  };
  const seedOf = (id) => { let n = 0; for (const c of String(id)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
  // Quelqu'un qui ne fait rien d'autre : ses yeux sont libres.
  const idle = ({ body, anim, bubbles }) => Math.abs(body.vx) < 20 && Boolean(body.ground) && !anim.asleep && !anim.scene && !anim.glance && !bubbles?.length;

  function look(person, x, y, now, ms) {
    const { body, anim } = person;
    anim.gazeTX = clamp((x - body.x) / 80, -1, 1);
    anim.gazeTY = clamp((y - body.y) / 140, -0.7, 0.6);
    anim.gazeAt = now + ms;
  }

  let people = [];
  function tick(crowd, dt, now) {
    people = crowd;
    const runners = crowd.filter((p) => !p.vanish && Math.abs(p.body.vx) > 230);
    for (const person of crowd) {
      const { body, anim } = person;
      const s = of(person);
      // Un ressort : il traîne derrière la course, dépasse en s'arrêtant, puis se calme.
      const target = calm.matches ? 0 : clamp(-body.vx / 380, -0.8, 0.8);
      let left = Math.min(dt, 0.1);
      while (left > 0) {
        const h = Math.min(left, 1 / 90);
        s.vx += ((target - s.x) * 150 - s.vx * 8) * h;
        s.x += s.vx * h;
        left -= h;
      }
      s.x = clamp(s.x, -1.3, 1.3);
      anim.sway = Math.abs(s.x) < 0.004 ? 0 : s.x;

      if (idle(person)) {
        // Celui qui passe en courant : on le suit des yeux.
        const near = runners.find((p) => p !== person && Math.hypot(p.body.x - body.x, p.body.y - body.y) < 230);
        if (near) look(person, near.body.x, near.body.y, now, 350);
      }

      // Le chapeau remis droit, toutes les 13 à 20 s au repos.
      const hat = person.look?.h && person.look.h !== 7 && person.look.h !== 8;
      if (hat && (anim.still || 0) > 6 && anim.still < 28 && !anim.scene) {
        if (!s.hatAt) s.hatAt = now + 1500 + (seedOf(person.id) % 7) * 1000;
        else if (now > s.hatAt + 900) s.hatAt = now + 13_000 + (seedOf(person.id) % 7) * 1000;
      } else s.hatAt = 0;
      const k = s.hatAt ? (now - s.hatAt) / 900 : -1;
      anim.hatLift = k > 0 && k < 1 && !calm.matches ? Math.sin(Math.PI * k) ** 2 : 0;
    }
  }

  // Quelqu'un vient de parler : ceux d'à côté tournent les yeux vers lui, chacun à son temps.
  function speak(person) {
    const now = performance.now();
    for (const other of people) {
      if (other === person || !idle(other)) continue;
      if (Math.hypot(other.body.x - person.body.x, other.body.y - person.body.y) > 320) continue;
      const wait = 60 + (seedOf(other.id) % 5) * 60;
      setTimeout(() => { if (idle(other)) look(other, person.body.x, person.body.y, performance.now(), 2200); }, wait);
    }
    if (window.WorldArt.moodOf(person.bubbles[person.bubbles.length - 1]?.text) === "cri") loud(person, 210, now);
  }
  // Un gros bruit : ceux d'à côté sursautent (pas celui qui le fait), une fois toutes les 4 s au plus.
  function loud(person, reach = 240, now = performance.now()) {
    for (const other of people) {
      if (other === person || other.vanish) continue;
      const far = Math.hypot(other.body.x - person.body.x, other.body.y - person.body.y);
      const s = of(other);
      if (far > reach || now - s.startled < 4000 || !other.body.ground || Math.abs(other.body.vx) > 20 || other.body.dance) continue;
      s.startled = now + far * 0.4;
      s.side = Math.sign(other.body.x - person.body.x) || 1;
      if (!other.anim.scene && !other.anim.glance) look(other, person.body.x, person.body.y, now, 1800);
    }
  }

  // Ce qui s'ajoute à sa pose (art.js, drawLeaning).
  function move(person, now) {
    const s = states.get(person);
    const age = s ? (now - s.startled) / 1000 : -1;
    if (age < 0 || age > JUMP) return null;
    const k = Math.sin(Math.PI * Math.min(1, age / JUMP));
    return { dx: s.side * 3 * k, dy: person.body.sit ? -3 * k : -9 * k, rot: s.side * 0.1 * k, sx: 1 - 0.06 * k, sy: 1 + 0.1 * k };
  }

  // Le sursaut, dessiné : trois traits secs au-dessus de la tête.
  function front(ctx, now) {
    ctx.save();
    ctx.lineCap = "round";
    for (const person of people) {
      const s = states.get(person), age = s ? (now - s.startled) / 1000 : -1;
      if (age < 0.04 || age > 0.6 || person.vanish) continue;
      const k = (age - 0.04) / 0.56, size = person.depthScale || 1, { body } = person;
      const x = body.x + (person.offsetX || 0), y = body.y + (person.offsetY || 0) - window.WorldArt.topOf(person) * size - (body.sit ? 0 : 6);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      for (const [wide, color] of [[6, "#1f1226"], [3, "#ffe14d"]]) {
        ctx.beginPath();
        for (const a of [-0.75, 0, 0.75]) {
          const from = 22 + 7 * Math.sqrt(k), to = from + 10 * (1 - k * 0.7);
          ctx.moveTo(x + Math.sin(a) * from * size, y + (16 - Math.cos(a) * from) * size);
          ctx.lineTo(x + Math.sin(a) * to * size, y + (16 - Math.cos(a) * to) * size);
        }
        ctx.lineWidth = wide * size; ctx.strokeStyle = color; ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- Les ombres au sol ----------

  // Une tache douce, dessinée une fois, puis étirée et couchée sous chacun.
  let blot = null;
  function shade() {
    if (blot) return blot;
    blot = document.createElement("canvas");
    blot.width = 128; blot.height = 32;
    const c = blot.getContext("2d");
    c.scale(1, 0.25);
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.45, 0.8], [0.8, 0.25], [1, 0]]) g.addColorStop(at, `rgba(14, 8, 34, ${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return blot;
  }
  // Ces lieux ont déjà leurs ombres, ou pas de vrai sol dessiné.
  const OWN = new Set(["chalet", "telesiege", "kafkanap", "kafkuisine", "kafsetup", "boite", "vieilleboite"]);
  // En l'air : le sol le plus proche sous ses pieds (rien au-dessus de l'eau, ni trop haut).
  const HIGH = 250;
  function under(map, body, x, y) {
    if (body.aisle) return body.hop ? body.lane : null;
    let floor = null;
    for (const s of map.surfaces || []) {
      if (s.move || s.hover || x < s.x1 || x > s.x2) continue;
      const at = s.y1 + (s.y2 - s.y1) * ((x - s.x1) / Math.max(1, s.x2 - s.x1)) + (s.sink || 0);
      if (at >= y - 2 && at - y < HIGH && (floor === null || at < floor)) floor = at;
    }
    if (floor === null) return null;
    return (map.waters || []).some((w) => x > w.x1 && x < w.x2 && w.y < floor + 2 && w.y > y - 30) ? null : floor;
  }
  function aloft(ctx, person, map) {
    const { body } = person;
    const x = body.x + (person.offsetX || 0), y = body.y + (person.offsetY || 0);
    const floor = under(map, body, x, y);
    if (floor === null) return;
    // Plus il est haut, plus elle est petite et pâle.
    const k = clamp((floor - y) / HIGH), size = person.depthScale || 1;
    const w = 19 * (1 - 0.5 * k) * size, h = 5 * (1 - 0.45 * k) * size;
    ctx.globalAlpha = 0.5 * (1 - k) ** 1.4;
    ctx.drawImage(shade(), x - w, floor + 1 - h, w * 2, h * 2);
  }
  // sun : { x, light } (x : où est l'astre dans le ciel, de 0 à 1280). Le soir, la lampe la plus proche l'emporte.
  function shadows(ctx, crowd, mapId, map, sun) {
    if (OWN.has(mapId) || !crowd.length) return;
    const lamps = map.lamps || [];
    const dark = clamp((0.75 - sun.light) / 0.4);
    let left = phone() ? 6 : 24;
    ctx.save();
    for (const person of crowd) {
      const { body } = person;
      if ((body.aisle ? body.hop : !body.ground && !body.climb) && !body.sit && !body.swim && !body.sliding && !body.hover && !person.vanish && !person.riding) { aloft(ctx, person, map); continue; }
      if (!body.ground || body.sit || body.swim || body.climb && !body.aisle || person.vanish || left-- <= 0) continue;
      const x = body.x + (person.offsetX || 0), y = body.y + (person.offsetY || 0) + (person.sink || 0);
      if (window.WorldArt.offView(ctx, x, y, 120)) continue;
      const size = person.depthScale || 1;
      const tall = Math.min(70, window.WorldArt.topOf(person)) * size;
      let push = 0, force = 0;
      if (!map.indoor) {
        const low = Math.abs(sun.x - 640) / 640;          // au ras de l'horizon le matin et le soir, haut à midi
        push = clamp((x - sun.x) / 700, -1, 1) * (0.35 + 0.55 * low);
        force = 0.3 * (1 - 0.6 * dark);
      }
      if (dark > 0 || map.indoor) for (const [lx, ly, r, , k = 0.4] of lamps) {
        const near = 1 - Math.hypot(x - lx, (y - 40 - ly) * 0.6) / (r * 1.15);
        if (near > 0 && near * k * (map.indoor ? 1 : dark) > force * 0.4) { push = clamp((x - lx) / 90, -1, 1) * 0.9; force = 0.2 + 0.18 * near; }
      }
      if (force < 0.05 || Math.abs(push) < 0.06) continue;
      const long = tall * Math.abs(push) * 1.25, w = 15 * size;
      ctx.globalAlpha = force;
      // De sous les pieds jusqu'au bout de l'ombre.
      const x0 = x - Math.sign(push) * w, x1 = x + Math.sign(push) * (long + w * 0.6);
      ctx.drawImage(shade(), Math.min(x0, x1), y - 4 * size, Math.abs(x1 - x0), 9 * size);
    }
    ctx.restore();
  }

  // Deux mouvements en un.
  const both = (a, b) => (a && b ? { dx: (a.dx || 0) + (b.dx || 0), dy: (a.dy || 0) + (b.dy || 0), rot: (a.rot || 0) + (b.rot || 0), sx: (a.sx ?? 1) * (b.sx ?? 1), sy: (a.sy ?? 1) * (b.sy ?? 1) } : a || b || null);

  window.WorldReflexes = { tick, speak, loud, move, front, both, shadows, of };
})();
