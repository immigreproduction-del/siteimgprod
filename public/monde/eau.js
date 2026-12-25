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

  function create(zone, bed) {
    const n = Math.ceil((zone.x2 - zone.x1) / 4);
    const s = {
      zone, n, dx: (zone.x2 - zone.x1) / n, profile: profiles[zone.kind],
      h: new Float32Array(n + 1), v: new Float32Array(n + 1), level: new Float32Array(n + 1),
      foam: new Float32Array(n + 1), seen: new WeakMap(), drops: [], air: [], rings: [], carry: 0, t: null,
    };
    // Pour chaque intervalle, ralentir l'onde près des berges en fonction
    // de la hauteur d'eau. Les fonds sont fixes pendant la visite.
    s.c2 = new Float32Array(n);
    let j = 1;
    for (let i = 0; i < n; i++) {
      const x = zone.x1 + (i + 0.5) * s.dx;
      let depth = zone.bottom - zone.y;
      if (bed?.length > 1) {
        while (j + 1 < bed.length && x > bed[j][0]) j++;
        const [x0, y0] = bed[j - 1], [x1, y1] = bed[j];
        depth = y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0 || 1), 0, 1) - zone.y;
      }
      s.c2[i] = (s.profile.speed / s.dx) ** 2 * clamp(depth / 62, 0.2, 1);
    }
    basins.set(zone, s);
    return s;
  }

  // La nage et les plateformes utilisent uniquement cette houle commune :
  // aucun état de rendu local ne doit influencer la simulation réseau.
  function swell(zone, x, t) {
    const profile = profiles[zone.kind];
    if (!profile?.swell) return 0;
    // Deux trains de houle proches se renforcent par intermittence. Les
    // petites rides de vent se déplacent plus lentement que les longues.
    const phase = x * 0.033 + t * 2.25;
    const wind = 0.71 * Math.cos(phase) - 0.16 * Math.cos(phase * 2)
      + 0.35 * Math.cos(x * 0.046 + t * 2.66 + 1.4)
      + 0.26 * Math.sin(x * 0.061 - t * 3.1) + 0.11 * Math.sin(x * 0.112 + t * 4.4)
      + 0.055 * Math.sin(x * 0.21 - t * 5.7);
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
    const { h, v, n, c2, profile } = s;
    let flux = c2[0] * (h[1] - h[0]);
    for (let i = 1; i < n; i++) {
      const drag = profile.drag + 4 * Math.max(0, 1 - Math.min(i, n - i) / 9);
      const next = c2[i] * (h[i + 1] - h[i]);
      v[i] += STEP * (next - flux - drag * v[i]);
      flux = next;
    }
    for (let i = 1; i < n; i++) h[i] = clamp(h[i] + STEP * v[i], -15, 15);
  }

  function ring(s, x, energy, vx = 0, impact = false) {
    if (s.rings.length >= 36) s.rings.shift();
    s.rings.push({ x, energy, vx, impact, age: 0 });
  }

  // L'air entraîné sous l'eau suit d'abord le plongeon. Les grosses bulles
  // remontent ensuite plus vite et éclatent au contact de la surface.
  function aerate(s, x, y, vx, vy, count) {
    if (quiet?.matches || s.zone.kind === "ice") return;
    for (let i = 0; i < count && s.air.length < 105; i++) {
      const r = 0.45 + 2.1 * Math.random() ** 2;
      s.air.push({ x: x + 17 * (Math.random() - 0.5), y: y + 3 + Math.random() * 5,
        vx: vx * 0.26 + 190 * (Math.random() - 0.5), vy: vy * (0.18 + Math.random() * 0.42),
        phase: TAU * Math.random(), r, age: 0 });
    }
  }

  function splash(s, b, vy) {
    const power = clamp(0.23 + Math.abs(vy) / 730, 0.28, 1.25);
    impulse(s.zone, b.x, Math.sign(vy || 1) * 465 * power, 29);
    ring(s, b.x, power, b.vx * 0.075, true);
    if (vy > 80) aerate(s, b.x, surface(s.zone, b.x, s.t), b.vx, vy, 23 * power);
    if (s.zone.kind === "ice" || s.zone.kind === "canal") return; // leurs propres gerbes
    const count = (quiet?.matches ? 5 : 18) * power;
    for (let i = 0; i < count && s.drops.length < 88; i++) {
      const side = i % 2 ? 1 : -1;
      const angle = 0.2 + Math.random() * 0.98;
      const speed = (135 + Math.random() * 205) * power;
      s.drops.push({ x: b.x + side * (6 + Math.random() * 8), y: surface(s.zone, b.x, s.t),
        vx: side * Math.sin(angle) * speed * 0.66 + b.vx * 0.24,
        vy: -Math.cos(angle) * speed, r: 0.45 + Math.random() ** 2 * 1.7, age: 0 });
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
    const m = old || { next: 0, breath: 0 };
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
    if (b.swim && depth > 53 && s.t > m.breath) {
      aerate(s, b.x + b.d * 9, b.y - 44, b.vx, 0, 3);
      m.breath = s.t + 0.45 + Math.random() * 0.5;
    }
    m.near = near;
    m.hit = b.splashed;
    s.seen.set(b, m);
  }

  function update(zone, t, crowd, bed) {
    let s = basins.get(zone);
    if (!s || t < s.t || t - s.t > 0.5) s = create(zone, bed);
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
    // L'écume se forme sur les pentes qui cassent, dérive et se dissipe
    // plus lentement que l'onde. Le parcours va à contre-courant.
    const fade = Math.exp(-2.6 * dt);
    const drift = Math.min(1, dt * 18 / s.dx);
    for (let i = 1; i < s.n; i++) {
      const steep = Math.abs(s.level[i + 1] - s.level[i - 1]) / (2 * s.dx);
      const crest = Math.max(0, -s.level[i]) * 0.065;
      const broken = clamp(steep * 1.65 + crest + Math.abs(s.v[i]) * 0.003 - 0.32, 0, 1);
      s.foam[i] = Math.max(broken, fade * (s.foam[i] + drift * (s.foam[i + 1] - s.foam[i])));
    }
    const drag = 1 - Math.exp(-9 * dt);
    for (let i = s.air.length - 1; i >= 0; i--) {
      const b = s.air[i];
      b.age += dt;
      b.vy += (-25 - b.r * 18 - b.vy) * drag;
      b.vx += ((zone.kind === "canal" ? 32 : 0) - b.vx) * drag * 0.5;
      b.y += b.vy * dt;
      b.x += (b.vx + 10 * Math.sin(b.phase + b.age * 8)) * dt;
      if (b.age > 2.2 || b.x < zone.x1 || b.x > zone.x2 || b.y <= surface(zone, b.x, t) + b.r) {
        if (b.r > 2 && b.age < 2.2) ring(s, b.x, 0.18);
        s.air.splice(i, 1);
      }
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
  let mirror, reflection;
  // La part du bassin que montre l'écran (téléphone debout : une tranche de la carte).
  const seenOf = (c, margin) => window.WorldMaps?.sight?.(c, margin) || [-Infinity, Infinity];
  function optics(c, s, image, ratio) {
    const { y, bottom } = s.zone;
    const [seen1, seen2] = seenOf(c, 14);
    const x1 = Math.max(s.zone.x1, seen1), x2 = Math.min(s.zone.x2, seen2);
    const width = x2 - x1;
    if (width <= 0) return;
    const height = Math.min(145, bottom - y);
    const m = c.getTransform();
    const scale = Math.min(2, m.a);
    if (!mirror) mirror = document.createElement("canvas");
    const w = Math.ceil((width + 16) * scale), h = Math.ceil((height + 90) * scale);
    // Agrandie au besoin, jamais rétrécie : la tranche visible change de largeur au bord du bassin.
    if (mirror.width < w || mirror.height < h) { mirror.width = Math.max(w, mirror.width); mirror.height = Math.max(h, mirror.height); }
    const g = mirror.getContext("2d");
    g.globalCompositeOperation = "copy";
    if (image) g.drawImage(image, (x1 - 8) * ratio, (y - 90) * ratio, w * ratio / scale, h * ratio / scale, 0, 0, w, h);
    else g.drawImage(c.canvas, (x1 - 8) * m.a + m.e, (y - 90) * m.d + m.f, w * m.a / scale, h * m.d / scale, 0, 0, w, h);
    c.save();
    const distortion = quiet?.matches ? 0.15 : 0.82;
    for (let d = -16; d < height; d += 3) {
      const dx = Math.sin(d * 0.21 + s.t * 3) + Math.sin(d * 0.08 - s.t * 2);
      c.globalAlpha = distortion * (1 - Math.abs(d) / height) ** 2;
      c.drawImage(mirror, (8 + dx * 1.6) * scale, (90 + d) * scale, width * scale, 3 * scale, x1, y + d, width, 3);
    }
    // Briser l'image réfléchie en rides, puis orienter chaque morceau selon
    // la normale locale. Les reflets restent attachés au pied des objets.
    if (!reflection) reflection = document.createElement("canvas");
    if (reflection.width < w) { reflection.width = w; reflection.height = 54; }
    const r = reflection.getContext("2d");
    r.clearRect(0, 0, w, 54);
    r.setTransform(1, 0, 0, -1, 0, 54);
    for (let i = 0; i < 27; i++) {
      const v = i / 27;
      const dx = Math.sin(i * 1.38 + s.t * 2.2) * (0.5 + v * 5) + Math.sin(i * 0.5 - s.t * 1.6);
      r.globalAlpha = (1 - v) ** 1.35 * (0.53 + 0.17 * Math.sin(i * 2.3 - s.t * 2.8));
      r.drawImage(mirror, 0, (86 - i * 3.2) * scale, w, 3.4 * scale, dx * scale, 52 - i * 2, w, 2);
    }
    c.globalAlpha = s.zone.kind === "pond" ? 0.58 : 0.92;
    for (let i = 0; i < s.n; i++) {
      const a = s.zone.x1 + i * s.dx - x1;
      if (a < -s.dx || a > width) continue;
      const slope = (s.level[i + 1] - s.level[i]) / s.dx;
      const stretch = clamp(1 - slope * 0.82, 0.54, 1.48);
      c.drawImage(reflection, (8 + a + clamp(6 * slope, -6, 6)) * scale, 0, s.dx * scale, 54,
        x1 + a, y + s.level[i] - 0.4, s.dx + 0.2, 33 * stretch);
    }
    c.restore();
  }

  // Concentration de lumière au fond. On dévie un faisceau de rayons selon
  // les pentes de rides croisées. Là où plusieurs rayons convergent, des
  // filaments brillants apparaissent. La petite texture est raccordable.
  const cw = 168, ch = 88;
  const cos = Float32Array.from({ length: 1024 }, (_, i) => Math.cos(TAU * i / 1024));
  const energy = new Float32Array(cw * ch);
  let caustic, pixels, stamp;
  function caustics(c, s, light) {
    if (quiet?.matches || light < 0.05) return;
    const t = s.t;
    if (!caustic) {
      caustic = document.createElement("canvas");
      caustic.width = cw;
      caustic.height = ch;
      pixels = caustic.getContext("2d").createImageData(cw, ch);
      // Seule l'opacité des filaments varie au fil du temps.
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i] = 134;
        pixels.data[i + 1] = 246;
        pixels.data[i + 2] = 255;
      }
    }
    const tick = Math.floor(t * 24);
    if (tick !== stamp) {
      stamp = tick;
      energy.fill(0);
      const a = t * 143, b = t * 195, d = t * 106;
      for (let j = 0; j < ch * 2; j++) {
        const y = j * 512 / ch;
        for (let i = 0; i < cw * 2; i++) {
          const x = i * 512 / cw;
          const p = cos[(5 * x + 2 * y + a) & 1023];
          const q = cos[(2 * x - 4 * y - b) & 1023];
          const r = cos[(3 * x + 4 * y - d) & 1023];
          const f = cos[(7 * x - y + b) & 1023];
          const u = cw + i / 2 + 3.3 * p + 1.2 * q + 1.6 * r + 1.8 * f;
          const v = ch + j / 2 + 1.5 * p - 2.3 * q + 2.1 * r - 0.3 * f;
          // Les coordonnées sont positives. Seuls les indices entiers bouclent
          // sur la texture, les fractions gardent les mêmes poids d'interpolation.
          const ix = Math.floor(u), iy = Math.floor(v);
          const col = ix % cw, row = iy % ch;
          const k = row * cw, next = (k + cw) % energy.length, right = (col + 1) % cw;
          const fx = u - ix, fy = v - iy;
          energy[k + col] += (1 - fx) * (1 - fy);
          energy[k + right] += fx * (1 - fy);
          energy[next + col] += (1 - fx) * fy;
          energy[next + right] += fx * fy;
        }
      }
      for (let i = 0; i < energy.length; i++) {
        pixels.data[4 * i + 3] = (energy[i] - 3) * 14;
      }
      caustic.getContext("2d").putImageData(pixels, 0, 0);
    }
    const z = s.zone;
    c.save();
    c.globalCompositeOperation = "screen";
    c.globalAlpha = light * (z.kind === "sea" ? 0.37 : 0.29);
    const h = Math.min(145, z.bottom - z.y);
    c.translate(z.x1 - 72, z.y);
    c.transform(1, 0, 0.34, 1, 0, 0);
    const [seen1, seen2] = seenOf(c, 80);
    for (let x = 0; x < z.x2 - z.x1 + 72; x += 328) if (x + 328 > seen1 && x < seen2) c.drawImage(caustic, x, 0, 328, h);
    c.restore();
  }

  function depths(c, s) {
    const { zone: z, t, profile: p } = s;
    optics(c, s);
    const sun = window.WorldSky?.state()?.light ?? 1;
    const veil = c.createLinearGradient(0, z.y - 7, 0, z.bottom);
    veil.addColorStop(0, p.light + "62");
    veil.addColorStop(0.12, p.tint + "42");
    veil.addColorStop(0.42, "#00528848");
    veil.addColorStop(1, "#0428529c");
    c.fillStyle = veil;
    c.fillRect(z.x1, z.y - 26, z.x2 - z.x1, z.bottom - z.y + 26);
    caustics(c, s, sun);
    // Les rayons convergent et divergent suivant la pente de la surface.
    const depth = z.bottom - z.y;
    const light = c.createLinearGradient(0, z.y, 0, z.bottom);
    light.addColorStop(0, "#dafff949");
    light.addColorStop(0.95, "#7afaff00");
    c.fillStyle = light;
    const [seen1, seen2] = seenOf(c, depth * 0.6 + 30);
    for (let i = 0; i < s.n; i += 2) {
      const x = z.x1 + i * s.dx;
      if (x < seen1 || x > seen2) continue;
      const y = surface(z, x, t);
      const tilt = (surface(z, x + 8, t) - surface(z, x - 8, t)) / 16;
      c.globalAlpha = (0.2 + 0.8 * sun) * clamp(0.08 + tilt * 1.5, 0, 0.6);
      const foot = x + depth * (0.24 - tilt * 0.48);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 7, y);
      c.lineTo(foot + 16, z.bottom);
      c.lineTo(foot, z.bottom);
      c.fill();
    }
    c.globalAlpha = 1;
    glints(c, s);
    bubbles(c, s);
  }

  // Taches de lumière, fines aux extrémités, avec une dérive différente à chaque profondeur.
  function glints(c, s) {
    const { zone: z, t } = s;
    const [seen1, seen2] = seenOf(c, 10);
    for (let i = 0; i < s.n / 2; i++) {
      const k = i * 2.39996;
      const x = z.x1 + ((i * 73.47) % (z.x2 - z.x1)) + Math.sin(t * 0.85 + k) * 11;
      if (x < seen1 || x > seen2) continue;
      const d = (i * 0.381966) % 1;
      const y = surface(z, x, t) + 1 + d * d * 26;
      const slope = (offset(z, x + 5, t) - offset(z, x - 5, t)) / 10;
      const flash = (0.5 + 0.5 * Math.sin(t * 2.7 + k + slope * 4)) ** 2;
      c.globalAlpha = flash * (1 - 0.69 * d);
      c.fillStyle = "#e6ffff";
      c.beginPath();
      c.ellipse(x, y, 1 + flash * (4 + 3 * Math.sin(k)), 0.32 + flash * 0.51, slope * (1 - d), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // La mare est vue de dessus. La lumière se déforme sous les flotteurs,
  // sans tracer une ligne de coupe par-dessus les nénuphars.
  function pond(c, zone, bed, image, ratio) {
    const s = basins.get(zone);
    c.save();
    clip(c, zone, bed);
    optics(c, s, image, ratio);
    caustics(c, s, (window.WorldSky?.state()?.light ?? 1) * 0.6);
    glints(c, s);
    c.restore();
  }

  function bubbles(c, s) {
    c.save();
    c.fillStyle = "#dcffff";
    c.strokeStyle = "#bbfbff";
    c.lineWidth = 0.65;
    for (const b of s.air) {
      c.globalAlpha = clamp((2.2 - b.age) * 2, 0, 0.78);
      const r = b.r * Math.min(1, b.age * 14 + 0.3);
      if (r > 1) {
        c.beginPath();
        c.ellipse(b.x, b.y, r, r * 0.87, 0, 0, TAU);
        c.stroke();
      }
      c.beginPath();
      c.arc(b.x - r * 0.26, b.y - r * 0.35, Math.max(0.38, r * 0.32), 0, TAU);
      c.fill();
    }
    c.restore();
  }

  // Deux lèvres d'eau se soulèvent à l'impact puis s'étalent en écume.
  function crown(c, s, r) {
    const u = r.age / (0.25 + 0.12 * r.energy);
    if (u >= 1 || r.energy < 0.4 || quiet?.matches) return;
    const lift = 4 * u * (1 - u) * r.energy;
    c.save();
    c.globalAlpha = Math.min(1, (1 - u) * 2.6);
    const spray = c.createLinearGradient(0, -26, 0, 3);
    spray.addColorStop(0, "#e4ffffed");
    spray.addColorStop(0.52, "#7be7eeb5");
    spray.addColorStop(1, "#39cce949");
    c.fillStyle = spray;
    c.strokeStyle = "#ecffff";
    c.lineWidth = 1.15;
    for (const dir of [-1, 1]) {
      const x = r.x + dir * (14 + 12 * u) + r.vx * u;
      const h = lift * (1 + dir * (0.12 * Math.sin(r.x) - r.vx * 0.014));
      const tip = 12 + u * 17;
      c.save();
      c.translate(x, s.zone.y + 2 + offset(s.zone, x, s.t) * 0.45);
      c.scale(dir, 1);
      c.beginPath();
      c.moveTo(-7, 0);
      c.bezierCurveTo(3, -2 * h, 1, -12 * h, tip - 4, -23 * h);
      c.quadraticCurveTo(tip + 1, -27 * h, tip + 2, -22 * h);
      c.bezierCurveTo(tip - 4, -23 * h, tip - 7, -8 * h, tip - 6, -6 * h);
      c.bezierCurveTo(tip + 3, -17 * h, tip + 9, -15 * h, tip + 12, -12 * h);
      c.quadraticCurveTo(tip + 6, -14 * h, tip + 3, -5 * h);
      c.quadraticCurveTo(tip + 7, -7 * h, tip + 15, 0);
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
      trace(c, s, 2.2);
      c.lineWidth = 5;
      c.strokeStyle = "#53ecea70";
      c.stroke();
      trace(c, s);
      c.lineWidth = 1.3;
      c.strokeStyle = "#edffffda";
      c.stroke();
    } else if (zone.kind === "pond") {
      c.save();
      clip(c, zone, bed);
      bubbles(c, s);
      c.restore();
    } else if (zone.kind === "canal") {
      bubbles(c, s);
    }
    c.fillStyle = "#f4ffff";
    for (let i = 2; !s.profile.overhead && i < s.n - 2; i++) {
      const foam = s.foam[i];
      if (foam < 0.04) continue;
      const x = zone.x1 + i * s.dx;
      const y = zone.y + s.level[i];
      c.globalAlpha = Math.min(0.9, foam * 1.45);
      c.beginPath();
      c.ellipse(x, y, 2 + foam * 1.7, 0.35 + foam, (s.level[i + 1] - s.level[i - 1]) / (2 * s.dx), 0, TAU);
      c.fill();
      for (let j = 0; j < 3; j++) {
        const k = i * 7.61 + j * 2.34;
        const r = foam * (0.67 + 0.48 * Math.sin(k));
        c.beginPath();
        c.arc(x + 4 * Math.cos(k), y + foam * (4 + 5 * Math.sin(k + s.t * 3)), r, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    const canal = zone.kind === "canal";
    c.strokeStyle = canal ? "#dfffab" : "#e4ffff";
    for (const r of s.rings) {
      const u = r.age / 1.2;
      const x = r.x + (r.vx + (canal ? 35 : 0)) * r.age;
      const y = zone.y + offset(zone, x, s.t) * (s.profile.overhead ? 0.28 : 0.85) + 2;
      const rx = 6 + r.energy * (12 + 64 * u);
      if (r.impact && !canal && zone.kind !== "ice") crown(c, s, r);
      c.globalAlpha = Math.min(1, r.energy * 1.75) * (1 - u) ** 2;
      c.lineWidth = 1.7 - u;
      c.beginPath();
      const ry = rx * (s.profile.overhead ? 0.23 : 0.13);
      c.ellipse(x, y, rx, ry, 0, 0.06, Math.PI - 0.06);
      if (s.profile.overhead && r.impact) {
        c.moveTo(x + rx * 0.77, y);
        c.ellipse(x, y, rx * 0.77, ry * 0.77, 0, 0, Math.PI);
      }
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
