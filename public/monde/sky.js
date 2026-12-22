/* Monde 2D — le ciel à l'heure réelle. Le soleil se lève à gauche, passe haut l'été et bas l'hiver,
   se couche derrière le décor ; la nuit, la lune (avec sa vraie phase) prend le relais avec les étoiles.
   app.js dessine le décor, pose le voile de la nuit dessus (WorldSky.veil), puis peint le ciel derrière
   tout (WorldSky.backdrop) : il n'apparaît que là où le décor laisse voir le ciel.
   ?heure=21.5 dans l'adresse fixe l'heure de départ (pratique pour voir la nuit en plein jour). */
(() => {
  "use strict";

  const Ink = window.Ink;
  const { INK, paint } = Ink;
  const W = 1280;
  const H = 720;
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // ---------- L'heure ----------

  const forced = Number.parseFloat(new URLSearchParams(location.search).get("heure"));
  const started = Date.now();
  function localHours(date) {
    if (Number.isFinite(forced)) return (forced + (date - started) / 3600000) % 24;
    return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  }

  // Durée du jour selon la saison (latitude de la France : ~8 h en décembre, ~16 h en juin),
  // midi solaire vers 12 h 50 en hiver et 13 h 50 à l'heure d'été.
  function daylight(date) {
    const start = new Date(date.getFullYear(), 0, 1);
    const day = (date - start) / 86400000;
    const length = 12 + 4 * Math.sin((TAU * (day - 80)) / 365);
    const january = new Date(date.getFullYear(), 0, 1).getTimezoneOffset();
    const july = new Date(date.getFullYear(), 6, 1).getTimezoneOffset();
    const summerTime = date.getTimezoneOffset() < Math.max(january, july);
    const noon = 12.85 + (summerTime ? 1 : 0);
    return { rise: noon - length / 2, set: noon + length / 2, length };
  }

  // Phase de la lune : 0 nouvelle, 0,5 pleine (d'après une nouvelle lune connue).
  function moonPhase(date) {
    const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
    return (((days / 29.530588) % 1) + 1) % 1;
  }

  let cache = null;
  let prete = null;
  // Le ciel d'une autre heure (state(quand)), le temps de f : les aperçus du Kafmétéo.
  function pour(ciel, f) { prete = ciel; try { return f(); } finally { prete = null; } }
  // quand (ms) : le ciel d'une autre heure (les prévisions du Kafmétéo) ; sans lui, celui de maintenant.
  function state(quand) {
    if (prete && !quand) return prete;
    const moment = Date.now();
    if (!quand && cache && moment - cache.at < 1000) return cache;
    const date = new Date(quand || moment);
    const hour = localHours(date);
    const { rise, set, length } = daylight(date);
    const season = clamp((length - 8) / 8, 0, 1);
    // Hauteur du soleil, de -1 (minuit) à 1 (midi), et où il en est de sa course.
    let altitude;
    let dayProgress = -1;
    let nightProgress = -1;
    if (hour >= rise && hour <= set) {
      dayProgress = (hour - rise) / length;
      altitude = Math.sin(dayProgress * Math.PI);
    } else {
      const night = 24 - length;
      nightProgress = (((hour - set) % 24) + 24) % 24 / night;
      altitude = -Math.sin(nightProgress * Math.PI);
    }
    const horizon = 470;
    // La course : de bord à bord, sommet plus haut l'été.
    const arc = (progress, peak) => ({ x: lerp(50, W - 50, progress), y: horizon - Math.sin(progress * Math.PI) * (horizon - peak) });
    // Avant le lever et après le coucher, le soleil reste un peu sous l'horizon (pour la lueur).
    const sunProgress = dayProgress >= 0 ? dayProgress : nightProgress < 0.5 ? 1 + nightProgress * 0.2 : -(1 - nightProgress) * 0.2;
    const sun = arc(sunProgress, lerp(190, 64, season));
    if (dayProgress < 0) sun.y = horizon + (1 - Math.cos(Math.min(1, Math.abs(altitude) * 4) * Math.PI / 2)) * 120;
    const moon = nightProgress >= 0 ? arc(nightProgress, lerp(80, 150, season)) : null;
    const ciel = {
      at: moment,
      hour,
      altitude,
      light: smooth(-0.14, 0.22, altitude),
      warm: altitude > -0.16 ? Math.exp(-(((altitude - 0.03) / 0.11) ** 2)) : 0,
      sun,
      moon,
      phase: moonPhase(date),
    };
    if (!quand) cache = ciel;
    return ciel;
  }

  // ---------- Couleurs ----------

  const hex = (value) => [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
  const css = ([r, g, b], a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
  // Quatre teintes du haut vers le bas (0, 45 %, 80 %, 100 % de la hauteur du ciel).
  const NIGHT = ["#070b26", "#121a48", "#232a62", "#2f3470"].map(hex);
  const TWILIGHT = ["#18225e", "#4b3f8c", "#b4588a", "#ff8a62"].map(hex);
  const GOLDEN = ["#3a66c8", "#8fa6e6", "#ffb88a", "#ffd69a"].map(hex);
  const DAY = ["#2f8fff", "#6cc4ff", "#bfe8ff", "#ffe7b0"].map(hex);

  function palette(alt, day) {
    if (alt < -0.18) return NIGHT;
    if (alt < -0.04) return NIGHT.map((c, i) => mix(c, TWILIGHT[i], smooth(-0.18, -0.04, alt)));
    if (alt < 0.07) return TWILIGHT.map((c, i) => mix(c, GOLDEN[i], smooth(-0.04, 0.07, alt)));
    return GOLDEN.map((c, i) => mix(c, day[i], smooth(0.07, 0.32, alt)));
  }

  // ---------- Dessin ----------

  // Le voile du soir et de la nuit, posé sur le décor seulement (source-atop).
  // ownNight : la part de la nuit que la carte peint elle-même (0 à 1, ou true pour toute).
  function veil(ctx, ownNight = 0) {
    const s = state();
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    if (s.warm > 0.02) {
      ctx.fillStyle = `rgba(255, 118, 70, ${0.2 * s.warm})`;
      ctx.fillRect(0, 0, W, H);
    }
    const dark = 1 - s.light;
    const veiled = dark * (1 - Number(ownNight));
    if (veiled > 0.01) {
      ctx.fillStyle = `rgba(10, 14, 46, ${0.6 * veiled})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  const STARS = Array.from({ length: 90 }, (_, i) => {
    const random = Ink.seeded(900 + i);
    return [random() * W, random() * 420, 0.6 + random() * 1.5, random() * TAU];
  });

  // ---------- Les étoiles ----------
  // Deux dessins, faits une fois sur un calque : la petite étoile, un point rond et doux dans sa lueur ; la grande, une
  // étincelle à quatre branches aux flancs creusés (comme ✦), avec quatre petites pointes en biais, une lueur et un
  // cœur blanc. Teintes : blanc chaud, or pâle, bleu pâle, rose pâle.
  const TINTS = { white: "255, 250, 238", gold: "255, 228, 160", blue: "205, 222, 255", pink: "255, 210, 236" };
  const starSprites = {};
  function starCanvas(size) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    return canvas;
  }
  function sparkleSprite(tint) {
    const key = `sparkle-${tint}`;
    if (starSprites[key]) return starSprites[key];
    const S = 96, c = S / 2;
    const canvas = starCanvas(S);
    const g = canvas.getContext("2d");
    const rgb = TINTS[tint] || TINTS.white;
    const glow = g.createRadialGradient(c, c, 0, c, c, c);
    glow.addColorStop(0, `rgba(${rgb}, .55)`);
    glow.addColorStop(0.18, `rgba(${rgb}, .22)`);
    glow.addColorStop(0.5, `rgba(${rgb}, .06)`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    // Une étincelle : quatre pointes reliées par des courbes qui rentrent vers le centre.
    const sparkle = (long, waist, rot) => {
      g.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const a = rot + (i * Math.PI) / 2;
        const b = a + Math.PI / 2;
        const tip = [c + Math.cos(a) * long, c + Math.sin(a) * long];
        const next = [c + Math.cos(b) * long, c + Math.sin(b) * long];
        const mid = a + Math.PI / 4;
        if (!i) g.moveTo(...tip);
        g.quadraticCurveTo(c + Math.cos(mid) * waist, c + Math.sin(mid) * waist, ...next);
      }
      g.closePath();
    };
    // Les petites pointes en biais, plus pâles.
    sparkle(c * 0.42, c * 0.05, Math.PI / 4);
    g.fillStyle = `rgba(${rgb}, .45)`;
    g.fill();
    sparkle(c * 0.8, c * 0.07, 0);
    const body = g.createRadialGradient(c, c, 0, c, c, c * 0.8);
    body.addColorStop(0, "rgba(255, 255, 255, 1)");
    body.addColorStop(0.35, `rgba(${rgb}, .95)`);
    body.addColorStop(1, `rgba(${rgb}, .5)`);
    g.fillStyle = body;
    g.fill();
    const core = g.createRadialGradient(c, c, 0, c, c, c * 0.16);
    core.addColorStop(0, "rgba(255, 255, 255, 1)");
    core.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = core;
    g.fillRect(0, 0, S, S);
    return (starSprites[key] = canvas);
  }
  function dotSprite(tint) {
    const key = `dot-${tint}`;
    if (starSprites[key]) return starSprites[key];
    const S = 32, c = S / 2;
    const canvas = starCanvas(S);
    const g = canvas.getContext("2d");
    const rgb = TINTS[tint] || TINTS.white;
    const glow = g.createRadialGradient(c, c, 0, c, c, c);
    glow.addColorStop(0, "rgba(255, 255, 255, 1)");
    glow.addColorStop(0.16, `rgba(${rgb}, .95)`);
    glow.addColorStop(0.3, `rgba(${rgb}, .35)`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = glow;
    g.fillRect(0, 0, S, S);
    return (starSprites[key] = canvas);
  }
  // Une étoile en (x, y). size : sa demi-taille à l'écran (une grande étoile fait 6 à 16) ; sparkle : l'étincelle
  // (sinon le point doux) ; rot : un léger penché.
  function drawStar(ctx, x, y, size, alpha, { sparkle = false, tint = "white", rot = 0 } = {}) {
    if (alpha <= 0.01 || size <= 0) return;
    const sprite = sparkle ? sparkleSprite(tint) : dotSprite(tint);
    ctx.save();
    ctx.globalAlpha *= clamp(alpha, 0, 1);
    if (rot) {
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.drawImage(sprite, -size, -size, size * 2, size * 2);
    } else ctx.drawImage(sprite, x - size, y - size, size * 2, size * 2);
    ctx.restore();
  }
  // La Voie lactée, peinte une fois sur un calque net (pleine résolution) : une écharpe qui suit une courbe douce, faite
  // de nuages de lumière bleutés, lavande et un peu roses, coupée en son milieu par une veine sombre de poussière (la
  // « grande faille »), et surtout des milliers de petites étoiles, serrées au cœur de la bande et clairsemées sur les
  // bords, avec quelques nœuds plus brillants et quelques étincelles.
  // band : { w, h, from: [x, y], to: [x, y], bend (le creux de la courbe, en px), width (la demi-largeur), seed }.
  function milkyWay({ w = W, h = 420, from = [0, 400], to = [W, 40], bend = 60, width = 90, seed = 7 } = {}) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    const random = Ink.seeded(seed);
    const gauss = () => (random() + random() + random() - 1.5) / 1.5;   // de -1 à 1, serré au milieu
    const [x0, y0] = from, [x1, y1] = to;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;   // la perpendiculaire
    // Un point de la bande : u le long (0 → 1), v en travers (-1 → 1) ; la bande enfle au milieu et s'effile aux bouts.
    const at = (u, v) => {
      const sag = Math.sin(u * Math.PI) * bend;
      const wide = width * (0.55 + 0.45 * Math.sin(u * Math.PI)) * (1 + 0.18 * Math.sin(u * 9 + seed));
      return [x0 + (x1 - x0) * u + nx * (sag + v * wide), y0 + (y1 - y0) * u + ny * (sag + v * wide), wide];
    };
    // Les nuages de lumière.
    const CLOUDS = ["170, 180, 255", "200, 175, 255", "235, 190, 245", "185, 215, 255"];
    for (let i = 0; i < 90; i += 1) {
      const u = random();
      const [x, y, wide] = at(u, gauss() * 0.5);
      const r = wide * (0.5 + random() * 0.7);
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${CLOUDS[i % CLOUDS.length]}, ${0.05 + random() * 0.05})`);
      glow.addColorStop(1, `rgba(${CLOUDS[i % CLOUDS.length]}, 0)`);
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // La veine sombre : des taches sombres qui mangent un peu de la lueur, juste à côté du milieu.
    g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 46; i += 1) {
      const u = 0.08 + random() * 0.84;
      const [x, y, wide] = at(u, 0.12 + gauss() * 0.12);
      const r = wide * (0.14 + random() * 0.18);
      const dark = g.createRadialGradient(x, y, 0, x, y, r);
      dark.addColorStop(0, "rgba(0, 0, 0, .45)");
      dark.addColorStop(1, "rgba(0, 0, 0, 0)");
      g.fillStyle = dark;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
    // La poussière d'étoiles : des points nets, serrés au cœur de la bande.
    for (let i = 0; i < 2600; i += 1) {
      const u = random();
      const v = gauss();
      const [x, y] = at(u, v);
      const core = 1 - Math.abs(v);
      const r = random() < 0.85 ? 0.45 + random() * 0.35 : 0.8 + random() * 0.5;
      const tint = random();
      g.fillStyle = `rgba(${tint < 0.15 ? "255, 226, 190" : tint < 0.3 ? "210, 225, 255" : "250, 248, 255"}, ${(0.25 + random() * 0.55) * (0.45 + 0.55 * core)})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // Quelques nœuds plus brillants, et des étincelles.
    for (let i = 0; i < 26; i += 1) {
      const [x, y] = at(random(), gauss() * 0.6);
      drawStar(g, x, y, 2.5 + random() * 2.5, 0.55 + random() * 0.4, { tint: random() < 0.3 ? "blue" : "white" });
    }
    for (let i = 0; i < 6; i += 1) {
      const [x, y] = at(0.1 + random() * 0.8, gauss() * 0.7);
      drawStar(g, x, y, 4 + random() * 3, 0.85, { sparkle: true, tint: random() < 0.4 ? "gold" : "white", rot: (random() - 0.5) * 0.3 });
    }
    return canvas;
  }

  const tintOf = (phase) => (phase < 0.9 ? "white" : phase < 1.5 ? "gold" : phase < 2 ? "blue" : phase < 2.3 ? "pink" : "white");

  // Le ciel, peint derrière ce qui est déjà dessiné (destination-over) : soleil ou lune, étoiles, dégradé.
  // sky = { colors: [4 teintes de jour], bottom: hauteur du dégradé } (facultatif, propre à chaque carte).
  function backdrop(ctx, t, sky = {}) {
    const s = state();
    const colors = palette(s.altitude, sky.colors ? sky.colors.map(hex) : DAY);
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    // Du plus proche au plus loin, puisqu'on peint par-dessous.
    if (s.altitude > -0.2) drawSun(ctx, t, s);
    if (s.moon) drawMoon(ctx, t, s);
    const stars = (1 - s.light) ** 1.6;
    if (stars > 0.02) {
      shootingStar(ctx, t, stars);
      for (const [x, y, r, phase] of STARS) {
        const twinkle = Math.abs(Math.sin(t * 0.8 + phase));
        const a = stars * (0.35 + 0.65 * twinkle) * (1 - y / 520);
        // Les plus grosses : une étincelle qui grandit quand elle brille ; les autres, un point doux.
        if (r > 1.75) drawStar(ctx, x, y, (5 + (r - 1.75) * 9) * (0.75 + 0.4 * twinkle), a, { sparkle: true, tint: tintOf(phase), rot: Math.sin(phase) * 0.12 });
        else drawStar(ctx, x, y, 2 + r * 1.6, a, { tint: tintOf(phase) });
      }
    }
    // Lueur du soleil bas sur l'horizon.
    if (s.warm > 0.02) {
      const glow = ctx.createRadialGradient(clamp(s.sun.x, 0, W), 470, 10, clamp(s.sun.x, 0, W), 470, 520);
      glow.addColorStop(0, `rgba(255, 170, 90, ${0.55 * s.warm})`);
      glow.addColorStop(1, "rgba(255, 150, 90, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }
    const bottom = sky.bottom || 560;
    const gradient = ctx.createLinearGradient(0, 0, 0, bottom);
    [0, 0.45, 0.8, 1].forEach((stop, i) => gradient.addColorStop(stop, css(colors[i])));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // Une étoile filante toutes les 23 s environ, d'un bord ou de l'autre.
  const FLIGHT = 1.5;
  function shootingStar(ctx, t, alpha) {
    const lap = t % 23;
    if (lap > FLIGHT) return;
    const random = Ink.seeded(Math.floor(t / 23));
    const dir = random() < 0.5 ? 1 : -1;
    const x0 = dir > 0 ? 160 + random() * 640 : 480 + random() * 640;
    const y0 = 40 + random() * 120;
    const angle = 0.32 + random() * 0.2;
    meteor(ctx, { x: x0, y: y0, dx: dir * Math.cos(angle), dy: Math.sin(angle), travel: 380, len: 150 + random() * 60, k: lap / FLIGHT, alpha, seed: Math.floor(t / 23), t, under: true });
  }

  // Une étoile filante, au moment k (0 → 1) de son vol : une tête qui brille (halo, cœur blanc, petite étoile à quatre
  // branches), une traînée qui s'affine et passe du blanc à l'or puis au rose, et quelques paillettes qu'elle sème.
  // Elle part vite et ralentit en s'éteignant ; la traînée pousse au départ au lieu d'apparaître d'un coup.
  // under : on peint par-dessous (destination-over) : l'ordre des couches est retourné.
  function meteor(ctx, { x, y, dx, dy, travel = 380, len = 170, k, alpha = 1, seed = 0, t = 0, under = false, size = 1 }) {
    if (k <= 0 || k >= 1 || alpha <= 0.01) return;
    const go = 1 - (1 - k) ** 2.2;
    const hx = x + dx * travel * go;
    const hy = y + dy * travel * go;
    const a = alpha * Math.min(1, k / 0.08) * Math.min(1, (1 - k) / 0.45);
    const tail = len * size * Math.min(1, 0.25 + k / 0.3) * (1 - 0.35 * k);
    const tx = hx - dx * tail;
    const ty = hy - dy * tail;
    const px = -dy, py = dx;   // la perpendiculaire, pour la largeur
    const layers = [];
    // La traînée : un fuseau, large près de la tête, en pointe au bout ; un voile plus large autour.
    const wedge = (width, stops) => () => {
      const g = ctx.createLinearGradient(hx, hy, tx, ty);
      for (const [at, color] of stops) g.addColorStop(at, color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(hx + px * width, hy + py * width);
      ctx.quadraticCurveTo(hx - dx * tail * 0.35 + px * width * 0.55, hy - dy * tail * 0.35 + py * width * 0.55, tx, ty);
      ctx.quadraticCurveTo(hx - dx * tail * 0.35 - px * width * 0.55, hy - dy * tail * 0.35 - py * width * 0.55, hx - px * width, hy - py * width);
      ctx.arc(hx, hy, width, Math.atan2(-py, -px), Math.atan2(py, px), dx * py - dy * px > 0);
      ctx.closePath();
      ctx.fill();
    };
    layers.push(wedge(9 * size, [[0, `rgba(255, 214, 120, ${0.22 * a})`], [0.4, `rgba(255, 140, 210, ${0.12 * a})`], [1, "rgba(160, 120, 255, 0)"]]));
    layers.push(wedge(3.4 * size, [[0, `rgba(255, 255, 248, ${a})`], [0.18, `rgba(255, 232, 150, ${0.85 * a})`], [0.55, `rgba(255, 150, 205, ${0.4 * a})`], [1, "rgba(190, 140, 255, 0)"]]));
    // Les paillettes semées derrière : elles restent sur place, tombent un peu et s'éteignent.
    layers.push(() => {
      for (let i = 0; i < 7; i += 1) {
        const r = Ink.seeded(seed * 31 + i);
        const born = 0.08 + r() * 0.7;
        if (k < born) continue;
        const life = (k - born) / 0.35;
        if (life >= 1) continue;
        const at = 1 - (1 - born) ** 2.2;
        const sx = x + dx * travel * at + px * (r() - 0.5) * 10 * size;
        const sy = y + dy * travel * at + py * (r() - 0.5) * 10 * size + life * 14 * size;
        const s = (1.1 + r() * 1.3) * size * (1 - life * 0.6);
        ctx.fillStyle = `rgba(255, 228, 150, ${a * (1 - life) * (0.6 + 0.4 * Math.sin(t * 30 + i))})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy - s * 2);
        ctx.lineTo(sx + s * 0.5, sy - s * 0.5);
        ctx.lineTo(sx + s * 2, sy);
        ctx.lineTo(sx + s * 0.5, sy + s * 0.5);
        ctx.lineTo(sx, sy + s * 2);
        ctx.lineTo(sx - s * 0.5, sy + s * 0.5);
        ctx.lineTo(sx - s * 2, sy);
        ctx.lineTo(sx - s * 0.5, sy - s * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    });
    // La tête : un halo doré, la petite étoile à quatre branches qui scintille, le cœur blanc.
    layers.push(() => {
      const halo = ctx.createRadialGradient(hx, hy, 0, hx, hy, 18 * size);
      halo.addColorStop(0, `rgba(255, 250, 225, ${0.75 * a})`);
      halo.addColorStop(0.35, `rgba(255, 215, 120, ${0.35 * a})`);
      halo.addColorStop(1, "rgba(255, 190, 120, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(hx - 18 * size, hy - 18 * size, 36 * size, 36 * size);
    });
    layers.push(() => {
      const s = (7 + Math.sin(t * 18 + seed) * 1.5) * size;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(t * 2 + seed);
      ctx.fillStyle = `rgba(255, 255, 245, ${0.9 * a})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const r = i % 2 ? s * 0.16 : s;
        const an = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    layers.push(() => {
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.3 * size, 0, TAU);
      ctx.fill();
    });
    ctx.save();
    for (const layer of under ? layers.reverse() : layers) layer();
    ctx.restore();
  }

  // ---------- Le soleil et la lune (v2) ----------
  // Peints par-dessous (destination-over, voir backdrop) : chaque fonction dessine du plus proche au plus loin.
  // Les formes sont mises en cache (Ink.sprite) ; seuls bougent la rotation, la respiration et les reflets.

  // Un disque en volume : dégradé de la lumière (en haut à gauche) vers le bord, ombre propre en bas à droite,
  // contour encré.
  function roundBody(g, r, { light, mid, edge, shade, ink, line = 3 }) {
    const body = g.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.05, 0, 0, r * 1.05);
    body.addColorStop(0, light);
    body.addColorStop(0.55, mid);
    body.addColorStop(1, edge);
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fillStyle = body;
    g.fill();
    g.save();
    g.clip();
    const own = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.7, -r * 0.3, -r * 0.3, r * 1.75);
    own.addColorStop(0, "rgba(0, 0, 0, 0)");
    own.addColorStop(1, shade);
    g.fillStyle = own;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    g.lineWidth = line;
    g.strokeStyle = ink;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  // Le reflet brillant : une goutte de lumière et son petit point.
  function shine(g, x, y, rx, ry, a = 0.85) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.65);
    g.fillStyle = `rgba(255, 255, 255, ${a})`;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(rx * 1.55, ry * 0.4, ry * 0.55, 0, TAU);
    g.fill();
    g.restore();
  }
  function blush(g, x, y, rx, ry, rgb, a) {
    const b = g.createRadialGradient(x, y, 0, x, y, rx);
    b.addColorStop(0, `rgba(${rgb}, ${a})`);
    b.addColorStop(1, `rgba(${rgb}, 0)`);
    g.save();
    g.translate(x, y);
    g.scale(1, ry / rx);
    g.translate(-x, -y);
    g.fillStyle = b;
    g.beginPath();
    g.arc(x, y, rx, 0, TAU);
    g.fill();
    g.restore();
  }


  // ---------- Noël ----------
  const noel = () => window.WorldFete?.season?.() === "noel";
  // Une boule de fourrure blanche (pompon, bord de bonnet) : des bosses autour d'un disque, ombrée en bas à droite.
  function fluff(g, x, y, r, ink) {
    const path = () => {
      g.beginPath();
      for (let i = 0; i < 11; i += 1) {
        const a = (i / 11) * TAU;
        g.moveTo(x + Math.cos(a) * r * 0.74 + r * 0.38, y + Math.sin(a) * r * 0.74);
        g.arc(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, r * 0.38, 0, TAU);
      }
      g.moveTo(x + r * 0.85, y);
      g.arc(x, y, r * 0.85, 0, TAU);
    };
    path();
    g.lineWidth = 2.4;
    g.strokeStyle = ink;
    g.stroke();
    const fur = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r * 1.1);
    fur.addColorStop(0, "#ffffff");
    fur.addColorStop(0.6, "#f6f1ea");
    fur.addColorStop(1, "#d9d2e6");
    g.fillStyle = fur;
    path();
    g.fill();
  }
  // Le bord de fourrure d'un bonnet, le long d'une courbe (a, c, b : début, point de contrôle, fin), épaisseur w.
  function furBand(g, a, c, b, w, ink) {
    const at = (k) => [
      (1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * c[0] + k * k * b[0],
      (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * c[1] + k * k * b[1],
    ];
    const n = 9;
    const bumps = () => {
      g.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const [x, y] = at(i / n);
        const rr = w * (0.56 + (i % 2) * 0.07);
        g.moveTo(x + rr, y);
        g.arc(x, y, rr, 0, TAU);
      }
    };
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    bumps();
    g.lineWidth = 4.8;
    g.strokeStyle = ink;
    g.stroke();
    g.beginPath();
    g.moveTo(...a);
    g.quadraticCurveTo(...c, ...b);
    g.lineWidth = w * 1.1 + 4.8;
    g.stroke();
    g.fillStyle = "#f7f2ec";
    bumps();
    g.fill();
    g.beginPath();
    g.moveTo(...a);
    g.quadraticCurveTo(...c, ...b);
    g.lineWidth = w * 1.1;
    g.strokeStyle = "#f7f2ec";
    g.stroke();
    // L'ombre du bas de la fourrure, et quelques mèches.
    g.save();
    bumps();
    g.clip();
    g.beginPath();
    g.moveTo(a[0], a[1] + w * 0.45);
    g.quadraticCurveTo(c[0], c[1] + w * 0.45, b[0], b[1] + w * 0.45);
    g.lineWidth = w * 0.5;
    g.strokeStyle = "rgba(170, 160, 200, .45)";
    g.stroke();
    g.restore();
    g.strokeStyle = "rgba(190, 180, 215, .9)";
    g.lineWidth = 1.2;
    for (let i = 1; i < n; i += 2) {
      const [x, y] = at(i / n + 0.03);
      g.beginPath();
      g.moveTo(x - w * 0.2, y - w * 0.15);
      g.quadraticCurveTo(x, y + w * 0.05, x + w * 0.05, y + w * 0.3);
      g.stroke();
    }
    g.restore();
  }
  // Un brin de houx : deux feuilles dentelées et trois baies.
  function holly(g, x, y, k, rot, ink) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(k, k);
    g.lineJoin = "round";
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      g.rotate(-0.35);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(3, -4.5, 5.5, -3.2);
      g.quadraticCurveTo(7, -6.2, 9.5, -4.8);
      g.quadraticCurveTo(11.5, -7, 14.5, -5);
      g.quadraticCurveTo(15, -2.5, 17, -0.8);
      g.quadraticCurveTo(14, 1.2, 12.5, 3.4);
      g.quadraticCurveTo(10, 2.2, 8.2, 4.2);
      g.quadraticCurveTo(6, 2.6, 4, 3.8);
      g.quadraticCurveTo(2.6, 1.4, 0, 0);
      g.closePath();
      const leaf = g.createLinearGradient(0, -6, 0, 4);
      leaf.addColorStop(0, "#4fb35a");
      leaf.addColorStop(1, "#1d6b34");
      g.fillStyle = leaf;
      g.fill();
      g.lineWidth = 1.8;
      g.strokeStyle = ink;
      g.stroke();
      g.beginPath();
      g.moveTo(1.5, -0.2);
      g.quadraticCurveTo(8, -1.6, 15, -1.2);
      g.lineWidth = 0.9;
      g.strokeStyle = "rgba(200, 255, 190, .7)";
      g.stroke();
      g.restore();
    }
    for (const [bx, by] of [[-2.4, -1.6], [2.4, -1.8], [0, 1.6]]) {
      g.beginPath();
      g.arc(bx, by, 2.7, 0, TAU);
      g.fillStyle = "#e0233a";
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = ink;
      g.stroke();
      g.beginPath();
      g.arc(bx - 0.9, by - 0.9, 0.85, 0, TAU);
      g.fillStyle = "rgba(255, 255, 255, .85)";
      g.fill();
    }
    g.restore();
  }
  // Le bonnet de Père Noël du soleil, posé de travers sur le haut du disque, la pointe qui retombe à droite.
  function sunSantaHat(g) {
    g.lineJoin = "round";
    g.lineCap = "round";
    const body = () => {
      g.beginPath();
      g.moveTo(-31, -17);
      g.bezierCurveTo(-30, -44, -14, -66, 10, -70);
      g.bezierCurveTo(30, -73, 46, -64, 54, -44);
      g.bezierCurveTo(49, -48, 44, -53, 36, -55);
      g.bezierCurveTo(32, -46, 31, -36, 30, -25);
      g.closePath();
    };
    body();
    const red = g.createLinearGradient(-30, -70, 30, -18);
    red.addColorStop(0, "#ff5a5f");
    red.addColorStop(0.5, "#dd1f30");
    red.addColorStop(1, "#8f0f1f");
    g.fillStyle = red;
    g.fill();
    g.save();
    g.clip();
    // Le pli de la pointe qui retombe, et un reflet de velours.
    g.fillStyle = "rgba(90, 0, 20, .35)";
    g.beginPath();
    g.moveTo(36, -55);
    g.bezierCurveTo(40, -62, 30, -68, 18, -66);
    g.bezierCurveTo(30, -60, 34, -52, 31, -30);
    g.lineTo(40, -30);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(255, 190, 190, .55)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-22, -26);
    g.bezierCurveTo(-20, -44, -10, -58, 6, -63);
    g.stroke();
    g.restore();
    body();
    g.lineWidth = 2.6;
    g.strokeStyle = INK;
    g.stroke();
    furBand(g, [-33, -15], [-2, -35], [32, -24], 9, INK);
    fluff(g, 55, -42, 9.5, INK);
    holly(g, -20, -27, 0.78, -0.25, INK);
  }

  const SUN_R = 31;
  // Un verre des lunettes (side : -1 gauche, 1 droite), en forme d'aviateur.
  function lensPath(g, side) {
    g.beginPath();
    g.moveTo(side * 3.5, -9);
    g.bezierCurveTo(side * 9, -11.5, side * 17, -11.5, side * 21, -9);
    g.bezierCurveTo(side * 22.5, -2, side * 19, 4.5, side * 13, 4.5);
    g.bezierCurveTo(side * 7, 4.5, side * 3.5, 0, side * 3.5, -9);
    g.closePath();
  }
  function sunFace(g) {
    const r = SUN_R;
    roundBody(g, r, { light: "#fffbd0", mid: "#ffd93a", edge: "#ffa51c", shade: "rgba(225, 95, 0, .5)", ink: INK, line: 3 });
    // Le liseré de lumière sur le bord, en haut à gauche.
    g.save();
    g.beginPath();
    g.arc(0, 0, r - 3.2, Math.PI * 0.95, Math.PI * 1.55);
    g.strokeStyle = "rgba(255, 255, 235, .85)";
    g.lineWidth = 2.2;
    g.lineCap = "round";
    g.stroke();
    g.restore();
    blush(g, -18, 9, 7.5, 4.2, "255, 105, 80", 0.55);
    blush(g, 18, 9, 7.5, 4.2, "255, 105, 80", 0.55);
    // Le sourire en coin : bouche ouverte, dents, langue rose, une fossette.
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-9, 10.5);
    g.quadraticCurveTo(1, 13, 10.5, 8.5);
    g.quadraticCurveTo(8, 19.5, -1, 19);
    g.quadraticCurveTo(-7.5, 18.5, -9, 10.5);
    g.closePath();
    g.fillStyle = "#7c1f33";
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#ff7d8e";
    g.beginPath();
    g.ellipse(1.5, 19.5, 6, 3.6, -0.15, 0, TAU);
    g.fill();
    g.fillStyle = "#fffaf0";
    g.beginPath();
    g.moveTo(-9, 10.5);
    g.quadraticCurveTo(1, 13, 10.5, 8.5);
    g.lineTo(10.5, 11.5);
    g.quadraticCurveTo(1, 16, -9, 13.5);
    g.closePath();
    g.fill();
    g.restore();
    g.beginPath();
    g.moveTo(-9, 10.5);
    g.quadraticCurveTo(1, 13, 10.5, 8.5);
    g.quadraticCurveTo(8, 19.5, -1, 19);
    g.quadraticCurveTo(-7.5, 18.5, -9, 10.5);
    g.closePath();
    g.strokeStyle = INK;
    g.lineWidth = 2.4;
    g.stroke();
    g.beginPath();
    g.arc(12.6, 7.6, 2.2, -0.2, 1.6);
    g.lineWidth = 1.8;
    g.stroke();
    // Les lunettes : branches, pont, verres en dégradé de couchant, reflets.
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(side * 20.5, -9);
      g.quadraticCurveTo(side * 26, -11.5, side * 30, -11);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-4, -8);
    g.quadraticCurveTo(0, -11, 4, -8);
    g.stroke();
    for (const side of [-1, 1]) {
      lensPath(g, side);
      const lens = g.createLinearGradient(0, -11, 0, 5);
      lens.addColorStop(0, "#1b1233");
      lens.addColorStop(0.55, "#3d1f5e");
      lens.addColorStop(0.85, "#a8357a");
      lens.addColorStop(1, "#ff8a5c");
      g.fillStyle = lens;
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = "rgba(255, 255, 255, .55)";
      g.beginPath();
      g.moveTo(side * 8, -11);
      g.lineTo(side * 12, -11);
      g.lineTo(side * 7, 5);
      g.lineTo(side * 4.5, 5);
      g.closePath();
      g.fill();
      g.fillStyle = "rgba(255, 255, 255, .3)";
      g.beginPath();
      g.moveTo(side * 14, -11);
      g.lineTo(side * 15.5, -11);
      g.lineTo(side * 10.5, 5);
      g.lineTo(side * 9, 5);
      g.closePath();
      g.fill();
      g.restore();
      lensPath(g, side);
      g.lineWidth = 2.4;
      g.strokeStyle = INK;
      g.stroke();
    }
    shine(g, -15, -19, 5.5, 2.8, 0.75);
  }
  // Une couronne de rayons en flammes : des pétales pleins, larges à la base, effilés et un peu enroulés (curl) au bout,
  // en dégradé de la base à la pointe ; offset tourne la couronne d'une fraction d'intervalle.
  function sunRays(g, count, inner, len, width, colors, curl, offset = 0) {
    const slot = TAU / count;
    for (let i = 0; i < count; i += 1) {
      g.save();
      g.rotate((i + offset) * slot);
      const w = inner * Math.sin(slot * width);
      const L = len - inner;
      const c = curl * L;
      const petal = () => {
        g.beginPath();
        g.moveTo(inner - 2, -w);
        g.bezierCurveTo(inner + L * 0.45, -w * 1.1, inner + L * 0.82, -w * 0.45 + c, len, c);
        g.bezierCurveTo(inner + L * 0.78, w * 0.5 + c, inner + L * 0.42, w * 1.1, inner - 2, w);
        g.closePath();
      };
      petal();
      const grad = g.createLinearGradient(inner, 0, len, 0);
      grad.addColorStop(0, colors[i % 2][0]);
      grad.addColorStop(1, colors[i % 2][1]);
      g.fillStyle = grad;
      g.fill();
      // Un trait de lumière le long du pétale.
      g.save();
      g.clip();
      g.strokeStyle = "rgba(255, 255, 230, .55)";
      g.lineWidth = w * 0.35;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(inner + L * 0.15, -w * 0.35);
      g.quadraticCurveTo(inner + L * 0.55, -w * 0.4 + c * 0.4, inner + L * 0.8, -w * 0.12 + c * 0.8);
      g.stroke();
      g.restore();
      petal();
      g.lineJoin = "round";
      g.lineWidth = 2.4;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }
  }
  // L'éclat qui traverse un verre (k de 0 à 1).
  function glint(ctx, k) {
    const x = -34 + k * 68;
    ctx.fillStyle = "rgba(255, 255, 255, .8)";
    ctx.beginPath();
    ctx.moveTo(x, -13);
    ctx.lineTo(x + 5, -13);
    ctx.lineTo(x - 1, 6);
    ctx.lineTo(x - 6, 6);
    ctx.closePath();
    ctx.fill();
  }

  // Le soleil à lunettes de Kafville : flammes qui tournent, couronne en sens inverse, disque qui respire, un éclat
  // qui passe sur les verres toutes les 7 s ; plus orange quand il est bas.
  function drawSun(ctx, t, s) {
    const face = Ink.sprite(ctx, "sky-sun2-face", 100, 100, (g) => { g.translate(50, 50); sunFace(g); });
    const flames = Ink.sprite(ctx, "sky-sun2-flames", 170, 170, (g) => {
      g.translate(85, 85);
      sunRays(g, 12, 30, 74, 0.42, [["#ff8f1a", "#ffd43c"], ["#ffa324", "#ffe25a"]], 0.1);
    });
    const crown = Ink.sprite(ctx, "sky-sun2-crown", 110, 110, (g) => {
      g.translate(55, 55);
      sunRays(g, 12, 29, 50, 0.3, [["#ffc23a", "#fff0a0"], ["#ffc23a", "#fff0a0"]], -0.08, 0.5);
    });
    const { x, y } = s.sun;
    const warm = s.warm || 0;
    const breath = 1 + Math.sin(t * 1.3) * 0.025;
    ctx.save();
    ctx.translate(x, y);
    // À Noël, son bonnet de Père Noël par-dessus tout, flammes comprises : dessiné avant elles (il respire avec le disque).
    if (noel()) {
      const hat = Ink.sprite(ctx, "sky-sun2-noel", 200, 200, (g) => { g.translate(100, 110); sunSantaHat(g); });
      ctx.save();
      ctx.scale(breath, breath);
      ctx.rotate(Math.sin(t * 0.9) * 0.025);
      ctx.drawImage(hat, -100, -110, 200, 200);
      ctx.restore();
    }
    // L'éclat sur les verres (par-dessus tout : dessiné en premier).
    const sweep = (t % 7) / 0.9;
    if (sweep < 1) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(breath, breath);
        lensPath(ctx, side);
        ctx.clip();
        glint(ctx, sweep);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.scale(breath, breath);
    ctx.drawImage(face, -50, -50, 100, 100);
    ctx.restore();
    // La couronne courte (à rebours), puis les grandes flammes qui pulsent un peu.
    ctx.save();
    ctx.rotate(-t * 0.2);
    ctx.drawImage(crown, -55, -55, 110, 110);
    ctx.restore();
    ctx.save();
    const pulse = 1 + Math.sin(t * 2.1) * 0.035;
    ctx.rotate(t * 0.12);
    ctx.scale(pulse, pulse);
    ctx.drawImage(flames, -85, -85, 170, 170);
    ctx.restore();
    ctx.restore();
    // La lumière juste autour, puis le grand halo.
    const corona = ctx.createRadialGradient(x, y, 28, x, y, 110);
    corona.addColorStop(0, `rgba(255, ${Math.round(lerp(236, 190, warm))}, ${Math.round(lerp(150, 90, warm))}, .75)`);
    corona.addColorStop(1, "rgba(255, 210, 120, 0)");
    ctx.fillStyle = corona;
    ctx.fillRect(x - 110, y - 110, 220, 220);
    const halo = ctx.createRadialGradient(x, y, 10, x, y, 260);
    halo.addColorStop(0, `rgba(255, ${Math.round(lerp(246, 190, warm))}, ${Math.round(lerp(200, 120, warm))}, .9)`);
    halo.addColorStop(0.3, "rgba(255, 220, 150, .32)");
    halo.addColorStop(1, "rgba(255, 220, 140, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(x - 260, y - 260, 520, 520);
  }

  // La lune qui dort, son bonnet de nuit sur la tête, éclairée selon sa vraie phase (la part sombre garde un peu de
  // lumière cendrée : son visage s'y devine). Des « z » s'envolent.
  const MOON_R = 30;
  const CRATERS = [[-13, -12, 6.5], [13, 14, 5], [11, -16, 3.6], [-15, 15, 4], [2, 22, 2.6], [20, -2, 2.8]];
  function moonDisc(g) {
    const r = MOON_R;
    roundBody(g, r, { light: "#fffdf0", mid: "#fff0c6", edge: "#e2c79a", shade: "rgba(170, 120, 150, .45)", ink: "rgba(70, 50, 110, .9)", line: 2.6 });
    // Les cratères en creux : le bord du haut dans l'ombre, celui du bas dans la lumière.
    g.save();
    g.beginPath();
    g.arc(0, 0, r - 1.3, 0, TAU);
    g.clip();
    for (const [cx, cy, cr] of CRATERS) {
      g.fillStyle = "rgba(214, 178, 140, .55)";
      g.beginPath();
      g.ellipse(cx, cy, cr, cr * 0.85, 0, 0, TAU);
      g.fill();
      g.lineCap = "round";
      g.lineWidth = Math.max(1, cr * 0.3);
      g.strokeStyle = "rgba(160, 118, 96, .55)";
      g.beginPath();
      g.ellipse(cx, cy, cr, cr * 0.85, 0, Math.PI * 1.05, Math.PI * 1.75);
      g.stroke();
      g.strokeStyle = "rgba(255, 255, 245, .9)";
      g.beginPath();
      g.ellipse(cx, cy, cr, cr * 0.85, 0, Math.PI * 0.1, Math.PI * 0.75);
      g.stroke();
    }
    g.restore();
    // Endormie : paupières closes avec leurs cils, joues roses, petite bouche.
    g.lineCap = "round";
    g.strokeStyle = "rgba(60, 40, 85, .95)";
    g.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      const ex = side * 9;
      g.beginPath();
      g.arc(ex, -3, 5.2, Math.PI * 0.12, Math.PI * 0.88);
      g.stroke();
      g.lineWidth = 1.5;
      for (const k of [0.25, 0.5, 0.75]) {
        const a = Math.PI * (0.12 + 0.76 * k);
        const px = ex + Math.cos(a) * 5.2;
        const py = -3 + Math.sin(a) * 5.2;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a) * 2.4, py + Math.sin(a) * 2.4);
        g.stroke();
      }
      g.lineWidth = 2.2;
    }
    blush(g, -16, 8, 6.5, 3.6, "255, 120, 140", 0.55);
    blush(g, 16, 8, 6.5, 3.6, "255, 120, 140", 0.55);
    g.beginPath();
    g.moveTo(-3.5, 11);
    g.quadraticCurveTo(0, 14, 3.5, 11);
    g.stroke();
    shine(g, -14, -19, 5, 2.5, 0.7);
  }
  // Le bonnet de nuit : bleu nuit à étoiles, qui retombe sur le côté, son revers blanc, son pompon.
  function nightcap(g) {
    const r = MOON_R;
    const ink = "rgba(40, 28, 90, .95)";
    g.save();
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-r * 0.92, -r * 0.42);
    g.quadraticCurveTo(-r * 0.55, -r * 1.55, r * 0.35, -r * 1.25);
    g.quadraticCurveTo(r * 1.1, -r * 1.0, r * 1.25, -r * 0.2);
    g.quadraticCurveTo(r * 0.9, -r * 0.75, r * 0.55, -r * 0.82);
    g.quadraticCurveTo(0, -r * 0.82, -r * 0.92, -r * 0.42);
    g.closePath();
    const cap = g.createLinearGradient(-r, -r * 1.5, r, -r * 0.3);
    cap.addColorStop(0, "#7d78f0");
    cap.addColorStop(1, "#3a2f9e");
    g.fillStyle = cap;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#ffe98a";
    for (const [sx, sy, ss] of [[-r * 0.35, -r * 1.05, 2.6], [r * 0.3, -r * 1.05, 2], [r * 0.85, -r * 0.62, 1.8]]) {
      g.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? ss * 0.45 : ss;
        g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    }
    g.restore();
    g.lineWidth = 2.4;
    g.strokeStyle = ink;
    g.stroke();
    g.beginPath();
    g.moveTo(-r * 0.98, -r * 0.3);
    g.quadraticCurveTo(-r * 0.2, -r * 1.02, r * 0.62, -r * 0.72);
    g.lineWidth = 7;
    g.strokeStyle = ink;
    g.stroke();
    g.lineWidth = 4.4;
    g.strokeStyle = "#fbf6ff";
    g.stroke();
    g.beginPath();
    g.arc(r * 1.25, -r * 0.14, 5, 0, TAU);
    g.fillStyle = "#fbf6ff";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = ink;
    g.stroke();
    g.fillStyle = "rgba(190, 180, 240, .8)";
    g.beginPath();
    g.arc(r * 1.25 + 1.5, -r * 0.14 + 1.5, 2.2, 0, TAU);
    g.fill();
    g.restore();
  }

  // À Noël, son bonnet de nuit devient rouge à flocons, bordé de fourrure, avec un brin de houx.
  function noelNightcap(g) {
    const r = MOON_R;
    const ink = "rgba(70, 14, 34, .95)";
    g.save();
    g.lineJoin = "round";
    g.lineCap = "round";
    const body = () => {
      g.beginPath();
      g.moveTo(-r * 0.92, -r * 0.42);
      g.quadraticCurveTo(-r * 0.55, -r * 1.55, r * 0.35, -r * 1.25);
      g.quadraticCurveTo(r * 1.1, -r * 1.0, r * 1.25, -r * 0.2);
      g.quadraticCurveTo(r * 0.9, -r * 0.75, r * 0.55, -r * 0.82);
      g.quadraticCurveTo(0, -r * 0.82, -r * 0.92, -r * 0.42);
      g.closePath();
    };
    body();
    const red = g.createLinearGradient(-r, -r * 1.5, r, -r * 0.3);
    red.addColorStop(0, "#ff5d63");
    red.addColorStop(0.55, "#d61f31");
    red.addColorStop(1, "#8c1020");
    g.fillStyle = red;
    g.fill();
    g.save();
    g.clip();
    // Des petits flocons blancs, et le reflet du velours.
    g.strokeStyle = "rgba(255, 250, 250, .9)";
    g.lineWidth = 1.1;
    for (const [fx, fy, fs] of [[-r * 0.38, -r * 1.02, 3], [r * 0.28, -r * 1.08, 2.4], [r * 0.82, -r * 0.6, 2.1]]) {
      g.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI) / 3 + 0.3;
        g.moveTo(fx - Math.cos(a) * fs, fy - Math.sin(a) * fs);
        g.lineTo(fx + Math.cos(a) * fs, fy + Math.sin(a) * fs);
      }
      g.stroke();
    }
    g.strokeStyle = "rgba(255, 200, 200, .5)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-r * 0.62, -r * 0.7);
    g.quadraticCurveTo(-r * 0.45, -r * 1.25, r * 0.1, -r * 1.3);
    g.stroke();
    g.restore();
    body();
    g.lineWidth = 2.4;
    g.strokeStyle = ink;
    g.stroke();
    furBand(g, [-r * 0.98, -r * 0.32], [-r * 0.2, -r * 1.02], [r * 0.64, -r * 0.72], 6.4, ink);
    fluff(g, r * 1.27, -r * 0.13, 6.6, ink);
    holly(g, -r * 0.62, -r * 0.62, 0.6, -0.5, ink);
    g.restore();
  }
  // La part non éclairée : demi-disque côté sombre + terminateur en ellipse, au bord adouci, en lumière cendrée.
  function phaseShadow(g, r, phase) {
    const k = Math.cos(phase * TAU);
    if (k < -0.97) return;
    g.save();
    g.globalCompositeOperation = "source-atop";
    if (phase > 0.5) g.scale(-1, 1);
    g.filter = "blur(1.4px)";
    g.beginPath();
    g.moveTo(0, -r - 2);
    g.arc(0, 0, r + 2, -Math.PI / 2, Math.PI / 2, true);
    for (let a = Math.PI / 2; a >= -Math.PI / 2 - 0.001; a -= Math.PI / 32) g.lineTo(k * r * Math.cos(a), r * Math.sin(a));
    g.closePath();
    g.fillStyle = "rgba(26, 30, 84, .8)";
    g.fill();
    g.restore();
  }
  function drawMoon(ctx, t, s) {
    const { x, y } = s.moon;
    const r = MOON_R;
    const shown = smooth(0.15, 0.6, 1 - s.light);
    if (shown < 0.02) return;
    const step = Math.round(s.phase * 50);
    const xmas = noel();
    const body = Ink.sprite(ctx, `sky-moon2-${step}${xmas ? "-noel" : ""}`, 100, 100, (g) => {
      // Le disque et son visage, l'ombre de la phase sur le disque seulement, puis le bonnet par-dessus.
      const ratio = g.getTransform().a;
      const disc = document.createElement("canvas");
      disc.width = disc.height = Math.ceil(100 * ratio);
      const d = disc.getContext("2d");
      d.setTransform(ratio, 0, 0, ratio, 0, 0);
      d.translate(50, 54);
      moonDisc(d);
      phaseShadow(d, r + 1.5, step / 50);
      g.drawImage(disc, 0, 0, 100, 100);
      g.translate(50, 54);
      if (xmas) noelNightcap(g);
      else nightcap(g);
    });
    const bob = Math.sin(t * 0.6) * 2;
    const tilt = Math.sin(t * 0.35) * 0.05;
    ctx.save();
    ctx.globalAlpha = shown;
    ctx.translate(x, y + bob);
    // Les « z » qui montent depuis le pompon (dessinés d'abord : ils passent devant tout).
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 0.22 + i / 3) % 1;
      const a = Math.sin(k * Math.PI);
      if (a < 0.03) continue;
      const zx = r * 1.25 + k * 24 + Math.sin(t * 1.4 + i * 2) * 3;
      const zy = -r * 0.55 - k * 36;
      const zs = 5 + k * 6;
      ctx.save();
      ctx.globalAlpha = shown * a * 0.9;
      ctx.translate(zx, zy);
      ctx.rotate(-0.2);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-zs / 2, -zs / 2);
      ctx.lineTo(zs / 2, -zs / 2);
      ctx.lineTo(-zs / 2, zs / 2);
      ctx.lineTo(zs / 2, zs / 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(40, 28, 90, .85)";
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#f4f0ff";
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.rotate(tilt);
    ctx.drawImage(body, -50, -54, 100, 100);
    ctx.restore();
    // Le halo : une couronne pâle collée au disque, puis une lueur large, plus forte vers la pleine lune.
    const full = 0.3 + 0.7 * Math.sin(s.phase * Math.PI);
    const ring = ctx.createRadialGradient(0, 0, r * 0.9, 0, 0, r * 1.9);
    ring.addColorStop(0, `rgba(255, 246, 214, ${0.5 * full})`);
    ring.addColorStop(1, "rgba(255, 246, 214, 0)");
    ctx.fillStyle = ring;
    ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    const halo = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 5.5);
    halo.addColorStop(0, `rgba(200, 210, 255, ${0.3 * full})`);
    halo.addColorStop(1, "rgba(200, 210, 255, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(-r * 5.5, -r * 5.5, r * 11, r * 11);
    ctx.restore();
  }

  // ---------- Le dodo du Kafmonde ----------
  // De 0 h à 8 h (heure de Paris, sur l'horloge commune t, en secondes), presque tous les gens du décor dorment.
  // Chacun a ses heures, tirées de son nom (seed) : couché entre 23 h 45 et minuit, levé entre 7 h et 9 h,
  // pour que les lieux se vident et se remplissent peu à peu, pareil chez tout le monde. Un sur dix, couche-tard,
  // ne dort pas. ?heure= (voir plus haut) vaut aussi ici.
  const PARIS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  let parisAt = { m: -1, h: 0 };
  function parisHour(t) {
    if (Number.isFinite(forced)) return localHours(new Date());
    const m = Math.floor(t / 60);
    if (m !== parisAt.m) {
      const parts = {};
      for (const part of PARIS.formatToParts(new Date(m * 60000))) parts[part.type] = part.value;
      parisAt = { m, h: (Number(parts.hour) % 24) + Number(parts.minute) / 60 };
    }
    return parisAt.h;
  }
  const hash = (text) => {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 10007) / 10007;
  };
  function asleep(seed, t) {
    if (hash(`${seed}·tard`) < 0.1) return false;
    const bed = 23.75 + hash(`${seed}·lit`) * 0.25;
    const up = 31 + hash(`${seed}·réveil`) * 2;
    let h = parisHour(t);
    if (h < 12) h += 24;
    return h >= bed && h < up;
  }
  // Part des gens debout (1 le jour, 0,1 au cœur de la nuit), pour régler une foule ou un flux.
  // Le cœur de la nuit, quand le monde dort : 0 tant qu'il est debout (même s'il fait noir dehors), 1 de minuit à 8 h
  // environ, heure de Paris, et 0 si le jour est déjà là. C'est lui qui commande l'éclairage de nuit des cartes.
  function deepNight() {
    const h = parisHour(Date.now() / 1000);
    const asleepNow = h > 12 ? smooth(23.75, 24, h) : 1 - smooth(7.75, 8.25, h);
    return asleepNow * (1 - state().light);
  }
  let bustleAt = { m: -1, k: 1 };
  function bustle(t) {
    const m = Math.floor(t / 60);
    if (m !== bustleAt.m) {
      let up = 0;
      for (let i = 0; i < 60; i += 1) if (!asleep(`foule${i}`, t)) up += 1;
      bustleAt = { m, k: up / 60 };
    }
    return bustleAt.k;
  }

  // Chaque foyer a son rythme. Une extinction douce de quelques secondes, commune aux joueurs.
  const quietWindows = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function windowLight(t, i) {
    if (quietWindows?.matches) return 1;
    const age = (t + i * 31) % (57 + i * 7);
    return 1 - smooth(0, 0.9, age) * (1 - smooth(12, 13.3, age));
  }

  window.WorldSky = { windowLight, state, pour, veil, backdrop, meteor, star: drawStar, milkyWay, asleep, bustle, parisHour, deepNight };
})();
