/* Armadillo en 3D — le perso reste en 2D : c'est le dessin du Kafmonde (art.js, persos.js), peint à chaque image sur une
   toile, elle-même posée debout dans la 3D et toujours tournée vers la caméra. */
import * as THREE from "./vendor/three.module.min.js";
import { MARCHE, RAYON, SAUT } from "./physique.js";

const COTE = 400;                 // la toile, en pixels
const ZOOM = 2.6;                 // pixels de toile par pixel du jeu 2D
const PIEDS = 24;                 // marge sous les pieds, en pixels de toile
const METRES_PAR_PIXEL = 0.0235;  // un pixel du jeu 2D, en mètres : le perso fait environ 1,7 m

function apparence() {
  try {
    const look = JSON.parse(localStorage.getItem("monde-look") || "null");
    if (look && [look.c, look.e, look.h].every(Number.isInteger)) return look;
  } catch {}
  return { c: Math.floor(Math.random() * window.WorldArt.COLORS.length), e: 0, h: 0 };
}

export function creerPerso(scene) {
  const toile = document.createElement("canvas");
  toile.width = toile.height = COTE;
  const ctx = toile.getContext("2d");
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  const taille = (COTE / ZOOM) * METRES_PAR_PIXEL;
  const plan = new THREE.Mesh(
    new THREE.PlaneGeometry(taille, taille),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide }),
  );
  plan.renderOrder = 2;
  const decale = taille / 2 - (PIEDS / COTE) * taille;
  scene.add(plan);

  const ombre = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 20),
    new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.28, depthWrite: false }),
  );
  ombre.rotation.x = -Math.PI / 2;
  ombre.renderOrder = 1;
  scene.add(ombre);

  const body = window.WorldPhysics.create({ x: 0, y: 0 });
  const person = {
    id: "moi", name: "", avatar: "", look: apparence(), xp: 0, drink: null, body, offsetX: 0, offsetY: 0,
    anim: { walk: 0, climb: 0, blinkAt: performance.now() + 2000, blinkUntil: 0, turn: 1, breath: 0, still: 0, gazeX: 0, gazeY: 0 },
    bubbles: [], emote: null, joinedAt: performance.now(),
  };
  const droite = new THREE.Vector3();
  let tour = 0;

  return {
    person,
    majour(corps, sol, camera, dt, now, teinte = 1) {
      const { anim } = person;
      // Ce que le dessin attend : la vitesse dans ses unités à lui (250 px/s pour la marche, 930 pour le saut).
      const vitesse = Math.hypot(corps.vx, corps.vz);
      body.vx = (vitesse / MARCHE) * 250;
      body.vy = (corps.vy / SAUT) * -930;
      body.ground = corps.sol ? {} : null;
      body.time = corps.temps;
      body.jumped = corps.saute;
      body.landed = corps.atterri;
      body.landSpeed = corps.chute * 140;
      // Le perso regarde à gauche ou à droite de l'écran, selon son déplacement vu de la caméra.
      camera.getWorldDirection(droite);
      const rx = -droite.z, rz = droite.x;
      const lateral = corps.vx * rx + corps.vz * rz;
      if (Math.abs(lateral) > 0.3) body.d = lateral > 0 ? 1 : -1;
      anim.walk += corps.sol ? (body.vx * dt * 0.052) : 0;
      if (vitesse < 0.1 && corps.sol) anim.walk += (Math.round(anim.walk / Math.PI) * Math.PI - anim.walk) * Math.min(1, dt * 12);
      anim.turn += (body.d - anim.turn) * Math.min(1, dt * 14);
      anim.breath += dt;
      if (now > anim.blinkAt) {
        anim.blinkUntil = now + 130;
        anim.blinkAt = now + (Math.random() < 0.22 ? 260 : 1800 + Math.random() * 4200);
      }

      // Redessiner la toile et la renvoyer à la carte graphique coûte cher : une image sur deux suffit à l'œil, le déplacement reste fluide.
      tour += 1;
      if (tour % 2) {
        ctx.clearRect(0, 0, COTE, COTE);
        ctx.save();
        ctx.translate(COTE / 2, COTE - PIEDS);
        ctx.scale(ZOOM, ZOOM);
        window.WorldArt.drawCharacter(ctx, person, 0, 0, now);
        ctx.restore();
        texture.needsUpdate = true;
      }

      plan.material.color.setScalar(teinte);
      // Le dessin est plat : on l'avance jusqu'au bord du corps, côté caméra, pour qu'un montant de porte ne le coupe pas en deux.
      const versCamera = Math.atan2(camera.position.x - corps.x, camera.position.z - corps.z);
      plan.position.set(corps.x + Math.sin(versCamera) * RAYON, corps.y + decale, corps.z + Math.cos(versCamera) * RAYON);
      plan.rotation.y = versCamera;
      ombre.position.set(corps.x, sol + 0.03, corps.z);
      const haut = Math.max(0, corps.y - sol);
      ombre.material.opacity = Math.max(0.08, 0.28 - haut * 0.12);
      ombre.scale.setScalar(Math.max(0.6, 1 - haut * 0.15));
    },
  };
}
