/* Réactions locales des corps et duos. Aucun état de jeu ni paquet supplémentaire. */
(() => {
  "use strict";
  if (!window.WorldMaps.desktop) return;
  const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = { get matches() { return window.kafMotionReduced ?? systemMotion.matches; } };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const hash = (value) => { let n = 7; for (const ch of String(value)) n = (n * 31 + ch.charCodeAt(0)) | 0; return Math.abs(n); };
  const P = (v) => v * 1280 / 1672;
  const TAU = Math.PI * 2;
  const COLD_MAPS = new Set(["pistes", "piste", "station", "lac", "sommet", "telesiege"]);
  const HOT_MAPS = new Set(["erg", "sahara", "oasis", "armadillo", "armaville", "armagare", "dispensaire"]);
  const MUSIC_MAPS = new Set(["boite", "vieilleboite", "studio"]);
  const cues = new WeakMap();
  let climateFrame;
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
  const grounded = (person) => {
    const b = person?.body;
    return b?.ground && !b.ground.hover && !b.sit && !b.dance && !b.swim && !b.climb && !b.sliding &&
      !b.gear && !b.carry && !person.ride && !person.vanish;
  };
  const sideTo = (a, b) => Math.sign(b.body.x - a.body.x) || (String(a.id) < String(b.id) ? 1 : -1);
  const mapId = (map) => typeof map === "string" ? map : map?.id;

  function bareHeight(person) {
    const bare = { ...person, anim: {}, look: { ...person.look, h: 0, hr: 0, a: 0, wh: 0 } };
    return clamp(window.WorldArt?.topOf?.(bare) || 49, 26, 83);
  }

  function closePair(person, other, now) {
    const a = person.gesture, b = other?.gesture;
    if (!a?.paired || !b?.paired || a.g !== b.g || a.to !== other.id || b.to !== person.id ||
        (a.g !== 5 && a.g !== 6) || now < a.at || now >= Math.min(a.until, b.until) ||
        !grounded(person) || !grounded(other)) return false;
    const dx = Math.abs(person.body.x - other.body.x);
    const dy = Math.abs(person.body.y - other.body.y);
    return dx <= (a.g === 5 ? 66 : 49) && dy <= 23;
  }

  // Le contact suit les deux morphologies, sans prendre un chapeau pour l’épaule.
  function contact(person, other, now) {
    if (reduced.matches || !closePair(person, other, now)) return null;
    const hug = person.gesture.g === 6;
    const progress = (now - person.gesture.at) / (person.gesture.until - person.gesture.at);
    const reach = Math.min(clamp((progress - .14) / .16, 0, 1), clamp((.69 - progress) / .18, 0, 1));
    if (!reach) return null;
    const side = sideTo(person, other);
    function anchor(actor, direction) {
      const { body } = actor;
      const depth = actor.depthScale || 1;
      const height = bareHeight(actor) * depth;
      const feel = (hug ? .43 : .65) * height;
      const x = body.x + (actor.offsetX || 0) + direction * height * .21;
      const y = body.y + (actor.offsetY || 0) + (actor.sink || 0) - feel;
      return { x, y };
    }
    return { hug, reach, progress, first: anchor(person, side), second: anchor(other, -side) };
  }
  function cue(map, kind, target, source) {
    if (!map || typeof map !== "object" || reduced.matches || !Number.isFinite(target?.x) || !Number.isFinite(target.y)) return;
    cues.set(map, { kind, target, source, at: performance.now() });
  }

  function watch(anim, x, y, now) {
    anim.gazeTX = clamp(x / 92, -1, 1);
    anim.gazeTY = clamp(y / 110, -.6, .6);
    anim.gazeAt = anim.motionGazeAt = now + 240;
  }

  function releaseGaze(anim, now) {
    if (anim.motionGazeAt != null && anim.motionGazeAt === anim.gazeAt) anim.gazeAt = now - 1;
    anim.motionGazeAt = undefined;
  }

  function pointOfInterest(person, map, now) {
    const item = cues.get(map);
    if (!item || item.source === person || item.target.state === "gone") return null;
    const age = now - item.at;
    if (age < 0 || age > (item.kind === "drop" ? 1400 : 780)) return null;
    const { x, y } = item.target;
    const radius = item.kind === "drop" ? 230 : 290;
    if (Math.hypot(x - person.body.x, y - person.body.y + 24) > radius) return null;
    return item;
  }

  // Le calendrier dépend de l'identité et du temps passé immobile.
  function personality(person, now, people, interest) {
    const { body: b, anim: a } = person;
    const still = a.still || 0;
    if (a.personality?.until <= now) a.personality = null;
    if (a.reaction?.until <= now) a.reaction = null;

    const moving = Math.abs(b.vx || 0) > 24 || (b.aisle && Math.abs(b.vy || 0) > 24);
    const busy = !b.ground || b.dance || b.swim || moving || a.asleep > .3 || person.status === "AFK" ||
      person.drink || person.gesture || person.emote || person.bubbles?.length;
    const resting = !busy && !b.sit && still >= 7 && still < 27;
    const seed = a.idleSeed ??= hash(person.id);
    const cycle = 8.6 + (seed % 4) * .55;
    const idleCycle = Math.floor((still - 7 + (seed % 10) * .27) / cycle);
    if (!resting || interest) {
      a.personality = null;
      if (!resting) a.idleCycle = still < 7 ? -1 : idleCycle;
    } else if (idleCycle !== a.idleCycle) {
      a.idleCycle = idleCycle;
      const kinds = ["scratch", "stretch", "look"];
      const kind = still >= 18 ? "yawn" : kinds[(seed + idleCycle) % kinds.length];
      a.personality = { kind, at: now, until: now + (kind === "yawn" ? 1560 : 920 + (seed % 4) * 140) };
    }

    if (busy) {
      releaseGaze(a, now);
      return;
    }
    if (interest) {
      const dx = interest.target.x - b.x, dy = interest.target.y - b.y + 24;
      watch(a, dx, dy, now);
      if (interest.kind === "drop" && a.seenDrop !== interest.at && now - interest.at < 580) {
        a.seenDrop = interest.at;
        if (!a.reaction) a.reaction = { kind: "notice", at: now, until: now + 640, face: Math.sign(dx) || b.d || 1 };
      }
      return;
    }
    if (a.reaction?.thunder) {
      watch(a, a.reaction.face * 120, -60, now);
      return;
    }
    if (now < (a.nextLook || 0)) return;
    a.nextLook = now + 140 + seed % 50;
    let nearest = null, distance = 180, greeting = null, greetingDistance = 150;
    for (const other of people.values()) {
      if (other === person || other.vanish || !other.body) continue;
      const d = Math.hypot(other.body.x - b.x, other.body.y - b.y);
      if (still > 0.8 && d < distance) { distance = d; nearest = other; }
      const g = other.gesture;
      if (Math.abs(b.vx || 0) < 32 && d < greetingDistance && g?.to === person.id &&
          (g.g === 0 || g.g === 3 || g.g === 7) && now >= g.at && now - g.at < 540) {
        greeting = other;
        greetingDistance = d;
      }
    }
    if (!a.reaction && greeting && now - (a.noticeAt ?? -Infinity) > 1600) {
      a.noticeAt = now;
      a.reaction = { kind: "notice", at: now, until: now + 730, face: sideTo(person, greeting) };
    }
    if (nearest) {
      const idling = a.personality?.kind === "look";
      if (!idling && distance < 145) watch(a, nearest.body.x - b.x, nearest.body.y - b.y, now);
      if (!a.reaction && (a.nearId !== nearest.id || a.nearDistance >= 105) && distance < 105 && now - (a.noticeAt ?? -Infinity) > 4000) {
        a.noticeAt = now;
        a.reaction = { kind: "notice", at: now, until: now + 780, face: Math.sign(nearest.body.x - b.x) || 1 };
      }
      a.nearId = nearest.id;
      a.nearDistance = distance;
    } else {
      a.nearId = "";
      a.nearDistance = Infinity;
      releaseGaze(a, now);
    }
  }
  function climate(map, now) {
    if (climateFrame && climateFrame.map === map && climateFrame.now === now) return climateFrame;
    const id = mapId(map);
    const time = Number.isFinite(map?.t) ? map.t : now / 1000;
    const winter = window.WorldFete?.season?.() === "noel";
    const outdoors = !map?.indoor;
    const hotRegion = HOT_MAPS.has(id) || id === "plage";
    const altitude = outdoors && hotRegion ? window.WorldSky?.state?.().altitude || 0 : 0;
    return climateFrame = {
      map, now, time,
      wind: outdoors ? window.WorldEscales?.breeze?.(id,time) || 0 : 0,
      cold: outdoors && (COLD_MAPS.has(id) || (winter && !hotRegion)),
      heat: outdoors && !winter && hotRegion ? clamp((altitude - .62) / .32, 0, 1) : 0,
      music: MUSIC_MAPS.has(id) && window.WorldScreen?.playing?.(),
    };
  }

  function winterTop(person) {
    const top = person.look?.wt | 0;
    return window.WorldHabits?.WARDROBE?.wt?.[top]?.id ?? ["", "doudoune", "pull"][top];
  }

  function idleEnvironment(person, s, env, speed, interest, now) {
    const { body: b, anim: a } = person;
    s.sweat = null;
    if (!b.ground || b.swim || b.dance || person.gesture || person.emote || a.asleep > .3 || person.status === "AFK") return 0;
    const seed = a.idleSeed;
    const time = env.time % 3600;
    const top = winterTop(person);
    if (env.heat > .2 && (speed > 34 || env.heat > .65 || top)) {
      const phase = ((time + (seed % 31) / 8) % 8) / 1.15;
      if (phase < 1) s.sweat = { phase, strength: env.heat };
    }
    if (speed > 26 || b.sit || person.drink) return 0;
    if (interest?.kind === "note") {
      const age = (now - interest.at) / 1000;
      return (person.body.d || 1) * .046 * Math.exp(-age * 6) * Math.sin(age * 19);
    }
    if (env.music) return .037 * Math.sin(time * TAU) * Math.abs(Math.sin(time * TAU * 2));
    if (env.cold) {
      const phase = (time + (seed % 43) / 6) % (top === "doudoune" ? 13 : 9);
      if (phase < .72) {
        const warmth = top === "doudoune" ? .34 : top === "pull" ? .55 : 1;
        return Math.sin(phase * TAU * 6) * Math.sin(phase * Math.PI / .72) * .059 * warmth;
      }
    }
    if (!a.personality && a.still > 2 && a.still < 15) return Math.sin(time * 1.5 + seed % 13) * .012;
    return 0;
  }

  function checkImpact(person, s, now, h, vx) {
    const b = person.body;
    const key = window.WorldPhysics?.KEY;
    if (!key || !b.ground || !s.ground || b.sit || b.dance || b.swim || b.ground.hover || b.ground.move || h > .07) return;
    const intent = Number(Boolean(b.k & key.right)) - Number(Boolean(b.k & key.left));
    // Le freinage volontaire et le demi-tour n'ont pas la direction maintenue d'un choc.
    if (!intent || s.vx * intent < 105 || Math.abs(vx) > 16 ||
        Math.abs(b.x - s.x) > Math.max(12, Math.abs(s.vx) * h * 1.4) || s.bump?.until > now) return;
    const force = clamp((Math.abs(s.vx) - 75) / 240, .24, 1);
    s.bump = { at: now, until: now + 460, side: intent, force };
    s.v -= intent * force * 2.8;
    s.pv += force * 2;
  }

  function exertion(person, s, now, h, speed) {
    const { body: b, anim: a } = person;
    const running = b.ground && !b.sit && !b.dance && !b.swim &&
      (speed > 265 || (speed > 40 && Boolean(b.k & (window.WorldPhysics?.KEY?.run || 0))));
    if (running) {
      s.effort = Math.min(1.8, (s.effort || 0) + h);
      s.ranAt = now;
      return;
    }
    if (!s.effort || now - s.ranAt < 370) return;
    if (now - s.ranAt > 2400 || s.effort < .7) {
      s.effort = 0;
    } else if (b.ground && !b.swim && !b.sit && !b.dance && speed < 40 && !a.reaction && !person.gesture) {
      a.reaction = { kind: "pant", at: now, until: now + 930 };
      s.effort = 0;
    }
  }

  // Le pivot reste entre les pieds. Les poses lisent le corps simulé et écrivent dans anim.
  function step(person, dt, now, people, map) {
    const { body: b, anim: a } = person;
    if (!a || !b) return;
    if (reduced.matches || b.gear || b.climb || b.sliding || b.carry || person.ride || person.vanish) {
      a.impulse = null;
      a.personality = null;
      a.reaction = null;
      a.machine = null;
      releaseGaze(a, now);
      return;
    }
    const interest = pointOfInterest(person, map, now);
    personality(person, now, people, interest);
    machineReaction(person, now, map);
    const together = window.KafCompagnie?.motion(person, map, now);
    const g = person.gesture;
    const pair = g?.paired && people.get(g.to);
    const touching = pair && closePair(person, pair, now);
    const vx = b.vx || 0, vy = b.vy || 0;
    const s = a.impulse ||= { lean: 0, v: 0, press: 0, pv: 0, vx, vy, x: b.x, ground: !!b.ground,
      sit: !!b.sit, swim: !!b.swim, dance: !!b.dance, landed: b.landed, water: 0 };
    const h = clamp(dt, 0, .1);
    const speedNow = Math.hypot(vx, b.aisle ? vy : 0);
    exertion(person, s, now, h, speedNow);
    checkImpact(person, s, now, h, vx);
    if (b.swim) {
      s.water += h;
      s.wet = null;
    } else if (s.swim) {
      if (s.water >= .12) s.wet = { at: now, until: now + 1050, shakeAt: b.ground ? now : undefined };
      s.water = 0;
    }
    if (s.wet?.until > now && b.ground) s.wet.shakeAt ??= now;
    if (b.ground && (!s.ground || (b.landed != null && b.landed !== s.landed))) {
      const height = b.landSpeed || s.vy;
      if (height > 130) s.pv += clamp((height - 110) * .0034, 0, 2.85);
    }
    if (s.sit !== !!b.sit) s.pv = b.sit ? 3.2 : -2.8;
    if (s.swim !== !!b.swim) s.pv = b.swim ? 2 : -2;
    if (s.dance !== !!b.dance) s.pv = b.dance ? -2.3 : 1.8;
    if (b.ground && !b.sit && !b.dance) s.v += clamp((s.vx - vx) * .004, -1.7, 1.7);
    const speed = clamp(vx / 320, -1, 1);
    let lean = b.sit || b.dance ? 0 : speed * (b.swim ? .095 : b.ground ? .061 : .042);
    let press = 0;
    const env = climate(map, now);
    const fabric = b.swim ? 0 : env.wind * (.88 + .12 * Math.sin(env.time * 6 + a.idleSeed));
    s.wind = (s.wind || 0) + (fabric - (s.wind || 0)) * (1 - Math.exp(-h * 9));
    if (b.ground && !b.sit && !b.dance && !g && !person.windLean) lean -= s.wind * .049;
    const fidget = idleEnvironment(person, s, env, speedNow, interest, now);
    const shakeAge = (now - (s.wet?.shakeAt ?? -Infinity)) / 1000;
    const shaking = shakeAge < .55 && b.ground && !b.dance && !b.sit && !g;
    if (shaking) {
      const strength = Math.sin(Math.PI * shakeAge / .55);
      lean += Math.sin(shakeAge * TAU * 5) * strength * .072;
      press += strength * .032;
    }
    if (a.reaction?.thunder && b.ground && !b.dance) {
      const age = (now - a.reaction.at) / 1000;
      const recoil = Math.sin(age * 14) * Math.exp(-age * 5);
      lean -= a.reaction.face * recoil * .16;
      press += Math.max(0, recoil) * .07;
    }
    if (a.machine?.until > now && b.ground && !b.sit) {
      const u = (a.machine.until - now) / (a.machine.until - a.machine.at);
      const pulse = Math.sin(Math.PI * (1 - u));
      lean += a.machine.side * .065 * pulse;
      press += .025 * pulse;
    }
    if (touching) {
      const p = clamp((now - g.at) / (g.until - g.at), 0, 1);
      lean += sideTo(person, pair) * (g.g === 6 ? .14 : .105) * Math.sin(Math.PI * p);
    }
    if (together) {
      lean += together.lean;
      press += together.press;
    }
    // Un salut adressé devient une petite révérence, sans immobiliser ni déplacer le joueur.
    if (g?.g === 7 && g.to && now < g.until && b.ground && !b.dance && !b.sit) {
      const other = people.get(g.to);
      if (other) lean += Math.sign(other.body.x-b.x) * 0.055 * Math.sin(Math.PI * clamp((now-g.at)/(g.until-g.at), 0, 1));
    }
    const ufo = !b.sit && !b.swim &&
      (window.WorldArt?.ridesUfo?.(person.look) ?? (person.look?.p === 9 && person.look?.sc === 1));
    // La soucoupe bascule d'un bloc, les quadrupèdes plient moins que les silhouettes rondes.
    const bodyFlex = ufo ? .34 : person.look?.p === 4 || person.look?.p === 7 ? .72 : 1;
    [s.bodyLean, s.v] = spring(s.bodyLean || 0, s.v, lean, 14, h);
    [s.bodyPress, s.pv] = spring(s.bodyPress || 0, s.pv, press, 19, h);
    s.lean = clamp(s.bodyLean * (ufo ? .78 : 1) + fidget * bodyFlex, -.16, .16);
    s.press = clamp(s.bodyPress * bodyFlex, -.085, .085);
    s.vx = vx; s.vy = vy; s.x = b.x; s.ground = !!b.ground; s.landed = b.landed;
    s.sit = !!b.sit; s.swim = !!b.swim; s.dance = !!b.dance;
  }

  function machineReaction(person, now, map) {
    const b = person.body, a = person.anim;
    if (!map || reduced.matches || !b.ground || b.sit || b.swim || b.dance || person.gesture || person.vanish) return;
    const id = mapId(map);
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

  function waterDrop(ctx, x, y, radius, drift) {
    ctx.beginPath();
    ctx.moveTo(x + drift, y - radius * 2.4);
    ctx.quadraticCurveTo(x + radius * 1.9, y + radius * .15, x + radius * .62, y + radius);
    ctx.quadraticCurveTo(x, y + radius * 1.65, x - radius * .76, y + radius * .85);
    ctx.quadraticCurveTo(x - radius * 1.9, y - radius * .1, x + drift, y - radius * 2.4);
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - radius * .43, y + radius * .15);
    ctx.lineTo(x - radius * .18, y - radius * .44);
    ctx.strokeStyle = "#eaffff";
    ctx.lineWidth *= .63;
    ctx.stroke();
  }

  function drawFx(ctx, person, x, y, now) {
    const s = person.anim?.impulse;
    if (!s || reduced.matches || person.vanish) return;
    const bump = s.bump?.until > now ? s.bump : null;
    const wet = s.wet?.until > now ? s.wet : null;
    const sweat = s.sweat;
    if (!bump && !wet && !sweat) return;
    const height = bareHeight(person);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const alpha = ctx.globalAlpha;
    if (bump) {
      const age = (now - bump.at) / (bump.until - bump.at);
      const size = .66 + bump.force * .48 + age * .28;
      ctx.save();
      ctx.globalAlpha = alpha * (1 - age) ** 2;
      ctx.translate(x + bump.side * (height * .32 + 8 + age * 10), y - height * .54);
      ctx.scale(bump.side * size, size);
      ctx.strokeStyle = "#432748";
      ctx.fillStyle = "#ffe6ac";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-2, -3); ctx.lineTo(7, -13); ctx.lineTo(6, -6);
      ctx.lineTo(15, -7); ctx.lineTo(10, -1); ctx.lineTo(16, 5);
      ctx.lineTo(5, 6); ctx.lineTo(7, 12); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.restore();
    }
    if (wet) {
      const age = (now - wet.at) / 1000;
      for (let i = 0; i < 5; i++) {
        const time = age - i * .054;
        if (time < 0 || time > .74) continue;
        const side = i % 2 ? 1 : -1;
        const dx = side * (height * .28 + time * (27 + i * 7));
        const dy = -height * (.35 + i * .09) - time * (32 + i * 5) + time * time * 116;
        ctx.globalAlpha = alpha * Math.min(1, time * 18) * (1 - time / .74);
        ctx.strokeStyle = "#3479a1";
        ctx.fillStyle = "#83def8";
        ctx.lineWidth = 1.05;
        waterDrop(ctx, x + dx, y + dy, 1.8 + (i % 3) * .34, -side * 1.3);
      }
    }
    if (sweat && !wet) {
      const { phase, strength } = sweat;
      const side = -(person.body.d || 1);
      ctx.globalAlpha = alpha * Math.sin(phase * Math.PI) * (.5 + strength * .44);
      ctx.strokeStyle = "#3476a4";
      ctx.fillStyle = "#83daf7";
      ctx.lineWidth = 1.1;
      waterDrop(ctx, x + side * (height * .29 + 7 + phase * 7), y - height * .73 + phase * phase * 17,
        1.7 + strength, -side);
    }
    ctx.restore();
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
  window.WorldMotion = { step, invite, dismiss, pair, contact, cue, drawFx };
})();
