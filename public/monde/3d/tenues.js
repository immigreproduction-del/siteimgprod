/* Armadillo en 3D — l'apparence des gens. Rien que du dessin sur toile, sans Three.js : perso.js s'en sert pour ses passants, les essais le lisent tel quel.
   Les passants portent tout ce que le 2D sait dessiner : ses sept persos (look.p : 0 l'œuf, 2 le Haricot, 3 le Kafantôme, 4 le Minou, 5 le Gloop, 6 le Bidule, 7 Mochi),
   ses couleurs, et ce que l'apparence leur ajoute (yeux, cils, nez ou moustache, oreilles, queue, lunettes, monocle, cache-œil, masque, chapeau).
   L'Ouest veut aussi le chapeau de cowboy. L'apparence du 2D n'en a pas : ses cartes le posent par-dessus le dessin, au jugé, sur le shérif et le cowboy (armaville.js, armadillo.js).
   Ici, on le dessine dans le repère de la tête : parts.js reçoit la tête de chaque perso (son ovale, au pas, penché, retourné) juste avant le chapeau ; on passe par là
   le temps de dessiner un passant. Il suit ainsi le pas, le dandinement, le demi-tour, comme les chapeaux du 2D. Avec lui, l'étoile du shérif et la pipe du docteur. */
// Les feutres : [le chapeau, son ruban]. Le shérif et le cowboy ont ceux de leurs cartes 2D.
const FEUTRES = {
  sherif: ["#3a2a22", "#c79a3a"], brun: ["#8a5a32", "#4a2e1c"], noir: ["#2a2523", "#8e3a2c"], sable: ["#c9a575", "#5a3a22"],
  gris: ["#7c746c", "#2f2a28"], paille: ["#dcc07a", "#8a4a2a"], blanc: ["#efe6d2", "#3a2a22"],
};
/* Ceux qui ont un rôle : leur apparence. Ceux qui existent en 2D reprennent la leur (le shérif d'armaville.js, l'ivrogne, le chef de gare de la gare, Sky James le docteur,
   le barman, la serveuse et le pianiste du saloon, le cowboy, la dame au carpetbag, la prospectrice, le touriste) ; les autres ont la leur, d'après leur métier. */
export const TENUES = {
  // Mochi, couleur glace, son chapeau sombre au ruban d'or et son étoile (sans le casque de joueur que sa carte 2D laisse dépasser sous le chapeau).
  "le shérif": { look: { p: 7, c: 6, e: 0 }, cowboy: "sherif", etoile: "#ffd23e" },
  /* L'adjoint n'a plus d'étoile : avec elle et son feutre, on le prenait pour un second shérif. Il n'y a qu'un shérif, et c'est le chat bleu.
     Il reste le grand moustachu au chapeau brun qui garde le porche et la potence. */
  "l'adjoint": { look: { p: 0, c: 11, e: 1, n: 6 }, cowboy: "brun" },
  "le chef de gare": { look: { p: 5, c: 3, e: 2, h: 2, a: 5 } },
  "l'épicier": { look: { p: 2, c: 8, e: 0, n: 6, a: 1 } },
  "le banquier": { look: { p: 0, c: 2, e: 1, h: 11, a: 5, n: 6 } },
  "le docteur": { look: { p: 2, c: 7, e: 2, h: 11 }, pipe: true },
  "le forgeron": { look: { p: 6, c: 9, e: 0, a: 6 } },
  "le palefrenier": { look: { p: 4, c: 11, e: 3 }, cowboy: "paille" },
  "madame Finch": { look: { p: 3, c: 1, e: 1, h: 9, l: true } },
  "madame Weeks": { look: { p: 7, c: 5, e: 1, h: 8, l: true } },
  "le croque-mort": { look: { p: 3, c: 10, e: 1, h: 11 } },
  "le poivrot": { look: { p: 6, c: 5, e: 1, h: 3 } },
  "le maçon": { look: { p: 5, c: 8, e: 0 }, cowboy: "paille" },
  "le maçon 2": { look: { p: 2, c: 0, e: 1, h: 2 } },
  "le gamin": { look: { p: 4, c: 0, e: 0, h: 2 } },
  "un voyageur": { look: { p: 2, c: 3, e: 0, h: 11, n: 6 } },
  "une voyageuse": { look: { p: 3, c: 6, e: 1, h: 4, l: true } },
  "un passager": { look: { p: 5, c: 6, e: 4, h: 4, a: 1 } },
  "un rancher": { look: { p: 4, c: 1, e: 0 }, cowboy: "brun" },
  "le barman": { look: { p: 2, c: 5, e: 0 } },
  // Au 2D, la serveuse est aussi un Mochi couleur glace : ici, elle passe en rose, pour qu'on ne la prenne pas pour le shérif sans son chapeau.
  "la serveuse": { look: { p: 7, c: 1, e: 2 } },
  "le pianiste": { look: { p: 0, c: 4, e: 0 } },
  // Le second pianiste du saloon (pianistes.js), « le professeur » : crème, moustachu, chapeau melon et fixe-manches rouges.
  "le professeur": { look: { p: 0, c: 8, e: 1, n: 6 }, melon: ["#2a2523", "#7a2a22"], fixeManches: "#c8392c" },
  "le prisonnier": { look: { p: 0, c: 10, e: 1, a: 7 }, cowboy: "noir" },
  // Ceux qu'on ne voit que de loin en loin (directeur.js) : le télégraphiste en visière, la blanchisseuse, la fillette, le colporteur et son haut-de-forme fatigué, le prêcheur tout en noir.
  "le télégraphiste": { look: { p: 5, c: 9, e: 0, h: 2 } },
  "la blanchisseuse": { look: { p: 0, c: 1, e: 1, h: 9, l: true } },
  "la fillette": { look: { p: 3, c: 2, e: 0, h: 8 } },
  "le colporteur": { look: { p: 2, c: 4, e: 3, h: 11, n: 6 } },
  "le prêcheur": { look: { p: 0, c: 10, e: 1, h: 11, a: 5 } },
};
/* Les autres : une apparence tirée de leur graine, toujours la même. Tous les persos, toutes les couleurs ; un chapeau de cowboy une fois sur deux
   (pas au Bidule : son antenne passerait au travers), sinon un chapeau du 2D, ou rien ; parfois une moustache, des lunettes, un monocle, des oreilles, une queue. */
