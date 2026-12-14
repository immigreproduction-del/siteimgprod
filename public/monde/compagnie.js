/* Effets d’ensemble à partir des gestes et des danses déjà relayés en jeu. */
(() => {
  "use strict";
  if (!window.WorldMaps.desktop) return;

  const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => window.kafMotionReduced ?? systemMotion.matches;
  const poses = new WeakMap();
  const TAU = Math.PI * 2;
  const WIDTH = 245;
  const DEPTH = 58;
  const colors = {
    wave: ["#8de6ed", "#fff4cb"],
    clap: ["#ffc45c", "#fff1bd"],
    dance: ["#c4a8f4", "#abe8eb"],
    noel: ["#a6ead0", "#ffe4a8"],
  };

  function action(person, now) {
    const b = person.body;
    if (!person.player || person.vanish || person.ride || !b?.ground || b.swim ||
        b.sit || b.climb || b.sliding || b.gear || b.carry ||
        Math.abs(b.vx || 0) > 46 || Math.abs(b.vy || 0) > 46) return "";
    const g = person.gesture;
    if (g && now >= g.at && now < g.until) {
      if (g.g === 0 || g.g === 7) return "wave";
      if (g.g === 3) return "clap";
      return "";
    }
    return b.dance ? "dance" : "";
  }

  function nearby(ordered, start, used) {
    const first = ordered[start];
    let minY = first.body.y, maxY = first.body.y;
    const group = [first];
    for (let i = start + 1; i < ordered.length; i++) {
      const person = ordered[i];
      if (person.body.x - first.body.x > WIDTH) break;
      if (used.has(person)) continue;
      const top = Math.min(minY, person.body.y), bottom = Math.max(maxY, person.body.y);
      if (bottom - top > DEPTH) continue;
      minY = top;
      maxY = bottom;
      group.push(person);
    }
    return group;
  }

  function sparkle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.quadraticCurveTo(x + radius * .2, y - radius * .2, x + radius, y);
    ctx.quadraticCurveTo(x + radius * .2, y + radius * .2, x, y + radius);
    ctx.quadraticCurveTo(x - radius * .2, y + radius * .2, x - radius, y);
    ctx.quadraticCurveTo(x - radius * .2, y - radius * .2, x, y - radius);
    ctx.fill();
  }

  function anchor(person, map) {
    const b = person.body, depth = person.depthScale || 1;
    const x = b.x + (person.offsetX || 0);
    const y = b.y + (person.offsetY || 0) + (person.sink || 0) + (map.displayLift?.(person) || 0);
    return { x, y, depth };
  }

  function pace(kind) {
    return kind === "wave" ? TAU : TAU * 2;
  }

  function poseAt(kind, phase, side) {
    const pulse = Math.max(0, Math.cos(phase)) ** 3;
    return {
      pulse,
      lean: kind === "dance" ? Math.sin(phase * .5) * .047 : side * pulse * .058,
      press: -pulse * (kind === "wave" ? .039 : .029),
    };
  }

  function beats(ctx, map, t, now, kind, group, lite, winter) {
    const [main, light] = colors[winter ? "noel" : kind];
    // Deux temps par seconde, comme les danses. L'ola décale chaque joueur d'un quart de temps.
    const beat = (t % 60) * pace(kind);
    const direction = Math.floor(t * .5) % 2 ? -1 : 1;
    for (const [i, person] of group.entries()) {
      const phase = beat - (kind === "wave" ? i * .92 * direction : 0);
      const side = i % 2 ? -1 : 1;
      const { pulse } = poseAt(kind, phase, side);
      poses.set(person, { map, kind, now, phase, side });
      if (pulse < .08) continue;

      const { x, y, depth } = anchor(person, map);
      ctx.globalAlpha = pulse * .75;
      ctx.strokeStyle = main;
      ctx.fillStyle = light;
      ctx.lineWidth = 2 * depth;
      ctx.beginPath();
      if (kind === "dance") {
        ctx.ellipse(x, y + depth * 2, (18 + 5 * pulse) * depth, 4 * depth, 0, 0, TAU);
        ctx.stroke();
        if (!lite) sparkle(ctx, x + side * 20 * depth, y - (9 + pulse * 8) * depth, 3 * depth);
      } else {
        const height = (window.WorldArt?.topOf?.(person) || 49) * depth;
        const sx = x + side * (kind === "wave" ? 27 : 21) * depth;
        const sy = y - height * .63 - pulse * 8 * depth;
        ctx.moveTo(sx - 6 * depth, sy + 3 * depth);
        ctx.quadraticCurveTo(sx, sy - 9 * depth, sx + 8 * depth, sy - 2 * depth);
        ctx.stroke();
        sparkle(ctx, sx + 4 * depth, sy - 8 * depth, 3.2 * depth);
      }
    }
  }

  function drawContacts(ctx, map, actors, now, winter) {
    for (const person of actors.values()) {
      const g = person.gesture;
      if (!g?.paired || String(person.id) >= String(g.to)) continue;
      const other = actors.get(g.to);
      const contact = window.WorldMotion?.contact(person, other, now);
      if (!contact) continue;
      const { first, second, hug, reach } = contact;
      first.y += map.displayLift?.(person) || 0;
      second.y += map.displayLift?.(other) || 0;
      const x = (first.x + second.x) / 2;
      const y = (first.y + second.y) / 2;
      const a = hug ? 6 : -8;
      ctx.globalAlpha = reach * .75;
      ctx.strokeStyle = winter ? colors.noel[0] : hug ? "#ffa9cb" : colors.clap[0];
      ctx.fillStyle = winter ? colors.noel[1] : hug ? "#fff0f8" : colors.clap[1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      ctx.quadraticCurveTo(x, y + a, second.x, second.y);
      ctx.stroke();
      sparkle(ctx, x, y + a * .5, (hug ? 5 : 6) * reach);
    }
  }

  function draw(ctx, map, t, crowd, now, lite) {
    if (reduced() || map.drawsPeople || !Number.isFinite(t)) return;
    const actors = new Map();
    const byAction = { wave: [], clap: [], dance: [] };
    for (const person of crowd) {
      poses.delete(person);
      if (person.player && person.body && person.gesture?.paired) actors.set(person.id, person);
      const kind = action(person, now);
      if (kind) byAction[kind].push(person);
    }
    if (!actors.size && Object.values(byAction).every((list) => list.length < 3)) return;
    const winter = window.WorldFete?.season?.() === "noel";
    ctx.save();
    ctx.lineCap = "round";
    for (const [kind, ordered] of Object.entries(byAction)) {
      if (ordered.length < 3) continue;
      ordered.sort((a, b) => a.body.x - b.body.x || (String(a.id) < String(b.id) ? -1 : 1));
      const used = new Set();
      for (let i = 0; i <= ordered.length - 3; i++) {
        if (used.has(ordered[i])) continue;
        const group = nearby(ordered, i, used);
        if (group.length < 3) continue;
        for (const person of group) used.add(person);
        beats(ctx, map, t, now, kind, group, lite, winter);
      }
    }
    drawContacts(ctx, map, actors, now, winter);
    ctx.restore();
  }

  function motion(person, map, now) {
    const pose = poses.get(person);
    if (!pose || pose.map !== map || reduced() || action(person, now) !== pose.kind) return null;
    const age = now - pose.now;
    if (age < 0 || age > 125) return null;
    return poseAt(pose.kind, pose.phase + age * pace(pose.kind) / 1000, pose.side);
  }

  window.KafCompagnie = { draw, motion };
})();
