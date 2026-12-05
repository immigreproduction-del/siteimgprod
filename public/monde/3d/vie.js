/* Armadillo en 3D — ce qui fait que la ville respire : les lanternes du soir, les fumées, la poussière, les boules d'herbe, les vautours, les nuages,
   les chevaux aux barres d'attache, les passants, la diligence et le train. Tout est partagé autant que possible : une seule réserve de bouffées, des instances, peu d'appels de dessin. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { atelier, MONDE } from "./pieces.js";
import { creerFigurant } from "./perso.js";
import { creerTroupeau } from "./cheval.js";
import { diligence, chariot, tonneau } from "./attelages.js";
import { creerRame, VOITURE, PLACES } from "./train.js";
import { boulePiquante } from "./flore.js";
import { creerGens } from "./gens.js";
import { creerBetes } from "./betes.js";
import { creerDirecteur } from "./directeur.js";
import { solSous, parcourir } from "./physique.js";
import { matieres, Fabrique } from "./fabrique.js";
import { hauteurFine, TUNNEL } from "./relief.js";
import { VENT, rafaleEn, forceDe, vitesseAir } from "./meteo.js";

const M = P.versMonde;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- les bouffées : fumée, vapeur, poussière, dans une seule réserve
function creerBouffees(scene, n = 420) {
  const pos = new Float32Array(n * 3), taille = new Float32Array(n), alpha = new Float32Array(n), teinte = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("taille", new THREE.BufferAttribute(taille, 1));
  geo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute("teinte", new THREE.BufferAttribute(teinte, 3));
  const age = new Float32Array(n);
  geo.setAttribute("age", new THREE.BufferAttribute(age, 1));
  const uniforms = { echelle: { value: 600 }, jour: { value: 1 }, tBruit: K.GLOB.tBruitG, uSoleil: { value: new THREE.Vector3(0, 1, 0) }, uSoleilC: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.5, 0.5, 0.5) }, tProfS: { value: null }, uResS: { value: new THREE.Vector2(1, 1) }, uNF: { value: new THREE.Vector2(0.5, 9000) } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute float taille; attribute float alpha; attribute float age; attribute vec3 teinte; uniform float echelle; varying float a; varying float vAge; varying vec3 c; varying float vZ; varying float vGr; varying vec3 vDroite; varying vec3 vHaut; varying vec3 vFace;
      void main(){ a = alpha; c = teinte; vAge = age; vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_PointSize = taille * echelle / -mv.z; vGr = taille; gl_Position = projectionMatrix * mv;
        mat3 inv = transpose(mat3(viewMatrix)); vDroite = inv * vec3(1.0, 0.0, 0.0); vHaut = inv * vec3(0.0, 1.0, 0.0); vFace = inv * vec3(0.0, 0.0, 1.0); }`,
    fragmentShader: `varying float a; varying float vAge; varying vec3 c; varying float vZ; varying float vGr; varying vec3 vDroite; varying vec3 vHaut; varying vec3 vFace;
      uniform float jour; uniform sampler2D tBruit; uniform vec3 uSoleil, uSoleilC, uAmb; uniform highp sampler2D tProfS; uniform vec2 uResS, uNF;
      void main(){
        vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, -2.0);
        // Le bord : mangé par le bruit, de plus en plus quand la bouffée s'étire.
        float n = texture2D(tBruit, gl_PointCoord * 0.33 + vAge * 0.07 + c.xy * 3.0).r;
        float r = length(p) + (n - 0.5) * (0.28 + vAge * 0.35);
        if (r > 1.0 || a < 0.01) discard;
        float z = sqrt(max(1.0 - r * r, 0.0));
        vec3 N = normalize(vDroite * p.x + vHaut * p.y + vFace * z);
        float nl = dot(N, uSoleil) * 0.5 + 0.5;
        // Deux plans de lumière : un clair, une ombre. Ça reste dessiné.
        float eclaire = smoothstep(0.38, 0.62, nl);
        vec3 couleur = c * (uAmb + uSoleilC * eclaire * 0.72);
        // Le fondu avec ce qui est derrière : on regarde la profondeur du décor.
        float dec = texture2D(tProfS, gl_FragCoord.xy / uResS).r;
        float nd = dec * 2.0 - 1.0;
        float zDec = 2.0 * uNF.x * uNF.y / (uNF.y + uNF.x - nd * (uNF.y - uNF.x));
        float fondu = clamp((zDec - vZ + z * vGr * 0.3) / max(vGr * 0.5, 0.08), 0.0, 1.0);
        float bord = 1.0 - smoothstep(0.72, 1.0, r);
        float vie = 1.0 - smoothstep(0.55, 1.0, vAge);
        gl_FragColor = vec4(couleur * mix(0.42, 1.0, jour), a * bord * fondu * vie);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  /* prise : combien vite la bouffée prend la vitesse de l'air (par seconde). Toutes partent avec le vent de la météo (meteo.js), celui qui souffle
     là où elles sont, rafale comprise : la fumée de la cheminée, celle de la locomotive, la poussière de la rue et des roues disent la même chose
     que le linge. La poussière, légère, le prend tout de suite ; la fumée, qui monte, un peu après. */
  const liste = Array.from({ length: n }, () => ({ vie: 0, duree: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t0: 1, t1: 1, a: 1, prise: 0.6 }));
  let ici = 0;
  return {
    emettre(x, y, z, o = {}) {
      const b = liste[ici];
      const i = ici;
      ici = (ici + 1) % n;
      Object.assign(b, { vie: o.duree ?? 3, duree: o.duree ?? 3, x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0.8, vz: o.vz ?? 0, t0: o.t0 ?? 0.3, t1: o.t1 ?? 1.3, a: o.a ?? 0.85, prise: o.prise ?? 0.6 });
      const c = o.c ?? [0.86, 0.84, 0.8];
      teinte[i * 3] = c[0];
      teinte[i * 3 + 1] = c[1];
      teinte[i * 3 + 2] = c[2];
    },
    uniforms,
    maj(dt, hauteurEcran, jour) {
      uniforms.echelle.value = hauteurEcran / (2 * Math.tan((40 * Math.PI) / 360));
      uniforms.jour.value = jour;
      for (let i = 0; i < n; i += 1) {
        const b = liste[i];
        if (b.vie <= 0) { if (alpha[i] !== 0) alpha[i] = 0; continue; }
        b.vie -= dt;
        const air = vitesseAir(forceDe(rafaleEn(b.x, b.z))), kp = Math.min(1, dt * b.prise);
        b.vx += (VENT.x * air - b.vx) * kp;
        b.vz += (VENT.z * air - b.vz) * kp;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const t = 1 - b.vie / b.duree;
        pos[i * 3] = b.x;
        pos[i * 3 + 1] = b.y;
        pos[i * 3 + 2] = b.z;
        taille[i] = (b.t0 + (b.t1 - b.t0) * Math.sqrt(t)) * 1.5;
        alpha[i] = b.a;
        age[i] = t;
      }
      geo.attributes.position.needsUpdate = geo.attributes.taille.needsUpdate = geo.attributes.alpha.needsUpdate = geo.attributes.teinte.needsUpdate = geo.attributes.age.needsUpdate = true;
    },
  };
}

/* ---------------------------------------------------------------------------------------- un attelage : une voiture, ses chevaux, sa route et ses haltes.
   Il va au pas en ville et au trot sur la route, s'arrête où il doit, et s'arrête aussi pour ne pas écraser le perso. Sa voiture a ses deux essieux sur la route : elle tourne pour de vrai. */
