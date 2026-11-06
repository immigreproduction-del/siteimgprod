/* Armadillo en 3D — l'eau : le lac Don Julio au sud-est, la rivière San Luis au fond de son canyon, au sud.
   Une nappe plate à son niveau (relief.js : LAC.niveau, RIVIERE.niveau), qui ne se dessine que là où le terrain est plus bas qu'elle.
   Chaque sommet sait la profondeur sous lui : l'eau est claire et verdâtre au bord, profonde et sombre au milieu, avec un liseré d'écume
   sur la rive. Elle reflète le ciel du moment, en plages nettes comme les vitres, et le soleil y fait une traînée. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import * as R from "./relief.js";

const U = {
  uTemps: { value: 0 },
  uHaut: { value: new THREE.Color("#6db6ec") },
  uBas: { value: new THREE.Color("#f6e4c0") },
  uJour: { value: 1 },
};

function matiere() {
  // Des deux côtés : le ruban de la rivière est tissé dans le sens du courant, ses faces regardent vers le bas.
  const m = new THREE.MeshBasicMaterial({ color: "#2f5a5a", side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    for (const k of ["tBruitG", "uSoleilDirG", "uSoleilCG"]) s.uniforms[k] = K.GLOB[k];
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute float aProf; varying float vProf; varying vec3 vMonde;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz; vProf = aProf;`);
    s.fragmentShader = `uniform sampler2D tBruitG; uniform vec3 uSoleilDirG, uSoleilCG, uHaut, uBas; uniform float uTemps, uJour; varying float vProf; varying vec3 vMonde;\n${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        // La rive : l'eau s'arrête là où le terrain sort, sur un bord un peu déchiré.
        float dechire = texture2D(tBruitG, vMonde.xz * 0.11).a - 0.5;
        if (vProf + dechire * 0.25 < 0.0) discard;
        vec3 V = normalize(vMonde - cameraPosition);
        float d = length(vMonde - cameraPosition);
        // Les rides : deux bruits qui glissent l'un sur l'autre, de moins en moins marqués au loin.
        vec2 q1 = vMonde.xz * 0.045 + vec2(uTemps * 0.012, uTemps * 0.007);
        vec2 q2 = vMonde.xz * 0.13 - vec2(uTemps * 0.009, -uTemps * 0.015);
        vec2 ride = (texture2D(tBruitG, q1).rg - 0.5) * 0.9 + (texture2D(tBruitG, q2).gr - 0.5) * 0.5;
        ride *= 1.0 - smoothstep(60.0, 700.0, d) * 0.8;
        vec3 N = normalize(vec3(ride.x * 0.16, 1.0, ride.y * 0.16));
        vec3 Rf = reflect(V, N);
        // Le ciel reflété, en trois plages : le haut, le bas, et un blanc de nuage çà et là.
        float hautCiel = smoothstep(0.08, 0.1, Rf.y) * 0.55 + smoothstep(0.3, 0.32, Rf.y) * 0.45;
        vec3 ciel = mix(uBas, uHaut, hautCiel);
        float nuage = smoothstep(0.55, 0.6, texture2D(tBruitG, Rf.xz / max(Rf.y, 0.05) * 0.08 + 0.3).g);
        ciel = mix(ciel, mix(uBas, vec3(1.0), 0.5) * max(uSoleilCG.g, 0.25), nuage * 0.55);
        // Le fond : vert-brun au bord, bleu-vert sombre au milieu ; éclairé comme le reste.
        float pr = smoothstep(0.0, 4.0, vProf);
        vec3 fond = mix(vec3(0.36, 0.42, 0.3), vec3(0.07, 0.17, 0.19), pr);
        vec3 lum = mix(vec3(0.09, 0.11, 0.18), uSoleilCG * 0.75 + uHaut * 0.35, uJour);
        fond *= lum;
        float F = 0.18 + 0.82 * pow(1.0 - max(-V.y, 0.0), 4.0);
        vec3 c = mix(fond, ciel, clamp(F, 0.0, 0.92));
        // Le soleil, sa traînée sur l'eau.
        c += uSoleilCG * smoothstep(0.985, 0.995, dot(Rf, uSoleilDirG)) * 1.6 * uJour;
        // L'écume : un liseré clair contre la rive, qui va et vient.
        float bord = 1.0 - smoothstep(0.12, 0.45 + 0.15 * sin(uTemps * 0.9 + vMonde.x * 0.07 + vMonde.z * 0.05), vProf + dechire * 0.2);
        c = mix(c, vec3(0.86, 0.82, 0.72) * lum * 1.25, bord * 0.75);
        outgoingLight = c;
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "eau";
  return m;
}

/* L'eau d'un abreuvoir. Ce n'est plus un aplat bleu posé sur une caisse : c'est une matière comme les autres (kit.js, preparerG), dont le fond
   (des planches sous trente centimètres d'eau trouble, plus sombres contre les parois) prend le soleil, l'ombre du bac et des recoins ; par-dessus,
   comme le lac, elle renvoie le ciel du moment en plages nettes, de plus en plus quand on la regarde de biais, et près des bords le bois mouillé
   qui la borde. Une brise la ride à peine, plus du tout contre les planches ; un fil de lumière court le long du bois. Le soleil y pique son éclat.
   Une seule matière pour tous les bacs : chaque nappe dit sa demi-longueur et sa demi-largeur (aDemi), elle trouve seule son orientation. */
