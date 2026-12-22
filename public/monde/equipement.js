/* Kafmonde — ce qu'on porte toute l'année : le sac à dos et les objets du cou.
   Le sac à dos, c'est l'inventaire (inventaire.js) : on choisit de le montrer sur le dos ou non. Il a la forme des sacs
   d'école classiques : le dos droit, le dessus en dôme, la grande fermeture et ses tirettes à cordon, la poche bombée
   devant avec sa petite étiquette, la poignée en boucle, les bretelles noires rembourrées.
   Rien n'est posé à une place fixe : chaque perso (persos.js) et l'œuf (art.js) donnent leurs repères à eux —
   où le sac s'appuie sur leur dos et à quelle taille (P), le trajet de la bretelle sur leur corps, et où passe
   leur cou (N). Comme tout est dessiné dans le repère du perso, le sac passe de l'autre côté quand on se retourne.
   Dans l'apparence (look, gardée par le serveur online : LOOK de world.js) :
     b  : la couleur du sac ;  bs : 1 s'il est montré sur le dos ;
     k  : l'objet du cou (0 : rien) ;  kc : sa couleur. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const STRAP = "#29262d";
  const shade = (hex, k) => window.WorldArt?.shade?.(hex, k) || hex;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------------------------------------------------------- les choix
  const PACKS = [
    { label: "Noir", color: "#2c2930", zip: "#6e6a76" },
    { label: "Marine", color: "#26345c", zip: "#55638f" },
    { label: "Rouge", color: "#c0262f" },
    { label: "Kaki", color: "#5d6a3e" },
    { label: "Gris chiné", color: "#8c9099", pattern: "chine" },
    { label: "Bleu ciel", color: "#6aa4d8" },
    { label: "Rose", color: "#f0a0b8" },
    { label: "Moutarde", color: "#d4a12c" },
    { label: "Violet", color: "#6b4a9e", zip: "#3a2560" },
    { label: "Crème", color: "#eae0cb" },
    { label: "Carreaux", color: "#2f6fb4", pattern: "check", color2: "#1d4a80" },
    { label: "Camouflage", color: "#6b7448", pattern: "camo" },
    { label: "Orchidée", color: "#dd6faf" },
    { label: "Barbe à papa", color: "#ea78b3" },
  ];
  const SHOW = [{ label: "Rangé (pas sur le dos)", short: "Rangé" }, { label: "Sur le dos", short: "Sur le dos" }];
  const NECKS = [
    { label: "Rien au cou", short: "Aucun" },
    { label: "Bandana", short: "Bandana" },
    { label: "Chaîne en or", short: "Chaîne", fixed: true },
    { label: "Nœud papillon", short: "Nœud pap'" },
    { label: "Cravate", short: "Cravate" },
    { label: "Collier à grelot", short: "Grelot" },
    { label: "Collier à clous", short: "Clous", fixed: true },
    { label: "Foulard noué", short: "Foulard" },
    { label: "Collier de perles", short: "Perles", fixed: true },
  ];
  const NECK_COLORS = [
    { label: "Rouge", color: "#c8262e" }, { label: "Bleu", color: "#2f6fb4" }, { label: "Noir", color: "#2a2630" },
    { label: "Jaune", color: "#f2c230" }, { label: "Vert", color: "#2e8f6a" }, { label: "Violet", color: "#6b3fa0" },
    { label: "Rose", color: "#ff8fb0" }, { label: "Orange", color: "#e8743b" }, { label: "Blanc", color: "#f4efe6" },
    { label: "Ciel", color: "#4f8fd9" }, { label: "Bordeaux", color: "#7a1f35" }, { label: "Turquoise", color: "#2fb8b0" },
    { label: "Orchidée", color: "#dd6faf" },
    { label: "Barbe à papa", color: "#ea78b3" },
  ];

  const WINGS = [
    { label: "Pas d'ailes", short: "Aucune" },
    { label: "Ailes d'ange", short: "Ange" },
    { label: "Ailes de papillon", short: "Papillon" },
    { label: "Ailes de démon", short: "Démon" },
    { label: "Ailes de chauve-souris", short: "Chauve-souris" },
    { label: "Ailes de fée", short: "Fée" },
  ];

  // Les ailes prennent le dos : avec elles, le sac reste rangé.
  const shown = (look) => Boolean(look?.bs) && !(look?.ai | 0);
  const packOf = (look) => PACKS[look?.b | 0] || PACKS[0];

  // ---------------------------------------------------------------- le sac, de profil (trois quarts)
  // Repère du sac : (0, 0) en haut, contre le dos du perso ; le sac descend jusqu'à y = 30 et dépasse vers x < 0.
  function bagPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.4, 28.6);
    ctx.lineTo(0.8, 6);
    ctx.bezierCurveTo(0.8, 0.4, -3, -1.3, -6.6, -1.3);
    ctx.bezierCurveTo(-10.6, -1.3, -12.7, 2.6, -12.9, 8.2);
    ctx.lineTo(-13.1, 26.6);
    ctx.quadraticCurveTo(-13.1, 30, -9.6, 30);
    ctx.lineTo(-2, 30);
    ctx.quadraticCurveTo(0.4, 30, 0.4, 28.6);
    ctx.closePath();
  }
  function pocketPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-12.3, 13.4);
    ctx.bezierCurveTo(-14.8, 13.1, -17, 15, -17, 18.6);
    ctx.lineTo(-16.8, 26.4);
    ctx.quadraticCurveTo(-16.6, 29.7, -13.3, 29.8);
    ctx.lineTo(-11.4, 29.9);
    ctx.closePath();
  }
  // Les motifs (dans le contour déjà découpé).
  function pattern(ctx, def, x0, y0, w, h) {
    if (def.pattern === "check") {
      ctx.fillStyle = def.color2;
      const c = 3.4;
      ctx.globalAlpha *= 0.8;
      for (let x = x0; x < x0 + w; x += c) ctx.fillRect(x, y0, c * 0.5, h);
      ctx.globalAlpha /= 0.8;
      ctx.fillStyle = "rgba(10, 20, 45, .28)";
      for (let y = y0; y < y0 + h; y += c) ctx.fillRect(x0, y, w, c * 0.5);
    } else if (def.pattern === "camo") {
      const blobs = [["#3f4a2a", -3, 4, 3.4, 2], ["#8c8a5c", -9, 9, 3, 2.2], ["#3f4a2a", -6, 15, 3.8, 2.4], ["#a39a6b", -2, 21, 2.6, 1.8],
        ["#3f4a2a", -11, 24, 3.2, 2], ["#8c8a5c", -15, 19, 2.6, 2], ["#2f3520", -14, 27, 2.4, 1.6], ["#8c8a5c", -4, 27, 3, 1.7], ["#2f3520", -10, 2, 2.6, 1.5]];
      for (const [c, x, y, rx, ry] of blobs) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0.5, 0, TAU); ctx.fillStyle = c; ctx.fill(); }
    } else if (def.pattern === "chine") {
      ctx.strokeStyle = "rgba(255,255,255,.18)";
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      for (let i = 0; i < 40; i += 1) { const x = x0 + ((i * 37) % 100) / 100 * w, y = y0 + ((i * 61) % 100) / 100 * h; ctx.moveTo(x, y); ctx.lineTo(x + 1.2, y + 0.2); }
      ctx.stroke();
    }
  }
  // Une tirette : la languette en métal et sa boucle de cordon, qui pend et se balance.
  function puller(ctx, x, y, swing, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(swing);
    ctx.fillStyle = "#b9bcc4";
    ctx.beginPath(); ctx.roundRect(-0.7, -0.3, 1.4, 2.4, 0.5); ctx.fill();
    ctx.lineWidth = 0.4 * lw; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.5, 2); ctx.quadraticCurveTo(-1.4, 5.2, 0, 5.6); ctx.quadraticCurveTo(1.4, 5.2, 0.5, 2);
    ctx.lineWidth = 0.9 * lw; ctx.strokeStyle = "#1b181f"; ctx.stroke();
    ctx.lineWidth = 0.3 * lw; ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.setLineDash([0.4, 0.8]); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  // Le sac sur le dos. P : { x, y } (le haut du sac, contre le dos), u (sa taille), a (son inclinaison, π/2 : couché
  // sur le dos d'un perso à quatre pattes, la poignée vers la tête).
  function pack(ctx, s, P) {
    if (!shown(s.look)) return;
    const def = packOf(s.look);
    const base = def.color;
    const t = s.t || 0;
    const walk = s.pose === "walk" ? clamp(s.speed || 0, 0, 1) : 0;
    // Il suit le pas en retard, se soulève en tombant, rebondit à la réception.
    let swing = walk * (0.05 + Math.sin((s.dist || 0) / 12 * Math.PI) * 0.04);
    let lift = 0;
    if (s.jump?.stage === "air") swing += clamp(s.jump.v, -1, 1) * 0.16;
    if (s.jump?.stage === "land") lift = -Math.sin(s.jump.q * Math.PI) * 1.6 * s.jump.k;
    if (s.pose === "dance") swing += Math.sin((s.beat || 0) / 2) * 0.07;
    const u = P.u || 1;
    const lw = 1 / u;
    ctx.save();
    ctx.translate(P.x, P.y + lift);
    ctx.rotate((P.a || 0) + swing);
    ctx.scale(u, u);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Le bout de bretelle qui part du haut du dos, et la sangle de réglage en bas.
    ctx.beginPath(); ctx.moveTo(0.4, 2.5); ctx.quadraticCurveTo(2.6, 1.5, 3.4, 4.2);
    ctx.lineWidth = 4.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = STRAP; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.4, 27.4); ctx.quadraticCurveTo(2, 29.6, 1.4, 32.4 + Math.sin(t * 5) * 0.4 * walk);
    ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.3; ctx.strokeStyle = STRAP; ctx.stroke();

    // La poignée sur le dessus.
    ctx.beginPath(); ctx.moveTo(-3.3, -0.9); ctx.bezierCurveTo(-3.6, -6.6, -8.8, -6.6, -8.5, -0.8);
    ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.7; ctx.strokeStyle = STRAP; ctx.stroke();

    // Le corps du sac : plus clair en haut et vers l'extérieur, dans l'ombre contre le dos.
    bagPath(ctx);
    const g = ctx.createLinearGradient(0, 0, -13, 24);
    g.addColorStop(0, shade(base, -0.34));
    g.addColorStop(0.45, base);
    g.addColorStop(1, shade(base, 0.12));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    pattern(ctx, def, -14, -2, 16, 33);
    const top = ctx.createLinearGradient(0, -2, 0, 12);
    top.addColorStop(0, "rgba(255,255,255,.22)");
    top.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = top;
    ctx.fillRect(-14, -2, 16, 14);
    ctx.fillStyle = "rgba(0,0,0,.16)";
    ctx.fillRect(-1.6, -2, 3, 33);
    ctx.restore();
    bagPath(ctx);
    ctx.lineWidth = 1.25 * lw; ctx.strokeStyle = INK; ctx.stroke();

    // La grande fermeture, le long du dôme, et ses deux tirettes.
    ctx.beginPath();
    ctx.moveTo(-0.6, 8);
    ctx.bezierCurveTo(-0.6, 2.4, -3.4, 0.5, -6.6, 0.5);
    ctx.bezierCurveTo(-9.9, 0.5, -11.6, 3.6, -11.7, 9.5);
    ctx.lineWidth = 1.3; ctx.strokeStyle = def.zip || shade(base, -0.5); ctx.stroke();
    ctx.lineWidth = 0.45; ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.setLineDash([0.5, 0.6]); ctx.stroke(); ctx.setLineDash([]);
    const sway = Math.sin(t * 3 + 1) * 0.12 + walk * Math.sin((s.dist || 0) / 10) * 0.35 + swing;
    puller(ctx, -11.6, 9.6, sway, lw);
    puller(ctx, -10.8, 10.4, sway * 0.8 + 0.15, lw);

    // La poche devant.
    pocketPath(ctx);
    const pg = ctx.createLinearGradient(-11, 14, -17, 28);
    pg.addColorStop(0, shade(base, -0.12));
    pg.addColorStop(1, shade(base, 0.16));
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.save();
    ctx.clip();
    pattern(ctx, def, -18, 12, 8, 19);
    ctx.restore();
    pocketPath(ctx);
    ctx.lineWidth = 1.15 * lw; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12.4, 15.2); ctx.quadraticCurveTo(-15.7, 14.9, -15.8, 18.4);
    ctx.lineWidth = 1.1; ctx.strokeStyle = def.zip || shade(base, -0.5); ctx.stroke();
    puller(ctx, -15.8, 18.6, sway * 0.7, lw);
    // La petite étiquette, vue de biais.
    ctx.beginPath(); ctx.roundRect(-17.6, 21.2, 1.9, 4.2, 0.4);
    ctx.fillStyle = "#f4efe6"; ctx.fill();
    ctx.lineWidth = 0.4 * lw; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = "#c0262f"; ctx.fillRect(-17.1, 22.2, 0.9, 2.2);
    // Le reflet du tissu.
    ctx.beginPath(); ctx.ellipse(-8.6, 5, 2.2, 1, -0.6, 0, TAU); ctx.fillStyle = "rgba(255,255,255,.2)"; ctx.fill();
    ctx.restore();
  }

  // La bretelle, devant le corps : pts = [x0, y0, cx, cy, x1, y1, cx, cy, x2, y2…] (des courbes à la suite), w sa largeur.
  function strap(ctx, s, pts, w = 3) {
    if (!shown(s.look)) return;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i + 3 < pts.length; i += 4) ctx.quadraticCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
    };
    path(); ctx.lineWidth = w + 1.3; ctx.strokeStyle = INK; ctx.stroke();
    path(); ctx.lineWidth = w; ctx.strokeStyle = STRAP; ctx.stroke();
    path(); ctx.lineWidth = w * 0.22; ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.setLineDash([w * 0.5, w * 0.45]); ctx.stroke(); ctx.setLineDash([]);
    // La boucle de réglage, sur le dernier bout.
    if (pts.length >= 10) {
      const n = pts.length;
      const x = (pts[n - 6] + pts[n - 2]) / 2, y = (pts[n - 5] + pts[n - 1]) / 2;
      ctx.beginPath(); ctx.roundRect(x - w * 0.55, y - w * 0.4, w * 1.1, w * 0.8, w * 0.2);
      ctx.fillStyle = "#14121a"; ctx.fill();
      ctx.lineWidth = w * 0.2; ctx.strokeStyle = "#5a5662"; ctx.stroke();
    }
    ctx.restore();
  }

  // Le sac vu de dos (l'œuf qui grimpe) : la face avec sa poche, centré sur (x, y), large de w.
  function packBack(ctx, s, x, y, w) {
    if (!shown(s.look)) return;
    const def = packOf(s.look);
    const base = def.color;
    const k = w / 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Les bretelles qui passent par-dessus les épaules.
    for (const d of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(d * 7, -14); ctx.quadraticCurveTo(d * 9, -21, d * 13, -22);
      ctx.lineWidth = 5.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = STRAP; ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-3, -15.5); ctx.bezierCurveTo(-3.2, -21.5, 3.2, -21.5, 3, -15.5);
    ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.7; ctx.strokeStyle = STRAP; ctx.stroke();
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-13, 14); ctx.lineTo(-13, -4);
      ctx.bezierCurveTo(-13, -13.5, -7.5, -16, 0, -16);
      ctx.bezierCurveTo(7.5, -16, 13, -13.5, 13, -4);
      ctx.lineTo(13, 14); ctx.quadraticCurveTo(13, 16.5, 10.5, 16.5); ctx.lineTo(-10.5, 16.5); ctx.quadraticCurveTo(-13, 16.5, -13, 14);
      ctx.closePath();
    };
    body();
    const g = ctx.createLinearGradient(-12, -16, 10, 16);
    g.addColorStop(0, shade(base, 0.16)); g.addColorStop(0.5, base); g.addColorStop(1, shade(base, -0.28));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.translate(13, -14); pattern(ctx, def, -27, -3, 28, 34); ctx.restore();
    body(); ctx.lineWidth = 1.3 / k; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11.6, 2); ctx.bezierCurveTo(-11.6, -11.5, -6.5, -14.6, 0, -14.6); ctx.bezierCurveTo(6.5, -14.6, 11.6, -11.5, 11.6, 2);
    ctx.lineWidth = 1.2; ctx.strokeStyle = def.zip || shade(base, -0.5); ctx.stroke();
    puller(ctx, 11.6, 2.4, Math.sin((s.t || 0) * 3) * 0.12, 1 / k);
    const pocket = () => { ctx.beginPath(); ctx.moveTo(-10, 15); ctx.lineTo(-10, 3); ctx.quadraticCurveTo(-10, -0.5, -6.5, -0.5); ctx.lineTo(6.5, -0.5); ctx.quadraticCurveTo(10, -0.5, 10, 3); ctx.lineTo(10, 15); ctx.closePath(); };
    pocket(); ctx.fillStyle = shade(base, 0.08); ctx.fill();
    ctx.save(); ctx.clip(); ctx.translate(10, 0); pattern(ctx, def, -21, -1, 22, 17); ctx.restore();
    pocket(); ctx.lineWidth = 1.1 / k; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8.6, 3); ctx.quadraticCurveTo(-8.6, 1, -6.4, 1); ctx.lineTo(6.4, 1); ctx.quadraticCurveTo(8.6, 1, 8.6, 3);
    ctx.lineWidth = 1; ctx.strokeStyle = def.zip || shade(base, -0.5); ctx.stroke();
    puller(ctx, 8.6, 3.2, Math.sin((s.t || 0) * 3 + 1) * 0.12, 1 / k);
    ctx.beginPath(); ctx.roundRect(-3.4, 9, 6.8, 2.8, 0.5); ctx.fillStyle = "#f4efe6"; ctx.fill(); ctx.lineWidth = 0.4 / k; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 10.4, 2.4, 0.8, 0, 0, TAU); ctx.lineWidth = 0.45; ctx.strokeStyle = "#c0262f"; ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- le cou
  // N : { x, y } le milieu du cou, w sa demi-largeur, f l'abscisse du devant (là où pend le nœud, la cravate...),
  // sag de combien le tour du cou descend devant, u la taille des objets, a l'inclinaison (Mochi à quatre pattes).
  function neck(ctx, s, N) {
    const kind = s.look?.k | 0;
    if (!kind || !NECKS[kind]) return;
    const color = (NECK_COLORS[s.look.kc | 0] || NECK_COLORS[0]).color;
    const u = N.u || 1;
    const w = N.w;
    const sag = N.sag ?? 2;
    const t = s.t || 0;
    const run = s.pose === "walk" ? clamp(s.speed || 0, 0, 1) : 0;
    ctx.save();
    const outer = ctx.getTransform();
    ctx.translate(N.x, N.y);
    ctx.rotate(N.a || 0);
    const inner = ctx.getTransform();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Le tour du cou est découpé sur la silhouette du perso (N.clip, dans son repère) : il s'arrête à son contour.
    const clipped = (draw) => {
      ctx.save();
      if (N.clip) { ctx.setTransform(outer); N.clip(ctx); ctx.clip(); ctx.setTransform(inner); }
      draw();
      ctx.restore();
    };
    const fx = clamp((N.f ?? N.x) - N.x, -w * 0.9, w * 0.9);
    const at = (q) => [-w + 2 * w * q, sag * Math.sin(Math.PI * q)];
    const qf = (fx + w) / (2 * w);
    const [px, py] = at(qf);
    const band = (width, fill, outline = true) => clipped(() => {
      ctx.beginPath();
      for (let i = 0; i <= 24; i += 1) { const [x, y] = at(i / 24); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      if (outline) { ctx.lineWidth = width + 1.2 * Math.min(1, u + 0.2); ctx.strokeStyle = INK; ctx.stroke(); }
      ctx.lineWidth = width; ctx.strokeStyle = fill; ctx.stroke();
    });
    const fill = (c, lw = 0.9) => { ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = lw * Math.min(1, u + 0.25); ctx.strokeStyle = INK; ctx.stroke(); };
    // De trois quarts, le côté du devant (vers le regard) est vu en raccourci ; de face (l'œuf), tout est symétrique.
    const near = N.front ? 1 : 0.6;
    // drop : la place qu'il y a sous le cou (le Gloop touche presque le sol) ; ce qui pend s'y raccourcit.
    const hang = (len) => Math.min(len, (N.drop ?? 99) / u);
    const flow = -run * 1.6 + (s.sway || 0) * (s.face || 1) * 3 + Math.sin(t * 2) * 0.4;   // ce qui pend part un peu en arrière quand on marche

    switch (kind) {
      case 1: { // bandana : le triangle devant, à pois blancs
        band(1.6 * u, color);
        const tip = [px - 0.6 * u + flow * u, py + hang(8) * u];
        ctx.beginPath(); ctx.moveTo(px - 5.8 * u, py - 0.6 * u); ctx.quadraticCurveTo(px, py + 1.4 * u, px + 5.8 * near * u, py - 0.6 * u); ctx.lineTo(tip[0], tip[1]); ctx.closePath();
        fill(color);
        ctx.save(); ctx.clip();
        ctx.fillStyle = "rgba(255,255,255,.75)";
        for (const [dx, dy] of [[-3, 1.2], [0, 2], [3, 1.2], [-1.4, 4], [1.6, 4.2], [0, 6]]) { ctx.beginPath(); ctx.arc(px + dx * u, py + dy * u, 0.45 * u, 0, TAU); ctx.fill(); }
        ctx.restore();
        break;
      }
      case 2: { // chaîne en or et son médaillon
        clipped(() => {
          ctx.strokeStyle = "#8a6414"; ctx.lineWidth = 0.5 * u;
          const n = Math.max(8, Math.round(w * 1.1 / u));
          for (let i = 0; i <= n; i += 1) {
            const [x, y] = at(i / n);
            ctx.beginPath(); ctx.ellipse(x, y + 0.6 * u, 0.95 * u, 0.6 * u, i % 2 ? 0.6 : -0.6, 0, TAU);
            ctx.fillStyle = i % 2 ? "#f2c64a" : "#d9a72e"; ctx.fill(); ctx.stroke();
          }
        });
        ctx.beginPath(); ctx.arc(px, py + 3.4 * u, 2.3 * u, 0, TAU);
        fill("#f2c64a", 0.8);
        ctx.beginPath(); ctx.arc(px, py + 3.4 * u, 1.4 * u, 0, TAU); ctx.lineWidth = 0.4 * u; ctx.strokeStyle = "#a7791c"; ctx.stroke();
        ctx.beginPath(); ctx.arc(px - 0.7 * u, py + 2.6 * u, 0.5 * u, 0, TAU); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill();
        break;
      }
      case 3: { // nœud papillon
        band(1 * u, shade(color, -0.25));
        const y = py + 0.8 * u;
        const wing = (d) => { const k = d > 0 ? near : 1; ctx.beginPath(); ctx.moveTo(px, y); ctx.quadraticCurveTo(px + d * 2.6 * k * u, y - 3.4 * u, px + d * 4.4 * k * u, y - 2.4 * u); ctx.lineTo(px + d * 4.4 * k * u, y + 2.4 * u); ctx.quadraticCurveTo(px + d * 2.6 * k * u, y + 3.4 * u, px, y); ctx.closePath(); fill(color); };
        wing(-1); wing(1);
        ctx.beginPath(); ctx.roundRect(px - 1.2 * u, y - 1.5 * u, 2.4 * u, 3 * u, 0.7 * u); fill(shade(color, -0.2));
        break;
      }
      case 4: { // cravate
        band(1.2 * u, "#f4efe6");
        const y = py + 0.4 * u, sw = flow * 0.6 * u + Math.sin(t * 1.6) * 0.3 * u;
        ctx.beginPath(); ctx.moveTo(px - 1.6 * u, y - 0.8 * u); ctx.lineTo(px + 1.6 * u, y - 0.8 * u); ctx.lineTo(px + 1 * u, y + 2 * u); ctx.lineTo(px - 1 * u, y + 2 * u); ctx.closePath();
        fill(shade(color, -0.15));
        ctx.beginPath(); ctx.moveTo(px - 1 * u, y + 2 * u); ctx.lineTo(px + 1 * u, y + 2 * u);
        const L = hang(13);
        ctx.lineTo(px + 2.2 * u + sw, y + (L - 2) * u); ctx.lineTo(px + sw * 1.1, y + L * u); ctx.lineTo(px - 2.2 * u + sw, y + (L - 2) * u); ctx.closePath();
        fill(color);
        ctx.save(); ctx.clip();
        ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 0.7 * u;
        for (let k = 0; k < 4; k += 1) { ctx.beginPath(); ctx.moveTo(px - 3 * u, y + (4 + k * 2.6) * u); ctx.lineTo(px + 3 * u, y + (2.4 + k * 2.6) * u); ctx.stroke(); }
        ctx.restore();
        break;
      }
      case 5: { // collier à grelot
        band(2.2 * u, color);
        const sw = Math.sin(t * 6) * 0.3 + flow * 0.1;
        ctx.save(); ctx.translate(px, py + 1.4 * u); ctx.rotate(sw);
        ctx.beginPath(); ctx.arc(0, 1.8 * u, 2 * u, 0, TAU); fill("#ffd04a", 0.8);
        ctx.beginPath(); ctx.moveTo(-1.3 * u, 2 * u); ctx.lineTo(1.3 * u, 2 * u); ctx.lineWidth = 0.5 * u; ctx.strokeStyle = "#8a5a10"; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 2.9 * u, 0.5 * u, 0, TAU); ctx.fillStyle = "#6a4008"; ctx.fill();
        ctx.beginPath(); ctx.arc(-0.7 * u, 1.1 * u, 0.5 * u, 0, TAU); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill();
        ctx.restore();
        break;
      }
      case 6: { // collier à clous
        band(2.6 * u, "#1d1a22");
        clipped(() => {
          const n = Math.max(5, Math.round(w * 0.7 / u));
          for (let i = 1; i < n; i += 1) {
            const [x, y] = at(i / n);
            ctx.beginPath(); ctx.moveTo(x - 0.8 * u, y + 0.4 * u); ctx.lineTo(x, y + 2.4 * u); ctx.lineTo(x + 0.8 * u, y + 0.4 * u); ctx.closePath();
            ctx.fillStyle = "#d9dde6"; ctx.fill(); ctx.lineWidth = 0.35 * u; ctx.strokeStyle = "#5c6070"; ctx.stroke();
          }
        });
        break;
      }
      case 7: { // foulard noué, les deux pans flottent en arrière
        band(2.8 * u, color);
        for (const [d, len] of [[-1, hang(6.5)], [1, hang(5)]]) {
          const tip = [px + (d * 1.4 + flow * 1.4 - 1) * u, py + len * u];
          ctx.beginPath(); ctx.moveTo(px - 1.4 * u, py + 1 * u); ctx.quadraticCurveTo(px + (d * 2.6 + flow * 0.5) * u, py + len * 0.5 * u, tip[0] - 1.4 * u, tip[1]);
          ctx.lineTo(tip[0] + 1.4 * u, tip[1]); ctx.quadraticCurveTo(px + (d * 3.4 + flow * 0.5) * u, py + len * 0.5 * u, px + 1.4 * u, py + 1 * u); ctx.closePath();
          fill(d < 0 ? shade(color, -0.18) : color);
        }
        ctx.beginPath(); ctx.ellipse(px, py + 0.8 * u, 1.9 * u, 1.6 * u, 0, 0, TAU); fill(shade(color, -0.1));
        break;
      }
      case 8: { // perles
        const pearl = (x, y, r) => {
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
          ctx.fillStyle = "#f7f1ea"; ctx.fill(); ctx.lineWidth = 0.35 * u; ctx.strokeStyle = "#9a8f9c"; ctx.stroke();
          ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.32, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill();
        };
        clipped(() => {
          const n = Math.max(8, Math.round(w / u));
          for (let i = 0; i <= n; i += 1) { const [x, y] = at(i / n); pearl(x, y + 0.6 * u, 0.95 * u); }
        });
        pearl(px, py + 1.6 * u, 1.5 * u);
        break;
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- les ailes
  // Une aile, dans son repère : la racine en (0, 0) contre le dos, l'aile s'ouvre vers x < 0 et vers le haut (environ
  // 26 de long). dark : l'aile du fond, plus sombre.
  function wing(ctx, kind, t, dark) {
    const lw = 1.2;
    const ink = () => { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    const fillG = (stops, x0, y0, x1, y1) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), dark ? shade(c, -0.22) : c));
      ctx.fillStyle = g; ctx.fill();
    };
    switch (kind) {
      case 1: { // ange : des plumes blanches en éventail, rangées par rangées
        const tips = [[-25, -12], [-22, -4], [-17, 1.5], [-10.5, 4], [-4, 3.6]];
        const outline = () => {
          ctx.beginPath();
          ctx.moveTo(1, -1.5);
          ctx.bezierCurveTo(-4, -12, -13, -22, -24, -23);
          ctx.quadraticCurveTo(-28.5, -18, -25, -12);
          for (let i = 1; i < tips.length; i += 1) {
            const [x0, y0] = tips[i - 1], [x1, y1] = tips[i];
            ctx.quadraticCurveTo((x0 + x1) / 2 + 1.6, (y0 + y1) / 2 - 1.2, x1, y1);
          }
          ctx.quadraticCurveTo(-1, 2.2, 1, -1.5);
          ctx.closePath();
        };
        outline(); fillG(["#ffffff", "#f1ecfa", "#d8cdeb"], -6, -18, -18, 4); ink();
        ctx.save(); outline(); ctx.clip();
        // Les rangées de plumes : les grandes au bord, les petites près de la racine.
        ctx.strokeStyle = "rgba(120,100,160,.45)"; ctx.lineWidth = 0.7;
        for (const [x, y] of tips.slice(0, 4)) { ctx.beginPath(); ctx.moveTo(x * 0.45, y * 0.45 - 3); ctx.quadraticCurveTo(x * 0.75, y * 0.7 - 2, x + 1.2, y - 1); ctx.stroke(); }
        ctx.beginPath();
        for (let i = 0; i < 5; i += 1) { const x = -6 - i * 3.6, y = -9 - i * 2.4; ctx.moveTo(x + 3, y + 3.4); ctx.quadraticCurveTo(x - 0.4, y + 2.8, x - 0.8, y + 5.6); }
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-2, -4); ctx.bezierCurveTo(-6, -12, -14, -19, -23, -21); ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
        break;
      }
      case 2: { // papillon : la grande aile du haut, la petite du bas, leurs nervures et leurs points blancs
        const up = () => { ctx.beginPath(); ctx.moveTo(0.5, -1); ctx.bezierCurveTo(-3, -14, -14, -26, -24, -23); ctx.bezierCurveTo(-29, -20, -25, -9, -14, -4.5); ctx.quadraticCurveTo(-6, -1.4, 0.5, -1); ctx.closePath(); };
        const low = () => { ctx.beginPath(); ctx.moveTo(0.5, -0.5); ctx.bezierCurveTo(-6, -1.5, -15, 1, -16, 7); ctx.bezierCurveTo(-16.5, 12, -9, 12.5, -5, 7.5); ctx.quadraticCurveTo(-2, 4, 0.5, -0.5); ctx.closePath(); };
        for (const [path, a, b] of [[low, "#ff9a3c", "#ffd36b"], [up, "#ff7a2a", "#ffc24a"]]) {
          path(); fillG([b, a], -4, -6, -22, -16);
          ctx.save(); path(); ctx.clip();
          // La bordure noire et ses points blancs, les nervures.
          path(); ctx.lineWidth = 5; ctx.strokeStyle = dark ? "#151018" : "#231a26"; ctx.stroke();
          ctx.strokeStyle = "rgba(35,26,38,.75)"; ctx.lineWidth = 0.8; ctx.beginPath();
          if (path === up) { ctx.moveTo(0, -1); ctx.lineTo(-21, -19); ctx.moveTo(-6, -5); ctx.lineTo(-25, -12); ctx.moveTo(-4, -2.5); ctx.lineTo(-16, -5); }
          else { ctx.moveTo(0, -0.5); ctx.lineTo(-13, 6); ctx.moveTo(-3, 1); ctx.lineTo(-8, 9); }
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.92)";
          const dots = path === up ? [[-23, -20.5], [-25.6, -16], [-26, -11.5], [-20, -22.5]] : [[-14.6, 7.5], [-11, 10.2]];
          for (const [x, y] of dots) { ctx.beginPath(); ctx.arc(x, y, 0.8, 0, TAU); ctx.fill(); }
          ctx.restore();
          path(); ink();
        }
        break;
      }
      case 3: case 4: { // démon (rouge, pointu, une griffe) et chauve-souris (sombre, festonnée) : une membrane sur des doigts
        const demon = kind === 3;
        const wrist = [-11, -17];
        const tips = demon ? [[-28, -14], [-25, -3], [-17, 3], [-7, 3.5]] : [[-27, -11], [-24, -2.5], [-16.5, 2.5], [-7.5, 3]];
        const membrane = () => {
          ctx.beginPath(); ctx.moveTo(0.5, -1.5); ctx.quadraticCurveTo(-4, -16, wrist[0], wrist[1]); ctx.quadraticCurveTo(-20, -20, tips[0][0], tips[0][1]);
          for (let i = 1; i < tips.length; i += 1) {
            const [x0, y0] = tips[i - 1], [x1, y1] = tips[i];
            // Le bord entre deux doigts se creuse vers la racine.
            const mx = (x0 + x1) / 2 * 0.78, my = (y0 + y1) / 2 * 0.78 + (demon ? -2.4 : -3.6);
            ctx.quadraticCurveTo(mx, my, x1, y1);
          }
          ctx.quadraticCurveTo(-2, 0, 0.5, -1.5); ctx.closePath();
        };
        membrane();
        fillG(demon ? ["#c8283a", "#7e1424", "#3a0a14"] : ["#5a4a6e", "#3a2f4a", "#211a2c"], -4, -16, -22, 2);
        ctx.save(); membrane(); ctx.clip();
        ctx.beginPath(); ctx.ellipse(-9, -8, 9, 4, -0.6, 0, TAU); ctx.fillStyle = demon ? "rgba(255,120,120,.18)" : "rgba(200,180,230,.14)"; ctx.fill();
        ctx.restore();
        membrane(); ink();
        // Les doigts : du poignet à chaque pointe.
        ctx.beginPath(); ctx.moveTo(0.5, -1.5); ctx.quadraticCurveTo(-4, -16, wrist[0], wrist[1]);
        for (const [x, y] of tips) { ctx.moveTo(wrist[0], wrist[1]); ctx.quadraticCurveTo((wrist[0] + x) / 2, (wrist[1] + y) / 2 - 1.5, x, y); }
        ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.lineWidth = 1.2; ctx.strokeStyle = demon ? (dark ? "#5a0e1a" : "#8e1a2a") : (dark ? "#2a2236" : "#4a3d5c"); ctx.stroke();
        // La griffe du poignet (démon), ou un petit pouce (chauve-souris).
        ctx.beginPath(); ctx.moveTo(wrist[0] + 0.6, wrist[1] - 0.6);
        ctx.quadraticCurveTo(wrist[0] + (demon ? 1.5 : 0.8), wrist[1] - (demon ? 4.6 : 3), wrist[0] + (demon ? 3.6 : 2.2), wrist[1] - (demon ? 5.2 : 3.2));
        ctx.quadraticCurveTo(wrist[0] + 1.8, wrist[1] - 2.4, wrist[0] + 1.6, wrist[1] + 0.4); ctx.closePath();
        ctx.fillStyle = demon ? "#f4efe6" : "#3a2f4a"; ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = INK; ctx.stroke();
        break;
      }
      case 5: { // fée : deux paires d'ailes fines, transparentes, irisées, avec leurs nervures blanches
        const pair = (len, h, rot) => {
          ctx.save(); ctx.rotate(rot);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-len * 0.3, -h, -len * 0.85, -h * 1.1, -len, -h * 0.2); ctx.bezierCurveTo(-len * 0.8, h * 0.8, -len * 0.3, h * 0.6, 0, 0); ctx.closePath();
          const g = ctx.createLinearGradient(0, 0, -len, 0);
          g.addColorStop(0, "rgba(190,255,250,.55)"); g.addColorStop(0.5, "rgba(210,190,255,.5)"); g.addColorStop(1, "rgba(255,190,230,.6)");
          ctx.fillStyle = g; ctx.fill();
          ctx.lineWidth = 0.9; ctx.strokeStyle = dark ? "rgba(90,120,150,.8)" : "rgba(70,110,140,.9)"; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(-len * 0.5, -h * 0.35, -len * 0.92, -h * 0.25);
          ctx.moveTo(-len * 0.35, -h * 0.25); ctx.lineTo(-len * 0.55, -h * 0.75); ctx.moveTo(-len * 0.6, -h * 0.3); ctx.lineTo(-len * 0.8, h * 0.25);
          ctx.lineWidth = 0.5; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.stroke();
          // Une étincelle qui court sur l'aile.
          const q = (t * 0.7 + rot) % 1;
          ctx.beginPath(); ctx.arc(-len * (0.2 + q * 0.7), -h * 0.3 * Math.sin(q * Math.PI), 0.7, 0, TAU); ctx.fillStyle = `rgba(255,255,255,${0.9 * Math.sin(q * Math.PI)})`; ctx.fill();
          ctx.restore();
        };
        pair(25, 7, -0.62);
        pair(16, 5, 0.32);
        break;
      }
    }
  }
  // Le battement : lent au repos, plus vif en marchant, à toute vitesse en l'air ; les ailes de fée vrombissent toujours.
  function flapOf(s, kind) {
    const t = s.t || 0;
    const walk = s.pose === "walk" ? clamp(s.speed || 0, 0, 1) : 0;
    const air = s.jump?.stage === "air";
    if (s.pose === "sleep") return { a: 0.55, k: 0.82 };   // repliées
    if (kind === 5) return { a: Math.sin(t * (air ? 46 : 30)) * (air ? 0.22 : 0.1), k: 1 };
    if (air) return { a: Math.sin(t * 15) * 0.5 - 0.1, k: 1 };
    if (s.pose === "dance") return { a: Math.sin((s.beat || 0)) * 0.3, k: 1 };
    return { a: Math.sin(t * (2 + walk * 5)) * (0.08 + walk * 0.18) + walk * 0.12, k: 1 };
  }
  // De profil (trois quarts) : les deux ailes derrière le corps, celle du fond plus haut et plus sombre.
  // W : { x, y } la racine sur le dos, u la taille, a l'inclinaison (Mochi à quatre pattes, le Kafantôme qui file...).
  function wings(ctx, s, W) {
    const kind = s.look?.ai | 0;
    if (!kind || !WINGS[kind]) return;
    const f = flapOf(s, kind);
    const t = s.t || 0;
    ctx.save();
    ctx.translate(W.x, W.y);
    ctx.rotate(W.a || 0);
    ctx.scale(W.u || 1, W.u || 1);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    // Celle du fond : décalée vers l'avant, plus haute, un peu plus petite (en perspective).
    ctx.save(); ctx.translate(2.6, -1.6); ctx.rotate(0.32 + f.a * 0.9); ctx.scale(0.86 * f.k, 0.86); wing(ctx, kind, t, true); ctx.restore();
    ctx.save(); ctx.rotate(f.a); ctx.scale(f.k, 1); wing(ctx, kind, t, false); ctx.restore();
    ctx.restore();
  }
  // De face ou de dos (l'œuf) : une aile de chaque côté, en miroir, qui battent ensemble. spread : de combien elles
  // s'écartent du milieu du dos.
  function wingsPair(ctx, s, x, y, u, spread, turn = 0) {
    const kind = s.look?.ai | 0;
    if (!kind || !WINGS[kind]) return;
    const f = flapOf(s, kind);
    const t = s.t || 0;
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.translate(x + d * spread + turn * 2, y);
      // L'aile s'ouvre vers x < 0 : à droite, on la retourne. Celle du côté où l'on regarde est un peu raccourcie.
      ctx.scale(-d * u * (1 - d * turn * 0.18), u);
      ctx.rotate(0.1 + f.a);
      wing(ctx, kind, t, false);
      ctx.restore();
    }
  }

  window.WorldGear = { PACKS, SHOW, NECKS, NECK_COLORS, WINGS, shown, pack, strap, packBack, neck, wings, wingsPair };
})();
