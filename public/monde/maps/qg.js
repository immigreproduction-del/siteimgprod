/* Le QG de la Kommu — l'intérieur de la cabane perchée de la Forêt : on y entre par sa porte ronde (↓), et la porte
   du QG y ramène. Le décor est une illustration (assets/monde/qg/qg.webp) dont le hublot est découpé : on y voit la
   forêt (son illustration, celle de Noël à Noël) sous le vrai ciel de l'heure.
   Chemins : plancher → pouf (le coussin cœur fait rebondir) → tringle du rideau → étagère de gauche ou mezzanine ;
   plancher → table de chevet → étagère de droite ; l'échelle de corde (↑) → la mezzanine et son lit.
   Ce qui sert (↓, flèche jaune) : la porte ; les deux lanternes et la guirlande (sa prise est sur la mezzanine) : on les
   éteint, on les rallume, chez tout le monde, et ça reste ; le rideau du hublot (pareil) ; les photos ; la caisse de la
   table de chevet (on fouille) ; les livres des deux étagères (on en feuillette un). On s'assoit (↓) dans le pouf (sous le
   hublot : on regarde dehors), sur les coussins ou par terre contre eux, au bord de la mezzanine et dans le lit (on s'y endort). Sans touche : les plantes
   bougent quand on passe, les ampoules de la guirlande et les fanions s'allument ou claquent quand on les touche de
   la tête, la lanterne de gauche se balance, le coussin cœur lance des cœurs, le paillasson fait de la poussière, la
   couverture se bouscule. À minuit la pièce s'assombrit : restent les lanternes, les ampoules et le hublot. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const Art = window.WorldArt;
  const A = window.Appartakaf;
  const { W, H } = Maps;
  const { TAU, clamp } = A;
  const KEY = window.WorldPhysics.KEY;
  const sfx = (name, x, y, vol = 1) => A.sfx(name, x, y, vol);

  // L'illustration fait 1920 × 1080 : 1 px de carte = 1,5 px d'image. Les positions ci-dessous sont en px de carte.
  const CROP = { x: 0, y: 0, w: 1920, h: 1080 };
  const DECOR = "/assets/monde/qg/qg.webp?v=1";
  const FORET = "/assets/monde/foret/foret.webp";
  const FORET_NOEL = "/assets/monde/foret/foret-noel.webp";
  const winter = () => window.WorldFete?.season?.() === "noel";
  const decor = () => Maps.qg?.img?.decor;
  const outside = () => Maps.qg?.img?.dehors;

  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });
  // Un petit nombre tiré de l'identité du joueur et de son horloge de physique : le même chez tout le monde.
  const seeded = (person, n) => {
    let h = Math.floor((person.body.time || 0) * 4);
    for (const ch of String(person.id)) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return Math.abs(h) % n;
  };

  // ---------- Géométrie ----------

  const FLOOR = 580;
  // Le plancher, en trois : devant les coussins du sol, on s'assoit (↓), le dos contre eux.
  const floor = { x1: -40, x2: 925, y1: FLOOR, y2: FLOOR, solid: true };
  const cushionFloor = { x1: 925, x2: 1092, y1: FLOOR, y2: FLOOR, solid: true, seat: true };
  const floorR = { x1: 1092, x2: W + 40, y1: FLOOR, y2: FLOOR, solid: true };
  // L'étagère de gauche : devant les livres, ↓ ne fait pas descendre (on en feuillette un).
  const booksL = { x1: 340, x2: 440, y1: 258, y2: 258, keep: true };
  const shelfL = [{ x1: 88, x2: 340, y1: 258, y2: 258 }, booksL, { x1: 440, x2: 462, y1: 258, y2: 258 }];
  const rod = { x1: 528, x2: 796, y1: 241, y2: 241 };
  // Le pouf : on s'assoit dans son creux, enfoncé derrière son rebord (BAG_LIP, repeint devant qui y est : peopleOrder).
  // Le coussin cœur, au-dessus, fait toujours rebondir qui lui tombe dessus.
  const bagSeats = path([[524, 544], [550, 542], [600, 548], [700, 548], [728, 542], [744, 544]], { seat: true });
  const heart = { x1: 602, x2: 704, y1: 468, y2: 468, bounce: 1250 };
  const stand = { x1: 787, x2: 917, y1: 482, y2: 482, keep: true };
  const booksR = { x1: 860, x2: 948, y1: 362, y2: 362, keep: true };
  const shelfR = [{ x1: 825, x2: 860, y1: 362, y2: 362 }, booksR, { x1: 948, x2: 1025, y1: 362, y2: 362 }];
  const cushionSeats = path([[934, 478], [972, 467], [1030, 471], [1086, 483]], { seat: true });
  const loftEdge = { x1: 748, x2: 860, y1: 189, y2: 189, seat: true };
  const bed = { x1: 990, x2: 1088, y1: 189, y2: 189, seat: true };
  // Au milieu de la mezzanine, la prise de la guirlande (↓ : on l'éteint, on la rallume).
  const loftPlug = { x1: 860, x2: 990, y1: 189, y2: 189, keep: true };
  const loft = [loftEdge, loftPlug, bed, { x1: 1088, x2: 1186, y1: 189, y2: 189 }];

  const surfaces = [floor, cushionFloor, floorR, ...shelfL, rod, ...bagSeats, heart, stand, ...shelfR, ...cushionSeats, ...loft];
  // L'échelle de corde : le haut de la zone est 3 px sous la mezzanine (↓ là-haut fait redescendre par elle).
  const climbs = [{ x1: 1094, x2: 1180, y1: 192, y2: FLOOR + 2 }];
  const SEATS = [...bagSeats, ...cushionSeats, cushionFloor, loftEdge, bed];

  // ---------- Les objets ----------

  // La taille des persos dans la cabane (map.depth) : à 1, ils paraissaient minuscules à côté du pouf et de l'échelle.
  const SIZE = 1.55;
  const WIN = { x: 679, y: 349, r: 80 };
  const LANTERN_L = { x: 100, y: 258, w: 76, h: 144, pivot: [125, 262], glass: [102, 320, 72, 62], glow: [137, 350],
    inside: (x, y) => ((x - 138) / 27) ** 2 + ((y - 351) / 26) ** 2 < 1 };
  const LANTERN_R = { glass: [836, 420, 74, 48], glow: [871, 444], inside: (x, y) => ((x - 871) / 26) ** 2 + ((y - 447) / 22) ** 2 < 1 };
  // Le rebord avant du pouf, détouré : il repasse devant qui est assis dans le creux.
  const BAG_LIP = [[516, 538], [528, 523], [545, 516], [578, 519], [612, 529], [657, 532], [705, 527], [722, 515], [738, 516],
    [749, 530], [752, 548], [744, 563], [700, 571], [560, 571], [523, 563], [514, 550]];
  const BULBS = [[412, 134], [506, 163], [586, 132], [672, 159], [752, 128], [840, 160], [924, 147]];
  const FLAGS = [[168, 198], [216, 186], [276, 164], [332, 138]];
  const PHOTOS = [{ x: 392, y: 325, w: 70, h: 76, pin: [420, 330] }, { x: 464, y: 340, w: 66, h: 70, pin: [495, 343] }];
  // Les plantes : la zone qu'on traverse (sur quelle surface), et le morceau d'image qui se balance autour de son pied.
  const PLANTS = [
    { on: floor, x1: 98, x2: 180, patch: [96, 478, 86, 102], pivot: [140, 575] },
    { on: floor, x1: 410, x2: 534, patch: [406, 416, 130, 146], pivot: [472, 556] },
    { on: shelfL[0], x1: 236, x2: 336, patch: [232, 200, 108, 138], pivot: [290, 240], hang: true },
    { on: shelfR[2], x1: 944, x2: 1012, patch: [938, 282, 76, 82], pivot: [975, 360] },
    { on: loftEdge, x1: 752, x2: 808, patch: [750, 136, 62, 56], pivot: [780, 190] },
  ];
  const BLANKET = { x: 858, y: 168, w: 230, h: 118, pivot: [970, 186] };
  const CRATE = { x: 786, y: 482, w: 134, h: 96 };
  const MAT = { x1: 198, x2: 412 };

  const BOOKS = window.WorldMaps.noel([
    "« Gagner des Kafpoints sans rien faire », tome 2.",
    "« Le guide du totem ». Quatre pages, quatre têtes.",
    "« Keur Keur : une histoire vraie ».",
    "Un album de stickers de la kommu. Il manque Omega.",
    "« Comment dresser une chouette ». Page 1 arrachée.",
    "Le carnet des mots de passe. Tous raturés.",
    "« QVGDK : les 1 000 questions ». Les réponses sont au crayon.",
    "Une BD. Quelqu'un a dessiné des moustaches à tout le monde.",
  ], [
    "« Mille et une bûches de Noël ».",
    "La liste au Père Noël de la kommu. Elle fait trois mètres.",
    "« Emballer un cadeau en moins de deux heures ».",
    "Un album de Noël. Tout le monde porte un bonnet.",
  ]);
  const FINDS = window.WorldMaps.noel([
    "Une manette sans piles.", "Un vieux ticket de QVGDK.", "Des bonbons Keur Keur. Un seul.", "Une chaussette. Seule.",
    "Le mot de passe de la porte. Illisible.", "Une lampe de poche qui marche à moitié.", "Rien. Quelqu'un est passé avant toi.",
  ], [
    "Du papier cadeau froissé.", "Une boule de Noël fêlée.", "Un bonnet de Père Noël. Taille XXL.", "Des papillotes. Vides.",
  ]);
  const PHOTO_LINES = [["La kommu au complet. Enfin, presque.", "Le grand arbre, l'été dernier.", "Quelqu'un a bougé. C'est flou."],
    ["Le coucher de soleil du premier live.", "Il était plus rouge en vrai.", "Encadré de travers. Exprès."]];
  const WINDOW_DAY = window.WorldMaps.noel(["Des arbres. Encore des arbres.", "Personne en vue.", "La chouette te regarde.", "Il fait beau sur la forêt.", "Tu vois le totem d'ici ? Non."],
    ["Il neige sur la forêt.", "Des traces dans la neige. Le Père Noël ?", "Tout est blanc dehors.", "La forêt a mis son manteau."]);
  const WINDOW_NIGHT = ["Il fait tout noir.", "Deux yeux jaunes, là-bas.", "Les lucioles sont de sortie.", "La lune passe entre les branches."];
  const CURTAIN_LINES = ["Le rideau est tiré. On ne voit rien.", "Quelqu'un a fermé le rideau. Pourquoi ?"];
  const BED_LINES = ["Le lit de la kommu. Il sent le pop-corn.", "Cinq minutes. Juste cinq.", "Qui a pris tous les oreillers ?"];

  // Ce qui est partagé (Maps.share, gardé par le serveur) : les deux lanternes, la guirlande et le rideau.
  const state = { lampL: true, lampR: true, curtain: false, garland: true };
  const PROPS = { lampL: "lanterne-g", lampR: "lanterne-d", curtain: "rideau", garland: "guirlande" };
  function setProp(key, value, mine) {
    if (state[key] !== value) {
      state[key] = value;
      if (key === "curtain") sfx("flap", 620, 340, 0.6);
      else if (key === "garland") sfx("clac", 925, 180, 0.5);
      else sfx("clac", key === "lampL" ? 137 : 871, key === "lampL" ? 340 : 440, 0.5);
    }
    if (mine) Maps.share?.(PROPS[key], { on: value }, true);
  }
  function onShare(o, s) {
    const key = Object.keys(PROPS).find((k) => PROPS[k] === o);
    if (key && typeof s?.on === "boolean") setProp(key, s.on, false);
  }
  function shared(props) {
    state.lampL = true;
    state.lampR = true;
    state.curtain = false;
    state.garland = true;
    for (const [key, o] of Object.entries(PROPS)) if (typeof props?.[o]?.s?.on === "boolean") state[key] = props[o].s.on;
  }

  const notes = A.bubbles();
  // Ce qui se balance (lanternes, plantes, photos, couverture) : quand, et dans quel sens.
  const swings = new Map();
  const swing = (key, t, amp = 1) => {
    const last = swings.get(key);
    if (last && t - last.at < 0.5) return false;
    swings.set(key, { at: t, amp });
    return true;
  };
  const angle = (key, t, size, span = 1.6) => {
    const s = swings.get(key);
    if (!s) return 0;
    const a = t - s.at;
    if (a < 0 || a > span) return 0;
    return Math.sin(a * 13) * size * s.amp * (1 - a / span) ** 2;
  };

  // ↓ debout : ce que fait l'objet devant soi (mine : c'est moi qui appuie), ou null.
  function useAt(body) {
    const x = body.x;
    if (body.ground === floor) {
      if (x >= 98 && x <= 176) return (t, p, mine) => {
        window.KafRecits?.cue("qg","lampe",p);
        if(mine)setProp("lampL", !state.lampL, true);
      };
      if (x >= 392 && x <= 530) return (t, p, mine, crowd = []) => {
        const i = x < 462 ? 0 : 1;
        swing(`photo${i}`, t);
        sfx("papier", PHOTOS[i].pin[0], PHOTOS[i].pin[1], 0.4);
        notes.say("photo", PHOTOS[i].pin[0], PHOTOS[i].y - 12, PHOTO_LINES[i][seeded(p, 3)], t, { dur: 2.6 });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x - PHOTOS[i].pin[0]) < 115).length > 1) {
          swing(`photo${1 - i}`, t);
          notes.say("photo-group", 458, 275, "Photo de groupe… personne ne regarde l'objectif.", t, { dur: 2.4 });
        }
      };
      if (x >= 534 && x <= 600) return (t, p, mine) => {
        window.KafRecits?.cue("qg","rideau",p);
        if(mine)setProp("curtain", !state.curtain, true);
      };
      if (x >= 787 && x <= 917) return (t, p, mine, crowd = []) => {
        swing("crate", t);
        sfx("clink", 852, 530, 0.5);
        notes.say("crate", 852, 470, FINDS[seeded(p, FINDS.length)], t, { dur: 2.8 });
        if (window.WorldMaps.desktop && crowd.filter((q) => Math.abs(q.body.x - 852) < 120).length > 1) {
          notes.say("crate-team", 852, 438, "À plusieurs, on trouve… la même chaussette.", t, { dur: 2.5 });
          swing("blanket", t);
        }
      };
      return null;
    }
    if (body.ground === loftPlug) return (t, p, mine) => mine && setProp("garland", !state.garland, true);
    if (body.ground === stand && x >= 830 && x <= 912) return (t, p, mine) => {
      window.KafRecits?.cue("qg", "lampe", p);
      if (mine) setProp("lampR", !state.lampR, true);
    };
    if (body.ground === booksL || body.ground === booksR) return (t, p) => {
      sfx("papier", x, body.y - 40, 0.5);
      notes.say(`book-${p.id}`, x, body.y - 96, BOOKS[seeded(p, BOOKS.length)], t, { dur: 3 });
    };
    return null;
  }

  // ---------- Particules : cœurs, feuilles, poussière, plumes, étincelles, Zzz ----------

  const bits = [];
  function puff(kind, x, y, n) {
    for (let i = 0; i < n; i += 1) {
      bits.push({ kind, x: x + (Math.random() - 0.5) * 24, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 80, vy: -(20 + Math.random() * 60), life: 1, spin: Math.random() * TAU, size: 3 + Math.random() * 3 });
    }
  }
  const FALL = { heart: 30, leaf: 45, dust: -10, feather: 25, spark: 20, zzz: -15 };
  const FADE = { heart: 1, leaf: 0.6, dust: 1.6, feather: 0.55, spark: 1.8, zzz: 0.45 };
  function drawBits(ctx, t, dt) {
    for (let i = bits.length - 1; i >= 0; i -= 1) {
      const b = bits[i];
      b.life -= dt * FADE[b.kind];
      if (b.life <= 0) { bits.splice(i, 1); continue; }
      b.vy += FALL[b.kind] * dt;
      if (b.kind === "leaf" || b.kind === "feather") {
        b.vx *= 1 - dt * 1.5;
        b.vy = Math.min(b.vy, 35);
        b.x += Math.sin(t * 3 + b.spin) * 18 * dt;
      }
      if (b.kind === "zzz") b.x += Math.sin(t * 2 + b.spin) * 10 * dt;
      b.x += b.vx * dt * (b.kind === "zzz" ? 0.2 : 1);
      b.y += b.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.life * 2);
      ctx.translate(b.x, b.y);
      if (b.kind === "heart") {
        Art.heart(ctx, 0, 0, 7 + b.size);
        ctx.fillStyle = "#ff5c8a";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = "#fff3f6";
        ctx.stroke();
      } else if (b.kind === "leaf" || b.kind === "feather") {
        ctx.rotate(b.spin + t * 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.size * 1.4, b.size * 0.6, 0, 0, TAU);
        ctx.fillStyle = b.kind === "leaf" ? "#6fbf3a" : "#fff8ee";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = b.kind === "leaf" ? "#2b5a14" : "#b9a998";
        ctx.stroke();
      } else if (b.kind === "dust") {
        ctx.beginPath();
        ctx.arc(0, 0, b.size * (1.6 - b.life * 0.6), 0, TAU);
        ctx.fillStyle = "rgba(222, 196, 160, .55)";
        ctx.fill();
      } else if (b.kind === "spark") {
        const r = b.size * (0.8 + 0.3 * Math.sin(t * 14 + b.spin));
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * TAU;
          const d = k % 2 ? r * 0.35 : r * 1.4;
          ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        ctx.fillStyle = "#ffe9a0";
        ctx.fill();
      } else if (b.kind === "zzz") {
        ctx.font = `800 ${15 + (1 - b.life) * 10}px ${Maps.SIGN}`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(30, 16, 50, .8)";
        ctx.strokeText("z", 0, 0);
        ctx.fillStyle = "#e9dcff";
        ctx.fillText("z", 0, 0);
      }
      ctx.restore();
    }
  }

  // ---------- Ce que fait chacun ----------

  const memo = new WeakMap();
  const bulbAt = BULBS.map(() => -9);
  const flagAt = FLAGS.map(() => -9);
  function watch(t, crowd) {
    for (const person of crowd) {
      const body = person.body;
      const now = { down: Boolean(body.k & KEY.down), landed: body.landed, bounced: body.bounced, sit: body.sit, ground: body.ground };
      const was = memo.get(body);
      if (!was) {
        memo.set(body, { ...now, sitAt: body.sit ? t : -9, zzz: 0, walkAt: -9, matAt: -9 });
        continue;
      }
      // ↓ debout sur un sol ou devant un objet.
      if (now.down && !was.down && body.ground && !body.sit && !body.climb) useAt(body)?.(t, person, person.isMe, crowd);
      // On s'assoit.
      if (now.sit && !was.sit) {
        was.sitAt = t;
        // Dans le pouf, juste sous le hublot : on regarde dehors (rideau ouvert).
        if (bagSeats.includes(body.ground)) {
          sfx("pouet", body.x, body.y, 0.3);
          const dark = 1 - (window.WorldSky?.state().light ?? 1) > 0.6;
          const lines = state.curtain ? CURTAIN_LINES : dark ? WINDOW_NIGHT : WINDOW_DAY;
          notes.say(`win-${person.id}`, body.x, body.y - 96, lines[seeded(person, lines.length)], t, { dur: 2.8 });
        }
        else if (cushionSeats.includes(body.ground) || body.ground === cushionFloor) { sfx("pop", body.x, body.y, 0.3); puff("feather", body.x, body.y - 10, 4); }
        else if (body.ground === bed) notes.say(`bed-${person.id}`, body.x, body.y - 96, BED_LINES[seeded(person, BED_LINES.length)], t, { dur: 2.6 });
      }
      // Couché dans le lit : on s'endort au bout de quelques secondes.
      if (body.sit && body.ground === bed && t - was.sitAt > 4 && t - was.zzz > 1.4) {
        was.zzz = t;
        puff("zzz", body.x + 14, body.y - 70 * SIZE, 1);
        if (Math.floor(t / 1.4) % 4 === 0) sfx("snore", body.x, body.y, 0.25);
      }
      // Atterrissages et rebonds.
      if (now.bounced !== was.bounced && Math.abs(body.x - (heart.x1 + heart.x2) / 2) < 60 && Math.abs(body.y - heart.y1) < 40) {
        sfx("bounce", body.x, body.y, 0.5);
        puff("heart", body.x, heart.y1 - 8, 3);
      }
      if (now.landed !== was.landed && body.ground === floor && body.x >= MAT.x1 && body.x <= MAT.x2) puff("dust", body.x, FLOOR - 4, 5);
      // En marchant sur le paillasson : un peu de poussière.
      if (body.ground === floor && body.x >= MAT.x1 && body.x <= MAT.x2 && Math.abs(body.vx) > 60 && t - was.matAt > 0.35) {
        was.matAt = t;
        puff("dust", body.x - Math.sign(body.vx) * 10, FLOOR - 3, 2);
      }
      // Les plantes qu'on traverse.
      if (Math.abs(body.vx) > 40) {
        for (const [i, plant] of PLANTS.entries()) {
          if (body.ground === plant.on && body.x >= plant.x1 && body.x <= plant.x2 && swing(`plant${i}`, t, Math.sign(body.vx))) {
            sfx("papier", body.x, body.y - 20, 0.25);
            if (Math.random() < 0.6) puff("leaf", (plant.x1 + plant.x2) / 2, plant.patch[1] + plant.patch[3] * 0.4, 1);
          }
        }
      }
      // La tête : les ampoules, les fanions, la lanterne de gauche, la couverture.
      if (!body.ground && !body.climb) {
        const hx = body.x;
        const hy = body.y - 70 * SIZE;
        BULBS.forEach(([x, y], i) => {
          if (Math.hypot(hx - x, hy - y) < 24 && t - bulbAt[i] > 0.8) {
            bulbAt[i] = t;
            sfx("chime", x, y, 0.3);
            if (state.garland) puff("spark", x, y + 6, 3);
          }
        });
        FLAGS.forEach(([x, y], i) => {
          if (Math.abs(hx - x) < 24 && Math.abs(hy - y) < 28 && t - flagAt[i] > 0.8) {
            flagAt[i] = t;
            sfx("flap", x, y, 0.35);
          }
        });
        if (Math.abs(hx - 137) < 34 && hy < 400 && hy > 280 && swing("lanternL", t, Math.sign(body.vx) || 1)) sfx("creak", 137, 330, 0.35);
        if (hx > BLANKET.x && hx < BLANKET.x + BLANKET.w && hy < BLANKET.y + BLANKET.h && hy > BLANKET.y + 30 && swing("blanket", t, Math.sign(body.vx) || 1)) sfx("flap", hx, hy, 0.3);
      }
      Object.assign(was, now);
    }
  }

  // ---------- Dessin ----------

  // Un morceau de l'illustration qui se balance autour d'un point (pivot), d'un angle en radians.
  function tilt(ctx, image, [x, y, w, h], [px, py], a, shear = false) {
    if (!a || !image) return;
    ctx.save();
    ctx.translate(px, py);
    if (shear) ctx.transform(1, 0, a, 1, 0, 0);
    else ctx.rotate(a);
    ctx.translate(-px, -py);
    A.patch(ctx, image, CROP, x, y, w, h);
    ctx.restore();
  }

  /* Les lumières éteintes gardent le dessin de l'illustration : seul son verre allumé (les pixels jaunes, dans le verre)
     est repeint en verre froid, une fois pour toutes, sur une petite toile. Barreaux, anneaux et contours restent. */
  const offArt = new Map();
  function offSprite(key, [x, y, w, h], tint, keep, shine, from) {
    if (offArt.has(key)) return offArt.get(key);
    const image = decor();
    if (!image?.naturalWidth) return null;
    const s = image.naturalWidth / W;
    const cw = Math.round(w * s);
    const ch = Math.round(h * s);
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const c = canvas.getContext("2d");
    c.drawImage(image, x * s, y * s, w * s, h * s, 0, 0, cw, ch);
    let data;
    try {
      data = c.getImageData(0, 0, cw, ch);
    } catch {
      offArt.set(key, null);
      return null;
    }
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const mx = x + ((i / 4) % cw) / s;
      const my = y + Math.floor(i / 4 / cw) / s;
      const lit = clamp((px[i + 1] - from) / 36, 0, 1);
      if (!lit || !keep(mx, my)) {
        px[i + 3] = 0;
        continue;
      }
      const [r, g, b] = tint(mx, my);
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = Math.round(255 * lit);
    }
    c.putImageData(data, 0, 0);
    // Un reflet, seulement sur le verre.
    if (shine) {
      c.globalCompositeOperation = "source-atop";
      c.setTransform(s, 0, 0, s, -x * s, -y * s);
      shine(c);
    }
    offArt.set(key, canvas);
    return canvas;
  }
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * clamp(k, 0, 1)));

  // La guirlande éteinte : des ampoules de verre dépoli, grises, avec leur petit reflet.
  const nearBulb = (x, y) => BULBS.find(([bx, by]) => (x - bx) ** 2 + (y - by) ** 2 < 15 * 15);
  function garlandOff(ctx) {
    const box = [390, 112, 556, 72];
    const sprite = offSprite("garland", box, (x, y) => {
      const [bx, by] = nearBulb(x, y);
      return mix([236, 228, 222], [128, 116, 120], 0.45 + ((x - bx) + (y - by)) / 26);
    }, (x, y) => Boolean(nearBulb(x, y)), (c) => {
      c.fillStyle = "rgba(255, 255, 255, .85)";
      for (const [bx, by] of BULBS) {
        c.beginPath();
        c.ellipse(bx - 4, by - 4, 2.6, 3.6, -0.6, 0, TAU);
        c.fill();
      }
    }, 134);
    // Le halo orange peint autour de chaque ampoule s'éteint aussi.
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    for (const [bx, by] of BULBS) {
      const g = ctx.createRadialGradient(bx, by + 2, 12, bx, by + 2, 34);
      g.addColorStop(0, "rgba(176, 140, 128, 1)");
      g.addColorStop(1, "rgba(255, 255, 255, 1)");
      ctx.fillStyle = g;
      ctx.fillRect(bx - 34, by - 32, 68, 68);
    }
    ctx.restore();
    if (sprite) ctx.drawImage(sprite, box[0], box[1], box[2], box[3]);
  }

  // Une lanterne éteinte : son verre devient sombre et froid (barreaux d'origine), la lueur peinte autour s'efface.
  function lanternOff(ctx, key, lantern) {
    const [x, y, w, h] = lantern.glass;
    const [gx, gy] = lantern.glow;
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    const g = ctx.createRadialGradient(gx, gy, 20, gx, gy, 115);
    g.addColorStop(0, "rgba(176, 146, 134, 1)");
    g.addColorStop(1, "rgba(255, 255, 255, 1)");
    ctx.fillStyle = g;
    ctx.fillRect(gx - 115, gy - 115, 230, 230);
    ctx.restore();
    const sprite = offSprite(key, lantern.glass, (mx, my) => mix([104, 84, 98], [38, 28, 40], ((my - y) / h) * 0.75 + ((mx - x) / w) * 0.35), lantern.inside, (c) => {
      c.strokeStyle = "rgba(235, 235, 255, .5)";
      c.lineCap = "round";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + w * 0.3, y + h * 0.22);
      c.lineTo(x + w * 0.3, y + h * 0.62);
      c.stroke();
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x + w * 0.64, y + h * 0.25);
      c.lineTo(x + w * 0.64, y + h * 0.4);
      c.stroke();
    }, 128);
    if (sprite) ctx.drawImage(sprite, x, y, w, h);
  }

  // Le rebord du pouf, repeint devant qui est assis dedans (et assombri comme la pièce, la nuit).
  function drawLip(ctx) {
    const image = decor();
    if (!image) return;
    ctx.save();
    ctx.beginPath();
    BAG_LIP.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    A.patch(ctx, image, CROP, 508, 508, 250, 68);
    const dark = window.WorldSky?.deepNight?.() ?? 0;
    if (dark > 0.01) {
      ctx.globalAlpha = 0.62 * dark;
      ctx.fillStyle = "#120a1c";
      ctx.fillRect(508, 508, 250, 68);
    }
    ctx.restore();
  }
  // Ceux qui sont dans le pouf d'abord ; son rebord est repeint juste après le dernier d'entre eux (afterPerson).
  let inBag = 0;
  function peopleOrder(crowd) {
    const bag = (p) => (bagSeats.includes(p.body.ground) ? 0 : 1);
    const list = [...crowd].sort((l, r) => bag(l) - bag(r) || l.body.y - r.body.y || (l.isMe ? 1 : 0) - (r.isMe ? 1 : 0));
    inBag = list.filter((p) => !bag(p)).length;
    return list;
  }
  function afterPerson(ctx, i) {
    if (inBag && i === inBag - 1) drawLip(ctx);
  }

  // Le rideau tiré : il couvre le hublot de la tringle au rebord, en plis.
  function drawCurtain(ctx, t) {
    const x1 = 532;
    const x2 = 792;
    const top = 238;
    const bottom = 458;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, top);
    ctx.lineTo(x2, top);
    ctx.lineTo(x2 + 4, bottom - 6);
    for (let i = 10; i >= 0; i -= 1) {
      const x = x1 + ((x2 - x1) * i) / 10;
      ctx.lineTo(x, bottom + (i % 2 ? 6 : -2) + Math.sin(t * 1.3 + i) * 1.2);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(x1, 0, x2, 0);
    for (let i = 0; i <= 10; i += 1) g.addColorStop(i / 10, i % 2 ? "#7b2fc0" : "#a052dc");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#2a1238";
    ctx.stroke();
    ctx.strokeStyle = "rgba(42, 18, 56, .45)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 10; i += 2) {
      const x = x1 + ((x2 - x1) * i) / 10;
      ctx.beginPath();
      ctx.moveTo(x, top + 6);
      ctx.lineTo(x + 2, bottom - 4);
      ctx.stroke();
    }
    // Les anneaux sur la tringle.
    for (let i = 0; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.arc(x1 + 8 + ((x2 - x1 - 16) * i) / 8, top + 2, 4, 0, TAU);
      ctx.fillStyle = "#c98a3c";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#2a1238";
      ctx.stroke();
    }
    ctx.restore();
  }

  // Le soir (à minuit), la pièce s'assombrit ; les lumières y font des trous, puis brillent par-dessus.
  const veil = A.veil();
  function lights(ctx, t, dark) {
    const holes = state.garland ? BULBS.map(([x, y]) => ({ x, y: y + 20, r: 90, k: 0.55 })) : [];
    if (state.lampL) holes.push({ x: 137, y: 350, r: 240, k: 0.95 });
    if (state.lampR) holes.push({ x: 871, y: 446, r: 220, k: 0.95 });
    if (!state.curtain) holes.push({ x: WIN.x, y: WIN.y, r: 110, k: 0.3 });
    veil(ctx, "#120a1c", 0.62 * dark, holes);
    if (dark < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = (x, y, r, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255, 196, 110, ${a})`);
      g.addColorStop(1, "rgba(255, 170, 80, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (state.garland) BULBS.forEach(([x, y], i) => glow(x, y + 4, 34, (0.4 + 0.25 * Math.max(0, 1 - (t - bulbAt[i]))) * dark));
    if (state.lampL) glow(137 + angle("lanternL", t, 0.05) * 100, 344, 90, 0.35 * dark);
    if (state.lampR) glow(871, 444, 80, 0.35 * dark);
    ctx.restore();
  }

  // Le hublot : la forêt sous le vrai ciel (WorldSky.backdrop, sur une petite toile refaite deux fois par seconde),
  // les arbres assombris la nuit ; la nuit, de temps en temps, deux yeux jaunes et des lucioles.
  const SKY = { colors: ["#4f9be0", "#8cc8f0", "#cdeedd", "#e6f6cf"], bottom: 321 };
  const VIEW = 176;
  let skyCanvas = null;
  let view = null;
  let trees = null;
  let viewAt = -9;
  function buildView(t) {
    if (!skyCanvas) {
      skyCanvas = Object.assign(document.createElement("canvas"), { width: W / 4, height: H / 4 });
      view = Object.assign(document.createElement("canvas"), { width: VIEW * 2, height: VIEW * 2 });
      trees = Object.assign(document.createElement("canvas"), { width: VIEW * 2, height: VIEW * 2 });
    }
    const s = skyCanvas.getContext("2d");
    s.setTransform(0.25, 0, 0, 0.25, 0, 0);
    s.clearRect(0, 0, W, H);
    window.WorldSky?.backdrop(s, t, SKY);
    const v = view.getContext("2d");
    v.clearRect(0, 0, view.width, view.height);
    // Le ciel vu d'en bas des arbres : le haut de la voûte, le soleil ou la lune s'ils passent par là.
    v.drawImage(skyCanvas, 120 / 4, 40 / 4, 1040 / 4, 420 / 4, -view.width * 0.6, 0, view.width * 2.2, view.height);
    const image = outside();
    if (image) {
      const k = image.width / 3344;
      const c = trees.getContext("2d");
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, trees.width, trees.height);
      c.drawImage(image, 1150 * k, 250 * k, 560 * k, 560 * k, 0, 0, trees.width, trees.height);
      const light = window.WorldSky?.state().light ?? 1;
      if (light < 0.98) {
        c.globalCompositeOperation = "source-atop";
        c.fillStyle = `rgba(8, 12, 34, ${0.72 * (1 - light)})`;
        c.fillRect(0, 0, trees.width, trees.height);
      }
      v.drawImage(trees, 0, 0);
    }
  }
  function animateSky(ctx, t) {
    if (state.curtain) return;
    if (t - viewAt > 0.5 || t < viewAt) {
      viewAt = t;
      buildView(t);
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(WIN.x, WIN.y, WIN.r + 4, 0, TAU);
    ctx.clip();
    ctx.drawImage(view, WIN.x - VIEW / 2, WIN.y - VIEW / 2, VIEW, VIEW);
    const dark = 1 - (window.WorldSky?.state().light ?? 1);
    if (dark > 0.5) {
      // Des lucioles qui passent entre les arbres.
      for (let i = 0; i < 5; i += 1) {
        const x = WIN.x - 60 + ((i * 37 + t * (6 + i)) % 120);
        const y = WIN.y + 10 + Math.sin(t * 0.9 + i * 2) * 30;
        const a = (dark - 0.5) * 2 * (0.5 + 0.5 * Math.sin(t * 3 + i * 1.7));
        ctx.fillStyle = `rgba(230, 255, 140, ${a})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, TAU);
        ctx.fill();
      }
      // La chouette, au loin : deux yeux qui clignent, quelques secondes par minute.
      const k = t % 60;
      if (k < 7 && Math.floor(t * 2.2) % 9 !== 0) {
        ctx.fillStyle = `rgba(255, 214, 70, ${(dark - 0.5) * 2})`;
        for (const dx of [-4, 4]) {
          ctx.beginPath();
          ctx.arc(WIN.x + 34 + dx, WIN.y + 18, 2, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  let lastT = 0;
  function animate(ctx, t, crowd) {
    const dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    watch(t, crowd);
    const image = decor();
    // Ce qui bouge, redessiné par-dessus sa place dans l'illustration.
    PLANTS.forEach((plant, i) => tilt(ctx, image, plant.patch, plant.pivot, angle(`plant${i}`, t, plant.hang ? 0.05 : 0.04), !plant.hang));
    PHOTOS.forEach((photo, i) => tilt(ctx, image, [photo.x, photo.y, photo.w, photo.h], photo.pin, angle(`photo${i}`, t, 0.07)));
    const swing = angle("lanternL", t, 0.06, 2.4);
    tilt(ctx, image, [LANTERN_L.x, LANTERN_L.y, LANTERN_L.w, LANTERN_L.h], LANTERN_L.pivot, swing);
    tilt(ctx, image, [BLANKET.x, BLANKET.y, BLANKET.w, BLANKET.h], BLANKET.pivot, angle("blanket", t, 0.05), true);
    const shake = angle("crate", t, 2.2, 0.6);
    if (shake && image) A.patch(ctx, image, CROP, CRATE.x, CRATE.y, CRATE.w, CRATE.h, CRATE.x + shake, CRATE.y);
    if (!state.lampL) {
      ctx.save();
      const [px, py] = LANTERN_L.pivot;
      ctx.translate(px, py);
      ctx.rotate(swing || 0);
      ctx.translate(-px, -py);
      lanternOff(ctx, "lampL", LANTERN_L);
      ctx.restore();
    }
    if (!state.lampR) lanternOff(ctx, "lampR", LANTERN_R);
    if (!state.garland) garlandOff(ctx);
    if (state.curtain) drawCurtain(ctx, t);
    lights(ctx, t, window.WorldSky?.deepNight?.() ?? 0);
    drawBits(ctx, t, dt);
  }

  function animateFront(ctx, t, crowd) {
    if (Maps.desktop && crowd.some((p) => p.body.ground === heart || (p.body.x > heart.x1 && p.body.x < heart.x2 && Math.abs(p.body.y - heart.y1) < 34))) {
      const pulse = (Math.sin(t * 3.2) + 1) / 2;
      ctx.save(); ctx.globalAlpha = 0.22 + pulse * 0.3; ctx.fillStyle = "#ff78c7"; ctx.font = `${18 + pulse * 7}px sans-serif`; ctx.textAlign = "center";
      ctx.fillText("♥", (heart.x1 + heart.x2) / 2, heart.y1 - 14 - pulse * 8); ctx.restore();
    }
    notes.draw(ctx, t);
    A.hints(ctx, t, crowd, climbs, (me) => Boolean(useAt(me.body)) || SEATS.includes(me.body.ground));
  }

  function paintBack(ctx) {
    const image = decor();
    if (!image) {
      ctx.fillStyle = "#7a4a22";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(image, 0, 0, W, H);
  }

  Maps.define({
    id: "qg",
    sceneLights: () => ({ curtain: state.curtain, lantern: state.lampR, left: state.lampL, bulbs: state.garland }),
    // Les persos à l'échelle de la pièce (un peu plus grands que dehors).
    depth: () => SIZE,
    name: "Le QG de la Kommu",
    indoor: true,
    spawn: { x: 300, y: FLOOR, d: 1 },
    walls: [44, 1246],
    surfaces,
    climbs,
    exits: [
      // La porte ronde : ↓ devant elle, et l'on ressort sur le plancher de la cabane, dans la forêt.
      { door: { x: 276, w: 110, y: FLOOR }, to: "foret", spawn: { x: 263, y: 251, d: 1 } },
    ],
    paintSky() {},
    animateSky,
    paintBack,
    animate,
    animateFront,
    onShare,
    shared,
    peopleOrder,
    afterPerson,
    leave() {
      bits.length = 0;
    },
  });
  // Les images, relues à chaque chargement : la forêt de Noël au hublot pendant Noël.
  Object.defineProperty(Maps.qg, "art", { enumerable: true, configurable: true, get: () => ({ decor: DECOR, dehors: winter() ? FORET_NOEL : FORET }) });
})();
