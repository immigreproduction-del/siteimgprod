/* Armadillo en 3D — la caméra libre, pour le développement. On vole partout, le perso reste où il est.
   L (ou ?camera=libre, ou le panneau R) l'ouvre et la ferme ; Échap la ferme aussi.
   Les touches sont lues à leur place sur le clavier (event.code) : ZQSD en AZERTY, WASD en QWERTY, et les flèches, pour avancer et aller de côté ;
   Espace ou E pour monter, Ctrl ou A (Q en QWERTY) pour descendre ; Maj pour aller quatre fois plus vite, la molette pour régler la vitesse ;
   glisser à la souris pour regarder. X montre les murs entiers.
   On entre et l'on sort en fondu (0,4 s, 0,6 s) depuis la caméra du jeu, qui continue de se placer derrière : en sortant, on la retrouve sans à-coup.
   Les murs qui s'effacent devant le perso restent comme ils étaient en ouvrant (main.js n'appelle plus efface) : on voit ce que le jeu a coupé,
   rien ne clignote quand on passe à travers. X les remet tous entiers, le temps de la caméra libre. Le trou autour du perso, lui, est fermé. */
import * as THREE from "./vendor/three.module.min.js";

const ENTREE = 0.4, SORTIE = 0.6, FOV = 60;
const AVANT = ["KeyW", "ArrowUp"], ARRIERE = ["KeyS", "ArrowDown"], GAUCHE = ["KeyA", "ArrowLeft"], DROITE = ["KeyD", "ArrowRight"];
const MONTE = ["Space", "KeyE"], DESCEND = ["ControlLeft", "ControlRight", "KeyQ"], VITE = ["ShiftLeft", "ShiftRight"];
const NOTRES = new Set([...AVANT, ...ARRIERE, ...GAUCHE, ...DROITE, ...MONTE, ...DESCEND, ...VITE, "KeyX"]);
const doux = (u) => u * u * (3 - 2 * u);

