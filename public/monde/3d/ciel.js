/* Armadillo en 3D — l'heure qu'il est : le ciel peint, le soleil, la lune, les étoiles, les nuages, et ce que ça donne sur le monde.
   Les couleurs du ciel sont celles du Kafmonde en 2D (sky.js), un peu assagies pour le désert. Tout se règle sur la hauteur du soleil plutôt que sur l'heure.
   Comme dans le jeu en 2D : les lampes s'allument au crépuscule, les fenêtres s'éteignent vers 1 h, quand les gens dorment. */
import * as THREE from "./vendor/three.module.min.js";
import { BRUIT } from "./rendu.js";

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const pal = (...c) => c.map((h) => new THREE.Color(h));
const NUIT = pal("#060a22", "#0f1740", "#1d2558", "#2c3168");
const CREPUSCULE = pal("#1a2360", "#4d4290", "#c0608a", "#ff8f60");
const DOREE = pal("#3d66bd", "#8ba2dd", "#f7b58e", "#ffd49a");
const JOUR = pal("#2f7fdc", "#6db6ec", "#bfe0ee", "#f6e4c0");

export function heureDeParis() {
  const texte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  const [h, m] = texte.split(":").map(Number);
  return h + m / 60;
}

/* [hauteur du soleil (sinus), sa couleur, sa force, ciel ambiant, sol ambiant, force ambiante, teinte des persos] */
const LUMIERES = [
  [-0.3, "#8aa6e0", 0.85, "#465a9c", "#23253e", 1.05, 0.56],
  [-0.06, "#8a90d8", 0.6, "#6a60a8", "#3a3048", 1.05, 0.62],
  [0.03, "#ff8250", 1.5, "#d09aa8", "#7a5450", 1.1, 0.8],
  [0.14, "#ffa862", 2.5, "#f2c8a4", "#a8785a", 1.3, 0.94],
  [0.38, "#ffe2b4", 2.75, "#ffeed6", "#c4966a", 1.42, 1],
  [1, "#fff0d6", 2.85, "#fff4e2", "#c99c70", 1.48, 1],
];

