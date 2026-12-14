/* Le Sahara — entre le Grand Erg et Armadillo : là où le désert finit et où commence le Far West. Des dunes,
   presque rien d'autre, et une tempête de vent qui ne s'arrête jamais tout à fait. Dessiné sur une illustration
   (assets/monde/sahara/sahara.webp) dont le ciel est découpé : le vrai ciel de jour et de nuit passe derrière.
   Le vent vient de la droite (d'Armadillo) et souffle vers la gauche, le même pour tout le monde (horloge commune) :
   - par vagues : un mur de sable entre par la droite de l'écran et traverse la carte ; là où il est passé, la
     rafale souffle, puis retombe. Entre deux vagues, une accalmie ;
   - il pousse (physics.js, wind) : vers la droite on avance à peine, vers la gauche on file, en l'air aussi ;
   - derrière une crête, sur le versant à gauche du sommet (le versant à l'ombre), il faiblit ;
   - ce qui se voit : traînées de sable, voile ocre qui s'épaissit, crêtes qui fument, empreintes effacées,
     mirage au-dessus de l'horizon, persos penchés face au vent (person.windLean) ;
   - ce qui s'entend : sound.js, ambiance « sahara ».
   Deux scorpions sortent du sable, se promènent et s'y renfoncent ; leur piqûre repousse un peu en arrière.
   ↓ devant le panneau ARMADILLO à moitié enterré (flèche jaune) : on le dégage, le vent le recouvre.
   Le bord gauche mène au Grand Erg, le bord droit à Armadillo. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Physics = window.WorldPhysics;
  const { W, H, SIGN } = Maps;
  const { KEY } = Physics;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const frac = (n) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const decor = () => Maps.sahara?.img?.decor || null;
  const sfx = (name, x, vol = 1) => window.WorldSound?.play(name, { x, vol });

  // ---------- Les dunes (relevées sur l'illustration, en coordonnées de la carte) ----------

  // Le sable de devant : la crête de la grande dune de gauche, le creux, la dune de droite.
  const GROUND = [[0, 498], [100, 470], [212, 444], [260, 452], [336, 476], [420, 496], [500, 510], [580, 520], [664, 524], [740, 516], [820, 500], [900, 486], [952, 480], [1010, 486], [1080, 496], [1160, 508], [1220, 518], [1280, 526]];
  // Les dunes du fond, plus hautes : on y saute (on les traverse par-dessous).
  const LEFT_DUNE = [[30, 366], [120, 346], [220, 322], [312, 302], [350, 322], [392, 352]];
  const RIGHT_DUNE = [[820, 398], [900, 372], [960, 346], [1004, 330], [1040, 350], [1080, 380]];
  // Le creux du milieu, où le panneau est planté.
  const MIDDLE = [[520, 464], [600, 458], [680, 460], [760, 452], [840, 446]];
  const segs = (points, extra) => points.slice(1).map(([x2, y2], i) => ({ x1: points[i][0], y1: points[i][1], x2, y2, ...extra }));
  const land = segs(GROUND, { solid: true });
  const surfaces = [...land, ...segs(LEFT_DUNE, {}), ...segs(RIGHT_DUNE, {}), ...segs(MIDDLE, {})];
  const sandy = new Set(surfaces);
  function groundY(x) {
    for (const s of land) if (x >= s.x1 && x <= s.x2) return s.y1 + (s.y2 - s.y1) * ((x - s.x1) / (s.x2 - s.x1));
    return GROUND[GROUND.length - 1][1];
  }

  // Les crêtes : les sommets d'où le vent arrache le sable, et à gauche de chacun (le versant à l'ombre) un abri.
  const CRESTS = [
    { x: 212, y: 444, lee: 180 },
    { x: 952, y: 480, lee: 170 },
    { x: 312, y: 302, lee: 200 },
    { x: 1004, y: 330, lee: 150 },
  ];
  // Les crêtes lointaines fument aussi, plus fin.
  const FAR_CRESTS = [[120, 300], [470, 292], [700, 280], [1110, 286], [1210, 302], [80, 344], [580, 320]];
  function shelter(x, y) {
    let s = 0;
    for (const c of CRESTS) {
      const d = c.x - x;
      if (d < -6 || d > c.lee || y < c.y - 12) continue;
      // Plus fort juste derrière le sommet, et seulement plus bas que lui.
      s = Math.max(s, (1 - d / c.lee) * smooth(-6, 14, d) * smooth(c.y - 12, c.y + 10, y));
    }
    return s;
  }

  // ---------- Le vent (horloge commune : la même tempête pour tout le monde) ----------

  const CYCLE = 24;          // une vague toutes les 24 s environ
  const WALL_SPEED = 620;    // px/s : le mur de sable traverse l'écran en 2 s
  const WALL_FROM = W + 260; // il entre par la droite
  const CALM = 0.2;          // la brise des accalmies
  const PUSH = 185;          // px/s au cœur d'une rafale
  function wave(n) {
    return {
      start: n * CYCLE + frac(n * 7.1) * 5,
      length: 6 + frac(n * 3.3) * 6,
      peak: 0.72 + 0.28 * frac(n * 5.9),
    };
  }
  // La rafale à l'abscisse x : elle commence quand le mur y passe.
  function gustAt(x, t) {
    const n = Math.floor(t / CYCLE);
    let g = 0;
    for (const k of [n - 1, n]) {
      const w = wave(k);
      const u = t - w.start - (WALL_FROM - x) / WALL_SPEED;
      if (u < 0) continue;
      g = Math.max(g, w.peak * smooth(0, 0.8, u) * (1 - smooth(w.length, w.length + 3.5, u)));
    }
    return g;
  }
  // Le front du mur (null s'il n'est pas à l'écran) et son épaisseur (il se dissout en traversant).
  function wallAt(t) {
    const n = Math.floor(t / CYCLE);
    for (const k of [n, n - 1]) {
      const w = wave(k);
      const x = WALL_FROM - (t - w.start) * WALL_SPEED;
      if (x < WALL_FROM && x > -500) return { x, peak: w.peak };
    }
    return null;
  }
  const strength = (x, y, t) => (CALM + (1 - CALM) * gustAt(x, t)) * (1 - 0.7 * shelter(x, y));
  const wind = (x, y, t) => -PUSH * strength(x, y, t);
  // Lu par sound.js (et pour le voile) : la rafale au milieu de l'écran.
  function weather(t) {
    return { gust: gustAt(W / 2, t), wall: wallAt(t) };
  }

  // ---------- Particules ----------

  const parts = [];
  function puff(x, y, n, opts = {}) {
    for (let i = 0; i < n && parts.length < 700; i++) {
      parts.push({
        x: x + (Math.random() - 0.5) * (opts.area || 6),
        y: y + (Math.random() - 0.5) * (opts.areaY || 4),
        vx: (opts.vx || 0) + (Math.random() - 0.5) * (opts.spread || 30),
        vy: -(opts.up || 10) * Math.random() + (Math.random() - 0.5) * 8,
        life: 0,
        max: (opts.life || 1.4) * (0.6 + Math.random() * 0.6),
        r: (opts.size || 1.6) * (0.6 + Math.random() * 0.8),
        kind: opts.kind || "grain",
      });
    }
  }
  function stepParts(dt, t) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life > p.max) {
        parts.splice(i, 1);
        continue;
      }
      // Le vent les emporte vers la gauche, plus fort dans la rafale.
      p.vx += (-PUSH * 1.6 * strength(p.x, p.y, t) - p.vx) * Math.min(1, dt * 1.4);
      p.vy += (p.kind === "smoke" ? -6 : 60) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  function drawParts(ctx) {
    for (const p of parts) {
      const k = 1 - p.life / p.max;
      if (p.kind === "smoke") {
        const r = p.r * (1 + 2.5 * (1 - k));
        ctx.globalAlpha = 0.22 * k;
        ctx.fillStyle = "#f4c27a";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 1.8, r, 0, 0, TAU);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.85 * k;
        ctx.fillStyle = p.kind === "dark" ? "#b8692a" : "#ffd58c";
        ctx.fillRect(p.x, p.y, p.r * 1.6, p.r * 0.8);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Bulles de texte ----------

  const notes = new Map();
  function note(key, x, y, text, t, { color = "#7a4a1c", dur = 2.6, big = false } = {}) {
    notes.set(key, { x, y, text, at: t, color, dur, big });
  }
  function drawNotes(ctx, t) {
    for (const [key, n] of notes) {
      const age = t - n.at;
      if (age < 0 || age > n.dur) {
        notes.delete(key);
        continue;
      }
      const k = smooth(0, 0.15, age) * (1 - smooth(n.dur - 0.4, n.dur, age));
      ctx.save();
      ctx.globalAlpha = k;
      ctx.font = `700 ${n.big ? 30 : 17}px ${SIGN}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const y = n.y - age * 10;
      if (n.big) {
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#2a1408";
        ctx.strokeText(n.text, n.x, y);
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, n.x, y);
      } else {
        const w = ctx.measureText(n.text).width + 18;
        ctx.fillStyle = "rgba(255, 246, 228, .94)";
        ctx.strokeStyle = "#2a1408";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect?.(n.x - w / 2, y - 14, w, 28, 10) ?? ctx.rect(n.x - w / 2, y - 14, w, 28);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, n.x, y + 1);
      }
      ctx.restore();
    }
  }
  const pick = (list, seed) => list[Math.floor(frac(seed) * list.length) % list.length];

  // ---------- Empreintes que le vent efface ----------

  const prints = [];
  const lastPrint = new WeakMap();
  function footprints(crowd, t) {
    for (const person of crowd) {
      const b = person.body;
      if (!b.ground || !sandy.has(b.ground) || Math.abs(b.vx) < 30) continue;
      const last = lastPrint.get(person);
      if (last && Math.abs(b.x - last.x) < 17) continue;
      const foot = !(last?.foot);
      lastPrint.set(person, { x: b.x, foot });
      prints.push({ x: b.x, y: b.y, foot, wear: 0, d: Math.sign(b.vx) });
      if (prints.length > 160) prints.shift();
    }
  }
  function wearPrints(dt, t) {
    for (let i = prints.length - 1; i >= 0; i--) {
      const p = prints[i];
      p.wear += dt * (0.05 + 0.5 * strength(p.x, p.y - 4, t));
      if (p.wear >= 1) prints.splice(i, 1);
    }
  }
  function drawPrints(ctx) {
    for (const p of prints) {
      const y = p.y + (p.foot ? 1.2 : -0.6);
      const a = 1 - p.wear;
      // Le vent comble l'empreinte par la droite : elle rétrécit vers la gauche.
      const w = 3.6 * a + 0.6;
      ctx.globalAlpha = 0.55 * a;
      ctx.fillStyle = "#a8561c";
      ctx.beginPath();
      ctx.ellipse(p.x - (1 - a) * 2, y, w, 1.2, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.45 * a;
      ctx.fillStyle = "#ffe0a0";
      ctx.beginPath();
      ctx.ellipse(p.x + w * 0.6, y - 0.8, w * 0.7, 0.9, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Le mirage au-dessus de l'horizon ----------

  const HORIZON = [258, 304];
  const mirageReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function mirage(ctx, t) {
    const image = decor();
    if (!image) return;
    const day = window.WorldSky?.state?.().light ?? 1;
    if (day < 0.4 && !Maps.desktop) return;
    const s = (image.naturalWidth || image.width) / W;
    const calm = 1 - 0.6 * gustAt(W / 2, t);
    const still = Maps.desktop && (window.kafMotionReduced ?? mirageReduced?.matches);
    const phase = still ? 0 : t;
    ctx.save();
    ctx.globalAlpha = 0.8 * smooth(0.4, 0.8, day);
    for (let y = HORIZON[0]; y < HORIZON[1]; y += 2) {
      const k = Math.sin(((y - HORIZON[0]) / (HORIZON[1] - HORIZON[0])) * Math.PI);
      const dx = Math.sin(y * 0.55 + phase * 3.1) * 1.8 * k * calm + Math.sin(y * 0.17 - phase * 1.3) * 1.1 * k;
      ctx.drawImage(image, 0, y * s, image.width, 2 * s, dx, y, W, 2);
    }
    // Une nappe qui brille, comme de l'eau, qui se déplace lentement le long de l'horizon.
    const mx = ((t * 9) % (W + 400)) - 200;
    const g = ctx.createRadialGradient(mx, 296, 2, mx, 296, 160);
    g.addColorStop(0, "rgba(220, 238, 255, .35)");
    g.addColorStop(1, "rgba(220, 238, 255, 0)");
    ctx.globalAlpha = 0.6 * calm * smooth(0.5, 0.9, day);
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(mx, 296);
    ctx.scale(1, 0.08);
    ctx.translate(-mx, -296);
    ctx.fillRect(mx - 160, 136, 320, 320);
    ctx.restore();
    ctx.restore();
    if (Maps.desktop) distantSheets(ctx, phase, day, calm);
  }

  function distantSheets(ctx, t, day, calm) {
    ctx.save();
    ctx.lineCap = "round";
    const tint = day > .5 ? "255, 227, 181" : "187, 200, 245";
    for (const [seed, x, y, width] of [[1, 508, 288, 185], [2, 783, 300, 103], [3, 1128, 291, 130]]) {
      const wave = Math.sin(t * .58 + seed * 2);
      for (let i = 0; i < 6; i++) {
        const step = i / 5;
        const left = x - width * (.55 + step * .22) + wave * 13 + 19 * Math.sin(i * 2.1);
        const right = x + width * (.54 + step * .14) + wave * 11;
        const yy = y + i * 3.1;
        ctx.strokeStyle = `rgba(${tint}, ${calm * (.32 - step * .18)})`;
        ctx.lineWidth = 1.9 - step * .6;
        ctx.beginPath();
        ctx.moveTo(left, yy);
        ctx.bezierCurveTo(x - 44, yy - 3.5, x + 17, yy + 2.7 + wave, right, yy - 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- Les scorpions ----------

  const SCORPS = [
    { cycle: 31, offset: 0, seed: 3 },
    { cycle: 37, offset: 17, seed: 11 },
  ];
  const OUT = 1.3;     // sortir du sable
  const WALK_FOR = 12; // se promener
  const IN = 1.3;      // s'y renfoncer
  // Où en est le scorpion i à l'instant t : null s'il est sous le sable.
  function scorpion(i, t) {
    const s = SCORPS[i];
    const u = t + s.offset;
    const n = Math.floor(u / s.cycle);
    const a = u - n * s.cycle;
    if (a > OUT + WALK_FOR + IN) return null;
    const x0 = 140 + frac(n * 9.7 + s.seed) * 1000;
    const w = a < OUT ? 0 : Math.min(a - OUT, WALK_FOR);
    // Une promenade hésitante : il avance, s'arrête, repart, revient un peu.
    const x = x0 + Math.sin(w * 0.45 + s.seed) * 60 + Math.sin(w * 1.3) * 12 - Math.sin(s.seed) * 60;
    const v = Math.cos(w * 0.45 + s.seed) * 0.45 * 60 + Math.cos(w * 1.3) * 1.3 * 12;
    const rise = a < OUT ? a / OUT : a > OUT + WALK_FOR ? 1 - (a - OUT - WALK_FOR) / IN : 1;
    return { x, y: groundY(x), d: v >= 0 ? 1 : -1, moving: Math.abs(v) > 6 && a > OUT && a < OUT + WALK_FOR, rise, out: rise > 0.85, key: `${i}:${n}`, a };
  }
  const stungAt = new WeakMap();
  const strikes = [0, 0];
  const dugUp = new Set();
  function scorpions(t, crowd) {
    for (let i = 0; i < SCORPS.length; i++) {
      const sc = scorpion(i, t);
      if (!sc) continue;
      // Sable qui gicle quand il sort et quand il replonge.
      const gust = window.WorldMaps.desktop ? gustAt(sc.x, t) : 0;
      if ((sc.a < OUT || sc.rise < 1) && (Math.sin(Math.floor(t * 30) * 13 + i * 31) + 1) / 2 < 0.5 + gust * 0.35) puff(sc.x, sc.y - 2, 1, { spread: 50 + gust * 35, up: 60 + gust * 24, size: 1.4 + gust * 0.5, kind: "dark" });
      if (sc.a < 0.1 && !dugUp.has(sc.key)) {
        dugUp.add(sc.key);
        sfx("crunch", sc.x, 0.15);
      }
      if (!sc.out) continue;
      for (const person of crowd) {
        const b = person.body;
        if (!b.ground || !land.includes(b.ground) || Math.abs(b.x - sc.x) > 20 || Math.abs(b.y - sc.y) > 16) continue;
        if (t - (stungAt.get(person) || -9) < 1.6) continue;
        stungAt.set(person, t);
        strikes[i] = t;
        // Piqué : un petit bond en arrière, loin de la queue. Rien de plus.
        const away = Math.sign(b.x - sc.x) || -sc.d;
        b.vx = away * 330;
        b.vy = -360;
        b.ground = null;
        sfx("thunk", b.x, 0.35);
        note(`aie-${person.id}`, b.x, b.y - 110, pick(["Aïe !", "Ça pique.", "Sale bête.", "Ouille !"], t * 7.3), t, { color: "#a8301c" });
      }
    }
  }
  // Le scorpion (v2) : la carapace en anneaux en volume, huit pattes articulées qui trottinent, deux grosses pinces
  // qui claquent, la queue en perles qui se balance et pique, l'aiguillon doré, deux yeux brillants et les joues roses.
  function drawScorpion(ctx, sc, t, strike) {
    const F = window.Faune;
    const sink = (1 - sc.rise) * 16;
    const ink = "#2a1408";
    const SHELL = "#7a4520";
    const opts = (top, bottom, extra = {}) => ({ top, bottom, line: 1.5, belly: 0.3, back: -0.15, ink, ...extra });
    ctx.save();
    // Sous le sable, rien ne se voit.
    ctx.beginPath();
    ctx.rect(sc.x - 40, sc.y - 60, 80, 60 + 2);
    ctx.clip();
    ctx.translate(sc.x, sc.y + sink);
    ctx.scale(sc.d, 1);
    const step = sc.moving ? t * 16 : 0;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Les pattes : deux segments, la couleur dans un trait d'encre.
    for (let k = 0; k < 4; k++) {
      const lx = -6 + k * 4;
      const lift = Math.sin(step + k * 1.6) * 1.5;
      for (const side of [-1, 1]) {
        const leg = new Path2D();
        leg.moveTo(lx, -4);
        leg.lineTo(lx + side * 2 + 2, -6.5 + lift * side);
        leg.lineTo(lx + side * 4 + 3, 0);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.6;
        ctx.stroke(leg);
        ctx.strokeStyle = side > 0 ? "#9a5e2c" : "#6a3a18";
        ctx.lineWidth = 1.1;
        ctx.stroke(leg);
      }
    }
    // Les pinces : le bras, puis la pince en volume qui s'ouvre.
    const snap = 0.3 + 0.3 * Math.sin(t * 5 + sc.x);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(9, -5 + side * 2);
      ctx.rotate(side * 0.35);
      const arm = new Path2D();
      arm.moveTo(0, 0);
      arm.lineTo(6.5, side * 1.5);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.4;
      ctx.stroke(arm);
      ctx.strokeStyle = SHELL;
      ctx.lineWidth = 1.8;
      ctx.stroke(arm);
      const claw = new Path2D();
      claw.ellipse(9.2, side * 1.5, 3.6, 2.4, 0, 0, TAU);
      F.body(ctx, claw, SHELL, opts(side * 1.5 - 2.4, side * 1.5 + 2.4, { shine: [8.4, side * 1.5 - 1.1, 1] }));
      const finger = new Path2D();
      finger.moveTo(11.5, side * 1.5 - 0.6);
      finger.quadraticCurveTo(14, side * 1.5 + side * snap * 1.5, 14.6, side * 1.5 + side * snap * 3);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.stroke(finger);
      ctx.strokeStyle = "#9a5e2c";
      ctx.lineWidth = 1.1;
      ctx.stroke(finger);
      ctx.restore();
    }
    // Le corps : la carapace bombée, ses anneaux, un reflet.
    const shell = new Path2D();
    shell.ellipse(0, -5, 10, 4.4, 0, 0, TAU);
    F.body(ctx, shell, SHELL, opts(-9.4, -0.6, { shine: [-2, -7.6, 2.6] }));
    ctx.save();
    ctx.clip(shell);
    ctx.strokeStyle = "rgba(42, 20, 8, .45)";
    ctx.lineWidth = 0.8;
    for (const rx of [-5, -1.5, 2]) {
      ctx.beginPath();
      ctx.moveTo(rx, -10);
      ctx.quadraticCurveTo(rx + 1.3, -5, rx, 0);
      ctx.stroke();
    }
    ctx.restore();
    // La queue en perles : chaque anneau en volume, de la base à l'aiguillon.
    const hit = t - strike < 0.35 ? Math.sin(((t - strike) / 0.35) * Math.PI) : 0;
    const sway = Math.sin(t * 2.3 + sc.x * 0.1) * 0.12;
    const pts = [];
    let a = Math.PI + 0.5 + sway;
    let px = -9;
    let py = -6;
    for (let k = 0; k < 6; k++) {
      pts.push([px, py]);
      a += 0.42 + hit * 0.25;
      px += Math.cos(a) * 4.2;
      py += Math.sin(a) * 4.2;
    }
    pts.forEach(([x, y], k) => {
      const r = 2.6 - k * 0.12;
      const bead = new Path2D();
      bead.arc(x, y, r, 0, TAU);
      F.body(ctx, bead, k % 2 ? "#8a5124" : SHELL, opts(y - r, y + r, { line: 1.3, rim: false, shine: [x - r * 0.35, y - r * 0.4, r * 0.4] }));
    });
    // L'aiguillon doré.
    const sting = new Path2D();
    sting.moveTo(px - Math.cos(a) * 3, py - Math.sin(a) * 3);
    sting.lineTo(px + Math.cos(a + 1.2) * 5, py + Math.sin(a + 1.2) * 5);
    sting.lineTo(px + Math.cos(a) * 3, py + Math.sin(a) * 3);
    sting.closePath();
    F.body(ctx, sting, "#e0b04a", opts(py - 4, py + 4, { line: 1.3, rim: false }));
    // Deux yeux brillants, les joues roses.
    F.eye(ctx, 6.2, -7.4, 1.25, { look: [0.6, 0], blink: (t * 0.4 + sc.x * 0.01) % 1 < 0.05 ? 1 : 0, ink });
    F.eye(ctx, 3.4, -7.8, 1.1, { look: [0.6, 0], blink: (t * 0.4 + sc.x * 0.01) % 1 < 0.05 ? 1 : 0, ink });
    F.blush(ctx, 6.4, -4.6, 1.8, 1, 0.5);
    ctx.restore();
  }

  // ---------- Le panneau ARMADILLO, à moitié enterré ----------

  const BOARD = { x: 644, y: 432, foot: 460, half: 46 };
  let clearedAt = -99;
  const boardDiggers = new Map();
  let boardDuoAt = -99;
  const BOARD_LINES = ["Armadillo, par là.", "Il était sous le sable.", "Tout droit, contre le vent.", "Le vent le r'couvrira.", "Le Far West, c'est à droite."];
  function useBoard(person, t) {
    clearedAt = t;
    sfx("crunch", BOARD.x, 0.4);
    puff(BOARD.x, BOARD.foot - 4, 16, { spread: 120, up: 120, area: 40, size: 1.8 });
    note("board", BOARD.x, BOARD.y - 70, pick(BOARD_LINES, t * 3.1 + person.body.x), t);
    if (window.WorldMaps.desktop) {
      const prior = [...boardDiggers.values()].find((hit) => hit.id !== person.id && t - hit.at < 2.5);
      boardDiggers.set(person.id, { id: person.id, at: t });
      for (const [id, hit] of boardDiggers) if (t - hit.at > 4) boardDiggers.delete(id);
      if (prior && t - boardDuoAt > 6) {
        boardDuoAt = t;
        puff(BOARD.x, BOARD.foot - 14, 14, { spread: 150, up: 155, area: 55, size: 2.2 });
        note("board-duo", BOARD.x, BOARD.y - 98, "À deux, le panneau re-disparaît !", t, { dur: 3 });
      }
    }
  }
  function boardFx(ctx, t) {
    // Une fois dégagé, le pied du panneau se voit… puis le vent le réensable (8 s au calme, plus vite en rafale).
    const age = t - clearedAt;
    if (age < 0 || age > 10) return;
    const k = 1 - smooth(0, 9 - 4 * gustAt(BOARD.x, t), age);
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = "#5a3416";
    ctx.strokeStyle = "#2a1408";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.rect(BOARD.x - 3, BOARD.foot - 6, 6, 12);
    ctx.fill();
    ctx.stroke();
    // Un petit creux autour du poteau.
    ctx.fillStyle = "rgba(150, 70, 20, .45)";
    ctx.beginPath();
    ctx.ellipse(BOARD.x, BOARD.foot + 5, 20, 4, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Le sable qui retombe dessus.
    if (Math.random() < 0.3 * k) puff(BOARD.x + 30, BOARD.foot - 10, 1, { vx: -60, up: 10, size: 1.2 });
  }
  function boardAt(person) {
    const b = person.body;
    if (!b.ground || b.sit || b.climb || Math.abs(b.vx) > 70) return false;
    return Math.abs(b.x - BOARD.x) <= BOARD.half;
  }

  // ---------- Ce que les persos font ----------

  const seen = new WeakMap();
  const leaning = new Set();
  const gustGagAt = new WeakMap();
  function uses(t, crowd) {
    for (const person of crowd) {
      const b = person.body;
      const was = seen.get(person) || { down: true, landed: b.landed };
      const down = Boolean(b.k & KEY.down);
      if (down && !was.down && boardAt(person)) useBoard(person, t);
      // Un atterrissage un peu fort soulève un nuage, aussitôt emporté.
      if (b.landed !== was.landed && b.ground && (b.landSpeed || 0) > 300) puff(b.x, b.y - 2, 8, { spread: 80, up: 30, area: 18, kind: "smoke", size: 3 });
      seen.set(person, { down, landed: b.landed });
      // Penché face au vent : la tête vers la droite, d'où il vient, un peu plus en avançant contre lui.
      const s = strength(b.x, b.y - 10, t);
      if (window.WorldMaps.desktop && b.ground && Math.abs(b.vx) > 160 && gustAt(b.x, t) > 0.72 && Math.abs(b.vx) * Math.sign(b.vx) * Math.sign(wind(b.x, b.y - 10, t)) < 0 && t - (gustGagAt.get(person) ?? -99) > 12) {
        gustGagAt.set(person, t);
        puff(b.x, b.y - 3, 5, { spread: 55, up: 32, area: 18, size: 2 });
        note(`gust-${person.id}`, b.x, b.y - 88, "Le vent vote contre.", t, { dur: 2.2, color: "#8e541e" });
      }
      const lean = b.swim || b.sit || b.climb ? 0 : (0.06 + 0.22 * s) * (b.ground ? 1 : 0.6) * (Math.sign(b.vx) > 0 ? 1.25 : 1);
      leaning.add(person);
      person.windLean = (person.windLean || 0) + (lean + Math.sin(t * 9 + b.x) * 0.02 * s - (person.windLean || 0)) * 0.15;
    }
  }
  function useHint(ctx, t, crowd) {
    const me = crowd.find((p) => p.isMe);
    if (!me || !boardAt(me)) return;
    const x = BOARD.x;
    const y = BOARD.y - 38 + Math.sin(t * 6) * 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = "rgba(255, 211, 46, .95)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#1a1030";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x, y + 5);
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x + 5, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }

  // ---------- La tempête qu'on voit ----------

  // Traînées de sable : des fils qui filent vers la gauche, plus nombreux et plus longs dans la rafale.
  const STREAKS = Array.from({ length: 90 }, (_, i) => ({ y: 250 + frac(i * 1.7) * 470, speed: 0.7 + frac(i * 2.3) * 0.8, len: 40 + frac(i * 4.1) * 110, phase: frac(i * 6.7), on: frac(i * 8.3) }));
  function streaks(ctx, t) {
    ctx.save();
    ctx.lineCap = "round";
    for (const s of STREAKS) {
      const x = W + 200 - ((s.phase * (W + 400) + t * 900 * s.speed) % (W + 400));
      const g = gustAt(x, t);
      if (s.on > 0.15 + g * 0.85) continue;
      const len = s.len * (0.4 + g);
      const y = s.y + Math.sin(t * 2 + s.phase * 9) * 6;
      const grad = ctx.createLinearGradient(x, 0, x + len, 0);
      grad.addColorStop(0, `rgba(255, 222, 160, ${0.55 * (0.3 + g)})`);
      grad.addColorStop(1, "rgba(255, 222, 160, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1 + s.speed;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y - 3, x + len, y + 1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Le voile ocre : là où la rafale souffle, l'air se charge de sable.
  function veil(ctx, t) {
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    for (let k = 0; k <= 8; k++) {
      const x = (k / 8) * W;
      grad.addColorStop(k / 8, `rgba(206, 132, 58, ${0.04 + 0.42 * gustAt(x, t) ** 1.3})`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
  // Le mur de sable : un rideau qui bouillonne et entre par la droite, devant chaque rafale.
  function sandWall(ctx, t) {
    const wall = wallAt(t);
    if (!wall) return;
    const x = wall.x;
    // Il s'épuise en traversant : épais à l'entrée, plus fin à gauche.
    const thick = wall.peak * (0.55 + 0.45 * smooth(-300, W, x));
    ctx.save();
    // Le corps du mur : un rideau épais juste derrière le front, qui s'éclaircit vers la droite.
    const grad = ctx.createLinearGradient(x - 60, 0, x + 900, 0);
    grad.addColorStop(0, "rgba(200, 122, 54, 0)");
    grad.addColorStop(0.12, `rgba(200, 122, 54, ${0.72 * thick})`);
    grad.addColorStop(0.4, `rgba(214, 142, 70, ${0.5 * thick})`);
    grad.addColorStop(1, `rgba(214, 142, 70, ${0.12 * thick})`);
    ctx.fillStyle = grad;
    ctx.fillRect(x - 60, 0, 960, H);
    // Le front qui roule : des volutes douces qui montent en tournant, en trois rangs décalés,
    // le haut du mur en avance sur le bas.
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 17; k++) {
        const climb = (t * (40 + row * 12) + frac(k * 5.3 + row) * 60) % 60;
        const y = H + 30 - k * 50 - climb;
        const lead = (1 - y / H) * 70;
        const r = 46 + 30 * frac(k * 3.1 + row * 1.7) + Math.sin(t * 2.4 + k * 1.3 + row) * 8;
        const bx = x - lead + row * 38 + Math.sin(t * 2.2 + k * 2.1 + row * 1.9) * 14;
        const puffGrad = ctx.createRadialGradient(bx, y, r * 0.15, bx, y, r);
        const shade = row === 0 ? "236, 172, 98" : row === 1 ? "212, 140, 70" : "190, 114, 50";
        puffGrad.addColorStop(0, `rgba(${shade}, ${0.75 * thick})`);
        puffGrad.addColorStop(0.65, `rgba(${shade}, ${0.45 * thick})`);
        puffGrad.addColorStop(1, `rgba(${shade}, 0)`);
        ctx.fillStyle = puffGrad;
        ctx.fillRect(bx - r, y - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  // ---------- Le décor ----------

  function paintSky() {}
  function paintBack(ctx) {
    const image = decor();
    if (!image) {
      // Sans l'image : un sable tout simple, pour qu'on puisse quand même marcher.
      ctx.fillStyle = "#e8a64a";
      ctx.beginPath();
      GROUND.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      return;
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, W, H);
    // La nuit, le sable doré prend la lune : un bleu posé sur le sable seul (source-atop : le ciel transparent garde
    // ses étoiles), en plus du voile commun, sinon les dunes restent jaunes de plein jour sous un ciel étoilé.
    // Le calque est peint une fois : animate le repeint quand la lumière a bougé (paintedLight).
    const dark = 1 - (window.WorldSky?.state?.().light ?? 1);
    paintedLight = 1 - dark;
    if (dark > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = `rgba(52, 64, 130, ${0.42 * dark})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  let paintedLight = 1;
  function relight() {
    const light = window.WorldSky?.state?.().light ?? 1;
    if (Math.abs(light - paintedLight) > 0.04) {
      paintedLight = light;
      window.dispatchEvent(new Event("monde:repaint"));
    }
  }
  // Un voile de sable bas devant l'horizon, dans le ciel : l'air jaunit pendant les rafales.
  function animateSky(ctx, t) {
    const g = gustAt(W / 2, t);
    const grad = ctx.createLinearGradient(0, 120, 0, 320);
    grad.addColorStop(0, "rgba(226, 160, 90, 0)");
    grad.addColorStop(1, `rgba(226, 160, 90, ${0.15 + 0.45 * g})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 120, W, 200);
  }

  let lastT = null;
  let roarWas = 0;
  function animate(ctx, t, crowd) {
    const dt = lastT === null ? 0 : clamp(t - lastT, 0, 0.1);
    lastT = t;
    relight();
    mirage(ctx, t);
    // Les crêtes fument : le sable arraché file vers la gauche.
    for (const c of CRESTS) {
      const s = strength(c.x + 4, c.y - 20, t);
      if (Math.random() < s * 1.4) puff(c.x + 2, c.y - 2, 1, { kind: "smoke", up: 12, size: 3 + 3 * s, area: 10, life: 1.6 });
      if (Math.random() < s * 1.8) puff(c.x + 2, c.y - 1, 1 + Math.round(s * 2), { up: 30, size: 1.3, life: 1.1 });
    }
    for (const [x, y] of FAR_CRESTS) {
      const s = gustAt(x, t);
      if (Math.random() < s * 0.5) puff(x, y, 1, { kind: "smoke", up: 4, size: 1.5 + 1.5 * s, area: 8, life: 1.3 });
    }
    // Ce que le vent soulève au ras du sol pendant les rafales.
    const g = gustAt(W / 2, t);
    if (Math.random() < g * 0.8) {
      const x = Math.random() * W;
      puff(x, groundY(x) - 2, 2, { up: 14, size: 1.2, life: 0.9 });
    }
    // Chaque rafale se fait entendre quand elle arrive.
    if (g > 0.4 && roarWas <= 0.4) sfx("whoosh", W, 0.08 + 0.12 * g);
    roarWas = g;
    stepParts(dt, t);
    wearPrints(dt, t);
    footprints(crowd, t);
    uses(t, crowd);
    scorpions(t, crowd);
    drawPrints(ctx);
    boardFx(ctx, t);
    for (let i = 0; i < SCORPS.length; i++) {
      const sc = scorpion(i, t);
      if (sc) drawScorpion(ctx, sc, t, strikes[i]);
    }
  }
  function animateFront(ctx, t, crowd) {
    drawParts(ctx);
    veil(ctx, t);
    streaks(ctx, t);
    sandWall(ctx, t);
    useHint(ctx, t, crowd);
    drawNotes(ctx, t);
  }
  function leave() {
    parts.length = 0;
    prints.length = 0;
    for (const person of leaning) person.windLean = 0;
    leaning.clear();
  }

  Maps.define({
    id: "sahara",
    sceneFloor: groundY,
    name: "Le Sahara",
    art: { decor: "/assets/monde/sahara/sahara.webp?v=1" },
    spawn: { x: 60, y: groundY(60) - 2 },
    surfaces,
    sky: { colors: ["#6d8fc4", "#a9b8cf", "#e6b98a", "#f0c99a"], bottom: 320 },
    exits: [
      // Retour au Grand Erg, sur le sable du bord droit.
      { side: "left", to: "erg", spawn: { x: 1240, y: 538, d: -1 } },
      // Armadillo, en bas à gauche, sur la terre battue devant le dispensaire.
      { side: "right", to: "armadillo", spawn: { x: 40, y: 681, d: 1 } },
    ],
    wind,
    // Le temps qu'il fait à l'instant t (horloge commune) : { gust, wall } ; sound.js le lit.
    weather,
    paintSky,
    animateSky,
    paintBack,
    animate,
    animateFront,
    leave,
  });
})();
