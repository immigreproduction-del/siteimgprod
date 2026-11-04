/* Armadillo en 3D — l'heure qu'il est : le ciel, le soleil, la lune, les étoiles et ce que ça donne sur le monde.
   Comme dans le jeu en 2D : les lampes s'allument au crépuscule, les fenêtres s'éteignent vers 1 h, quand les gens dorment. */
import * as THREE from "./vendor/three.module.min.js";

// [heure, haut du ciel, bas du ciel, lumière directe, sa force, ciel ambiant, sol ambiant, force ambiante, teinte du perso]
const CLES = [
  [0, "#0b1230", "#1c2a52", "#8aa6e0", 0.65, "#5a70b0", "#2a2c48", 1.25, 0.56],
  [5.5, "#0d1536", "#23305c", "#8aa6e0", 0.6, "#5a70b0", "#2a2c48", 1.2, 0.56],
  [7, "#6c93cf", "#ffc99a", "#ffc48c", 1.7, "#e8c8b0", "#a8795c", 1.35, 0.88],
  [9.5, "#4f9fe6", "#bfe0f2", "#fff0d6", 2.5, "#fff4df", "#c79a6c", 1.55, 1],
  [17, "#4f9fe6", "#d7e7ec", "#fff0d6", 2.5, "#fff4df", "#c79a6c", 1.55, 1],
  [19.5, "#6a78c4", "#ff9f6e", "#ff9a5c", 1.9, "#f0b89a", "#8c5f50", 1.25, 0.86],
  [21, "#1a2256", "#7c4a70", "#8c90d8", 0.7, "#6a70b8", "#33304c", 1.2, 0.62],
  [24, "#0b1230", "#1c2a52", "#8aa6e0", 0.65, "#5a70b0", "#2a2c48", 1.25, 0.56],
];
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function heureDeParis() {
  const texte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [h, m] = texte.split(":").map(Number);
  return h + m / 60;
}

export function creerCiel(scene, soleil, ambiance) {
  const uniforms = { haut: { value: new THREE.Color() }, bas: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 haut; uniform vec3 bas; varying vec3 v; void main(){ gl_FragColor = vec4(mix(bas, haut, pow(clamp(v.y, 0.0, 1.0), 0.55)), 1.0);\n#include <colorspace_fragment>\n}",
  }));
  dome.renderOrder = -10;
  scene.add(dome);

  // Les étoiles et les astres, toujours autour de la caméra.
  const pos = [];
  let g = 12345;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  for (let i = 0; i < 900; i += 1) {
    const a = r() * Math.PI * 2, y = 0.06 + r() * 0.94, h = Math.sqrt(1 - y * y);
    pos.push(Math.cos(a) * h * 1100, y * 1100, Math.sin(a) * h * 1100);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const etoiles = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#fff6e0", size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  etoiles.renderOrder = -9;
  scene.add(etoiles);
  const disque = (couleur, rayon) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(rayon, 32), new THREE.MeshBasicMaterial({ color: couleur, fog: false, depthWrite: false, transparent: true }));
    m.renderOrder = -8;
    scene.add(m);
    return m;
  };
  const astreSoleil = disque("#fff2c4", 46), lune = disque("#f4f0dc", 36);

  const a = new THREE.Color(), b = new THREE.Color();
  const melange = (i, j, k, cible) => cible.copy(a.set(CLES[i][j])).lerp(b.set(CLES[i + 1][j]), k);
  const etat = { nuit: 0, lampes: 0, fenetres: 0, teinte: 1 };
  const direction = new THREE.Vector3(), derniere = new THREE.Vector3();

  return {
    etat,
    maj(heure, camera, cible) {
      const h = ((heure % 24) + 24) % 24;
      let i = 0;
      while (i < CLES.length - 2 && h >= CLES[i + 1][0]) i += 1;
      const k = (h - CLES[i][0]) / (CLES[i + 1][0] - CLES[i][0]);
      melange(i, 1, k, uniforms.haut.value);
      melange(i, 2, k, uniforms.bas.value);
      melange(i, 3, k, soleil.color);
      soleil.intensity = CLES[i][4] + (CLES[i + 1][4] - CLES[i][4]) * k;
      melange(i, 5, k, ambiance.color);
      melange(i, 6, k, ambiance.groundColor);
      ambiance.intensity = CLES[i][7] + (CLES[i + 1][7] - CLES[i][7]) * k;
      etat.teinte = CLES[i][8] + (CLES[i + 1][8] - CLES[i][8]) * k;
      scene.fog.color.copy(uniforms.bas.value);

      // Le soleil se lève à l'est, se couche à l'ouest ; la nuit, c'est la lune qui éclaire et projette les ombres.
      const jour = lisse(6.6, 7.4, h) * (1 - lisse(19.9, 20.8, h));
      etat.nuit = 1 - jour;
      const course = ((h - 7) / 13.5) * Math.PI;
      const nocturne = (((h + 24 - 20.5) % 24) / 10.5) * Math.PI;
      const angle = jour > 0.5 ? course : nocturne;
      direction.set(jour > 0.5 ? Math.cos(angle) : -Math.cos(angle) * 0.8, Math.max(0.22, Math.sin(angle)), 0.42).normalize();
      soleil.position.set(direction.x * 150, direction.y * 150, direction.z * 150);
      soleil.target.position.set(0, 0, 0);
      if (direction.distanceToSquared(derniere) > 1e-5) {
        derniere.copy(direction);
        soleil.shadow.needsUpdate = true;
      }

      const posCam = camera.position;
      dome.position.copy(posCam);
      etoiles.position.copy(posCam);
      etoiles.material.opacity = etat.nuit * 0.95;
      const astre = (m, d, visible) => {
        m.position.copy(posCam).addScaledVector(d, 1000);
        m.lookAt(posCam);
        m.material.opacity = visible;
      };
      const levee = new THREE.Vector3(Math.cos(course), Math.sin(course), 0.42).normalize();
      astre(astreSoleil, levee, jour);
      astre(lune, new THREE.Vector3(-Math.cos(nocturne) * 0.8, Math.max(0.25, Math.sin(nocturne)), 0.42).normalize(), 1 - jour);

      // Lampes du crépuscule à l'aube ; fenêtres du crépuscule à 1 h.
      etat.lampes = 1 - lisse(7, 7.8, h) * (1 - lisse(19.2, 20.2, h));
      etat.fenetres = lisse(19.2, 20.2, h) + (1 - lisse(0.8, 1.3, h)) > 1 ? 1 : Math.max(lisse(19.2, 20.2, h), 1 - lisse(0.8, 1.3, h));
    },
  };
}
