/* Kafmonde — la tête : les cheveux, les sourcils et les détails de la bouche (apparence → Cheveux, Sourcils, Bouche).
   Rien n'est posé à une place fixe. Chaque perso (persos.js) et l'œuf (art.js) donnent leur tête à eux :
     P.H      : l'ovale de la tête { x, y, rx, ry } ;
     P.skull  : le vrai contour du crâne (le haut du haricot, la goutte du Gloop, la boîte du Bidule...), dans leur repère ;
     P.browY  : la ligne des sourcils (la frange s'arrête juste au-dessus, ou les couvre) ;
     P.front  : vu de face (l'œuf) ; sinon de trois quarts, le visage vers la droite ;
     P.fx     : vu de face, de combien le visage est décalé (l'œuf tourne la tête) ;
     P.vol    : le volume des cheveux (les chats les gardent sous les oreilles).
   Les coiffures sont dessinées dans le repère de la tête : son centre en (0, 0), une demi-largeur de 20, le visage
   vers x > 0. Deux couches : « back » derrière la tête (l'afro, la queue de cheval, le carré...), « front » par-dessus
   (la calotte, la frange, la mèche, le chignon...), avant le chapeau. Un chapeau qui couvre le crâne cache ce qui
   dépasse au-dessus (crête, chignon, pics...).
   Dans l'apparence (look, gardée par le serveur online : LOOK de world.js) :
     hr : la coiffure (0 : aucune) ; hc : la couleur des cheveux (et des sourcils) ;
     sb : les sourcils (0 : ceux du perso) ; bo : le détail de la bouche (0 : rien). */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = "#1f1226";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const shade = (c, k) => {
    const [r, g, b] = hex(c);
    const f = (x) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k));
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  };
  const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };

  // ---------------------------------------------------------------- les choix
  const HAIRS = [
    { label: "Pas de cheveux", short: "Aucun" },
    { label: "Mèche rebelle", short: "Mèche" },
    { label: "Frange et carré", short: "Frange" },
    { label: "Crête", short: "Crête" },
    { label: "Couettes", short: "Couettes" },
    { label: "Afro", short: "Afro" },
    { label: "Chignon", short: "Chignon" },
    { label: "Queue de cheval", short: "Queue" },
    { label: "Bouclettes", short: "Bouclettes" },
    { label: "Pics", short: "Pics" },
  ];
  // Ce qui dépasse au-dessus du crâne (unités de chapeau : la tête fait 40 de large), pour placer le pseudo.
  const HAIR_UP = [0, 10, 2, 11, 7, 12, 12, 3, 5, 12];
  // Ce qui reste visible sous un chapeau qui couvre le crâne.
  const UNDER_HAT = new Set([2, 4, 5, 7, 8]);
  const HAIR_COLORS = [
    { label: "Noir", color: "#2a2230" }, { label: "Brun", color: "#5a3624" }, { label: "Châtain", color: "#8a5a34" },
    { label: "Roux", color: "#c8562a" }, { label: "Blond", color: "#e8c15a" }, { label: "Platine", color: "#efe3bf" },
    { label: "Blanc", color: "#f2f0ee" }, { label: "Gris", color: "#9a98a4" }, { label: "Rose", color: "#ff8fc0" },
    { label: "Bleu", color: "#4f86e0" }, { label: "Vert", color: "#46b27a" }, { label: "Violet", color: "#8a5ad8" },
    { label: "Rouge", color: "#d8303a" }, { label: "Turquoise", color: "#36c2bd" }, { label: "Orchidée", color: "#dd6faf" }, { label: "Barbe à papa", color: "#ea78b3" },
  ];
  // La couleur des sourcils : comme les cheveux (par défaut), ou une du même nuancier.
  const BROW_COLORS = [{ label: "Comme les cheveux", short: "Auto" }, ...HAIR_COLORS];
  const BROWS = [
    { label: "Ceux du perso", short: "Aucun" },
    { label: "Fins", short: "Fins" },
    { label: "Épais", short: "Épais" },
    { label: "Arqués", short: "Arqués" },
    { label: "Broussailleux", short: "Brousse" },
    { label: "Mono-sourcil", short: "Mono" },
    { label: "Froncés", short: "Froncés" },
    { label: "Inquiets", short: "Inquiets" },
    { label: "Points", short: "Points" },
  ];
  const MOUTHS = [
    { label: "Rien de spécial", short: "Aucun" },
    { label: "Dents du bonheur", short: "Bonheur" },
    { label: "Petits crocs", short: "Crocs" },
    { label: "Langue tirée", short: "Langue" },
    { label: "Appareil dentaire", short: "Appareil" },
    { label: "Dent en or", short: "Dent en or" },
    { label: "Grain de beauté", short: "Grain" },
  ];

  const hairColor = (look) => (HAIR_COLORS[look?.hc | 0] || HAIR_COLORS[0]).color;
  const hairUp = (look) => HAIR_UP[look?.hr | 0] || 0;

  // ---------------------------------------------------------------- outils
  // Le contour des cheveux : la teinte du perso (persos.js les cerne dans leur couleur), sinon l'encre de l'œuf.
  let EDGE = INK;
  const ink = (ctx, w) => { ctx.lineWidth = w; ctx.strokeStyle = EDGE; ctx.stroke(); };
  // Une forme de cheveux : remplie, cernée, avec son reflet.
  // Une mèche a du volume : l'ombre court le long de ses bords à l'intérieur, un fil de lumière sur le haut, et
  // quelques brins (strands : [[x0, y0, cx, cy, x1, y1]...]) dans le sens de la pousse.
  function lock(ctx, path, color, lw, shine = true, strands = null) {
    path();
    const g = ctx.createLinearGradient(-20, -30, 20, 10);
    g.addColorStop(0, shade(color, 0.2)); g.addColorStop(0.55, color); g.addColorStop(1, shade(color, -0.32));
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); path(); ctx.clip();
    path(); ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 2.6; ctx.stroke();
    if (strands) {
      ctx.lineWidth = 0.7;
      strands.forEach(([x0, y0, cx, cy, x1, y1], i) => {
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.strokeStyle = i % 2 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.2)"; ctx.stroke();
      });
    }
    if (shine) { ctx.translate(-0.7, -0.7); path(); ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
    path(); ink(ctx, lw);
  }
  // Un petit nombre « au hasard » mais toujours le même pour une même mèche (pas de scintillement d'une image à l'autre).
  const jit = (i, k = 1) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1 + 1) % 1;
  // Le point de l'ovale de la tête à l'angle a (0 : vers le visage, -π/2 : le sommet, π : l'arrière), un peu dehors (out).
  const rim = (R, a, out = 0) => [Math.cos(a) * (20 + out), Math.sin(a) * (R + out)];

  // ---------------------------------------------------------------- les cheveux
  function hair(ctx, s, P, layer) {
    const style = s.look?.hr | 0;
    if (!style || !HAIRS[style]) return;
    const hat = s.look?.h | 0;
    const covered = P.covers ? P.covers(hat) : false;
    if (covered && !UNDER_HAT.has(style)) return;
    const color = hairColor(s.look);
    const dark = shade(color, -0.35);
    const H = P.H;
    const k = H.rx / 20;
    const R = 20 * H.ry / H.rx;
    const front = Boolean(P.front);
    const fx = front ? (P.fx || 0) / k : 0;
    const vol = P.vol ?? 1;
    const t = s.t || 0;
    const run = s.pose === "walk" ? clamp(s.speed || 0, 0, 1) : 0;
    const air = s.jump?.stage === "air" ? clamp(s.jump.v, -1, 1) : 0;
    // Le haut du front : un peu au-dessus des sourcils (dans le repère de la tête).
    const brow = ((P.browY ?? H.y - H.ry * 0.3) - H.y) / k;
    const lw = 1.25 / k;
    EDGE = P.ink || shade(color, -0.62);
    const outer = ctx.getTransform();
    ctx.save();
    ctx.translate(H.x, H.y);
    ctx.scale(k, k);
    const inner = ctx.getTransform();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    // Le crâne gonflé de quelques unités : les cheveux ont de l'épaisseur.
    // Il gonfle depuis le bas de la tête : le volume monte sur le dessus du crâne au lieu de déborder vers le menton.
    // P.bulk : plus de volume pour une tête au front très court (le haricot, les yeux tout en haut).
    const bulk = P.bulk ?? 1;
    const puffed = (p) => {
      const q = p * bulk, ay = H.y + H.ry * 0.45;
      ctx.setTransform(outer); ctx.translate(H.x, ay); ctx.scale(1 + q * 0.8, 1 + q); ctx.translate(-H.x, -ay); P.skull(ctx); ctx.setTransform(inner);
    };
    const skull = () => { ctx.setTransform(outer); P.skull(ctx); ctx.setTransform(inner); };

    // La ligne d'implantation, de l'arrière (ou du côté gauche, de face) jusqu'au front puis la tempe. Ce n'est pas un
    // trait net : elle finit en pointes de mèches (un point [x, y, 1] est une pointe). La frange en a plusieurs, de
    // longueurs un peu différentes ; les pattes et la nuque finissent aussi en pointe.
    // drop : jusqu'où les cheveux descendent derrière ; gap : au-dessus des sourcils (négatif : la frange les couvre) ;
    // teeth : combien de mèches à la frange (0 : une coupe courte, des petites pointes à peine marquées).
    // nape : de profil, un carré qui descend jusque-là sur le côté de la tête (le bas en pointes, le bord avant qui passe
    // derrière l'œil et devant l'oreille).
    const hairline = (drop, gap, teeth = 0, nape = null) => {
      const fy = brow - gap;
      const n = teeth || 5, deep = teeth ? 3.4 : 1.5;
      const pts = [];
      const fringe = (x0, x1, y0, y1) => {
        for (let i = 0; i < n; i += 1) {
          const u = (i + 0.5) / n, x = mix(x0, x1, u) + (jit(i, 3) - 0.5) * 2;
          // Les racines un peu plus haut que les pointes ; les pointes du milieu un peu plus longues.
          pts.push([mix(x0, x1, i / n), mix(y0, y1, i / n) - deep * 0.25]);
          pts.push([x, mix(y0, y1, u) + deep * (0.65 + 0.35 * jit(i, 7)) * (1 - Math.abs(u - 0.5) * 0.6), 1]);
        }
        pts.push([x1, y1 - deep * 0.25]);
      };
      // Vu de dos (l'œuf qui grimpe) : les cheveux couvrent tout l'arrière du crâne, la nuque en pointes.
      if (P.backView) {
        pts.push([-26, -R * 0.05], [-21, R * 0.02]);
        for (let i = 0; i < 6; i += 1) {
          const u = (i + 0.5) / 6;
          pts.push([mix(-19, 19, i / 6), R * 0.06], [mix(-19, 19, u), R * (0.16 + 0.06 * jit(i, 5)), 1]);
        }
        pts.push([19, R * 0.06], [21, R * 0.02], [26, -R * 0.05]);
        return pts;
      }
      if (front) {
        // La patte devant l'oreille, en pointe, puis la tempe, la frange, l'autre tempe et l'autre patte.
        pts.push([-23.5, drop - 2], [-22, drop + 1.8, 1], [-20, mix(drop, fy, 0.45)], [fx - 15, fy - 1]);
        fringe(fx - 14, fx + 14, fy, fy);
        pts.push([fx + 15, fy - 1], [20, mix(drop, fy, 0.45)], [22, drop + 1.8, 1], [23.5, drop - 2]);
      } else {
        // La nuque en deux pointes, elle remonte vite derrière l'oreille, la patte en pointe devant l'oreille, puis
        // elle file à plat sur le dessus jusqu'au front : une vraie calotte, pas un croissant.
        if (nape !== null) {
          const sw = sway * 5;
          pts.push([-27, nape - 4]);
          for (let i = 0; i < 5; i += 1) {
            const x0 = mix(-24, -6, i / 5), x1 = mix(-24, -6, (i + 0.5) / 5);
            pts.push([x0 + sw, nape - 0.6], [x1 + sw + (jit(i, 21) - 0.5), nape + 1.4 + jit(i, 23) * 1.2, 1]);
          }
          pts.push([-5 + sw, nape - 1], [-3.8 + sw * 0.5, nape * 0.35], [-4.5, -R * 0.15], [-3.6, fy - 1]);
        } else {
          pts.push([-25.5, drop - 3], [-24.5, drop + 1.6, 1], [-23, drop - 0.6], [-21.8, drop + 1, 1], [-20.5, mix(drop, fy, 0.5)]);
          pts.push([-14, fy - 1.4], [-6.5, fy - 0.6], [-5.4, fy + 3.4, 1], [-3.6, fy - 1]);
        }
        fringe(-1.5, 16.5, fy, fy + 1.2);
        pts.push([19.5, fy + 2], [23, fy + 5]);
      }
      return pts;
    };
    // Le bord des cheveux : droit d'une racine à l'autre, en courbe creuse vers chaque pointe (une mèche s'effile).
    const lineThrough = (pts, close) => {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) {
        const [x, y, tip] = pts[i], [px, py, wasTip] = pts[i - 1];
        if (tip) ctx.quadraticCurveTo(mix(px, x, 0.85), mix(py, y, 0.2), x, y);
        else if (wasTip) ctx.quadraticCurveTo(mix(px, x, 0.15), mix(py, y, 0.8), x, y);
        else ctx.lineTo(x, y);
      }
      if (close) {
        ctx.lineTo(40, pts[pts.length - 1][1]); ctx.lineTo(40, -80); ctx.lineTo(-40, -80); ctx.lineTo(-40, pts[0][1]); ctx.closePath();
      }
    };
    // La calotte : le crâne gonflé, au-dessus de la ligne d'implantation. Les brins partent de l'épi (le haut de
    // l'arrière du crâne, ou le sommet de face) et filent vers le bord ; le reflet est un anneau de traits brisés, pas
    // un arc lisse ; à la racine, les cheveux sont plus sombres, et ils font une ombre sur le front.
    // o.sleek : des cheveux tirés (couettes, chignon, queue), lisses, sans mèche qui dépasse ; o.whorl : d'où partent
    // les brins (le chignon, l'attache de la queue : ils y convergent).
    const cap = (pts, puff = 0.07, comb = 0, o = {}) => {
      const whorl = o.whorl || (P.backView ? [0, -R * 0.75] : front ? [fx * 0.4 - 2, -R - 3] : [-9, -R * 0.92]);
      // L'ombre des cheveux sur la peau, juste sous le bord.
      ctx.save(); ctx.beginPath(); skull(); ctx.clip();
      ctx.translate(0.4, 1.3); ctx.beginPath(); lineThrough(pts, false);
      ctx.strokeStyle = "rgba(20,8,30,.16)"; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); lineThrough(pts, true); ctx.clip();
      ctx.beginPath(); puffed(puff);
      const g = ctx.createLinearGradient(whorl[0] - 6, -R - 6, whorl[0] + 10, brow + 6);
      g.addColorStop(0, shade(color, 0.18)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -0.3));
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.beginPath(); puffed(puff); ctx.clip();
      // Les racines, plus sombres, le long du bord.
      ctx.beginPath(); lineThrough(pts, false); ctx.strokeStyle = rgba(dark, 0.55); ctx.lineWidth = 3.2; ctx.stroke();
      // Les brins : de l'épi vers chaque point du bord (et entre deux), en courbe, foncés et clairs en alternance.
      ctx.lineWidth = 0.65;
      const ends = [];
      for (let i = 0; i < pts.length - 1; i += 1) { ends.push(pts[i]); ends.push([mix(pts[i][0], pts[i + 1][0], 0.5), mix(pts[i][1], pts[i + 1][1], 0.5)]); }
      const step = Math.max(1, Math.round(ends.length / ((comb || 6) * 2.4)));
      // Chaque brin part d'un peu plus loin que l'épi (pas tous du même point : ça faisait un éventail) et s'arrête
      // un peu avant le bord, ou le touche.
      ends.forEach(([x, y], i) => {
        if (i % step) return;
        const bend = (x - whorl[0]) * 0.2 + (jit(i, 2) - 0.5) * 4;
        const s0 = 0.12 + jit(i, 4) * 0.3, s1 = 0.92 + jit(i, 6) * 0.08;
        ctx.beginPath(); ctx.moveTo(mix(whorl[0], x, s0) - bend * s0, mix(whorl[1], y, s0));
        ctx.quadraticCurveTo(mix(whorl[0], x, 0.55) - bend, mix(whorl[1], y, 0.55) - Math.abs(bend) * 0.3, mix(whorl[0], x, s1), mix(whorl[1], y, s1));
        ctx.strokeStyle = (i / step) % 3 === 1 ? "rgba(255,255,255,.17)" : "rgba(0,0,0,.17)"; ctx.stroke();
      });
      // Le reflet : un anneau de petits traits effilés, coupé là où la lumière ne tombe pas.
      const ringY = mix(whorl[1], brow, 0.42), ringX = mix(whorl[0], front ? fx : 4, 0.3);
      for (let i = 0; i < 7; i += 1) {
        const a0 = Math.PI * (1.08 + i * 0.1), len = 0.05 + jit(i, 9) * 0.03;
        ctx.beginPath(); ctx.ellipse(ringX, ringY, 13.5, R * 0.3, -0.12, a0, a0 + len * Math.PI);
        ctx.strokeStyle = `rgba(255,255,255,${(0.42 - Math.abs(i - 3) * 0.08).toFixed(2)})`; ctx.lineWidth = 1.7 - Math.abs(i - 3) * 0.25; ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath(); puffed(puff); ctx.lineWidth = lw; ctx.strokeStyle = EDGE; ctx.stroke();
      ctx.restore();
      // Le bord du front, net, fin.
      ctx.save(); ctx.beginPath(); puffed(puff + 0.01); ctx.clip();
      ctx.beginPath(); lineThrough(pts, false); ink(ctx, lw * 0.85); ctx.restore();
      // Quelques mèches qui dépassent du dessus : le contour n'est plus celui d'un casque bien lisse.
      if (!o.sleek && (!covered || P.backView)) flyaways(puff);
    };
    // De petites mèches effilées le long du haut du crâne gonflé, couchées dans le sens des cheveux (vers l'arrière de
    // profil, vers les côtés de face). Elles partent juste sous le contour pour s'y raccorder.
    const flyaways = (puff) => {
      const out = (puff * 20 * bulk) * 0.9 - 1.6;
      const list = front || P.backView ? [-2.45, -2.0, -1.35, -0.9] : [-2.65, -2.25, -1.85, -1.45];
      list.forEach((a, i) => {
        const [x, y] = rim(R, a, out);
        const side = front || P.backView ? Math.sign(a + Math.PI / 2) || 1 : -1;
        const dir = a + Math.PI / 2 + side * (0.55 + jit(i, 11) * 0.3) + sway * 0.4;
        const len = (3.2 + jit(i, 13) * 2.4) * vol;
        const bx = x + (front ? fx * 0.3 : 0);
        const dx = Math.sin(dir), dy = -Math.cos(dir), nx = -dy, ny = dx, w = 1.8, b = side * 1.4;
        const tip = [bx + dx * len + nx * b, y + dy * len + ny * b];
        const c1 = [bx + dx * len * 0.5 - nx * w * 0.8 + nx * b * 0.6, y + dy * len * 0.5 - ny * w * 0.8 + ny * b * 0.6];
        const c2 = [bx + dx * len * 0.5 + nx * w * 0.8 + nx * b * 0.6, y + dy * len * 0.5 + ny * w * 0.8 + ny * b * 0.6];
        // Rempli d'abord, puis seulement ses deux bords : sa base se fond dans les cheveux, sans trait.
        ctx.beginPath(); ctx.moveTo(bx - nx * w, y - ny * w); ctx.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]);
        ctx.quadraticCurveTo(c2[0], c2[1], bx + nx * w, y + ny * w); ctx.closePath();
        ctx.fillStyle = shade(color, 0.05); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx - nx * w, y - ny * w); ctx.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]);
        ctx.quadraticCurveTo(c2[0], c2[1], bx + nx * w, y + ny * w);
        ink(ctx, lw * 0.85);
      });
    };
    // Une touffe en goutte, de sa racine (x, y) dans la direction a (0 : vers le haut), longue de len, large de w.
    const tuft = (x, y, a, len, w, bend = 0) => {
      const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx;
      const tip = [x + dx * len + nx * bend, y + dy * len + ny * bend];
      return () => {
        ctx.beginPath();
        ctx.moveTo(x - nx * w, y - ny * w);
        ctx.quadraticCurveTo(x + dx * len * 0.55 - nx * w * 0.9 + nx * bend * 0.6, y + dy * len * 0.55 - ny * w * 0.9 + ny * bend * 0.6, tip[0], tip[1]);
        ctx.quadraticCurveTo(x + dx * len * 0.55 + nx * w * 0.9 + nx * bend * 0.6, y + dy * len * 0.55 + ny * w * 0.9 + ny * bend * 0.6, x + nx * w, y + ny * w);
        ctx.closePath();
      };
    };
    const bobble = (x, y, r = 2.6) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
      ctx.fillStyle = "#ff5c8a"; ctx.fill(); ink(ctx, lw * 0.8);
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, TAU); ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fill();
    };
    const sway = Math.sin(t * 2.2) * 0.06 + Math.sin(t * 9) * 0.12 * run - air * 0.35 + (s.wind || 0) * .23;
    // Une mèche dressée (crête, pics, épi) : une touffe effilée, son brin du milieu qui suit sa courbe, et un brin clair.
    const spike = (x, y, a, len, w, bend = 0, i = 0) => {
      const dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx;
      const at = (u, off = 0) => [x + dx * len * u + nx * (bend * u * u + off), y + dy * len * u + ny * (bend * u * u + off)];
      const [m0, m1] = at(0.5, -w * 0.15), [e0, e1] = at(0.86, -w * 0.05), [l0, l1] = at(0.45, w * 0.35), [f0, f1] = at(0.75, w * 0.18);
      lock(ctx, tuft(x, y, a, len, w, bend), shade(color, (jit(i, 31) - 0.5) * 0.12), lw, true,
        [[x - nx * w * 0.1, y - ny * w * 0.1, m0, m1, e0, e1], [x + nx * w * 0.4, y + ny * w * 0.4, l0, l1, f0, f1]]);
    };
    // Le rasé : la peau à peine teintée, et un semis régulier de petits points (la repousse), pas un aplat.
    const stubble = (pts) => {
      ctx.save(); ctx.beginPath(); skull(); ctx.clip();
      ctx.beginPath(); lineThrough(pts, true); ctx.clip();
      ctx.fillStyle = rgba(color, 0.2); ctx.fillRect(-40, -80, 80, 120);
      ctx.fillStyle = rgba(dark, 0.4);
      for (let i = 0; i < 90; i += 1) {
        const x = -24 + jit(i, 41) * 48, y = -R - 4 + jit(i, 43) * (R + 6);
        ctx.beginPath(); ctx.arc(x, y, 0.35, 0, TAU); ctx.fill();
      }
      ctx.restore();
    };

    switch (style) {
      case 1: { // mèche rebelle : courts derrière, une grosse mèche qui se dresse et retombe vers l'avant
        if (layer === "front") {
          // Une coupe courte bien pleine (le front dégagé), et la mèche qui se dresse dessus.
          cap(hairline(R * 0.02, 1.6), 0.09, 6);
          // Un épi : trois mèches effilées qui jaillissent du haut du front et retombent un peu, de tailles différentes,
          // pas une grosse boucle lisse (ça faisait un bonnet de lutin).
          if (!covered) {
            const spray = front
              ? [[fx - 5, -R + 1.5, -0.5, 7, 2.6, 1.5], [fx + 1, -R + 0.5, 0.15, 9.5, 3, 2.5], [fx + 6, -R + 1.8, 0.75, 7.5, 2.6, 2]]
              : [[-2, -R + 1, -0.25, 7, 2.6, 1.8], [4, -R + 1.6, 0.35, 9.5, 3, 3], [9.5, -R * 0.86 + 1.5, 0.95, 8, 2.7, 2.6]];
            spray.forEach(([x, y, a, len, w, bend], i) => {
              const ang = a + sway * (0.5 + i * 0.15);
              spike(x, y, ang, len * vol, w, bend, i);
            });
          }
        }
        break;
      }
      case 2: { // frange droite et carré : le carré descend jusqu'à la mâchoire
        // De profil, le carré fait partie de la calotte (il suit le vrai crâne de chaque perso) : il couvre l'arrière
        // et le côté de la tête jusqu'à la mâchoire, le bord avant passe devant l'oreille, les pointes en bas.
        // Derrière la tête, un peu de volume en plus ; de face, les deux côtés du carré encadrent le visage.
        const lo = R * 0.45 * vol + 1.5;
        if (layer === "back") {
          const bob = (side) => () => {
            ctx.beginPath();
            if (front) {
              ctx.moveTo(side * 14, -R * 0.75);
              ctx.quadraticCurveTo(side * 25, -R * 0.3, side * 23.5, R * 0.45);
              ctx.quadraticCurveTo(side * 21, R * 0.62, side * 15, R * 0.5);
              ctx.lineTo(side * 12, -R * 0.2);
            } else {
              ctx.moveTo(-8, -R * 0.95);
              ctx.quadraticCurveTo(-25.5, -R * 0.75, -25, lo - 2 + sway * 3);
              ctx.quadraticCurveTo(-22, lo + 1.5, -14, lo);
              ctx.lineTo(-6, 0);
            }
            ctx.closePath();
          };
          lock(ctx, bob(-1), color, lw, false);
          if (front) lock(ctx, bob(1), color, lw, false);
        } else cap(hairline(front ? R * 0.15 : R * 0.2, -2.2, 6, front || P.backView ? null : lo), 0.08, 7);
        break;
      }
      case 3: { // crête : les côtés rasés, une crête de pointes sur le sommet
        if (layer === "front") {
          // Les côtés rasés : la repousse.
          stubble(hairline(-R * 0.15, 3));
          if (covered) break;
          // La bande de cheveux sur le milieu du crâne, d'où partent les mèches (elles ne flottent pas chacune seule),
          // puis les mèches, de longueurs inégales, couchées vers l'arrière, les plus hautes au milieu.
          const from = front ? -Math.PI / 2 - 0.36 : -2.75, to = front ? -Math.PI / 2 + 0.36 : -0.85;
          ctx.beginPath();
          if (front) { ctx.moveTo(fx - 4, -R + 1); ctx.lineTo(fx + 4, -R + 1); }
          else ctx.ellipse(0, 0, 20 - 1, R - 1, 0, from, to);
          ctx.lineCap = "round"; ctx.lineWidth = 5.4; ctx.strokeStyle = EDGE; ctx.stroke(); ctx.lineWidth = 3.6; ctx.strokeStyle = color; ctx.stroke();
          const n = front ? 7 : 8;
          for (let i = 0; i < n; i += 1) {
            const u = i / (n - 1), a = mix(from, to, u);
            const [x, y] = rim(R, a, -1.5);
            const peak = Math.sin(u * Math.PI);
            const len = (front ? 6 + peak * 8 : 7 + peak * 7) * (0.85 + jit(i, 33) * 0.3) * vol;
            const dir = front ? (u - 0.5) * 0.9 : a + Math.PI / 2 - 0.35 - u * 0.15 + sway * 0.6;
            spike(front ? fx + (u - 0.5) * 8 : x, y + 1, dir, len, front ? 2.6 : 3.2, front ? 0 : -2.2, i);
          }
        }
        break;
      }
      case 4: { // couettes : une raie, deux couettes attachées derrière les oreilles, qui pendent et balancent
        // a : l'angle depuis la verticale (négatif : vers l'arrière) ; bend < 0 : elles retombent en arc.
        const tail = (x, y, a, len, bend) => {
          ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.translate(-x, -y);
          spike(x, y, 0, len * vol, 4.6, bend, x > 0 ? 1 : 2);
          ctx.restore();
          bobble(x, y);
        };
        const lift = run * 0.45 + air * 0.6;
        // De profil : une couette qui pend de l'arrière du crâne, en goutte bombée, l'élastique par-dessus.
        const hangs = (root, L, rot) => {
          ctx.save(); ctx.translate(root[0], root[1]); ctx.rotate(rot);
          lock(ctx, () => {
            ctx.beginPath(); ctx.moveTo(1.8, -3);
            ctx.bezierCurveTo(-5.5, -4, -9.5, 2.5, -6.5, L);
            ctx.bezierCurveTo(-5, L * 0.62, -2, 3.4, 2.4, 2.6);
            ctx.closePath();
          }, color, lw);
          ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(-6, 3, -5.8, L * 0.8);
          ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = 0.9; ctx.stroke();
          ctx.restore();
          bobble(root[0], root[1], 2.5);
        };
        if (front) {
          if (layer === "back") {
            // Elles pendent (le poids), un peu écartées de la tête, et se soulèvent en courant.
            tail(-19.5, -R * 0.3, -2.78 - sway + lift, 16, 3.5);
            tail(19.5, -R * 0.3, 2.78 + sway - lift, 16, -3.5);
          } else cap(hairline(-R * 0.25, 3), 0.07, 6, { sleek: true });
        } else if (layer === "back") hangs(rim(R, -2.15, 1), 13 * vol, sway + lift * 1.2 - 0.25);
        else {
          cap(hairline(-R * 0.1, 2.4), 0.07, 6, { sleek: true, whorl: rim(R, -2.85, -2) });
          hangs(rim(R, -2.85, 0.5), 15 * vol, sway + lift);
        }
        break;
      }
      case 5: { // afro : un nuage de boucles autour de la tête
        if (layer === "back") {
          // Par-dessus le crâne : de l'arrière (en bas) jusqu'au front.
          const from = front ? -Math.PI - 0.35 : Math.PI * 0.82, to = front ? 0.35 : TAU - 0.55;
          const blobs = [];
          const n = 11;
          for (let i = 0; i <= n; i += 1) {
            const a = mix(from, to, i / n);
            const [x, y] = rim(R, a, 1.5 * vol);
            blobs.push([x + (front ? fx * 0.3 : 1), y - 1.5, (6.8 + (i % 3) * 1.1) * vol]);
          }
          const path = () => { ctx.beginPath(); for (const [x, y, r] of blobs) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } };
          // Le contour d'abord (épais), puis le remplissage : un seul nuage.
          path(); ctx.lineWidth = lw * 2.2; ctx.strokeStyle = EDGE; ctx.stroke();
          path(); ctx.fillStyle = color; ctx.fill();
          ctx.save(); path(); ctx.clip();
          ctx.fillStyle = "rgba(0,0,0,.12)";
          for (const [x, y, r] of blobs) { ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.35, r * 0.6, 0, TAU); ctx.fill(); }
          ctx.fillStyle = "rgba(255,255,255,.16)";
          for (const [x, y, r] of blobs) { ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, TAU); ctx.fill(); }
          ctx.restore();
        } else cap(hairline(-R * 0.1, 2.6), 0.1, 7);
        break;
      }
      case 6: { // chignon : tirés en arrière, une boule sur le haut
        if (layer === "front") {
          cap(hairline(-R * 0.12, 3.6), 0.05, 7, { sleek: true, whorl: front ? [fx * 0.6, -R - 2] : [-7, -R] });
          if (!covered) {
            const [bx, by] = front ? [fx * 0.6, -R - 5 * vol] : [-7, -R - 3.5 * vol];
            const r = 6.6 * vol;
            ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU);
            const g = ctx.createRadialGradient(bx - r * 0.4, by - r * 0.4, 1, bx, by, r * 1.2);
            g.addColorStop(0, shade(color, 0.25)); g.addColorStop(1, shade(color, -0.25));
            ctx.fillStyle = g; ctx.fill(); ink(ctx, lw);
            ctx.beginPath(); ctx.arc(bx, by, r * 0.55, 0.3, 4.6); ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 1; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(bx, by + r * 0.85, r * 0.75, 1.6, 0, 0, TAU); ctx.fillStyle = "#ff5c8a"; ctx.fill(); ink(ctx, lw * 0.7);
          }
        }
        break;
      }
      case 7: { // queue de cheval : haute, elle balance en marchant et se soulève en sautant
        // De profil : attachée en haut de l'arrière du crâne, elle sort vers l'arrière puis retombe en arc ; elle se
        // soulève en courant et en sautant. L'élastique se voit par-dessus.
        const root = rim(R, -2.45, 1.2);
        if (!front && layer === "back") {
          const lift = sway * 1.2 + run * 0.75 + air * 0.6;
          const L = 19 * vol;
          ctx.save(); ctx.translate(root[0], root[1]); ctx.rotate(lift);
          const tail = () => {
            ctx.beginPath(); ctx.moveTo(1, -3.6);
            ctx.bezierCurveTo(-8, -6, -15.5, 1, -12.5, L);
            ctx.bezierCurveTo(-11.5, L * 0.62, -7, 4.5, 1.5, 3.4);
            ctx.closePath();
          };
          lock(ctx, tail, color, lw);
          ctx.beginPath(); ctx.moveTo(-2, -1); ctx.bezierCurveTo(-8, -2, -11.5, 4, -11, L * 0.75);
          ctx.strokeStyle = "rgba(0,0,0,.22)"; ctx.lineWidth = 0.9; ctx.stroke();
          ctx.restore();
        } else if (!front) {
          cap(hairline(-R * 0.05, 2.2), 0.06, 7, { sleek: true, whorl: root });
          bobble(root[0] + 0.5, root[1] + 0.3, 2.5);
        } else if (layer === "back") {
          // Vu de dos, elle pend au milieu du dos.
          const [rx, ry] = P.backView ? [0, -R * 0.45] : front ? [fx * 0.3 - 6, -R + 1] : [-17, -R * 0.62];
          // L'angle depuis la verticale : vers l'arrière et le bas. Elle part vers l'arrière puis retombe (bend < 0) ;
          // en courant et en sautant, elle flotte à l'horizontale.
          const a = P.backView ? Math.PI + sway : front ? -2.75 - sway : -2.3 - sway * 1.4 + run * 0.6 + air * 0.5;
          ctx.save(); ctx.translate(rx, ry); ctx.rotate(a); ctx.translate(-rx, -ry);
          lock(ctx, tuft(rx, ry, 0, (P.backView ? 22 : 20) * vol, 4.8, P.backView ? 0 : front ? 3 : -7 + run * 4 + air * 3), color, lw);
          ctx.restore();
          bobble(rx, ry, 2.4);
        } else cap(hairline(-R * 0.05, 2.2), 0.06, 7, { sleek: true, whorl: P.backView ? [0, -R * 0.45] : [fx * 0.3 - 6, -R + 1] });
        break;
      }
      case 8: { // bouclettes : un bord tout en petites boucles
        if (layer === "front") {
          const pts = hairline(front ? -R * 0.05 : R * 0.05, 1.6);
          const from = front ? -Math.PI - 0.25 : Math.PI * 0.95, to = front ? 0.25 : TAU - 0.55;
          const curls = [];
          for (let i = 0; i <= 12; i += 1) {
            const a = mix(from, to, i / 12);
            const [x, y] = rim(R, a, 1.5);
            curls.push([x + (front ? fx * 0.2 : 0), y, 4 * vol]);
          }
          for (const [x, y, r] of curls) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); ink(ctx, lw); }
          cap(pts, 0.06, 0);
          ctx.save(); ctx.beginPath(); puffed(0.06); ctx.clip();
          ctx.beginPath(); lineThrough(pts, true); ctx.clip();
          ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 0.9;
          for (let i = 0; i < 9; i += 1) {
            const x = (front ? fx : 0) - 14 + (i % 5) * 7 + (i > 4 ? 3.5 : 0), y = -R * (i > 4 ? 0.55 : 0.82) + (i % 2) * 2;
            ctx.beginPath(); ctx.arc(x, y, 1.9, 0.4, 5.2); ctx.stroke();
          }
          ctx.restore();
          for (const [x, y, r] of curls) { ctx.beginPath(); ctx.arc(x - r * 0.1, y - r * 0.1, r * 0.45, 0.6, 4.4); ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 0.9; ctx.stroke(); }
        }
        break;
      }
      case 9: { // pics : de grandes mèches pointues dressées, balayées vers l'arrière
        if (layer === "front") {
          if (!covered) {
            const list = front ? [-2.55, -2.05, -1.57, -1.09, -0.59] : [-2.75, -2.35, -1.95, -1.55, -1.15, -0.8];
            list.forEach((a, i) => {
              const [x, y] = rim(R, a, -2);
              const dir = front ? (a + Math.PI / 2) * 1.15 : a + Math.PI / 2 - 0.45 + sway * 0.5;
              const len = (front ? 12 - Math.abs(a + Math.PI / 2) * 2.5 : 10 + (i % 2) * 3) * vol;
              spike(x + (front ? fx * 0.3 : 0), y, dir, len * (0.88 + jit(i, 35) * 0.24), 4.2, front ? (a + Math.PI / 2) * 2 : -2.5, i);
            });
          }
          cap(hairline(-R * 0.1, 0.4, 4), 0.08, 6);
        }
        break;
      }
    }
    ctx.restore();
    EDGE = INK;
  }

  // ---------------------------------------------------------------- les sourcils
  // E : les yeux [x, y, rx, ry] (le fond, puis devant) ; o : { lift, k (épaisseur), color, emo (1 colère, -1 triste,
  // 2 levés), soft (endormi), front (de face) }.
  function brows(ctx, s, E, o = {}) {
    const kind = s.look?.sb | 0;
    if (!kind || !BROWS[kind]) return false;
    // Leur couleur (look.bc) : choisie dans le nuancier des cheveux, sinon celle des cheveux, sinon brun foncé.
    const picked = HAIR_COLORS[(s.look?.bc | 0) - 1];
    const color = o.color || picked?.color || (s.look?.hr ? hairColor(s.look) : "#2a1d26");
    const emo = o.emo || 0;
    const t = s.t || 0;
    const talk = s.pose === "talk" ? Math.abs(Math.sin(t * 5)) * 0.6 : 0;
    const k = o.k || 1;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const ends = E.map(([x, y, rx, ry], i) => {
      // Le bout intérieur (côté nez) : vers l'autre œil.
      const inner = E.length > 1 ? (x < E[1 - i][0] ? 1 : -1) : 1;
      const lift = (o.lift || 0) + (emo === 2 ? ry * 0.55 : 0) + talk - (o.soft ? ry * 0.15 : 0);
      const by = y - ry * 1.5 - lift;
      // L'inclinaison : vers le nez (colère, froncés), vers le haut côté nez (triste, inquiets).
      let tilt = kind === 6 ? 0.45 : kind === 7 ? -0.4 : 0;
      if (emo === 1) tilt = 0.55; else if (emo === -1) tilt = -0.5;
      const w = rx * (kind === 8 ? 0.45 : 1.08);
      const xi = x + inner * w, xo = x - inner * w;
      const yi = by + tilt * ry * 0.7, yo = by - tilt * ry * 0.25;
      return { x, y, rx, ry, inner, xi, xo, yi, yo, by };
    });
    const base = Math.max(0.8, Math.min(...E.map((e) => e[2])) * 0.32) * k;
    for (const b of ends) {
      ctx.beginPath();
      switch (kind) {
        case 1: // fins
          ctx.moveTo(b.xo, b.yo); ctx.quadraticCurveTo(b.x, b.by - b.ry * 0.35, b.xi, b.yi);
          ctx.lineWidth = base * 0.75; ctx.strokeStyle = color; ctx.stroke(); break;
        case 2: case 6: case 7: { // épais (et froncés, inquiets) : une barre pleine qui s'affine vers l'extérieur
          const th = base * 1.25;
          ctx.moveTo(b.xi, b.yi - th); ctx.quadraticCurveTo(b.x, b.by - b.ry * 0.3 - th, b.xo, b.yo - th * 0.3);
          ctx.quadraticCurveTo(b.x, b.by - b.ry * 0.3 + th * 0.6, b.xi, b.yi + th * 0.7); ctx.closePath();
          ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = base * 0.3; ctx.strokeStyle = shade(color.startsWith("#") ? color : "#2a1d26", -0.4); ctx.stroke(); break;
        }
        case 3: // arqués
          ctx.moveTo(b.xo, b.yo + b.ry * 0.2); ctx.quadraticCurveTo(b.x - b.inner * b.rx * 0.2, b.by - b.ry * 0.9, b.xi, b.yi + b.ry * 0.1);
          ctx.lineWidth = base * 0.85; ctx.strokeStyle = color; ctx.stroke(); break;
        case 4: { // broussailleux : plein de petits poils
          ctx.strokeStyle = color; ctx.lineWidth = base * 0.5;
          for (let i = 0; i <= 7; i += 1) {
            const q = i / 7, x = mix(b.xo, b.xi, q), y = mix(b.yo, b.yi, q) - Math.sin(q * Math.PI) * b.ry * 0.25;
            const wob = Math.sin(i * 2.3) * 0.5;
            ctx.moveTo(x - b.inner * base * 0.4, y + base * (0.8 + wob * 0.3)); ctx.lineTo(x + b.inner * base * 0.5, y - base * (0.9 + wob * 0.4));
          }
          ctx.stroke(); break;
        }
        case 5: break; // mono-sourcil : dessiné d'un seul trait plus bas
        case 8: // points
          ctx.ellipse(b.x + b.inner * b.rx * 0.15, b.by - b.ry * 0.15, base * 1.1, base * 0.75, -b.inner * 0.2 * (emo || 0), 0, TAU);
          ctx.fillStyle = color; ctx.fill(); break;
      }
    }
    if (kind === 5 && ends.length) {
      // Un seul sourcil qui passe au-dessus des deux yeux, un peu creusé au milieu.
      const [a, b] = ends.length > 1 ? (ends[0].x < ends[1].x ? ends : [ends[1], ends[0]]) : [ends[0], ends[0]];
      const th = base * 1.15;
      ctx.beginPath();
      ctx.moveTo(a.x - a.rx * 1.05, a.by + th * 0.2);
      ctx.quadraticCurveTo(a.x, a.by - a.ry * 0.35 - th, (a.x + b.x) / 2, Math.min(a.yi, b.yi) - th * 0.2 + (emo === 1 ? a.ry * 0.5 : 0));
      ctx.quadraticCurveTo(b.x, b.by - b.ry * 0.35 - th, b.x + b.rx * 1.05, b.by + th * 0.2);
      ctx.lineWidth = th * 1.6; ctx.strokeStyle = color; ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  // ---------------------------------------------------------------- la bouche
  // M : la bouche du perso, la courbe du sourire de a à b par c (une courbe de Bézier quadratique) ; open : la bouche
  // ouverte (parle) ; k : la taille des détails. Rien pendant un smiley (il dessine sa propre bouche).
  function mouth(ctx, s, M) {
    const kind = s.look?.bo | 0;
    if (!kind || !MOUTHS[kind]) return;
    const [ax, ay] = M.a, [bx, by] = M.b, [cx, cy] = M.c;
    const at = (q) => [(1 - q) * (1 - q) * ax + 2 * (1 - q) * q * cx + q * q * bx, (1 - q) * (1 - q) * ay + 2 * (1 - q) * q * cy + q * q * by];
    const w = Math.hypot(bx - ax, by - ay) / 2;
    const k = M.k || w / 4;
    const open = M.open || 0;
    const lw = Math.max(0.45, 0.6 * k);
    // Sur un écran (le Bidule), tout est en pictos lumineux : des aplats de couleur sans contour.
    const glow = M.glow || null;
    const paper = (c) => (glow ? (c === "#fffdf6" ? glow : c) : c);
    const line = () => { if (!glow) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); } };
    const tooth = (x, y, tw, th, fill = "#fffdf6") => {
      ctx.beginPath(); ctx.moveTo(x - tw / 2, y - 0.2); ctx.lineTo(x - tw / 2, y + th - tw * 0.35); ctx.quadraticCurveTo(x - tw / 2, y + th, x, y + th);
      ctx.quadraticCurveTo(x + tw / 2, y + th, x + tw / 2, y + th - tw * 0.35); ctx.lineTo(x + tw / 2, y - 0.2); ctx.closePath();
      ctx.fillStyle = paper(fill); ctx.fill(); line();
    };
    ctx.save();
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 5; }
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    // De trois quarts, le milieu de la bouche est un peu vers le devant.
    const mid = M.mid ?? 0.55;
    switch (kind) {
      case 1: { // les deux dents de devant, un petit écart entre elles
        if (open > 0.5 || s.sleep) break;
        const [x, y] = at(mid);
        tooth(x - 0.95 * k, y - 0.15 * k, 1.75 * k, 2.3 * k);
        tooth(x + 0.95 * k, y - 0.15 * k, 1.75 * k, 2.3 * k);
        break;
      }
      case 2: { // deux petits crocs aux coins
        if (s.sleep && !open) break;
        for (const q of [0.24, 0.8]) {
          const [x, y] = at(q);
          ctx.beginPath(); ctx.moveTo(x - 0.75 * k, y - 0.2 * k); ctx.lineTo(x, y + 2.1 * k); ctx.lineTo(x + 0.75 * k, y - 0.2 * k); ctx.closePath();
          ctx.fillStyle = paper("#fffdf6"); ctx.fill(); line();
        }
        break;
      }
      case 3: { // la langue tirée, un peu sur le côté
        if (open > 0.15 || s.sleep) break;
        const [x, y] = at(mid + 0.08);
        const wag = Math.sin((s.t || 0) * 3) * 0.12;
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.15 + wag);
        ctx.beginPath(); ctx.moveTo(-1.5 * k, -0.2 * k); ctx.lineTo(-1.5 * k, 1.6 * k); ctx.quadraticCurveTo(-1.5 * k, 3.4 * k, 0, 3.4 * k);
        ctx.quadraticCurveTo(1.5 * k, 3.4 * k, 1.5 * k, 1.6 * k); ctx.lineTo(1.5 * k, -0.2 * k); ctx.closePath();
        if (glow) ctx.shadowColor = "#ff7fb0";
        ctx.fillStyle = glow ? "#ff8fbd" : "#ff6f92"; ctx.fill(); line();
        ctx.beginPath(); ctx.moveTo(0, 0.4 * k); ctx.lineTo(0, 2 * k); ctx.lineWidth = lw * 0.8; ctx.strokeStyle = "#c2405f"; ctx.stroke();
        if (!glow) { ctx.beginPath(); ctx.ellipse(-0.6 * k, 1.2 * k, 0.35 * k, 0.6 * k, 0, 0, TAU); ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.fill(); }
        ctx.restore();
        break;
      }
      case 4: { // l'appareil : les dents serrées, le fil et ses bagues
        if (s.sleep) break;
        ctx.beginPath(); ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(cx, cy, bx, by);
        ctx.quadraticCurveTo(cx, cy + (cy - (ay + by) / 2) * 0.9 + 1.4 * k + open * 2 * k, ax, ay);
        ctx.closePath();
        if (!glow) { ctx.fillStyle = open > 0.15 ? "#4a1020" : "#fffdf6"; ctx.fill(); ctx.lineWidth = lw * 1.2; ctx.strokeStyle = INK; ctx.stroke(); }
        ctx.beginPath();
        for (let i = 0; i <= 8; i += 1) { const [x, y] = at(0.1 + i * 0.1); if (i) ctx.lineTo(x, y + 0.75 * k); else ctx.moveTo(x, y + 0.75 * k); }
        ctx.lineWidth = Math.max(0.35, 0.35 * k); ctx.strokeStyle = glow || "#8a93a6"; ctx.stroke();
        for (let i = 1; i <= 4; i += 1) { const [x, y] = at(0.1 + i * 0.18); ctx.fillStyle = glow || "#c9d0dc"; ctx.fillRect(x - 0.4 * k, y + 0.4 * k, 0.8 * k, 0.75 * k); }
        break;
      }
      case 5: { // une dent en or qui brille
        if (open > 0.5 || s.sleep) break;
        const [x, y] = at(mid + 0.14);
        tooth(x, y - 0.1 * k, 1.6 * k, 1.9 * k, "#f2c64a");
        const tw = Math.sin((s.t || 0) * 2.4) > 0.85 ? 1 : 0.35;
        ctx.beginPath(); ctx.moveTo(x - 0.25 * k, y + 0.5 * k); ctx.lineTo(x + 0.35 * k, y + 0.3 * k); ctx.lineWidth = lw; ctx.strokeStyle = `rgba(255,255,255,${tw})`; ctx.stroke();
        if (tw > 0.9) { ctx.beginPath(); for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 2; ctx.moveTo(x + 1.6 * k, y - 0.6 * k); ctx.lineTo(x + 1.6 * k + Math.cos(a) * 1.3 * k, y - 0.6 * k + Math.sin(a) * 1.3 * k); } ctx.strokeStyle = "rgba(255,240,170,.95)"; ctx.lineWidth = lw * 0.8; ctx.stroke(); }
        break;
      }
      case 6: { // un grain de beauté au coin de la bouche
        const [x, y] = M.mole || [bx + 1.1 * k, by - 1.4 * k];
        ctx.beginPath(); ctx.arc(x, y, 0.62 * k, 0, TAU); ctx.fillStyle = glow || M.moleColor || "#3a2228"; ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  // Les chapeaux qui couvrent le crâne (les mêmes numéros pour l'œuf et les persos).
  const HAT_COVER = new Set([2, 3, 4, 5, 6, 11, 14]);
  window.WorldHead = { HAIRS, HAIR_COLORS, BROW_COLORS, BROWS, MOUTHS, hair, hairUp, hairColor, brows, mouth, UNDER_HAT, HAT_COVER };
})();