class Attelage {
  constructor(scene, modele, troupeau, chemin, o) {
    this.g = modele;
    this.d = modele.userData;
    scene.add(modele);
    this.chemin = chemin;
    chemin.arcLengthDivisions = 800;
    chemin.updateArcLengths();
    this.L = chemin.getLength();
    this.s = o.depart ?? 0;
    this.v = 0;
    this.o = o;
    this.haltes = o.haltes;       // [{ s, duree, nom }]
    this.prochaine = 0;
    this.attend = o.attente ?? 0;
    this.pause = 0;
    this.chevaux = o.chevaux.map(([d, l], i) => ({ d, l, c: troupeau.faire({ robe: o.robes[i % o.robes.length], tenue: "attele", echelle: 0.92 }) }));
    this.solide = { poly: [[0, 0], [0, 0], [0, 0], [0, 0]], y0: 0, y1: 3.2, nom: "attelage", minX: 1e9, maxX: 1e9, minZ: 1e9, maxZ: 1e9 };
    this.P = new THREE.Vector3();
    this.Q = new THREE.Vector3();
    this.T = new THREE.Vector3();
    this.vaut = 0;
    this.yaw = 0;
    // Le trajet en ligne brisée, un point par mètre : de quoi savoir vite si quelqu'un est sur le passage (gene).
    this.ligne = [];
    for (let s = 0; s <= this.L; s += 1) { this.pointA(s, this.T); this.ligne.push(this.T.x, this.T.z); }
    // Le bout du nez des chevaux de tête, depuis le milieu de la voiture.
    this.avant = this.chevaux.reduce((m, q) => Math.max(m, q.d), 0) + 1.2;
    this.raison = null;
    this.presse = false;
    this.tGene = 0;
  }
  pointA(s, sortie) { return this.chemin.getPointAt(Math.max(0, Math.min(0.9999, s / this.L)), sortie); }
  placer() {
    const { xAv, xAr } = this.d;
    this.pointA(this.s + xAv, this.P);
    this.pointA(this.s + xAr, this.Q);
    this.P.y = hauteurFine(this.P.x, this.P.z);
    this.Q.y = hauteurFine(this.Q.x, this.Q.z);
    const dx = this.P.x - this.Q.x, dz = this.P.z - this.Q.z, dy = this.P.y - this.Q.y, l = Math.hypot(dx, dz) || 1;
    const k = -xAr / (xAv - xAr);
    const x = this.Q.x + dx * k, y = this.Q.y + dy * k, z = this.Q.z + dz * k;
    this.yaw = -Math.atan2(dz, dx);
    this.g.position.set(x, y, z);
    this.g.rotation.set(0, this.yaw, Math.atan2(dy, l));
    this.dirX = dx / l;
    this.dirZ = dz / l;
    for (const q of this.chevaux) {
      const u = this.s + q.d;
      this.pointA(u, this.T);
      const a = this.chemin.getTangentAt(Math.max(0, Math.min(0.9999, u / this.L)));
      const hx = this.T.x + a.z * q.l, hz = this.T.z - a.x * q.l;
      q.c.poser(hx, hauteurFine(hx, hz), hz, -Math.atan2(a.z, a.x));
    }
    // Ce qui arrête le perso : la voiture et ses chevaux, d'un bloc.
    const avant = (this.chevaux.reduce((m, q) => Math.max(m, q.d), 0)) + 1.5;
    const nx = -this.dirZ * 1.05, nz = this.dirX * 1.05;
    const ax = x - this.dirX * 2.1, az = z - this.dirZ * 2.1, bx = x + this.dirX * avant, bz = z + this.dirZ * avant;
    const p = this.solide;
    p.poly = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
    p.minX = Math.min(ax, bx) - 1.1;
    p.maxX = Math.max(ax, bx) + 1.1;
    p.minZ = Math.min(az, bz) - 1.1;
    p.maxZ = Math.max(az, bz) + 1.1;
    p.y0 = y - 1;
    p.y1 = y + 3.2;
  }
  // Où tombe (x, z) sur le trajet, entre les abscisses s0 et s1 : l'abscisse du point le plus proche, ou null s'il est à plus de ecartMax du trajet.
  surLeTrajet(x, z, s0, s1, ecartMax) {
    const l = this.ligne, i0 = Math.max(0, Math.floor(s0)), i1 = Math.min(l.length / 2 - 1, Math.ceil(s1));
    let mieux = ecartMax * ecartMax, sM = null;
    for (let i = i0; i < i1; i += 1) {
      const ax = l[2 * i], az = l[2 * i + 1], vx = l[2 * i + 2] - ax, vz = l[2 * i + 3] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      const dx = x - ax - vx * t, dz = z - az - vz * t, d2 = dx * dx + dz * dz;
      if (d2 < mieux) { mieux = d2; sM = i + t; }
    }
    return sM;
  }
  /* Ce qui est sur le passage, devant : la vitesse qu'on peut encore se permettre (Infinity si rien), et pourquoi (this.raison).
     Le perso, un passant, un chien : on ralentit en approchant, on s'arrête à deux pas du nez des chevaux. L'autre attelage : on le suit à distance.
     Seul compte ce qui est dans le couloir de l'attelage, le long de son trajet, virages compris. Avant, tout ce qui était dans un disque de six mètres et demi,
     à huit mètres devant, l'arrêtait : la largeur de la grande rue. Un perso planté au carrefour, où l'on arrive, gardait la diligence immobile au milieu
     de la rue tant qu'il ne bougeait pas, et le chariot derrière elle. */
  gene(corps, autres) {
    const nez = this.s + this.avant, gx = this.g.position.x, gz = this.g.position.z, loin = (this.avant + 11) ** 2;
    let vMax = Infinity;
    this.raison = null;
    // largeur : l'écart au trajet en deçà duquel ça gêne ; arret : où le nez s'arrête devant ; vAutre : la vitesse de ce qui est devant (on la suit) ;
    // vMin : l'allure qu'on garde quoi qu'il arrive (pour un chien, on ne fait que ralentir : il file, presse).
    const voir = (x, z, largeur, arret, quoi, vAutre = 0, vMin = 0) => {
      if ((x - gx) ** 2 + (z - gz) ** 2 > loin) return;
      const s = this.surLeTrajet(x, z, this.s + 0.5, nez + 9, largeur);
      if (s === null) return;
      const v = Math.max(vMin, vAutre + (s - nez - arret) * 0.45);
      if (v < vMax) { vMax = v; this.raison = quoi; }
    };
    // Celui qui marche devant, dans notre sens, on le suit à son pas au lieu de s'arrêter et de repartir à chaque foulée.
    const devant = (vx, vz) => Math.max(0, (vx || 0) * this.dirX + (vz || 0) * this.dirZ);
    if (!corps.abord) voir(corps.x, corps.z, 1.55, 2, "perso", devant(corps.vx, corps.vz));
    for (const q of this.passants || []) if (!q.cache && q.fondu > 0.5) voir(q.x, q.z, 1.35, 1.6, "passant", devant(q.vx, q.vz));
    for (const q of this.chiens || []) voir(q.c.x, q.c.z, 1.2, 1.2, "chien", 0, 0.45);
    // L'autre attelage : son arrière, son milieu et le nez de ses chevaux, s'ils sont devant notre nez. Celui qui se range sur le côté n'est plus sur notre passage ;
    // celui qui en ressort laisse passer ce qui arrive déjà à sa hauteur (il ne le voit pas devant lui), et l'autre l'attend : jamais les deux à la fois.
    for (const a of autres) {
      if (a === this || a.attend > 0 || !a.placeFaite) continue;
      const p = a.g.position;
      for (const k of [-2.1, 0, a.avant]) {
        const x = p.x + a.dirX * k, z = p.z + a.dirZ * k;
        if ((x - gx) * this.dirX + (z - gz) * this.dirZ < this.avant - 0.5) continue;
        voir(x, z, 1.9, 2.5, "attelage", a.v);
      }
    }
    // On le presse de s'écarter : les gens et les chiens se rangent aussi devant un attelage arrêté qui veut passer (gens.js, betes.js).
    this.presse = this.raison !== null && this.raison !== "attelage" && vMax < this.o.pas;
    this.solide.presse = this.presse;
    return vMax;
  }
  maj(dt, t, corps, camera, autres, bouffees, couleurPoussiere) {
    if (this.attend > 0) {
      this.attend -= dt;
      this.g.visible = false;
      for (const q of this.chevaux) q.c.groupe.visible = false;
      this.solide.minX = this.solide.maxX = 1e9;
      this.presse = this.solide.presse = false;
      if (this.attend <= 0) { this.s = this.o.depart ?? 0; this.prochaine = 0; this.v = 0; this.o.auDepart?.(this); }
      return false;
    }
    this.g.visible = true;
    const devantHalte = this.haltes[this.prochaine];
    let cible = this.vitesseIci(this.s);
    if (this.pause > 0) {
      // À la halte : on repart quand le temps est passé et que le conducteur est remonté sur son siège (voir Conducteur).
      this.pause = Math.max(this.pause - dt, this.conducteur?.occupe ? 0.5 : -1);
      cible = 0;
      if (this.pause <= 0) this.prochaine += 1;
    } else if (devantHalte) {
      const reste = devantHalte.s - this.s;
      if (reste <= 0.03) {
        this.pause = devantHalte.duree;
        if (devantHalte.jouer && this.conducteur) this.conducteur.jouer(devantHalte.jouer(this));
        cible = 0;
      } else cible = Math.min(cible, Math.max(0.35, Math.sqrt(2 * 0.5 * reste)));
    }
    if (this.placeFaite && this.pause <= 0) {
      cible = Math.min(cible, this.gene(corps, autres));
      // Le perso reste planté devant les chevaux : le cocher l'apostrophe, de loin en loin.
      if (this.raison === "perso" && this.v < 0.1) {
        this.tGene += dt;
        if (this.tGene > 1.4) { this.tGene = -5 - Math.random() * 3; this.conducteur?.apostropher(t * 1000); }
      } else this.tGene = 0;
    } else {
      // À la halte, on ne presse personne : on attend son conducteur.
      this.raison = null;
      this.presse = this.solide.presse = false;
    }
    const acc = cible > this.v ? 0.65 : 1.1;
    this.v = Math.abs(cible - this.v) < acc * dt ? cible : this.v + Math.sign(cible - this.v) * acc * dt;
    this.s += this.v * dt;
    if (this.s >= this.L - this.d.xAv - (this.chevaux[this.chevaux.length - 1]?.d ?? 0) - 5) {
      this.attend = this.o.attenteFin ?? 60;
      return true;
    }
    this.placer();
    this.placeFaite = true;
    for (const w of this.d.roues) w.rotation.z -= (this.v * dt) / w.userData.rayon;
    // À l'arrêt, les rênes se relâchent : les chevaux baissent l'encolure, se reposent sur un postérieur, chassent les mouches (cheval.js).
    const tenue = this.v < 0.05 && (this.pause > 0 || this.raison) ? 0.12 : 0.5;
    for (const q of this.chevaux) { q.c.vitesse = this.v; const c0 = q.c.tenueCou ?? 0.5; q.c.tenueCou = c0 + (tenue - c0) * Math.min(1, dt * 0.8); q.c.vivre(dt, t, corps.x, corps.z); }
    if (this.d.caisse) {
      // La caisse se balance sur ses soupentes : d'avant en arrière, d'un côté à l'autre, plus ou moins selon l'allure.
      const a = Math.min(1, this.v / 2.8);
      this.d.caisse.rotation.z = Math.sin(t * 1.9) * 0.018 * a - (this.acc ?? 0) * 0.02;
      this.d.caisse.rotation.x = Math.sin(t * 1.35 + 0.7) * 0.022 * a;
    }
    if (this.v > 0.9 && Math.random() < dt * this.v * 2.4) {
      const dos = this.g.position;
      bouffees.emettre(dos.x - this.dirX * 1.6 + (Math.random() - 0.5) * 1.4, dos.y + 0.15, dos.z - this.dirZ * 1.6 + (Math.random() - 0.5) * 1.4, { duree: 2.4, vx: -this.dirX * 0.3, vy: 0.3, vz: -this.dirZ * 0.3, t0: 0.4, t1: 1.8, a: 0.3, c: couleurPoussiere });
    }
    return false;
  }
  // Au pas en ville (la grande rue), au petit trot ailleurs.
  vitesseIci(s) {
    this.pointA(s, this.T);
    const enVille = Math.abs(this.T.x) < 82 && Math.abs(this.T.z) < 62;
    return enVille ? this.o.pas : this.o.trot;
  }
}

/* ---------------------------------------------------------------------------------------- celui qui conduit
   Le dessin du Kafmonde, assis sur son siège tant que l'attelage roule. À la halte, il descend faire ce qu'il est venu faire : une suite d'étapes
   (descendre, aller, prendre, passer une porte, abreuver, remonter…), chacune dit quand elle a fini. L'attelage ne repart pas sans lui (Attelage.maj).
   Ce qu'il porte (une malle, un seau, un tonneau qu'il roule) est un objet du décor qui suit son dessin, du côté de la caméra. */
const PORTE = 0.4;    // le temps de s'effacer dans l'embrasure d'une porte, ou d'en ressortir
const lisse = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
const vCam = new THREE.Vector3();
class Conducteur {
  constructor(scene, attelage, graine, siege, sols) {
    this.f = creerFigurant(scene, graine);
    this.a = attelage;
    attelage.conducteur = this;
    this.siege = siege;           // [x, y] du siège dans le repère de la voiture (l'avant vers +x)
    this.sols = sols;             // les solides fixes autour des haltes : les planchers où il pose le pied
    this.assis = true;
    this.x = this.y = this.z = 0;
    this.vx = this.vz = 0;
    this.fx = 0; this.fz = 1;
    this.etapes = null;
    this.charge = null;           // ce qu'il porte : { o, mode, de, t }
    this.S = { x: 0, y: 0, z: 0 };
  }
  get occupe() { return this.etapes !== null; }
  jouer(etapes) { this.etapes = etapes; this.i = 0; this.neuve = true; }
  // Le perso reste planté devant les chevaux : le cocher lève la main et fait les gros yeux (le geste et la mimique « Colère » du Kafmonde).
  apostropher(now) { if (this.assis) { this.f.geste("wave", now, 1800); this.f.mimique(6, now, 2600); } }
  surSiege() {
    const g = this.a.g, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), S = this.S;
    S.x = g.position.x + c * this.siege[0]; S.y = g.position.y + this.siege[1]; S.z = g.position.z - s * this.siege[0];
    return S;
  }
  // Le point à l du milieu de la voiture le long de sa marche, et à t sur le côté (t > 0 : à sa droite).
  flanc(l, t) {
    const a = this.a, p = a.g.position;
    return [p.x + a.dirX * l - a.dirZ * t, p.z + a.dirZ * l + a.dirX * t];
  }
  sol(x, z, y) { return solSous(this.sols, x, z, y + 0.3); }
  porter(o, mode, de = null) { this.charge = { o, mode, de, t: 0, roule: 0 }; o.visible = true; }
  lacher() { const c = this.charge; this.charge = null; return c?.o; }
  maj(dt, now, camera, teinte, corps) {
    if (this.a.attend > 0) {
      // Hors de la carte, entre deux voyages : rien à montrer, et il reprendra la route assis.
      this.f.cacher();
      this.etapes = null; this.assis = true; this.charge = null; this.f.fondu = 1;
      return;
    }
    if (this.etapes) {
      const e = this.etapes[this.i];
      if (this.neuve) { this.neuve = false; this.t = 0; e.debut?.(this); }
      this.t += dt;
      if (e.maj(this, dt, now)) { this.i += 1; this.neuve = true; this.t = 0; if (this.i >= this.etapes.length) this.etapes = null; }
    }
    const pres = (this.a.g.position.x - corps.x) ** 2 + (this.a.g.position.z - corps.z) ** 2 < 6400;
    this.f.person.body.climb = Boolean(this.grimpe);
    if (this.grimpe) this.f.person.anim.climb += dt * 7;
    this.f.assis = this.assis;
    if (this.assis) { const S = this.surSiege(); this.f.maj(S.x, S.y, S.z, 0, 0, camera, now, dt, teinte, pres); }
    else this.f.maj(this.x, this.y, this.z, this.vx, this.vz, camera, now, dt, teinte, pres, this.fx, this.fz);
    if (this.charge) this.placerCharge(dt, camera);
  }
  // Ce qu'il porte suit son dessin : devant lui (la malle), à la main du côté où il regarde (le seau), roulé devant ses pieds (le tonneau).
  placerCharge(dt, camera) {
    const c = this.charge, o = c.o;
    vCam.set(camera.position.x - this.x, 0, camera.position.z - this.z);
    const l = Math.hypot(vCam.x, vCam.z) || 1, cx = vCam.x / l, cz = vCam.z / l;
    const cote = this.f.person.anim.turn >= 0 ? 1 : -1;
    let x = this.x, y = this.y, z = this.z, ry = Math.atan2(cx, cz);
    if (c.mode === "devant") { x += cx * 0.42; z += cz * 0.42; y += 0.42; }
    else if (c.mode === "main") { x += cx * 0.2 + cz * cote * 0.34; z += cz * 0.2 - cx * cote * 0.34; y += 0.12; }
    else if (c.mode === "roule") {
      const v = Math.hypot(this.vx, this.vz);
      if (v > 0.05) { c.ux = this.vx / v; c.uz = this.vz / v; }
      const ux = c.ux ?? this.fx, uz = c.uz ?? this.fz, u = Math.hypot(ux, uz) || 1;
      // Devant ses pieds, un peu de notre côté : son dessin ne le cache pas quand il nous tourne le dos.
      x += (ux / u) * 0.5 + cx * 0.3; z += (uz / u) * 0.5 + cz * 0.3;
      c.roule += v * dt;
      // Couché, l'axe en travers de sa marche ; il tourne sur lui-même d'autant qu'il avance.
      ry = Math.atan2(ux / u, uz / u);
      o.children[0].rotation.z = Math.PI / 2;
      o.children[0].children[0].rotation.y = -c.roule / 0.27;
      const sol = this.sol(x, z, y);
      c.y = c.y === undefined ? sol : c.y + (sol - c.y) * Math.min(1, dt * 14);
      y = c.y + 0.27;
    }
    if (c.de && c.t < 1) {
      // Il le prend : l'objet vient de là où il était, en une demi-seconde.
      c.t = Math.min(1, c.t + dt / (c.duree || 0.5));
      const k = lisse(c.t), h = Math.sin(Math.PI * c.t) * (c.saut ?? 0.15);
      x = c.de.x + (x - c.de.x) * k; y = c.de.y + (y - c.de.y) * k + h; z = c.de.z + (z - c.de.z) * k;
      if (c.mode === "roule") o.children[0].rotation.z = (Math.PI / 2) * k;
    }
    o.position.set(x, y, z);
    o.rotation.set(0, ry, 0);
  }
}
// Les étapes. Un point est [x, z] dans le monde, ou une fonction qui le donne au moment d'y aller (la voiture est alors arrêtée).
const lePoint = (p) => (typeof p === "function" ? p() : p);
const ETAPE = {
  // Il se lève et descend du côté cote (1 : à droite de la voiture, dans son sens de marche ; -1 : à gauche) : un pied sur le moyeu, la pose de l'échelle, de dos, puis le saut.
  descendre: (cote) => ({
    debut(c) {
      const S = c.surSiege();
      c.de = [S.x, S.y, S.z];
      [c.x, c.z] = c.flanc(c.siege[0] - 0.1, cote * 1.3);
      c.vers = [c.x, c.sol(c.x, c.z, S.y - 1.4), c.z];
      c.assis = false;
    },
    maj(c) {
      const u = c.t / 1.15, [ax, ay, az] = c.de, [bx, by, bz] = c.vers, k = lisse(u * 1.2), h = lisse((u - 0.15) / 0.85);
      c.x = ax + (bx - ax) * k; c.z = az + (bz - az) * k; c.y = ay + (by - ay) * h;
      c.grimpe = u > 0.12 && u < 0.78;
      c.vx = c.vz = 0;
      c.fx = bx - ax; c.fz = bz - az;
      if (u >= 1) { c.grimpe = false; c.x = bx; c.y = by; c.z = bz; return true; }
      return false;
    },
  }),
  // Il remonte : l'inverse, un peu plus lent.
  remonter: (cote) => ({
    debut(c) {
      [c.x, c.z] = c.flanc(c.siege[0] - 0.1, cote * 1.3);
      c.de = [c.x, c.y, c.z];
    },
    maj(c) {
      const S = c.surSiege(), u = c.t / 1.3, [ax, ay, az] = c.de, k = lisse((u - 0.25) / 0.75), h = lisse(u / 0.85);
      c.x = ax + (S.x - ax) * k; c.z = az + (S.z - az) * k; c.y = ay + (S.y - ay) * h;
      c.grimpe = u > 0.05 && u < 0.85;
      c.vx = c.vz = 0;
      if (u >= 1) { c.grimpe = false; c.assis = true; return true; }
      return false;
    },
  }),
  // Il marche jusqu'à chacun des points, l'un après l'autre.
  aller: (pts, v = 1.15) => ({
    debut(c) { c.chemin = pts.map(lePoint); c.k = 0; },
    maj(c, dt) {
      const [px, pz] = c.chemin[c.k], dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), pas = v * dt;
      if (d <= pas) {
        c.x = px; c.z = pz; c.k += 1;
        if (c.k >= c.chemin.length) { c.vx = c.vz = 0; return true; }
      } else { c.x += (dx / d) * pas; c.z += (dz / d) * pas; c.vx = (dx / d) * v; c.vz = (dz / d) * v; c.fx = dx; c.fz = dz; }
      const sol = c.sol(c.x, c.z, c.y);
      c.y += (sol - c.y) * Math.min(1, dt * 12);
      return false;
    },
  }),
  // Il reste là, tourné vers vers (un point), le temps qu'il faut ; fn est appelée à chaque image (pour faire boire un cheval, par exemple).
  attendre: (duree, vers = null, fn = null) => ({
    debut(c) { c.vx = c.vz = 0; if (vers) { const [x, z] = lePoint(vers); c.fx = x - c.x; c.fz = z - c.z; } },
    maj(c, dt) { fn?.(c, dt); return c.t >= duree; },
  }),
  // Un geste sans durée : prendre, poser, montrer un objet.
  faire: (fn) => ({ maj(c) { fn(c); return true; } }),
  // Il passe une porte : il s'efface (ce qu'il porte disparaît avec lui), reste dedans le temps qu'il faut, ressort les mains vides.
  entrer: (dedans) => ({
    maj(c) {
      c.vx = c.vz = 0;
      if (c.t < PORTE) c.f.fondu = 1 - c.t / PORTE;
      else if (c.t < PORTE + dedans) c.f.fondu = 0;
      else c.f.fondu = Math.min(1, (c.t - PORTE - dedans) / PORTE);
      if (c.charge && c.t > PORTE * 0.6) c.lacher().visible = false;
      if (c.t >= dedans + 2 * PORTE) { c.f.fondu = 1; return true; }
      return false;
    },
  }),
};

