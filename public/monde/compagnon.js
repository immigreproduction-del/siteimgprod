/* Kafmonde — le petit compagnon : un animal choisi dans Apparence, qui suit partout. Il repasse exactement là où son maître est
   passé (il saute, monte et descend aux mêmes endroits), s'assoit quand on s'arrête, se couche et dort avec nous, sautille
   quand on danse. On lui donne un nom, une robe, un motif, des yeux, un accessoire et une taille (compagnon-art.js le dessine) ;
   chaque animal garde les siens. Chaque appareil le fait marcher tout seul : seuls ses choix partent en ligne (l'objet
   « compagnon » du lieu), en arrivant, en en changeant, et quand quelqu'un arrive. */
(() => {
  "use strict";

  const NAME = "compagnon", KEY = "monde-compagnon", CHOICES = "monde-compagnon-choix";
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const GAP = 42;             // la laisse (px de chemin)
  const NAME_MAX = 14;
  const Dessin = window.WorldCompagnonArt;
  const { LIST, TAILLES, propre } = Dessin;
  const draw = (ctx, kind, st, l) => Dessin.draw(ctx, kind, st, l);
  const cleanName = (v) => (typeof v === "string" ? v.normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trimStart().slice(0, NAME_MAX) : "");

  // ---------- Qui a quoi ----------

  let game = {};
  const others = new Map();         // id → { p (numéro), n (nom), l (choix) } ; gardé d'un lieu à l'autre
  const pets = new WeakMap();       // personne → où en est son animal
  let mine = 0;
  try { mine = clamp(Number(localStorage.getItem(KEY)) | 0, 0, LIST.length - 1); } catch {}
  // Les choix de chaque animal : { numéro: { n, l } }.
  let saved = {};
  try { const s = JSON.parse(localStorage.getItem(CHOICES) || "{}"); for (const k of Object.keys(s || {})) if (LIST[k]?.body) saved[k] = { n: cleanName(s[k]?.n).trim(), l: propre(s[k]?.l) }; } catch { saved = {}; }
  const own = (kind = mine) => (saved[kind] ||= { n: "", l: propre(null) });

  // Une caresse : n'importe qui peut en faire une à n'importe quel compagnon. c : à qui est l'animal.
  let strokeAt = -1e9;
  function stroke(owner, now = performance.now()) {
    if (now - strokeAt < 1300) return;
    strokeAt = now;
    love(owner, now);
    game.share?.(NAME, { ...told(), c: owner.id });
  }
  function love(owner, now) {
    const pet = owner && pets.get(owner);
    if (!pet || now - (pet.loveAt ?? -1e9) < 1200) return;
    pet.loveAt = now;
    game.sound?.("pop", pet.x, 0.5);
  }
  // L'animal sous le doigt (px de carte) ; reach : on vise large sur un petit écran.
  function at(x, y, reach = 20) {
    let best = null;
    for (const person of game.people?.() || []) {
      const pet = pets.get(person);
      if (!pet || !kindOf(person) || pet.alpha < 0.5 || Math.abs(pet.x - x) > reach || y > pet.y + 6 || y < pet.y - 44 * (pet.size || 1)) continue;
      if (!best || Math.abs(pet.x - x) < best.far) best = { person, far: Math.abs(pet.x - x) };
    }
    return best;
  }

  const told = () => (mine ? { p: mine, n: own().n, l: own().l } : { p: 0 });
  const share = () => game.share?.(NAME, told());
  let telling = 0;
  // Le redire au lieu (quelqu'un arrive, ou moi) : une fois, un peu plus tard, pas tous en même temps.
  function tell(wait = 400 + Math.random() * 2200) {
    if (!mine) return;
    clearTimeout(telling);
    telling = setTimeout(share, wait);
  }
  function choose(kind) {
    mine = clamp(kind | 0, 0, LIST.length - 1);
    try { localStorage.setItem(KEY, String(mine)); } catch {}
    later(350);
  }
  function later(wait) { clearTimeout(telling); telling = setTimeout(share, wait); }
  // Un nom ou un choix a changé : gardé ici, dit aux autres une fois qu'on a fini de toucher.
  function dress(change) {
    if (!mine) return;
    Object.assign(own(), change);
    try { localStorage.setItem(CHOICES, JSON.stringify(saved)); } catch {}
    later(700);
  }
  function receive(id, s, fresh) {
    if (!id || !Number.isInteger(s?.p) || s.p < 0 || s.p >= LIST.length) return;
    others.set(id, { p: s.p, n: cleanName(s.n).trim(), l: propre(s.l) });
    if (others.size > 300) others.delete(others.keys().next().value);
    if (fresh && typeof s.c === "string") love(game.people?.().find((p) => p.id === s.c), performance.now());
  }
  const kindOf = (person) => (person.isMe ? mine : others.get(person.id)?.p || 0);
  const choiceOf = (person) => (person.isMe ? own() : others.get(person.id));

  // ---------- La vie ----------

  let place = "";
  function tick(people, dt, now, mapId, map) {
    if (place !== mapId) { place = mapId; for (const p of people) pets.delete(p); }
    for (const person of people) {
      const kind = kindOf(person);
      if (!kind) { pets.delete(person); continue; }
      const { body, anim } = person;
      const x = body.x + (person.offsetX || 0), y = body.y + (person.offsetY || 0) + (person.sink || 0);
      let pet = pets.get(person);
      if (!pet || Math.hypot(pet.x - x, pet.y - y) > 320) {
        const d = body.d || 1;
        const [w0 = 20, w1 = 1260] = map.walls || [];
        const px = clamp(x - d * 30, w0, w1);
        pets.set(person, (pet = { x: px, y, d, trail: [[px, y, true]], phase: 0, run: 0, still: 0, alpha: 0, seen: now, sway: 0 }));
      }
      const away = body.swim || body.gear || body.sliding || person.vanish || person.riding || map.still;
      pet.alpha = clamp(pet.alpha + (away ? -dt * 4 : dt * 3));
      if (away) { pet.lost = true; continue; }
      if (pet.lost && !body.ground) continue;
      if (pet.lost) { pet.lost = false; if (pet.alpha < 0.5) { pet.trail = [[x, y, true]]; pet.x = x; pet.y = y; } }
      // Son chemin : les pas du maître, l'un après l'autre.
      const trail = pet.trail, last = trail[trail.length - 1];
      if (Math.hypot(last[0] - x, last[1] - y) > 3) trail.push([x, y, Boolean(body.ground)]);
      let long = 0;
      for (let i = trail.length - 1; i > 0; i -= 1) long += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
      while (trail.length > 1 && (long > GAP || (!trail[0][2] && body.ground))) {
        long -= Math.hypot(trail[1][0] - trail[0][0], trail[1][1] - trail[0][1]);
        trail.shift();
      }
      if (trail.length > 400) trail.splice(0, 200);
      const [gx, gy, ground] = trail[0];
      const k = 1 - Math.exp(-dt * 13), ox = pet.x;
      pet.x += (gx - pet.x) * k;
      pet.y += (gy - pet.y) * k;
      const speed = Math.abs(pet.x - ox) / Math.max(dt, 0.001);
      if (speed > 14) pet.d = Math.sign(pet.x - ox) || pet.d;
      else if (pet.still > 0.6) pet.d = x >= pet.x ? 1 : -1;
      pet.air = !ground || Math.abs(gy - pet.y) > 7;
      const going = clamp(speed / 130);
      pet.run += (going - pet.run) * Math.min(1, dt * 12);
      pet.phase += dt * (LIST[kind].hop ? 9 : 7) * (0.5 + speed / 95) * (going > 0.05 ? 1 : 0);
      pet.still = going > 0.08 ? 0 : pet.still + dt;
      pet.sway += (clamp(-pet.d * (pet.x - ox) / Math.max(dt, 0.001) / 260, -0.7, 0.7) - pet.sway) * Math.min(1, dt * 7);
      pet.sleep = anim.asleep > 0.6 ? Math.min(1, (pet.sleep || 0) + dt) : 0;
      pet.party = Boolean(body.dance);
      pet.size = 1.06 * (TAILLES[choiceOf(person)?.l[5] || 0].k) * (person.depthScale || 1);
      window.WorldPas?.paw(person, pet, now);
    }
  }

  // Leurs noms, au-dessus de la tête, dessinés comme les pseudos et en même temps qu'eux (app.js) : rien ne passe devant.
  function names(ctx, people, now) {
    for (const person of people) {
      const pet = pets.get(person), name = choiceOf(person)?.n;
      if (!name || !pet || pet.drawnAt !== now || (!person.isMe && (window.WorldArt.noNames?.() || game.muted?.(person.id)))) continue;
      window.WorldArt.petName(ctx, name, pet.x, pet.y - pet.top, pet.alpha);
    }
  }

  // Derrière les persos ; en 2,5D, app.js les donne un par un, à leur rang (rank).
  const rank = (person) => pets.get(person)?.y ?? person.body.y;
  function back(ctx, people, now) {
    for (const person of people) {
      const pet = pets.get(person), kind = kindOf(person);
      if (!pet || !kind || pet.alpha <= 0.02 || window.WorldArt.offView(ctx, pet.x, pet.y, 50)) continue;
      const joy = (now - (pet.loveAt ?? -1e9)) / 1000, glad = joy < 1.6;
      const hop = glad && !(pet.sleep > 0.5) ? Math.abs(Math.sin(joy * 7)) * 7 * (1 - joy / 1.6) : pet.party ? Math.abs(Math.sin(now / 250)) * 8 : LIST[kind].hop ? Math.abs(Math.sin(pet.phase)) * 5 * pet.run : 0;
      ctx.save();
      ctx.globalAlpha = pet.alpha;
      ctx.translate(pet.x, pet.y);
      ctx.scale(pet.size, pet.size);
      if (!pet.air) { ctx.beginPath(); ctx.ellipse(0, 0.6, 13 - hop * 0.5, 3, 0, 0, TAU); ctx.fillStyle = "rgba(10, 6, 24, .26)"; ctx.fill(); }
      ctx.translate(0, -hop);
      ctx.scale(pet.d, 1);
      const t = now / 1000 + (pet.seen % 1000) / 200;
      draw(ctx, kind, { t, run: pet.run, phase: pet.phase, sit: pet.still > 1.2 && !pet.party, sleep: pet.sleep, blink: t % 3.7 < 0.13 || glad && joy > 0.1, air: pet.air, sway: pet.sway, heureux: glad && !(pet.sleep > 0.5) }, choiceOf(person)?.l);
      ctx.restore();
      // Le nom suit la tête en douceur quand il s'assoit ou se couche.
      const top = Dessin.haut(kind, { sit: pet.still > 1.2 && !pet.party, sleep: pet.sleep }, choiceOf(person)?.l) * pet.size + hop * pet.size;
      pet.top = pet.top && pet.drawnAt ? pet.top + (top - pet.top) * 0.18 : top;
      pet.drawnAt = now;
      if (glad) for (let i = 0; i < 3; i += 1) {
        const u = joy / 1.6 - i * 0.14;
        if (u <= 0 || u >= 0.8) continue;
        ctx.save();
        ctx.globalAlpha = pet.alpha * Math.min(1, u * 8, (0.8 - u) * 4);
        window.WorldArt.heart(ctx, pet.x + (i - 1) * 10 + Math.sin(u * 7 + i) * 3, pet.y - (40 + u * 34) * pet.size, 7 + i % 2 * 3);
        ctx.fillStyle = i % 2 ? "#ff8fb8" : "#ff4f8b"; ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = "#1f1226"; ctx.stroke();
        ctx.restore();
      }
      if (pet.sleep >= 1) {
        const u = (t * 0.5) % 1;
        ctx.save();
        ctx.globalAlpha = pet.alpha * Math.min(1, u * 5, (1 - u) * 3);
        ctx.font = `800 ${7 + u * 4}px ${window.WorldArt.FONT}`;
        ctx.lineWidth = 2.4; ctx.strokeStyle = "#1f1226"; ctx.fillStyle = "#f2f6ff";
        const zx = pet.x + pet.d * 16 + Math.sin(u * 5) * 2, zy = pet.y - 20 * pet.size - u * 15;
        ctx.strokeText("z", zx, zy); ctx.fillText("z", zx, zy);
        ctx.restore();
      }
    }
  }

  // ---------- L'onglet d'Apparence ----------

  const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; return e; };
  function picker(box) {
    // En haut : l'animal, en grand et vivant ; on le caresse en le touchant. À côté, son nom.
    const top = el("div", "monde-compagnon-haut"), stage = el("canvas", "monde-compagnon-scene"), side = el("div", "monde-compagnon-nom");
    stage.width = 440; stage.height = 300; stage.title = "Touche-le pour le caresser";
    const label = el("label", "", "SON NOM"), field = el("input");
    field.type = "text"; field.maxLength = NAME_MAX; field.autocomplete = "off"; field.spellcheck = false; field.enterKeyHint = "done";
    label.append(field);
    const luck = el("button", "monde-compagnon-hasard", "Au hasard"); luck.type = "button";
    side.append(label, luck);
    top.append(stage, side);
    box.append(top);
    field.addEventListener("keydown", (event) => { if (event.key !== "Escape") event.stopPropagation(); if (event.key === "Enter") field.blur(); });
    field.addEventListener("keyup", (event) => event.stopPropagation());
    field.addEventListener("input", () => dress({ n: cleanName(field.value).trim() }));
    field.addEventListener("blur", () => { field.value = own().n; });

    const row = (title) => { const part = el("section", "monde-compagnon-part"); part.append(el("h4", "", title)); const list = el("div", "monde-compagnon-liste"); part.append(list); box.append(part); return { part, list }; };
    const thumb = (button, w = 108, h = 108) => { const canvas = el("canvas"); canvas.width = w; canvas.height = h; button.prepend(canvas); return canvas.getContext("2d"); };
    const redraw = [];

    const animals = row("ANIMAL");
    const kinds = LIST.map((item, kind) => {
      const button = el("button", "monde-compagnon"); button.type = "button"; button.title = item.label;
      button.append(el("small", "", item.short));
      const c = thumb(button);
      redraw.push(() => {
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 108, 108);
        if (kind) { const z = Math.min(2.15, 95 / Dessin.haut(kind, { sit: true }, own(kind).l)); c.translate(54, 101); c.scale(z, z); draw(c, kind, { t: 0.4, sit: true }, own(kind).l); }
        else { c.lineWidth = 7; c.lineCap = "round"; c.strokeStyle = "rgba(255, 255, 255, .35)"; c.beginPath(); c.arc(54, 54, 26, 0, TAU); c.moveTo(36, 72); c.lineTo(72, 36); c.stroke(); }
        button.setAttribute("aria-pressed", String(kind === mine));
      });
      button.addEventListener("click", () => { choose(kind); gladAt = performance.now(); refresh(); });
      animals.list.append(button);
      return button;
    });

    // Les choix : une pastille pour les couleurs, l'animal lui-même pour le motif et l'accessoire.
    const parts = [["ROBE", "robe"], ["MOTIF", "image"], ["YEUX", "yeux"], ["ACCESSOIRE", "image"], ["COULEUR DE L'ACCESSOIRE", "teinte"], ["TAILLE", "mot"]].map(([title, look], index) => {
      const { part, list } = row(title);
      Dessin.CHOIX[index].forEach((item, value) => {
        const button = el("button", look === "image" ? "monde-compagnon" : look === "mot" ? "monde-compagnon-mot" : "monde-compagnon-pastille");
        button.type = "button"; button.title = item.label; button.setAttribute("aria-label", item.label);
        const c = look === "image" ? thumb(button) : null;
        if (look === "image") button.append(el("small", "", item.label));
        if (look === "mot") button.textContent = item.label;
        redraw.push(() => {
          const l = own().l, mineToo = mine && LIST[mine];
          button.setAttribute("aria-pressed", String(l[index] === value));
          if (!mineToo) return;
          const nature = LIST[mine];
          if (look === "robe") { const r = value ? item : nature; button.style.background = `linear-gradient(135deg, ${r.body} 0 50%, ${r.belly} 50% 74%, ${r.mark} 74%)`; }
          if (look === "yeux") button.style.background = item.c2 ? `linear-gradient(90deg, ${item.c} 50%, ${item.c2} 50%)` : item.c || nature.yeux;
          if (look === "teinte") button.style.background = item.c;
          if (c) { const tried = l.slice(); tried[index] = value; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 108, 108); const z = Math.min(2.5, 98 / Dessin.haut(mine, { sit: true }, tried)); c.translate(50, 104); c.scale(z, z); draw(c, mine, { t: 0.4, sit: true }, tried); }
        });
        button.addEventListener("click", () => { const l = own().l.slice(); l[index] = value; dress({ l }); gladAt = performance.now(); refresh(); });
        list.append(button);
      });
      return part;
    });

    let gladAt = -1e9;
    function refresh() {
      for (const f of redraw) f();
      top.hidden = !mine;
      parts.forEach((part, i) => { part.hidden = !mine || (i === 4 && !own().l[3]); });
      if (mine && document.activeElement !== field) field.value = own().n;
      if (mine) field.placeholder = `${LIST[mine].noms[0]}, ${LIST[mine].noms[1]}…`;
    }
    luck.addEventListener("click", () => {
      const pick = (n) => Math.floor(Math.random() * n), l = Dessin.CHOIX.map((list) => pick(list.length));
      if (Math.random() < 0.4) l[1] = 0;
      dress({ l, n: own().n || LIST[mine].noms[pick(LIST[mine].noms.length)] });
      gladAt = performance.now(); refresh();
    });
    stage.addEventListener("click", () => { gladAt = performance.now(); game.sound?.("pop", undefined, 0.5); });

    // La scène ne bouge que si on la regarde. Il s'assoit, se promène, puis s'endort.
    const c = stage.getContext("2d");
    function play(now) {
      requestAnimationFrame(play);
      if (!mine || !stage.offsetParent) return;
      const t = now / 1000, turn = t % 16, joy = (now - gladAt) / 1000, glad = joy < 1.6, run = glad || turn < 6 || turn > 12 ? 0 : Math.min(1, (turn - 6) * 2, (12 - turn) * 2);
      const walk = ((clamp(turn, 6, 12) - 6) / 6) * TAU, way = Math.cos(walk) < 0 ? -1 : 1, x = 24 * Math.sin(walk);
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 440, 300);
      const sky = c.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, "#4b3a86"); sky.addColorStop(0.72, "#8a63b4"); sky.addColorStop(1, "#c98fb4");
      c.fillStyle = sky; c.fillRect(0, 0, 440, 300);
      for (const [cx, cy, rx, ry, color] of [[90, 300, 230, 74, "#5f9a68"], [360, 306, 260, 82, "#549062"], [220, 318, 330, 74, "#7cb86f"]]) { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fillStyle = color; c.fill(); }
      c.translate(220, 272); c.scale(4.6, 4.6); c.translate(x, 0);
      const k = TAILLES[own().l[5]].k, hop = glad ? Math.abs(Math.sin(joy * 7)) * 6 * (1 - joy / 1.6) : LIST[mine].hop ? Math.abs(Math.sin(t * 8)) * 4 * run : 0;
      c.scale(k, k);
      c.beginPath(); c.ellipse(0, 0.6, 13 - hop * 0.5, 2.8, 0, 0, TAU); c.fillStyle = "rgba(24, 12, 44, .28)"; c.fill();
      c.translate(0, -hop); c.scale(way, 1);
      draw(c, mine, { t, run, phase: t * 8, sit: !run && !glad, sleep: turn > 13 && !glad ? 1 : 0, blink: t % 3.7 < 0.13, heureux: glad }, own().l);
    }
    refresh();
    requestAnimationFrame(play);
  }

  window.WorldCompagnon = { names, NAME, LIST, build: (config) => { game = config; }, choose, receive, tell, tick, back, rank, at, stroke, draw, picker, dress, mine: () => mine };
})();
