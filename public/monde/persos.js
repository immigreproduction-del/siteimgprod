/* Kafmonde — les persos dessinés (look.p de 2 à 7), à la place de l'œuf : le Haricot, le Kafantôme, le
   Minou, le Gloop, le Bidule et Mochi (le 1, le Bonhomme, n'existe plus : il redevient un œuf). Chacun a
   sa façon de marcher, sauter, danser, s'asseoir, boire, parler et dormir, et porte la couleur, les yeux,
   les cils, le chapeau et les smileys choisis dans l'apparence, plus les oreilles, le nez, la queue et
   les accessoires de parts.js. Tout est dessiné en code, de trois quarts, tourné vers la droite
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
  // Un bras plié net au coude (la danse robot) : le haut du bras dans une direction, l'avant-bras dans une autre.
  function bent(x, y, a1, a2, L, n = 6) {
    const pts = [[x, y]], seg = L / n;
    for (let i = 0; i < n; i++) pts.push(toward(pts[i][0], pts[i][1], i < n / 2 ? a1 : a2, seg));
    return pts;
  }
  // Le robot, pour tous : une pose par temps, bras verrouillés. 0 : les deux bras à l'horizontale ; 1 : celui de devant
  // levé, celui de derrière baissé ; 2 : à l'horizontale ; 3 : l'inverse. [derrière, devant] en angles (0 en bas, ±π en haut).
  const ROBOT_ARMS = [[-1.57, 1.57], [-0.45, 2.65], [-1.57, 1.57], [-2.65, 0.45]];
  const ROBOT_TILT = [0, -0.07, 0, 0.07];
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
  function lashes(ctx, x, y, rx, ry, d, how, color = "#1a0f18", path = "") { window.WorldParts?.lashes?.(ctx, x, y, rx, ry, d, how, color, path); }
  // Un œil. o.mode : smiley (heart, coin, laugh, shut, sad, sleep, spiral, shock, angry) ; o.mal : paupière malicieuse ;
  // o.lash : cils ; o.out : côté extérieur ; kind : round (défaut), slit (chat), bar (chèvre), kawaii, ghost et bead (tout noirs).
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
    // Le contour de l'œil : ovale, ou la forme choisie (parts.js).
    const body = () => (o.shape ? window.WorldParts.shapePath(ctx, o.shape, x, y, rx, ry, d) : oval(ctx, x, y, rx, ry));
    ctx.save();
    body();
    if (o.kind === "ghost" || o.kind === "bead") {
      // Tout noirs, ou de la couleur choisie, très sombre.
      const eg = ctx.createLinearGradient(0, y - ry, 0, y + ry);
      eg.addColorStop(0, o.tinted ? tint(o.iris, -0.3) : "#2b2040"); eg.addColorStop(1, o.tinted ? tint(o.iris, -0.78) : "#0d0816");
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
      } else if (window.WorldParts?.FANCY?.has(o.kind)) {
        // Les yeux fun (parts.js) : étoiles, manga, galaxie…
        window.WorldParts.paintIris(ctx, o.kind, lx, ly, Math.min(rx, ry) * (o.size || 0.86) * shock, o.iris, { t: o.t, d });
      } else {
        const ir = Math.min(rx, ry) * (o.size || 0.7) * shock;
        const g = ctx.createRadialGradient(lx - ir * 0.3, ly - ir * 0.35, ir * 0.1, lx, ly, ir);
        g.addColorStop(0, tint(o.iris, 0.4)); g.addColorStop(1, tint(o.iris, -0.4));
        oval(ctx, lx, ly, ir, ir); ctx.fillStyle = g; ctx.fill();
        if (o.kind === "slit") oval(ctx, lx, ly, ir * 0.2, ir * 0.82);
        else if (o.kind === "bar") { ctx.beginPath(); ctx.roundRect(lx - ir * 0.72, ly - ir * 0.2, ir * 1.44, ir * 0.4, ir * 0.2); }
        else oval(ctx, lx, ly, ir * (o.pupil || 0.52), ir * (o.pupil || 0.52));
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
    if (o.kind !== "ghost") { body(); ctx.lineJoin = "round"; ctx.lineWidth = 0.7; ctx.strokeStyle = ink; ctx.stroke(); }
    ctx.beginPath();
    if (lid > 0.05) {
      // Paupière : en colère, elle penche vers le nez.
      const yy = y - ry + ry * 2 * lid, hw = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2)), tilt = m === "angry" ? ry * 0.3 * d : 0;
      if (o.shape) {
        // Sur une forme, le trait de paupière s'arrête à son contour (cœur, étoile, demi-lune…).
        ctx.save(); body(); ctx.clip(); ctx.beginPath();
        ctx.moveTo(x - rx * 1.6, yy + tilt * 1.6); ctx.lineTo(x + rx * 1.6, yy - tilt * 1.6);
        ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.9, rx * 0.36); ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore(); ctx.beginPath();
      } else { ctx.moveTo(x - hw, yy + tilt); ctx.lineTo(x + hw, yy - tilt); }
    } else if (!o.shape) ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.9);
    else {
      // Le trait épais du haut suit la forme : le contour, gardé au-dessus du milieu de l'œil.
      ctx.save(); ctx.rect(x - rx * 2, y - ry * 3, rx * 4, ry * 2.55); ctx.clip(); body();
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = Math.max(0.9, rx * 0.36); ctx.strokeStyle = ink; ctx.stroke();
      ctx.restore(); ctx.beginPath();
      window.WorldParts.shapeExtra(ctx, o.shape, x, y, rx, ry, d, ink, Math.max(0.9, rx * 0.3));
      ctx.beginPath();
    }
    ctx.lineCap = "round"; ctx.lineWidth = Math.max(0.9, rx * 0.36); ctx.strokeStyle = ink; ctx.stroke();
    if (o.lash) lashes(ctx, x, y, rx, ry, d, lid, undefined, o.shape || "");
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
    // Le sanglot : une bouche ouverte qui tombe aux coins et tremble.
    else if (kind === "cry") {
      const sob = Math.abs(Math.sin(t * 9)) * w * 0.12;
      ctx.moveTo(x - w * 0.95, y + w * 0.55); ctx.quadraticCurveTo(x, y - w * 0.6 - sob, x + w * 0.95, y + w * 0.55);
      ctx.quadraticCurveTo(x, y + w * 0.25 + sob, x - w * 0.95, y + w * 0.55); ctx.closePath();
      ctx.fillStyle = "#5a1a2c"; ctx.fill(); ctx.stroke();
    } else if (kind === "angry") { ctx.moveTo(x - w * 0.8, y + w * 0.55); ctx.quadraticCurveTo(x, y - w * 0.3, x + w * 0.8, y + w * 0.55); ctx.stroke(); }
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
  // Les 12 smileys du jeu, sur le visage d'un perso.
  const FACE = [
    { eyes: null, mouth: "grin", blush: 0.25 },
    { eyes: "laugh", mouth: "laugh", blush: 0.35 },
    { eyes: "heart", mouth: "smile", blush: 0.4 },
    { eyes: "sad", mouth: "cry", brows: -1, tears: true },
    { eyes: "wink", mouth: "smirk", blush: 0.25 },
    { eyes: "shock", mouth: "o", brows: 2 },
    { eyes: "angry", mouth: "angry", brows: 1 },
    { eyes: "laugh", mouth: "smile", blush: 0.75 },
    { eyes: "cool", mouth: "smirk" },
    { eyes: "sleep", mouth: "flat", bubble: true },
    { eyes: "spiral", mouth: "wavy" },
    { eyes: "coin", mouth: "grin", blush: 0.3 },
  ];
  // Le visage commun : yeux (smiley, yeux d'animaux, cils), sourcils, joues, et la bouche du smiley.
  // E : [œil du fond, œil de devant] en [x, y, rx, ry] ; o.mouth : [x, y, demi-largeur] ; o.cheeks : [[x, y, rx, ry]].
  // Renvoie le smiley en cours : sans smiley, le perso dessine sa propre bouche.
  function face(ctx, s, E, o) {
    const F = s.em >= 0 ? FACE[s.em] : null, look = s.look, t = s.t;
    // Des yeux d'animaux choisis dans l'apparence : ils remplacent ceux du perso.
    const animal = window.WorldParts?.EYES[look.e];
    const kind = animal?.kind ? { kind: animal.kind, iris: animal.iris || o.iris, size: animal.size, pupil: animal.pupil } : null;
    // La couleur des yeux choisie remplace celle du perso ou de l'animal ; des yeux presque tout pupille s'ouvrent un peu pour la montrer.
    const ec = window.WorldParts?.iris?.(look), size = (kind ? kind.size : o.size) || 0.7;
    const color = ec ? { iris: ec, tinted: true, ...(size < 0.6 ? { size: 0.64, pupil: 0.5 } : null) } : null;
    // La forme choisie (parts.js, look.ef) : tout l'œil change de taille et de contour ; les sourcils suivent.
    const shapes = E.map((_, i) => window.WorldParts?.eyeShape?.(look, i ? 1 : -1) || { sx: 1, sy: 1, path: "" });
    const ES = E.map(([x, y, rx, ry], i) => [x, y, rx * shapes[i].sx, ry * shapes[i].sy]);
    if (F?.eyes !== "cool") ES.forEach(([x, y, rx, ry], i) => {
      let mode = F ? F.eyes : null;
      if (mode === "wink") mode = i ? "shut" : null;
      eye(ctx, x, y, rx, ry, { ...o, ...kind, ...color, closed: o.closed && !F, mode, t, out: i ? 1 : -1, mal: look.e === 1, lash: look.l, shape: shapes[i].path });
    });
    else window.WorldParts?.glasses(ctx, "dark", E, false, o.frame);
    // Les sourcils choisis (tete.js) remplacent ceux du smiley, et en prennent l'humeur.
    const own = look.sb && window.WorldHead?.brows(ctx, s, ES, { ...o.brow, emo: F?.brows || 0, soft: o.closed });
    if (!own && F?.brows) brows(ctx, ES, F.brows, o.browColor);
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
      // Un ruisseau sous chaque œil (large en haut, plus fin en bas), et des gouttes qui s'en détachent.
      E.forEach(([x, y, rx, ry], i) => {
        const tx = x + rx * 0.3 * (i ? 1 : -1), top = y + ry * 0.45, len = ry * 2.9, wob = Math.sin(t * 5 + i) * rx * 0.08;
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(tx - rx * 0.3, top);
        ctx.quadraticCurveTo(tx - rx * 0.28 + wob, top + len * 0.6, tx - rx * 0.16, top + len); ctx.lineTo(tx + rx * 0.16, top + len);
        ctx.quadraticCurveTo(tx + rx * 0.28 + wob, top + len * 0.6, tx + rx * 0.3, top); ctx.closePath(); ctx.fill();
        for (let d = 0; d < 2; d += 1) {
          const f = (t * 1.4 + d * 0.5 + i * 0.25) % 1;
          ctx.globalAlpha = 1 - f;
          oval(ctx, tx + (i ? 1 : -1) * f * rx * 0.3, top + len + rx * 0.2 + f * ry * 1.6, rx * 0.22, rx * 0.3); ctx.fill();
        }
      });
      ctx.restore();
    }
    return F;
  }

  // ---------------------------------------------------------------- chapeaux et accessoires de tête
  // Dessinés de trois quarts, le visage vers la droite, dans des unités où la tête fait 40 de large :
  // A = { x, y : le haut de la tête, w : sa largeur, ear : l'oreille visible, mouth : la bouche } (coordonnées du perso).
  const HAT_UP = [0, 3, 7, 19, 11, 10, 26, 11, 4, 4, 13, 27, 0, 0, 24];   // hauteur au-dessus du crâne (unités du chapeau)
  const HAT_COVER = new Set([2, 3, 4, 5, 6, 11, 14]);              // ceux qui cachent une mèche, une antenne...
  // La tête (tete.js) : les cheveux de chaque perso, posés sur son vrai crâne (P = { H, skull, browY, vol }), et le
  // détail de la bouche sur sa vraie courbe de sourire (M = { a, b, c, k }). Rien pendant un smiley, sauf le grain de beauté.
  // La danse choisie dans l'apparence (look.dn) : 0 la sienne, 1 le robot (des poses sèches, un temps chacune),
  // 2 le disco (le doigt pointé en l'air, puis vers le sol, en roulant des hanches), 3 la rave (les bras qui pompent
  // au-dessus de la tête, en sautillant vite). Chaque perso les danse avec son corps à lui.
  // Les huit d'après (4 à 11) sont des chorégraphies (art.js, CHOREO) : les jambes de l'une d'elles, leurs propres bras, tout le corps et le visage.
  const DANCES = [{ label: "La sienne", short: "La sienne" }, { label: "Le robot", short: "Robot" }, { label: "Disco", short: "Disco" }, { label: "Rave", short: "Rave" },
    { label: "Le tourbillon", short: "Tourbillon" }, { label: "Le moonwalk", short: "Moonwalk" }, { label: "Le headbang", short: "Headbang" }, { label: "Le chaloupé", short: "Chaloupé" },
    { label: "Le sautillé", short: "Sautillé" }, { label: "La vague", short: "Vague" }, { label: "Le twist", short: "Twist" }, { label: "Le pantin", short: "Pantin" }];
  const danceOf = (s) => (s.pose === "dance" ? (window.WorldArt?.danceBase?.(s.look.dn | 0) ?? 0) : 0);
  const tick = (s) => Math.floor(s.beat / Math.PI) % 4;          // le robot : une pose par temps
  const swap = (s) => Math.floor(s.beat / (Math.PI * 2)) % 2;    // le disco : un côté puis l'autre
  const pump = (s) => Math.abs(Math.sin(s.beat));                // la rave : les bras qui pompent
  const headKit = () => window.WorldHead;
  function hairDo(ctx, s, P, layer) { if (s.look.hr) headKit()?.hair(ctx, s, { covers: (h) => HAT_COVER.has(h), ...P }, layer); }
  function mouthDo(ctx, s, F, M) { if (s.look.bo && (!F || s.look.bo === 6)) headKit()?.mouth(ctx, s, { open: s.open, ...M }); }
  // look.h le chapeau, look.hk sa couleur (art.js le repeint) ; plus de chapeaux d'Halloween portés (12, 13).
  function hat(ctx0, look, A, t) {
    const h = look?.h | 0;
    if (!h || h === 12 || h === 13) return;
    const ctx = window.WorldArt?.hatPaint ? window.WorldArt.hatPaint(ctx0, look) : ctx0;
    const u = A.w / 40, ex = (A.ear[0] - A.x) / u, ey = (A.ear[1] - A.y) / u, mx = (A.mouth[0] - A.x) / u, my = (A.mouth[1] - A.y) / u;
    ctx.save(); ctx.translate(A.x, A.y); ctx.scale(u, u);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const ink = (lw = 2.2) => { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    const grad = (y0, y1, a, b, c) => { const g = ctx.createLinearGradient(-10, y0, 10, y1); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, c); return g; };
    switch (h) {
      case 1: { // casque gamer : l'arceau passe par-dessus, l'écouteur sur l'oreille, le micro devant la bouche
        if (A.back) {
          ctx.beginPath(); ctx.moveTo(-20, ey - 2); ctx.bezierCurveTo(-22, -9, 22, -9, 20, ey - 2);
          ink(5.6); ctx.strokeStyle = "#2b2f3a"; ctx.lineWidth = 3; ctx.stroke();
          for (const x of [-19, 19]) {
            ctx.beginPath(); ctx.roundRect(x - 5, ey - 7.5, 10, 15, 4);
            ctx.fillStyle = grad(ey - 8, ey + 8, "#ff7aa8", "#ff3d7f", "#c21f5a"); ctx.fill(); ink();
            spot(ctx, x, ey - 1, 2.8, 4.5, "#ff96c0");
          }
          break;
        }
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
        if (A.back) {
          ctx.beginPath(); ctx.moveTo(-19, 9); ctx.bezierCurveTo(-20, -14, 20, -14, 19, 9);
          ctx.lineTo(9, 9); ctx.bezierCurveTo(8, -.8, -8, -.8, -9, 9); ctx.closePath();
          ctx.fillStyle = grad(-8, 8, "#ff9a70", "#ff6a3d", "#d9502a"); ctx.fill(); ink();
          ctx.beginPath(); ctx.moveTo(-16, 8); ctx.quadraticCurveTo(0, 10.5, 16, 8);
          ink(5); ctx.strokeStyle = "#d9502a"; ctx.lineWidth = 2.8; ctx.stroke();
          ctx.strokeStyle = "#ffbc8f"; ctx.lineWidth = 1; ctx.strokeRect(-2, 7, 4, 3.2);
          spot(ctx, 0, -8.7, 2.2, 1.4, "#d9502a");
          break;
        }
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
      case 12: case 13: // Halloween : chapeau de sorcière, citrouille (dessinés par art.js)
        window.WorldArt?.halloweenHat(ctx, h, t);
        break;
      case 14: // Noël : bonnet (dessiné par art.js), seulement pendant la saison
        if (window.WorldFete?.season() === "noel") window.WorldArt?.noelHat(ctx, t);
        break;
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
  // La main de devant (celle du verre), en pixels de la toile : retenue pendant le dessin du perso pour qu'un
  // objet tenu (l'arrosoir, arrosoir.js) y soit accroché, quelle que soit la pose.
  let grip = null;
  const gripAt = (ctx, [x, y]) => { const m = ctx.getTransform(); grip = { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; };
  // Le verre du jeu, la main en (x, y) : pris par son anse ou autour de son corps (art.js, drawHeld), la patte
  // dessinée ensuite par-dessus. Il reste droit, penché vers la bouche pendant la gorgée (un plat, bien moins).
  function cup(ctx, s, x, y, tilt, k = 0.85) {
    const Art = window.WorldArt;
    ctx.save(); ctx.translate(x, y);
    // Un plat ou un sandwich ne se penche presque pas : seule la part « gorgée » de tilt est réduite.
    if (Art.isFood?.(s.drink.i)) tilt += s.sip * 0.6;
    ctx.rotate(tilt + Math.sin(s.t * 2.1) * 0.03); ctx.scale(k, k);
    if (Art.drawHeld) Art.drawHeld(ctx, s.drink.i, s.level, 0, -1);
    else Art.drawDrink(ctx, s.drink.i, s.mug ? 5 : 1.5, 3, s.level, 0, -1);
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
  // Coucou de la main (smiley Sourire, gestes coucou et bisou), ou le doigt d'honneur, sauf quand la main est déjà prise.
  const waving = (s) => (s.em === 0 || s.ges === "wave" || s.ges === "kiss" || s.ges === "finger" || s.ges === "salute") && !s.drink && ["idle", "walk", "sit", "talk"].includes(s.pose);
  // La main levée bouge (coucou), ou reste en l'air (doigt, bisou) : de -1 à 1.
  const wag = (s) => (s.ges === "finger" ? 1 : s.ges === "kiss" ? 0.3 : s.ges === "salute" ? 0.8 : Math.sin(s.t * 12));
  const flips = (s) => s.ges === "finger" && waving(s);
  // Les bras des nouvelles danses (dn 4 à 11), les mêmes pour tous : [arrière, coude, avant, coude] (art.js, CHOREO).
  const moveArms = (s) => (s.pose === "dance" ? window.WorldArt?.danceArms?.(s.dn, s.beat) || null : null);
  // Les jambes [arrière, genou, avant, genou] et la tête penchée de la chorégraphie, pour ceux qui en ont.
  const moveLegs = (s) => (s.pose === "dance" ? window.WorldArt?.danceLegs?.(s.dn, s.beat) || null : null);
  const moveHead = (s) => (s.pose === "dance" ? window.WorldArt?.danceHead?.(s.dn, s.beat) || 0 : 0);
  // Le salut : main au front, k de 0 (au repos) à 1 (au front). 0 : pas de salut en cours.
  const saluting = (s) => (s.ges === "salute" && waving(s) ? window.WorldArt?.saluteK?.(s.gp) ?? 1 : 0);
  // Le doigt d'honneur, au bout de la main levée (vers le haut, un peu en avant).
  const finger = (ctx, s, x, y, fill, k = 1) => window.WorldGestes?.hand(ctx, x, y, Math.PI * 0.92, fill, k);
  // En grimpant : une main après l'autre sur les barreaux devant soi (1 : la main qui monte, -1 : celle qui tire).
  const reach = (s) => { const r = Math.sin(s.climb); return [r, -r]; };
  // Oreilles, nez, queue et accessoires (parts.js) ; rien tant qu'il n'est pas chargé.
  const NO_PARTS = { back() {}, front() {}, tail() {} };
  const parts = () => window.WorldParts || NO_PARTS;
  // Le haut d'hiver (doudoune, pull : habits.js), passé juste après le corps ; B : la silhouette et le cou du perso.
  const coat = (ctx, s, B) => parts().coat?.(ctx, s, B);
  // Les bras prennent la couleur du haut (k : plus sombre pour le bras de derrière).
  const sleeve = (s, fill, k = 0) => parts().sleeve?.(s, fill, k) || fill;
  // Le sac à dos et les objets du cou (equipement.js) : chaque perso leur donne ses propres repères.
  // Sans equipement.js (la 3D d'Armadillo, 3d/index.html, ne le charge pas) : rien sur le dos, mais rien ne casse.
  const NO_GEAR = { pack() {}, strap() {}, neck() {}, wings() {}, wingsPair() {} };
  const gear = () => window.WorldGear || NO_GEAR;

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
    back: haricotBack,
    top: (s) => (s.pose === "sit" ? 61 : 58),
    float(s) {
      if (s.pose === "walk") return Math.abs(Math.sin(s.dist / 24 * TAU)) * 3.5 * s.speed;
      if (s.pose === "dance") return [Math.abs(Math.sin(s.beat / 2)) * 3, 0, Math.abs(Math.sin(s.beat / 2)) * 1.5, pump(s) * 4.5][danceOf(s)];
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
        const dn = danceOf(s);
        if (dn === 1) {
          // Le robot : le haricot devient raide, les deux bras à l'horizontale pliés en équerre au coude, les
          // avant-bras qui claquent en haut ou en bas, à l'opposé l'un de l'autre, une pose par temps.
          const n = tick(s);
          const up = n === 1 ? [0, Math.PI] : n === 3 ? [Math.PI, 0] : [Math.PI, Math.PI];
          A = [[-1.57, 0, 0, -up[0]], [1.57, 0, 0, up[1]]];
          wave = 0; skew = 0; rot = ROBOT_TILT[n]; sy = 1; sx = 1;
          L = [[-0.1, 0, 0], [0.1, 0, 0]]; look = [[0.5, 0], [0.4, -0.5], [0.5, 0], [0.4, 0.4]][n];
        } else if (dn === 2) {
          // Le disco : le doigt en l'air en diagonale, l'autre main sur la hanche ; puis le doigt vers le sol.
          const up = swap(s) === 0;
          A = up ? [[-2.55, 0.15, 0.05], [0.35, 0.6, 0.05]] : [[-0.55, 1.2, 0.05], [0.75, 0.2, 0.05]]; wave = t * 3;
          skew = Math.sin(b / 2) * 0.26; rot = (up ? -0.07 : 0.07) + Math.sin(b) * 0.02;
          L = [[-0.2 + 0.35 * Math.sin(b / 2), 0.4 * pos(Math.sin(b / 2)), 0], [0.3 + 0.35 * Math.sin(b / 2), 0.4 * pos(-Math.sin(b / 2)), 0]];
          look = up ? [0.5, -0.6] : [0.4, 0.5];
        } else if (dn === 3) {
          // La rave : les deux bras qui pompent au-dessus de la tête, en sautillant vite.
          const p = pump(s);
          A = [[-2.75 + p * 0.75, 0.2, 0.1], [-2.65 + p * 0.75, -0.2, 0.1]]; wave = t * 12;
          skew = 0; rot = Math.sin(b) * 0.03; sy = 1 - 0.08 * (1 - p); sx = 1 + 0.06 * (1 - p);
          L = [[-0.2, 0.6 * p, 0.2], [0.2, -0.6 * p, 0.2]]; look = [0.3, -0.3];
        }
        const V = moveArms(s);
        // bent() : le 4e nombre est l'angle de l'avant-bras lui-même (pas ajouté au bras).
        if (V) { A = [[V[0], 0, 0.05, V[0] + V[1]], [V[2], 0, 0.05, V[2] + V[3]]]; wave = 0; skew = 0; }
        const LG = moveLegs(s);
        if (LG) L = [[LG[0], -LG[1], 0], [LG[2], -LG[3], 0]];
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
      const salut = saluting(s);
      if (hello) A[1] = salut ? [mix(0.4, 2.2, salut), 0, 0.05, mix(0.4, 3.95, salut)] : [1.5, 0.8 + 0.35 * wag(s), 0.05];

      const bodyT = () => { ctx.translate(0, -10); ctx.rotate(rot); ctx.transform(1, 0, -skew, 1, 0, 0); ctx.scale(sx, sy); ctx.translate(0, 10); };
      const arms = A.map(([a, c, w, elbow], i) => (elbow === undefined || (i && ((hello && !salut) || s.drink))
        ? curve(i ? (hello ? 5 : 1) : -2.5, -31, a, 15, c, w, wave + i * 1.7)
        : bent(i ? 8 : -9, -31, a, elbow, 19)));   // les épaules au bord du haricot : les deux coudes dépassent
      const H = { x: 1.5, y: -42, rx: 12.5, ry: 14, E: [[3.4, -46, 3.6, 3.9], [9.8, -46, 4.2, 4.5]], mouth: [8.2, -38.2, 3.4] };
      ctx.save(); ctx.translate(0, base);
      ctx.save(); bodyT(); parts().tail(ctx, s, { x: -11.5, y: -17, a: -2.0 }, col); tube(ctx, arms[0], 3.2, sleeve(s, back, -0.2), true); glove(ctx, ...arms[0][arms[0].length - 1], "#d8d3e2"); ctx.restore();
      L.forEach(([a, c, w], i) => {
        const leg = curve(i ? 3.5 : -3.5, -11.5, a, 11, c, w, wave * 1.3 + i * 2);
        tube(ctx, leg, 3.4, i ? limb : back, true);
        const e = leg[leg.length - 1];
        shoe(ctx, e[0], e[1], clamp(endAngle(leg) * 0.6, -0.6, 0.8), i ? "#ffffff" : "#d9d4ca", col, 0.9);
      });
      ctx.save(); bodyT();
      parts().back(ctx, s, H, col);
      // Les cheveux poussent sur le haut du haricot : son front est court, les yeux sont hauts.
      const HP = { H, skull: beanPath, browY: -51.4, bulk: 1.7 };
      hairDo(ctx, s, HP, "back");
      // Le sac contre le dos du haricot, la bretelle par-dessus l'épaule et sous le bras.
      gear().wings(ctx, s, { x: -9, y: -38, u: 1, a: 0.04 });   // les ailes sur les omoplates du haricot
      gear().pack(ctx, s, { x: -9, y: -47, u: 1, a: 0.06 });
      beanPath(ctx);
      const g = ctx.createRadialGradient(-5, -44, 1, 0, -32, 28);
      g.addColorStop(0, tint(col, 0.5)); g.addColorStop(0.45, col); g.addColorStop(1, tint(col, -0.4));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip(); spot(ctx, 4, -9, 10, 3.5, "rgba(255,255,255,.14)"); ctx.restore();
      beanPath(ctx); edge(ctx, col, 1.4);
      coat(ctx, s, { clip: beanPath, x: 1.5, y: -33.5, w: 13.6, f: 9.8, sag: 2.8, y1: -9.5, u: 1 });
      gear().strap(ctx, s, [-11.5, -39.5, -3.5, -37.5, 1.5, -31.5, 4.5, -26.5, 0.5, -23, -4, -20, -10.5, -20.5], 2.4);
      spot(ctx, -6.4, -41, 2.2, 7, "rgba(255,255,255,.5)", 0.22);
      spot(ctx, -4.6, -50.5, 1.3, 1.3, "rgba(255,255,255,.85)");
      const F = face(ctx, s, H.E, {
        iris: "#1d1424", size: 0.42, pupil: 0.9, lid: s.lid, skin: col, look, closed: s.sleep,
        cheeks: [[0.6, -40.6, 2.2, 1.2], [13.2, -40.8, 1.8, 1.1]], blush: 0.35, mouth: H.mouth, brow: { lift: 0.3 },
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
      mouthDo(ctx, s, F, { a: [4, -38.6], b: [12.4, -38.8], c: [8.2, -35.4], k: 1, mole: [13.4, -36.4] });
      gear().neck(ctx, s, { x: 1.5, y: -33.5, w: 15, f: 9.8, sag: 2.8, u: 1.4, clip: beanPath });
      hairDo(ctx, s, HP, "front");
      parts().front(ctx, s, H, col);
      if (snot) { oval(ctx, 12.4, -37.4, 0.8 + 2.8 * snot, 0.8 + 2.6 * snot); ctx.fillStyle = "rgba(200,240,255,.45)"; ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.stroke(); }
      hat(ctx, s.look, { x: 1.5, y: -55.5, w: 24, ear: [-8.5, -43], mouth: [8.2, -38.4] }, t);
      tube(ctx, arms[1], 3.4, sleeve(s, limb), true);
      const hand = arms[1][arms[1].length - 1];
      gripAt(ctx, hand);
      if (s.drink) cup(ctx, s, hand[0], hand[1] + 0.4, -s.sip * 0.9 - rot);
      if (flips(s)) finger(ctx, s, hand[0], hand[1], "#ffffff", 1.5); else glove(ctx, hand[0], hand[1], "#ffffff");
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
    back: fantomeBack,
    float(s) {
      if (s.pose === "sit") return 0;
      let h = 7 + Math.sin(s.t * 2.6) * 2;
      if (s.pose === "sleep") h = 3 + Math.sin(s.t * 1.2);
      if (s.pose === "dance") h += [Math.abs(Math.sin(s.beat / 2)) * 4, [0, 2, 1, 3][tick(s)], Math.abs(Math.sin(s.beat / 2)) * 2.5, pump(s) * 6][danceOf(s)];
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
      if (s.pose === "dance") {
        turn = Math.cos(t * Math.PI * 1.1); arms = [-2.4 + Math.sin(s.beat) * 0.4, 2.3 + Math.sin(s.beat + 1) * 0.4]; tilt = Math.sin(s.beat / 2) * 0.12;
        const dn = danceOf(s), n = tick(s);
        // Le robot : il ne tourne plus, il flotte par paliers, les bras claquent d'une pose à l'autre.
        if (dn === 1) { turn = 1; arms = [...ROBOT_ARMS[n]]; tilt = ROBOT_TILT[n]; speedW = 2; }
        // Le disco : le bras pointé vers le ciel puis vers le sol, le drap qui roule d'un côté à l'autre.
        else if (dn === 2) { turn = 1; const up = swap(s) === 0; arms = up ? [-0.7, 2.8] : [-2.5, 0.55]; tilt = Math.sin(s.beat / 2) * 0.2; trail = 0.25 + 0.25 * Math.sin(s.beat / 2); }
        // La rave : les bras qui pompent au-dessus, il fait des bonds dans l'air, la traîne qui fouette.
        else if (dn === 3) { turn = 1; const p = pump(s); arms = [-2.8 + p * 0.75, 2.8 - p * 0.75]; tilt = Math.sin(s.beat) * 0.05; speedW = 12; }
      }
      { const V = moveArms(s); if (V) { arms = [V[0] + V[1] * 0.5, V[2] + V[3] * 0.5]; turn = 1; } }
      if (s.pose === "climb") { const r = reach(s); arms = [-2.7 + 0.3 * r[0], 2.7 + 0.3 * r[1]]; }
      if (s.pose === "talk") arms[1] = 0.9 + Math.sin(t * 4) * 0.5;
      if (s.pose === "sleep") { fade = 0.5 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3)); tilt = 0.14; arms = [-0.2, 0.2]; speedW = 2; }
      if (s.drink) arms[1] = mix(1.3 + s.sip * 0.7, 2.5, s.cheer);
      if (waving(s)) arms[1] = saluting(s) ? mix(0.4, 3.25, saluting(s)) : 2.0 + 0.5 * wag(s);
      const pale = tint(col, 0.78), mid = tint(col, 0.42);
      ctx.save();
      if (s.pose === "sit") ctx.translate(0, -SEAT);
      for (let k = 0; k < 4 && trail > 0; k++) {
        const u = (t * 1.6 + k / 4) % 1;
        spot(ctx, -16 - u * 18, -10 - u * 4 + Math.sin(t * 4 + k) * 2, 3.2 * (1 - u) + 0.2, 2.4 * (1 - u) + 0.2, alpha(pale, 0.45 * (1 - u) * trail));
      }
      ctx.globalAlpha *= fade;
      ctx.translate(0, -26); ctx.rotate(tilt + spin); ctx.scale(Math.sign(turn || 1) * Math.max(0.12, Math.abs(turn)), 1); ctx.translate(0, 26);
      const H = { x: 0, y: -34, rx: 15, ry: 15, E: [[3.4, -35, 2.1, 3.1], [9.8, -35, 2.5, 3.6]], mouth: [7.6, -27.6, 1.9] };
      parts().tail(ctx, s, { x: -13.5, y: -14, a: -1.9 - trail * 0.3 }, pale);
      // Le sac flotte avec lui, un peu penché sur la courbe du dos.
      gear().wings(ctx, s, { x: -11, y: -35, u: 0.95, a: 0.08 + trail * 0.3 });   // elles traînent derrière le drap quand il file
      gear().pack(ctx, s, { x: -11.5, y: -42, u: 0.92, a: 0.14 + trail * 0.12 });
      tube(ctx, [[-12, -25], toward(-12, -25, arms[0], 6.5)], 5.5, sleeve(s, tint(col, 0.5), -0.2));
      parts().back(ctx, s, H, pale);
      // Les cheveux sur le dôme du drap.
      const HP = { H, skull: (c) => { c.beginPath(); c.arc(0, -34, 15, 0, TAU); }, browY: -41.6 };
      hairDo(ctx, s, HP, "back");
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
      coat(ctx, s, { clip: (c) => ghostPath(c, t, trail, speedW), x: 0.5, y: -23.5, w: 15.6, f: 8, sag: 2.4, y1: -8, u: 1, hem: 3.2 });
      gear().strap(ctx, s, [-14.5, -31.5, -5, -28, 3, -22.5, 8, -19, 4.5, -16, -1, -13, -13.5, -13.5], 2.3);
      const F = face(ctx, s, H.E, {
        kind: "ghost", lid: s.lid, skin: tint(col, 0.66), look: [s.gaze[0] * 0.6, s.gaze[1]], closed: s.sleep,
        cheeks: [[1.2, -30.2, 2, 1.1], [12.8, -30.2, 2.2, 1.2]], blush: 0.35, mouth: H.mouth, ink: "#2b1630",
      });
      if (!F) {
        if (s.open > 0.1 || s.sleep) { oval(ctx, 7.6, -27, 1.4 + s.open * 0.6, 1.5 + s.open * 1.8); ctx.fillStyle = "#2b1630"; ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(7.6, -28.2, 1.8, 0.25 * Math.PI, 0.75 * Math.PI); ctx.lineWidth = 0.9; ctx.strokeStyle = "#2b1630"; ctx.stroke(); }
      }
      // Sa bouche est minuscule : des détails à sa taille.
      mouthDo(ctx, s, F, { a: [6.3, -26.9], b: [8.9, -26.9], c: [7.6, -25.6], k: 0.62, mid: 0.5, mole: [10, -28.4] });
      gear().neck(ctx, s, { x: 0.5, y: -23.5, w: 17, f: 8, sag: 2.4, u: 1.25, clip: (c) => ghostPath(c, t, trail, speedW) });
      hairDo(ctx, s, HP, "front");
      parts().front(ctx, s, H, pale);
      hat(ctx, s.look, { x: 0.5, y: -49, w: 27, ear: [-10.5, -37], mouth: [7.6, -28] }, t);
      const hand = toward(12.5, -23, arms[1], 6.5);
      gripAt(ctx, hand);
      if (s.drink) cup(ctx, s, hand[0], hand[1] + 0.4, -s.sip * 0.9 - tilt - spin);
      tube(ctx, [[12.5, -23], hand], 5.5, sleeve(s, pale));
      if (flips(s)) finger(ctx, s, hand[0], hand[1] - 1, pale, 1.6);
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
    // Ses oreilles de chat, sauf si on lui en a choisi d'autres (de même pour le nez et la queue).
    const H = { x: 2, y: -26, rx: 10.6, ry: 9.6, E: [[3.8, -27.4, 2.3, 2.8], [9.4, -27.4, 2.7, 3.1]], mouth: [12.4, -20.2, 1.8] };
    const own = { ears: !s.look.o, nose: !s.look.n };
    // Les cheveux d'un chat : moins de volume, ils restent entre ses oreilles (qui passent devant ce qui est derrière).
    const HP = { H, skull: (c) => { c.beginPath(); c.ellipse(2, -26, 10.6, 9.6, 0, 0, TAU); }, browY: -31.4, vol: 0.8 };
    hairDo(ctx, s, HP, "back");
    if (own.ears) { ear(-4, -33.5, -0.35 - ears, tint(col, -0.15)); ear(6.5, -34.5, 0.25 + ears * 0.8, col); }
    else parts().back(ctx, s, H, col);
    const tuft = (x, d) => { ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x + d * 3.4, -20.6); ctx.lineTo(x + d * 0.8, -20.8); ctx.lineTo(x + d * 2.6, -18.4); ctx.lineTo(x - d * 1.6, -19.2); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); edge(ctx, col, 1); };
    tuft(10.4, 1); tuft(-6.4, -1);
    ball(ctx, col, 2, -26, 10.6, 9.6, 0, 1.3);
    ctx.beginPath();
    ctx.moveTo(1.2, -35.3); ctx.lineTo(1.6, -32.6); ctx.moveTo(3.6, -35.6); ctx.lineTo(3.8, -32.4); ctx.moveTo(6, -35.2); ctx.lineTo(5.8, -32.8);
    ctx.moveTo(-6.5, -29); ctx.lineTo(-4.4, -28.4); ctx.moveTo(-6.8, -26.4); ctx.lineTo(-4.6, -26.2);
    ctx.lineWidth = 1.1; ctx.strokeStyle = alpha(dark, 0.75); ctx.stroke();
    ball(ctx, light, 10.2, -21.6, 3.9, 2.8, 0, 0.8);
    const F = face(ctx, s, H.E, {
      iris: "#bfe03f", kind: "slit", lid: s.lid, skin: col, look, size: 0.82, closed: s.sleep,
      cheeks: [[2, -23.2, 2, 1.1], [14.8, -24.4, 1.3, 0.9]], blush: 0, mouth: H.mouth, ink: "#4a2230",
    });
    if (own.nose) { ctx.beginPath(); ctx.moveTo(11.6, -23.6); ctx.lineTo(14, -23.6); ctx.lineTo(12.8, -22.2); ctx.closePath(); ctx.fillStyle = "#ef7f9b"; ctx.fill(); }
    if (!F && open > 0.15) {
      ctx.beginPath(); ctx.moveTo(10.4, -20.8); ctx.quadraticCurveTo(12, -20.8 + 3.6 * open, 13.8, -20.8); ctx.closePath(); ctx.fillStyle = "#5a1a2a"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(11, -20.8); ctx.lineTo(11.4, -19.5); ctx.lineTo(11.8, -20.8); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill();
    } else if (!F) {
      ctx.beginPath(); ctx.moveTo(12.8, -22.2); ctx.lineTo(12.8, -21.2); ctx.moveTo(10.8, -20.6); ctx.quadraticCurveTo(11.8, -19.6, 12.8, -21.2); ctx.quadraticCurveTo(13.8, -19.6, 14.6, -20.8);
      ctx.lineWidth = 0.7; ctx.strokeStyle = "#4a2230"; ctx.stroke();
    }
    mouthDo(ctx, s, F, { a: [10.8, -20.6], b: [14.6, -20.8], c: [12.7, -19.3], k: 0.55, mid: 0.5, mole: [15.6, -19.6] });
    if (own.nose) {
      ctx.beginPath(); ctx.moveTo(13, -22); ctx.lineTo(20, -23.6); ctx.moveTo(13, -21.2); ctx.lineTo(20.2, -21); ctx.moveTo(12.8, -20.4); ctx.lineTo(19.4, -18.6);
      ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
    }
    hairDo(ctx, s, HP, "front");
    parts().front(ctx, s, H, col);
    hat(ctx, s.look, { x: 2, y: -35.4, w: 21, ear: [-5.5, -27.5], mouth: [12.4, -20.6] }, s.t);
  }
  function paw(ctx, x, y, ang, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ball(ctx, fill, 1.3, 0.4, 3.2, 2.1, 0, 1);
    ctx.beginPath(); ctx.moveTo(2.4, -0.6); ctx.lineTo(2.6, 1.4); ctx.moveTo(3.6, -0.3); ctx.lineTo(3.8, 1.3); ctx.lineWidth = 0.4; ctx.strokeStyle = "rgba(0,0,0,.3)"; ctx.stroke();
    ctx.restore();
  }
  const minou = {
    name: "Le Minou", short: "Minou", size: 1.32,
    back: minouBack,
    top: (s) => (s.pose === "sit" ? 54 : 51),
    draw(ctx, s, col) {
      const t = s.t, sp = s.speed, light = tint(col, 0.58), dark = tint(col, -0.38);
      let L = [{ a: 0.12, k: 0.45, f: 0.15 }, { a: 0.18, k: 0.45, f: 0.15 }];
      let A = [{ a: -0.15, e: 0.5 }, { a: 0.2, e: 0.6 }];
      let lean = 0.04, head = 0, hipY = null, hipX = 0, tail = { a: -2.3, curl: -0.13, amp: 0.15, sp: 2.4 }, ears = 0, look = s.gaze;
      if (s.pose === "walk") {
        // Pas de loup, à quatre pattes ou presque ; on s'y met en douceur quand on ralentit.
        const th = s.dist / 36 * TAU, w = clamp(sp * 3, 0, 1);
        [Math.PI, 0].forEach((ph, i) => {
          const q = th + ph;
          L[i] = { a: mix(L[i].a, 0.3 + 0.55 * Math.sin(q) * sp, w), k: mix(L[i].k, 0.75 + 0.6 * pos(Math.cos(q)) * sp, w), f: mix(L[i].f, 0.55, w) };
          A[i] = { a: mix(A[i].a, 1.05 + 0.15 * Math.sin(q) * sp, w), e: mix(A[i].e, 1.15, w) };
        });
        lean = 0.3 * sp + 0.04; head = -0.22 * sp; tail = { a: -2.2, curl: -0.14, amp: 0.22, sp: 4 }; look = [mix(look[0], 0.5, w), look[1]];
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
        lean = side * 0.1; head = Math.sin(b) * 0.12; tail = { a: -2.3, curl: -0.12, amp: 0.45, sp: 6 };
        const dn = danceOf(s), n = tick(s);
        if (dn === 1) {
          // Le robot : debout bien droit, les pattes en équerre, la tête qui pivote d'un coup, la queue raide.
          A = [[{ a: -1.57, e: -1.57 }, { a: -0.15, e: 0 }, { a: -1.57, e: 0 }, { a: -0.15, e: 0 }][n], [{ a: 0.15, e: 0 }, { a: 1.3, e: 0.75 }, { a: 1.57, e: 0 }, { a: 1.57, e: -1.57 }][n]];
          L = [{ a: 0, k: 0, f: 0 }, { a: 0.05, k: 0, f: 0 }];
          lean = 0; head = [0.12, -0.12, 0, -0.2][n]; ears = 0.1; tail = { a: -2.6, curl: 0, amp: 0, sp: 0 };
          look = [[0.6, 0], [-0.2, 0], [0.5, 0.4], [0.4, -0.6]][n];
        } else if (dn === 2) {
          // Le disco : la patte pointée vers le ciel, l'autre sur la hanche ; les hanches qui roulent, la queue en S.
          const up = swap(s) === 0, h = Math.sin(b / 2);
          A = up ? [{ a: -2.2, e: 0.1 }, { a: 0.35, e: 0.5 }] : [{ a: -0.6, e: 1.4 }, { a: 0.55, e: 0.15 }];
          L = [{ a: 0.05 + 0.15 * h, k: 0.2 + 0.3 * pos(h), f: 0.1 }, { a: 0.15 - 0.15 * h, k: 0.2 + 0.3 * pos(-h), f: 0.1 }];
          lean = h * 0.16; head = up ? -0.18 : 0.14; tail = { a: -2.0, curl: -0.25 * h, amp: 0.3, sp: 4 };
          look = up ? [0.5, -0.7] : [0.4, 0.6];
        } else if (dn === 3) {
          // La rave : une patte qui pompe derrière les oreilles, l'autre qui cogne devant (jamais sur le museau), petits bonds.
          const p = pump(s);
          A = [{ a: 2.95 - p * 0.75, e: 0.2 }, { a: 1.25 + p * 0.45, e: 0.1 }];
          L = [{ a: 0.1, k: 0.2 + 0.5 * (1 - p), f: 0.2 }, { a: 0.15, k: 0.2 + 0.5 * (1 - p), f: 0.2 }];
          lean = 0; head = Math.sin(b) * 0.08; ears = 0.25 * p; tail = { a: -2.5, curl: -0.1, amp: 0.6, sp: 12 };
        }
        const V = moveArms(s);
        if (V) { A = [{ a: V[0], e: V[1] }, { a: V[2], e: V[3] }]; head = moveHead(s); lean = 0; }
        const LG = moveLegs(s);
        if (LG) L = [{ a: LG[0], k: LG[1], f: 0.1 }, { a: LG[2], k: LG[3], f: 0.1 }];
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
      if (waving(s)) A[1] = saluting(s) ? { a: mix(0.4, 2.25, saluting(s)), e: 1.65 * saluting(s) } : { a: 1.35, e: 0.45 + 0.3 * wag(s) };

      const legs = L.map((l, i) => chain(i ? 2.4 : -2.4, 0, l.a, 6.6, l.a - l.k, 6.6));
      if (hipY === null) hipY = -Math.max(legs[0][2][1], legs[1][2][1]) - 2.4;
      ctx.save(); ctx.translate(hipX, hipY);
      ctx.save(); ctx.rotate(lean * 0.5);
      if (s.look.q) parts().tail(ctx, s, { x: -6.2, y: -3, a: tail.a }, col);
      else {
        const tp = [[-6.2, -3]];
        for (let i = 0; i < 9; i++) { const p = tp[i]; tp.push(toward(p[0], p[1], tail.a + tail.curl * i + tail.amp * Math.sin(t * tail.sp - i * 0.6), 2.7)); }
        taper(ctx, tp, 4.4, 2.6, col, dark);
      }
      ctx.restore();
      ctx.save(); ctx.rotate(lean);
      const fa = chain(-1.5, -13.5, A[0].a, 5.6, A[0].a + A[0].e, 5.2);
      tube(ctx, fa, 3.6, sleeve(s, tint(col, -0.2), -0.2)); ball(ctx, tint(light, -0.12), fa[2][0], fa[2][1], 2.1, 1.9);
      ctx.restore();
      legs.forEach((leg, i) => { tube(ctx, leg, 4.3, i ? col : tint(col, -0.2)); paw(ctx, leg[2][0], leg[2][1], L[i].f, i ? light : tint(light, -0.12)); });
      ctx.save(); ctx.rotate(lean);
      // Un petit sac à sa taille ; à quatre pattes, il remonte sur le haut du dos avec le corps.
      gear().wings(ctx, s, { x: -4, y: -13.5, u: 0.6, a: 0.05 });   // de petites ailes de chat, entre les épaules
      gear().pack(ctx, s, { x: -4.6, y: -17.5, u: 0.56, a: 0.06 });
      oval(ctx, 0, -8.5, 7.6, 10); ctx.fillStyle = gloss(ctx, col, 0, -8.5, 10); ctx.fill();
      ctx.save(); ctx.clip();
      spot(ctx, 2.8, -6.5, 4.3, 7, light);
      ctx.beginPath(); for (const y of [-14, -10, -6]) { ctx.moveTo(-8, y); ctx.quadraticCurveTo(-4.5, y + 1.2, -3.2, y + 3); }
      ctx.lineWidth = 1.3; ctx.strokeStyle = alpha(dark, 0.7); ctx.stroke();
      ctx.restore();
      oval(ctx, 0, -8.5, 7.6, 10); edge(ctx, col, 1.2);
      coat(ctx, s, { clip: (c) => oval(c, 0, -8.5, 7.6, 10), x: 1.4, y: -16.8, w: 7.4, f: 6.4, sag: 1.4, y1: 0.4, u: 0.62, neck: { x: 2, y: -17.2, w: 8.8, f: 6.4, u: 0.7 } });
      gear().strap(ctx, s, [-6, -14.5, 2.5, -15.5, 5.2, -10.5, 6.6, -5, 2.6, -3, -1.5, -1.5, -5.6, -4], 2.1);
      ctx.save(); ctx.translate(1, -16); ctx.rotate(head); ctx.translate(-1, 16);
      catHead(ctx, s, col, light, dark, ears, look, s.open);
      ctx.restore();
      // Sous le menton, par-dessus le bas de la tête : la tête et le torse sont deux formes, la gorge est entre les deux.
      gear().neck(ctx, s, { x: 2, y: -17.6, w: 10, f: 6.4, sag: 1.6, u: 0.85, clip: (c) => { oval(c, 0, -8.5, 7.6, 10); c.ellipse(2, -26, 10.6, 9.6, 0, 0, TAU); } });
      const na = chain(1.8, -13.5, A[1].a, 5.6, A[1].a + A[1].e, 5.2);
      tube(ctx, na, 3.8, sleeve(s, col));
      gripAt(ctx, na[2]);
      if (s.drink) cup(ctx, s, na[2][0], na[2][1] + 0.4, -s.sip * 0.9 - lean);
      if (flips(s)) finger(ctx, s, na[2][0], na[2][1], light, 1.4); else ball(ctx, light, na[2][0], na[2][1], 2.2, 2);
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
    if (s.pose === "dance") {
      const b = s.beat, dn = danceOf(s);
      g.sx = 1 + 0.13 * Math.sin(b); g.sy = 1 - 0.13 * Math.sin(b); g.tip = Math.sin(b / 2) * 6; g.hop = Math.abs(Math.sin(b / 2)) * 3;
      // Le robot : la goutte se fige en paliers, la pointe claque d'un côté à l'autre.
      if (dn === 1) { const n = tick(s); g.sx = [1, 1.04, 1, 1.04][n]; g.sy = [1, 0.96, 1, 0.96][n]; g.tip = [0, -5, 0, 5][n]; g.hop = 0; g.lean = ROBOT_TILT[n]; }
      // Le disco : elle roule des hanches, la pointe dessine un grand balancier.
      else if (dn === 2) { g.sx = 1 + 0.05 * Math.sin(b); g.sy = 1 - 0.05 * Math.sin(b); g.tip = Math.sin(b / 2) * 9; g.lean = Math.sin(b / 2) * 0.14; g.hop = 0; }
      // La rave : de grands bonds élastiques, étirée en l'air, écrasée en retombant.
      else if (dn === 3) { const p = pump(s); g.hop = p * 7; g.sy = 0.82 + 0.3 * p; g.sx = 1.14 - 0.2 * p; g.tip = Math.sin(b * 2) * 2; }
    }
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
    back: gloopBack,
    float: (s) => gloopGait(s).hop,
    top: (s) => 44 * gloopGait(s).sy + (s.pose === "sit" ? SEAT : 0),
    draw(ctx, s, col) {
      const t = s.t, g = gloopGait(s);
      let arms = [-0.95, 0.95], armLen = 5;
      if (s.pose === "dance") {
        arms = [-2.3 + Math.sin(t * 6) * 0.4, 2.2 + Math.sin(t * 6 + 1) * 0.4]; armLen = 7;
        const dn = danceOf(s);
        // Ses petits bras de goutte s'étirent pour faire les poses.
        if (dn === 1) { arms = [...ROBOT_ARMS[tick(s)]]; armLen = 7.5; }
        else if (dn === 2) { arms = swap(s) === 0 ? [-0.8, 2.7] : [-2.6, 0.6]; armLen = 9; }
        else if (dn === 3) { const p = pump(s); arms = [-2.9 + p * 0.75, 2.9 - p * 0.75]; armLen = 7.5; }
      }
      { const V = moveArms(s); if (V) { arms = [V[0] + V[1] * 0.5, V[2] + V[3] * 0.5]; armLen = 8; } }
      if (s.jump?.stage === "air") { arms = [-2.2, 2.2]; armLen = 6; }
      if (s.pose === "climb") { const r = reach(s); arms = [-2.6 + 0.3 * r[0], 2.6 + 0.3 * r[1]]; armLen = 7; }
      if (s.pose === "talk") { arms[1] = 1.2 + Math.sin(t * 4) * 0.4; armLen = 6.5; }
      if (s.pose === "sleep") armLen = 0;
      if (s.drink) { arms[1] = mix(1.3 + s.sip * 0.6, 2.5, s.cheer); armLen = 7; }
      if (waving(s)) { arms[1] = saluting(s) ? mix(0.4, 3.25, saluting(s)) : 2.1 + 0.5 * wag(s); armLen = 7; }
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
      const H = { x: g.tip * 0.25, y: -20, rx: 15, ry: 21, E: [[4.6, -21.5, 3.5, 4.1], [12.2, -21.5, 4, 4.6]], mouth: [8.8, -13.4, 2.4] };
      parts().tail(ctx, s, { x: -18.5, y: -7, a: -1.8 }, col);
      // Le sac épouse la pente de la goutte.
      gear().wings(ctx, s, { x: -12.5, y: -25, u: 0.85, a: 0.2 });   // plantées dans la pente de la goutte
      gear().pack(ctx, s, { x: -13.5, y: -35, u: 0.84, a: 0.24 });
      if (armLen) tube(ctx, [[-16, -9], toward(-16, -9, arms[0], armLen)], 4.2, sleeve(s, tint(col, -0.25), -0.2));
      parts().back(ctx, s, H, col);
      // Les cheveux : un dôme rond qui avale la pointe de la goutte (collée à la pointe, la calotte ferait un cône), et
      // suit ses écrasements et son balancement.
      const dome = { x: g.tip * 0.55, y: -28.5, rx: 15.5, ry: 15.5 };
      const HP = { H: dome, skull: (c) => { c.beginPath(); c.ellipse(dome.x, dome.y, dome.rx, dome.ry, 0, 0, TAU); }, browY: -28, vol: 0.85 };
      hairDo(ctx, s, HP, "back");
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
      coat(ctx, s, { clip: (c) => dropPath(c, g.tip), x: 0, y: -9.4, w: 20, f: 10, sag: 2.2, y1: 0.2, u: 0.85, neck: { x: 0, y: -8.4, w: 19.6, f: 10, u: 0.9 } });
      gear().strap(ctx, s, [-14.5, -31.5, -6, -29.5, -3.6, -21, -2.2, -12, -5.4, -6.5, -10, -3.8, -17.5, -6.5], 2.6);
      ctx.beginPath(); ctx.ellipse(-8.5, -24, 4, 9.5, 0.5, Math.PI * 1.05, Math.PI * 1.62); ctx.lineWidth = 2.2; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineCap = "round"; ctx.stroke();
      spot(ctx, -12.5, -14, 1.3, 1.3, "rgba(255,255,255,.8)");
      spot(ctx, g.tip * 0.8 + 1, -39, 1, 1.6, "rgba(255,255,255,.7)", 0.3);
      const F = face(ctx, s, H.E, {
        iris: "#1b1430", size: 0.62, lid: s.lid, skin: tint(col, 0.15), look: s.gaze, closed: s.sleep, brow: { k: 0.9 },
        cheeks: [[1.2, -15.4, 2.3, 1.2], [16, -15.6, 2, 1.1]], blush: 0.4, mouth: H.mouth, ink: "#2a1630",
      });
      ctx.lineCap = "round"; ctx.lineWidth = 1; ctx.strokeStyle = "#2a1630";
      if (!F) {
        if (s.open > 0.15) { oval(ctx, 8.8, -12.5, 2.4, 0.8 + 2 * s.open); ctx.fillStyle = "#3a1028"; ctx.fill(); ctx.stroke(); }
        else if (s.sleep || s.sip > 0.3) { oval(ctx, 8.8, -12.5, 1, 0.9); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(8.8, -14.4, 2.6, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke(); }
      }
      mouthDo(ctx, s, F, { a: [6.8, -12.75], b: [10.8, -12.75], c: [8.8, -10.9], k: 0.75, mid: 0.5, mole: [12, -14] });
      // Pas de cou : l'objet passe juste sous la bouche, là où la goutte s'élargit.
      gear().neck(ctx, s, { x: 0, y: -10.2, w: 23, f: 10, sag: 2.4, u: 0.9, drop: 7.5, clip: (c) => dropPath(c, g.tip) });
      hairDo(ctx, s, HP, "front");
      parts().front(ctx, s, H, col);
      // Le chapeau suit le haut de la goutte sans s'écraser avec elle.
      ctx.save(); ctx.scale(1 / g.sx, 1 / g.sy);
      hat(ctx, s.look, { x: g.tip * 0.8 * g.sx, y: -41.5 * g.sy, w: 21, ear: [-7 * g.sx, -30 * g.sy], mouth: [8.8 * g.sx, -14 * g.sy] }, t);
      ctx.restore();
      if (armLen) {
        const e = toward(17, -9, arms[1], armLen);
        gripAt(ctx, e);
        if (s.drink) {
          ctx.save(); ctx.translate(e[0], e[1]); ctx.scale(1 / g.sx, 1 / g.sy);
          cup(ctx, s, 0, 0.4, -s.sip * 0.9 - g.lean);
          ctx.restore();
        }
        tube(ctx, [[17, -9], e], 4.6, sleeve(s, col));
        if (flips(s)) finger(ctx, s, e[0], e[1] - 1, col, 1.6);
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
        // T_T, et la bouche qui tombe (un arc à l'envers), pas le zigzag qui fait grimace.
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(M - 0.6, -38.2, 2.6, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); break;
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
    else if (look.e >= 2 && lid < 0.8) {
      // Yeux d'animaux, en pictos : fentes de chat, gros points de chien, lapin rouge, souris, chèvre, hibou.
      ctx.beginPath();
      for (const x of [L, R]) {
        if (look.e === 2) { ctx.moveTo(x, Y - 3.2); ctx.quadraticCurveTo(x + 1.5, Y, x, Y + 3.2); ctx.quadraticCurveTo(x - 1.5, Y, x, Y - 3.2); }
        else if (look.e === 3) { ctx.moveTo(x + 2.2, Y); ctx.arc(x, Y, 2.2, 0, TAU); }
        else if (look.e === 4) ctx.roundRect(x - 1.4, Y - 2.6, 2.8, 5.2, 1.3);
        else if (look.e === 5) { ctx.moveTo(x + 1.3, Y); ctx.arc(x, Y, 1.3, 0, TAU); }
        else if (look.e === 6) ctx.roundRect(x - 2.2, Y - 0.8, 4.4, 1.6, 0.8);
        else { ctx.moveTo(x + 2.3, Y); ctx.arc(x, Y, 2.3, 0, TAU); ctx.moveTo(x + 0.9, Y); ctx.arc(x, Y, 0.9, 0, TAU, true); }
      }
      if (look.e === 4) { ctx.fillStyle = ctx.shadowColor = "#ff5c7a"; }
      ctx.fill("evenodd");
      ctx.fillStyle = ctx.shadowColor = glow;
    } else {
      // Malicieux : le haut des barres est coupé.
      const h = Math.min(5.4 * (1 - lid) + 0.6, look.e === 1 ? 3.8 : 6);
      bars(h, look.e === 1 ? 3 - h / 2 : 0);
    }
    if (em < 0) {
      if (face === "talk") { for (let i = 0; i < 6; i++) { const hh = 0.8 + Math.abs(Math.sin(t * 17 + i * 1.3)) * 3.2 * (s.open > 0.1 ? 1 : 0.2); ctx.fillRect(-3.4 + o + i * 1.5, -40 - hh / 2, 0.9, hh); } }
      else if (face === "glug") { ctx.lineWidth = 0.6; for (let i = 0; i < 3; i++) { const u = (t * 1.5 + i / 3) % 1; ctx.beginPath(); ctx.arc(1 + o + Math.sin(u * 9) * 1.2, -38.6 - u * 3, 0.7, 0, TAU); ctx.stroke(); } }
      else if (face !== "sleep") smile();
    }
    // Les sourcils et le détail de la bouche choisis (tete.js), en pictos lumineux sur l'écran.
    if (look.sb && em !== 6) headKit()?.brows(ctx, s, [[L, Y, 1.5, 2.6], [R, Y, 1.5, 2.6]], { color: glow, k: 1.3, lift: -0.6, emo: em === 3 ? -1 : em === 5 ? 2 : 0, soft: face === "sleep" });
    if (look.bo && ((em < 0 && (face === "smile" || face === "talk")) || look.bo === 6)) headKit()?.mouth(ctx, s, { a: [0, -40.4], b: [4, -40.4], c: [2, -38.5], k: 0.75, mid: 0.5, glow, open: face === "talk" ? 1 : 0, mole: [5.4, -41.6] });
    ctx.restore();
  }
  function claw(ctx, x, y, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-a);
    ctx.beginPath(); ctx.moveTo(-0.6, 0.4); ctx.lineTo(-1.6, 3); ctx.moveTo(0.6, 0.4); ctx.lineTo(1.6, 3);
    ctx.lineCap = "round"; ctx.lineWidth = 2.2; ctx.strokeStyle = "#2a2e38"; ctx.stroke(); ctx.lineWidth = 1; ctx.strokeStyle = "#8a92a2"; ctx.stroke();
    ball(ctx, "#5c6474", 0, 0, 1.7, 1.7, 0, 0.9);
    ctx.restore();
  }
  const bidule = {
    back: biduleBack,
    name: "Le Bidule", short: "Bidule", size: 1.25,
    top: () => 64,
    draw(ctx, s, col) {
      // L'écran prend la couleur des yeux choisie.
      const ec = window.WorldParts?.iris?.(s.look), t = s.t, sp = s.speed, metal = "#aeb6c4", glow = ec ? tint(ec, 0.3) : "#7dffd2", sit = s.pose === "sit";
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
        const dn = danceOf(s), m = tick(s);
        // Le robot, pour un robot : la vraie, en saccades, la tête qui pivote d'un cran, l'antenne figée, des yeux carrés.
        if (dn === 1) {
          A = [[{ a: -1.57, e: -1.57 }, { a: -0.1, e: 0 }, { a: -1.57, e: 0 }, { a: -0.1, e: -0.1 }][m], [{ a: 0.1, e: 0 }, { a: 1.57, e: 1.57 }, { a: 1.57, e: 0 }, { a: 1.57, e: -1.57 }][m]];
          head = [0.22, -0.22, 0, 0.1][m]; lean = 0; spin = m * 0.4; ant = [0.4, -0.4, 0, 0][m]; face = "smile";
        } else if (dn === 2) {
          // Le disco : la pince pointée vers le ciel puis vers le sol, la roue qui va et vient sous lui.
          const up = swap(s) === 0;
          A = up ? [{ a: -2.5, e: 0.05 }, { a: 0.35, e: 0.5 }] : [{ a: -0.4, e: 1.6 }, { a: 0.5, e: 0.2 }];
          head = up ? -0.16 : 0.12; lean = Math.sin(s.beat / 2) * 0.12; spin = Math.sin(s.beat / 2) * 2.4; face = "happy";
        } else if (dn === 3) {
          // La rave : les bras qui pompent, il rebondit sur son amortisseur, l'antenne qui fouette, les réacteurs qui crachotent.
          const p = pump(s);
          A = [{ a: 2.95 - p * 0.75, e: 0.15 }, { a: 2.95 - p * 0.75, e: -0.15 }];
          head = Math.sin(s.beat) * 0.06; lean = 0; susp = 2.6 * (1 - p); ant = Math.sin(s.t * 24) * 0.4; spin = s.t * 4; face = "happy"; flame = p > 0.85 ? 0.3 : 0;
        }
      }
      { const V = moveArms(s); if (V) { A = [{ a: V[0], e: V[1] }, { a: V[2], e: V[3] }]; head = moveHead(s); lean = 0; } }
      if (s.pose === "climb") { const r = reach(s); A = r.map((v) => ({ a: 1.95 + 0.3 * v, e: -0.1 + 0.3 * pos(-v) })); spin = s.climb; head = -0.1; }
      if (sit) A = [{ a: 0.6, e: 0.8 }, { a: 0.7, e: 0.9 }];
      if (s.pose === "talk") { face = "talk"; A[1] = { a: 0.6 + Math.sin(t * 3) * 0.3, e: 1.2 + Math.sin(t * 5) * 0.3 }; }
      if (s.sleep) face = "sleep";
      if (s.pose === "sleep") { head = 0.26; lean = 0.07; ant = 0.6; A = [{ a: -0.05, e: 0.1 }, { a: 0.05, e: 0.12 }]; }
      if (s.drink) { A[1] = { a: mix(0.45 + s.sip * 0.75, 2.0, s.cheer), e: mix(1.7 + s.sip * 0.6, 0.1, s.cheer) }; if (s.sip > 0.3) face = "glug"; }
      if (waving(s)) A[1] = saluting(s) ? { a: mix(0.4, 2.3, saluting(s)), e: 1.6 * saluting(s) } : { a: 1.5, e: 0.8 + 0.4 * wag(s) };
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
      parts().tail(ctx, s, { x: -9, y: -21, a: -1.75 }, col);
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
      // Le sac sur le dos du châssis, comme un cartable sur une boîte.
      gear().wings(ctx, s, { x: -8, y: -27.5, u: 0.8, a: 0 });   // fixées au dos du châssis
      gear().pack(ctx, s, { x: -7, y: -35, u: 0.7, a: 0.04 });
      // châssis
      ctx.beginPath(); ctx.roundRect(-9.5, -31, 19, 15, 4.5);
      const cg = ctx.createLinearGradient(-9, -31, 9, -16); cg.addColorStop(0, tint(col, 0.3)); cg.addColorStop(0.5, col); cg.addColorStop(1, tint(col, -0.35));
      ctx.fillStyle = cg; ctx.fill(); edge(ctx, col, 1.3);
      ctx.beginPath(); ctx.moveTo(-9.5, -23.5); ctx.lineTo(9.5, -23.5); ctx.lineWidth = 0.6; ctx.strokeStyle = alpha(tint(col, -0.6), 0.6); ctx.stroke();
      ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(-6.5, -21.2 + k * 1.7); ctx.lineTo(-2, -21.2 + k * 1.7); }
      ctx.lineWidth = 0.8; ctx.strokeStyle = tint(col, -0.45); ctx.stroke();
      for (const [x, y] of [[-7.4, -28.8], [7.4, -28.8]]) spot(ctx, x, y, 0.8, 0.8, tint(metal, -0.2));
      ball(ctx, Math.sin(t * 3) > 0 ? "#ff5c8a" : "#7a2440", 4.5, -19.6, 1.6, 1.6, 0, 0.8);
      coat(ctx, s, { clip: (c) => { c.beginPath(); c.roundRect(-9.5, -31, 19, 15, 4.5); }, x: 0, y: -30.4, w: 9.4, f: 3.6, sag: 1.2, y1: -16.8, u: 0.72, hem: 2, neck: { x: 0, y: -32.4, w: 8.8, f: 3.6, u: 0.78 } });
      gear().strap(ctx, s, [-9.8, -30.2, -3.5, -32, -1.6, -28, -0.8, -23, -1.4, -18.2, -5, -16.4, -9.4, -18], 2.4);
      ctx.beginPath(); ctx.roundRect(-2, -34.5, 4, 4.5, 1); ctx.fillStyle = gloss(ctx, metal, 0, -32, 3); ctx.fill(); edge(ctx, metal, 1);
      gear().neck(ctx, s, { x: 0, y: -30.8, w: 10.5, f: 3.6, sag: 1.4, u: 0.95, clip: (c) => { c.beginPath(); c.roundRect(-9.5, -31.6, 19, 15.6, 4.5); } });   // sur ses « épaules » : le haut du châssis
      // tête
      ctx.save(); ctx.translate(0, -33); ctx.rotate(head); ctx.translate(0, 33);
      const H = { x: 0, y: -44.5, rx: 12.5, ry: 10.5, E: [[-0.4, -45.6, 1.7, 2.8], [5.6, -45.6, 1.9, 3]], mouth: [2.6, -41, 2], frame: "#d9dee8" };
      parts().back(ctx, s, H, col);
      // Des cheveux sur une boîte : ils suivent ses coins arrondis, s'arrêtent au-dessus de l'écran, et l'antenne passe au travers.
      const HP = { H, skull: (c) => { c.beginPath(); c.roundRect(-12.5, -55, 25, 21, 5.5); }, browY: -51.6, vol: 0.9 };
      hairDo(ctx, s, HP, "back");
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
      hairDo(ctx, s, HP, "front");
      parts().front(ctx, s, H, col);
      hat(ctx, s.look, { x: 0, y: -55, w: 27, ear: [-12.5, -44.5], mouth: [2, -41] }, t);
      ctx.restore();
      const near = chain(6, -27.5, A[1].a, 6, A[1].a + A[1].e, 5.5);
      tube(ctx, near, 2.6, metal);
      ball(ctx, metal, near[1][0], near[1][1], 1.4, 1.4, 0, 0.7);
      gripAt(ctx, near[2]);
      if (s.drink) cup(ctx, s, near[2][0], near[2][1] + 0.8, -s.sip * 0.9 - lean);
      if (flips(s)) finger(ctx, s, near[2][0], near[2][1], metal, 1.45); else claw(ctx, ...near[2], A[1].a + A[1].e);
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
    // Ses oreilles de chat, sauf si on lui en a choisi d'autres (de même pour le nez).
    const H = { x: 0, y: 0, rx: 12, ry: 10.6, E: [[-1.6, -0.6, 3, 3.7], [6.4, -0.6, 3.6, 4.3]], mouth: [4.4, 5.2, 1.8] };
    const flick = o.ears || 0;
    // Sa grosse tête ronde : des cheveux légers, entre les oreilles ; sa mèche à elle disparaît sous une coiffure.
    const HP = { H, skull: (c) => { c.beginPath(); c.ellipse(0, 0, 12, 10.6, 0, 0, TAU); }, browY: -7.2, vol: 0.8 };
    hairDo(ctx, s, HP, "back");
    if (!s.look.o) { ear(-5.8, -8.2, -0.32 - flick, tint(fur, -0.1)); ear(5.2, -9, 0.3 + flick * 0.5, fur); }
    else parts().back(ctx, s, H, fur);
    if (!HAT_COVER.has(s.look.h) && !s.look.hr) {
      ctx.beginPath(); ctx.moveTo(-1.6, -9.6); ctx.quadraticCurveTo(-0.6, -14.6, 2.6, -14); ctx.quadraticCurveTo(0.6, -12.8, 1.4, -9.8); ctx.closePath();
      ctx.fillStyle = fur; ctx.fill(); edge(ctx, fur, 1);
    }
    oval(ctx, 0, 0, 12, 10.6); ctx.fillStyle = gloss(ctx, fur, 0, 0, 12); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 5.2, 5.4, 6.6, 4.6, white); ctx.restore();
    oval(ctx, 0, 0, 12, 10.6); edge(ctx, fur, 1.3);
    spot(ctx, -5, -5.5, 3, 1.8, "rgba(255,255,255,.45)", -0.5);
    if (!s.look.n) { ctx.beginPath(); ctx.moveTo(3.4, 2.6); ctx.lineTo(5.4, 2.6); ctx.lineTo(4.4, 3.8); ctx.closePath(); ctx.fillStyle = "#ff7fa3"; ctx.fill(); }
    const F = face(ctx, s, H.E, {
      kind: "kawaii", iris: tint(col, -0.05), lid: s.lid, skin: fur, closed: o.closed || s.sleep, happy: o.happy, look: o.look || s.gaze,
      cheeks: [[-3.8, 4.6, 2.5, 1.4], [10, 4.8, 2.6, 1.5]], blush: 0.5, mouth: H.mouth, ink: "#5a2a3a", brow: { lift: -1.3, k: 0.85 },
    });
    const open = o.open || 0;
    ctx.lineCap = "round"; ctx.lineWidth = 0.8; ctx.strokeStyle = "#5a2a3a";
    if (!F && open > 0.15) {
      ctx.beginPath(); ctx.moveTo(2.6, 4.6); ctx.quadraticCurveTo(4.4, 4.6 + 4 * open, 6.2, 4.6); ctx.closePath(); ctx.fillStyle = "#8a2448"; ctx.fill();
      spot(ctx, 4.4, 4.9 + 1.6 * open, 1, 0.6, "#ff8fb0");
    } else if (!F) { ctx.beginPath(); ctx.moveTo(2.4, 4.3); ctx.quadraticCurveTo(3.4, 5.7, 4.4, 4.4); ctx.quadraticCurveTo(5.4, 5.7, 6.4, 4.3); ctx.stroke(); }
    if (o.lick && !F) spot(ctx, 4.6, 5.6 + o.lick * 1.2, 1.2, 0.8 + o.lick * 0.8, "#ff7fa3");
    else mouthDo(ctx, { ...s, open }, F, { a: [2.4, 4.3], b: [6.4, 4.3], c: [4.4, 6], k: 0.6, mid: 0.5, mole: [7.6, 3.4] });
    if (!s.look.n) {
      ctx.beginPath(); ctx.moveTo(10.6, 2.6); ctx.lineTo(15, 1.8); ctx.moveTo(10.8, 3.8); ctx.lineTo(15.2, 4.2); ctx.moveTo(-7.4, 3); ctx.lineTo(-10.6, 2.4);
      ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(90,60,80,.55)"; ctx.stroke();
    }
    hairDo(ctx, s, HP, "front");
    parts().front(ctx, s, H, fur);
    hat(ctx, s.look, { x: 0.5, y: -10.4, w: 22, ear: [-9.5, -0.5], mouth: [4.4, 4.6] }, s.t);
    ctx.restore();
  }
  function bell(ctx, x, y, sw) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    ball(ctx, "#ffd04a", 0, 1.6, 1.9, 1.9, 0, 0.9);
    ctx.beginPath(); ctx.moveTo(-1.2, 1.9); ctx.lineTo(1.2, 1.9); ctx.lineWidth = 0.5; ctx.strokeStyle = "#8a5a10"; ctx.stroke();
    spot(ctx, 0, 2.7, 0.5, 0.5, "#6a4008");
    ctx.restore();
  }
  // Sa queue blanche au bout, ou celle choisie dans l'apparence.
  function mochiTail(ctx, s, x, y, f, fur) {
    if (s.look.q) return parts().tail(ctx, s, { x, y, a: f(0) }, fur);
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
    let tail = { a: -2.4, curl: -0.12, amp: 0.18, sp: 3 }, headTilt = Math.sin(t * 0.9) * 0.05, ears = t % 5.3 < 0.18 ? 0.35 : 0;
    if (s.pose === "walk") { tail = { a: -2.3, curl: -0.13, amp: 0.28, sp: 7 }; headTilt = -Math.sin(th * 2) * 0.04 * sp; }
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
    mochiTail(ctx, s, -14, -15, (i) => tail.a + tail.curl * i + tail.amp * Math.sin(t * tail.sp - i * 0.7), fur);
    const pawLeg = (x, y, l, fill, pf) => { const e = toward(x, y, l.a, l.len); tube(ctx, [[x, y], e], 4.6, fill); ball(ctx, pf, e[0] + 0.6, e[1] + 0.2, 2.7, 1.9, 0, 1); };
    pawLeg(-9, -9, legs.fb, tint(fur, -0.15), tint(white, -0.08));
    pawLeg(4.5, -9, legs.ff, tint(fur, -0.15), tint(white, -0.08));
    ctx.save(); ctx.translate(-2, -13); ctx.scale(sx, sy);
    oval(ctx, 0, 0, 13, 8.8); ctx.fillStyle = gloss(ctx, fur, 0, 0, 13); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 8.5, 4, 5.5, 5, white); spot(ctx, 0, 7.5, 12, 3, alpha(tint(fur, -0.45), 0.2)); ctx.restore();
    oval(ctx, 0, 0, 13, 8.8); edge(ctx, fur, 1.3);
    // À quatre pattes, le haut devient un manteau de chien : de son cou à sa croupe, le ventre à l'air.
    coat(ctx, s, { clip: (c) => oval(c, 0, 0, 13, 8.8), x: 6.4, y: -0.6, a: Math.PI / 2, w: 8.8, sag: 1.4, y1: 16.4, u: 0.62, zip: false, neck: { x: 8.4, y: -1.8, w: 5, f: 10, a: 0.55, u: 0.62 } });
    ctx.restore();
    // À quatre pattes, un petit sac debout sur son dos, penché en arrière, sanglé autour du poitrail.
    gear().wings(ctx, s, { x: 0.5, y: -21.5, u: 0.62, a: 0.25 });   // sur son dos de chat à quatre pattes, levées vers l'arrière
    gear().pack(ctx, s, { x: -2.6, y: -35, u: 0.46, a: -0.18 });
    gear().strap(ctx, s, [-4.6, -21.6, 0.4, -16.5, -0.6, -8], 2);
    pawLeg(-6.5, -8, legs.nb, fur, white);
    pawLeg(7, -8, legs.nf, fur, white);
    // Son collier rose et son grelot, sauf si on lui a mis autre chose au cou.
    if (!s.look.k) {
      ctx.beginPath(); ctx.moveTo(2.8, -16.2); ctx.quadraticCurveTo(6.2, -12.4, 9.6, -12.8); ctx.lineWidth = 2.4; ctx.strokeStyle = "#ff4f7b"; ctx.lineCap = "round"; ctx.stroke();
    } else gear().neck(ctx, s, { x: 6.2, y: -14.6, w: 4, f: 7.6, sag: 1.8, u: 0.85, a: 0.55 });
    mochiHead(ctx, 10, -22.5, s, fur, col, { tilt: headTilt - s.sip * 0.15, ears, look });
    if (!s.look.k) bell(ctx, 7.6, -11.2, Math.sin(t * 6) * 0.3);
    // En marchant avec un verre (ou l'arrosoir) : elle le porte dans la gueule.
    gripAt(ctx, [15.5, -5.5]);
    if (s.drink) cup(ctx, s, 15.5, -5.5 - s.sip * 2, 0.1 - s.sip * 0.5, 0.6);
    ctx.restore();
  }
  function mochiUp(ctx, s, fur, col) {
    const t = s.t, p = s.pose, white = "#fffaf6";
    let hop = 0, tilt = Math.sin(t * 1.4) * 0.06, sway = 0, stand = false, open = 0, happy = false, lick = 0, ears = 0, look = s.gaze;
    let paws = null, tail = { amp: 0.15, sp: 2 };
    if (p === "dance") {
      const b = s.beat, dn = danceOf(s);
      stand = true; hop = Math.abs(Math.sin(b / 2)) * 4; tilt = Math.sin(b / 2) * 0.2; sway = Math.sin(b / 2) * 0.1; paws = [-2.0 + 0.5 * Math.sin(b), 1.75 + 0.45 * pos(-Math.sin(b))]; tail = { amp: 0.35, sp: 6 }; happy = Math.sin(b) > 0.6;
      // Le robot : debout, les pattes qui changent de pose d'un coup, la tête qui penche par crans, la queue immobile.
      if (dn === 1) { const n = tick(s); hop = 0; sway = 0; tilt = [0.16, -0.16, 0, 0.08][n]; paws = [[-1.57, 0.4], [-0.4, 1.57], [-1.57, 1.57], [-2.2, 2.05]][n]; tail = { amp: 0, sp: 0 }; happy = false; look = [[0.6, 0], [-0.3, 0], [0.4, 0.4], [0.4, -0.6]][n]; }
      // Le disco : la patte vers le ciel, puis vers le sol, en se dandinant ; les yeux qui suivent la patte.
      else if (dn === 2) { const up = swap(s) === 0; hop = Math.abs(Math.sin(b / 2)) * 1.5; sway = Math.sin(b / 2) * 0.16; tilt = up ? -0.2 : 0.18; paws = up ? [-0.6, 2.95] : [-2.4, 0.6]; happy = false; look = up ? [0.5, -0.7] : [0.4, 0.6]; tail = { amp: 0.45, sp: 3 }; }
      // La rave : les deux pattes qui pompent, de petits bonds rapides, les yeux plissés de bonheur.
      else if (dn === 3) { const q = pump(s); hop = q * 5; sway = 0; tilt = Math.sin(b) * 0.06; paws = [-2.9 + q * 0.75, 1.25 + q * 0.45]; happy = true; ears = 0.2 * q; tail = { amp: 0.6, sp: 12 }; }
    }
    { const V = moveArms(s); if (V) paws = [V[0] + V[1] * 0.5, V[2] + V[3] * 0.5]; }
    if (p === "climb") { const r = reach(s); stand = true; paws = [2.7 + 0.3 * r[0], 2.7 + 0.3 * r[1]]; hop = pos(r[0]) * 1.5; tilt = -0.08; look = [0.3, -0.6]; tail = { amp: 0.3, sp: 4 }; }
    if (p === "talk") { open = s.open; tilt = Math.sin(t * 2.2) * 0.1; ears = 0.15; paws = [null, 2.5 + Math.sin(t * 7) * 0.35]; }
    if (p === "sit") { happy = !s.sleep && t % 4.2 > 3.4; tail = { amp: 0.2, sp: 1.5 }; }
    if (s.drink) { paws = ["hold", "hold"]; lick = s.sip; look = [0.3, 0.4]; }
    // Coucou : la patte levée comme un chat porte-bonheur.
    if (waving(s)) { paws = [null, saluting(s) ? mix(0.4, 3.2, saluting(s)) : 1.55 + 0.25 * wag(s)]; open = 0; }
    const by = stand ? -15 : -11.5;
    ctx.save();
    if (p === "sit") ctx.translate(0, -SEAT);
    ctx.translate(0, -hop - 2); ctx.rotate(sway); ctx.translate(0, 2);
    if (stand) mochiTail(ctx, s, -8, -8, (i) => -2.45 - 0.12 * i + tail.amp * Math.sin(t * tail.sp - i * 0.7), fur);
    // Assise ou debout : le sac contre son dos rond.
    gear().wings(ctx, s, { x: -6, y: by - 5.5, u: 0.62, a: 0.05 });
    gear().pack(ctx, s, { x: -7.5, y: by - 9.5, u: 0.54, a: 0.12 });
    const shoulderF = [-0.5, by - 5], shoulderN = [4.5, by - 5];
    const raised = (sh, a, fill, pf) => { const e = toward(sh[0], sh[1], a, 7); tube(ctx, [sh, e], 4, fill); ball(ctx, pf, e[0], e[1], 2.3, 2.1, 0, 1); return e; };
    if (paws && typeof paws[0] === "number") raised(shoulderF, paws[0], tint(fur, -0.15), tint(white, -0.08));
    if (stand) for (const [x, f, pf] of [[-3.5, tint(fur, -0.15), tint(white, -0.08)], [1.5, fur, white]]) { tube(ctx, [[x, -8], [x + 0.6, -1.6]], 4.4, f); ball(ctx, pf, x + 1.4, -0.9, 2.8, 1.8, 0, 1); }
    if (!paws || paws[0] === null) { tube(ctx, [[1.5, by - 2], [2.5, -1.8]], 4, tint(fur, -0.15)); ball(ctx, tint(white, -0.08), 3.2, -1, 2.5, 1.7, 0, 1); }
    oval(ctx, -1, by, 9, stand ? 9.5 : 11.5); ctx.fillStyle = gloss(ctx, fur, -1, by, 11.5); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, 3.5, by - 1, 4.6, 6.5, white); ctx.restore();
    oval(ctx, -1, by, 9, stand ? 9.5 : 11.5); edge(ctx, fur, 1.3);
    coat(ctx, s, { clip: (c) => oval(c, -1, by, 9, stand ? 9.5 : 11.5), x: 0.3, y: by - 7.6, w: 7.6, f: 2.4, sag: 2.2, y1: by + (stand ? 7.6 : 9.4), u: 0.68, neck: { x: 0.3, y: by - 8.8, w: 7, f: 2.4, u: 0.7 } });
    if (!stand) { ball(ctx, fur, -2.5, -5.2, 7, 5.4, -0.1, 1.2); ball(ctx, white, 4.6, -1, 3.3, 1.9, 0, 1); }
    if (!paws) { tube(ctx, [[4.5, by - 2], [5.5, -1.6]], 4.2, fur); ball(ctx, white, 6.2, -0.9, 2.6, 1.8, 0, 1); }
    if (!stand) mochiTail(ctx, s, -8.5, -5, (i) => 0.35 + 0.27 * i + tail.amp * 0.3 * Math.sin(t * tail.sp - i * 0.7), fur);
    gear().strap(ctx, s, [-9, by - 7.5, -2, by - 8.4, 2.2, by - 4.4, 4.2, by + 0.4, 0.6, by + 2.2, -3, by + 3.2, -8.6, by + 1.6], 2.1);
    if (!s.look.k) {
      ctx.beginPath(); ctx.moveTo(-5, by - 8.5); ctx.quadraticCurveTo(0, by - 6, 5.5, by - 8.6); ctx.lineWidth = 2.4; ctx.strokeStyle = "#ff4f7b"; ctx.lineCap = "round"; ctx.stroke();
    } else gear().neck(ctx, s, { x: 0.3, y: by - 8.8, w: 5.8, f: 2.4, sag: 2.6, u: 0.85 });
    mochiHead(ctx, 3, by - 18, s, fur, col, { tilt, ears, look, open, happy, lick });
    gripAt(ctx, [11, by - 12]);   // assise : l'arrosoir dans la gueule
    if (!s.look.k) bell(ctx, 1, by - 8.4, Math.sin(t * 6) * 0.3);
    if (paws?.[0] === "hold") {
      raised(shoulderF, mix(1.55, 2.5, s.cheer), tint(fur, -0.15), tint(white, -0.08));
      const e = toward(shoulderN[0], shoulderN[1], mix(1.45 + s.sip * 0.4, 2.6, s.cheer), 7);
      cup(ctx, s, e[0], e[1] + 0.4, -s.sip * 0.7, 0.8);
      raised(shoulderN, mix(1.45 + s.sip * 0.4, 2.6, s.cheer), fur, white);
    } else if (paws) {
      const e = raised(shoulderN, paws[1], fur, white);
      if (flips(s)) finger(ctx, s, e[0], e[1], white, 1.4);
    }
    ctx.restore();
  }
  function mochiCurl(ctx, s, fur, col) {
    const t = s.t, br = 1 + Math.sin(t * 1.5) * 0.035;
    ctx.save(); ctx.scale(1, br);
    // En boule pour dormir : le sac reste debout sur son dos, penché vers la queue.
    gear().wings(ctx, s, { x: -1, y: -16, u: 0.5, a: 0.5 });   // repliées sur son dos en boule
    gear().pack(ctx, s, { x: -2, y: -30, u: 0.42, a: -0.26 });
    oval(ctx, -2, -8.6, 13.5, 8.6); ctx.fillStyle = gloss(ctx, fur, -2, -8.6, 13.5); ctx.fill();
    ctx.save(); ctx.clip(); spot(ctx, -2, -1, 13, 3, alpha(tint(fur, -0.45), 0.2)); ctx.restore();
    oval(ctx, -2, -8.6, 13.5, 8.6); edge(ctx, fur, 1.3);
    mochiHead(ctx, 7.5, -10.5, s, fur, col, { tilt: 0.28, closed: true, scale: 0.86, ears: 0.15 });
    mochiTail(ctx, s, -14, -6, (i) => 0.9 + 0.17 * i + Math.sin(t * 1.2 - i * 0.6) * 0.04, fur);
    ctx.restore();
  }
  // Mochi s'assoit pour parler, danser, boire sur place... et pour faire coucou ; debout pour grimper.
  const mochiSits = (s) => ["sit", "talk", "dance", "climb"].includes(s.pose) || (s.pose === "idle" && !s.jump && (waving(s) || s.drink));
  const mochi = {
    name: "Mochi", short: "Mochi", gait: 0.7, size: 1.32,
    back: mochiBack,
    top: (s) => (s.pose === "sleep" ? 24 : s.pose === "sit" ? 44 + SEAT : mochiSits(s) ? 48 : 43),
    draw(ctx, s, col) {
      const fur = tint(col, 0.5);
      if (s.pose === "sleep") mochiCurl(ctx, s, fur, col);
      else if (mochiSits(s)) mochiUp(ctx, s, fur, col);
      else mochiFour(ctx, s, fur, col);
    },
  };

  // Les dos de la cabine sont des poses de repos, avec les équipements dans leur repère dorsal.
  function backFill(ctx, path, color, y, radius) {
    path(ctx);
    ctx.fillStyle = gloss(ctx, color, 0, y, radius);
    ctx.fill();
    edge(ctx, color, 1.3);
  }

  function backGear(ctx, s, y, width, wingY, wingSize) {
    gear().wingsPair(ctx, s, 0, wingY, wingSize, 2.2, 0);
    gear().packBack?.(ctx, s, 0, y, width);
  }

  function backCollar(ctx, s, x, y, width, size, mochiCollar = false) {
    const kind = s.look.k;
    if (!kind && !mochiCollar) return;
    const color = kind === 2 ? "#e1b044" : kind === 6 ? "#363241" : kind === 8 ? "#f8e9dc" :
      mochiCollar && !kind ? "#ff4f7b" : (gear().NECK_COLORS?.[s.look.kc]?.color || "#c8262e");
    const ribbon = () => {
      ctx.beginPath(); ctx.moveTo(x - width, y);
      ctx.quadraticCurveTo(x, y + size * 4.2, x + width, y);
    };
    ribbon(); ctx.lineCap = "round"; ctx.lineWidth = size * 2.9; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = size * 1.7; ctx.strokeStyle = color; ctx.stroke();
    if (kind === 8 || kind === 2 || kind === 6) {
      for (let i = -3; i <= 3; i++) {
        const k = i / 3.6;
        spot(ctx, x + k * width, y + (1 - k * k) * size * 2, size * .82, size * .82, tint(color, .6));
      }
    } else {
      ctx.beginPath(); ctx.roundRect(x - size, y + size * 1.45, size * 2, size * 1.4, size * .35);
      ctx.fillStyle = tint(color, .5); ctx.fill();
    }
  }

  function backHeadwear(ctx, s, H, skull, col, { browY, vol, bulk } = {}) {
    const head = { ...H, front: true };
    parts().back(ctx, s, head, col);
    const hp = { H: head, skull, browY, vol, bulk, front: true, backView: true };
    hairDo(ctx, s, hp, "front");
    hairDo(ctx, s, hp, "back");
    parts().backWear?.(ctx, s, head);
    hat(ctx, s.look, {
      x: H.x, y: H.y - H.ry, w: H.rx * 2, ear: [H.x - H.rx, H.y],
      mouth: [H.x, H.y + H.ry * .5], back: true,
    }, s.t);
  }

  function haricotBack(ctx, s, col) {
    for (const sign of [-1, 1]) {
      const shade = tint(col, sign < 0 ? -.22 : -.04);
      tube(ctx, [[sign * 4.8, -12], [sign * 5.2, -6.6], [sign * 5.6, -2.7]], 3.5, shade, true);
      ball(ctx, "#ebe8ef", sign * 5.7, -2.3, 4.1, 2.3, 0, 1);
      spot(ctx, sign * 5.7, -1.05, 2.7, .65, "#9385a4");
      tube(ctx, [[sign * 9.4, -33], [sign * 13.1, -24], [sign * 13.8, -18.5]], 3.5, sleeve(s, shade), true);
      glove(ctx, sign * 13.8, -18.5, "#ebe8ef");
    }
    backFill(ctx, beanPath, col, -37, 32);
    coat(ctx, s, { clip: beanPath, x: .5, y: -34, w: 12.8, sag: 1.1, y1: -10, u: 1, zip: false });
    backCollar(ctx, s, .5, -34, 11.6, 1.1);
    backGear(ctx, s, -22.8, 21, -32, .94);
    parts().tail(ctx, s, { x: 1, y: -13.6, a: -1.72 }, col);
    backHeadwear(ctx, s, { x: 1.4, y: -42, rx: 12.5, ry: 14 }, beanPath, col, { browY: -51, bulk: 1.7 });
  }

  function fantomeBack(ctx, s, col) {
    const pale = tint(col, .72);
    const shape = (c) => ghostPath(c, s.t, 0, 3.6);
    ctx.save(); ctx.globalAlpha *= .95;
    for (const sign of [-1, 1]) {
      const move = Math.sin(s.t * 2.3 + sign) * .75;
      tube(ctx, [[sign * 12.1, -25], [sign * (17.4 + move), -20.7]], 5.4, sleeve(s, tint(col, .57)));
    }
    backFill(ctx, shape, pale, -30, 31);
    ctx.beginPath();
    ctx.moveTo(-10, -31); ctx.quadraticCurveTo(-11.5, -19, -10.6, -9);
    ctx.moveTo(6.6, -31); ctx.quadraticCurveTo(9.6, -22, 8.3, -8.6);
    ctx.lineWidth = 1.2; ctx.strokeStyle = alpha(tint(col, -.37), .3); ctx.stroke();
    coat(ctx, s, {
      clip: shape, x: 0, y: -27, w: 15.6, sag: 1.5, y1: -9, u: .9, hem: 2.1, zip: false,
      neck: { x: 0, y: -31.3, w: 14.8, u: .88 },
    });
    backCollar(ctx, s, 0, -31.3, 13.9, 1);
    backGear(ctx, s, -19.5, 21, -30, .95);
    parts().tail(ctx, s, { x: 0, y: -10.5, a: -1.8 }, pale);
    backHeadwear(ctx, s, { x: 0, y: -34, rx: 15, ry: 15 }, (c) => oval(c, 0, -34, 15, 15), pale, { browY: -41.6 });
    ctx.restore();
  }

  function backCatHead(ctx, s, x, y, rx, ry, fur, body, tabby) {
    const skull = (c) => oval(c, x, y, rx, ry);
    if (!s.look.o) for (const sign of [-1, 1]) {
      const earX = x + sign * rx * .56, earY = y - ry * .68;
      ctx.beginPath();
      ctx.moveTo(earX - sign * 4.3, earY + 1.8);
      ctx.quadraticCurveTo(earX - sign * 2, earY - 5, earX + sign * 2.6, earY - (tabby ? 9 : 8));
      ctx.quadraticCurveTo(earX + sign * 5.8, earY - 3.1, earX + sign * 4.1, earY + 2.5);
      ctx.closePath();
      ctx.fillStyle = gloss(ctx, fur, earX, earY - 2, 8); ctx.fill(); edge(ctx, fur, 1.1);
      ctx.beginPath(); ctx.moveTo(earX + sign * .3, earY - 4.1); ctx.lineTo(earX + sign * 1.6, earY - 1.8);
      ctx.lineWidth = .82; ctx.strokeStyle = alpha(tint(fur, .65), .6); ctx.stroke();
    }
    ball(ctx, fur, x, y, rx, ry, 0, 1.3);
    ctx.beginPath();
    if (tabby) {
      for (let i = -1; i <= 1; i++) {
        ctx.moveTo(x + i * 3.3, y - ry + .8 + Math.abs(i));
        ctx.quadraticCurveTo(x + i * 3.8, y - ry * .69, x + i * 2.65, y - ry * .53);
      }
    } else {
      ctx.moveTo(x - 4.1, y + ry * .72); ctx.lineTo(x - 2.8, y + ry * .88);
      ctx.moveTo(x - 1.5, y + ry * .74); ctx.lineTo(x - .1, y + ry * .92);
      ctx.moveTo(x + 1.3, y + ry * .72); ctx.lineTo(x + 2.6, y + ry * .86);
    }
    ctx.lineWidth = 1.1; ctx.strokeStyle = alpha(tint(body, -.37), .7); ctx.stroke();
    backHeadwear(ctx, s, { x, y, rx, ry }, skull, fur, { browY: y - ry * .62, vol: .8 });
  }

  function minouBack(ctx, s, col) {
    const dark = tint(col, -.32), light = tint(col, .45);
    const torso = (c) => oval(c, 0, -19, 9.7, 13.2);
    for (const sign of [-1, 1]) {
      tube(ctx, [[sign * 4.5, -11.2], [sign * 5.8, -6.9], [sign * 5.5, -2.7]], 4.3, col);
      ball(ctx, light, sign * 5.5, -2.4, 3.5, 2.25, 0, 1);
      tube(ctx, [[sign * 6.7, -27], [sign * 10.1, -20.8], [sign * 10.4, -16.7]], 3.7, sleeve(s, dark), true);
      ball(ctx, light, sign * 10.4, -16.7, 2.55, 2.1);
    }
    backFill(ctx, torso, col, -23, 15);
    coat(ctx, s, { clip: torso, x: 0, y: -28, w: 9.7, sag: 1.25, y1: -10, u: .7, zip: false });
    backCollar(ctx, s, 0, -29, 7.3, .85);
    backGear(ctx, s, -18.6, 15, -25, .71);
    if (s.look.q) parts().tail(ctx, s, { x: .8, y: -9.8, a: -1.5 }, col);
    else taper(ctx, curve(.8, -9.3, -1.53, 26, -1.24, .12, s.t * 3, 10), 4.4, 2.7, col, dark);
    backCatHead(ctx, s, 0, -36, 11.2, 9.6, col, col, true);
  }

  function gloopBack(ctx, s, col) {
    const tip = Math.sin(s.t * 2.4) * .73;
    const shape = (c) => dropPath(c, tip);
    backFill(ctx, shape, col, -23, 28);
    ctx.save(); ctx.clip();
    for (let i = 0; i < 5; i++) {
      const y = -4 - ((s.t * (3 + i * .29) + i * 6) % 31);
      spot(ctx, (i - 2) * 4.1 + Math.sin(s.t + i), y, 1.15 + i * .15, .95 + i * .15, alpha("#ffffff", .28));
    }
    ctx.restore();
    coat(ctx, s, {
      clip: shape, x: 0, y: -19, w: 20, sag: 1.4, y1: -.7, u: .78, zip: false,
      neck: { x: 0, y: -24, w: 16.3, u: .82 },
    });
    backCollar(ctx, s, 0, -24, 15.2, .85);
    backGear(ctx, s, -13.3, 19.5, -24, .88);
    parts().tail(ctx, s, { x: 0, y: -3.2, a: -1.55 }, col);
    backHeadwear(ctx, s, { x: tip, y: -31.3, rx: 10.8, ry: 12.7 }, shape, col, { browY: -32.5 });
  }

  function biduleBack(ctx, s, col) {
    const metal = "#a8b6c8", tire = "#373846";
    ctx.beginPath(); ctx.roundRect(-5.4, -13.3, 10.8, 13.3, 4);
    ctx.fillStyle = gloss(ctx, tire, 0, -7, 8); ctx.fill(); edge(ctx, tire, 1.4);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(-3.8, -10.6 + i * 2.4); ctx.lineTo(0, -9.3 + i * 2.4); ctx.lineTo(3.8, -10.6 + i * 2.4);
    }
    ctx.lineWidth = .85; ctx.strokeStyle = "#798194"; ctx.stroke();
    tube(ctx, [[0, -12.9], [0, -18]], 3.7, metal);
    tube(ctx, [[0, -31], [0, -35.6]], 4, metal);
    for (const sign of [-1, 1]) {
      const x = sign * 11.6;
      tube(ctx, [[sign * 7.4, -27], [sign * 11, -22.3], [x, -17.5]], 2.65, sleeve(s, metal), true);
      claw(ctx, x, -17.5, -sign * .14);
    }
    const torso = (c) => { c.beginPath(); c.roundRect(-9.5, -31, 19, 15, 4.5); };
    backFill(ctx, torso, col, -25, 13);
    coat(ctx, s, { clip: torso, x: 0, y: -30.4, w: 9.4, sag: 1.1, y1: -16.8, u: .72, zip: false });
    backCollar(ctx, s, 0, -32, 4, .72);
    backGear(ctx, s, -23.6, 13, -28, .74);
    parts().tail(ctx, s, { x: 0, y: -17, a: -1.54 }, col);
    if (!HAT_COVER.has(s.look.h)) {
      const sway = Math.sin(s.t * 3) * .8;
      tube(ctx, [[3, -54], [3.7, -59], [3 + sway, -62]], 1.2, metal);
      ball(ctx, "#ff729f", 3 + sway, -62, 2.25, 2.25, 0, .9);
    }
    const skull = (c) => { c.beginPath(); c.roundRect(-12.5, -55, 25, 21, 5.5); };
    backFill(ctx, skull, col, -47, 15);
    ctx.beginPath(); ctx.roundRect(-8.1, -51, 16.2, 12.3, 2.8);
    ctx.fillStyle = tint(col, -.23); ctx.fill(); edge(ctx, col, .8);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(-4.3, -48.6 + i * 2.1); ctx.lineTo(4.3, -48.6 + i * 2.1);
    }
    ctx.lineWidth = .84; ctx.strokeStyle = tint(col, -.67); ctx.stroke();
    for (const x of [-10.2, 10.2]) spot(ctx, x, -45.2, .95, .95, metal);
    backHeadwear(ctx, s, { x: 0, y: -44.5, rx: 12.5, ry: 10.5 }, skull, col, { browY: -51.6, vol: .9 });
  }

  function mochiBack(ctx, s, col) {
    const fur = tint(col, .5);
    const torso = (c) => oval(c, 0, -12.9, 12.5, 9.7);
    for (const x of [-7.3, 7.3]) {
      ball(ctx, tint(fur, -.1), x, -6.9, 4.5, 5.2, 0, 1);
      ball(ctx, "#fffaf6", x, -2.5, 3.9, 2.35, 0, 1);
    }
    backFill(ctx, torso, fur, -15.5, 14);
    coat(ctx, s, { clip: torso, x: 0, y: -21, w: 12.5, sag: 1.15, y1: -8.5, u: .65, zip: false });
    backCollar(ctx, s, 0, -23.2, 8.3, .79, true);
    backGear(ctx, s, -14.1, 14.8, -20.4, .65);
    backCatHead(ctx, s, 0, -26.6, 12.2, 10.4, fur, col, false);
    mochiTail(ctx, s, -.5, -7.5, (i) => -1.7 - i * .18 + Math.sin(s.t * 2 - i * .5) * .14, fur);
  }

  // look.p - 1 : la place 0 était le Bonhomme, retiré (ceux qui l'avaient redeviennent un œuf).
  const CHARS = [null, haricot, fantome, minou, gloop, bidule, mochi];
  const HAT_W = [23, 24, 27, 21, 21, 27, 22];   // largeur de tête de chaque perso, pour la hauteur du chapeau
  // L'apparence complète, chaque choix à 0 quand il manque.
  const LOOK_KEYS = ["c", "e", "ec", "h", "p", "a", "o", "oc", "n", "nc", "q", "qc", "wh", "ws", "wg", "wt", "wc", "b", "bs", "k", "kc", "hr", "hc", "sb", "bc", "bo", "ai", "dn", "hk", "ef", "sc", "pf"];   // w… : le vestiaire d'hiver (habits.js) ; b, bs, k, kc, ai : le sac, le cou et les ailes (equipement.js) ; hr, hc, sb, bc, bo : la tête (tete.js) ; dn : la danse ; hk : la couleur du chapeau
  const lookOf = (look = {}) => {
    const o = { l: Boolean(look.l) };
    for (const key of LOOK_KEYS) o[key] = look[key] || 0;
    // dress : une tenue dessinée par une carte pour un de ses PNJ (parts.js, front).
    if (typeof look.dress === "function") o.dress = look.dress;
    return o;
  };
  const REST = { t: 0, pose: "idle", speed: 0, dist: 0, jump: null, beat: 0, open: 0, look: lookOf() };
  // Ce qui dépasse du crâne : le chapeau ou des oreilles hautes (unités de chapeau).
  const crown = (look) => Math.max(HAT_UP[look.h || 0] || 0, window.WorldParts?.rise(look) || 0, HAT_COVER.has(look.h) ? 0 : window.WorldHead?.hairUp(look) || 0);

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
      wind: (anim.impulse?.wind || 0) * face,
      // Pas du perso : suit les pas de l'œuf (anim.walk), à la cadence de chacun.
      dist: (anim.walk || 0) * 4.8 * (ch.gait || 1),
      em: g.emote, ges: g.gesture || null, look: lookOf(look),
      // La danse choisie (les nouvelles ont leurs bras communs, art.js CHOREO) et où en est le geste (le salut).
      dn: look.dn | 0, gp: window.WorldArt?.gestureProgress?.(person, now) || 0,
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
    const back = person.previewBack === true;
    const s = state(person, ch, now, back ? { ...g, pose: "", grounded: true, speed: 0 } : g);
    const col = window.WorldArt.COLORS[person.look.c]?.body || window.WorldArt.COLORS[0].body;
    const sit = s.pose === "sit";
    const float = ch.float ? ch.float(s) : 0;
    const head = ch.top(s);
    // Hauteur du sommet (chapeau compris) au-dessus de y, pour le pseudo, les bulles et les smileys.
    person.anim.persoTop = (head - (sit ? SEAT : 0) + float + crown(s.look) * HAT_W[index] / 40) * K * ch.size * g.appear;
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
    if (!back) ctx.scale(f, 1);
    // À la nage : penché en avant, comme à plat ventre dans l'eau.
    if (s.swim) { ctx.translate(0, -20); ctx.rotate(0.5); ctx.translate(0, 20); }
    // Affamé ou assoiffé : voûté vers l'avant, tassé, qui tangue (et tremble tout à fait à bout).
    const tired = person.tier || 0;
    if (tired && !sit) {
      ctx.rotate([0, 0.16, 0.38, 0.58][tired] + Math.sin(s.t * 1.7) * 0.04 * tired + (tired === 3 ? Math.sin(s.t * 23) * 0.02 : 0));
      ctx.scale(1, [1, 0.95, 0.88, 0.8][tired]);
    }
    if (tired) ctx.filter = window.WorldArt.NEED_FILTER[tired];
    grip = null;
    if (back) ch.back(ctx, s, col);
    else ch.draw(ctx, s, col);
    person.anim.hand = grip && { ...grip, at: now };
    if (!back && s.em === 6) vein(ctx, s.t, 12, 7.5 - head);
    ctx.restore();
    return true;
  }

  // Hauteur du sommet du crâne (chapeau compris) au-dessus des pieds, 0 pour l'œuf.
  function height(person) {
    const index = (person?.look?.p || 0) - 1;
    const ch = CHARS[index];
    if (!ch) return 0;
    return person.anim?.persoTop || (ch.top(REST) + crown(person.look) * HAT_W[index] / 40) * K * ch.size;
  }

  window.WorldPersos = {
    // value : le numéro gardé dans look.p (le Bonhomme retiré laisse un trou).
    // Les trois derniers sont bâtis sur l'œuf (art.js, SKINS) : le Petit gris a sa soucoupe, la Pastèque se coupe en tranche.
    LIST: [{ label: "L'œuf", short: "Œuf", value: 0 }, ...CHARS.flatMap((ch, i) => (ch ? [{ label: ch.name, short: ch.short, value: i + 1 }] : [])),
      { label: "Le Cyclope", short: "Cyclope", value: 8 }, { label: "Le Petit gris", short: "Petit gris", value: 9 }, { label: "La Pastèque", short: "Pastèque", value: 10 }],
    DANCES,
    draw,
    height,
    // Les outils de dessin, pour parts.js.
    kit: { tint, alpha, gloss, edge, oval, ball, spot, toward, taper, heart, INK },
  };
})();
