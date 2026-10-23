/* Monde 2D — les grenouilles (façon Pepe). Des petits habitants qui vivent leur vie dans les cartes :
   elles se baladent par petits bonds (hop hop hop), font des grands sauts (parfois un salto), chassent
   les mouches à coups de langue, gonflent la gorge pour croasser, dansent quand Immigré FM passe,
   font coucou aux nouveaux, répondent au tchat, viennent voir les gens qui traînent, rigolent quand
   quelqu'un tombe à l'eau, lèvent le pouce sur un beau rebond, paniquent si on leur fonce dessus,
   et s'endorment quand il n'y a personne.
   Chaque carte en crée avec WorldFrogs.create({ spots, ground, range, ... }) et appelle update puis draw. */
(() => {
  "use strict";

  const Ink = window.Ink;
  const Art = window.WorldArt;
  const { INK, paint } = Ink;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (min, max) => min + Math.random() * (max - min);
  const sfx = (name, x, y) => window.WorldSound?.play(name, { x, y });

  // Taille des grenouilles par rapport à leur dessin : bien plus petites que les joueurs.
  const SIZE = 0.5;

  const SKIN = "#6fb24a";
  const SKIN_DARK = "#4a8a32";
  const LIPS = "#b9583e";

  const LINES = {
    laugh: ["KEKW", "héhéhé", "pepeLaugh", "AHAHA dans l'eau"],
    thumb: ["feels good man", "propre", "PogU", "joli"],
    monka: ["monkaS", "oh là", "doucement"],
    wake: ["hm ?", "j'dormais pas", "quoi"],
    idle: ["feels good man", "ça dit quoi", "keur keur", "t'as vu le prix du kebab", "ouin ouin"],
    hello: ["yo", "wesh", "salut toi", "bienvenue", "tiens, un nouveau"],
    chat: ["ah ouais ?", "grave", "keur keur", "hmm…", "jsuis pas d'accord", "ouin ouin", "trop vrai", "c'est clair"],
    eat: ["miam", "protéines", "crunchy"],
    dance: ["ça tape", "Immigré FM 🔥", "monte le son", "PepeJAM"],
    follow: ["tu fais quoi ?", "je te suis", "t'attends quelqu'un ?"],
    // Pendant Halloween (fete.js), en plus des autres.
    halloween: ["bouh", "bonbon ou un sort ?", "la citrouille m'a ensorcelée", "j'ai vu un fantôme", "joyeux Halloween", "t'as eu un bonbon ?"],
    // Pendant Noël (noel.js), en plus des autres.
    noel: ["il fait trop froid pour une grenouille", "j'ai demandé un kebab au Père Noël", "t'as ouvert ton cadeau ?", "joyeux Kafnoël", "je vais hiberner moi", "keur keur sous le sapin"],
  };
  const spooky = () => Boolean(window.WorldFete?.on());
  const wintry = () => Boolean(window.WorldNoel?.on());
  // Un mot qui fait réagir dans le tchat.
  const TRIGGERS = [
    [/kebab/i, ["kebab ?!", "sauce blanche", "j'ai faim"]],
    [/pepe|grenouille|frog/i, ["c'est moi ?", "présent", "on parle de moi"]],
    [/kafpoint|qvgdk|skyjames/i, ["Mr SkyJames 🙏", "j'ai 3 Kafpoints"]],
    [/\b(salut|slt|yo|wesh|bonjour|cc)\b/i, ["yo", "wesh", "salut"]],
  ];

  function create({ spots, ground = null, range = null, shirt = "#3b6fd8", hat = "", lines = [], face = -1, music = false }) {
    const xs = spots.map(([x]) => x);
    const [minX, maxX] = range || [Math.min(...xs), Math.max(...xs)];
    // Le sol où l'on se balade : la fonction de la carte, sinon une ligne entre les coins du même niveau.
    const floor = [...spots].sort((a, b) => a[0] - b[0]);
    const groundAt = ground || ((x) => {
      if (x <= floor[0][0]) return floor[0][1];
      for (let i = 1; i < floor.length; i += 1) {
        if (x <= floor[i][0]) return lerp(floor[i - 1][1], floor[i][1], (x - floor[i - 1][0]) / Math.max(1, floor[i][0] - floor[i - 1][0]));
      }
      return floor[floor.length - 1][1];
    });
    // Un coin perché (champignon…) : on y monte d'un grand bond, on en redescend pareil.
    const perched = (x, y) => Math.abs(y - groundAt(x)) > 8;

    const frog = {
      x: spots[0][0], y: spots[0][1], face, spot: 0,
      mode: "idle", since: 0, until: 0,
      hop: null, path: [], rest: 0,
      act: null, nextAct: 2 + Math.random() * 3,
      blinkAt: 2, gx: 0, gy: 0, lonely: 0,
      say: null, sayUntil: 0, nextTalk: 8 + Math.random() * 8,
      reply: null, hiAt: -99, fly: null, noiseAt: -99,
    };
    const seen = new WeakMap();
    // Aucun bruit quand elle parle (on croirait qu'un joueur vient d'écrire) : rien pendant sa bulle ni
    // quand elle s'apprête à répondre, et un mot qui suivrait de près un de ses bruits n'est pas dit.
    const speaking = (t) => t < frog.sayUntil + 1.5 || Boolean(frog.reply);
    const noise = (t, name, x = frog.x, y = frog.y) => {
      if (speaking(t)) return;
      frog.noiseAt = t;
      sfx(name, x, y);
    };
    const talk = (t, list) => {
      if (t - frog.noiseAt < 2) return false;
      frog.say = pick(list);
      frog.sayUntil = t + 2.4;
      return true;
    };
    const react = (t, mode, duration) => {
      frog.mode = mode;
      frog.since = t;
      frog.until = t + duration;
      frog.act = null;
      frog.fly = null;
      // Pas de son quand elle parle : on croirait qu'un joueur vient d'écrire.
      talk(t, LINES[mode]);
    };
    const moving = () => Boolean(frog.hop || frog.path.length);

    // ---------- Déplacements ----------

    function startHop(t, step) {
      frog.hop = { from: [frog.x, frog.y], to: [step.x, step.y], at: t, dur: step.dur, h: step.h, flip: step.flip || 0 };
      if (Math.abs(step.x - frog.x) > 1) frog.face = Math.sign(step.x - frog.x);
    }
    // Petits bonds rapprochés jusqu'à x, en suivant le sol.
    function walkTo(x) {
      x = clamp(x, minX, maxX);
      const path = [];
      let from = frog.x;
      if (perched(frog.x, frog.y)) {
        // On descend d'abord du perchoir.
        from = clamp(frog.x + Math.sign(x - frog.x || 1) * 34, minX, maxX);
        path.push({ x: from, y: groundAt(from), h: 30, dur: 0.5 });
      }
      const count = Math.max(1, Math.round(Math.abs(x - from) / between(38, 56)));
      for (let i = 1; i <= count; i += 1) {
        const hx = lerp(from, x, i / count);
        path.push({ x: hx, y: groundAt(hx), h: between(13, 22), dur: between(0.28, 0.36), pause: between(0.04, 0.16) });
      }
      frog.path = path;
    }
    // Un grand bond (vers un coin, un perchoir) ; de temps en temps un salto.
    function leapTo(x, y) {
      frog.path = [{ x, y, h: 52 + Math.abs(y - frog.y) * 0.6 + Math.random() * 18, dur: 0.62 + Math.min(0.25, Math.abs(x - frog.x) / 600), flip: Math.random() < 0.3 ? 1 : 0 }];
    }
    function goSpot(index) {
      if (index === frog.spot && spots.length > 1) index = (index + 1) % spots.length;
      const [x, y] = spots[index];
      frog.spot = index;
      if (perched(x, y) || perched(frog.x, frog.y) || Math.random() < 0.25) leapTo(x, y);
      else walkTo(x);
    }

    function stepHop(t) {
      if (frog.hop) {
        const p = clamp((t - frog.hop.at) / frog.hop.dur, 0, 1);
        const [x0, y0] = frog.hop.from;
        const [x1, y1] = frog.hop.to;
        frog.x = lerp(x0, x1, p);
        frog.y = lerp(y0, y1, p) - Math.sin(p * Math.PI) * frog.hop.h;
        if (p >= 1) {
          const big = frog.hop.h > 40;
          frog.hop = null;
          frog.landed = t;
          frog.landBig = big;
          frog.rest = t + (frog.path[0]?.pause ?? 0);
          if (big || (!frog.path.length && Math.random() < 0.3)) noise(t, big ? "thunk" : "croak");
        }
      }
      if (!frog.hop && frog.path.length && t >= frog.rest) startHop(t, frog.path.shift());
    }

    // ---------- Petites occupations ----------

    function begin(t, type, duration, extra = {}) {
      frog.act = { type, at: t, until: t + duration, ...extra };
    }
    function brain(t, crowd, nearest, best) {
      // Quelqu'un traîne sans bouger pas loin : on va voir.
      const idler = crowd.find((p) => Math.abs(p.body.vx) < 5 && p.body.ground && Math.abs(p.body.x - frog.x) < 300 && Math.abs(p.body.x - frog.x) > 110 && Math.abs(p.body.y - frog.y) < 60);
      const radio = music && window.WorldSound?.radioTitle;
      // Tirage pondéré : surtout se balader, le reste pour varier.
      const choices = [
        ["stroll", 34], ["fly", 13], ["croak", 10], ["look", 8], ["spot", spots.length > 1 ? 12 : 0],
        ["yawn", frog.lonely > 6 ? 5 : 0], ["dance", radio ? 45 : 0], ["follow", idler ? 30 : 0],
      ];
      let roll = Math.random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
      const choice = choices.find(([, weight]) => (roll -= weight) < 0)?.[0] || "stroll";
      if (choice === "dance") {
        begin(t, "dance", between(5, 8));
        if (Math.random() < 0.5) talk(t, LINES.dance);
      } else if (choice === "follow") {
        const side = Math.sign(frog.x - idler.body.x) || 1;
        walkTo(idler.body.x + side * between(60, 80));
        frog.followAt = t;
        frog.followed = idler;
      } else if (choice === "fly") {
        // Si elle va dire « miam » après, toute la chasse se fait sans bruit (ni mouche ni langue).
        begin(t, "fly", 3.2, { strike: 2.3, buzz: false, line: Math.random() < 0.6 });
      } else if (choice === "croak") {
        begin(t, "croak", 1.5);
        noise(t, "croak");
      } else if (choice === "look") {
        begin(t, "look", 2.1, { face0: frog.face });
      } else if (choice === "yawn") {
        begin(t, "yawn", 1.4);
      } else if (choice === "spot") {
        goSpot(Math.floor(Math.random() * spots.length));
      } else {
        const dir = Math.random() < 0.5 ? -1 : 1;
        const x = clamp(frog.x + dir * between(60, 220), minX, maxX);
        if (Math.abs(x - frog.x) < 30) walkTo(clamp(frog.x - dir * between(60, 200), minX, maxX));
        else walkTo(x);
      }
      frog.nextAct = t + between(1.2, 3.4);
    }

    // Une mouche qui vole en huit devant la grenouille, puis se fait gober.
    function flyAt(t) {
      const a = frog.act;
      const k = t - a.at;
      return [frog.x + frog.face * (30 + Math.sin(k * 5.3) * 16) * SIZE + Math.sin(k * 11) * 3, frog.y + (-74 + Math.sin(k * 10.6) * 9 - Math.cos(k * 3) * 6) * SIZE];
    }

    // ---------- Mise à jour ----------

    function update(dt, t, crowd) {
      stepHop(t);

      // Le plus proche, et ce que chacun vient de faire.
      let nearest = null;
      let best = Infinity;
      for (const person of crowd) {
        const b = person.body;
        const d = Math.hypot(b.x - frog.x, b.y - frog.y);
        if (d < best) { best = d; nearest = b; }
        const lastBubble = person.bubbles?.[person.bubbles.length - 1];
        const last = seen.get(b);
        if (!last) {
          // Un nouveau dans le coin : coucou.
          if (d < 340 && frog.mode === "idle" && t - frog.hiAt > 8) {
            frog.hiAt = t;
            frog.face = Math.sign(b.x - frog.x) || frog.face;
            if (!moving()) begin(t, "wave", 1.7);
            talk(t, LINES.hello);
          }
        } else if (frog.mode !== "sleep" && !frog.hop) {
          if (b.splashed !== last.splashed && d < 560) react(t, "laugh", 2.4);
          else if ((b.bounced !== last.bounced || b.launched - last.launched > 0.3) && d < 420 && frog.mode === "idle") react(t, "thumb", 1.8);
          else if (lastBubble && lastBubble.at !== last.bubble && d < 300) {
            // On répond parfois à ce qui se dit à côté.
            const trigger = TRIGGERS.find(([pattern]) => pattern.test(lastBubble.text));
            if (trigger || Math.random() < 0.3) frog.reply = { at: t + between(0.7, 1.3), lines: trigger ? trigger[1] : LINES.chat, x: b.x };
          }
        }
        seen.set(b, { splashed: b.splashed, bounced: b.bounced, launched: b.launched, bubble: lastBubble?.at });
      }
      if (frog.reply && t >= frog.reply.at) {
        if (frog.mode === "idle") {
          if (!moving()) frog.face = Math.sign(frog.reply.x - frog.x) || frog.face;
          talk(t, frog.reply.lines);
        }
        frog.reply = null;
      }

      // Regard : la mouche, sinon le plus proche s'il n'est pas trop loin, sinon dans le vague.
      let tx;
      let ty;
      if (frog.act?.type === "fly" && !frog.act.eaten) {
        const [fx, fy] = flyAt(t);
        tx = clamp((fx - frog.x) / 40, -1, 1);
        ty = clamp((fy - (frog.y - 56 * SIZE)) / (20 * SIZE), -1, 1);
      } else if (frog.act?.type === "look") {
        tx = Math.sin((t - frog.act.at) * 3);
        ty = -0.2;
      } else if (nearest && best < 380) {
        tx = clamp((nearest.x - frog.x) / 120, -1, 1);
        ty = clamp((nearest.y - 30 - (frog.y - 50 * SIZE)) / 160, -1, 1);
      } else {
        tx = Math.sin(t * 0.4) * 0.5;
        ty = 0.2;
      }
      frog.gx += (tx - frog.gx) * Math.min(1, dt * 8);
      frog.gy += (ty - frog.gy) * Math.min(1, dt * 8);
      if (nearest && best < 380 && !moving() && !frog.act && frog.mode !== "sleep" && Math.abs(nearest.x - frog.x) > 12) frog.face = Math.sign(nearest.x - frog.x);

      // Quelqu'un fonce dessus : panique, puis on file loin en sautant.
      if (nearest && best < 64 && Math.abs(nearest.vx) > 160 && !frog.hop && frog.mode !== "monka") {
        react(t, "monka", 0.6);
        frog.path = [];
        frog.fleeFrom = nearest.x;
      }
      if (frog.mode === "monka" && t > frog.until && frog.fleeFrom !== undefined) {
        const dir = Math.sign(frog.x - frog.fleeFrom) || 1;
        let x = frog.x + dir * between(140, 220);
        if (x < minX || x > maxX) x = frog.x - dir * between(140, 220);
        x = clamp(x, minX, maxX);
        frog.path = [{ x, y: groundAt(x), h: 46, dur: 0.55 }];
        frog.fleeFrom = undefined;
      }

      // Personne autour pendant longtemps : dodo. Quelqu'un arrive : réveil.
      frog.lonely = nearest && best < 450 ? 0 : frog.lonely + dt;
      if (frog.mode === "idle" && frog.lonely > 25 && !moving()) { frog.mode = "sleep"; frog.since = t; frog.act = null; frog.fly = null; }
      if (frog.mode === "sleep" && nearest && best < 220) {
        frog.mode = "idle";
        talk(t, LINES.wake);
        frog.nextAct = t + 1.2;
      }
      if ((frog.mode === "laugh" || frog.mode === "thumb" || frog.mode === "monka") && t > frog.until && frog.fleeFrom === undefined) frog.mode = "idle";

      // L'occupation en cours.
      const act = frog.act;
      if (act) {
        if (act.type === "fly") {
          if (!act.buzz) { act.buzz = true; if (!act.line) noise(t, "fly", frog.x, frog.y - 70); }
          if (!act.eaten && t - act.at >= act.strike) {
            act.eaten = true;
            act.tongueAt = t;
            act.target = flyAt(t);
            if (!act.line) noise(t, "slurp");
          }
          if (act.eaten && !act.said && t - act.tongueAt > 0.35) { act.said = true; if (act.line) talk(t, LINES.eat); }
        } else if (act.type === "croak" && !act.second && t - act.at > 0.72) {
          act.second = true;
          noise(t, "croak");
        } else if (act.type === "look") {
          const k = t - act.at;
          frog.face = k > 0.7 && k < 1.4 ? -act.face0 : act.face0;
        } else if (act.type === "wave" && moving()) {
          frog.act = null;
        }
        if (frog.act && t > frog.act.until) frog.act = null;
      }
      if (frog.followed && !moving() && frog.followAt) {
        if (frog.mode === "idle" && Math.random() < 0.6) talk(t, LINES.follow);
        frog.face = Math.sign(frog.followed.x - frog.x) || frog.face;
        frog.followAt = 0;
        frog.followed = null;
      }

      // Vie tranquille : une occupation, un pas, un mot quand quelqu'un est là.
      if (frog.mode === "idle" && !moving() && !frog.act && t >= frog.nextAct) brain(t, crowd, nearest, best);
      if (frog.mode === "idle") {
        frog.nextTalk -= dt;
        if (frog.nextTalk <= 0) {
          // Retenue par un de ses bruits : elle le redira dans un instant.
          const held = Boolean(nearest && best < 260) && !talk(t, [...LINES.idle, ...lines, ...(spooky() ? LINES.halloween : []), ...(wintry() ? LINES.noel : [])]);
          frog.nextTalk = held ? 2.5 : 10 + Math.random() * 12;
        }
      }
      if (t > frog.blinkAt) { frog.blinkUntil = t + 0.13; frog.blinkAt = t + 2 + Math.random() * 4; }
    }

    // ---------- Dessin ----------

    function draw(ctx, t) {
      const { x, y } = frog;
      const act = frog.act;
      const sinceLand = t - (frog.landed || -9);
      const landing = frog.landBig ? 0.26 : 0.18;
      let squash = 0;
      if (frog.hop) {
        const p = (t - frog.hop.at) / frog.hop.dur;
        squash = p < 0.12 ? 0.14 * (1 - p / 0.12) : -0.1 * Math.sin(p * Math.PI);
      } else if (sinceLand < landing) squash = Math.sin((sinceLand / landing) * Math.PI) * (frog.landBig ? 0.24 : 0.15);
      else if (frog.path.length) squash = 0.08;
      const laugh = frog.mode === "laugh";
      const dance = act?.type === "dance" ? Math.min(1, (t - act.at) * 3, (act.until - t) * 3) : 0;
      const beat = t * TAU * 2;
      const shake = laugh ? Math.sin(t * 40) * 1.2 : frog.mode === "monka" ? Math.sin(t * 70) * 0.8 : 0;
      const breathe = frog.mode === "sleep" ? Math.sin(t * 1.6) * 0.03 : Math.sin(t * 2.4) * 0.015;
      ctx.save();
      // Sur la terre (herbe), les pieds s'enfoncent un peu, comme les joueurs.
      ctx.translate(x + shake + Math.sin(beat / 2) * 3 * dance, y + (ground ? 2.5 : 0));
      ctx.scale(SIZE, SIZE);
      if (!frog.hop) {
        ctx.beginPath();
        ctx.ellipse(0, 1, 18, 4, 0, 0, TAU);
        ctx.fillStyle = "rgba(10, 6, 24, .25)";
        ctx.fill();
      }
      ctx.scale(frog.face > 0 ? -1 : 1, 1);
      if (dance) ctx.rotate(Math.sin(beat / 2) * 0.12 * dance);
      if (frog.hop?.flip) {
        const p = clamp((t - frog.hop.at) / frog.hop.dur, 0, 1);
        ctx.translate(0, -32);
        ctx.rotate(-TAU * p * p * (3 - 2 * p));
        ctx.translate(0, 32);
      }
      ctx.scale(1 + squash * 0.6, 1 - squash + breathe - Math.abs(Math.sin(beat)) * 0.06 * dance);
      body(ctx, t, dance);
      ctx.translate(0, (laugh ? -Math.abs(Math.sin(t * 16)) * 2 : 0) - Math.abs(Math.sin(beat)) * 3 * dance);
      head(ctx, t);
      arms(ctx, t, dance);
      ctx.restore();
      if (act?.type === "fly" && !act.eaten) drawFly(ctx, t, ...flyAt(t));
      bubble(ctx, t);
      if (frog.mode === "sleep") zzz(ctx, t);
    }

    // Les bras levés de l'instant (pouce, coucou, danse, étirement) ; les autres restent le long du corps.
    function raised() {
      const type = frog.act?.type;
      if (frog.mode === "thumb") return { back: "thumb" };
      if (type === "wave") return { back: "wave" };
      if (type === "dance") return { back: "dance", front: "dance" };
      if (type === "yawn") return { back: "stretch", front: "stretch" };
      return {};
    }

    // Pieds palmés, t-shirt, bras le long du corps.
    function body(ctx, t, dance) {
      for (const side of [-1, 1]) {
        const tap = dance && (Math.sin(t * TAU * 2) > 0) === (side > 0) ? -3 * dance : 0;
        ctx.beginPath();
        ctx.ellipse(side * 9, -2 + tap, 8, 3.6, side * 0.15, 0, TAU);
        ctx.fillStyle = SKIN;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      paint(ctx, Ink.soften([[-15, -3], [15, -3], [17, -16], [12, -30], [-12, -30], [-17, -16]], 2), {
        fill: shirt, dark: "rgba(0, 0, 40, .35)", light: "rgba(255, 255, 255, .3)", shadow: [4, 3], shine: [3, 2], line: 2.4,
      });
      const up = raised();
      if (!up.front) paint(ctx, Ink.soften([[-13, -26], [-19, -16], [-17, -11], [-12, -18]], 1), { fill: SKIN, dark: "rgba(0, 40, 0, .3)", shadow: [2, 2], line: 2 });
      if (!up.back) paint(ctx, Ink.soften([[13, -26], [19, -16], [17, -11], [12, -18]], 1), { fill: SKIN, dark: "rgba(0, 40, 0, .3)", shadow: [2, 2], line: 2 });
    }

    function arms(ctx, t, dance) {
      const up = raised();
      for (const [key, side] of [["back", 1], ["front", -1]]) {
        const kind = up[key];
        if (!kind) continue;
        const start = frog.mode === "thumb" ? frog.since : frog.act?.at ?? t;
        let lift = Math.min(1, (t - start) * 6);
        let swing = 0;
        if (kind === "wave") swing = Math.sin((t - start) * 14) * 0.45;
        if (kind === "dance") lift = 0.55 + 0.45 * Math.abs(Math.sin(t * TAU * 2 + (side > 0 ? 0 : Math.PI / 2))) * dance;
        if (kind === "stretch") lift = Math.min(1, (t - start) * 3);
        arm(ctx, side, lift, swing, kind === "thumb");
      }
    }

    // Bras levé sur le côté ; au bout, un poing pouce en l'air ou une main ouverte.
    function arm(ctx, side, lift, swing, thumb) {
      const sx = side * 12;
      const sy = -27;
      const angle = -Math.PI / 2 + side * (1.25 - lift * 0.75) + swing;
      const reach = 24;
      const hx = sx + Math.cos(angle) * reach;
      const hy = sy + Math.sin(angle) * reach;
      const nx = -Math.sin(angle) * 3.4;
      const ny = Math.cos(angle) * 3.4;
      paint(ctx, [[sx - nx, sy - ny], [hx - nx, hy - ny], [hx + nx, hy + ny], [sx + nx, sy + ny]], { fill: SKIN, dark: "rgba(0, 40, 0, .3)", shadow: [2, 2], line: 2 });
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.fillStyle = SKIN;
      if (thumb) {
        ctx.beginPath();
        ctx.ellipse(hx + 1, hy - 8, 2.8, 5.2, 0.1, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else {
        // Trois doigts en ventouse.
        for (let i = -1; i <= 1; i += 1) {
          const a = angle + i * 0.5;
          ctx.beginPath();
          ctx.arc(hx + Math.cos(a) * 6, hy + Math.sin(a) * 6, 2.4, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(hx, hy, thumb ? 5.6 : 5, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    // La tête : large, les gros yeux en haut à moitié fermés, les lèvres.
    function head(ctx, t) {
      const mode = frog.mode;
      const act = frog.act;
      const blink = t < (frog.blinkUntil || 0);
      // La gorge qui gonfle quand il croasse.
      if (act?.type === "croak") {
        const k = ((t - act.at) % 0.72) / 0.72;
        const puff = Math.sin(Math.min(1, k * 1.4) * Math.PI);
        if (puff > 0.02) {
          ctx.beginPath();
          ctx.ellipse(-6, -27 + puff * 2, 7 + puff * 9, 4 + puff * 7, 0, 0, TAU);
          ctx.fillStyle = "#dbeea2";
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-9, -29 + puff * 2, 3 + puff * 3, 2 + puff * 2, -0.3, Math.PI, Math.PI * 1.7);
          ctx.strokeStyle = "rgba(255, 255, 255, .7)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      paint(ctx, Ink.soften([[-24, -38], [-20, -50], [-8, -55], [8, -55], [20, -50], [24, -38], [18, -28], [-18, -28]], 2), {
        fill: SKIN, dark: "rgba(20, 60, 10, .4)", light: "rgba(220, 255, 180, .45)", shadow: [5, 4], shine: [3, 3], line: 2.6,
      });
      // Les bosses des yeux.
      const closed = blink || act?.type === "yawn" || (act?.type === "dance" && Math.sin(t * 1.3) > 0.4);
      for (const side of [-1, 1]) {
        const ex = side * 10;
        const ey = -56;
        ctx.beginPath();
        ctx.arc(ex, ey, 11, Math.PI * 0.95, Math.PI * 2.05);
        ctx.fillStyle = SKIN;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        eye(ctx, ex, ey, mode, closed, side, t);
      }
      if (spooky()) witch(ctx, t);
      else if (wintry()) bonnet(ctx, t);
      else if (hat) hatOn(ctx, t);
      mouth(ctx, mode, t);
      tongue(ctx, t);
      // monkaS : la goutte de sueur.
      if (mode === "monka") {
        ctx.beginPath();
        ctx.moveTo(22, -52);
        ctx.quadraticCurveTo(28, -42, 22, -40);
        ctx.quadraticCurveTo(16, -42, 22, -52);
        ctx.fillStyle = "#9fd8ff";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
    }

    function eye(ctx, ex, ey, mode, blink, side, t) {
      if (mode === "sleep" || blink || mode === "laugh") {
        ctx.beginPath();
        if (mode === "laugh") ctx.arc(ex, ey + 3, 6, Math.PI * 1.15, Math.PI * 1.85);
        else ctx.arc(ex, ey - 1, 7, Math.PI * 0.15, Math.PI * 0.85);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        if (mode === "laugh") {
          // Larmes de rire.
          ctx.beginPath();
          ctx.ellipse(ex + side * 7, ey + 6 + ((t * 3) % 1) * 6, 2, 3, 0, 0, TAU);
          ctx.fillStyle = "#9fd8ff";
          ctx.fill();
        }
        return;
      }
      // Grands yeux pour la panique et la chasse, paupière lourde le reste du temps.
      const wide = mode === "monka" || (frog.act?.type === "fly" && !frog.act.eaten);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, 9, 8, 0, 0, TAU);
      ctx.fillStyle = "#fffdf6";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.clip();
      const px = ex + frog.gx * 4 * (frog.face > 0 ? -1 : 1);
      const py = ey + 2 + frog.gy * 2.5;
      ctx.beginPath();
      ctx.arc(px, py, mode === "monka" ? 2.4 : 4.2, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px - 1.4, py - 1.6, mode === "monka" ? 0.8 : 1.4, 0, TAU);
      ctx.fillStyle = "#fff";
      ctx.fill();
      const lid = wide ? 0.15 : 0.48;
      ctx.fillStyle = SKIN_DARK;
      ctx.fillRect(ex - 10, ey - 9, 20, 18 * lid);
      ctx.beginPath();
      ctx.moveTo(ex - 10, ey - 9 + 18 * lid);
      ctx.quadraticCurveTo(ex, ey - 7 + 18 * lid, ex + 10, ey - 9 + 18 * lid);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Les lèvres de Pepe : un gros boudin rouge brique, sourire en coin ; ouvertes quand il rit, bâille ou mâche.
    function mouth(ctx, mode, t) {
      const act = frog.act;
      const yawn = act?.type === "yawn" ? Math.sin(clamp((t - act.at) / 1.4, 0, 1) * Math.PI) : 0;
      if (mode === "laugh" || yawn > 0.05) {
        const open = mode === "laugh" ? 5 + Math.abs(Math.sin(t * 16)) * 4 : yawn * 11;
        paint(ctx, Ink.soften([[-18, -36], [16, -37], [12, -36 + open], [-14, -35 + open]], 2), { fill: "#5a1a14", line: 2.2, heavy: false });
        ctx.beginPath();
        ctx.moveTo(-19, -37);
        ctx.quadraticCurveTo(0, -42, 17, -38);
        ctx.lineWidth = 5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = LIPS;
        ctx.stroke();
        return;
      }
      const sad = mode === "monka";
      const chew = act?.type === "fly" && act.eaten && t - act.tongueAt > 0.25 ? Math.sin(t * 22) * 1.6 : 0;
      const corner = sad ? 3 : -3;
      ctx.beginPath();
      ctx.moveTo(-19, -36 + corner);
      ctx.quadraticCurveTo(-4, (sad ? -40 : -31) + chew, 17, -37 + corner * 0.6);
      ctx.lineCap = "round";
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 4.4;
      ctx.strokeStyle = LIPS;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-17, -36 + corner);
      ctx.quadraticCurveTo(-4, (sad ? -39.5 : -31.5) + chew, 15, -37 + corner * 0.6);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(60, 10, 5, .6)";
      ctx.stroke();
    }

    // Le coup de langue : elle file jusqu'à la mouche et revient en 0,22 s.
    function tongue(ctx, t) {
      const act = frog.act;
      if (act?.type !== "fly" || !act.eaten) return;
      const k = (t - act.tongueAt) / 0.22;
      if (k > 1) return;
      const reach = Math.sin(k * Math.PI);
      // La cible en coordonnées de la grenouille (la tête est dessinée tournée vers la gauche).
      const [fx, fy] = act.target;
      const lx = (fx - frog.x) * (frog.face > 0 ? -1 : 1) / SIZE;
      const ly = (fy - frog.y) / SIZE;
      const ox = -14;
      const oy = -35;
      const tx = lerp(ox, lx, reach);
      const ty = lerp(oy, ly, reach);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tx, ty);
      ctx.lineCap = "round";
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = "#ff7d9c";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, ty, 4.2, 0, TAU);
      ctx.fillStyle = "#ff7d9c";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }

    function drawFly(ctx, t, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const flap = Math.sin(t * 90) > 0 ? 1 : 0.4;
      ctx.fillStyle = "rgba(220, 240, 255, .75)";
      ctx.strokeStyle = "rgba(20, 20, 40, .6)";
      ctx.lineWidth = 0.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 2.6, -3 * flap, 2.6, 4 * flap, side * 0.5, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4, 2.6, 0, 0, TAU);
      ctx.fillStyle = "#1d1a2e";
      ctx.fill();
      ctx.restore();
    }

    // Halloween : toutes en chapeau de sorcière (les lunettes noires restent).
    function witch(ctx, t) {
      if (hat === "shades") hatOn(ctx, t);
      ctx.save();
      ctx.translate(0, -56);
      ctx.scale(1.05, 1.05);
      Art.halloweenHat(ctx, 12, t + frog.x * 0.01);
      ctx.restore();
    }

    // Noël : toutes en bonnet (les lunettes noires restent aussi).
    function bonnet(ctx, t) {
      if (hat === "shades") hatOn(ctx, t);
      ctx.save();
      ctx.translate(0, -58);
      ctx.scale(1.1, 1.1);
      Art.noelHat(ctx, t + frog.x * 0.01);
      ctx.restore();
    }

    function hatOn(ctx, t) {
      if (hat === "shades") {
        for (const side of [-1, 1]) paint(ctx, [[side * 10 - 9, -60], [side * 10 + 9, -60], [side * 10 + 7, -52], [side * 10 - 7, -52]], { fill: "#1d1a2e", light: "rgba(160, 200, 255, .6)", shine: [3, 2], line: 2, heavy: false });
        ctx.beginPath();
        ctx.moveTo(-1, -58);
        ctx.lineTo(1, -58);
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      } else if (hat === "leaf") {
        ctx.save();
        ctx.translate(-2, -66);
        ctx.rotate(-0.3 + Math.sin(t * 2) * 0.05);
        paint(ctx, [[-14, 0], [-4, -8], [12, -6], [16, 0], [4, 4]], { fill: "#5fc23a", dark: "rgba(0, 60, 0, .4)", shadow: [2, 2], line: 2 });
        ctx.restore();
      } else if (hat === "headphones") {
        ctx.beginPath();
        ctx.arc(0, -52, 25, Math.PI * 1.08, Math.PI * 1.92);
        ctx.lineWidth = 5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#e8323c";
        ctx.stroke();
        for (const side of [-1, 1]) paint(ctx, [[side * 22 - 5, -50], [side * 22 + 5, -50], [side * 22 + 5, -38], [side * 22 - 5, -38]], { fill: "#e8323c", line: 2, heavy: false });
      } else if (hat === "cap") {
        paint(ctx, Ink.soften([[-18, -62], [-10, -72], [10, -72], [18, -62]], 1), { fill: "#ff6a3d", dark: "rgba(100, 20, 0, .4)", shadow: [2, 2], line: 2 });
        paint(ctx, [[-18, -62], [-32, -60], [-30, -57], [-16, -59]], { fill: "#ff6a3d", line: 2, heavy: false });
      }
    }

    function bubble(ctx, t) {
      if (!frog.say || t > frog.sayUntil) return;
      const left = frog.sayUntil - t;
      const age = 2.4 - left;
      ctx.save();
      ctx.globalAlpha = clamp(left * 3, 0, 1);
      ctx.font = `700 12px ${Art.FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const w = ctx.measureText(frog.say).width + 14;
      const bx = clamp(frog.x, w / 2 + 4, 1276 - w / 2);
      const by = frog.y - 74 * SIZE - 22 - Math.min(1, age * 6) * 4;
      Art.roundRect(ctx, bx - w / 2, by - 10, w, 20, 9);
      ctx.fillStyle = "rgba(255, 252, 246, .96)";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(20, 60, 10, .6)";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(frog.x - 5, by + 9);
      ctx.lineTo(frog.x, by + 15);
      ctx.lineTo(frog.x + 5, by + 9);
      ctx.fillStyle = "rgba(255, 252, 246, .96)";
      ctx.fill();
      ctx.fillStyle = "#1d3a12";
      ctx.fillText(frog.say, bx, by + 0.5);
      ctx.restore();
    }

    function zzz(ctx, t) {
      ctx.save();
      ctx.font = `700 13px ${Art.FONT}`;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const p = (t / 2.6 + i / 3) % 1;
        ctx.globalAlpha = Math.min(1, p * 4) * (1 - p);
        ctx.strokeStyle = INK;
        ctx.strokeText("z", frog.x + 16 * SIZE + p * 18, frog.y - 66 * SIZE - p * 30);
        ctx.fillStyle = "#d6f5c4";
        ctx.fillText("z", frog.x + 16 * SIZE + p * 18, frog.y - 66 * SIZE - p * 30);
      }
      ctx.restore();
    }

    return { update, draw, state: frog };
  }

  window.WorldFrogs = { create };
})();
