/* Al Marj Target : le cœur du jeu, identique sur le téléphone et sur le serveur.
   Une partie = une graine. La graine donne toutes les cibles (moment, place, type), et le score se
   recalcule à partir des tirs : le serveur refait exactement le même calcul pour donner les KP. */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.AlMarjCore = api;
})(function () {
  "use strict";
  const DURATION = 45000;
  const SNIPER_MS = 5000;
  // Moins de 60 ms après l'apparition : personne ne tire aussi vite. 150 ms de marge après la fuite.
  const MIN_REACTION = 60;
  const GRACE = 150;
  const WAVES = [
    { from: 0, every: 820, life: 1500, odds: { face: 82, barrel: 8, dunk: 5, sniper: 5 }, moving: 0 },
    { from: 15000, every: 600, life: 1180, odds: { face: 72, barrel: 14, dunk: 7, sniper: 7 }, moving: .3 },
    { from: 30000, every: 450, life: 920, odds: { face: 66, barrel: 18, dunk: 9, sniper: 7 }, moving: .5 },
  ];
  const POINTS = { face: 10, moving: 15, dunk: 50, sniper: 25, barrel: -30 };
  const TIERS = [
    { score: 500, kp: 5, label: "Recrue" },
    { score: 1000, kp: 10, label: "Tireur" },
    { score: 1800, kp: 20, label: "Sniper" },
    { score: 2800, kp: 30, label: "Élite" },
    { score: 4000, kp: 50, label: "Légende d'Al Marj" },
  ];

  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6D2B79F5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const waveAt = (time) => WAVES.reduce((current, wave) => (time >= wave.from ? wave : current), WAVES[0]);

  // Toutes les cibles de la partie, dans l'ordre d'apparition.
  function schedule(seed) {
    const next = random(seed);
    const targets = [];
    let time = 900;
    while (time < DURATION - 400) {
      const wave = waveAt(time);
      const roll = next() * 100;
      let type = "face";
      let edge = wave.odds.face;
      for (const name of ["barrel", "dunk", "sniper"]) {
        if (roll >= edge && roll < edge + wave.odds[name]) type = name;
        edge += wave.odds[name];
      }
      const moving = type === "face" && next() < wave.moving;
      // Une place libre : loin des cibles encore visibles.
      const alive = targets.filter((target) => target.at + target.life > time);
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        x = .14 + next() * .72;
        y = .34 + next() * .5;
        if (alive.every((target) => Math.hypot(target.x - x, (target.y - y) * 1.6) > .2)) break;
      }
      const life = Math.round(wave.life * (type === "dunk" ? .7 : type === "barrel" ? 1.2 : 1) * (.9 + next() * .2));
      targets.push({
        i: targets.length, type: moving ? "moving" : type, at: Math.round(time), life,
        x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000,
        drift: moving ? Math.round((next() < .5 ? -1 : 1) * (.12 + next() * .14) * 1000) / 1000 : 0,
      });
      time += wave.every * (.75 + next() * .5);
    }
    return targets;
  }

  const multiplierFor = (combo) => Math.min(4, 1 + Math.floor(combo / 5));

  // Recalcule une partie à partir des tirs : [{ k: "hit", i, t }, { k: "miss", t }] (t en ms depuis le début).
  function score(targets, shots) {
    const list = Array.isArray(shots) ? shots.slice(0, 600) : [];
    const timeline = [];
    const hitAt = new Map();
    for (const shot of list) {
      const t = Math.round(Number(shot?.t));
      if (!Number.isFinite(t) || t < 0 || t > DURATION + 1000) continue;
      if (shot.k === "miss") timeline.push({ k: "miss", t });
      else if (shot.k === "hit") {
        const target = targets[Math.trunc(Number(shot.i))];
        if (!target || hitAt.has(target.i)) continue;
        if (t < target.at + MIN_REACTION || t > target.at + target.life + GRACE) continue;
        hitAt.set(target.i, t);
        timeline.push({ k: "hit", t, target });
      }
    }
    for (const target of targets) {
      if (target.type !== "barrel" && !hitAt.has(target.i)) timeline.push({ k: "escape", t: target.at + target.life + GRACE, target });
    }
    timeline.sort((a, b) => a.t - b.t || (a.k === "hit" ? -1 : 1));
    let total = 0;
    let combo = 0;
    let bestCombo = 0;
    let sniperUntil = -1;
    const stats = { hits: 0, misses: 0, escaped: 0, barrels: 0, dunks: 0, snipers: 0 };
    const results = new Map();
    for (const event of timeline) {
      if (event.k === "miss") { stats.misses += 1; combo = 0; continue; }
      if (event.k === "escape") { stats.escaped += 1; combo = 0; continue; }
      const { target, t } = event;
      if (target.type === "barrel") {
        stats.barrels += 1;
        combo = 0;
        total += POINTS.barrel;
        results.set(target.i, { points: POINTS.barrel, multiplier: 1 });
        continue;
      }
      const multiplier = multiplierFor(combo) * (t <= sniperUntil ? 2 : 1);
      const points = POINTS[target.type] * multiplier;
      total += points;
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      stats.hits += 1;
      if (target.type === "dunk") stats.dunks += 1;
      if (target.type === "sniper") { stats.snipers += 1; sniperUntil = t + SNIPER_MS; }
      results.set(target.i, { points, multiplier });
    }
    const final = Math.max(0, total);
    const shotsFired = stats.hits + stats.barrels + stats.misses;
    return {
      score: final,
      bestCombo,
      accuracy: shotsFired ? Math.round((stats.hits / shotsFired) * 100) : 0,
      ...stats,
      tier: tierFor(final),
      results,
    };
  }

  function tierFor(points) {
    let reached = null;
    for (const tier of TIERS) if (points >= tier.score) reached = tier;
    return reached;
  }

  // ---------- Mode infini : 3 vies, des vagues sans fin, un nouveau monde toutes les 5 vagues ----------
  // Une tête qui s'échappe ou un baril touché = une vie. Un cœur = une vie (3 max). Chaque nouveau
  // monde rend une vie. Les KP dépendent de la vague atteinte.
  const INFINITE = { LIVES: 3, WAVE_MS: 16000, WAVE_GAP: 1400, WORLD_GAP: 4800, WAVES_PER_WORLD: 5, MAX_WAVES: 60, MAX_SHOTS: 6000 };
  const WAVE_TIERS = [
    { wave: 5, kp: 5, label: "Survivant" },
    { wave: 10, kp: 15, label: "Vétéran" },
    { wave: 15, kp: 30, label: "Commando" },
    { wave: 20, kp: 50, label: "Immortel d'Al Marj" },
  ];

  function infiniteWave(n) {
    const k = n - 1;
    const barrel = Math.min(24, 8 + k);
    const dunk = 5;
    const sniper = 5;
    return {
      every: Math.max(330, Math.round(860 * .955 ** k)),
      life: Math.max(560, Math.round(1550 * .96 ** k)),
      odds: { face: 100 - barrel - dunk - sniper, barrel, dunk, sniper },
      moving: Math.min(.6, k * .05),
    };
  }

  const lastOfWorld = (n) => n % INFINITE.WAVES_PER_WORLD === 0;

  function scheduleInfinite(seed) {
    const next = random(seed);
    const targets = [];
    const waves = [];
    let time = 900;
    for (let n = 1; n <= INFINITE.MAX_WAVES; n += 1) {
      if (n > 1) time += lastOfWorld(n - 1) ? INFINITE.WORLD_GAP : INFINITE.WAVE_GAP;
      const wave = infiniteWave(n);
      const from = Math.round(time);
      const until = from + INFINITE.WAVE_MS;
      // Dernière vague d'un monde : tout a disparu à la fin, le terrain est vide pour la transition.
      const cutoff = lastOfWorld(n) ? until - wave.life * 1.35 - GRACE : until - 400;
      let heartAt = n % INFINITE.WAVES_PER_WORLD === 3 ? from + INFINITE.WAVE_MS * (.3 + next() * .4) : Infinity;
      waves.push({ n, world: Math.floor((n - 1) / INFINITE.WAVES_PER_WORLD), from, until });
      while (time < cutoff) {
        const roll = next() * 100;
        let type = "face";
        let edge = wave.odds.face;
        for (const name of ["barrel", "dunk", "sniper"]) {
          if (roll >= edge && roll < edge + wave.odds[name]) type = name;
          edge += wave.odds[name];
        }
        if (time >= heartAt) { type = "heart"; heartAt = Infinity; }
        const moving = type === "face" && next() < wave.moving;
        let x = 0;
        let y = 0;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          x = .14 + next() * .72;
          y = .34 + next() * .5;
          let free = true;
          for (let index = targets.length - 1; index >= 0 && targets[index].at > time - 2500; index -= 1) {
            const other = targets[index];
            if (other.at + other.life > time && Math.hypot(other.x - x, (other.y - y) * 1.6) <= .2) { free = false; break; }
          }
          if (free) break;
        }
        const life = Math.round(wave.life * (type === "dunk" ? .7 : type === "barrel" || type === "heart" ? 1.2 : 1) * (.9 + next() * .2));
        targets.push({
          i: targets.length, type: moving ? "moving" : type, at: Math.round(time), life, wave: n,
          x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000,
          drift: moving ? Math.round((next() < .5 ? -1 : 1) * (.12 + next() * .14) * 1000) / 1000 : 0,
        });
        time += wave.every * (.75 + next() * .5);
      }
      time = Math.max(time, until);
    }
    return { targets, waves, end: waves.at(-1).until };
  }

  const waveFor = (plan, time) => plan.waves.reduce((current, wave) => (time >= wave.from ? wave : current), plan.waves[0]);

  function scoreInfinite(plan, shots) {
    const { targets } = plan;
    const list = Array.isArray(shots) ? shots.slice(0, INFINITE.MAX_SHOTS) : [];
    const timeline = [];
    const hitAt = new Map();
    for (const shot of list) {
      const t = Math.round(Number(shot?.t));
      if (!Number.isFinite(t) || t < 0 || t > plan.end + 1000) continue;
      if (shot.k === "miss") timeline.push({ k: "miss", t });
      else if (shot.k === "hit") {
        const target = targets[Math.trunc(Number(shot.i))];
        if (!target || hitAt.has(target.i)) continue;
        if (t < target.at + MIN_REACTION || t > target.at + target.life + GRACE) continue;
        hitAt.set(target.i, t);
        timeline.push({ k: "hit", t, target });
      }
    }
    for (const target of targets) {
      if (target.type !== "barrel" && target.type !== "heart" && !hitAt.has(target.i)) timeline.push({ k: "escape", t: target.at + target.life + GRACE, target });
    }
    for (const wave of plan.waves) if (lastOfWorld(wave.n) && wave.n < plan.waves.length) timeline.push({ k: "world", t: wave.until });
    const order = { hit: 0, world: 1, miss: 2, escape: 3 };
    timeline.sort((a, b) => a.t - b.t || order[a.k] - order[b.k]);
    let total = 0;
    let combo = 0;
    let bestCombo = 0;
    let sniperUntil = -1;
    let lives = INFINITE.LIVES;
    let endAt = plan.end;
    let dead = false;
    const stats = { hits: 0, misses: 0, escaped: 0, barrels: 0, dunks: 0, snipers: 0, hearts: 0 };
    const results = new Map();
    const hurt = (t) => {
      lives -= 1;
      if (lives <= 0) { dead = true; endAt = t; }
    };
    for (const event of timeline) {
      if (dead) break;
      if (event.k === "world") { lives = Math.min(INFINITE.LIVES, lives + 1); continue; }
      if (event.k === "miss") { stats.misses += 1; combo = 0; continue; }
      if (event.k === "escape") { stats.escaped += 1; combo = 0; hurt(event.t); continue; }
      const { target, t } = event;
      if (target.type === "heart") {
        stats.hearts += 1;
        lives = Math.min(INFINITE.LIVES, lives + 1);
        results.set(target.i, { points: 0, multiplier: 1 });
        continue;
      }
      if (target.type === "barrel") {
        stats.barrels += 1;
        combo = 0;
        total += POINTS.barrel;
        results.set(target.i, { points: POINTS.barrel, multiplier: 1 });
        hurt(t);
        continue;
      }
      const multiplier = multiplierFor(combo) * (t <= sniperUntil ? 2 : 1);
      const points = POINTS[target.type] * multiplier;
      total += points;
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      stats.hits += 1;
      if (target.type === "dunk") stats.dunks += 1;
      if (target.type === "sniper") { stats.snipers += 1; sniperUntil = t + SNIPER_MS; }
      results.set(target.i, { points, multiplier });
    }
    const final = Math.max(0, total);
    const shotsFired = stats.hits + stats.barrels + stats.misses;
    const reached = waveFor(plan, endAt);
    return {
      score: final,
      bestCombo,
      accuracy: shotsFired ? Math.round((stats.hits / shotsFired) * 100) : 0,
      ...stats,
      lives: Math.max(0, lives),
      dead,
      endAt,
      wave: reached.n,
      world: reached.world,
      tier: waveTierFor(reached.n),
      results,
    };
  }

  function waveTierFor(wave) {
    let reached = null;
    for (const tier of WAVE_TIERS) if (wave >= tier.wave) reached = tier;
    return reached;
  }

  return {
    DURATION, SNIPER_MS, WAVES, POINTS, TIERS, MIN_REACTION, GRACE, schedule, score, tierFor, multiplierFor, random,
    INFINITE, WAVE_TIERS, infiniteWave, scheduleInfinite, scoreInfinite, waveTierFor, waveFor,
  };
});
