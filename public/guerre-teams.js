/* « La guerre des teams » : le film de fin d'année, keur keur contre ouin ouin.
   Données : /api/community?view=vote-war (functions/api/_vote-war.js). Tout ce qui s'affiche vient des vrais votes :
   la ligne de front entre les deux camps avance au fil des jours gagnés, et chaque bulletin qui vole est un vote.
   La musique est « Hého kafkalino » (Tartempion), et le film est monté sur elle : chaque scène dure un nombre
   entier de temps, et le gagnant tombe quand la basse revient. Maintenir le doigt fige tout, toucher passe à la suite.
   Ouverture : carte de l'accueil, ?guerre=1, ou window.ImmigreGuerre.open(). Le serveur décide qui y a droit. */
(() => {
  "use strict";

  const KEUR = "/assets/daily-vote/keur-sticker-480.webp";
  const OUIN = "/assets/daily-vote/ouin-ouin.jpg";
  const MUTE_KEY = "immigre-guerre-muet";
  const NAMES = { keur: "Keur keur", ouin: "Ouin ouin" };
  // Le montage commence pile sur un temps. 95 battements par minute : une mesure de 4 temps dure 2,5 secondes.
  const SONG = "/assets/guerre/hehokafkalino-film.mp3?v=1";
  const BEAT = 60 / 95;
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
  const dayLabel = (day) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(dateOf(day)).replace(/^1 /, "1er ");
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

  // ---------- Musique : un seul morceau, et c'est lui qui donne l'heure au film ----------
  function createScore() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    let muted = false;
    try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}
    const ctx = Audio ? new Audio() : null;
    const volume = ctx?.createGain();
    if (ctx) { volume.gain.value = muted ? 0 : .9; volume.connect(ctx.destination); }
    let song = null;
    let source = null;
    let origin = 0;
    const halt = () => { try { source?.stop(); } catch {} source?.disconnect(); source = null; };
    return {
      async load() {
        if (!ctx || song) return;
        const response = await fetch(SONG);
        if (!response.ok) return;
        const bytes = await response.arrayBuffer();
        // L'ancienne forme à deux fonctions : les vieux iPhone ne connaissent qu'elle.
        song = await new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject));
      },
      // À appeler dans le geste de l'utilisateur : iOS n'autorise le son qu'à ce moment-là.
      unlock() { return ctx ? Promise.race([ctx.resume(), new Promise((done) => setTimeout(done, 400))]).catch(() => {}) : Promise.resolve(); },
      seek(time) {
        halt();
        if (!song || ctx.state !== "running" || time >= song.duration) return;
        source = ctx.createBufferSource();
        source.buffer = song;
        source.connect(volume);
        const begin = ctx.currentTime + .01;
        source.start(begin, Math.max(0, time));
        origin = begin - time;
      },
      // L'instant entendu en ce moment, ou null sans musique (le film avance alors avec sa propre horloge).
      time: () => (source && ctx.state === "running" ? ctx.currentTime - origin - Math.min(.25, ctx.outputLatency || ctx.baseLatency || 0) : null),
      get muted() { return muted; },
      mute(value) {
        muted = value;
        try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
        volume?.gain.setTargetAtTime(muted ? 0 : .9, ctx.currentTime, .05);
      },
      pause(value) { if (ctx) (value ? ctx.suspend() : ctx.resume()).catch?.(() => {}); },
      stop() {
        if (!ctx) return;
        volume.gain.setTargetAtTime(0, ctx.currentTime, .09);
        setTimeout(() => { halt(); ctx.close?.().catch?.(() => {}); }, 420);
      },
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
    let kick = 0;
    let wave = 0;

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
        pen.lineTo(along * width, y + lean * (1 - along * 2) + jag * (17 + kick * 26) + Math.sin(along * 9 + wave) * kick * 9 + thickness * (.35 + paper) + offset);
      }
      pen.closePath();
    }
    window.addEventListener("resize", resize);
    resize();
    return {
      to(next, now = false) { target = next; if (now) { share = next; speed = 0; } },
      shove(force) { speed += force; },
      frontY: () => share * height,
      draw(dt, beat = 0) {
        kick = beat;
        wave += dt * 7;
        // Un ressort : chaque jour gagné pousse la ligne, qui dépasse un peu puis revient.
        const slice = Math.min(dt, .034);
        speed += (target - share) * 70 * slice;
        speed *= Math.exp(-9 * slice);
        share += speed * slice;
        const key = `${share.toFixed(4)} ${kick.toFixed(2)}`;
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
      clear() { bits.length = 0; },
      rain(next) { rain = quiet ? "" : next || ""; },
      draw(dt) {
        if (rain) {
          owed += dt * (weak ? 7 : 14) * (rain === "ballot" ? .6 : 1);
          while (owed > 1) { owed -= 1; add(rain === "ballot" ? { kind: "ballot", ink: Math.random() < .5 ? PINK : INK, x: random(0, width), y: -20, vx: random(-20, 20), vy: random(150, 300), drag: 0, spin: random(-2, 2), size: random(9, 17), life: 7 } : rain === "tear" ? { kind: "tear", x: random(0, width), y: -20, vx: 0, vy: random(260, 420), fall: 200, drag: 0, spin: 0, turn: 0, size: random(14, 30), life: 4 } : { kind: "heart", x: random(0, width), y: height + 20, vx: random(-20, 20), vy: -random(130, 260), drag: 0, spin: random(-1, 1), turn: random(-.3, .3), size: random(18, 40), life: 5 }); }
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
  // Tout se place en temps musicaux, pas en secondes.
  const at = (beats) => `style="--d:${Math.round(beats * BEAT * 1000)}ms"`;
  const letters = (text, from, gap = .1) => `<span class="gt-letters" aria-label="${esc(text)}">${[...text].map((char, i) => (char === " " ? " " : `<i class="gt-letter" aria-hidden="true" style="--d:${Math.round((from + i * gap) * BEAT * 1000)}ms;--n:${i}">${esc(char)}</i>`)).join("")}</span>`;

  // Le dernier moment de l'année où les deux camps étaient à égalité : le film s'y arrête.
  function splitStory(days) {
    let keur = 0;
    let ouin = 0;
    let last = -1;
    let score = 0;
    days.forEach(([, k, o], index) => {
      if (k > o) keur += 1;
      if (o > k) ouin += 1;
      if (keur === ouin && index >= days.length * .2 && index <= days.length * .8) { last = index; score = keur; }
    });
    return last > 0 ? { index: last, score } : { index: Math.floor(days.length * .45), score: 0 };
  }

  // Les scènes et leur durée, calées sur le morceau (en temps) :
  // 0-8 intro | 8-56 la batterie entre | 56-72 plus de batterie (suspense) | 72 elle revient (le gagnant) | 104-112 sortie calme.
  function buildScenes(data, { field, fx, quiet, shake }) {
    const count = (node, value) => { if (node && node.textContent !== String(value)) node.textContent = value; };
    const story = splitStory(data.days);
    const winner = data.winner === "tie" ? "" : data.winner;
    const winnerShare = winner === "keur" ? 1 : winner === "ouin" ? 0 : .5;
    const hit = (force = 1, feel = "medium") => () => { shake(force); haptic(feel); };
    const scenes = [];

    scenes.push({
      key: "question", beats: 8, night: true,
      html: `<div class="gt-peek gt-peek-keur" ${at(5)}>${face("keur")}</div><div class="gt-peek gt-peek-ouin" ${at(6)}>${face("ouin")}</div>
        <div class="gt-lines"><p class="gt-line">${letters("Chaque jour,", .2, .1)}</p><p class="gt-line gt-line-2">${letters("une seule", 2, .1)}<br />${letters("question.", 3, .1)}</p></div>`,
      enter() { field.to(.5, true); fx.rain("ballot"); },
      cues: [[5, hit(.25, "light")], [6, hit(.25, "light")]],
    });
    scenes.push({
      key: "choc", beats: 6, pulse: 1,
      html: `<div class="gt-flash"></div><div class="gt-duel">${face("keur", "gt-from-left")}${face("ouin", "gt-from-right")}</div>
        <div class="gt-versus"><b class="gt-slam" ${at(1)}>Keur keur</b><i class="gt-slam" ${at(1.5)}>ou</i><b class="gt-slam" ${at(2)}>Ouin ouin</b></div>`,
      enter() { field.to(.5); field.shove(3.2); },
      cues: [[.05, hit(1.3, "heavy")], [.1, () => { fx.ballots(9, 9, field.frontY()); }], [1, hit(.3, "light")], [2, hit(.3, "light")]],
    });

    const figures = [[data.days.length, "jours de guerre", "keur"], [data.votes.keur + data.votes.ouin, "votes", "ouin"], [data.voters, "votants", "teal"]];
    scenes.push({
      key: "chiffres", beats: 10, pulse: 1, wipe: "ouin",
      html: figures.map(([value, label, tint], i) => `<div class="gt-figure gt-tint-${tint}" ${at(i * 3)}><strong data-figure="${i}">${value}</strong><span>${label}</span></div>`).join(""),
      tick(beat, node) { figures.forEach(([value], i) => count(node.querySelector(`[data-figure="${i}"]`), Math.round(value * ease((beat - i * 3) / 1.4)))); },
      cues: [[3, hit(.6)], [6, hit(.6)]],
    });

    // Les plus présents aux urnes : la liste monte, puis le podium pousse.
    const podium = data.top.slice(0, 3);
    const rest = data.top.slice(3, 10).reverse();
    const turn = rest.length ? 7 : 1;
    const order = podium.map((_, i) => podium.length - 1 - i);
    scenes.push({
      key: "podium", beats: 16, pulse: .6, wipe: "paper",
      html: `<div class="gt-paper"></div><h2 class="gt-heading gt-rise" ${at(.1)}>Ils ont voté<br />plus que tout le monde</h2>
        ${rest.length ? `<ol class="gt-list" style="--out:${Math.round(turn * BEAT * 1000)}ms">${rest.map((person, i) => `<li ${at(.75 + i * .5)}><em>${person.rank}</em>${avatar(person)}<span><b>${esc(person.name)}</b>${splitBar(person)}</span><strong>${person.votes}</strong></li>`).reverse().join("")}</ol>` : ""}
        <div class="gt-podium">${podium.map((person, i) => `<div class="gt-step gt-step-${i + 1}" ${at(turn + .1 + order.indexOf(i))}>${avatar(person)}<b data-fit>${esc(person.name)}</b><div><em>${person.rank}</em><strong data-votes="${i}">0</strong><small>${person.votes > 1 ? "votes" : "vote"}</small>${splitBar(person)}</div></div>`).join("")}</div>
        <p class="gt-legend gt-rise" ${at(turn + 3.5)}><i></i>keur keur<u></u>ouin ouin</p>`,
      tick(beat, node) { podium.forEach((person, i) => count(node.querySelector(`[data-votes="${i}"]`), Math.round(person.votes * ease((beat - turn - .2 - order.indexOf(i)) / 1.3)))); },
      cues: [[turn + .1 + (podium.length - 1) + .25, () => { shake(.9); haptic("heavy"); fx.burst(podium[0]?.keur > podium[0]?.ouin ? "keur" : "ouin"); }]],
    });
    // La guerre, jour par jour.
    const hud = (keur, ouin) => `<div class="gt-side gt-side-keur">${face("keur")}<strong data-score="keur">${keur}</strong><small>jours gagnés</small></div>
      <div class="gt-side gt-side-ouin"><small>jours gagnés</small><strong data-score="ouin">${ouin}</strong>${face("ouin")}</div><p class="gt-date" data-date></p><div class="gt-stamp" data-stamp hidden></div>`;
    const tally = ({ from, to }) => data.days.slice(from, to + 1).reduce((sum, [, k, o]) => ({ keur: sum.keur + (k > o), ouin: sum.ouin + (o > k) }), { keur: 0, ouin: 0 });
    const bump = (node, camp) => { if (!quiet) node.querySelector(`.gt-side-${camp} .gt-face`).animate([{ transform: "scale(1)" }, { transform: `scale(1.24) rotate(${camp === "keur" ? -10 : 10}deg)` }, { transform: "scale(1)" }], { duration: 240, easing: "ease-out" }); };
    const march = (from, to, beats, secret) => {
      let index = from - 1;
      let sum = { keur: 0, ouin: 0 };
      let bumped = -1;
      return {
        reset(before) { index = from - 1; sum = { keur: 0, ouin: 0, ...before }; bumped = -1; },
        tick(beat, node) {
          const wanted = Math.min(to, from - 1 + Math.ceil(clamp(beat / beats, 0, 1) * (to - from + 1)));
          if (index >= wanted) return;
          let keur = 0;
          let ouin = 0;
          while (index < wanted) {
            index += 1;
            const [, k, o] = data.days[index];
            keur += k;
            ouin += o;
            if (k > o) sum.keur += 1;
            if (o > k) sum.ouin += 1;
          }
          node.querySelector("[data-date]").textContent = dayLabel(data.days[index][0]);
          fx.ballots(Math.min(keur, 5), Math.min(ouin, 5), field.frontY());
          const camp = keur > ouin ? "keur" : ouin > keur ? "ouin" : "";
          if (camp && !secret && beat - bumped > .3) { bumped = beat; bump(node, camp); }
          if (secret) return;
          count(node.querySelector('[data-score="keur"]'), sum.keur);
          count(node.querySelector('[data-score="ouin"]'), sum.ouin);
          const lead = sum.keur - sum.ouin;
          field.to(.5 + Math.sign(lead) * Math.sqrt(Math.min(1, Math.abs(lead) / 10)) * .27);
        },
      };
    };
    // Mois par mois ; un mois de quelques jours rejoint le suivant.
    const monthsOf = (from, to) => {
      const list = [];
      for (let i = from; i <= to; i += 1) {
        const [day, k, o] = data.days[i];
        const key = day.slice(0, 7);
        let month = list.at(-1);
        if (!month || (month.key !== key && month.to - month.from >= 3)) { month = { from: i, keur: 0, ouin: 0 }; list.push(month); }
        else if (month.key !== key) { month.keur = 0; month.ouin = 0; }
        month.key = key;
        month.to = i;
        month.name = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(dateOf(day));
        if (k > o) month.keur += 1;
        if (o > k) month.ouin += 1;
      }
      return list;
    };
    const edge = (keur, ouin) => (keur === ouin ? "égalité parfaite" : `avantage ${NAMES[keur > ouin ? "keur" : "ouin"].toLowerCase()}`);
    const acts = monthsOf(0, story.index);
    const act = 16 / acts.length;
    const runs = acts.map((month) => march(month.from, month.to, act * .62, false));
    let stamped = -1;
    scenes.push({
      key: "bataille", beats: 16, pulse: 1, battle: true, wipe: "ouin",
      html: hud(0, 0),
      enter() { runs.reduce((sum, run, i) => { run.reset(sum); return { keur: sum.keur + tally(acts[i]).keur, ouin: sum.ouin + tally(acts[i]).ouin }; }, { keur: 0, ouin: 0 }); stamped = -1; field.to(.5, true); },
      tick(beat, node) {
        const now = Math.min(acts.length - 1, Math.floor(beat / act));
        const inside = beat - now * act;
        const stamp = node.querySelector("[data-stamp]");
        for (let i = 0; i < now; i += 1) runs[i].tick(act, node);
        if (stamped < now && !stamp.hidden) stamp.hidden = true;
        runs[now].tick(inside, node);
        if (inside < act * .66 || stamped >= now) return;
        stamped = now;
        const { name, keur, ouin } = acts[now];
        stamp.innerHTML = `<small>${esc(name)}</small><b class="gt-stamp-score"><i>${keur}</i><u>${ouin}</u></b><em>${edge(keur, ouin)}</em>`;
        stamp.hidden = false;
        shake(.6);
        haptic("medium");
      },
    });

    // La basse s'arrête : égalité, puis plus personne ne sait qui mène.
    const second = march(story.index + 1, data.days.length - 1, 7.6, true);
    const resume = 4;
    scenes.push({
      key: "suspense", beats: 16, battle: true,
      html: `${hud("?", "?")}<div class="gt-curtain gt-over" ${at(resume - .35)}><div class="gt-black"></div><div class="gt-center"><p class="gt-giant">${story.score ? `${letters(String(story.score), 0)}<br />${letters("partout", .4, .08)}` : letters("Ensuite...", 0, .08)}</p><p class="gt-note gt-rise" ${at(1.5)}>${story.score ? `Le ${dayLabel(data.days[story.index][0])}, rien ne les sépare.` : "Tout peut encore basculer."}</p></div></div>
        <div class="gt-black gt-over gt-closing" ${at(11.9)}></div><div class="gt-center gt-over"><p class="gt-line-big">${letters("Et le gagnant", 12.1, .09)}<br /><span class="gt-hot">${letters("est...", 13.6, .16)}</span></p></div>`,
      enter() { second.reset(); field.to(.5, true); shake(1.2); haptic("heavy"); },
      tick(beat, node) {
        if (beat < resume - .3) return;
        second.tick(beat - resume, node);
        // Les scores sont cachés : la ligne se débat de plus en plus fort, sans rien trahir.
        const heat = clamp((beat - resume) / 8, 0, 1);
        if (beat < 11.9 && !quiet) field.to(.5 + Math.sin((beat - resume) * (1.9 + heat * 1.3)) * (.12 + heat * .25));
      },
      cues: [5, 7, 8, 9, 10, 10.5, 11, 11.5].map((beat, i) => [beat, hit(.2 + i * .1, i > 4 ? "medium" : "light")]),
    });

    // Le gagnant, sur le retour de la basse.
    const loser = winner ? other(winner) : "";
    scenes.push({
      key: `victoire gt-${winner || "egalite"}`, beats: 12, pulse: 1.8,
      html: winner ? `<div class="gt-flash"></div><div class="gt-rays" aria-hidden="true"></div><i class="gt-ring" aria-hidden="true"></i><i class="gt-ring" ${at(.5)} aria-hidden="true"></i>
        <p class="gt-crown gt-rise" ${at(2)}>Champions ${data.year}</p>
        <div class="gt-trophy">${face(winner)}</div>
        <h2 class="gt-winner"><span class="gt-slam" ${at(.75)}>Team</span><b class="gt-slam" ${at(1)}>${letters(NAMES[winner], 1, .06)}</b></h2>
        <div class="gt-result gt-rise" ${at(3)}><strong><span data-wins>0</span> jours gagnés</strong><span>contre ${data.wins[loser]} pour ${NAMES[loser].toLowerCase()}${data.wins.ties ? `, et ${many(data.wins.ties, "égalité", "égalités")}` : ""}</span><em>${data.votes[winner]} votes à ${data.votes[loser]}</em></div>
        <div class="gt-loser" aria-hidden="true">${face(loser)}</div>`
        : `<div class="gt-center"><p class="gt-giant gt-slam" ${at(0)}>Égalité</p><p class="gt-note gt-rise" ${at(2)}>Une année entière, et personne n'a cédé.</p></div>`,
      enter() { field.to(winnerShare, true); fx.rain(winner === "ouin" ? "tear" : winner === "keur" ? "heart" : ""); },
      tick(beat, node) { if (winner) count(node.querySelector("[data-wins]"), Math.round(data.wins[winner] * ease((beat - 3) / 2.2))); },
      cues: [[.08, () => { shake(1.8); haptic("success"); fx.burst(winner || "keur"); }], [1, hit(.6)], [4, () => fx.burst(winner || "ouin")], [8, () => fx.burst(winner || "keur")]],
    });

    // Ce que cachaient les points d'interrogation.
    const months = monthsOf(0, data.days.length - 1).slice(-6);
    const tallest = Math.max(1, ...months.flatMap(({ keur, ouin }) => [keur, ouin]));
    const bar = (camp, value, from) => `<span class="gt-bar gt-bar-${camp}"><i style="--w:${(value / tallest).toFixed(3)};--d:${Math.round(from * BEAT * 1000)}ms"></i><b class="gt-rise" ${at(from + .3)}>${value}</b></span>`;
    scenes.push({
      key: "mois", beats: 6, pulse: .6, wipe: "paper",
      html: `<div class="gt-paper"></div><h2 class="gt-heading gt-rise" ${at(.1)}>Les jours gagnés,<br />mois par mois</h2>
        <ul class="gt-months">${months.map(({ name, keur, ouin }, i) => `<li><em class="gt-rise" ${at(.3 + i * .5)}>${esc(name)}</em>${bar("keur", keur, .4 + i * .5)}${bar("ouin", ouin, .55 + i * .5)}</li>`).join("")}</ul>`,
      enter() { fx.clear(); },
      cues: months.map((_, i) => [.5 + i * .5, () => haptic("light")]),
    });

    const { champions } = data;
    const cards = [
      champions.keur && ["keur", "Le plus keur", champions.keur, champions.keur.value > 1 ? "votes" : "vote"],
      champions.ouin && ["ouin", "Le plus ouin", champions.ouin, champions.ouin.value > 1 ? "votes" : "vote"],
      data.streak && ["teal", "La plus longue série", data.streak, "jours d'affilée"],
      data.switcher && ["ink", "La girouette", data.switcher, "changements de camp"],
    ].filter(Boolean);
    scenes.push({
      key: "palmares", beats: 8, pulse: .8, wipe: "keur",
      html: `<div class="gt-black"></div><div class="gt-cards" data-count="${cards.length}">${cards.map(([tint, label, person, unit], i) => `<div class="gt-card-record gt-tint-${tint}" style="--d:${Math.round(i * BEAT * 1000)}ms;--from:${i % 2 ? 1 : -1}"><small>${label}</small>${avatar(person)}<b data-fit>${esc(person.name)}</b><strong>${person.value}</strong><em>${unit}</em></div>`).join("")}</div>`,
      cues: cards.slice(1).map((_, i) => [i + 1.1, hit(.5)]),
    });

    const me = data.me;
    const mine = me.keur === me.ouin ? "" : me.keur > me.ouin ? "keur" : "ouin";
    scenes.push({
      key: "toi", beats: 7, pulse: .8, wipe: "paper",
      html: me.votes ? `<div class="gt-black"></div><div class="gt-me"><p class="gt-line-big">${letters("Et toi ?", 0, .08)}</p>
          <div class="gt-me-count gt-slam" ${at(.8)}><strong data-me>0</strong><span>${me.votes > 1 ? "votes" : "vote"}</span></div>
          <div class="gt-me-bar gt-rise" ${at(1.6)}><b>${me.keur}</b>${splitBar(me)}<b>${me.ouin}</b></div>
          <p class="gt-me-team gt-rise" ${at(2.2)}>${mine ? `${face(mine)}<span>Tu es team<br /><b>${NAMES[mine].toLowerCase()}</b></span>` : "<span>Moitié keur, moitié ouin.<br /><b>Indécis</b></span>"}</p>
          <p class="gt-note gt-rise" ${at(2.8)}>${me.rank}${me.rank === 1 ? "er" : "e"} votant sur ${data.voters}${me.streak > 2 ? `<br />Ta meilleure série : ${me.streak} jours` : ""}</p></div>`
        : `<div class="gt-black"></div><div class="gt-center"><p class="gt-line-big">${letters("Et toi ?", 0, .08)}</p><p class="gt-note gt-rise" ${at(1.5)}>Aucun vote en ${data.year}.<br />Ton camp t'attend en ${data.year + 1}.</p></div>`,
      tick(beat, node) { if (me.votes) count(node.querySelector("[data-me]"), Math.round(me.votes * ease((beat - .8) / 1.3))); },
      cues: [[.8, hit(.5)]],
    });

    // Remise à zéro : les compteurs redescendent, la ligne revient au milieu.
    scenes.push({
      key: "zero", beats: 7, pulse: 1, wipe: winner || "ouin",
      html: `<div class="gt-board"><div>${face("keur")}<strong data-zero="keur">${data.wins.keur}</strong></div><div><strong data-zero="ouin">${data.wins.ouin}</strong>${face("ouin")}</div></div>
        <div class="gt-next"><b class="gt-slam" ${at(3)}>${letters(String(data.year + 1), 3, .12)}</b><span class="gt-rise" ${at(4)}>Tout repart à zéro.</span></div>`,
      enter() { field.to(winnerShare === .5 ? .5 : .5 + (winnerShare - .5) * .7, true); },
      tick(beat, node) { for (const camp of ["keur", "ouin"]) count(node.querySelector(`[data-zero="${camp}"]`), Math.round(data.wins[camp] * (1 - ease((beat - .7) / 2.2)))); },
      cues: [[.7, () => field.to(.5)], [3, () => { shake(1.2); haptic("heavy"); fx.burst("keur"); fx.burst("ouin"); }]],
    });

    let start = 0;
    for (const scene of scenes) { scene.start = start; scene.length = scene.beats * BEAT; start += scene.length; scene.cues?.sort((a, b) => a[0] - b[0]); }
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
        <div class="gt-camera" data-camera><canvas class="gt-field" aria-hidden="true"></canvas><div class="gt-view" data-view></div><canvas class="gt-fx" aria-hidden="true"></canvas></div><div class="gt-wipe" aria-hidden="true"><i></i><i></i><i></i></div>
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
    let swollen = "";
    let starting = false;
    let wiping = false;
    let turns = 0;

    // Trois bandes de papier déchiré traversent l'écran ; la scène change pendant qu'elles le couvrent.
    function wipe(tint) {
      if (quiet) return;
      wiping = true;
      turns += 1;
      const strip = $(".gt-wipe");
      strip.dataset.tint = tint;
      const way = turns % 2 ? 1 : -1;
      [...strip.children].forEach((band, i) => band.animate([{ transform: `translate3d(${-165 * way}%, 0, 0)` }, { transform: "translate3d(0, 0, 0)", offset: .46 }, { transform: "translate3d(0, 0, 0)", offset: .54 }, { transform: `translate3d(${165 * way}%, 0, 0)` }], { duration: 560, delay: i * 45, easing: "cubic-bezier(.5, .1, .5, .9)" }));
    }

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
    function show(next, smooth = false) {
      if (next >= scenes.length) return finish();
      index = clamp(next, 0, scenes.length - 1);
      const scene = scenes[index];
      // Enchaînement naturel : la musique continue. Saut au doigt : elle repart du début de la scène, toujours sur un temps.
      if (smooth) elapsed = Math.max(0, elapsed - scenes[index - 1].length);
      else { elapsed = 0; score.seek(scene.start); }
      fired = 0;
      const node = put(scene.html, scene.key);
      root.classList.toggle("is-battle", Boolean(scene.battle || scene.night));
      root.classList.toggle("is-night", Boolean(scene.night));
      if (!quiet) node.animate([{ transform: `scale(${smooth ? 1 : 1.07})` }, { transform: "scale(1)", offset: .04 }, { transform: "scale(1.022)" }], { duration: scene.length * 1000, fill: "forwards" });
      fx.rain("");
      scene.enter?.();
      wiping = false;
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
      let scene = scenes[index];
      let beatNow = 0;
      if (scene) {
        elapsed += dt;
        // L'image suit la musique : un petit écart se rattrape en douceur, un gros d'un coup.
        const heard = score.time();
        if (heard !== null) { const drift = heard - scene.start - elapsed; elapsed = Math.max(0, elapsed + (Math.abs(drift) > .12 ? drift : drift * .12)); }
        const following = scenes[index + 1];
        if (!wiping && following?.wipe && scene.length - elapsed < .26) wipe(following.wipe);
        if (elapsed >= scene.length) { show(index + 1, index + 1 < scenes.length); scene = scenes[index]; }
      }
      if (scene) {
        const beat = elapsed / BEAT;
        while (scene.cues && fired < scene.cues.length && beat >= scene.cues[fired][0]) { scene.cues[fired][1](); fired += 1; }
        scene.tick?.(beat, view.firstElementChild);
        bars.children[index].firstElementChild.style.transform = `scaleX(${Math.min(1, elapsed / scene.length)})`;
        if (scene.pulse && !quiet) beatNow = Math.exp(-(beat % 1) * 5) * scene.pulse;
      }
      const swell = (1 + beatNow * .014).toFixed(4);
      if (swell !== swollen) { swollen = swell; view.style.transform = `scale(${swell})`; }
      field.draw(dt, quiet ? 0 : beatNow * .5);
      fx.draw(dt);
    }
    function finish() {
      index = -1;
      bars.replaceChildren();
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
    async function play() {
      if (starting) return;
      starting = true;
      haptic("medium");
      await score.unlock();
      starting = false;
      if (current?.close !== close) return;
      scenes = buildScenes(data, { field, fx, quiet, shake });
      bars.innerHTML = scenes.map(({ length }) => `<i style="flex:${length.toFixed(1)}"><b></b></i>`).join("");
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
        [data] = await Promise.all([request(), Promise.race([Promise.all([font, loadImage(KEUR), loadImage(OUIN), score.load().catch(() => {})]), new Promise((done) => setTimeout(done, 5000))])]);
        if (current?.close !== close) return;
        war = { year: data.year, preview: Boolean(data.preview) };
        $(".gt-preview").hidden = !war.preview;
        if (!data.days?.length) throw new Error("aucun vote");
        [...data.top, data.champions?.keur, data.champions?.ouin].forEach((person) => { if (person?.avatar) loadImage(person.avatar); });
        put(`<div class="gt-cover"><div class="gt-poster">${face("keur")}${face("ouin")}</div><h2><span>La guerre</span><b>des teams</b></h2><p>${data.year}, le film</p>
          <button type="button" class="gt-button" data-play>Lancer le film</button><small>Une minute dix, avec le son</small></div>`, "affiche");
        $("[data-play]")?.focus({ preventScroll: true });
      } catch (error) {
        if (current?.close !== close) return;
        put(`<div class="gt-cover"><h2><b>Pas de film</b></h2><p>${error.status === 403 ? "Il n'est pas encore sorti." : error.status === 401 ? "Konnecte-toi pour le voir." : "Le serveur ne répond pas."}</p>${[401, 403].includes(error.status) ? "" : '<button type="button" class="gt-button" data-retry>Réessayer</button>'}</div>`, "affiche");
      }
    }
    current = { close, pause: setPaused, seek: (scene) => show(scene), scenes: () => scenes.map(({ key, length, start }) => ({ key, length, start })), clock: () => [elapsed + (scenes[index]?.start || 0), score.time()], index: () => index };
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