const STYLES = [0, 2, 3, 4, 5, 6, 7];
const CHAPEAUX_2D = [0, 0, 2, 4, 11, 3, 8, 9];
/* Les chats (le Minou, Mochi) ne sont jamais bleus ni couleur glace : le chat bleu, c'est le shérif, et il n'y en a qu'un.
   On les décale d'une teinte, toujours la même pour une graine. */
const CHATS = [4, 7], BLEUS = [3, 6];
export const sembleLeSherif = (look) => CHATS.includes(look.p) && BLEUS.includes(look.c);
const COWBOYS = ["brun", "sable", "noir", "gris", "paille", "brun", "blanc", "sable"];
export function tenueDe(graine) {
  let g = (Math.imul(graine + 1, 2654435761) ^ 0x5bd1e995) >>> 0;
  const tire = (n) => { g = (Math.imul(g ^ (g >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return g % n; };
  const p = STYLES[tire(STYLES.length)];
  const look = { p, c: tire(12), e: [0, 0, 0, 1, 1, 2, 3, 4, 7][tire(9)] };
  if (sembleLeSherif(look)) look.c = look.c === 3 ? 4 : 1;
  let cowboy = null;
  if (p !== 6 && tire(100) < 52) cowboy = COWBOYS[tire(COWBOYS.length)];
  else look.h = p === 6 ? [0, 2, 3, 4, 11][tire(5)] : CHAPEAUX_2D[tire(CHAPEAUX_2D.length)];
  if (tire(100) < 18) look.n = 6;
  const a = tire(100);
  if (a < 8) look.a = 1; else if (a < 12) look.a = 5; else if (a < 15) look.a = 6; else if (a < 19) look.a = 3;
  if (look.e < 2 && tire(100) < 25) look.l = true;
  // Les oreilles et la queue, à qui n'en a pas déjà (les chats, le robot).
  if (p !== 4 && p !== 6 && p !== 7) {
    if (tire(100) < 7) look.o = [2, 6][tire(2)];
    if (tire(100) < 8) look.q = [2, 6, 1][tire(3)];
  }
  /* Des oreilles, c'est tête nue (capture 50) : sous un chapeau, les oreilles tombantes du chien, plantées sur les côtés de la tête et de la couleur du corps,
     ne se lisaient plus que comme deux bosses sur un perso tout rond ; celles de l'ours, rondes et basses, disparaissaient sous le bord, ou dépassaient comme des grumeaux.
     Les oreilles tombantes prennent en plus une couleur à elles, comme celles d'un chien : caramel, ou nuit sur un corps caramel (PAINT de parts.js : la couleur c du perso y est au rang c + 1).
     Le reste de l'apparence ne bouge pas : les tirages se font dans le même ordre qu'avant. */
  if (look.o) {
    cowboy = null;
    look.h = 0;
    if (look.o === 2) look.oc = look.c === 11 ? 11 : 12;
  }
  return { look, cowboy };
}
// La largeur de tête de chaque perso (persos.js, HAT_W), à laquelle on taille les chapeaux : 40 pour l'œuf.
const TETE = { 0: 40, 2: 24, 3: 27, 4: 21, 5: 21, 6: 27, 7: 22 };
// L'étoile, sous le menton : [x, y] en unités de tête, depuis le bas de l'ovale de la tête (l'œuf : sur le ventre).
const ETOILE = { 0: [8, -7], 2: [3, 9], 3: [6, 9], 4: [-3, 5], 5: [6, -12], 6: [2, 13], 7: [-11, 6] };
const ENCRE = "#1a1420";
// Le chapeau de cowboy, dans les unités des chapeaux du 2D : la tête fait 40 de large, le haut du crâne en y = 0, le visage vers la droite.
function chapeauCowboy(ctx, [feutre, ruban], deFace, turn) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (deFace) ctx.translate(turn * 2.4, 0);
  else { ctx.translate(1.5, 0); ctx.rotate(-0.07); }
  const y = 4;
  // Les teintes du feutre, par l'outil des persos du 2D (gardées en cache).
  const { tint } = window.WorldPersos.kit;
  // Le bord : un croissant relevé sur les côtés.
  ctx.beginPath();
  ctx.moveTo(-28, y - 6);
  ctx.bezierCurveTo(-22, y + 6, 22, y + 6, 28, y - 6);
  ctx.bezierCurveTo(20, y - 1.5, -20, y - 1.5, -28, y - 6);
  ctx.closePath();
  ctx.fillStyle = tint(feutre, -0.12);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  // La calotte, creusée au milieu.
  ctx.beginPath();
  ctx.moveTo(-13.5, y - 2.5);
  ctx.bezierCurveTo(-15, y - 18, -7.5, y - 22, 0, y - 16.5);
  ctx.bezierCurveTo(7.5, y - 22, 15, y - 18, 13.5, y - 2.5);
  ctx.quadraticCurveTo(0, y + 0.5, -13.5, y - 2.5);
  ctx.closePath();
  const gr = ctx.createLinearGradient(-13, y - 18, 13, y);
  gr.addColorStop(0, tint(feutre, 0.28));
  gr.addColorStop(0.5, feutre);
  gr.addColorStop(1, tint(feutre, -0.3));
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.stroke();
  // Le pli du dessus, et le ruban.
  ctx.beginPath();
  ctx.moveTo(0, y - 16.5);
  ctx.quadraticCurveTo(1, y - 12, 0.5, y - 9);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(26,20,32,.45)";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-13.6, y - 7.5);
  ctx.quadraticCurveTo(0, y - 4.6, 13.6, y - 7.5);
  ctx.lineTo(13.5, y - 3);
  ctx.quadraticCurveTo(0, y - 0.2, -13.5, y - 3);
  ctx.closePath();
  ctx.fillStyle = ruban;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  // Un reflet sur le bord.
  ctx.beginPath();
  ctx.moveTo(-23, y - 3.2);
  ctx.quadraticCurveTo(-17, y + 0.4, -10, y + 1);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "rgba(255,255,255,.25)";
  ctx.stroke();
  ctx.restore();
}
function etoile(ctx, x, y, r, couleur) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.43 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fillStyle = couleur;
  ctx.fill();
  ctx.lineWidth = r * 0.22;
  ctx.strokeStyle = "#2a1a12";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.25, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.6)";
  ctx.fill();
}
// Ce qu'on ajoute sur la tête (H : l'ovale de la tête que le perso donne à parts.js, dans son propre repère).
function habiller(ctx, s, H, t, p, turn, allumee) {
  const u = TETE[p] / 40;
  // Le Gloop porte son chapeau sur sa pointe, plus en avant que le milieu de son ovale (persos.js : x = g.tip × 0,8 au lieu de 0,25).
  const x = p === 5 ? H.x * 3.2 : H.x, haut = H.y - H.ry;
  if (t.etoile) {
    const [ex, ey] = ETOILE[p] ?? [4, 10];
    etoile(ctx, x + ex * u, H.y + H.ry + ey * u, 7.6 * u, t.etoile);
  }
  if (t.pipe && H.mouth) {
    // La pipe du docteur (armadillo.js), au coin de la bouche.
    const [mx, my] = H.mouth, k = u * 1.6;
    ctx.save();
    ctx.translate(mx + (H.front ? turn * 3 : 1), my + 0.5);
    ctx.scale(k * (H.front && turn < 0 ? -1 : 1), k);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(7, 2.4);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#6a4024";
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(6, -2.6, 5, 6, 1.8);
    ctx.fillStyle = "#6a4024";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.restore();
  }
  // Mochi porte sa lanterne dans la gueule (persos.js lui fait tenir ses objets au ras du sol, devant ses pattes).
  if (allumee && p === 7 && H.mouth) lanterne(ctx, H.mouth[0] + 1.5, H.mouth[1] + 0.5, 0.85);
  if (t.cowboy) {
    ctx.save();
    ctx.translate(x, haut + (H.front ? 1.8 : 0));
    ctx.scale(u, u);
    chapeauCowboy(ctx, FEUTRES[t.cowboy] || FEUTRES.brun, Boolean(H.front), turn);
    ctx.restore();
  }
  if (t.melon) {
    ctx.save();
    ctx.translate(x + (H.front ? turn * 2 : 1.5), haut + (H.front ? 2.2 : 0));
    ctx.scale(u, u);
    chapeauMelon(ctx, t.melon);
    ctx.restore();
  }
}
// Le chapeau melon : une calotte ronde, un bord étroit relevé, un ruban ; dans les unités des chapeaux (la tête fait 40 de large, le haut du crâne en y = 0).
function chapeauMelon(ctx, [feutre, ruban]) {
  const { tint } = window.WorldPersos.kit;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-21, -1);
  ctx.quadraticCurveTo(0, 5, 21, -1);
  ctx.quadraticCurveTo(0, 1.5, -21, -1);
  ctx.closePath();
  ctx.fillStyle = tint(feutre, -0.1);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.bezierCurveTo(-15, -19, 15, -19, 14, 0);
  ctx.quadraticCurveTo(0, 2.5, -14, 0);
  ctx.closePath();
  const gr = ctx.createLinearGradient(-12, -16, 10, 0);
  gr.addColorStop(0, tint(feutre, 0.45));
  gr.addColorStop(0.5, feutre);
  gr.addColorStop(1, tint(feutre, -0.2));
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14.2, -4.2);
  ctx.quadraticCurveTo(0, -1.8, 14.2, -4.2);
  ctx.lineTo(14, -0.6);
  ctx.quadraticCurveTo(0, 1.8, -14, -0.6);
  ctx.closePath();
  ctx.fillStyle = ruban;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-5, -12, 3.2, 1.6, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,.28)";
  ctx.fill();
}
// La lanterne de la ronde du soir, pendue à ce que le perso tient (sa main, ou sa gueule : Mochi porte entre ses dents, comme l'arrosoir du 2D), en pixels du jeu 2D.
function lanterne(ctx, x, y, k) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = ENCRE;
  ctx.beginPath();
  ctx.moveTo(-3, 3.5);
  ctx.quadraticCurveTo(0, -2.5, 3, 3.5);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-3.6, 5, 7.2, 8.5, 1.6);
  const v = ctx.createRadialGradient(0, 9.5, 0.5, 0, 9.5, 5);
  v.addColorStop(0, "#fff6c8");
  v.addColorStop(0.45, "#ffc94a");
  v.addColorStop(1, "#e0821e");
  ctx.fillStyle = v;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(0, 13.5);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  for (const [y0, l] of [[3.2, 6.2], [13.2, 8.4]]) {
    ctx.beginPath();
    ctx.roundRect(-l / 2, y0, l, 2.2, 0.8);
    ctx.fillStyle = "#3b3a40";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}
