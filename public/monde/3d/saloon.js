/* Armadillo en 3D — le saloon, le premier bâtiment fini : deux étages de planches rouges, le porche qui fait le tour, le balcon,
   l'escalier extérieur, la fausse façade, les battants qui s'ouvrent quand on s'approche, les lanternes et les fenêtres qui
   s'allument le soir. Tout est un objet à part : rien n'est découpé dans une image. */
import * as THREE from "./vendor/three.module.min.js";
import { versMonde as M, ECHELLE as S, BATIMENTS, SALOON as D } from "./plan.js";
import * as K from "./kit.js";

const ROUGE = "#99482f", ROUGE_HAUT = "#a2533a", CLAIR = "#ad7f4e", PLANCHER = "#8b6239", SOMBRE = "#5c3f27", TOIT = "#5e4a3e";
const VITRE_NUIT = new THREE.Color("#ffc873"), VITRE_JOUR = new THREE.Color("#2b3b55");

export function saloon() {
  const groupe = new THREE.Group();
  groupe.name = "saloon";
  const balcon = new THREE.Group();
  balcon.name = "saloon-balcon";
  groupe.add(balcon);

  // Ce qui s'efface avec le bâtiment et ce qui s'efface avec le balcon ont chacun leurs matières.
  const matieres = () => {
    const encre = K.encre();
    return {
      encre, mur: K.planches(ROUGE), murHaut: K.planches(ROUGE_HAUT), clair: K.planches(CLAIR, { nb: 2 }), sombre: K.planches(SOMBRE, { nb: 2 }),
      plancher: K.planches(PLANCHER, { nb: 12 }), toit: K.tuiles(TOIT), rampe: K.toon(CLAIR),
    };
  };
  const m = matieres(), mb = matieres();
  const noir = new THREE.MeshBasicMaterial({ color: "#150d08" });
  const vitre = new THREE.MeshBasicMaterial({ color: VITRE_JOUR.clone() });
  const lampe = new THREE.MeshBasicMaterial({ color: "#7a5a2c" });
  const lueurs = [];

  // ---------------------------------------------------------------- petits outils
  const boite = (w, h, d, matiere, parent, encreM = m.encre, e = 0.03) => {
    const b = new THREE.Mesh(K.uvMetres(new THREE.BoxGeometry(w, h, d), w, h, d), matiere);
    b.castShadow = b.receiveShadow = true;
    if (encreM) K.encrer(b, encreM, e);
    parent.add(b);
    return b;
  };
  const prisme = (poly, y0, y1, matiere, parent, encreM = m.encre) => {
    const forme = new THREE.Shape(poly.map(([x, y]) => { const [wx, wz] = M(x, y); return new THREE.Vector2(wx, -wz); }));
    const geo = new THREE.ExtrudeGeometry(forme, { depth: y1 - y0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const p = new THREE.Mesh(geo, matiere);
    p.position.y = y0;
    p.castShadow = p.receiveShadow = true;
    if (encreM) K.encrer(p, encreM, 0.03);
    parent.add(p);
    return p;
  };
  // Une boîte longue d'un point à un autre du plan, à la hauteur y.
  const entre = (a, b, y, haut, epais, matiere, parent, encreM = m.encre, e = 0.025) => {
    const [ax, az] = M(...a), [bx, bz] = M(...b);
    const len = Math.hypot(bx - ax, bz - az);
    const p = boite(len, haut, epais, matiere, parent, encreM, e);
    p.position.set((ax + bx) / 2, y + haut / 2, (az + bz) / 2);
    p.rotation.y = -Math.atan2(bz - az, bx - ax);
    return p;
  };
  // Un repère posé sur un mur : son +z sort du mur, son x longe le mur, son origine est au sol.
  const surMur = (x, y, i, parent = groupe) => {
    const a = M(...D.murs[i]), b = M(...D.murs[(i + 1) % D.murs.length]);
    const nx = b[1] - a[1], nz = -(b[0] - a[0]);
    const n = Math.hypot(nx, nz);
    const r = new THREE.Group();
    const [wx, wz] = M(x, y);
    r.position.set(wx + (nx / n) * 0.13, 0, wz + (nz / n) * 0.13);
    r.rotation.y = Math.atan2(nx, nz);
    parent.add(r);
    return r;
  };
  const planPeint = (largeur, hauteur, matiere, parent, y, z = 0.02) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), matiere);
    p.position.set(0, y, z);
    parent.add(p);
    return p;
  };

  // ---------------------------------------------------------------- murs, poteaux d'angle, ceintures
  const n = D.murs.length;
  for (let i = 0; i < n; i += 1) {
    const a = D.murs[i], b = D.murs[(i + 1) % n];
    entre(a, b, 0, D.hRez, 0.26, m.mur, groupe, m.encre, 0.02);
    entre(a, b, D.hRez, D.hEtage - D.hRez, 0.26, m.murHaut, groupe, m.encre, 0.02);
    entre(a, b, D.hRez + 0.2, 0.34, 0.42, m.clair, groupe);
    entre(a, b, D.hEtage - 0.1, 0.4, 0.5, m.clair, groupe);
    entre(a, b, 0, 0.3, 0.38, m.sombre, groupe);
    const [x, z] = M(...a);
    const coin = boite(0.42, D.hEtage + 0.1, 0.42, m.clair, groupe);
    coin.position.set(x, (D.hEtage + 0.1) / 2, z);
  }

  // ---------------------------------------------------------------- le toit : le grand pignon au milieu, une aile presque plate de chaque côté, le petit pignon à l'ouest
  {
    const P = D.pignon, Q = D.petitPignon, H1 = P.hAvantToit, H2 = P.hFaitage, basOuest = D.hEtage + 0.25, basEst = H1 - 0.55;
    const pan = (points) => {
      const coins = points.map(([x, y, h]) => { const [wx, wz] = M(x, y); return [wx, h, wz]; });
      const tri = [];
      for (let i = 1; i < coins.length - 1; i += 1) tri.push(coins[0], coins[i], coins[i + 1]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(tri.flatMap(([x, y, z]) => [x, z + y]), 2));
      geo.computeVertexNormals();
      const toit = new THREE.Mesh(geo, m.toit);
      toit.castShadow = toit.receiveShadow = true;
      const dessous = new THREE.Mesh(geo, m.encre);
      dessous.position.y = -0.05;
      groupe.add(toit, dessous);
    };
    m.toit.side = THREE.DoubleSide;
    const mx = (P.x1 + P.x2) / 2, y1 = P.y1 - 4, y2 = P.y2 + 4;
    pan([[P.x1 - 4, y1, H1 - 0.22], [mx, y1, H2], [mx, y2, H2], [P.x1 - 4, y2, H1 - 0.22]]);
    pan([[P.x2 + 4, y1, H1 - 0.22], [mx, y1, H2], [mx, y2, H2], [P.x2 + 4, y2, H1 - 0.22]]);
    pan([[260, y1, basOuest], [P.x1, y1, H1 - 0.1], [P.x1, 287, H1 - 0.1], [260, 233, basOuest]]);
    pan([[438, y1, basEst], [P.x2, y1, H1 - 0.1], [P.x2, 270, H1 - 0.1], [438, 270, basEst]]);
    // Le petit pignon : son faîtage va du mur ouest jusque dans le grand toit, les pans se coupent d'eux-mêmes.
    const ym = (Q.y1 + Q.y2) / 2;
    pan([[Q.x - 4, Q.y1 - 3, Q.hAvantToit - 0.2], [Q.x - 4, ym, Q.hFaitage], [Q.xFin, ym, Q.hFaitage], [Q.xFin, Q.y1 - 3, Q.hAvantToit - 0.2]]);
    pan([[Q.x - 4, Q.y2 + 3, Q.hAvantToit - 0.2], [Q.x - 4, ym, Q.hFaitage], [Q.xFin, ym, Q.hFaitage], [Q.xFin, Q.y2 + 3, Q.hAvantToit - 0.2]]);

    // Ce qui monte au-dessus de l'étage : les côtés du pignon, le mur est, et le mur plat de l'arrière et de l'aile est.
    for (const [a, b] of [[[P.x1, P.y1], [P.x1, P.y2]], [[P.x2, P.y1], [P.x2, P.y2]], [[264, 131], [P.x1, 131]], [[P.x2, 131], [434, 131]], [[P.x2, 266], [434, 266]]]) {
      entre(a, b, D.hEtage, H1 - D.hEtage, 0.26, m.murHaut, groupe, m.encre, 0.02);
    }
    entre([434, 131], [434, 266], D.hEtage, basEst - D.hEtage, 0.26, m.murHaut, groupe, m.encre, 0.02);
    entre([434, 131], [434, 266], basEst - 0.12, 0.2, 0.44, m.clair, groupe);
    for (const [a, b] of [[[264, 131], [P.x1, 131]], [[P.x2, 131], [434, 131]], [[P.x2, 266], [434, 266]]]) entre(a, b, H1 - 0.05, 0.22, 0.42, m.clair, groupe);

    // Un pignon : le mur en pointe, ses planches de rive et sa ferme apparente.
    const pignon = (repere, w, h1, h2) => {
      const forme = new THREE.Shape();
      forme.moveTo(-w / 2, 0);
      forme.lineTo(w / 2, 0);
      forme.lineTo(w / 2, h1 - D.hEtage);
      forme.lineTo(0, h2 - D.hEtage);
      forme.lineTo(-w / 2, h1 - D.hEtage);
      forme.closePath();
      const g = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.26, bevelEnabled: false }), m.murHaut);
      g.position.set(0, D.hEtage, -0.26);
      g.castShadow = true;
      repere.add(g);
      const pente = Math.atan2(h2 - h1, w / 2);
      const long = Math.hypot(h2 - h1, w / 2) + 0.55;
      for (const s of [-1, 1]) {
        const rive = boite(long, 0.26, 0.2, m.clair, repere);
        rive.position.set((s * w) / 4, (h1 + h2) / 2 + 0.08, 0.1);
        rive.rotation.z = -s * pente;
      }
      boite(w - 0.5, 0.2, 0.14, m.clair, repere).position.set(0, h1 + 0.08, 0.07);
      boite(0.2, h2 - h1 - 0.2, 0.14, m.clair, repere).position.set(0, (h1 + h2) / 2, 0.07);
      for (const s of [-1, 1]) {
        const dx = w / 4, dy = (h2 - h1) / 2;
        const jambe = boite(Math.hypot(dx, dy), 0.14, 0.12, m.clair, repere);
        jambe.position.set((s * dx) / 2, h1 + 0.12 + dy / 2, 0.07);
        jambe.rotation.z = s * Math.atan2(dy, dx);
      }
    };
    const w = (P.x2 - P.x1) * S;
    pignon(surMur(mx, P.y2, 4), w, H1, H2);
    pignon(surMur(mx, P.y1, 0), w, H1, H2);
    pignon(surMur(Q.x, ym, 6), (Q.y2 - Q.y1) * S, Q.hAvantToit, Q.hFaitage);

    // Le tuyau du poêle, sur le faîtage.
    const [tx, tz] = M(mx, 190);
    const tuyau = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 10), K.toon("#4a4a4e"));
    tuyau.position.set(tx, H2 + 0.5, tz);
    tuyau.castShadow = true;
    groupe.add(tuyau);
  }

  // ---------------------------------------------------------------- la fausse façade, au-dessus de l'entrée : large, basse, le sommet en gradins
  {
    const large = 10, milieu = 7.3, base = D.hEtage - 0.05, epaule = 1.05, sommet = 2.05;
    const f = new THREE.Shape();
    f.moveTo(-large / 2, 0);
    f.lineTo(-large / 2, epaule);
    f.lineTo(-milieu / 2, epaule);
    f.lineTo(-milieu / 2, sommet);
    f.lineTo(milieu / 2, sommet);
    f.lineTo(milieu / 2, epaule);
    f.lineTo(large / 2, epaule);
    f.lineTo(large / 2, 0);
    f.closePath();
    const r = surMur(D.entree.x, D.entree.y, D.face);
    const geo = new THREE.ExtrudeGeometry(f, { depth: 0.28, bevelEnabled: false });
    const facade = new THREE.Mesh(geo, m.murHaut);
    facade.position.set(0, base, -0.02);
    facade.castShadow = true;
    K.encrer(facade, m.encre, 0.05);
    r.add(facade);
    boite(milieu + 0.5, 0.26, 0.55, m.clair, r).position.set(0, base + sommet + 0.1, 0.12);
    for (const s of [-1, 1]) boite((large - milieu) / 2 + 0.2, 0.2, 0.45, m.clair, r).position.set(s * (large + milieu) / 4, base + epaule + 0.08, 0.12);
    const planche = boite(6.6, 1.35, 0.16, K.toon(CLAIR), r);
    planche.position.set(0, base + 1.08, 0.34);
    const texte = K.peinture(1024, 210, (g, w, h) => {
      g.fillStyle = "#c79a63";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(60, 35, 18, 0.45)";
      g.lineWidth = 3;
      for (let y = 30; y < h; y += 44) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 3); g.stroke(); }
      g.strokeStyle = K.ENCRE;
      g.lineWidth = 14;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = "#3a2112";
      g.font = `700 165px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.letterSpacing = "26px";
      g.fillText("SALOON", w / 2 + 12, h / 2 + 8);
    });
    planPeint(6.5, 1.25, K.toon("#ffffff", { map: texte }), r, base + 1.08, 0.43);
    // La plaque, juste au-dessus des battants.
    const r2 = surMur(D.entree.x, D.entree.y, D.face);
    const plaque = K.peinture(512, 96, (g, w, h) => {
      g.fillStyle = "#b58a56";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#3a2112";
      g.font = `700 54px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("CHEZ DR SKY JAMES", w / 2, h / 2 + 3);
    });
    const support = boite(3, 0.56, 0.1, K.toon(CLAIR), r2);
    support.position.set(0, 3.32, 0.06);
    planPeint(2.9, 0.48, K.toon("#ffffff", { map: plaque }), r2, 3.32, 0.12);
  }

  // ---------------------------------------------------------------- les montants qui rythment les murs
  for (const c of D.montants) boite(0.24, D.hEtage + 0.1, 0.16, m.clair, surMur(c.x, c.y, c.i)).position.set(0, (D.hEtage + 0.1) / 2, 0.06);

  // ---------------------------------------------------------------- fenêtres : un cadre, une vitre, des croisillons
  const fenetre = (x, y, i, sol) => {
    const r = surMur(x, y, i);
    const w = 1.25, h = 1.85, c = sol + 0.85 + h / 2;
    planPeint(w, h, vitre, r, c, 0.03);
    for (const dx of [-w / 2, w / 2]) boite(0.16, h + 0.18, 0.12, m.clair, r).position.set(dx, c, 0.05);
    for (const dy of [-h / 2, h / 2]) boite(w + 0.3, 0.17, 0.14, m.clair, r).position.set(0, c + dy, 0.06);
    boite(0.06, h, 0.05, m.sombre, r, null).position.set(0, c, 0.04);
    for (const dy of [-h / 6, h / 6]) boite(w, 0.06, 0.05, m.sombre, r, null).position.set(0, c + dy, 0.04);
  };
  for (const f of D.fenetresRez) fenetre(f.x, f.y, f.i, 0.44);
  for (const f of D.fenetresEtage) fenetre(f.x, f.y, f.i, D.hBalcon);

  // ---------------------------------------------------------------- les portes : les battants en bas, une porte double au balcon
  const pivots = [];
  {
    const r = surMur(D.entree.x, D.entree.y, D.face);
    const y0 = D.hDeck, w = 2.1, h = 2.45;
    planPeint(w, h, noir, r, y0 + h / 2, 0.025);
    for (const s of [-1, 1]) boite(0.2, h + 0.1, 0.2, m.clair, r).position.set(s * (w / 2 + 0.1), y0 + (h + 0.1) / 2, 0.06);
    boite(w + 0.5, 0.22, 0.24, m.clair, r).position.set(0, y0 + h + 0.1, 0.08);
    // Les battants : chacun tourne autour de son gond.
    for (const s of [-1, 1]) {
      const gond = new THREE.Group();
      gond.position.set(s * w / 2, y0 + 0.65, 0.09);
      gond.userData.vivant = true;
      r.add(gond);
      const forme = new THREE.Shape();
      forme.moveTo(0, 0);
      forme.lineTo(-s * w / 2, 0);
      forme.lineTo(-s * w / 2, 1.05);
      forme.quadraticCurveTo(-s * w * 0.22, 1.55, 0, 1.42);
      forme.closePath();
      const volet = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.07, bevelEnabled: false }), K.planches("#9a6233", { nb: 16 }));
      volet.castShadow = true;
      K.encrer(volet, m.encre, 0.02);
      gond.add(volet);
      pivots.push({ gond, s, angle: 0, vitesse: 0 });
    }
    // Les portes pleines : celle du balcon sur le pan coupé, et celles que donne le plan.
    const porte2 = K.planches("#e0cda6", { debout: true, nb: 5 });
    const portePleine = (repere, sol) => {
      const h2 = 2.5, w2 = 2, c2 = sol + h2 / 2;
      planPeint(w2, h2, porte2, repere, c2, 0.03);
      boite(0.07, h2, 0.05, m.sombre, repere, null).position.set(0, c2, 0.05);
      for (const s of [-1, 1]) boite(0.2, h2 + 0.1, 0.18, m.clair, repere).position.set(s * (w2 / 2 + 0.1), c2, 0.05);
      boite(w2 + 0.5, 0.22, 0.22, m.clair, repere).position.set(0, sol + h2 + 0.1, 0.07);
    };
    portePleine(r, D.hBalcon);
    for (const p of D.portes) portePleine(surMur(p.x, p.y, p.i), p.sol);

    // La fenêtre condamnée, derrière : un cadre sombre et des planches clouées en travers.
    for (const f of D.fenetresCondamnees) {
      const rf = surMur(f.x, f.y, f.i);
      const fw = 1.25, fh = 1.85, c = f.sol + 0.85 + fh / 2;
      planPeint(fw, fh, noir, rf, c, 0.03);
      for (const dx of [-fw / 2, fw / 2]) boite(0.16, fh + 0.18, 0.12, m.clair, rf).position.set(dx, c, 0.05);
      for (const dy of [-fh / 2, fh / 2]) boite(fw + 0.3, 0.17, 0.14, m.clair, rf).position.set(0, c + dy, 0.06);
      for (const [dy, a] of [[0.5, 0.18], [0, -0.14], [-0.5, 0.1]]) {
        const planche = boite(fw + 0.5, 0.26, 0.06, K.planches("#8a6a44", { nb: 2 }), rf, m.encre, 0.02);
        planche.position.set(0, c + dy, 0.13);
        planche.rotation.z = a;
      }
    }

    // Les lanternes de chaque côté des battants et leur lumière ; les affiches WANTED en dessous.
    const lumieres = [];
    for (const s of [-1, 1]) {
      const l = new THREE.Group();
      l.position.set(s * 2.05, y0 + 2.4, 0);
      r.add(l);
      boite(0.08, 0.08, 0.5, m.sombre, l, null).position.set(0, 0.35, 0.25);
      const corps = boite(0.34, 0.5, 0.34, lampe, l, m.encre, 0.035);
      corps.castShadow = false;
      corps.position.set(0, 0, 0.42);
      boite(0.44, 0.09, 0.44, m.sombre, l, null).position.set(0, 0.3, 0.42);
      const halo = K.lueur("rgba(255, 196, 110, 1)", 3.8);
      halo.position.set(0, 0, 0.5);
      l.add(halo);
      lueurs.push(halo);
      const pt = new THREE.PointLight("#ffb46a", 0, 11, 1.8);
      pt.position.set(0, -0.1, 1);
      l.add(pt);
      lumieres.push(pt);
      const affiche = K.peinture(256, 340, (g, w, h) => {
        g.fillStyle = "#e6d6ae";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#3a2112";
        g.textAlign = "center";
        g.font = `700 54px ${K.POLICE}`;
        g.fillText("WANTED", w / 2, 62);
        g.strokeRect(58, 84, 140, 130);
        g.fillStyle = "rgba(58, 33, 18, 0.72)";
        g.beginPath();
        g.ellipse(w / 2, 150, 36, 44, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#3a2112";
        g.font = `700 36px ${K.POLICE}`;
        g.fillText("50 000 KP", w / 2, 268);
        g.font = `400 22px ${K.POLICE}`;
        g.fillText("MORT OU VIF", w / 2, 306);
      });
      const pa = planPeint(0.72, 0.95, K.toon("#ffffff", { map: affiche }), r, y0 + 1.3, 0.03);
      pa.position.x = s * 2.05;
    }
    groupe.userData.lumieres = lumieres;
  }

  // ---------------------------------------------------------------- le plancher du porche, ses poteaux tournés, ses marches
  prisme(D.deck, 0, D.hDeck, m.plancher, groupe);
  const sontMarches = BATIMENTS.find((b) => b.id === "saloon").marches || [];
  for (const b of sontMarches) prisme(b.poly, 0, b.h, m.plancher, groupe);
  {
    // Le fût tourné : le même pour tous, un socle et un chapiteau carrés, de bas en haut.
    const haut = D.hBalcon - 0.2 - D.hDeck, socle = 0.5, chapiteau = 0.2, fut = haut - socle - chapiteau;
    const profil = [[0.09, 0], [0.135, 0.02], [0.1, 0.05], [0.085, 0.12], [0.11, 0.17], [0.085, 0.22], [0.08, 0.62], [0.1, 0.78], [0.08, 0.84], [0.12, 0.9], [0.1, 0.97], [0.15, 1]]
      .map(([r, t]) => new THREE.Vector2(r, t * fut));
    const geoFut = new THREE.LatheGeometry(profil, 10);
    for (const p of D.poteaux) {
      const [x, z] = M(...p);
      boite(0.34, socle, 0.34, m.clair, groupe).position.set(x, D.hDeck + socle / 2, z);
      const f = new THREE.Mesh(geoFut, m.rampe);
      f.position.set(x, D.hDeck + socle, z);
      f.castShadow = true;
      K.encrer(f, m.encre, 0.02);
      groupe.add(f);
      boite(0.38, chapiteau, 0.38, m.clair, groupe).position.set(x, D.hDeck + haut - chapiteau / 2, z);
    }
  }

  // ---------------------------------------------------------------- les garde-corps (en bas, et sur le balcon)
  const garde = (points, y0, y1, parent, mats) => {
    const barreaux = [];
    for (let i = 1; i < points.length; i += 1) {
      const [ax, az] = M(...points[i - 1]), [bx, bz] = M(...points[i]);
      const len = Math.hypot(bx - ax, bz - az);
      const nb = Math.round(len / 0.34);
      for (let k = 0; k <= nb; k += 1) barreaux.push([ax + (bx - ax) * k / nb, az + (bz - az) * k / nb]);
      entre(points[i - 1], points[i], y1 - 0.12, 0.13, 0.16, mats.clair, parent, mats.encre);
      entre(points[i - 1], points[i], y0 + 0.14, 0.09, 0.1, mats.clair, parent, mats.encre);
    }
    const h = y1 - y0 - 0.12;
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, h, 0.075), mats.rampe, barreaux.length);
    const o = new THREE.Object3D();
    barreaux.forEach(([x, z], i) => {
      o.position.set(x, y0 + h / 2, z);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    inst.castShadow = true;
    parent.add(inst);
    K.encrerInstances(inst, mats.encre, 0.022);
  };
  for (const g of D.gardesBas) garde(g, D.hDeck, D.hDeck + 0.9, groupe, m);

  // Une poutre entre deux points de l'espace, et une rampe en pente entre deux points du plan.
  const poutre = (a, b, haut, epais, matiere, parent, encreM = m.encre) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const p = boite(len, haut, epais, matiere, parent, encreM, 0.02);
    p.position.copy(a).addScaledVector(d, 0.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    return p;
  };
  const rampe = (a, ya, b, yb, parent, mats) => {
    const [ax, az] = M(...a), [bx, bz] = M(...b);
    const A = (dy) => new THREE.Vector3(ax, ya + dy, az), B = (dy) => new THREE.Vector3(bx, yb + dy, bz);
    poutre(A(0.9), B(0.9), 0.12, 0.14, mats.clair, parent, mats.encre);
    poutre(A(0.14), B(0.14), 0.08, 0.1, mats.clair, parent, mats.encre);
    const nb = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.34));
    for (let k = 0; k <= nb; k += 1) {
      const t = k / nb;
      const barreau = boite(0.07, 0.78, 0.07, mats.rampe, parent, mats.encre, 0.018);
      barreau.position.set(ax + (bx - ax) * t, ya + (yb - ya) * t + 0.52, az + (bz - az) * t);
    }
    for (const [x, y, z] of [[ax, ya, az], [bx, yb, bz]]) boite(0.16, 1.02, 0.16, mats.clair, parent, mats.encre, 0.02).position.set(x, y + 0.5, z);
  };
  for (const [a, b] of D.rampesMarches) rampe(a, D.hDeck, b, 0.11, groupe, m);

  // ---------------------------------------------------------------- le balcon : à part, il s'efface seul quand il cache le perso
  prisme(D.balcon, D.hBalcon - 0.2, D.hBalcon, mb.plancher, balcon, mb.encre);
  prisme(D.palier, D.hBalcon - 0.2, D.hBalcon, mb.plancher, balcon, mb.encre);
  garde(D.gardeBalcon, D.hBalcon, D.hBalcon + 1, balcon, mb);
  // Les grands panneaux sur la rambarde.
  for (const p of D.panneaux) {
    const [x1, z] = M(p.x1, 315), [x2] = M(p.x2, 315);
    const w = x2 - x1 - 0.2;
    const fond = boite(w, 0.86, 0.08, K.toon(CLAIR), balcon, mb.encre);
    fond.position.set((x1 + x2) / 2, D.hBalcon + 0.56, z + 0.11);
    const tex = K.peinture(1024, 220, (g, l, h) => {
      g.fillStyle = "#e0cfa8";
      g.fillRect(0, 0, l, h);
      g.strokeStyle = K.ENCRE;
      g.lineWidth = 12;
      g.strokeRect(0, 0, l, h);
      g.fillStyle = "#3a2112";
      g.font = `700 112px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(p.texte, l / 2, h / 2 + 6, l - 60);
    });
    const peint = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, 0.8), K.toon("#ffffff", { map: tex }));
    peint.position.set((x1 + x2) / 2, D.hBalcon + 0.56, z + 0.16);
    balcon.add(peint);
  }
  for (const p of D.poteauxBalcon) {
    const [x, z] = M(...p);
    const b = boite(0.24, 1.08, 0.24, mb.clair, balcon, mb.encre);
    b.position.set(x, D.hBalcon + 0.54, z);
  }

  // ---------------------------------------------------------------- l'escalier extérieur : du sol au palier, une rampe de chaque côté
  {
    const e = D.escalier;
    const large = (e.x2 - e.x1) * S, cx = M((e.x1 + e.x2) / 2, 0)[0];
    for (let i = 0; i < e.marches; i += 1) {
      const y = e.y1 + ((e.y2 - e.y1) * (i + 0.5)) / e.marches;
      const haut = (D.hBalcon * (i + 1)) / e.marches;
      const [, z] = M(0, y);
      const marche = boite(large, 0.1, (e.y2 - e.y1) * S / e.marches + 0.04, m.plancher, groupe);
      marche.position.set(cx, haut - 0.05, z);
    }
    const [, z1] = M(0, e.y1), [, z2] = M(0, e.y2);
    // Les limons, de chaque côté.
    for (const dx of [-large / 2, large / 2]) {
      poutre(new THREE.Vector3(cx + dx, -0.05, z1), new THREE.Vector3(cx + dx, D.hBalcon - 0.1, z2), 0.34, 0.16, m.clair, groupe);
    }
    for (const x of [e.x1, e.x2]) rampe([x, e.y1], 0, [x, e.y2], D.hBalcon, groupe, m);
    // Les pieds qui le portent, et ceux du palier.
    for (const t of [0.45, 0.8]) {
      const haut = D.hBalcon * t - 0.1;
      for (const dx of [-large / 2, large / 2]) boite(0.16, haut, 0.16, m.clair, groupe).position.set(cx + dx, haut / 2, z1 + (z2 - z1) * t);
    }
    for (const p of [[e.x1, e.y2], [246, 205]]) {
      const [x, z] = M(...p);
      const haut = D.hBalcon - 0.2;
      boite(0.2, haut, 0.2, m.clair, groupe).position.set(x, haut / 2, z);
    }
  }

  // ---------------------------------------------------------------- les tonneaux, les caisses, les abreuvoirs
  for (const t of D.tonneaux) {
    const [x, z] = M(t.x, t.y);
    const bois = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 14, 3), K.planches("#9b6a3a", { debout: true, nb: 10 }));
    const pos = bois.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      // Le ventre du tonneau.
      const k = 1 + 0.14 * (1 - (2 * pos.getY(i)) ** 2);
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    bois.geometry.computeVertexNormals();
    bois.position.set(x, t.sol + 0.5, z);
    bois.castShadow = bois.receiveShadow = true;
    K.encrer(bois, m.encre, 0.03);
    groupe.add(bois);
    for (const dy of [-0.3, 0.3]) {
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.028, 6, 22), K.toon("#4a4a4e"));
      cercle.rotation.x = Math.PI / 2;
      cercle.position.set(x, t.sol + 0.5 + dy, z);
      groupe.add(cercle);
    }
  }
  for (const c of D.caisses) {
    const [x, z] = M(c.x, c.y);
    const b = boite(c.c, c.c, c.c, K.planches("#a37a4a", { nb: 4 }), groupe);
    b.position.set(x, c.sol + c.c / 2, z);
    b.rotation.y = c.a || 0;
    for (const s of [-1, 1]) {
      const croix = boite(c.c * 1.3, 0.09, 0.05, m.clair, b, null);
      croix.position.z = c.c / 2 + 0.03;
      croix.rotation.z = s * Math.PI / 4;
    }
  }
  for (const a of D.abreuvoirs) {
    const [x, z] = M((a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2);
    const w = (a.x2 - a.x1) * S, d = (a.y2 - a.y1) * S;
    const bac = boite(w, 0.55, d, K.planches(SOMBRE, { nb: 3 }), groupe);
    bac.position.set(x, 0.275, z);
    const eau = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.02, d - 0.16), K.toon("#5fb3bd"));
    eau.position.set(x, 0.56, z);
    groupe.add(eau);
  }

  return {
    groupe,
    balcon,
    // Les battants s'ouvrent quand on approche, et reviennent en battant comme de vrais battants ; le soir, tout s'allume.
    maj(dt, corps, ciel) {
      const [px, pz] = M(D.entree.x, D.entree.y);
      const pres = Math.hypot(corps.x - px, corps.z - pz) < 2.6 && Math.abs(corps.y - D.hDeck) < 0.6;
      for (const p of pivots) {
        const cible = pres ? 1.25 : 0;
        p.vitesse += ((cible - p.angle) * 46 - p.vitesse * 3.4) * dt;
        p.angle += p.vitesse * dt;
        p.gond.rotation.y = -p.s * p.angle;
      }
      vitre.color.copy(VITRE_JOUR).lerp(VITRE_NUIT, ciel.fenetres);
      lampe.color.set("#7a5a2c").lerp(VITRE_NUIT, ciel.lampes);
      for (const h of lueurs) h.material.opacity = ciel.lampes * 0.8;
      for (const l of groupe.userData.lumieres) l.intensity = ciel.lampes * 11;
    },
  };
}
