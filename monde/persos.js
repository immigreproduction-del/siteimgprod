/* Kafmonde — les persos dessinés (look.p de 1 à 7), à la place de l'œuf : le Bonhomme, le Haricot, le
   Kafantôme, le Minou, le Gloop, le Bidule et Mochi. Chacun a sa façon de marcher, sauter, danser,
   s'asseoir, boire, parler et dormir, et porte la couleur, les yeux, les cils, le chapeau et les
   smileys choisis dans l'apparence. Tout est dessiné en code, de trois quarts, tourné vers la droite
   (retourné pour aller à gauche), dans des unités où les pieds sont en 0, puis ramené à la taille du
   monde (K). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const K = 0.9;              // unités du dessin → pixels du monde, multiplié par la taille de chaque perso (size)
  const SEAT = 15;            // assis : les fesses à cette hauteur au-dessus des pieds (unités du dessin)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (u) => u * u * (3 - 2 * u);
  const pos = (v) => Math.max(0, v);
  const mix = (a, b, k) => a + (b - a) * k;

  // ---------------------------------------------------------------- couleurs
  const rgbCache = new Map(), tintCache = new Map();
  function rgb(c) {
    let v = rgbCache.get(c);
    if (!v) {
      if (c[0] === "#") { const n = parseInt(c.slice(1), 16); v = [n >> 16 & 255, n >> 8 & 255, n & 255]; }
      else v = c.match(/[\d.]+/g).slice(0, 3).map(Number);
      rgbCache.set(c, v);
    }
    return v;
  }
  // Éclaircit (a > 0) ou assombrit (a < 0) une couleur.
  function tint(c, a) {
    const key = c + "|" + a;
    let o = tintCache.get(key);
    if (!o) {
      const k = a < 0 ? 0 : 255, f = Math.abs(a);
      const [r, g, b] = rgb(c).map((x) => Math.round(x + (k - x) * f));
      o = `rgb(${r},${g},${b})`;
      tintCache.set(key, o);
    }
    return o;
  }
  const alpha = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };

  // ---------------------------------------------------------------- outils de dessin
  function edge(ctx, base, lw = 1.3) { ctx.lineWidth = lw; ctx.strokeStyle = tint(base, -0.62); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke(); }
  function gloss(ctx, base, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.25);
    g.addColorStop(0, tint(base, 0.4)); g.addColorStop(0.5, base); g.addColorStop(1, tint(base, -0.35));
    return g;
  }
  function oval(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }
  function ball(ctx, base, x, y, rx, ry, rot = 0, lw = 1.2) { oval(ctx, x, y, rx, ry, rot); ctx.fillStyle = gloss(ctx, base, x, y, Math.max(rx, ry)); ctx.fill(); edge(ctx, base, lw); }
  function spot(ctx, x, y, rx, ry, fill, rot = 0) { oval(ctx, x, y, rx, ry, rot); ctx.fillStyle = fill; ctx.fill(); }
  // Angle 0 : vers le bas ; π/2 : vers l'avant ; π : vers le haut.
  const toward = (x, y, a, L) => [x + Math.sin(a) * L, y + Math.cos(a) * L];
  const chain = (x, y, a, L1, b, L2) => { const k = toward(x, y, a, L1); return [[x, y], k, toward(k[0], k[1], b, L2)]; };
  function curve(x, y, a, L, curl, wave, ph, n = 6) {
    const pts = [[x, y]], seg = L / n;
    for (let i = 0; i < n; i++) { const q = (i + 1) / n, p = pts[i]; pts.push(toward(p[0], p[1], a + curl * q + wave * Math.sin(ph - i * 0.9) * q, seg)); }
    return pts;
  }
  function trace(ctx, pts, smooth) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    if (smooth && pts.length > 2) {
      for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      const e = pts[pts.length - 1]; ctx.lineTo(e[0], e[1]);
    } else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  }
  // Membre en tube : contour, côté ombré, cœur clair et reflet.
  function tube(ctx, pts, w, base, smooth) {
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    trace(ctx, pts, smooth); ctx.strokeStyle = tint(base, -0.62); ctx.lineWidth = w + 2.2; ctx.stroke();
    ctx.strokeStyle = tint(base, -0.2); ctx.lineWidth = w; ctx.stroke();
    ctx.save(); ctx.translate(-w * 0.13, -w * 0.13);
    trace(ctx, pts, smooth); ctx.strokeStyle = base; ctx.lineWidth = w * 0.6; ctx.stroke();
    ctx.translate(-w * 0.08, -w * 0.08);
    trace(ctx, pts, smooth); ctx.strokeStyle = alpha(tint(base, 0.5), 0.55); ctx.lineWidth = w * 0.22; ctx.stroke();
    ctx.restore();
  }
  // Queue qui s'affine, avec des anneaux d'une autre couleur si besoin.
  function taper(ctx, pts, w0, w1, base, ring) {
    const n = pts.length - 1, wid = (i) => w0 + (w1 - w0) * i / Math.max(1, n - 1);
    const seg = (i) => { ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); };
    ctx.lineCap = "round";
    for (let i = 0; i < n; i++) { seg(i); ctx.strokeStyle = tint(base, -0.62); ctx.lineWidth = wid(i) + 2.2; ctx.stroke(); }
    for (let i = 0; i < n; i++) { seg(i); ctx.strokeStyle = ring && i % 3 === 2 ? ring : tint(base, -0.1); ctx.lineWidth = wid(i); ctx.stroke(); }
    for (let i = 0; i < n; i++) { const w = wid(i); ctx.save(); ctx.translate(-w * 0.18, -w * 0.18); seg(i); ctx.strokeStyle = alpha(tint(base, 0.45), 0.5); ctx.lineWidth = w * 0.3; ctx.stroke(); ctx.restore(); }
  }
  const INK = "#1a1420";
  function heart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.35);
    ctx.bezierCurveTo(x - size * 0.55, y - size * 0.05, x - size * 0.42, y - size * 0.62, x, y - size * 0.3);
    ctx.bezierCurveTo(x + size * 0.42, y - size * 0.62, x + size * 0.55, y - size * 0.05, x, y + size * 0.35);
    ctx.closePath();
  }
  // Pièce Kafpoints : disque violet, couronne dorée, K jaune.
  function kafCoin(ctx, x, y, r) {
    ctx.save();
    oval(ctx, x, y, r, r); ctx.fillStyle = "#ffd32e"; ctx.fill(); ctx.lineWidth = Math.max(0.5, r * 0.18); ctx.strokeStyle = INK; ctx.stroke();
    oval(ctx, x, y, r * 0.72, r * 0.72); ctx.fillStyle = "#5b2bb5"; ctx.fill();
    ctx.fillStyle = "#ffe14d"; ctx.font = `900 ${r * 1.15}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("K", x, y + r * 0.06);
    ctx.restore();
  }
  function spiral(ctx, x, y, rx, ry, t, dir, color) {
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.3) {
      const r = a / (Math.PI * 5) * 0.9, ang = (a + t * 6) * dir, px = x + Math.cos(ang) * r * rx, py = y + Math.sin(ang) * r * ry;
      if (a) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.lineWidth = Math.max(0.5, rx * 0.2); ctx.strokeStyle = color; ctx.stroke();
  }
  // Cils au coin extérieur (d : -1 à gauche, 1 à droite). how : "up" (œil fermé ^), "down" (œil fermé ∪) ou la paupière d'un œil ouvert.
  function lashes(ctx, x, y, rx, ry, d, how, color = "#1a0f18") {
    ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.55, rx * 0.24);
    const L = Math.max(1.4, rx * 0.72);
    const line = (px, py, a, len) => { ctx.moveTo(px, py); ctx.lineTo(px + d * Math.cos(a) * len, py - Math.sin(a) * len); };
    ctx.beginPath();
    if (how === "up") { line(x + d * rx, y + ry * 0.35, 0.3, L); line(x + d * rx * 0.62, y - ry * 0.12, 0.95, L * 0.85); }
    else if (how === "down") { line(x + d * rx * 0.95, y + ry * 0.05, -0.55, L * 0.9); line(x + d * rx * 0.55, y + ry * 0.33, -1.0, L * 0.75); }
    else if (how > 0.15) {
      const yy = y - ry + ry * 2 * how, hw = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2));
      line(x + d * hw, yy, 0.4, L); line(x + d * hw * 0.55, yy, 0.95, L * 0.8);
    } else for (let k = 0; k < 3; k++) { const a = 0.18 + k * 0.42; line(x + d * rx * Math.cos(a), y - ry * Math.sin(a), a + 0.5 - k * 0.1, L * (1 - k * 0.18)); }
    ctx.stroke(); ctx.restore();
  }
  // Un œil. o.mode : smiley (heart, coin, laugh, shut, sad, sleep, spiral, shock, angry) ; o.mal : paupière malicieuse ;
  // o.lash : cils ; o.out : côté extérieur ; kind : round (défaut), slit, kawaii, ghost (tout noir).
  function eye(ctx, x, y, rx, ry, o) {
    const ink = "#24141f", m = o.mode, d = o.out || 1;
    if (m === "heart") {
      heart(ctx, x, y + ry * 0.15, Math.max(rx, ry) * 2.3 * (1 + Math.sin(o.t * 9) * 0.1));
      ctx.fillStyle = "#ff3d7f"; ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = INK; ctx.stroke();
      spot(ctx, x - rx * 0.4, y - ry * 0.15, rx * 0.24, rx * 0.17, "rgba(255,255,255,.8)", -0.5);
      return;
    }
    if (m === "coin") { kafCoin(ctx, x, y, Math.max(rx, ry) * 1.05 * (1 + Math.sin(o.t * 7) * 0.06)); return; }
    const lid = Math.max(o.lid || 0, m === "angry" ? 0.32 : 0, o.mal && !m ? 0.42 : 0);
    if (m === "laugh" || m === "shut" || m === "sad" || m === "sleep" || (!m && o.closed) || lid > 0.82) {
      const happy = m === "laugh" || m === "shut" || (!m && o.happy);
      ctx.beginPath();
      if (happy) { ctx.moveTo(x - rx, y + ry * 0.35); ctx.quadraticCurveTo(x, y - ry * 0.85, x + rx, y + ry * 0.35); }
      else { ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y + ry * 0.8, x + rx, y); }
      ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.9, rx * 0.4); ctx.strokeStyle = ink; ctx.stroke();
      if (o.lash) lashes(ctx, x, y, rx, ry, d, happy ? "up" : "down");
      return;
    }
    const shock = m === "shock" ? 0.55 : 1;
    if (m === "shock") { rx *= 1.1; ry *= 1.1; }
    const look = m === "shock" ? [0, 0] : o.look || [0.25, 0.05], lx = x + look[0] * rx * 0.4, ly = y + look[1] * ry * 0.4;
    ctx.save();
    oval(ctx, x, y, rx, ry);
    if (o.kind === "ghost") {
      const eg = ctx.createLinearGradient(0, y - ry, 0, y + ry); eg.addColorStop(0, "#2b2040"); eg.addColorStop(1, "#0d0816");
      ctx.fillStyle = eg; ctx.fill(); ctx.clip();
      if (m === "spiral") spiral(ctx, x, y, rx, ry, o.t, d, "rgba(255,255,255,.9)");
      else {
        spot(ctx, lx + rx * 0.3, ly - ry * 0.45 * shock, rx * 0.38 * shock, ry * 0.25 * shock, "#fff");
        spot(ctx, lx - rx * 0.3, ly + ry * 0.4, rx * 0.15, rx * 0.15, "rgba(255,255,255,.7)");
      }
    } else {
      ctx.fillStyle = "#fff"; ctx.fill(); ctx.clip();
      if (m === "spiral") spiral(ctx, x, y, rx, ry, o.t, d, ink);
      else if (o.kind === "kawaii") {
        const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
        g.addColorStop(0, "#160d1c"); g.addColorStop(0.55, "#33203f"); g.addColorStop(1, o.iris);
        oval(ctx, lx, ly, rx * 0.9 * shock, ry * 0.93 * shock); ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = "#fff";
        oval(ctx, lx + rx * 0.26 * shock, ly - ry * 0.36 * shock, rx * 0.36 * shock, ry * 0.3 * shock, -0.4); ctx.fill();
        oval(ctx, lx - rx * 0.32 * shock, ly + ry * 0.3 * shock, rx * 0.15 * shock, rx * 0.15 * shock); ctx.fill();
        oval(ctx, lx + rx * 0.42 * shock, ly + ry * 0.12 * shock, rx * 0.08, rx * 0.08); ctx.fill();
      } else {
        const ir = Math.min(rx, ry) * (o.size || 0.7) * shock;
        const g = ctx.createRadialGradient(lx - ir * 0.3, ly - ir * 0.35, ir * 0.1, lx, ly, ir);
        g.addColorStop(0, tint(o.iris, 0.4)); g.addColorStop(1, tint(o.iris, -0.4));
        oval(ctx, lx, ly, ir, ir); ctx.fillStyle = g; ctx.fill();
        if (o.kind === "slit") oval(ctx, lx, ly, ir * 0.2, ir * 0.82); else oval(ctx, lx, ly, ir * (o.pupil || 0.52), ir * (o.pupil || 0.52));
        ctx.fillStyle = "#100a12"; ctx.fill();
        ctx.fillStyle = "#fff";
        oval(ctx, lx + ir * 0.35, ly - ir * 0.4, ir * 0.3, ir * 0.3); ctx.fill();
        oval(ctx, lx - ir * 0.35, ly + ir * 0.35, ir * 0.13, ir * 0.13); ctx.fill();
      }
      const sh = ctx.createLinearGradient(0, y - ry, 0, y - ry * 0.1);
      sh.addColorStop(0, "rgba(50,20,60,.35)"); sh.addColorStop(1, "rgba(50,20,60,0)");
      ctx.fillStyle = sh; ctx.fillRect(x - rx, y - ry, rx * 2, ry);
    }
    if (lid > 0) { ctx.fillStyle = o.skin; ctx.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, (ry * 2 + 2) * lid); }
    ctx.restore();
    if (o.kind !== "ghost") { oval(ctx, x, y, rx, ry); ctx.lineWidth = 0.7; ctx.strokeStyle = ink; ctx.stroke(); }
    ctx.beginPath();
    if (lid > 0.05) {
      // Paupière : en colère, elle penche vers le nez.
      const yy = y - ry + ry * 2 * lid, hw = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2)), tilt = m === "angry" ? ry * 0.3 * d : 0;
      ctx.moveTo(x - hw, yy + tilt); ctx.lineTo(x + hw, yy - tilt);
    } else ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.9, rx * 0.36); ctx.strokeStyle = ink; ctx.stroke();
    if (o.lash) lashes(ctx, x, y, rx, ry, d, lid);
  }
  // Bouche d'un smiley, centrée en (x, y), demi-largeur w.
  function mouth(ctx, kind, x, y, w, t, ink = "#3a1626") {
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = ink; ctx.lineWidth = clamp(w * 0.36, 0.75, 1.1);
    ctx.beginPath();
    if (kind === "smile") { ctx.moveTo(x - w, y - w * 0.15); ctx.quadraticCurveTo(x, y + w * 0.85, x + w, y - w * 0.15); ctx.stroke(); }
    else if (kind === "grin" || kind === "laugh") {
      const open = kind === "laugh" ? w * (1.25 + 0.25 * Math.sin(t * 22)) : w * 0.95;
      ctx.moveTo(x - w * 1.1, y - w * 0.3); ctx.quadraticCurveTo(x, y - w * 0.1, x + w * 1.1, y - w * 0.3);
      ctx.quadraticCurveTo(x + w * 0.8, y + open, x, y + open); ctx.quadraticCurveTo(x - w * 0.8, y + open, x - w * 1.1, y - w * 0.3); ctx.closePath();
      ctx.fillStyle = "#5a1a2c"; ctx.fill();
      ctx.save(); ctx.clip();
      spot(ctx, x, y + open, w * 0.62, w * 0.42, "#ff7c95");
      ctx.fillStyle = "#fff"; ctx.fillRect(x - w, y - w * 0.45, w * 2, w * 0.36);
      ctx.restore();
      ctx.lineWidth *= 0.8; ctx.stroke();
    } else if (kind === "o") { ctx.ellipse(x, y + w * 0.2, w * 0.45, w * 0.6, 0, 0, TAU); ctx.fillStyle = "#5a1a2c"; ctx.fill(); ctx.stroke(); }
    else if (kind === "sad") { ctx.moveTo(x - w * 0.8, y + w * 0.45); ctx.quadraticCurveTo(x, y - w * 0.45, x + w * 0.8, y + w * 0.45); ctx.stroke(); }
    else if (kind === "angry") { ctx.moveTo(x - w * 0.8, y + w * 0.55); ctx.quadraticCurveTo(x, y - w * 0.3, x + w * 0.8, y + w * 0.55); ctx.stroke(); }
    else if (kind === "wavy") { ctx.moveTo(x - w, y); for (let i = 1; i <= 4; i++) ctx.lineTo(x - w + i * w / 2, y + (i % 2 ? -1 : 1) * w * 0.3); ctx.stroke(); }
    else if (kind === "smirk") { ctx.moveTo(x - w * 0.7, y + w * 0.05); ctx.quadraticCurveTo(x + w * 0.1, y + w * 0.55, x + w, y - w * 0.45); ctx.stroke(); }
    else if (kind === "flat") { ctx.moveTo(x - w * 0.55, y + w * 0.15); ctx.lineTo(x + w * 0.55, y + w * 0.15); ctx.stroke(); }
    ctx.restore();
  }
  // Sourcils de smiley : 1 colère (vers le nez), -1 triste, 2 levés.
  function brows(ctx, E, kind, color = INK) {
    ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = color;
    E.forEach(([x, y, rx, ry], i) => {
      const inner = i ? -1 : 1, by = y - ry * (kind === 2 ? 2 : 1.55), dy = kind === 1 ? ry * 0.4 : kind === -1 ? -ry * 0.35 : 0;
      ctx.beginPath(); ctx.moveTo(x - inner * rx * 1.05, by - dy);
      if (kind === 2) ctx.quadraticCurveTo(x, by - ry * 0.5, x + inner * rx * 1.05, by); else ctx.lineTo(x + inner * rx * 1.05, by + dy);
      ctx.lineWidth = Math.max(0.8, rx * 0.36); ctx.stroke();
    });
    ctx.restore();
  }
  // Lunettes vues de trois quarts : rondes, de soleil bleues ou noires (Stylé).
  function specs(ctx, E, kind, frame = INK) {
    ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = frame;
    const lw = Math.max(0.7, E[1][2] * 0.26);
    const box = E.map(([x, y, rx, ry], i) => {
      const k = i ? 1 : 0.82, r = Math.max(rx, ry);
      return kind === "round" ? { x: x - (i ? 0 : rx * 0.15), y, w: r * 1.1 * k, h: r * 1.1 } : { x, y: y + ry * 0.05, w: rx * 1.5 * k, h: ry * 0.95 };
    });
    for (const b of box) {
      ctx.beginPath();
      if (kind === "round") { ctx.ellipse(b.x, b.y, b.w, b.h, 0, 0, TAU); ctx.fillStyle = "rgba(200,230,255,.16)"; }
      else {
        ctx.roundRect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 1.85, b.h * 0.6);
        const g = ctx.createLinearGradient(0, b.y - b.h, 0, b.y + b.h);
        g.addColorStop(0, kind === "blue" ? "#7ff2ff" : "#4a4f63"); g.addColorStop(1, kind === "blue" ? "#1576c9" : "#111218");
        ctx.fillStyle = g;
      }
      ctx.fill(); ctx.lineWidth = lw; ctx.stroke();
      if (kind !== "round") {
        ctx.beginPath(); ctx.moveTo(b.x - b.w * 0.6, b.y - b.h * 0.45); ctx.lineTo(b.x - b.w * 0.05, b.y - b.h * 0.45);
        ctx.lineWidth = lw * 0.8; ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.stroke(); ctx.strokeStyle = frame;
      }
    }
    const [f, n] = box;
    ctx.beginPath();
    ctx.moveTo(f.x + f.w * 0.9, f.y - f.h * 0.3); ctx.quadraticCurveTo((f.x + n.x) / 2, f.y - f.h * 0.8, n.x - n.w * 0.9, n.y - n.h * 0.3);
    ctx.moveTo(f.x - f.w, f.y - f.h * 0.25); ctx.lineTo(f.x - f.w - n.w * 1.1, f.y - f.h * 0.45);
    ctx.lineWidth = lw; ctx.stroke();
    ctx.restore();
  }
  // Les 12 smileys du jeu, sur le visage d'un perso.
  const FACE = [
    { eyes: null, mouth: "grin", blush: 0.25 },
    { eyes: "laugh", mouth: "laugh", blush: 0.35 },
    { eyes: "heart", mouth: "smile", blush: 0.4 },
    { eyes: "sad", mouth: "wavy", brows: -1, tears: true },
    { eyes: "wink", mouth: "smirk", blush: 0.25 },
    { eyes: "shock", mouth: "o", brows: 2 },
    { eyes: "angry", mouth: "angry", brows: 1 },
    { eyes: "laugh", mouth: "smile", blush: 0.75 },
    { eyes: "cool", mouth: "smirk" },
    { eyes: "sleep", mouth: "flat", bubble: true },
    { eyes: "spiral", mouth: "wavy" },
    { eyes: "coin", mouth: "grin", blush: 0.3 },
  ];
  // Le visage commun : yeux (smiley, lunettes, cils), sourcils, joues, et la bouche du smiley.
  // E : [œil du fond, œil de devant] en [x, y, rx, ry] ; o.mouth : [x, y, demi-largeur] ; o.cheeks : [[x, y, rx, ry]].
  // Renvoie le smiley en cours : sans smiley, le perso dessine sa propre bouche.
  function face(ctx, s, E, o) {
    const F = s.em >= 0 ? FACE[s.em] : null, look = s.look, t = s.t;
    const shades = F?.eyes === "cool" || (look.e === 3 && !["heart", "sleep", "spiral", "coin"].includes(F?.eyes));
    if (!shades) E.forEach(([x, y, rx, ry], i) => {
      let mode = F ? F.eyes : null;
      if (mode === "wink") mode = i ? "shut" : null;
      eye(ctx, x, y, rx, ry, { ...o, closed: o.closed && !F, mode, t, out: i ? 1 : -1, mal: look.e === 1, lash: look.l });
    });
    if (shades) specs(ctx, E, F?.eyes === "cool" ? "dark" : "blue", o.frame);
    else if (look.e === 2) specs(ctx, E, "round", o.frame);
    if (F?.brows) brows(ctx, E, F.brows, o.browColor);
    const blush = Math.max(o.blush || 0, F?.blush || 0);
    if (o.cheeks && blush) for (const [x, y, rx, ry] of o.cheeks) spot(ctx, x, y, rx, ry, `rgba(255,${F?.blush > 0.5 ? 80 : 115},145,${blush})`);
    if (F && o.mouth) {
      const [mx, my, mw] = o.mouth;
      mouth(ctx, F.mouth, mx, my, mw, t, o.ink);
      if (F.bubble) {
        const r = mw * 0.45 + (Math.sin(t * 2.4) + 1) * mw * 0.55;
        oval(ctx, mx + mw * 1.5, my - mw * 0.9 - r * 0.3, r, r); ctx.fillStyle = "rgba(190,235,255,.6)"; ctx.fill();
        ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(26,20,32,.5)"; ctx.stroke();
      }
    }
    if (F?.tears) {
      ctx.save(); ctx.fillStyle = "#7fd3ff";
      E.forEach(([x, y, rx, ry], i) => {
        const f = (t * 1.6 + i * 0.5) % 1, tx = x + rx * 0.35 * (i ? 1 : -1);
        ctx.globalAlpha = 1 - f * 0.5;
        oval(ctx, tx, y + ry * 0.9 + f * ry * 2.6, rx * 0.3, rx * 0.45); ctx.fill();
        ctx.fillRect(tx - rx * 0.16, y + ry * 0.5, rx * 0.32, f * ry * 2.5);
      });
      ctx.restore();
    }
    return F;
  }

  // ---------------------------------------------------------------- chapeaux et accessoires de tête
  // Dessinés de trois quarts, le visage vers la droite, dans des unités où la tête fait 40 de large :
  // A = { x, y : le haut de la tête, w : sa largeur, ear : l'oreille visible, mouth : la bouche } (coordonnées du perso).
  const HAT_UP = [0, 3, 7, 19, 11, 10, 26, 11, 4, 4, 13, 27];   // hauteur au-dessus du crâne (unités du chapeau)
  const HAT_COVER = new Set([2, 3, 4, 5, 6, 11]);              // ceux qui cachent une mèche, une antenne...
  function hat(ctx, h, A, t) {
    if (!h) return;
    const u = A.w / 40, ex = (A.ear[0] - A.x) / u, ey = (A.ear[1] - A.y) / u, mx = (A.mouth[0] - A.x) / u, my = (A.mouth[1] - A.y) / u;
    ctx.save(); ctx.translate(A.x, A.y); ctx.scale(u, u);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const ink = (lw = 2.2) => { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    const grad = (y0, y1, a, b, c) => { const g = ctx.createLinearGradient(-10, y0, 10, y1); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c); return g; };
    switch (h) {
      case 1: { // casque gamer : l'arceau passe par-dessus, l'écouteur sur l'oreille, le micro devant la bouche
        ctx.beginPath(); ctx.moveTo(ex, ey - 5); ctx.bezierCurveTo(ex - 3, -9, 13, -12, 19.5, 5);
        ink(5.6); ctx.strokeStyle = "#2b2f3a"; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + 3, ey + 5); ctx.quadraticCurveTo(ex + 6, my + 3, mx - 5, my + 1.5);
        ink(3); ctx.strokeStyle = "#2b2f3a"; ctx.lineWidth = 1.4; ctx.stroke();
        oval(ctx, mx - 5, my + 1.5, 2.8, 2.6); ctx.fillStyle = "#2b2f3a"; ctx.fill(); ink(1.4);
        ctx.beginPath(); ctx.roundRect(ex - 2, ey - 10.5, 4, 5, 1.5); ctx.fillStyle = "#2b2f3a"; ctx.fill(); ink(1.6);
        ctx.beginPath(); ctx.roundRect(ex - 6, ey - 8.5, 12, 17, 5.5); ctx.fillStyle = grad(ey - 8, ey + 8, "#ff7aa8", "#ff3d7f", "#c21f5a"); ctx.fill(); ink();
        ctx.beginPath(); ctx.roundRect(ex - 3.4, ey - 5.6, 6.8, 11.2, 3.2); ctx.fillStyle = "#ff96c0"; ctx.fill();
        spot(ctx, ex - 1.6, ey - 3, 1.1, 2.2, "rgba(255,255,255,.6)");
        break;
      }
      case 2: { // casquette orange Immigré, visière vers l'avant
        ctx.beginPath(); ctx.moveTo(-19, 9); ctx.bezierCurveTo(-19.5, -9, 17, -11.5, 19, 7); ctx.quadraticCurveTo(0, 4, -19, 9); ctx.closePath();
        ctx.fillStyle = grad(-8, 8, "#ff9a70", "#ff6a3d", "#d9502a"); ctx.fill(); ink();
        ctx.beginPath(); ctx.moveTo(1, -6); ctx.quadraticCurveTo(7, -1, 6, 6.2); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(26,20,32,.45)"; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, 5.4); ctx.quadraticCurveTo(26, 1.5, 31, 8.5); ctx.quadraticCurveTo(22, 11.8, 11, 9.6); ctx.closePath();
        ctx.fillStyle = "#c94a24"; ctx.fill(); ink();
        oval(ctx, 1, -6, 2.2, 1.6); ctx.fillStyle = "#c94a24"; ctx.fill(); ink(1.4);
        break;
      }
      case 3: { // bonnet à pompon
        ctx.beginPath(); ctx.moveTo(-17, 9); ctx.quadraticCurveTo(-16.5, -14, 2.5, -14.5); ctx.quadraticCurveTo(17.5, -13, 17, 9); ctx.closePath();
        ctx.fillStyle = grad(-14, 8, "#ae94ff", "#8e69ff", "#6a46d8"); ctx.fill(); ink();
        ctx.beginPath(); for (const x of [-9, -3, 3, 9]) { ctx.moveTo(x * 0.9, -9 + Math.abs(x) * 0.25); ctx.lineTo(x, 3); }
        ctx.lineWidth = 1; ctx.strokeStyle = "rgba(60,30,140,.5)"; ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-18.5, 2.5, 37, 8.5, 4); ctx.fillStyle = "#6a46d8"; ctx.fill(); ink();
        ctx.beginPath(); for (let x = -15; x <= 15; x += 3.75) { ctx.moveTo(x, 4); ctx.lineTo(x, 9.5); }
        ctx.lineWidth = 0.9; ctx.strokeStyle = "rgba(40,20,110,.5)"; ctx.stroke();
        oval(ctx, 3.5 + Math.sin(t * 3) * 0.6, -17, 4.8, 4.6); ctx.fillStyle = "#f7f4ef"; ctx.fill(); ink();
        spot(ctx, 2, -18.6, 1.6, 1.2, "#fff");
        break;
      }
      case 4: { // bob
        oval(ctx, 1, 4.5, 22, 5, 0.04); ctx.fillStyle = "#34a87c"; ctx.fill(); ink();
        ctx.beginPath(); ctx.moveTo(-12.5, 4); ctx.quadraticCurveTo(-12, -11, 0.5, -11); ctx.quadraticCurveTo(13, -11, 13.5, 4); ctx.quadraticCurveTo(0.5, 6, -12.5, 4); ctx.closePath();
        ctx.fillStyle = grad(-11, 4, "#7fe6be", "#50d2a0", "#34a87c"); ctx.fill(); ink();
        ctx.beginPath(); ctx.moveTo(-12.4, 0); ctx.quadraticCurveTo(0.5, 2.2, 13.3, 0); ctx.lineWidth = 2.4; ctx.strokeStyle = "#2a8a64"; ctx.stroke();
        break;
      }
      case 5: { // couronne néon
        ctx.save(); ctx.rotate(-0.06);
        ctx.beginPath(); ctx.moveTo(-12, 7); ctx.lineTo(-13.6, -6); ctx.lineTo(-6, 0.4); ctx.lineTo(0, -9.4); ctx.lineTo(6, 0.4); ctx.lineTo(13.6, -6); ctx.lineTo(12, 7); ctx.quadraticCurveTo(0, 9, -12, 7); ctx.closePath();
        const g = ctx.createLinearGradient(0, -10, 0, 8); g.addColorStop(0, "#fff3a6"); g.addColorStop(1, "#ffb81f");
        ctx.fillStyle = g; ctx.shadowColor = "rgba(255,196,40,.8)"; ctx.shadowBlur = 6 + Math.sin(t * 3) * 3; ctx.fill(); ctx.shadowBlur = 0; ink();
        for (const [x, c] of [[-6.8, "#ff3d7f"], [0, "#58a6ff"], [6.8, "#ff3d7f"]]) spot(ctx, x, 3.6, 2, 2, c);
        for (const [x, y] of [[-13.6, -6], [0, -9.4], [13.6, -6]]) { oval(ctx, x, y - 1, 1.8, 1.8); ctx.fillStyle = "#fff3a6"; ctx.fill(); ink(1.2); }
        ctx.restore();
        break;
      }
      case 6: { // antenne de bobot
        const sway = Math.sin(t * 3.2) * 3.2 + 2.4;
        ctx.beginPath(); ctx.moveTo(2, 3); ctx.quadraticCurveTo(2 + sway * 0.5, -10, 2 + sway, -20); ink(2.4);
        oval(ctx, 2, 3, 4.5, 2.2); ctx.fillStyle = "#5c6474"; ctx.fill(); ink(1.6);
        const on = Math.sin(t * 4) > 0;
        oval(ctx, 2 + sway, -21.6, 4, 4); ctx.fillStyle = on ? "#ff3d3d" : "#7a1d1d";
        if (on) { ctx.shadowColor = "#ff3d3d"; ctx.shadowBlur = 8; }
        ctx.fill(); ctx.shadowBlur = 0; ink(1.8);
        break;
      }
      case 7: // cornes de diablotin
        for (const side of [-1, 1]) {
          const x = 2 + side * 6.4;
          ctx.beginPath(); ctx.moveTo(x - side * 1.6, 6); ctx.quadraticCurveTo(x + side * 5, -4.8, x + side * 8, -10.6); ctx.quadraticCurveTo(x + side * 8.4, -1, x + side * 5.6, 7); ctx.closePath();
          ctx.fillStyle = grad(-10, 6, "#ff7b7f", "#e5484d", "#b02a30"); ctx.fill(); ink();
        }
        break;
      case 8: { // nœud
        ctx.save(); ctx.translate(9, 0); ctx.rotate(0.35);
        for (const side of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(side * 4, -8, side * 12.5, -7, side * 11.5, 0); ctx.bezierCurveTo(side * 12.5, 7, side * 4, 8, 0, 0); ctx.closePath();
          ctx.fillStyle = grad(-7, 7, "#ff8fb0", "#ff5c8a", "#d63a6a"); ctx.fill(); ink();
          ctx.beginPath(); ctx.moveTo(side * 3, -1.5); ctx.quadraticCurveTo(side * 7, -1, side * 9, -3.5); ctx.lineWidth = 1.2; ctx.strokeStyle = "#c2305e"; ctx.stroke();
        }
        ctx.beginPath(); ctx.roundRect(-3, -3.8, 6, 7.6, 2.6); ctx.fillStyle = "#e23d70"; ctx.fill(); ink();
        ctx.restore();
        break;
      }
      case 9: { // fleur
        ctx.save(); ctx.translate(10, 1); ctx.rotate(Math.sin(t * 1.5) * 0.08);
        oval(ctx, -6, 5.5, 5, 2.2, 0.6); ctx.fillStyle = "#50d2a0"; ctx.fill(); ink(1.6);
        for (let k = 0; k < 5; k++) {
          const a = k * TAU / 5 - Math.PI / 2;
          oval(ctx, Math.cos(a) * 4.8, Math.sin(a) * 4.8, 4.4, 3.3, a); ctx.fillStyle = k % 2 ? "#ffc2da" : "#ffd6e6"; ctx.fill(); ink(1.6);
        }
        oval(ctx, 0, 0, 3.1, 3.1); ctx.fillStyle = "#ffd32e"; ctx.fill(); ink(1.6);
        spot(ctx, -0.9, -0.9, 1, 0.8, "#fff6c2");
        ctx.restore();
        break;
      }
      case 10: { // auréole qui flotte
        const y = -9 + Math.sin(t * 2.2) * 1.4;
        oval(ctx, 1, y, 15, 4.4, -0.05); ctx.lineWidth = 5.6; ctx.strokeStyle = "#a8720e"; ctx.stroke();
        ctx.shadowColor = "rgba(255,214,74,.95)"; ctx.shadowBlur = 8; ctx.lineWidth = 3.4; ctx.strokeStyle = "#ffd84a"; ctx.stroke(); ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.ellipse(1, y - 0.6, 14.6, 4, -0.05, Math.PI * 1.1, Math.PI * 1.75); ctx.lineWidth = 1.2; ctx.strokeStyle = "#fff6c2"; ctx.stroke();
        break;
      }
      case 11: { // haut-de-forme
        ctx.save(); ctx.translate(1, 0); ctx.rotate(-0.07);
        oval(ctx, 0, 5, 21, 4.6); ctx.fillStyle = "#23262f"; ctx.fill(); ink();
        ctx.beginPath(); ctx.moveTo(-12.5, 5.5); ctx.lineTo(-13.5, -22); ctx.quadraticCurveTo(0, -24.5, 13.5, -22); ctx.lineTo(12.5, 5.5); ctx.quadraticCurveTo(0, 8, -12.5, 5.5); ctx.closePath();
        const g = ctx.createLinearGradient(-13, 0, 13, 0); g.addColorStop(0, "#4a4f5e"); g.addColorStop(0.45, "#2b2f3a"); g.addColorStop(1, "#15171d");
        ctx.fillStyle = g; ctx.fill(); ink();
        oval(ctx, 0, -22, 13.5, 2.8); ctx.fillStyle = "#3b3f4c"; ctx.fill(); ink(1.6);
        ctx.beginPath(); ctx.moveTo(-12.7, -1); ctx.quadraticCurveTo(0, 1.6, 12.8, -1); ctx.lineTo(12.6, 4); ctx.quadraticCurveTo(0, 6.6, -12.6, 4); ctx.closePath();
        ctx.fillStyle = "#ff6a3d"; ctx.fill(); ink(1.4);
        ctx.beginPath(); ctx.moveTo(-8.5, -19); ctx.lineTo(-8, -3); ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.stroke();
        ctx.restore();
        break;
      }
    }
    ctx.restore();
  }

  // Colère : la petite veine rouge à côté du front.
  function vein(ctx, t, x, y) {
    const k = 0.62 * (0.9 + 0.15 * Math.abs(Math.sin(t * 8)));
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.strokeStyle = "#ff3b3b"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(1.6, -5); ctx.quadraticCurveTo(1.6, -1.6, 5, -1.6); ctx.stroke(); }
    ctx.restore();
  }
  // Le verre du jeu, tenu en (x, y) : il reste droit (penché vers la bouche pendant la gorgée).
  function cup(ctx, s, x, y, tilt, k = 0.85) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(k, k);
    window.WorldArt.drawDrink(ctx, s.drink.i, s.mug ? 5 : 1.5, 3, s.level, 0, -1);
    ctx.restore();
  }
  function shoe(ctx, x, y, ang, base, sole, k = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k);
    ctx.beginPath(); ctx.moveTo(-2.7, 1.7); ctx.lineTo(-2.9, -1.4); ctx.quadraticCurveTo(-2.6, -3.3, 0, -3.1); ctx.quadraticCurveTo(3, -2.9, 5.3, -0.9); ctx.quadraticCurveTo(7.1, 0.1, 6.7, 1.7); ctx.closePath();
    ctx.fillStyle = gloss(ctx, base, 1.5, -1.5, 6); ctx.fill(); edge(ctx, base, 1);
    ctx.fillStyle = sole; ctx.fillRect(-2.8, 0.4, 9.4, 1.2);
    ctx.beginPath(); ctx.moveTo(0.5, -2.6); ctx.lineTo(2.6, -1.4); ctx.moveTo(1.4, -2.9); ctx.lineTo(3.4, -1.8);
    ctx.lineWidth = 0.5; ctx.strokeStyle = tint(base, -0.4); ctx.stroke();
    ctx.restore();
  }
  // Coucou de la main (smiley Sourire), sauf quand la main est déjà prise.
  const waving = (s) => s.em === 0 && !s.drink && ["idle", "walk", "sit", "talk"].includes(s.pose);
  // En grimpant : une main après l'autre sur les barreaux devant soi (1 : la main qui monte, -1 : celle qui tire).
  const reach = (s) => { const r = Math.sin(s.climb); return [r, -r]; };

  // ---------------------------------------------------------------- 1. le Bonhomme
  function hoodie(ctx, col, breathe) {
    const path = () => { ctx.beginPath(); ctx.moveTo(-6.5, -19.5); ctx.quadraticCurveTo(-10.2, -11, -8.7, 1.6); ctx.quadraticCurveTo(0, 3.2, 8.7, 1.6); ctx.quadraticCurveTo(10.9 + breathe * 0.25, -10, 6.8, -19.5); ctx.quadraticCurveTo(0, -22.6, -6.5, -19.5); ctx.closePath(); };
    path();
    const g = ctx.createLinearGradient(-9, -20, 9, 2);
    g.addColorStop(0, tint(col, 0.25)); g.addColorStop(0.5, col); g.addColorStop(1, tint(col, -0.3));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = tint(col, -0.22); ctx.fillRect(-11, -1.4, 22, 5);
    spot(ctx, 7.5, -10, 4, 9, alpha(tint(col, -0.5), 0.2));
    ctx.restore();
    path(); edge(ctx, col, 1.3);
    ctx.beginPath(); ctx.moveTo(-0.5, -8); ctx.lineTo(7, -8); ctx.quadraticCurveTo(8.8, -4, 8, -1.6); ctx.lineTo(-1.2, -1.6); ctx.quadraticCurveTo(-1.6, -5, -0.5, -8); ctx.closePath();
    ctx.fillStyle = tint(col, -0.1); ctx.fill(); edge(ctx, col, 0.8);
    ball(ctx, tint(col, -0.12), -3.6, -20, 6, 3.3, -0.15, 1.1);
    ctx.beginPath(); ctx.moveTo(3.4, -19.6); ctx.quadraticCurveTo(3.9, -16.5, 3.6, -13.8); ctx.moveTo(5.2, -19.3); ctx.quadraticCurveTo(5.9, -16.5, 5.9, -14.4);
    ctx.lineWidth = 0.7; ctx.strokeStyle = "#f4eee6"; ctx.stroke();
    spot(ctx, 3.6, -13.6, 0.6, 0.9, "#f4eee6"); spot(ctx, 5.9, -14.2, 0.6, 0.9, "#f4eee6");
  }
  function mouthHuman(ctx, x, y, s) {
    ctx.lineCap = "round"; ctx.strokeStyle = "#5a2a2a"; ctx.lineWidth = 0.9;
    if (s.open > 0.15) {
      oval(ctx, x, y + 0.4, 1.9, 0.6 + 1.4 * s.open); ctx.fillStyle = "#5a1a24"; ctx.fill(); ctx.stroke();
      spot(ctx, x, y + 0.9 + s.open * 0.6, 1.1, 0.5, "#e8737f");
      return;
    }
    ctx.beginPath();
    if (s.sleep || s.sip > 0.3) ctx.arc(x, y + 0.4, 0.8, 0, TAU);
    else ctx.arc(x, y - 1.3, 2.1, 0.3 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }
  function boyHead(ctx, s, skin, hair, swing, brow, look) {
    ball(ctx, skin, 2, -32, 10.6, 11.3);
    ctx.beginPath();
    ctx.moveTo(-8.4, -28.5);
    ctx.quadraticCurveTo(-11.2, -41, -1, -44.4);
    ctx.quadraticCurveTo(9, -46, 12.7, -36.8);
    ctx.lineTo(10.7, -37.4); ctx.lineTo(9.7, -35); ctx.lineTo(7.7, -37.2); ctx.lineTo(6, -34.8); ctx.lineTo(4.2, -37.4); ctx.lineTo(2.4, -36.2);
    ctx.quadraticCurveTo(-1.6, -35.8, -3.4, -32.2);
    ctx.lineTo(-6.2, -27.8);
    ctx.closePath();
    ctx.fillStyle = gloss(ctx, hair, 1, -40, 12); ctx.fill(); edge(ctx, hair, 1.2);
    if (!HAT_COVER.has(s.look.h)) {
      ctx.save(); ctx.translate(1, -43.6); ctx.rotate(swing);
      ctx.beginPath(); ctx.moveTo(-3.2, 1.2); ctx.quadraticCurveTo(-1.2, -5.5, 4.4, -7.4); ctx.quadraticCurveTo(1.8, -3.8, 2.8, 1.2); ctx.closePath();
      ctx.fillStyle = gloss(ctx, hair, 0, -3, 5); ctx.fill(); edge(ctx, hair, 1.1);
      ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(-5, -40); ctx.quadraticCurveTo(-1, -43.5, 5, -43); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,220,190,.28)"; ctx.stroke();
    ball(ctx, skin, -4.2, -31, 2.3, 3.1, 0, 1);
    ctx.beginPath(); ctx.arc(-4, -31, 1.1, -1.2, 1.4); ctx.lineWidth = 0.6; ctx.strokeStyle = tint(skin, -0.4); ctx.stroke();
    const F = face(ctx, s, [[5, -32.4, 1.9, 2.5], [9.6, -32.4, 2.25, 2.8]], {
      iris: "#7a4a2a", lid: s.lid, skin, look, closed: s.sleep, cheeks: [[10.2, -28.2, 2.2, 1.2]], blush: 0.3, mouth: [8.6, -25.4, 2.1], ink: "#5a2a2a", browColor: tint(hair, -0.2),
    });
    if (!F?.brows) {
      ctx.beginPath(); ctx.moveTo(3.4, -36.1 - brow); ctx.quadraticCurveTo(5, -37 - brow, 6.5, -36.4 - brow); ctx.moveTo(8, -36.5 - brow); ctx.quadraticCurveTo(9.8, -37.4 - brow, 11.6, -36.6 - brow);
      ctx.lineWidth = 1; ctx.strokeStyle = tint(hair, -0.2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(11.4, -31); ctx.quadraticCurveTo(13.8, -29.2, 11.7, -28.2); ctx.lineWidth = 0.9; ctx.strokeStyle = tint(skin, -0.35); ctx.stroke();
    if (!F) mouthHuman(ctx, 8.6, -25.6, s);
    hat(ctx, s.look.h, { x: 1.5, y: -45, w: 23, ear: [-4.2, -31], mouth: [8.6, -25.6] }, s.t);
  }
  const bonhomme = {
    name: "Le Bonhomme", short: "Bonhomme", size: 1.2,
    top: (s) => (s.pose === "sit" ? 64 : 68),
    draw(ctx, s, col) {
      const skin = "#f1c19c", jeans = "#3a4870", hair = "#4b2c1b", t = s.t, sp = s.speed;
      let L = [{ a: -0.05, k: 0.06, f: 0 }, { a: 0.07, k: 0.06, f: 0 }];
      let A = [{ a: -0.12, e: 0.25 }, { a: 0.1, e: 0.3 }];
      let lean = 0, head = Math.sin(t * 0.8) * 0.03, brow = 0, hipY = null, swing = Math.sin(t * 1.3) * 0.05, look = s.gaze;
      const breathe = Math.sin(t * 2.2);
      if (s.pose === "walk") {
        const th = s.dist / 30 * TAU;
        [Math.PI, 0].forEach((ph, i) => {
          const q = th + ph;
          L[i] = { a: 0.5 * Math.sin(q) * sp + L[i].a * (1 - sp), k: 0.06 + 0.95 * pos(Math.cos(q)) * sp, f: 0.4 * pos(Math.cos(q)) * sp };
          A[i] = { a: -0.5 * Math.sin(q) * sp + A[i].a, e: 0.3 + 0.4 * pos(-Math.sin(q)) * sp };
        });
        lean = 0.07 * sp; swing = -0.3 * sp + Math.sin(th * 2) * 0.1 * sp; head = -0.03 * sp;
      }
      if (s.jump) {
        const j = s.jump;
        if (j.stage !== "air") {
          const k = j.k;
          L = [{ a: 0.55 * k - 0.05, k: 1.2 * k + 0.06, f: 0 }, { a: 0.6 * k + 0.05, k: 1.25 * k + 0.06, f: 0 }];
          A = [{ a: -0.8 * k - 0.1, e: 0.3 }, { a: -0.6 * k, e: 0.4 }];
          lean = 0.22 * k; swing = 0.2 * k;
        } else {
          // Les bras au ciel en montant, écartés pour l'équilibre en redescendant.
          const up = pos(-j.v), down = pos(j.v), tuck = 1 - Math.abs(j.v), r = clamp(0.5 - j.v * 0.8, 0, 1);
          L = [{ a: -0.15 + 0.9 * tuck + 0.1 * down, k: 0.15 + 1.3 * tuck, f: 0.5 * up }, { a: 0.05 + 1.05 * tuck + 0.25 * down, k: 0.1 + 1.45 * tuck, f: 0.4 * up }];
          A = [{ a: -2.7 * r - 1.0 * (1 - r), e: 0.1 * r + 0.35 * (1 - r) }, { a: 1.8 * r + 0.95 * (1 - r), e: 0.3 }];
          lean = -0.04 + 0.12 * tuck; hipY = -20.6; swing = -0.45 * up + 0.35 * down;
          look = [0.3, 0.5 * down - 0.4 * up];
        }
      }
      if (s.pose === "dance") {
        // Disco : il pointe le ciel d'un bras, puis de l'autre, la main sur la hanche.
        const b = s.beat, dip = Math.abs(Math.sin(b / 2)), side = Math.sin(b / 2), k = 0.5 + 0.5 * clamp(side * 2.5, -1, 1);
        L = [{ a: -0.12 - 0.12 * side, k: 0.2 + 0.5 * dip, f: 0 }, { a: 0.14 - 0.12 * side, k: 0.2 + 0.5 * dip, f: 0 }];
        A = [{ a: 0.3 * k - 2.4 * (1 - k), e: 0.4 * k - 0.1 * (1 - k) }, { a: 2.1 * k - 0.25 * (1 - k), e: 0.1 * k + 1.6 * (1 - k) }];
        head = Math.sin(b) * 0.06 - 0.06 * k; lean = side * 0.05; swing = Math.sin(b) * 0.25; look = [0.5, -0.5 * k];
      }
      if (s.pose === "climb") {
        const r = reach(s);
        A = r.map((v) => ({ a: 1.95 + 0.3 * v, e: -0.15 + 0.35 * pos(-v) }));
        L = r.map((v) => ({ a: 0.05 + 0.75 * pos(-v), k: 0.1 + 1.3 * pos(-v), f: 0 }));
        head = -0.12; look = [0.3, -0.6];
      }
      if (s.pose === "sit") {
        hipY = -SEAT - 1.4;
        L = [{ a: 1.45 + Math.sin(t * 2) * 0.05, k: 1.45, f: -0.1 }, { a: 1.5 + Math.sin(t * 2 + 2) * 0.06, k: 1.5, f: -0.1 }];
        A = [{ a: 0.7, e: 0.4 }, { a: 0.8, e: 0.45 }];
        lean = -0.04 + breathe * 0.01;
        if (s.sleep) head = 0.3;
      }
      if (s.pose === "talk") { A[1] = { a: 0.5 + Math.sin(t * 3.4) * 0.3, e: 1.25 + Math.sin(t * 4.6) * 0.35 }; brow = 1; head = Math.sin(t * 2.6) * 0.05; }
      if (s.pose === "sleep") { head = 0.38 + breathe * 0.03; lean = 0.04; A = [{ a: -0.02, e: 0.08 }, { a: 0.04, e: 0.1 }]; L = [{ a: -0.03, k: 0.14, f: 0 }, { a: 0.05, k: 0.14, f: 0 }]; }
      if (s.drink) {
        A[1] = { a: mix(0.35 + s.sip * 0.95, 2.0, s.cheer), e: mix(1.9 + s.sip * 0.5, 0.05, s.cheer) };
        head = -0.16 * s.sip; look = [0.3, -0.3 * s.sip];
      }
      if (waving(s)) A[1] = { a: 1.55, e: 0.75 + 0.22 * Math.sin(t * 12) };

      const legs = L.map((l, i) => chain(i ? 1.8 : -1.8, 0, l.a, 9.5, l.a - l.k, 9.5));
      if (hipY === null) hipY = -Math.max(legs[0][2][1], legs[1][2][1]) - 1.7;
      ctx.save(); ctx.translate(0, hipY);
      ctx.save(); ctx.rotate(lean);
      const far = chain(-1, -18.5, A[0].a, 8.5, A[0].a + A[0].e, 8);
      tube(ctx, far, 4.4, tint(col, -0.25));
      ball(ctx, tint(skin, -0.15), far[2][0], far[2][1], 2.4, 2.4);
      ctx.restore();
      legs.forEach((leg, i) => {
        tube(ctx, leg, 5.2, i ? jeans : tint(jeans, -0.25));
        shoe(ctx, leg[2][0], leg[2][1], L[i].f, i ? "#f7f3ec" : "#d9d3c8", col);
      });
      ctx.save(); ctx.rotate(lean);
      hoodie(ctx, col, breathe);
      tube(ctx, [[1.2, -19.5], [1.6, -23]], 4.2, skin);
      ctx.save(); ctx.translate(1.5, -22.5); ctx.rotate(head); ctx.translate(-1.5, 22.5);
      boyHead(ctx, s, skin, hair, swing, brow, look);
      ctx.restore();
      const near = chain(1.2, -18.5, A[1].a, 8.5, A[1].a + A[1].e, 8);
      tube(ctx, near, 4.6, col);
      if (s.drink) cup(ctx, s, near[2][0] + 0.6, near[2][1] + 1.4, -s.sip * 0.9 - lean);
      ball(ctx, skin, near[2][0], near[2][1], 2.5, 2.5);
      ctx.restore();
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 2. le Haricot
  function beanPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(1, -56);
    ctx.bezierCurveTo(11, -56, 15, -46, 13.5, -34);
    ctx.bezierCurveTo(12.5, -22, 15, -9, 1, -9);
    ctx.bezierCurveTo(-12, -9, -13, -20, -12.5, -32);
    ctx.bezierCurveTo(-12, -47, -8, -56, 1, -56);
    ctx.closePath();
  }
  function glove(ctx, x, y, base) {
    ball(ctx, base, x, y, 3, 2.8, 0, 1.1);
    ctx.beginPath(); ctx.moveTo(x - 1.4, y - 1.2); ctx.lineTo(x - 0.8, y + 1.1); ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.stroke();
  }
  const endAngle = (pts) => { const a = pts[pts.length - 2], b = pts[pts.length - 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const haricot = {
    name: "Le Haricot", short: "Haricot", gait: 0.85, size: 1.22,
    top: (s) => (s.pose === "sit" ? 61 : 58),
    float(s) {
      if (s.pose === "walk") return Math.abs(Math.sin(s.dist / 24 * TAU)) * 3.5 * s.speed;
      if (s.pose === "dance") return Math.abs(Math.sin(s.beat / 2)) * 3;
      return 0;
    },
    draw(ctx, s, col) {
      const t = s.t, sp = s.speed, limb = tint(col, -0.08), back = tint(col, -0.32);
      let L = [[-0.08, 0, 0], [0.1, 0, 0]], A = [[-0.3, -0.5, 0.06], [0.35, 0.5, 0.06]];
      let rot = Math.sin(t * 1.8) * 0.03, skew = 0, sx = 1, sy = 1 + Math.sin(t * 2.4) * 0.015, wave = t * 3, base = 0, look = s.gaze, snot = 0;
      if (s.pose === "walk") {
        const th = s.dist / 24 * TAU, c = Math.cos(th), sn = Math.sin(th);
        L = [[-0.6 * sn * sp, -0.9 * c * sp, 0], [0.6 * sn * sp, 0.9 * c * sp, 0]];
        A = [[0.9 * sn * sp - 0.3, -1.4 * c * sp, 0.15], [-0.9 * sn * sp + 0.35, 1.4 * c * sp, 0.15]];
        rot = 0.14 * sn * sp; sy = 1 - 0.07 * Math.abs(c) * sp; sx = 1 + 0.05 * Math.abs(c) * sp; wave = t * 9;
        look = [look[0] + 0.2 * sn, look[1] + 0.3 * Math.abs(c)];
      }
      if (s.jump) {
        const j = s.jump;
        if (j.stage === "land") {
          const w = Math.sin(j.q * Math.PI * 3) * (1 - j.q);
          sy = 1 - 0.3 * j.k + 0.08 * w; sx = 1 + 0.24 * j.k - 0.06 * w; L = [[-0.35, 1.3 * j.k, 0], [0.35, -1.3 * j.k, 0]];
        } else {
          const up = pos(-j.v), down = pos(j.v);
          sy = 1 + 0.22 * up - 0.04 * down; sx = 1 - 0.13 * up + 0.03 * down;
          L = [[-0.15 - 0.3 * down, 0.4, 0.5], [0.15 + 0.3 * down, -0.4, 0.5]];
          A = [[-2.5 - 0.2 * up, 0.5, 0.5], [-2.15 - 0.2 * up, -0.35, 0.4]]; wave = t * 22;
          look = [0.3, 0.6 * down - 0.6 * up];
        }
      }
      if (s.pose === "dance") {
        const b = s.beat;
        A = [[-2.3 + 0.3 * Math.sin(b + Math.PI), 0.5, 0.45], [-2.2 + 0.25 * Math.sin(b), -0.3, 0.4]]; wave = t * 7;
        skew = Math.sin(b) * 0.2; rot = Math.sin(b / 2) * 0.08;
        L = [[-0.25 + 0.15 * Math.sin(b), 0.5 * Math.sin(b), 0], [0.25 + 0.15 * Math.sin(b), 0.5 * Math.sin(b), 0]];
      }
      if (s.pose === "climb") {
        const r = reach(s);
        A = r.map((v) => [2.0 + 0.3 * v, -0.2, 0.1]);
        L = r.map((v) => [0.8 * pos(-v), -1.4 * pos(-v), 0]);
        look = [0.3, -0.6]; wave = t * 4;
      }
      if (s.pose === "sit") {
        base = -(SEAT - 11.5);
        L = [[1.35 + 0.45 * Math.sin(t * 5), -1.3, 0], [1.35 + 0.45 * Math.sin(t * 5 + Math.PI), -1.3, 0]];
        A = [[-0.45, 0.2, 0.05], [0.45, -0.2, 0.05]];
      }
      if (s.pose === "talk") { A[1] = [0.9 + Math.sin(t * 4) * 0.35, 1.2, 0.25]; wave = t * 6; }
      if (s.pose === "sleep") { rot = -0.2 + Math.sin(t * 1.3) * 0.02; A = [[-0.1, 0.1, 0.04], [0.15, 0.1, 0.04]]; snot = 0.5 + 0.5 * Math.sin(t * 1.6); }
      if (s.drink) { A[1] = [mix(1.0 + s.sip * 0.4, 2.0, s.cheer), mix(1.4 + s.sip * 0.5, 0.1, s.cheer), 0]; rot = -0.1 * s.sip; }
      if (s.em >= 0) snot = 0;
      const hello = waving(s);
      if (hello) A[1] = [1.5, 0.8 + 0.35 * Math.sin(t * 12), 0.05];

      const bodyT = () => { ctx.translate(0, -10); ctx.rotate(rot); ctx.transform(1, 0, -skew, 1, 0, 0); ctx.scale(sx, sy); ctx.translate(0, 10); };
      const arms = A.map(([a, c, w], i) => curve(i ? (hello ? 5 : 1) : -2.5, -31, a, 15, c, w, wave + i * 1.7));
      ctx.save(); ctx.translate(0, base);
      ctx.save(); bodyT(); tube(ctx, arms[0], 3.2, back, true); glove(ctx, ...arms[0][arms[0].length - 1], "#d8d3e2"); ctx.restore();
      L.forEach(([a, c, w], i) => {
        const leg = curve(i ? 3.5 : -3.5, -11.5, a, 11, c, w, wave * 1.3 + i * 2);
        tube(ctx, leg, 3.4, i ? limb : back, true);
        const e = leg[leg.length - 1];
        shoe(ctx, e[0], e[1], clamp(endAngle(leg) * 0.6, -0.6, 0.8), i ? "#ffffff" : "#d9d4ca", col, 0.9);
      });
      ctx.save(); bodyT();
      beanPath(ctx);
      const g = ctx.createRadialGradient(-5, -44, 1, 0, -32, 28);
      g.addColorStop(0, tint(col, 0.5)); g.addColorStop(0.45, col); g.addColorStop(1, tint(col, -0.4));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); spot(ctx, 4, -9, 10, 3.5, "rgba(255,255,255,.14)"); ctx.restore();
      beanPath(ctx); edge(ctx, col, 1.4);
      spot(ctx, -6.4, -41, 2.2, 7, "rgba(255,255,255,.5)", 0.22);
      spot(ctx, -4.6, -50.5, 1.3, 1.3, "rgba(255,255,255,.85)");
      const F = face(ctx, s, [[3.4, -46, 3.6, 3.9], [9.8, -46, 4.2, 4.5]], {
        iris: "#1d1424", size: 0.42, pupil: 0.9, lid: s.lid, skin: col, look, closed: s.sleep,
        cheeks: [[0.6, -40.6, 2.2, 1.2], [13.2, -40.8, 1.8, 1.1]], blush: 0.35, mouth: [8.2, -38.2, 3.4],
      });
      ctx.lineCap = "round"; ctx.lineWidth = 1; ctx.strokeStyle = "#3a1626";
      if (!F) {
        if (s.open > 0.15) {
          ctx.beginPath(); ctx.moveTo(4, -38.6); ctx.lineTo(12.4, -38.8); ctx.quadraticCurveTo(8.2, -38.6 + 7 * s.open, 4, -38.6); ctx.closePath();
          ctx.fillStyle = "#4a1020"; ctx.fill(); ctx.stroke();
          spot(ctx, 8.2, -37.6 + 2.6 * s.open, 2.2, 1, "#ff7b8f");
        } else if (s.sleep) { oval(ctx, 8.2, -37.8, 1.2, 1); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(4, -38.6); ctx.quadraticCurveTo(8.2, -35.4, 12.4, -38.8); ctx.stroke(); }
      }
      if (snot) { oval(ctx, 12.4, -37.4, 0.8 + 2.8 * snot, 0.8 + 2.6 * snot); ctx.fillStyle = "rgba(200,240,255,.45)"; ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.stroke(); }
      hat(ctx, s.look.h, { x: 1.5, y: -55.5, w: 24, ear: [-8.5, -43], mouth: [8.2, -38.4] }, t);
      tube(ctx, arms[1], 3.4, limb, true);
      const hand = arms[1][arms[1].length - 1];
      if (s.drink) cup(ctx, s, hand[0] + 0.6, hand[1] + 1.4, -s.sip * 0.9 - rot);
      glove(ctx, hand[0], hand[1], "#ffffff");
      ctx.restore();
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 3. le Kafantôme
  function ghostPath(ctx, t, trail, speedW) {
    const n = 5, left = -15 - trail * 7, right = 15 - trail * 2;
    const hem = (i) => -3.5 + Math.sin(t * speedW - i * 1.3) * 1.6;
    ctx.beginPath();
    ctx.moveTo(right, hem(n));
    ctx.bezierCurveTo(16, -16, 15.4, -27, 15, -34);
    ctx.arc(0, -34, 15, 0, Math.PI, true);
    ctx.bezierCurveTo(-15.5, -25, -16 - trail * 4, -14, left, hem(0));
    for (let i = 0; i < n; i++) {
      const xa = left + (right - left) * i / n, xb = left + (right - left) * (i + 1) / n;
      ctx.quadraticCurveTo((xa + xb) / 2, Math.max(hem(i), hem(i + 1)) + 5, xb, hem(i + 1));
    }
    ctx.closePath();
  }
  const fantome = {
    name: "Le Kafantôme", short: "Kafantôme", size: 1.16,
    float(s) {
      if (s.pose === "sit") return 0;
      let h = 7 + Math.sin(s.t * 2.6) * 2;
      if (s.pose === "sleep") h = 3 + Math.sin(s.t * 1.2);
      if (s.pose === "dance") h += Math.abs(Math.sin(s.beat / 2)) * 4;
      return h;
    },
    top: (s) => (s.pose === "sit" ? 51 + SEAT : 51),
    draw(ctx, s, col) {
      const t = s.t, sp = s.speed;
      let tilt = 0, spin = 0, turn = 1, fade = 0.94, trail = 0, arms = [-0.55, 0.5], speedW = 4;
      if (s.pose === "walk") { tilt = 0.2 * sp; trail = sp; arms = [-1.25 + Math.sin(t * 6) * 0.1, -0.9 + Math.sin(t * 6 + 1) * 0.1]; speedW = 9; }
      if (s.jump) {
        // Un vrai saut : une pirouette complète (pas en tombant d'une plateforme).
        if (s.jump.stage === "air") { spin = s.jump.real ? TAU * ease(s.jump.q) : 0; arms = [-2.2, 2.2]; }
        else arms = [-0.4 - s.jump.k * 0.6, 0.4 + s.jump.k * 0.6];
      }
      if (s.pose === "dance") { turn = Math.cos(t * Math.PI * 1.1); arms = [-2.4 + Math.sin(s.beat) * 0.4, 2.3 + Math.sin(s.beat + 1) * 0.4]; tilt = Math.sin(s.beat / 2) * 0.12; }
      if (s.pose === "climb") { const r = reach(s); arms = [-2.7 + 0.3 * r[0], 2.7 + 0.3 * r[1]]; }
      if (s.pose === "talk") arms[1] = 0.9 + Math.sin(t * 4) * 0.5;
      if (s.pose === "sleep") { fade = 0.5 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3)); tilt = 0.14; arms = [-0.2, 0.2]; speedW = 2; }
      if (s.drink) arms[1] = mix(1.3 + s.sip * 0.7, 2.5, s.cheer);
      if (waving(s)) arms[1] = 2.0 + 0.5 * Math.sin(t * 12);
      const pale = tint(col, 0.78), mid = tint(col, 0.42);
      ctx.save();
      if (s.pose === "sit") ctx.translate(0, -SEAT);
      for (let k = 0; k < 4 && trail > 0; k++) {
        const u = (t * 1.6 + k / 4) % 1;
        spot(ctx, -16 - u * 18, -10 - u * 4 + Math.sin(t * 4 + k) * 2, 3.2 * (1 - u) + 0.2, 2.4 * (1 - u) + 0.2, alpha(pale, 0.45 * (1 - u) * trail));
      }
      ctx.globalAlpha *= fade;
      ctx.translate(0, -26); ctx.rotate(tilt + spin); ctx.scale(Math.sign(turn || 1) * Math.max(0.12, Math.abs(turn)), 1); ctx.translate(0, 26);
      tube(ctx, [[-12, -25], toward(-12, -25, arms[0], 6.5)], 5.5, tint(col, 0.5));
      ghostPath(ctx, t, trail, speedW);
      const g = ctx.createLinearGradient(-10, -50, 8, 0);
      g.addColorStop(0, pale); g.addColorStop(0.6, tint(col, 0.62)); g.addColorStop(1, mid);
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip();
      const glow = ctx.createRadialGradient(-4, -38, 1, -2, -32, 16);
      glow.addColorStop(0, "rgba(255,255,255,.75)"); glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow; ctx.fillRect(-22, -52, 44, 56);
      const sh = ctx.createLinearGradient(4, 0, 16, 0);
      sh.addColorStop(0, alpha(tint(col, -0.3), 0)); sh.addColorStop(1, alpha(tint(col, -0.3), 0.28));
      ctx.fillStyle = sh; ctx.fillRect(0, -52, 22, 58);
      ctx.restore();
      ghostPath(ctx, t, trail, speedW); ctx.lineWidth = 1.2; ctx.strokeStyle = alpha(tint(col, -0.35), 0.9); ctx.stroke();
      const F = face(ctx, s, [[3.4, -35, 2.1, 3.1], [9.8, -35, 2.5, 3.6]], {
        kind: "ghost", lid: s.lid, skin: tint(col, 0.66), look: [s.gaze[0] * 0.6, s.gaze[1]], closed: s.sleep,
        cheeks: [[1.2, -30.2, 2, 1.1], [12.8, -30.2, 2.2, 1.2]], blush: 0.35, mouth: [7.6, -27.6, 1.9], ink: "#2b1630",
      });
      if (!F) {
        if (s.open > 0.1 || s.sleep) { oval(ctx, 7.6, -27, 1.4 + s.open * 0.6, 1.5 + s.open * 1.8); ctx.fillStyle = "#2b1630"; ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(7.6, -28.2, 1.8, 0.25 * Math.PI, 0.75 * Math.PI); ctx.lineWidth = 0.9; ctx.strokeStyle = "#2b1630"; ctx.stroke(); }
      }
      hat(ctx, s.look.h, { x: 0.5, y: -49, w: 27, ear: [-10.5, -37], mouth: [7.6, -28] }, t);
      const hand = toward(12.5, -23, arms[1], 6.5);
      if (s.drink) cup(ctx, s, hand[0] + 0.6, hand[1] + 1, -s.sip * 0.9 - tilt - spin);
      tube(ctx, [[12.5, -23], hand], 5.5, pale);
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 4. le Minou
  function catHead(ctx, s, col, light, dark, ears, look, open) {
    const ear = (x, y, tilt, fill) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
      ctx.beginPath(); ctx.moveTo(-4.4, 2.5); ctx.quadraticCurveTo(-2.4, -4, -0.6, -8.4); ctx.quadraticCurveTo(2.2, -3.6, 4.6, 2.2); ctx.closePath();
      ctx.fillStyle = gloss(ctx, fill, 0, -3, 7); ctx.fill(); edge(ctx, col, 1.1);
      ctx.beginPath(); ctx.moveTo(-2.3, 1.5); ctx.quadraticCurveTo(-1.4, -2.6, -0.6, -5.4); ctx.quadraticCurveTo(1, -2.2, 2.4, 1.4); ctx.closePath(); ctx.fillStyle = "#f7a3b8"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.8, 1); ctx.lineTo(-1.2, -2.5); ctx.moveTo(0.3, 1); ctx.lineTo(0.4, -2.8); ctx.lineWidth = 0.4; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.stroke();
      ctx.restore();
    };
    ear(-4, -33.5, -0.35 - ears, tint(col, -0.15));
    ear(6.5, -34.5, 0.25 + ears * 0.8, col);
    const tuft = (x, d) => { ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x + d * 3.4, -20.6); ctx.lineTo(x + d * 0.8, -20.8); ctx.lineTo(x + d * 2.6, -18.4); ctx.lineTo(x - d * 1.6, -19.2); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); edge(ctx, col, 1); };
    tuft(10.4, 1); tuft(-6.4, -1);
    ball(ctx, col, 2, -26, 10.6, 9.6, 0, 1.3);
    ctx.beginPath();
    ctx.moveTo(1.2, -35.3); ctx.lineTo(1.6, -32.6); ctx.moveTo(3.6, -35.6); ctx.lineTo(3.8, -32.4); ctx.moveTo(6, -35.2); ctx.lineTo(5.8, -32.8);
    ctx.moveTo(-6.5, -29); ctx.lineTo(-4.4, -28.4); ctx.moveTo(-6.8, -26.4); ctx.lineTo(-4.6, -26.2);
    ctx.lineWidth = 1.1; ctx.strokeStyle = alpha(dark, 0.75); ctx.stroke();
    ball(ctx, light, 10.2, -21.6, 3.9, 2.8, 0, 0.8);
    const F = face(ctx, s, [[3.8, -27.4, 2.3, 2.8], [9.4, -27.4, 2.7, 3.1]], {
      iris: "#bfe03f", kind: "slit", lid: s.lid, skin: col, look, size: 0.82, closed: s.sleep,
      cheeks: [[2, -23.2, 2, 1.1], [14.8, -24.4, 1.3, 0.9]], blush: 0, mouth: [12.4, -20.2, 1.8], ink: "#4a2230",
    });
    ctx.beginPath(); ctx.moveTo(11.6, -23.6); ctx.lineTo(14, -23.6); ctx.lineTo(12.8, -22.2); ctx.closePath(); ctx.fillStyle = "#ef7f9b"; ctx.fill();
    if (!F && open > 0.15) {
      ctx.beginPath(); ctx.moveTo(10.4, -20.8); ctx.quadraticCurveTo(12, -20.8 + 3.6 * open, 13.8, -20.8); ctx.closePath(); ctx.fillStyle = "#5a1a2a"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(11, -20.8); ctx.lineTo(11.4, -19.5); ctx.lineTo(11.8, -20.8); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill();
    } else if (!F) {
      ctx.beginPath(); ctx.moveTo(12.8, -22.2); ctx.lineTo(12.8, -21.2); ctx.moveTo(10.8, -20.6); ctx.quadraticCurveTo(11.8, -19.6, 12.8, -21.2); ctx.quadraticCurveTo(13.8, -19.6, 14.6, -20.8);
      ctx.lineWidth = 0.7; ctx.strokeStyle = "#4a2230"; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(13, -22); ctx.lineTo(20, -23.6); ctx.moveTo(13, -21.2); ctx.lineTo(20.2, -21); ctx.moveTo(12.8, -20.4); ctx.lineTo(19.4, -18.6);
    ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
    hat(ctx, s.look.h, { x: 2, y: -35.4, w: 21, ear: [-5.5, -27.5], mouth: [12.4, -20.6] }, s.t);
  }
  function paw(ctx, x, y, ang, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ball(ctx, fill, 1.3, 0.4, 3.2, 2.1, 0, 1);
    ctx.beginPath(); ctx.moveTo(2.4, -0.6); ctx.lineTo(2.6, 1.4); ctx.moveTo(3.6, -0.3); ctx.lineTo(3.8, 1.3); ctx.lineWidth = 0.4; ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.stroke();
    ctx.restore();
  }
  const minou = {
    name: "Le Minou", short: "Minou", size: 1.32,
    top: (s) => (s.pose === "sit" ? 54 : 51),
    draw(ctx, s, col) {
      const t = s.t, sp = s.speed, light = tint(col, 0.58), dark = tint(col, -0.38);
      let L = [{ a: 0.12, k: 0.45, f: 0.15 }, { a: 0.18, k: 0.45, f: 0.15 }];
      let A = [{ a: -0.15, e: 0.5 }, { a: 0.2, e: 0.6 }];
      let lean = 0.04, head = 0, hipY = null, hipX = 0, tail = { a: -2.5, curl: 0.24, amp: 0.15, sp: 2.4 }, ears = 0, look = s.gaze;
      if (s.pose === "walk") {
        // Pas de loup, à quatre pattes ou presque ; on s'y met en douceur quand on ralentit.
        const th = s.dist / 36 * TAU, w = clamp(sp * 3, 0, 1);
        [Math.PI, 0].forEach((ph, i) => {
          const q = th + ph;
          L[i] = { a: mix(L[i].a, 0.3 + 0.55 * Math.sin(q) * sp, w), k: mix(L[i].k, 0.75 + 0.6 * pos(Math.cos(q)) * sp, w), f: mix(L[i].f, 0.55, w) };
          A[i] = { a: mix(A[i].a, 1.05 + 0.15 * Math.sin(q) * sp, w), e: mix(A[i].e, 1.15, w) };
        });
        lean = 0.3 * sp + 0.04; head = -0.22 * sp; tail = { a: -2.25, curl: 0.3, amp: 0.25, sp: 4 }; look = [mix(look[0], 0.5, w), look[1]];
      }
      if (s.jump) {
        const j = s.jump;
        if (j.stage !== "air") {
          const k = j.k;
          L = [{ a: 0.5 + 0.5 * k, k: 0.6 + 1.0 * k, f: 0.3 }, { a: 0.55 + 0.5 * k, k: 0.6 + 1.05 * k, f: 0.3 }];
          A = [{ a: 0.6, e: 0.6 }, { a: 0.7, e: 0.6 }];
          lean = 0.15 + 0.3 * k; head = -0.25 * k;
        } else {
          const down = pos(j.v);
          L = [{ a: -0.9 + 0.4 * down, k: -0.1, f: 0.6 }, { a: -0.7 + 0.5 * down, k: -0.05, f: 0.6 }];
          A = [{ a: 1.7 - 0.3 * down, e: 0.15 }, { a: 1.85 - 0.3 * down, e: 0.15 }];
          lean = 0.75 - 0.4 * down; head = -0.6 + 0.3 * down; hipY = -13; tail = { a: -1.6, curl: 0.06, amp: 0.1, sp: 8 }; look = [0.6, 0.2 + 0.4 * down];
        }
      }
      if (s.pose === "dance") {
        // Une patte levée, puis l'autre, en se dandinant.
        const b = s.beat, side = Math.sin(b / 2), k = 0.5 + 0.5 * clamp(side * 2.5, -1, 1);
        L = [{ a: 0.05 - 0.12 * side, k: 0.3 + 0.3 * Math.abs(side), f: 0.1 }, { a: 0.15 - 0.12 * side, k: 0.3 + 0.3 * Math.abs(side), f: 0.1 }];
        A = [{ a: 0.2 * k - 2.3 * (1 - k), e: 0.6 * k - 0.3 * (1 - k) }, { a: 1.85 * k + 0.5 * (1 - k), e: 0.35 * k + 0.7 * (1 - k) }];
        lean = side * 0.1; head = Math.sin(b) * 0.12; tail = { a: -2.3, curl: 0.3, amp: 0.5, sp: 6 };
      }
      if (s.pose === "climb") {
        const r = reach(s);
        A = r.map((v) => ({ a: 1.95 + 0.3 * v, e: -0.1 + 0.35 * pos(-v) }));
        L = r.map((v) => ({ a: 0.1 + 0.8 * pos(-v), k: 0.3 + 1.2 * pos(-v), f: 0.2 }));
        lean = -0.05; head = -0.15; tail = { a: -0.6, curl: 0.15, amp: 0.2, sp: 3 }; look = [0.3, -0.6];
      }
      if (s.pose === "sit") {
        hipY = -SEAT - 1.2;
        L = [{ a: 1.45, k: 1.4 + Math.sin(t * 1.8) * 0.06, f: 0 }, { a: 1.5, k: 1.45 + Math.sin(t * 1.8 + 1.5) * 0.06, f: 0 }];
        A = [{ a: 0.85, e: 0.5 }, { a: 0.95, e: 0.55 }];
        lean = -0.02; tail = { a: -0.4, curl: -0.22, amp: 0.15, sp: 1.6 };
        if (s.sleep) { head = 0.3; ears = 0.5; }
      }
      if (s.pose === "talk") { A[1] = { a: 0.55 + Math.sin(t * 3.2) * 0.3, e: 1.3 }; head = Math.sin(t * 2.4) * 0.06; tail.amp = 0.35; tail.sp = 5; }
      if (s.pose === "sleep") { head = 0.34 + Math.sin(t * 1.5) * 0.02; ears = 0.5; A = [{ a: -0.05, e: 0.2 }, { a: 0.05, e: 0.25 }]; tail = { a: -0.9, curl: 0.35, amp: 0.05, sp: 1 }; }
      if (s.drink) {
        A[1] = { a: mix(0.4 + s.sip * 0.85, 2.0, s.cheer), e: mix(1.85 + s.sip * 0.45, 0.1, s.cheer) };
        head = -0.14 * s.sip; ears = Math.sin(t * 9) > 0.92 ? 0.25 : ears;
      }
      if (waving(s)) A[1] = { a: 1.35, e: 0.45 + 0.3 * Math.sin(t * 12) };

      const legs = L.map((l, i) => chain(i ? 2.4 : -2.4, 0, l.a, 6.6, l.a - l.k, 6.6));
      if (hipY === null) hipY = -Math.max(legs[0][2][1], legs[1][2][1]) - 2.4;
      ctx.save(); ctx.translate(hipX, hipY);
      ctx.save(); ctx.rotate(lean * 0.5);
      const tp = [[-6.2, -3]];
      for (let i = 0; i < 9; i++) { const p = tp[i]; tp.push(toward(p[0], p[1], tail.a + tail.curl * i + tail.amp * Math.sin(t * tail.sp - i * 0.6), 2.7)); }
      taper(ctx, tp, 4.4, 2.6, col, dark);
      ctx.restore();
      ctx.save(); ctx.rotate(lean);
      const fa = chain(-1.5, -13.5, A[0].a, 5.6, A[0].a + A[0].e, 5.2);
      tube(ctx, fa, 3.6, tint(col, -0.2)); ball(ctx, tint(light, -0.12), fa[2][0], fa[2][1], 2.1, 1.9);
      ctx.restore();
      legs.forEach((leg, i) => { tube(ctx, leg, 4.3, i ? col : tint(col, -0.2)); paw(ctx, leg[2][0], leg[2][1], L[i].f, i ? light : tint(light, -0.12)); });
      ctx.save(); ctx.rotate(lean);
      oval(ctx, 0, -8.5, 7.6, 10); ctx.fillStyle = gloss(ctx, col, 0, -8.5, 10); ctx.fill();
      ctx.save(); ctx.clip();
      spot(ctx, 2.8, -6.5, 4.3, 7, light);
      ctx.beginPath(); for (const y of [-14, -10, -6]) { ctx.moveTo(-8, y); ctx.quadraticCurveTo(-4.5, y + 1.2, -3.2, y + 3); }
      ctx.lineWidth = 1.3; ctx.strokeStyle = alpha(dark, 0.7); ctx.stroke();
      ctx.restore();
      oval(ctx, 0, -8.5, 7.6, 10); edge(ctx, col, 1.2);
      ctx.save(); ctx.translate(1, -16); ctx.rotate(head); ctx.translate(-1, 16);
      catHead(ctx, s, col, light, dark, ears, look, s.open);
      ctx.restore();
      const na = chain(1.8, -13.5, A[1].a, 5.6, A[1].a + A[1].e, 5.2);
      tube(ctx, na, 3.8, col);
      if (s.drink) cup(ctx, s, na[2][0] + 0.6, na[2][1] + 1.2, -s.sip * 0.9 - lean);
      ball(ctx, light, na[2][0], na[2][1], 2.2, 2);
      ctx.restore();
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 5. le Gloop
  function gloopGait(s) {
    const t = s.t, sp = s.speed;
    const g = { hop: 0, sx: 1 + Math.sin(t * 2.6) * 0.025, sy: 1 - Math.sin(t * 2.6) * 0.025, lean: 0, tip: Math.sin(t * 2) * 1.5, splash: 0 };
    if (s.pose === "walk" && sp > 0) {
      const u = (s.dist / 18) % 1;
      if (u < 0.22) { const k = Math.sin(u / 0.22 * Math.PI) * sp; g.sy = 1 - 0.2 * k; g.sx = 1 + 0.16 * k; }
      else if (u < 0.82) { const q = (u - 0.22) / 0.6, st = (1 - q) * 0.18 * sp; g.hop = Math.sin(q * Math.PI) * 7 * sp; g.sy = 1 + st; g.sx = 1 - st * 0.7; g.lean = 0.14 * sp; g.tip = -4 * sp; }
      else { const k = Math.sin((u - 0.82) / 0.18 * Math.PI) * sp; g.sy = 1 - 0.24 * k; g.sx = 1 + 0.2 * k; }
    }
    if (s.jump) {
      const j = s.jump;
      if (j.stage === "land") { const w = Math.sin(j.q * Math.PI * 4) * (1 - j.q); g.sy = 1 - 0.42 * j.k + 0.1 * w; g.sx = 1 + 0.34 * j.k - 0.08 * w; g.splash = j.q * clamp(j.k * 3, 0, 1); }
      else { const up = pos(-j.v), down = pos(j.v); g.sy = 1 + 0.34 * up + 0.12 * down; g.sx = 1 - 0.2 * up - 0.06 * down; g.tip = Math.sin(t * 10) * 2; }
    }
    if (s.pose === "dance") { const b = s.beat; g.sx = 1 + 0.13 * Math.sin(b); g.sy = 1 - 0.13 * Math.sin(b); g.tip = Math.sin(b / 2) * 6; g.hop = Math.abs(Math.sin(b / 2)) * 3; }
    if (s.pose === "climb") { const r = Math.sin(s.climb); g.sy = 1 + 0.08 * r; g.sx = 1 - 0.06 * r; g.tip = r * 2; }
    if (s.pose === "sit") { g.sx = 1.14; g.sy = 0.8 + Math.sin(t * 2) * 0.015; }
    if (s.pose === "talk") g.sy += Math.sin(t * 22) * 0.02 * s.open;
    if (s.pose === "sleep") { g.sx = 1.36; g.sy = 0.58 + Math.sin(t * 1.5) * 0.03; g.tip = 0; }
    return g;
  }
  function dropPath(ctx, tip) {
    ctx.beginPath();
    ctx.moveTo(tip, -44);
    ctx.bezierCurveTo(tip * 0.6 + 5, -37, 21, -28, 21, -13);
    ctx.bezierCurveTo(21, -2.5, 14, 0, 0, 0);
    ctx.bezierCurveTo(-14, 0, -21, -2.5, -21, -13);
    ctx.bezierCurveTo(-21, -28, tip * 0.6 - 7, -36, tip, -44);
    ctx.closePath();
  }
  const gloop = {
    name: "Le Gloop", short: "Gloop", gait: 0.6, size: 1.18,
    float: (s) => gloopGait(s).hop,
    top: (s) => 44 * gloopGait(s).sy + (s.pose === "sit" ? SEAT : 0),
    draw(ctx, s, col) {
      const t = s.t, g = gloopGait(s);
      let arms = [-0.95, 0.95], armLen = 5;
      if (s.pose === "dance") { arms = [-2.3 + Math.sin(t * 6) * 0.4, 2.2 + Math.sin(t * 6 + 1) * 0.4]; armLen = 7; }
      if (s.jump?.stage === "air") { arms = [-2.2, 2.2]; armLen = 6; }
      if (s.pose === "climb") { const r = reach(s); arms = [-2.6 + 0.3 * r[0], 2.6 + 0.3 * r[1]]; armLen = 7; }
      if (s.pose === "talk") { arms[1] = 1.2 + Math.sin(t * 4) * 0.4; armLen = 6.5; }
      if (s.pose === "sleep") armLen = 0;
      if (s.drink) { arms[1] = mix(1.3 + s.sip * 0.6, 2.5, s.cheer); armLen = 7; }
      if (waving(s)) { arms[1] = 2.1 + 0.5 * Math.sin(t * 12); armLen = 7; }
      ctx.save();
      if (s.pose === "sit") {
        ctx.translate(0, -SEAT);
        for (const [x, ph] of [[-12.5, 0], [8.5, 2]]) {
          const len = 3 + 2.5 * (0.5 + 0.5 * Math.sin(t * 1.4 + ph));
          ctx.beginPath(); ctx.moveTo(x - 2.2, -0.5); ctx.quadraticCurveTo(x - 1.8, len, x, len + 1.6); ctx.quadraticCurveTo(x + 1.8, len, x + 2.2, -0.5); ctx.closePath();
          ctx.fillStyle = alpha(col, 0.88); ctx.fill(); edge(ctx, col, 1);
        }
      } else if (g.hop < 1) spot(ctx, 0, 0.3, 19 * g.sx, 1.6, alpha(tint(col, 0.3), 0.3));
      ctx.save(); ctx.rotate(g.lean); ctx.scale(g.sx, g.sy);
      if (armLen) tube(ctx, [[-16, -9], toward(-16, -9, arms[0], armLen)], 4.2, tint(col, -0.25));
      dropPath(ctx, g.tip);
      const fill = ctx.createLinearGradient(0, -44, 0, 0);
      fill.addColorStop(0, alpha(tint(col, 0.45), 0.86)); fill.addColorStop(0.55, alpha(col, 0.9)); fill.addColorStop(1, alpha(tint(col, -0.2), 0.95));
      ctx.fillStyle = fill; ctx.fill();
      ctx.save(); ctx.clip();
      spot(ctx, 1, -2, 17, 6, "rgba(255,255,255,.22)");
      const side = ctx.createLinearGradient(6, 0, 22, 0);
      side.addColorStop(0, alpha(tint(col, -0.5), 0)); side.addColorStop(1, alpha(tint(col, -0.5), 0.3));
      ctx.fillStyle = side; ctx.fillRect(0, -46, 24, 48);
      for (let k = 0; k < 4; k++) { const y = -4 - ((t * 6 + k * 9) % 34), r = 1.5 - k * 0.2; spot(ctx, -10 + k * 5.5 + Math.sin(t * 2 + k) * 1.5, y, r, r, "rgba(255,255,255,.45)"); }
      ctx.restore();
      dropPath(ctx, g.tip); edge(ctx, col, 1.4);
      ctx.beginPath(); ctx.ellipse(-8.5, -24, 4, 9.5, 0.5, Math.PI * 1.05, Math.PI * 1.62); ctx.lineWidth = 2.2; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineCap = "round"; ctx.stroke();
      spot(ctx, -12.5, -14, 1.3, 1.3, "rgba(255,255,255,.8)");
      spot(ctx, g.tip * 0.8 + 1, -39, 1, 1.6, "rgba(255,255,255,.7)", 0.3);
      const F = face(ctx, s, [[4.6, -21.5, 3.5, 4.1], [12.2, -21.5, 4, 4.6]], {
        iris: "#1b1430", size: 0.62, lid: s.lid, skin: tint(col, 0.15), look: s.gaze, closed: s.sleep,
        cheeks: [[1.2, -15.4, 2.3, 1.2], [16, -15.6, 2, 1.1]], blush: 0.4, mouth: [8.8, -13.4, 2.4], ink: "#2a1630",
      });
      ctx.lineCap = "round"; ctx.lineWidth = 1; ctx.strokeStyle = "#2a1630";
      if (!F) {
        if (s.open > 0.15) { oval(ctx, 8.8, -12.5, 2.4, 0.8 + 2 * s.open); ctx.fillStyle = "#3a1028"; ctx.fill(); ctx.stroke(); }
        else if (s.sleep || s.sip > 0.3) { oval(ctx, 8.8, -12.5, 1, 0.9); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(8.8, -14.4, 2.6, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke(); }
      }
      // Le chapeau suit le haut de la goutte sans s'écraser avec elle.
      ctx.save(); ctx.scale(1 / g.sx, 1 / g.sy);
      hat(ctx, s.look.h, { x: g.tip * 0.8 * g.sx, y: -41.5 * g.sy, w: 21, ear: [-7 * g.sx, -30 * g.sy], mouth: [8.8 * g.sx, -14 * g.sy] }, t);
      ctx.restore();
      if (armLen) {
        const e = toward(17, -9, arms[1], armLen);
        if (s.drink) {
          ctx.save(); ctx.translate(e[0], e[1]); ctx.scale(1 / g.sx, 1 / g.sy);
          cup(ctx, s, 0.6, 1, -s.sip * 0.9 - g.lean);
          ctx.restore();
        }
        tube(ctx, [[17, -9], e], 4.6, col);
      }
      ctx.restore();
      if (g.splash > 0) for (let k = 0; k < 5; k++) {
        const a = -1.2 + k * 0.6, d = 6 + g.splash * 18, r = 1.7 * (1 - g.splash);
        spot(ctx, Math.sin(a) * d * 1.3, Math.min(-0.5, -2 - Math.cos(a) * d * 0.5 + g.splash * g.splash * 14), r, r, alpha(col, 0.85));
      }
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 6. le Bidule
  // L'écran du Bidule : ses yeux et sa bouche sont des pictos lumineux (et les smileys aussi).
  function screenFace(ctx, face, s, glow) {
    const t = s.t, o = 1.6, lid = s.lid, em = s.em, look = s.look, L = -0.4, R = 5.6, Y = -45.6, M = 2.6;
    if (em === 6) glow = "#ff6b6b";
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 6; ctx.fillStyle = glow; ctx.strokeStyle = glow; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 1.5;
    const lash = (x, d, how) => { if (look.l) lashes(ctx, x, how === "up" ? Y + 0.44 : Y, 1.4, typeof how === "string" ? 1.6 : 3, d, how, glow); };
    const bars = (h = 6, dy = 0) => { ctx.beginPath(); for (const x of [L, R]) ctx.roundRect(x - 1.4, Y - h / 2 + dy, 2.8, h, 1.3); ctx.fill(); if (h > 3) { lash(L, -1, h < 5.5 ? 0.35 : 0); lash(R, 1, h < 5.5 ? 0.35 : 0); } };
    const carets = (xs = [L, R]) => { ctx.beginPath(); for (const x of xs) { ctx.moveTo(x - 1.4, Y + 1); ctx.lineTo(x, Y - 1); ctx.lineTo(x + 1.4, Y + 1); } ctx.stroke(); for (const x of xs) lash(x, x === L ? -1 : 1, "up"); };
    const lines = () => { ctx.beginPath(); for (const x of [L, R]) { ctx.moveTo(x - 1.4, Y + 0.1); ctx.lineTo(x + 1.4, Y + 0.1); } ctx.stroke(); lash(L, -1, "down"); lash(R, 1, "down"); };
    const smile = (r = 2.6) => { ctx.beginPath(); ctx.arc(M - 0.6, -42, r, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke(); };
    const grin = (r) => { ctx.beginPath(); ctx.moveTo(M - 0.6 - r, -41.4); ctx.arc(M - 0.6, -41.4, r, 0, Math.PI); ctx.closePath(); ctx.fill(); };
    const wavy = () => { ctx.beginPath(); ctx.moveTo(M - 3.6, -40.4); for (let i = 1; i <= 4; i++) ctx.lineTo(M - 3.6 + i * 1.5, -40.4 + (i % 2 ? -0.9 : 0.9)); ctx.stroke(); };
    const smirk = () => { ctx.beginPath(); ctx.moveTo(M - 2.6, -40.8); ctx.quadraticCurveTo(M - 0.2, -39.6, M + 2, -42); ctx.stroke(); };
    if (em >= 0) switch (em) {
      case 0: bars(); grin(2.6); break;
      case 1: carets(); grin(2.6 + 0.5 * Math.sin(t * 22)); break;
      case 2:
        ctx.shadowColor = "#ff7fb0"; ctx.fillStyle = "#ff8fbd";
        for (const x of [L, R]) { heart(ctx, x, Y + 0.6, 5.2 * (1 + Math.sin(t * 9) * 0.1)); ctx.fill(); }
        ctx.fillStyle = glow; ctx.shadowColor = glow; smile(); break;
      case 3: {
        ctx.beginPath(); for (const x of [L, R]) { ctx.moveTo(x - 1.6, Y - 1); ctx.lineTo(x + 1.6, Y - 1); ctx.moveTo(x, Y - 1); ctx.lineTo(x, Y + 1.4); } ctx.stroke();
        for (const [i, x] of [L, R].entries()) { const f = (t * 1.6 + i * 0.5) % 1; ctx.globalAlpha = 1 - f; ctx.fillRect(x - 0.45, Y + 2 + f * 4.5, 0.9, 1.3); }
        ctx.globalAlpha = 1; wavy(); break;
      }
      case 4: ctx.beginPath(); ctx.roundRect(L - 1.4, Y - 3, 2.8, 6, 1.3); ctx.fill(); lash(L, -1, 0); carets([R]); smirk(); break;
      case 5: ctx.beginPath(); for (const x of [L, R]) { ctx.moveTo(x + 1.1, Y); ctx.arc(x, Y, 1.1, 0, TAU); } ctx.fill(); ctx.beginPath(); ctx.arc(M - 0.6, -40.8, 1.4, 0, TAU); ctx.stroke(); break;
      case 6:
        ctx.beginPath(); ctx.moveTo(L - 1.8, Y - 3.6); ctx.lineTo(L + 1.5, Y - 2.1); ctx.moveTo(R + 1.8, Y - 3.6); ctx.lineTo(R - 1.5, Y - 2.1); ctx.stroke();
        bars(3.2, 1); ctx.beginPath(); ctx.arc(M - 0.6, -39.4, 2.4, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); break;
      case 7:
        carets(); ctx.fillStyle = "#ff8fbd"; ctx.shadowColor = "#ff7fb0";
        ctx.beginPath(); ctx.roundRect(L - 2.6, Y + 2.2, 2.6, 1.1, 0.5); ctx.roundRect(R + 0.2, Y + 2.2, 2.6, 1.1, 0.5); ctx.fill();
        ctx.fillStyle = glow; ctx.shadowColor = glow; smile(2); break;
      case 8:
        ctx.beginPath(); for (const x of [L, R]) ctx.roundRect(x - 2.3, Y - 2, 4.6, 3.6, 1.2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(L + 2.3, Y - 1.3); ctx.lineTo(R - 2.3, Y - 1.3); ctx.lineWidth = 0.9; ctx.stroke();
        ctx.shadowBlur = 0; ctx.fillStyle = "#061015"; for (const x of [L, R]) ctx.fillRect(x - 1.5, Y - 1.2, 1.6, 0.5);
        ctx.shadowBlur = 6; ctx.lineWidth = 1.5; smirk(); break;
      case 9: ctx.globalAlpha = 0.55; lines(); ctx.font = "bold 4.5px sans-serif"; ctx.fillText("z", 4 + o, -40); break;
      case 10: spiral(ctx, L, Y, 1.7, 2.6, t, 1, glow); spiral(ctx, R, Y, 1.7, 2.6, t, -1, glow); ctx.lineWidth = 1.5; wavy(); break;
      case 11: ctx.shadowBlur = 0; kafCoin(ctx, L, Y, 2.3); kafCoin(ctx, R, Y, 2.3); ctx.shadowBlur = 6; grin(2.4); break;
    } else if (face === "sleep") {
      ctx.globalAlpha = 0.55; lines();
      ctx.font = "bold 4.5px sans-serif"; ctx.fillText("z", 4 + o, -40);
    } else if (face === "happy" || face === "glug") carets();
    else if (face === "music") { ctx.font = "bold 6px sans-serif"; ctx.fillText("♪", -4.4 + o, -43.2); ctx.fillText("♪", 1.8 + o, -43.2); }
    else {
      // Malicieux : le haut des barres est coupé.
      const h = Math.min(5.4 * (1 - lid) + 0.6, look.e === 1 ? 3.8 : 6);
      bars(h, look.e === 1 ? 3 - h / 2 : 0);
    }
    if (em < 0) {
      if (face === "talk") { for (let i = 0; i < 6; i++) { const hh = 0.8 + Math.abs(Math.sin(t * 17 + i * 1.3)) * 3.2 * (s.open > 0.1 ? 1 : 0.2); ctx.fillRect(-3.4 + o + i * 1.5, -40 - hh / 2, 0.9, hh); } }
      else if (face === "glug") { ctx.lineWidth = 0.6; for (let i = 0; i < 3; i++) { const u = (t * 1.5 + i / 3) % 1; ctx.beginPath(); ctx.arc(1 + o + Math.sin(u * 9) * 1.2, -38.6 - u * 3, 0.7, 0, TAU); ctx.stroke(); } }
      else if (face !== "sleep") smile();
    }
    ctx.restore();
    // De vraies lunettes posées devant l'écran.
    const E = [[L, Y, 1.7, 2.8], [R, Y, 1.9, 3]];
    if (look.e === 3 && ![2, 8, 9, 10, 11].includes(em)) specs(ctx, E, "blue", "#d9dee8");
    else if (look.e === 2) specs(ctx, E, "round", "#d9dee8");
  }
  function claw(ctx, x, y, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
    ctx.beginPath(); ctx.moveTo(-0.6, 0.4); ctx.lineTo(-1.6, 3); ctx.moveTo(0.6, 0.4); ctx.lineTo(1.6, 3);
    ctx.lineCap = "round"; ctx.lineWidth = 2.2; ctx.strokeStyle = "#2a2e38"; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = "#8a92a2"; ctx.stroke();
    ball(ctx, "#5c6474", 0, 0, 1.7, 1.7, 0, 0.9);
    ctx.restore();
  }
  const bidule = {
    name: "Le Bidule", short: "Bidule", size: 1.25,
    top: () => 64,
    draw(ctx, s, col) {
      const t = s.t, sp = s.speed, metal = "#aeb6c4", glow = "#7dffd2", sit = s.pose === "sit";
      let lean = 0, spin = s.dist / 6.5, A = [{ a: -0.25, e: 0.6 }, { a: 0.3, e: 0.7 }], head = Math.sin(t * 0.9) * 0.03, ant = Math.sin(t * 3) * 0.06, flame = 0, susp = 0, face = "smile", dust = 0;
      if (s.pose === "walk") { lean = 0.15 * sp; ant = -0.4 * sp + Math.sin(t * 11) * 0.1 * sp; dust = s.swim ? 0 : sp; A = [{ a: -0.6 * sp - 0.2, e: 0.9 }, { a: -0.3 * sp + 0.3, e: 1.0 }]; head = -0.05 * sp; }
      if (s.jump) {
        const j = s.jump; spin = t * 14;
        if (j.stage === "air") { flame = j.v < 0.2 ? 1 : 0.35; A = [{ a: -1.5, e: 0.4 }, { a: 1.5, e: 0.4 }]; ant = Math.sin(t * 20) * 0.25; face = "happy"; }
        else { susp = 3.2 * j.k; ant = 0.35 * j.k; }
      }
      if (s.pose === "dance") {
        const n = Math.floor(s.beat / Math.PI), P = [[-1.6, 1.4, 0.2, 1.6], [0.4, 2.6, 1.6, 0.2], [-2.8, 0.1, -0.4, 1.4], [-0.3, 1.5, 2.6, -1.2]][n % 4];
        A = [{ a: P[0], e: P[1] }, { a: P[2], e: P[3] }]; head = n % 2 ? 0.14 : -0.14; lean = n % 2 ? 0.06 : -0.06; face = "music"; spin = Math.sin(s.beat) * 0.6;
      }
      if (s.pose === "climb") { const r = reach(s); A = r.map((v) => ({ a: 1.95 + 0.3 * v, e: -0.1 + 0.3 * pos(-v) })); spin = s.climb; head = -0.1; }
      if (sit) A = [{ a: 0.6, e: 0.8 }, { a: 0.7, e: 0.9 }];
      if (s.pose === "talk") { face = "talk"; A[1] = { a: 0.6 + Math.sin(t * 3) * 0.3, e: 1.2 + Math.sin(t * 5) * 0.3 }; }
      if (s.sleep) face = "sleep";
      if (s.pose === "sleep") { head = 0.26; lean = 0.07; ant = 0.6; A = [{ a: -0.05, e: 0.1 }, { a: 0.05, e: 0.12 }]; }
      if (s.drink) { A[1] = { a: mix(0.45 + s.sip * 0.75, 2.0, s.cheer), e: mix(1.7 + s.sip * 0.6, 0.1, s.cheer) }; if (s.sip > 0.3) face = "glug"; }
      if (waving(s)) A[1] = { a: 1.5, e: 0.8 + 0.4 * Math.sin(t * 12) };
      const hub = sit ? [7, -SEAT + 3.5] : [0, -6.5], R = sit ? 5 : 6.5;
      if (dust > 0) for (let k = 0; k < 3; k++) { const u = (t * 1.6 + k / 3) % 1; spot(ctx, -6 - u * 14, -1.5 - u * 4, 1.6 + u * 2.4, 1.3 + u * 2, `rgba(200,190,230,${0.35 * (1 - u) * dust})`); }
      ctx.save();
      if (!sit) { ctx.translate(...hub); ctx.rotate(lean); ctx.translate(-hub[0], -hub[1]); }
      ctx.translate(0, (sit ? 1 : 0) + susp);
      const far = chain(-6, -27.5, A[0].a, 6, A[0].a + A[0].e, 5.5);
      tube(ctx, far, 2.4, tint(metal, -0.3)); claw(ctx, ...far[2], A[0].a + A[0].e);
      ctx.restore();
      // la roue (elle reste au sol, le reste penche autour du moyeu)
      ctx.save(); ctx.translate(...hub);
      oval(ctx, 0, 0, R, R);
      const tg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.2, 0, 0, R); tg.addColorStop(0, "#4a4a58"); tg.addColorStop(1, "#16161d");
      ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#0b0b10"; ctx.stroke();
      ctx.save(); ctx.rotate(spin);
      ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
      ctx.lineWidth = 0.8; ctx.strokeStyle = "#5c5c6c"; ctx.stroke();
      ball(ctx, metal, 0, 0, R * 0.55, R * 0.55, 0, 0.7);
      ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); }
      ctx.lineWidth = 0.9; ctx.strokeStyle = "#6a7282"; ctx.stroke();
      spot(ctx, 0, 0, 1.1, 1.1, col);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, R - 0.6, Math.PI * 1.1, Math.PI * 1.5); ctx.lineWidth = 0.8; ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.stroke();
      ctx.restore();
      ctx.save();
      if (!sit) { ctx.translate(...hub); ctx.rotate(lean); ctx.translate(-hub[0], -hub[1]); }
      ctx.translate(0, (sit ? 1 : 0) + susp);
      // fourche et amorti
      tube(ctx, [[hub[0], hub[1] - susp], [0, -16]], 3, metal);
      ctx.beginPath(); for (let k = 0; k < 4; k++) { const y = -15 + k * 1.6; ctx.moveTo(-2.4, y); ctx.lineTo(2.4, y + 0.8); }
      ctx.lineWidth = 0.9; ctx.strokeStyle = "#5c6474"; ctx.stroke();
      if (flame) for (const x of [-7, 7]) {
        const len = (11 + Math.sin(t * 40 + x) * 2.5) * flame;
        spot(ctx, x, -14, 4.5, 4.5, `rgba(255,180,60,${0.25 * flame})`);
        ctx.beginPath(); ctx.moveTo(x - 2.6, -16.5); ctx.quadraticCurveTo(x - 2.2, -16.5 + len * 0.6, x, -16.5 + len); ctx.quadraticCurveTo(x + 2.2, -16.5 + len * 0.6, x + 2.6, -16.5); ctx.closePath();
        const fg = ctx.createLinearGradient(0, -16.5, 0, -16.5 + len); fg.addColorStop(0, "#fff6b0"); fg.addColorStop(0.5, "#ffae3a"); fg.addColorStop(1, "rgba(255,80,40,0)");
        ctx.fillStyle = fg; ctx.fill();
      }
      // châssis
      ctx.beginPath(); ctx.roundRect(-9.5, -31, 19, 15, 4.5);
      const cg = ctx.createLinearGradient(-9, -31, 9, -16); cg.addColorStop(0, tint(col, 0.3)); cg.addColorStop(0.5, col); cg.addColorStop(1, tint(col, -0.35));
      ctx.fillStyle = cg; ctx.fill(); edge(ctx, col, 1.3);
      ctx.beginPath(); ctx.moveTo(-9.5, -23.5); ctx.lineTo(9.5, -23.5); ctx.lineWidth = 0.6; ctx.strokeStyle = alpha(tint(col, -0.6), 0.6); ctx.stroke();
      ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(-6.5, -21.2 + k * 1.7); ctx.lineTo(-2, -21.2 + k * 1.7); }
      ctx.lineWidth = 0.8; ctx.strokeStyle = tint(col, -0.45); ctx.stroke();
      for (const [x, y] of [[-7.4, -28.8], [7.4, -28.8]]) spot(ctx, x, y, 0.8, 0.8, tint(metal, -0.2));
      ball(ctx, Math.sin(t * 3) > 0 ? "#ff5c8a" : "#7a2440", 4.5, -19.6, 1.6, 1.6, 0, 0.8);
      ctx.beginPath(); ctx.roundRect(-2, -34.5, 4, 4.5, 1); ctx.fillStyle = gloss(ctx, metal, 0, -32, 3); ctx.fill(); edge(ctx, metal, 1);
      // tête
      ctx.save(); ctx.translate(0, -33); ctx.rotate(head); ctx.translate(0, 33);
      if (!HAT_COVER.has(s.look.h)) {
        const tip = toward(-3, -55, Math.PI + ant, 7);
        ctx.beginPath(); ctx.moveTo(-3, -55); for (let k = 1; k <= 6; k++) { const q = k / 6, x = -3 + (tip[0] + 3) * q + (k % 2 ? 1 : -1), y = -55 + (tip[1] + 55) * q; ctx.lineTo(x, y); }
        ctx.lineWidth = 0.8; ctx.strokeStyle = "#6a7282"; ctx.stroke();
        const on = Math.sin(t * 4) > 0;
        if (on) spot(ctx, tip[0], tip[1], 4, 4, "rgba(255,92,138,.25)");
        ball(ctx, on ? "#ff5c8a" : "#7a2440", tip[0], tip[1], 2.2, 2.2, 0, 1);
      }
      ctx.beginPath(); ctx.roundRect(-12.5, -55, 25, 21, 5.5);
      const hg = ctx.createLinearGradient(-12, -55, 12, -34); hg.addColorStop(0, tint(col, 0.32)); hg.addColorStop(0.5, col); hg.addColorStop(1, tint(col, -0.35));
      ctx.fillStyle = hg; ctx.fill(); edge(ctx, col, 1.3);
      ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(2 + k * 2.2, -54); ctx.lineTo(2 + k * 2.2, -52.4); }
      ctx.lineWidth = 0.7; ctx.strokeStyle = tint(col, -0.45); ctx.stroke();
      ball(ctx, metal, -12.5, -44.5, 2.4, 2.4, 0, 1);
      ctx.beginPath(); ctx.roundRect(-8.5, -51, 18, 13.5, 3);
      const sg = ctx.createRadialGradient(0, -45, 1, 0, -44, 12); sg.addColorStop(0, "#15343e"); sg.addColorStop(1, "#061015");
      ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "#04080a"; ctx.stroke();
      screenFace(ctx, face, s, glow);
      ctx.beginPath(); ctx.moveTo(-7, -50); ctx.lineTo(-3.5, -50); ctx.lineTo(-7.6, -42.5); ctx.closePath(); ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fill();
      hat(ctx, s.look.h, { x: 0, y: -55, w: 27, ear: [-12.5, -44.5], mouth: [2, -41] }, t);
      ctx.restore();
      const near = chain(6, -27.5, A[1].a, 6, A[1].a + A[1].e, 5.5);
      tube(ctx, near, 2.6, metal);
      ball(ctx, metal, near[1][0], near[1][1], 1.4, 1.4, 0, 0.7);
      if (s.drink) cup(ctx, s, near[2][0] + 0.4, near[2][1] + 2.4, -s.sip * 0.9 - lean);
      claw(ctx, ...near[2], A[1].a + A[1].e);
      ctx.restore();
    },
  };

  // ---------------------------------------------------------------- 7. Mochi, le chat kawaii
  function mochiHead(ctx, x, y, s, fur, col, o = {}) {
    const white = "#fffaf6";
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.tilt || 0); if (o.scale) ctx.scale(o.scale, o.scale);
    const ear = (ex, ey, tilt, fill) => {
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(tilt);
      ctx.beginPath(); ctx.moveTo(-4.8, 2.4); ctx.quadraticCurveTo(-3.6, -4.6, -0.6, -7.4); ctx.quadraticCurveTo(1.6, -6.6, 4.8, 1.8); ctx.closePath();
      ctx.fillStyle = gloss(ctx, fill, 0, -2, 6); ctx.fill(); edge(ctx, fur, 1.2);
      ctx.beginPath(); ctx.moveTo(-2.6, 1.4); ctx.quadraticCurveTo(-1.9, -3.4, -0.5, -4.9); ctx.quadraticCurveTo(0.9, -3.9, 2.6, 1.3); ctx.closePath(); ctx.fillStyle = "#ffb0c6"; ctx.fill();
      ctx.restore();
    };
    const flick = o.ears || 0;
    ear(-5.8, -8.2, -0.32 - flick, tint(fur, -0.1));
    ear(5.2, -9, 0.3 + flick * 0.5, fur);
    if (!HAT_COVER.has(s.look.h)) {
      ctx.beginPath(); ctx.moveTo(-1.6, -9.6); ctx.quadraticCurveTo(-0.6, -14.6, 2.6, -14); ctx.quadraticCurveTo(0.6, -12.8, 1.4, -9.8); ctx.closePath();
      ctx.fillStyle = fur; ctx.fill(); edge(ctx, fur, 1);
    }
    oval(ctx, 0, 0, 12, 10.6); ctx.fillStyle = gloss(ctx, fur, 0, 0, 12); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 5.2, 5.4, 6.6, 4.6, white); ctx.restore();
    oval(ctx, 0, 0, 12, 10.6); edge(ctx, fur, 1.3);
    spot(ctx, -5, -5.5, 3, 1.8, "rgba(255,255,255,.45)", -0.5);
    ctx.beginPath(); ctx.moveTo(3.4, 2.6); ctx.lineTo(5.4, 2.6); ctx.lineTo(4.4, 3.8); ctx.closePath(); ctx.fillStyle = "#ff7fa3"; ctx.fill();
    const F = face(ctx, s, [[-1.6, -0.6, 3, 3.7], [6.4, -0.6, 3.6, 4.3]], {
      kind: "kawaii", iris: tint(col, -0.05), lid: s.lid, skin: fur, closed: o.closed || s.sleep, happy: o.happy, look: o.look || s.gaze,
      cheeks: [[-3.8, 4.6, 2.5, 1.4], [10, 4.8, 2.6, 1.5]], blush: 0.5, mouth: [4.4, 5.2, 1.8], ink: "#5a2a3a",
    });
    const open = o.open || 0;
    ctx.lineCap = "round"; ctx.lineWidth = 0.8; ctx.strokeStyle = "#5a2a3a";
    if (!F && open > 0.15) {
      ctx.beginPath(); ctx.moveTo(2.6, 4.6); ctx.quadraticCurveTo(4.4, 4.6 + 4 * open, 6.2, 4.6); ctx.closePath(); ctx.fillStyle = "#8a2448"; ctx.fill();
      spot(ctx, 4.4, 4.9 + 1.6 * open, 1, 0.6, "#ff8fb0");
    } else if (!F) { ctx.beginPath(); ctx.moveTo(2.4, 4.3); ctx.quadraticCurveTo(3.4, 5.7, 4.4, 4.4); ctx.quadraticCurveTo(5.4, 5.7, 6.4, 4.3); ctx.stroke(); }
    if (o.lick && !F) spot(ctx, 4.6, 5.6 + o.lick * 1.2, 1.2, 0.8 + o.lick * 0.8, "#ff7fa3");
    ctx.beginPath(); ctx.moveTo(10.6, 2.6); ctx.lineTo(15, 1.8); ctx.moveTo(10.8, 3.8); ctx.lineTo(15.2, 4.2); ctx.moveTo(-7.4, 3); ctx.lineTo(-10.6, 2.4);
    ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(90,60,80,.55)"; ctx.stroke();
    hat(ctx, s.look.h, { x: 0.5, y: -10.4, w: 22, ear: [-9.5, -0.5], mouth: [4.4, 4.6] }, s.t);
    ctx.restore();
  }
  function bell(ctx, x, y, sw) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    ball(ctx, "#ffd04a", 0, 1.6, 1.9, 1.9, 0, 0.9);
    ctx.beginPath(); ctx.moveTo(-1.2, 1.9); ctx.lineTo(1.2, 1.9); ctx.lineWidth = 0.5; ctx.strokeStyle = "#8a5a10"; ctx.stroke();
    spot(ctx, 0, 2.7, 0.5, 0.5, "#6a4008");
    ctx.restore();
  }
  function mochiTail(ctx, x, y, f, fur) {
    const tp = [[x, y]];
    for (let i = 0; i < 8; i++) { const p = tp[i]; tp.push(toward(p[0], p[1], f(i), 2.5)); }
    taper(ctx, tp, 4.8, 3.6, fur);
    const e = tp[tp.length - 1];
    ball(ctx, "#fffaf6", e[0], e[1], 2.2, 2.2, 0, 1);
  }
  function mochiFour(ctx, s, fur, col) {
    const t = s.t, sp = s.speed, white = "#fffaf6";
    const th = s.dist / 16 * TAU;
    const leg = (ph) => ({ a: 0.55 * Math.sin(th + ph) * sp, len: 7.6 - 2.4 * pos(Math.cos(th + ph)) * sp });
    let legs = { fb: leg(0), ff: leg(Math.PI), nb: leg(Math.PI), nf: leg(0) };
    let bob = Math.abs(Math.sin(th)) * 1.5 * sp, tilt = 0, sx = 1, sy = 1 + Math.sin(t * 2.4) * 0.02, look = s.gaze;
    let tail = { a: -2.55, curl: 0.3, amp: 0.18, sp: 3 }, headTilt = Math.sin(t * 0.9) * 0.05, ears = t % 5.3 < 0.18 ? 0.35 : 0;
    if (s.pose === "walk") { tail = { a: -2.45, curl: 0.32, amp: 0.3, sp: 7 }; headTilt = -Math.sin(th * 2) * 0.04 * sp; }
    if (s.jump) {
      const j = s.jump;
      if (j.stage !== "air") {
        const k = j.k;
        for (const key in legs) legs[key] = { a: 0, len: 7.6 - 3.2 * k };
        tilt = 0.12 * k; sy = 1 - 0.12 * k; sx = 1 + 0.08 * k; bob = -3.2 * k;
      } else {
        const up = pos(-j.v), down = pos(j.v);
        legs = { fb: { a: -1.2, len: 7.6 }, nb: { a: -1.05, len: 7.6 }, ff: { a: 1.15 - 0.4 * down, len: 7.6 }, nf: { a: 1.3 - 0.4 * down, len: 7.6 } };
        sx = 1.15; sy = 0.9; tilt = -0.22 * up + 0.28 * down; tail = { a: -1.65, curl: 0.08, amp: 0.1, sp: 9 }; look = [0.4, 0.5 * down - 0.3 * up]; ears = -0.2;
      }
    }
    ctx.save(); ctx.translate(0, -bob); ctx.translate(0, -10); ctx.rotate(tilt); ctx.translate(0, 10);
    mochiTail(ctx, -14, -15, (i) => tail.a + tail.curl * i + tail.amp * Math.sin(t * tail.sp - i * 0.7), fur);
    const pawLeg = (x, y, l, fill, pf) => { const e = toward(x, y, l.a, l.len); tube(ctx, [[x, y], e], 4.6, fill); ball(ctx, pf, e[0] + 0.6, e[1] + 0.2, 2.7, 1.9, 0, 1); };
    pawLeg(-9, -9, legs.fb, tint(fur, -0.15), tint(white, -0.08));
    pawLeg(4.5, -9, legs.ff, tint(fur, -0.15), tint(white, -0.08));
    ctx.save(); ctx.translate(-2, -13); ctx.scale(sx, sy);
    oval(ctx, 0, 0, 13, 8.8); ctx.fillStyle = gloss(ctx, fur, 0, 0, 13); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 8.5, 4, 5.5, 5, white); spot(ctx, 0, 7.5, 12, 3, alpha(tint(fur, -0.45), 0.2)); ctx.restore();
    oval(ctx, 0, 0, 13, 8.8); edge(ctx, fur, 1.3);
    ctx.restore();
    pawLeg(-6.5, -8, legs.nb, fur, white);
    pawLeg(7, -8, legs.nf, fur, white);
    ctx.beginPath(); ctx.moveTo(2.8, -16.2); ctx.quadraticCurveTo(6.2, -12.4, 9.6, -12.8); ctx.lineWidth = 2.4; ctx.strokeStyle = "#ff4f7b"; ctx.lineCap = "round"; ctx.stroke();
    mochiHead(ctx, 10, -22.5, s, fur, col, { tilt: headTilt - s.sip * 0.15, ears, look });
    bell(ctx, 7.6, -11.2, Math.sin(t * 6) * 0.3);
    // En marchant avec un verre : elle le porte dans la gueule.
    if (s.drink) cup(ctx, s, 15.5, -5.5 - s.sip * 2, 0.1 - s.sip * 0.5, 0.6);
    ctx.restore();
  }
  function mochiUp(ctx, s, fur, col) {
    const t = s.t, p = s.pose, white = "#fffaf6";
    let hop = 0, tilt = Math.sin(t * 1.4) * 0.06, sway = 0, stand = false, open = 0, happy = false, lick = 0, ears = 0, look = s.gaze;
    let paws = null, tail = { amp: 0.15, sp: 2 };
    if (p === "dance") { const b = s.beat; stand = true; hop = Math.abs(Math.sin(b / 2)) * 4; tilt = Math.sin(b / 2) * 0.2; sway = Math.sin(b / 2) * 0.1; paws = [-2.0 + 0.5 * Math.sin(b), 1.75 + 0.45 * pos(-Math.sin(b))]; tail = { amp: 0.35, sp: 6 }; happy = Math.sin(b) > 0.6; }
    if (p === "climb") { const r = reach(s); stand = true; paws = [2.7 + 0.3 * r[0], 2.7 + 0.3 * r[1]]; hop = pos(r[0]) * 1.5; tilt = -0.08; look = [0.3, -0.6]; tail = { amp: 0.3, sp: 4 }; }
    if (p === "talk") { open = s.open; tilt = Math.sin(t * 2.2) * 0.1; ears = 0.15; paws = [null, 2.5 + Math.sin(t * 7) * 0.35]; }
    if (p === "sit") { happy = !s.sleep && t % 4.2 > 3.4; tail = { amp: 0.2, sp: 1.5 }; }
    if (s.drink) { paws = ["hold", "hold"]; lick = s.sip; look = [0.3, 0.4]; }
    // Coucou : la patte levée comme un chat porte-bonheur.
    if (waving(s)) { paws = [null, 1.55 + 0.25 * Math.sin(t * 12)]; open = 0; }
    const by = stand ? -15 : -11.5;
    ctx.save();
    if (p === "sit") ctx.translate(0, -SEAT);
    ctx.translate(0, -hop - 2); ctx.rotate(sway); ctx.translate(0, 2);
    if (stand) mochiTail(ctx, -8, -8, (i) => -2.6 + 0.28 * i + tail.amp * Math.sin(t * tail.sp - i * 0.7), fur);
    const shoulderF = [-0.5, by - 5], shoulderN = [4.5, by - 5];
    const raised = (sh, a, fill, pf) => { const e = toward(sh[0], sh[1], a, 7); tube(ctx, [sh, e], 4, fill); ball(ctx, pf, e[0], e[1], 2.3, 2.1, 0, 1); return e; };
    if (paws && typeof paws[0] === "number") raised(shoulderF, paws[0], tint(fur, -0.15), tint(white, -0.08));
    if (stand) for (const [x, f, pf] of [[-3.5, tint(fur, -0.15), tint(white, -0.08)], [1.5, fur, white]]) { tube(ctx, [[x, -8], [x + 0.6, -1.6]], 4.4, f); ball(ctx, pf, x + 1.4, -0.9, 2.8, 1.8, 0, 1); }
    if (!paws || paws[0] === null) { tube(ctx, [[1.5, by - 2], [2.5, -1.8]], 4, tint(fur, -0.15)); ball(ctx, tint(white, -0.08), 3.2, -1, 2.5, 1.7, 0, 1); }
    oval(ctx, -1, by, 9, stand ? 9.5 : 11.5); ctx.fillStyle = gloss(ctx, fur, -1, by, 11.5); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 3.5, by - 1, 4.6, 6.5, white); ctx.restore();
    oval(ctx, -1, by, 9, stand ? 9.5 : 11.5); edge(ctx, fur, 1.3);
    if (!stand) { ball(ctx, fur, -2.5, -5.2, 7, 5.4, -0.1, 1.2); ball(ctx, white, 4.6, -1, 3.3, 1.9, 0, 1); }
    if (!paws) { tube(ctx, [[4.5, by - 2], [5.5, -1.6]], 4.2, fur); ball(ctx, white, 6.2, -0.9, 2.6, 1.8, 0, 1); }
    if (!stand) mochiTail(ctx, -8.5, -5, (i) => 0.35 + 0.27 * i + tail.amp * 0.3 * Math.sin(t * tail.sp - i * 0.7), fur);
    ctx.beginPath(); ctx.moveTo(-5, by - 8.5); ctx.quadraticCurveTo(0, by - 6, 5.5, by - 8.6); ctx.lineWidth = 2.4; ctx.strokeStyle = "#ff4f7b"; ctx.lineCap = "round"; ctx.stroke();
    mochiHead(ctx, 3, by - 18, s, fur, col, { tilt, ears, look, open, happy, lick });
    bell(ctx, 1, by - 8.4, Math.sin(t * 6) * 0.3);
    if (paws?.[0] === "hold") {
      raised(shoulderF, mix(1.55, 2.5, s.cheer), tint(fur, -0.15), tint(white, -0.08));
      const e = toward(shoulderN[0], shoulderN[1], mix(1.45 + s.sip * 0.4, 2.6, s.cheer), 7);
      cup(ctx, s, e[0] + 0.2, e[1] + 1.2, -s.sip * 0.7, 0.8);
      raised(shoulderN, mix(1.45 + s.sip * 0.4, 2.6, s.cheer), fur, white);
    } else if (paws) raised(shoulderN, paws[1], fur, white);
    ctx.restore();
  }
  function mochiCurl(ctx, s, fur, col) {
    const t = s.t, br = 1 + Math.sin(t * 1.5) * 0.035;
    ctx.save(); ctx.scale(1, br);
    oval(ctx, -2, -8.6, 13.5, 8.6); ctx.fillStyle = gloss(ctx, fur, -2, -8.6, 13.5); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, -2, -1, 13, 3, alpha(tint(fur, -0.45), 0.2)); ctx.restore();
    oval(ctx, -2, -8.6, 13.5, 8.6); edge(ctx, fur, 1.3);
    mochiHead(ctx, 7.5, -10.5, s, fur, col, { tilt: 0.28, closed: true, scale: 0.86, ears: 0.15 });
    mochiTail(ctx, -14, -6, (i) => 0.9 + 0.17 * i + Math.sin(t * 1.2 - i * 0.6) * 0.04, fur);
    ctx.restore();
  }
  // Mochi s'assoit pour parler, danser, boire sur place... et pour faire coucou ; debout pour grimper.
  const mochiSits = (s) => ["sit", "talk", "dance", "climb"].includes(s.pose) || (s.pose === "idle" && !s.jump && (waving(s) || s.drink));
  const mochi = {
    name: "Mochi", short: "Mochi", gait: 0.7, size: 1.32,
    top: (s) => (s.pose === "sleep" ? 24 : s.pose === "sit" ? 44 + SEAT : mochiSits(s) ? 48 : 43),
    draw(ctx, s, col) {
      const fur = tint(col, 0.5);
      if (s.pose === "sleep") mochiCurl(ctx, s, fur, col);
      else if (mochiSits(s)) mochiUp(ctx, s, fur, col);
      else mochiFour(ctx, s, fur, col);
    },
  };

  const CHARS = [bonhomme, haricot, fantome, minou, gloop, bidule, mochi];
  const HAT_W = [23, 24, 27, 21, 21, 27, 22];   // largeur de tête de chaque perso, pour la hauteur du chapeau
  const REST = { t: 0, pose: "idle", speed: 0, dist: 0, jump: null, beat: 0, open: 0, look: { e: 0, l: false, h: 0 } };

  // ---------------------------------------------------------------- l'état du moment, depuis le jeu
  // g : ce que art.js a déjà calculé (pose, au sol, vitesse, regard, tempo, verre...).
  function state(person, ch, now, g) {
    const { anim, body } = person;
    const t = now / 1000;
    const look = person.look || {};
    const last = person.bubbles?.[person.bubbles.length - 1];
    const talking = Boolean(last && now - last.at < 1500);
    const face = g.turn >= 0 ? 1 : -1;
    const gx = clamp((anim.gazeX ?? face) * face, -1, 1);
    const s = {
      t, pose: "idle", speed: 0, jump: null, swim: false, beat: g.beat, climb: g.phase,
      // Pas du perso : suit les pas de l'œuf (anim.walk), à la cadence de chacun.
      dist: (anim.walk || 0) * 4.8 * (ch.gait || 1),
      em: g.emote, look: { e: look.e || 0, l: Boolean(look.l), h: look.h || 0 },
      drink: g.drink, mug: g.mug, sip: g.sip, cheer: g.cheer, level: 1,
      open: talking ? Math.abs(Math.sin(t * 11)) : 0,
      sleep: (anim.asleep || 0) > 0.5,
      lid: performance.now() < anim.blinkUntil ? 1 : (anim.sleepy || 0) * 0.45,
      gaze: [0.15 + 0.45 * gx, 0.05 + 0.8 * (anim.gazeY || 0)],
    };
    if (g.drink) s.level = 1 - 0.9 * clamp((now - g.drink.at) / (g.drink.until - g.drink.at), 0, 1);
    if (g.pose === "climb") s.pose = "climb";
    else if (g.pose === "swim") { s.pose = "walk"; s.swim = true; s.speed = 1; s.dist = t * 36 * (ch.gait || 1); }
    else if (g.pose === "sit" || g.pose === "slide") s.pose = "sit";
    else if (g.pose === "dance") s.pose = "dance";
    else if (!g.grounded) {
      // En l'air : v de -1 (ça monte) à 1 (ça tombe).
      const v = clamp(body.vy / 930, -1, 1);
      s.jump = { stage: "air", v, q: (v + 1) / 2, k: 0, real: (body.jumped ?? -9) > (body.landed ?? -9) };
    } else {
      // Réception : on plie les genoux, plus ou moins fort selon la chute.
      const since = body.time - (body.landed ?? -9);
      if (since < 0.25) { const q = since / 0.25; s.jump = { stage: "land", q, v: 0, k: Math.sin(Math.PI * q) * clamp((body.landSpeed || 600) / 1100, 0.3, 1) }; }
      s.speed = clamp(g.speed, 0, 1);
      s.pose = g.speed > 0.05 ? "walk" : s.sleep ? "sleep" : talking ? "talk" : "idle";
    }
    return s;
  }

  // Dessine le perso de cette personne ; false s'il n'en a pas : l'œuf prend le relais.
  function draw(ctx, person, x, y, now, g) {
    const index = (person.look?.p || 0) - 1;
    const ch = CHARS[index];
    if (!ch || !window.WorldArt) return false;
    const s = state(person, ch, now, g);
    const col = window.WorldArt.COLORS[person.look.c]?.body || window.WorldArt.COLORS[0].body;
    const sit = s.pose === "sit";
    const float = ch.float ? ch.float(s) : 0;
    const head = ch.top(s);
    // Hauteur du sommet (chapeau compris) au-dessus de y, pour le pseudo, les bulles et les smileys.
    person.anim.persoTop = (head - (sit ? SEAT : 0) + float + HAT_UP[s.look.h] * HAT_W[index] / 40) * K * ch.size * g.appear;
    const f = (g.turn >= 0 ? 1 : -1) * Math.max(0.15, Math.abs(g.turn));
    // Chacun à sa taille : à peu près la même masse que l'œuf (les fins sont plus grands).
    const k = K * ch.size;

    ctx.save();
    ctx.translate(x + g.shake, y - g.laugh);
    if (g.grounded && !sit) {
      const far = Math.max(0.3, 1 - float / 40);
      ctx.beginPath();
      ctx.ellipse(0, 1, 14 * ch.size * far * g.appear, 3.8 * g.appear, 0, 0, TAU);
      ctx.fillStyle = "rgba(10, 6, 24, .28)";
      ctx.fill();
    }
    ctx.scale(g.appear * k, g.appear * k);
    // Assis : y est le dessus du siège, les fesses s'y posent.
    if (sit) ctx.translate(0, SEAT);
    ctx.translate(0, -float);
    ctx.scale(f, 1);
    // À la nage : penché en avant, comme à plat ventre dans l'eau.
    if (s.swim) { ctx.translate(0, -20); ctx.rotate(0.5); ctx.translate(0, 20); }
    ch.draw(ctx, s, col);
    if (s.em === 6) vein(ctx, s.t, 12, 7.5 - head);
    ctx.restore();
    return true;
  }

  // Hauteur du sommet du crâne (chapeau compris) au-dessus des pieds, 0 pour l'œuf.
  function height(person) {
    const index = (person?.look?.p || 0) - 1;
    const ch = CHARS[index];
    if (!ch) return 0;
    return person.anim?.persoTop || (ch.top(REST) + HAT_UP[person.look.h || 0] * HAT_W[index] / 40) * K * ch.size;
  }

  window.WorldPersos = {
    LIST: [{ label: "L'œuf", short: "Œuf" }, ...CHARS.map((ch) => ({ label: ch.name, short: ch.short }))],
    draw,
    height,
  };
})();
