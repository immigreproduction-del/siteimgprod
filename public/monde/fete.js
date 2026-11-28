/* Kafmonde — Halloween (en automatique du 20 octobre au 2 novembre, ou choisi par Luigi dans le centre de
   contrôle de l'app, voir « La saison »). Des citrouilles dans chaque lieu (la bougie
   s'allume le soir, toujours dedans), des toiles d'araignée, des chauves-souris (en vol la nuit dehors,
   pendues au plafond dedans), de la brume au ras du sol la nuit, et les grenouilles en chapeau de
   sorcière (frogs.js). Devant une citrouille, ↓ : « bonbon ou un sort ». Le tirage part au serveur, qui
   le montre à tout le lieu (un toutes les 10 s par joueur). Un sort en cours suit le joueur d'un lieu
   à l'autre, et ceux qui arrivent le voient aussi.
   ?fete=halloween l'affiche hors saison, ?fete=non le cache (?fete=noel, ?fete=normal aussi). */
(() => {
  "use strict";

  const Art = window.WorldArt;
  const Physics = window.WorldPhysics;
  const KEY = Physics.KEY;
  const W = 1280;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3;

  // ---------- La saison ----------

  // Choisie par Luigi dans le centre de contrôle de l'app (Automatique, Normal, Halloween, Noël) : le serveur
  // la donne avec les comptes du Kafmonde (choose), au plus 2 minutes après, et ce navigateur la garde pour
  // la prochaine visite. Automatique : Halloween du 20 octobre au 2 novembre, Noël du 1er décembre au 6 janvier.
  const SEASONS = ["auto", "normal", "halloween", "noel"];
  const STORE = "kafmonde-saison";
  const forced = new URLSearchParams(location.search).get("fete");
  let chosen = "auto";
  try {
    const kept = localStorage.getItem(STORE);
    if (SEASONS.includes(kept)) chosen = kept;
  } catch {}
  let dated = { at: -Infinity, name: "normal" };
  function season() {
    if (forced === "non") return "normal";
    if (SEASONS.includes(forced) && forced !== "auto") return forced;
    if (chosen !== "auto") return chosen;
    const moment = Date.now();
    if (moment - dated.at > 60000) {
      const date = new Date();
      const month = date.getMonth();
      const day = date.getDate();
      const name = (month === 9 && day >= 20) || (month === 10 && day <= 2) ? "halloween" : month === 11 || (month === 0 && day <= 6) ? "noel" : "normal";
      dated = { at: moment, name };
    }
    return dated.name;
  }
  const on = () => season() === "halloween";

  // La ligne de l'aide qui va avec la saison (Halloween ou Noël).
  function helps() {
    document.documentElement.dataset.season = season();   // l'habillage de l'interface (monde.css)
    for (const [id, name] of [["mondeHelpFete", "halloween"], ["mondeHelpNoel", "noel"]]) {
      const help = document.getElementById(id);
      if (help) help.hidden = season() !== name;
    }
  }

  // Luigi vient de changer la saison (ou on l'apprend en arrivant) : le décor suit tout de suite.
  function choose(value) {
    if (!SEASONS.includes(value) || value === chosen) return;
    const before = season();
    chosen = value;
    try { localStorage.setItem(STORE, value); } catch {}
    helps();
    if (season() === before) return;
    welcome();
    window.WorldNoel?.welcome();
  }

  // ---------- Le décor, carte par carte ----------

  // Citrouilles : [x, hauteur du sol à peu près, demi-largeur, posée telle quelle, décor seulement].
  // Elles se posent sur la surface la plus proche (sauf « posée telle quelle » : sur un comptoir, une
  // étagère…) ; seules celles posées sur un sol plein se servent avec ↓ (sur une plateforme, ↓ fait
  // descendre), et pas celles « décor seulement ». Loin des portes, des comptoirs et des objets qui
  // servent déjà avec ↓.
  const PUMPKINS = {
    kafville: [[457, 513, 20], [890, 541, 20], [1080, 519, 19], [700, 328, 15], [80, 277, 15]],
    // Plage : de x 107 à 520, ↓ sert déjà (KafBar, ballon, château de sable, seau, pièce) et le sable sec
    // s'arrête vers 530 : celle du sable n'est qu'un décor ; on tente sa chance sur la falaise.
    plage: [[528, 522, 16, false, true], [1180, 392, 21], [116, 478, 12, true], [596, 277, 13]],
    foret: [[320, 519, 20], [470, 524, 17], [1150, 539, 20], [226, 251, 14]],
    toits: [[318, 631, 20], [635, 631, 20], [796, 631, 21], [115, 220, 14], [1074, 358, 14]],
    plateau: [[150, 577, 20], [960, 577, 21], [1100, 304, 14]],
    vieilleboite: [[260, 640, 20], [880, 640, 20], [340, 468, 13], [940, 468, 13]],
    boite: [[300, 605, 20], [860, 605, 20], [1230, 464, 14]],
    kafkanap: [[400, 632, 22], [880, 624, 22]],
    kafkuisine: [[520, 655, 20], [600, 333, 13], [440, 348, 13]],
    kafsetup: [[150, 568, 20], [960, 585, 20], [1110, 585, 19], [425, 188, 12]],
    // Salle du trône : ↓ sert devant le banquet, la trappe et les armures ; on tente sa chance au pied de
    // la lanterne, entre la chaise et l'estrade, et au pied de l'estrade à droite. En décor : au bout de
    // la table du banquet, et sur la galerie.
    trone: [[112, 568, 18], [600, 568, 16], [806, 568, 18], [178, 488, 12, true, true], [1033, 302, 14, false, true]],
    // Studio : ↓ sert presque partout au sol (portemanteau, racks, console, micro, platines, pads,
    // caisson) ; on tente sa chance entre la porte et le portemanteau, et au pied de la cabine, à droite
    // de l'échelle. En décor : sur la flight case, le haut de l'écran, le haut de la cabine, le frigo.
    studio: [[178, 637, 10], [773, 637, 18], [149, 217, 12, true, true], [567, 260, 12, true, true], [811, 330, 13, true, true], [1193, 112, 11, true, true]],
  };
  // Toiles d'araignée : [x, y du coin, taille, sens en x, sens en y].
  const WEBS = {
    kafville: [],
    plage: [],
    foret: [],
    toits: [],
    plateau: [[0, 0, 120, 1, 1], [W, 0, 90, -1, 1]],
    vieilleboite: [[0, 0, 130, 1, 1], [W, 0, 110, -1, 1]],
    boite: [[0, 0, 120, 1, 1], [W, 0, 120, -1, 1]],
    kafkanap: [[0, 0, 110, 1, 1], [W, 0, 90, -1, 1]],
    kafkuisine: [[0, 0, 100, 1, 1], [W, 0, 120, -1, 1]],
    kafsetup: [[0, 0, 110, 1, 1], [W, 0, 80, -1, 1]],
    trone: [[0, 0, 100, 1, 1], [W, 0, 110, -1, 1]],
    studio: [[0, 0, 110, 1, 1], [W, 0, 90, -1, 1], [W, 268, 70, -1, 1]],
  };
  // Chauves-souris pendues au plafond, dedans : [x, y du point d'accroche].
  const ROOSTS = {
    plateau: [[330, 26], [1010, 30]],
    vieilleboite: [[460, 22], [820, 22], [1100, 24]],
    boite: [[560, 48], [1040, 48]],
    trone: [[300, 34], [700, 26], [1090, 50]],
    studio: [[300, 26], [1000, 22], [1180, 270]],
  };

  // Les citrouilles posées sur la carte, et leurs états (réaction, petit mot).
  let placed = { map: null, list: [] };
  function pumpkins(map, id) {
    if (placed.map === map) return placed.list;
    const list = (PUMPKINS[id] || []).map(([x, y, r, fixed, decor], index) => {
      let best = null;
      for (const surface of fixed ? [] : map.surfaces || []) {
        if (surface.move) continue;
        const sy = Physics.surfaceY(surface, x, 0);
        if (sy === null) continue;
        const d = Math.abs(sy - y);
        if (!best || d < best.d || (d === best.d && surface.solid)) best = { d, y: sy, surface };
      }
      const close = best && best.d < 40;
      return { x, y: close ? best.y : y, r, solid: Boolean(!decor && close && (best.surface.solid || best.surface.stairs)), seed: index * 1.7 + x * 0.013, react: null, say: null };
    });
    placed = { map, list };
    return list;
  }

  // ---------- Bonbon ou un sort ----------

  const TRICKS = [
    { text: "Un bonbon !", weight: 4, ms: 1600, sound: "crunch" },
    { text: "Tête de citrouille !", weight: 1, ms: 20000, sound: "spell" },
    { text: "Chauves-souris !", weight: 1, ms: 15000, sound: "squeak" },
    { text: "Fantôme !", weight: 1, ms: 15000, sound: "boo" },
    { text: "Tout vert !", weight: 1, ms: 20000, sound: "spell" },
    { text: "Rétréci !", weight: 1, ms: 15000, sound: "spell" },
    { text: "Héhéhé… raté !", weight: 1.2, ms: 1600, sound: "cackle" },
    { text: "Une araignée !", weight: 1, ms: 15000, sound: "squeak" },
  ];
  const CANDY = 0, HEAD = 1, BATS = 2, GHOST = 3, GREEN = 4, TINY = 5, SPIDER = 7;
  // Les cadeaux de Noël (noel.js) prennent la suite des sorts, de k = 8 à 15 : même chemin par le serveur,
  // et ils suivent eux aussi le joueur d'un lieu à l'autre.
  const GIFT = TRICKS.length;
  const Noel = () => window.WorldNoel;
  const listed = (k) => (k >= GIFT ? Noel()?.GIFTS[k - GIFT] : TRICKS[k]);
  const GAP = 10500;   // le serveur en accepte un toutes les 10 s
  const HEAR = 760;
  const FANTOME = 3;   // look.p du perso Fantôme (persos.js)

  let options = {};
  let lastTrick = -Infinity;
  let downHeld = false;
  let greeted = false;

  function draw() {
    let roll = Math.random() * TRICKS.reduce((sum, trick) => sum + trick.weight, 0);
    for (let k = 0; k < TRICKS.length; k += 1) {
      roll -= TRICKS[k].weight;
      if (roll < 0) return k;
    }
    return CANDY;
  }

  // Les bonbons gagnés, gardés dans ce navigateur, pour la saison.
  function candies(add = 0) {
    const key = `kafmonde-bonbons-${new Date().getFullYear()}`;
    try {
      const count = (Number(localStorage.getItem(key)) || 0) + add;
      if (add) localStorage.setItem(key, String(count));
      return count;
    } catch {
      return add;
    }
  }

  const nearestPumpkin = (body, reach = 80) => {
    let best = null;
    for (const item of placed.list) {
      const d = Math.abs(item.x - body.x) + Math.abs(item.y - body.y) * 0.5;
      if (d < reach && (!best || d < best.d)) best = { d, item };
    }
    return best?.item || null;
  };

  // Devant une citrouille qui se sert : ↓ pour tenter sa chance.
  function facing(person) {
    const body = person.body;
    if (!body.ground?.solid || body.sit || body.climb || body.swim || Math.abs(body.vx) > 60) return null;
    return placed.list.find((item) => item.solid && Math.abs(item.x - body.x) < item.r + 14 && Math.abs(item.y - body.y) < 24) || null;
  }

  function cast(person, k, now, pumpkin = null) {
    if (k >= GIFT) return Noel()?.cast(person, k, now);
    const trick = TRICKS[k];
    if (!person || !trick) return;
    person.spell = { k, at: now, until: now + trick.ms };
    // Tenter sa chance, c'est être réveillé.
    if (person.anim) person.anim.still = 0;
    const item = pumpkin || nearestPumpkin(person.body);
    let text = trick.text;
    if (k === CANDY && person.isMe) text = `Un bonbon ! (${candies(1)})`;
    if (item) {
      person.spell.from = { x: item.x, y: item.y - item.r * 1.1 };
      item.react = { k, at: now };
      item.say = { text, at: now, tone: k === CANDY ? "candy" : "spell" };
    } else person.spellSay = { text, at: now };
    const me = options.me?.();
    const vol = person.isMe || !me ? 1 : Math.max(0, 1 - Math.hypot(person.body.x - me.body.x, person.body.y - me.body.y) / HEAR) * 0.7;
    if (vol > 0) window.WorldSound?.play(trick.sound, { x: person.body.x, vol });
  }

  function trick(me, pumpkin, now) {
    if (now - lastTrick < GAP) {
      pumpkin.say = { text: "Patience…", at: now, tone: "wait" };
      pumpkin.react = { k: -1, at: now };
      return;
    }
    lastTrick = now;
    const k = draw();
    // ms : sa durée, pour que le lieu le montre à ceux qui arrivent (et au lieu suivant si l'on part).
    options.send?.({ t: "sort", k, ms: TRICKS[k].ms });
    cast(me, k, now, pumpkin);
  }

  function active(person, now) {
    const spell = person.spell;
    if (!spell) return null;
    if (now > spell.until) {
      person.spell = null;
      return null;
    }
    return spell;
  }

  // Un sort en cours, tel qu'on le donne au lieu (ce qu'il en reste, depuis quand) : il suit le joueur
  // d'une carte à l'autre. Le bonbon, le raté (et les petits cadeaux de Noël) sont trop courts pour le suivre.
  function carry(person, now) {
    const spell = person && active(person, now);
    return spell && listed(spell.k)?.ms > 2000 ? { k: spell.k, left: Math.round(spell.until - now), age: Math.round(now - spell.at) } : null;
  }

  // Un sort tel que le lieu le décrit, sur l'horloge de cette page : sans bruit ni mot de citrouille,
  // il était déjà lancé ailleurs.
  function wear(person, spell, now) {
    const trick = listed(spell?.k);
    if (!person || !trick || !(spell.left > 0)) return;
    person.spell = { k: spell.k, at: now - Math.max(0, spell.age || 0), until: now + Math.min(spell.left, trick.ms) };
  }

  // ---------- Dessins ----------

  // Toile d'araignée dans un coin : des fils en éventail et des cercles qui pendent un peu.
  function web(ctx, x, y, size, sx, sy, t, seed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = "rgba(236, 232, 248, .5)";
    const spokes = 6;
    const angle = (i) => (i / (spokes - 1)) * Math.PI / 2;
    ctx.beginPath();
    for (let i = 0; i < spokes; i += 1) {
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle(i)) * size, Math.sin(angle(i)) * size);
    }
    for (let ring = 1; ring <= 4; ring += 1) {
      const radius = (size * ring) / 4.4;
      for (let i = 0; i < spokes - 1; i += 1) {
        const a = angle(i);
        const b = angle(i + 1);
        const mid = (a + b) / 2;
        ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.quadraticCurveTo(Math.cos(mid) * radius * 0.86, Math.sin(mid) * radius * 0.86, Math.cos(b) * radius, Math.sin(b) * radius);
      }
    }
    ctx.stroke();
    // Une petite araignée qui monte et descend sur son fil.
    const drop = size * (0.55 + Math.sin(t * 0.7 + seed) * 0.12);
    const ax = size * 0.42;
    ctx.beginPath();
    ctx.moveTo(ax, 0);
    ctx.lineTo(ax, drop);
    ctx.stroke();
    ctx.restore();
    spider(ctx, x + sx * ax, y + sy * drop, 0.7, t + seed);
  }

  function spider(ctx, x, y, size, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.strokeStyle = "#16101e";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const wiggle = Math.sin(t * 6 + i * 1.3) * 1.2;
        const a = -0.9 + i * 0.6;
        ctx.moveTo(side * 3, 1);
        ctx.quadraticCurveTo(side * (8 + i), a * 5 - 4 + wiggle, side * (12 + i * 0.6), a * 7 + 4 + wiggle);
      }
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 2, 5.2, 6, 0, 0, TAU);
    ctx.fillStyle = "#1d1428";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -3.5, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ff4d4d";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 1.3, -4, 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Chauve-souris en vol (v2), ailes de -1 (en bas) à 1 (en haut) : la membrane violette tendue sur ses doigts, le
  // corps rond en volume, les grandes oreilles, deux yeux brillants, deux petits crocs, les joues roses.
  const BAT = { wing: "#3a2650", body: "#4a3266", ink: "#160c20" };
  function bat(ctx, x, y, size, flap, rim = null) {
    const F = window.Faune;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const tip = -10 * flap;
    for (const side of [-1, 1]) {
      const wing = new Path2D();
      wing.moveTo(side * 3, -2);
      wing.quadraticCurveTo(side * 12, tip - 4, side * 21, tip);
      wing.quadraticCurveTo(side * 18, tip * 0.6 + 2, side * 15.5, tip * 0.6 + 6);
      wing.quadraticCurveTo(side * 12.5, tip * 0.35 + 2, side * 9.5, tip * 0.35 + 6);
      wing.quadraticCurveTo(side * 6, 1, side * 3, 4);
      wing.closePath();
      F.body(ctx, wing, BAT.wing, { top: Math.min(tip, -4), bottom: 6, line: 1.4, belly: 0.2, back: -0.1, rim: false, ink: BAT.ink });
      // Les doigts sous la membrane.
      ctx.strokeStyle = "rgba(190, 160, 255, .45)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(side * 4, -1);
      ctx.quadraticCurveTo(side * 11, tip * 0.5 - 2, side * 20, tip + 0.5);
      ctx.moveTo(side * 6, 0);
      ctx.lineTo(side * 15.5, tip * 0.6 + 5);
      ctx.moveTo(side * 5, 1.5);
      ctx.lineTo(side * 9.5, tip * 0.35 + 5);
      ctx.stroke();
      if (rim) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = rim;
        ctx.stroke(wing);
      }
    }
    // Les oreilles, puis le corps.
    for (const side of [-1, 1]) {
      const ear = new Path2D();
      ear.moveTo(side * 1, -3);
      ear.lineTo(side * 3.6, -9);
      ear.lineTo(side * 4, -2.4);
      ear.closePath();
      F.body(ctx, ear, BAT.body, { top: -9, bottom: -2, line: 1.2, rim: false, ink: BAT.ink });
      ctx.fillStyle = "rgba(255, 150, 190, .6)";
      ctx.beginPath();
      ctx.moveTo(side * 2, -3.4);
      ctx.lineTo(side * 3.4, -7);
      ctx.lineTo(side * 3.5, -3.2);
      ctx.closePath();
      ctx.fill();
    }
    const torso = new Path2D();
    torso.ellipse(0, 1, 4.4, 5.8, 0, 0, TAU);
    F.body(ctx, torso, BAT.body, { top: -4.8, bottom: 6.8, line: 1.4, belly: 0.3, shine: [-1.6, -2.2, 1.3], ink: BAT.ink });
    if (rim) {
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = rim;
      ctx.stroke(torso);
    }
    for (const side of [-1, 1]) F.eye(ctx, side * 1.7, -0.4, 1.35, { look: [0, 0.2], ink: BAT.ink });
    F.blush(ctx, -2.6, 2, 1.3, 0.8, 0.55);
    F.blush(ctx, 2.6, 2, 1.3, 0.8, 0.55);
    ctx.fillStyle = "#ffffff";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 0.4, 2.4);
      ctx.lineTo(side * 1.3, 2.4);
      ctx.lineTo(side * 0.85, 3.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Pendue la tête en bas, enroulée dans ses ailes ; de temps en temps elle les entrouvre.
  function roostingBat(ctx, x, y, t, seed) {
    const F = window.Faune;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.2 + seed) * 0.1);
    ctx.scale(1.5, 1.5);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const stretch = Math.max(0, Math.sin(t * 0.5 + seed * 3)) ** 12;
    ctx.strokeStyle = BAT.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-1.5, 0);
    ctx.lineTo(-1.5, 5);
    ctx.moveTo(1.5, 0);
    ctx.lineTo(1.5, 5);
    ctx.stroke();
    // Les ailes refermées (qui s'entrouvrent), le ventre clair dedans.
    const cloak = new Path2D();
    cloak.ellipse(0, 14, 6.5 + stretch * 7, 10, 0, 0, TAU);
    F.body(ctx, cloak, BAT.wing, { top: 4, bottom: 24, line: 1.3, belly: 0.15, back: -0.1, shine: [-2.6, 8, 1.8], ink: BAT.ink });
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(190, 160, 255, .55)";
    ctx.stroke(cloak);
    ctx.fillStyle = "#5a4078";
    ctx.beginPath();
    ctx.ellipse(0, 15, 4, 7, 0, 0, TAU);
    ctx.fill();
    // La tête en bas : les oreilles pointent vers le sol, les yeux (qui clignent), les joues.
    for (const side of [-1, 1]) {
      const ear = new Path2D();
      ear.moveTo(side * 1.2, 22);
      ear.lineTo(side * 3.4, 28);
      ear.lineTo(side * 3.8, 21);
      ear.closePath();
      F.body(ctx, ear, BAT.body, { top: 21, bottom: 28, line: 1, rim: false, ink: BAT.ink });
    }
    const blink = Math.sin(t * 0.9 + seed * 5) > 0.97 ? 1 : 0;
    for (const side of [-1, 1]) F.eye(ctx, side * 1.8, 19, 1.25, { look: [0, -0.2], blink, ink: BAT.ink });
    F.blush(ctx, -2.8, 17, 1.2, 0.7, 0.5);
    F.blush(ctx, 2.8, 17, 1.2, 0.7, 0.5);
    ctx.restore();
  }

  function candy(ctx, x, y, size, turn) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size / 10, size / 10);
    ctx.lineJoin = "round";
    ctx.strokeStyle = Art.INK;
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 6, 0);
      ctx.lineTo(side * 13, -5);
      ctx.lineTo(side * 11.5, 0);
      ctx.lineTo(side * 13, 5);
      ctx.closePath();
      ctx.fillStyle = "#ff8fd0";
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 6, 0, 0, TAU);
    ctx.fillStyle = "#ff4fa8";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, -5);
    ctx.lineTo(1, 5);
    ctx.moveTo(2, -5.5);
    ctx.lineTo(5, 3);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    ctx.restore();
  }

  // La flèche ↓ au-dessus de la tête, comme devant une porte.
  function chip(ctx, x, y) {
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

  // Petit mot qui monte au-dessus d'une citrouille ou d'un joueur (ou d'un sapin, noel.js).
  const TONES = { candy: "#ff8fd0", wait: "#fff6e0", spell: "#ffb347", gift: "#ffe066", cold: "#bfe8ff" };
  function words(ctx, text, x, y, age, tone) {
    const life = 1.9;
    if (age > life) return false;
    ctx.save();
    ctx.globalAlpha = clamp((life - age) * 3, 0, 1);
    ctx.font = `800 15px ${Art.FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = Art.INK;
    const pop = 0.7 + 0.3 * ease(age / 0.25);
    ctx.translate(clamp(x, 70, W - 70), y - age * 16);
    ctx.scale(pop, pop);
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = TONES[tone] || TONES.spell;
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return true;
  }

  // Une citrouille au sol, qui saute ou tremble quand on vient de la servir.
  function drawPumpkin(ctx, item, now, glow) {
    const react = item.react;
    let dy = 0;
    let shake = 0;
    let squash = 1;
    if (react) {
      const age = (now - react.at) / 1000;
      if (age > 1.2) item.react = null;
      else if (react.k === 6) shake = Math.sin(age * 40) * 2.5 * (1 - age / 1.2);
      else if (react.k >= 0) {
        dy = -Math.max(0, Math.sin(Math.min(1, age / 0.35) * Math.PI)) * item.r * 0.5;
        squash = 1 + Math.sin(Math.min(1, age / 0.5) * Math.PI * 2) * 0.06;
      } else shake = Math.sin(age * 30) * 1.2 * (1 - age / 1.2);
    }
    ctx.save();
    ctx.translate(item.x + shake, item.y + dy);
    ctx.scale(1 / squash, squash);
    ctx.beginPath();
    ctx.ellipse(0, 1, item.r * 0.95, item.r * 0.2, 0, 0, TAU);
    ctx.fillStyle = "rgba(10, 6, 24, .25)";
    if (!dy) ctx.fill();
    Art.pumpkin(ctx, 0, -item.r * 0.68, item.r, 1, glow);
    ctx.restore();
  }

  // Lueur orange autour d'une citrouille allumée.
  function halo(ctx, item, strength, t) {
    const flicker = 0.88 + Math.sin(t * 13 + item.seed) * 0.06 + Math.sin(t * 7.3 + item.seed * 2) * 0.06;
    const radius = item.r * 4.2;
    const cy = item.y - item.r * 0.7;
    const g = ctx.createRadialGradient(item.x, cy, item.r * 0.3, item.x, cy, radius);
    g.addColorStop(0, `rgba(255, 150, 40, ${0.42 * strength * flicker})`);
    g.addColorStop(1, "rgba(255, 120, 20, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(item.x - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
    return flicker;
  }

  // ---------- Branchements (app.js) ----------

  // Derrière les joueurs : toiles, chauves-souris pendues, citrouilles. Et ↓ devant l'une d'elles.
  function back(ctx, t, now, id, map, crowd) {
    if (!on() || !map) return;
    const list = pumpkins(map, id);
    for (const [x, y, size, sx, sy] of WEBS[id] || []) web(ctx, x, y, size, sx, sy, t, x * 0.01);
    for (const [x, y] of ROOSTS[id] || []) roostingBat(ctx, x, y, t, x * 0.01);
    const indoor = Boolean(map.indoor);
    for (const item of list) {
      const flicker = indoor ? halo(ctx, item, 0.55, t) : 1;
      drawPumpkin(ctx, item, now, indoor ? 0.8 * flicker : 0);
    }
    const me = crowd.find((person) => person.isMe);
    if (!me) return;
    const down = Boolean(me.body.k & KEY.down);
    const pressed = down && !downHeld;
    downHeld = down;
    const pumpkin = facing(me);
    if (pumpkin && pressed) trick(me, pumpkin, now);
  }

  // Le soir dehors, après le voile : les visages s'allument, les chauves-souris sortent, la brume monte.
  function light(ctx, t, now, map, sky) {
    if (!on() || !map || map.indoor) return;
    const night = clamp((0.85 - sky.light) / 0.5, 0, 1);
    if (night <= 0) return;
    for (const item of placed.list) {
      const flicker = halo(ctx, item, night, t);
      const lift = item.react && item.react.k >= 0 ? -Math.max(0, Math.sin(Math.min(1, (now - item.react.at) / 350) * Math.PI)) * item.r * 0.5 : 0;
      Art.pumpkin(ctx, item.x, item.y + lift - item.r * 0.68, item.r, 2, night * flicker);
    }
    // Brume au ras du sol.
    ctx.save();
    ctx.globalAlpha = 0.2 * night;
    for (let i = 0; i < 6; i += 1) {
      const dir = i % 2 ? 1 : -1;
      const x = ((((t * 11 * dir + i * 290) % 1700) + 1700) % 1700) - 210;
      const y = 650 + (i % 3) * 26;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.17);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 280);
      g.addColorStop(0, "rgba(214, 206, 240, 1)");
      g.addColorStop(1, "rgba(214, 206, 240, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(-280, -280, 560, 560);
      ctx.restore();
    }
    ctx.restore();
    // Chauves-souris qui traversent le ciel.
    ctx.save();
    ctx.globalAlpha = night;
    for (let i = 0; i < 5; i += 1) {
      const speed = 38 + i * 9;
      const dir = i % 2 ? -1 : 1;
      const span = W + 260;
      const run = ((t * speed + i * 377) % span + span) % span;
      const x = dir > 0 ? run - 130 : W + 130 - run;
      const y = 70 + i * 34 + Math.sin(t * 0.8 + i * 2) * 26 + Math.sin(t * 2.3 + i) * 7;
      bat(ctx, x, y, 16 + (i % 3) * 3, Math.sin(t * (13 + i) + i), "rgba(170, 140, 255, .45)");
    }
    ctx.restore();
  }

  // Le joueur, avec son sort s'il en a un.
  let spare = null;
  function layer(ctx, x, y) {
    const surface = ctx.canvas;
    if (!spare) spare = document.createElement("canvas").getContext("2d");
    if (spare.canvas.width !== surface.width || spare.canvas.height !== surface.height) {
      spare.canvas.width = surface.width;
      spare.canvas.height = surface.height;
    }
    const m = ctx.getTransform();
    const box = {
      x: clamp(Math.floor((x - 90) * m.a + m.e), 0, surface.width),
      y: clamp(Math.floor((y - 170) * m.d + m.f), 0, surface.height),
    };
    box.w = clamp(Math.ceil(180 * m.a), 0, surface.width - box.x);
    box.h = clamp(Math.ceil(200 * m.d), 0, surface.height - box.y);
    spare.setTransform(1, 0, 0, 1, 0, 0);
    spare.globalCompositeOperation = "source-over";
    spare.globalAlpha = 1;
    spare.clearRect(box.x, box.y, box.w, box.h);
    spare.setTransform(m);
    return { layer: spare, box };
  }
  // Une couleur passée sur ce qui est dessiné, pas à côté.
  function tint({ layer: work, box }, color) {
    work.setTransform(1, 0, 0, 1, 0, 0);
    work.globalCompositeOperation = "source-atop";
    work.fillStyle = color;
    work.fillRect(box.x, box.y, box.w, box.h);
    work.globalCompositeOperation = "source-over";
  }
  function stamp(ctx, { layer: from, box }, alpha = 1) {
    if (!box.w || !box.h) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(from.canvas, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    ctx.restore();
  }
  // Un double du joueur, avec un autre perso (le fantôme) : le reste vient de l'original.
  const ghostOf = (person) => {
    const copy = Object.create(person);
    copy.look = { ...(person.look || {}), p: FANTOME };
    return copy;
  };
  const shrink = (spell, now) => 1 - 0.42 * Math.min(ease((now - spell.at) / 300), ease((spell.until - now) / 300));
  const hover = (spell, now) => (10 + Math.sin(now / 380) * 5) * Math.min(ease((now - spell.at) / 400), ease((spell.until - now) / 400));

  function person(ctx, who, x, y, now) {
    const spell = active(who, now);
    if (spell?.k >= GIFT && Noel()?.on()) return Noel().person(ctx, who, x, y, now, spell);
    if (!on() || !spell || spell.k >= GIFT || spell.k === CANDY || spell.k === 6) return Art.drawCharacter(ctx, who, x, y, now);
    switch (spell.k) {
      case GHOST: {
        const work = layer(ctx, x, y);
        Art.drawCharacter(work.layer, ghostOf(who), x, y - hover(spell, now), now);
        tint(work, "rgba(225, 235, 255, .4)");
        stamp(ctx, work, 0.72);
        return;
      }
      case GREEN: {
        const work = layer(ctx, x, y);
        Art.drawCharacter(work.layer, who, x, y, now);
        tint(work, "rgba(70, 215, 50, .62)");
        stamp(ctx, work);
        return;
      }
      case TINY: {
        const scale = shrink(spell, now);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        Art.drawCharacter(ctx, who, 0, 0, now);
        ctx.restore();
        return;
      }
      case HEAD: {
        Art.drawCharacter(ctx, who, x, y, now);
        // La tête sans chapeau (le chapeau reste posé dessus) : la citrouille couvre le visage.
        const bare = Object.create(who);
        bare.look = { ...(who.look || {}), h: 0 };
        bare.anim = {};
        const top = Art.topOf(bare);
        const r = 16;
        const pop = ease((now - spell.at) / 250) * Math.min(1, ease((spell.until - now) / 250));
        if (pop > 0.01) Art.pumpkin(ctx, x + (who.anim.turn || 0) * 2, y - top + r * 0.95, r * pop, 1, 0.35);
        return;
      }
      default:
        Art.drawCharacter(ctx, who, x, y, now);
    }
  }

  // Où poser le pseudo et les bulles : plus bas quand on a rétréci, plus haut quand on flotte.
  function labelY(who, y, now) {
    const spell = active(who, now);
    if (spell?.k >= GIFT) return Noel()?.on() ? Noel().labelY(who, y, now, spell) : y;
    if (!on() || !spell) return y;
    if (spell.k === TINY) return y + Art.topOf(who) * (1 - shrink(spell, now));
    if (spell.k === GHOST) return y - hover(spell, now) - Art.topOf(ghostOf(who)) + Art.topOf(who);
    return y;
  }

  // Par-dessus le joueur : bonbon qui monte, chauves-souris qui tournent, araignée au bout de son fil.
  function over(ctx, who, x, y, now) {
    Noel()?.over(ctx, who, x, y, now, active(who, now));
    if (!on()) return;
    if (who.spellSay && !words(ctx, who.spellSay.text, x, labelY(who, y, now) - Art.topOf(who) - 56, (now - who.spellSay.at) / 1000, "spell")) who.spellSay = null;
    const spell = active(who, now);
    if (!spell) return;
    const t = now / 1000;
    const age = (now - spell.at) / 1000;
    const top = labelY(who, y, now) - Art.topOf(who);
    if (spell.k === CANDY) {
      // Le bonbon saute de la citrouille à la bouche, et croc.
      const k = clamp(age / 0.7, 0, 1);
      if (k >= 1) return;
      const from = spell.from || { x, y: top - 40 };
      const mouth = { x, y: labelY(who, y, now) - Art.topOf(who) * 0.45 };
      const cx = from.x + (mouth.x - from.x) * k;
      const cy = from.y + (mouth.y - from.y) * k - Math.sin(k * Math.PI) * 46;
      candy(ctx, cx, cy, 10 * (1 - k * 0.5), t * 9);
    } else if (spell.k === BATS) {
      const fade = Math.min(1, age * 3, (spell.until - now) / 400);
      ctx.save();
      ctx.globalAlpha = clamp(fade, 0, 1);
      for (let i = 0; i < 3; i += 1) {
        const a = t * 3.2 + (i * TAU) / 3;
        bat(ctx, x + Math.cos(a) * 34, top + 8 + Math.sin(a) * 11 - 6, 11 + Math.sin(a) * 2, Math.sin(t * 18 + i));
      }
      ctx.restore();
    } else if (spell.k === SPIDER) {
      // Elle descend sur son fil et reste pendue à côté de la tête.
      const fall = Math.min(ease(age / 0.8), ease((spell.until - now) / 800));
      const sx = x + 24;
      const sy = top - 110 + fall * 112 + Math.sin(t * 2.4) * 3;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx, top - 130);
      ctx.lineTo(sx, sy);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(236, 232, 248, .8)";
      ctx.stroke();
      ctx.restore();
      spider(ctx, sx, sy + 5, 1.1, t);
    }
  }

  // Tout en haut : les petits mots des citrouilles, et la flèche ↓ quand j'en ai une devant moi.
  function top(ctx, now, me) {
    if (!on()) return;
    for (const item of placed.list) {
      if (item.say && !words(ctx, item.say.text, item.x, item.y - item.r * 2 - 70, (now - item.say.at) / 1000, item.say.tone)) item.say = null;
    }
    if (me && facing(me) && !me.spell) chip(ctx, me.body.x, me.body.y - 92 + Math.sin(now / 160) * 4);
  }

  // Un mot dans le tchat en arrivant, une fois par page.
  function welcome() {
    if (!on() || greeted) return;
    greeted = true;
    window.WorldChat?.system(["C'est Halloween dans le Kafmonde. Devant une citrouille, ↓ : bonbon ou un sort ?"], { icon: "🎃" });
  }

  function build(given) {
    options = given || {};
    helps();
    setInterval(helps, 60000);   // en « automatique », la saison change toute seule le 1er décembre
  }

  // Les outils de dessin que noel.js reprend : petit mot, flèche ↓, calque pour teinter un joueur.
  const tools = { words, chip, layer, tint, stamp };

  window.WorldFete = { build, on, season, choose, back, light, person, labelY, over, top, cast, carry, wear, welcome, tools };
})();