let bac = null;
export function matiereBac() {
  if (bac) return bac;
  const m = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  m.userData.g = { rugueux: { value: 0.1 }, encre: { value: 0.5 }, emissif: { value: new THREE.Color(0, 0, 0) }, pied: { value: 0 }, garde: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.uniforms.uSoleilCG = K.GLOB.uSoleilCG;
    s.vertexShader = `attribute vec2 aDemi; varying vec2 vDemi, vLoc, vAxe;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vDemi = aDemi; vLoc = transformed.xz; vAxe = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xz);`);
    K.preparerG(s, m, {
      declFs: "uniform vec3 uSoleilCG, uHaut, uBas; uniform float uTemps, uJour; varying vec2 vDemi, vLoc, vAxe; vec3 emisEau;",
      fs: `
        vec2 bordV = vDemi - abs(vLoc);
        float bordE = min(bordV.x, bordV.y);
        vec3 VE = normalize(vMonde - cameraPosition);
        vec2 q1 = vMonde.xz * 1.1 + vec2(uTemps * 0.06, uTemps * 0.035);
        vec2 q2 = vMonde.xz * 2.7 - vec2(uTemps * 0.045, -uTemps * 0.07);
        vec2 rideE = (texture2D(tBruitG, q1).rg - 0.5) * 0.7 + (texture2D(tBruitG, q2).gr - 0.5) * 0.4;
        rideE *= smoothstep(0.0, 0.1, bordE) * (1.0 - 0.7 * smoothstep(6.0, 30.0, length(vMonde - cameraPosition)));
        vec3 NE = normalize(vec3(rideE.x * 0.08, 1.0, rideE.y * 0.08));
        float FE = 0.05 + 0.95 * pow(1.0 - max(-VE.y, 0.0), 5.0);
        diffuseColor.rgb = vec3(0.05, 0.068, 0.048) * mix(0.45, 1.0, smoothstep(0.0, 0.16, bordE)) * (1.0 - FE * 0.8);`,
      normaleFs: "Nf = NE;",
      avantSortie: `
        {
          vec3 Rf = reflect(VE, NE);
          float hautCiel = smoothstep(0.08, 0.1, Rf.y) * 0.55 + smoothstep(0.3, 0.32, Rf.y) * 0.45;
          vec3 ciel = mix(uBas, uHaut, hautCiel);
          float nuage = smoothstep(0.55, 0.6, texture2D(tBruitG, Rf.xz / max(Rf.y, 0.05) * 0.08 + 0.3).g);
          ciel = mix(ciel, mix(uBas, vec3(1.0), 0.5) * max(uSoleilCG.g, 0.25), nuage * 0.55);
          // Le bois du bac, dans l'eau : le reflet part vers une paroi et l'atteint avant d'être monté plus haut que son bord.
          vec2 perp = vec2(-vAxe.y, vAxe.x);
          vec2 dl = vec2(dot(Rf.xz, vAxe), dot(Rf.xz, perp));
          vec2 sg = vec2(dl.x >= 0.0 ? 1.0 : -1.0, dl.y >= 0.0 ? 1.0 : -1.0);
          vec2 tw = (vDemi - sg * vLoc) / max(abs(dl), vec2(1e-4));
          float mur = 1.0 - smoothstep(0.1, 0.13, Rf.y * min(tw.x, tw.y));
          vec3 lumE = mix(vec3(0.09, 0.11, 0.18), uSoleilCG * 0.75 + uHaut * 0.35, uJour);
          vec3 refl = mix(ciel, vec3(0.16, 0.1, 0.06) * lumE, mur);
          emisEau = refl * FE * 0.85 + vec3(0.014, 0.034, 0.03) * lumE * (1.0 - FE) + uSoleilCG * smoothstep(0.985, 0.995, dot(Rf, uSoleilDirG)) * 1.4 * uJour * (1.0 - mur);
          emisEau += ciel * 0.35 * (1.0 - smoothstep(0.006, 0.018, bordE));
        }
        #define uEmissif emisEau
      `,
    });
  };
  m.customProgramCacheKey = () => "eau-bac";
  return (bac = m);
}
/* La nappe d'un bac de l*w mètres, à plat, son milieu à l'origine. Elle reste à part (vivant) : la fusion des décors ne garde pas aDemi. */
export function nappeBac(l, w) {
  const g = new THREE.PlaneGeometry(l, w);
  g.rotateX(-Math.PI / 2);
  g.setAttribute("aDemi", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => (i % 2 ? w / 2 : l / 2)), 2));
  const e = new THREE.Mesh(g, matiereBac());
  e.userData.vivant = true;
  e.receiveShadow = true;
  return e;
}

