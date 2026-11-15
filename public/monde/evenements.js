/* Kafmonde — les événements rares : de temps en temps, sur une carte, il se passe quelque chose. Des étoiles filantes
   la nuit, une pluie d'étoiles sur l'Accueil, des papillons, des lucioles, des bulles de savon, une pluie de Kafky, une
   panne de courant dans un intérieur, un chat noir qui traverse…

   Tout se tire de l'horloge commune : le temps est coupé en tranches de SLOT secondes ; pour chaque carte et chaque
   tranche, un tirage (le même chez tous) dit s'il s'y passe quelque chose, quoi, et à quel moment. Ceux qui sont là voient
   la même chose en même temps, et le tchat le signale. ?evenement=nom force un événement (pour le banc). */
(() => {
  "use strict";

  const SLOT = 600;
  const CHANCE = 0.2;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (text) => {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 100003) / 100003;
  };
  // Un nombre de 0 à 1 tiré de n et d'une clé : pour placer les étoiles, les bulles… pareil chez tous.
  const rnd = (n, key = "") => hash(`${key}·${n}`);
  const night = (h) => h >= 21.5 || h < 5.5;

  // where : "dehors" (carte sans toit), "dedans", "partout" ; when(h) : à quelle heure ; maps : seulement là ;
  // len : sa durée (s) ; sky : dessiné dans le ciel, derrière le décor ; text : la ligne du tchat.
  const EVENTS = {
    filantes: { where: "dehors", when: night, len: 45, weight: 3, sky: true, icon: "🌠", text: "Des étoiles filantes traversent le ciel…" },
    pluie: { where: "dehors", maps: ["kafville"], when: night, len: 50, weight: 6, icon: "✨", text: "Une pluie d'étoiles tombe sur l'Accueil !" },
    papillons: { where: "dehors", when: (h) => h >= 9 && h < 19, len: 45, weight: 3, icon: "🦋", text: "Une nuée de papillons passe par là." },
    lucioles: { where: "dehors", when: (h) => h >= 19 && h < 23.5, len: 50, weight: 3, icon: "✨", text: "Des lucioles s'allument." },
    bulles: { where: "partout", when: (h) => h >= 8 && h < 22, len: 35, weight: 2, icon: "🫧", text: "Des bulles de savon s'envolent… d'où ?" },
    kafky: { where: "partout", when: () => true, len: 22, weight: 1, icon: "🐷", text: "Il pleut des Kafky !" },
    panne: { where: "dedans", when: (h) => h >= 18 || h < 6, len: 18, weight: 2, icon: "💡", text: "Une panne de courant…" },
    chat: { where: "partout", flat: true, when: () => true, len: 16, weight: 2, icon: "🐈‍⬛", text: "Un chat noir traverse." },
  };

  let forced = null;
  try { forced = new URLSearchParams(location.search).get("evenement"); } catch {}

  // Ce qui se passe sur cette carte au temps t : { id, def, at (début), age }, ou null.
  function current(mapId, map, t) {
    if (!map) return null;
    const hour = window.WorldSky?.parisHour?.(t) ?? 12;
    if (forced && EVENTS[forced]) {
      const def = EVENTS[forced];
      // Au banc : il commence 6 s après l'arrivée, et recommence.
      const start = (started ??= t + 6);
      const age = (t - start) % (def.len + 8);
      return age >= 0 && age < def.len ? { id: forced, def, at: t - age, age } : null;
    }
    const slot = Math.floor(t / SLOT);
    for (const s of [slot, slot - 1]) {
      if (hash(`${mapId}·${s}·ici`) >= CHANCE) continue;
      const fits = Object.entries(EVENTS).filter(([, def]) => okHere(def, mapId, map) && def.when(window.WorldSky?.parisHour?.(s * SLOT + SLOT / 2) ?? hour));
      if (!fits.length) continue;
      let pick = hash(`${mapId}·${s}·quoi`) * fits.reduce((sum, [, def]) => sum + def.weight, 0);
      let found = fits[0];
      for (const entry of fits) { pick -= entry[1].weight; if (pick <= 0) { found = entry; break; } }
      const [id, def] = found;
      const at = s * SLOT + hash(`${mapId}·${s}·quand`) * (SLOT - def.len - 5);
      const age = t - at;
      if (age >= 0 && age < def.len) return { id, def, at, age };
    }
    return null;
  }
  let started;
  const okHere = (def, mapId, map) => (!def.flat || !map.depth) && (!def.maps || def.maps.includes(mapId)) && (def.where === "partout" || (def.where === "dedans") === Boolean(map.indoor)) && !map.still && !map.drawsPeople;

  // La force de l'événement : il monte, tient, et s'éteint.
  const envelope = (age, len) => clamp(Math.min(age / 2.5, (len - age) / 3), 0, 1);

  // ---------- Les dessins ----------

  function filantes(ctx, age, k) {
    // Une étoile filante toutes les ~1,6 s : une traînée qui file en diagonale et s'éteint.
    for (let n = Math.floor((age - 1.2) / 1.6); n <= Math.floor(age / 1.6); n += 1) {
      if (n < 0) continue;
      const u = (age - n * 1.6) / 1.2;
      if (u < 0 || u > 1) continue;
      const x = 120 + rnd(n, "fx") * 1000, y = 30 + rnd(n, "fy") * 200, dir = rnd(n, "fd") < 0.5 ? 1 : -1;
      const len = 120 + rnd(n, "fl") * 120;
      const hx = x + dir * u * 420, hy = y + u * 170;
      const grad = ctx.createLinearGradient(hx, hy, hx - dir * len, hy - len * 0.4);
      grad.addColorStop(0, `rgba(255, 250, 220, ${k * (1 - u * 0.6)})`);
      grad.addColorStop(1, "rgba(255, 250, 220, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - dir * len, hy - len * 0.4); ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 240, ${k})`;
      ctx.beginPath(); ctx.arc(hx, hy, 2.6, 0, TAU); ctx.fill();
    }
  }

  function star(ctx, x, y, r, spin) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = spin + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  function pluie(ctx, age, k, t) {
    filantes(ctx, age * 1.6, k);
    // Des étoiles dorées qui tombent doucement en tournant, et scintillent.
    for (let n = 0; n < 46; n += 1) {
      const fall = 70 + rnd(n, "pv") * 70;
      const y = ((age * fall + rnd(n, "py") * 820) % 820) - 60;
      const x = rnd(n, "px") * 1280 + Math.sin(age * 0.9 + n) * 18;
      const r = 6 + rnd(n, "pr") * 8;
      ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(t * 6 + n * 1.7));
      star(ctx, x, y, r, age * (rnd(n, "ps") - 0.5) * 3);
      ctx.fillStyle = n % 3 ? "#ffe56b" : "#fff6c8";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(120, 80, 10, .7)";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function papillons(ctx, age, k, t) {
    const colors = ["#ff8fc6", "#ffd84d", "#8fd3ff", "#b48bff", "#ff9f5a"];
    for (let n = 0; n < 14; n += 1) {
      const dir = n % 2 ? 1 : -1;
      const speed = 38 + rnd(n, "bv") * 30;
      const span = 1280 + 200;
      const x = dir > 0 ? ((age * speed + rnd(n, "bx") * span) % span) - 100 : 1380 - ((age * speed + rnd(n, "bx") * span) % span);
      const y = 140 + rnd(n, "by") * 380 + Math.sin(age * 1.7 + n) * 34;
      const flap = Math.abs(Math.sin(t * 14 + n));
      ctx.save();
      ctx.globalAlpha = k;
      ctx.translate(x, y);
      ctx.scale(dir, 1);
      ctx.fillStyle = colors[n % colors.length];
      ctx.strokeStyle = "#2a1a30";
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 5 * flap, -3, 6 * flap + 1, 7, side * 0.5, 0, TAU);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(side * 4 * flap, 4, 4 * flap + 1, 4.5, -side * 0.4, 0, TAU);
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = "#2a1a30";
      ctx.fillRect(-1, -6, 2, 12);
      ctx.restore();
    }
  }

  function lucioles(ctx, age, k, t) {
    for (let n = 0; n < 36; n += 1) {
      const x = rnd(n, "lx") * 1280 + Math.sin(t * 0.4 + n * 2.1) * 40;
      const y = 300 + rnd(n, "ly") * 360 + Math.sin(t * 0.7 + n) * 22;
      const glow = Math.max(0, Math.sin(t * (1.2 + rnd(n, "lp")) + n * 3));
      if (glow < 0.05) continue;
      ctx.globalAlpha = k * glow;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
      g.addColorStop(0, "rgba(240, 255, 150, 1)");
      g.addColorStop(0.3, "rgba(200, 255, 90, .55)");
      g.addColorStop(1, "rgba(200, 255, 90, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bulles(ctx, age, k, t) {
    for (let n = 0; n < 26; n += 1) {
      const rise = 40 + rnd(n, "uv") * 40;
      const born = rnd(n, "ub") * 14;
      const life = (age - born) % 14;
      if (life < 0) continue;
      const y = 700 - life * rise;
      if (y < -30) continue;
      const x = 200 + rnd(n, "ux") * 880 + Math.sin(life * 1.4 + n) * 26;
      const r = 7 + rnd(n, "ur") * 10;
      ctx.globalAlpha = k * clamp(life / 0.6, 0, 1);
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = "rgba(200, 235, 255, .16)";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = `hsla(${(t * 60 + n * 40) % 360}, 90%, 80%, .8)`;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU);
      ctx.fillStyle = "rgba(255, 255, 255, .8)";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function kafky(ctx, age, k, t, map) {
    const image = window.WorldMaps?.IMG?.kafky;
    for (let n = 0; n < 18; n += 1) {
      const drop = rnd(n, "kd") * (22 - 6);
      const life = age - drop;
      if (life < 0) continue;
      const x = 80 + rnd(n, "kx") * 1120;
      const floor = window.WorldHabitants?.floorAt(map, x) ?? 690;
      // Il tombe, rebondit deux fois au sol, puis s'efface.
      const g = 900;
      const fallT = Math.sqrt(2 * (floor + 40) / g);
      let y;
      if (life < fallT) y = -40 + 0.5 * g * life * life;
      else {
        const b = life - fallT, v = g * fallT * 0.38, bounce = (2 * v) / g;
        const bb = b % bounce;
        y = floor - (v * bb - 0.5 * g * bb * bb) * (b < bounce ? 1 : b < bounce * 2 ? 0.4 : 0);
      }
      const fade = clamp((fallT + 3 - life) / 0.8, 0, 1);
      const size = 30 + rnd(n, "ks") * 14;
      ctx.globalAlpha = k * fade;
      ctx.save();
      ctx.translate(x, y - size / 2);
      ctx.rotate(Math.sin(life * 5 + n) * 0.3);
      if (image) ctx.drawImage(image, -size / 2, -size / 2, size, size);
      else { ctx.fillStyle = "#ff9fc0"; ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function panne(ctx, age, k) {
    // Ça grésille, puis le noir presque complet, quelques clignotements, et la lumière revient.
    const flicker = age < 2.5 ? (Math.sin(age * 37) > 0.2 ? 0.7 : 0.05) : age > 14 ? (Math.sin(age * 41) > 0 ? 0.75 : 0.1) : 0.82;
    ctx.fillStyle = `rgba(4, 4, 14, ${flicker * k})`;
    ctx.fillRect(-10, -10, 1300, 740);
  }

  function chat(ctx, age, k, t, map) {
    // Il longe le sol des habitants (window.WorldHabitants.lane), d'un bout à l'autre, et s'efface aux deux bouts.
    const lane = window.WorldHabitants?.lane(map) || groundLane(map);
    if (!lane) return;
    const dir = rnd(Math.floor(t / SLOT), "cd") < 0.5 ? 1 : -1;
    const span = lane.x2 - lane.x1 + 120;
    const u = clamp(age / 16, 0, 1);
    const x = dir > 0 ? lane.x1 - 60 + u * span : lane.x2 + 60 - u * span;
    const y = lane.at(clamp(x, lane.x1, lane.x2));
    const step = Math.sin(age * 12);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 3, (x - lane.x1 + 60) / 50, (lane.x2 + 60 - x) / 50);
    if (ctx.globalAlpha <= 0) { ctx.restore(); return; }
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = "#151018";
    ctx.strokeStyle = "#000";
    // Les pattes, le corps, la queue en l'air, la tête et ses oreilles, deux yeux jaunes.
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#151018";
    ctx.beginPath();
    for (const [px, ph] of [[-14, 0], [-8, Math.PI], [10, Math.PI], [16, 0]]) { ctx.moveTo(px, -12); ctx.lineTo(px + Math.sin(age * 12 + ph) * 4, 0); }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -17, 22, 9, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-20, -20); ctx.quadraticCurveTo(-34, -30 + step * 2, -30, -46); ctx.stroke();
    ctx.beginPath(); ctx.arc(24, -26, 9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -31); ctx.lineTo(19, -41); ctx.lineTo(25, -34); ctx.moveTo(26, -34); ctx.lineTo(31, -41); ctx.lineTo(32, -30); ctx.fill();
    ctx.fillStyle = "#ffd93b";
    ctx.beginPath(); ctx.ellipse(26, -27, 1.8, 2.4, 0, 0, TAU); ctx.ellipse(31, -27, 1.6, 2.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Un sol pour le chat là où il n'y a pas d'habitants : le même calcul, sur n'importe quelle carte de plain-pied.
  const groundLane = (map) => {
    if (!map || map.depth) return null;
    const y = (x) => window.WorldHabitants?.floorAt(map, x) ?? 690;
    return { x1: 60, x2: 1220, at: y };
  };

  const DRAW = { filantes, pluie, papillons, lucioles, bulles, kafky, panne, chat };

  // Le ciel : dessiné en destination-over juste avant le ciel du jeu (WorldSky.backdrop), il n'apparaît que là où le décor
  // laisse voir le ciel.
  function sky(ctx, mapId, map, t) {
    const ev = current(mapId, map, t);
    if (!ev || !ev.def.sky) return;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    DRAW[ev.id](ctx, ev.age, envelope(ev.age, ev.def.len), t, null);
    ctx.restore();
  }

  // Tout le reste, par-dessus la scène (avant les pseudos). Et la ligne du tchat, une fois par événement.
  let told = "";
  function front(ctx, mapId, map, t, say) {
    const ev = current(mapId, map, t);
    if (!ev) return;
    const key = `${mapId}·${Math.round(ev.at)}`;
    if (told !== key) {
      told = key;
      if (ev.age < ev.def.len - 4) say?.(ev.def.text, ev.def.icon);
    }
    if (ev.def.sky) return;
    ctx.save();
    DRAW[ev.id](ctx, ev.age, envelope(ev.age, ev.def.len), t, map);
    ctx.restore();
  }

  window.WorldEvenements = { current, sky, front, EVENTS };
})();
