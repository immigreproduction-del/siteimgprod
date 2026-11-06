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
  "le prisonnier": { look: { p: 0, c: 10, e: 1, a: 7 }, cowboy: "noir" },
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
// Dessiner un passant avec ce que son apparence du 2D n'a pas : le temps du dessin, la tête qui passe par parts.js s'habille aussi.
export function dessinerHabille(ctx, person, tenue, now, allumee = false) {
  const Pt = window.WorldParts;
  const k = Math.abs(ctx.getTransform().a);
  if (!Pt || !(tenue.cowboy || tenue.etoile || tenue.pipe)) window.WorldArt.drawCharacter(ctx, person, 0, 0, now);
  else {
    const front = Pt.front, p = person.look.p || 0, turn = person.anim.turn;
    Pt.front = (c, s, H, col) => { front(c, s, H, col); habiller(c, s, H, tenue, p, turn, allumee); };
    try { window.WorldArt.drawCharacter(ctx, person, 0, 0, now); } finally { Pt.front = front; }
  }
  // persos.js retient où est la main (anim.hand, en pixels de la toile) ; l'œuf n'en dit rien, il n'a pas de lanterne.
  const main = person.anim.hand;
  if (allumee && main && main.at === now && person.look.p !== 7) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    lanterne(ctx, main.x, main.y, k * 0.95);
    ctx.restore();
  }
}
