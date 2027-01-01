/* « La guerre des teams » : le film de fin d'année, keur keur contre ouin ouin.
   Données : /api/community?view=vote-war (functions/api/_vote-war.js). Tout ce qui s'affiche vient des vrais votes :
   la ligne de front entre les deux camps avance au fil des jours gagnés, et chaque bulletin qui vole est un vote.
   Le film a une seule horloge : maintenir le doigt la fige (images, sons et animations), toucher passe à la scène suivante.
   Ouverture : carte de l'accueil, ?guerre=1, ou window.ImmigreGuerre.open(). Le serveur décide qui y a droit. */
(() => {
  "use strict";

  const KEUR = "/assets/daily-vote/keur-sticker-480.webp";
  const OUIN = "/assets/daily-vote/ouin-ouin.jpg";
  const MUTE_KEY = "immigre-guerre-muet";
  const NAMES = { keur: "Keur keur", ouin: "Ouin ouin" };
  const PINK = "#c9117f";
  const YELLOW = "#ffe500";
  const INK = "#120a10";
  const params = new URLSearchParams(window.location.search);
  const quietMode = () => params.get("guerre-motion") !== "1" && (document.documentElement.classList.contains("app-reduced-motion")
    || Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const haptic = (kind) => window.ImmigreFx?.haptic?.(kind);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const many = (count, one, more) => `${count} ${count > 1 ? more : one}`;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  const other = (camp) => (camp === "keur" ? "ouin" : "keur");
  const dateOf = (day) => new Date(`${day}T12:00:00Z`);
  const dayLabel = (day) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dateOf(day));
  const monthLabel = (day) => new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(dateOf(day));
  const ICONS = {
    on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/></svg>',
    off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="m16.5 9.5 5 5m0-5-5 5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="m6 6 12 12M18 6 6 18"/></svg>',
  };

  const loadImage = (src) => new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

  // ---------- Son : tout est joué en direct, aucun fichier à télécharger ----------
  function createScore() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}
    let ctx = null;
    let master = null;
    let noise = null;
    let pattern = "";
    let step = 0;
    let nextStep = 0;
    const STEP = 60 / 126 / 4;
    const level = () => (muted ? 0 : .62);

    function start() {
      if (ctx || !Audio) return;
      ctx = new Audio();
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -16;
      glue.ratio.value = 5;
      master = ctx.createGain();
      master.gain.value = level();
      master.connect(glue).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
      ctx.resume?.();
    }
    const envelope = (at, peak, length, attack = .004) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + attack);
      gain.gain.exponentialRampToValueAtTime(.0001, at + length);
      gain.connect(master);
      return gain;
    };
    const tone = (type, at, from, to, length, peak, attack) => {
      const wave = ctx.createOscillator();
      wave.type = type;
      wave.frequency.setValueAtTime(from, at);
      if (to !== from) wave.frequency.exponentialRampToValueAtTime(to, at + length * .8);
      wave.connect(envelope(at, peak, length, attack));
      wave.start(at);
      wave.stop(at + length + .05);
      return wave;
    };
    const hiss = (at, length, peak, type, from, to = from, attack) => {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(from, at);
      if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + length);
      source.connect(filter).connect(envelope(at, peak, length, attack));
      source.start(at, Math.random());
      source.stop(at + length + .05);
    };
    // Cuivre : deux scies légèrement désaccordées derrière un filtre qui s'ouvre.
    const brass = (at, note, length, peak = .16, wah = false) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = wah ? 7 : 2;
      filter.frequency.setValueAtTime(wah ? 420 : 700, at);
      filter.frequency.linearRampToValueAtTime(wah ? 1700 : 2600, at + Math.min(.12, length * .4));
      filter.frequency.linearRampToValueAtTime(wah ? 380 : 1200, at + length);
      filter.connect(envelope(at, peak, length, .02));
      for (const detune of [-7, 7]) {
        const wave = ctx.createOscillator();
        wave.type = "sawtooth";
        wave.detune.value = detune;
        wave.frequency.setValueAtTime(note, at);
        if (wah) wave.frequency.linearRampToValueAtTime(note * .955, at + length);
        wave.connect(filter);
        wave.start(at);
        wave.stop(at + length + .05);
      }
    };
    const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
    const kick = (at, peak = .9) => tone("sine", at, 150, 42, .28, peak);
    const clap = (at, peak = .32) => hiss(at, .17, peak, "bandpass", 1700);
    const hat = (at, peak = .09) => hiss(at, .045, peak, "highpass", 7500);
    const tom = (at, note, peak = .5) => tone("sine", at, note * 1.7, note, .3, peak);
    const bass = (at, midi, length, peak = .22) => tone("triangle", at, hz(midi), hz(midi), length, peak, .008);

    const LINES = {
      heart: (at, i) => { if (i % 16 === 0) kick(at, .8); if (i % 16 === 3) kick(at, .5); },
      march: (at, i) => {
        if (i % 8 === 0) kick(at, .7);
        if (i % 8 === 4) clap(at, .2);
        if (i % 2 === 0) hat(at, .05);
        if (i % 4 === 0) bass(at, [33, 33, 36, 31][Math.floor(i / 16) % 4], .2);
      },
      fight: (at, i) => {
        if (i % 4 === 0) kick(at);
        if (i % 8 === 4) clap(at);
        hat(at, i % 4 === 2 ? .12 : .05);
        const root = [33, 29, 31, 28][Math.floor(i / 16) % 4];
        if (i % 2 === 0) bass(at, root + (i % 8 === 6 ? 12 : 0), .17, .26);
        if (i % 16 === 0) brass(at, hz(root + 24), .5, .1);
        if (i % 32 > 27) tom(at, 190 - (i % 4) * 28, .4);
      },
      groove: (at, i) => {
        if ([0, 7, 10].includes(i % 16)) kick(at, .75);
        if (i % 8 === 4) clap(at, .24);
        if (i % 2 === 0) hat(at, .06);
        const root = [36, 33, 29, 31][Math.floor(i / 16) % 4];
        if ([0, 3, 6, 11].includes(i % 16)) bass(at, root, .2, .26);
        if (i % 16 === 2) for (const note of [0, 7, 15]) tone("square", at, hz(root + 24 + note), hz(root + 24 + note), .12, .025);
      },
      roll: (at, i) => { clap(at, .05 + (i % 32) * .006); if (i % 4 === 0) kick(at, .35 + (i % 32) * .015); },
      victory: (at, i) => {
        if (i % 4 === 0) kick(at);
        if (i % 8 === 4) clap(at, .36);
        hat(at, .07);
        const root = [36, 41, 43, 36][Math.floor(i / 16) % 4];
        if (i % 2 === 0) bass(at, root, .17, .26);
        if (i % 16 === 0) for (const note of [0, 4, 7]) brass(at, hz(root + 24 + note), .9, .07);
        if ([6, 10, 12].includes(i % 16)) brass(at, hz(root + 36), .2, .08);
      },
    };
    const HITS = {
      hit: (at) => { tone("sine", at, 190, 30, 1.1, 1); hiss(at, .5, .5, "lowpass", 2600, 120); hiss(at, 1.4, .12, "highpass", 3000); },
      stamp: (at) => { tone("sine", at, 130, 48, .25, .8); hiss(at, .09, .4, "lowpass", 2200); },
      whoosh: (at) => hiss(at, .5, .26, "bandpass", 300, 3400, .3),
      riser: (at) => { hiss(at, 2.2, .3, "bandpass", 260, 6000, 1.9); tone("sawtooth", at, 70, 420, 2.2, .07, 1.9); },
      tear: (at) => { hiss(at, .55, .45, "highpass", 900, 5200); },
      wah: (at) => [58, 57, 56, 55].forEach((note, i) => brass(at + i * .36, hz(note), i === 3 ? 1.1 : .32, .2, true)),
      fanfare: (at) => [[0, 60], [.14, 60], [.28, 60], [.42, 67], [.84, 64], [1.05, 67]].forEach(([delay, note]) => [0, 4, 7].forEach((third) => brass(at + delay, hz(note + third), delay > 1 ? 1 : .3, .1))),
      flap: (at) => hiss(at, .03, .22, "bandpass", 2400),
    };
    return {
      start,
      get muted() { return muted; },
      mute(value) {
        muted = value;
        try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
        if (ctx) master.gain.setTargetAtTime(level(), ctx.currentTime, .05);
      },
      play(next) { if (next !== pattern) { pattern = next || ""; step = 0; nextStep = 0; } },
      hit(name) { if (ctx && ctx.state === "running") HITS[name]?.(ctx.currentTime + .005); },
      // Appelé à chaque image : on programme un dixième de seconde d'avance, le rythme ne dépend pas de la fluidité.
      pump() {
        if (!ctx || ctx.state !== "running" || !LINES[pattern]) return;
        if (nextStep < ctx.currentTime) nextStep = ctx.currentTime + .03;
        while (nextStep < ctx.currentTime + .12) { LINES[pattern](nextStep, step); step += 1; nextStep += STEP; }
      },
      pause(value) { if (ctx) (value ? ctx.suspend() : ctx.resume()).catch?.(() => {}); },
      stop() { if (!ctx) return; const closing = ctx; master.gain.setTargetAtTime(0, ctx.currentTime, .08); ctx = null; setTimeout(() => closing.close().catch(() => {}), 450); },
    };
  }

  // ---------- Le champ de bataille : deux affiches déchirées l'une sur l'autre ----------
  function createField(canvas) {
    const pen = canvas.getContext("2d", { alpha: false });
    const posters = {};
    const ratio = Math.min(window.devicePixelRatio || 1, weak ? 1.1 : 1.6);
    const POINTS = 46;
    const rip = Array.from({ length: POINTS + 1 }, () => [Math.random() - .5, Math.random(), Math.random()]);
    let width = 0;
    let height = 0;
    let share = .5;
    let target = .5;
    let speed = 0;
    let painted = "";

    function poster(camp) {
      const art = document.createElement("canvas");
      art.width = canvas.width;
      art.height = canvas.height;
      const g = art.getContext("2d");
      g.scale(ratio, ratio);
      g.fillStyle = camp === "keur" ? PINK : YELLOW;
      g.fillRect(0, 0, width, height);
      // Trame d'imprimerie : des points qui grossissent vers le bord du camp.
      const gap = 11;
      g.fillStyle = camp === "keur" ? "#8f0a63" : "#ffb300";
      for (let row = 0; row * gap * .87 < height + gap; row += 1) {
        const y = row * gap * .87;
        const near = camp === "keur" ? 1 - y / height : y / height;
        const size = Math.max(0, near - .12) * gap * .5;
        if (size < .5) continue;
        for (let x = row % 2 ? gap / 2 : 0; x < width + gap; x += gap) { g.beginPath(); g.arc(x, y, size, 0, 6.3); g.fill(); }
      }
      return art;
    }
    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      posters.keur = poster("keur");
      posters.ouin = poster("ouin");
      painted = "";
    }
    function edge(offset, thickness) {
      const lean = height * .055;
      const y = -lean - 26 + share * (height + lean * 2 + 52);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(width, 0);
      for (let i = POINTS; i >= 0; i -= 1) {
        const [jag, paper] = rip[i];
        const along = i / POINTS;
        pen.lineTo(along * width, y + lean * (1 - along * 2) + jag * 17 + thickness * (.35 + paper) + offset);
      }
      pen.closePath();
    }
    window.addEventListener("resize", resize);
    resize();
    return {
      to(next, now = false) { target = next; if (now) { share = next; speed = 0; } },
      shove(force) { speed += force; },
      frontY: () => share * height,
      draw(dt) {
        // Un ressort : chaque jour gagné pousse la ligne, qui dépasse un peu puis revient.
        const slice = Math.min(dt, .034);
        speed += (target - share) * 70 * slice;
        speed *= Math.exp(-9 * slice);
        share += speed * slice;
        const key = share.toFixed(4);
        if (key === painted) return;
        painted = key;
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.drawImage(posters.ouin, 0, 0);
        pen.setTransform(ratio, 0, 0, ratio, 0, 0);
        pen.fillStyle = "rgba(18, 10, 16, .3)";
        edge(9, 15);
        pen.fill();
        pen.fillStyle = "#fffaf0";
        edge(0, 15);
        pen.fill();
        pen.save();
        edge(0, 0);
        pen.clip();
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.drawImage(posters.keur, 0, 0);
        pen.restore();
      },
      stop() { window.removeEventListener("resize", resize); },
    };
  }

  // ---------- Bulletins, confettis, larmes et cœurs ----------
  function createFx(canvas, quiet) {
    const pen = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio || 1, weak ? 1 : 1.5);
    const HEART = new Path2D("M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.9 0 6 4.1 4.5 7.4C19.5 16.4 12 21 12 21z");
    const TEAR = new Path2D("M12 2c4 6 7 9.6 7 13a7 7 0 0 1-14 0c0-3.4 3-7 7-13z");
    const bits = [];
    let width = 0;
    let height = 0;
    let rain = "";
    let owed = 0;
    let clean = true;
    const resize = () => { width = canvas.clientWidth; height = canvas.clientHeight; canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); };
    window.addEventListener("resize", resize);
    resize();
    const random = (low, high) => low + Math.random() * (high - low);
    const add = (bit) => { if (!quiet && bits.length < (weak ? 150 : 320)) bits.push({ age: 0, turn: random(0, 6.3), spin: random(-5, 5), ...bit }); };
    return {
      ballots(keur, ouin, y) {
        for (const [count, side] of [[keur, -1], [ouin, 1]]) {
          for (let i = 0; i < count; i += 1) add({ kind: "ballot", ink: side < 0 ? PINK : INK, x: random(.15, .85) * width, y, vx: random(-90, 90), vy: side * random(210, 430), drag: 1.6, size: random(11, 17), life: random(.9, 1.4) });
        }
      },
      burst(camp) {
        const colors = camp === "keur" ? [PINK, "#ffae1a", "#ffffff", "#ff6bb9"] : [YELLOW, "#19c6c0", "#ffffff", INK];
        for (let i = 0; i < (weak ? 70 : 150); i += 1) {
          const side = i % 2 ? 1 : -1;
          add({ kind: "paper", color: colors[i % 4], x: width * (side > 0 ? -.02 : 1.02), y: height * random(.55, .75), vx: side * random(120, 620), vy: random(-1000, -380), fall: 820, drag: .9, size: random(7, 13), life: random(2.4, 4) });
        }
      },
      rain(next) { rain = quiet ? "" : next || ""; },
      draw(dt) {
        if (rain) {
          owed += dt * (weak ? 7 : 14);
          while (owed > 1) { owed -= 1; add(rain === "tear" ? { kind: "tear", x: random(0, width), y: -20, vx: 0, vy: random(260, 420), fall: 200, drag: 0, spin: 0, turn: 0, size: random(14, 30), life: 4 } : { kind: "heart", x: random(0, width), y: height + 20, vx: random(-20, 20), vy: -random(130, 260), drag: 0, spin: random(-1, 1), turn: random(-.3, .3), size: random(18, 40), life: 5 }); }
        }
        if (!bits.length && clean) return;
        pen.setTransform(ratio, 0, 0, ratio, 0, 0);
        pen.clearRect(0, 0, width, height);
        clean = !bits.length;
        for (let i = bits.length - 1; i >= 0; i -= 1) {
          const bit = bits[i];
          bit.age += dt;
          bit.vy += (bit.fall || 0) * dt;
          const slow = Math.exp(-bit.drag * dt);
          bit.vx *= slow;
          if (bit.vy < 0 || !bit.fall) bit.vy *= slow;
          bit.x += bit.vx * dt;
          bit.y += bit.vy * dt;
          bit.turn += bit.spin * dt;
          if (bit.age > bit.life || bit.y > height + 60 || bit.y < -80) { bits.splice(i, 1); continue; }
          pen.save();
          pen.globalAlpha = Math.min(1, (bit.life - bit.age) * 4);
          pen.translate(bit.x, bit.y);
          pen.rotate(bit.turn);
          if (bit.kind === "ballot") {
            pen.fillStyle = "#fffaf0";
            pen.fillRect(-bit.size / 2, -bit.size * .7, bit.size, bit.size * 1.4);
            pen.fillStyle = bit.ink;
            pen.fillRect(-bit.size * .25, -bit.size * .25, bit.size * .5, bit.size * .5);
          } else if (bit.kind === "paper") {
            pen.scale(1, Math.cos(bit.age * 9 + bit.size));
            pen.fillStyle = bit.color;
            pen.fillRect(-bit.size / 2, -bit.size * .3, bit.size, bit.size * .6);
          } else {
            pen.scale(bit.size / 24, bit.size / 24);
            pen.translate(-12, -12);
            pen.fillStyle = bit.kind === "tear" ? "#19c6c0" : "#fff";
            pen.fill(bit.kind === "tear" ? TEAR : HEART);
          }
          pen.restore();
        }
      },
      stop() { window.removeEventListener("resize", resize); },
    };
  }

  // ---------- Morceaux d'écran ----------
  const face = (camp, extra = "") => `<span class="gt-face gt-face-${camp} ${extra}"><img src="${camp === "keur" ? KEUR : OUIN}" alt="Team ${NAMES[camp].toLowerCase()}" draggable="false" /></span>`;
  const avatar = (person) => `<span class="gt-avatar"><b aria-hidden="true">${esc([...String(person.name || "?")][0].toUpperCase())}</b>${person.avatar ? `<img src="${esc(person.avatar)}" alt="" draggable="false" data-gt-avatar />` : ""}</span>`;
  const splitBar = ({ keur, ouin }) => `<span class="gt-split" role="img" aria-label="${keur} keur keur, ${ouin} ouin ouin"><i style="flex:${keur}"></i><u style="flex:${ouin}"></u></span>`;
  const at = (seconds) => `style="--d:${Math.round(seconds * 1000)}ms"`;

  // Le film en deux actes : tout s'arrête au dernier moment où les deux camps étaient à égalité.
  function splitStory(days) {
    let keur = 0;
    let ouin = 0;
    let last = -1;
    days.forEach(([, k, o], index) => {
      if (k > o) keur += 1;
      if (o > k) ouin += 1;
      if (keur === ouin && index >= days.length * .2 && index <= days.length * .8) last = index;
    });
    return last > 0 ? { index: last, tied: true } : { index: Math.floor(days.length * .45), tied: false };
  }

  // Une bataille : les jours défilent mois par mois, avec un arrêt à la fin de chacun (et sur la journée record).
  function battle(data, from, to, pace) {
    const parts = [];
    let clock = .5;
    let begin = from;
    const score = { keur: 0, ouin: 0 };
    for (let i = from; i <= to; i += 1) {
      const [day, k, o] = data.days[i];
      if (k > o) score.keur += 1;
      if (o > k) score.ouin += 1;
      const monthOver = i === to || data.days[i + 1][0].slice(0, 7) !== day.slice(0, 7);
      const record = data.record?.day === day && data.record.keur + data.record.ouin >= 4;
      if (!record && !(monthOver && i - begin >= 4)) continue;
      const run = (i - begin + 1) * pace;
      parts.push({ from: begin, to: i, start: clock, end: clock + run, record, month: monthLabel(day), day, ...score });
      clock += run + (record ? 2 : 1.35);
      begin = i + 1;
      if (monthOver) { score.keur = 0; score.ouin = 0; }
    }
    return { parts, length: clock };
  }

  function buildScenes(data, { field, fx, score, quiet, shake }) {
    const scenes = [];
    const totals = (until) => {
      const sum = { keur: 0, ouin: 0, votes: 0 };
      for (let i = 0; i <= until; i += 1) {
        const [, k, o] = data.days[i];
        sum.votes += k + o;
        if (k > o) sum.keur += 1;
        if (o > k) sum.ouin += 1;
      }
      return sum;
    };
    const widest = Math.max(4, ...data.days.map((_, i) => { const sum = totals(i); return Math.abs(sum.keur - sum.ouin); }));
    // Racine carrée : un jour d'avance se voit déjà, soixante jours d'avance ne sortent pas de l'écran.
    const shareOf = (keur, ouin) => .5 + Math.sign(keur - ouin) * Math.sqrt(Math.abs(keur - ouin) / widest) * .33;
    const count = (node, value) => { if (node && node.textContent !== String(value)) node.textContent = value; };
    const story = splitStory(data.days);
    const pivot = totals(story.index);
    const winner = data.winner === "tie" ? "" : data.winner;
    const winnerShare = winner === "keur" ? 1 : winner === "ouin" ? 0 : .5;

    // 1. Deux affiches, un choc.
    scenes.push({
      key: "choc", length: 5.6, music: "",
      html: `<div class="gt-black"></div>
        <div class="gt-lines"><p class="gt-line gt-slam" ${at(.25)}>Chaque jour,</p><p class="gt-line gt-line-2 gt-slam" ${at(1.15)}>une seule<br />question.</p></div>
        <div class="gt-duel">${face("keur", "gt-from-left")}${face("ouin", "gt-from-right")}</div>
        <div class="gt-versus"><b class="gt-slam" ${at(3.1)}>Keur keur</b><i class="gt-slam" ${at(3.35)}>ou</i><b class="gt-slam" ${at(3.6)}>Ouin ouin</b></div>`,
      enter() { field.to(.5, true); },
      cues: [[.25, () => score.hit("stamp")], [1.15, () => score.hit("stamp")], [2.1, () => score.hit("whoosh")], [2.55, () => { score.hit("hit"); shake(); field.shove(2.4); haptic("heavy"); }], [3.1, () => score.hit("stamp")], [3.6, () => score.hit("stamp")]],
    });

    // 2. L'année en trois chiffres.
    const figures = [[data.days.length, "jours de guerre"], [data.votes.keur + data.votes.ouin, "votes"], [data.voters, "votants"]];
    scenes.push({
      key: "chiffres", length: 6.3, music: "march",
      html: `<div class="gt-black"></div>${figures.map(([value, label], i) => `<div class="gt-figure gt-figure-${i}" style="--d:${i * 2000}ms"><strong data-figure="${i}">0</strong><span>${label}</span></div>`).join("")}`,
      tick(t, node) { figures.forEach(([value], i) => count(node.querySelector(`[data-figure="${i}"]`), Math.round(value * ease((t - i * 2 - .1) / 1.1)))); },
      cues: figures.map((_, i) => [i * 2 + .05, () => { score.hit("hit"); shake(.6); haptic("medium"); }]),
    });

    // 3 et 6. Les batailles.
    const hud = (start) => `<div class="gt-side gt-side-keur">${face("keur")}<strong data-score="keur">${start.keur}</strong><small>jours gagnés</small></div>
      <div class="gt-side gt-side-ouin"><small>jours gagnés</small><strong data-score="ouin">${start.ouin}</strong>${face("ouin")}</div>
      <p class="gt-date" data-date></p><div class="gt-stamp" data-stamp hidden></div>`;
    const fight = (key, from, to, pace, music, ending) => {
      const plan = battle(data, from, to, pace);
      const before = from ? totals(from - 1) : { keur: 0, ouin: 0 };
      let index = from - 1;
      let stamped = -1;
      let sum = { ...before };
      return {
        key, music, length: plan.length + ending.length,
        html: hud(before) + ending.html(plan.length),
        enter() { index = from - 1; stamped = -1; sum = { ...before }; field.to(shareOf(sum.keur, sum.ouin), !from); },
        tick(t, node) {
          const part = plan.parts.findLast((entry) => t >= entry.start);
          if (!part) return;
          const wanted = Math.min(part.to, part.from + Math.floor((t - part.start) / pace));
          const stamp = node.querySelector("[data-stamp]");
          while (index < wanted) {
            index += 1;
            const [day, k, o] = data.days[index];
            const camp = k > o ? "keur" : o > k ? "ouin" : "";
            if (camp) {
              sum[camp] += 1;
              count(node.querySelector(`[data-score="${camp}"]`), sum[camp]);
              field.shove(camp === "keur" ? .5 : -.5);
              if (!quiet) node.querySelector(`.gt-side-${camp} .gt-face`).animate([{ transform: "scale(1)" }, { transform: `scale(1.22) rotate(${camp === "keur" ? -9 : 9}deg)` }, { transform: "scale(1)" }], { duration: 190, easing: "ease-out" });
            }
            field.to(shareOf(sum.keur, sum.ouin));
            fx.ballots(k, o, field.frontY());
            const date = node.querySelector("[data-date]");
            date.textContent = dayLabel(day);
            if (stamped >= 0 && !stamp.hidden) stamp.hidden = true;
          }
          const number = plan.parts.indexOf(part);
          if (t >= part.end + .05 && stamped < number) {
            stamped = number;
            const win = data.record;
            stamp.innerHTML = part.record
              ? `<small>${dayLabel(win.day)}</small><b>La journée record</b><em>${win.keur + win.ouin} votes, ${Math.max(win.keur, win.ouin)} pour ${win.keur === win.ouin ? "chaque team" : NAMES[win.keur > win.ouin ? "keur" : "ouin"].toLowerCase()}</em>`
              : `<small>${esc(part.month)}</small><b class="gt-stamp-score"><i>${part.keur}</i><u>${part.ouin}</u></b><em>${part.keur === part.ouin ? "égalité parfaite" : `avantage ${NAMES[part.keur > part.ouin ? "keur" : "ouin"].toLowerCase()}`}</em>`;
            stamp.hidden = false;
            stamp.classList.toggle("is-record", Boolean(part.record));
            stamp.style.animation = "none";
            void stamp.offsetWidth;
            stamp.style.animation = "";
            score.hit("stamp");
            shake(.5);
            haptic("medium");
          }
        },
        cues: ending.cues(plan.length),
      };
    };
    scenes.push(fight("bataille", 0, story.index, .13, "fight", {
      length: 3.4,
      html: (end) => `<div class="gt-black gt-fade gt-over" ${at(end)}></div><div class="gt-center gt-over"><p class="gt-giant gt-slam" ${at(end + .1)}>${story.tied ? `${pivot.keur} partout` : `${pivot.keur} à ${pivot.ouin}`}</p><p class="gt-note gt-rise" ${at(end + .8)}>${story.tied ? `Le ${dayLabel(data.days[story.index][0])}, rien ne les sépare.` : "Et ce n'est que le début."}</p></div>`,
      cues: (end) => [[end, () => { score.play(""); score.hit("hit"); shake(); haptic("heavy"); }]],
    }));

    // 4. Les plus présents aux urnes.
    const top = data.top;
    const podium = top.slice(0, 3);
    const rest = top.slice(3).reverse();
    if (podium.length) {
      const turn = rest.length ? 1 + rest.length * .33 + 1.1 : .9;
      const order = podium.length === 3 ? [2, 1, 0] : podium.map((_, i) => podium.length - 1 - i);
      scenes.push({
        key: "podium", length: turn + order.length * 1 + 3.4, music: "groove",
        html: `<div class="gt-paper"></div><h2 class="gt-heading gt-rise" ${at(.1)}>Ils ont voté<br />plus que tout le monde</h2>
          ${rest.length ? `<ol class="gt-list" style="--out:${Math.round(turn * 1000)}ms">${rest.map((person, i) => `<li style="--d:${Math.round(700 + i * 330)}ms"><em>${person.rank}</em>${avatar(person)}<span><b>${esc(person.name)}</b>${splitBar(person)}</span><strong>${person.votes}</strong></li>`).reverse().join("")}</ol>` : ""}
          <div class="gt-podium">${podium.map((person, i) => `<div class="gt-step gt-step-${i + 1}" ${at(turn + order.indexOf(i))}>${avatar(person)}<b data-fit>${esc(person.name)}</b><div><em>${person.rank}</em><strong>${person.votes}</strong><small>${person.votes > 1 ? "votes" : "vote"}</small>${splitBar(person)}</div></div>`).join("")}</div>
          <p class="gt-legend gt-rise" ${at(turn + order.length + .3)}><i></i>keur keur<u></u>ouin ouin</p>`,
        cues: [...rest.map((_, i) => [.7 + i * .33, () => score.hit("flap")]), ...order.map((place, i) => [turn + i + .12, () => { score.hit(place === 0 ? "hit" : "stamp"); shake(place === 0 ? 1 : .4); haptic(place === 0 ? "heavy" : "medium"); if (place === 0) fx.burst(podium[0].keur > podium[0].ouin ? "keur" : "ouin"); }])],
      });
    }

    // 5. Les records de l'année.
    const { champions } = data;
    if (champions.keur && champions.ouin) {
      scenes.push({
        key: "champions", length: 4.6, music: "groove",
        html: ["keur", "ouin"].map((camp, i) => `<div class="gt-champion gt-champion-${camp} ${i ? "gt-from-right" : "gt-from-left"}" ${at(.1 + i * 1)}>${avatar(champions[camp])}<div><small>${camp === "keur" ? "Le plus keur de tous" : "Le plus ouin de tous"}</small><b data-fit>${esc(champions[camp].name)}</b><strong>${champions[camp].value} <span>${champions[camp].value > 1 ? "votes" : "vote"} ${NAMES[camp].toLowerCase()}</span></strong></div></div>`).join(""),
        enter() { field.to(.5); },
        cues: [[.15, () => { score.hit("whoosh"); field.shove(1.5); }], [1.15, () => { score.hit("whoosh"); field.shove(-1.5); }]],
      });
    }
    const facts = [];
    if (data.streak) facts.push({ big: data.streak.value, unit: "jours d'affilée", who: data.streak, text: "sans rater un seul vote" });
    if (data.switcher) facts.push({ big: data.switcher.value, unit: "changements de camp", who: data.switcher, text: "la girouette de l'année" });
    if (data.oneVote) facts.push({ big: data.oneVote, unit: data.oneVote > 1 ? "jours" : "jour", text: "se sont joués à une seule voix" });
    facts.forEach((fact, i) => scenes.push({
      key: `record-${i}`, length: 3.5, music: "groove",
      html: `<div class="gt-${i % 2 ? "paper" : "black"}"></div><div class="gt-fact ${i % 2 ? "is-light" : ""}"><strong class="gt-slam" ${at(.05)} data-big>0</strong><span class="gt-rise" ${at(.3)}>${fact.unit}</span>
        ${fact.who ? `<p class="gt-rise" ${at(.9)}>${avatar(fact.who)}<b>${esc(fact.who.name)}</b></p>` : ""}<em class="gt-rise" ${at(1.15)}>${fact.text}</em></div>`,
      tick(t, node) { count(node.querySelector("[data-big]"), Math.round(fact.big * ease(t / .9))); },
      cues: [[.05, () => { score.hit("stamp"); haptic("light"); }]],
    }));

    // 6. La fin de la guerre.
    if (story.index < data.days.length - 1) {
      const months = new Set(data.days.slice(story.index + 1).map(([day]) => day.slice(0, 7))).size;
      scenes.push({
        key: "suspense", length: 4.4, music: "heart",
        html: `<div class="gt-black"></div><div class="gt-center"><p class="gt-line-big gt-rise" ${at(.3)}>Il restait ${many(months, "mois", "mois")}.</p><p class="gt-line-big gt-rise gt-hot" ${at(1.9)}>Une team a tout pris.</p></div>`,
        enter() { field.to(.5, true); },
        cues: [[2.1, () => score.hit("riser")]],
      });
      scenes.push(fight("final", story.index + 1, data.days.length - 1, .09, "fight", {
        length: 2.6,
        html: (end) => `<div class="gt-white gt-over" ${at(end + .9)}></div>`,
        cues: (end) => [[Math.max(0, end - 1.2), () => { score.play("roll"); score.hit("riser"); }], [end + .1, () => { field.to(winnerShare); score.hit("tear"); shake(); haptic("heavy"); }]],
      }));
    }

    // 7. Le vainqueur.
    const loser = winner ? other(winner) : "";
    const winnerPeople = winner ? `${data.wins[winner]} jours gagnés` : "";
    scenes.push({
      key: `victoire gt-${winner || "egalite"}`, length: 9, music: "victory",
      html: winner ? `<div class="gt-rays" aria-hidden="true"></div>
        <p class="gt-crown gt-rise" ${at(1)}>Champions ${data.year}</p>
        <div class="gt-trophy">${face(winner)}</div>
        <h2 class="gt-winner"><span class="gt-slam" ${at(.9)}>Team</span><b class="gt-slam" ${at(1.15)}>${NAMES[winner]}</b></h2>
        <div class="gt-result gt-rise" ${at(2.3)}><strong>${winnerPeople}</strong><span>contre ${data.wins[loser]} pour ${NAMES[loser].toLowerCase()}${data.wins.ties ? `, et ${many(data.wins.ties, "égalité", "égalités")}` : ""}</span><em>${data.votes[winner]} votes à ${data.votes[loser]}</em></div>
        <div class="gt-loser" aria-hidden="true">${face(loser)}</div>`
        : `<div class="gt-center"><p class="gt-giant gt-slam" ${at(.3)}>Égalité</p><p class="gt-note gt-rise" ${at(1)}>Une année entière, et personne n'a cédé.</p></div>`,
      enter() { field.to(winnerShare, true); fx.rain(winner === "ouin" ? "tear" : winner === "keur" ? "heart" : ""); },
      cues: [[.35, () => { score.hit("hit"); shake(1.4); haptic("success"); fx.burst(winner || "keur"); }], [1.1, () => score.hit("fanfare")], [3, () => fx.burst(winner || "ouin")], [4.3, () => score.hit("wah")]],
    });

    // 8. Et toi ?
    const me = data.me;
    const mine = me.keur === me.ouin ? "" : me.keur > me.ouin ? "keur" : "ouin";
    scenes.push({
      key: "toi", length: me.votes ? 6.4 : 4.6, music: "groove",
      html: me.votes ? `<div class="gt-black"></div><div class="gt-me"><p class="gt-line-big gt-rise" ${at(.1)}>Et toi ?</p>
          <div class="gt-me-count gt-slam" ${at(.9)}><strong data-me>0</strong><span>${me.votes > 1 ? "votes" : "vote"}</span></div>
          <div class="gt-me-bar gt-rise" ${at(1.7)}><b>${me.keur}</b>${splitBar(me)}<b>${me.ouin}</b></div>
          <p class="gt-me-team gt-rise" ${at(2.4)}>${mine ? `${face(mine)}<span>Tu es team<br /><b>${NAMES[mine].toLowerCase()}</b></span>` : "<span>Moitié keur, moitié ouin.<br /><b>Indécis</b></span>"}</p>
          <p class="gt-note gt-rise" ${at(3.1)}>${me.rank}${me.rank === 1 ? "er" : "e"} votant sur ${data.voters}${me.streak > 2 ? `<br />Ta meilleure série : ${me.streak} jours` : ""}</p></div>`
        : `<div class="gt-black"></div><div class="gt-center"><p class="gt-line-big gt-rise" ${at(.2)}>Et toi ?</p><p class="gt-note gt-rise" ${at(1.1)}>Aucun vote en ${data.year}.<br />Ton camp t'attend en ${data.year + 1}.</p></div>`,
      enter() { fx.rain(""); },
      tick(t, node) { if (me.votes) count(node.querySelector("[data-me]"), Math.round(me.votes * ease((t - .9) / .9))); },
      cues: [[.9, () => { score.hit("stamp"); haptic("medium"); }]],
    });

    // 9. Remise à zéro : les compteurs redescendent, la ligne de front revient au milieu.
    let flap = "";
    scenes.push({
      key: "zero", length: 6.2, music: "march",
      html: `<div class="gt-board"><div>${face("keur")}<strong data-zero="keur">${data.wins.keur}</strong></div><div><strong data-zero="ouin">${data.wins.ouin}</strong>${face("ouin")}</div></div>
        <div class="gt-next"><b class="gt-slam" ${at(2.9)}>${data.year + 1}</b><span class="gt-rise" ${at(3.4)}>Tout repart à zéro.</span></div>`,
      enter() { flap = ""; field.to(winnerShare === .5 ? .5 : .5 + (winnerShare - .5) * .7, true); },
      tick(t, node) {
        const left = 1 - ease((t - .9) / 1.7);
        const values = ["keur", "ouin"].map((camp) => Math.round(data.wins[camp] * left));
        if (values.join() === flap) return;
        flap = values.join();
        count(node.querySelector('[data-zero="keur"]'), values[0]);
        count(node.querySelector('[data-zero="ouin"]'), values[1]);
        score.hit("flap");
      },
      cues: [[.9, () => field.to(.5)], [2.9, () => { score.hit("hit"); shake(); haptic("heavy"); fx.burst("keur"); fx.burst("ouin"); }]],
    });
    return scenes;
  }

  // ---------- Lecteur ----------
  let current = null;
  const request = () => fetch("/api/community?view=vote-war", { credentials: "same-origin", cache: "no-store" }).then((response) => {
    if (!response.ok) throw Object.assign(new Error("indisponible"), { status: response.status });
    return response.json();
  });

  function open({ war = known } = {}) {
    if (current) return;
    const quiet = quietMode();
    const score = createScore();
    try { window.ImmigreHub?.pause?.(); } catch {}
    const silenced = [...document.querySelectorAll("audio, video")].filter((media) => !media.paused);
    silenced.forEach((media) => media.pause());
    const focusBefore = document.activeElement;
    const root = document.createElement("div");
    root.className = `gt${quiet ? " is-quiet" : ""}`;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "La guerre des teams, le film");
    root.tabIndex = -1;
    root.innerHTML = `<div class="gt-stage" data-stage>
        <div class="gt-camera" data-camera><canvas class="gt-field" aria-hidden="true"></canvas><div class="gt-view" data-view></div><canvas class="gt-fx" aria-hidden="true"></canvas></div>
        <div class="gt-chrome"><div class="gt-bars" aria-hidden="true"></div>
          <div class="gt-tools"><span class="gt-preview" hidden>Aperçu Luigi</span><button type="button" data-mute aria-label="${score.muted ? "Remettre le son" : "Couper le son"}">${score.muted ? ICONS.off : ICONS.on}</button><button type="button" data-close aria-label="Fermer">${ICONS.close}</button></div></div>
      </div>`;
    document.body.append(root);
    document.body.classList.add("gt-open");
    const $ = (selector) => root.querySelector(selector);
    const stage = $("[data-stage]");
    const view = $("[data-view]");
    const camera = $("[data-camera]");
    const bars = $(".gt-bars");
    const field = createField($(".gt-field"));
    const fx = createFx($(".gt-fx"), quiet);
    const shake = (force = 1) => {
      if (quiet) return;
      const px = 13 * force;
      camera.animate([{ transform: "none" }, { transform: `translate3d(${-px}px, ${px * .6}px, 0) rotate(${-.7 * force}deg)` }, { transform: `translate3d(${px * .8}px, ${-px * .5}px, 0) rotate(${.5 * force}deg)` }, { transform: `translate3d(${-px * .4}px, ${px * .3}px, 0)` }, { transform: "none" }], { duration: 360, easing: "ease-out" });
    };
    let scenes = [];
    let data = null;
    let index = -1;
    let elapsed = 0;
    let fired = 0;
    let paused = false;
    let last = 0;
    let frame = 0;
    let press = null;

    function put(html, key) {
      const node = document.createElement("section");
      node.className = `gt-scene gt-s-${key}`;
      node.innerHTML = html;
      view.replaceChildren(node);
      node.querySelectorAll("[data-gt-avatar]").forEach((image) => image.addEventListener("error", () => image.remove(), { once: true }));
      // Un pseudo très long rétrécit au lieu de sortir de l'affiche.
      node.querySelectorAll("[data-fit]").forEach((text) => { const room = text.clientWidth; if (text.scrollWidth > room) text.style.fontSize = `${Math.max(.5, room / text.scrollWidth) * 100}%`; });
      return node;
    }
    function show(next) {
      if (next >= scenes.length) return finish();
      index = clamp(next, 0, scenes.length - 1);
      const scene = scenes[index];
      elapsed = 0;
      fired = 0;
      put(scene.html, scene.key);
      // Pendant les batailles, les bulletins volent derrière la date et les scores.
      root.classList.toggle("is-battle", scene.key === "bataille" || scene.key === "final");
      if (!/victoire/.test(scene.key)) fx.rain("");
      scene.cues?.sort((a, b) => a[0] - b[0]);
      score.play(scene.music);
      scene.enter?.();
      [...bars.children].forEach((bar, i) => { bar.firstElementChild.style.transform = `scaleX(${i < index ? 1 : 0})`; });
    }
    function setPaused(value) {
      if (paused === value || index < 0) return;
      paused = value;
      root.classList.toggle("is-paused", paused);
      stage.getAnimations?.({ subtree: true }).forEach((move) => { if (paused) move.pause(); else if (move.playState === "paused") move.play(); });
      score.pause(paused);
    }
    function loop(now) {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(.1, (now - last) / 1000 || 0);
      last = now;
      if (paused) return;
      const scene = scenes[index];
      if (scene) {
        elapsed += dt;
        while (scene.cues && fired < scene.cues.length && elapsed >= scene.cues[fired][0]) { scene.cues[fired][1](); fired += 1; }
        scene.tick?.(elapsed, view.firstElementChild);
        bars.children[index].firstElementChild.style.transform = `scaleX(${Math.min(1, elapsed / scene.length)})`;
        if (elapsed >= scene.length) show(index + 1);
      }
      field.draw(dt);
      fx.draw(dt);
      score.pump();
    }
    function finish() {
      index = -1;
      bars.replaceChildren();
      score.play("");
      fx.rain("");
      field.to(.5);
      remember();
      put(`<div class="gt-end"><div class="gt-poster">${face("keur")}${face("ouin")}</div><h2>La guerre<br />recommence</h2><p>Ton vote de ${data.year + 1} compte déjà.</p>
        <button type="button" class="gt-button" data-vote>Choisir mon camp</button><button type="button" class="gt-button gt-button-quiet" data-replay>Revoir le film</button></div>`, "fin");
    }
    function remember() { try { localStorage.setItem(seenKey(war), "1"); } catch {} }

    function close(after) {
      if (!current) return;
      current = null;
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("visibilitychange", onHide);
      score.stop();
      field.stop();
      fx.stop();
      root.classList.add("is-leaving");
      setTimeout(() => {
        root.remove();
        document.body.classList.remove("gt-open");
        silenced.forEach((media) => media.play?.().catch(() => {}));
        focusBefore?.focus?.({ preventScroll: true });
        if (typeof after === "function") after();
      }, quiet ? 0 : 300);
    }
    function play() {
      score.start();
      scenes = buildScenes(data, { field, fx, score, quiet, shake });
      bars.innerHTML = scenes.map(({ length }) => `<i style="flex:${length.toFixed(1)}"><b></b></i>`).join("");
      haptic("medium");
      show(0);
    }
    const onHide = () => { if (document.hidden) setPaused(true); };
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
      if (event.key === "Tab") {
        const stops = [...root.querySelectorAll("button")];
        const edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (document.activeElement === edge || !root.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? stops.at(-1) : stops[0])?.focus(); }
        return;
      }
      if (index < 0 || event.target.closest?.("button")) return;
      if (event.key === "ArrowRight") show(index + 1);
      else if (event.key === "ArrowLeft") show(index - 1);
      else if (event.key === " ") { event.preventDefault(); setPaused(!paused); }
    };
    root.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.matches("[data-close]")) close();
      else if (button.matches("[data-mute]")) {
        score.mute(!score.muted);
        button.innerHTML = score.muted ? ICONS.off : ICONS.on;
        button.setAttribute("aria-label", score.muted ? "Remettre le son" : "Couper le son");
      } else if (button.matches("[data-play], [data-replay]")) play();
      else if (button.matches("[data-vote]")) close(() => window.dispatchEvent(new CustomEvent("immigre:navigate", { detail: { destination: "vote" } })));
      else if (button.matches("[data-retry]")) load();
    });
    // Toucher à droite : la suite. À gauche : revenir. Maintenir : pause.
    stage.addEventListener("pointerdown", (event) => {
      if (index < 0 || event.target.closest("button") || !event.isPrimary) return;
      if (paused) { setPaused(false); return; }
      press = { at: performance.now(), x: event.clientX, timer: setTimeout(() => setPaused(true), 220) };
    });
    const release = (event) => {
      if (!press) return;
      clearTimeout(press.timer);
      const tap = event.type === "pointerup" && performance.now() - press.at < 220;
      press = null;
      if (!tap) { setPaused(false); return; }
      const box = stage.getBoundingClientRect();
      show(index + (event.clientX - box.left < box.width * .3 ? -1 : 1));
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("contextmenu", (event) => event.preventDefault());
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("visibilitychange", onHide);

    async function load() {
      put(`<div class="gt-cover"><p class="gt-wait" role="status">On compte les bulletins…</p></div>`, "attente");
      try {
        const font = document.fonts?.load?.('700 40px "Guerre Oswald"').catch(() => {});
        [data] = await Promise.all([request(), Promise.race([Promise.all([font, loadImage(KEUR), loadImage(OUIN)]), new Promise((done) => setTimeout(done, 2500))])]);
        if (current?.close !== close) return;
        war = { year: data.year, preview: Boolean(data.preview) };
        $(".gt-preview").hidden = !war.preview;
        if (!data.days?.length) throw new Error("aucun vote");
        [...data.top, data.champions?.keur, data.champions?.ouin].forEach((person) => { if (person?.avatar) loadImage(person.avatar); });
        put(`<div class="gt-cover"><div class="gt-poster">${face("keur")}${face("ouin")}</div><h2><span>La guerre</span><b>des teams</b></h2><p>${data.year}, le film</p>
          <button type="button" class="gt-button" data-play>Lancer le film</button><small>Avec le son, c'est mieux.</small></div>`, "affiche");
        $("[data-play]")?.focus({ preventScroll: true });
      } catch (error) {
        if (current?.close !== close) return;
        put(`<div class="gt-cover"><h2><b>Pas de film</b></h2><p>${error.status === 403 ? "Il n'est pas encore sorti." : error.status === 401 ? "Konnecte-toi pour le voir." : "Le serveur ne répond pas."}</p>${[401, 403].includes(error.status) ? "" : '<button type="button" class="gt-button" data-retry>Réessayer</button>'}</div>`, "affiche");
      }
    }
    current = { close, pause: setPaused, seek: (scene, time = 0) => { show(scene); elapsed = time; }, scenes: () => scenes.map(({ key, length }) => ({ key, length })), index: () => index };
    root.focus({ preventScroll: true });
    frame = requestAnimationFrame((now) => { last = now; loop(now); });
    load();
  }

  // ---------- Entrées : carte de l'accueil et ouverture une seule fois ----------
  let known = null;
  const seenKey = (war) => `immigre-guerre-vue-${war?.year || ""}${war?.preview ? "-apercu" : ""}`;
  const inSeason = (war) => Date.now() < Date.UTC(war.year + 1, 1, 1);

  function card() {
    document.querySelector(".gt-card")?.remove();
    const home = document.querySelector("#hubV2Dashboard");
    if (!home || !known || !inSeason(known)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "gt-card";
    button.innerHTML = `<span class="gt-card-faces" aria-hidden="true">${face("keur")}${face("ouin")}</span><span class="gt-card-copy"><strong>La guerre des teams</strong><em>${known.preview ? "Aperçu réservé à Luigi" : `${known.year}, le film. Qui a gagné ?`}</em></span>`;
    button.addEventListener("click", () => open());
    (home.querySelector(".hub-preview-hero") || home.firstElementChild)?.after(button);
  }
  function openOnce() {
    if (!known || !inSeason(known) || current) return;
    try { if (localStorage.getItem(seenKey(known)) === "1") return; } catch { return; }
    let tries = 0;
    const busy = () => /(^|\s)\S*-open(\s|$)/.test(document.body.className) || document.body.classList.contains("kqm-immersive") || document.body.classList.contains("app-v2-boot")
      || document.body.dataset.appScreen !== "home" || Boolean(window.ImmigreKafmonde?.isOpen?.())
      || [...document.querySelectorAll('[role="dialog"]:not([hidden]), [aria-modal="true"]:not([hidden])')].some((node) => node.getClientRects().length && getComputedStyle(node).visibility !== "hidden");
    const attempt = () => {
      if (current || !known) return;
      if (busy()) { tries += 1; if (tries < 80) setTimeout(attempt, 1200); return; }
      // Proposé une seule fois : ensuite, la carte de l'accueil suffit.
      try { localStorage.setItem(seenKey(known), "1"); } catch {}
      open();
    };
    setTimeout(attempt, 600);
  }
  document.addEventListener("immigre:daily-vote-state", (event) => {
    const before = known?.year;
    known = event.detail?.war || null;
    card();
    if (known && !before && params.get("guerre") !== "1") openOnce();
  });
  // Un compte déconnecté ne garde pas la carte du précédent.
  window.addEventListener("immigre:authchange", () => { if (!window.ImmigreSocialKit?.user?.()) { known = null; card(); } });

  window.ImmigreGuerre = { open, close: () => current?.close(), isOpen: () => Boolean(current), player: () => current };
  if (params.get("guerre") === "1") setTimeout(open, 900);
})();