const CIEL_VS = "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }";
const CIEL_FS = /* glsl */`
  uniform vec3 c0, c1, c2, c3, soleilDir, luneDir, soleilC, nuageClair, nuageOmbre;
  uniform sampler2D tBruit;
  uniform float temps, nuit, jour, hauteurSoleil;
  varying vec3 vDir;
  float bruit(vec2 p) { return texture2D(tBruit, p).r; }
  float fbm(vec2 p) { return bruit(p) * 0.52 + bruit(p * 2.13 + 0.17) * 0.28 + texture2D(tBruit, p * 4.31 + 0.41).g * 0.13 + texture2D(tBruit, p * 8.7 + 0.67).b * 0.07; }
  float etoile(vec3 d) {
    vec3 p = d * 190.0;
    vec3 i = floor(p), f = fract(p) - 0.5;
    float h = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    float s = fract(h * 91.7);
    if (h < 0.982) return 0.0;
    float sc = sin(temps * (1.0 + s * 3.0) + s * 40.0) * 0.25 + 0.75;
    return smoothstep(0.32, 0.0, length(f)) * (0.35 + s * 0.65) * sc;
  }
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    // Le ciel en quatre tons, comme le 2D : le zénith, le haut, le bas, l'horizon.
    float t = pow(clamp(y, 0.0, 1.0), 0.62);
    vec3 c = t < 0.2 ? mix(c3, c2, t / 0.2) : t < 0.52 ? mix(c2, c1, (t - 0.2) / 0.32) : mix(c1, c0, (t - 0.52) / 0.48);
    if (y < 0.0) c = mix(c3, c3 * 0.78, clamp(-y * 8.0, 0.0, 1.0));
    float versSoleil = max(dot(d, soleilDir), 0.0);
    // La lueur autour du soleil ; le ciel se réchauffe de son côté, surtout quand il est bas.
    c += soleilC * (pow(versSoleil, 7.0) * mix(0.09, 0.34, 1.0 - clamp(hauteurSoleil * 1.6, 0.0, 1.0)) + pow(versSoleil, 90.0) * 0.5) * jour;
    // Les étoiles et la voie lactée.
    if (nuit > 0.02 && y > 0.0) {
      vec3 axe = normalize(vec3(0.5, 0.35, 0.8));
      float bande = exp(-pow(dot(d, axe) * 3.4, 2.0)) * bruit(d.xz * 2.0 + d.y) * 0.3;
      c += vec3(0.5, 0.52, 0.72) * bande * nuit * 0.35;
      c += vec3(1.0, 0.96, 0.86) * etoile(d) * nuit * 1.5 * smoothstep(0.0, 0.2, y);
    }
    // Le soleil : un disque franc, très lumineux, avec un anneau dessiné. La lune, avec son côté sombre.
    float disque = smoothstep(0.99945, 0.99965, versSoleil);
    c = mix(c, vec3(9.0, 7.0, 4.6), disque * jour);
    float l = dot(d, luneDir);
    float disqueL = smoothstep(0.9993, 0.9995, l);
    if (disqueL > 0.0) {
      vec3 ar = normalize(cross(luneDir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(ar, luneDir);
      vec2 q = vec2(dot(d, ar), dot(d, up)) * 26.0;
      float cratere = bruit(q * 0.8 + 0.3) * 0.5 + 0.5;
      c = mix(c, vec3(1.9, 1.85, 1.6) * cratere, disqueL * nuit);
    }
    c += vec3(0.5, 0.55, 0.75) * pow(max(l, 0.0), 180.0) * 0.5 * nuit;

    // Les nuages : un cumulus peint près de l'horizon et des cirrus très étirés plus haut. Un ton clair du côté du soleil, un ton d'ombre, jamais de flou de photo.
    if (y > 0.008) {
      vec2 p = d.xz / (y + 0.16);
      vec2 vent = vec2(temps * 0.0016, temps * 0.0005);
      vec2 s2 = normalize(soleilDir.xz + vec2(0.001));
      // Les cirrus.
      vec2 q = vec2(p.x * 0.5 + p.y * 0.18, p.y * 0.1 - p.x * 0.05);
      float cirrus = fbm(q * 0.42 + vent * 2.0);
      cirrus = smoothstep(0.52, 0.72, cirrus + (bruit(q * 2.6 + vent) - 0.5) * 0.22);
      c = mix(c, mix(nuageClair, c, 0.3), cirrus * 0.6 * smoothstep(0.02, 0.2, y));
      // Les cumulus, en boules.
      vec2 u = p * 0.11 + vent;
      float n0 = fbm(u);
      float bosses = 1.0 - abs(texture2D(tBruit, u * 3.4 + 0.3).g * 2.0 - 1.0);
      float dens = n0 + bosses * 0.11 - 0.05;
      float bord = smoothstep(0.525, 0.56, dens) * smoothstep(0.012, 0.09, y);
      if (bord > 0.0) {
        float n1 = fbm(u + s2 * 0.02);
        float eclaire = clamp((n1 - n0) * 18.0 + 0.5, 0.0, 1.0);
        float ton = smoothstep(0.32, 0.42, eclaire) * 0.55 + smoothstep(0.62, 0.72, eclaire) * 0.45;
        vec3 nc = mix(nuageOmbre, nuageClair, ton);
        nc += soleilC * pow(versSoleil, 10.0) * 0.5 * jour;
        // Un filet sombre au bord, très léger, pour rester dessin.
        float filet = smoothstep(0.525, 0.533, dens) * (1.0 - smoothstep(0.533, 0.55, dens));
        nc = mix(nc, nuageOmbre * 0.8, filet * 0.5);
        c = mix(c, nc, bord);
      }
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

export function creerCiel(scene, soleil, ambiance) {
  const uniforms = {
    c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() },
    soleilDir: { value: new THREE.Vector3(0, 1, 0) }, luneDir: { value: new THREE.Vector3(0, 1, 0) }, soleilC: { value: new THREE.Color() },
    nuageClair: { value: new THREE.Color() }, nuageOmbre: { value: new THREE.Color() },
    tBruit: { value: BRUIT }, temps: { value: 0 }, nuit: { value: 0 }, jour: { value: 1 }, hauteurSoleil: { value: 1 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms, vertexShader: CIEL_VS, fragmentShader: CIEL_FS, toneMapped: false }));
  dome.name = "ciel";
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const direction = new THREE.Vector3(), derniere = new THREE.Vector3(), soleilV = new THREE.Vector3(), luneV = new THREE.Vector3();
  const a = new THREE.Color(), b = new THREE.Color();
  const etat = {
    nuit: 0, lampes: 0, fenetres: 0, teinte: 1, jour: 1, hauteur: 1,
    soleilDir: soleilV, soleilC: new THREE.Color(), brume: new THREE.Color(), brumeC: new THREE.Color(), loin: 0.0006, nuages: 0.6, rayons: 0, gain: 1, bloom: 0.5, dehors: true, temps: 0,
    ombreX: 0, ombreZ: 0, forceOmbre: 1,
  };
  const mix4 = (A, B, k, sortie) => { sortie.forEach((c, i) => c.copy(A[i]).lerp(B[i], k)); };
  const sortie = [uniforms.c0.value, uniforms.c1.value, uniforms.c2.value, uniforms.c3.value];
  const temp = pal("#000", "#000", "#000", "#000");

  return {
    etat,
    maj(heure, camera, dt = 0) {
      const h = ((heure % 24) + 24) % 24;
      const course = ((h - 6.6) / 14.2) * Math.PI; // de 6 h 36 à 20 h 48
      soleilV.set(Math.cos(course), Math.sin(course), 0.42).normalize();
      const hs = soleilV.y; // sa hauteur, négative la nuit
      const jour = lisse(-0.04, 0.05, hs);
      const nuit = 1 - lisse(-0.2, 0.02, hs);
      etat.jour = jour;
      etat.nuit = nuit;
      etat.hauteur = hs;
      etat.temps += dt;

      // La lune, à l'opposé.
      const nocturne = (((h + 24 - 20.5) % 24) / 10.5) * Math.PI;
      luneV.set(-Math.cos(nocturne) * 0.8, Math.max(0.3, Math.sin(nocturne)), 0.42).normalize();

      // Le ciel.
      if (hs < -0.1) mix4(NUIT, CREPUSCULE, lisse(-0.28, -0.1, hs), sortie);
      else if (hs < 0.04) mix4(CREPUSCULE, DOREE, lisse(-0.1, 0.04, hs) , sortie);
      else { mix4(DOREE, JOUR, lisse(0.04, 0.34, hs), temp); sortie.forEach((c, i) => c.copy(temp[i])); }

      // La lumière directe et l'ambiance, selon la hauteur du soleil. La nuit, c'est la lune qui éclaire et projette les ombres.
      let i = 0;
      while (i < LUMIERES.length - 2 && hs >= LUMIERES[i + 1][0]) i += 1;
      const K = LUMIERES[i], L = LUMIERES[i + 1];
      const k = Math.max(0, Math.min(1, (hs - K[0]) / (L[0] - K[0])));
      soleil.color.copy(a.set(K[1])).lerp(b.set(L[1]), k);
      soleil.intensity = K[2] + (L[2] - K[2]) * k;
      ambiance.color.copy(a.set(K[3])).lerp(b.set(L[3]), k);
      ambiance.groundColor.copy(a.set(K[4])).lerp(b.set(L[4]), k);
      ambiance.intensity = K[5] + (L[5] - K[5]) * k;
      etat.teinte = K[6] + (L[6] - K[6]) * k;

      // La direction de l'ombre : le soleil le jour, la lune la nuit, jamais trop rasante pour que la carte reste nette.
      const astre = jour > 0.15 ? soleilV : luneV;
      direction.copy(astre);
      if (direction.y < 0.16) { direction.y = 0.16; direction.normalize(); }
      soleil.position.copy(soleil.target.position).addScaledVector(direction, 220);
      if (direction.distanceToSquared(derniere) > 3e-6) {
        derniere.copy(direction);
        soleil.shadow.needsUpdate = true;
      }
      etat.ombreX = -direction.x / direction.y;
      etat.ombreZ = -direction.z / direction.y;
      etat.forceOmbre = Math.max(0.15, Math.min(1, soleil.intensity / 2.4));

      etat.soleilC.copy(soleil.color).multiplyScalar(jour > 0.1 ? 1 : 0.3);
      uniforms.soleilDir.value.copy(soleilV);
      uniforms.luneDir.value.copy(luneV);
      uniforms.soleilC.value.copy(soleil.color);
      uniforms.temps.value = performance.now() / 1000;
      uniforms.nuit.value = nuit;
      uniforms.jour.value = jour;
      uniforms.hauteurSoleil.value = hs;
      // Les nuages prennent la couleur du moment.
      uniforms.nuageClair.value.copy(a.set("#fff5e4")).lerp(b.set("#ffcfa0"), 1 - lisse(0.04, 0.3, hs)).lerp(b.set("#39406e"), nuit);
      uniforms.nuageOmbre.value.copy(a.set("#b9a9b6")).lerp(b.set("#a0628a"), 1 - lisse(0.04, 0.3, hs)).lerp(b.set("#141a3c"), nuit);

      // La brume : la couleur de l'horizon, tirée vers le rose-orangé du dessin.
      etat.brume.copy(uniforms.c3.value).lerp(b.set(nuit > 0.5 ? "#23264e" : "#eec2a0"), 0.45 * (1 - nuit));
      if (nuit > 0.3) etat.brume.lerp(uniforms.c3.value, 0.7);
      etat.brumeC.copy(uniforms.c3.value).lerp(soleil.color, 0.55);
      etat.loin = 0.00042 + 0.00016 * (1 - lisse(0.04, 0.3, hs));
      etat.nuages = 0.72 * lisse(0.0, 0.2, hs);
      // Les rayons : forts au ras du soleil, absents à midi.
      etat.rayons = lisse(-0.02, 0.05, hs) * (1 - lisse(0.22, 0.55, hs)) * 0.9;
      // La nuit, les couleurs de la scène sont très assombries : on les remonte pour retrouver la matière sous la lampe.
      etat.gain = 1 + nuit * 5.5;
      etat.bloom = 0.42 + nuit * 0.1;

      dome.position.copy(camera.position);
      dome.scale.setScalar(1);

      // Lampes du crépuscule à l'aube ; fenêtres du crépuscule à 1 h.
      etat.lampes = 1 - lisse(7, 7.8, h) * (1 - lisse(19.2, 20.2, h));
      etat.fenetres = lisse(19.2, 20.2, h) + (1 - lisse(0.8, 1.3, h)) > 1 ? 1 : Math.max(lisse(19.2, 20.2, h), 1 - lisse(0.8, 1.3, h));
    },
  };
}