/* camera : celle du jeu ; perso : le corps du perso ({ x, y, z }) ; toutMontrer() : remet les murs entiers et rend de quoi les remettre comme avant ; change(actif) : prévenir le panneau. */
export function creerCamLibre({ camera, perso, toutMontrer = () => () => {}, change = () => {} }) {
  const pos = new THREE.Vector3(), vit = new THREE.Vector3(), v = new THREE.Vector3(), cible = new THREE.Vector3();
  const qLibre = new THREE.Quaternion(), qDepart = new THREE.Quaternion(), pDepart = new THREE.Vector3();
  const tenues = new Set();
  let actif = false, demande = false, lacet = 0, tangage = 0, vitesse = 8, mursEntiers = null;
  // Le fondu : sens 1 on entre, -1 on sort ; t le temps écoulé. À la sortie, on part de là où l'on était.
  let fondu = null, depart = null;
  const fovJeu = { v: null };

  const indic = document.createElement("div");
  indic.className = "camera-libre";
  indic.style.cssText = "position:fixed;left:12px;bottom:10px;z-index:30;padding:4px 9px;border-radius:6px;background:rgba(20,14,8,.55);color:#f3e6cf;font:12px/1.35 system-ui,sans-serif;pointer-events:none;display:none;letter-spacing:.02em";
  document.body.append(indic);
  const montrerIndic = () => {
    indic.style.display = actif ? "block" : "none";
    indic.textContent = `caméra libre · ${vitesse.toFixed(vitesse < 10 ? 1 : 0)} m/s${mursEntiers ? " · murs entiers" : ""} · L pour sortir`;
  };
  const tient = (liste) => liste.some((c) => tenues.has(c));
  addEventListener("blur", () => tenues.clear());

  function ouvrir(tout = false) {
    if (actif) return;
    actif = true;
    // Le centre de l'image, tel que la caméra du jeu le voit (elle glisse parfois son cadre vers le haut) : on garde ce regard.
    camera.updateMatrixWorld();
    v.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
    lacet = Math.atan2(v.x, -v.z);
    tangage = Math.asin(Math.max(-1, Math.min(1, v.y)));
    pos.copy(camera.position);
    /* La caméra libre voit plus large que la plupart de celles du jeu (le plan de décor : 24°, le téléobjectif : 7,5°). Pour que le perso
       garde sa taille à l'écran, elle avance vers lui d'autant : on ne voit qu'un peu plus de décor autour. */
    const loin = cible.set(perso.x, perso.y + 0.7, perso.z).sub(camera.position).dot(v);
    const k = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((FOV * Math.PI) / 360);
    if (loin > 0 && k < 1) pos.addScaledVector(v, loin * (1 - k));
    vit.set(0, 0, 0);
    depart = null;
    fondu = tout ? null : { sens: 1, t: 0 };
    montrerIndic();
    change(true);
  }
  function fermer() {
    if (!actif) return;
    actif = false;
    tenues.clear();
    depart = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
    fondu = { sens: -1, t: 0 };
    if (mursEntiers) { mursEntiers(); mursEntiers = null; }
    montrerIndic();
    change(false);
  }

  return {
    get actif() { return actif; },
    // Pendant le fondu de sortie aussi, les murs restent figés : sinon ils se recalculeraient pour une caméra à mi-chemin.
    get fige() { return actif || Boolean(fondu); },
    demander() { demande = true; },
    ouvrir, fermer,
    basculer() { if (actif) fermer(); else ouvrir(); },
    // Une touche : rend vrai si elle est pour nous (le jeu ne la voit pas).
    clavier(e, bas) {
      if (bas && e.code === "KeyL" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) { if (actif) fermer(); else ouvrir(); return true; }
      if (!actif) return false;
      if (bas && e.code === "Escape") { fermer(); return true; }
      if (!NOTRES.has(e.code)) return false;
      // Ctrl+lettre ne doit rien faire d'autre (Ctrl+S, Ctrl+D) ; Ctrl+W, que le navigateur garde pour lui, ferme l'onglet : A sert aussi à descendre.
      e.preventDefault();
      if (bas) {
        if (e.code === "KeyX" && !e.repeat) { if (mursEntiers) { mursEntiers(); mursEntiers = null; } else mursEntiers = toutMontrer(); montrerIndic(); }
        tenues.add(e.code);
      } else tenues.delete(e.code);
      return true;
    },
    glisser(dx, dy) {
      lacet += dx * 0.004;
      tangage = Math.max(-1.5, Math.min(1.5, tangage - dy * 0.004));
    },
    molette(dy) {
      vitesse = Math.max(0.5, Math.min(120, vitesse * (dy > 0 ? 1 / 1.2 : 1.2)));
      montrerIndic();
    },
    // Avant que le jeu place sa caméra : on lui rend sa focale (certains de ses plans ne la reposent pas à chaque image).
    avant() { if (fovJeu.v !== null) camera.fov = fovJeu.v; },
    // Après : la caméra du jeu est placée. On prend sa place, ou l'on passe de l'une à l'autre.
    placer(dt) {
      if (demande) { demande = false; ouvrir(true); }
      if (!actif && !fondu) { fovJeu.v = null; return; }
      fovJeu.v = camera.fov;
      // Où l'on va : devant (le regard, pente comprise), de côté (à plat), en haut (à la verticale).
      if (actif) {
        const av = (tient(AVANT) ? 1 : 0) - (tient(ARRIERE) ? 1 : 0), co = (tient(DROITE) ? 1 : 0) - (tient(GAUCHE) ? 1 : 0), ha = (tient(MONTE) ? 1 : 0) - (tient(DESCEND) ? 1 : 0);
        const s = vitesse * (tient(VITE) ? 4 : 1), cl = Math.cos(tangage);
        cible.set(Math.sin(lacet) * cl * av + Math.cos(lacet) * co, Math.sin(tangage) * av + ha, -Math.cos(lacet) * cl * av + Math.sin(lacet) * co);
        if (cible.lengthSq() > 1) cible.normalize();
        cible.multiplyScalar(s);
        vit.lerp(cible, Math.min(1, dt * 10));
        pos.addScaledVector(vit, dt);
      }
      v.set(pos.x + Math.sin(lacet) * Math.cos(tangage), pos.y + Math.sin(tangage), pos.z - Math.cos(lacet) * Math.cos(tangage));
      // L'orientation libre : celle d'un objectif posé en pos qui regarde v, sans glissement de cadre.
      const garde = camera.quaternion.clone(), gardeP = camera.position.clone();
      camera.position.copy(pos);
      camera.lookAt(v);
      qLibre.copy(camera.quaternion);
      camera.position.copy(gardeP);
      camera.quaternion.copy(garde);
      // w : la part de la caméra libre, de 0 (celle du jeu) à 1.
      let w = 1;
      if (fondu) {
        fondu.t += dt;
        const u = Math.min(1, fondu.t / (fondu.sens > 0 ? ENTREE : SORTIE));
        w = fondu.sens > 0 ? doux(u) : 1 - doux(u);
        if (u >= 1) fondu = null;
      }
      if (!actif && !fondu) { fovJeu.v = null; return; }
      if (depart && !actif) {
        // En sortant, on part de là où l'on a quitté la caméra libre (elle ne bouge plus) vers la caméra du jeu, qui, elle, continue.
        pDepart.copy(depart.p); qDepart.copy(depart.q);
        camera.position.lerpVectors(camera.position, pDepart, w);
        camera.quaternion.slerp(qDepart, w);
        camera.fov += (depart.fov - camera.fov) * w;
      } else {
        camera.position.lerp(pos, w);
        camera.quaternion.slerp(qLibre, w);
        camera.fov += (FOV - camera.fov) * w;
      }
      if (!fondu && !actif) depart = null;
      // Le glissement du cadre de la caméra du jeu s'efface d'autant.
      if (camera.view?.enabled) camera.view.offsetY *= 1 - w;
      if (camera.userData.horizon) camera.userData.horizon *= 1 - w;
      if (w > 0.5) camera.userData.basAngle = undefined;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
}
