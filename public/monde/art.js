/* Monde 2D — dessin vectoriel des personnages, smileys, noms et bulles.
   Un petit bonhomme en forme d'œuf, contour sombre façon dessin animé, qui s'étire et s'écrase.
   Tout est tracé à la volée : net à toutes les tailles, rien à télécharger. */
(() => {
  "use strict";

  const INK = "#1a1420";
  const FONT = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';

  // Palette de l'app : orange Immigré, rose, or, bleu, vert, violet, glace…
  const COLORS = [
    { label: "Orange Immigré", body: "#ff6a3d" },
    { label: "Rose néon", body: "#ff5c8a" },
    { label: "Or", body: "#ffd32e" },
    { label: "Bleu", body: "#58a6ff" },
    { label: "Vert", body: "#50d2a0" },
    { label: "Violet", body: "#8e69ff" },
    { label: "Glace", body: "#62d9ff" },
    { label: "Rouge", body: "#e5484d" },
    { label: "Crème", body: "#f3e3c3" },
    { label: "Gris", body: "#a3a9b3" },
    { label: "Nuit", body: "#3b3f4a" },
    { label: "Caramel", body: "#c07a45" },
    // Les trois en plus des oreilles, du nez et de la queue (parts.js, PAINT), puis d'autres. Toujours ajouter à la fin :
    // un look enregistré garde son numéro (et le serveur, LOOK.c dans bot/online/src/world.js, borne le nombre).
    { label: "Blanc", body: "#f7f3ee" },
    { label: "Noir", body: "#25222b" },
    { label: "Rose", body: "#ffb3c7" },
    { label: "Corail", body: "#ff8066" },
    { label: "Pêche", body: "#ffb38a" },
    { label: "Citron", body: "#e8ff6a" },
    { label: "Menthe", body: "#8dffb8" },
    { label: "Sapin", body: "#2f8f5b" },
    { label: "Turquoise", body: "#2ec4b6" },
    { label: "Ciel", body: "#9fd8ff" },
    { label: "Marine", body: "#2a4a8a" },
    { label: "Lavande", body: "#c3a6ff" },
    { label: "Prune", body: "#7a2e6b" },
    { label: "Fuchsia", body: "#e83fbf" },
    { label: "Bordeaux", body: "#8a2232" },
    { label: "Chocolat", body: "#6b4226" },
    { label: "Sable", body: "#e0c48a" },
    { label: "Kaki", body: "#8a8a4a" },
    { label: "Ardoise", body: "#5f7488" },
    { label: "Orchidée", body: "#dd6faf" },
    { label: "Barbe à papa", body: "#ea78b3" },
  ];
  const HATS = [
    { label: "Aucun", short: "—" },
    { label: "Casque gamer", short: "🎧" },
    { label: "Casquette", short: "🧢" },
    { label: "Bonnet", short: "◠" },
    { label: "Bob", short: "◡" },
    { label: "Couronne", short: "♛" },
    { label: "Antenne de bobot", short: "📡" },
    { label: "Cornes", short: "😈" },
    { label: "Nœud", short: "🎀" },
    { label: "Fleur", short: "🌸" },
    { label: "Auréole", short: "😇" },
    { label: "Haut-de-forme", short: "🎩" },
    // Plus proposés (gone) : gardés à leur place pour que les numéros des suivants ne bougent pas.
    { label: "Chapeau de sorcière", short: "🧙", gone: true },
    { label: "Citrouille", short: "🎃", gone: true },
    { label: "Bonnet de Noël", short: "🎅", season: "noel" },
  ];
  const EMOTES = [
    { label: "Sourire" },
    { label: "MDR" },
    { label: "Keur keur" },
    { label: "Ouin ouin" },
    { label: "Clin d'œil" },
    { label: "Choc" },
    { label: "Colère" },
    { label: "Gêné" },
    { label: "Stylé" },
    { label: "Dodo" },
    { label: "Kafouille" },
    { label: "Kafpoints" },
  ];

  // ---------- Couleurs ----------

  const shadeCache = new Map();
  function shade(hex, amount) {
    const key = `${hex}${amount}`;
    if (shadeCache.has(key)) return shadeCache.get(key);
    const value = parseInt(hex.slice(1), 16);
    let r = value >> 16, g = (value >> 8) & 255, b = value & 255;
    if (amount >= 0) { r += (255 - r) * amount; g += (255 - g) * amount; b += (255 - b) * amount; }
    else { r *= 1 + amount; g *= 1 + amount; b *= 1 + amount; }
    const out = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    shadeCache.set(key, out);
    return out;
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const easeOutBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

  // ---------- Formes ----------

  // Œuf : plus large en bas, un peu pointu en haut.
  function egg(ctx, cx, cy, w, h) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h / 2);
    ctx.bezierCurveTo(cx + w * 0.31, cy - h / 2, cx + w / 2, cy - h * 0.2, cx + w / 2, cy + h * 0.08);
    ctx.bezierCurveTo(cx + w / 2, cy + h * 0.34, cx + w * 0.28, cy + h / 2, cx, cy + h / 2);
    ctx.bezierCurveTo(cx - w * 0.28, cy + h / 2, cx - w / 2, cy + h * 0.34, cx - w / 2, cy + h * 0.08);
    ctx.bezierCurveTo(cx - w / 2, cy - h * 0.2, cx - w * 0.31, cy - h / 2, cx, cy - h / 2);
    ctx.closePath();
  }

  // ---------- Les persos bâtis sur l'œuf (look.p) ----------
  // Le Cyclope, le Petit gris et la Pastèque ont le corps de l'œuf : ses pieds, ses bras, ses danses, ses verres, ses
  // gestes, et tout ce qui se porte (chapeaux, cheveux, sacs, ailes, yeux, cils…). Seuls changent leur silhouette,
  // leur visage et leurs détails. Toujours ajouter à la fin de WorldPersos.LIST (persos.js) ; LOOK.p dans world.js.
  const SKINS = { 8: "cyclope", 9: "gris", 10: "pasteque" };
  const skinOf = (look) => SKINS[look?.p | 0] || "";
  // La Pastèque se coupe en tranche quand on veut (look.pf, depuis le sac) ; le Petit gris monte dans sa soucoupe (look.sc).
  const isSlice = (look) => skinOf(look) === "pasteque" && (look.pf | 0) === 1;
  const ridesUfo = (look) => skinOf(look) === "gris" && (look.sc | 0) === 1;
  // La place du visage dans le corps (w, h : la boîte de l'œuf) : les yeux, leur taille, la bouche.
  function faceLayout(look, cx, cy, w, h, turn) {
    const skin = skinOf(look), slice = isSlice(look);
    // Les yeux d'alien (amande noire) ; les autres yeux choisis restent plus petits pour tenir dans le crâne.
    const grey = skin === "gris" && !(look.ef | 0) && (look.e | 0) <= 1 && !window.WorldParts?.iris?.(look);
    const L = skin === "cyclope" ? { y: -0.13, spread: 0, sx: 1.85, sy: 1.7, mouth: 0.2 }
      : grey ? { y: -0.19, spread: 0.25, sx: 1.3, sy: 1.12, mouth: 0.03 }
      : skin === "gris" ? { y: -0.19, spread: 0.22, sx: 1.12, sy: 1.02, mouth: 0.04 }
        : slice ? { y: 0.03, spread: 0.17, sx: 0.86, sy: 0.86, mouth: 0.2 }
          : { y: -0.1, spread: 0.2, sx: 1, sy: 1, mouth: 0.13 };
    const look1 = turn * w * 0.11;
    return {
      skin, slice, cyc: skin === "cyclope", alien: skin === "gris", grey, look1,
      eyeY: cy + h * L.y, left: cx - w * L.spread + look1, right: cx + w * L.spread + look1,
      ex: w * 0.13 * L.sx, ey: w * 0.16 * L.sy, mouthY: cy + h * L.mouth, mouthX: cx + look1 * 0.9,
    };
  }
  // La silhouette : le contour qui sert au corps, au crâne des cheveux et au cou. part : "head" ou "torso" (Petit gris).
  function skinPath(ctx, look, cx, cy, w, h, part = "") {
    const skin = skinOf(look);
    if (skin === "gris") {
      ctx.beginPath();
      if (part !== "torso") ctx.ellipse(cx, cy - h * 0.17, w * 0.54, h * 0.33, 0, 0, Math.PI * 2);
      if (part !== "head") { ctx.moveTo(cx + w * 0.27, cy + h * 0.3); ctx.ellipse(cx, cy + h * 0.3, w * 0.27, h * 0.21, 0, 0, Math.PI * 2); }
      return;
    }
    if (isSlice(look)) {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.09, cy - h * 0.43);
      ctx.quadraticCurveTo(cx, cy - h * 0.55, cx + w * 0.09, cy - h * 0.43);
      ctx.lineTo(cx + w * 0.6, cy + h * 0.27);
      ctx.quadraticCurveTo(cx, cy + h * 0.68, cx - w * 0.6, cy + h * 0.27);
      ctx.closePath();
      return;
    }
    if (skin === "pasteque") { ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.02, w * 0.55, h * 0.48, 0, 0, Math.PI * 2); return; }
    egg(ctx, cx, cy, w, h);
  }
  // L'ovale de la tête (oreilles, lacets, cheveux de parts.js et tete.js) : la tranche de Pastèque n'a qu'une pointe
  // étroite en haut, la Pastèque ronde est plus large et plus basse que l'œuf.
  function headOval(look, cy) {
    if (isSlice(look)) return { y: cy - BODY_H * 0.12, rx: BODY_W * 0.24, ry: BODY_H * 0.32, unit: BODY_W / 2 / 12 * 0.85 };
    if (skinOf(look) === "pasteque") return { y: cy + BODY_H * 0.02, rx: BODY_W * 0.55, ry: BODY_H * 0.48 };
    return { y: cy - BODY_H * 0.04, rx: BODY_W / 2, ry: BODY_H / 2 };
  }
  // Où s'accrochent les bras, le sac, les bretelles, les ailes et le cou : le torse du Petit gris est petit.
  function skinRig(look) {
    if (skinOf(look) === "gris") return { armX: 0.31, armY: 0.2, arm: 0.86, footX: 6, foot: 5.6, packX: -0.2, packY: 0.05, strapX: 0.2, strapY: [0.12, 0.46], wingY: 0.12, wingX: 0.34, wing: 1.2, neckY: 0.13, neckW: 0.36, tailX: -0.22, tailY: 0.4 };
    if (isSlice(look)) return { armX: 0.5, armY: 0.1, arm: 1, footX: 9, foot: 7, packX: -0.32, packY: -0.05, strapX: 0.29, strapY: [-0.12, 0.3], wingY: 0.02, wingX: 0.34, wing: 1.05, neckY: 0.26, neckW: 0.44, tailX: -0.42, tailY: 0.26 };
    if (skinOf(look) === "pasteque") return { armX: 0.56, armY: 0.1, arm: 1, footX: 8.5, foot: 7, packX: -0.34, packY: -0.22, strapX: 0.4, strapY: [-0.24, 0.28], wingY: -0.06, wingX: 0.4, wing: 1.1, neckY: 0.24, neckW: 0.46, tailX: -0.44, tailY: 0.24 };
    if (skinOf(look) === "cyclope") return { armX: 0.5, armY: 0.12, arm: 1, footX: 8, foot: 7, packX: -0.3, packY: -0.27, strapX: 0.37, strapY: [-0.2, 0.28], wingY: -0.06, wingX: 0.36, wing: 1.08, neckY: 0.27, neckW: 0.42, tailX: -0.4, tailY: 0.26 };
    return { armX: 0.46, armY: 0.12, arm: 1, footX: 8, foot: 7, packX: -0.3, packY: -0.27, strapX: 0.37, strapY: [-0.2, 0.28], wingY: -0.06, wingX: 0.36, wing: 1.08, neckY: 0.23, neckW: 0.42, tailX: -0.4, tailY: 0.26 };
  }
  // Le corps peint : dégradé de la couleur choisie, contour, reflet, et ce qui fait chaque perso.
  function paintSkin(ctx, look, cx, cy, w, h, color, angry, time) {
    const skin = skinOf(look);
    const fill = (part = "") => {
      skinPath(ctx, look, cx, cy, w, h, part);
      const g = ctx.createLinearGradient(cx - w * 0.4, cy - h * 0.5, cx + w * 0.3, cy + h * 0.5);
      g.addColorStop(0, shade(color, 0.28)); g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.22));
      ctx.fillStyle = g; ctx.fill();
      if (angry) { ctx.fillStyle = `rgba(255, 40, 40, ${0.22 + Math.sin(time * 8) * 0.06})`; ctx.fill(); }
    };
    const line = (lw = 2.6) => { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); };
    const shine = (x, y, rx, ry, a = -0.5) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fill(); };
    if (skin === "gris") {
      // Le petit torse, puis la grosse tête par-dessus (son menton couvre le haut du torse).
      fill("torso"); line();
      fill("head"); line();
      shine(cx - w * 0.26, cy - h * 0.36, w * 0.1, h * 0.06);
      return;
    }
    if (isSlice(look)) {
      // La tranche : la chair rouge (toujours), l'écorce de la couleur choisie, le liseré blanc et les pépins.
      skinPath(ctx, look, cx, cy, w, h);
      const g = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.4);
      g.addColorStop(0, "#ff7a8c"); g.addColorStop(1, "#ff3f5e");
      ctx.fillStyle = g; ctx.fill();
      if (angry) { ctx.fillStyle = `rgba(255, 40, 40, ${0.22 + Math.sin(time * 8) * 0.06})`; ctx.fill(); }
      ctx.save(); ctx.clip();
      const rind = (k, lw, stroke) => {
        ctx.beginPath(); ctx.moveTo(cx - w * 0.64, cy + h * (0.27 - k)); ctx.quadraticCurveTo(cx, cy + h * (0.68 - k), cx + w * 0.64, cy + h * (0.27 - k));
        ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke();
      };
      rind(-0.02, 13, color); rind(-0.02, 13, "rgba(0,0,0,.12)"); rind(0.05, 3.2, shade(color, -0.35)); rind(0.105, 3.4, "#fff6ea");
      ctx.fillStyle = INK;
      for (const [sx, sy, a] of [[0, -0.33, 0], [-0.1, -0.2, 0.25], [0.1, -0.2, -0.25], [-0.36, 0.13, 0.4], [0.36, 0.13, -0.4], [-0.2, 0.27, 0.2], [0.2, 0.27, -0.2]]) {
        ctx.beginPath(); ctx.ellipse(cx + w * sx, cy + h * sy, 1.1, 1.9, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      skinPath(ctx, look, cx, cy, w, h); line();
      shine(cx - w * 0.06, cy - h * 0.3, w * 0.035, h * 0.06, 0.4);
      return;
    }
    fill();
    if (skin === "pasteque") {
      // La pastèque entière : des rayures en zigzag, plus sombres que l'écorce, qui suivent sa rondeur.
      ctx.save(); ctx.clip();
      ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = shade(color, -0.38); ctx.lineWidth = 3.4;
      for (const k of [-0.86, -0.5, -0.16, 0.18, 0.52, 0.86]) {
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const v = -1 + i / 6, bulge = Math.sqrt(Math.max(0, 1 - v * v));
          const x = cx + w * 0.55 * k * (0.45 + 0.55 * bulge) + (i % 2 ? 1.4 : -1.4);
          const y = cy + h * 0.02 + h * 0.48 * v;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      skinPath(ctx, look, cx, cy, w, h); line();
      shine(cx - w * 0.24, cy - h * 0.24, w * 0.1, h * 0.07);
      // La petite queue en tire-bouchon sur le dessus (rentrée sous les cheveux et les chapeaux qui couvrent le haut).
      if (TOP_HATS.has(look.h | 0) || (look.hr | 0)) return;
      ctx.beginPath(); ctx.moveTo(cx + 1, cy - h * 0.46); ctx.quadraticCurveTo(cx - 1, cy - h * 0.58, cx + 4, cy - h * 0.6);
      ctx.quadraticCurveTo(cx + 8, cy - h * 0.6, cx + 6.5, cy - h * 0.55);
      ctx.lineWidth = 2.4; ctx.strokeStyle = "#6b4a22"; ctx.stroke();
      return;
    }
    line();
    shine(cx - w * 0.2, cy - h * 0.26, w * 0.1, h * 0.07);
  }
  // Le chapeau sur chaque silhouette : un peu plus bas sur la pointe de la tranche ou le haut de la pastèque, plus large
  // sur la grosse tête du Petit gris.
  const hatDrop = (look) => (isSlice(look) ? 3.5 : skinOf(look) === "pasteque" ? 1.8 : 0);
  // Les chapeaux qui couvrent le dessus du crâne (cornes, queue) ; l'antenne y est pour la queue (même tige au centre).
  const TOP_HATS = new Set([2, 3, 4, 5, 6, 11, 14]);
  const hatWide = (look) => (isSlice(look) ? 0.78 : skinOf(look) === "gris" ? 1.08 : skinOf(look) === "pasteque" ? 1.06 : 1);
  // La soucoupe du Petit gris, à la hauteur y au-dessus du sol : back, l'intérieur du cockpit (dessiné avant lui) ;
  // front, l'anneau de devant, le ventre et ses lumières (par-dessus le bas de son corps). tilt : penchée vers où il va.
  function saucer(ctx, y, tilt, time, half, ground = 13, spin = 0) {
    // Un disque de métal : le plateau du dessus (avec le cockpit creusé dedans), sa tranche où tournent les lumières,
    // et le ventre bombé dessous. Le Petit gris est assis dans le cockpit : "back" se dessine avant lui, "front" après.
    const RX = 31, RY = 9, HX = 18.5, HY = 5.4, BAND = 4.5;
    ctx.save();
    ctx.translate(0, y);
    ctx.rotate(tilt);
    ctx.lineJoin = "round";
    ctx.strokeStyle = INK;
    const metal = (y0, y1, stops) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
      return g;
    };
    if (half === "back") {
      // Le plateau entier, puis le creux du cockpit.
      ctx.beginPath();
      ctx.ellipse(0, 0, RX, RY, 0, 0, Math.PI * 2);
      ctx.fillStyle = metal(-RY, RY, ["#ffffff", "#c9d2df", "#8d98aa"]);
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, HX, HY, 0, 0, Math.PI * 2);
      ctx.fillStyle = metal(-HY, HY, ["#1c2233", "#3a4560"]);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }
    // Le rayon sous la soucoupe : un cône de lumière jusqu'au sol (ground), qui respire, où remontent des étincelles.
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    const low = Math.max(ground, 14);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-7, 10);
    ctx.lineTo(7, 10);
    ctx.lineTo(12 + pulse * 2, low);
    ctx.lineTo(-12 - pulse * 2, low);
    ctx.closePath();
    const cone = ctx.createLinearGradient(0, 10, 0, low);
    cone.addColorStop(0, `rgba(150, 255, 226, ${0.5 + pulse * 0.2})`);
    cone.addColorStop(1, "rgba(150, 255, 226, 0.08)");
    ctx.fillStyle = cone;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, low, 13 + pulse * 3, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(150, 255, 226, ${0.35 + pulse * 0.2})`;
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.9 + i / 3) % 1;
      const sx = Math.sin(i * 2.4 + time * 2) * (5 + (1 - k) * 4);
      ctx.beginPath();
      ctx.arc(sx, low - k * (low - 12), 0.9, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230, 255, 246, ${Math.sin(k * Math.PI) * 0.9})`;
      ctx.fill();
    }
    ctx.restore();
    // Le ventre bombé, et son petit feu qui clignote lentement.
    ctx.beginPath();
    ctx.ellipse(0, BAND + 1.5, 15, 6.5, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = metal(BAND, BAND + 12, ["#9aa5b8", "#4b5568"]);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 3.1);
    ctx.beginPath();
    ctx.arc(0, BAND + 6.6, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = blink > 0.5 ? "#9dffe0" : "#3d8f7c";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
    // La tranche du disque (sa moitié de devant, épaisse de BAND).
    ctx.beginPath();
    ctx.ellipse(0, 0, RX, RY, 0, 0, Math.PI);
    ctx.ellipse(0, BAND, RX, RY, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = metal(0, RY + BAND, ["#8a95a8", "#55607a", "#3b4458"]);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Le bord du plateau devant le Petit gris (entre le cockpit et le bord), et son reflet.
    ctx.beginPath();
    ctx.ellipse(0, 0, RX, RY, 0, 0, Math.PI);
    ctx.ellipse(0, 0, HX, HY, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = metal(0, RY, ["#dfe6f0", "#aab5c6"]);
    ctx.fill();
    // On ne repasse que le bord du cockpit : pas de trait entre le cockpit et le bord du plateau.
    ctx.beginPath();
    ctx.ellipse(0, 0, HX, HY, 0, 0, Math.PI);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0.4, (RX + HX) / 2, (RY + HY) / 2, 0, Math.PI * 0.6, Math.PI * 0.88);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.stroke();
    ctx.strokeStyle = INK;
    // Les lumières font le tour de la tranche (la soucoupe tourne sur elle-même, plus vite quand elle file) : on ne
    // voit que celles de devant, plus grosses au milieu, et chacune s'allume à son tour avec un halo.
    const HUES = ["#ff6fa8", "#7ff2ff", "#ffd84a", "#9dff8a", "#c79bff", "#ff9a5c"];
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a = spin + i * Math.PI * 2 / N;
      const depth = Math.sin(a);
      if (depth < 0.12) continue;
      const lx = Math.cos(a) * RX * 0.985, ly = depth * RY + BAND * 0.55;
      const on = 0.5 + 0.5 * Math.sin(time * 7 - i * 1.3);
      const hue = HUES[i % HUES.length];
      const r = 1.1 + depth * 0.8;
      ctx.save();
      ctx.globalAlpha = on * depth * 0.6;
      const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 3.2);
      halo.addColorStop(0, hue);
      halo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(lx - r * 3.2, ly - r * 3.2, r * 6.4, r * 6.4);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fillStyle = on > 0.72 ? "#fffbe0" : shade(hue, -0.3 + on * 0.4);
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }
  // Derrière le corps : les petites cornes du Cyclope (le chapeau les couvre).
  function skinBehind(ctx, look, cx, cy, w, h) {
    if (skinOf(look) !== "cyclope" || TOP_HATS.has(look.h | 0)) return;
    for (const side of [-1, 1]) {
      const x = cx + side * w * 0.2;
      ctx.beginPath();
      ctx.moveTo(x - side * 4.2, cy - h * 0.38);
      ctx.quadraticCurveTo(x + side * 1.5, cy - h * 0.52, x + side * 4.5, cy - h * 0.62);
      ctx.quadraticCurveTo(x + side * 6, cy - h * 0.47, x + side * 4.6, cy - h * 0.36);
      ctx.closePath();
      const g = ctx.createLinearGradient(x, cy - h * 0.62, x, cy - h * 0.36);
      g.addColorStop(0, "#fff8e4"); g.addColorStop(1, "#d9c79c");
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.lineJoin = "round"; ctx.stroke();
    }
  }

  function heart(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.35);
    ctx.bezierCurveTo(x - size * 0.55, y - size * 0.05, x - size * 0.42, y - size * 0.62, x, y - size * 0.3);
    ctx.bezierCurveTo(x + size * 0.42, y - size * 0.62, x + size * 0.55, y - size * 0.05, x, y + size * 0.35);
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Pièce Kafpoints : disque violet, couronne dorée, K jaune.
  function kafCoin(ctx, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd32e";
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.18);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = "#5b2bb5";
    ctx.fill();
    ctx.fillStyle = "#ffe14d";
    ctx.font = `900 ${r * 1.15}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("K", x, y + r * 0.06);
    ctx.restore();
  }

  // ---------- Verres du KafBar ----------

  const DRINKS = {
    pression: { glass: "mug", top: "#ffd45a", bottom: "#e08a1c", foam: "#fffaf0" },
    brune: { glass: "mug", top: "#9a5222", bottom: "#3a1608", foam: "#f3dfc2" },
    neon: { glass: "coupe", top: "#ff9ad6", bottom: "#ff3fa4" },
    diabolo: { glass: "tall", top: "#a8f7c2", bottom: "#23b864" },
    // Le Kafkafé (la cafetière de la Kafkuisine).
    cafe: { glass: "cup", top: "#7a4221", bottom: "#3b1a09", foam: "#c99357", body: "#fff6ec", band: "#ff6fa8" },
    soupe: { glass: "bowl", top: "#ffa04a", bottom: "#e0661c", body: "#5b8fe8", rim: "#eef4ff" },
    // Le Kebab des Sables (l'échoppe de l'Oasis) : deux kebabs, une sauce chacun, et le thé à la menthe.
    kebab: { glass: "kebab", sauce: "#ff5f9e" },
    kebabalg: { glass: "kebab", sauce: "#ffa21f" },
    the: { glass: "tea", top: "#f2ad45", bottom: "#b8601a" },
    // Les canettes du frigo du studio (soda0 à soda4, gratuites).
    soda0: { glass: "can", body: "#ff5fb4" },
    soda1: { glass: "can", body: "#ffd23e" },
    soda2: { glass: "can", body: "#ff9a3c" },
    soda3: { glass: "can", body: "#7dff6a" },
    soda4: { glass: "can", body: "#4fe0ff" },
  };
  // Les verres et plats dessinés dans un autre fichier (la carte du Kafé Chez Kaf, kafe-carte.js) : leurs styles
  // rejoignent DRINKS, leur dessin GLASSES (style.glass → fonction).
  const GLASSES = {};
  function defineDrinks(styles, glasses) {
    Object.assign(DRINKS, styles);
    Object.assign(GLASSES, glasses);
  }
  // Les animations par verre ou plat (tenus.js) : (ctx, level, t, style), le pied du verre en (0, 0).
  const HELD_FX = {};
  const defineFx = (fx) => Object.assign(HELD_FX, fx);
  // localDrinks : un verre qui a une autre allure selon le lieu (le café du Far West n'est pas celui du Kafé).
  let localDrink = null;
  const localDrinks = (fn) => { localDrink = fn; };
  const GLASS = "rgba(220, 235, 255, .3)";
  const GLASS_LINE = "#1f1226";

  // Un verre, son pied posé en (x, y). level : ce qu'il reste à boire (0 à 1), tilt : penché (radians),
  // handle : côté de l'anse d'une chope (1 à droite, -1 à gauche).
  function drawDrink(ctx, item, x, y, level = 1, tilt = 0, handle = 1) {
    const style = localDrink?.(item) || DRINKS[item] || DRINKS.pression;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (style.glass === "mug") mug(ctx, style, level, handle);
    else if (style.glass === "coupe") coupe(ctx, style, level);
    else if (style.glass === "cup") cup(ctx, style, level, handle);
    else if (style.glass === "bowl") bowl(ctx, style, level);
    else if (style.glass === "kebab") kebab(ctx, style, level);
    else if (style.glass === "tea") tea(ctx, style, level);
    else if (style.glass === "can") can(ctx, style, level);
    else if (GLASSES[style.glass]) GLASSES[style.glass](ctx, style, level, handle);
    else tall(ctx, style, level);
    // L'animation propre à ce verre ou ce plat (tenus.js), par-dessus son dessin.
    if (!measuring) HELD_FX[item]?.(ctx, level, performance.now() / 1000, style);
    ctx.restore();
  }

  // ---------- Tenir un objet ----------
  // Où la main prend chaque verre ou plat : mesuré une fois sur son propre dessin (sa boîte, le pied en (0, 0)),
  // pour que la main soit dessus et pas à côté. Une anse (le dessin change d'un côté à l'autre) : la main la
  // prend. Un plat large et bas : il repose sur la paume. Le reste : la main l'entoure, un peu sous le milieu.
  const FOOD_GLASSES = new Set(["kebab", "bowl", "pastry", "tarte", "tartiflette", "stew", "raclette", "fondue", "croute", "beans"]);
  const grips = new WeakMap();
  let measuring = false;
  function boxOf(item, handle) {
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const g = c.getContext("2d", { willReadFrequently: true });
    measuring = true;
    try { drawDrink(g, item, 48, 72, 1, 0, handle); } finally { measuring = false; }
    const data = g.getImageData(0, 0, 96, 96).data;
    let x1 = 96, y1 = 96, x2 = -1, y2 = -1;
    for (let y = 0; y < 96; y += 1) for (let x = 0; x < 96; x += 1) {
      if (data[(y * 96 + x) * 4 + 3] < 40) continue;
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
      if (y < y1) y1 = y;
      if (y > y2) y2 = y;
    }
    if (x2 < 0) return null;
    // La largeur d'une ligne : pour reconnaître une soucoupe (le pied bien plus large que le milieu).
    const rowWidth = (y) => {
      let a = -1, b = -1;
      for (let x = 0; x < 96; x += 1) if (data[(y * 96 + x) * 4 + 3] >= 40) { if (a < 0) a = x; b = x; }
      return a < 0 ? 0 : b - a + 1;
    };
    return { x1: x1 - 48, x2: x2 + 1 - 48, y1: y1 - 72, y2: y2 + 1 - 72, foot: rowWidth(y2 - 1), mid: rowWidth(Math.round((y1 + y2) / 2)) };
  }
  // La boîte d'un verre ou d'un plat (pied en (0, 0)), mesurée une fois : pour le poser centré (une assiette, une table).
  const boxes = new Map();
  function measuredBox(item, handle = 1) {
    const key = `${item}|${handle}`;
    if (!boxes.has(key)) {
      let box = null;
      try { box = boxOf(item, handle); } catch { box = null; }
      boxes.set(key, box);
    }
    return boxes.get(key);
  }
  function gripOf(item) {
    const style = localDrink?.(item) || DRINKS[item] || DRINKS.pression;
    let grip = grips.get(style);
    if (grip) return grip;
    const food = Boolean(style.food) || FOOD_GLASSES.has(style.glass);
    grip = { kind: "wrap", x: 0, y: -7, food, w: 10, h: 14 };
    try {
      const right = boxOf(item, 1);
      const left = boxOf(item, -1);
      if (right) {
        const w = right.x2 - right.x1;
        const h = right.y2 - right.y1;
        grip.w = w;
        grip.h = h;
        if (left && right.x2 - left.x2 > 2.5 && right.x1 - left.x1 > 2.5) {
          // L'anse est du côté « handle » : la main la prend, à mi-hauteur.
          grip = { ...grip, kind: "handle", x: right.x2 - 2, y: right.y1 + h * 0.5 };
        } else if (w > h * 1.45 || (right.foot > right.mid * 1.35 && right.foot >= 14)) {
          // Un plat, ou une tasse sur sa soucoupe : la paume dessous.
          grip = { ...grip, kind: "plate", x: (right.x1 + right.x2) / 2, y: right.y2 + 0.5 };
        } else {
          grip = { ...grip, x: (right.x1 + right.x2) / 2, y: right.y2 - h * 0.4 };
        }
      }
    } catch {}
    grips.set(style, grip);
    return grip;
  }
  const isFood = (item) => gripOf(item).food;
  // L'objet tenu, sa prise en (0, 0) : là où est la main. handle : le côté de l'anse (vers le poignet). tilt
  // le penche autour de la main (un plat ou un sandwich se penche bien moins qu'un verre).
  let heldShrink = 1;          // le verre fini qui rétrécit dans la main (drinking, ending), pour le perso en cours de dessin
  function drawHeld(ctx, item, level = 1, tilt = 0, handle = 1) {
    const grip = gripOf(item);
    const x = grip.kind === "handle" ? -grip.x * handle : -grip.x;
    ctx.save();
    if (heldShrink < 1) ctx.scale(heldShrink, heldShrink);
    ctx.rotate(grip.food || grip.kind === "plate" ? tilt * 0.35 : tilt);
    drawDrink(ctx, item, x, -grip.y, level, 0, handle);
    ctx.restore();
    return grip;
  }

  // Une canette de soda : le corps de sa couleur, une bande claire, le dessus en alu avec sa languette. Elle ne
  // se vide pas à l'œil ; quand il n'en reste presque plus (level), le haut s'assombrit.
  function can(ctx, style, level) {
    const w = 8.6;
    const h = 15;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = GLASS_LINE;
    roundRect(ctx, -w / 2, -h, w, h, 2.2);
    ctx.fillStyle = style.body;
    ctx.fill();
    // Le métal arrondi, en aplats : le bord droit dans l'ombre.
    ctx.fillStyle = "rgba(20, 8, 30, .2)";
    ctx.fillRect(w / 2 - 2.6, -h + 1.2, 2.2, h - 2.2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.fillRect(-w / 2 + 0.8, -h * 0.62, w - 1.6, 3.2);
    ctx.beginPath();
    ctx.arc(0.4, -h * 0.62 + 1.6, 1.15, 0, Math.PI * 2);
    ctx.fillStyle = style.body;
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, .7)";
    ctx.fillRect(-w / 2 + 1.1, -h + 2.2, 1.2, h - 5);
    ctx.fillStyle = "rgba(20, 8, 30, .25)";
    ctx.fillRect(-w / 2 + 0.6, -2.4, w - 1.2, 1);
    ctx.fillStyle = "#e6e8f2";
    ctx.beginPath();
    ctx.ellipse(0, -h, w / 2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = GLASS_LINE;
    ctx.beginPath();
    ctx.moveTo(-1.6, -h - 0.2);
    ctx.lineTo(1.6, -h - 0.2);
    ctx.stroke();
    if (level < 0.35) {
      ctx.fillStyle = "rgba(20, 8, 30, .22)";
      roundRect(ctx, -w / 2, -h, w, h * 0.4, 2.2);
      ctx.fill();
    }
  }

  // De la vapeur qui ondule au-dessus d'une boisson chaude (moins quand il n'en reste plus beaucoup).
  function steam(ctx, y, spread, level) {
    if (level < 0.05 || measuring) return;
    const t = performance.now() / 1000;
    ctx.save();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "rgba(255, 255, 255, .78)";
    for (let k = 0; k < 3; k += 1) {
      const x0 = (k - 1) * spread;
      const rise = (t * 0.9 + k * 0.37) % 1;
      ctx.globalAlpha = Math.min(1, level * 1.5) * Math.sin(Math.PI * rise);
      ctx.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const yy = y - 1 - i * 1.6 - rise * 3;
        const xx = x0 + Math.sin(t * 4 + i * 0.9 + k * 2) * 1.2;
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tasse de café : soucoupe, anse, bande rose, crème sur le dessus, vapeur.
  function cup(ctx, style, level, handle) {
    const rim = -11;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GLASS_LINE;
    ctx.beginPath();
    ctx.ellipse(0, -1, 8, 1.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = style.body;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(handle * 6.4, -6.8, 2.6, 2.9, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = style.body;
    ctx.stroke();
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-5.6, rim);
      ctx.quadraticCurveTo(-5.4, -2.2, -2.6, -1.8);
      ctx.lineTo(2.6, -1.8);
      ctx.quadraticCurveTo(5.4, -2.2, 5.6, rim);
      ctx.closePath();
    };
    body();
    ctx.fillStyle = style.body;
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    ctx.fillStyle = style.band;
    ctx.fillRect(-6, -7.6, 12, 2.2);
    ctx.restore();
    body();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    // L'ouverture, et le café dedans (plus bas quand on a bu).
    ctx.beginPath();
    ctx.ellipse(0, rim, 5.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(style.body, -0.12);
    ctx.fill();
    if (level > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, rim, 5.6, 1.7, 0, 0, Math.PI * 2);
      ctx.clip();
      const surface = rim + (1 - level) * 1.6;
      ctx.beginPath();
      ctx.ellipse(0, surface, 4.8, 1.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = liquid(ctx, style, surface - 1.3, surface + 1.3);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-0.6, surface - 0.2, 2.6, 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = style.foam;
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(0, rim, 5.6, 1.7, 0, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .7)";
    ctx.fillRect(-4.2, rim + 2.4, 1.2, 4.2);
    steam(ctx, rim - 1, 2.4, level);
  }

  // Bol de soupe : bol bleu à bord blanc, soupe orange avec des herbes et des croûtons, cuillère, vapeur.
  function bowl(ctx, style, level) {
    const rim = -9;
    const w = 8.4;
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GLASS_LINE;
    // La cuillère, plantée dans la soupe (derrière le bord de devant).
    ctx.beginPath();
    ctx.moveTo(1.5, rim);
    ctx.lineTo(6.5, rim - 8.5);
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#d9dee8";
    ctx.stroke();
    ctx.strokeStyle = GLASS_LINE;
    ctx.lineWidth = 1.5;
    // Le pied, puis le bol.
    roundRect(ctx, -3.4, -2.2, 6.8, 2.2, 0.8);
    ctx.fillStyle = shade(style.body, -0.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-w, rim);
    ctx.bezierCurveTo(-w, -3.6, -4.2, -2, 0, -2);
    ctx.bezierCurveTo(4.2, -2, w, -3.6, w, rim);
    ctx.closePath();
    const glaze = ctx.createLinearGradient(-w, 0, w, 0);
    glaze.addColorStop(0, shade(style.body, 0.25));
    glaze.addColorStop(1, shade(style.body, -0.18));
    ctx.fillStyle = glaze;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .55)";
    ctx.beginPath();
    ctx.ellipse(-5, -5.6, 1, 2, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // L'ouverture : le bord blanc, et la soupe dedans.
    ctx.beginPath();
    ctx.ellipse(0, rim, w, 2.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = style.rim;
    ctx.fill();
    if (level > 0.02) {
      const surface = rim + (1 - level) * 1.4;
      ctx.beginPath();
      ctx.ellipse(0, surface, w - 1.3, 1.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = liquid(ctx, style, surface - 1.6, surface + 1.6);
      ctx.fill();
      ctx.fillStyle = "#4caf50";
      for (const [x, y] of [[-3.8, -0.3], [-0.6, 0.6], [3.4, -0.2]]) ctx.fillRect(x, surface + y, 1, 0.8);
      ctx.fillStyle = "#f3d28a";
      for (const [x, y] of [[-1.8, -0.5], [2.2, 0.4]]) ctx.fillRect(x, surface + y, 1.4, 1.2);
      // La cuillère qui ressort de la soupe.
      ctx.beginPath();
      ctx.moveTo(1.5, rim);
      ctx.lineTo(3.4, rim - 3.2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#d9dee8";
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, rim, w, 2.3, 0, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    steam(ctx, rim - 1.5, 3, level);
  }

  // Kebab : une pita en demi-lune, penchée, d'où déborde la garniture (copeaux de viande, salade, tomates,
  // un filet de sauce), le bas emballé dans son papier au bord déchiré. Il s'entame par le coin du haut,
  // une bouchée à la fois (level : ce qu'il en reste). Le mirage de l'Oasis le dessine aussi, en géant.
  function kebab(ctx, style, level) {
    const bites = Math.min(3, Math.floor((1 - level) * 4));
    const half = 10;     // demi-largeur de l'ouverture
    const top = -10;     // l'ouverture
    const depth = 9.6;   // du bord jusqu'au dos du pain
    ctx.save();
    ctx.scale(0.95, 0.95);
    ctx.rotate(-0.36);
    ctx.strokeStyle = GLASS_LINE;
    // Les bouchées : un rond de moins à chaque fois, en avançant depuis le coin.
    for (let k = 0; k < bites; k += 1) {
      ctx.beginPath();
      ctx.rect(-20, -34, 40, 38);
      ctx.arc(9.6 - k * 4, top - 3.6 + k * 2.2, 4.4, 0, Math.PI * 2);
      ctx.clip("evenodd");
    }
    // Le bord du pain, derrière la garniture.
    ctx.beginPath();
    ctx.moveTo(-half, top);
    ctx.quadraticCurveTo(0, top - 3.6, half, top);
    ctx.closePath();
    ctx.fillStyle = "#e3a14f";
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();
    const leaf = (x, y, r, a) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      for (let i = 0; i <= 10; i += 1) {
        const angle = Math.PI + (i / 10) * Math.PI;
        const rr = i % 2 ? r * 0.68 : r;
        ctx.lineTo(Math.cos(angle) * rr, Math.sin(angle) * rr * 0.9);
      }
      ctx.closePath();
      ctx.fillStyle = "#6fd04a";
      ctx.fill();
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.restore();
    };
    // Des copeaux de viande froissés, grillés sur le bord.
    const shaving = (x, y, a, color, k) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(k, k);
      ctx.beginPath();
      ctx.moveTo(-2.4, 0.9);
      ctx.quadraticCurveTo(-2.2, -1.5, -0.6, -1.1);
      ctx.quadraticCurveTo(0.4, -2.2, 1.6, -1.3);
      ctx.quadraticCurveTo(2.8, -0.6, 2.3, 0.8);
      ctx.quadraticCurveTo(0.9, 1.6, 0, 0.9);
      ctx.quadraticCurveTo(-1.2, 1.7, -2.4, 0.9);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 0.75 / k;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.7, -0.4);
      ctx.quadraticCurveTo(0.2, -1.1, 1.7, -0.6);
      ctx.strokeStyle = "rgba(255, 190, 130, .75)";
      ctx.lineWidth = 0.5 / k;
      ctx.stroke();
      ctx.restore();
    };
    leaf(-2.6, top - 1.2, 3.4, -0.1);
    leaf(3.2, top - 1.4, 3.4, 0.15);
    shaving(-4.4, top - 2.4, -0.3, "#8a4318", 1.3);
    shaving(-0.4, top - 3.2, -0.05, "#a5552a", 1.4);
    shaving(3.8, top - 2.6, 0.25, "#7a3912", 1.3);
    shaving(1.6, top - 1.2, 0.1, "#94491d", 1.2);
    shaving(-2.4, top - 1, -0.15, "#9c4c22", 1.15);
    leaf(-half + 1.6, top - 0.6, 3, -0.7);
    leaf(half - 1.4, top - 0.8, 3, 0.7);
    // Les rondelles de tomate.
    for (const [x, y, a] of [[-6.2, top - 0.2, -0.3], [6.4, top - 0.4, 0.35], [0.4, top - 0.2, 0]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.arc(0, 0, 1.7, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = "#ff4c3b";
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = "#ffd2a8";
      ctx.fillRect(-0.85, -0.95, 0.5, 0.5);
      ctx.fillRect(0.3, -1, 0.5, 0.5);
      ctx.restore();
    }
    // Le filet de sauce de la maison.
    ctx.beginPath();
    ctx.moveTo(-6.6, top - 3);
    ctx.bezierCurveTo(-4.6, top - 5, -2.8, top - 1.8, -0.6, top - 3.8);
    ctx.bezierCurveTo(1.6, top - 5.6, 3.4, top - 2.2, 6, top - 3.4);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = style.sauce;
    ctx.stroke();
    ctx.strokeStyle = GLASS_LINE;
    // Le pain, devant : doré, grillé par endroits, une goutte de sauce qui coule.
    const bread = () => {
      ctx.beginPath();
      ctx.moveTo(-half, top);
      ctx.quadraticCurveTo(0, top + 1.8, half, top);
      ctx.bezierCurveTo(half + 0.2, top + depth * 0.6, 5.6, top + depth, 0, top + depth);
      ctx.bezierCurveTo(-5.6, top + depth, -half - 0.2, top + depth * 0.6, -half, top);
      ctx.closePath();
    };
    bread();
    const crust = ctx.createLinearGradient(0, top, 0, top + depth);
    crust.addColorStop(0, "#fbd27e");
    crust.addColorStop(1, "#d6893a");
    ctx.fillStyle = crust;
    ctx.fill();
    ctx.fillStyle = "rgba(166, 92, 28, .5)";
    for (const [x, y] of [[-6, top + 2.6], [-2.4, top + 2.2], [1.8, top + 2.8], [5.6, top + 2.2], [-0.4, top + 4.4], [3.8, top + 4.6]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 0.9, 0.5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-2.4, top + 1.2);
    ctx.quadraticCurveTo(-1.5, top + 3.2, -2.2, top + 4.2);
    ctx.quadraticCurveTo(-3, top + 3.4, -2.4, top + 1.2);
    ctx.fillStyle = style.sauce;
    ctx.fill();
    // Le papier, serré sur le bas du pain, au bord déchiré, avec deux plis.
    const tear = [];
    for (let i = 0; i <= 10; i += 1) tear.push([-half - 1 + i * ((2 * half + 2) / 10), top + 6.4 - i * 0.3 + (i % 2 ? 0.6 : 0)]);
    const torn = () => tear.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.save();
    bread();
    ctx.clip();
    ctx.beginPath();
    torn();
    ctx.lineTo(half + 2, top + 14);
    ctx.lineTo(-half - 2, top + 14);
    ctx.closePath();
    ctx.fillStyle = "#fbf7f2";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1.6, top + 7.2);
    ctx.lineTo(-1.1, top + 9.4);
    ctx.moveTo(3, top + 6.9);
    ctx.lineTo(3.4, top + 8.8);
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = "rgba(120, 100, 130, .45)";
    ctx.stroke();
    ctx.strokeStyle = GLASS_LINE;
    ctx.beginPath();
    torn();
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.restore();
    bread();
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Thé à la menthe : petit verre évasé à filet doré, thé ambré, un brin de menthe, vapeur.
  function tea(ctx, style, level) {
    const rim = -14;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-5, rim);
      ctx.quadraticCurveTo(-3.1, -7, -3.4, -2);
      ctx.quadraticCurveTo(-3.4, 0, 0, 0);
      ctx.quadraticCurveTo(3.4, 0, 3.4, -2);
      ctx.quadraticCurveTo(3.1, -7, 5, rim);
      ctx.closePath();
    };
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = GLASS_LINE;
    shape();
    ctx.fillStyle = GLASS;
    ctx.fill();
    ctx.save();
    shape();
    ctx.clip();
    if (level > 0.02) {
      const surface = rim + 2 + (1 - level) * 10;
      ctx.fillStyle = liquid(ctx, style, surface, 0);
      ctx.fillRect(-6, surface, 12, 1 - surface);
    }
    ctx.fillStyle = "#f2c14e";
    ctx.fillRect(-6, rim + 1.4, 12, 1.5);
    ctx.restore();
    shape();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .7)";
    ctx.fillRect(-2.7, rim + 4.5, 1, 6);
    // Le brin de menthe qui dépasse.
    if (level > 0.02) {
      ctx.beginPath();
      ctx.moveTo(0.5, rim + 4);
      ctx.lineTo(2.4, rim - 2.6);
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "#2f8a2c";
      ctx.stroke();
      for (const [x, y, a] of [[1.2, rim - 0.6, -0.9], [3.4, rim - 2.2, 0.5]]) {
        ctx.beginPath();
        ctx.ellipse(x, y, 2.2, 1.1, a, 0, Math.PI * 2);
        ctx.fillStyle = "#5fd35a";
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = GLASS_LINE;
        ctx.stroke();
      }
    }
    steam(ctx, rim - 1, 2, level);
  }

  const liquid = (ctx, style, top, bottom) => {
    const gradient = ctx.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, style.top);
    gradient.addColorStop(1, style.bottom);
    return gradient;
  };

  // Chope : anse, bière, mousse qui déborde quand elle est pleine.
  function mug(ctx, style, level, handle) {
    const w = 11;
    const h = 15;
    ctx.beginPath();
    ctx.ellipse(handle * (w / 2 + 2.6), -h * 0.55, 3.3, 4.3, 0, 0, Math.PI * 2);
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "rgba(230, 240, 255, .95)";
    ctx.stroke();
    roundRect(ctx, -w / 2, -h, w, h, 1.6);
    ctx.fillStyle = GLASS;
    ctx.fill();
    if (level > 0.02) {
      const top = -1 - (h - 2.5) * level;
      ctx.fillStyle = liquid(ctx, style, top, 0);
      ctx.fillRect(-w / 2 + 1, top, w - 2, -top - 1);
      // Les bulles qui montent dans la bière.
      if (!measuring) {
        const t = performance.now() / 1000;
        ctx.fillStyle = "rgba(255, 255, 255, .55)";
        for (let k = 0; k < 4; k += 1) {
          const rise = (t * 0.45 + k * 0.29) % 1;
          const by = -2 + (top + 2) * rise;
          if (by > top + 1) {
            ctx.beginPath();
            ctx.arc(-3 + k * 2 + Math.sin(t * 3 + k) * 0.4, by, 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Mousse : une bonne tête quand c'est plein (qui coule un peu sur le bord), une fine couche ensuite.
      ctx.fillStyle = style.foam;
      ctx.beginPath();
      if (level > 0.8) {
        ctx.ellipse(-2.6, top, 3.4, 2.7, 0, 0, Math.PI * 2);
        ctx.ellipse(1.6, top - 0.8, 3.9, 3.1, 0, 0, Math.PI * 2);
        ctx.ellipse(4, top + 0.2, 2.2, 2, 0, 0, Math.PI * 2);
        ctx.rect(-w / 2 + 1, top, w - 2, 1.6);
      } else ctx.rect(-w / 2 + 1, top - 1, w - 2, 2);
      ctx.fill();
      if (level > 0.8) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 - 0.2, top - 0.5);
        ctx.quadraticCurveTo(-w / 2 - 0.9, top + 3, -w / 2 + 0.2, top + 3.6);
        ctx.quadraticCurveTo(-w / 2 + 1.2, top + 2.4, -w / 2 + 1.4, top);
        ctx.fill();
        ctx.fillStyle = "rgba(200, 170, 130, .35)";
        ctx.fillRect(-w / 2 + 1, top + 1, w - 2, 0.7);
      }
    }
    // Le fond épais du verre, et les facettes de la chope.
    ctx.fillStyle = "rgba(235, 245, 255, .55)";
    ctx.fillRect(-w / 2 + 1, -2.6, w - 2, 1.8);
    ctx.fillStyle = "rgba(255, 255, 255, .22)";
    ctx.fillRect(-1.2, -h + 2.5, 1, h - 5);
    ctx.fillRect(2.4, -h + 2.5, 1, h - 5);
    roundRect(ctx, -w / 2, -h, w, h, 1.6);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.fillRect(-w / 2 + 1.6, -h + 2.2, 1.4, h - 4.4);
  }

  // Coupe à cocktail : pied, cône, petite ombrelle et cerise.
  function coupe(ctx, style, level) {
    const r = 7.5;
    const rim = -16;
    const tip = -7;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = GLASS_LINE;
    ctx.beginPath();
    ctx.ellipse(0, -0.8, 4.6, 1.5, 0, 0, Math.PI * 2);
    ctx.moveTo(0, -1);
    ctx.lineTo(0, tip);
    ctx.fillStyle = "rgba(220, 235, 255, .7)";
    ctx.fill();
    ctx.stroke();
    if (level > 0.02) {
      const k = Math.sqrt(level);
      const surface = tip + (rim - tip) * k;
      ctx.beginPath();
      ctx.moveTo(0, tip);
      ctx.lineTo(r * k, surface);
      ctx.lineTo(-r * k, surface);
      ctx.closePath();
      ctx.fillStyle = liquid(ctx, style, surface, tip);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, surface, r * k, 1.1 * k, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(style.top, 0.25);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, tip);
    ctx.lineTo(r, rim);
    ctx.lineTo(-r, rim);
    ctx.closePath();
    ctx.fillStyle = GLASS;
    ctx.fill();
    ctx.stroke();
    // Le bord givré de sucre, et le reflet sur le verre.
    ctx.fillStyle = "rgba(255, 255, 255, .75)";
    for (let x = -r + 1.8; x < r - 1.6; x += 1.5) ctx.fillRect(x, rim + 0.5, 0.7, 0.7);
    ctx.beginPath();
    ctx.moveTo(-r + 2.2, rim + 1.6);
    ctx.lineTo(-1.6, tip - 2.4);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, .7)";
    ctx.stroke();
    ctx.strokeStyle = GLASS_LINE;
    if (level > 0.25) {
      // L'ombrelle, plantée sur le bord.
      ctx.beginPath();
      ctx.moveTo(3, rim + 3);
      ctx.lineTo(5.5, rim - 7);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.5, rim - 6);
      ctx.quadraticCurveTo(5.5, rim - 12, 10.5, rim - 6.2);
      ctx.closePath();
      ctx.fillStyle = "#ffd23e";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-3, rim - 1, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#e5203a";
      ctx.fill();
      ctx.stroke();
    }
  }

  // Grand verre : diabolo, glaçons, paille.
  function tall(ctx, style, level) {
    const w = 9;
    const h = 18;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 0.4, -h);
      ctx.lineTo(-w / 2 + 0.6, -0.6);
      ctx.quadraticCurveTo(-w / 2 + 0.6, 0, -w / 2 + 1.4, 0);
      ctx.lineTo(w / 2 - 1.4, 0);
      ctx.quadraticCurveTo(w / 2 - 0.6, 0, w / 2 - 0.6, -0.6);
      ctx.lineTo(w / 2 + 0.4, -h);
      ctx.closePath();
    };
    ctx.beginPath();
    ctx.moveTo(1.5, -h - 4);
    ctx.lineTo(-1, -2);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#ff5c8a";
    ctx.stroke();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "#fff";
    ctx.setLineDash([1.4, 1.6]);
    ctx.stroke();
    ctx.setLineDash([]);
    shape();
    ctx.fillStyle = GLASS;
    ctx.fill();
    if (level > 0.02) {
      const top = -1 - (h - 2.5) * level;
      ctx.save();
      shape();
      ctx.clip();
      ctx.fillStyle = liquid(ctx, style, top, 0);
      ctx.fillRect(-w / 2, top, w, -top - 1.2);
      ctx.fillStyle = "rgba(255, 255, 255, .45)";
      ctx.fillRect(-w / 2, top, w, 0.8);
      // Les glaçons, des cubes translucides au bord net.
      ctx.lineWidth = 0.5;
      ctx.strokeStyle = "rgba(255, 255, 255, .8)";
      ctx.fillStyle = "rgba(255, 255, 255, .35)";
      for (const [x, y, s, show] of [[-3.2, top + 0.6, 3.2, 0], [0.3, top + 3.4, 3, 0.4], [-2.4, top + 6.6, 2.8, 0.7]]) {
        if (level < show) continue;
        roundRect(ctx, x, y, s, s, 0.7);
        ctx.fill();
        ctx.stroke();
      }
      if (!measuring) {
        const t = performance.now() / 1000;
        ctx.fillStyle = "rgba(255, 255, 255, .7)";
        for (let k = 0; k < 3; k += 1) {
          const rise = (t * 0.6 + k * 0.37) % 1;
          ctx.beginPath();
          ctx.arc(2.2 - k * 1.2, -2 + (top + 2) * rise, 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    shape();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = GLASS_LINE;
    ctx.stroke();
    ctx.fillStyle = "rgba(235, 245, 255, .55)";
    ctx.fillRect(-w / 2 + 1.4, -2.2, w - 2.8, 1.4);
    ctx.fillStyle = "rgba(255, 255, 255, .6)";
    ctx.fillRect(-w / 2 + 1.4, -h + 2, 1.3, h - 4);
    // La rondelle de citron vert, sur le bord.
    if (level > 0.3) {
      ctx.save();
      ctx.translate(w / 2 + 0.2, -h + 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, 3, Math.PI * 0.85, Math.PI * 2.15);
      ctx.closePath();
      ctx.fillStyle = "#c6f26a";
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = GLASS_LINE;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 2.1, Math.PI * 0.95, Math.PI * 2.05);
      ctx.strokeStyle = "#ecffc4";
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- Visage ----------

  // Expressions : 0..11 comme EMOTES, -1 = visage normal.
  function drawFace(ctx, cx, cy, w, h, look, expression, turn, blink, time, anim) {
    // La place des yeux et de la bouche : celle de l'œuf, ou celle du Cyclope (un seul gros œil au milieu), du Petit
    // gris (deux grands yeux d'alien) ou de la tranche de Pastèque.
    const lay = faceLayout(look, cx, cy, w, h, turn);
    const { eyeY, look1, left, right, ex, ey, cyc, alien } = lay;   // ex, ey : les rayons d'un œil
    const eyesX = cyc ? [left] : [left, right];
    // Les pupilles suivent le regard (voir app.js) : elles ne fixent pas l'écran.
    const m = anim?.mimic;
    const pupilX = (anim?.gazeX ?? turn) * ex * 0.42;
    const pupilY = (anim?.gazeY ?? 0) * ey * 0.4;
    // Somnolent : paupières à moitié ; endormi : fermées.
    const sleepy = Math.max((anim?.sleepy || 0) * 0.4, (anim?.asleep || 0) * 0.92, m?.lid || 0);
    const { mouthY, mouthX } = lay;
    const color = isSlice(look) ? "#ff5a6e" : COLORS[look.c]?.body || COLORS[0].body;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Cils au coin extérieur de l'œil (si l'apparence en a) ; l'œil du Cyclope en a des deux côtés.
    const eyeLashes = (x, how, rx = ex, ry = ey, path = "") => {
      if (!look.l) return;
      for (const d of cyc ? [-1, 1] : [x < cx + look1 ? -1 : 1]) lashes(ctx, x, eyeY, rx, ry, d, how, undefined, path);
    };
    // L'œil fermé : un trait courbé, à la taille de l'œil (le gros œil du Cyclope fait un trait plus large et plus
    // arrondi, sinon il disparaît dans la tête).
    const lidK = ey / (w * 0.16);
    const lineEye = (x, curve) => {
      const k = Math.max(1, lidK);
      curve *= k;
      const half = ex * (cyc ? 0.82 : 1);
      ctx.beginPath();
      ctx.moveTo(x - half, eyeY + curve);
      ctx.quadraticCurveTo(x, eyeY - curve, x + half, eyeY + curve);
      ctx.lineWidth = 2.2 * Math.sqrt(k);
      ctx.strokeStyle = INK;
      ctx.stroke();
      eyeLashes(x, curve > 0 ? "up" : "down");
    };
    // La forme des yeux choisie (parts.js, look.ef) : la taille et le contour de chaque œil.
    // Les yeux du Petit gris, tant qu'on ne leur a rien choisi (forme, yeux d'animal ou fun, couleur) : deux grandes
    // amandes noires et brillantes, penchées vers l'extérieur.
    const greyEyes = lay.grey;
    const roundEye = (x, pupilScale = 1, lid = 0) => {
      const side = cyc ? 1 : x > cx + look1 ? 1 : -1;
      if (greyEyes) { shapedEye(x, pupilScale, lid, ex * 1.12, ey * 0.86, "almond", side, side * 0.32); return; }
      const sh = window.WorldParts?.eyeShape?.(look, side) || { sx: 1, sy: 1, path: "" };
      shapedEye(x, pupilScale, lid, ex * sh.sx, ey * sh.sy, sh.path, side);
    };
    const shapedEye = (x, pupilScale, lid, ex, ey, path, side, tilt = 0) => {
      const pupil = pupilX - (cyc ? 0 : side * (m?.cross || 0) * ex * .46);
      // Endormi : l'œil n'est plus qu'un trait arrondi.
      if (sleepy > 0.85) {
        lineEye(x, -ey * 0.35);
        return;
      }
      const outline = () => {
        if (tilt) { ctx.save(); ctx.translate(x, eyeY); ctx.rotate(tilt); ctx.translate(-x, -eyeY); }
        if (path) window.WorldParts.shapePath(ctx, path, x, eyeY, ex, ey, side);
        else { ctx.beginPath(); ctx.ellipse(x, eyeY, ex, ey, 0, 0, Math.PI * 2); }
        if (tilt) ctx.restore();
      };
      if (greyEyes) {
        // L'œil d'alien : tout noir, un grand reflet qui suit le regard et un petit en dessous.
        outline();
        const g = ctx.createLinearGradient(x, eyeY - ey, x, eyeY + ey);
        g.addColorStop(0, "#2c2440"); g.addColorStop(1, "#07050c");
        ctx.fillStyle = g; ctx.fill();
        ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
        outline(); ctx.save(); ctx.clip();
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath(); ctx.ellipse(x + pupil * 0.7 - ex * 0.25, eyeY - ey * 0.32 + pupilY * 0.6, ex * 0.3 * pupilScale, ey * 0.24 * pupilScale, side * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(190,200,255,.55)";
        ctx.beginPath(); ctx.arc(x + pupil * 0.7 + ex * 0.3, eyeY + ey * 0.36 + pupilY * 0.6, ex * 0.13, 0, Math.PI * 2); ctx.fill();
        lid = Math.max(lid, sleepy);
        if (lid > 0) {
          ctx.fillStyle = shade(color, -0.12);
          ctx.fillRect(x - ex * 1.5, eyeY - ey * 1.5, ex * 3, ey * 3 * lid * 0.82);
          ctx.beginPath(); ctx.moveTo(x - ex * 1.5, eyeY - ey * 1.5 + ey * 3 * lid * 0.82); ctx.lineTo(x + ex * 1.5, eyeY - ey * 1.5 + ey * 3 * lid * 0.82);
          ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
        }
        ctx.restore();
        eyeLashes(x, clamp(lid * 1.2 - 0.1, 0, 1), ex, ey, "");
        return;
      }
      outline();
      ctx.fillStyle = "#fffdf8";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.lineJoin = "round";
      ctx.strokeStyle = INK;
      ctx.stroke();
      if (path) window.WorldParts.shapeExtra(ctx, path, x, eyeY, ex, ey, side, INK, 1.8);
      outline();
      ctx.save();
      ctx.clip();
      const animal = window.WorldParts?.EYES[look.e];
      // La couleur des yeux choisie dans l'apparence, sinon celle de l'animal.
      const chosen = window.WorldParts?.iris?.(look);
      if (animal?.kind === "bead") {
        // Souris : l'œil tout noir (ou de la couleur choisie, très sombre), qui brille.
        ctx.fillStyle = chosen ? shade(chosen, -0.6) : INK;
        ctx.fillRect(x - ex * 1.2, eyeY - ey * 1.2, ex * 2.4, ey * 2.4);
        ctx.beginPath();
        ctx.arc(x + pupil * 0.5 - ex * 0.3, eyeY - ey * 0.38 + pupilY * 0.5, ex * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      } else if (window.WorldParts?.FANCY?.has(animal?.kind)) {
        // Les yeux fun (parts.js) : étoiles, manga, galaxie…
        window.WorldParts.paintIris(ctx, animal.kind, x + pupil * 0.8, eyeY + ey * 0.05 + pupilY, Math.min(ex, ey) * (animal.size || 0.86) * pupilScale, chosen || animal.iris, { t: time, d: x > cx ? 1 : -1 });
      } else if (animal?.iris || chosen) {
        // Iris de couleur et pupille de l'animal : fente (chat), barre (chèvre), ronde ; des yeux ronds de couleur sinon.
        const kind = animal?.iris ? animal.kind : "round";
        const tone = chosen || animal.iris;
        const ir = ex * (kind === "kawaii" ? 0.92 : animal?.iris ? 0.8 : 0.72) * pupilScale;
        const ix = x + pupil * 0.8;
        const iy = eyeY + ey * 0.08 + pupilY;
        const iris = ctx.createRadialGradient(ix - ir * 0.3, iy - ir * 0.35, ir * 0.1, ix, iy, ir);
        iris.addColorStop(0, shade(tone, 0.35));
        iris.addColorStop(1, shade(tone, -0.4));
        ctx.beginPath();
        ctx.arc(ix, iy, ir, 0, Math.PI * 2);
        ctx.fillStyle = iris;
        ctx.fill();
        if (kind === "bar") roundRect(ctx, ix - ir * 0.75, iy - ir * 0.2, ir * 1.5, ir * 0.4, ir * 0.2);
        else {
          ctx.beginPath();
          if (kind === "slit") ctx.ellipse(ix, iy, ir * 0.2, ir * 0.86, 0, 0, Math.PI * 2);
          else ctx.arc(ix, iy, ir * (kind === "kawaii" ? 0.62 : animal?.pupil || 0.5), 0, Math.PI * 2);
        }
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(ix - ir * 0.32, iy - ir * 0.38, ir * (kind === "kawaii" ? 0.34 : 0.24), 0, Math.PI * 2);
        ctx.fill();
        if (kind === "kawaii") {
          ctx.beginPath();
          ctx.arc(ix + ir * 0.34, iy + ir * 0.34, ir * 0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(x + pupil, eyeY + ey * 0.1 + pupilY, ex * 0.5 * pupilScale, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + pupil - ex * 0.2, eyeY - ey * 0.14 + pupilY, ex * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
      lid = Math.max(lid, sleepy);
      if (lid > 0) {
        ctx.fillStyle = shade(color, -0.12);
        ctx.fillRect(x - ex * 1.2, eyeY - ey * 1.2, ex * 2.4, ey * 2.4 * lid);
        ctx.beginPath();
        ctx.moveTo(x - ex * 1.1, eyeY - ey * 1.2 + ey * 2.4 * lid);
        ctx.lineTo(x + ex * 1.1, eyeY - ey * 1.2 + ey * 2.4 * lid);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.restore();
      eyeLashes(x, clamp(lid * 1.2 - 0.1, 0, 1), ex, ey, path);
    };
    const mouth = (kind) => {
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.beginPath();
      if (kind === "smile") {
        ctx.moveTo(mouthX - w * 0.1, mouthY - 1);
        ctx.quadraticCurveTo(mouthX, mouthY + h * 0.07, mouthX + w * 0.1, mouthY - 1);
        ctx.stroke();
      } else if (kind === "grin" || kind === "laugh") {
        const open = kind === "laugh" ? h * 0.13 + Math.sin(time * 22) * h * 0.02 : h * 0.1;
        ctx.moveTo(mouthX - w * 0.16, mouthY - 2);
        ctx.quadraticCurveTo(mouthX, mouthY - 1, mouthX + w * 0.16, mouthY - 2);
        ctx.quadraticCurveTo(mouthX + w * 0.1, mouthY + open, mouthX, mouthY + open);
        ctx.quadraticCurveTo(mouthX - w * 0.1, mouthY + open, mouthX - w * 0.16, mouthY - 2);
        ctx.closePath();
        ctx.fillStyle = "#5a1a2c";
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(mouthX, mouthY + open, w * 0.08, h * 0.05, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ff7c95";
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(mouthX - w * 0.12, mouthY - 3, w * 0.24, h * 0.03);
        ctx.restore();
        ctx.stroke();
      } else if (kind === "o") {
        ctx.ellipse(mouthX, mouthY + 2, w * 0.06, h * 0.07, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#5a1a2c";
        ctx.fill();
        ctx.stroke();
      } else if (kind === "sad") {
        ctx.moveTo(mouthX - w * 0.1, mouthY + 4);
        ctx.quadraticCurveTo(mouthX, mouthY - 3, mouthX + w * 0.1, mouthY + 4);
        ctx.stroke();
      } else if (kind === "wavy") {
        ctx.moveTo(mouthX - w * 0.12, mouthY + 1);
        for (let i = 1; i <= 4; i += 1) ctx.lineTo(mouthX - w * 0.12 + i * w * 0.06, mouthY + 1 + (i % 2 ? -2.5 : 2.5));
        ctx.stroke();
      } else if (kind === "smirk") {
        ctx.moveTo(mouthX - w * 0.08, mouthY + 1);
        ctx.quadraticCurveTo(mouthX + w * 0.02, mouthY + h * 0.05, mouthX + w * 0.12, mouthY - 3);
        ctx.stroke();
      } else if (kind === "flat") {
        ctx.moveTo(mouthX - w * 0.07, mouthY + 2);
        ctx.lineTo(mouthX + w * 0.07, mouthY + 2);
        ctx.stroke();
      } else if (kind === "angry") {
        ctx.moveTo(mouthX - w * 0.1, mouthY + 4);
        ctx.quadraticCurveTo(mouthX, mouthY - 1, mouthX + w * 0.1, mouthY + 4);
        ctx.stroke();
      }
    };
    // Les sourcils et le détail de la bouche choisis (tete.js), à l'échelle de l'œuf.
    const Head = window.WorldHead;
    const headS = { look, t: time, pose: "idle", sleep: sleepy > 0.85 };
    // Les sourcils se posent juste au-dessus de l'œil, à la même distance que sur l'œuf, quelle que soit la taille de
    // l'œil (le gros œil du Cyclope, l'amande du Petit gris) : tete.js les place à 1,5 rayon, on lui donne celui de l'œuf.
    const browR = w * 0.16, eyeTop = lay.grey ? ey * 0.86 : ey;
    // Le gros œil du Cyclope monte presque en haut du crâne : son sourcil mord un peu sur le haut de l'œil.
    // Le Petit gris a le haut du crâne tout près des yeux : ses sourcils les frôlent aussi, sans toucher le contour.
    const browE = eyesX.map((x) => [x, eyeY - eyeTop + browR * (cyc ? 1.5 : alien ? 1.3 : 1.05), ex, browR]);
    // Les sourcils des émotions (sans sourcils choisis) : à la même hauteur au-dessus de l'œil.
    const browY = eyeY - eyeTop - browR * (cyc ? 0.1 : alien ? 0.3 : 0.55);
    const ownBrows = (emo) => Head?.brows(ctx, headS, browE, { emo, front: true, k: 1.15, soft: sleepy > 0.5 });
    const extra = () => Head?.mouth(ctx, headS, { a: [mouthX - w * 0.1, mouthY - 1], b: [mouthX + w * 0.1, mouthY - 1], c: [mouthX, mouthY + h * 0.07], k: 1.25, mid: 0.5, mole: [mouthX + w * 0.17, mouthY - 3.5] });
    const brows = (angle, lift = 0) => {
      if (look.sb) { ownBrows(angle > 0 ? 1 : angle < 0 ? -1 : 2); return; }
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      if (cyc) {
        // Le Cyclope : un seul sourcil, en V (colère) ou en accent (triste), au-dessus de son œil.
        const by = browY - lift;
        ctx.beginPath();
        ctx.moveTo(left - ex * 1.05, by - angle * ex * 0.9);
        ctx.lineTo(left, by + angle * ex * 0.6);
        ctx.lineTo(left + ex * 1.05, by - angle * ex * 0.9);
        ctx.stroke();
        return;
      }
      for (const [x, side] of [[left, -1], [right, 1]]) {
        ctx.beginPath();
        // angle > 0 : le bout côté nez descend (colère) ; < 0 : il monte (tristesse).
        ctx.moveTo(x - ex * 1.05, browY - lift + side * angle * ex);
        ctx.lineTo(x + ex * 1.05, browY - lift + side * angle * -ex);
        ctx.stroke();
      }
    };
    // Les joues roses : sous les yeux, de part et d'autre de la bouche, jamais dessus. Le Cyclope les a de chaque côté
    // du bas de son gros œil ; le Petit gris sous ses amandes, plus petites que ses yeux.
    const cheeks = (alpha) => {
      ctx.fillStyle = `rgba(255, 90, 120, ${alpha})`;
      const mid = cx + look1;
      const spots = cyc ? [[mid - w * 0.31, eyeY + ey * 0.86, w * 0.1, w * 0.056], [mid + w * 0.31, eyeY + ey * 0.86, w * 0.1, w * 0.056]]
        : alien ? [[left - w * 0.07, eyeY + ey * 1.12, w * 0.105, w * 0.058], [right + w * 0.07, eyeY + ey * 1.12, w * 0.105, w * 0.058]]
          : [[left - ex * 0.6, eyeY + ey * 1.55, ex * 0.95, ey * 0.42], [right + ex * 0.6, eyeY + ey * 1.55, ex * 0.95, ey * 0.42]];
      for (const [x, y, rx, ry] of spots) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    // Les lunettes noires du smiley Stylé (les autres lunettes sont des accessoires, voir parts.js).
    const glasses = () => {
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      for (const x of eyesX) {
        roundRect(ctx, x - ex * 1.35, eyeY - ey * 0.85, ex * 2.7, ey * 1.6, ey * 0.5);
        const gradient = ctx.createLinearGradient(x, eyeY - ey, x, eyeY + ey);
        gradient.addColorStop(0, "#4a4f63");
        gradient.addColorStop(1, "#111218");
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - ex * 0.8, eyeY - ey * 0.4);
        ctx.lineTo(x - ex * 0.1, eyeY - ey * 0.4);
        ctx.strokeStyle = "rgba(255,255,255,.7)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
      }
      ctx.beginPath();
      if (cyc) {
        // Un seul verre : les branches partent vers les côtés de la tête.
        ctx.moveTo(left - ex * 1.35, eyeY - ey * 0.3); ctx.lineTo(cx - w * 0.46, eyeY - ey * 0.5);
        ctx.moveTo(left + ex * 1.35, eyeY - ey * 0.3); ctx.lineTo(cx + w * 0.46, eyeY - ey * 0.5);
      } else {
        ctx.moveTo(left + ex * 1.3, eyeY - ey * 0.2);
        ctx.quadraticCurveTo(cx + look1, eyeY - ey * 0.6, right - ex * 1.3, eyeY - ey * 0.2);
      }
      ctx.stroke();
    };

    const eyeStyle = () => {
      for (const x of eyesX) {
        if (blink) lineEye(x, 0);
        else roundEye(x, 1, look.e === 1 ? 0.42 : 0);
      }
    };

    switch (expression) {
      case 0: eyeStyle(); cheeks(0.25); mouth("grin"); break;
      case 1:
        for (const x of eyesX) lineEye(x, 3);
        cheeks(0.35);
        mouth("laugh");
        break;
      case 2:
        for (const x of eyesX) {
          const beat = 1 + Math.sin(time * 9) * 0.1;
          heart(ctx, x, eyeY + 1, ex * 2.5 * beat);
          ctx.fillStyle = "#ff3d7f";
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
        cheeks(0.4);
        mouth("smile");
        break;
      case 3: {
        // Ouin ouin : les yeux plissés, les sourcils relevés côté nez, la bouche ouverte qui tombe et qui tremble
        // (un sanglot), et deux vrais ruisseaux de larmes qui coulent sur les joues.
        for (const x of eyesX) lineEye(x, -2.5);
        brows(-0.5, 2);
        const sob = Math.abs(Math.sin(time * 9)) * h * 0.012;
        ctx.beginPath();
        ctx.moveTo(mouthX - w * 0.13, mouthY + h * 0.07);
        ctx.quadraticCurveTo(mouthX, mouthY - h * 0.05 - sob, mouthX + w * 0.13, mouthY + h * 0.07);
        ctx.quadraticCurveTo(mouthX, mouthY + h * 0.035 + sob, mouthX - w * 0.13, mouthY + h * 0.07);
        ctx.closePath();
        ctx.fillStyle = "#5a1a2c";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        for (const x of eyesX) {
          const out = x > cx + look1 ? 1 : -1;
          const tx = x + out * ex * 0.15;
          const top = eyeY + ey * 0.35;
          const len = h * 0.3;
          // Le ruisseau : large sous l'œil, plus fin en bas, qui ondule un peu.
          ctx.beginPath();
          ctx.moveTo(tx - 2.6, top);
          ctx.quadraticCurveTo(tx - 2.4 + Math.sin(time * 5 + out) * 0.8, top + len * 0.6, tx - 1.4, top + len);
          ctx.lineTo(tx + 1.4, top + len);
          ctx.quadraticCurveTo(tx + 2.4 + Math.sin(time * 5 + out) * 0.8, top + len * 0.6, tx + 2.6, top);
          ctx.closePath();
          ctx.fillStyle = "rgba(127, 211, 255, .9)";
          ctx.fill();
          ctx.fillStyle = "rgba(255, 255, 255, .7)";
          ctx.fillRect(tx - 1.2, top + 1, 0.9, len * 0.5);
          // Des gouttes qui se détachent en bas du ruisseau et tombent.
          for (let i = 0; i < 2; i += 1) {
            const fall = (time * 1.4 + i * 0.5 + (out > 0 ? 0.25 : 0)) % 1;
            ctx.globalAlpha = 1 - fall;
            ctx.beginPath();
            ctx.ellipse(tx + out * fall * 3, top + len + 2 + fall * h * 0.2, 1.9, 2.6, 0, 0, Math.PI * 2);
            ctx.fillStyle = "#7fd3ff";
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
        break;
      }
      case 4:
        if (cyc) lineEye(left, 2.5);
        else if (turn >= 0) { roundEye(left, 1, look.e === 1 ? 0.42 : 0); lineEye(right, 2.5); }
        else { lineEye(left, 2.5); roundEye(right, 1, look.e === 1 ? 0.42 : 0); }
        cheeks(0.25);
        mouth("smirk");
        break;
      case 5:
        for (const x of eyesX) roundEye(x, 0.45);
        brows(0, 4);
        mouth("o");
        break;
      case 6:
        for (const x of eyesX) roundEye(x, 0.8, 0.3);
        brows(0.45, -1);
        mouth("angry");
        break;
      case 7:
        for (const x of eyesX) lineEye(x, 2.5);
        cheeks(0.75);
        mouth("smile");
        break;
      case 8:
        glasses();
        mouth("smirk");
        break;
      case 9:
        for (const x of eyesX) lineEye(x, -1.5);
        mouth("flat");
        // Sur le bureau, la bulle suit aussi le réveil.
        if (m?.nap) break;
        ctx.beginPath();
        ctx.arc(mouthX + w * 0.16, mouthY - h * 0.06, 2 + (Math.sin(time * 2.4) + 1) * 2.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(190, 235, 255, .6)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(26,20,32,.5)";
        ctx.stroke();
        break;
      case 10:
        for (const [x, dir] of eyesX.map((x, i) => [x, i ? -1 : 1])) {
          ctx.beginPath();
          ctx.ellipse(x, eyeY, ex, ey, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#fffdf8";
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.beginPath();
          for (let a = 0; a < Math.PI * 5; a += 0.3) {
            const r = (a / (Math.PI * 5)) * ex * 0.9;
            const angle = a * dir + time * 6 * dir;
            const px = x + Math.cos(angle) * r;
            const py = eyeY + Math.sin(angle) * r * (ey / ex);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
        mouth("wavy");
        break;
      case 11:
        for (const x of eyesX) kafCoin(ctx, x, eyeY, ex * 1.25 * (1 + Math.sin(time * 7) * 0.06));
        cheeks(0.3);
        mouth("grin");
        break;
      default:
        eyeStyle();
        if (anim?.rosy) cheeks(anim.rosy);
        if (m?.frown) { mouth("sad"); break; }
        if (m?.grin > .1) {
          cheeks(m.grin * .32);
          ctx.beginPath();
          const radius = w * (.1 + .044 * m.grin);
          ctx.moveTo(mouthX - radius, mouthY - 1);
          ctx.quadraticCurveTo(mouthX, mouthY + h * (.07 + .075 * m.grin), mouthX + radius, mouthY - 1);
          ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
          break;
        }
        if (m?.open > .1) {
          ctx.beginPath();
          ctx.ellipse(mouthX, mouthY + 1, w * .066, h * .077 * m.open, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#5a1a2c"; ctx.fill();
          ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
          break;
        }
        mouth("smile");
        // Le Cyclope montre un petit croc au coin du sourire.
        if (cyc) {
          // Posé sur la courbe du sourire, vers son coin.
          const onSmile = (dx) => { const u = (dx + 0.1) / 0.2; return mouthY - 1 + 2 * u * (1 - u) * (h * 0.07 + 1); };
          ctx.beginPath();
          ctx.moveTo(mouthX + w * 0.052, onSmile(0.052) - 0.3);
          ctx.lineTo(mouthX + w * 0.09, onSmile(0.09) - 0.3);
          ctx.lineTo(mouthX + w * 0.074, onSmile(0.074) + 2.6);
          ctx.closePath();
          ctx.fillStyle = "#fffdf6"; ctx.fill();
          ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
        }
        if (look.bo) extra();
    }
    if (look.sb && ![3, 5, 6].includes(expression)) ownBrows(0);
    if (look.bo === 6 && expression >= 0 && expression <= 11) extra();
  }

  // Cils au coin extérieur d'un œil (d : -1 à gauche, 1 à droite). how : "up" (œil fermé ^), "down"
  // (œil fermé ∪) ou la paupière (0 à 1) d'un œil ouvert.
  function lashes(ctx, x, y, rx, ry, d, how, color = "#1a0f18", path = "") {
    window.WorldParts?.lashes?.(ctx, x, y, rx, ry, d, how, color, path);
  }

  // ---------- Chapeaux ----------

  // La couleur du chapeau (look.hk) : 0 sa couleur d'origine, sinon une teinte du nuancier. On repeint le chapeau tel
  // qu'il est dessiné (ses ombres, ses reflets, son ruban) : chaque couleur garde sa clarté par rapport à la couleur
  // principale du chapeau, mais prend la teinte choisie. Le blanc reste blanc, le trait noir reste noir.
  const HAT_COLORS = [
    { label: "Couleur d'origine", short: "Origine" },
    { label: "Noir", color: "#2b2d36" }, { label: "Blanc", color: "#f1eee8" }, { label: "Gris", color: "#8e92a0" },
    { label: "Rouge", color: "#e0383e" }, { label: "Orange", color: "#ff7a2e" }, { label: "Jaune", color: "#ffd23a" },
    { label: "Vert", color: "#46b86a" }, { label: "Turquoise", color: "#2ec4b6" }, { label: "Bleu", color: "#3f7fe0" },
    { label: "Violet", color: "#8a5ad8" }, { label: "Rose", color: "#ff6fae" }, { label: "Marron", color: "#8a5634" },
    { label: "Doré", color: "#e0a82a" }, { label: "Orchidée", color: "#dd6faf" }, { label: "Barbe à papa", color: "#ea78b3" },
  ];
  // La couleur principale de chaque chapeau, celle qui prend exactement la teinte choisie.
  const HAT_BASE = { 1: "#ff3d7f", 2: "#ff6a3d", 3: "#8e69ff", 4: "#50d2a0", 5: "#ffb81f", 6: "#5c6474", 7: "#e5484d", 8: "#ff5c8a", 9: "#ffc2da", 10: "#ffd84a", 11: "#2b2f3a", 14: "#d8303a" };
  const toHsl = (hex) => {
    const n = parseInt(hex.slice(1, 7).padEnd(6, "0"), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  const fromHsl = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
  };
  const hatCache = new Map();
  function hatPaint(ctx, look) {
    const hat = look?.h | 0, pick = HAT_COLORS[look?.hk | 0];
    if (!hat || !pick?.color || !HAT_BASE[hat]) return ctx;
    const [th, ts, tl] = toHsl(pick.color), [, bs, bl] = toHsl(HAT_BASE[hat]);
    const map = (c) => {
      if (typeof c !== "string" || c[0] !== "#" || c === INK) return c;
      const key = `${hat}|${look.hk}|${c}`;
      let out = hatCache.get(key);
      if (!out) {
        const [, s, l] = toHsl(c);
        // Le blanc (pompon, reflets) et les gris très pâles restent tels quels ; le reste prend la teinte choisie.
        const keep = s < 0.12 && l > 0.85 && bs > 0.12;
        const nl = Math.min(0.97, Math.max(0.05, l + (tl - bl) * (l < bl ? l / Math.max(bl, 0.05) : (1 - l) / Math.max(1 - bl, 0.05))));
        out = keep ? c : fromHsl(th, ts < 0.08 ? ts : Math.min(1, ts * (0.75 + 0.25 * Math.min(1, s / Math.max(bs, 0.05)))), nl);
        hatCache.set(key, out);
      }
      return out;
    };
    return new Proxy(ctx, {
      get(target, key) {
        if (key === "createLinearGradient" || key === "createRadialGradient") {
          return (...args) => { const g = target[key](...args); return { gradient: g, addColorStop: (o, c) => g.addColorStop(o, map(c)) }; };
        }
        const value = target[key];
        return typeof value === "function" ? value.bind(target) : value;
      },
      set(target, key, value) {
        if (key === "fillStyle" || key === "strokeStyle" || key === "shadowColor") value = value?.gradient || map(value);
        target[key] = value;
        return true;
      },
    });
  }

  // sway : ce qui dépasse suit la course avec un temps de retard (reflexes.js) ; up : il le remet droit (0 à 1).
  function drawHat(ctx, hat, cx, top, w, color, turn, time, back = false, snow = null, sway = 0, up = 0) {
    // Les chapeaux d'Halloween ne se portent plus (la sorcière et la citrouille restent au décor de la fête).
    if (hat === 12 || hat === 13) return;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    const lean = (turn * 0.06 + sway * 0.13) * w;
    if (up && hat !== 7 && hat !== 8) top -= up * w * 0.11;
    switch (hat) {
      case 1: { // Casque gamer + micro, comme les streamers de la kommu
        ctx.beginPath();
        ctx.arc(cx, top + w * 0.42, w * 0.5, Math.PI * 1.08, Math.PI * 1.92);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = "#2b2f3a";
        ctx.stroke();
        for (const side of [-1, 1]) {
          roundRect(ctx, cx + side * w * 0.5 - w * 0.1, top + w * 0.36, w * 0.2, w * 0.34, 4);
          ctx.fillStyle = side * turn > 0 ? "#ff3d7f" : "#2b2f3a";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
        if (back) break;
        const side = turn >= 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(cx + side * w * 0.52, top + w * 0.66);
        ctx.quadraticCurveTo(cx + side * w * 0.5, top + w * 1.05, cx + side * w * 0.18, top + w * 1.0);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + side * w * 0.16, top + w * 1.0, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = "#2b2f3a";
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 2: { // Casquette orange Immigré, visière du côté du regard
        ctx.beginPath();
        ctx.ellipse(cx, top + w * 0.16, w * 0.38, w * 0.22, 0, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = "#ff6a3d";
        ctx.fill();
        ctx.stroke();
        if (back) {
          // De dos : la patte de réglage au lieu de la visière.
          ctx.beginPath();
          ctx.ellipse(cx, top + w * 0.17, w * 0.13, w * 0.07, 0, Math.PI, 0);
          ctx.fillStyle = shade(color, -0.1);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - w * 0.16, top + w * 0.2);
          ctx.lineTo(cx + w * 0.16, top + w * 0.2);
          ctx.lineWidth = 2.4;
          ctx.stroke();
          break;
        }
        const side = turn >= 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(cx + side * w * 0.2, top + w * 0.15);
        ctx.quadraticCurveTo(cx + side * w * 0.62, top + w * 0.1, cx + side * w * 0.66 + lean, top + w * 0.2);
        ctx.lineTo(cx + side * w * 0.22, top + w * 0.21);
        ctx.closePath();
        ctx.fillStyle = "#c94a24";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, top - w * 0.06, 2, 0, Math.PI * 2);
        ctx.fillStyle = INK;
        ctx.fill();
        break;
      }
      case 3: { // Bonnet à pompon
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.4, top + w * 0.2);
        ctx.quadraticCurveTo(cx - w * 0.36, top - w * 0.32, cx + lean, top - w * 0.34);
        ctx.quadraticCurveTo(cx + w * 0.36, top - w * 0.32, cx + w * 0.4, top + w * 0.2);
        ctx.closePath();
        ctx.fillStyle = "#8e69ff";
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, cx - w * 0.43, top + w * 0.08, w * 0.86, w * 0.18, 4);
        ctx.fillStyle = "#6a46d8";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + lean * 1.4 + sway * w * 0.05, top - w * 0.38 + Math.abs(sway) * w * 0.05, w * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#f7f4ef";
        ctx.fill();
        ctx.stroke();
        window.WorldHabits?.snowflake?.(ctx, snow, cx - w * 0.24, top - w * 0.25, w / 32);
        break;
      }
      case 4: { // Bob
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.3, top + w * 0.08);
        ctx.quadraticCurveTo(cx - w * 0.28, top - w * 0.24, cx, top - w * 0.24);
        ctx.quadraticCurveTo(cx + w * 0.28, top - w * 0.24, cx + w * 0.3, top + w * 0.08);
        ctx.closePath();
        ctx.fillStyle = "#50d2a0";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, top + w * 0.1, w * 0.52, w * 0.11, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#34a87c";
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 5: { // Couronne néon (Kaflégende)
        const y = top + w * 0.04;
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.3, y + w * 0.12);
        ctx.lineTo(cx - w * 0.34, y - w * 0.2);
        ctx.lineTo(cx - w * 0.15, y - w * 0.04);
        ctx.lineTo(cx, y - w * 0.28);
        ctx.lineTo(cx + w * 0.15, y - w * 0.04);
        ctx.lineTo(cx + w * 0.34, y - w * 0.2);
        ctx.lineTo(cx + w * 0.3, y + w * 0.12);
        ctx.closePath();
        const gradient = ctx.createLinearGradient(cx, y - w * 0.3, cx, y + w * 0.12);
        gradient.addColorStop(0, "#fff3a6");
        gradient.addColorStop(1, "#ffb81f");
        ctx.fillStyle = gradient;
        ctx.shadowColor = "rgba(255, 196, 40, .8)";
        ctx.shadowBlur = 8 + Math.sin(time * 3) * 3;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();
        for (const [x, c] of [[cx - w * 0.17, "#ff3d7f"], [cx, "#58a6ff"], [cx + w * 0.17, "#ff3d7f"]]) {
          ctx.beginPath();
          ctx.arc(x, y + w * 0.04, 2, 0, Math.PI * 2);
          ctx.fillStyle = c;
          ctx.fill();
        }
        break;
      }
      case 6: { // Antenne de bobot
        const bend = Math.sin(time * 3.2) * w * 0.08 + lean + sway * w * 0.12;
        ctx.beginPath();
        ctx.moveTo(cx, top + 2);
        ctx.quadraticCurveTo(cx + bend * 0.35, top - w * 0.25, cx + bend, top - w * 0.5);
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + bend, top - w * 0.54, w * 0.1, 0, Math.PI * 2);
        const on = Math.sin(time * 4) > 0;
        ctx.fillStyle = on ? "#ff3d3d" : "#7a1d1d";
        if (on) { ctx.shadowColor = "#ff3d3d"; ctx.shadowBlur = 10; }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();
        break;
      }
      case 7: { // Cornes de diablotine
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * w * 0.16, top + w * 0.12);
          ctx.quadraticCurveTo(cx + side * w * 0.3, top - w * 0.12, cx + side * w * 0.36, top - w * 0.26);
          ctx.quadraticCurveTo(cx + side * w * 0.36, top - w * 0.02, cx + side * w * 0.3, top + w * 0.16);
          ctx.closePath();
          ctx.fillStyle = "#e5484d";
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case 8: { // Nœud sur le côté de la tête
        ctx.save();
        ctx.translate(cx + (back ? -1 : 1) * w * 0.24 + lean, top + w * 0.1);
        ctx.rotate(back ? -0.3 : 0.3);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(side * w * 0.1, -w * 0.2, side * w * 0.3, -w * 0.17, side * w * 0.28, 0);
          ctx.bezierCurveTo(side * w * 0.3, w * 0.17, side * w * 0.1, w * 0.2, 0, 0);
          ctx.closePath();
          ctx.fillStyle = "#ff5c8a";
          ctx.fill();
          ctx.stroke();
        }
        roundRect(ctx, -w * 0.07, -w * 0.09, w * 0.14, w * 0.18, 3);
        ctx.fillStyle = "#e23d70";
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 9: { // Fleur piquée sur le côté
        ctx.save();
        ctx.translate(cx + (back ? -1 : 1) * w * 0.26 + lean, top + w * 0.12);
        ctx.rotate(Math.sin(time * 1.5) * 0.08);
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 5; k += 1) {
          const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * w * 0.11, Math.sin(a) * w * 0.11, w * 0.1, w * 0.075, a, 0, Math.PI * 2);
          ctx.fillStyle = k % 2 ? "#ffc2da" : "#ffd6e6";
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.075, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd32e";
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 10: { // Auréole qui flotte au-dessus
        ctx.beginPath();
        ctx.ellipse(cx + lean, top - w * 0.2 + Math.sin(time * 2.2) * 1.4, w * 0.36, w * 0.1, 0, 0, Math.PI * 2);
        ctx.lineWidth = 5.6;
        ctx.strokeStyle = "#a8720e";
        ctx.stroke();
        ctx.shadowColor = "rgba(255, 214, 74, .95)";
        ctx.shadowBlur = 8;
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = "#ffd84a";
        ctx.stroke();
        ctx.shadowBlur = 0;
        break;
      }
      case 11: { // Haut-de-forme, ruban orange
        const y = top + w * 0.1;
        ctx.beginPath();
        ctx.ellipse(cx, y, w * 0.5, w * 0.1, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#23262f";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.3, y);
        ctx.lineTo(cx - w * 0.32 + lean, y - w * 0.58);
        ctx.quadraticCurveTo(cx + lean, y - w * 0.63, cx + w * 0.32 + lean, y - w * 0.58);
        ctx.lineTo(cx + w * 0.3, y);
        ctx.closePath();
        ctx.fillStyle = "#2b2f3a";
        ctx.fill();
        ctx.stroke();
        roundRect(ctx, cx - w * 0.305 + lean * 0.2, y - w * 0.17, w * 0.61, w * 0.12, 2);
        ctx.fillStyle = "#ff6a3d";
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 12: case 13: // Halloween : chapeau de sorcière, citrouille
        ctx.save();
        ctx.translate(cx + lean, top + w * 0.2);
        ctx.scale(w / 40, w / 40);
        halloweenHat(ctx, hat, time);
        ctx.restore();
        break;
      case 14: // Noël : bonnet (hors saison, rien : il n'existe pas encore)
        if (window.WorldFete?.season() !== "noel") break;
        ctx.save();
        ctx.translate(cx + lean, top + w * 0.2);
        ctx.scale(w / 40, w / 40);
        noelHat(ctx, time, sway);
        window.WorldHabits?.snowflake?.(ctx, snow, -7, -18, 1.35);
        ctx.restore();
        break;
    }
  }

  // Le bonnet de Noël, à la même échelle que les chapeaux d'Halloween (persos.js, les grenouilles et le
  // décor de noel.js s'en servent aussi) : la pointe retombe sur le côté, le pompon se balance.
  function noelHat(ctx, time, drag = 0) {
    // v2 : le velours (son pli sous la pointe qui retombe, ses reflets), la fourrure en bosses avec ses poils,
    // le pompon touffu. Mêmes mesures qu'avant (40 de large, la bordure vers y = 0).
    const hair = (n) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    const sway = Math.sin(time * 2.4) * 1.6 + drag * 6;
    const tip = { x: 18 + sway, y: -13 + Math.min(3, Math.abs(sway) * 0.4) - Math.max(0, drag) * 5 };
    const cone = new Path2D();
    cone.moveTo(-14, 1);
    cone.quadraticCurveTo(-13, -19, 1, -26);
    cone.quadraticCurveTo(13, -31, tip.x, tip.y);
    cone.quadraticCurveTo(9, -18, 13, 1);
    cone.closePath();
    const g = ctx.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, "#ff6b70");
    g.addColorStop(0.45, "#e0262f");
    g.addColorStop(0.8, "#b3141f");
    g.addColorStop(1, "#86101a");
    ctx.fillStyle = g;
    ctx.fill(cone);
    ctx.save();
    ctx.clip(cone);
    // L'ombre du pli, sous la pointe qui retombe.
    const fold = ctx.createRadialGradient(11 + sway * 0.5, -15, 1, 11 + sway * 0.5, -15, 11);
    fold.addColorStop(0, "rgba(60, 0, 12, .5)");
    fold.addColorStop(1, "rgba(60, 0, 12, 0)");
    ctx.fillStyle = fold;
    ctx.fillRect(-16, -32, 40, 36);
    // Les plis du velours, et leur arête claire.
    ctx.beginPath();
    ctx.moveTo(-2.5, 1);
    ctx.quadraticCurveTo(-1.5, -10, 3.5, -18);
    ctx.moveTo(5, 1);
    ctx.quadraticCurveTo(6, -8, 10 + sway * 0.4, -13);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(80, 0, 14, .4)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.6, 0);
    ctx.quadraticCurveTo(-2.7, -10, 2.3, -18);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "rgba(255, 190, 190, .4)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.quadraticCurveTo(-6.5, -14, -0.5, -20);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "rgba(255, 255, 255, .3)";
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.stroke(cone);
    // La bande de fourrure, en petites bosses, avec ses poils.
    const fur = new Path2D();
    fur.moveTo(-16, 1);
    for (let i = 0; i <= 6; i += 1) fur.quadraticCurveTo(-16 + i * 5.33 - 2.66, -4.2, -16 + i * 5.33, -1.6 + (i % 2) * 0.8);
    fur.quadraticCurveTo(18.5, 3, 16, 6.5);
    for (let i = 6; i >= 0; i -= 1) fur.quadraticCurveTo(-16 + i * 5.33 + 2.66, 9.4, -16 + i * 5.33, 7 - (i % 2) * 0.6);
    fur.quadraticCurveTo(-18.5, 4, -16, 1);
    fur.closePath();
    const white = ctx.createLinearGradient(0, -4, 0, 9);
    white.addColorStop(0, "#ffffff");
    white.addColorStop(0.5, "#f1f3f8");
    white.addColorStop(1, "#c8d1e2");
    ctx.fillStyle = white;
    ctx.fill(fur);
    ctx.save();
    ctx.clip(fur);
    ctx.beginPath();
    for (let i = 0; i < 34; i += 1) {
      const x = -17 + hair(i) * 34;
      const y = -3 + hair(i + 50) * 11;
      const a = hair(i + 90) * Math.PI;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * 0.8, y + 0.8, x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4);
    }
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgba(140, 156, 190, .6)";
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke(fur);
    // Le pompon touffu.
    const cx = tip.x + 1;
    const cy = tip.y + 2.5;
    const pom = new Path2D();
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const r = 4.6 + (i % 2 ? 0.7 : -0.2);
      if (i) pom.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else pom.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    pom.closePath();
    const ball = ctx.createRadialGradient(cx - 1.6, cy - 1.8, 0.5, cx, cy, 5.4);
    ball.addColorStop(0, "#ffffff");
    ball.addColorStop(0.6, "#eef1f6");
    ball.addColorStop(1, "#c3cde0");
    ctx.fillStyle = ball;
    ctx.fill(pom);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke(pom);
    ctx.beginPath();
    ctx.arc(cx - 1.4, cy - 1.3, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, .95)";
    ctx.fill();
    ctx.restore();
  }

  // Les chapeaux d'Halloween, sur 40 unités de large, le haut du crâne vers y = -10 (persos.js s'en
  // sert aussi, à son échelle).
  function halloweenHat(ctx, hat, time) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    if (hat === 12) {
      const sway = Math.sin(time * 2.1) * 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 5, 25, 5.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#2d1f45";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-13, 5);
      ctx.quadraticCurveTo(-10, -14, -2, -27);
      ctx.quadraticCurveTo(6, -36, 17, -31 + sway);
      ctx.quadraticCurveTo(9, -29, 5, -22);
      ctx.quadraticCurveTo(9, -8, 13, 5);
      ctx.quadraticCurveTo(0, 8, -13, 5);
      ctx.closePath();
      const g = ctx.createLinearGradient(-13, 0, 13, 0);
      g.addColorStop(0, "#7a55b8");
      g.addColorStop(0.5, "#4f3184");
      g.addColorStop(1, "#2d1a52");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12.2, -1);
      ctx.quadraticCurveTo(0, 1.5, 12.2, -1);
      ctx.lineTo(12.8, 3.8);
      ctx.quadraticCurveTo(0, 6.6, -12.8, 3.8);
      ctx.closePath();
      ctx.fillStyle = "#ff7a1a";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
      roundRect(ctx, -3.2, -0.6, 6.4, 5.6, 1.2);
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#ffd32e";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.quadraticCurveTo(-5, -16, -1, -23);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "rgba(255,255,255,.2)";
      ctx.stroke();
    } else pumpkin(ctx, 1, -9, 11.5, 1, 0.35);
    ctx.restore();
  }

  // Citrouille, centrée en (x, y), r de demi-largeur. face : visage taillé (2 : le visage seul, pour le
  // rallumer par-dessus le voile du soir) ; glow (0 à 1) : la bougie dedans (le visage passe du creux
  // sombre au jaune qui brille).
  function pumpkin(ctx, x, y, r, face = 1, glow = 0) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.3, r * 0.1);
    if (face !== 2) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.1, y - r * 0.6);
      ctx.quadraticCurveTo(x - r * 0.08, y - r * 0.92, x + r * 0.2, y - r * 1.02);
      ctx.lineTo(x + r * 0.24, y - r * 0.86);
      ctx.quadraticCurveTo(x + r * 0.1, y - r * 0.8, x + r * 0.12, y - r * 0.6);
      ctx.closePath();
      ctx.fillStyle = "#5f8f2c";
      ctx.fill();
      ctx.stroke();
      for (const [dx, rx, light, dark] of [[-0.4, 0.62, "#f08a2c", "#c4520f"], [0.4, 0.62, "#f08a2c", "#c4520f"], [0, 0.56, "#ffa043", "#de6414"]]) {
        ctx.beginPath();
        ctx.ellipse(x + dx * r, y, rx * r, 0.74 * r, 0, 0, Math.PI * 2);
        const g = ctx.createLinearGradient(x + dx * r, y - r * 0.7, x + dx * r, y + r * 0.7);
        g.addColorStop(0, light);
        g.addColorStop(1, dark);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(x - r * 0.18, y - r * 0.42, r * 0.14, r * 0.07, -0.4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.fill();
    }
    if (face) {
      ctx.beginPath();
      for (const side of [-1, 1]) {
        const ex = x + side * r * 0.3;
        const ey = y - r * 0.14;
        ctx.moveTo(ex - r * 0.15, ey + r * 0.1);
        ctx.lineTo(ex + r * 0.15, ey + r * 0.1);
        ctx.lineTo(ex + side * r * 0.04, ey - r * 0.17);
        ctx.closePath();
      }
      ctx.moveTo(x - r * 0.07, y + r * 0.1);
      ctx.lineTo(x + r * 0.07, y + r * 0.1);
      ctx.lineTo(x, y - r * 0.02);
      ctx.closePath();
      ctx.moveTo(x - r * 0.46, y + r * 0.2);
      ctx.quadraticCurveTo(x, y + r * 0.66, x + r * 0.46, y + r * 0.2);
      for (const [px, py] of [[0.3, 0.33], [0.17, 0.24], [0.04, 0.36], [-0.1, 0.26], [-0.22, 0.36], [-0.34, 0.27]]) ctx.lineTo(x + px * r, y + py * r);
      ctx.closePath();
      const k = clamp(glow, 0, 1);
      ctx.fillStyle = k > 0.05 ? `rgb(${Math.round(70 + 185 * k)}, ${Math.round(30 + 180 * k)}, ${Math.round(10 + 70 * k)})` : "#3d1c08";
      if (k > 0.3) {
        ctx.shadowColor = "rgba(255, 170, 40, .9)";
        ctx.shadowBlur = r * 0.6 * k;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      // Allumée, le bord du visage est orange brûlé : un trait noir la ternirait.
      ctx.lineWidth = Math.max(1, r * 0.06);
      if (k > 0.3) ctx.strokeStyle = "#8a3c06";
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Décorations d'humeur au-dessus de la tête ----------

  // Une étoile à quatre branches qui brille, et une goutte dans le sens de sa course.
  function twinkle(ctx, x, y, r, color = "#fff6c2") {
    if (r < 0.3) return;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    for (const [px, py] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) ctx.quadraticCurveTo(x, y, x + px * r, y + py * r);
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.min(2.2, r * 0.45);
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function tear(ctx, x, y, r, angle = Math.PI / 2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle - Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * 2);
    ctx.bezierCurveTo(r * 0.5, -r * 0.8, r, -r * 0.4, r, r * 0.15);
    ctx.arc(0, r * 0.15, r, 0, Math.PI);
    ctx.bezierCurveTo(-r, -r * 0.4, -r * 0.5, -r * 0.8, 0, -r * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#1d4f86";
    ctx.stroke();
    ctx.fillStyle = "#7fd0ff";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, r * 0.1, r * 0.24, r * 0.42, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, .9)";
    ctx.fill();
    ctx.restore();
  }
  function drawEmoteFx(ctx, emote, cx, top, w, time, age) {
    ctx.save();
    const rise = (offset, speed = 0.8) => ((time * speed + offset) % 1);
    const eyes = top + 27;
    switch (emote) {
      case 0: // il rayonne : trois petits éclats, l'un après l'autre
        for (let i = 0; i < 3; i += 1) {
          const p = rise(i / 3, 0.75);
          const a = [-2.55, -1.57, -0.6][i];
          twinkle(ctx, cx + Math.cos(a) * w * 0.86, top + 12 + Math.sin(a) * w * 0.62, Math.sin(p * Math.PI) ** 2 * 6, i === 1 ? "#ffffff" : "#ffe14d");
        }
        break;
      case 1: { // mort de rire : les larmes giclent, et « HA »
        for (let i = 0; i < 6; i += 1) {
          const p = rise(i / 6, 1.5);
          const side = i % 2 ? 1 : -1;
          const vx = side * (26 + (i % 3) * 7);
          ctx.globalAlpha = Math.min(1, (1 - p) * 3);
          tear(ctx, cx + side * w * 0.36 + vx * p, eyes - 30 * p + 62 * p * p, 2.2, Math.atan2(-30 + 124 * p, vx));
        }
        ctx.font = `900 13px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineJoin = "round";
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = INK;
        for (let i = 0; i < 2; i += 1) {
          const p = rise(i / 2, 1.1);
          ctx.save();
          ctx.globalAlpha = Math.sin(p * Math.PI);
          ctx.translate(cx + (i ? 1 : -1) * (w * 0.55 + p * 9), top + 4 - p * 17);
          ctx.rotate((i ? 1 : -1) * 0.22);
          ctx.strokeText("HA", 0, 0);
          ctx.fillStyle = i ? "#ffe14d" : "#ffffff";
          ctx.fillText("HA", 0, 0);
          ctx.restore();
        }
        break;
      }
      case 3: // deux jets de larmes, en arc, et la flaque
        ctx.globalAlpha = clamp(age / 1.2, 0, 1) * 0.75;
        ctx.beginPath();
        ctx.ellipse(cx, top + 69, w * 0.75 * clamp(age / 2.5, 0.2, 1), 3.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#7fd0ff";
        ctx.fill();
        for (let i = 0; i < 12; i += 1) {
          const p = rise(i / 12, 1.25);
          const side = i % 2 ? 1 : -1;
          const vx = side * (22 + Math.sin(time * 3 + side) * 4);
          ctx.globalAlpha = Math.min(1, p * 8, (1 - p) * 6);
          tear(ctx, cx + side * w * 0.3 + vx * p, eyes - 26 * p + 66 * p * p, 2.7, Math.atan2(-26 + 132 * p, vx));
        }
        break;
      case 4: { // l'éclat du clin d'œil, qui tourne et file
        const p = (age / 1.1) % 1;
        ctx.translate(cx + w * (0.5 + p * 0.35), eyes - 8 - p * 14);
        ctx.rotate(p * 1.6);
        twinkle(ctx, 0, 0, Math.sin(Math.min(1, p * 1.15) * Math.PI) * 9, "#ffe14d");
        break;
      }
      case 7: { // la goutte de gêne qui glisse sur la tempe
        const p = rise(0, 0.6);
        ctx.globalAlpha = Math.min(1, p * 6, (1 - p) * 4);
        tear(ctx, cx - w * 0.47, top + 10 + p * p * 24, 3.8);
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.strokeStyle = "#ffffff";
        ctx.beginPath();
        for (let i = 0; i < 3; i += 1) {
          const x = cx + w * 0.42 + i * 4.5;
          ctx.moveTo(x, top + 6 + i * 3);
          ctx.lineTo(x + 2.5, top + i * 3 + Math.sin(time * 9 + i) * 1.2);
        }
        ctx.stroke();
        break;
      }
      case 8: { // un reflet passe sur les lunettes, et deux éclats autour
        const p = (age % 1.7) / 1.7;
        const lit = clamp(1 - Math.abs(p - 0.2) / 0.2, 0, 1);
        twinkle(ctx, cx + w * 0.3, eyes - 5, lit * 11, "#ffffff");
        for (let i = 0; i < 2; i += 1) {
          const q = rise(i / 2, 0.6);
          twinkle(ctx, cx + (i ? 1 : -1) * w * 0.78, top + 14 - i * 12 - q * 8, Math.sin(q * Math.PI) ** 2 * 5, i ? "#8fe8ff" : "#ffd32e");
        }
        break;
      }
      case 2: // cœurs qui montent
        for (let i = 0; i < 3; i += 1) {
          const p = rise(i / 3, 0.7);
          ctx.globalAlpha = Math.sin(p * Math.PI);
          heart(ctx, cx + Math.sin((p + i) * 6) * w * 0.35 + (i - 1) * w * 0.3, top - 6 - p * 34, 9 + i * 2);
          ctx.fillStyle = "#ff3d7f";
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = INK;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(cx + Math.sin((p + i) * 6) * w * 0.35 + (i - 1) * w * 0.3 - (9 + i * 2) * 0.2, top - 6 - p * 34 - (9 + i * 2) * 0.24, 1.5, 0.9, -0.6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, .85)";
          ctx.fill();
        }
        break;
      case 5: { // « ! »
        const pop = clamp(age / 0.25, 0, 1);
        // Le sursaut : des traits qui partent de la tête, d'un coup.
        const burst = clamp(age / 0.45, 0, 1);
        if (burst < 1) {
          ctx.save();
          ctx.globalAlpha = 1 - burst;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (const a of [-2.75, -2.2, -1.57, -0.94, -0.39]) {
            const r = w * (0.62 + burst * 0.45);
            ctx.moveTo(cx + Math.cos(a) * r, top + 20 + Math.sin(a) * r);
            ctx.lineTo(cx + Math.cos(a) * (r + 9), top + 20 + Math.sin(a) * (r + 9));
          }
          ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
          ctx.lineWidth = 2.4; ctx.strokeStyle = "#ffffff"; ctx.stroke();
          ctx.restore();
        }
        ctx.translate(cx + w * 0.45, top - 10);
        ctx.scale(easeOutBack(pop), easeOutBack(pop));
        ctx.font = `900 22px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.strokeText("!", 0, 0);
        ctx.fillStyle = "#ffd32e";
        ctx.fillText("!", 0, 0);
        break;
      }
      case 6: // vapeur de colère
        for (let i = 0; i < 2; i += 1) {
          const p = rise(i * 0.5, 1.4);
          window.WorldVolutes?.draw(ctx, cx + (i ? 1 : -1) * w * (0.42 + p * 0.34), top + 6 - p * 22, 4.5 + p * 7.5, Math.min(1, p * 8) * (1 - p * p), "236, 236, 246", i * 5 + 1, p);
        }
        break;
      case 9: // Z z z
        ctx.font = `900 13px ${FONT}`;
        ctx.textAlign = "center";
        for (let i = 0; i < 3; i += 1) {
          const p = rise(i / 3, 0.45);
          ctx.globalAlpha = Math.sin(p * Math.PI);
          const size = 0.7 + p * 0.7;
          ctx.save();
          ctx.translate(cx + w * 0.35 + p * 18, top - p * 34);
          ctx.scale(size, size);
          ctx.lineWidth = 3;
          ctx.strokeStyle = INK;
          ctx.strokeText("Z", 0, 0);
          ctx.fillStyle = "#b9e4ff";
          ctx.fillText("Z", 0, 0);
          ctx.restore();
        }
        break;
      case 10: { // « ? »
        const wobble = Math.sin(time * 5) * 0.25;
        ctx.translate(cx + w * 0.45, top - 8);
        ctx.rotate(wobble);
        ctx.font = `900 20px ${FONT}`;
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.strokeText("?", 0, 0);
        ctx.fillStyle = "#62d9ff";
        ctx.fillText("?", 0, 0);
        break;
      }
      case 11: // pièces Kafpoints qui tournent autour
        for (let i = 0; i < 3; i += 1) {
          const angle = time * 2.6 + (i * Math.PI * 2) / 3;
          const depth = Math.sin(angle);
          ctx.globalAlpha = 0.65 + depth * 0.35;
          ctx.save();
          ctx.translate(cx + Math.cos(angle) * w * 0.7, top - 8 + depth * 4);
          ctx.scale(Math.abs(Math.cos(time * 5 + i)) * 0.7 + 0.3, 1);
          kafCoin(ctx, 0, 0, 6);
          ctx.restore();
        }
        break;
    }
    ctx.restore();
  }

  // ---------- Personnage ----------

  const BODY_W = 40;
  const BODY_H = 46;
  // La laine donne un peu de hauteur au buste. On garde le visage entier, même sur le Cyclope.
  const torsoLift = (look, outfit) => !outfit?.top || skinOf(look) === "gris" ? 0
    : skinOf(look) === "cyclope" || isSlice(look) ? 5 : 3;
  const FEET = 6;
  // Taille d'affichage : le dessin est fait à l'échelle 1, puis ramené à la taille du monde (portes, bancs, lampadaires).
  const SCALE = 0.95;

  // Faim ou soif : une goutte de sueur qui coule du front et, à bout, des étoiles qui tournent autour de la tête.
  // Affamé ou assoiffé : les couleurs se ternissent, le teint passe au gris.
  const NEED_FILTER = ["none", "saturate(.75) brightness(.97)", "saturate(.45) brightness(.88)", "saturate(.2) brightness(.78)"];

  function needFx(ctx, person, x, topY, time) {
    const tier = person.tier || 0;
    if (!tier || person.body?.sit) return;
    const side = person.body?.d >= 0 ? 1 : -1;
    const seed = (person.id?.length || 3) * 1.7;
    ctx.save();
    ctx.lineWidth = 1.6;
    for (let n = 0; n < Math.min(tier, 2); n++) {
      const u = (time * 0.55 + n * 0.5 + seed) % 1;
      const dx = side * (13 + n * 6) + (n ? -side * 22 : 0);
      const dy = topY + 8 + u * 18;
      ctx.globalAlpha = Math.sin(Math.PI * u) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x + dx, dy - 5);
      ctx.quadraticCurveTo(x + dx + 3.5, dy + 1, x + dx, dy + 3);
      ctx.quadraticCurveTo(x + dx - 3.5, dy + 1, x + dx, dy - 5);
      ctx.fillStyle = "#8fd3ff";
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    if (tier === 3) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffd84a";
      for (let n = 0; n < 3; n++) {
        const a = time * 2.4 + n * 2.09;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 17, topY - 6 + Math.sin(a) * 4.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Penché face au vent (person.windLean, posé par une carte venteuse) : tout le perso tourne autour des pieds,
  // ou d'un point plus haut (person.windPivot, en px au-dessus des pieds : une roulade tourne autour du ventre).
  // Les PNJ (tout ce qui n'est pas un joueur : app.js marque les joueurs player) reçoivent, en plus de ce que leur
  // carte leur donne, des cheveux, des sourcils, un détail à la bouche, la couleur du chapeau, un truc au cou, parfois
  // un sac ou des ailes, des yeux d'animal ou fun, une forme et une couleur d'yeux, des cils, et leur danse à eux. Tiré de leur nom et de leur look de base : le même chez tous, et un autre
  // invité de la fête (un autre look) a une autre tête. Une clé déjà posée par la carte est gardée telle quelle.
  const npcLooks = new WeakMap();
  function npcLook(person) {
    const look = person.look;
    if (!look || person.player || person.isMe) return look;
    const kept = npcLooks.get(look);
    if (kept) return kept;
    const Head = window.WorldHead, Gear = window.WorldGear;
    let seed = 2166136261;
    for (const ch of `${person.id}|${look.c}|${look.e}|${look.h}|${look.p}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    let n = 0;
    const roll = () => {
      let h = Math.imul((seed ^ (++n * 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0;
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const pick = (count, from = 1) => from + Math.floor(roll() * Math.max(1, count - from));
    const extra = {};
    const set = (key, value) => { if (look[key] === undefined) extra[key] = value; };
    if (Head) {
      // Des cheveux le plus souvent, de couleur naturelle la plupart du temps.
      set("hr", roll() < 0.75 ? pick(Head.HAIRS.length) : 0);
      set("hc", roll() < 0.85 ? pick(8, 0) : pick(Head.HAIR_COLORS.length, 8));
      set("sb", roll() < 0.45 ? pick(Head.BROWS.length) : 0);
      set("bo", roll() < 0.18 ? pick(Head.MOUTHS.length) : 0);
    }
    if (look.h && roll() < 0.4) set("hk", pick(HAT_COLORS.length));
    if (Gear) {
      set("k", roll() < 0.25 ? pick(Gear.NECKS.length) : 0);
      set("kc", pick(Gear.NECK_COLORS.length, 0));
      set("bs", roll() < 0.14 ? 1 : 0);
      set("b", pick(Gear.PACKS.length, 0));
      set("ai", roll() < 0.03 ? pick(Gear.WINGS.length) : 0);
    }
    const Parts = window.WorldParts;
    if (Parts) {
      // Les yeux : des yeux simples (ceux que la carte donne d'habitude) deviennent parfois des yeux d'animal ou des
      // yeux fun ; une forme, une couleur d'yeux et des cils une fois sur trois environ.
      if ((look.e | 0) <= 2 && roll() < 0.3) extra.e = pick(Parts.EYES.length, 2);
      if (Parts.EYE_SHAPES) set("ef", roll() < 0.35 ? pick(Parts.EYE_SHAPES.length) : 0);
      set("ec", roll() < 0.35 ? pick(Parts.IRIS.length) : 0);
      set("l", roll() < 0.3 ? 1 : 0);
    }
    // Chacun sa danse (la fête du Kafé) : la sienne, le robot, le disco ou la rave.
    set("dn", pick(4, 0));
    const dressed = { ...look, ...extra };
    npcLooks.set(look, dressed);
    // Déjà habillé : redemandé pendant qu'on le dessine (la hauteur du pseudo), il reste tel quel.
    npcLooks.set(dressed, dressed);
    return dressed;
  }

  // AFK : il pique du nez, penché vers l'avant, et tangue doucement autour de ses pieds (tous les persos ; le pseudo reste droit).
  // Téléphone debout (app.js, visibleStrip) : ce point du dessin, avec sa marge autour, tombe-t-il hors de la tranche
  // visible ? Compté en pixels de la toile, donc juste quelles que soient les échelles posées par la carte.
  function offView(ctx, x, y, margin) {
    const view = window.kafView;
    if (!view || !view.layers.has(ctx.canvas)) return false;
    const m = ctx.getTransform();
    const px = m.a * x + m.c * y + m.e;
    const reach = margin * (Math.abs(m.a) + Math.abs(m.c));
    return px + reach < view.x0 || px - reach > view.x1;
  }

  // Téléphone : un personnage du décor, ou un autre joueur qui ne bouge pas, c'est une centaine de traits et de dégradés refaits à
  // chaque image pour un geste minuscule. On garde son dessin 45 ms (30 s'il marche) et on le repose là où il est : il se déplace
  // toujours à la cadence du jeu. Jamais pour soi, ni pendant un effet (apparition, soucoupe, mélange de couleurs).
  const KEPT = { side: 150, up: 230, down: 70, still: 45, moving: 30 };
  const kept = new Map();
  let keptSwept = 0;
  function sweepKept(time) {
    keptSwept = time;
    for (const [person, sprite] of kept) {
      if (time - sprite.used < 3000) continue;
      if (sprite.canvas) sprite.canvas.width = sprite.canvas.height = 0;
      kept.delete(person);
    }
  }
  function drawKept(ctx, person, x, y, now) {
    const { body } = person;
    if (!window.MondeMobile?.phone || person.isMe || !body || person.appear || person.vanish || person.windLean || ctx.globalCompositeOperation !== "source-over" || ridesUfo(person.look)) return false;
    const moving = Math.abs(body.vx || 0) > 5 || Math.abs(body.vy || 0) > 5;
    if (person.anim?.mimic?.duo) return false;
    if (person.player && (moving || !body.ground || person.emote || person.gesture || body.dance || body.gear)) return false;
    const time = performance.now();
    if (time - keptSwept > 2000) sweepKept(time);
    let sprite = kept.get(person);
    // Vu pour la première fois (ou un perso refait à chaque image) : dessiné normalement.
    if (!sprite) { kept.set(person, { used: time, at: -Infinity, d: 0, k: 0 }); return false; }
    sprite.used = time;
    const m = ctx.getTransform();
    const k = Math.ceil(Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) * 10) / 10;
    if (!(k > 0) || k > 4) return false;
    if (sprite.k !== k || sprite.d !== body.d || sprite.look !== person.look || time - sprite.at >= (moving ? KEPT.moving : KEPT.still)) {
      sprite.canvas ||= document.createElement("canvas");
      const c = (sprite.ctx ||= sprite.canvas.getContext("2d"));
      if (!c) return false;
      const w = Math.ceil(KEPT.side * 2 * k);
      const h = Math.ceil((KEPT.up + KEPT.down) * k);
      if (sprite.canvas.width !== w || sprite.canvas.height !== h) { sprite.canvas.width = w; sprite.canvas.height = h; }
      else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); }
      c.setTransform(k, 0, 0, k, (KEPT.side - x) * k, (KEPT.up - y) * k);
      c.save();
      try { drawNow(c, person, x, y, now); } finally { c.restore(); }
      // La première fois, décalé au hasard : tous les personnages d'un lieu ne se redessinent pas à la même image.
      sprite.at = sprite.k ? time : time - Math.random() * KEPT.still;
      // La main (persos.js la relève en pixels de la toile où il est dessiné) : gardée par rapport aux pieds.
      const hand = person.anim?.hand;
      sprite.hand = hand?.at === now ? { x: hand.x / k - KEPT.side, y: hand.y / k - KEPT.up } : null;
      Object.assign(sprite, { k, d: body.d, look: person.look });
    }
    if (sprite.hand) {
      const [hx, hy] = [sprite.hand.x + x, sprite.hand.y + y];
      person.anim.hand = { x: m.a * hx + m.c * hy + m.e, y: m.b * hx + m.d * hy + m.f, at: now };
    }
    ctx.drawImage(sprite.canvas, x - KEPT.side, y - KEPT.up, sprite.canvas.width / k, sprite.canvas.height / k);
    return true;
  }

  function drawCharacter(ctx, person, x, y, now) {
    if (offView(ctx, x, y, 170) || drawKept(ctx, person, x, y, now)) return;
    drawNow(ctx, person, x, y, now);
  }

  function drawNow(ctx, person, x, y, now) {
    const body = person.body;
    const afk = isAfk(person) && body?.ground && !body.climb && !body.swim && !body.sliding ? person.anim.asleep : 0;
    if (!afk) return drawDressed(ctx, person, x, y, now);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((0.1 + Math.sin(now / 1000 * 0.9) * 0.045) * afk * (body.d || 1));
    ctx.translate(-x, -y);
    try { return drawDressed(ctx, person, x, y, now); } finally { ctx.restore(); }
  }

  function drawDressed(ctx, person, x, y, now) {
    const own = person.look, dressed = npcLook(person);
    if (dressed === own) {
      try { return drawLeaning(ctx, person, x, y, now); } finally { heldShrink = 1; }
    }
    person.look = dressed;
    try { drawLeaning(ctx, person, x, y, now); } finally { person.look = own; heldShrink = 1; }
  }

  /* Les danses en plus (look.dn de 4 à 11). Chacune a son propre moteur : une fonction à elle, avec sa mécanique
     (une rotation qui prend de l'élan, une glisse pied par pied, des coups secs qui retombent, des hanches en cercle,
     des sauts en vrai arc, une onde qui traverse le corps, une torsion qui descend, un métronome), qui décide de tout
     le corps à l'instant c (le temps où en est la danse, 0,5 s par temps, multiplié par son tempo) :
       arms [arrière, coude, avant, coude] : 0 le bras pend, positif vers l'avant (là où il regarde), ±π en l'air ; le
         coude s'ajoute pour l'avant-bras (persos.js, moveArms ; l'œuf sans coude) ;
       legs [arrière, genou, avant, genou] : la hanche (positif : la jambe part en avant) et le genou plié (0 : tendue),
         pour les persos qui ont des jambes (l'œuf, le Haricot, le Minou) ;
       head : la tête penchée en avant (les persos qui ont un cou : le Minou, le Bidule) ;
       le corps, pied en (0, 0) : dx vers l'avant, dy (négatif : en l'air), rot (positif : penché en avant), sx
         (négatif : retourné, il tourne), sy ;
       face : le visage du moment (un smiley d'EMOTES, sans la bulle) ; fx : son effet (app.js, drawDanceFx).
     base : la danse de base (0 la sienne, 1 le robot, 2 le disco, 3 la rave) dont les persos sans jambes à piloter
     gardent le reste (la traîne du fantôme, la roue du Bidule…). Le même calcul pour tous, d'après l'horloge : tout le
     monde voit la même danse au même moment. */
  const ARM = {
    down: [-0.3, 0.2, 0.3, -0.2], up: [-2.9, 0, 2.9, 0], wide: [-1.75, 0, 1.75, 0], crown: [-2.55, 0.75, 2.55, -0.75],
    horns: [-2.6, 0.35, 2.7, -0.35], paws: [1.3, -1.1, 1.5, -1.2], bunny: [-2.75, 1.05, 2.75, -1.05],
    hat: [-0.45, 0.3, 2.55, 1.35], fwd: [1.45, 0, 1.6, 0], flow: [-0.6, 0.6, 0.8, 0.6], star: [-2.3, 0, 2.3, 0],
    arabesque: [-1.4, 0, 2.5, -0.3], back: [-1.1, 0.2, -0.7, 0.4],
  };
  const LEG = { stand: [-0.12, 0, 0.12, 0], spread: [-0.5, 0, 0.5, 0], together: [-0.03, 0, 0.03, 0], plie: [-0.25, 0.7, 0.25, 0.7] };
  const TAU = Math.PI * 2;
  const frac = (v) => v - Math.floor(v);
  const seg = (c, a, b) => clamp((c - a) / (b - a), 0, 1);
  const soft = (p) => (1 - Math.cos(Math.PI * clamp(p, 0, 1))) / 2;
  const mixV = (A, B, k) => A.map((v, i) => v + (B[i] - v) * k);
  const pose0 = () => ({ arms: ARM.down, legs: LEG.stand, head: 0, dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, face: -1 });

  // 4. Le tourbillon : une ballerine. Elle plie, prend son élan, fait deux tours sur une pointe (l'autre jambe repliée
  //    contre le genou, les bras en couronne), freine bras ouverts, une arabesque penchée, puis trois tours vite.
  function tourbillon(c) {
    const p = pose0();
    p.face = 1;
    if (c < 1) {
      const k = soft(c);
      p.dy = 4 * Math.sin(Math.PI * c); p.sy = 1 - 0.06 * Math.sin(Math.PI * c);
      p.arms = mixV(ARM.wide, ARM.crown, k); p.legs = LEG.plie;
    } else if (c < 4) {
      // Deux tours qui accélèrent puis freinent : l'angle suit une courbe en S, la largeur le cosinus de l'angle.
      const k = seg(c, 1, 4);
      const turn = soft(k) * 2 * TAU;
      p.sx = Math.cos(turn); p.dy = -4; p.sy = 1.05;
      const open = seg(c, 3.3, 4);
      p.arms = mixV(ARM.crown, ARM.wide, soft(open)); p.legs = [-0.02, 0, 0.55 * (1 - open), 1.7 * (1 - open)];
      p.face = open > 0.3 ? 2 : 1;
    } else if (c < 6) {
      // L'arabesque : penchée en avant, la jambe de derrière tendue loin, un bras devant vers le ciel.
      const k = Math.sin(Math.PI * seg(c, 4, 6));
      p.rot = 0.42 * k; p.arms = mixV(ARM.wide, ARM.arabesque, k); p.legs = [-1.25 * k, 0, 0.05, 0]; p.dy = -2 * k; p.face = 2;
    } else {
      const k = seg(c, 6, 8);
      p.sx = Math.cos(k * 3 * TAU); p.dy = -5; p.sy = 1.06; p.arms = ARM.crown; p.legs = [-0.02, 0, 0.55, 1.7];
    }
    return p;
  }
  // 5. Le moonwalk : le frimeur. Pied par pied : un talon levé, genou plié, pendant que l'autre pied tendu glisse en
  //    arrière à plat, et on change à chaque temps ; le corps recule tout seul, droit, la tête qui marque le temps.
  //    Puis un tour sec, il se fige sur les pointes la main au chapeau, et revient en marchant tranquille.
  function moonwalk(c) {
    const p = pose0();
    p.face = 8;
    if (c < 4) {
      const n = Math.floor(c), k = frac(c);
      const heel = n % 2;   // la jambe au talon levé : 0 l'arrière, 1 l'avant
      const slide = 0.2 - 0.55 * k;   // la jambe tendue file vers l'arrière
      p.legs = heel ? [slide, 0, 0.12, 0.9] : [-0.12, 0.9, slide, 0];
      p.dx = -9 * c; p.rot = -0.05; p.dy = -0.8 * Math.sin(Math.PI * k);
      p.head = 0.14 * Math.exp(-k * 5);
      p.arms = [-0.5 - 0.25 * Math.sin(k * Math.PI), 0.35, 0.3 + 0.2 * Math.sin(k * Math.PI), 0.5];
    } else if (c < 4.5) {
      p.dx = -36; p.sx = Math.cos(seg(c, 4, 4.5) * TAU); p.arms = ARM.hat; p.legs = LEG.together;
    } else if (c < 6.4) {
      p.dx = -36; p.dy = -6; p.sy = 1.08; p.rot = -0.12; p.head = -0.15; p.arms = ARM.hat; p.legs = LEG.together;
    } else {
      // Il revient en marchant, un pas par temps.
      const k = seg(c, 6.4, 8);
      const step = Math.sin(k * TAU * 1.6);
      p.dx = -36 * (1 - soft(k)); p.legs = [-0.3 * step, 0.3 * Math.max(0, step), 0.3 * step, 0.3 * Math.max(0, -step)];
      p.arms = [-0.4 + 0.3 * step, 0.3, 0.4 - 0.3 * step, 0.3]; p.dy = -Math.abs(step) * 1.5;
    }
    return p;
  }
  // 6. Le headbang : un métalleux, sur des coups. Chaque demi-temps, la tête plonge d'un coup sec et remonte en
  //    retombant (une impulsion, pas une vague), jambes écartées genoux pliés ; puis la guitare imaginaire en fente,
  //    la main qui gratte quatre fois par temps ; puis le moulinet du bras.
  function headbang(c) {
    const p = pose0();
    // La tête plonge d'un coup sec sur le temps et remonte plus lentement ; le corps suit à peine, les genoux rebondissent.
    const nodOf = (v) => { const k = frac(v); return k < 0.18 ? Math.sin((k / 0.18) * Math.PI / 2) : Math.cos(((k - 0.18) / 0.82) * Math.PI / 2) ** 2; };
    if (c < 4) {
      // Les cornes du diable levées bien haut (la main de devant), qui cognent avec la tête ; l'autre poing serré en bas.
      const nod = nodOf(c);
      p.hit = nod > 0.85 ? nod : 0;
      p.head = 0.55 * nod; p.rot = 0.04 + 0.16 * nod; p.dy = 2.5 * nod;
      p.legs = [-0.4, 0.35 + 0.45 * nod, 0.4, 0.35 + 0.45 * nod];
      p.arms = [-0.35, 0.9, 2.55 + 0.35 * nod, -0.25 - 0.3 * nod];
    } else if (c < 6) {
      // La guitare imaginaire : en fente, la main de derrière sur le manche, celle de devant gratte ; la tête sur le temps.
      const nod = nodOf(c);
      const strum = Math.sin(c * TAU * 4);
      p.hit = nod > 0.85 ? nod : 0;
      p.legs = [-0.45, 0.2, 0.55, 0.85]; p.rot = 0.08 + 0.1 * nod; p.head = 0.4 * nod; p.dy = 2;
      p.arms = [1.15, 0.45, 0.5, -0.9 + strum * 0.55];
    } else {
      // Le final en double temps : les deux mains en cornes, la tête qui plonge deux fois par temps.
      const nod = nodOf(c * 2);
      p.hit = nod > 0.85 ? nod : 0;
      p.head = 0.6 * nod; p.rot = 0.06 + 0.18 * nod; p.dy = 3 * nod;
      p.legs = [-0.5, 0.45 + 0.4 * nod, 0.5, 0.45 + 0.4 * nod];
      p.arms = [-2.5 - 0.3 * nod, 0.3, 2.5 + 0.3 * nod, -0.3];
    }
    return p;
  }
  // 7. Le chaloupé : un latino, au ralenti. Les hanches tracent un cercle (en avant, en bas, en arrière, en haut), le
  //    poids passe d'une jambe à l'autre (celle qui porte se tend, l'autre plie), la tête penche à l'opposé, un bras
  //    derrière la tête et l'autre qui ondule ; on change de bras, et un lent tour sur soi pour finir.
  function chaloupe(c) {
    const p = pose0();
    const phi = c * Math.PI;
    const s = Math.sin(phi);
    p.dx = 9 * s; p.dy = -2.5 * Math.abs(Math.sin(phi * 2)); p.rot = 0.12 * Math.cos(phi); p.head = -0.14 * s;
    p.legs = [-0.15 + 0.1 * s, 0.85 * Math.max(0, s), 0.15 + 0.1 * s, 0.85 * Math.max(0, -s)];
    const snake = [0.9 + 0.5 * Math.sin(phi + 1), -1.2 + 0.6 * Math.sin(phi * 2)];
    const left = [-2.6, -0.9, ...snake];
    const right = [-0.9 - 0.5 * Math.sin(phi + 1), 1.2 - 0.6 * Math.sin(phi * 2), 2.6, 0.9];
    const swap = soft(seg(c, 3.4, 4)) - soft(seg(c, 7.2, 8));
    p.arms = mixV(left, right, swap);
    p.face = swap > 0.5 ? 2 : 4;
    if (c >= 6.6 && c < 7.6) p.sx = Math.cos(soft(seg(c, 6.6, 7.6)) * TAU);
    return p;
  }
  // 8. Le sautillé : un lapin. De vrais sauts : l'élan écrase le corps, il part en arc (une parabole), genoux repliés
  //    sous lui en l'air, s'étire au plus haut, s'écrase à l'atterrissage ; d'avant en arrière avec les mains en oreilles,
  //    puis un demi-tour à chaque saut, les pattes devant.
  function sautille(c) {
    // La version d'avant : de petits bonds sur chaque temps, les bras qui montent à chaque bond et retombent à
    // l'atterrissage, les jambes de la danse de base (disco) ; l'œuf garde ses pieds serrés qui se lèvent (feet).
    const b = c * TAU;
    const h = Math.abs(Math.sin(b / 2));
    const p = pose0();
    p.dy = -h * 13;
    p.sy = 1 + (h > 0.7 ? 0.05 : -0.08 * (1 - h));
    p.sx = 1 + (h < 0.3 ? 0.07 : 0);
    p.arms = [-0.45 - 2.2 * h, 0.35 * h, 0.45 + 2.2 * h, -0.35 * h];
    p.legs = null;
    p.feet = { x: 6, lift: h * 5 };
    return p;
  }
  // 9. La vague : liquide. Une onde part des pieds et monte : les genoux, puis les hanches, le buste, le bras de
  //    derrière, la tête, le bras de devant, chacun un peu après le précédent ; puis il roule jusqu'en bas et remonte
  //    en s'ouvrant comme une fleur.
  function vague(c) {
    const p = pose0();
    p.face = 4;
    if (c < 4) {
      const phi = c * TAU * 0.5;
      const at = (delay) => Math.sin(phi - delay);
      p.legs = [-0.12, 0.45 + 0.45 * at(0), 0.12, 0.45 + 0.45 * at(0.3)];
      p.dy = 2.5 * at(0.2); p.sy = 1 + 0.08 * at(0.9); p.sx = 1 - 0.05 * at(0.9);
      p.rot = 0.12 * at(1.4); p.head = 0.18 * at(2.6);
      p.arms = [-1.6 - 0.6 * at(1.8), 0.9 * at(2.2), 1.6 + 0.6 * at(3.2), 0.9 * at(3.6)];
    } else if (c < 6) {
      const k = soft(seg(c, 4, 5.4));
      p.dy = 9 * k; p.sy = 1 - 0.15 * k; p.rot = 0.38 * k; p.head = 0.25 * k;
      p.legs = [-0.2, 1.3 * k, 0.2, 1.3 * k]; p.arms = mixV(ARM.wide, ARM.flow, k);
    } else {
      // On se déroule de bas en haut : les jambes d'abord, le buste ensuite, les bras s'ouvrent en dernier.
      const legs = soft(seg(c, 6, 6.8)), body = soft(seg(c, 6.3, 7.2)), arms = soft(seg(c, 6.6, 7.6)), back = soft(seg(c, 7.6, 8));
      p.legs = [-0.2, 1.3 * (1 - legs), 0.2, 1.3 * (1 - legs)];
      p.dy = 9 * (1 - legs) - 3 * Math.sin(Math.PI * body); p.rot = 0.38 * (1 - body) - 0.12 * Math.sin(Math.PI * body);
      p.sy = 1 - 0.15 * (1 - body) + 0.08 * Math.sin(Math.PI * body);
      p.arms = mixV(mixV(ARM.flow, ARM.up, arms), ARM.wide, back); p.face = arms > 0.5 && back < 0.5 ? 2 : 4;
    }
    return p;
  }
  // 10. Le twist : le rock'n'roll. Une torsion rapide (deux allers-retours par temps) : le buste tourne d'un côté, les
  //     hanches et les pieds de l'autre, les bras à l'opposé du buste ; les genoux plient de plus en plus jusqu'en bas,
  //     on tient, on remonte en se tortillant, et un saut les bras en l'air.
  function twist(c) {
    const p = pose0();
    const depth = c < 3 ? soft(c / 3) : c < 4 ? 1 : c < 6.6 ? 1 - soft(seg(c, 4, 6.6)) : 0;
    p.face = depth > 0.9 ? 5 : 1;
    if (c < 6.8) {
      const o = Math.sin(c * TAU * 2);
      p.sx = 1 + 0.16 * o; p.rot = 0.05 * o + 0.1 * depth; p.dy = 10 * depth; p.sy = 1 - 0.15 * depth;
      p.legs = [-0.25 - 0.2 * o, 0.3 + 1.0 * depth, 0.25 - 0.2 * o, 0.3 + 1.0 * depth];
      p.arms = [-0.7 - 0.9 * o, 1.5, 0.7 - 0.9 * o, 1.5];
    } else {
      const k = seg(c, 6.8, 7.8);
      const h = Math.sin(Math.PI * k);
      p.dy = -18 * h; p.sy = 1 + 0.07 * h; p.arms = mixV(ARM.down, ARM.up, Math.min(1, k * 3) * (1 - seg(c, 7.8, 8)));
      p.legs = [-0.2, 1.1 * h, 0.3, 1.1 * h]; p.face = 8;
    }
    return p;
  }
  // 11. Le pantin : un sportif réglé comme un métronome. Aucune transition douce : chaque demi-temps, une position et
  //     une seule, d'un coup (écart bras en l'air / pieds joints bras le long du corps), avec un petit saut entre les
  //     deux ; puis deux squats bras tendus, l'élan bras en arrière, et le grand saut en étoile.
  function pantin(c) {
    const p = pose0();
    const half = Math.floor(c * 2);
    if (c < 4) {
      const out = half % 2 === 1;
      p.arms = out ? ARM.star : ARM.down; p.legs = out ? LEG.spread : LEG.together;
      p.sx = out ? 1.08 : 1; p.dy = -9 * Math.abs(Math.sin(c * TAU));
    } else if (c < 6) {
      const down = half % 2 === 1;
      p.arms = down ? ARM.fwd : ARM.down; p.legs = down ? [-0.4, 1.4, 0.4, 1.4] : LEG.stand;
      p.dy = down ? 8 : 0; p.sy = down ? 0.82 : 1; p.rot = down ? 0.1 : 0;
    } else if (c < 7) {
      p.arms = ARM.back; p.legs = [-0.3, 1.2, 0.3, 1.2]; p.dy = 7; p.sy = 0.85; p.rot = 0.15;
    } else if (c < 7.7) {
      const h = Math.sin(Math.PI * seg(c, 7, 7.7));
      p.arms = ARM.star; p.legs = [-0.75, 0, 0.75, 0]; p.dy = -22 * h; p.sx = 1.16; p.sy = 1.05; p.face = 5;
    } else {
      p.arms = ARM.down; p.legs = [-0.3, 0.9, 0.3, 0.9]; p.dy = 5; p.sy = 0.86;
    }
    return p;
  }
  const CHOREO = [
    { base: 2, tempo: 1, len: 8, fx: "sparkle", move: tourbillon },
    { base: 0, tempo: 0.9, len: 8, fx: "glide", move: moonwalk },
    { base: 3, tempo: 1, len: 8, fx: "bolt", move: headbang },
    { base: 0, tempo: 0.7, len: 8, fx: "heart", move: chaloupe },
    { base: 2, tempo: 1, len: 8, fx: "", move: sautille },
    { base: 0, tempo: 0.85, len: 8, fx: "ripple", move: vague },
    { base: 2, tempo: 1.1, len: 8, fx: "confetti", move: twist },
    { base: 3, tempo: 1, len: 8, fx: "sweat", move: pantin },
  ];
  // Le temps où en est la danse, pour tout le monde au même moment (l'horloge, comme le tempo des danses de base).
  const danceCount = (now, chor) => (((now / 500) * chor.tempo) % chor.len + chor.len) % chor.len;
  function choreoPose(dn, now) {
    const chor = CHOREO[dn - 4];
    if (!chor) return null;
    const c = danceCount(now, chor);
    const pose = chor.move(c);
    pose.count = c;
    pose.fx = chor.fx;
    pose.tempo = chor.tempo;
    return pose;
  }
  // Une même pose pour tout le dessin d'un perso à un instant donné : on la garde le temps de l'image.
  let poseCache = { dn: -1, now: -1, pose: null };
  const poseAt = (dn, now) => {
    if (poseCache.dn !== dn || poseCache.now !== now) poseCache = { dn, now, pose: choreoPose(dn, now) };
    return poseCache.pose;
  };
  // Le temps des bras vient de beat (4π par seconde) : on retrouve l'heure (ms) pour suivre la même chorégraphie.
  const beatMs = (b) => (b / (Math.PI * 4)) * 1000;
  const danceArms = (dn, b) => (dn >= 4 ? poseAt(dn, beatMs(b))?.arms || null : null);
  const danceLegs = (dn, b) => (dn >= 4 ? poseAt(dn, beatMs(b))?.legs || null : null);
  const danceHead = (dn, b) => (dn >= 4 ? poseAt(dn, beatMs(b))?.head || 0 : 0);
  const danceFace = (dn, now) => (dn >= 4 ? poseAt(dn, now)?.face ?? -1 : -1);
  /* Le salut (geste « salute ») : la main au front d'un coup sec, tenue, puis lâchée d'un coup. gp : où en est le
     geste (0 à 1). Rend k, de 0 (bras au repos) à 1 (main au front). */
  const saluteK = (gp) => (gp < 0.09 ? 1 - (1 - gp / 0.09) ** 3 : gp > 0.86 ? Math.max(0, 1 - (gp - 0.86) / 0.1) : 1);
  const gestureProgress = (person, now) => {
    const g = person?.gesture;
    const ms = window.WorldGestes?.LIST?.[g?.g]?.ms || 1800;
    return g ? clamp(1 - (g.until - now) / ms, 0, 1) : 0;
  };
  const DANCE_COUNT = 4 + CHOREO.length;
  const danceBase = (dn) => (dn >= 4 ? CHOREO[dn - 4]?.base ?? 0 : dn > 0 ? dn : 0);
  function danceMove(person, now) {
    const { body, look } = person;
    const dn = look?.dn | 0;
    if (dn < 4 || !body.dance || !body.ground || body.sit || body.swim || body.climb || body.sliding) return null;
    const pose = poseAt(dn, now);
    if (!pose) return null;
    const d = body.d || 1;
    return { dx: pose.dx * d, dy: pose.dy, rot: pose.rot * d, sx: pose.sx, sy: pose.sy };
  }

  /* Immobile depuis un moment (anim.still, de IDLE_FROM s jusqu'au dodo d'app.js à 30 s) : de temps en temps il s'étire,
     tape du pied ou se dandine, chacun à son rythme (décalé d'après son id). Debout, les mains libres, rien d'autre en cours. */
  const IDLE_FROM = 7;
  const IDLE_TO = 29;
  function idleMove(person, now) {
    const { body, anim } = person;
    const still = anim?.still || 0;
    if (still < IDLE_FROM || still > IDLE_TO || !body.ground || body.sit || body.dance || body.swim || body.climb || person.drink || person.gesture || person.emote) return null;
    let seed = 0;
    for (const ch of String(person.id)) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const cycle = 7 + (Math.abs(seed) % 5);
    const u = (still + (Math.abs(seed) % 7)) % cycle;
    const kind = Math.floor((still + (Math.abs(seed) % 7)) / cycle + Math.abs(seed)) % 5;
    if (u > 1.6) return null;
    const k = Math.sin((Math.PI * u) / 1.6);
    if (kind === 0) return { sy: 1 + k * 0.09, sx: 1 - k * 0.05 };                       // il s'étire
    if (kind === 1) return { dy: -Math.abs(Math.sin(u * 14)) * 2 * k, rot: (body.d || 1) * 0.03 * k };   // il tape du pied
    if (kind === 2) return { rot: Math.sin(u * 7) * 0.07 * k };                           // il se dandine
    if (kind === 3) return { sx: u > 0.35 && u < 1.25 ? -1 : 1, rot: -(body.d || 1) * 0.04 * k };   // il regarde derrière lui
    return { dy: -Math.max(0, Math.sin(u * Math.PI * 2 / 1.6 * 2)) * 6 * k, sy: 1 + Math.sin(u * 8) * 0.04 * k };   // deux petits sauts sur place
  }

  function drawLeaning(ctx, person, x, y, now) {
    const { focus, gazeX, mimic } = person.anim;
    // vivant.js, reflexes.js, duos.js, portes.js : chacun ajoute sa part.
    const Reflexes = window.WorldReflexes;
    let live = window.WorldVivant?.move(person, now);
    if (Reflexes) for (const other of [Reflexes, window.WorldDuos, window.WorldPortes]) live = Reflexes.both(live, other?.move(person, now));
    const own = danceMove(person, now) || mimic || (focus ? { rot: 0.027 * focus * gazeX } : idleMove(person, now));
    // vivant.js : le froid, la secousse, le dérapage… s'ajoutent à son mouvement.
    const move = live && own ? { dx: (own.dx || 0) + (live.dx || 0), dy: (own.dy || 0) + (live.dy || 0), rot: (own.rot || 0) + (live.rot || 0), sx: (own.sx ?? 1) * (live.sx ?? 1), sy: (own.sy ?? 1) * (live.sy ?? 1) } : live || own;
    if (move) {
      ctx.save();
      ctx.translate(x + (move.dx || 0), y + (move.dy || 0));
      if (move.rot) ctx.rotate(move.rot);
      // Tourné de profil (sx près de 0) : jamais tout plat, il garde un peu d'épaisseur.
      const sx = move.sx ?? 1;
      ctx.scale(Math.sign(sx || 1) * Math.max(0.32, Math.abs(sx)), move.sy ?? 1);
      ctx.translate(-x, -y);
      try { drawWind(ctx, person, x, y, now); } finally { ctx.restore(); }
      return;
    }
    drawWind(ctx, person, x, y, now);
  }
  function drawWind(ctx, person, x, y, now) {
    if (!person.windLean) return drawBody(ctx, person, x, y, now);
    const pivot = y - (person.windPivot || 0);
    ctx.save();
    ctx.translate(x, pivot);
    ctx.rotate(person.windLean);
    ctx.translate(-x, -pivot);
    drawBody(ctx, person, x, y, now);
    ctx.restore();
  }

  function drawBody(ctx, person, x, y, now) {
    const { body, anim, look } = person;
    const time = now / 1000;
    const color = COLORS[look?.c]?.body || COLORS[0].body;
    const grounded = Boolean(body.ground);
    const speed = Math.hypot(body.vx, body.aisle ? body.vy * 1.4 : 0) / 250;
    const turn = clamp(anim.turn, -1, 1);

    // Apparition (pop) et départ (rétrécit).
    let appear = 1;
    if (person.appear) appear = easeOutBack(clamp((now - person.appear) / 380, 0, 1));
    if (person.vanish) appear = 1 - clamp((now - person.vanish) / 360, 0, 1);
    if (appear <= 0.01) return;

    // Posture du moment : grimpe, nage, assis, toboggan, ou rien de spécial.
    // Dans une allée en profondeur (physics.js, walk), on marche, on ne grimpe pas. En luge (body.gear), on y est assis.
    // AFK (app.js, 5 min sans rien toucher) : il dort debout, avachi, et ne danse plus.
    const afk = isAfk(person) ? person.anim.asleep : 0;
    const pose = body.climb && !body.aisle ? "climb" : body.swim ? "swim" : body.sit ? "sit" : body.sliding ? (body.gear === "luge" ? "sit" : "slide") : body.dance && grounded && !afk ? "dance" : "";
    // En dansant, tout suit le même tempo (deux temps par seconde, environ 120 BPM).
    const beat = time * Math.PI * 4;
    // La danse choisie (look.dn, voir persos.js) : 0 la sienne, 1 le robot, 2 le disco, 3 la rave ; au-delà, les bras
    // de l'une d'elles (danceBase) et un mouvement de tout le corps (CHOREO, drawLeaning).
    const dn = pose === "dance" ? danceBase(look?.dn | 0) : 0;
    // Dans sa soucoupe, le Petit gris ne bouge pas : c'est elle qui avance, saute et penche (voir plus bas).
    const riding = ridesUfo(look) && (pose === "" || pose === "dance");
    const still = riding && pose !== "dance";
    const tick = Math.floor(beat / Math.PI) % 4, swap = Math.floor(beat / (Math.PI * 2)) % 2, pump = Math.abs(Math.sin(beat));

    // Étirement / écrasement.
    let stretch = 1;
    const sinceLand = body.time - (body.landed || -9);
    const sinceJump = body.time - (body.jumped || -9);
    // Il s'écrase d'un coup, se redresse un peu trop haut, puis se pose.
    if (grounded && sinceLand < 0.42) stretch -= (sinceLand < 0.17 ? Math.sin(Math.PI * sinceLand / 0.17) * 0.24 : -Math.sin(Math.PI * (sinceLand - 0.17) / 0.25) * 0.07) * clamp((body.landSpeed || 600) / 1100, 0.3, 1);
    else if (!grounded && !pose) stretch += clamp(-body.vy / 930, -0.5, 1) * 0.1;
    if (sinceJump < 0.12) stretch += Math.sin(Math.PI * sinceJump / 0.12) * 0.08;
    if ((grounded || pose === "swim") && speed < 0.05) stretch += Math.sin(anim.breath * 2.6) * 0.018;
    if (pose === "sit") stretch -= 0.06;
    // Affamé ou assoiffé : le dos s'affaisse, et la respiration pèse.
    const tired = person.tier || 0;
    if (tired && pose !== "dance") stretch -= [0, 0.08, 0.17, 0.26][tired] + Math.sin(anim.breath * 1.6) * 0.02 * tired;
    // AFK : tassé, une grosse respiration lente de dormeur.
    if (afk && pose !== "climb" && pose !== "swim") stretch -= (0.09 + Math.sin(time * 1.4) * 0.035) * afk;
    if (pose === "dance") stretch += [Math.cos(beat) * 0.06, 0, Math.cos(beat) * 0.04, (pump - 0.5) * 0.14][dn];
    if (still) stretch = 1 + Math.sin(anim.breath * 2.6) * 0.012 - (tired ? [0, 0.05, 0.1, 0.15][tired] : 0);
    const squashX = 1 / Math.sqrt(stretch);

    const phase = pose === "climb" ? anim.climb : anim.walk;
    // L'ampleur du pas : jusqu'à 1 en marchant, au-delà en courant (le pas s'allonge, le corps rebondit plus).
    const stride = clamp(speed, 0, 1.6);
    let bob = pose === "swim" ? Math.sin(time * 3) * 1.6 : pose === "dance" ? [Math.abs(Math.sin(beat / 2)) * 5, [0, 2, 0, 2][tick], Math.abs(Math.sin(beat / 2)) * 2.5, pump * 7][dn] : grounded && !pose ? Math.abs(Math.sin(phase)) * 2.4 * stride : 0;
    // En grimpant, on est vu de dos et on se dandine d'une prise à l'autre.
    const back = pose === "climb" || !!person.previewBack || !!anim.mimic?.back;
    if (still) bob = 0;
    const lean = pose === "climb" ? Math.sin(phase) * 0.06
      : pose === "sit" ? 0
      : pose === "swim" ? clamp(body.vx / 170, -1, 1) * 0.18
      : pose === "slide" ? -Math.sign(body.vx) * 0.22
      : pose === "dance" ? [Math.sin(beat / 2) * 0.17, [0, -0.07, 0, 0.07][tick], Math.sin(beat / 2) * 0.24, Math.sin(beat) * 0.03][dn]
      : still ? 0
      : clamp(body.vx / 250, -1.6, 1.6) * 0.09 + (grounded ? Math.sin(phase) * 0.035 * clamp(speed, 0, 1) : 0) + (person.tier ? body.d * [0, 0.16, 0.36, 0.55][person.tier] + Math.sin(time * 1.7) * 0.04 * person.tier + (person.tier === 3 ? Math.sin(time * 23) * 0.02 : 0) : 0);

    let emote = person.emote && now < person.emote.until ? person.emote.e : -1;
    const emoteAge = person.emote ? (now - person.emote.at) / 1000 : 0;
    const laughBounce = emote === 1 ? Math.abs(Math.sin(time * 14)) * 2 : 0;
    const shake = emote === 6 ? Math.sin(time * 50) * 0.8 : 0;
    const { drink, sip, cheer, mug, ending } = drinking(person, now, pose);
    heldShrink = ending ? Math.max(0.05, 1 - ending * ending) : 1;
    // Un geste en cours (coucou, doigt, bisou...) : voir gestes.js.
    const gesture = window.WorldGestes?.active(person, now) || null;

    // Perso dessiné à la place de l'œuf : persos.js le dessine, on garde les effets.
    if (window.WorldPersos?.draw(ctx, person, x, y, now, { pose, grounded, speed, turn, phase, beat, appear, emote, gesture, shake, laugh: laughBounce * SCALE, stretch, squashX, drink, sip, cheer, mug })) {
      const top = window.WorldPersos.height(person) * stretch;
      if (pose === "dance") danceNotes(ctx, x, y - top - 4, time, person.id);
      needFx(ctx, person, x, y - top, time);
      if (emote >= 0) drawEmoteFx(ctx, emote, x, y - top - 8, BODY_W * SCALE, time, emoteAge);
      return;
    }

    ctx.save();
    if (person.tier) ctx.filter = NEED_FILTER[person.tier];
    ctx.translate(x + shake, y);
    ctx.scale(appear * SCALE, appear * SCALE);

    // Ombre au sol.
    if (grounded) {
      ctx.beginPath();
      ctx.ellipse(0, 1, (riding ? 25 : 17) * squashX, riding ? 4.5 : 4, 0, 0, Math.PI * 2);
      ctx.fillStyle = riding ? "rgba(10, 6, 24, .2)" : "rgba(10, 6, 24, .28)";
      ctx.fill();
    }

    // Le Cyclope, le Petit gris, la Pastèque : le corps de l'œuf, leurs repères à eux (bras, sac, ailes…).
    const rig = skinRig(look);
    const skin = skinOf(look);
    // La Pastèque qui se coupe en tranche (ou redevient ronde) : un petit « pop ».
    const form = isSlice(look) ? 1 : 0;
    if (skin === "pasteque") {
      if (anim.form !== undefined && anim.form !== form) anim.formAt = now;
      anim.form = form;
    }
    const popK = skin === "pasteque" && anim.formAt ? clamp((now - anim.formAt) / 320, 0, 1) : 1;
    const pop = popK < 1 ? Math.sin(popK * Math.PI) * (1 - popK * 0.4) : 0;
    // Le Petit gris dans sa soucoupe : elle flotte au-dessus du sol, à la place des pieds (pas en grimpant, en nageant,
    // assis ni sur un toboggan : il en descend le temps qu'il faut).
    const ufo = riding;
    const hover = ufo ? 21 + Math.sin(time * 3.2) * 1.8 : 0;
    // Elle penche dans le sens de la marche, tangue un peu, se cabre en montant et pique en retombant.
    const ufoTilt = ufo ? clamp(body.vx / 600, -1, 1) * 0.14 + Math.sin(time * 2.3) * 0.025 : 0;
    // Les lumières tournent autour de l'anneau, plus vite quand elle file (anim.spin garde la rotation d'une image à l'autre).
    if (ufo) {
      const dt = clamp(time - (anim.spinAt ?? time), 0, 0.1);
      anim.spin = (anim.spin || 0) + dt * (1.6 + Math.abs(body.vx) / 70) * (body.vx < 0 ? -1 : 1);
      anim.spinAt = time;
    }

    // Pieds : pas alternés au sol, repliés en l'air.
    const footColor = shade(color, -0.42);
    // Assis, les pieds pendent devant le bord du siège : dessinés après le corps (plus bas).
    const feet = () => { for (const side of [-1, 1]) {
      const other = side > 0 ? 0 : Math.PI;
      let fx;
      let lift;
      if (pose === "climb") { fx = side * 10; lift = 3 + Math.max(0, Math.sin(phase + other)) * 9; }
      else if (pose === "swim") { fx = side * 7 - turn * 3; lift = 3 + Math.sin(time * 11 + other) * 3; }
      else if (pose === "sit") { fx = side * 6 + turn * 9; lift = -4; }
      else if (pose === "slide") { fx = side * 6 + turn * 10; lift = 4; }
      else if (pose === "dance" && (look?.dn | 0) >= 4 && poseAt(look.dn | 0, beatMs(beat))?.feet) { const f = poseAt(look.dn | 0, beatMs(beat)).feet; fx = side * f.x; lift = f.lift; }
      else if (pose === "dance" && danceLegs(look?.dn | 0, beat)) {
        // Les jambes de la chorégraphie (CHOREO) : la hanche écarte le pied vers l'avant ou l'arrière, le genou plié le lève.
        const legs = danceLegs(look.dn | 0, beat);
        const facing = turn >= 0 ? 1 : -1;
        const front = side === facing;
        const a = front ? legs[2] : legs[0], k = front ? legs[3] : legs[1];
        fx = side * 5 + Math.sin(a) * 15 * facing; lift = Math.min(9, k * 4.5);
      }
      else if (pose === "dance" && dn === 1) { fx = side * 9; lift = tick === (side > 0 ? 1 : 0) ? 4 : 0; }
      else if (pose === "dance" && dn === 3) { fx = side * 8; lift = 0; }
      else if (pose === "dance") { fx = side * 9 + Math.sin(beat / 2) * (dn === 2 ? 6 : 4); lift = Math.max(0, Math.sin(beat / 2 + other)) * (dn === 2 ? 4 : 7); }
      else {
        // Au sol, les pieds alternent ; en l'air, ils se replient en montant et se tendent vers le sol en retombant.
        const swing = grounded ? Math.sin(phase + other) : 0;
        const rising = !grounded && body.vy < 0;
        lift = grounded ? Math.max(0, Math.cos(phase + other)) * 4 * stride : rising ? 3.8 : 0.8;
        fx = side * 8 + swing * 6 * stride + (grounded ? 0 : side * (rising ? -1.5 : 1));
      }
      fx *= rig.footX / 8;
      ctx.beginPath();
      ctx.ellipse(fx + turn * 2, -FEET / 2 - lift, rig.foot, FEET / 2 + 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = footColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } };
    if (!ufo && pose !== "sit") feet();

    // La soucoupe, sa moitié du fond (le corps s'assied dedans, sa moitié de devant passe par-dessus).
    if (ufo) saucer(ctx, -hover, ufoTilt, time, "back", hover, anim.spin);
    ctx.save();
    // Corps (pivote autour des pieds).
    ctx.translate(0, -FEET + 2 - bob - laughBounce + (pose === "sit" ? 7 : 0) - (ufo ? hover - 3 : 0));
    ctx.rotate(lean + ufoTilt);
    ctx.scale(squashX * (1 + pop * 0.16), stretch * (1 - pop * 0.14));
    const cx = 0;

    // Un verre en main : ce bras-là passe devant le corps.
    const holdSide = turn >= 0 ? 1 : -1;

    // Oreilles, nez, queue et accessoires (parts.js), vus de face ; la queue dépasse derrière.
    const Parts = window.WorldParts;
    const ps = { t: time, sway: anim.sway || 0, face: back ? 1 : holdSide, up: anim.hatLift || 0, mimic: anim.mimic, hatSnow: pose === "swim" ? null : anim.hatSnow, look: look || {}, em: emote, pose: grounded && speed > 0.05 && !still ? "walk" : "idle", speed: still ? 0 : clamp(speed, 0, 1) };
    const outfit = Parts?.outfit?.(look);
    const lift = torsoLift(look, outfit);
    const cy = -BODY_H / 2 - lift;
    // Les yeux, la bouche et la tête de chaque silhouette (le Cyclope : ses deux yeux n'en font qu'un).
    const lay = faceLayout(look, cx, cy, BODY_W, BODY_H, turn);
    const look1 = lay.look1;
    const eyeAt = (side) => [side < 0 ? lay.left : lay.right, lay.eyeY, lay.ex, lay.ey];
    const gris = skin === "gris";
    const coatWidth = BODY_W * (gris ? 0.29 : form ? 0.6 : skin === "pasteque" ? 0.56 : 0.51);
    const head = gris
      ? { x: cx + look1 * 0.5, y: cy - BODY_H * 0.17, rx: BODY_W * 0.54, ry: BODY_H * 0.33, front: true, E: [eyeAt(-1), eyeAt(1)], mouth: [lay.mouthX, lay.mouthY, BODY_W * 0.1], skull: (c) => skinPath(c, look, cx, cy, BODY_W, BODY_H, "head") }
      : { x: cx + look1 * 0.5, ...headOval(look, cy), front: true, E: [eyeAt(-1), eyeAt(1)], mouth: [lay.mouthX, lay.mouthY, BODY_W * 0.1], skull: (c) => skinPath(c, look, cx, cy, BODY_W, BODY_H, "head") };
    const tail = () => {
      ctx.save();
      ctx.scale(back ? 1 : holdSide, 1);
      Parts?.tail(ctx, ps, pose === "climb" ? { x: 0, y: cy + BODY_H * (gris ? 0.4 : 0.3), a: Math.PI * 0.8, u: gris ? 1 : 1.3 } : { x: BODY_W * rig.tailX, y: cy + BODY_H * rig.tailY, a: -2.1, u: gris ? 1 : 1.3 }, color);
      ctx.restore();
    };
    // Le sac à dos (equipement.js) : de face, il dépasse derrière, du côté opposé au regard ; de dos (grimpe), on le
    // voit en entier, posé sur l'œuf.
    const Gear = window.WorldGear;
    const packed = Gear?.shown(look);
    // Les cheveux (tete.js) sur le haut de l'œuf, vu de face : la raie suit le regard ; de dos, tout l'arrière.
    const Head = window.WorldHead;
    const hairP = { H: head, skull: (c) => skinPath(c, look, cx, cy, BODY_W, BODY_H, "head"), browY: lay.eyeY - lay.ey * 1.45, front: true, fx: look1 * 0.5, backView: back, covers: (h) => Head.HAT_COVER.has(h) };
    const hairDo = (layer) => { if (look?.hr) Head?.hair(ctx, ps, hairP, layer); };
    // Au vestiaire, la queue passe à côté du sac, sans traverser sa poche.
    if (pose !== "climb") tail();
    if (!back) {
      // Les ailes, de face : une de chaque côté, qui dépassent derrière l'œuf.
      Gear?.wingsPair(ctx, ps, cx, cy + BODY_H * rig.wingY, rig.wing, BODY_W * rig.wingX, turn);
      if (packed) {
        ctx.save();
        ctx.scale(holdSide, 1);
        Gear.pack(ctx, ps, { x: BODY_W * rig.packX + turn * holdSide * 3, y: cy + BODY_H * rig.packY, u: gris ? 0.64 : 1, a: -0.12 });
        ctx.restore();
      }
      Parts?.back(ctx, ps, head, color);
      hairDo("back");
    }

    // Bras : petits moignons qui balancent. Vu de dos (grimpe), ils passent devant le corps et
    // s'agrippent au-dessus de la tête, l'un après l'autre.
    // Dans les bras de quelqu'un (duos.js) : ses bras sont peints autour de l'autre.
    const arms = (front = false) => { if (!anim.mimic?.hug) for (const side of [-1, 1]) {
      const holds = Boolean(drink) && side === holdSide;
      // Le bras qui salue passe devant le visage : il se dessine après le corps, comme celui qui tient un verre.
      const salutes = gesture === "salute" && !drink && side === (turn >= 0 ? 1 : -1);
      const m = anim.mimic;
      const reachFace = side === holdSide && !back && (m?.rub || m?.hand || 0);
      if (Boolean(holds || salutes || reachFace > .54) !== front) continue;
      // Coucou (smiley Sourire, gestes coucou et bisou) ou doigt d'honneur : le bras du devant se lève.
      const raised = (emote === 0 || gesture === "wave" || gesture === "kiss" || gesture === "finger" || gesture === "salute") && !holds && side === (turn >= 0 ? 1 : -1);
      // Le salut : la main monte d'un coup au front (le bras passe devant le visage), tenue, puis retombe sèchement.
      // Bravo : les deux bras se lèvent devant soi et battent au rythme des mains (gestes.js, 3,4 claps par seconde).
      const clapping = gesture === "clap" && !holds && person.gesture;
      const wave = clapping ? -(2.05 + 0.4 * Math.abs(Math.cos((((now - person.gesture.at) / 1000) * 3.4 % 1) * Math.PI))) : !raised ? 0 : gesture === "finger" ? -2.7 : gesture === "kiss" ? -1.6 : gesture === "salute" ? -3.55 * saluteK(gestureProgress(person, now)) : Math.sin(time * 12) * 0.4 - 2.75;
      let angle;
      // Un angle négatif côté droit (positif côté gauche) écarte le bras du corps.
      const reach = pose === "climb" ? Math.sin(phase + (side > 0 ? 0 : Math.PI)) : 0;
      if (pose === "climb") angle = -side * (Math.PI - 0.32 + reach * 0.16);
      else if (pose === "swim") angle = -side * (1.2 + Math.sin(time * 7 + (side > 0 ? 0 : Math.PI)) * 0.8);
      else if (pose === "slide") angle = -side * 2.6 + Math.sin(time * 20) * 0.08;
      // Danse : la sienne (les bras en l'air, l'un après l'autre), le robot (des équerres, une pose par temps), le disco
      // (un bras pointé vers le ciel, l'autre en bas, puis on change), la rave (les deux bras qui pompent au-dessus).
      // Le robot, comme les autres persos (persos.js, ROBOT_ARMS) : les deux bras à l'horizontale, puis celui de devant
      // levé et celui de derrière baissé, à l'horizontale, puis l'inverse. Raides, d'une pose à l'autre sans transition.
      else if (pose === "dance" && danceArms(look?.dn | 0, beat)) {
        // Les nouvelles danses (CHOREO) : l'œuf n'a pas de coude, sa main va vers l'avant-bras (la moitié du coude).
        const V = danceArms(look.dn | 0, beat);
        const front = side === (turn >= 0 ? 1 : -1);
        angle = front ? -side * (V[2] + V[3] * 0.5) : side * (V[0] + V[1] * 0.5);
      }
      else if (pose === "dance" && dn === 1) {
        const front = side === (turn >= 0 ? 1 : -1);
        angle = -side * [1.57, front ? 2.65 : 0.45, 1.57, front ? 0.45 : 2.65][tick];
      }
      else if (pose === "dance" && dn === 2) angle = -side * ((side > 0) === (swap === 0) ? 2.45 : 0.3);
      else if (pose === "dance" && dn === 3) angle = -side * (2.55 - pump * 0.95);
      else if (pose === "dance") angle = -side * (2.05 + Math.sin(beat / 2 + (side > 0 ? 0 : Math.PI)) * 0.75);
      else if (pose === "sit") angle = holds ? -side * 1.15 : side * (0.55 + wave);
      else {
        // Dans la soucoupe, les bras restent posés sur le bord : pas de balancier de marche.
        const swing = still ? 0 : grounded ? Math.sin(phase + (side > 0 ? Math.PI : 0)) * 0.7 * clamp(speed, 0, 1) : -0.9 * side * 0.6;
        angle = side * ((still ? 0.55 : 0.35) + wave) + swing;
        // Le verre tenu devant soi, qui balance à peine en marchant.
        if (holds) angle = -side * 1.15 + swing * 0.25;
      }
      if (reachFace) {
        // Le bras reste derrière le pull jusqu'à ce que la main atteigne le côté du visage.
        const end = m.rub ? 4.12 + .16 * m.scrub : 3.76;
        angle += (-side * end - angle) * reachFace;
      }
      if (holds) {
        angle += (-side * 2.3 - angle) * sip;
        angle += (-side * 2.75 - angle) * cheer;
      }
      ctx.save();
      if (pose === "climb") ctx.translate(cx + side * BODY_W * (gris ? 0.4 : 0.36), cy - BODY_H * (gris ? 0.12 : 0.04) - reach * 3);
      else ctx.translate(cx + side * BODY_W * rig.armX, cy + BODY_H * rig.armY);
      ctx.rotate(angle);
      if (rig.arm !== 1) ctx.scale(rig.arm, rig.arm);
      // Le verre reste droit (penché vers la bouche pendant la gorgée), pris dans la main : au bout du bras, à
      // son anse ou autour de son corps ; un plat repose sur la paume, par-dessus le bras.
      const level = holds ? 1 - 0.9 * clamp((now - drink.at) / (drink.until - drink.at), 0, 1) : 1;
      const grip = holds ? gripOf(drink.i) : null;
      const held = () => {
        ctx.save();
        ctx.translate(0, 13.5);
        // Le verre suit à peine le pas (il tangue un peu, en retard sur le bras).
        ctx.rotate(-angle - lean - side * ((grip.food || grip.kind === "plate" ? 0.35 : 1.05) * sip - 0.12 * cheer) + Math.sin(time * 2.1 + phase) * 0.035);
        drawHeld(ctx, drink.i, level, 0, -side);
        ctx.restore();
      };
      if (holds && grip.kind !== "plate") held();
      ctx.beginPath();
      if (pose === "climb") ctx.ellipse(0, 11, 5, 12, 0, 0, Math.PI * 2);
      else ctx.ellipse(0, 7, 4.5, 8, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(color, -0.12);
      ctx.fill();
      outfit?.eggSleeve?.(ctx, pose === "climb");
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      if (holds && grip.kind === "plate") held();
      // La main sur le verre : le pouce et les doigts repliés par-devant.
      else if (holds && !back) {
        ctx.beginPath();
        ctx.ellipse(-side * 0.6, 13.6, 3.6, 3, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade(color, -0.06);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      // Le doigt d'honneur au bout du bras, tourné vers le haut.
      if (raised && gesture === "finger" && !back) window.WorldGestes.hand(ctx, 0, 14, Math.PI + angle + lean, shade(color, -0.12), 2);
      if (pose === "climb") {
        // Main serrée sur la prise.
        ctx.beginPath();
        ctx.ellipse(0, 21, 5.5, 4.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = shade(color, -0.25);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } };
    skinBehind(ctx, look, cx, cy, BODY_W, BODY_H);
    if (pose !== "climb") arms();

    // Le corps : l'œuf, ou la silhouette du perso (son dégradé, son contour, son reflet et ses détails).
    paintSkin(ctx, look, cx, cy, BODY_W, BODY_H, color, emote === 6, time);
    // Le haut remonte aux épaules, avec une encolure dégagée sous la bouche. L'ourlet reste centré
    // sur les pieds quand le visage tourne. L'écharpe suit le menton, même portée seule.
    const chin = back ? cy + BODY_H * 0.16 : gris ? cy + BODY_H * 0.17 : lay.mouthY + 5.6;
    const scarfY = outfit?.top ? chin : (gris ? cy + BODY_H * 0.1 : lay.mouthY + BODY_H * 0.075) - (back ? 0.5 : 1.5);
    outfit?.coat?.(ctx, ps, {
      egg: true, x: cx, y: chin, y1: BODY_H * 0.02, w: coatWidth,
      sag: gris || back ? 2 : lay.cyc || form ? 8 : 6.5, f: back ? cx : lay.mouthX, zip: !back,
      neck: { x: cx + look1 * 0.4, y: scarfY, w: BODY_W * (gris ? 0.3 : 0.44), u: gris ? 0.82 : 0.84, pan: 7, roll: 1.2, sideKnot: !!outfit?.top },
    });

    if (back) {
      Parts?.back(ctx, ps, head, color);
      // De dos, la calotte d'abord, puis ce qui pend par-dessus (queue de cheval, couettes, carré).
      hairDo("front");
      hairDo("back");
      Parts?.backWear?.(ctx, ps, head);
      // De dos, les ailes sortent du milieu du dos, par-dessus l'œuf.
      Gear?.wingsPair(ctx, ps, cx, cy + BODY_H * (gris ? 0.24 : -0.14), gris ? rig.wing * 0.95 : 1.05, BODY_W * 0.08, 0);
      if (packed) Gear.packBack(ctx, ps, cx, cy + BODY_H * (gris ? 0.28 : 0.08), BODY_W * (gris ? 0.45 : person.previewBack ? 0.59 : 0.7));
      if (pose === "climb") tail();
      drawHat(hatPaint(ctx, look), look?.h || 0, cx, cy - BODY_H / 2 + hatDrop(look), BODY_W * hatWide(look), color, 0, time, true, ps.hatSnow, ps.sway, ps.up);
      if (pose === "climb") arms();
    } else {
      const blink = performance.now() < anim.blinkUntil;
      drawFace(ctx, cx, cy, BODY_W, BODY_H, look || { c: 0, e: 0, h: 0 }, emote, turn, blink, time, anim);
      if (drink) anim.afterSip?.(ctx, lay.mouthX, lay.mouthY, BODY_W, drink, now, color);
      // Les deux bretelles sur les épaules, de face ; le cou sous la bouche.
      if (packed) for (const side of [-1, 1]) {
        const x = cx + side * BODY_W * rig.strapX + look1 * 0.4;
        const [y0, y1] = rig.strapY.map((k) => cy + BODY_H * k), at = (k) => y0 + (y1 - y0) * k;
        Gear.strap(ctx, ps, [x + side * 2.6, at(0), x + side * 0.4, at(0.25), x + side * 0.2, at(0.54), x + side * 0.4, at(0.77), x + side * 2.4, at(1)], gris ? 2.1 : 2.6);
      }
      Gear?.neck(ctx, ps, { x: cx + look1 * 0.4, y: cy + BODY_H * rig.neckY, drop: gris ? 8 : 11, w: BODY_W * rig.neckW, f: cx + look1 * 0.9, sag: 3, u: gris ? 1.2 : 1.6, front: true, clip: (c) => skinPath(c, look, cx, cy, BODY_W, BODY_H, "torso") });
      hairDo("front");
      Parts?.front(ctx, ps, head, color);
      drawHat(hatPaint(ctx, look), look?.h || 0, cx, cy - BODY_H / 2 + hatDrop(look), BODY_W * hatWide(look), color, turn, time, false, ps.hatSnow, ps.sway, ps.up);
      if (drink || gesture === "salute" || anim.mimic?.rub || anim.mimic?.hand) arms(true);
    }
    ctx.restore();
    if (pose === "sit") feet();
    // La soucoupe, sa moitié de devant : le bas du Petit gris est dedans.
    if (ufo) saucer(ctx, -hover, ufoTilt, time, "front", grounded ? hover : hover + 14, anim.spin);
    ctx.restore();

    // Effets d'humeur (non déformés), au-dessus de la tête : plus haut dans la soucoupe, plus bas assis.
    const fxY = y - (lift + (ufo ? hover - 3 : 0) - (pose === "sit" ? 7 : 0)) * SCALE;
    if (pose === "dance") danceNotes(ctx, x, fxY - (FEET + BODY_H + 4 + crownHeight(look)) * SCALE, time, person.id);
    needFx(ctx, person, x, fxY - (FEET + BODY_H + crownHeight(look)) * SCALE, time);
    if (emote >= 0) drawEmoteFx(ctx, emote, x, fxY - (FEET + BODY_H * stretch + 8 + crownHeight(look)) * SCALE, BODY_W * SCALE, time, emoteAge);
  }

  // Ce qui dépasse du crâne (la même table que les persos de persos.js), à la largeur du chapeau.
  const hatHeight = (hat) => [0, 3, 7, 19, 11, 10, 26, 11, 4, 4, 13, 27, 0, 0, 24][hat] || 0;
  // Les cornes du Cyclope et la queue de la Pastèque, quand rien ne les couvre.
  const topBits = (look) => {
    const h = look?.h | 0;
    if (skinOf(look) === "cyclope" && !TOP_HATS.has(h)) return 6;
    if (skinOf(look) === "pasteque" && !TOP_HATS.has(h) && !(look.hr | 0)) return 5;
    return 0;
  };
  // Ce qui dépasse du crâne de l'œuf : le chapeau ou des oreilles hautes.
  const crownHeight = (look) => Math.max(hatHeight(look?.h || 0) * hatWide(look), topBits(look), (window.WorldParts?.rise(look) || 0) * BODY_W / 40,
    window.WorldHead && !window.WorldHead.HAT_COVER.has(look?.h || 0) ? window.WorldHead.hairUp(look) * BODY_W / 40 : 0);

  // Un verre en main (pas en grimpant, en nageant ni sur un toboggan). Une gorgée toutes les 9 s (le
  // verre se penche vers la bouche), bras levé quand on trinque.
  const SIP_REACH = 0.2;
  const DRINK_END = 380;      // le verre vide qui rétrécit dans la main avant de partir en fumée (app.js, kickDust)
  const sipPhase = (drink, now) => (((now - drink.at) / 1000) % 9 - 6.8) / 1.7;
  function drinking(person, now, pose) {
    // Qui dort (anim.asleep : les PNJ la nuit, le dodo) ne tient rien : son verre attend qu'il se réveille.
    const asleep = (person.anim?.asleep || 0) > 0.4;
    // Fini (until passé) : encore DRINK_END ms en main, vide, le temps qu'il rétrécisse (ending, de 0 à 1).
    const drink = person.drink && !asleep && now >= (person.drink.ready || 0) && now < person.drink.until + (person.drink.carry ? 0 : DRINK_END) && pose !== "climb" && pose !== "swim" && pose !== "slide" ? person.drink : null;
    let sip = 0;
    let cheer = 0;
    if (drink && now >= drink.until) return { drink, sip: 0, cheer: 0, mug: DRINKS[drink.i]?.glass === "mug", ending: (now - drink.until) / DRINK_END };
    if (drink) {
      const p = sipPhase(drink, now);
      // Un plat porté pour quelqu'un d'autre (carry, un serveur) : on n'y goûte pas.
      sip = p > 0 && p < 1 && !drink.carry ? Math.sin(Math.PI * p) : 0;
      if (person.tchin && now >= person.tchin && now - person.tchin < 900) cheer = Math.sin(Math.PI * (now - person.tchin) / 900);
      // Assis à une table (tabled, mis par la carte) : le verre attend sur la table, il ne revient en main que pour la gorgée.
      if (person.tabled && !cheer && !(p > -SIP_REACH && p < 1 + SIP_REACH)) return { drink: null, sip: 0, cheer: 0, mug: false };
    }
    return { drink, sip, cheer, mug: DRINKS[drink?.i]?.glass === "mug" };
  }

  // Hauteur du sommet de la tête au-dessus des pieds : perso dessiné, ou œuf avec son chapeau.
  function topOf(person) {
    const own = person.look, dressed = npcLook(person);
    if (dressed !== own) {
      person.look = dressed;
      try { return topOf(person); } finally { person.look = own; }
    }
    const drawn = window.WorldPersos?.height(person);
    if (drawn) return drawn;
    // Dans sa soucoupe, le Petit gris flotte plus haut.
    const ufo = ridesUfo(person.look) && !person.body.sit && !person.body.climb && !person.body.swim && !person.body.sliding;
    const lift = torsoLift(person.look, window.WorldParts?.outfit?.(person.look));
    return (FEET + BODY_H + lift + crownHeight(person.look) + (ufo ? 20 : 0)) * SCALE - (person.body.sit ? 7 * SCALE : 0);
  }

  // ---------- Pseudo et bulles ----------

  const wrapCache = new Map();
  // Deux petites notes qui s'envolent au-dessus de celui qui danse.
  function danceNotes(ctx, x, top, time, id = "") {
    const seed = [...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    ctx.save();
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    for (let i = 0; i < 2; i += 1) {
      const p = (time * 0.55 + i / 2 + seed * 0.13) % 1;
      const side = (i + seed) % 2 ? 1 : -1;
      ctx.globalAlpha = Math.sin(p * Math.PI);
      const nx = x + side * (14 + p * 12) + Math.sin(time * 5 + i) * 3;
      const ny = top - p * 38;
      const note = i ? "♫" : "♪";
      ctx.strokeText(note, nx, ny);
      ctx.fillStyle = i ? "#ffd23e" : "#b77cff";
      ctx.fillText(note, nx, ny);
    }
    ctx.restore();
  }

  // Icône du bouton danse : la même pastille que les smileys, avec deux notes.
  function drawDanceIcon(ctx, cx, cy, r) {
    ctx.save();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const gradient = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gradient.addColorStop(0, "#b77cff");
    gradient.addColorStop(1, "#ff6a3d");
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.font = `800 ${Math.round(r * 1.3)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = r * 0.16;
    ctx.strokeText("♫", cx, cy + r * 0.06);
    ctx.fillStyle = "#fff6d8";
    ctx.fillText("♫", cx, cy + r * 0.06);
    ctx.restore();
  }

  function wrap(ctx, text, max) {
    const key = `${text}|${max}`;
    if (wrapCache.has(key)) return wrapCache.get(key);
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= max || !line) line = next;
      else { lines.push(line); line = word; }
      // Mot trop long : on le coupe.
      while (ctx.measureText(line).width > max && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > max) cut -= 1;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    if (line) lines.push(line);
    if (wrapCache.size > 400) wrapCache.clear();
    wrapCache.set(key, lines);
    return lines;
  }

  // Bulle de dialogue : rectangle arrondi et sa petite pointe sur le bord du bas, en un seul tracé
  // (le contour fait tout le tour, pointe comprise).
  function bubblePath(ctx, x, y, w, h, r, tail) {
    const bottom = y + h;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, bottom, r);
    ctx.arcTo(x + w, bottom, x, bottom, r);
    if (tail) {
      ctx.lineTo(tail.x + 6, bottom);
      ctx.lineTo(tail.tipX, tail.tipY);
      ctx.lineTo(tail.x - 4, bottom);
    }
    ctx.arcTo(x, bottom, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // L'humeur d'une bulle, d'après ce qu'elle dit : un cri (tout en majuscules), un murmure (« … »), un mot doux.
  const moods = new Map();
  function moodOf(text) {
    const said = String(text || "");
    let mood = moods.get(said);
    if (mood !== undefined) return mood;
    const letters = said.replace(/[^\p{L}]/gu, "");
    const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
    mood = letters.length >= 4 && upper / letters.length >= 0.8 ? "cri"
      : /^[\s.…]+$/.test(said) || /(\.\.\.|…)\s*$/.test(said) ? "murmure"
      : /[❤♥💕💖💗💘💜🖤🤍🥰😘]|<3|(je|on) (t'|t’|vous )aime(?! (pas|plus))|bisous?\b|mon c(œ|oe)ur\b|câlin|t'es (trop )?(mignon|chou|adorable)/iu.test(said) ? "doux" : "";
    if (moods.size > 200) moods.clear();
    moods.set(said, mood);
    return mood;
  }
  // La bulle d'un cri : des pointes tout autour, qui changent douze fois par seconde (calm : elles ne bougent pas).
  function shoutPath(ctx, x, y, w, h, tail, tick) {
    const jag = (i) => { const v = Math.sin((i + tick * 7) * 78.233) * 43758.5453; return v - Math.floor(v); };
    const points = [];
    const side = (x0, y0, x1, y1, nx, ny) => {
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 13));
      for (let i = 0; i < n; i += 1) {
        points.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
        const k = (i + 0.5) / n, out = 4 + jag(points.length) * 4;
        points.push([x0 + (x1 - x0) * k + nx * out, y0 + (y1 - y0) * k + ny * out]);
      }
    };
    side(x, y, x + w, y, 0, -1);
    side(x + w, y, x + w, y + h, 1, 0);
    const from = points.length;
    side(x + w, y + h, x, y + h, 0, 1);
    if (tail) {
      let best = from + 1;
      for (let i = from + 1; i < points.length; i += 2) if (Math.abs(points[i][0] - tail.x) < Math.abs(points[best][0] - tail.x)) best = i;
      points[best] = [tail.tipX, tail.tipY];
    }
    side(x, y + h, x, y, -1, 0);
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  }
  const BUBBLE = {
    "": { font: `500 13.5px ${FONT}`, line: 17, fill: "rgba(240, 222, 238, .95)", edge: "#5b4a60", ink: "#2a2230" },
    cri: { font: `800 15.5px ${FONT}`, line: 19, fill: "rgba(255, 232, 150, .97)", edge: "#5a2418", ink: "#4a1410" },
    murmure: { font: `italic 500 12px ${FONT}`, line: 15, fill: "rgba(224, 224, 238, .8)", edge: "#77728c", ink: "#4a4660" },
    doux: { font: `500 13.5px ${FONT}`, line: 17, fill: "rgba(255, 214, 230, .97)", edge: "#a84a74", ink: "#4a1830" },
  };

  // Pseudo au-dessus de la tête (juste le texte, cerné d'encre) ; la bulle au-dessus du pseudo,
  // décalée sur le côté, sa pointe vers la tête. Les plus anciennes s'empilent au-dessus et pâlissent.
  const calmBubbles = matchMedia("(prefers-reduced-motion: reduce)");
  let namesHidden = false;
  let labelScale = 1;          // réglage « Gros textes » : pseudos, bulles et Z agrandis autour de la tête
  // La couleur du pseudo (look.pc, choisie dans Ton apparence › Pseudo). 0 : la classique (le mien doré, les autres blancs).
  // 16 au plus (bot/online/src/world.js, LOOK.pc).
  const NAME_COLORS = [
    { label: "Classique", short: "Classique" },
    { label: "Blanc", color: "#ffffff" },
    { label: "Or", color: "#ffd23e" },
    { label: "Pêche", color: "#ffb38a" },
    { label: "Orange", color: "#ff9a3c" },
    { label: "Rouge", color: "#ff6b6b" },
    { label: "Rose", color: "#ff7ac8" },
    { label: "Rose bonbon", color: "#ffb3e0" },
    { label: "Lilas", color: "#d4b5ff" },
    { label: "Violet", color: "#b07cff" },
    { label: "Bleu", color: "#6fa8ff" },
    { label: "Bleu ciel", color: "#7fdcff" },
    { label: "Turquoise", color: "#4fe3d1" },
    { label: "Vert menthe", color: "#8dffb8" },
    { label: "Vert", color: "#7bdc5a" },
    { label: "Citron", color: "#e8ff6a" },
    { label: "Orchidée", color: "#dd6faf" },
    { label: "Barbe à papa", color: "#ea78b3" },
  ];
  // AFK : le statut posé par app.js (ou tapé à la main), une fois le perso endormi.
  const isAfk = (person) => person.status === "AFK" && (person.anim?.asleep || 0) > 0.5;
  const nameColor = (person) => NAME_COLORS[person.look?.pc]?.color || (person.isMe ? "#ffe08a" : "#f4eef8");
  const WOOL_LIFT = [0, 22, 31, 10, 0, 4];   // Aucun, Pompon, Lutin, Chapka, Bandeau, Cache-oreilles
  // Le nom d'un compagnon : comme un pseudo, un peu plus petit ; head : le haut de sa tête.
  function petName(ctx, name, x, head, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, head); ctx.scale(labelScale, labelScale);
    ctx.font = `600 11.5px ${FONT}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = 3.3; ctx.strokeStyle = "rgba(30, 20, 40, .85)"; ctx.fillStyle = "#ffe9c2";
    ctx.strokeText(name, 0, -8); ctx.fillText(name, 0, -8);
    ctx.restore();
  }

  function drawLabel(ctx, person, x, y, now, selected) {
    if (offView(ctx, x, y, 320)) return;   // large : les bulles débordent du perso
    let appear = 1;
    if (person.appear) appear = clamp((now - person.appear) / 300, 0, 1);
    if (person.vanish) appear = 1 - clamp((now - person.vanish) / 300, 0, 1);
    if (appear <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = appear;
    // Un bonnet d'hiver (habits.js, à Noël) dépasse du crâne : le pseudo monte d'autant.
    const wool = person.look?.wh && window.WorldHabits?.forLook?.(person.look) ? WOOL_LIFT[person.look.wh] || 0 : 0;
    const head = y - topOf(person) - wool;
    if (labelScale !== 1) {
      ctx.translate(x, head);
      ctx.scale(labelScale, labelScale);
      ctx.translate(-x, -head);
    }

    const name = person.name.length > 28 ? `${person.name.slice(0, 27)}…` : person.name;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5;
    // Réglage « Masquer les pseudos » : on garde le sien et celui qu'on a sélectionné.
    // Un statut (« fait la cuisine », /statut) : en petit, entre parenthèses, sous le pseudo qui remonte d'une ligne.
    const status = typeof person.status === "string" && person.status ? `(${person.status.length > 32 ? `${person.status.slice(0, 31)}…` : person.status})` : "";
    const nameY = status ? head - 23 : head - 9;
    if (!namesHidden || person.isMe || selected) {
      ctx.strokeStyle = "rgba(30, 20, 40, .85)";
      ctx.strokeText(name, x, nameY);
      ctx.fillStyle = nameColor(person);
      ctx.fillText(name, x, nameY);
    }
    const nameWidth = ctx.measureText(name).width;
    if (status && (!namesHidden || person.isMe || selected)) {
      ctx.font = `italic 500 11.5px ${FONT}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(30, 20, 40, .8)";
      ctx.strokeText(status, x, head - 9);
      ctx.fillStyle = "#e4d9f5";
      ctx.fillText(status, x, head - 9);
      ctx.font = `600 13px ${FONT}`;
      ctx.lineWidth = 3.5;
    }
    // « Ne pas déranger » (look.dd, l'appli) : une petite lune violette à gauche du pseudo, comme sur un téléphone.
    if (person.look?.dd && (!namesHidden || person.isMe || selected)) {
      const mx = x - nameWidth / 2 - 12;
      const my = nameY;
      ctx.beginPath();
      ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = "#7c4dff";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(30, 20, 40, .9)";
      ctx.stroke();
      // Le croissant : un disque blanc, mordu par un disque de la couleur du fond.
      ctx.beginPath();
      ctx.arc(mx - 0.6, my, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx + 1.9, my - 1.6, 3.7, 0, Math.PI * 2);
      ctx.fillStyle = "#7c4dff";
      ctx.fill();
      ctx.lineWidth = 3.5;
    }
    // Joueur sur téléphone : un petit téléphone à droite du pseudo (comme le 📱 du tchat), de la couleur du pseudo.
    if (person.mob && (!namesHidden || person.isMe || selected)) {
      const px = x + nameWidth / 2 + 5;
      const py = nameY - 8;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(px, py, 11, 16, 2.5) : ctx.rect(px, py, 11, 16);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(30, 20, 40, .9)";
      ctx.stroke();
      ctx.fillStyle = nameColor(person);
      ctx.fill();
      ctx.fillStyle = "rgba(30, 20, 40, .9)";
      ctx.fillRect(px + 2, py + 2, 7, 10);
      ctx.fillRect(px + 4, py + 13, 3, 1.5);
      ctx.lineWidth = 3.5;
    }
    if (selected) {
      ctx.fillStyle = "#ffd32e";
      ctx.fillRect(x - nameWidth / 2, nameY + 8, nameWidth, 2);
    }

    // Dodo : des Z qui montent en grossissant et s'effacent.
    const asleep = person.anim?.asleep || 0;
    // AFK : de plus gros Z, plus lents, et une petite lune qui flotte au-dessus de la tête.
    const afkZ = isAfk(person);
    if (asleep > 0) {
      ctx.font = `800 ${afkZ ? 21 : 17}px ${FONT}`;
      ctx.lineWidth = 3.5;
      const count = afkZ ? 4 : 3;
      for (let i = 0; i < count; i += 1) {
        const p = (now / (afkZ ? 3200 : 2400) + i / count) % 1;
        const size = 0.7 + p * (afkZ ? 0.9 : 0.7);
        ctx.save();
        ctx.globalAlpha = appear * asleep * Math.min(1, p * 4) * (1 - p);
        ctx.translate(x + Math.max(18, nameWidth / 2 + 10) + p * 22 + Math.sin(p * 6 + i) * 4, nameY - 6 - p * 36);
        ctx.scale(size, size);
        ctx.rotate(-0.2);
        ctx.strokeStyle = INK;
        ctx.strokeText("Z", 0, 0);
        ctx.fillStyle = afkZ ? "#cfe0ff" : "#f2f6ff";
        ctx.fillText("Z", 0, 0);
        ctx.restore();
      }
      if (afkZ) {
        const mx = x - 8, my = nameY - 24 - Math.sin(now / 900) * 3;
        ctx.save();
        ctx.globalAlpha = appear * asleep;
        ctx.translate(mx, my);
        ctx.rotate(-0.35 + Math.sin(now / 1300) * 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, 8, Math.PI * 0.35, Math.PI * 1.65);
        ctx.arc(4, 0, 6.2, Math.PI * 1.62, Math.PI * 0.38, true);
        ctx.closePath();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = "#ffe08a";
        ctx.fill();
        ctx.restore();
      }
    }

    // Soundboard : un haut-parleur qui vibre à côté du pseudo, le nom du son qui s'envole.
    if (person.sound && now < person.sound.until) {
      ctx.font = `600 13px ${FONT}`;
      drawSoundFx(ctx, person.sound, x, head, nameWidth, now);
    }

    // Bulles : rose pâle, fin contour, texte foncé. Elles partent vers la droite (ou la gauche près du bord).
    const bubbles = person.bubbles;
    if (bubbles.length) {
      ctx.font = `500 13.5px ${FONT}`;
      const sizes = bubbles.map((bubble) => {
        const mood = BUBBLE[moodOf(bubble.text)];
        ctx.font = mood.font;
        const lines = wrap(ctx, bubble.text, 200);
        return { lines, mood, w: Math.min(228, Math.max(...lines.map((line) => ctx.measureText(line).width)) + 20), h: lines.length * mood.line + 10 };
      });
      const widest = Math.max(...sizes.map((size) => size.w));
      // Les bords de l'écran, ramenés sous l'agrandissement « Gros textes » (fait autour de x, head).
      const lo = x - (x - 4) / labelScale;
      const hi = x + (1276 - x) / labelScale;
      const ceil = head - (head - 4) / labelScale;
      const right = x - 22 + widest <= hi;
      const tipY = head - 22 - (status ? 14 : 0);
      let bottom = tipY - 9;
      for (let i = bubbles.length - 1; i >= 0; i -= 1) {
        const bubble = bubbles[i];
        const { lines, mood, w, h } = sizes[i];
        const newest = i === bubbles.length - 1;
        const pop = easeOutBack(clamp((now - bubble.at) / 220, 0, 1));
        const alpha = clamp((bubble.until - now) / 450, 0, 1) * (newest ? 1 : 0.6);
        const bx = clamp(right ? x - 22 : x + 22 - w, lo, hi - w);
        const by = bottom - h;
        // En haut de l'écran, les anciennes bulles qui n'y tiennent plus s'effacent (la dernière reste).
        if (!newest && by < ceil) break;
        const tail = newest ? { x: clamp(right ? x - 2 : x + 2, bx + 12, bx + w - 12), tipX: x + (right ? -6 : 6), tipY } : null;
        const pivotX = tail ? tail.x : bx + w / 2;
        ctx.save();
        ctx.globalAlpha = appear * alpha;
        ctx.translate(pivotX, bottom);
        ctx.scale(pop, pop);
        ctx.translate(-pivotX, -bottom);
        const shout = mood === BUBBLE.cri;
        // Un cri tremble, surtout au début.
        const age = now - bubble.at;
        if (shout && !calmBubbles.matches) ctx.translate(Math.sin(now / 17) * (0.5 + 2 * clamp(1 - age / 900, 0, 1)), Math.cos(now / 13) * (0.4 + 1.4 * clamp(1 - age / 900, 0, 1)));
        if (shout) shoutPath(ctx, bx, by, w, h, tail, calmBubbles.matches ? 0 : Math.floor(now / 85) % 40);
        else bubblePath(ctx, bx, by, w, h, 9, tail);
        ctx.fillStyle = mood.fill;
        ctx.fill();
        ctx.lineWidth = shout ? 2 : 1.6;
        ctx.lineJoin = "round";
        ctx.strokeStyle = mood.edge;
        if (mood === BUBBLE.murmure) ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = mood.font;
        ctx.fillStyle = mood.ink;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        lines.forEach((line, index) => ctx.fillText(line, bx + 10, by + 5 + mood.line / 2 + index * mood.line));
        // Un mot doux : trois petits cœurs s'en échappent, deux fois.
        if (mood === BUBBLE.doux && newest && age < 3400 && !calmBubbles.matches) for (let k = 0; k < 4; k += 1) {
          const u = (age - k * 260) / 1500 % 1;
          if (u <= 0) continue;
          ctx.globalAlpha = appear * alpha * Math.min(1, u * 6, (1 - u) * 2.5);
          heart(ctx, bx + w * (0.2 + k * 0.2) + Math.sin(u * 6 + k) * 5, by - 3 - u * 30, 7 + (k % 2) * 3);
          ctx.fillStyle = k % 2 ? "#ff8fb8" : "#ff4f8b";
          ctx.fill();
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = "#5a1838";
          ctx.stroke();
        }
        ctx.restore();
        bottom = by - (shout ? 12 : 5);
      }
    }
    ctx.restore();
  }

  // Trinquer : un éclat entre les deux verres et « Tchin ! » qui saute (age de 0 à 1).
  // ---------- Effets de la cabine du DJ : confettis, fumée, lasers ----------
  // t : secondes depuis le lancement, d : durée (puis 2 s de fondu). seed : le même tirage chez
  // tout le monde. floor : hauteur du sol, où les confettis se posent et où la fumée traîne.
  const FX_COLORS = ["#ff5fb4", "#ffd23e", "#62d9ff", "#8dff7a", "#b48cff", "#ffffff"];
  const LASERS = [[320, "#ff2bd6"], [540, "#3dff8a"], [740, "#2bd9ff"], [960, "#ff2bd6"]];
  function seeded(seed) {
    let s = (seed >>> 0) || 1;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function drawEffect(ctx, fx, t, d, seed, floor = 640, w = 1280) {
    if (t < 0 || t > d + 2) return;
    const fade = Math.max(0, Math.min(1, t / 0.5, (d + 2 - t) / 2));
    const random = seeded(seed);
    ctx.save();
    if (fx === "confettis") {
      for (let i = 0; i < 220; i += 1) {
        const x0 = random() * w;
        const delay = random() * Math.min(d - 2, 6);
        const speed = 110 + random() * 150;
        const drift = 14 + random() * 36;
        const spin = 3 + random() * 7;
        const size = 8 + random() * 7;
        const age = t - delay;
        if (age < 0) continue;
        // Arrivés au sol, ils s'y posent à plat jusqu'à la fin.
        const fall = -20 + age * speed;
        const landed = fall >= floor - 3;
        const x = x0 + Math.sin((landed ? (floor + 17) / speed : age) * 2 + i) * drift;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(x, landed ? floor - 2 : fall);
        if (!landed) {
          ctx.rotate(age * spin);
          ctx.scale(1, Math.cos(age * spin * 1.3));
        }
        ctx.fillStyle = FX_COLORS[i % FX_COLORS.length];
        ctx.fillRect(-size / 2, landed ? -1.5 : -size * 0.28, size, landed ? 3 : size * 0.56);
        ctx.restore();
      }
    } else if (fx === "fumee") {
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 14; i += 1) {
        const r = 110 + random() * 120;
        const x = (random() * 1.2 - 0.1) * w + Math.sin(t * 0.25 + i) * 70;
        const y = floor - 6 - random() * 50 - Math.min(t, 6) * 3 + Math.sin(t * 0.6 + i * 2) * 8;
        const tint = ["200, 150, 255", "160, 220, 255", "255, 190, 230"][i % 3];
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, `rgba(${tint}, ${0.55 * fade})`);
        glow.addColorStop(1, `rgba(${tint}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    } else if (fx === "laser") {
      ctx.beginPath();
      ctx.rect(0, 0, w, floor);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      LASERS.forEach(([ox, color], i) => {
        for (let k = 0; k < 3; k += 1) {
          // Vers le bas, en éventail qui balaie la salle.
          const a = Math.PI / 2 + Math.sin(t * (1.1 + i * 0.23) + k * 0.55 + i) * 0.95;
          const x2 = ox + Math.cos(a) * 1100;
          const y2 = 62 + Math.sin(a) * 1100;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(ox, 62);
          ctx.lineTo(x2, y2);
          ctx.globalAlpha = fade * 0.16;
          ctx.lineWidth = 11;
          ctx.stroke();
          ctx.globalAlpha = fade * 0.75;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(ox, 62, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  }

  function drawClink(ctx, x, y, age, text = "Tchin !") {
    const fade = clamp((1 - age) * 2.5, 0, 1);
    // Sans texte (un verre qui se joint à la tournée) : l'éclat seul, plus petit.
    if (text === "") {
      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fff3b0";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(angle) * (4 + age * 7), y + Math.sin(angle) * (4 + age * 7));
        ctx.lineTo(x + Math.cos(angle) * (8 + age * 12), y + Math.sin(angle) * (8 + age * 12));
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#fff3b0";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const r1 = 6 + age * 10;
      const r2 = 11 + age * 18;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * r1, y + Math.sin(angle) * r1);
      ctx.lineTo(x + Math.cos(angle) * r2, y + Math.sin(angle) * r2);
      ctx.stroke();
    }
    const pop = easeOutBack(clamp(age * 4, 0, 1));
    ctx.translate(x, y - 22 - age * 14);
    ctx.scale(pop, pop);
    ctx.font = `900 15px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = "#ffe27a";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawSoundFx(ctx, sound, x, head, nameWidth, now) {
    const age = (now - sound.at) / (sound.until - sound.at);
    const fade = clamp((1 - age) * 4, 0, 1);
    ctx.save();
    // Haut-parleur rose à gauche du pseudo, deux ondes qui pulsent.
    const sx = x - nameWidth / 2 - 13;
    const sy = head - 9;
    ctx.globalAlpha *= fade;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy - 3);
    ctx.lineTo(sx - 3, sy - 3);
    ctx.lineTo(sx + 1, sy - 6.5);
    ctx.lineTo(sx + 1, sy + 6.5);
    ctx.lineTo(sx - 3, sy + 3);
    ctx.lineTo(sx - 6, sy + 3);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#ff5fb4";
    ctx.fill();
    for (let i = 0; i < 2; i += 1) {
      const pulse = 0.5 + 0.5 * Math.sin(now / 90 - i * 1.4);
      ctx.beginPath();
      ctx.arc(sx + 1, sy, 5 + i * 4, -0.8, 0.8);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = `rgba(255, 95, 180, ${0.45 + pulse * 0.55})`;
      ctx.stroke();
    }
    // Le nom du son jaillit au-dessus de la tête et monte en s'effaçant.
    const pop = easeOutBack(clamp(age * 6, 0, 1));
    ctx.translate(x, head - 30 - age * 30);
    ctx.scale(pop, pop);
    ctx.rotate(Math.sin(sound.at) * 0.12);
    ctx.font = `900 21px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.strokeText(sound.label, 0, 0);
    ctx.fillStyle = "#ffd23e";
    ctx.fillText(sound.label, 0, 0);
    ctx.restore();
  }

  // Icône de smiley pour la barre (visage seul, couleur or).
  function drawEmoteIcon(ctx, index, cx, cy, r) {
    ctx.save();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const gradient = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gradient.addColorStop(0, "#ffe57a");
    gradient.addColorStop(1, "#f5a623");
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.translate(cx, cy + r * 0.1);
    const scale = r / 22;
    ctx.scale(scale, scale);
    drawFace(ctx, 0, 0, BODY_W, BODY_H, { c: 2, e: 0, h: 0 }, index, 0, false, 0.3);
    ctx.restore();
  }

  window.WorldArt = { kept, moodOf, danceBase, danceArms, dancePose: (dn, now) => (dn >= 4 ? poseAt(dn, now) : null), danceLegs, danceHead, saluteK, gestureProgress, DANCE_COUNT, drinkIds: () => Object.keys(DRINKS), defineFx, drawHeld, gripOf, isFood, measuring: () => measuring, sipPhase, SIP_REACH, localDrinks, topOf, COLORS, NAME_COLORS, nameColor, HATS, HAT_COLORS, hatPaint, EMOTES, pumpkin, halloweenHat, noelHat, drawCharacter, offView, drawLabel, hideNames: (on) => { namesHidden = !!on; }, petName, noNames: () => namesHidden, bigText: (on) => { labelScale = on ? 1.3 : 1; }, drawEmoteIcon, drawDanceIcon, drawDrink, boxOf: measuredBox, defineDrinks, drawClink, drawEffect, kafCoin, heart, NEED_FILTER, roundRect, shade, FONT, INK, skinOf, ridesUfo, isSlice };
})();