/* ---------------------------------------------------------------------------------------- ce qu'on a en main
   Ce que font les gens de la ville (gens.js, directeur.js) se lit d'abord à ce qu'ils tiennent : un balai, un seau, un télégramme, un marteau…
   Tout est dessiné comme le reste du Kafmonde, en aplats cernés d'encre, dans les pixels du jeu 2D, depuis la main (hx, hy) que persos.js a retenue.
   s : le côté où il regarde (1 : à droite) ; sol : le niveau de ses pieds ; t : le temps, en secondes, pour ce qui bouge (le balai, le marteau). */
const trait = (ctx, k, l = 1.2) => { ctx.lineWidth = l * k; ctx.strokeStyle = ENCRE; ctx.stroke(); };
const plein = (ctx, c, k, l = 1.2) => { ctx.fillStyle = c; ctx.fill(); trait(ctx, k, l); };
const feuille = (ctx, x, y, w, h, k, c = "#f4ecd8", lignes = 3) => {
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 0.8 * k); plein(ctx, c, k, 1);
  ctx.beginPath();
  for (let i = 0; i < lignes; i += 1) { const yy = y - h / 2 + (h * (i + 1.2)) / (lignes + 1.4); ctx.moveTo(x - w * 0.32, yy); ctx.lineTo(x + w * (i % 2 ? 0.18 : 0.32), yy); }
  ctx.lineWidth = 0.7 * k; ctx.strokeStyle = "rgba(26,20,32,.55)"; ctx.stroke();
};
const seau = (ctx, x, y, k, eau) => {
  ctx.beginPath(); ctx.arc(x, y + 2 * k, 4.6 * k, Math.PI * 1.05, Math.PI * 1.95); trait(ctx, k, 0.9);
  ctx.beginPath(); ctx.moveTo(x - 4.6 * k, y + 2 * k); ctx.lineTo(x + 4.6 * k, y + 2 * k); ctx.lineTo(x + 3.6 * k, y + 10.5 * k); ctx.lineTo(x - 3.6 * k, y + 10.5 * k); ctx.closePath(); plein(ctx, "#8d969c", k);
  ctx.beginPath(); for (const yy of [4.4, 8.6]) { ctx.moveTo(x - 4.3 * k + yy * 0.12 * k, y + yy * k); ctx.lineTo(x + 4.3 * k - yy * 0.12 * k, y + yy * k); } trait(ctx, k, 0.8);
  if (eau) { ctx.beginPath(); ctx.ellipse(x, y + 2.4 * k, 4.2 * k, 1 * k, 0, 0, Math.PI * 2); ctx.fillStyle = "#6f9ab8"; ctx.fill(); }
};
export const OBJETS = {
  // Le balai : le manche part de la main vers le sol, devant lui ; la paille va et vient sur les planches.
  balai(ctx, hx, hy, s, sol, k, t) {
    const bx = hx + s * (16 + 7 * Math.sin(t * 4.2)) * k, by = sol - 1 * k;
    const ux = bx - hx, uy = by - hy, l = Math.hypot(ux, uy);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx - (ux / l) * 9 * k, hy - (uy / l) * 9 * k); ctx.lineTo(bx - (ux / l) * 6 * k, by - (uy / l) * 6 * k);
    ctx.lineWidth = 3.2 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.lineWidth = 1.6 * k; ctx.strokeStyle = "#a0703e"; ctx.stroke();
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux) - Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(-2.2 * k, -7 * k); ctx.lineTo(2.2 * k, -7 * k); ctx.lineTo(5 * k, 1 * k); ctx.quadraticCurveTo(0, 2.6 * k, -5 * k, 1 * k); ctx.closePath(); plein(ctx, "#d6b25a", k);
    ctx.beginPath(); for (const x of [-2.6, 0, 2.6]) { ctx.moveTo(x * 0.5 * k, -5 * k); ctx.lineTo(x * k, 1 * k); } trait(ctx, k, 0.6);
    ctx.restore();
  },
  // La fourche du palefrenier, une touffe de foin piquée dessus, portée sur l'épaule.
  fourche(ctx, hx, hy, s, sol, k) {
    const tx = hx + s * 15 * k, ty = hy - 20 * k;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx - s * 8 * k, hy + 12 * k); ctx.lineTo(tx, ty); ctx.lineWidth = 3 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.lineWidth = 1.5 * k; ctx.strokeStyle = "#a0703e"; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(tx + s * 2 * k, ty - 2 * k, 6 * k, 4 * k, 0.4 * s, 0, Math.PI * 2); plein(ctx, "#d8c070", k, 1);
    ctx.beginPath(); for (const a of [-0.5, 0.1, 0.7]) { ctx.moveTo(tx + Math.cos(a) * 3 * k, ty - 3 * k + Math.sin(a) * 2 * k); ctx.lineTo(tx + Math.cos(a) * 8 * k * s, ty - 5 * k + Math.sin(a) * 3 * k); } ctx.lineWidth = 0.8 * k; ctx.strokeStyle = "#8a6a2a"; ctx.stroke();
  },
  seau(ctx, hx, hy, s, sol, k) { seau(ctx, hx, hy, k, false); },
  seauPlein(ctx, hx, hy, s, sol, k) { seau(ctx, hx, hy, k, true); },
  // Le télégramme : un pli jaune, cacheté, qu'il tient haut.
  lettre(ctx, hx, hy, s, sol, k, t) {
    const y = hy - 4 * k + Math.sin(t * 9) * 0.8 * k;
    feuille(ctx, hx + s * 2 * k, y, 9 * k, 6 * k, k, "#f2df9a", 2);
    ctx.beginPath(); ctx.arc(hx + s * 2 * k, y + 1 * k, 1.3 * k, 0, Math.PI * 2); plein(ctx, "#b5342b", k, 0.6);
  },
  // Le sac, au bout du bras : le courrier (bleu de poste) ou le grain (toile).
  sac(ctx, hx, hy, s, sol, k, t, c = "#c4b28a") {
    ctx.beginPath(); ctx.moveTo(hx - 2 * k, hy - 1 * k); ctx.lineTo(hx + 2 * k, hy - 1 * k); ctx.quadraticCurveTo(hx + 9 * k, hy + 6 * k, hx + 6 * k, hy + 15 * k);
    ctx.quadraticCurveTo(hx, hy + 18 * k, hx - 6 * k, hy + 15 * k); ctx.quadraticCurveTo(hx - 9 * k, hy + 6 * k, hx - 2 * k, hy - 1 * k); ctx.closePath(); plein(ctx, c, k);
    ctx.beginPath(); ctx.moveTo(hx - 3 * k, hy + 1.5 * k); ctx.lineTo(hx + 3 * k, hy + 1.5 * k); trait(ctx, k, 0.9);
  },
  courrier(ctx, hx, hy, s, sol, k, t) {
    OBJETS.sac(ctx, hx, hy, s, sol, k, t, "#55667a");
    ctx.beginPath(); ctx.roundRect(hx - 3.5 * k, hy + 7 * k, 7 * k, 4 * k, 0.6 * k); plein(ctx, "#e6dcc0", k, 0.6);
  },
  // Le marteau : il frappe, trois coups par seconde et demie, puis souffle un peu.
  marteau(ctx, hx, hy, s, sol, k, t) {
    const u = (t * 2.2) % 1, a = u < 0.7 ? -1.5 + 1.1 * Math.sin((u / 0.7) * Math.PI) : -1.5;
    ctx.save(); ctx.translate(hx, hy); ctx.scale(s, 1); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11 * k, 0); ctx.lineCap = "round"; ctx.lineWidth = 2.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.lineWidth = 1.2 * k; ctx.strokeStyle = "#9a6a3a"; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(9.5 * k, -2.6 * k, 3.6 * k, 5.2 * k, 0.6 * k); plein(ctx, "#4a4a50", k, 0.9);
    ctx.restore();
  },
  // L'affiche, plaquée haut contre le poteau, et le marteau qui la cloue.
  affiche(ctx, hx, hy, s, sol, k, t) {
    feuille(ctx, hx + s * 7 * k, hy - 13 * k, 13 * k, 17 * k, k, "#efe2c0", 4);
    ctx.font = `900 ${3.4 * k}px sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = ENCRE; ctx.fillText("WANTED", hx + s * 7 * k, hy - 18 * k);
    OBJETS.marteau(ctx, hx, hy, s, sol, k, t);
  },
  // Le chiffon, qui tourne en rond sur la vitre.
  chiffon(ctx, hx, hy, s, sol, k, t) {
    const x = hx + s * (3 + Math.cos(t * 3.6) * 2.4) * k, y = hy - (6 + Math.sin(t * 3.6) * 2.4) * k;
    ctx.beginPath(); ctx.moveTo(x - 3 * k, y - 2 * k); ctx.quadraticCurveTo(x, y - 4 * k, x + 3 * k, y - 1.5 * k); ctx.lineTo(x + 2 * k, y + 3.5 * k); ctx.quadraticCurveTo(x - 1 * k, y + 2 * k, x - 3.4 * k, y + 3 * k); ctx.closePath(); plein(ctx, "#e9e4d4", k, 1);
  },
  // Le mètre pliant du croque-mort, tendu devant lui, qui tremble un peu.
  metre(ctx, hx, hy, s, sol, k, t) {
    ctx.save(); ctx.translate(hx, hy - 2 * k); ctx.scale(s, 1); ctx.rotate(-0.25 + Math.sin(t * 1.3) * 0.08);
    ctx.beginPath(); ctx.rect(0, -1.3 * k, 28 * k, 2.6 * k); plein(ctx, "#e8c84a", k, 0.9);
    ctx.beginPath(); for (let x = 3; x < 28; x += 3) { ctx.moveTo(x * k, -1.3 * k); ctx.lineTo(x * k, (x % 6 ? -0.3 : 0.4) * k); } trait(ctx, k, 0.5);
    ctx.restore();
  },
  // La bible du prêcheur, levée au ciel à chaque verset.
  bible(ctx, hx, hy, s, sol, k, t) {
    const y = hy - (5 + Math.max(0, Math.sin(t * 1.4)) * 6) * k;
    ctx.beginPath(); ctx.roundRect(hx - 4 * k, y - 5.5 * k, 8 * k, 11 * k, 1 * k); plein(ctx, "#2a2025", k);
    ctx.beginPath(); ctx.moveTo(hx, y - 3 * k); ctx.lineTo(hx, y + 2.5 * k); ctx.moveTo(hx - 2 * k, y - 1.2 * k); ctx.lineTo(hx + 2 * k, y - 1.2 * k); ctx.lineWidth = 0.9 * k; ctx.strokeStyle = "#d9b347"; ctx.stroke();
  },
  // Le journal du crieur, brandi.
  journal(ctx, hx, hy, s, sol, k, t) { feuille(ctx, hx + s * 3 * k, hy - (6 + Math.abs(Math.sin(t * 5)) * 3) * k, 11 * k, 14 * k, k, "#ecebe2", 5); },
  // La sacoche du docteur, noire, son fermoir de laiton.
  sacoche(ctx, hx, hy, s, sol, k) {
    ctx.beginPath(); ctx.arc(hx, hy + 2.5 * k, 2.4 * k, Math.PI, 0); trait(ctx, k, 1);
    ctx.beginPath(); ctx.moveTo(hx - 6 * k, hy + 3 * k); ctx.lineTo(hx + 6 * k, hy + 3 * k); ctx.lineTo(hx + 5 * k, hy + 11 * k); ctx.lineTo(hx - 5 * k, hy + 11 * k); ctx.closePath(); plein(ctx, "#2b2224", k);
    ctx.beginPath(); ctx.rect(hx - 1.2 * k, hy + 3.4 * k, 2.4 * k, 1.8 * k); plein(ctx, "#d1a84a", k, 0.5);
  },
  // Le drap qu'elle pend à la corde, tenu à bout de bras ; le vent le gonfle un peu.
  drap(ctx, hx, hy, s, sol, k, t) {
    const x = hx + s * 4 * k, y = hy - 16 * k, g = Math.sin(t * 2.3) * 1.6 * k;
    ctx.beginPath(); ctx.moveTo(x - 9 * k, y); ctx.lineTo(x + 9 * k, y); ctx.quadraticCurveTo(x + 10 * k + g, y + 9 * k, x + 8 * k, y + 17 * k);
    ctx.quadraticCurveTo(x, y + 15 * k + g, x - 8 * k, y + 17 * k); ctx.quadraticCurveTo(x - 10 * k + g, y + 9 * k, x - 9 * k, y); ctx.closePath(); plein(ctx, "#f6f2ea", k, 1);
  },
  // Le panier de linge, sur la hanche.
  panier(ctx, hx, hy, s, sol, k) {
    ctx.beginPath(); ctx.ellipse(hx + s * 2 * k, hy + 1 * k, 7 * k, 3 * k, 0, Math.PI, 0); plein(ctx, "#f3efe4", k, 0.9);
    ctx.beginPath(); ctx.moveTo(hx + s * 2 * k - 7.5 * k, hy + 1 * k); ctx.lineTo(hx + s * 2 * k + 7.5 * k, hy + 1 * k); ctx.lineTo(hx + s * 2 * k + 6 * k, hy + 8 * k); ctx.lineTo(hx + s * 2 * k - 6 * k, hy + 8 * k); ctx.closePath(); plein(ctx, "#b98a4a", k);
    ctx.beginPath(); for (const yy of [3.4, 5.8]) { ctx.moveTo(hx + s * 2 * k - 7 * k, hy + yy * k); ctx.lineTo(hx + s * 2 * k + 7 * k, hy + yy * k); } trait(ctx, k, 0.6);
  },
  // Trois cartes en éventail.
  cartes(ctx, hx, hy, s, sol, k) {
    for (let i = -1; i <= 1; i += 1) {
      ctx.save(); ctx.translate(hx + s * 1.5 * k, hy - 2 * k); ctx.rotate(i * 0.32);
      ctx.beginPath(); ctx.roundRect(-2.3 * k, -7 * k, 4.6 * k, 6.6 * k, 0.6 * k); plein(ctx, "#fbf7ee", k, 0.8);
      ctx.beginPath(); ctx.arc(0, -4.2 * k, 0.9 * k, 0, Math.PI * 2); ctx.fillStyle = i ? "#b5342b" : ENCRE; ctx.fill();
      ctx.restore();
    }
  },
  // Le damier, sous le bras, pour aller jouer.
  damier(ctx, hx, hy, s, sol, k) {
    const x = hx - 5 * k, y = hy - 2 * k, c = 2.2 * k;
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) { ctx.fillStyle = (i + j) % 2 ? "#2a1e18" : "#d9c39a"; ctx.fillRect(x + i * c, y + j * c, c, c); }
    ctx.beginPath(); ctx.rect(x, y, 4 * c, 4 * c); trait(ctx, k, 1);
  },
};
// Ce qu'on a en main : son nom (OBJETS), ou rien.
// L'œuf n'a pas de mains : il tient les choses contre son flanc, du côté où il regarde (art.js : quarante de large, quarante-six de haut, sur six de pieds).
function objetEnMain(ctx, person, objet, now, sol, milieu, k) {
  const f = OBJETS[objet], s = person.anim.turn >= 0 ? 1 : -1;
  let main = person.anim.hand;
  if (!main || main.at !== now) main = (person.look.p || 0) === 0 ? { x: milieu + s * 18 * k, y: sol - 22 * k } : null;
  if (!f || !main) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineJoin = "round";
  // Un peu plus grand que nature : on doit le lire de loin.
  f(ctx, main.x, main.y, s, sol, k * 1.25, now / 1000);
  ctx.restore();
}

/* ---------------------------------------------------------------------------------------- au piano
   Le pianiste qui joue (pianistes.js, gesteAuPiano ; perso.js dit où tombe le clavier sur la toile) : deux bras qui vont du buste aux touches, et des mains
   qui frappent les notes qu'on entend, à leur instant ; le buste qui balance, la tête qui marque le temps, et de temps en temps un regard à la salle.
   L'œuf n'a que des moignons de bras, qu'il garde contre lui assis : on lui dessine ses bras de pianiste, du même trait. Celui qui est du côté de la salle
   passe devant le corps, l'autre derrière ; si le clavier est derrière lui (vu de dos), les deux passent derrière.
   L'habituel tape : il lève haut, frappe sec, sautille sur chaque temps. Le professeur garde les mains basses et souples, et balance doucement. */
function brasDePianiste(ctx, c, sx, sy, hx, hy, coup, manche) {
  const { shade } = window.WorldArt;
  ctx.lineCap = ctx.lineJoin = "round";
  const mx = (sx + hx) / 2, my = Math.max(sy, hy) + 1.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, hx, hy);
  ctx.lineWidth = 9.4;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  ctx.lineWidth = 6.4;
  ctx.strokeStyle = shade(c, -0.12);
  ctx.stroke();
  if (manche) {
    // Le fixe-manches du professeur : un brassard rouge, au tiers du bras.
    const u = 0.38, bx = (1 - u) * (1 - u) * sx + 2 * u * (1 - u) * mx + u * u * hx, by = (1 - u) * (1 - u) * sy + 2 * u * (1 - u) * my + u * u * hy;
    const ax = hx - sx, ay = hy - sy, l = Math.hypot(ax, ay) || 1;
    ctx.beginPath();
    ctx.moveTo(bx - (ay / l) * 3.4, by + (ax / l) * 3.4);
    ctx.lineTo(bx + (ay / l) * 3.4, by - (ax / l) * 3.4);
    ctx.lineWidth = 3.6;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = manche;
    ctx.stroke();
  }
  // La main : écrasée un instant sur la touche.
  ctx.beginPath();
  ctx.ellipse(hx, hy, 5 + coup * 0.9, 4 * (1 - 0.28 * coup), 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(c, 0.1);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
}
function auPiano(ctx, person, tenue, now, jeu, dessiner) {
  const c = window.WorldArt.COLORS[person.look.c]?.body || "#50d2a0";
  const turn0 = person.anim.turn;
  // Le côté du clavier à l'écran (perso.js) : il y regarde ; un regard à la salle le tourne vers nous.
  const ecran = jeu.ecran || [{ dx: -24, derriere: 0 }, { dx: -24, derriere: 0 }];
  const s = Math.sign(ecran[0].dx + ecran[1].dx) || (turn0 >= 0 ? 1 : -1);
  person.anim.turn = s * (1 - 0.9 * jeu.regard);
  const saut = jeu.lourd ? 2.4 * jeu.tete : 0.9 * jeu.tete;
  ctx.save();
  ctx.rotate(s * (jeu.balance + (jeu.lourd ? 0.05 : 0.03)));
  ctx.translate(0, -saut);
  // Les deux bras partent du flanc, sous la bouche (l'œuf est tout en tête : plus haut, ils lui passaient devant les yeux), du côté du clavier.
  const bras = jeu.mains.map((m, i) => {
    const e = ecran[i];
    const leve = (jeu.lourd ? 9 : 4.5) * m.haut;
    const hx = Math.max(-36, Math.min(36, e.dx)) + (i ? 2.5 : -2.5) * s, hy = -2.5 - leve + saut;
    return { hx, hy, sx: s * 12.5 + (i ? 1.5 : -1.5) * s, sy: -9.5 + (i ? 0.8 : -0.8), coup: m.coup, derriere: e.derriere > 0.35 };
  });
  // La main de la salle passe devant ; c'est la droite si le clavier est à gauche (on voit son flanc droit), sinon la gauche.
  const devant = s < 0 ? 1 : 0;
  for (const [i, b] of bras.entries()) if (b.derriere || i !== devant) brasDePianiste(ctx, c, b.sx, b.sy, b.hx, b.hy, b.coup, tenue.fixeManches);
  dessiner();
  const b = bras[devant];
  if (!b.derriere) brasDePianiste(ctx, c, b.sx, b.sy, b.hx, b.hy, b.coup, tenue.fixeManches);
  ctx.restore();
  person.anim.turn = turn0;
}
// Dessiner un passant avec ce que son apparence du 2D n'a pas : le temps du dessin, la tête qui passe par parts.js s'habille aussi. objet : ce qu'il a en main (OBJETS).
// jeu : il est au piano et joue (voir auPiano).
export function dessinerHabille(ctx, person, tenue, now, allumee = false, objet = null, jeu = null) {
  const Pt = window.WorldParts;
  const k = Math.abs(ctx.getTransform().a), sol = ctx.getTransform().f, milieu = ctx.getTransform().e;
  const dessiner = () => {
    if (!Pt || !(tenue.cowboy || tenue.etoile || tenue.pipe || tenue.melon)) window.WorldArt.drawCharacter(ctx, person, 0, 0, now);
    else {
      const front = Pt.front, p = person.look.p || 0, turn = person.anim.turn;
      Pt.front = (c, s, H, col) => { front(c, s, H, col); habiller(c, s, H, tenue, p, turn, allumee); };
      try { window.WorldArt.drawCharacter(ctx, person, 0, 0, now); } finally { Pt.front = front; }
    }
  };
  if (jeu) auPiano(ctx, person, tenue, now, jeu, dessiner);
  else dessiner();
  // persos.js retient où est la main (anim.hand, en pixels de la toile) ; l'œuf n'en dit rien, il n'a pas de lanterne.
  const main = person.anim.hand;
  if (allumee && main && main.at === now && person.look.p !== 7) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    lanterne(ctx, main.x, main.y, k * 0.95);
    ctx.restore();
  }
  if (objet) objetEnMain(ctx, person, objet, now, sol, milieu, k);
}