// ---------------------------------------------------------------------------------------- le wagon qui cache le perso
// La coupe d'un wagon : au-dessus du plancher, pour garder les roues, le châssis et le bas de caisse ; jamais sous la hanche du perso.
const COUPE_WAGON = 1.45, HANCHE = 0.72, DUREE_COUPE_WAGON = 0.4;
// Le segment (a → b) passe-t-il sur l'emprise du wagon (un rectangle le long de la voie, élargi de m), plus bas que son haut ?
function surWagon(w, ax, ay, az, bx, by, bz, m) {
  const p = w.g.position, ux = w.dirX, uz = w.dirZ;
  // Dans le repère du wagon : u le long de la voie, v en travers.
  const ua = (ax - p.x) * ux + (az - p.z) * uz, va = -(ax - p.x) * uz + (az - p.z) * ux;
  const ub = (bx - p.x) * ux + (bz - p.z) * uz, vb = -(bx - p.x) * uz + (bz - p.z) * ux;
  const L = w.longueur / 2 - 0.2 + m, V = 1.45 + m;
  // Le morceau du segment qui reste dans le rectangle (Liang-Barsky) : on regarde sa hauteur à l'entrée et à la sortie.
  let t0 = 0, t1 = 1;
  for (const [d, q] of [[-(ub - ua), ua + L], [ub - ua, L - ua], [-(vb - va), va + V], [vb - va, V - va]]) {
    if (Math.abs(d) < 1e-9) { if (q < 0) return false; continue; }
    const r = q / d;
    if (d < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return Math.min(ay + (by - ay) * t0, ay + (by - ay) * t1) < p.y + w.haut;
}
/* Le perso reste devant : un wagon qui passe entre lui et la caméra est coupé à hauteur de hanche, en douceur, comme un bâtiment (scene.js, efface).
   Il garde sa base. Seul celui qui cache vraiment le perso est coupé : on suit le regard vers ses pieds et vers son buste. À bord, ou pendant l'arrivée, rien ne se coupe. */
function couperWagon(w, camera, corps, dessus, dt) {
  let vise = 1;
  if (!dessus && w.g.visible) {
    const { x: ax, y: ay, z: az } = camera.position;
    const loin = Math.hypot(corps.x - ax, corps.z - az) || 1;
    // On s'arrête un demi-mètre avant le perso : le wagon contre lequel il se tient ne le cache pas.
    const k = Math.max(0, 1 - 0.5 / loin), m = w.opacite < 1 ? 0.6 : 0.25;
    for (const h of [0.3, 1.1]) {
      if (surWagon(w, ax, ay, az, ax + (corps.x - ax) * k, ay + (corps.y + h - ay) * k, az + (corps.z - az) * k, m)) { vise = 0; break; }
    }
  }
  const avant = w.opacite;
  w.opacite = dessus ? 1 : vise === 1 ? Math.min(1, avant + dt / DUREE_COUPE_WAGON) : Math.max(0, avant - dt / DUREE_COUPE_WAGON);
  if (w.opacite === 1 && avant === 1) return;
  const rail = w.g.position.y;
  const bas = Math.max(rail + COUPE_WAGON, (corps.solVu ?? corps.y) + HANCHE), haut = Math.max(rail + w.haut, bas + 0.5) + 0.05;
  const o = w.opacite, e = o * o * (3 - 2 * o);
  const y = o === 1 ? 1e5 : bas + (haut - bas) * e;
  for (const c of w.coupes) c.value = y;
  for (const q of w.entiers) q.m.visible = y > rail + q.y;
}

// ---------------------------------------------------------------------------------------- l'ensemble
export function creerVie(scene, decor, solides) {
  const { courbe, rotor } = decor;
  void K;
  const bouffees = creerBouffees(scene);
  const r = hasard(4807);

  // ---- Les lanternes : un seul nuage de points pour tous les halos, quelques vraies lumières aux endroits qui comptent.
  const halos = new THREE.BufferGeometry().setFromPoints(MONDE.lanternes);
  const texHalo = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const d = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    d.addColorStop(0, "rgba(255, 214, 140, 1)");
    d.addColorStop(0.25, "rgba(255, 190, 110, 0.55)");
    d.addColorStop(1, "rgba(255, 160, 80, 0)");
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const matHalo = new THREE.PointsMaterial({ map: texHalo, size: 1.15, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const pointsHalo = new THREE.Points(halos, matHalo);
  pointsHalo.renderOrder = 4;
  pointsHalo.frustumCulled = false;
  scene.add(pointsHalo);

  // ---- Les papillons de nuit autour des lanternes. De tout petits points clairs, qui zigzaguent.
  const nbPap = 90;
  const posPap = new Float32Array(nbPap * 3);
  const geoPap = new THREE.BufferGeometry();
  geoPap.setAttribute("position", new THREE.BufferAttribute(posPap, 3));
  const matPap = new THREE.PointsMaterial({ color: "#ffe9c2", size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
  const papillons = new THREE.Points(geoPap, matPap);
  papillons.frustumCulled = false;
  scene.add(papillons);
  const volPap = Array.from({ length: nbPap }, () => ({ l: 0, a: r() * 6.28, b: r() * 6.28, v: 2.5 + r() * 3, R: 0.25 + r() * 0.5 }));
  let tPap = 0;

  // ---- Les boules d'herbe (virevoltants), dans la rue et le désert. Le vent les pousse (il souffle vers l'ouest, comme la poussière), elles roulent sans glisser,
  // sautent aux rafales, suivent le relief, butent sur les murs et les longent (une rafale les fait passer par-dessus un perron). Pas tout à fait rondes, elles se dandinent ; elles alternent roulés et petits bonds, rebondissent en soulevant
  // un peu de poussière, s'arrêtent quand le vent tombe (ses brindilles accrochent le sol) et frémissent avant de repartir à la rafale.
  // Elles naissent toujours hors de vue, loin sous le vent du perso, et s'éteignent hors de vue.
  const G_BOULE = 9.8;
  const VARIANTES_BOULE = [3331, 4177, 5209, 6151].map((g) => ({ haute: boulePiquante(g, true), basse: boulePiquante(g, false) }));
  // Le trait de la boule : un brin ne devient jamais plus fin qu'un trait de plume (uPxMin pixels), quelle que soit la distance. Il s'épaissit autour de son axe (aEp, voir flore.js) :
  // de loin, la boule garde sa trame et sa masse au lieu de s'émietter en pixels qui scintillent.
  const EPAISSIR_BOULE = `{
      vec3 axeB = transformed - aEp;
      float dB = length((modelMatrix * vec4(axeB, 1.0)).xyz - cameraPosition);
      float eB = length(mat3(modelMatrix) * aEp);
      float pxB = 2.0 * dB / (projectionMatrix[1][1] * uHautPx);
      transformed = axeB + aEp * clamp(uPxMin * pxB / max(2.0 * eB, 1e-5), 1.0, 5.0);
    }`;
  const uHautBoule = { value: 900 }, tailleBoule = new THREE.Vector2();
  const matiereBoule = () => {
    const m = K.toon("#ffffff", { vertexColors: true, pied: 0, encreOk: 0.3 });
    const avant = m.onBeforeCompile;
    m.userData.pxMin = { value: 2 };
    m.onBeforeCompile = (s, rendu) => {
      avant.call(m, s, rendu);
      s.uniforms.uHautPx = uHautBoule;
      s.uniforms.uPxMin = m.userData.pxMin;
      // La patine est écrite sur le monde : sur une boule qui roule, elle glisserait. Les tons sont dans les sommets.
      s.uniforms.uPatine = { value: 0 };
      s.vertexShader = `attribute vec3 aEp; uniform float uHautPx, uPxMin;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>\n${EPAISSIR_BOULE}`);
    };
    m.customProgramCacheKey = () => "g-boule";
    return m;
  };
  // L'ombre : les brins s'y épaississent jusqu'à un texel de la carte la plus fine (un peu plus d'un centimètre) ; elle reste ajourée sans s'émietter.
  const ombreBoule = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombreBoule.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 aEp;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      { float eO = length(mat3(modelMatrix) * aEp); transformed = transformed - aEp + aEp * clamp(0.0062 / max(eO, 1e-5), 1.0, 4.0); }`);
  };
  const roulantes = Array.from({ length: 6 }, (_, i) => {
    const R = 0.31 + Math.random() * 0.19;
    const sx = R * (0.95 + Math.random() * 0.12), sy = R * (0.78 + Math.random() * 0.12), sz = R * (0.9 + Math.random() * 0.12);
    const v = VARIANTES_BOULE[i % VARIANTES_BOULE.length];
    const m = new THREE.Mesh(v.haute, matiereBoule());
    m.customDepthMaterial = ombreBoule;
    // La taille de l'image où l'on dessine : c'est elle qui dit ce que vaut un pixel.
    m.onBeforeRender = (rendu) => { const t = rendu.getRenderTarget(); uHautBoule.value = t ? t.height : rendu.getDrawingBufferSize(tailleBoule).y; };
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    // sx, sy, sz : les demi-axes (la boule est un peu aplatie) ; R : le rayon moyen, celui du roulement. w : la rotation (rad/s, dans le monde).
    // seuil : le vent qu'il lui faut pour partir (une grosse boule bien accrochée en demande plus). pas, prochain : le chemin roulé depuis le dernier bond, et celui qui mènera au prochain.
    // phase, dph : où elle en est de son tour, pour son dandinement. dir : sa dernière direction. proche : assez près de l'objectif pour soulever de la poussière.
    // coince : depuis combien de temps le vent la plaque contre un obstacle ; longe, cote : le temps qu'elle passe à le longer, et de quel côté.
    return {
      m, v, actif: false, attente: 0.5 + i * 1.7, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, q: new THREE.Quaternion(),
      sx, sy, sz, R: (sx + sy + sz) / 3, seuil: 1 + Math.random() * 1.4, sol: false, age: 0, bloque: 0, saut: 0, debut: i < 4,
      pas: 0, prochain: 2, phase: 0, dph: Math.random() * 6.283, dirx: -1, dirz: 0, tFrem: 0, tPous: 0, proche: false, fine: true,
      coince: 0, longe: 0, cote: 1,
    };
  });
  const ventBoule = { dx: -1, dz: 0, v: 2, rafale: 0, montee: false, t: 40 };
  // Le vent : celui de la météo (meteo.js), sa direction, sa force et ses fronts de rafale là où l'on est (les boules roulent autour du perso).
  const majVentBoule = (dt) => {
    const W = ventBoule;
    W.t += dt;
    const raf = VENT.rafale;
    W.montee = raf > W.rafale + 1e-4;
    W.rafale = raf;
    W.dx = VENT.x;
    W.dz = VENT.z;
    // Par temps calme, les boules traînent (leurs brindilles les retiennent, voir seuil) ; quand le vent se lève, elles filent, et bondissent aux rafales.
    W.v = 1 + 5 * VENT.fond + 7 * raf * Math.min(1.5, 0.3 + 1.6 * VENT.fond);
  };
  const frustumBoule = new THREE.Frustum(), mVueBoule = new THREE.Matrix4(), sphBoule = new THREE.Sphere(), vABoule = new THREE.Vector3(), vBBoule = new THREE.Vector3(), qABoule = new THREE.Quaternion(), qIBoule = new THREE.Quaternion();
  // La hauteur du centre quand la boule repose sur le sol, vu son orientation (la sienne, ou une autre q) : un ellipsoïde posé sur le plan, d'où son léger tangage quand elle roule.
  const hautCentreBoule = (b, q = b.q) => {
    vABoule.set(0, 1, 0).applyQuaternion(qIBoule.copy(q).invert());
    return Math.sqrt((b.sx * vABoule.x) ** 2 + (b.sy * vABoule.y) ** 2 + (b.sz * vABoule.z) ** 2);
  };
  // Le point du bord d'un contour le plus proche de (x, z), et si (x, z) est dedans.
  const procheBoule = { d2: 0, px: 0, pz: 0, dans: false };
  const bordBoule = (poly, x, z) => {
    let d2 = 1e18, px = 0, pz = 0, dans = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1];
      const ex = bx - ax, ez = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
      const cx = ax + ex * t, cz = az + ez * t, d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < d2) { d2 = d; px = cx; pz = cz; }
      if ((az > z) !== (bz > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) dans = !dans;
    }
    procheBoule.d2 = d2; procheBoule.px = px; procheBoule.pz = pz; procheBoule.dans = dans;
    return procheBoule;
  };
  // Un cercle (x, z, rr) entre y0 et y1 touche-t-il un mur ? Les marches basses ne comptent pas : la boule les monte en roulant.
  // Seuls les prismes de sa case (parcourir, physique.js) : la ville en compte plus de quatre mille.
  const toucheMur = (x, z, rr, bas, haut) => {
    let oui = false;
    parcourir(solides, { x, z }, rr, (s) => {
      if (oui || x < s.minX - rr || x > s.maxX + rr || z < s.minZ - rr || z > s.maxZ + rr || s.y1 <= bas + 0.26 || s.y0 > haut) return false;
      const e = bordBoule(s.poly, x, z);
      if (e.dans || e.d2 < rr * rr) oui = true;
      return false;
    });
    return oui;
  };
  // La pente de ses bosses : de combien son centre monte quand elle roule d'un rien vers l'avant.
  const qBBoule = new THREE.Quaternion();
  const penteBosseBoule = (b, h0) => {
    qBBoule.setFromAxisAngle(vBBoule.set(b.dirz, 0, -b.dirx), 0.04).multiply(b.q);
    return (hautCentreBoule(b, qBBoule) - h0) / (b.R * 0.04);
  };
  // Un bond : on dit sa hauteur, la vitesse suit. Il dérègle un peu son axe de rotation.
  const bondirBoule = (b, h, repos) => {
    b.vy = Math.sqrt(2 * G_BOULE * Math.min(1.1, h));
    b.sol = false;
    b.saut = repos;
    b.wy += (Math.random() - 0.5) * 2.4;
  };
  // Un petit nuage de poussière là où elle touche : rien de loin, rien pour un frôlement. Il part avec le vent.
  const poussiereBoule = (b, force, ySol, combien = 0) => {
    if (!b.proche || force < 1.1) return;
    const W = ventBoule, n = combien || (force > 3.2 ? 4 : force > 2.1 ? 3 : 2);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * 6.283, r0 = b.R * (0.25 + 0.55 * Math.random());
      bouffees.emettre(b.x + Math.cos(a) * r0, ySol + 0.06, b.z + Math.sin(a) * r0, {
        duree: 1 + Math.random() * 0.7, vx: Math.cos(a) * 0.55 + W.dx * W.v * 0.22, vy: 0.2 + 0.08 * force, vz: Math.sin(a) * 0.55 + W.dz * W.v * 0.22,
        t0: 0.12 + b.R * 0.35, t1: 0.45 + 0.14 * force, a: Math.min(0.5, 0.2 + 0.08 * force), c: couleurPoussiere,
      });
    }
  };
  // Ce qu'un pas de temps fait à une boule : le vent, la pente, ses bosses, la pesanteur, les murs, le sol, le perso, et le roulement.
  const pasBoule = (b, dt, corps) => {
    const W = ventBoule;
    // La prise au vent, et la résistance au roulement : ses brindilles accrochent le sol. Sous son seuil, le vent ne la décolle pas ; au-dessus, elle file un peu moins vite que lui.
    const KV = 1.1, frein = KV * b.seuil * 0.85, cible = Math.max(0, W.v - b.seuil * 0.85);
    let v = Math.hypot(b.vx, b.vz);
    if (v > 0.05) { b.dirx = b.vx / v; b.dirz = b.vz / v; }
    b.saut -= dt;
    if (b.sol) {
      b.vx += KV * (W.dx * W.v - b.vx) * dt;
      b.vz += KV * (W.dz * W.v - b.vz) * dt;
      // La pente : elle dévale un peu plus vite qu'elle ne remonte.
      const gx = hauteurFine(b.x + 0.5, b.z) - hauteurFine(b.x - 0.5, b.z), gz = hauteurFine(b.x, b.z + 0.5) - hauteurFine(b.x, b.z - 0.5);
      b.vx -= Math.max(-0.8, Math.min(0.8, gx)) * G_BOULE * 0.45 * dt;
      b.vz -= Math.max(-0.8, Math.min(0.8, gz)) * G_BOULE * 0.45 * dt;
      // Ses bosses : elle n'est pas ronde. Elle peine à se hisser sur son grand axe, repart en retombant sur un méplat : un roulé qui boite un peu, et à l'arrêt, elle se recale dans son creux.
      const pente = penteBosseBoule(b, hautCentreBoule(b));
      b.vx -= b.dirx * pente * G_BOULE * 0.8 * dt;
      b.vz -= b.dirz * pente * G_BOULE * 0.8 * dt;
      v = Math.hypot(b.vx, b.vz);
      if (v > 0) { const f = Math.max(0, v - frein * dt) / v; b.vx *= f; b.vz *= f; v *= f; }
      // Plaquée contre un mur ou un perron par le vent, elle ne reste pas là : elle le longe, d'un côté, puis de l'autre si elle bute encore, jusqu'à ce que le vent la reprenne.
      if (cible > 0.6 && v < 0.25) b.coince += dt;
      else b.coince = Math.max(0, b.coince - dt);
      if (b.coince > 1.2) {
        b.cote = b.longe > 0 ? -b.cote : (Math.random() < 0.5 ? -1 : 1);
        b.longe = 2.5;
        b.coince = 0;
      }
      if (b.longe > 0) {
        b.longe -= dt;
        const lx = -W.dz * b.cote, lz = W.dx * b.cote, vl = b.vx * lx + b.vz * lz;
        const a = frein + KV * 1.5 * (0.4 + cible * 0.5 - vl);
        b.vx += lx * a * dt;
        b.vz += lz * a * dt;
        v = Math.hypot(b.vx, b.vz);
      }
      b.pas += v * dt;
      // Les bonds. Une rafale qui se lève l'arrache du sol ; sinon, de loin en loin, une motte ou une bosse la fait sauter, plus ou moins haut : des roulés et des sauts irréguliers.
      if (b.saut <= 0) {
        // Contre un obstacle, une rafale la fait sauter plus volontiers, et plus haut : par-dessus un perron, une barrière basse.
        const contre = b.longe > 0 || b.coince > 0.5;
        if (W.montee && W.rafale > (contre ? 0.15 : 0.25) && W.v > b.seuil * 1.3 && Math.random() < dt * (contre ? 4 : 2.2)) {
          bondirBoule(b, 0.2 + W.rafale * (0.25 + 0.55 * Math.random()) + (contre ? 0.25 : 0), 1.2);
          b.vx += W.dx * W.rafale * 1.5; b.vz += W.dz * W.rafale * 1.5;
        } else if (v > 0.9 && b.pas > b.prochain) {
          const r = Math.random();
          bondirBoule(b, (0.05 + 0.2 * r * r) * Math.min(1.6, 0.4 + v / 4) + (Math.random() < 0.25 ? 0.14 + 0.26 * Math.random() : 0), 0.25);
        }
      }
    } else {
      // En l'air, plus rien ne la freine : le vent l'emporte.
      b.vx += KV * 0.6 * (W.dx * W.v - b.vx) * dt;
      b.vz += KV * 0.6 * (W.dz * W.v - b.vz) * dt;
    }
    b.vy -= G_BOULE * dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.y += b.vy * dt;
    const haut = hautCentreBoule(b);
    // Les murs : elle rebondit dessus, y perd de l'élan, et glisse le long s'ils sont obliques.
    {
      const rr = b.R * 0.92, bas = b.y - haut, hh = b.y + b.R;
      for (let tour = 0; tour < 2; tour += 1) {
        let touche = false;
        // Dans l'ordre de la liste, ceux de sa case seulement ; après un rebond, la suite se reprend autour de sa nouvelle place (parcourir).
        parcourir(solides, b, rr, (s) => {
          if (b.x < s.minX - rr || b.x > s.maxX + rr || b.z < s.minZ - rr || b.z > s.maxZ + rr || s.y1 <= bas + 0.26 || s.y0 > hh) return false;
          const e = bordBoule(s.poly, b.x, b.z);
          if (!e.dans && e.d2 >= rr * rr) return false;
          const d = Math.sqrt(e.d2) || 1e-4;
          // La normale qui sort du mur, vers la boule.
          const nx = e.dans ? (e.px - b.x) / d : (b.x - e.px) / d, nz = e.dans ? (e.pz - b.z) / d : (b.z - e.pz) / d;
          b.x = e.px + nx * rr;
          b.z = e.pz + nz * rr;
          const vn = b.vx * nx + b.vz * nz;
          if (vn < 0) {
            b.vx -= (1 + 0.38) * vn * nx;
            b.vz -= (1 + 0.38) * vn * nz;
            // Un choc franc la fait sauter un peu.
            if (vn < -1.5 && b.sol) { b.vy = Math.min(2.2, -vn * 0.3); b.sol = false; }
          }
          touche = true;
          return true;
        });
        if (!touche) break;
      }
    }
    // Le perso la repousse, et la fait sauter.
    if (!corps.abord) {
      const dx = b.x - corps.x, dz = b.z - corps.z, d = Math.hypot(dx, dz), lim = b.R * 0.92 + 0.3;
      if (d < lim && b.y - b.R < corps.y + 1.3 && b.y + b.R > corps.y) {
        const nx = dx / (d || 1), nz = d ? dz / d : 1;
        b.x = corps.x + nx * lim;
        b.z = corps.z + nz * lim;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vz -= 1.4 * vn * nz; }
        b.vx += nx * 1.2;
        b.vz += nz * 1.2;
        if (b.sol) { b.vy = 1.6; b.sol = false; }
      }
    }
    // Le sol : le relief et ce que la boule peut monter. Elle retombe, rebondit de moins en moins, puis roule.
    const hs = solSous(solides, b.x, b.z, b.y - haut, b.R * 0.6);
    const but = hs + haut;
    const etaitAuSol = b.sol;
    if (b.y <= but) {
      b.y = but;
      if (b.vy < -1.1) {
        // Le rebond : elle repart moins haut, un peu de travers, sa rotation se dérègle. Et un peu de poussière.
        const choc = -b.vy;
        poussiereBoule(b, choc, hs);
        b.vy = choc * (0.38 + 0.2 * Math.random());
        b.vx *= 0.9; b.vz *= 0.9;
        const lat = (Math.random() - 0.5) * 0.6;
        b.vx -= b.dirz * lat; b.vz += b.dirx * lat;
        b.wy += (Math.random() - 0.5) * 2;
        b.sol = false;
      } else {
        b.vy = Math.max(0, b.vy);
        b.sol = b.vy === 0;
      }
    } else if (b.sol && b.vy <= 0 && b.y - but < 0.03 + 0.5 * Math.hypot(b.vx, b.vz) * dt) {
      // Dans une descente douce, elle reste collée au sol.
      b.y = but;
      b.vy = 0;
    } else b.sol = false;
    // Elle se pose : la prochaine motte viendra après quelques pas, plus ou moins loin.
    if (b.sol && !etaitAuSol) { b.pas = 0; const r = Math.random(); b.prochain = 0.5 + r * r * 4.5; }
    // Le roulement : sans glisser quand elle touche (w = haut × v / R), librement en l'air.
    // Pas ronde, elle se dandine : son axe penche d'un côté puis de l'autre à chaque tour, et dérive un peu.
    if (b.sol) {
      v = Math.hypot(b.vx, b.vz);
      b.phase += (v / b.R) * dt;
      const k = Math.min(1, 14 * dt), wv = v / b.R;
      const dand = Math.sin(b.phase + b.dph) * 0.16 * wv, lacet = Math.sin(b.phase * 0.37 + b.dph * 2) * 0.12 * wv;
      // Au repos, quand le vent approche de son seuil, ses brindilles frémissent : elle tremble sur place avant de partir.
      let frem = 0;
      if (v < 0.15) {
        const presque = Math.max(0, Math.min(1, (W.v / (b.seuil * 0.85) - 0.55) / 0.45));
        b.tFrem += dt * (11 + 5 * W.rafale);
        frem = Math.cos(b.tFrem) * presque * (0.35 + W.rafale) * 1.4;
      }
      b.wx += (b.vz / b.R + b.dirx * dand + b.dirz * frem - b.wx) * k;
      b.wy += (lacet - b.wy) * k;
      b.wz += (-b.vx / b.R + b.dirz * dand - b.dirx * frem - b.wz) * k;
      // Quand elle roule vite, elle soulève un peu de poussière derrière elle.
      b.tPous -= dt;
      if (v > 3.2 && b.tPous <= 0) { b.tPous = 0.3 + Math.random() * 0.35; poussiereBoule(b, 1.1 + v * 0.05, hs, 1); }
    } else {
      const f = Math.exp(-0.4 * dt);
      b.wx *= f; b.wy *= f; b.wz *= f;
    }
    const w = Math.hypot(b.wx, b.wy, b.wz);
    if (w > 1e-4) {
      qABoule.setFromAxisAngle(vABoule.set(b.wx / w, b.wy / w, b.wz / w), w * dt);
      b.q.premultiply(qABoule).normalize();
    }
    // Coincée contre quelque chose alors que le vent la pousse ?
    if (cible > 0.6 && Math.hypot(b.vx, b.vz) < 0.25) b.bloque += dt;
    else b.bloque = Math.max(0, b.bloque - dt * 2);
  };
  // Elle naît hors de vue, loin sous le vent du perso, là où le vent a de la place pour la rouler (pas dans un mur, pas contre une façade).
  const enVueBoule = (x, y, z, r) => frustumBoule.intersectsSphere(sphBoule.set(vABoule.set(x, y, z), r));
  const naitreBoule = (b, camera, corps, partout) => {
    const W = ventBoule;
    for (let essai = 0; essai < 8; essai += 1) {
      const D = partout ? 18 + Math.random() * 60 : 85 + Math.random() * 70, lat = (Math.random() - 0.5) * (partout ? 80 : 70);
      const x = corps.x - W.dx * D - W.dz * lat, z = corps.z - W.dz * D + W.dx * lat;
      if (Math.abs(x) > 1300 || Math.abs(z) > 1300) continue;
      const yg = hauteurFine(x, z);
      if (!partout && (enVueBoule(x, yg + b.R, z, b.R * 3) || Math.hypot(x - camera.position.x, z - camera.position.z) < 70)) continue;
      if (partout && Math.hypot(x - corps.x, z - corps.z) < 8) continue;
      // La place est libre, et le vent a de la route devant lui.
      let libre = true;
      const longueur = partout ? 24 : 70;
      for (let k = 0; k <= longueur / 2 && libre; k += 1) {
        const px = x + W.dx * k * 2, pz = z + W.dz * k * 2;
        if (toucheMur(px, pz, 0.6, hauteurFine(px, pz) + 0.1, hauteurFine(px, pz) + 1.2)) libre = false;
      }
      if (!libre) continue;
      b.actif = true;
      b.age = 0;
      b.bloque = 0;
      b.coince = 0;
      b.longe = 0;
      b.saut = 0;
      b.x = x;
      b.z = z;
      b.q.setFromEuler(new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28));
      b.y = solSous(solides, x, z, yg + 0.3, b.R * 0.6) + hautCentreBoule(b);
      const v0 = Math.max(0, W.v - b.seuil * 0.85) * 0.85;
      b.vx = W.dx * v0;
      b.vz = W.dz * v0;
      b.vy = 0;
      b.dirx = W.dx;
      b.dirz = W.dz;
      b.pas = 0;
      b.prochain = 1 + Math.random() * 3;
      b.wx = b.vz / b.R;
      b.wy = 0;
      b.wz = -b.vx / b.R;
      b.sol = true;
      b.m.visible = true;
      return true;
    }
    return false;
  };
  const majBoules = (dt, corps, camera) => {
    majVentBoule(dt);
    camera.updateMatrixWorld();
    mVueBoule.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustumBoule.setFromProjectionMatrix(mVueBoule);
    // Des pas courts : la boule file à 8 m/s et doit voir les murs.
    const n = Math.max(1, Math.min(8, Math.ceil(dt / (1 / 60)))), h = Math.min(dt, 0.25) / n;
    for (const b of roulantes) {
      if (!b.actif) {
        b.attente -= dt;
        // La toute première fois, quatre d'entre elles sont déjà dans la rue ou le désert alentour : le monde ne naît pas vide.
        if (b.attente <= 0) { if (naitreBoule(b, camera, corps, b.debut && !corps.abord)) b.debut = false; else b.attente = 1.5; }
        continue;
      }
      for (let i = 0; i < n; i += 1) pasBoule(b, h, corps);
      b.age += dt;
      const d2 = (b.x - corps.x) ** 2 + (b.z - corps.z) ** 2;
      const vue = enVueBoule(b.x, b.y, b.z, b.R * 1.6);
      // Elle s'éteint seulement hors de vue : trop loin, coincée depuis longtemps, ou vieille.
      if ((!vue && (d2 > 200 * 200 || b.bloque > 40 || b.age > 360)) || d2 > 700 * 700 || Math.abs(b.x) > 1450 || Math.abs(b.z) > 1450) {
        b.actif = false;
        b.m.visible = false;
        b.attente = 4 + Math.random() * 16;
        continue;
      }
      // Le dessin : de près, toutes les brindilles ; de loin, la version légère (le trait garde sa largeur, voir EPAISSIR_BOULE). Le passage de l'une à l'autre a un peu de marge, pour ne pas battre.
      // L'encre : un fil léger de près, qui dessine les brins ; presque rien de loin, où une encre pleine ferait une pelote noire. La boule se lit alors par ses valeurs : la paille claire, le cœur sombre.
      const dc = Math.hypot(b.x - camera.position.x, b.y - camera.position.y, b.z - camera.position.z);
      b.fine = dc < (b.fine ? 17 : 15);
      const lod = b.fine ? b.v.haute : b.v.basse;
      if (b.m.geometry !== lod) b.m.geometry = lod;
      b.m.castShadow = dc < 60;
      b.proche = dc < 45;
      b.m.material.userData.g.encre.value = 0.28 - 0.045 * Math.min(1, Math.max(0, (dc - 4) / 10));
      const f = Math.min(1, b.age * 1.5) * 0.95;
      b.m.position.set(b.x, b.y, b.z);
      b.m.quaternion.copy(b.q);
      b.m.scale.set(b.sx * f, b.sy * f, b.sz * f);
    }
  };

  // ---- Les vautours, qui tournent très haut au-dessus de la ville et du désert.
  const geoVol = (() => {
    const s = new THREE.Shape([[0, 1.1], [0.32, 0.25], [2.1, 0.35], [2.6, 0.05], [1.6, -0.12], [0.3, -0.25], [0.15, -0.9], [-0.15, -0.9], [-0.3, -0.25], [-1.6, -0.12], [-2.6, 0.05], [-2.1, 0.35], [-0.32, 0.25]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  const vols = new THREE.InstancedMesh(geoVol, new THREE.MeshBasicMaterial({ color: "#2b1d16", side: THREE.DoubleSide }), 7);
  vols.frustumCulled = false;
  scene.add(vols);
  const cercles = Array.from({ length: 7 }, (_, i) => ({ x: i < 3 ? 30 + r() * 30 : -80 + r() * 160, z: i < 3 ? -30 + r() * 20 : -60 + r() * 120, R: 22 + r() * 34, h: 44 + r() * 30, v: (0.13 + r() * 0.1) * (i % 2 ? 1 : -1), t: r() * 6.28 }));
  const oV = new THREE.Object3D();

  // ---- Les chevaux : aux barres d'attache, le nez sur la barre ; au corral, en liberté.
  const troupeau = creerTroupeau(scene, decor.qualite || {});
  const attaches = [];
  let numero = 0;
  for (const b of P.BARRES) {
    for (const c of P.chevauxDeLaBarre(b)) {
      const h = troupeau.faire({ robe: [0, 2, 1, 5, 3, 6, 4, 7][numero % 8], tenue: "selle", couv: numero, echelle: 0.88 + ((numero * 0.37) % 1) * 0.06 });
      h.poser(c.x, 0, c.z, c.a);
      h.tenueCou = 0.3;
      attaches.push(h);
      numero += 1;
    }
  }
  // Les rênes : de la bouche à la barre, deux brins qui pendent un peu, et qui suivent la tête quand elle bouge.
  const renes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.018, 0.018), K.toon("#2a1c12", { rugueux: 0.7, encreOk: 0 }), attaches.length * 2);
  renes.frustumCulled = false;
  scene.add(renes);
  const oR = new THREE.Object3D(), vB = new THREE.Vector3(), vM = new THREE.Vector3(), vF = new THREE.Vector3(), vD = new THREE.Vector3(), AXE_X = new THREE.Vector3(1, 0, 0);
  const brin = (i, a, b) => {
    vD.subVectors(b, a);
    const l = vD.length() || 0.001;
    oR.position.copy(a).add(b).multiplyScalar(0.5);
    oR.quaternion.setFromUnitVectors(AXE_X, vD.multiplyScalar(1 / l));
    oR.scale.set(l, 1, 1);
    oR.updateMatrix();
    renes.setMatrixAt(i, oR.matrix);
  };
  const majRenes = (cx, cz) => {
    attaches.forEach((h, i) => {
      // Détaché (monture.js : on l'a monté), il n'a plus de rênes jusqu'à la barre.
      if (h.libre) { if (!h.sansRenes) { h.sansRenes = true; oR.scale.set(0, 0, 0); oR.updateMatrix(); renes.setMatrixAt(i * 2, oR.matrix); renes.setMatrixAt(i * 2 + 1, oR.matrix); } return; }
      if (Math.hypot(h.x - cx, h.z - cz) > 60) return;
      vB.set(0.42, -0.42, 0);
      h.os("tete").localToWorld(vB);
      const f = 1.25;
      vF.set(h.x + Math.cos(h.cap) * f, 1.04, h.z - Math.sin(h.cap) * f);
      vM.copy(vB).add(vF).multiplyScalar(0.5);
      vM.y -= 0.14;
      brin(i * 2, vB, vM);
      brin(i * 2 + 1, vM, vF);
    });
    renes.instanceMatrix.needsUpdate = true;
  };
  // Au corral : ils broutent, marchent un peu, changent de coin. Ils ne sortent jamais de leur enclos.
  const ENCLOS = { x1: 98, x2: 164, y1: -54, y2: 28 };
  const libres = [[118, -22, 0.6], [140, 2, 2.4], [112, 12, 4.1], [152, -34, 5.3]].map(([px, py, a], i) => {
    const h = troupeau.faire({ robe: [1, 3, 7, 5][i], tenue: "nue", mange: true, echelle: 0.92 });
    const [x, z] = M(px, py);
    h.poser(x, hauteurFine(x, z), z, a);
    return { h, cible: null, attend: 3 + i * 6 };
  });
  const [ex1, ez1] = M(ENCLOS.x1, ENCLOS.y1), [ex2, ez2] = M(ENCLOS.x2, ENCLOS.y2);
  // Ceux du paddock de la grange.
  {
    const E = P.ENCLOS_GRANGE, [a1, b1] = M(E.x1, E.y1), [a2, b2] = M(E.x2, E.y2);
    [[234, 44, 1.2, 2], [238, 72, 3.6, 6]].forEach(([px, py, a, robe], i) => {
      const h = troupeau.faire({ robe, tenue: "nue", mange: true, echelle: 0.93 });
      const [x, z] = M(px, py);
      h.poser(x, hauteurFine(x, z), z, a);
      libres.push({ h, cible: null, attend: 6 + i * 9, enc: [a1, b1, a2, b2] });
    });
  }
  // Ceux des stalles : le nez vers l'allée. On ne les dessine que si l'on passe par là, ils sont derrière de grands murs.
  const enStalle = P.GRANGE.chevaux.map(([k, s], i) => {
    const G = P.GRANGE;
    const h = troupeau.faire({ robe: [4, 0, 7, 3][i], tenue: "nue", echelle: 0.92 });
    // Il regarde vers l'allée, la tête au-dessus du portillon.
    h.poser(G.stalles[k], 0.03, G.zc + s * (G.allee + 1.5), s > 0 ? Math.PI / 2 : -Math.PI / 2);
    h.tenueCou = 0.4;
    h.groupe.visible = false;
    return h;
  });

  // ---- La diligence : elle vient de l'est, se range le long de l'hôtel une bonne minute, repart au nord. Au pas en ville, au petit trot dehors.
  const pPoint = (l) => l.map(([x, y]) => { const [wx, wz] = M(x, y); return new THREE.Vector3(wx, 0, wz); });
  const cheminDili = new THREE.CatmullRomCurve3(pPoint(P.TRAJETS.diligence), false, "catmullrom", 0.3);
  const coche = new Attelage(scene, diligence(), troupeau, cheminDili, {
    chevaux: [[3.55, 0.56], [3.55, -0.56], [5.95, 0.56], [5.95, -0.56]], robes: [0, 0, 4, 0], depart: 20, pas: 1.55, trot: 3.2, attente: 12, attenteFin: 95,
    haltes: [{ s: 0, duree: 75, nom: "hôtel" }],
  });
  // La halte : on cherche sur la route le point le plus près de là où elle se range, le long de l'hôtel (plan.js, TRAJETS).
  {
    const [cx, cz] = M(528, 335);
    let mieux = 1e9;
    for (let i = 0; i < 800; i += 1) {
      const q = cheminDili.getPointAt(i / 800), e = (q.x - cx) ** 2 + (q.z - cz) ** 2;
      if (e < mieux) { mieux = e; coche.haltes[0].s = (i / 800) * coche.L; }
    }
  }
  // Un chariot de tonneaux : il vient livrer le magasin général, se range à l'angle, devant sa porte, le temps de décharger, et repart vers la gare.
  // Il arrive par la route de l'est, derrière la diligence s'il la rattrape (il la suit), et non plus à travers la potence.
  const cheminChariot = new THREE.CatmullRomCurve3(pPoint(P.TRAJETS.chariot), false, "catmullrom", 0.3);
  const charretier = new Attelage(scene, chariot({ mobile: true, charge: "tonneaux", tonneauxAPart: true, couleur: "#6f8a62", roue: "#b0432e" }), troupeau, cheminChariot, {
    chevaux: [[3.1, 0.54], [3.1, -0.54]], robes: [2, 7], depart: 5, pas: 1.35, trot: 2.0, attente: 80, attenteFin: 140,
    haltes: [{ s: 0, duree: 70, nom: "magasin" }],
    // Il revient chargé de neuf.
    auDepart: () => remplirChariot(),
  });
  {
    const [cx, cz] = M(490, 404);
    let mieux = 1e9;
    for (let i = 0; i < 800; i += 1) {
      const q = cheminChariot.getPointAt(i / 800), e = (q.x - cx) ** 2 + (q.z - cz) ** 2;
      if (e < mieux) { mieux = e; charretier.haltes[0].s = (i / 800) * charretier.L; }
    }
  }
  const attelages = [coche, charretier];
  for (const a of attelages) solides.push(a.solide);
  coche.s = coche.o.depart;

  // ---- Ceux qui les conduisent, et ce qu'ils font aux haltes.
  // Ce qui porte leurs pas autour des haltes (les planchers des porches, les abreuvoirs) : la grande rue seulement, pas toute la ville à chaque pas.
  const sols = solides.filter((s) => s.nom !== "attelage" && s.maxX > M(370, 0)[0] && s.minX < M(580, 0)[0] && s.maxZ > M(0, 270)[1] && s.minZ < M(0, 480)[1]);
  sols.relief = solides.relief;
  // Le cocher a son chapeau (graine 7 : le haut-de-forme des cochers de diligence).
  const cocher = new Conducteur(scene, coche, 7, [1.25, 1.95], sols);
  const conducteur = new Conducteur(scene, charretier, 41, [0.92, 1.62], sols);
  // La malle d'un voyageur, que le cocher sort de la botte, à l'arrière de la diligence.
  const malle = (() => {
    const F = new Fabrique();
    F.boite("cuir", 0.64, 0.36, 0.38, { c: "#5a3620", ch: 0.025 });
    F.boite("cuir", 0.66, 0.05, 0.4, { y: 0.12, c: "#3b2415", ch: 0.01 });
    for (const x of [-0.2, 0.2]) F.boite("cuir", 0.05, 0.37, 0.39, { x, c: "#2c1b10", ch: 0.008 });
    for (const x of [-0.31, 0.31]) for (const y of [-0.165, 0.165]) F.boite("laiton", 0.05, 0.05, 0.4, { x, y, c: "#b8913e", ch: 0.008 });
    F.boite("laiton", 0.14, 0.03, 0.04, { y: 0.19, c: "#b8913e", ch: 0.006 });
    const g = F.finir();
    g.visible = false;
    scene.add(g);
    return g;
  })();
  // Le seau de l'abreuvoir de l'hôtel : il attend au bout de l'auge. Le cocher y puise pour ses chevaux.
  const seau = (() => {
    const F = new Fabrique();
    F.tour("bois", [[0.115, 0, "#6e5238", true], [0.145, 0.27, "#7a5c3e", true], [0.13, 0.27, "#4a3624", true], [0.11, 0.035, "#3a2a1c", true], [0, 0.035, "#3a2a1c"]], { segs: 14 });
    for (const y of [0.05, 0.21]) F.anneau("fer", 0.123 + y * 0.111, 0.113 + y * 0.111, 0.024, { y, axe: "y", c: "#2a2a2c", segs: 16 });
    F.tube("fer", Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * 0.15, 0.25 + Math.sin((k / 8) * Math.PI) * 0.13, 0, 0.007]), { c: "#2a2a2c", cotes: 5 });
    const g = F.finir();
    const eau = new THREE.Mesh(new THREE.CircleGeometry(0.125, 16), K.toon("#56809b", { rugueux: 0.05, encreOk: 0 }));
    eau.rotation.x = -Math.PI / 2;
    eau.position.y = 0.22;
    eau.visible = false;
    g.add(eau);
    g.userData.eau = eau;
    scene.add(g);
    return g;
  })();
  const poserA = (o, [x, z], ry = 0) => { o.position.set(x, solSous(sols, x, z, hauteurFine(x, z) + 0.5), z); o.rotation.set(0, ry, 0); };
  const seauChezLui = () => { poserA(seau, M(522.5, 311.5), 0.4); seau.userData.eau.visible = false; };
  seauChezLui();
  // Les tonneaux du chariot, chacun à sa place : deux maillages pour les six (un par matière). On éteint celui qu'on décharge.
  /* Chacun sa jumelle de matière (K.jumelle : même dessin, même encre) : le bois et le fer de la fabrique servent aussi à des maillages simples, et
     three, qui passe d'une version à l'autre de leur programme (instanciée ou non) à chaque fois, le recalculait quatre fois par image. */
  const placesT = charretier.d.tonneaux;
  const tonneauxCharges = tonneau().finir().children.map((m) => {
    const im = new THREE.InstancedMesh(m.geometry, K.jumelle(m.material), placesT.length);
    im.castShadow = im.receiveShadow = true;
    charretier.g.add(im);
    return im;
  });
  const mT = new THREE.Matrix4(), rien = new THREE.Vector3(0, 0, 0);
  const montrerTonneau = (i, oui) => {
    mT.makeTranslation(...placesT[i]);
    if (!oui) mT.scale(rien);
    for (const im of tonneauxCharges) { im.setMatrixAt(i, mT); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
  };
  const remplirChariot = () => placesT.forEach((_, i) => montrerTonneau(i, true));
  remplirChariot();
  // Celui qu'il roule jusqu'au magasin : couché, il tourne sur lui-même (le pivot est en son milieu).
  const rouleur = new THREE.Group(), bascule = new THREE.Group(), fut = tonneau().finir();
  fut.position.y = -0.335;
  bascule.add(fut);
  rouleur.add(bascule);
  rouleur.visible = false;
  scene.add(rouleur);

  /* La halte de la diligence, le long de l'hôtel. Le cocher descend côté hôtel, sort la malle du voyageur de la botte et la porte jusque dans l'hôtel ;
     puis il prend le seau de l'abreuvoir, y puise, fait boire ses deux chevaux de tête, rend le seau et remonte. Le voyageur, lui, descend
     et entre à l'hôtel de son côté ; celui qui attendait sur le porche monte avant le départ (gens.js). */
  coche.haltes[0].jouer = (a) => {
    const c = cocher, E = ETAPE, p = a.g.position;
    const [hx, hz] = M(500, 283), cote = Math.sign(-a.dirZ * (hx - p.x) + a.dirX * (hz - p.z)) || 1;
    const F = (l, t) => () => c.flanc(l, t * cote);
    // Le cheval de tête de notre côté, l'autre ; un point devant le nez de l'un d'eux, à t du côté de l'hôtel.
    const pres = a.chevaux.find((q) => q.d > 5 && Math.sign(-q.l) === cote), loin = a.chevaux.find((q) => q.d > 5 && q !== pres);
    const nez = (q, k, t = 0) => () => [q.c.x + Math.cos(q.c.cap) * k - a.dirZ * t * cote, q.c.z - Math.sin(q.c.cap) * k + a.dirX * t * cote];
    const boire = (q) => () => { q.c.baisseVise = 1; q.c.tTete = 1; q.c.regardVise = 0; };
    const prendreSeau = () => E.faire(() => c.porter(seau, "main", { x: seau.position.x, y: seau.position.y, z: seau.position.z }));
    const poserSeau = (pt) => E.faire(() => { c.lacher(); poserA(seau, lePoint(pt)); });
    let dePuits = null;
    return [
      E.attendre(1.2),
      E.descendre(cote),
      // La malle, dans la botte, à l'arrière.
      E.aller([F(-1.2, 1.35), F(-2.75, 0.45)]),
      E.attendre(0.8, F(-2, 0.45)),
      E.faire(() => { const [x, z] = c.flanc(-2.2, 0.3 * cote); c.porter(malle, "devant", { x, y: p.y + 1.15, z }); c.charge.duree = 0.6; }),
      E.attendre(0.6),
      E.aller([F(-1.6, 1.6), M(536, 301), M(504, 292), M(500.5, 288.5)], 0.95),
      E.entrer(3.2),
      // Le seau, au bout de l'auge, par le porche.
      E.aller([M(512, 297), M(526, 300), M(525.5, 313)]),
      E.attendre(0.5, M(522.5, 311.5)),
      prendreSeau(),
      E.aller([M(518, 314)]),
      // Il puise : le seau plonge dans l'auge et en ressort plein.
      E.faire(() => { c.lacher(); dePuits = seau.position.clone(); }),
      E.attendre(2.4, M(517, 308), (c2) => {
        const [ax, az] = M(517, 308.3), u = c2.t / 2.4, k = lisse(u / 0.35) * (1 - lisse((u - 0.65) / 0.35));
        seau.position.set(dePuits.x + (ax - dePuits.x) * k, dePuits.y + (hauteurFine(ax, az) + 0.3 - dePuits.y) * k + Math.sin(Math.PI * k) * 0.25, dePuits.z + (az - dePuits.z) * k);
        if (u > 0.5) seau.userData.eau.visible = true;
      }),
      prendreSeau(),
      // Entre le cheval attaché à la barre et l'attelage, jusqu'au nez du cheval de tête.
      E.aller([M(509, 324.5), M(487, 325.3), nez(pres, 1.25, 0.62)], 1),
      poserSeau(nez(pres, 1.25)),
      E.attendre(7, nez(pres, 1.25), boire(pres)),
      prendreSeau(),
      E.aller([nez(pres, 2.1, 0.5), nez(loin, 2.1, -0.5), nez(loin, 1.25, -0.62)], 1),
      poserSeau(nez(loin, 1.25)),
      E.attendre(6, nez(loin, 1.25), boire(loin)),
      E.faire(() => { seau.userData.eau.visible = false; }),
      prendreSeau(),
      E.aller([nez(loin, 2.1, -0.5), nez(pres, 2.1, 0.5), M(487, 325.3), M(509, 324.5), M(518, 314), M(525.5, 313)]),
      E.faire(() => { c.lacher(); seauChezLui(); }),
      E.aller([F(c.siege[0] - 0.1, 1.3)]),
      E.remonter(cote),
    ];
  };
  /* La halte du chariot, à l'angle du magasin. Le charretier descend côté magasin, prend un à un les trois tonneaux de ce côté, les couche et les roule
     jusqu'à la porte, entre avec, ressort les mains vides. Le commis l'attend sur le porche (gens.js). */
  charretier.haltes[0].jouer = (a) => {
    const c = conducteur, E = ETAPE, p = a.g.position;
    const [mx, mz] = M(456.5, 457), cote = Math.sign(-a.dirZ * (mx - p.x) + a.dirX * (mz - p.z)) || -1;
    a.g.updateMatrixWorld(true);
    const places = placesT.map((pl, i) => {
      const w = a.g.localToWorld(new THREE.Vector3(...pl));
      return { i, w, l: (w.x - p.x) * a.dirX + (w.z - p.z) * a.dirZ, t: (-(w.x - p.x) * a.dirZ + (w.z - p.z) * a.dirX) * cote };
    }).filter((q) => q.t > 0).sort((q, r) => r.l - q.l);
    const etapes = [E.attendre(1), E.descendre(cote)];
    for (const q of places) {
      const cotePlace = [q.w.x - a.dirZ * cote * 1.05, q.w.z + a.dirX * cote * 1.05];
      etapes.push(
        E.aller([cotePlace]),
        E.attendre(0.5, [q.w.x, q.w.z]),
        E.faire(() => {
          montrerTonneau(q.i, false);
          c.porter(rouleur, "roule", { x: q.w.x, y: q.w.y + 0.335, z: q.w.z });
          const [vx, vz] = M(478, 426), d = Math.hypot(vx - c.x, vz - c.z) || 1;
          Object.assign(c.charge, { duree: 0.9, saut: 0.3, ux: (vx - c.x) / d, uz: (vz - c.z) / d });
        }),
        E.attendre(0.9, M(478, 426)),
        E.aller([M(478, 426), M(469, 441), M(460.5, 453)], 0.75),
        E.entrer(2.6),
        E.aller([M(470, 438), M(480, 423)]),
      );
    }
    etapes.push(E.aller([() => c.flanc(c.siege[0] - 0.1, 1.3 * cote)]), E.remonter(cote));
    return etapes;
  };

  // ---- Le train. Il vient du nord-est, s'arrête longuement à Armadillo, repart vers Mercer Station, s'y arrête, s'éloigne vers le sud-ouest. Puis un autre revient : la ligne ne s'interrompt jamais.
  const rame = creerRame(scene);
  courbe.arcLengthDivisions = 3000;
  courbe.updateArcLengths();
  const LVOIE = courbe.getLength();
  const dDe = (wx, wz) => {
    let mieux = 1e9, u = 0.5;
    for (let i = 0; i <= 1200; i += 1) {
      const q = courbe.getPointAt(i / 1200), e = (q.x - wx) ** 2 + (q.z - wz) ** 2;
      if (e < mieux) { mieux = e; u = i / 1200; }
    }
    return u * LVOIE;
  };
  // Le nez de la locomotive s'arrête au bout du quai : tout le train est le long des planches.
  const dArmadillo = dDe(...M(51, 548));
  const dMercer = dDe(-586, 885);
  // La bouche ouest du tunnel de l'éperon : c'est là qu'on sort au jour en arrivant du Kafmonde.
  const dTunnel = TUNNEL ? dDe(TUNNEL.b[0], TUNNEL.b[1]) : null;
  const V_TRAIN = 15, A_TRAIN = 0.55;
  const dEntree = Math.max(rame.longueurTotale + 10, dArmadillo - 720), dSortie = Math.min(LVOIE - 5, dMercer + 900);
  const train = {
    d: dArmadillo - 240, v: 0, etat: "roule", cible: 0, dTunnel, attend: 0, arrets: [{ nom: "Armadillo", d: dArmadillo, duree: 75 }, { nom: "Mercer Station", d: dMercer, duree: 45 }], present: true, rame, angle: 0,
    aEnQuai: () => train.etat === "arret",
    // Où en est l'arrêt : le nom de la gare où l'on se trouve.
    get gare() { return train.etat === "arret" ? train.arrets[train.cible].nom : ""; },
    aller(i) { train.cible = i; train.etat = "arret"; train.v = 0; train.d = train.arrets[i].d; train.attend = train.arrets[i].duree; train.present = true; },
  };
  const placerTrain = () => {
    for (const w of rame.vehicules) {
      const dw = train.d + w.d;
      const demi = w.type === "voiture" || w.type === "fourgon" ? 4.4 : w.type === "tender" ? 1.55 : 1.7;
      const a = courbe.getPointAt(Math.max(0, Math.min(1, (dw + demi) / LVOIE))), b = courbe.getPointAt(Math.max(0, Math.min(1, (dw - demi) / LVOIE)));
      const dx = a.x - b.x, dz = a.z - b.z, dy = a.y - b.y, l = Math.hypot(dx, dz) || 1;
      w.yaw = -Math.atan2(dz, dx);
      w.pente = Math.atan2(dy, l);
      w.g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.305, (a.z + b.z) / 2);
      w.g.rotation.set(0, w.yaw, w.pente);
      w.dirX = dx / l;
      w.dirZ = dz / l;
    }
  };
  // Ce qui arrête le perso sur le quai : les flancs du train.
  for (const w of rame.vehicules) {
    w.solide = { poly: [[0, 0], [0, 0], [0, 0], [0, 0]], y0: -1, y1: 8, nom: "train", minX: 1e9, maxX: 1e9, minZ: 1e9, maxZ: 1e9 };
    solides.push(w.solide);
  }
  placerTrain();
  /* Un wagon qui cache le perso est coupé comme un mur, jamais effacé en entier : on voyait à travers, et le premier passant venu semblait debout dans le wagon.
     La coupe est réglée sur la matière (kit.js) ; celles du train sont partagées avec la ville et d'un wagon à l'autre : chaque wagon reçoit ses jumelles, qui ne coupent que lui.
     Une matière qui n'est qu'à lui (les flancs d'une voiture, qu'elle efface elle-même quand on est à bord) reste la sienne. Ce qui ne sait pas se couper (les vitres) se cache quand la coupe passe sous son milieu. */
  {
    const communes = new Set(Object.values(matieres()));
    const proprios = new Map();
    for (const w of rame.vehicules) w.g.traverse((m) => { if (m.isMesh && m.material?.userData?.g) { if (!proprios.has(m.material)) proprios.set(m.material, new Set()); proprios.get(m.material).add(w); } });
    const boite = new THREE.Box3();
    for (const w of rame.vehicules) {
      const jumelles = new Map();
      w.coupes = [];
      w.entiers = [];
      w.g.updateMatrixWorld(true);
      w.g.traverse((m) => {
        if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
        if (!m.material.userData?.g) { boite.setFromObject(m); if (!boite.isEmpty()) w.entiers.push({ m, y: (boite.min.y + boite.max.y) / 2 - w.g.position.y }); return; }
        let mat = m.material;
        if (communes.has(mat) || proprios.get(mat).size > 1) {
          if (!jumelles.has(mat)) jumelles.set(mat, K.jumelle(mat));
          mat = m.material = jumelles.get(mat);
        }
        const c = (mat.userData.g.coupe ??= { value: 1e5 });
        if (!w.coupes.includes(c)) w.coupes.push(c);
      });
      boite.setFromObject(w.g);
      // Le haut du wagon (la cheminée, le lanterneau), au-dessus du rail : la coupe part de là.
      w.haut = boite.max.y - w.g.position.y;
      w.opacite = 1;
    }
  }
  // Les voyageurs assis, dans chaque voiture : on ne les dessine que si l'on est à bord, ou tout près sur le quai. Chacun assis pour de bon sur une banquette (une place de PLACES, dans train.js : sur le cuir, le dos au dossier, derrière l'accoudoir), tourné vers l'avant ; les banquettes devant la place de l'arrivée, côté fenêtre, restent libres pour que la vue sur le paysage soit dégagée.
  const passagers = [];
  for (const w of rame.vehicules) {
    if (w.type !== "voiture") continue;
    for (const [r, s, g] of [[1, 1, 151], [3, 1, 158], [5, 1, 165], [7, -1, 172], [8, 1, 179], [9, -1, 186]]) {
      const f = creerFigurant(scene, g + w.d * 3);
      f.montrer(false);
      f.assis = true;
      const place = PLACES.find((p) => p.r === r && p.s === s);
      place.pris = true;
      passagers.push({ w, lx: place.x, lz: place.zDessin, ly: place.y, f });
    }
  }

  // ---- Les passants : voir gens.js.
  // Les chiens sont nés après les gens : on ne les demande qu'au moment de s'en écarter.
  const gensLa = creerGens(scene, solides, () => ({ train, coche, charretier, chiens: betes.chiens }));
  const betes = creerBetes(scene, solides, gensLa);
  for (const a of attelages) { a.passants = gensLa.liste; a.chiens = betes.chiens; }
  // Les scènes de la ville, dosées dans le temps (directeur.js).
  const directeur = creerDirecteur(scene, { gens: gensLa, betes, train, attaches, solides });

  // Où s'élèvent les fumées : pas toutes à la fois, juste celles qui se voient.
  const fumees = MONDE.fumees.slice();
  let aFumer = 0, tFumee = 0;
  let tPoussiere = 0, tPas = 0;
  const qq = hasard(321);
  const couleurFumee = [0.9, 0.88, 0.84], couleurVapeur = [0.96, 0.96, 0.94], couleurPoussiere = [0.66, 0.4, 0.2];

  return {
    bouffees, train, troupeau, attelages, attaches, gens: gensLa, betes, directeur, VOITURE, PLACES, boules: roulantes, ventBoule,
    // Les lumières qui voyagent : la lanterne de la locomotive, les lampes des voitures, les lanternes de la diligence. Le soir seulement.
    lampesMobiles(etat) {
      const liste = [];
      {
        const [fx, fy, fz] = P.GRANGE.forge.feu;
        liste.push({ x: fx, y: fy + 0.5, z: fz, r: 9, c: [1, 0.44, 0.16], i: 3.4, phase: 21 });
        const G = P.GRANGE;
        // Les lanternes de l'allée et de la grange : allumées même le jour, il y fait sombre.
        for (const x of [G.x0 + (G.x1 - G.x0) * 0.35, G.x0 + (G.x1 - G.x0) * 0.72]) liste.push({ x, y: 2.95, z: G.zc, r: 8.5, c: [1, 0.68, 0.36], i: 2.6, phase: 7 + x });
      }
      if (etat.lampes < 0.02) return liste;
      if (train.present) {
        /* Le phare de la locomotive : une lampe à pétrole devant un grand réflecteur. Il éclaire droit devant, en cône, la voie et ce qui
           la borde jusqu'à une quarantaine de mètres ; une petite lueur, autour, prend la boîte à fumée, le chasse-pierres et le ballast au
           pied de la machine. Les deux partent du verre de la lanterne (train.js), et suivent la pente de la voie. */
        const w = rame.vehicules[0], q = w.g;
        const c = Math.cos(w.yaw), s = Math.sin(w.yaw), cp = Math.cos(w.pente), sp = Math.sin(w.pente);
        const vers = (lx, ly) => [q.position.x + c * cp * lx - c * sp * ly, q.position.y + sp * lx + cp * ly, q.position.z - s * cp * lx + s * sp * ly];
        const [vx, vy, vz] = vers(3.42, 3.25);
        // Le faisceau pique un peu vers le sol : son bord le touche à quelques mètres devant le chasse-pierres, son axe une vingtaine plus loin.
        const n = Math.hypot(cp, sp - 0.2);
        liste.push({ x: vx, y: vy, z: vz, r: 55, c: [1, 0.8, 0.52], i: 3.5 * etat.lampes, phase: 0, cone: [(c * cp) / n, (sp - 0.2) / n, (-s * cp) / n], ouverture: [0.32, 0.68], portee: 0.03 });
        const [lx, ly, lz] = vers(4.3, 1.9);
        liste.push({ x: lx, y: ly, z: lz, r: 5.8, c: [1, 0.74, 0.44], i: 4 * etat.lampes, phase: 0 });
        for (const w of rame.vehicules) {
          if (w.type !== "voiture") continue;
          for (const l of w.g.userData.lampes) {
            const ca = Math.cos(w.yaw), sa = Math.sin(w.yaw);
            liste.push({ x: w.g.position.x + ca * l.x, y: w.g.position.y + l.y, z: w.g.position.z - sa * l.x, r: 8, c: [1, 0.68, 0.36], i: 3.2 * etat.lampes, phase: 0 });
          }
        }
      }
      for (const a of attelages) {
        if (a.attend > 0 || !a.d.caisse) continue;
        const y = a.yaw, c = Math.cos(y), s = Math.sin(y);
        for (const lat of [-0.6, 0.6]) liste.push({ x: a.g.position.x + c * 1.1 + s * lat, y: a.g.position.y + 2.05, z: a.g.position.z - s * 1.1 + c * lat, r: 7, c: [1, 0.66, 0.34], i: 2.4 * etat.lampes, phase: 0 });
      }
      return liste;
    },
    maj(dt, now, corps, camera, etat, hauteurEcran) {
      const jour = 0.35 + 0.65 * etat.teinte;

      // Les lumières du soir.
      matHalo.opacity = etat.lampes * 0.4;

      // Le moulin.
      rotor.rotation.z += dt * 0.9;

      // Les fumées de la ville.
      tFumee -= dt;
      if (tFumee <= 0 && fumees.length) {
        tFumee = 0.36;
        aFumer = (aFumer + 1) % fumees.length;
        const f = fumees[aFumer];
        // Elle monte, puis le vent la prend (les bouffées, plus haut) : droite par temps calme, couchée au grand vent, qui la fait aussi moins monter.
        const couche = Math.max(0, VENT.k - 1) * 0.9;
        bouffees.emettre(f.x, f.y, f.z, { duree: 5, vx: (qq() - 0.5) * 0.3, vy: 0.9 + qq() * 0.3 - couche * 0.15, vz: (qq() - 0.5) * 0.3, t0: 0.25, t1: 1.4, a: 0.7, c: couleurFumee, prise: 0.5 });
      }

      // La poussière que soulève le vent dans la grande rue. Plus il souffle (meteo.js), plus il y en a, plus elle file, haute et large ; la terre mouillée n'en donne plus.
      // Elle se lève surtout sous les fronts de rafale (rafaleEn) : on voit chacun traverser la rue, dans le sens du vent.
      tPoussiere -= dt;
      if (tPoussiere <= 0) {
        const kv = VENT.k;
        tPoussiere = 0.14 / Math.max(0.33, Math.min(4, kv * kv * 0.8 + 0.2));
        const cx = corps.x + (qq() - 0.5) * 60, cz = corps.z + (qq() - 0.5) * 50, raf = rafaleEn(cx, cz);
        if (qq() > (etat.mouille ?? 0) && qq() < 0.35 + 0.65 * raf) {
          const F = forceDe(raf), fort = Math.max(0, F / 0.35 - 1), v = vitesseAir(F) * (0.9 + qq() * 0.4);
          bouffees.emettre(cx, 0.15 + qq() * (0.2 + 0.5 * fort), cz, { duree: 2.4 + fort * 0.8, vx: VENT.x * v, vy: 0.08 + 0.1 * fort, vz: VENT.z * v, t0: 0.18 + 0.25 * fort, t1: 0.9 + 1.3 * fort, a: 0.3 + 0.07 * fort, c: couleurPoussiere, prise: 1.5 });
        }
      }
      // Sous les pieds du perso.
      const vit = Math.hypot(corps.vx, corps.vz);
      tPas -= dt;
      if (corps.sol && vit > 3 && tPas <= 0 && corps.y < 0.05 && qq() >= (etat.mouille ?? 0)) {
        tPas = 0.22;
        bouffees.emettre(corps.x + (qq() - 0.5) * 0.3, 0.12, corps.z + (qq() - 0.5) * 0.3, { duree: 0.7, vy: 0.3, t0: 0.12, t1: 0.42, a: 0.3, c: couleurPoussiere });
      }

      // Les papillons.
      matPap.opacity = etat.lampes * 0.9;
      papillons.visible = etat.lampes > 0.05;
      if (papillons.visible && MONDE.lanternes.length) {
        tPap -= dt;
        if (tPap <= 0) {
          // Chaque lanterne proche reçoit les siens.
          tPap = 1.2;
          const proches = MONDE.lanternes.map((l) => [l, (l.x - corps.x) ** 2 + (l.z - corps.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 15).map((e) => e[0]);
          volPap.forEach((p, i) => { p.l = proches[i % proches.length]; });
        }
        const T = now * 0.001;
        volPap.forEach((p, i) => {
          const L = p.l;
          if (!L) return;
          const t = T * p.v;
          posPap[i * 3] = L.x + Math.sin(t + p.a) * p.R + Math.sin(t * 2.7 + p.b) * 0.12;
          posPap[i * 3 + 1] = L.y - 0.1 + Math.sin(t * 1.3 + p.b) * p.R * 0.7;
          posPap[i * 3 + 2] = L.z + Math.cos(t * 0.9 + p.a) * p.R + Math.cos(t * 3.1 + p.b) * 0.12;
        });
        geoPap.attributes.position.needsUpdate = true;
      }

      // Les boules d'herbe.
      majBoules(dt, corps, camera);

      // Les vautours.
      cercles.forEach((c, i) => {
        c.t += c.v * dt;
        const x = c.x + Math.cos(c.t) * c.R, z = c.z + Math.sin(c.t) * c.R;
        oV.position.set(x, c.h + Math.sin(c.t * 2.1) * 1.4, z);
        oV.rotation.set(0, 0, 0);
        oV.rotateY(-c.t - (c.v > 0 ? 0 : Math.PI));
        oV.rotateZ(c.v > 0 ? 0.25 : -0.25);
        oV.scale.set(1, 1, 1);
        oV.updateMatrix();
        vols.setMatrixAt(i, oV.matrix);
      });
      vols.instanceMatrix.needsUpdate = true;

      // Les attelages, et ceux qui les conduisent.
      {
        const T = now / 1000;
        for (const a of attelages) a.maj(dt, T, corps, camera, attelages, bouffees, couleurPoussiere);
        // Sur leur siège, ou à pied pendant les haltes (Conducteur).
        cocher.maj(dt, now, camera, etat.teinte, corps);
        conducteur.maj(dt, now, camera, etat.teinte, corps);
      }

      // Les chevaux à la barre, ceux du corral.
      {
        const T = now / 1000;
        for (const h of attaches) h.vivre(dt, T, corps.x, corps.z);
        majRenes(corps.x, corps.z);
        {
          const G = P.GRANGE, pres = corps.x > G.x0 - 7 && corps.x < G.x1 + 1 && corps.z > G.z0 - 1 && corps.z < G.z1 + 1;
          for (const h of enStalle) {
            if (h.groupe.visible !== pres) h.groupe.visible = pres;
            if (pres) h.vivre(dt, T, corps.x, corps.z);
          }
        }
        for (const l of libres) {
          const h = l.h;
          if (l.attend > 0) {
            l.attend -= dt;
            h.vitesse = Math.max(0, h.vitesse - dt * 1.4);
            if (l.attend <= 0) {
              // Un coin de l'enclos où il n'y a pas déjà un autre cheval (ni un qui s'y rend) : ils ne se marchent pas dessus.
              const q = l.enc || [ex1, ez1, ex2, ez2];
              for (let k = 0; k < 8; k += 1) {
                const c = [q[0] + 1.5 + Math.random() * (q[2] - q[0] - 3), q[1] + 1.5 + Math.random() * (q[3] - q[1] - 3)];
                if (libres.every((o) => o === l || (Math.hypot(o.h.x - c[0], o.h.z - c[1]) > 3.5 && (!o.cible || Math.hypot(o.cible[0] - c[0], o.cible[1] - c[1]) > 3.5)))) { l.cible = c; break; }
              }
              if (!l.cible) l.attend = 3 + Math.random() * 5;
            }
          } else if (l.cible) {
            const dx = l.cible[0] - h.x, dz = l.cible[1] - h.z, d = Math.hypot(dx, dz);
            // Un autre cheval juste devant : il s'arrête, et repartira ailleurs.
            const gene = libres.some((o) => o !== l && Math.hypot(o.h.x - h.x, o.h.z - h.z) < 2.6 && (o.h.x - h.x) * Math.cos(h.cap) - (o.h.z - h.z) * Math.sin(h.cap) > 0.4);
            if (d < 1 || gene) { l.cible = null; l.attend = gene ? 2 + Math.random() * 4 : 12 + Math.random() * 30; }
            else {
              // Il tourne doucement, en marchant.
              const vise = Math.atan2(-dz, dx);
              let e = vise - h.cap;
              e = Math.atan2(Math.sin(e), Math.cos(e));
              h.cap += Math.sign(e) * Math.min(Math.abs(e), dt * 0.9);
              const alignee = Math.max(0, Math.cos(e));
              h.vitesse += (1.05 * alignee + 0.25 - h.vitesse) * Math.min(1, dt * 1.2);
              const nx = h.x + Math.cos(h.cap) * h.vitesse * dt, nz = h.z - Math.sin(h.cap) * h.vitesse * dt;
              h.poser(nx, hauteurFine(nx, nz), nz, h.cap);
            }
          }
          h.vivre(dt, T, corps.x, corps.z);
        }
      }

      // Le train.
      {
        const avant = train.d;
        if (train.etat === "attente") {
          train.attend -= dt;
          train.present = false;
          if (train.attend <= 0) { train.d = dEntree; train.v = V_TRAIN * 0.7; train.etat = "roule"; train.cible = 0; train.present = true; }
        } else if (train.retenu) {
          // Retenu dans le tunnel (l'arrivée du Kafmonde) : il attend le signal pour rouler.
          train.v = 0;
        } else if (train.etat === "arret") {
          train.attend -= dt;
          train.v = 0;
          if (train.attend <= 0) {
            train.etat = "roule";
            train.cible += 1;
          }
        } else {
          const arret = train.arrets[train.cible];
          const finLigne = !arret;
          const cibleD = arret ? arret.d : dSortie;
          const reste = cibleD - train.d;
          // Le frein : juste ce qu'il faut pour s'arrêter pile. Le départ : doucement, la rame se tend.
          let vise = V_TRAIN;
          if (!finLigne) vise = Math.min(vise, Math.sqrt(Math.max(0.0025, 2 * A_TRAIN * 0.72 * Math.max(0, reste))));
          const acc = vise > train.v ? 0.42 : 0.9;
          train.v += Math.max(-acc * dt, Math.min(acc * dt, vise - train.v));
          train.d += train.v * dt;
          if (!finLigne && reste < 0.06) {
            train.d = cibleD;
            train.v = 0;
            train.etat = "arret";
            train.attend = arret.duree;
          } else if (finLigne && train.d >= dSortie) {
            // La fin du voyage : celui qui est à bord arrive directement à Armadillo (le voyage reprend au nord-est).
            train.etat = corps.abord ? "roule" : "attente";
            train.attend = 40;
            if (corps.abord) { train.d = dEntree; train.v = V_TRAIN * 0.7; train.cible = 0; train.bouclage = true; }
            else train.present = false;
          }
        }
        /* Les voyageurs. À bord : ceux de la voiture où l'on est, du côté qu'on voit. Du quai, par les carreaux (train.js) : tous ceux d'une voiture
           à moins de trente mètres et entière (coupée pour ne pas cacher le perso, ses banquettes s'arrêtent à la hanche : un voyageur flotterait
           au-dessus). Vus de dehors, ils ne sont dessinés qu'une fois : derrière la vitre, on ne les voit pas cligner des yeux. */
        for (const q of passagers) {
          const a = corps.abord;
          const gq = q.w.g.position;
          const vu = a ? a.w === q.w && q.lz * a.cote < 0 : train.present && q.w.opacite === 1 && (camera.position.x - gq.x) ** 2 + (camera.position.z - gq.z) ** 2 < 900;
          if (!vu) { if (q.vu) { q.f.montrer(false); q.vu = false; } continue; }
          q.vu = true;
          const c = Math.cos(q.w.yaw), s = Math.sin(q.w.yaw), g = q.w.g.position;
          q.f.solY = g.y + q.w.g.userData.YP + 0.03 + Math.sin(q.w.pente) * q.lx;
          q.f.maj(g.x + c * q.lx + s * q.lz, g.y + q.ly + Math.sin(q.w.pente) * q.lx, g.z - s * q.lx + c * q.lz, 0, 0, camera, now, dt, etat.teinte, !!a, c, -s);
        }
        // La marche du train : tout ce qui bouge suit la distance parcourue.
        const pas2 = train.d - avant;
        train.angle += pas2 < -100 ? 0 : pas2;
        for (const w of rame.vehicules) w.g.visible = train.present;
        if (train.present) {
          const dessus = corps.abord != null;
          placerTrain();
          for (const ru of rame.roues) ru.rotation.z = -train.angle / ru.userData.rayon;
          rame.loco.userData.maj(-train.angle / rame.loco.userData.RM);
          for (const w of rame.vehicules) {
            const p = w.g.position;
            couperWagon(w, camera, corps, dessus, dt);
            // Ce qui arrête : seulement si l'on est tout près, et jamais pour celui qui est à bord.
            const s = w.solide;
            if (dessus || Math.hypot(p.x - corps.x, p.z - corps.z) > 40) { s.minX = s.maxX = 1e9; continue; }
            const dem = w.longueur / 2, nx = -w.dirZ * 1.45, nz = w.dirX * 1.45;
            const ax = p.x - w.dirX * dem, az = p.z - w.dirZ * dem, bx = p.x + w.dirX * dem, bz = p.z + w.dirZ * dem;
            s.poly = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
            s.minX = Math.min(ax, bx) - 1.5;
            s.maxX = Math.max(ax, bx) + 1.5;
            s.minZ = Math.min(az, bz) - 1.5;
            s.maxZ = Math.max(az, bz) + 1.5;
            s.y0 = p.y - 1;
            s.y1 = p.y + 6;
          }
          // La fumée de la cheminée, la vapeur au départ.
          const q = rame.vehicules[0].g;
          const c = Math.cos(q.rotation.y), s = Math.sin(q.rotation.y);
          const roule = train.v > 0.3;
          /* En roulant : des bouffées franches, qui montent et s'ouvrent vite, et non plus un long boudin couché sur les voitures (de loin, au soir,
             il faisait un nuage sombre posé bas dans le plan). Pas de biais fixe : chaque bouffée rattrape l'air de la météo là où elle est (prise). */
          if (Math.random() < dt * (roule ? 6 + train.v * 0.35 : 2.6)) {
            const x = q.position.x + c * 2.62, z = q.position.z - s * 2.62, l = (Math.random() - 0.5) * 0.8;
            bouffees.emettre(x, q.position.y + 4.85, z, roule
              ? { duree: 2.4, vx: -c * train.v * 0.2 + s * l, vy: 3.2 + train.v * 0.08 + Math.random() * 0.9, vz: s * train.v * 0.2 + c * l, t0: 0.6, t1: 3.8, a: 0.56, c: [0.54, 0.51, 0.48], prise: 0.45 }
              : { duree: 5.5, vx: 0, vy: 1.3, vz: 0, t0: 0.55, t1: 3.1, a: 0.82, c: [0.54, 0.51, 0.48], prise: 0.45 });
          }
          if (train.etat === "arret" ? Math.random() < dt * 2.4 : (train.v > 0.1 && train.v < 2.4 && Math.random() < dt * 26)) {
            for (const lat of [-1, 1]) {
              const x = q.position.x + c * 3 + s * lat * 1.1, z = q.position.z - s * 3 + c * lat * 1.1;
              bouffees.emettre(x, q.position.y + 0.72, z, { duree: 1.1, vx: s * lat * 0.9, vy: 0.25, vz: c * lat * 0.9, t0: 0.12, t1: 0.62, a: 0.45, c: couleurVapeur });
            }
          }
        }
      }

      // Les passants.
      gensLa.maj(dt, now, corps, camera, etat);
      directeur.maj(dt, now, corps);
      betes.maj(dt, now, corps, etat);

      {
        const U = bouffees.uniforms;
        U.uSoleil.value.copy(etat.dirOmbre);
        U.uSoleilC.value.copy(etat.soleilL).multiplyScalar(0.55);
        U.uAmb.value.copy(etat.ambCiel).lerp(etat.ambSol, 0.3).multiplyScalar(1.3);
      }
      bouffees.maj(dt, hauteurEcran, jour);
    },
  };
}