/* Une nappe à partir d'une grille de points (x, z) : on garde les triangles où l'un des sommets est sous l'eau (et dans garde, s'il y en a une). */
function nappe(colonnes, lignes, point, niveau, garde = null) {
  const pos = new Float32Array(colonnes * lignes * 3), prof = new Float32Array(colonnes * lignes);
  for (let j = 0; j < lignes; j += 1) for (let i = 0; i < colonnes; i += 1) {
    const k = j * colonnes + i, [x, z] = point(i, j);
    pos[k * 3] = x; pos[k * 3 + 1] = niveau; pos[k * 3 + 2] = z;
    prof[k] = garde && !garde(x, z) ? -9 : niveau - R.hauteurPourMaillage(x, z);
  }
  const idx = [];
  for (let j = 0; j < lignes - 1; j += 1) for (let i = 0; i < colonnes - 1; i += 1) {
    const a = j * colonnes + i, b = a + 1, c = a + colonnes, d = c + 1;
    if (Math.max(prof[a], prof[b], prof[c], prof[d]) > -0.3) idx.push(a, c, b, b, c, d);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aProf", new THREE.BufferAttribute(prof, 1));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(colonnes * lignes * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

export function eau() {
  const groupe = new THREE.Group();
  groupe.name = "eau";
  const m = matiere();
  // Le lac : une grille de 3 m sur sa cuvette.
  {
    const L = R.LAC, pas = 3, ex = L.rx * 1.35, ez = L.rz * 1.7;
    const nx = Math.ceil((2 * ex) / pas) + 1, nz = Math.ceil((2 * ez) / pas) + 1;
    // Seulement dans sa cuvette : une ravine voisine plus basse que lui reste sèche.
    const c = Math.cos(L.rot), s = Math.sin(L.rot);
    const dansCuvette = (x, z) => Math.hypot(((x - L.x) * c + (z - L.z) * s) / L.rx, (-(x - L.x) * s + (z - L.z) * c) / L.rz) < 1.2;
    const g = nappe(nx, nz, (i, j) => [L.x - ex + i * pas, L.z - ez + j * pas], L.niveau, dansCuvette);
    if (g) groupe.add(new THREE.Mesh(g, m));
  }
  // La rivière : un ruban qui suit son cours, assez large pour ses méandres (relief.js la fait onduler de ±30 m).
  {
    const Rv = R.RIVIERE, demi = Rv.eau + Rv.rives + 34, pasL = 7, pasT = 4.5;
    const rangs = [];
    for (let k = 1; k < Rv.p.length; k += 1) {
      const [ax, az] = Rv.p[k - 1], [bx, bz] = Rv.p[k], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / pasL);
      for (let q = k === 1 ? 0 : 1; q <= n; q += 1) rangs.push([ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n]);
    }
    // La direction en chaque rang, lissée, pour que le ruban tourne sans se replier.
    const nT = Math.ceil((2 * demi) / pasT) + 1;
    const dir = rangs.map((_, k) => {
      const a = rangs[Math.max(0, k - 4)], b = rangs[Math.min(rangs.length - 1, k + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    const g = nappe(nT, rangs.length, (i, j) => {
      const t = -demi + i * pasT, [px, pz] = rangs[j], [dx, dz] = dir[j];
      return [px - dz * t, pz + dx * t];
    }, Rv.niveau);
    if (g) groupe.add(new THREE.Mesh(g, m));
  }
  for (const o of groupe.children) { o.frustumCulled = true; o.renderOrder = 1; }
  return groupe;
}

/* Chaque image : l'heure (les rides), le ciel du moment (ses couleurs du haut et de l'horizon), le jour ou la nuit. */
export function majEau(t, cielUniforms, etat) {
  U.uTemps.value = t;
  if (cielUniforms?.c1) U.uHaut.value.copy(cielUniforms.c1.value);
  if (cielUniforms?.c3) U.uBas.value.copy(cielUniforms.c3.value);
  if (etat) U.uJour.value = etat.jour ?? 1;
}
