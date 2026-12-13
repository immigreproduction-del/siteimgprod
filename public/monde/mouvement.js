/* Réactions locales des corps et duos. Aucun état de jeu ni paquet supplémentaire. */
(() => {
  "use strict";
  if (!window.WorldMaps.desktop) return;
  const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = { get matches() { return window.kafMotionReduced ?? systemMotion.matches; } };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const hash = (value) => { let n = 7; for (const ch of String(value)) n = (n * 31 + ch.charCodeAt(0)) | 0; return Math.abs(n); };
  const P = (v) => v * 1280 / 1672;
  // Hotspots relevés sur les cartes ; les coordonnées studio sont ramenées à 1280 × 720.
  const HOTSPOTS = {
    vieilleboite: [[340, 556, 94, "#ff65c5"], [940, 556, 94, "#61dcff"], [640, 572, 92, "#ffd23e"]],
    boite: [[P(363), P(541), 88, "#ff65c5"], [P(822), P(541), 88, "#61dcff"], [P(1376), P(633), 82, "#ffd23e"]],
    studio: [[363 * 1280 / 1672, 541 * 1280 / 1672, 76, "#ff65c5"], [822 * 1280 / 1672, 541 * 1280 / 1672, 76, "#61dcff"], [1578 * 1280 / 1672, 763 * 1280 / 1672, 84, "#ffd23e"]],
    kafe: [[826, 466, 76, "#ffc86a"], [1487, 508, 78, "#73dfff"], [1350, 508, 75, "#f58cff"]],
    kafsetup: [[1120, 465, 86, "#61dcff"], [940, 515, 76, "#ff69c5"], [1260, 548, 82, "#ffd23e"]],
  };
  const spring = (x, v, target, speed, dt) => {
    const d = x - target, k = v + speed * d, decay = Math.exp(-speed * dt);
    return [target + (d + k * dt) * decay, (v - speed * k * dt) * decay];
  };
  // Réactions décoratives locales : leur calendrier vient de l'id et du temps immobile,
  // sans paquet réseau ni tirage aléatoire différent chez chaque client.
  function personality(person, now, people) {
    const { body: b, anim: a } = person;
    if (reduced.matches) { a.personality = null; a.reaction = null; return; }
    const still = a.still || 0;
    if (a.personality?.until <= now) a.personality = null;
    if (a.reaction?.until <= now) a.reaction = null;

    const busy = !b.ground || b.sit || b.dance || b.swim || b.climb || b.sliding || b.carry || person.drink || person.gesture || person.emote || person.bubbles?.length;
    const seed = a.idleSeed ??= hash(person.id);
    const cycle = 13 + seed % 7;
    const idleCycle = Math.floor((still + seed % cycle) / cycle);
    if (busy || still < 7) a.idleCycle = idleCycle;
    else if (idleCycle > (a.idleCycle ?? idleCycle)) {
      a.idleCycle = idleCycle;
      const kinds = ["scratch", "stretch", "look", "yawn"];
      a.personality = { kind: kinds[(seed + idleCycle) % kinds.length], at: now, until: now + 1250 + (seed % 4) * 180 };
    }

    if (now < (a.nextLook || 0)) return;
    a.nextLook = now + 140 + seed % 50;
    let nearest = null, distance = 180;
    if (!busy && still > 0.8) for (const other of people.values()) {
      if (other === person || other.vanish || !other.body) continue;
      const d = Math.hypot(other.body.x - b.x, other.body.y - b.y);
      if (d < distance) { distance = d; nearest = other; }
    }
    if (nearest) {
      if ((a.nearId !== nearest.id || a.nearDistance >= 105) && distance < 105 && now - (a.noticeAt || -Infinity) > 4000) {
        a.noticeAt = now;
        a.reaction = { kind: "notice", at: now, until: now + 780, face: Math.sign(nearest.body.x - b.x) || 1 };
      }
      a.nearId = nearest.id;
      a.nearDistance = distance;
    } else { a.nearId = ""; a.nearDistance = Infinity; }
  }
  // Freinage, changement de sens et reprise d'appui. Le pivot reste entre les pieds.
  function step(person, dt, now, people, map) {
    const {body:b, anim:a} = person;
    if (!a || !b) return;
    personality(person, now, people);
    machineReaction(person, now, map);
    if (reduced.matches || b.gear || b.climb || b.sliding || b.aisle || b.carry || person.vanish) {
      a.impulse = null;
      return;
    }
    const s = a.impulse ||= { lean:0, v:0, press:0, pv:0, vx:b.vx, vy:b.vy, ground:!!b.ground, sit:!!b.sit, swim:!!b.swim, dance:!!b.dance };
    if (!a.lastRunAt && !b.vx && !s.vx && s.ground === !!b.ground && s.sit === !!b.sit &&
        s.swim === !!b.swim && s.dance === !!b.dance && !(person.gesture?.until > now) &&
        Math.abs(s.lean)+Math.abs(s.v)+Math.abs(s.press)+Math.abs(s.pv) < 0.0001) {
      s.vy=b.vy;
      return;
    }
    const h = clamp(dt,0,0.1);
    const speedNow = Math.hypot(b.vx || 0, b.vy || 0);
    if (speedNow > 245 && b.ground) a.lastRunAt = now;
    else if (a.lastRunAt && now - a.lastRunAt > 900 && now - a.lastRunAt < 7000 && !a.reaction && !b.swim) {
      a.reaction = { kind: "pant", at: now, until: now + 1050 };
      a.lastRunAt = 0;
    } else if (a.lastRunAt && now - a.lastRunAt >= 7000) a.lastRunAt = 0;
    if (s.swim && !b.swim && b.ground) a.reaction = { kind: "splash", at: now, until: now + 900 };
    const speed = clamp(b.vx / 320,-1,1);
    if (!s.ground && b.ground && s.vy > 180) s.pv += Math.min(2.7,s.vy*0.004);
    if (s.sit !== !!b.sit) s.pv = b.sit ? 3.2 : -2.8;
    if (s.swim !== !!b.swim) s.pv = b.swim ? 2 : -2;
    if (s.dance !== !!b.dance) s.pv = b.dance ? -2.3 : 1.8;
    if (b.ground && !b.sit && !b.dance) s.v += clamp((s.vx-b.vx)*0.004,-1.7,1.7);
    let lean = b.sit || b.dance ? 0 : speed * (b.swim ? 0.095 : b.ground ? 0.061 : 0.042);
    if (a.machine?.until > now && b.ground && !b.sit) {
      const u = (a.machine.until - now) / (a.machine.until - a.machine.at);
      lean += a.machine.side * 0.065 * Math.sin(Math.PI * (1 - u));
      s.press += 0.025 * Math.sin(Math.PI * (1 - u));
    }
    const g = person.gesture;
    if (g && now < g.until && (g.g === 5 || g.g === 6) && b.ground && !b.dance && !b.sit) {
      const other = people.get(g.to);
      if (other) lean += Math.sign(other.body.x-b.x)*0.115*Math.sin(Math.PI*(now-g.at)/(g.until-g.at));
    }
    // Un salut adressé devient une petite révérence, sans immobiliser ni déplacer le joueur.
    if (g?.g === 7 && g.to && now < g.until && b.ground && !b.dance && !b.sit) {
      const other = people.get(g.to);
      if (other) lean += Math.sign(other.body.x-b.x) * 0.055 * Math.sin(Math.PI * clamp((now-g.at)/(g.until-g.at), 0, 1));
    }
    [s.lean,s.v] = spring(s.lean,s.v,lean,14,h);
    [s.press,s.pv] = spring(s.press,s.pv,0,19,h);
    s.lean = clamp(s.lean,-0.16,0.16);
    s.press = clamp(s.press,-0.085,0.085);
    s.vx=b.vx; s.vy=b.vy; s.ground=!!b.ground; s.sit=!!b.sit; s.swim=!!b.swim; s.dance=!!b.dance;
  }

  function machineReaction(person, now, map) {
    const b = person.body, a = person.anim;
    if (!map || reduced.matches || !b.ground || b.sit || b.swim || b.dance || person.gesture || person.vanish) return;
    const id = typeof map === "string" ? map : map.id;
    const spots = HOTSPOTS[id];
    if (!spots) return;
    const speed = Math.hypot(b.vx || 0, b.vy || 0);
    const landed = b.landed != null && a.machineLanded !== b.landed;
    if (landed) a.machineLanded = b.landed;
    if (speed < 100 && !landed) return;
    let hit = null, dist = Infinity;
    for (const [x, y, radius, color] of spots) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < Math.min(radius, dist)) { dist = d; hit = { x, y, color }; }
    }
    if (!hit || now - (a.machineAt || -Infinity) < 2800) return;
    a.machineAt = now;
    const dx = b.x - hit.x;
    a.machine = { at: now, until: now + 820, x: hit.x, y: hit.y, color: hit.color, side: Math.sign(dx) || (hash(person.id) % 2 ? 1 : -1) };
  }

  // Un seul appel à gesture, sur accord explicite. Perte de focus, départ ou silence annulent l'offre.
  let offer, timer;
  function dismiss() {
    clearTimeout(timer);
    offer?.remove();
    offer = null;
  }
  function invite(person, index, reply) {
    if (document.hidden || window.kafappDnd?.get() || offer || ![5,6,"seat","photo"].includes(index)) return;
    const bar = document.createElement("aside");
    bar.className = "duo-offer";
    bar.setAttribute("aria-label","Geste proposé");
    const text = document.createElement("span");
    text.setAttribute("role","status");
    text.textContent = person.name + (index === "seat" ? " veut s’asseoir avec toi" : index === "photo" ? " propose une photo à deux" : index === 5 ? " te tend la main" : " te propose un câlin");
    const yes = document.createElement("button");
    yes.type = "button";
    yes.textContent = index === "seat" ? "S’asseoir" : index === "photo" ? "Poser" : index === 5 ? "Tape là !" : "Câlin !";
    yes.onclick = () => { if (offer !== bar) return; dismiss(); if (!window.kafappDnd?.get()) reply(); };
    const no = document.createElement("button");
    no.type = "button"; no.textContent = "×"; no.setAttribute("aria-label","Décliner");
    no.onclick = dismiss;
    bar.addEventListener("keydown", e => {
      if (e.key === "Escape") dismiss();
      e.stopPropagation();
    });
    bar.append(text,yes,no);
    document.body.append(bar);
    offer = bar;
    timer = setTimeout(dismiss, 5500);
  }
  window.addEventListener("blur", dismiss);
  document.addEventListener("keydown", e => { if (offer && e.key === "Escape") dismiss(); });
  function pair(person, target, now, duration) {
    const a = person.gesture, b = target.gesture;
    if (!a || !b || a.paired || b.paired || a.to !== target.id || b.to !== person.id ||
        (a.g !== 5 && a.g !== 6) || b.g !== a.g || now < b.at || now - b.at > 6000) return false;
    for (const action of [a,b]) {
      action.paired = true;
      action.at = now;
      action.until = now + duration;
    }
    return true;
  }
  window.WorldMotion = {step,invite,dismiss,pair};
})();
