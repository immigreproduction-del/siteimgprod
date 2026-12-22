/* Kafmonde — les soirées : le Nouvel An (31 décembre, de 23 h à 0 h 10, heure de Paris) et la soirée du vendredi à la
   Kafboîte (21 h à 22 h). Tout vient de l'horloge commune : chacun voit la même chose au même moment, sans rien demander
   au serveur. ?nouvelan : minuit tombe 20 s après l'arrivée ; ?soiree : c'est vendredi soir (pour essayer). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const query = new URLSearchParams(location.search);
  const loaded = Date.now() / 1000;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const hash = (text) => {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 100003) / 100003;
  };
  const COLORS = ["#ffd84d", "#ff7ac0", "#7fe0ff", "#b793ff", "#8dff9e", "#ff9a5c"];

  // ---------- Le Nouvel An ----------

  const SHOW = 300;      // le feu d'artifice (s)
  const CHEERS = 14;     // les verres levés
  // Le minuit du 1er janvier le plus proche (Paris est à UTC+1 en hiver) : { at, year }.
  function midnight(t) {
    if (query.has("nouvelan")) return { at: loaded + 20, year: new Date(t * 1000).getFullYear() + 1 };
    const year = new Date((t + 3600 - SHOW * 2) * 1000).getUTCFullYear() + 1;
    return { at: Date.UTC(year, 0, 1) / 1000 - 3600, year };
  }
  // Où l'on en est : secondes depuis minuit (négatif : avant), ou null hors de la soirée.
  function eve(t) {
    const { at, year } = midnight(t);
    const age = t - at;
    return age >= -3600 && age < SHOW * 2 ? { age, year } : null;
  }

  // Une fusée toutes les 0,9 s ; le bouquet, au début et à la fin.
  function rockets(age) {
    const list = [];
    const step = age < 20 || age > SHOW - 25 ? 0.4 : 0.9;
    for (let n = Math.max(0, Math.floor((age - 3.6) / step)); n * step <= age; n += 1) if (n * step < SHOW) list.push({ n: `${step}-${n}`, age: age - n * step });
    return list;
  }
  function firework(ctx, { n, age }) {
    const x = 90 + hash(`${n}x`) * 1100;
    const y = 60 + hash(`${n}y`) * 190;
    const color = COLORS[Math.floor(hash(`${n}c`) * COLORS.length)];
    const up = 0.9;
    if (age < up) {
      const u = 1 - (1 - age / up) ** 2;
      const top = 620 + (y - 620) * u;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "#fff1c2";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + 34 * (1 - u) + 6); ctx.stroke();
      return;
    }
    const u = (age - up) / 2.4;
    if (u >= 1) return;
    const size = 70 + hash(`${n}s`) * 75;
    const spread = 1 - (1 - u) ** 3;
    const rays = 22;
    // L'éclair du départ, puis des traits qui restent vifs avant de s'éteindre d'un coup.
    ctx.globalAlpha = Math.min(1, (1 - u) * 1.9);
    ctx.strokeStyle = color;
    ctx.fillStyle = "#fffbe6";
    ctx.lineWidth = 4 * (1 - u * 0.5);
    for (let i = 0; i < rays; i += 1) {
      const a = (i / rays) * TAU + hash(n);
      const r = size * spread * (i % 2 ? 1 : 0.68);
      const drop = 60 * u * u;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r + drop;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72 + drop * 0.7);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, 3 * (1 - u) + 0.5, 0, TAU); ctx.fill();
    }
    // Peint en dernier, donc sous les traits (tout le ciel se peint par-dessous) : la lueur autour.
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 1.25);
    glow.addColorStop(0, color);
    glow.addColorStop(1, `${color}00`);
    ctx.globalAlpha = 0.42 * (1 - u) ** 2;
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * 1.25, y - size * 1.25, size * 2.5, size * 2.5);
  }

  function confetti(ctx, age, k, seed = "") {
    for (let n = 0; n < (calm.matches ? 16 : 60); n += 1) {
      const speed = 75 + hash(`${seed}${n}v`) * 80;
      const y = (age * speed + hash(`${seed}${n}y`) * 780) % 780 - 40;
      const x = hash(`${seed}${n}x`) * 1280 + Math.sin(age * 1.6 + n) * 16;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(x, y);
      ctx.rotate(age * 2 + n);
      ctx.fillStyle = COLORS[n % COLORS.length];
      ctx.fillRect(-4, -2.5, 8, 5 * Math.abs(Math.cos(age * 4 + n)) + 1);
      ctx.restore();
    }
  }

  // Le milieu de ce qu'on voit (téléphone debout : la carte déborde de l'écran) et sa largeur.
  function sight(ctx) {
    const view = window.kafView;
    const ratio = ctx.getTransform().a || 1;
    return view ? { x: (view.x0 + view.x1) / 2 / ratio, w: (view.x1 - view.x0) / ratio } : { x: 640, w: 1280 };
  }
  function words(ctx, text, y, size, color = "#ffd23e") {
    const { x, w } = sight(ctx);
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.font = `700 ${size}px "Monde Oswald", Impact, sans-serif`;
    const fit = Math.min(1, (w * 0.9) / ctx.measureText(text).width);
    ctx.translate(x, y);
    ctx.scale(fit, fit);
    ctx.lineWidth = Math.max(5, size * 0.17);
    ctx.strokeStyle = "rgba(14, 8, 26, .85)";
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  // Deux verres qui se cognent au-dessus de chaque tête : tout le monde trinque.
  function glasses(ctx, x, y, age) {
    const knock = Math.max(0, Math.sin(age * 5)) * 4;
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(age * 3, (CHEERS - age) / 1.5), 0, 1);
    ctx.lineJoin = "round";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x + side * (11 - knock), y);
      ctx.rotate(-side * 0.22);
      ctx.beginPath();
      ctx.moveTo(-4.5, -11); ctx.lineTo(4.5, -11); ctx.lineTo(3, 1); ctx.lineTo(-3, 1); ctx.closePath();
      ctx.moveTo(0, 1); ctx.lineTo(0, 9); ctx.moveTo(-4, 9.5); ctx.lineTo(4, 9.5);
      ctx.fillStyle = "#ffe58a";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#1f1226";
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------- La soirée du vendredi ----------

  const PARTY = { map: "boite", day: "Fri", from: 21, until: 22 };
  const PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  let read = { m: -1, day: "", hour: 0 };
  function paris(t) {
    const m = Math.floor(t / 60);
    if (m !== read.m) {
      const parts = Object.fromEntries(PARIS.formatToParts(new Date(m * 60000)).map((p) => [p.type, p.value]));
      read = { m, day: parts.weekday, hour: Number(parts.hour) + Number(parts.minute) / 60 };
    }
    return read;
  }
  function party(t) {
    if (query.has("soiree")) return true;
    const { day, hour } = paris(t);
    return day === PARTY.day && hour >= PARTY.from && hour < PARTY.until;
  }
  function soon(t) {
    const { day, hour } = paris(t);
    return day === PARTY.day && hour >= PARTY.from - 0.25 && hour < PARTY.from;
  }

  // ---------- Branchements (app.js) ----------

  const told = new Set();
  const once = (key, run) => { if (!told.has(key)) { told.add(key); run(); } };
  let heard = -1;

  // Dans le ciel, derrière le décor (comme les événements rares).
  function sky(ctx, map, t) {
    const now = eve(t);
    if (!now || now.age < 0 || now.age > SHOW + 4 || !map || map.indoor) return;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.lineCap = "round";
    for (const rocket of rockets(now.age)) firework(ctx, rocket);
    ctx.restore();
  }

  // Par-dessus la scène. tools : { say(text, icon), flash(text, ms), sound(name, options) }.
  function front(ctx, mapId, map, t, people, tools) {
    if (!map) return;
    const now = eve(t);
    if (now) {
      const { age, year } = now;
      const left = Math.ceil(-age);
      if (left > 600) once(`${year}-23h`, () => tools.say(`Dernière heure de l'année. Rendez-vous à minuit, dehors : regarde le ciel.`, "🎆"));
      else if (left > 60) once(`${year}-10`, () => tools.say(`${year} arrive dans moins de 10 minutes. Trouve un bout de ciel.`, "🎆"));
      if (left > 10 && left <= 600) words(ctx, `${year} DANS ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`, 34, 26);
      else if (left > 0 && left <= 10) {
        const beat = 1 - (-age % 1 || 1);
        words(ctx, String(left), 210, calm.matches ? 130 : 170 - beat * 45, "#fff6d6");
        if (heard !== left) { heard = left; tools.sound("pop", { vol: 0.8 }); }
      }
      if (age >= 0) {
        if (age < 60) once(`${year}-0`, () => {
          tools.say(`Bonne année ${year} ! Le Kafmonde trinque avec toi.`, "🥂");
          tools.flash(`🥂 Bonne année ${year} !`, 6000);
          tools.sound("cloche", { vol: 1 });
          setTimeout(() => tools.sound("clink", { vol: 1 }), 900);
        });
        if (age < CHEERS) {
          for (const person of people) glasses(ctx, person.x, person.top - 26, age);
          words(ctx, `BONNE ANNÉE ${year} !`, 150, 74);
        }
        // Dedans, pas de ciel : des confettis.
        if (map.indoor && age < 40) confetti(ctx, age, clamp((40 - age) / 4, 0, 1));
        // Une détonation de temps en temps, étouffée à l'intérieur.
        const beat = Math.floor(age / 2.7);
        if (age < SHOW && heard !== `b${beat}`) { heard = `b${beat}`; tools.sound("boom", { vol: map.indoor ? 0.08 : 0.25 }); }
      }
    }
    if (soon(t)) once(`v${Math.floor(t / 86400)}-tot`, () => tools.say("La soirée du vendredi commence à 21 h à la Kafboîte.", "🪩"));
    if (party(t)) {
      once(`v${Math.floor(t / 86400)}`, () => {
        if (mapId === PARTY.map) return;
        tools.say("La soirée du vendredi a commencé. Tout le monde à la Kafboîte, jusqu'à 22 h.", "🪩");
        tools.flash("🪩 Soirée à la Kafboîte, jusqu'à 22 h", 6000);
      });
      // Toutes les 2 min, les canons à confettis : le même instant pour toute la salle.
      const age = t % 120;
      if (mapId === PARTY.map && age < 14) confetti(ctx, age, clamp(Math.min(age, (14 - age) / 3), 0, 1), Math.floor(t / 120));
    }
  }

  window.WorldSoirees = { sky, front, party, eve, map: PARTY.map };
})();
