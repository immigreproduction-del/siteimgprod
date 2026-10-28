(() => {
  "use strict";
  const Maps = window.WorldMaps, Ink = window.Ink, Art = window.WorldArt, Props = window.Props;
  const { W, H } = Maps, { INK, seeded } = Ink, KEY = window.WorldPhysics.KEY, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const image = () => Maps.coffre?.img?.salle;
  const span = (x1, x2, y, extra = {}) => ({ x1, x2, y1: y, y2: y, ...extra });
  const floor = span(-40, W + 40, 526, { solid: true });
  const surfaces = [
    floor,
    span(0, 185, 258),
    span(202, 417, 292),
    span(276, 405, 216),
    span(178, 270, 411),
    span(274, 326, 372),
    span(368, 475, 397),
    span(375, 578, 471),
    span(495, 632, 438),
    span(451, 611, 357),
    span(633, 730, 313),
    span(760, 837, 489),
    span(905, 1124, 470),
    span(951, 1122, 194),
    span(1122, 1280, 313),
    span(1120, 1280, 205),
    span(1120, 1280, 81)
  ];
  const climbs = [
    { x1: 338, x2: 371, y1: 290, y2: 528 },
    { x1: 945, x2: 970, y1: 468, y2: 529 },
    { x1: 1134, x2: 1173, y1: 204, y2: 338 },
    { x1: 982, x2: 1001, y1: 190, y2: 470 }
  ];
  surfaces.forEach((s) => {
    if (!s.solid) s.keep = true;
  });
  const objects = [];
  function add(id, x, y, rect, type, text, pass = false, half = 30) {
    objects.push({ id, x, y, rect, type, text, pass, half });
  }
  add("plante", 130, 258, [88, 143, 99, 68], "leaf", "M\xEAme les plantes sont sous contrat.", true);
  add("globe", 354, 216, [320, 58, 65, 64], "spin", "La Kommu est au centre, \xE9videmment.");
  add("trophee", 292, 216, [278, 67, 40, 52], "ring", "Meilleur \xE9conome... autoproclam\xE9.");
  add("couronne-gauche", 390, 216, [335, 160, 51, 48], "crown", "La couronne du dimanche.", false, 18);
  add("petit-coffre", 360, 292, [310, 240, 87, 52], "lid", "Le double des cl\xE9s est dedans.");
  add("pile-gauche", 276, 292, [245, 246, 64, 43], "coins", "Ne souffle pas sur la comptabilit\xE9.", true);
  add("sac-gauche", 302, 411, [271, 345, 59, 67], "bag", "Ce sac ne rend pas la monnaie.", true);
  add("coussin", 407, 397, [365, 346, 65, 53], "cushion", "Confort royal, budget illimit\xE9.");
  add("registre", 400, 526, [375, 423, 48, 49], "pages", "D\xE9penses : z\xE9ro. Couronnes : 147.");
  add("bureau", 466, 471, [397, 464, 177, 61], "desk", "Les pieds hors du budget !", true);
  add("plume", 507, 471, [472, 447, 23, 22], "pen", "Elle signe toujours au nom du Roi.", false, 18);
  add("flacons", 643, 526, [619, 445, 48, 47], "bubbles", "Potion de richesse. Effet : violet.");
  add("caisses", 590, 526, [574, 483, 65, 41], "crate", "Trois tonnes de rien \xE0 d\xE9clarer.", true, 22);
  add("machine", 683, 526, [613, 312, 135, 119], "machine", "RECOMPTAGE ROYAL !", false, 38);
  add("cuve", 690, 313, [640, 213, 108, 91], "tank", "Le niveau de mauvaise foi monte !");
  add("sac-royal", 755, 526, [700, 426, 69, 98], "bag", "Il faut un permis pour ce magot.");
  add("tuyau", 810, 526, [795, 370, 45, 84], "steam", "La pression fiscale !");
  add("rouage", 823, 489, [834, 413, 31, 39], "spin", "Il manque un boulon. C'est pas moi.");
  add("tapis", 788, 489, [759, 449, 144, 50], "belt", "Sens unique : vers le Bon Roi.");
  add("tas-royal", 1006, 470, [950, 417, 137, 55], "coins", "Pas toucher. M\xEAme avec les yeux.", true);
  add("chute", 1068, 470, [1033, 245, 47, 120], "rain", "La pluie pr\xE9f\xE9r\xE9e du Bon Roi.");
  add("monte-charge", 1114, 470, [1097, 425, 43, 68], "lift", "Livraison express... \xE0 deux \xE0 l'heure.");
  add("manivelle", 1027, 194, [1005, 112, 73, 67], "crank", "Le Roi appelle \xE7a de l'exercice.");
  add("bocal", 979, 194, [963, 112, 35, 42], "bubbles", "Les pi\xE8ces marin\xE9es, sp\xE9cialit\xE9 royale.");
  add("couronne-droite", 1232, 205, [1208, 150, 62, 54], "crown", "La couronne du lundi.");
  add("plante-droite", 1250, 313, [1232, 240, 48, 72], "leaf", "Arros\xE9e \xE0 l'eau, pas aux Kafpoints.", true);
  add("cruche", 1207, 313, [1180, 262, 45, 51], "jug", "La r\xE9serve de jus de bobot.");
  add("fenetre", 732, 313, [701, 55, 127, 103], "window", "Les imp\xF4ts frappent au carreau.", false, 25);
  add("banniere", 478, 357, [447, 121, 83, 153], "cloth", "Encore une facture de velours.");
  add("balcon", 70, 258, [0, 184, 181, 105], "rail", "La visite VIP co\xFBte un sourire.", true);
  add("lustre", 590, 357, [544, 45, 114, 85], "ring", "Le lustre applaudit les comptes.");
  add("tenture-gauche", 205, 258, [185, 15, 88, 175], "cloth", "Les rideaux aussi ont une cape royale.", true, 18);
  const lamps = [
    [29, 132],
    [160, 55],
    [240, 233],
    [183, 365],
    [444, 289],
    [468, 436],
    [550, 402],
    [971, 337],
    [1113, 142],
    [1195, 43],
    [1239, 117],
    [1179, 421],
    [764, 642],
    [424, 644],
    [1095, 643],
    [16, 611]
  ];
  lamps.forEach(([x, y], i) => add(
    `lampe-${i}`,
    x,
    y > 580 ? 690 : y > 320 ? 526 : y > 210 ? 292 : 205,
    [x - 13, y - 27, 26, 43],
    "lamp",
    "La lumi\xE8re est comprise dans le loyer.",
    false,
    17
  ));
  const kicks = /* @__PURE__ */ new Map(), notes = /* @__PURE__ */ new Map(), seen = /* @__PURE__ */ new WeakMap();
  let assets = null, source = null, lastT = 0, lastCrowd = [];
  const sound = (name, x, y, vol = 0.3) => window.WorldSound?.play(name, { x, y, vol });
  function age(id, t) {
    return t - (kicks.get(id) ?? -999);
  }
  function trigger(o, p, t, mode = "use") {
    if (age(o.id, t) < 0.7) return;
    kicks.set(o.id, t);
    if (mode === "use" || o.type === "desk") notes.set(o.id, { x: o.x, y: Math.min(o.y - 102, o.rect[1] - 8), text: o.text, at: t });
    const sounds = { leaf: "flap", spin: "clong", crank: "clong", ring: "clink", crown: "coin", lid: "thunk", coins: "coin", bag: "thunk", cushion: "squeak", pages: "flap", desk: "thunk", pen: "clink", bubbles: "plop", crate: "thunk", machine: "clong", tank: "blip", steam: "steam", belt: "clink", rain: "coin", lift: "clong", jug: "slurp", window: "thunk", cloth: "flap", rail: "clink", lamp: "clink" };
    sound(sounds[o.type] || "pop", o.x, o.y, mode === "pass" ? 0.1 : 0.3);
    if (o.type === "desk") {
      kicks.set("plume", t + 0.08);
      kicks.set("flacons", t + 0.15);
    }
    if (o.type === "machine") {
      kicks.set("cuve", t);
      kicks.set("tuyau", t + 0.3);
      kicks.set("chute", t + 0.7);
    }
  }
  function useAt(p) {
    const b = p?.body;
    if (!b?.ground || b.climb || b.swim || b.sit || Math.abs(b.vx) > 60) return null;
    let best = null, d = Infinity;
    for (const o of objects) {
      const dx = Math.abs(b.x - o.x);
      if (dx <= o.half && Math.abs(b.y - o.y) < 26 && dx < d) {
        best = o;
        d = dx;
      }
    }
    return best;
  }
  function react(t, crowd) {
    for (const p of crowd) {
      const b = p.body, down = Boolean(b.k & KEY.down), was = seen.get(p) || { down: true, landed: b.landed, cell: -1 };
      if (down && !was.down) {
        const o = useAt(p);
        if (o) trigger(o, p, t);
      }
      if (b.landed !== was.landed && b.ground) {
        for (const o of objects) if (Math.abs(b.x - o.x) < Math.max(25, o.rect[2] / 2) && Math.abs(b.y - o.y) < 25) trigger(o, p, t, "land");
      }
      const cell = Math.floor(b.x / 22);
      if (b.ground && Math.abs(b.vx) > 45 && cell !== was.cell) {
        for (const o of objects) if (o.pass && Math.abs(b.x - o.x) < 26 && Math.abs(b.y - o.y) < 22) trigger(o, p, t, "pass");
      }
      seen.set(p, { down, landed: b.landed, cell });
    }
  }
  function prepare() {
    const art = image();
    if (!art) return null;
    if (source === art) return assets;
    source = art;
    assets = { pieces: /* @__PURE__ */ new Map(), halos: [] };
    for (const o of objects) {
      const [x, y, w, h] = o.rect, c = document.createElement("canvas");
      c.width = Math.ceil(w * 2);
      c.height = Math.ceil(h * 2);
      const g2 = c.getContext("2d");
      if (o.type === "spin" || o.type === "crank") {
        g2.beginPath();
        g2.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, TAU);
        g2.clip();
      }
      g2.drawImage(art, x / W * art.naturalWidth, y / H * art.naturalHeight, w / W * art.naturalWidth, h / H * art.naturalHeight, 0, 0, c.width, c.height);
      assets.pieces.set(o.id, c);
    }
    for (const color of ["255,190,85", "120,190,255", "230,146,255"]) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g2 = c.getContext("2d"), r = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, `rgba(${color},.8)`);
      r.addColorStop(0.35, `rgba(${color},.25)`);
      r.addColorStop(1, `rgba(${color},0)`);
      g2.fillStyle = r;
      g2.fillRect(0, 0, 128, 128);
      assets.halos.push(c);
    }
    const n = document.createElement("canvas");
    n.width = W;
    n.height = H;
    const g = n.getContext("2d");
    g.fillStyle = "rgba(20,12,42,.36)";
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-out";
    for (const [x, y] of lamps) g.drawImage(assets.halos[0], x - 70, y - 70, 140, 140);
    g.drawImage(assets.halos[2], 620, 170, 200, 210);
    assets.night = n;
    return assets;
  }
  function halo(ctx, x, y, r, alpha, color = 0) {
    if (!assets) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(assets.halos[color], x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function shakeObject(ctx, o, t) {
    const a = age(o.id, t), piece = assets?.pieces.get(o.id);
    if (!piece || a < 0 || a > 1.5) return;
    const [x, y, w, h] = o.rect, wave = Math.sin(a * 18) * Math.exp(-a * 3.5);
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    const amount = ["bag", "cushion", "crate", "coins", "leaf"].includes(o.type) ? 0.18 : 0.035;
    ctx.scale(1 + amount * 0.6 * Math.max(0, -wave), 1 + amount * Math.max(0, wave));
    ctx.drawImage(piece, -w / 2, -h, w, h);
    ctx.restore();
  }
  function coin(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(Math.max(0.18, Math.abs(Math.cos(t))), 1);
    Art.kafCoin(ctx, 0, 0, r);
    ctx.restore();
  }
  function reaction(ctx, o, t) {
    const a = age(o.id, t);
    if (a < 0 || a > 3) return;
    const [x, y, w, h] = o.rect, e = Math.exp(-a * 2.2), fade = clamp((3 - a) * 2, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    switch (o.type) {
      case "spin":
      case "crank": {
        const piece = assets?.pieces.get(o.id);
        if (piece) {
          ctx.save();
          ctx.translate(x + w / 2, y + h / 2);
          ctx.rotate((1 - Math.exp(-a * 2)) * TAU);
          ctx.drawImage(piece, -w / 2, -h / 2, w, h);
          ctx.restore();
        }
        break;
      }
      case "coins":
      case "bag":
      case "rain":
        for (let i = 0; i < 5; i++) {
          const s = a - i * 0.09;
          if (s >= 0 && s < 1.5) coin(ctx, x + w / 2 + (i - 2) * s * 22, y - 6 - 95 * s + 85 * s * s, 4, t * 9 + i);
        }
        break;
      case "crown":
      case "ring":
        for (let i = 0; i < 6; i++) {
          const q = i * TAU / 6 + t;
          Props.sparkle(ctx, x + w / 2 + Math.cos(q) * w * 0.6, y + h / 2 + Math.sin(q) * h * 0.6, 3 * e + 1);
        }
        break;
      case "leaf":
      case "cloth":
        for (let i = 0; i < 5; i++) {
          const s = a - i * 0.1;
          if (s < 0) continue;
          ctx.fillStyle = o.type === "leaf" ? "#81b84c" : "#ecbd57";
          ctx.beginPath();
          ctx.ellipse(x + w / 2 + Math.sin(s * 5 + i) * 18, y + 12 + s * 15, 3, 1.5, s * 3, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        break;
      case "pen":
      case "pages":
      case "desk":
        for (let i = 0; i < 3; i++) {
          const s = a - i * 0.08;
          if (s < 0 || s > 1.3) continue;
          ctx.save();
          ctx.translate(x + w / 2 + (i - 1) * 25 * s, y - 55 * s + 65 * s * s);
          ctx.rotate(Math.sin(s * 7 + i) * 0.3);
          ctx.fillStyle = "#fff0c6";
          ctx.fillRect(-5, -7, 10, 14);
          ctx.strokeRect(-5, -7, 10, 14);
          ctx.beginPath();
          ctx.moveTo(-3, -3);
          ctx.lineTo(3, -3);
          ctx.stroke();
          ctx.restore();
        }
        break;
      case "steam":
      case "machine":
      case "tank":
      case "bubbles":
        for (let i = 0; i < 7; i++) {
          const s = (a + i * 0.17) % 1.6;
          ctx.globalAlpha = fade * (1 - s / 1.6) * 0.4;
          ctx.fillStyle = o.type === "bubbles" ? "#dbb4ff" : "#f4e0cf";
          ctx.beginPath();
          ctx.arc(x + w * 0.6 + Math.sin(s * 4 + i) * 7, y - s * 24, 2 + s * 5, 0, TAU);
          ctx.fill();
        }
        break;
      case "lid":
        ctx.fillStyle = "#f9ca58";
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + 8, w * 0.35, Math.max(1, Math.sin(clamp(a, 0, 1) * Math.PI) * 8), 0, 0, TAU);
        ctx.fill();
        break;
      case "window":
        if (a > 0.3 && a < 2.7) for (const side of [-1, 1]) {
          ctx.fillStyle = "#fff7dc";
          ctx.beginPath();
          ctx.ellipse(x + w * 0.5 + side * 8, y + h * 0.65, 5, 6, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(x + w * 0.5 + side * 8 + Math.sin(a * 3) * 2, y + h * 0.65, 2, 0, TAU);
          ctx.fill();
        }
        break;
      case "jug":
        ctx.strokeStyle = "#efacff";
        ctx.beginPath();
        ctx.moveTo(x + w * 0.8, y + 10);
        ctx.quadraticCurveTo(x + w + 15, y + 25, x + w + 4, y + 44);
        ctx.stroke();
        break;
      case "lift":
        ctx.strokeStyle = "#f4c362";
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(x - 6 - i * 4, y + 8);
          ctx.lineTo(x - 6 - i * 4, y + h - 8);
          ctx.stroke();
        }
        break;
      case "lamp":
        halo(ctx, x + w / 2, y + h / 2, 40, e);
        break;
      default:
        Props.sparkle(ctx, x + w / 2, y - 5, 7 * e);
        break;
    }
    ctx.restore();
  }
  function wheel(ctx, x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#6a3519";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 0.65);
    ctx.stroke();
    ctx.strokeStyle = "#e7a447";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0.05, Math.PI * 0.6);
    ctx.stroke();
    ctx.restore();
  }
  function machinery(ctx, t) {
    const boost = Math.max(0, 3 - age("machine", t));
    wheel(ctx, 920, 270, 23, t * 0.6 + boost);
    wheel(ctx, 852, 432, 13, -t * 0.9);
    wheel(ctx, 910, 646, 30, t * 0.45);
    wheel(ctx, 1050, 139, 29, t * 0.25);
    wheel(ctx, 353, 91, 22, t * 0.13);
    for (let i = 0; i < 9; i++) {
      const p = (t * 0.16 + i / 9) % 1;
      coin(ctx, 785 + p * 146, 301 + p * 65, 5, t * 5 + i);
    }
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.45 + i / 6) % 1;
      coin(ctx, 1046 + Math.sin(i + t) * 2, 258 + p * 104, 4, t * 7 + i);
    }
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.22 + i / 6) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.22;
      ctx.fillStyle = "#f4d9c1";
      ctx.beginPath();
      ctx.arc(835 + Math.sin(i + p * 5) * 6, 275 - p * 99, 3 + p * 9, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const x of [1110, 1156]) {
      ctx.fillStyle = "#f7c35d";
      ctx.fillRect(x, 360 + t * 17 % 60, 2, 4);
    }
  }
  function water(ctx, t) {
    ctx.save();
    ctx.strokeStyle = "rgba(160,219,246,.42)";
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 28; i++) {
      const x = 160 + (i * 71 + t * 6) % (W - 180), y = 686 + i * 11 % 32;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 9, y - 2, x + 21, y);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const p = (t * 0.7 + i / 12) % 1;
      ctx.globalAlpha = (1 - p) * 0.55;
      ctx.beginPath();
      ctx.ellipse(646, 686, 8 + p * 36, 2 + p * 5, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 8; i++) {
      const y = 609 + (t * 57 + i * 9) % 65;
      ctx.beginPath();
      ctx.moveTo(621 + i * 3, y);
      ctx.lineTo(621 + i * 3 + Math.sin(t * 3 + i), y + 7);
      ctx.stroke();
    }
    ctx.restore();
  }
  function lighting(ctx, t, sky) {
    if (!assets) return;
    const dark = clamp((0.7 - (sky?.light ?? 1)) / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = dark;
    ctx.drawImage(assets.night, 0, 0);
    ctx.restore();
    for (let i = 0; i < lamps.length; i++) {
      const [x, y] = lamps[i], f = 0.85 + 0.1 * Math.sin(t * 9 + i * 2) + 0.05 * Math.sin(t * 15 + i);
      halo(ctx, x, y, 30, (0.1 + dark * 0.18) * f);
      ctx.save();
      ctx.translate(x, y - 10);
      ctx.scale(1 + 0.1 * Math.sin(t * 11 + i), 1 + 0.12 * Math.sin(t * 7 + i));
      ctx.fillStyle = "#ffe69a";
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(6, -1, 0, 4);
      ctx.quadraticCurveTo(-5, -1, 0, -8);
      ctx.fill();
      ctx.restore();
    }
    halo(ctx, 694, 267, 66, 0.1 + dark * 0.12, 2);
  }
  function labels(ctx, t, crowd) {
    for (const [key, n] of notes) {
      const a = t - n.at;
      if (a > 3) {
        notes.delete(key);
        continue;
      }
      if (a < 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 6, (3 - a) * 3);
      ctx.font = `500 12px ${Art.FONT}`;
      const w = ctx.measureText(n.text).width + 18;
      ctx.translate(clamp(n.x, w / 2 + 4, W - w / 2 - 4), Math.max(20, n.y));
      Art.roundRect(ctx, -w / 2, -11, w, 22, 9);
      ctx.fillStyle = "rgba(240,222,238,.95)";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#5b4a60";
      ctx.stroke();
      ctx.fillStyle = "#2a2230";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.text, 0, 1);
      ctx.restore();
    }
    const me = crowd.find((p) => p.isMe), o = me && useAt(me);
    if (!o) return;
    const x = me.body.x, y = me.body.y - 92 + Math.sin(t * 6) * 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fillStyle = "rgba(255,211,46,.95)";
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
  function paintSky(ctx) {
    const art = image();
    if (art) {
      prepare();
      ctx.drawImage(art, 0, 0, W, H);
    } else {
      ctx.fillStyle = "#36162f";
      ctx.fillRect(0, 0, W, H);
    }
  }
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    lastCrowd = crowd;
    prepare();
    react(t, crowd);
    machinery(ctx, t);
    for (const o of objects) {
      shakeObject(ctx, o, t);
      reaction(ctx, o, t);
    }
    for (let i = 0; i < 18; i++) {
      const r = seeded(1800 + i), x = r() * W, y = 120 + r() * 370, phase = r() * TAU, a = Math.max(0, Math.sin(t * 0.8 + phase));
      if (a > 0.6) {
        ctx.save();
        ctx.globalAlpha = (a - 0.6) * 0.65;
        Props.sparkle(ctx, x + Math.sin(t * 0.2 + phase) * 6, y + Math.cos(t * 0.3 + phase) * 4, 2);
        ctx.restore();
      }
    }
    void dt;
  }
  function animateFront(ctx, t, crowd) {
    water(ctx, t);
    lighting(ctx, t, window.WorldSky?.state?.());
    labels(ctx, t, crowd);
  }
  function animateLight(ctx, t, sky) {
    lighting(ctx, t, sky);
    labels(ctx, t, lastCrowd);
  }
  Maps.define({ id: "coffre", name: "La Salle du coffre", indoor: true, art: { salle: "/assets/monde/coffre/salle.webp?v=1" }, spawn: { x: 135, y: 526, d: 1 }, surfaces, climbs, waters: [], exits: [{ to: "oubliettes", door: { x: 92, w: 100, y: 526 }, spawn: { x: 1187, y: 568, d: -1 } }], paintSky, animate, animateFront, animateLight });
})();
