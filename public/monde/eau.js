/* Eau du Kafmonde 2D. Une coupe verticale par bassin, en pixels de la carte.
   Le clapot suit l'horloge du monde. Les ondes dues aux corps se propagent localement. */
(() => {
  "use strict";
  const basins = new WeakMap();
  const STEP = 1 / 120;
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const profiles = {
    sea:    { swell: 4.4, speed: 218, drag: 1.55, tint: "#008ebd", light: "#83fff2" },
    pool:   { swell: 1.8, speed: 175, drag: 1.95, tint: "#007eb5", light: "#8effe5" },
    brook:  { swell: 1.4, speed: 152, drag: 2.45, tint: "#128ab0", light: "#baffec" },
    pond:   { swell: 0.8, speed: 145, drag: 2.2, overhead: true },
    canal:  { swell: 1.3, speed: 180, drag: 2.6, overhead: true },
    torrent: { swell: 0, speed: 224, drag: 2.8, overhead: true },
    ice:    { swell: 0.3, speed: 115, drag: 3.2, overhead: true },
  };

  function create(zone) {
    const n = Math.ceil((zone.x2 - zone.x1) / 4);
    const s = {
      zone, n, dx: (zone.x2 - zone.x1) / n, profile: profiles[zone.kind],
      h: new Float32Array(n + 1), v: new Float32Array(n + 1), level: new Float32Array(n + 1),
      seen: new WeakMap(), drops: [], rings: [], carry: 0, t: null,
    };
    basins.set(zone, s);
    return s;
  }

  // La nage et les plateformes utilisent uniquement cette houle commune :
  // aucun état de rendu local ne doit influencer la simulation réseau.
  function swell(zone, x, t) {
    const profile = profiles[zone.kind];
    if (!profile?.swell) return 0;
    const phase = x * 0.033 + t * 2.25 + 0.5 * Math.sin(x * 0.013 + t);
    const wind = 0.75 * Math.cos(phase) - 0.16 * Math.cos(phase * 2)
      + 0.36 * Math.sin(x * 0.061 - t * 3.1) + 0.16 * Math.sin(x * 0.112 + t * 4.4);
    const edge = clamp(Math.min(x - zone.x1, zone.x2 - x) / 24, 0, 1);
    return edge * wind * profile.swell;
  }

  function offset(zone, x, t) {
    const s = basins.get(zone);
    if (!s || Math.abs(s.t - t) > 0.5) return 0;
    const u = clamp((x - zone.x1) / s.dx, 0, s.n);
    const i = Math.min(s.n - 1, Math.floor(u));
    return s.level[i] + (s.level[i + 1] - s.level[i]) * (u - i);
  }
  const surface = (zone, x, t) => zone.y + offset(zone, x, t);

  // Le volume chassé au centre remonte de part et d'autre. Profil à intégrale nulle.
  function impulse(zone, x, speed, radius = 20) {
    const s = basins.get(zone);
    if (!s || x < zone.x1 || x > zone.x2) return;
    const mid = (x - zone.x1) / s.dx;
    const r = radius / s.dx;
    for (let i = Math.max(1, Math.ceil(mid - r)); i <= Math.min(s.n - 1, mid + r); i++) {
      const a = (i - mid) * Math.PI / r;
      s.v[i] = clamp(s.v[i] + speed * 0.5 * (Math.cos(a) + Math.cos(2 * a)), -640, 640);
    }
  }

  // Équation d'onde amortie, bords fixes. Pas constant, c * dt / dx < 0,5.
  function integrate(s) {
    const { h, v, n, dx, profile } = s;
    const k = STEP * (profile.speed / dx) ** 2;
    for (let i = 1; i < n; i++) {
      const drag = profile.drag + 4 * Math.max(0, 1 - Math.min(i, n - i) / 9);
      v[i] += k * (h[i - 1] + h[i + 1] - 2 * h[i]) - STEP * drag * v[i];
    }
    for (let i = 1; i < n; i++) h[i] = clamp(h[i] + STEP * v[i], -15, 15);
  }

  function ring(s, x, energy, vx = 0, impact = false) {
    if (s.rings.length >= 36) s.rings.shift();
    s.rings.push({ x, energy, vx, impact, age: 0 });
  }

  function splash(s, b, vy) {
    const power = clamp(0.23 + Math.abs(vy) / 730, 0.28, 1.25);
    impulse(s.zone, b.x, Math.sign(vy || 1) * 465 * power, 29);
    ring(s, b.x, power, 0, true);
    if (s.zone.kind === "ice" || s.zone.kind === "canal") return; // leurs propres gerbes
    const count = (quiet?.matches ? 5 : 18) * power;
    for (let i = 0; i < count && s.drops.length < 88; i++) {
      const side = i % 2 ? 1 : -1;
      const angle = 0.2 + Math.random() * 0.98;
      const speed = (155 + Math.random() * 205) * power;
      s.drops.push({ x: b.x + side * (6 + Math.random() * 8), y: surface(s.zone, b.x, s.t),
        vx: side * Math.sin(angle) * speed * 0.66 + b.vx * 0.24,
        vy: -Math.cos(angle) * speed, r: 0.9 + Math.random() * 1.7, age: 0 });
    }
  }

  function disturb(s, b, dt) {
    const z = s.zone;
    const old = s.seen.get(b);
    const depth = b.y - z.y;
    const wet = b.x >= z.x1 && b.x <= z.x2 && depth > 0 && b.y <= z.bottom && !b.climb;
    if (!wet && !old) return;
    const near = wet && depth < 54;
    const entered = near && b.splashed && (old ? old.hit !== b.splashed : b.time - b.splashed < 0.15);
    const left = old?.near && depth <= 0 && depth > -60 && b.vy < -70;
    if (entered) splash(s, b, b.splashSpeed ?? b.vy);
    else if (left) splash(s, b, b.vy * 0.56);
    else if (old && !old.near && near && b.vy < -90) {
      // Quand la tête perce la surface, l'eau se bombe puis retombe.
      impulse(z, b.x, b.vy * 0.75, 25);
      ring(s, b.x, 0.68);
    }
    if (!wet) { s.seen.delete(b); return; }
    const m = old || { next: 0 };
    const speed = Math.min(1, Math.abs(b.vx) / 160);
    if (near && (b.swim || b.ground)) {
      const strength = clamp((54 - depth) / 27, 0, 1);
      // Vague d'étrave, puis sillage aux endroits que le nageur vient de quitter.
      if (speed > 0) impulse(z, b.x + Math.sign(b.vx) * 12, -dt * 740 * speed * strength, 22);
      if (s.t >= m.next && !entered) {
        ring(s, b.x - Math.sign(b.vx) * 10, (0.32 + speed * 0.42) * strength, b.vx * 0.09);
        m.next = s.t + 0.95 - speed * 0.77;
      }
    }
    m.near = near;
    m.hit = b.splashed;
    s.seen.set(b, m);
  }

  function update(zone, t, crowd) {
    let s = basins.get(zone);
    if (!s || t < s.t || t - s.t > 0.5) s = create(zone);
    const dt = s.t === null ? 0 : Math.min(0.1, t - s.t);
    s.t = t;
    for (const { body } of crowd) disturb(s, body, dt);
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const d = s.drops[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += (d.vy + 480 * dt) * dt;
      d.vy += 960 * dt;
      if (d.vy > 0 && d.y >= surface(zone, d.x, t)) {
        if (d.x >= zone.x1 && d.x <= zone.x2) {
          impulse(zone, d.x, d.vy * 0.15, 12);
          if (d.r > 2) ring(s, d.x, 0.24);
        }
        s.drops.splice(i, 1);
      } else if (d.age > 1.2) s.drops.splice(i, 1);
    }
    for (let i = s.rings.length - 1; i >= 0; i--) {
      if ((s.rings[i].age += dt) > 1.2) s.rings.splice(i, 1);
    }
    s.carry += dt;
    while (s.carry + 1e-7 >= STEP) { integrate(s); s.carry -= STEP; }
    // Une seule évaluation de la houle par sommet pour tous les calques.
    const wind = quiet?.matches ? 0.25 : 1;
    for (let i = 0; i <= s.n; i++) {
      s.level[i] = s.h[i] * Math.min(1, i / 6, (s.n - i) / 6) + swell(zone, zone.x1 + i * s.dx, t) * wind;
    }
  }

  // La découpe suit les fonds dessinés. La même crête sert au voile sur les
  // personnages, aux reflets et à l'écume.
  function trace(c, s, shift = 0) {
    const z = s.zone;
    c.beginPath();
    for (let i = 0; i <= s.n; i++) {
      const x = z.x1 + i * s.dx;
      const y = z.y + s.level[i] + shift;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
  }

  function clip(c, zone, bed) {
    const s = basins.get(zone);
    trace(c, s);
    for (let i = bed.length - 1; i >= 0; i--) {
      const [x, y] = bed[i];
      if (x >= zone.x1 && x <= zone.x2) c.lineTo(x, Math.min(zone.bottom, Math.max(zone.y, y)));
    }
    c.closePath();
    c.clip();
  }

  // Une copie de la bande utile, sans lecture des pixels en JavaScript.
  // En dessous, décaler les tranches du décor et des nageurs. Au-dessus,
  // retourner le décor et le comprimer en reflets brisés par le clapot.
  let mirror;
  function optics(c, s) {
    const { x1, x2, y, bottom } = s.zone;
    const width = x2 - x1;
    const height = Math.min(115, bottom - y);
    const m = c.getTransform();
    const scale = Math.min(2, m.a);
    if (!mirror) mirror = document.createElement("canvas");
    const w = Math.ceil((width + 16) * scale), h = Math.ceil((height + 90) * scale);
    if (mirror.width !== w || mirror.height !== h) { mirror.width = w; mirror.height = h; }
    const g = mirror.getContext("2d");
    g.globalCompositeOperation = "copy";
    g.drawImage(c.canvas, (x1 - 8) * m.a + m.e, (y - 90) * m.d + m.f, w * m.a / scale, h * m.d / scale, 0, 0, w, h);
    c.save();
    const distortion = quiet?.matches ? 0.18 : 0.52;
    for (let d = -12; d < height; d += 4) {
      const dx = Math.sin(d * 0.21 + s.t * 3) + Math.sin(d * 0.08 - s.t * 2);
      c.globalAlpha = distortion * (1 - Math.abs(d) / height);
      c.drawImage(mirror, (8 + dx * 1.2) * scale, (90 + d) * scale, width * scale, 4 * scale, x1, y + d, width, 4);
    }
    c.translate(x1, y);
    c.scale(1, -1);
    for (let i = 0; i < 17; i++) {
      const d = i * 2;
      const dx = Math.sin(i * 1.7 + s.t * 2) * (1 + i * 0.31);
      c.globalAlpha = (1 - i / 17) * (0.24 + Math.sin(i * 2.4 + s.t * 3) * 0.09);
      c.drawImage(mirror, (8 + dx) * scale, (85 - i * 5) * scale, width * scale, 5 * scale, 0, -d - 2, width, 2);
    }
    c.restore();
  }

  function depths(c, s) {
    const { zone: z, t, profile: p } = s;
    optics(c, s);
    const veil = c.createLinearGradient(0, z.y - 7, 0, z.bottom);
    veil.addColorStop(0, p.light + "8c");
    veil.addColorStop(0.09, p.tint + "48");
    veil.addColorStop(0.45, "#006eaa30");
    veil.addColorStop(1, "#00356c88");
    c.fillStyle = veil;
    c.fillRect(z.x1, z.y - 26, z.x2 - z.x1, z.bottom - z.y + 26);
    // Faisceaux qui se croisent sous les crêtes.
    const depth = z.bottom - z.y;
    const light = c.createLinearGradient(0, z.y, 0, z.bottom);
    light.addColorStop(0, "#c6ffff27");
    light.addColorStop(0.85, "#7afaff00");
    c.fillStyle = light;
    for (let i = 0; i < s.n; i += 2) {
      const x = z.x1 + i * s.dx;
      const y = surface(z, x, t);
      const tilt = (surface(z, x + 8, t) - surface(z, x - 8, t)) / 16;
      if (tilt <= 0) continue;
      c.globalAlpha = Math.min(0.55, tilt * 2.8);
      const foot = x + depth * (0.28 - tilt * 0.28);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 7, y);
      c.lineTo(foot + 16, z.bottom);
      c.lineTo(foot, z.bottom);
      c.fill();
    }
    c.globalAlpha = 1;
    glints(c, s);
  }

  // Taches de lumière, fines aux extrémités, avec une dérive différente à chaque profondeur.
  function glints(c, s) {
    const { zone: z, t } = s;
    for (let i = 0; i < s.n / 3; i++) {
      const k = i * 2.39996;
      const x = z.x1 + ((i * 73.47) % (z.x2 - z.x1)) + Math.sin(t * 0.85 + k) * 11;
      const y = surface(z, x, t) + 2 + (i * 17.73 % 29);
      const flash = (0.5 + 0.5 * Math.sin(t * 2.7 + k)) ** 2;
      c.globalAlpha = flash * 0.8;
      c.fillStyle = "#e6ffff";
      c.beginPath();
      c.ellipse(x, y, 3 + flash * (5 + 5 * Math.sin(k)), 0.45 + flash * 0.45, 0.055 * Math.sin(k + t), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // La mare est vue de dessus. La lumière se déforme sous les flotteurs,
  // sans tracer une ligne de coupe par-dessus les nénuphars.
  function pond(c, zone, bed) {
    const s = basins.get(zone);
    c.save();
    clip(c, zone, bed);
    optics(c, s);
    glints(c, s);
    c.restore();
  }

  // Deux lèvres d'eau se soulèvent à l'impact puis s'étalent en écume.
  function crown(c, s, r) {
    const u = r.age / 0.38;
    if (u >= 1 || r.energy < 0.4 || quiet?.matches) return;
    const lift = Math.sin(Math.PI * u) * r.energy;
    c.save();
    c.globalAlpha = 1 - u * u;
    c.fillStyle = "#69dbefba";
    c.strokeStyle = "#ecffff";
    c.lineWidth = 1.7;
    for (const dir of [-1, 1]) {
      const x = r.x + dir * (10 + 16 * u);
      c.save();
      c.translate(x, surface(s.zone, x, s.t) + 2);
      c.scale(dir, 1);
      c.beginPath();
      c.moveTo(-8, 0);
      c.quadraticCurveTo(0, -3, 5, -17 * lift);
      c.quadraticCurveTo(6, -20 * lift, 8, -9 * lift);
      c.bezierCurveTo(11, -15 * lift, 16, -24 * lift, 21, -22 * lift);
      c.quadraticCurveTo(12, -9 * lift, 13, -5 * lift);
      c.quadraticCurveTo(25, -10 * lift, 28, 0);
      c.fill();
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  function draw(c, zone, bed) {
    const s = basins.get(zone);
    if (!s) return;
    c.save();
    c.lineCap = "round";
    if (!s.profile.overhead) {
      c.save();
      clip(c, zone, bed);
      depths(c, s);
      c.restore();
      trace(c, s, 2);
      c.lineWidth = 4;
      c.strokeStyle = "#59e8ef9c";
      c.stroke();
      trace(c, s);
      c.lineWidth = 1.65;
      c.strokeStyle = "#edffffed";
      c.stroke();
      // L'écume s'accumule sur les crêtes et se déchire en retombant.
      for (let i = 2; i < s.n - 2; i++) {
        const x = zone.x1 + i * s.dx;
        const y = surface(zone, x, s.t);
        const foam = clamp((zone.y - y) / s.profile.swell - 0.48, 0, 1);
        if (!foam) continue;
        c.fillStyle = "#f4ffff";
        c.beginPath();
        c.ellipse(x, y, 1 + foam * 3.8, 0.9 + foam * 1.35, 0, 0, TAU);
        c.fill();
      }
    }
    const canal = zone.kind === "canal";
    c.strokeStyle = canal ? "#dfffab" : "#e4ffff";
    for (const r of s.rings) {
      const u = r.age / 1.2;
      const x = r.x + (r.vx + (canal ? 35 : 0)) * r.age;
      const y = surface(zone, x, s.t) + 2;
      const rx = 6 + r.energy * (12 + 64 * u);
      if (r.impact && !canal && zone.kind !== "ice") crown(c, s, r);
      c.globalAlpha = Math.min(1, r.energy * 1.75) * (1 - u) ** 2;
      c.lineWidth = 1.7 - u;
      c.beginPath();
      const ry = rx * (s.profile.overhead ? 0.23 : 0.13);
      c.ellipse(x, y, rx, ry, 0, 0.06, Math.PI - 0.06);
      if (Math.abs(r.vx) > 4) {
        const tail = Math.sign(r.vx) * rx;
        c.moveTo(x, y + ry);
        c.quadraticCurveTo(x - tail, y + ry, x - 1.8 * tail, y + ry * 1.8);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const d of s.drops) {
      c.beginPath();
      c.ellipse(d.x, d.y, d.r * 0.78, d.r * (1 + Math.abs(d.vy) / 280), -Math.atan2(d.vx, d.vy), 0, TAU);
      c.fillStyle = "#93edffd9";
      c.fill();
      c.lineWidth = 0.9;
      c.strokeStyle = "#efffff";
      c.stroke();
    }
    c.restore();
  }

  window.WorldWater = { update, swell, offset, surface, impulse, clip, pond, draw };
})();
