/* Kafmonde — ce que le lieu fait aux persos, et qui se voit sans rien faire :
   - le froid (dehors, sous la neige) : la buée, plus rapide après une course ; immobile, on grelotte et on se frotte les
     mains ; la neige se pose sur tout ce qui dépasse, et tombe d'un coup quand on se secoue en repartant ;
   - la chaleur : rentré, ou devant la cheminée du Chalet, les joues rosissent ;
   - l'eau : on en sort dégoulinant, avec des flaques, puis on se secoue ; debout au-dessus, on s'y reflète ;
   - la démarche : sautillante après un rire, traînante après un ouin ouin, sur la pointe des pieds près d'un dormeur ;
     demi-tour en pleine course : on dérape ;
   - une tenue changée : un tour sur soi dans un petit nuage ;
   - la lumière : le bleu de la lune et l'or du soir dehors (tint), le feu et les lampes dedans (light) ;
   - les boules de neige (B) : l'objet partagé « boule » du lieu, que chacun voit partir et s'écraser.
   Tout se déduit de ce que chacun voit déjà des autres : rien de plus ne part en ligne, sauf les boules de neige.
   Le Lac gelé et la Kafboîte avaient déjà les leurs (maps/lac.js, maps/kafboite.js) : on les laisse faire. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const { KEY, WALK } = window.WorldPhysics;
  // « Moins d'animations » (réglage de l'appareil) : ni tremblement ni lumière qui vacille ; les gestes, courts, restent.
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const phone = () => Boolean(window.MondeMobile?.phone);
  const INK = "#1f1226";

  // Ces cartes ont déjà leur buée ; le Lac a aussi l'eau, les reflets et la lumière.
  const OWN_BREATH = new Set(["pistes", "piste", "lac", "station", "sommet", "telesiege"]);
  const MOUNTAIN = new Set(["pistes", "piste", "lac", "station", "sommet"]);
  // La cheminée du Chalet, en px de carte.
  const HEAT = { chalet: [1082, 271, 250] };

  let game = {};
  let env = { mapId: "", map: null, cold: false, snowing: false };
  const states = new WeakMap();
  let parts = [];
  let puddles = [];
  let balls = [];
  let place = "";

  const of = (person) => {
    let s = states.get(person);
    if (!s) states.set(person, s = { snow: 0, wet: 0, puffed: 0, cold: 0, rosy: 0, toes: 0, breathAt: 0, dripAt: 0, look: null, key: "", vx: 0 });
    return s;
  };
  const xOf = (p) => p.body.x + (p.offsetX || 0);
  const yOf = (p) => p.body.y + (p.offsetY || 0) + (p.sink || 0);
  const topOf = (p) => window.WorldArt.topOf(p) * (p.depthScale || 1);
  const since = (now, at) => (now - (at ?? -1e9)) / 1000;

  function emit(kind, x, y, now, opt = {}) {
    parts.push({ kind, x, y, vx: 0, vy: 0, g: 0, r: 2, grow: 0, life: 0.8, alpha: 1, color: "#ffffff", at: now, ...opt });
    if (parts.length > 260) parts.splice(0, parts.length - 260);
  }
  const burst = (n, make) => { for (let i = 0; i < (phone() ? Math.ceil(n * 0.6) : n); i += 1) make(i); };

  // ---------- À chaque image ----------

  // people : ceux du lieu ; mapId, map ; snowing : la neige tombe ici (noel.js).
  function tick(people, dt, now, mapId, map, snowing) {
    if (place !== mapId) { place = mapId; parts = []; puddles = []; balls = []; }
    env = { mapId, map, snowing, cold: !map.indoor && (snowing || MOUNTAIN.has(mapId) || Boolean(window.WorldMeteo?.froid?.())) };
    const sleepers = people.filter((p) => (p.anim.asleep || 0) > 0.9);
    for (const person of people) if (!person.vanish) live(person, of(person), dt, now, sleepers);
    if (balls.length) fly(people, now);
  }

  // Ce qui se porte : la danse, le statut ou « ne pas déranger » ne font pas tourner.
  const WORN = ["c", "e", "ec", "h", "hk", "p", "a", "o", "oc", "n", "nc", "q", "qc", "wh", "ws", "wg", "wt", "wc", "b", "bs", "k", "kc", "hr", "hc", "sb", "bc", "bo", "ai"];
  const HAPPY = new Set([0, 1, 2, 8, 11]);
  const SAD = new Set([3, 6]);

  function live(person, s, dt, now, sleepers) {
    const { body, anim } = person;
    const x = xOf(person), y = yOf(person);
    const size = person.depthScale || 1;
    const speed = Math.abs(body.vx) + (body.aisle ? Math.abs(body.vy) : 0);
    const moving = speed > 20 || (!body.ground && !body.sit);
    const free = Boolean(body.ground) && !body.sit && !body.swim && !(body.climb && !body.aisle) && !body.gear && !body.sliding;

    // Une autre tenue : un tour sur soi (une seule fois si l'on essaie vite plusieurs choses).
    if (person.look !== s.look) {
      const key = WORN.map((k) => person.look?.[k] || 0).join();
      if (s.look && key !== s.key && since(now, s.spinAt) > 0.9) {
        s.spinAt = now;
        burst(12, (i) => {
          const a = (i / 12) * TAU + Math.random() * 0.8;
          emit("cloud", x + Math.cos(a) * 14 * size, y - (26 + Math.sin(a) * 20) * size, now, { vx: Math.cos(a) * (30 + Math.random() * 40), vy: Math.sin(a) * 26 - 12, r: (6 + Math.random() * 4) * size, grow: 14, life: 0.5 + Math.random() * 0.25, alpha: 0.9 });
        });
      }
      s.look = person.look;
      s.key = key;
    }

    // L'humeur : le dernier smiley donne la démarche un moment.
    if (person.emote && person.emote !== s.emote) {
      s.emote = person.emote;
      s.mood = HAPPY.has(person.emote.e) ? 1 : SAD.has(person.emote.e) ? -1 : 0;
      s.moodUntil = now + 18_000;
    }

    // Demi-tour en pleine course : les pieds partent, le corps reste derrière.
    const want = body.k & KEY.left ? -1 : body.k & KEY.right ? 1 : 0;
    if (free && Math.abs(s.vx) > WALK * 1.12 && !body.ground.ice && want === -Math.sign(s.vx) && since(now, s.skidAt) > 0.5) {
      s.skidAt = now;
      s.skidD = Math.sign(s.vx);
      game.dust?.(person, x + s.skidD * 10, now);
    }
    s.vx = body.vx;

    // Sur la pointe des pieds, près de quelqu'un qui dort.
    const hush = free && sleepers.some((p) => p !== person && Math.hypot(p.body.x - body.x, p.body.y - body.y) < 140);
    s.toes += ((hush ? 1 : 0) - s.toes) * Math.min(1, dt * 6);

    // Le froid. puffed : essoufflé (la buée s'accélère).
    s.puffed = clamp(s.puffed + (speed > WALK * 1.12 ? dt / 3.5 : -dt / 7));
    const out = env.cold && !body.swim;
    const still = out && !moving ? (s.stillFor = (s.stillFor || 0) + dt) : (s.stillFor = 0);
    s.cold += ((still > 5 && !body.dance ? 1 : 0) - s.cold) * Math.min(1, dt * 1.5);
    if (out && !OWN_BREATH.has(env.mapId) && now > s.breathAt) {
      if (s.breathAt) breathe(person, s, x, y, size, now);
      s.breathAt = now + (2700 - 1750 * s.puffed) * (0.85 + Math.random() * 0.3);
    }

    // La neige : il faut rester là une bonne minute pour en être couvert.
    if (out && env.snowing && still > 4) s.snow = Math.min(1, s.snow + dt / 60);
    else if (s.snow > 0) {
      if (moving) {
        if (s.snow > 0.15) shake(person, s, x, y, size, now, "flake", Math.round(8 + s.snow * 18));
        s.snow = 0;
      } else if (!out) s.snow = Math.max(0, s.snow - dt / 5);
    }

    // La chaleur : on vient de rentrer du froid, ou le feu est tout près.
    if (out) s.wasOut = now;
    const fire = HEAT[env.mapId];
    const near = fire ? smooth((1 - Math.hypot(body.x - fire[0], body.y - 30 - fire[1]) / fire[2]) * 2) : 0;
    const back = env.map.indoor && s.wasOut ? clamp((22 - since(now, s.wasOut)) / 6) : 0;
    s.rosy += (Math.max(near, back, s.cold * 0.75) - s.rosy) * Math.min(1, dt * 1.2);
    anim.rosy = s.rosy > 0.05 ? s.rosy * 0.42 : 0;

    // L'eau.
    if (env.mapId === "lac") return;
    if (body.swim) { s.wet = 1; s.shaken = false; s.dryFor = 0; return; }
    if (s.wet <= 0) return;
    s.wet = Math.max(0, s.wet - dt / (near ? 8 : 26));
    if (body.ground && !body.ground.water && now > s.dripAt) {
      s.dripAt = now + 120 + 420 * (1 - s.wet) + Math.random() * 160;
      const dx = (Math.random() - 0.5) * 24 * size;
      emit("drop", x + dx, y - (8 + Math.random() * 30) * size, now, { vy: 40, g: 620, r: 1.9, life: 0.3, color: "#9fdcff" });
      const last = s.puddle;
      if (last && now - last.at < 9000 && Math.hypot(last.x - x, last.y - y) < 16) { last.r = Math.min(22, last.r + 1.1); last.at = now; }
      else if (!body.ground.move) { puddles.push(s.puddle = { x, y, r: 6 * size, at: now }); if (puddles.length > 40) puddles.shift(); }
    }
    s.dryFor = body.ground && !moving ? (s.dryFor || 0) + dt : 0;
    if (!s.shaken && s.dryFor > 0.7 && !body.sit) {
      s.shaken = true;
      s.wet *= 0.55;
      shake(person, s, x, y, size, now, "drop", 22);
    }
  }

  function breathe(person, s, x, y, size, now) {
    const d = person.anim.turn >= 0 ? 1 : -1;
    const mouth = Math.min(58, window.WorldArt.topOf(person)) * 0.56 * size;
    burst(3, (i) => emit("breath", x + d * (12 + i * 3) * size, y - mouth, now + i * 60, {
      vx: d * (20 + i * 7) + person.body.vx * 0.35, vy: -9 - Math.random() * 6, r: (2.4 + i * 0.7) * size, grow: 8 + 4 * s.puffed, life: 1 + i * 0.15, alpha: 0.5 + 0.2 * s.puffed,
    }));
  }

  // Il se secoue, et tout part autour.
  function shake(person, s, x, y, size, now, kind, n) {
    s.shakeAt = now;
    const top = Math.min(75, window.WorldArt.topOf(person)) * size;
    burst(n, (i) => {
      const side = i % 2 ? 1 : -1;
      emit(kind, x + side * (6 + Math.random() * 12) * size, y - top * (0.25 + Math.random() * 0.75), now + Math.random() * 260, {
        vx: side * (50 + Math.random() * 130), vy: -40 - Math.random() * 130, g: kind === "drop" ? 720 : 420, r: 1.6 + Math.random() * 1.8, life: 0.75, color: kind === "drop" ? "#9fdcff" : "#ffffff",
      });
    });
    if (person.isMe) game.sound?.(kind === "drop" ? "splat" : "snowstep", x, 0.5);
  }

  // ---------- La pose (art.js, drawLeaning) ----------

  // Ce qui s'ajoute à son mouvement : { dx, dy, rot, sx, sy }, ou null.
  function move(person, now) {
    const s = states.get(person);
    if (!s) return null;
    const { body, anim } = person;
    const d = body.d || 1;
    let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, any = false;
    let age = since(now, s.spinAt);
    if (age < 0.7) {
      const k = age / 0.7;
      sx *= Math.cos(TAU * 2 * (1 - (1 - k) ** 2)); dy -= Math.sin(Math.PI * k) * 9; any = true;
    }
    age = since(now, s.skidAt);
    if (age < 0.36) { rot -= s.skidD * 0.34 * Math.sin(Math.PI * Math.sqrt(age / 0.36)); any = true; }
    age = since(now, s.shakeAt);
    if (age < 0.6) { const k = 1 - age / 0.6; rot += Math.sin(age * 48) * 0.17 * k; dx += Math.sin(age * 48 + 1) * 2.4 * k; any = true; }
    age = since(now, s.hitAt);
    if (age < 0.5) { rot += s.hitD * 0.32 * Math.sin(Math.PI * Math.sqrt(age / 0.5)); any = true; }
    age = since(now, s.throwAt);
    if (age < 0.55) {
      if (age < RELEASE) { const k = Math.sin((Math.PI / 2) * (age / RELEASE)); sy *= 1 - 0.2 * k; rot -= d * 0.12 * k; }
      else rot += d * 0.24 * Math.sin(Math.PI * clamp((age - RELEASE) / (0.55 - RELEASE)));
      any = true;
    }
    if (s.cold > 0.05 && !(anim.asleep > 0.5)) {
      // Par bouffées : on grelotte, on se reprend.
      const wave = clamp(Math.sin(now / 900 + (anim.snowOffset || 0) * 3) * 2);
      if (!calm.matches) dx += Math.sin(now / 17) * 0.85 * s.cold * wave; sy *= 1 - 0.03 * s.cold; any = true;
    }
    const walking = body.ground && !body.sit && !body.dance && !body.swim && !body.gear && Math.abs(body.vx) > 30;
    if (s.toes > 0.05) {
      sy *= 1 + 0.08 * s.toes; sx *= 1 - 0.04 * s.toes;
      if (walking) dy -= (1 + Math.abs(Math.sin(anim.walk)) * 2.4) * s.toes;
      any = true;
    } else if (walking && s.mood && now < s.moodUntil) {
      if (s.mood > 0) { const hop = Math.abs(Math.sin(anim.walk / 2)); dy -= hop * 8; sy *= 0.97 + hop * 0.07; rot += Math.sin(anim.walk / 2) * 0.06; }
      else { rot += d * 0.13; sy *= 0.94 + Math.abs(Math.sin(anim.walk / 2)) * 0.035; }
      any = true;
    }
    return any ? { dx, dy, rot, sx, sy } : null;
  }
  // Les pas ne s'entendent presque plus sur la pointe des pieds.
  const hush = (person) => 1 - 0.8 * (states.get(person)?.toes || 0);

  // ---------- Sur le perso ----------

  // Une petite toile par usage, à la finesse de l'écran : le perso redessiné seul, pour le blanchir, l'éclairer, le refléter.
  const pads = {};
  function pad(name, w, h) {
    const c = pads[name] ||= document.createElement("canvas").getContext("2d");
    if (c.canvas.width < w || c.canvas.height < h) { c.canvas.width = Math.max(c.canvas.width, w); c.canvas.height = Math.max(c.canvas.height, h); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    return c;
  }
  function shot(ctx, person, x, y, redraw) {
    const m = ctx.getTransform();
    const s = Math.min(phone() ? 2 : 3, Math.hypot(m.a, m.b) || 1);
    const up = window.WorldArt.topOf(person) + 40;
    const box = { x: x - 75, y: y - up, w: 150, h: up + 14 };
    const w = Math.ceil(box.w * s), h = Math.ceil(box.h * s);
    const c = pad("shot", w, h);
    c.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
    // La main (persos.js) est relevée en pixels de la toile où l'on dessine : on rend celle de la vraie scène.
    const hand = person.anim.hand;
    c.save();
    try { redraw(c); } finally { c.restore(); person.anim.hand = hand; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    return { c, w, h, box, s };
  }

  // La neige tenue : le perso en blanc, moins lui-même un peu plus bas ; il reste tout ce qui regarde le ciel.
  function whiten(ctx, s, sprite) {
    const { c, w, h, box, s: k } = sprite;
    const deep = (1.5 + 6 * s.snow) * k;
    const work = pad("snow", w, h);
    work.drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h);
    work.globalCompositeOperation = "source-in";
    work.fillStyle = "#f7fbff";
    work.fillRect(0, 0, w, h);
    work.globalCompositeOperation = "destination-out";
    work.drawImage(c.canvas, 0, 0, w, h, 0, deep, w, h);
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.snow * 5);
    // Son dessous, bleu, un peu plus bas ; puis elle, bien blanche.
    const shade = pad("snowShade", w, h);
    shade.drawImage(work.canvas, 0, 0, w, h, 0, 0, w, h);
    shade.globalCompositeOperation = "source-in";
    shade.fillStyle = "#a9c4ea";
    shade.fillRect(0, 0, w, h);
    ctx.drawImage(shade.canvas, 0, 0, w, h, box.x, box.y + 0.4 - s.snow * 0.6, box.w, box.h);
    ctx.drawImage(work.canvas, 0, 0, w, h, box.x, box.y - 1.2 - s.snow * 1.6, box.w, box.h);
    ctx.restore();
  }

  // Les lampes et les feux de l'intérieur : [x, y, portée, couleur, force, vacille].
  const FIRE = "255, 138, 58", WARM = "255, 190, 104";
  const scaled = (k, list) => list.map(([x, y, r, ...rest]) => [x * k, y * k, r * k, ...rest]);
  const INDOOR = {
    chalet: scaled(0.64, [[1690, 424, 400, FIRE, 0.8, 1], [1690, 760, 330, FIRE, 0.4, 1], [1052, 625, 190, WARM, 0.5, 1], [1402, 625, 190, WARM, 0.5, 1], [1243, 852, 190, WARM, 0.5, 1]]),
    saloon: scaled(0.64, [[312, 567, 210, WARM, 0.5, 1], [1688, 567, 210, WARM, 0.5, 1], [540, 835, 190, WARM, 0.5, 1], [1468, 835, 190, WARM, 0.5, 1], [896, 648, 170, WARM, 0.4, 1], [1146, 648, 170, WARM, 0.4, 1]]),
    oubliettes: scaled(1280 / 1672, [[268, 320, 260, FIRE, 0.75, 1], [371, 352, 260, FIRE, 0.75, 1], [1188, 294, 270, FIRE, 0.75, 1]]),
    trone: scaled(1280 / 1672, [[150, 512, 230, WARM, 0.55, 1]]),
    kafe: scaled(1280 / 1672, [[433, 260, 300, WARM, 0.32, 0], [1052, 240, 300, WARM, 0.32, 0], [1346, 180, 280, WARM, 0.32, 0], [448, 609, 130, FIRE, 0.4, 1]]),
  };
  function lampAt(x, y, now) {
    let best = null, k = 0;
    for (const [i, lamp] of (INDOOR[env.mapId] || []).entries()) {
      const near = smooth(1 - Math.hypot(x - lamp[0], y - 34 - lamp[1]) / lamp[2]) * lamp[4] * (lamp[5] && !calm.matches ? 0.9 + 0.1 * Math.sin(now / 90 + i * 2) * Math.sin(now / 210 + i) : 1);
      if (near > k) { k = near; best = lamp; }
    }
    return k > 0.03 ? { x: best[0], color: best[3], k } : null;
  }
  // La couleur de la lampe multipliée par celle du perso, ajoutée : les contours restent noirs.
  function warm(ctx, lamp, sprite) {
    const { c, w, h, box } = sprite;
    const work = pad("light", w, h);
    const g = work.createLinearGradient(0, 0, w, 0);
    const side = clamp((lamp.x - box.x) / box.w);
    g.addColorStop(0, `rgba(${lamp.color}, ${1 - 0.8 * side})`);
    g.addColorStop(1, `rgba(${lamp.color}, ${0.2 + 0.8 * side})`);
    work.drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h);
    work.globalCompositeOperation = "multiply";
    work.fillStyle = `rgb(${lamp.color})`;
    work.fillRect(0, 0, w, h);
    work.globalCompositeOperation = "destination-in";
    work.fillStyle = g;
    work.fillRect(0, 0, w, h);
    work.drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(0.75, lamp.k);
    ctx.drawImage(work.canvas, 0, 0, w, h, box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  // Téléphone : soi, et deux autres au plus par image.
  let budget = 0;
  const begin = () => { budget = phone() ? 2 : 16; };
  // Juste après l'avoir dessiné, dans le même repère. redraw(ctx) : le redessine à l'identique.
  function over(ctx, person, x, y, now, redraw) {
    const s = states.get(person);
    if (!s || person.appear && now - person.appear < 400 || person.vanish || window.WorldArt.offView(ctx, x, y, 110)) return;
    const lamp = lampAt(x, y, now);
    if ((lamp || s.snow > 0.03) && (person.isMe || budget-- > 0)) {
      const sprite = shot(ctx, person, x, y, redraw);
      if (lamp) warm(ctx, lamp, sprite);
      if (s.snow > 0.03) whiten(ctx, s, sprite);
    }
    ctx.save();
    ctx.translate(x, y);
    const egg = !window.WorldPersos?.height(person);
    const d = person.anim.turn >= 0 ? 1 : -1;
    if (s.cold > 0.3 && !(person.anim.asleep > 0.5) && !person.drink && !person.gesture && !person.body.sit) {
      ctx.globalAlpha = clamp((s.cold - 0.3) * 3);
      ctx.lineCap = "round";
      // Deux petites moufles qui se frottent (les autres persos ont déjà leurs bras), et des traits de frisson.
      if (egg) {
        const rub = calm.matches ? 0 : Math.sin(now / 75) * 2.2;
        const color = window.WorldArt.COLORS[person.look?.c]?.body || "#ffffff";
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(d * 6 + side * 3.6, -13 + side * rub, 4.5, 3.9, side * 0.4, 0, TAU);
          ctx.fillStyle = color; ctx.fill();
          ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
        }
      }
      if (Math.sin(now / 900 + (person.anim.snowOffset || 0) * 3) > 0) {
        ctx.lineWidth = 1.8; ctx.strokeStyle = "#8fc4ff";
        for (const side of [-1, 1]) for (const k of [0, 1]) {
          const px = side * (27 + k * 5), wig = Math.sin(now / 60 + k) * 1.2;
          ctx.beginPath(); ctx.moveTo(px + wig, -40 + k * 4); ctx.quadraticCurveTo(px + side * 3 - wig, -34, px + wig, -28 - k * 4); ctx.stroke();
        }
      }
    }
    // Une boule reçue : la neige reste collée, puis glisse.
    const age = since(now, s.hitAt);
    if (age < 5) {
      const k = clamp((5 - age) / 1.5);
      const top = Math.min(62, window.WorldArt.topOf(person));
      ctx.globalAlpha = k;
      ctx.translate(-s.hitD * 9, -top * 0.62 + Math.max(0, age - 1) * 3.2);
      stamp(ctx, snowOf("motte", 88, crushed), 0, 0, 13 * (1 - 0.35 * clamp(age / 5)));
    }
    ctx.restore();
  }

  // ---------- Dehors : la lune, le couchant, les lampes ----------

  // Sur le calque des persos seuls (app.js, le soir) : la lumière du lieu, multipliée par leurs couleurs puis ajoutée ; les
  // contours restent noirs. spare(name) : un calque de la même taille. Téléphone : une simple teinte, sans calque en plus.
  function tint(layer, area, ratio, light, people, spare) {
    const night = smooth((0.55 - light) / 0.35);
    const dusk = smooth((0.85 - light) / 0.2) * (1 - night);
    if (night + dusk < 0.02) return;
    const all = [["96, 140, 255", night], ["255, 142, 74", dusk]];
    if (phone()) {
      layer.save();
      layer.setTransform(1, 0, 0, 1, 0, 0);
      layer.globalCompositeOperation = "source-atop";
      for (const [color, k] of all) { layer.fillStyle = `rgba(${color}, ${k * 0.1})`; layer.fillRect(area.x, area.y, area.w, area.h); }
      layer.restore();
      return;
    }
    const field = spare("vivant", area);
    field.setTransform(1, 0, 0, 1, 0, 0);
    field.fillStyle = "#000000";
    field.fillRect(area.x, area.y, area.w, area.h);
    field.globalCompositeOperation = "lighter";
    for (const [color, k] of all) { field.fillStyle = `rgba(${color}, ${k * 0.42})`; field.fillRect(area.x, area.y, area.w, area.h); }
    // Les lampes de la carte (map.lamps, en px de carte) : seulement celles qui ont quelqu'un dessous.
    const on = Math.max(night, dusk * 0.6);
    field.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const [x, y, r, color, force, stretch = 1] of env.map?.lamps || []) {
      if (!people.some((p) => Math.abs(p.body.x - x) < r + 20 && Math.abs(p.body.y - 30 - y) < r * stretch + 40)) continue;
      const g = field.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color.join(", ")}, ${Math.min(0.8, force * 2) * on})`);
      g.addColorStop(1, `rgba(${color.join(", ")}, 0)`);
      field.save();
      field.translate(0, y); field.scale(1, stretch); field.translate(0, -y);
      field.fillStyle = g;
      field.fillRect(x - r, y - r, r * 2, r * 2);
      field.restore();
    }
    field.setTransform(1, 0, 0, 1, 0, 0);
    const crowd = layer.canvas;
    const paste = (target, from) => target.drawImage(from, area.x, area.y, area.w, area.h, area.x, area.y, area.w, area.h);
    field.globalCompositeOperation = "multiply"; paste(field, crowd);
    field.globalCompositeOperation = "destination-in"; paste(field, crowd);
    field.restore();
    layer.save();
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.globalCompositeOperation = "lighter";
    paste(layer, field.canvas);
    layer.restore();
  }

  // ---------- Le reflet dans l'eau ----------

  // draw(ctx, person, x, y) : le redessine. waterBed : le fond de l'eau, que la carte donne (sinon, un rectangle).
  function reflections(ctx, people, t, draw) {
    const zone = env.map?.waters?.[0];
    if (!zone || env.mapId === "lac" || zone.kind === "ice") return;
    let left = phone() ? 2 : 8;
    for (const person of people) {
      const x = xOf(person), y = yOf(person);
      const high = zone.y - y;
      // Debout en retrait de la berge : son reflet commence quand même tout près du bord.
      const down = Math.max(0, high) * 0.3;
      if (x < zone.x1 - 24 || x > zone.x2 + 24 || high < -6 || high > 90 || person.appear && performance.now() - person.appear < 400 || person.vanish || window.WorldArt.offView(ctx, x, y, 80)) continue;
      if (left-- <= 0) break;
      const { c, w, h, box, s } = shot(ctx, person, x, y, (target) => draw(target, person, x, y));
      const feet = (y - box.y) * s;
      const tall = Math.min(feet / s, zone.bottom - zone.y - down, 100);
      ctx.save();
      ctx.beginPath();
      const bed = env.map.waterBed;
      if (bed) {
        try { window.WorldWater.clip(ctx, zone, bed); } catch { ctx.rect(zone.x1, zone.y, zone.x2 - zone.x1, zone.bottom - zone.y); ctx.clip(); }
      } else { ctx.rect(zone.x1, zone.y, zone.x2 - zone.x1, zone.bottom - zone.y); ctx.clip(); }
      // Retourné tranche par tranche, chacune un peu décalée : l'eau bouge.
      const step = 3;
      for (let k = 0; k < tall; k += step) {
        const wave = Math.sin(k * 0.32 + t * 2.8) * (0.8 + k * 0.035) + Math.sin(k * 0.13 - t * 1.7) * 1.2;
        ctx.globalAlpha = 0.5 * (1 - k / 105);
        ctx.drawImage(c.canvas, 0, Math.max(0, feet - (k + step) * s), w, step * s, box.x + wave, zone.y + down + k, box.w, step + 0.4);
      }
      ctx.restore();
    }
  }

  // ---------- La vraie neige ----------

  // Un relief (height : 0 au bord, plus haut au milieu, en part du rayon) éclairé point par point, du haut à gauche : blanc
  // chaud au soleil, bleu à l'ombre, le grain de la neige tassée et quelques cristaux qui brillent. Ni contour ni aplat.
  // Calculé une fois par forme.
  const grain = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    return (grain(i, j) * (1 - u) + grain(i + 1, j) * u) * (1 - v) + (grain(i, j + 1) * (1 - u) + grain(i + 1, j + 1) * u) * v;
  };
  const snows = {};
  function snowOf(name, size, height) {
    if (snows[name]) return snows[name];
    const canvas = snows[name] = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const c = canvas.getContext("2d");
    const image = c.createImageData(size, size);
    const at = (px, py) => {
      const x = (px / size) * 2.3 - 1.15, y = (py / size) * 2.3 - 1.15;
      const h = height(x, y);
      return h > 0 ? h + (noise(x * 3.2 + 9, y * 3.2 + 3) - 0.5) * 0.085 + (noise(x * 11, y * 11) - 0.5) * 0.013 * (size > 100 ? 1.5 : 1) : h;
    };
    const e = 2.3 / size;
    for (let py = 0; py < size; py += 1) for (let px = 0; px < size; px += 1) {
      const h = at(px, py);
      if (h <= 0) continue;
      let nx = (at(px - 1, py) - at(px + 1, py)) / (2 * e), ny = (at(px, py - 1) - at(px, py + 1)) / (2 * e);
      const n = Math.hypot(nx, ny, 1);
      nx /= n; ny /= n;
      const lit = clamp((-0.5 * nx - 0.68 * ny + 0.54 / n) * 0.92 + 0.2);
      // La neige laisse passer la lumière : l'ombre reste claire et bleue, un peu relevée tout en bas par le sol blanc.
      const k = clamp(smooth(lit) + 0.12 * clamp(ny) + (grain(px, py) - 0.5) * (size > 100 ? 0.07 : 0.035));
      const shine = grain(px * 3 + 1, py * 7 + 2) > 0.988 && lit > 0.5 ? 26 : 0;
      const i = (py * size + px) * 4;
      image.data[i] = 126 + 128 * k + shine;
      image.data[i + 1] = 162 + 92 * k + shine;
      image.data[i + 2] = 224 + 31 * k + shine;
      image.data[i + 3] = 255 * clamp(h / 0.16);
    }
    c.putImageData(image, 0, 0);
    return canvas;
  }
  const dome = (x, y, cx, cy, r) => { const q = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); return q > 0 ? Math.sqrt(q) * r : 0; };
  // Tassée à la main : ronde, mais jamais tout à fait.
  const packed = (x, y) => dome(x, y, 0, 0, 0.98 + 0.07 * (noise(x * 1.4 + 5, y * 1.4 + 8) - 0.5));
  // Écrasée : une motte au milieu, des éclats autour.
  const LUMPS = [[0, 0, 0.6], [-0.48, 0.16, 0.38], [0.46, -0.1, 0.42], [0.1, 0.5, 0.36], [-0.2, -0.47, 0.34], [0.72, 0.42, 0.17], [-0.8, -0.3, 0.15], [0.5, -0.66, 0.16], [-0.55, 0.66, 0.15]];
  const crushed = (x, y) => Math.max(...LUMPS.map(([cx, cy, r]) => dome(x, y, cx, cy, r))) * 0.7;
  const stamp = (ctx, sprite, x, y, r, rot = 0) => {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.drawImage(sprite, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
    ctx.restore();
  };
  const snowball = (ctx, x, y, r, rot = 0) => stamp(ctx, r > 9 ? snowOf("grande", 168, packed) : snowOf("boule", 48, packed), x, y, r, rot);

  // ---------- Les boules de neige ----------

  const NAME = "boule";
  const RELEASE = 0.26;
  const WAIT = 900;
  const heard = new Map();

  function throwBall(target = null) {
    const me = game.me?.();
    if (!me) return;
    const now = performance.now();
    const { body } = me;
    if (!game.snowy?.(me)) return game.flash?.(env.map?.indoor ? "Pas de neige ici. Dehors, oui." : "Il faut de la neige sous les pieds.");
    if (!body.ground || body.sit || body.swim || body.gear || body.climb && !body.aisle) return;
    if (since(now, of(me).throwAt) * 1000 < WAIT) return;
    // Celui qu'on a devant soi, à portée ; sinon droit devant.
    target ||= game.people().filter((p) => p !== me && !p.isMe && !p.vanish && game.foe?.(me, p) !== false && (p.body.x - body.x) * body.d > 20 && Math.abs(p.body.x - body.x) < 520 && Math.abs(p.body.y - body.y) < 220)
      .sort((a, b) => Math.abs(a.body.x - body.x) - Math.abs(b.body.x - body.x))[0];
    const state = {
      x: Math.round(body.x), y: Math.round(body.y),
      tx: Math.round(target ? target.body.x + target.body.vx * 0.25 : body.x + body.d * 340),
      ty: Math.round(target ? target.body.y - 36 : body.y - 2),
    };
    launch(me, state, now);
    game.share?.(NAME, state);
  }
  // Celle de quelqu'un d'autre (le lieu la renvoie aussi à celui qui l'a lancée : déjà partie chez lui).
  function receive(person, state) {
    if (!person || person.isMe || !["x", "y", "tx", "ty"].every((k) => Number.isFinite(state?.[k]))) return;
    const now = performance.now();
    if (now - (heard.get(person.id) ?? -1e9) < WAIT * 0.6) return;
    heard.set(person.id, now);
    if (Math.abs(state.tx - state.x) > 700 || Math.abs(state.ty - state.y) > 400) return;
    launch(person, state, now);
  }
  function launch(person, { x, y, tx, ty }, now) {
    of(person).throwAt = now;
    if (Math.abs(tx - x) > 4) person.body.d = tx > x ? 1 : -1;
    const far = Math.hypot(tx - x, ty - y);
    balls.push({ by: person, x0: x + Math.sign(tx - x) * 16, y0: y - 40, x1: tx, y1: ty, high: 26 + far * 0.14, at: now + RELEASE * 1000, last: 0.3 + far / 850 });
    if (balls.length > 30) balls.shift();
  }
  const ballAt = (b, k) => [b.x0 + (b.x1 - b.x0) * k, b.y0 + (b.y1 - b.y0) * k - Math.sin(Math.PI * k) * b.high];
  function fly(people, now) {
    balls = balls.filter((b) => {
      const k = (now - b.at) / 1000 / b.last;
      if (k < 0) return true;
      const [x, y] = ballAt(b, Math.min(1, k));
      if (!b.gone) { b.gone = true; game.sound?.("whoosh", x, 0.35); }
      const hit = k > 0.12 && people.find((p) => p !== b.by && !p.vanish && game.foe?.(b.by, p) !== false && Math.abs(xOf(p) - x) < 20 && y > yOf(p) - topOf(p) - 6 && y < yOf(p) + 2);
      const wall = !hit && k > 0.12 && k < 1 && game.blocked?.(x, y, k > 0.5);
      if (!hit && !wall && k < 1) {
        // Un peu de poudreuse s'en détache en vol.
        if (now > (b.dustAt || 0)) { b.dustAt = now + 28; emit("flake", x, y, now, { vx: (Math.random() - 0.5) * 24, vy: 8, g: 160, r: 0.8 + Math.random() * 1.1, life: 0.45, alpha: 0.9 }); }
        return true;
      }
      if (hit) {
        const s = of(hit);
        s.hitAt = now;
        s.hitD = Math.sign(b.x1 - b.x0) || 1;
        game.hit?.(hit, b.by);
        if (hit.isMe) game.flash?.(`❄️ ${b.by.name || "Quelqu'un"} t'a eu.`);
        else if (b.by.isMe) game.flash?.("❄️ En pleine tête.");
      }
      burst(6, () => emit("lump", x, y, now, { vx: (Math.random() - 0.5) * 190, vy: -50 - Math.random() * 130, g: 680, r: 2 + Math.random() * 1.8, life: 0.6 }));
      burst(26, () => emit("flake", x, y, now, { vx: (Math.random() - 0.5) * 230, vy: -30 - Math.random() * 150, g: 560, r: 0.6 + Math.random() * 1.3, life: 0.65 }));
      burst(4, () => emit("cloud", x, y, now, { vx: (Math.random() - 0.5) * 50, vy: -10, r: 5, grow: 14, life: 0.4, alpha: 0.8 }));
      game.sound?.("splat", x, 0.7);
      return false;
    });
  }

  // ---------- Dessins du lieu ----------

  // Derrière les persos : les flaques.
  function back(ctx, now) {
    if (!puddles.length) return;
    puddles = puddles.filter((p) => now - p.at < 9000);
    ctx.save();
    for (const p of puddles) {
      const k = clamp((9000 - (now - p.at)) / 4000);
      ctx.globalAlpha = 0.5 * k;
      ctx.fillStyle = "#6fb9ea";
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, p.r, p.r * 0.2, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6 * k;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.35, p.y + 0.4, p.r * 0.28, p.r * 0.05, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // Une bouffée : blanche au cœur, sans bord.
  let puff = null;
  function mist() {
    if (puff) return puff;
    puff = document.createElement("canvas");
    puff.width = puff.height = 64;
    const c = puff.getContext("2d");
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 0.95], [0.35, 0.75], [0.7, 0.24], [1, 0]]) g.addColorStop(at, `rgba(255, 255, 255, ${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return puff;
  }
  // Devant : la buée, les gouttes, les flocons, les nuages, les boules en vol.
  function front(ctx, now) {
    if (parts.length) {
      parts = parts.filter((p) => now - p.at < p.life * 1000);
      ctx.save();
      for (const p of parts) {
        const age = (now - p.at) / 1000;
        if (age < 0) continue;
        const k = age / p.life;
        const soft = p.kind === "breath" || p.kind === "cloud";
        const x = p.x + p.vx * age * (soft ? 1 - k * 0.45 : 1);
        const y = p.y + p.vy * age + p.g * age * age / 2;
        const r = p.r + p.grow * age;
        ctx.globalAlpha = p.alpha * (p.kind === "breath" ? Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.15)) * 0.75 : 1 - k * k);
        if (p.kind === "lump") { snowball(ctx, x, y, r, age * 8); continue; }
        if (soft) { const R = r * 1.7; ctx.drawImage(mist(), x - R, y - R, R * 2, R * 2); continue; }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        if (p.kind === "drop") ctx.ellipse(x, y, r * 0.75, r * 1.35, Math.atan2(p.vy + p.g * age, p.vx) - Math.PI / 2, 0, TAU);
        else ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const b of balls) {
      const k = (now - b.at) / 1000 / b.last;
      if (k < 0) continue;
      const [x, y] = ballAt(b, Math.min(1, k));
      ctx.save();
      // Une ombre douce derrière, pour qu'elle se détache même sur la neige.
      ctx.shadowColor = "rgba(40, 70, 130, .55)";
      ctx.shadowBlur = 5 * (ctx.getTransform().a || 1);
      snowball(ctx, x, y, 7.5, k * 9 * Math.sign(b.x1 - b.x0));
      ctx.restore();
    }
  }

  // Une bonne nouvelle (une mission finie) : on repart en sautillant.
  function joy(person) {
    if (!person) return;
    Object.assign(of(person), { mood: 1, moodUntil: performance.now() + 18_000 });
  }

  window.WorldVivant = { build: (config) => { game = config; }, NAME, tick, begin, move, hush, over, tint, reflections, back, front, throwBall, receive, joy, snowball, squashed: (ctx, x, y, r) => stamp(ctx, snowOf("motte", 88, crushed), x, y, r), relief: snowOf, of };
})();
