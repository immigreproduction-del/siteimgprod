/* Armadillo en 3D — les intérieurs, tels qu'on les voit. Chaque pièce est une scène à part, construite la première fois qu'on y entre et gardée ensuite.
   La pièce n'a pas de plafond et ses murs s'effacent devant la caméra : on regarde une maison de poupée, le même dessin que dehors. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { atelier, geoBarreau, MONDE } from "./pieces.js";
import { creerFigurant } from "./perso.js";
import { prepare, solSous } from "./physique.js";
import { emprise, limitesPiece, solidesPiece, PIECES, mursPiece, murDe as murLePlusProche, ouverturesPiece } from "./interieurs-plan.js";
import { presence, PAROLES } from "./gens.js";
import { ajouterEtage } from "./etages.js";
import { lames, dosPuisFace } from "./saloon-dedans.js";
import { Fabrique } from "./fabrique.js";
import { portail, cibleCommune } from "./portails.js";
import { meublesDispensaire, MURAUX_DISPENSAIRE } from "./dispensaire-dedans.js";

const couleurPlanches = (hex, k) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, k); return `#${c.getHexString()}`; };

export function construirePiece(p) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#20130c");
  // Une pénombre chaude : ce sont les lampes et les fenêtres qui font la lumière (voir lampes, plus bas).
  scene.add(new THREE.HemisphereLight("#fff1d8", "#7d5536", 1.12));
  const dir = new THREE.DirectionalLight("#ffe3b8", 0.42);
  dir.position.set(3, 10, 5);
  scene.add(dir);
  const groupe = new THREE.Group();
  scene.add(groupe);
  const A = atelier(groupe, { texture: "planches", mur: p.mur.couleur, clair: "#b98a54", plancher: p.sol, sombre: "#54392a", toit: "#5e4a3e", base: "#6d4a30", bois: "#6f4a2e", rampe: "#b98a54" });
  const { m, boite, poutre } = A;
  const fer = A.uni("#3a3a3e"), laiton = A.uni("#d8b24e"), sombre = A.bois("#54392a", { nb: 3 }), blanc = A.uni("#efe6d2");
  const { w, d, h, u, largeurPorte: lp } = p;
  const ferLampe = A.uni("#3a3a3f"), laitonLampe = A.uni("#d8b24f");
  ferLampe.userData.sansTrou = laitonLampe.userData.sansTrou = true;

  // Dehors, sous la pièce : un sol sombre plutôt que le vide.
  const dehors = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: "#3a2618" }));
  dehors.rotation.x = -Math.PI / 2;
  dehors.position.y = -0.13;
  scene.add(dehors);
  // Le plancher de la pièce.
  {
    // De vraies lames, coupées juste, de la couleur du sol de la pièce.
    const Fs = new Fabrique(), g = K.grainBois();
    const cs = new THREE.Color(p.sol);
    lames(Fs, p.contour, 0, [cs.r * 0.92, cs.g * 0.92, cs.b * 0.92], "x");
    scene.add(Fs.finir(null, { plancher: K.toon("#ffffff", { vertexColors: true, map: g.map, relief: g.relief, rugueux: 0.46, encreOk: 0.42, pied: 0 }) }));
  }

  // ---- Les murs : chacun dans son groupe, avec ses matières, pour s'effacer seul devant la caméra.
  const occultants = [];
  const couleurHaut = p.mur.haut || p.mur.couleur;
  // Les murs : ceux du contour de la pièce (interieurs-plan.js, mursPiece), percés de ses portes.
  const mursDef = mursPiece(p);
  for (const md of mursDef) {
    const g = new THREE.Group();
    scene.add(g);
    const B = atelier(g, { texture: p.mur.texture, mur: couleurHaut, clair: "#b98a54", plancher: p.sol, sombre: "#54392a", toit: "#5e4a3e", base: p.mur.base || "#6d4a30", bois: "#6f4a2e" });
    // Le papier peint à losanges de la gare (intro de RDR1) : les boîtes des murs ont des coordonnées de texture en mètres.
    // Une matière par mur : chacun s'efface seul devant la caméra.
    if (p.mur.papier) B.m.mur = K.toon("#ffffff", { map: K.papierLosanges(), rugueux: 0.85, pied: 0 });
    const dx = md.b[0] - md.a[0], dz = md.b[1] - md.a[1], L = Math.hypot(dx, dz);
    const nx = -dz / L, nz = dx / L; // vers l'intérieur
    const r = new THREE.Group();
    r.position.set((md.a[0] + md.b[0]) / 2, 0, (md.a[1] + md.b[1]) / 2);
    r.rotation.y = Math.atan2(nx, nz);
    g.add(r);
    // Le mur, en boîtes, avec le trou de chacune de ses portes. Dans ce repère, +x va du premier bout au second : à droite de qui regarde le mur depuis la pièce.
    const parts = [];
    let x0 = -L / 2;
    for (const q of [...md.portes].sort((q1, q2) => q1.s - q2.s)) {
      parts.push([x0, q.s - L / 2 - q.l / 2]);
      x0 = q.s - L / 2 + q.l / 2;
    }
    parts.push([x0, L / 2]);
    for (const [x1, x2] of parts) {
      if (x2 - x1 < 0.01) continue;
      const pan = B.boite(x2 - x1, h, 0.3, B.m.mur, r, B.m.encre, 0.01);
      pan.position.set((x1 + x2) / 2, h / 2, -0.15);
      B.boite(x2 - x1, 0.85, 0.04, B.m.base, r, B.m.encre, 0.006).position.set((x1 + x2) / 2, 0.42, 0.02);
      B.boite(x2 - x1, 0.08, 0.07, B.m.clair, r, B.m.encre, 0.006).position.set((x1 + x2) / 2, 0.88, 0.03);
      B.boite(x2 - x1, 0.12, 0.07, B.m.clair, r, B.m.encre, 0.006).position.set((x1 + x2) / 2, h - 0.06, 0.03);
    }
    for (const pt of md.portes) {
      const ux = pt.s - L / 2;
      // Le chambranle avance d'un centimètre dans la porte : au ras, sa face tombait pile sur la tranche du mur et grésillait.
      for (const s of [-1, 1]) B.boite(0.14, 2.6, 0.34, B.m.clair, r).position.set(ux + s * (pt.l / 2 + 0.06), 1.3, -0.15);
      B.boite(pt.l + 0.28, 0.16, 0.34, B.m.clair, r).position.set(ux, 2.66, -0.15);
      B.boite(pt.l, Math.max(0.01, h - 2.74), 0.3, B.m.mur, r, null).position.set(ux, (2.74 + h) / 2, -0.15);
    }
    // Le mur n'est fondu qu'après les meubles : ce qui y est accroché (plus bas) s'efface avec lui.
    const ep = 0.32;
    const poly = [[md.a[0] - nx * ep, md.a[1] - nz * ep], [md.b[0] - nx * ep, md.b[1] - nz * ep], [md.b[0], md.b[1]], [md.a[0], md.a[1]]];
    const o = { groupe: g, poly, h: h + 2, opacite: 1, vise: 1, matieres: [], dos: { x: md.a[0], z: md.a[1], nx, nz } };
    occultants.push(o);
  }
  // Le seuil de chaque porte, et ce qu'on voit par elle.
  for (const e of p.entrees) {
    const seuil = boite(e.lp + 0.3, 0.05, 0.5, A.uni("#8a6a44"));
    seuil.position.set(e.lx - e.ln[0] * 0.14, 0.02, e.lz - e.ln[1] * 0.14);
    seuil.rotation.y = Math.atan2(e.ln[0], e.ln[1]);
  }

  // ---- Les meubles.
  const lampes = [], rais = [], miroirs = [];
  // Ce qui montre le jour du dehors (les vitres, le fond des portes de la gare), et sa couleur de plein jour : le soir, tout s'assombrit ensemble.
  const jours = [];
  const VEC = new THREE.Vector3();
  const ajouteLampe = (g, lx, ly, lz, o) => {
    g.updateWorldMatrix(true, false);
    VEC.set(lx, ly, lz).applyMatrix4(g.matrixWorld);
    lampes.push({ x: VEC.x, y: VEC.y, z: VEC.z, ...o });
  };
  let jourVitre = null;
  const matRai = new THREE.MeshBasicMaterial({ color: "#ffdba6", transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  /* Les rais des fenêtres, dos puis face en deux matières comme ceux du saloon : la même image qu'un DoubleSide transparent, sans que three
     recalcule leur programme deux fois à chaque dessin. */
  const raisDosFace = dosPuisFace(matRai);
  rais.push(...raisDosFace);
  const faire = {
    comptoir(g, e) {
      boite(e.w, e.h - 0.08, e.d - 0.12, A.bois("#6f4426", { debout: true, nb: 7 }), g).position.set(0, (e.h - 0.08) / 2, 0.02);
      const n = Math.max(2, Math.round(e.w / 1.3));
      for (let k = 0; k < n; k += 1) boite(e.w / n - 0.2, e.h * 0.62, 0.03, A.bois("#845632", { debout: true, nb: 5 }), g, m.encre, 0.006).position.set(-e.w / 2 + (k + 0.5) * e.w / n, e.h * 0.47, e.d / 2 - 0.02);
      boite(e.w + 0.1, 0.08, e.d + 0.1, A.bois("#8f5a30", { nb: 2 }), g).position.y = e.h - 0.04;
      // La barre de laiton où l'on pose le pied.
      boite(e.w, 0.04, 0.04, laiton, g, null).position.set(0, 0.2, e.d / 2 + 0.14);
      for (let k = 0; k <= n; k += 1) boite(0.03, 0.2, 0.14, laiton, g, null).position.set(-e.w / 2 + (k * e.w) / n, 0.1, e.d / 2 + 0.08);
    },
    guichet(g, e) {
      faire.comptoir(g, { ...e, h: 1 });
      // Les grilles du guichet, par-dessus.
      const n = Math.round(e.w / 0.16);
      for (let k = 0; k <= n; k += 1) {
        if (Math.floor(k / 6) % 4 === 1) continue;
        boite(0.025, e.h - 1, 0.025, laiton, g, null).position.set(-e.w / 2 + (k * e.w) / n, (e.h + 1) / 2, 0);
      }
      boite(e.w, 0.06, 0.06, laiton, g, null).position.y = e.h;
      boite(e.w, 0.04, 0.04, laiton, g, null).position.y = 1.72;
    },
    etagere(g, e, me) {
      const planche = A.bois("#6f4426", { nb: 2 });
      boite(e.w, e.h, 0.05, A.bois("#54392a", { debout: true, nb: 9 }), g).position.set(0, e.h / 2, -e.d / 2 + 0.02);
      for (const s of [-1, 1]) boite(0.07, e.h, e.d, planche, g).position.set((s * e.w) / 2, e.h / 2, 0);
      const rangs = Math.max(2, Math.floor(e.h / 0.5));
      const cols = ["#7a2f2a", "#2f6b57", "#bb8a35", "#3f4f78", "#8e5a2a", "#a2533a", "#d8c8a4"];
      let s = 37 + Math.abs(Math.round(me.x * 13 + me.z * 7));
      const q = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const fiole = new THREE.CylinderGeometry(0.038, 0.05, 0.26, 7);
      for (let k = 0; k <= rangs; k += 1) {
        const y = 0.12 + (k * (e.h - 0.2)) / rangs;
        boite(e.w, 0.04, e.d, planche, g, m.encre, 0.006).position.set(0, y, 0);
        if (k === rangs || (k === 0 && e.h > 2)) continue;
        for (let x = -e.w / 2 + 0.12; x < e.w / 2 - 0.1; x += me.avec === "fusils" ? 0.26 : me.avec === "boites" ? 0.36 : me.avec === "lettres" ? 0.2 : 0.14) {
          const c = cols[Math.floor(q() * cols.length)];
          if (me.avec === "bouteilles") {
            if (q() < 0.18) continue;
            const b = new THREE.Mesh(fiole, A.uni(c));
            b.position.set(x, y + 0.15, 0);
            g.add(b);
            const col = boite(0.03, 0.08, 0.03, A.uni(c), g, null);
            col.position.set(x, y + 0.31, 0);
          } else if (me.avec === "boites") {
            const hb = 0.18 + q() * 0.16;
            boite(0.3, hb, e.d * 0.7, A.uni(c), g, m.encre, 0.008).position.set(x, y + hb / 2 + 0.02, 0);
          } else if (me.avec === "livres") {
            const hb = 0.26 + q() * 0.12;
            boite(0.1, hb, e.d * 0.72, A.uni(c), g, null).position.set(x, y + hb / 2 + 0.02, 0);
          } else if (me.avec === "lettres") {
            boite(0.15, 0.2, 0.03, q() < 0.6 ? blanc : A.uni("#bb8a35"), g, null).position.set(x, y + 0.12, e.d * 0.2);
          } else if (me.avec === "cles") {
            boite(0.06, 0.1, 0.03, laiton, g, null).position.set(x, y + 0.24, -e.d / 2 + 0.08);
          } else if (me.avec === "fusils") {
            // Un fusil : debout contre le fond.
            if (k > 1 && k !== rangs - 1) continue;
          }
        }
        if (me.avec === "fusils" && k === 1) {
          for (let x = -e.w / 2 + 0.2; x < e.w / 2; x += 0.42) {
            const crosse = boite(0.09, 0.32, 0.05, A.uni("#6e3f2a"), g, null);
            crosse.position.set(x, y + 0.2, -e.d / 2 + 0.08);
            boite(0.035, 1.05, 0.035, fer, g, null).position.set(x, y + 0.86, -e.d / 2 + 0.08);
            boite(0.05, 0.22, 0.05, A.uni("#6e3f2a"), g, null).position.set(x, y + 0.52, -e.d / 2 + 0.08);
          }
        }
      }
    },
    table(g, e, me) {
      const dessus = new THREE.Mesh(new THREE.CylinderGeometry(e.w / 2, e.w / 2, 0.06, 18), A.bois("#8f5f33", { nb: 5 }));
      dessus.position.y = e.h - 0.03;
      dessus.castShadow = true;
      K.encrer(dessus, m.encre, 0.012);
      g.add(dessus);
      boite(0.1, e.h - 0.1, 0.1, sombre, g).position.y = (e.h - 0.1) / 2;
      boite(0.7, 0.05, 0.1, sombre, g, null).position.y = 0.04;
      boite(0.1, 0.05, 0.7, sombre, g, null).position.y = 0.04;
      if (me.avec === "cartes") {
        for (let k = 0; k < 7; k += 1) {
          const c = boite(0.1, 0.005, 0.14, k % 3 ? blanc : A.uni("#b0432e"), g, null);
          c.position.set(Math.cos(k * 0.9) * 0.28, e.h + 0.005, Math.sin(k * 0.9) * 0.28);
          c.rotation.y = k * 1.1;
        }
        for (let k = 0; k < 5; k += 1) {
          const j = new THREE.Mesh(JETON, A.uni(k % 2 ? "#b0432e" : "#3f5f8a"));
          j.position.set(-0.05 + k * 0.03, e.h + 0.012 + k * 0.012, 0);
          g.add(j);
        }
      } else {
        for (const [dx, dz] of [[0.2, 0.15], [-0.25, 0.05]]) {
          const v = new THREE.Mesh(VERRE, A.uni("#c9a24a"));
          v.position.set(dx, e.h + 0.06, dz);
          g.add(v);
        }
        const b = new THREE.Mesh(BOUTEILLE, A.uni("#2f6b57"));
        b.position.set(0.05, e.h + 0.16, -0.2);
        g.add(b);
      }
    },
    table2(g, e) {
      boite(e.w, 0.07, e.d, A.bois("#8f5f33", { nb: 3 }), g).position.y = e.h - 0.03;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.08, e.h - 0.05, 0.08, sombre, g, m.encre, 0.006).position.set((sx * (e.w - 0.2)) / 2, (e.h - 0.05) / 2, (sz * (e.d - 0.2)) / 2);
      boite(0.42, 0.14, 0.3, A.uni("#bb8a35"), g, m.encre, 0.008).position.set(-0.3, e.h + 0.08, 0);
      boite(0.26, 0.02, 0.34, blanc, g, null).position.set(0.32, e.h + 0.02, 0.05);
    },
    tabouret(g, e) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(e.w / 2, e.w / 2, 0.06, 12), A.bois("#8f5f33", { nb: 3 }));
      a.position.y = e.h;
      K.encrer(a, m.encre, 0.01);
      g.add(a);
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poutre([sx * 0.1, 0.68, sz * 0.1], [sx * 0.17, 0, sz * 0.17], 0.04, 0.04, sombre, g, null);
    },
    chaise(g) { A.chaise(0, 0, 0, 0, g); },
    piano(g, e) {
      boite(e.w, e.h, e.d - 0.2, A.bois("#3f2719", { debout: true, nb: 7 }), g).position.set(0, e.h / 2, -0.1);
      boite(e.w, 0.1, e.d, A.bois("#3f2719", { nb: 2 }), g).position.set(0, 0.74, 0);
      boite(e.w - 0.1, 0.03, 0.25, blanc, g, null).position.set(0, 0.8, e.d / 2 - 0.15);
      for (let k = 0; k < 18; k += 1) boite(0.03, 0.02, 0.12, A.uni("#1b1411"), g, null).position.set(-e.w / 2 + 0.15 + k * 0.08, 0.82, e.d / 2 - 0.21);
      const l = new THREE.Mesh(BOUTEILLE, A.uni("#bb8a35"));
      l.position.set(0.4, e.h + 0.15, -0.1);
      g.add(l);
    },
    poele(g, e) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, e.h - 0.2, 12), fer);
      c.position.y = e.h / 2 + 0.05;
      c.castShadow = true;
      K.encrer(c, m.encre, 0.012);
      g.add(c);
      boite(0.8, 0.04, 0.8, fer, g, null).position.y = 0.03;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.05, 0.14, 0.05, fer, g, null).position.set(sx * 0.3, 0.08, sz * 0.3);
      boite(0.24, 0.2, 0.03, A.uni("#ff9d4a"), g, null).position.set(0, 0.5, 0.33);
      const tuyau = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 8), fer);
      tuyau.position.y = h / 2 + 0.2;
      g.add(tuyau);
      // Le feu est dans le poêle : pas d'ombre tirée de l'écran depuis un point collé au fer, elle grésillait sur le mur (moins de 6 m : pas d'ombre).
      ajouteLampe(g, 0, 0.6, 0.6, { r: 5.8, c: [1, 0.5, 0.2], i: 3.2, phase: 5 });
    },
    lit(g, e) {
      boite(e.w, 0.24, e.d, A.bois("#6f4426", { nb: 3 }), g).position.y = 0.3;
      const couverture = A.uni(["#7a2f2a", "#3f5f6a", "#8e6a2a"][Math.abs(Math.round(g.position.x)) % 3]);
      boite(e.w - 0.06, 0.13, e.d * 0.7, couverture, g, m.encre, 0.01).position.set(0, 0.48, e.d * 0.13);
      boite(e.w - 0.06, 0.1, e.d * 0.32, blanc, g, m.encre, 0.01).position.set(0, 0.46, -e.d * 0.34);
      boite(e.w * 0.6, 0.12, 0.34, blanc, g, m.encre, 0.01).position.set(0, 0.56, -e.d * 0.38);
      boite(e.w, 0.9, 0.08, A.bois("#6f4426", { nb: 2 }), g).position.set(0, 0.45, -e.d / 2);
      boite(e.w, 0.6, 0.08, A.bois("#6f4426", { nb: 2 }), g).position.set(0, 0.3, e.d / 2);
    },
    bureau(g, e) {
      boite(e.w, 0.07, e.d, A.bois("#6f4426", { nb: 3 }), g).position.y = e.h - 0.03;
      for (const s of [-1, 1]) {
        boite(0.42, e.h - 0.07, e.d - 0.08, A.bois("#845632", { debout: true, nb: 3 }), g).position.set((s * (e.w - 0.44)) / 2, (e.h - 0.07) / 2, 0);
        for (const y of [0.2, 0.45, 0.68]) boite(0.34, 0.02, 0.02, A.uni("#3f2719"), g, null).position.set((s * (e.w - 0.44)) / 2, y, e.d / 2 - 0.02);
      }
      boite(0.32, 0.015, 0.42, blanc, g, null).position.set(-0.1, e.h + 0.012, 0);
      boite(0.1, 0.1, 0.1, A.uni("#2f3a33"), g, null).position.set(0.42, e.h + 0.05, -0.1);
    },
    armoire(g, e, me) {
      if (me.avec === "fusils" || me.avec === "bouteilles") {
        faire.etagere(g, e, me);
        return;
      }
      boite(e.w, e.h, e.d, A.bois("#6f4426", { debout: true, nb: 6 }), g).position.y = e.h / 2;
      boite(0.04, e.h - 0.2, 0.03, A.uni("#3f2719"), g, null).position.set(0, e.h / 2, e.d / 2 + 0.01);
      for (const s of [-1, 1]) boite(0.06, 0.06, 0.04, laiton, g, null).position.set(s * 0.08, e.h / 2, e.d / 2 + 0.02);
    },
    cercueil(g, e) {
      const forme = new THREE.Shape([[-0.2, -1], [0.2, -1], [0.36, 0.3], [0.2, 1], [-0.2, 1], [-0.36, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
      const cc = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: e.h - 0.2, bevelEnabled: false }), A.bois("#6a4427", { nb: 4 }));
      cc.rotation.x = -Math.PI / 2;
      cc.position.y = 0.2;
      cc.castShadow = true;
      K.encrer(cc, m.encre, 0.012);
      g.add(cc);
      for (const [x, z] of [[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.8], [0.3, -0.8]]) boite(0.1, 0.2, 0.1, sombre, g, null).position.set(x, 0.1, z);
      boite(0.16, 0.5, 0.03, blanc, g, null).position.set(0, e.h + 0.01, 0.3);
    },
    cercueilDebout(g, e) {
      const forme = new THREE.Shape([[-0.2, 0], [0.2, 0], [0.36, 1.3], [0.2, 2.05], [-0.2, 2.05], [-0.36, 1.3]].map(([x, y]) => new THREE.Vector2(x, y)));
      const cc = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: e.d - 0.04, bevelEnabled: false }), A.bois("#6a4427", { debout: true, nb: 5 }));
      cc.position.z = -e.d / 2;
      cc.castShadow = true;
      K.encrer(cc, m.encre, 0.012);
      g.add(cc);
    },
    coffre(g, e) {
      boite(e.w, e.h, e.d, A.uni("#3f4348"), g, m.encre, 0.02).position.y = e.h / 2;
      boite(e.w - 0.24, e.h - 0.28, 0.05, A.uni("#555a60"), g, m.encre, 0.01).position.set(0, e.h / 2, e.d / 2 + 0.02);
      const roue = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 16), laiton);
      roue.position.set(0, e.h / 2, e.d / 2 + 0.06);
      g.add(roue);
      for (const a of [0, 1.05, 2.1]) {
        const b = boite(0.34, 0.025, 0.025, laiton, g, null);
        b.position.set(0, e.h / 2, e.d / 2 + 0.06);
        b.rotation.z = a;
      }
      for (const s of [-1, 1]) for (const y of [0.32, 0.5, 0.7]) boite(0.07, 0.07, 0.03, laiton, g, null).position.set((s * (e.w - 0.12)) / 2, e.h * y, e.d / 2 + 0.03);
    },
    banc(g, e) {
      A.banc([-e.w / 2, 0], [e.w / 2, 0], 0, g);
      // Le dossier est du côté droit du sens de la barre : pour un banc au nord du repère, c'est derrière.
    },
    tonneau(g) { A.tonneau(0, 0, 0, g); },
    caisse(g, e) { A.caisse(0, 0, 0, e.w, 0.1, g); },
    escalier(g, e) {
      const n = 13, pasH = e.h / n, pasZ = e.d / n;
      const bois = A.bois("#8f5f33", { nb: 3 });
      for (let k = 0; k < n; k += 1) {
        const y = pasH * (k + 1);
        boite(e.w, y, pasZ, bois, g, m.encre, 0.008).position.set(0, y / 2, e.d / 2 - pasZ * (k + 0.5));
      }
      for (const s of [-1]) {
        poutre([(s * e.w) / 2, 1, e.d / 2], [(s * e.w) / 2, e.h + 1, -e.d / 2], 0.09, 0.1, m.clair, g);
        const pts = [];
        for (let k = 0; k <= 12; k += 1) {
          const t = k / 12;
          pts.push([(s * e.w) / 2, e.h * t + 0.04, e.d / 2 - e.d * t, 1.15]);
        }
        A.series(geoBarreau(), pts, m.rampe, m.encre, g);
      }
    },
    fauteuil(g, e) {
      const cuir = A.uni("#8e2f26"), metal = A.uni("#aeb2b6");
      boite(0.62, 0.14, 0.6, cuir, g).position.set(0, 0.62, 0);
      boite(0.62, 0.72, 0.13, cuir, g).position.set(0, 1.02, -0.3);
      for (const s of [-1, 1]) boite(0.09, 0.08, 0.6, cuir, g).position.set(s * 0.33, 0.8, 0);
      const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 10), metal);
      pied.position.y = 0.3;
      g.add(pied);
      const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 14), metal);
      socle.position.y = 0.04;
      g.add(socle);
      boite(0.45, 0.04, 0.2, metal, g, null).position.set(0, 0.3, 0.5);
    },
    sacs(g, e) {
      const toile = A.uni("#c9b48a");
      for (const [x, y, z] of [[-0.3, 0.2, 0], [0.3, 0.2, 0.05], [0, 0.56, 0.02]]) {
        const s = new THREE.Mesh(SAC, toile);
        s.position.set(x, y, z);
        s.rotation.y = x * 2;
        s.castShadow = true;
        K.encrer(s, m.encre, 0.016);
        g.add(s);
      }
    },
    billard(g, e) {
      boite(e.w, 0.18, e.d, A.bois("#54321e", { nb: 2 }), g).position.y = e.h - 0.09;
      boite(e.w - 0.24, 0.02, e.d - 0.24, A.uni("#2f7d58"), g, null).position.y = e.h + 0.005;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        boite(0.17, e.h - 0.15, 0.17, sombre, g, m.encre, 0.008).position.set((sx * (e.w - 0.3)) / 2, (e.h - 0.15) / 2, (sz * (e.d - 0.3)) / 2);
        const trou = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), A.uni("#120c08"));
        trou.rotation.x = -Math.PI / 2;
        trou.position.set((sx * (e.w - 0.26)) / 2, e.h + 0.02, (sz * (e.d - 0.26)) / 2);
        g.add(trou);
      }
      const couleurs = ["#efe6d2", "#b0432e", "#d8b24e", "#3f5f8a", "#1b1411", "#7a2f6a", "#2f6b57"];
      couleurs.forEach((c, k) => {
        const b = new THREE.Mesh(BILLE, A.uni(c));
        b.position.set(-0.7 + k * 0.1 + (k % 2) * 0.05, e.h + 0.05, -0.25 + k * 0.07);
        g.add(b);
      });
      poutre([-0.2, e.h + 0.06, 0.4], [1, e.h + 0.08, 0.1], 0.03, 0.03, A.uni("#c49a62"), g, null);
    },
    /* Le caillebotis, derrière un comptoir : un coffrage de planches debout, un cadre de bois clair qui en fait le tour et des lattes posées en travers, entre lesquelles on devine l'ombre du dessous.
       L'employé qui monte dessus retrouve sa taille : le comptoir ne lui arrive plus qu'à la taille. */
    caillebotis(g, e) {
      const { w, h, d } = e, ep = 0.05, c = 0.07;
      const coffrage = A.bois("#4a2f1c", { debout: true, nb: 6 }), cadre = A.bois(couleurPlanches(p.sol, 0.12), { nb: 3 });
      boite(w - 0.04, h - ep, d - 0.04, coffrage, g).position.y = (h - ep) / 2;
      // Le cadre, à fleur du dessus ; les lattes, un cheveu plus bas.
      for (const s of [-1, 1]) {
        boite(w, ep, c, cadre, g).position.set(0, h - ep / 2, (s * (d - c)) / 2);
        boite(c, ep, d - 2 * c, cadre, g).position.set((s * (w - c)) / 2, h - ep / 2, 0);
      }
      const n = Math.max(2, Math.round((w - 2 * c) / 0.15)), pas = (w - 2 * c) / n;
      const lattes = [A.bois(couleurPlanches(p.sol, 0.07), { nb: 2 }), A.bois(couleurPlanches(p.sol, 0.03), { nb: 2 })];
      for (let k = 0; k < n; k += 1) boite(pas - 0.014, ep - 0.012, d - 2 * c, lattes[k % 2], g, m.encre, 0.005).position.set(-(w - 2 * c) / 2 + (k + 0.5) * pas, h - 0.012 - (ep - 0.012) / 2, 0);
    },
    // La marche du caillebotis : la moitié de sa hauteur, du même bois.
    marche(g, e) {
      const { w, h, d } = e, ep = 0.045;
      boite(w - 0.02, h - ep, d - 0.02, A.bois("#4a2f1c", { debout: true, nb: 6 }), g).position.y = (h - ep) / 2;
      boite(w, ep, d, A.bois(couleurPlanches(p.sol, 0.12), { nb: 3 }), g).position.y = h - ep / 2;
    },
    estrade(g, e) {
      boite(e.w, e.h, e.d, A.bois("#8f5f33", { nb: 4 }), g).position.y = e.h / 2;
      boite(e.w, e.h, 0.05, A.bois("#6f4426", { debout: true, nb: 8 }), g, null).position.set(0, e.h / 2, e.d / 2 + 0.02);
      // Le rideau de scène.
      for (const s of [-1, 1]) boite(0.9, 3, 0.06, A.uni("#7a2020"), g, m.encre, 0.012).position.set((s * (e.w - 0.9)) / 2, e.h + 1.5, -e.d / 2 + 0.05);
      boite(e.w, 0.5, 0.06, A.uni("#7a2020"), g, m.encre, 0.012).position.set(0, e.h + 2.8, -e.d / 2 + 0.05);
    },
    cellule(g, e, me) {
      const n = Math.round(e.w / 0.18);
      const ouverte = me.sansPorte ? -1 : Math.floor(n * 0.7);
      for (let k = 0; k <= n; k += 1) {
        if (k >= ouverte && k < ouverte + 0 && ouverte >= 0) continue;
        boite(0.035, e.h, 0.035, fer, g, null).position.set(-e.w / 2 + (k * e.w) / n, e.h / 2, 0);
      }
      for (const y of [0.1, 1.1, e.h - 0.05]) boite(e.w, 0.06, 0.05, fer, g, null).position.y = y;
      if (!me.sansPorte) {
        const serrure = boite(0.16, 0.22, 0.08, A.uni("#555a60"), g, null);
        serrure.position.set(e.w * 0.12, 1.12, 0);
      }
    },
    mannequin(g) {
      const robe = A.uni("#6a4a7a");
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.1, 10), robe);
      c.position.y = 0.72;
      c.castShadow = true;
      K.encrer(c, m.encre, 0.012);
      g.add(c);
      boite(0.32, 0.3, 0.2, robe, g, m.encre, 0.01).position.y = 1.32;
      boite(0.05, 0.3, 0.05, sombre, g, null).position.y = 0.15;
      const tete = new THREE.Mesh(new THREE.SphereGeometry(0.11, 9, 7), A.uni("#d9c294"));
      tete.position.y = 1.58;
      K.encrer(tete, m.encre, 0.012);
      g.add(tete);
    },
    tapis(g, e, me) {
      const c = me.couleur || "#7a2f2a";
      const tex = K.peinture(256, 256, (t, l, lh) => {
        t.fillStyle = c;
        t.fillRect(0, 0, l, lh);
        t.strokeStyle = "#e0cfa8";
        t.lineWidth = 8;
        t.strokeRect(14, 14, l - 28, lh - 28);
        t.strokeStyle = couleurPlanches(c, 0.18);
        t.lineWidth = 4;
        t.strokeRect(34, 34, l - 68, lh - 68);
        t.fillStyle = "#e0cfa8";
        for (let k = 0; k < 5; k += 1) for (let j = 0; j < 5; j += 1) {
          t.save();
          t.translate(60 + k * 34, 60 + j * 34);
          t.rotate(Math.PI / 4);
          t.fillRect(-6, -6, 12, 12);
          t.restore();
        }
      });
      const p2 = new THREE.Mesh(new THREE.PlaneGeometry(me.w, me.d), K.toon("#ffffff", { garde: 1, pied: 0, map: tex }));
      p2.rotation.x = -Math.PI / 2;
      p2.position.y = 0.012;
      p2.receiveShadow = true;
      g.add(p2);
    },
    lustre(g, e, me) {
      const y = me.y ?? 3;
      const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 20), ferLampe);
      anneau.rotation.x = Math.PI / 2;
      anneau.position.y = y;
      g.add(anneau);
      const plafond = p.etage?.h ?? h;
      boite(0.03, plafond - y, 0.03, ferLampe, g, null).position.y = y + (plafond - y) / 2;
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const v = boite(0.09, 0.15, 0.09, A.lampe, g, null);
        v.castShadow = false;
        v.position.set(Math.cos(a) * 0.42, y + 0.1, Math.sin(a) * 0.42);
      }
      const halo = K.lueur("rgba(255, 214, 140, 0.8)", 3);
      halo.position.y = y;
      g.add(halo);
      halo.userData.vivant = true;
      ajouteLampe(g, 0, y - 0.25, 0, { r: 10, c: [1, 0.74, 0.46], i: 2.5, phase: (lampes.length % 9) + 1 });
    },
    lampe(g, e, me) {
      const yy = me.y ?? 1;
      boite(0.16, 0.03, 0.16, laitonLampe, g, null).position.y = yy + 0.02;
      const v = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), A.lampe);
      v.position.y = yy + 0.16;
      g.add(v);
      const halo = K.lueur("rgba(255, 214, 140, 0.9)", 1.1);
      halo.position.y = yy + 0.2;
      g.add(halo);
      halo.userData.vivant = true;
      ajouteLampe(g, 0, yy + 0.25, 0, { r: 5, c: [1, 0.68, 0.36], i: 1.9, phase: (lampes.length % 11) + 2 });
    },
    miroir(g, e, me) {
      const yy = me.y ?? 1, l = me.l ?? 1;
      boite(me.w + 0.2, l + 0.2, 0.05, A.uni("#8c6236"), g).position.set(0, yy + l / 2, 0.02);
      const matMiroir = new THREE.MeshBasicMaterial({ color: "#c9d6d4" });
      const v = new THREE.Mesh(new THREE.PlaneGeometry(me.w, l), matMiroir);
      v.position.set(0, yy + l / 2, 0.05);
      v.userData.vivant = true;
      g.add(v);
      miroirs.push({ v, mat: matMiroir });
      for (const dx of [-me.w * 0.3, me.w * 0.1]) {
        const reflet = boite(0.1, l * 0.8, 0.002, A.uni("#d7ecec"), g, null);
        reflet.position.set(dx, yy + l / 2, 0.052);
        reflet.rotation.z = 0.35;
      }
    },
    tableau(g, e, me) {
      const yy = me.y ?? 1.5, l = me.l ?? 1;
      A.panneau([-me.w / 2, 0.05], [me.w / 2, 0.05], yy, yy + l, me.texte || "", { deuxFaces: false, fond: "#e4d6b4", taille: 0.62, parent: g });
    },
    fenetre(g, e, me) {
      /* Du mur vers la pièce : le cadre, la vitre, puis les petits bois et les volets, chacun à quelques centimètres du précédent.
         Collés à un ou deux centimètres, la vitre blanche passait devant les petits bois dès qu'on regardait de loin ou de biais.
         l, y0, y1 : le jour de la fenêtre, tel qu'il est dans la façade (interieurs-plan.js, ouverturesPiece) ; sans eux, une fenêtre ordinaire. */
      const L = me.l ? me.l - 0.08 : 0.92, y0 = me.y0 ?? 1.19, y1 = me.y1 ?? 2.51, ym = (y0 + y1) / 2, H = y1 - y0;
      boite(L + 0.18, H + 0.18, 0.025, A.uni("#b98a54"), g).position.set(0, ym, 0.0175);
      // Une seule vitre pour toute la pièce : les fenêtres d'un même mur se dessinent d'un seul coup.
      if (!jourVitre) {
        jourVitre = new THREE.MeshBasicMaterial({ color: new THREE.Color("#e6f2f5").multiplyScalar(1.25) });
        jours.push({ m: jourVitre, c: jourVitre.color.clone() });
      }
      const v = boite(L, H, 0.02, jourVitre, g, null);
      v.position.set(0, ym, 0.06);
      {
        g.updateWorldMatrix(true, false);
        // La source se pose devant les petits bois et les volets : la lumière de la fenêtre n'éclaire que la pièce, pas sa propre menuiserie.
        VEC.set(0, ym, 0.15).applyMatrix4(g.matrixWorld);
        const nW = new THREE.Vector3(0, 0, 1).transformDirection(g.matrixWorld);
        lampes.push({ x: VEC.x, y: VEC.y, z: VEC.z, n: [nW.x, nW.y, nW.z], hl: L / 2, hh: H / 2, nx: 1, ny: 1, recul: 2.4, r: 9, c: [1, 0.84, 0.6], i: 3.4, phase: -1 });
        // Le rai : un prisme penché de la vitre au plancher.
        const R0 = (x, y) => [x, y, 0.09];
        const pente = 1 / 1.15, decale = 0.25 / 1.15;
        const R1 = (x, y) => [x - y * decale, 0.01, 0.09 + y * pente];
        const coins = [[-L / 2, y0], [L / 2, y0], [L / 2, y1], [-L / 2, y1]];
        const tri = [];
        for (let k = 0; k < 4; k += 1) {
          const a = coins[k], b = coins[(k + 1) % 4];
          tri.push(...R0(...a), ...R0(...b), ...R1(...b), ...R0(...a), ...R1(...b), ...R1(...a));
        }
        const geoRai = new THREE.BufferGeometry();
        geoRai.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
        geoRai.computeVertexNormals();
        for (const mt of raisDosFace) {
          const rai = new THREE.Mesh(geoRai, mt);
          rai.renderOrder = 4;
          g.add(rai);
        }
      }
      boite(0.03, H, 0.03, sombre, g, null).position.set(0, ym, 0.115);
      boite(L, 0.03, 0.03, sombre, g, null).position.set(0, ym, 0.115);
      if (me.barreaux) { const n = Math.max(2, Math.round(L / 0.18)); for (let k = 0; k <= n; k += 1) if (k > 0 && k < n) boite(0.025, H - 0.02, 0.025, fer, g, null).position.set(-L / 2 + (k * L) / n, ym, 0.13); }
      else for (const s of [-1, 1]) boite(0.28, H + 0.18, 0.03, A.uni("#c9b889"), g, null).position.set(s * L / 2, ym + 0.01, 0.125);
    },
    rideau(g, e, me) {
      boite(me.w, 2.2, 0.03, A.uni("#d8cfb6"), g, m.encre, 0.008).position.y = 1.15;
      for (let k = -2; k <= 2; k += 1) boite(0.02, 2.16, 0.04, A.uni("#b5ab92"), g, null).position.set((k * me.w) / 5, 1.15, 0);
    },
    roue(g, e, me) {
      const y = me.y ?? 2.6, bois = A.uni("#4a2e1a");
      const jante = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.05, 6, 28), bois);
      jante.rotation.x = Math.PI / 2;
      jante.position.y = y;
      g.add(jante);
      const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), bois);
      moyeu.position.y = y;
      g.add(moyeu);
      for (let k = 0; k < 10; k += 1) {
        const a = (k / 10) * Math.PI * 2;
        const rayon = boite(0.64, 0.04, 0.04, bois, g, null);
        rayon.position.set(Math.cos(a) * 0.4, y, Math.sin(a) * 0.4);
        rayon.rotation.y = -a;
      }
      for (let k = 0; k < 8; k += 1) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        boite(0.06, 0.17, 0.06, blanc, g, null).position.set(Math.cos(a) * 0.74, y + 0.13, Math.sin(a) * 0.74);
        const f = boite(0.035, 0.06, 0.035, A.lampe, g, null);
        f.castShadow = false;
        f.position.set(Math.cos(a) * 0.74, y + 0.25, Math.sin(a) * 0.74);
      }
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        poutre([Math.cos(a) * 0.7, y, Math.sin(a) * 0.7], [0, h - 0.02, 0], 0.022, 0.022, ferLampe, g, null);
      }
      const halo = K.lueur("rgba(255, 214, 140, 0.8)", 3.4);
      halo.position.y = y + 0.2;
      g.add(halo);
      halo.userData.vivant = true;
      ajouteLampe(g, 0, y - 0.1, 0, { r: 11, c: [1, 0.74, 0.46], i: 2.6, phase: (lampes.length % 9) + 1 });
    },
    crane(g, e, me) {
      const y = me.y ?? 2.9, os = A.uni("#e2d6ba"), plaqueM = A.uni("#3d2616");
      const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), plaqueM);
      plaque.rotation.x = Math.PI / 2;
      plaque.scale.set(1, 1, 1.15);
      plaque.position.set(0, y, 0.03);
      g.add(plaque);
      boite(0.25, 0.15, 0.14, os, g, null).position.set(0, y + 0.09, 0.12);
      boite(0.15, 0.32, 0.12, os, g, null).position.set(0, y - 0.1, 0.14);
      for (const s of [-1, 1]) {
        boite(0.055, 0.05, 0.03, fer, g, null).position.set(s * 0.06, y + 0.05, 0.2);
        poutre([s * 0.1, y + 0.12, 0.12], [s * 0.42, y + 0.16, 0.15], 0.06, 0.05, os, g, null);
        poutre([s * 0.42, y + 0.16, 0.15], [s * 0.66, y + 0.36, 0.12], 0.045, 0.04, os, g, null);
        poutre([s * 0.66, y + 0.36, 0.12], [s * 0.72, y + 0.47, 0.1], 0.03, 0.03, fer, g, null);
      }
    },
    tete(g, e, me) {
      boite(0.42, 0.5, 0.05, A.uni("#6f4426"), g).position.set(0, (me.y ?? 2.4) + 0.1, 0.02);
      boite(0.22, 0.42, 0.4, A.uni("#7a5a3a"), g).position.set(0, me.y ?? 2.4, 0.2);
      for (const s of [-1, 1]) poutre([s * 0.1, (me.y ?? 2.4) + 0.2, 0.15], [s * 0.42, (me.y ?? 2.4) + 0.65, 0.15], 0.04, 0.05, A.uni("#d9c294"), g);
    },
  };
  // Les meubles du dispensaire : la réclame, l'établi, la malle, le comptoir du médecin, le secrétaire, la cloison de l'annexe…
  Object.assign(faire, meublesDispensaire({ A, scene, occultants, ajouteLampe, p }));
  /* Ce qui est accroché à un mur (une fenêtre, un tableau, un trophée) va dans le groupe de ce mur : quand le mur s'efface devant la caméra,
     il part avec lui au lieu de flotter dans le vide. Les murs sont ceux du contour, dans son ordre (le nord d'abord). */
  const murDe = (me) => {
    if (!MURAUX.has(me.t)) return null;
    const { i, dist } = murLePlusProche(p.contour, me.x, me.z);
    return dist < 0.45 ? occultants[i] : null;
  };
  // Les fenêtres et les portes fermées de la façade, à leur place (interieurs-plan.js, ouverturesPiece) ; celles de l'étage vont à l'étage.
  const ouv = ouverturesPiece(p, MONDE.facades);
  /* Ce qui se dresse dans la pièce (une étagère, une armoire, le guichet de la banque) et ce qui pend du plafond (un lustre, la roue de la gare) :
     de haut et de loin, en cavalière, l'un cache ce qui est derrière lui sur plusieurs mètres, l'autre passe devant la tête du perso. Chacun a son
     groupe, comme un mur, et s'efface seul quand il le cache (scene.js, efface : un meuble se coupe à sa base, une lampe pendue s'en va). */
  const sousPlafond = p.etage?.h ?? h;
  const aPart = (me) => {
    if (PENDUS.has(me.t)) {
      const y = me.y ?? (me.t === "roue" ? 2.6 : 3), r = me.t === "roue" ? 0.85 : 0.5;
      return { poly: [[me.x - r, me.z - r], [me.x + r, me.z - r], [me.x + r, me.z + r], [me.x - r, me.z + r]], h: sousPlafond + 0.1, suspendu: [y - 0.2, sousPlafond], legers: [] };
    }
    /* Le poêle : de haut, son tuyau dressé jusqu'au plafond fendait en deux le perso qui passait derrière, à quatre mètres (au shérif, chez le
       docteur). Il s'efface au-dessus du poêle, qui reste entier (coupeMin). */
    if (me.t === "poele") {
      const { x1, z1, x2, z2, h: hm } = emprise(me);
      return { poly: [[x1, z1], [x2, z1], [x2, z2], [x1, z2]], h: h + 0.3, coupeMin: hm + 0.05, meuble: true, legers: [] };
    }
    if (!HAUTS.has(me.t)) return null;
    const { x1, z1, x2, z2, h: hm } = emprise(me);
    return hm < 1.5 ? null : { poly: [[x1, z1], [x2, z1], [x2, z2], [x1, z2]], h: hm + 0.3, meuble: true, legers: [] };
  };
  for (const me of [...p.meubles, ...ouv.meubles]) {
    const g = new THREE.Group();
    g.position.set(me.x, 0, me.z);
    g.rotation.y = me.a ?? ((me.q ?? 0) * Math.PI) / 2;
    const mur = murDe(me), seul = mur ? null : aPart(me);
    if (seul) {
      Object.assign(seul, { groupe: new THREE.Group(), opacite: 1, vise: 1, matieres: [] });
      scene.add(seul.groupe);
      occultants.push(seul);
    }
    (mur ? mur.groupe : seul ? seul.groupe : groupe).add(g);
    const fait = faire[me.t];
    if (!fait) throw new Error(`meuble inconnu : ${me.t}`);
    const e = SANS[me.t] ? { w: me.w, h: me.y } : emprise(me);
    fait(g, e, me);
    if (mur || seul) g.traverse((c) => { if (c.isMesh) c.userData.mural = true; });
    // Sa lueur (un sprite) part avec lui quand la coupe passe dessous.
    if (seul) g.traverse((c) => { if (c.isSprite) seul.legers.push(c); });
  }
  K.fusionner(groupe);
  /* Chaque mur, avec ce qui y pend. Les matières partagées avec le reste de la pièce y sont remplacées par leurs jumelles (K.jumelle), qui ont leur propre coupe ;
     ce qui ne se coupe pas (une vitre éclairée, un rai de soleil) reste à part et disparaît d'un coup quand la coupe passe sous la fenêtre. */
  for (const o of occultants) {
    const g = o.groupe, jumelles = new Map(), entiers = [];
    g.traverse((c) => {
      if (!c.isMesh || !c.userData.mural) return;
      if (c.material.userData?.g) {
        if (!jumelles.has(c.material)) jumelles.set(c.material, K.jumelle(c.material));
        c.material = jumelles.get(c.material);
      } else {
        c.userData.vivant = true;
        entiers.push(c);
      }
    });
    K.fusionner(g);
    /* Les vitres d'un même mur, et leurs rais, en un seul dessin chacun : elles partent ensemble quand la coupe passe sous elles (elles sont à la même
       hauteur, à peu de chose près). Une pièce qui a toutes les fenêtres de sa façade en aurait sinon deux appels de dessin chacune. */
    const parMatiere = new Map();
    for (const c of entiers) parMatiere.set(c.material, [...(parMatiere.get(c.material) || []), c]);
    for (const [mat, liste] of parMatiere) {
      if (liste.length < 2 || !liste.every((c) => c.geometry.attributes.position && !c.children.length)) continue;
      g.updateMatrixWorld(true);
      const inverse = new THREE.Matrix4().copy(g.matrixWorld).invert(), geos = liste.map((c) => { const q = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(); return q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, c.matrixWorld)); });
      const noms = Object.keys(geos[0].attributes).filter((n) => geos.every((q) => q.attributes[n]));
      const tout = new THREE.BufferGeometry();
      for (const n of noms) tout.setAttribute(n, new THREE.Float32BufferAttribute(geos.flatMap((q) => [...q.attributes[n].array]), q0(geos, n)));
      const un = new THREE.Mesh(tout, mat);
      Object.assign(un.userData, liste[0].userData);
      un.renderOrder = liste[0].renderOrder;
      for (const c of liste) { c.parent.remove(c); entiers.splice(entiers.indexOf(c), 1); }
      g.add(un);
      entiers.push(un);
    }
    g.traverse((c) => { if (c.material && !c.userData.vivant && !o.matieres.includes(c.material)) o.matieres.push(c.material); });
    for (const mt of o.matieres) mt.userData.transparente = mt.transparent;
    if (entiers.length) {
      g.updateMatrixWorld(true);
      (o.entiers ||= []).push(...entiers.map((m) => ({ m, y: Math.max(1.1, new THREE.Box3().setFromObject(m).min.y) })));
    }
  }
  /* Ce qu'on voit par les portes : le vrai dehors (portails.js), pris depuis le seuil au moment où l'on entre (main.js, voirDehors). Un paysage peint
     (un fort, des maisons) s'y voyait comme un décor de théâtre ; le dégradé de jour qui l'avait remplacé n'était qu'une lumière. Avant la prise, ou
     sans elle, la porte montre encore ce jour, qui suit l'heure (main.js, lumieresDedans). Chaque porte a le sien, posé dans le trou du mur, au ras
     de sa face de dehors ; il part avec son mur quand celui-ci s'efface. */
  const portails = [];
  mursDef.forEach((md, i) => {
    for (const { e, l: pl } of md.portes) {
      const P = portail("jour", cibleCommune(portails.length));
      const v = new THREE.Mesh(new THREE.PlaneGeometry(pl + 0.12, 2.72), P.m);
      v.position.set(e.lx - e.ln[0] * 0.31, 1.36, e.lz - e.ln[1] * 0.31);
      v.rotation.y = Math.atan2(e.ln[0], e.ln[1]);
      scene.add(v);
      (occultants[i].entiers ||= []).push({ m: v, y: 2.2 });
      jours.push({ m: { color: P.U.uTeinte.value }, c: new THREE.Color(1, 1, 1) });
      portails.push({ ...P, lx: e.lx, lz: e.lz, ln: e.ln, entree: e });
    }
  });

  // Les battants du saloon.
  const pivots = [];
  if (p.battants) {
    const bois = A.bois("#8f6236", { debout: true, nb: 7 });
    for (const s of [-1, 1]) {
      const gond = new THREE.Group();
      gond.position.set(u + s * lp / 2, 0, d / 2 - 0.05);
      const v = boite(lp / 2 - 0.02, 1.15, 0.05, bois, gond);
      v.position.set(-s * (lp / 4), 1.35, 0);
      scene.add(gond);
      pivots.push({ gond, s, angle: 0, v: 0 });
    }
  }

  const dessus = p.etage ? ajouterEtage({ ...p, etage: { ...p.etage, fenetres: ouv.fenetres, portes: ouv.portes } }, { scene, occultants, lampes }) : null;
  // ---- Les gens.
  /* Si y est donné, il vaut (assis sur une chaise, à l'étage) ; sinon il suit le sol sous ses pieds : le plancher du sol, ou le caillebotis d'un comptoir. */
  const gens = (p.gens || []).map((q) => ({ f: creerFigurant(scene, q.g, q.qui), ...q, x0: q.x, z0: q.z, xc: q.x, zc: q.z, cible: 1, attend: Math.random() * 3 }));
  for (const q of gens) q.f.assis = Boolean(q.assis);
  const idPiece = Object.keys(PIECES).find((k) => PIECES[k] === p);
  const solides = prepare(solidesPiece(p));
  const limites = limitesPiece(p);
  // Les miroirs : une prise de vue de la pièce, une fois, depuis chacun d'eux.
  let pris = false;
  const capturer = (renderer) => {
    if (pris || !miroirs.length) return;
    pris = true;
    for (const { v, mat } of miroirs) {
      const cible = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
      const cam = new THREE.CubeCamera(0.1, 80, cible);
      v.getWorldPosition(cam.position);
      const nW = new THREE.Vector3(0, 0, 1).transformDirection(v.matrixWorld);
      cam.position.addScaledVector(nW, 0.1);
      scene.add(cam);
      v.visible = false;
      cam.update(renderer, scene);
      v.visible = true;
      scene.remove(cam);
      mat.envMap = cible.texture;
      mat.reflectivity = 0.92;
      mat.needsUpdate = true;
    }
  };
  /* Le jour de la pièce, que main.js (lumieresDedans) teinte selon l'heure : celui de l'étage s'il y en a un, et celui des vitres et des portes d'en bas.
     Les fenêtres n'éclairaient déjà plus la nuit ; leurs vitres restaient pourtant blanches comme à midi. */
  const jourPiece = {
    color: {
      setRGB(r, v, b) {
        dessus?.jour?.color.setRGB(r, v, b);
        for (const j of jours) j.m.color.setRGB(j.c.r * r, j.c.g * v, j.c.b * b);
        return this;
      },
    },
  };
  return {
    lampes, rais, capturer, portails,
    p, scene, solides, limites, occultants, jour: jourPiece, contour: p.contour,
    maj(dt, now, corps, camera) {
      for (const q of gens) {
        let vx = 0, vz = 0;
        if (q.va) {
          if (q.attend > 0) q.attend -= dt;
          else {
            const [tx, tz] = q.cible ? q.va : [q.x0, q.z0];
            const dx = tx - q.xc, dz = tz - q.zc, n = Math.hypot(dx, dz);
            if (n < 0.1) { q.cible = q.cible ? 0 : 1; q.attend = 2 + Math.random() * 4; }
            else { vx = (dx / n) * 1.3; vz = (dz / n) * 1.3; q.xc += vx * dt; q.zc += vz * dt; }
          }
        }
        /* Celui de la ville qui travaille ici n'y est que s'il y est entré (gens.js) : le shérif à son bureau, sinon sa chaise vide. La nuit, il y dort.
           À son bureau, il lit ses avis de recherche à voix haute, comme au Kafmonde 2D (sherif.js). */
        const ici = q.qui ? presence(q.qui, idPiece) : true, dort = Boolean(ici?.tache?.dort);
        if (dort !== q.dort) { q.dort = dort; q.f.mimique(dort ? 9 : -1, now, 3.6e6); }
        const dit = ici && !dort && PAROLES[q.qui]?.bureau;
        if (dit && (q.tDire = (q.tDire ?? 4) - dt) <= 0) {
          q.tDire = 17;
          q.nDire = ((q.nDire ?? -1) + 1) % dit.length;
          q.f.dire(dit[q.nDire], now, 3000);
        }
        // Ceux d'en haut : on ne les voit que si le plancher qui les porte est là.
        const vu = Boolean(ici) && (!(dessus && (q.y ?? 0) > 2) || corps.y > dessus.H - 1);
        if (vu !== q.vu) { q.f.montrer(vu); q.vu = vu; }
        if (vu) q.f.maj(q.xc, q.y ?? solSous(solides, q.xc, q.zc, 1), q.zc, vx, vz, camera, now, dt, 1, true);
      }
      for (const b of pivots) {
        const pres = Math.hypot(corps.x - u, corps.z - d / 2) < 1.9;
        b.v += (((pres ? 1.25 : 0) - b.angle) * 46 - b.v * 3.4) * dt;
        b.angle += b.v * dt;
        b.gond.rotation.y = b.s * b.angle;
      }
    },
  };
}
const q0 = (geos, n) => geos[0].attributes[n].itemSize;
const SANS = { tapis: 1, lustre: 1, miroir: 1, tableau: 1, fenetre: 1, rideau: 1, lampe: 1, tete: 1, roue: 1, crane: 1 };
// Ce qui s'accroche à un mur, et s'efface avec lui.
// Ce qu'on coupe seul, en cavalière (s'il fait plus de 1,5 m) ; ce qui pend du plafond.
const HAUTS = new Set(["etagere", "armoire", "coffre", "guichet", "cercueilDebout", "mannequin"]);
const PENDUS = new Set(["lustre", "roue"]);
const MURAUX = new Set(["fenetre", "tableau", "tete", "crane", ...MURAUX_DISPENSAIRE]);
const JETON = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 8);
const VERRE = new THREE.CylinderGeometry(0.04, 0.03, 0.12, 8);
const BOUTEILLE = new THREE.CylinderGeometry(0.03, 0.05, 0.32, 8);
const BILLE = new THREE.SphereGeometry(0.045, 8, 6);
const SAC = new THREE.SphereGeometry(0.4, 9, 7);
SAC.scale(1, 0.55, 0.72);
