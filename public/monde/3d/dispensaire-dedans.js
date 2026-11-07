/* Armadillo en 3D — les meubles du dispensaire, qu'on ne trouve nulle part ailleurs (interieurs-plan.js pour leur place, interieurs.js pour la pièce).
   Le mur de gauche en entrant est celui du vrai (capture 54) : une grande réclame rouge, un établi chargé de flacons, de boîtes et de couvertures pliées,
   des caisses et une malle dessous, le comptoir où le médecin pose sa sacoche, et dans l'angle son secrétaire, la machine à écrire et la lampe verte.
   La réclame est à nous : le tonique du docteur James, qui remet l'œuf d'aplomb, dessiné à l'encre sur le rouge, comme les réclames du temps.
   La cloison qui ferme l'annexe est un meuble à part : elle a ses propres matières, et s'efface seule quand elle cache le perso, comme un mur. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { atelier } from "./pieces.js";

// Ce qui s'accroche à un mur, et part avec lui quand il s'efface (interieurs.js, murDe).
export const MURAUX_DISPENSAIRE = ["reclame", "portePleine"];

const FIOLE = new THREE.CylinderGeometry(0.04, 0.045, 0.2, 8);
const GOULOT = new THREE.CylinderGeometry(0.016, 0.02, 0.06, 6);
const POT = new THREE.CylinderGeometry(0.07, 0.07, 0.11, 10);
const LETTRES = 'Rockwell, "Rockwell Nova", Georgia, "Times New Roman", serif';

// La réclame : un œuf docteur, haut-de-forme et lorgnon, qui tient sa sacoche à croix, au milieu de ses instruments. Tout est à l'encre, sur le rouge.
let peintureReclame = null;
function dessinReclame() {
  if (peintureReclame) return peintureReclame;
  peintureReclame = K.peinture(600, 800, (g, W, H) => {
    const encre = "#2a120c", creme = "#f2dfb4", rouge = "#b3261d";
    g.fillStyle = rouge;
    g.fillRect(0, 0, W, H);
    // Un rouge d'imprimerie : plus sombre sur les bords, le papier un peu passé.
    const v = g.createRadialGradient(W / 2, H * 0.45, W * 0.2, W / 2, H / 2, W * 0.85);
    v.addColorStop(0, "rgba(255, 210, 160, 0.10)");
    v.addColorStop(1, "rgba(60, 0, 0, 0.35)");
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = encre;
    g.lineWidth = 6;
    g.strokeRect(16, 16, W - 32, H - 32);
    const texte = (t, y, taille, couleur = creme, poids = 700) => {
      g.font = `${poids} ${taille}px ${LETTRES}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = taille * 0.14;
      g.strokeStyle = encre;
      g.strokeText(t, W / 2, y, W - 70);
      g.fillStyle = couleur;
      g.fillText(t, W / 2, y, W - 70);
    };
    texte("TONIQUE", 84, 92);
    texte("du Docteur SKY JAMES", 150, 36);
    g.fillStyle = encre;
    g.lineCap = "round";
    // Les instruments, en silhouettes autour du docteur.
    const seringue = (x, y, a, l) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillRect(-l / 2, -9, l * 0.62, 18);
      g.fillRect(l * 0.12, -3, l * 0.3, 6);
      g.fillRect(-l / 2 - 22, -2, 22, 4);
      g.fillRect(l * 0.42, -14, 8, 28);
      g.beginPath(); g.arc(l * 0.5 + 6, 0, 8, 0, Math.PI * 2); g.fill();
      g.restore();
    };
    const ciseaux = (x, y, a) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.lineWidth = 6; g.strokeStyle = encre;
      for (const s of [-1, 1]) { g.beginPath(); g.arc(-34, s * 12, 11, 0, Math.PI * 2); g.stroke(); }
      g.beginPath(); g.moveTo(-24, -8); g.lineTo(48, 6); g.lineTo(-24, 8); g.lineTo(48, -6); g.closePath(); g.fill();
      g.restore();
    };
    const flacon = (x, y, s) => {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.lineTo(18, -44); g.quadraticCurveTo(18, -56, 7, -60); g.lineTo(7, -74); g.lineTo(-7, -74); g.lineTo(-7, -60); g.quadraticCurveTo(-18, -56, -18, -44); g.closePath(); g.fill();
      g.fillStyle = creme; g.fillRect(-12, -38, 24, 18); g.fillStyle = encre;
      g.restore();
    };
    seringue(118, 260, -0.9, 120);
    seringue(486, 300, 0.9, 110);
    ciseaux(110, 470, -1.2);
    ciseaux(492, 520, 1.9);
    flacon(96, 380, 1.1);
    flacon(508, 420, 1);
    flacon(470, 230, 0.8);
    // Une pince, un stéthoscope.
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(150, 600); g.lineTo(108, 520); g.moveTo(150, 600); g.lineTo(128, 516); g.stroke();
    g.beginPath(); g.arc(470, 640, 30, Math.PI * 0.1, Math.PI * 1.1); g.stroke();
    g.beginPath(); g.arc(440, 650, 9, 0, Math.PI * 2); g.fill();
    // Le docteur : un œuf en redingote, son haut-de-forme, son lorgnon et sa moustache.
    const cx = W / 2, cy = 430;
    g.fillStyle = creme;
    g.beginPath(); g.ellipse(cx, cy, 108, 136, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8; g.strokeStyle = encre; g.stroke();
    // La redingote, ouverte sur le ventre.
    g.fillStyle = encre;
    g.beginPath(); g.moveTo(cx - 104, cy + 20); g.quadraticCurveTo(cx - 70, cy + 150, cx - 20, cy + 134); g.lineTo(cx - 34, cy + 10); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 104, cy + 20); g.quadraticCurveTo(cx + 70, cy + 150, cx + 20, cy + 134); g.lineTo(cx + 34, cy + 10); g.closePath(); g.fill();
    // Le chapeau.
    g.fillRect(cx - 62, cy - 196, 124, 78);
    g.fillRect(cx - 96, cy - 128, 192, 16);
    g.fillStyle = rouge; g.fillRect(cx - 62, cy - 140, 124, 10);
    // Les yeux, le lorgnon, la moustache, le sourire.
    g.fillStyle = encre;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 34, cy - 54, 9, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = 4; g.beginPath(); g.arc(cx + 34, cy - 54, 22, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx + 56, cy - 50); g.quadraticCurveTo(cx + 70, cy - 10, cx + 50, cy + 20); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - 22); g.quadraticCurveTo(cx - 30, cy - 34, cx - 56, cy - 14); g.quadraticCurveTo(cx - 30, cy - 22, cx, cy - 10); g.quadraticCurveTo(cx + 30, cy - 22, cx + 56, cy - 14); g.quadraticCurveTo(cx + 30, cy - 34, cx, cy - 22); g.fill();
    g.lineWidth = 5; g.beginPath(); g.arc(cx, cy - 4, 26, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
    // Les pieds.
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 44, cy + 140, 34, 14, 0, 0, Math.PI * 2); g.fill(); }
    // La sacoche à croix, tenue devant lui.
    g.fillStyle = "#6b3a22";
    g.beginPath(); g.moveTo(cx - 70, cy + 30); g.lineTo(cx + 70, cy + 30); g.lineTo(cx + 84, cy + 104); g.lineTo(cx - 84, cy + 104); g.closePath(); g.fill();
    g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(cx, cy + 30, 26, Math.PI, 0); g.stroke();
    g.fillStyle = creme; g.fillRect(cx - 9, cy + 46, 18, 46); g.fillRect(cx - 23, cy + 60, 46, 18);
    texte("Remet l'œuf d'aplomb !", 664, 40);
    texte("LA MERVEILLE DU SIÈCLE NOUVEAU", 724, 26);
  });
  return peintureReclame;
}

/* Les meubles, à ajouter à ceux de interieurs.js. ctx : l'atelier de la pièce (A), sa scène, ses occultants, et de quoi y poser une lampe. */
export function meublesDispensaire({ A, scene, occultants, ajouteLampe, p }) {
  const { m, boite, poutre } = A;
  /* Peu de matières : une fois la pièce fondue (K.fusionner), chacune est un appel de dessin. Deux bois, un cuir, un fer, un laiton, un blanc, trois verres. */
  const laiton = A.uni("#c9a24a"), fer = A.uni("#2a2725"), blanc = A.uni("#ece3cf"), cuir = A.uni("#652c1f");
  const sombre = A.bois("#4a2e1d", { debout: true, nb: 5 }), plat = A.bois("#5b3a24", { nb: 3 });
  // Les flacons du docteur : bruns, ambrés, verts ; leurs bouchons de liège.
  const verres = [A.uni("#5a2e14"), A.uni("#8a5420"), A.uni("#2f4f34")], liege = A.uni("#b58a5a");
  const flacon = (parent, x, y, z, k, s = 1) => {
    const f = new THREE.Mesh(FIOLE, verres[k % verres.length]);
    f.position.set(x, y + 0.1 * s, z);
    f.scale.setScalar(s);
    f.castShadow = true;
    parent.add(f);
    const c = new THREE.Mesh(GOULOT, liege);
    c.position.set(x, y + 0.23 * s, z);
    c.scale.setScalar(s);
    parent.add(c);
    // L'étiquette, crème, sur le devant.
    boite(0.05 * s, 0.07 * s, 0.004, blanc, parent, null).position.set(x, y + 0.09 * s, z + 0.045 * s);
  };
  let s0 = 71;
  const q = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
  return {
    // La grande réclame rouge, punaisée au mur ; son papier fait un léger gondolement, des clous aux coins.
    reclame(g, e, me) {
      const w = me.w ?? e.w, h = e.h, y = me.y ?? 1.3;
      const affiche = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 4), K.toon("#ffffff", { map: dessinReclame(), garde: 1, pied: 0 }));
      const pos = affiche.geometry.attributes.position;
      for (let k = 0; k < pos.count; k += 1) pos.setZ(k, 0.012 * Math.sin((pos.getY(k) / h + 0.5) * Math.PI * 2));
      affiche.geometry.computeVertexNormals();
      affiche.position.set(0, y + h / 2, 0.035);
      g.add(affiche);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.03, 0.03, 0.02, fer, g, null).position.set(sx * (w / 2 - 0.04), y + h / 2 + sy * (h / 2 - 0.04), 0.05);
    },
    /* L'établi contre le mur, à hauteur de hanche : un long plateau sur ses pieds et son tablier, chargé de flacons, de boîtes de pilules,
       d'un pot de pommade, d'une pile de couvertures à carreaux pliées et d'un livre. Les caisses et la malle se rangent dessous. */
    etabli(g, e) {
      boite(e.w, 0.06, e.d, plat, g).position.set(0, e.h - 0.03, 0);
      boite(e.w, 0.14, 0.04, sombre, g, m.encre, 0.008).position.set(0, e.h - 0.13, e.d / 2 - 0.03);
      boite(e.w, 0.12, 0.04, sombre, g, null).position.set(0, e.h + 0.06, -e.d / 2 + 0.02);
      const n = Math.max(2, Math.round(e.w / 1.15));
      for (let k = 0; k <= n; k += 1) boite(0.07, e.h - 0.06, 0.07, sombre, g, m.encre, 0.008).position.set(-e.w / 2 + 0.05 + ((e.w - 0.1) * k) / n, (e.h - 0.06) / 2, e.d / 2 - 0.08);
      const y = e.h;
      // De gauche à droite, vu de la pièce (+x du repère) : des flacons serrés, la pile de couvertures, les boîtes de pilules, d'autres flacons, un livre.
      for (let x = -e.w / 2 + 0.12; x < -e.w / 2 + 1.25; x += 0.11) if (q() > 0.15) flacon(g, x, y, -0.06 + q() * 0.14, Math.floor(q() * 4), 0.85 + q() * 0.5);
      const plaid = [A.uni("#b79a72"), A.uni("#8b5e44")];
      for (let k = 0; k < 4; k += 1) boite(0.5, 0.075, 0.36, plaid[k % 2], g, m.encre, 0.006).position.set(-e.w / 2 + 1.6 + (q() - 0.5) * 0.04, y + 0.04 + k * 0.075, -0.04);
      const carton = A.uni("#d9d3c0"), bandeau = A.uni("#4f6f95");
      for (let k = 0; k < 7; k += 1) {
        const x = -e.w / 2 + 2.05 + (k % 4) * 0.2, haut = Math.floor(k / 4);
        boite(0.18, 0.08, 0.12, carton, g, m.encre, 0.005).position.set(x, y + 0.04 + haut * 0.085, 0.02);
        boite(0.181, 0.025, 0.121, bandeau, g, null).position.set(x, y + 0.04 + haut * 0.085, 0.02);
      }
      for (const [x, z] of [[0.5, 0.05], [1.4, -0.08]]) {
        const pot = new THREE.Mesh(POT, blanc);
        pot.position.set(x, y + 0.055, z);
        g.add(pot);
      }
      for (let x = 0.75; x < 1.3; x += 0.1) flacon(g, x, y, (q() - 0.5) * 0.12, Math.floor(q() * 4), 0.9 + q() * 0.4);
      boite(0.32, 0.06, 0.24, bandeau, g, m.encre, 0.006).position.set(1.75, y + 0.03, 0.02);
      for (let x = 1.95; x < e.w / 2 - 0.1; x += 0.13) if (q() > 0.3) flacon(g, x, y, (q() - 0.5) * 0.14, Math.floor(q() * 4), 0.8 + q() * 0.4);
    },
    // La malle cerclée de fer, sur sa caisse : un couvercle bombé, des coins et des bandes, la serrure de laiton.
    malle(g, e) {
      const hc = 0.42, w = e.w, d = e.d;
      boite(w - 0.02, hc, d, A.bois("#7a5634", { nb: 3 }), g).position.y = hc / 2;
      boite(w - 0.04, 0.06, d + 0.01, fer, g, null).position.y = hc * 0.5;
      const toile = A.bois("#8a7458", { nb: 4 }), hm = e.h - hc - 0.16;
      boite(w - 0.1, hm, d - 0.08, toile, g).position.y = hc + hm / 2;
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, w - 0.1, 14, 1, false, 0, Math.PI), toile);
      dome.rotation.z = Math.PI / 2;
      dome.scale.set(0.32, 1, (d - 0.08) / 1);
      dome.position.y = hc + hm;
      dome.castShadow = true;
      g.add(dome);
      for (const x of [-0.3, 0, 0.3].map((t) => t * (w - 0.1))) {
        boite(0.05, hm + 0.01, d - 0.06, fer, g, null).position.set(x, hc + hm / 2, 0);
      }
      for (const y of [hc + 0.04, hc + hm - 0.03]) boite(w - 0.08, 0.04, d - 0.06, fer, g, null).position.y = y;
      boite(0.08, 0.1, 0.02, laiton, g, null).position.set(0, hc + hm - 0.04, (d - 0.08) / 2 + 0.01);
    },
    /* Le comptoir du médecin : un bloc de planches sombres, des panneaux en relief sur sa face, un plateau qui déborde. Dessus, sa sacoche de cuir,
       ouverte sur sa monture de laiton, quelques flacons, un mortier et son pilon, le registre. */
    comptoirSoins(g, e) {
      boite(e.w, e.h - 0.08, e.d - 0.08, sombre, g).position.set(0, (e.h - 0.08) / 2, -0.02);
      const n = Math.max(2, Math.round(e.w / 0.8));
      for (let k = 0; k < n; k += 1) boite(e.w / n - 0.16, e.h * 0.6, 0.03, plat, g, m.encre, 0.006).position.set(-e.w / 2 + (k + 0.5) * (e.w / n), e.h * 0.46, e.d / 2 - 0.05);
      boite(e.w + 0.08, 0.06, e.d + 0.06, plat, g).position.y = e.h - 0.03;
      boite(e.w, 0.1, 0.03, sombre, g, null).position.set(0, 0.05, e.d / 2 - 0.04);
      // La sacoche : un corps de cuir gonflé, sa monture et sa poignée.
            const sac = new THREE.Group();
      sac.position.set(0.55, e.h, 0.02);
      sac.rotation.y = 0.25;
      g.add(sac);
      const ventre = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 12), cuir);
      ventre.rotation.z = Math.PI / 2;
      ventre.scale.set(1, 1, 0.78);
      ventre.position.y = 0.17;
      ventre.castShadow = true;
      sac.add(ventre);
      boite(0.48, 0.05, 0.27, cuir, sac, null).position.y = 0.025;
      boite(0.46, 0.03, 0.05, laiton, sac, null).position.y = 0.345;
      const anse = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 5, 12, Math.PI), fer);
      anse.position.y = 0.35;
      sac.add(anse);
      boite(0.05, 0.07, 0.01, laiton, sac, null).position.set(0, 0.28, 0.14);
      for (let k = 0; k < 5; k += 1) flacon(g, -1 + k * 0.13, e.h, (k % 2) * 0.1 - 0.05, k);
      const mortier = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.1, 10), blanc);
      mortier.position.set(-0.25, e.h + 0.05, 0);
      g.add(mortier);
      poutre([-0.25, e.h + 0.05, 0], [-0.2, e.h + 0.17, 0.06], 0.025, 0.025, blanc, g, null);
      boite(0.3, 0.05, 0.22, cuir, g, m.encre, 0.006).position.set(-0.75, e.h + 0.025, 0.1);
    },
    /* Le secrétaire à cylindre, dans l'angle : deux caissons à tiroirs, le plateau, et derrière, les casiers sous leur cylindre relevé, pleins de papiers.
       Sur le plateau, la machine à écrire et sa feuille ; sur le dessus, la lampe à abat-jour vert, qui éclaire le coin. */
    secretaire(g, e) {
      const bois = sombre;
      const yp = 0.78;
      boite(e.w, 0.05, e.d, plat, g).position.y = yp - 0.025;
      for (const s of [-1, 1]) {
        boite(0.46, yp - 0.05, e.d - 0.04, bois, g).position.set((s * (e.w - 0.46)) / 2, (yp - 0.05) / 2, 0);
        for (const y of [0.16, 0.38, 0.6]) {
          boite(0.4, 0.17, 0.02, plat, g, m.encre, 0.005).position.set((s * (e.w - 0.46)) / 2, y, e.d / 2 - 0.01);
          boite(0.06, 0.02, 0.02, laiton, g, null).position.set((s * (e.w - 0.46)) / 2, y, e.d / 2 + 0.01);
        }
      }
      // Les casiers, au fond, et le cylindre roulé au-dessus.
      const hc = e.h - yp, zc = -e.d / 2 + 0.17;
      boite(e.w, hc, 0.04, bois, g).position.set(0, yp + hc / 2, -e.d / 2 + 0.02);
      for (const s of [-1, 1]) boite(0.04, hc, 0.34, bois, g, null).position.set((s * (e.w - 0.04)) / 2, yp + hc / 2, zc);
      for (let k = 1; k < 6; k += 1) boite(0.02, hc * 0.7, 0.3, bois, g, null).position.set(-e.w / 2 + (k * e.w) / 6, yp + hc * 0.35, zc);
      boite(e.w, 0.02, 0.3, bois, g, null).position.set(0, yp + hc * 0.36, zc);
      boite(e.w, 0.03, 0.34, bois, g, null).position.set(0, yp + hc * 0.71, zc);
      for (let k = 0; k < 6; k += 1) if (k !== 2) boite(0.16, 0.12, 0.2, blanc, g, null).position.set(-e.w / 2 + (k + 0.5) * (e.w / 6), yp + 0.07 + (k % 2) * 0.24, zc + 0.02);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, e.w, 12, 1, true, -Math.PI / 2, Math.PI / 2), bois);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(0, e.h - 0.3, -e.d / 2 + 0.34);
      g.add(cyl);
      boite(e.w + 0.04, 0.04, 0.38, plat, g).position.set(0, e.h + 0.01, -e.d / 2 + 0.19);
      // La machine à écrire : son bâti noir, ses rangs de touches, le rouleau et la feuille.
      const noir = fer;
      const mach = new THREE.Group();
      mach.position.set(0.22, yp, 0.12);
      mach.rotation.y = -0.12;
      g.add(mach);
      boite(0.38, 0.08, 0.3, noir, mach).position.y = 0.04;
      boite(0.3, 0.12, 0.12, noir, mach, null).position.set(0, 0.1, -0.08);
      const rouleau = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 8), noir);
      rouleau.rotation.z = Math.PI / 2;
      rouleau.position.set(0, 0.18, -0.1);
      mach.add(rouleau);
      boite(0.21, 0.24, 0.005, blanc, mach, null).position.set(0, 0.3, -0.12);
      for (let r = 0; r < 4; r += 1) for (let k = 0; k < 8; k += 1) boite(0.025, 0.012, 0.025, blanc, mach, null).position.set(-0.13 + k * 0.037 + (r % 2) * 0.015, 0.085 + r * 0.012, 0.11 - r * 0.035);
      boite(0.32, 0.015, 0.42, blanc, g, null).position.set(-0.4, yp + 0.008, 0.08);
      // La lampe de bureau : un pied de laiton, l'abat-jour de verre vert.
      const yl = e.h + 0.03, xl = -e.w / 2 + 0.3, zl = -e.d / 2 + 0.2;
      const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.07, 0.34, 8), laiton);
      pied.position.set(xl, yl + 0.17, zl);
      g.add(pied);
      const abat = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.13, 10, 1, true), A.uni("#2f6a50"));
      abat.material.side = THREE.DoubleSide;
      abat.position.set(xl, yl + 0.4, zl);
      g.add(abat);
      const ampoule = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), A.lampe);
      ampoule.position.set(xl, yl + 0.37, zl);
      g.add(ampoule);
      const halo = K.lueur("rgba(255, 220, 150, 0.85)", 0.9);
      halo.position.set(xl, yl + 0.36, zl);
      halo.userData.vivant = true;
      g.add(halo);
      ajouteLampe(g, xl, yl + 0.3, zl + 0.1, { r: 4.5, c: [1, 0.8, 0.5], i: 1.7, phase: 4 });
    },
    // Une table d'examen : un caisson de bois, son matelas de cuir rembourré, la tête relevée, un drap plié au pied.
    examen(g, e) {
      boite(e.w - 0.08, e.h - 0.14, e.d - 0.1, sombre, g).position.y = (e.h - 0.14) / 2;
      boite(e.w, 0.04, e.d, plat, g).position.y = e.h - 0.12;
      boite(e.w - 0.04, 0.1, e.d * 0.68, cuir, g, m.encre, 0.01).position.set(0, e.h - 0.05, e.d * 0.15);
      const tete = boite(e.w - 0.04, 0.1, e.d * 0.3, cuir, g, m.encre, 0.01);
      tete.position.set(0, e.h + 0.04, -e.d * 0.33);
      tete.rotation.x = 0.3;
      boite(e.w * 0.7, 0.06, 0.32, blanc, g, m.encre, 0.006).position.set(0, e.h + 0.03, e.d * 0.38);
    },
    // La cuvette du médecin : un petit meuble, son dessus de marbre, la cuvette et le broc, la serviette.
    lavabo(g, e) {
      boite(e.w, e.h - 0.05, e.d, sombre, g).position.y = (e.h - 0.05) / 2;
      boite(e.w + 0.04, 0.05, e.d + 0.03, blanc, g).position.y = e.h - 0.025;
      const cuvette = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.1, 14), blanc);
      cuvette.position.set(-0.08, e.h + 0.05, 0.02);
      g.add(cuvette);
      const broc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 10), blanc);
      broc.position.set(0.26, e.h + 0.13, -0.05);
      g.add(broc);
      boite(0.04, 0.3, 0.02, blanc, g, null).position.set(e.w / 2 + 0.01, e.h - 0.2, 0.05);
      boite(0.02, 0.36, 0.2, blanc, g, null).position.set(e.w / 2 + 0.02, e.h - 0.24, 0.05);
    },
    // Une porte fermée, contre un mur : son cadre, son battant à panneaux, sa poignée. On ne l'ouvre pas.
    portePleine(g, e) {
      const h = e.h, w = e.w;
      for (const s of [-1, 1]) boite(0.12, h + 0.1, 0.06, plat, g).position.set(s * (w / 2 + 0.06), (h + 0.1) / 2, 0.03);
      boite(w + 0.36, 0.14, 0.07, plat, g).position.set(0, h + 0.1, 0.035);
      boite(w, h, 0.04, sombre, g, m.encre, 0.008).position.set(0, h / 2, 0.02);
      for (const y of [0.55, 1.6]) boite(w - 0.24, 0.7, 0.02, plat, g, null).position.set(0, y, 0.05);
      boite(0.05, 0.05, 0.05, laiton, g, null).position.set(w / 2 - 0.12, 1.05, 0.07);
    },
    /* La cloison entre la pièce du docteur et la salle de soins : enduite comme les murs, avec leur lambris, des deux côtés. porte : le bout, -1 ou 1, qui borde
       le passage (son chambranle) ; linteau : la longueur du linteau au-dessus du passage, depuis ce bout. Elle a son groupe et ses matières : quand elle cache
       le perso, elle se coupe comme un mur (scene.js, efface), sans emporter les meubles. */
    cloison(g, e, me) {
      g.updateMatrixWorld(true);
      const gc = new THREE.Group();
      gc.position.copy(g.position);
      gc.quaternion.copy(g.quaternion);
      scene.add(gc);
      const B = atelier(gc, { texture: p.mur.texture, mur: p.mur.haut || p.mur.couleur, clair: "#b98a54", plancher: p.sol, sombre: "#54392a", toit: "#5e4a3e", base: p.mur.base || "#6d4a30", bois: "#6f4a2e" });
      const { w, d: ep } = e, h = p.h, s = me.porte ?? 0, lin = me.linteau ?? 0;
      B.boite(w, h, ep, B.m.mur, gc, B.m.encre, 0.01).position.y = h / 2;
      for (const f of [-1, 1]) {
        B.boite(w, 0.85, 0.03, B.m.base, gc, B.m.encre, 0.006).position.set(0, 0.42, f * (ep / 2 + 0.015));
        B.boite(w, 0.08, 0.05, B.m.clair, gc, B.m.encre, 0.006).position.set(0, 0.88, f * (ep / 2 + 0.02));
        B.boite(w + lin, 0.12, 0.05, B.m.clair, gc, B.m.encre, 0.006).position.set((s * lin) / 2, h - 0.06, f * (ep / 2 + 0.02));
      }
      if (s) {
        // Le chambranle du passage, et le linteau au-dessus, avec son cadre.
        B.boite(0.12, 2.5, ep + 0.1, B.m.clair, gc).position.set((s * (w - 0.12)) / 2, 1.25, 0);
        if (lin) {
          B.boite(lin, h - 2.42, ep, B.m.mur, gc, B.m.encre, 0.01).position.set(s * (w / 2 + lin / 2), (h + 2.42) / 2, 0);
          B.boite(lin + 0.12, 0.14, ep + 0.1, B.m.clair, gc).position.set(s * (w / 2 + lin / 2) - (s * 0.06), 2.45, 0);
        }
      }
      K.fusionner(gc);
      // Son contour, dans la pièce : la cloison et son linteau.
      const a = s * lin >= 0 ? -w / 2 : -w / 2 + s * lin, b = s * lin >= 0 ? w / 2 + s * lin : w / 2;
      const coins = [[a, -ep / 2], [b, -ep / 2], [b, ep / 2], [a, ep / 2]].map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(gc.matrixWorld));
      const o = { groupe: gc, poly: coins.map((v) => [v.x, v.z]), h, opacite: 1, vise: 1, matieres: [] };
      gc.traverse((c) => { if (c.isMesh && c.material?.userData?.g && !o.matieres.includes(c.material)) o.matieres.push(c.material); });
      for (const mt of o.matieres) mt.userData.transparente = mt.transparent;
      occultants.push(o);
    },
  };
}
