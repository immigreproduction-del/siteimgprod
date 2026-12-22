/* Kafmonde — la météo en petit : le tableau vivant du widget et du bulletin (kafmeteo.js), et le radar, le Kafmonde entier vu de
   côté, de la montagne au désert. Tout vient du climat (climat.js) à l'heure demandée : maintenant, ou dans une heure. */
(() => {
  "use strict";

  const Climat = window.WorldClimat, { hache, onde, lisse } = Climat;
  const TAU = Math.PI * 2, INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const mod = (a, n) => ((a % n) + n) % n;
  const mele = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], clamp(k))));
  const rgb = (c, a = 1) => `rgba(${c}, ${a})`;

  // Le ciel : le jour, le soir et la nuit, puis ce que le temps en fait. Rend ses deux teintes.
  function teintes(p, S) {
    let haut = mele([18, 22, 66], [58, 148, 250], S.light), bas = mele([52, 58, 120], [176, 226, 255], S.light);
    haut = mele(haut, [92, 82, 170], S.warm * 0.7); bas = mele(bas, [255, 166, 118], S.warm * 0.9);
    const nuit = 1 - S.light, gris = Math.max(p.gris, p.brume * 0.8);
    haut = mele(haut, mele([92, 104, 134], [20, 24, 48], nuit), gris); bas = mele(bas, mele([152, 164, 188], [44, 50, 84], nuit), gris);
    if (p.neige > 0.1) { haut = mele(haut, mele([150, 166, 200], [46, 54, 96], nuit), p.neige); bas = mele(bas, mele([214, 224, 242], [86, 96, 144], nuit), p.neige); }
    if (p.sable > 0.1) { haut = mele(haut, mele([190, 124, 62], [82, 54, 40], nuit), p.sable); bas = mele(bas, mele([236, 180, 104], [124, 84, 58], nuit), p.sable); }
    if (p.chaud > 0.1) bas = mele(bas, [255, 208, 128], p.chaud * 0.6 * S.light);
    return [haut, bas];
  }

  function nuage(ctx, x, y, r, clair, ombre) {
    for (const [couleur, dy, k] of [[ombre, r * 0.16, 1], [clair, 0, 0.94]]) {
      ctx.fillStyle = couleur;
      ctx.beginPath();
      for (const [a, b, c] of [[-0.95, 0.12, 0.5], [-0.35, -0.22, 0.7], [0.38, -0.1, 0.62], [0.98, 0.16, 0.44]]) { ctx.moveTo(x + a * r + c * r * k, y + b * r + dy); ctx.arc(x + a * r, y + b * r + dy, c * r * k, 0, TAU); }
      ctx.fill();
    }
  }

  // Chaque région a son paysage, en trois coups de crayon. x, w : sa place ; sol : la ligne du sol ; u : l'unité.
  const PAYSAGES = {
    montagne(ctx, x, w, sol, u, c) {
      for (const [a, b, h] of [[0.2, 0.34, 1.35], [0.78, 0.38, 1.6], [0.5, 0.32, 1.05]]) {
        const px = x + a * w, l = b * w, s = sol - h * u;
        ctx.fillStyle = c([98, 112, 168]); ctx.beginPath(); ctx.moveTo(px - l, sol + 2); ctx.lineTo(px, s); ctx.lineTo(px + l, sol + 2); ctx.fill();
        ctx.fillStyle = c([244, 249, 255]); ctx.beginPath(); ctx.moveTo(px - l * 0.36, s + h * u * 0.36); ctx.lineTo(px, s); ctx.lineTo(px + l * 0.36, s + h * u * 0.36); ctx.lineTo(px + l * 0.14, s + h * u * 0.27); ctx.lineTo(px, s + h * u * 0.42); ctx.lineTo(px - l * 0.16, s + h * u * 0.28); ctx.fill();
      }
      ctx.fillStyle = c([34, 104, 98]);
      for (const [a, h] of [[0.06, 0.7], [0.33, 0.55], [0.93, 0.75]]) for (let i = 0; i < 3; i += 1) { const px = x + a * w, y = sol - h * u * (i / 3), l = u * h * (0.34 - 0.08 * i); ctx.beginPath(); ctx.moveTo(px - l, y + 1); ctx.lineTo(px, y - h * u * 0.5); ctx.lineTo(px + l, y + 1); ctx.fill(); }
      return [236, 243, 253];
    },
    ville(ctx, x, w, sol, u, c) {
      ctx.fillStyle = c([112, 176, 116]); ctx.beginPath(); ctx.ellipse(x + w * 0.72, sol + u * 0.25, w * 0.42, u * 0.75, 0, 0, TAU); ctx.fill();
      const px = x + w * 0.2, l = u * 0.26;
      ctx.fillStyle = c([246, 158, 190]); ctx.fillRect(px - l * 1.5, sol - u * 0.72, l * 3, u * 0.8);
      ctx.fillRect(px - l * 2.1, sol - u, l, u * 1.1); ctx.fillRect(px + l * 1.1, sol - u, l, u * 1.1);
      ctx.fillStyle = c([222, 66, 128]);
      for (const q of [-1.6, 1.6]) { ctx.beginPath(); ctx.moveTo(px + (q - 0.75) * l, sol - u * 0.98); ctx.lineTo(px + q * l, sol - u * 1.6); ctx.lineTo(px + (q + 0.75) * l, sol - u * 0.98); ctx.fill(); }
      ctx.fillStyle = c([96, 46, 104]); ctx.beginPath(); ctx.arc(px, sol - u * 0.22, l * 0.55, Math.PI, 0); ctx.rect(px - l * 0.55, sol - u * 0.23, l * 1.1, u * 0.3); ctx.fill();
      ctx.fillStyle = c([126, 80, 60]); ctx.fillRect(x + w * 0.82, sol - u * 0.6, u * 0.13, u * 0.7);
      ctx.fillStyle = c([255, 156, 200]); ctx.beginPath(); ctx.arc(x + w * 0.82 + u * 0.06, sol - u * 0.85, u * 0.42, 0, TAU); ctx.fill();
      return [118, 196, 84];
    },
    cote(ctx, x, w, sol, u, c, t) {
      ctx.fillStyle = c([40, 142, 214]); ctx.fillRect(x + w * 0.42, sol - u * 0.34, w * 0.58, u * 2);
      ctx.strokeStyle = c([176, 230, 255]); ctx.lineWidth = Math.max(0.8, u * 0.05);
      for (let i = 0; i < 3; i += 1) { const y = sol - u * (0.2 - i * 0.2); ctx.beginPath(); for (let a = 0; a <= 1; a += 0.08) ctx.lineTo(x + w * (0.44 + 0.56 * a), y + Math.sin(a * 22 + t * 2 + i) * u * 0.04); ctx.stroke(); }
      const px = x + w * 0.2;
      ctx.strokeStyle = c([150, 98, 60]); ctx.lineWidth = u * 0.14; ctx.beginPath(); ctx.moveTo(px, sol + 2); ctx.quadraticCurveTo(px + u * 0.05, sol - u * 0.7, px + u * 0.25, sol - u * 1.15); ctx.stroke();
      ctx.strokeStyle = c([58, 172, 88]); ctx.lineWidth = u * 0.15; ctx.lineCap = "round";
      for (const a of [-2.9, -2.2, -1.2, -0.4, 0.15]) { ctx.beginPath(); ctx.moveTo(px + u * 0.25, sol - u * 1.15); ctx.quadraticCurveTo(px + u * 0.25 + Math.cos(a) * u * 0.4, sol - u * 1.2 + Math.sin(a) * u * 0.35, px + u * 0.25 + Math.cos(a) * u * 0.68, sol - u * 1.02 + Math.sin(a) * u * 0.2); ctx.stroke(); }
      return [246, 212, 138];
    },
    desert(ctx, x, w, sol, u, c) {
      ctx.fillStyle = c([214, 118, 84]); ctx.beginPath(); ctx.moveTo(x + w * 0.6, sol + 2); ctx.lineTo(x + w * 0.65, sol - u * 0.95); ctx.lineTo(x + w * 0.82, sol - u * 0.95); ctx.lineTo(x + w * 0.88, sol + 2); ctx.fill();
      ctx.fillStyle = c([246, 184, 92]); ctx.beginPath(); ctx.ellipse(x + w * 0.34, sol + u * 0.3, w * 0.4, u * 0.85, 0, 0, TAU); ctx.fill();
      const px = x + w * 0.14; ctx.strokeStyle = c([62, 158, 92]); ctx.lineCap = ctx.lineJoin = "round"; ctx.lineWidth = u * 0.2;
      ctx.beginPath(); ctx.moveTo(px, sol + 1); ctx.lineTo(px, sol - u * 0.9); ctx.moveTo(px - u * 0.3, sol - u * 0.7); ctx.lineTo(px - u * 0.3, sol - u * 0.42); ctx.lineTo(px, sol - u * 0.35); ctx.moveTo(px + u * 0.3, sol - u * 0.8); ctx.lineTo(px + u * 0.3, sol - u * 0.55); ctx.lineTo(px, sol - u * 0.48); ctx.stroke();
      return [255, 200, 108];
    },
  };

  // Le petit bonhomme de la météo : parapluie, bonnet, lunettes de soleil, ou accroché dans le vent.
  function bonhomme(ctx, x, y, r, m, t, S) {
    const { p } = m, vent = m.souffle, froid = m.temperature < 4 || p.neige > 0.2, pluie = Math.max(p.pluie, p.grele) > 0.15, soleil = S.light > 0.5 && p.gris < 0.2 && p.neige < 0.1;
    const saute = p.orage > 0.3 ? Math.abs(Math.sin(t * 9)) * r * 0.12 : Math.abs(Math.sin(t * 2.2)) * r * 0.08;
    ctx.save();
    ctx.translate(x + (froid ? Math.sin(t * 34) * r * 0.03 : 0), y - saute); ctx.rotate(-vent * 0.24 + Math.sin(t * 5) * 0.05 * p.vent);
    ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.13);
    if (pluie) {
      const f = p.vent > 0.85 ? -0.6 : 1;
      ctx.beginPath(); ctx.moveTo(r * 0.75, -r * 0.5); ctx.lineTo(r * 0.75, -r * 2.5); ctx.stroke();
      ctx.fillStyle = "#e5405f"; ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 2.3); ctx.quadraticCurveTo(r * 0.75, -r * (2.3 + 1.6 * f), r * 2.25, -r * 2.3); ctx.quadraticCurveTo(r * 1.5, -r * 2.6, r * 0.75, -r * 2.3); ctx.quadraticCurveTo(0, -r * 2.6, -r * 0.75, -r * 2.3); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#8fd0ff"; ctx.beginPath(); ctx.ellipse(0, -r, r * 0.86, r, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (soleil) {
      ctx.fillStyle = INK; ctx.fillRect(-r * 0.55, -r * 1.36, r * 1.3, r * 0.14);
      for (const s of [-0.22, 0.42]) { ctx.beginPath(); ctx.arc(r * s, -r * 1.22, r * 0.26, 0, Math.PI); ctx.fill(); }
    } else {
      const ferme = Math.sin(t * 1.3) > 0.985;
      for (const s of [-0.16, 0.42]) {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(r * s, -r * 1.2, r * 0.25, 0, TAU); ctx.fill();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(r * (s + 0.05), -r * (ferme ? 1.1 : 1.19), r * (ferme ? 0.05 : 0.13), 0, TAU); ctx.fill();
      }
    }
    ctx.lineWidth = Math.max(0.8, r * 0.09); ctx.beginPath();
    if (p.vent > 0.8 || p.orage > 0.3) ctx.arc(r * 0.16, -r * 0.62, r * 0.13, 0, TAU); else ctx.arc(r * 0.16, -r * 0.78, r * 0.24, 0.25, Math.PI - 0.25);
    ctx.stroke();
    if (froid) {
      ctx.lineWidth = Math.max(1, r * 0.11);
      ctx.fillStyle = "#e5405f"; ctx.beginPath(); ctx.arc(0, -r * 1.55, r * 0.72, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.rect(-r * 0.82, -r * 1.66, r * 1.64, r * 0.26); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -r * 2.32, r * 0.24, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  /* Le tableau : m (Climat.a), S (WorldSky.state), s (Climat.sol), t (l'horloge commune, à l'heure montrée), a (le temps qui passe,
     pour les mouvements), eclair (0 à 1, avec sa place eclairX), tornade (0 à 1 ou null), perso (sa place, 0 à 1). */
  function tableau(ctx, w, h, { m, S, s, a, eclair = 0, eclairX = 0.6, graine = 3, tornade = null, perso = 0.36, lune = 1 }) {
    const { p } = m, [haut, bas] = teintes(p, S), nuit = 1 - S.light, sol = h * 0.8, u = h * 0.34, bouche = Math.max(p.gris, p.sable, p.brume * 0.8, p.neige * 0.7);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    const g = ctx.createLinearGradient(0, 0, 0, sol); g.addColorStop(0, rgb(haut)); g.addColorStop(1, rgb(bas));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Les étoiles, l'aurore, l'astre.
    const clair = nuit * clamp(1 - bouche * 1.4);
    if (clair > 0.05) for (let i = 0; i < w / 7; i += 1) { ctx.globalAlpha = clair * (0.35 + 0.65 * Math.abs(Math.sin(a * 0.9 + i * 2.3))); ctx.fillStyle = "#fff"; const r = h * 0.008 + 0.35 + hache(i, 911) * 0.5; ctx.beginPath(); ctx.arc(hache(i, 912) * w, hache(i, 913) * sol * 0.75, r, 0, TAU); ctx.fill(); }
    if (m.aurore > 0.1 && clair > 0.3) for (let x = 0; x < w; x += 2) {
      const y = h * (0.34 + 0.09 * Math.sin((x / w) * 7 + a * 0.4)), k = m.aurore * clair * (0.25 + 0.4 * (0.5 + 0.5 * onde((x / w) * 30 + a * 0.5, 914)));
      const d = ctx.createLinearGradient(0, y - h * 0.32, 0, y); d.addColorStop(0, "rgba(180, 110, 255, 0)"); d.addColorStop(0.8, rgb([96, 255, 170], k)); d.addColorStop(1, "rgba(96, 255, 170, 0)");
      ctx.globalAlpha = 1; ctx.fillStyle = d; ctx.fillRect(x, y - h * 0.32, 2, h * 0.32);
    }
    ctx.globalAlpha = clamp(1 - bouche * 1.1) * lune;
    const astre = S.light > 0.3 || !S.moon ? S.sun : S.moon, ax = (0.12 + 0.76 * (astre.x / 1280)) * w, ay = Math.min(sol, h * (0.12 + 0.62 * clamp(astre.y / 470, 0, 1.3))), ar = h * 0.13;
    if (S.light > 0.3 || !S.moon) {
      const halo = ctx.createRadialGradient(ax, ay, 0, ax, ay, ar * 3.4); halo.addColorStop(0, "rgba(255, 232, 140, .75)"); halo.addColorStop(1, "rgba(255, 232, 140, 0)");
      ctx.fillStyle = halo; ctx.fillRect(ax - ar * 4, ay - ar * 4, ar * 8, ar * 8);
      ctx.strokeStyle = "#ffd447"; ctx.lineWidth = ar * 0.26; ctx.lineCap = "round"; ctx.beginPath();
      for (let i = 0; i < 9; i += 1) { const q = (i / 9) * TAU + a * 0.25; ctx.moveTo(ax + Math.cos(q) * ar * 1.3, ay + Math.sin(q) * ar * 1.3); ctx.lineTo(ax + Math.cos(q) * ar * 1.65, ay + Math.sin(q) * ar * 1.65); } ctx.stroke();
      ctx.fillStyle = "#ffcb2e"; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, TAU); ctx.fill();
    } else { ctx.fillStyle = "#fff3c4"; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, TAU); ctx.fill(); ctx.fillStyle = "rgba(214, 190, 140, .6)"; for (const [i, j, r] of [[-0.3, -0.2, 0.2], [0.3, 0.3, 0.26], [0.2, -0.45, 0.13]]) { ctx.beginPath(); ctx.arc(ax + i * ar, ay + j * ar, r * ar, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1;
    if (m.arc > 0.05 && S.light > 0.3) ["#ff6b6b", "#ffb04f", "#ffe66b", "#6fdc8f", "#62a4ff", "#a06bff"].forEach((c, i) => { ctx.globalAlpha = 0.6 * m.arc; ctx.strokeStyle = c; ctx.lineWidth = h * 0.028; ctx.beginPath(); ctx.arc(w * 0.62, sol, h * (0.66 - i * 0.027), Math.PI, 0); ctx.stroke(); });
    // Les nuages, plus nombreux, plus gros et plus sombres quand ça se gâte.
    const n = Math.round(lerp(1, w / h + 3, p.nuage)), sombre = Math.max(p.gris * (1 - p.neige * 0.7), 0);
    let cl = mele([255, 255, 255], [96, 104, 134], sombre), om = mele([196, 212, 238], [58, 64, 94], sombre);
    if (p.sable > 0.2) { cl = mele(cl, [222, 164, 94], p.sable); om = mele(om, [176, 116, 62], p.sable); }
    cl = mele(cl, [78, 86, 130], nuit * 0.75); om = mele(om, [46, 52, 92], nuit * 0.75);
    if (eclair > 0.02) { cl = mele(cl, [238, 242, 255], eclair * 0.8); om = mele(om, [176, 188, 240], eclair * 0.7); }
    if (p.nuage > 0.06) for (let i = 0; i < n; i += 1) {
      const r = h * (0.13 + 0.13 * hache(i, 921)) * (0.8 + 0.5 * p.nuage), l = w + r * 5;
      ctx.globalAlpha = clamp(p.nuage * 3); nuage(ctx, mod(hache(i, 922) * l + (i / n) * l + a * h * (0.05 + 0.16 * p.vent) * (m.souffle < 0 ? -1 : 1), l) - r * 2.5, h * (0.09 + 0.2 * hache(i, 923)), r, rgb(cl), rgb(om));
    }
    ctx.globalAlpha = 1;
    // L'éclair : en même temps que dans le jeu.
    if (eclair > 0.02) {
      ctx.fillStyle = rgb([226, 234, 255], 0.34 * eclair); ctx.fillRect(0, 0, w, h);
      ctx.beginPath(); let x = eclairX * w, y = h * 0.22; ctx.moveTo(x, y);
      for (let i = 0; y < sol; i += 1) { x += (hache(graine, 930 + i) - 0.5) * h * 0.3; y += h * (0.07 + 0.08 * hache(graine, 950 + i)); ctx.lineTo(x, Math.min(sol, y)); }
      ctx.lineJoin = "round"; ctx.globalAlpha = eclair; ctx.strokeStyle = "#a9b8ff"; ctx.lineWidth = h * 0.08; ctx.stroke(); ctx.strokeStyle = "#fff"; ctx.lineWidth = h * 0.032; ctx.stroke(); ctx.globalAlpha = 1;
    }
    // Le paysage prend la lumière du ciel.
    const voile = clamp(0.1 + 0.52 * nuit + 0.28 * p.gris * S.light), ombre = nuit > 0.5 ? [22, 26, 70] : [70, 82, 118];
    const c = (v) => rgb(mele(p.sable > 0.1 ? mele(v, [206, 142, 78], p.sable * 0.7) : v, eclair > 0.1 ? [206, 216, 255] : ombre, eclair > 0.1 ? 0.35 : voile));
    let terre = (PAYSAGES[m.region] || PAYSAGES.ville)(ctx, 0, w, sol, u, c, a);
    terre = mele(terre, [240, 246, 255], lisse(0.05, 0.5, s?.neige || 0));
    if (tornade !== null) {
      const x = lerp(-0.1, 1.1, tornade) * w;
      for (let i = 0; i < 13; i += 1) { const q = i / 12; ctx.fillStyle = c(i % 2 ? [120, 126, 158] : [92, 98, 130]); ctx.beginPath(); ctx.ellipse(x + Math.sin(a * 5 + q * 4) * h * 0.03, lerp(sol, h * 0.12, q), h * (0.03 + 0.26 * q ** 1.8), h * 0.045, 0, 0, TAU); ctx.fill(); }
    }
    ctx.fillStyle = c(terre); ctx.beginPath(); ctx.moveTo(0, h);
    const mer = m.region === "cote" ? w * 0.52 : w; for (let x = 0; x <= mer; x += 4) ctx.lineTo(x, sol + Math.sin((x / h) * 1.7) * h * 0.022 + (m.region === "cote" ? lisse(w * 0.3, mer, x) * h * 0.22 : 0)); ctx.lineTo(mer, h); ctx.fill();
    if (perso !== null) bonhomme(ctx, perso * w, sol + h * 0.06, h * 0.125, m, a, S);
    tombe(ctx, 0, 0, w, h, sol, p, m.souffle, a, h, nuit);
    ctx.restore();
  }

  // Ce qui tombe et ce qui flotte dans l'air, dans un cadre. e : l'échelle (la hauteur du tableau).
  function tombe(ctx, x0, y0, w, h, sol, p, souffle, a, e, nuit, dense = 1) {
    if (p.brume > 0.05 || p.sable > 0.05) for (let i = 0; i < 4; i += 1) {
      const b = p.sable > p.brume ? [226, 164, 92] : mele([232, 238, 250], [120, 130, 170], nuit), k = Math.max(p.brume, p.sable), y = y0 + h * (0.42 + 0.15 * i), x = x0 + mod(a * e * (p.sable > 0.3 ? 1.6 : 0.09) * (i % 2 ? 1 : 0.7) + i * w * 0.4, w * 2) - w * 0.5;
      const d = ctx.createRadialGradient(x, y / 0.3, 0, x, y / 0.3, w * 0.6); d.addColorStop(0, rgb(b, 0.72 * k)); d.addColorStop(1, rgb(b, 0));
      ctx.save(); ctx.scale(1, 0.3); ctx.fillStyle = d; ctx.fillRect(x0, y0 / 0.3, w, h / 0.3); ctx.restore();
    }
    if (p.pluie > 0.04) {
      ctx.strokeStyle = "rgba(214, 236, 255, .85)"; ctx.lineWidth = Math.max(0.7, e * 0.014); ctx.lineCap = "round"; ctx.beginPath();
      const n = (w / e) * 34 * p.pluie * dense;
      for (let i = 0; i < n; i += 1) { const q = mod(a * (1.9 + 0.7 * hache(i, 941)) + hache(i, 942), 1), y = y0 + q * h, x = x0 + mod(hache(i, 943) * w + souffle * q * h * 0.5, w), l = e * 0.09; ctx.moveTo(x, y); ctx.lineTo(x - souffle * l * 0.5, y - l); }
      ctx.stroke();
    }
    if (p.neige > 0.04 || p.grele > 0.04) {
      const k = Math.max(p.neige, p.grele), v = p.grele > p.neige ? 1.7 : 0.24; ctx.fillStyle = "#fff"; ctx.beginPath();
      for (let i = 0; i < (w / e) * 34 * k * dense; i += 1) { const q = mod(a * v * (0.7 + 0.6 * hache(i, 944)) + hache(i, 945), 1), r = e * (0.011 + 0.016 * hache(i, 946)), x = x0 + mod(hache(i, 947) * w + (souffle * (a * 0.9 + q)) * h * (p.vent > 0.8 ? 1.3 : 0.4) + Math.sin(a + i) * e * 0.03, w), y = y0 + q * h; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill();
    }
    if (p.sable > 0.2) { ctx.strokeStyle = "rgba(255, 226, 170, .8)"; ctx.lineWidth = Math.max(0.6, e * 0.01); ctx.beginPath(); for (let i = 0; i < (w / e) * 12 * p.sable * dense; i += 1) { const x = x0 + mod(hache(i, 948) * w + a * e * (2 + 2 * hache(i, 949)) * (souffle < 0 ? -1 : 1), w), y = y0 + hache(i, 951) * h; ctx.moveTo(x, y); ctx.lineTo(x + e * 0.09, y); } ctx.stroke(); }
  }

  // Le radar : tout le Kafmonde d'ouest en est, et ce qui tombe au-dessus de chaque lieu. ici : le lieu où on est.
  const RANG = Object.entries(Climat.LIEUX).filter(([id]) => id !== "armaville").map(([id, [region, x]]) => ({ id, region, x: 0.04 + 0.92 * (x / 11) })).sort((q, r) => q.x - r.x);
  const ZONES = [["montagne", 0, 0.15], ["ville", 0.15, 0.51], ["cote", 0.51, 0.6], ["desert", 0.6, 1]];
  function radar(ctx, w, h, { t, S, a, ici }) {
    const sol = h * 0.74, pas = RANG.map((q) => ({ ...q, m: Climat.a(q.id, t) })), nuit = 1 - S.light;
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, sol); g.addColorStop(0, rgb(mele([22, 26, 68], [70, 150, 240], S.light))); g.addColorStop(1, rgb(mele([58, 62, 122], [186, 228, 255], S.light)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const c = (v) => rgb(mele(v, [22, 26, 70], 0.1 + 0.5 * nuit));
    for (const [region, x1, x2] of ZONES) { const terre = PAYSAGES[region](ctx, x1 * w, (x2 - x1) * w, sol, h * 0.2, c, a); ctx.fillStyle = c(terre); ctx.fillRect(x1 * w, sol, (x2 - x1) * w + 1, h - sol); }
    pas.forEach((q, i) => {
      const x1 = i ? ((pas[i - 1].x + q.x) / 2) * w : 0, x2 = i < pas.length - 1 ? ((pas[i + 1].x + q.x) / 2) * w : w, { p } = q.m, l = x2 - x1;
      if (p.nuage > 0.2) {
        const k = clamp((p.nuage - 0.2) * 1.6), so = p.gris * (1 - p.neige * 0.7);
        let cl = mele([255, 255, 255], [84, 92, 122], so), om = mele([200, 214, 238], [52, 58, 88], so); if (p.sable > 0.2) { cl = [222, 158, 88]; om = [172, 112, 60]; }
        ctx.globalAlpha = k; nuage(ctx, (x1 + x2) / 2 + Math.sin(a * 0.5 + i) * 2, h * 0.2, Math.max(l * 0.55, h * 0.12), rgb(mele(cl, [70, 78, 122], nuit * 0.5)), rgb(mele(om, [40, 46, 86], nuit * 0.5))); ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(x1, h * 0.24, l, sol - h * 0.24); ctx.clip();
      tombe(ctx, x1, h * 0.24, l, sol - h * 0.24, sol, p, q.m.souffle, a + i * 0.37, h * 0.5, nuit, 1.5);
      if (p.orage > 0.3 && hache(Math.floor(a * 3), 970 + i) < 0.12 * p.orage) { ctx.strokeStyle = "#fff6b0"; ctx.lineWidth = 2; ctx.beginPath(); const x = (x1 + x2) / 2; ctx.moveTo(x, h * 0.26); ctx.lineTo(x - 4, h * 0.44); ctx.lineTo(x + 3, h * 0.46); ctx.lineTo(x - 2, sol); ctx.stroke(); }
      ctx.restore();
      const moi = q.id === ici || (ici === "armaville" && q.id === "armadillo");
      ctx.fillStyle = moi ? "#ffd23e" : "rgba(31, 18, 38, .55)"; ctx.beginPath(); ctx.arc(q.x * w, sol + h * 0.07, moi ? h * 0.045 : h * 0.02, 0, TAU); ctx.fill();
      if (moi) { ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1 - mod(a * 0.7, 1); ctx.strokeStyle = "#ffd23e"; ctx.beginPath(); ctx.arc(q.x * w, sol + h * 0.07, h * (0.045 + 0.09 * mod(a * 0.7, 1)), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    });
    ctx.restore();
  }

  window.WorldMeteoVignette = { tableau, radar };
})();
