/* Kafmonde — la bataille de boules de neige : deux équipes, une manche de deux minutes, des murets derrière lesquels s'abriter.
   Rien de neuf côté serveur, trois objets partagés du lieu :
   - « bataille » : la partie (équipes, score, murets). Un seul joueur l'écrit : le premier inscrit encore présent (l'arbitre).
     S'il s'en va, le suivant prend sa place tout seul ;
   - « bat-j » : je m'inscris ; « bat-h » : j'ai été touché (c'est toujours le touché qui le dit, donc l'esquive compte). */
(() => {
  "use strict";

  const NAME = "bataille", JOIN = "bat-j", HIT = "bat-h";
  const LOBBY = 15, PLAY = 120, SHOW = 9;        // secondes
  const TEAM = 5;                                 // par équipe
  const SAFE = 1200;                              // ms sans pouvoir être touché de nouveau
  const WALL = { w: 58, h: 52 };
  const COLORS = ["#ff5a6e", "#4aa8ff"], NAMES = ["Rouges", "Bleus"];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  let game = {};
  let war = null;            // { g, st, at, a, b, sa, sb, w }
  let place = "";
  let box = null, line = "";
  let safeUntil = 0;
  const heard = new Map();   // touché → quand (l'arbitre ne compte pas deux fois)
  let pops = [];             // les « +1 » qui montent : { x, y, team, at }
  const tally = new Map();   // lanceur → ses touches, vues d'ici

  const me = () => game.me?.();
  const clock = () => game.clock?.() || 0;
  const teamOf = (id) => (!war ? -1 : war.a.includes(id) ? 0 : war.b.includes(id) ? 1 : -1);
  const present = (id) => game.people?.().some((p) => p.id === id && !p.vanish);
  const order = () => war.a.flatMap((id, i) => [id, war.b[i]]).concat(war.b.slice(war.a.length)).filter(Boolean);
  const judge = () => (war ? order().find(present) : null);
  const mine = () => Boolean(war) && judge() === me()?.id;
  const publish = () => game.share?.(NAME, war);
  const playing = () => war?.st === "play" && clock() - war.at < PLAY;

  // Les murets : deux de chaque côté, posés sur le vrai sol.
  function walls(x, y) {
    const { map } = game.place();
    const [w0 = 20, w1 = 1260] = map.walls || [];
    const out = [];
    for (const dx of [-250, -115, 115, 250]) {
      const wx = clamp(Math.round(x + dx), w0 + 40, w1 - 40);
      let best = null;
      for (const s of map.surfaces || []) {
        if (s.move) continue;
        const sy = window.WorldPhysics.surfaceY(s, wx, 0);
        if (sy === null || Math.abs(sy - y) > 90) continue;
        if (best === null || Math.abs(sy - y) < Math.abs(best - y)) best = sy;
      }
      if (best !== null && !out.some(([ox]) => Math.abs(ox - wx) < 70)) out.push([wx, Math.round(best)]);
    }
    return out;
  }

  // Le bouton « Bataille » : lancer, ou rejoindre celle qui se prépare.
  function button() {
    const who = me();
    if (!who) return;
    if (war && war.st !== "end") {
      if (teamOf(who.id) >= 0) return game.flash?.(war.st === "lobby" ? "Tu es inscrit. Ça commence bientôt." : "La bataille est lancée. Touche B pour lancer.");
      if (war.st === "lobby") return join();
      return game.flash?.("Une bataille est en cours ici. Tu joueras la prochaine.");
    }
    if (!game.snowy?.(who)) return game.flash?.("Il faut de la neige sous les pieds pour une bataille.");
    war = { g: Math.floor(Math.random() * 1e9), st: "lobby", at: Math.round(clock() * 10) / 10, a: [who.id], b: [], sa: 0, sb: 0, w: walls(who.body.x, who.body.y) };
    publish();
    game.sound?.("sifflet", who.body.x, 0.7);
    show();
  }
  function join() {
    if (!war || war.st !== "lobby") return;
    if (war.a.length >= TEAM && war.b.length >= TEAM) return game.flash?.("Les deux équipes sont complètes. Tu joueras la prochaine.");
    game.share?.(JOIN, { g: war.g });
    if (mine()) return;
    game.flash?.("❄️ Inscrit. Prépare tes boules.");
  }

  const okIds = (list) => Array.isArray(list) && list.length <= TEAM && list.every((id) => typeof id === "string" && id.length <= 64);
  function receive(id, o, s) {
    if (!s || !Number.isFinite(s.g)) return;
    if (o === NAME) {
      if (!["lobby", "play", "end", "non"].includes(s.st) || !okIds(s.a) || !okIds(s.b) || !Number.isFinite(s.at) || !Array.isArray(s.w)) return;
      // Mon propre écrit que le lieu me renvoie : j'ai peut-être déjà compté la touche suivante.
      if (id === me()?.id && war?.g === s.g) return;
      const age = clock() - s.at;
      if (age > (s.st === "play" ? PLAY + SHOW : s.st === "lobby" ? LOBBY + 5 : SHOW) || age < -5) return;
      // Seul un inscrit de la partie en cours peut l'écrire ; une nouvelle, seulement s'il n'y en a pas.
      if (war && war.g !== s.g && war.st !== "end" && (war.st !== "lobby" || war.at <= s.at)) return;
      if (![...s.a, ...s.b].includes(id)) return;
      const before = war?.g === s.g ? war : null;
      war = { g: s.g, st: s.st, at: s.at, a: s.a, b: s.b, sa: s.sa | 0, sb: s.sb | 0, w: s.w.filter((w) => Array.isArray(w) && w.every(Number.isFinite)).slice(0, 6) };
      place = game.place().mapId;
      changed(before);
    } else if (o === JOIN) {
      if (!war || war.g !== s.g || war.st !== "lobby" || !mine() || teamOf(id) >= 0) return;
      const side = war.b.length < war.a.length ? war.b : war.a;
      if (side.length >= TEAM) return;
      side.push(id);
      publish();
      show();
    } else if (o === HIT) {
      if (!war || war.g !== s.g || !playing()) return;
      const team = teamOf(id), from = teamOf(s.by), now = performance.now();
      if (team < 0 || from < 0 || team === from || now - (heard.get(id) ?? -1e9) < SAFE * 0.8) return;
      heard.set(id, now);
      tally.set(s.by, (tally.get(s.by) || 0) + 1);
      const target = game.people().find((p) => p.id === id);
      if (target) pops.push({ x: target.body.x + (target.offsetX || 0), y: target.body.y - Math.min(75, window.WorldArt.topOf(target)) * (target.depthScale || 1) - 22, team: from, at: now });
      if (s.by === me()?.id) game.sound?.("pop", target?.body.x, 0.8);
      if (!mine()) return;
      if (team) war.sa += 1; else war.sb += 1;
      publish();
      show();
    }
  }
  // Ce que change un nouvel état : les annonces.
  function changed(before) {
    const who = me(), team = teamOf(who?.id);
    if (war.st === "lobby" && !before) game.say?.("Une bataille de boules de neige se prépare. « Rejoindre » en haut de l'écran.", "❄️");
    if (war.st === "play" && before?.st !== "play") {
      tally.clear(); heard.clear();
      game.sound?.("sifflet", who?.body.x);
      if (team >= 0) game.flash?.(`Tu es chez les ${NAMES[team]}. Touche B pour lancer.`, 3200);
    }
    if (war.st === "end" && before?.st !== "end") finish(team);
    if (war.st === "non") { if (team >= 0) game.flash?.("Personne en face. Bataille annulée."); war = null; }
    show();
  }
  function finish(team) {
    const win = war.sa === war.sb ? -1 : war.sa > war.sb ? 0 : 1;
    game.say?.(win < 0 ? `Bataille finie : égalité, ${war.sa} partout.` : `Bataille finie : les ${NAMES[win]} gagnent ${Math.max(war.sa, war.sb)} à ${Math.min(war.sa, war.sb)}.`, "🏆");
    // Le meilleur lanceur, seulement si l'on a vu toute la partie.
    const [best] = [...tally].sort((a, b) => b[1] - a[1]);
    if (best && [...tally.values()].reduce((a, b) => a + b, 0) === war.sa + war.sb && [...tally.values()].filter((n) => n === best[1]).length === 1) {
      const star = game.people().find((p) => p.id === best[0]);
      if (star) game.say?.(`Meilleur lanceur : ${star.name}, ${best[1]} touche${best[1] > 1 ? "s" : ""}.`, "❄️");
    }
    if (team >= 0 && team === win) { game.sound?.("jackpot", me().body.x); game.joy?.(me()); }
  }

  // Une boule vient de toucher quelqu'un (vivant.js) : si c'est moi, et qu'elle vient d'en face, je le dis.
  function hit(target, by) {
    if (!target.isMe || !playing()) return;
    const team = teamOf(target.id), from = teamOf(by.id), now = performance.now();
    if (team < 0 || from < 0 || team === from || now < safeUntil) return;
    safeUntil = now + SAFE;
    game.share?.(HIT, { g: war.g, by: by.id });
  }
  // Un muret sur sa route. En retombant, elle s'écrase même un peu au-dessus : collé derrière, on est vraiment à l'abri.
  const blocked = (x, y, falling) => Boolean(war) && war.st !== "end" && war.w.some(([wx, wy]) => Math.abs(x - wx) < WALL.w * 0.4 && y > wy - WALL.h - (falling ? 26 : 0) && y < wy + 4);

  function tick(mapId) {
    if (place !== mapId) { place = mapId; war = null; heard.clear(); tally.clear(); pops = []; show(); return; }
    if (!war) return;
    const age = clock() - war.at;
    if (mine()) {
      if (war.st === "lobby" && age > LOBBY) {
        const before = { ...war };
        war.st = war.b.length ? "play" : "non";
        war.at = Math.round(clock() * 10) / 10;
        publish();
        changed(before);
        return;
      }
      if (war.st === "play" && (age > PLAY || !war.a.some(present) || !war.b.some(present))) {
        const before = { ...war };
        war.st = "end";
        war.at = Math.round(clock() * 10) / 10;
        publish();
        changed(before);
        return;
      }
    }
    if (age > (war.st === "play" ? PLAY + 8 : war.st === "lobby" ? LOBBY + 8 : SHOW)) war = null;
    show();
  }
  // Quelqu'un arrive en cours de route : l'arbitre lui redit où on en est.
  const arrived = () => { if (mine() && war.st !== "end") setTimeout(() => { if (mine()) publish(); }, 900); };

  // ---------- Le bandeau ----------

  function show() {
    const stage = document.getElementById("mondeStage");
    if (!war || !stage) { box?.remove(); box = null; line = ""; return; }
    const left = Math.max(0, Math.ceil((war.st === "play" ? PLAY : LOBBY) - (clock() - war.at)));
    const team = teamOf(me()?.id);
    const next = [war.g, war.st, war.sa, war.sb, war.st === "end" ? 0 : left, war.a.length, war.b.length, team].join();
    if (next === line) return;
    const fresh = !box || line.split(",").slice(0, 2).join() !== `${war.g},${war.st}` || Number(line.split(",")[7]) !== team;
    line = next;
    if (fresh) {
      box?.remove();
      box = document.createElement("div");
      box.className = "monde-bataille";
      box.setAttribute("role", "status");
      box.innerHTML = '<span class="r"></span><b></b><span class="b"></span>';
      if (war.st === "lobby" && team < 0) {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = "Rejoindre";
        b.addEventListener("click", () => { b.disabled = true; b.blur(); join(); });
        box.append(b);
      }
      stage.append(box);
    }
    const [r, mid, b] = box.children;
    if (war.st === "lobby") { r.textContent = `${NAMES[0]} · ${war.a.length}`; b.textContent = `${war.b.length} · ${NAMES[1]}`; mid.textContent = `Dans ${left} s`; }
    else {
      r.textContent = `${NAMES[0]} ${war.sa}`; b.textContent = `${war.sb} ${NAMES[1]}`;
      mid.textContent = war.st === "end" ? (war.sa === war.sb ? "Égalité" : "Fini") : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    }
    r.classList.toggle("me", team === 0); b.classList.toggle("me", team === 1);
  }

  // ---------- Le dessin ----------

  // Un muret de blocs de neige tassée, en relief (vivant.js). Dans [-1, 1], trois rangées décalées.
  function bricks(x, y) {
    const top = -0.62 + 0.07 * Math.sin(x * 5 + 1), bottom = 0.72;
    const side = 0.98 - 0.06 * (0.5 + 0.5 * Math.sin(y * 9));
    if (Math.abs(x) > side || y < top || y > bottom) return 0;
    const edge = Math.min(side - Math.abs(x), y - top, (bottom - y) * 1.4);
    const row = Math.floor(((y - top) / (bottom - top)) * 4), ry = (((y - top) / (bottom - top)) * 4) % 1;
    const rx = (((x + 1) / 2) * 3 + (row % 2) * 0.5) % 1;
    const joint = Math.min(rx, 1 - rx, 1) * 0.66, bed = Math.min(ry, 1 - ry) * 0.45;
    const block = Math.min(1, Math.min(joint, bed) / 0.09);
    return Math.max(0.17, Math.min(1, edge / 0.16) ** 0.5 * (0.2 + 0.2 * Math.sqrt(block)));
  }
  function back(ctx) {
    if (!war || war.st === "end") return;
    const art = window.WorldVivant?.relief("muret", 190, bricks);
    for (const [x, y] of war.w) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, y + 1, WALL.w * 0.6, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(60, 84, 140, .3)"; ctx.fill();
      // Le relief occupe de 23 à 81 % de la hauteur de son image.
      const w = WALL.w * 1.15, h = WALL.h / 0.583;
      ctx.drawImage(art, x - w / 2, y + 2 - h * 0.813, w, h);
      ctx.restore();
    }
  }
  // Sous les pieds de chacun, la couleur de son équipe ; il clignote juste après avoir été touché.
  function marks(ctx, people, now) {
    if (!war || war.st === "end") return;
    for (const p of people) {
      const team = teamOf(p.id);
      if (team < 0 || p.vanish) continue;
      const x = p.body.x + (p.offsetX || 0), y = p.body.y + (p.offsetY || 0) + (p.sink || 0);
      ctx.save();
      ctx.globalAlpha = p.isMe && now < safeUntil ? 0.4 + 0.4 * Math.sin(now / 50) : 0.9;
      ctx.beginPath(); ctx.ellipse(x, y + 1, 21, 5.6, 0, 0, Math.PI * 2);
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(31, 18, 38, .55)"; ctx.stroke();
      ctx.lineWidth = 2.8; ctx.strokeStyle = COLORS[team]; ctx.stroke();
      ctx.restore();
    }
  }

  // Les points marqués, au-dessus de celui qui a été touché.
  function front(ctx, now) {
    if (!pops.length) return;
    pops = pops.filter((p) => now - p.at < 1000);
    ctx.save();
    ctx.textAlign = "center"; ctx.lineJoin = "round";
    for (const p of pops) {
      const k = (now - p.at) / 1000, grow = k < 0.18 ? 0.5 + 0.7 * (k / 0.18) : 1.2 - 0.2 * Math.min(1, (k - 0.18) / 0.15);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.translate(p.x, p.y - 26 * (1 - (1 - k) ** 2));
      ctx.scale(grow, grow);
      ctx.font = `900 20px ${window.WorldArt.FONT}`;
      ctx.lineWidth = 5; ctx.strokeStyle = "#1f1226"; ctx.strokeText("+1", 0, 0);
      ctx.fillStyle = COLORS[p.team]; ctx.fillText("+1", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
  // Pendant une manche, on vise ceux d'en face, pas son équipe.
  const foe = (a, b) => { if (!playing()) return true; const x = teamOf(a.id), y = teamOf(b.id); return x < 0 || y >= 0 && x !== y; };

  window.WorldBataille = { NAMES: new Set([NAME, JOIN, HIT]), build: (config) => { game = config; }, button, receive, hit, blocked, tick, arrived, back, marks, front, foe, state: () => war };
})();
