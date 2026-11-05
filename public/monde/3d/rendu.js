/* Armadillo en 3D — ce qui transforme une image 3D en dessin. La scène est d'abord peinte dans une toile à part (couleur et profondeur),
   puis repassée par étapes :
   1. les lumières locales : chaque lanterne et chaque fenêtre éclaire ce qu'elle touche, sans rien coûter aux matières (éclairage différé) ;
   2. l'ombre des recoins (occlusion), les rayons du soleil, le halo de ce qui brille ;
   3. le dessin final : l'encre tirée de la profondeur (un trait qui tremble, gras autour des formes, fin dedans), les arêtes claires,
      le brouillard de chaleur, l'ombre des nuages, le papier, la couleur. Chaque « style » n'est qu'un jeu de réglages de cette dernière étape. */
import * as THREE from "./vendor/three.module.min.js";

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/* Les styles proposés. Le premier est celui par défaut. */
export const STYLES = {
  kafmonde: { nom: "Illustration Kafmonde", encre: 1, largeur: 1.2, tremble: 1, vivant: 0, creux: 1, ao: 0.9, hachures: 0.3, papier: 0.05, grain: 0.012, bandes: 0, sat: 1.03, contraste: 1.03, vignette: 0.22, mode: 0, couleurEncre: "#2a1910" },
  claire: { nom: "Ligne claire (BD)", encre: 1, largeur: 1.3, tremble: 0, vivant: 0, creux: 0.15, ao: 0.25, hachures: 0, papier: 0, grain: 0, bandes: 6, sat: 1.15, contraste: 1.02, vignette: 0, mode: 0, couleurEncre: "#141216" },
  anime: { nom: "Dessin animé vivant", encre: 1, largeur: 1.35, tremble: 1.8, vivant: 1, creux: 0.7, ao: 0.55, hachures: 0, papier: 0.02, grain: 0, bandes: 9, sat: 1.18, contraste: 1.04, vignette: 0.12, mode: 0, couleurEncre: "#26151a" },
  gravure: { nom: "Gravure de journal", encre: 1, largeur: 1.05, tremble: 1, vivant: 0, creux: 0, ao: 1, hachures: 1, papier: 0.4, grain: 0.02, bandes: 0, sat: 1, contraste: 1.1, vignette: 0.3, mode: 1, couleurEncre: "#2e1f12" },
  decoupe: { nom: "Papier découpé", encre: 0.12, largeur: 1, tremble: 0.6, vivant: 0, creux: 0.4, ao: 0.5, hachures: 0, papier: 0.5, grain: 0.015, bandes: 7, sat: 1.04, contraste: 1, vignette: 0.16, mode: 2, couleurEncre: "#4a3020" },
  aquarelle: { nom: "Aquarelle", encre: 0.42, largeur: 0.9, tremble: 1.9, vivant: 0, creux: 0, ao: 0.6, hachures: 0, papier: 0.7, grain: 0.012, bandes: 0, sat: 0.94, contraste: 0.96, vignette: 0.1, mode: 3, couleurEncre: "#5c3a2c" },
  pixel: { nom: "Pixel art 16 bits", encre: 0.9, largeur: 1, tremble: 0, vivant: 0, creux: 0.6, ao: 0.5, hachures: 0, papier: 0, grain: 0, bandes: 0, sat: 1.12, contraste: 1.06, vignette: 0, mode: 4, couleurEncre: "#1c1014" },
};

/* La qualité : ce qu'une machine modeste peut retirer sans changer le dessin. */
export const QUALITES = {
  ultra: { nom: "Ultra", echelle: 1, ao: 16, rayons: 28, ombre: 8192, ssombres: 8 },
  haute: { nom: "Haute", echelle: 1, ao: 10, rayons: 20, ombre: 4096, ssombres: 6 },
  moyenne: { nom: "Moyenne", echelle: 0.8, ao: 6, rayons: 12, ombre: 4096, ssombres: 3 },
  basse: { nom: "Basse", echelle: 0.62, ao: 0, rayons: 0, ombre: 2048, ssombres: 0 },
};

const FONCTIONS = /* glsl */`
  uniform sampler2D tProf;
  uniform mat4 uInvPV;
  uniform float uNear, uFar;
  float izDe(float d) { return (uFar + uNear - (2.0 * d - 1.0) * (uFar - uNear)) / (2.0 * uNear * uFar); }
  vec3 mondeDe(vec2 uv, float d) { vec4 p = uInvPV * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`;

// L'éclairage différé : une sphère par lumière, qui n'allume que les pixels qu'elle touche. Une fenêtre projette en plus sa forme et ses croisillons.
const LUMIERE_VS = /* glsl */`
  attribute vec4 aPos;   // où, et son rayon
  attribute vec4 aCoul;  // sa couleur, et sa phase (le tremblement de la flamme)
  attribute vec4 aFen;   // la normale de la fenêtre, et sa demi-largeur (0 : une lampe)
  attribute vec4 aFen2;  // sa demi-hauteur, les croisillons (x, y), et le recul de la source
  varying vec4 vPos; varying vec4 vCoul; varying vec4 vFen; varying vec4 vFen2;
  void main() {
    vPos = aPos; vCoul = aCoul; vFen = aFen; vFen2 = aFen2;
    gl_Position = projectionMatrix * viewMatrix * vec4(position * aPos.w * 1.2 + aPos.xyz, 1.0);
  }
`;
const LUMIERE_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tAlbedo;
  uniform vec2 uRes;
  uniform vec3 uCam;
  uniform float uGain, uTemps, uPas;
  varying vec4 vPos; varying vec4 vCoul; varying vec4 vFen; varying vec4 vFen2;
  uniform mat4 uPV;
  float occulte(vec3 P, vec3 Lp, float bruit, float z0) {
    // Une ombre tirée de l'écran : on marche vers la lumière en regardant si quelque chose passe devant.
    if (uPas < 1.0) return 1.0;
    float ombre = 1.0;
    for (float i = 0.0; i < uPas; i += 1.0) {
      float t = (i + 0.3 + bruit * 0.7) / uPas;
      vec3 Q = mix(P, Lp, t * 0.92);
      vec4 c = uPV * vec4(Q, 1.0);
      vec3 ndc = c.xyz / c.w;
      vec2 uv = ndc.xy * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
      float zr = c.w;
      float iz = izDe(texture2D(tProf, uv).r);
      float zs = 1.0 / iz;
      if (zs < zr - 0.04 && zr - zs < 1.6) { ombre = min(ombre, 0.12 + 0.88 * t * t); break; }
    }
    return ombre;
  }
  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    float d = texture2D(tProf, uv).r;
    if (d >= 0.99999) discard;
    vec3 P = mondeDe(uv, d);
    vec3 N = normalize(cross(dFdx(P), dFdy(P)));
    if (dot(N, uCam - P) < 0.0) N = -N;
    vec3 Lp = vPos.xyz;
    float R = vPos.w;
    float flamme = 1.0;
    if (vCoul.a > 0.0) flamme = 0.86 + 0.09 * sin(uTemps * 9.0 + vCoul.a * 7.0) + 0.05 * sin(uTemps * 23.0 + vCoul.a * 3.0);
    float masque = 1.0;
    if (vFen.w > 0.0) {
      // La fenêtre : on regarde par où passe le rayon, de la source au point éclairé.
      vec3 n = vFen.xyz;
      vec3 W = vPos.xyz;
      float dehors = dot(P - W, n);
      if (dehors < 0.01) discard;
      float recul = vFen2.w;
      Lp = W - n * recul + (vCoul.a < 0.0 ? vec3(0.25 * recul, recul * 1.15, 0.0) : vec3(0.0, -vFen2.x * 0.42, 0.0));
      vec3 rel = P - Lp;
      float k = recul / dot(rel, n);
      vec3 q = Lp + rel * k - W;
      vec3 u = normalize(cross(vec3(0.0, 1.0, 0.0), n));
      vec2 f = vec2(dot(q, u) / vFen.w, q.y / vFen2.x);
      vec2 b = smoothstep(vec2(1.06), vec2(0.94), abs(f));
      masque = b.x * b.y;
      if (masque <= 0.001) discard;
      // Les croisillons.
      vec2 cr = abs(fract((f * 0.5 + 0.5) * (vFen2.yz + 1.0)) - 0.5) / (vFen2.yz + 1.0);
      if (vFen2.y > 0.5) masque *= smoothstep(0.012, 0.032, cr.x);
      if (vFen2.z > 0.5) masque *= smoothstep(0.012, 0.032, cr.y);
    }
    vec3 Lv = Lp - P;
    float dist = length(Lv);
    if (dist > R * 1.1) discard;
    vec3 L = Lv / dist;
    float k1 = clamp(1.0 - (dist * dist) / (R * R), 0.0, 1.0);
    float att = k1 * k1 / (1.7 + dist * dist * 0.1);
    float nl = smoothstep(-0.12, 0.55, dot(N, L));
    if (att * nl * masque < 0.004) discard;
    float bruit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float z0 = 1.0 / izDe(d);
    // Les petites lampes ne marchent pas vers leur ombre : à leur échelle, elle ne se verrait pas.
    float ombre = (vFen.w > 0.0 || R < 6.0) ? 1.0 : occulte(P, Lp, bruit, z0);
    // Ce qui brille déjà (une vitre allumée, le ciel) ne doit pas brûler sous la lampe.
    // Ce qui brille déjà par soi-même (une vitre allumée, le verre d'une lanterne) ne reçoit pas en plus la lumière des voisins : sinon, il brûle en blanc.
    vec3 scenePx = texture2D(tAlbedo, uv).rgb;
    float parSoi = smoothstep(1.2, 2.6, max(scenePx.r, max(scenePx.g, scenePx.b)) * uGain);
    vec3 albedo = min(scenePx * uGain, vec3(0.92)) * (1.0 - parSoi);
    gl_FragColor = vec4(albedo * vCoul.rgb * att * nl * flamme * masque * ombre, 1.0);
  }
`;

// L'ombre des recoins : on regarde autour de chaque point ce qui le surplombe.
const AO_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tBruit;
  uniform vec2 uRes;
  uniform mat4 uProj; uniform mat4 uInvProj;
  uniform float uRayon;
  varying vec2 vUv;
  uniform vec2 uResP;
  vec3 vuDe(vec2 uv0) { vec2 uv = (floor(uv0 * uResP) + 0.5) / uResP; float d = texture2D(tProf, uv).r; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  void main() {
    float d0 = texture2D(tProf, vUv).r;
    if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
    vec3 P = vuDe(vUv);
    vec2 e = 1.0 / uRes;
    vec3 dx1 = vuDe(vUv + vec2(e.x, 0.0)) - P, dx2 = P - vuDe(vUv - vec2(e.x, 0.0));
    vec3 dy1 = vuDe(vUv + vec2(0.0, e.y)) - P, dy2 = P - vuDe(vUv - vec2(0.0, e.y));
    vec3 N = normalize(cross(dot(dx1, dx1) < dot(dx2, dx2) ? dx1 : dx2, dot(dy1, dy1) < dot(dy2, dy2) ? dy1 : dy2));
    float rpx = clamp(uRayon * uProj[1][1] * uRes.y * 0.5 / -P.z, 3.0, uRes.y * 0.12);
    float bruit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    float somme = 0.0;
    for (float i = 0.0; i < NB_AO; i += 1.0) {
      float t = (i + 0.5) / NB_AO;
      float a = i * 2.39996 + bruit;
      vec2 s = vUv + vec2(cos(a), sin(a)) * sqrt(t) * rpx * e;
      vec3 v = vuDe(s) - P;
      float d2 = dot(v, v);
      somme += max(0.0, dot(v, N) + P.z * 0.0012) / (d2 + 0.04) * smoothstep(uRayon * uRayon * 6.0, 0.0, d2);
    }
    gl_FragColor = vec4(vec3(clamp(1.0 - somme * uRayon * 2.2 / NB_AO, 0.0, 1.0)), 1.0);
  }
`;
const AO_FLOU_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tAO;
  uniform vec2 uRes;
  varying vec2 vUv;
  void main() {
    float z0 = 1.0 / izDe(texture2D(tProf, vUv).r);
    float somme = 0.0, poids = 0.0;
    for (float x = -2.0; x <= 2.0; x += 1.0) for (float y = -2.0; y <= 2.0; y += 1.0) {
      vec2 uv = vUv + vec2(x, y) / uRes;
      float z = 1.0 / izDe(texture2D(tProf, uv).r);
      float w = 1.0 / (0.001 + abs(z - z0) / z0 * 80.0);
      somme += texture2D(tAO, uv).r * w;
      poids += w;
    }
    gl_FragColor = vec4(vec3(somme / poids), 1.0);
  }
`;

// Le halo : on ne garde que ce qui brille, on floute en descendant et en remontant.
const SEUIL_FS = /* glsl */`
  uniform sampler2D tCouleur; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tCouleur, vUv).rgb;
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(1.0, 1.9, l);
    gl_FragColor = vec4(min(c, vec3(12.0)) * k, 1.0);
  }
`;
const DESCEND_FS = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
    c += texture2D(tSrc, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uPx * vec2(1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uPx * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }
`;
const REMONTE_FS = /* glsl */`
  uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uPx; uniform float uFort; varying vec2 vUv;
  void main() {
    vec3 c = vec3(0.0);
    for (float x = -1.0; x <= 1.0; x += 1.0) for (float y = -1.0; y <= 1.0; y += 1.0) c += texture2D(tSrc, vUv + uPx * vec2(x, y)).rgb * (2.0 - abs(x)) * (2.0 - abs(y));
    gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0 * uFort, 1.0);
  }
`;

// Les rayons : du soleil vers chaque point, on compte ce qui laisse passer le ciel.
const RAYONS_FS = /* glsl */`
  uniform sampler2D tProf;
  uniform vec2 uSoleil;
  uniform float uAspect;
  varying vec2 vUv;
  void main() {
    vec2 vers = uSoleil - vUv;
    vec2 pas = vers / NB_RAYONS;
    float bruit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec2 uv = vUv + pas * bruit;
    float somme = 0.0;
    float poids = 1.0;
    for (float i = 0.0; i < NB_RAYONS; i += 1.0) {
      vec2 r = (uv - uSoleil) * vec2(uAspect, 1.0);
      float ciel = step(0.99999, texture2D(tProf, uv).r);
      somme += ciel * poids * smoothstep(0.75, 0.0, length(r));
      poids *= 0.975;
      uv += pas;
    }
    gl_FragColor = vec4(vec3(somme / NB_RAYONS), 1.0);
  }
`;

const FINAL_FS = /* glsl */`
  ${FONCTIONS}
  uniform sampler2D tCouleur, tAO, tBloom, tRayons, tBruit;
  uniform vec2 uRes;
  uniform vec3 uCam, uSoleilDir, uSoleilC, uBrume, uBrumeC, uEncreC;
  uniform float uTemps, uJour, uNuages, uDehors, uLoin;
  uniform float uEncre, uLargeur, uTremble, uVivant, uCreux, uAoF, uHach, uPapier, uGrain, uBandes, uSat, uContraste, uVignette, uBloom, uRayonsF, uAoOk;
  uniform float uMode, uNuit;
  varying vec2 vUv;

  float izA(vec2 uv) { return izDe(texture2D(tProf, uv).r); }
  float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }

  // L'arête entre deux voisins opposés : sur un plan, 1/z varie en ligne droite à l'écran, donc la différence seconde est nulle.
  // On la compare à la pente pour ignorer un sol vu de très loin et de très bas.
  void arete(float c, float a, float b, inout float bosse, inout float creux) {
    float l = (2.0 * c - a - b) / c;
    float pente = abs(a - b) / c;
    float force = abs(l) / (pente + 0.0009) ;
    float seuil = smoothstep(0.00012, 0.00034, abs(l));
    force = smoothstep(0.22, 0.62, force) * seuil;
    if (l > 0.0) bosse = max(bosse, force); else creux = max(creux, force * (1.0 - smoothstep(0.012, 0.05, -l)));
  }
  vec2 aretes(vec2 uv, vec2 r, float c) {
    float bosse = 0.0, creux = 0.0;
    arete(c, izA(uv + vec2(r.x, 0.0)), izA(uv - vec2(r.x, 0.0)), bosse, creux);
    arete(c, izA(uv + vec2(0.0, r.y)), izA(uv - vec2(0.0, r.y)), bosse, creux);
    arete(c, izA(uv + r), izA(uv - r), bosse, creux);
    arete(c, izA(uv + vec2(r.x, -r.y)), izA(uv + vec2(-r.x, r.y)), bosse, creux);
    return vec2(bosse, creux);
  }
  // Un jeu de hachures : des traits à la main, qui s'interrompent.
  float hachure(vec2 p, float angle, float pas, float noir) {
    float co = cos(angle), si = sin(angle);
    vec2 q = vec2(co * p.x + si * p.y, -si * p.x + co * p.y);
    float n = texture2D(tBruit, q * vec2(0.0016, 0.012)).r;
    float m = texture2D(tBruit, q * vec2(0.0005, 0.04) + 0.3).g;
    float v = abs(fract(q.y / pas + n * 0.9) - 0.5) * 2.0;
    return smoothstep(noir, noir * 0.55, v) * smoothstep(0.18, 0.42, m + noir);
  }
  float bayer(vec2 p) {
    vec2 q = mod(floor(p), 4.0);
    float a = mod(q.x + q.y * 2.0, 4.0);
    int i = int(q.x) + int(q.y) * 4;
    float t[16];
    t[0]=0.;t[1]=8.;t[2]=2.;t[3]=10.;t[4]=12.;t[5]=4.;t[6]=14.;t[7]=6.;t[8]=3.;t[9]=11.;t[10]=1.;t[11]=9.;t[12]=15.;t[13]=7.;t[14]=13.;t[15]=5.;
    return t[i] / 16.0 + a * 0.0;
  }
  vec3 kuwahara(vec2 uv, vec2 px) {
    // Le pinceau : pour chaque quart autour du point, la moyenne et l'écart ; on garde le plus calme.
    vec3 meilleure = vec3(0.0);
    float mini = 1e9;
    for (int q = 0; q < 4; q++) {
      vec2 sens = vec2(q == 0 || q == 3 ? 1.0 : -1.0, q < 2 ? 1.0 : -1.0);
      vec3 m = vec3(0.0), s = vec3(0.0);
      for (float x = 0.0; x <= 3.0; x += 1.0) for (float y = 0.0; y <= 3.0; y += 1.0) {
        vec3 c = texture2D(tCouleur, uv + sens * vec2(x, y) * px).rgb;
        m += c; s += c * c;
      }
      m /= 16.0; s = s / 16.0 - m * m;
      float e = s.r + s.g + s.b;
      if (e < mini) { mini = e; meilleure = m; }
    }
    return meilleure;
  }

  void main() {
    vec2 uv = vUv;
    vec2 ecran = uRes;
    float taillePixel = 1.0;
    if (uMode > 3.5) {
      taillePixel = floor(max(2.0, uRes.y / 270.0));
      uv = (floor(uv * uRes / taillePixel) + 0.5) * taillePixel / uRes;
      ecran = uRes / taillePixel;
    }
    float echelle = uRes.y / 1080.0;
    float instant = uVivant > 0.5 ? floor(uTemps * 7.0) * 0.137 : 0.0;
    float aspect = uRes.x / uRes.y;
    float d = texture2D(tProf, uv).r;
    float ciel = step(0.99999, d);
    vec3 P = mondeDe(uv, d);
    float z = 1.0 / izDe(d);
    float distance = length(P - uCam);
    vec3 vue = (P - uCam) / max(distance, 0.001);

    vec3 c = uMode > 2.5 && uMode < 3.5 ? kuwahara(uv, 1.0 / uRes * max(1.0, echelle * 1.4)) : texture2D(tCouleur, uv).rgb;
    float masqueEncre = texture2D(tCouleur, uv).a;

    // L'ombre des recoins, tirée vers le brun plutôt que le noir.
    if (uAoOk > 0.5 && ciel < 0.5) {
      float ao = texture2D(tAO, uv).r;
      ao = mix(1.0, ao, uAoF);
      c *= mix(vec3(0.34, 0.22, 0.2), vec3(1.0), ao);
    }

    // L'ombre des nuages qui passent, sur tout ce qui est dehors.
    if (uDehors > 0.5 && ciel < 0.5 && uNuages > 0.001) {
      vec2 q = P.xz * 0.0024 + vec2(uTemps * 0.0065, uTemps * 0.0021);
      float n = texture2D(tBruit, q).r * 0.6 + texture2D(tBruit, q * 2.3 + 0.4).g * 0.3 + texture2D(tBruit, q * 5.1 + 0.7).b * 0.1;
      float o = smoothstep(0.5, 0.62, n) * uNuages * uJour;
      c *= mix(vec3(1.0), vec3(0.66, 0.68, 0.76), o);
    }

    // L'encre. Le trait tremble (le bruit décale ce qu'on regarde), s'affine au loin, varie le long de lui-même.
    vec2 pxU = 1.0 / uRes;
    vec2 bruitTrait = texture2D(tBruit, uv * vec2(aspect, 1.0) * 1.1 + instant, 3.0).rg - 0.5;
    vec2 bruitFin = texture2D(tBruit, uv * vec2(aspect, 1.0) * 3.1 + instant * 1.7, 2.0).ba - 0.5;
    vec2 uvT = uv + (bruitTrait * 2.2 + bruitFin * 0.9) * uTremble * echelle * pxU * 2.6;
    // On lit la profondeur sur des pixels exacts, à des écarts entiers : sinon un plan vu de biais, arrondi d'un côté et pas de l'autre, se couvre de faux traits.
    uvT = (floor(uvT * uRes) + 0.5) * pxU;
    float zT = 1.0 / izA(uvT);
    float loin = smoothstep(14.0, 120.0, zT);
    float rayon = uLargeur * echelle * mix(1.0, 0.72, loin) * (0.9 + bruitFin.x * 0.9) * taillePixel;
    float cT = izA(uvT);
    float r1 = max(1.0, floor(rayon));
    float rf = clamp(rayon - r1, 0.0, 1.0);
    vec2 ar1 = aretes(uvT, r1 * pxU, cT);
    vec2 ar = mix(ar1, aretes(uvT, (r1 + 1.0) * pxU, cT), rf);
    // Les formes se détachent plus gras : la même chose un cran plus loin, sur le contour seulement.
    vec2 ar2 = aretes(uvT, (r1 + 1.0 + floor(rayon * 0.6)) * pxU, cT);
    float trait = max(max(ar.x, ar.y * 0.82), ar2.x * 0.92);
    trait *= 1.0 - smoothstep(0.0, 1.0, loin) * 0.3;
    trait *= smoothstep(0.62, 0.9, masqueEncre);
    float encre = clamp(trait * uEncre, 0.0, 1.0);

    if (ciel < 0.5) {
      // Les arêtes qui ressortent attrapent la lumière, comme le petit filet clair du dessin.
      if (uCreux > 0.001) {
        float bosseFine = ar2.x * (1.0 - ar.x) * (1.0 - encre);
        c += c * bosseFine * 0.32 * uCreux * (1.0 - loin);
        c *= 1.0 - ar2.y * 0.2 * uCreux * (1.0 - ar.y);
      }
      // Dans l'ombre profonde, de petites hachures.
      if (uHach > 0.001 && uMode < 0.5) {
        float l = lum(c);
        float noir = smoothstep(0.17, 0.035, l) * (1.0 - loin) * uHach * (1.0 - uNuit);
        if (noir > 0.01) {
          float h = hachure(uv * uRes / echelle, 0.85, 6.0, 0.34);
          c *= 1.0 - h * noir * 0.5;
        }
      }
    }

    // Le trait se teinte un peu de la lumière ambiante : jamais noir pur, plus bleu la nuit.
    vec3 couleurEncre = uEncreC * mix(vec3(1.0), vec3(0.62, 0.72, 1.2), uNuit);

    if (uMode > 0.5 && uMode < 1.5) {
      // La gravure : le papier, des traits, rien d'autre.
      float l = pow(clamp(lum(c) * 1.1, 0.0, 1.0), 0.72);
      vec2 p = uv * uRes / echelle;
      float noir = 0.0;
      noir = max(noir, hachure(p, 0.78, 6.0, 0.72 - l * 0.7) * smoothstep(0.86, 0.6, l));
      noir = max(noir, hachure(p, -0.78, 6.0, 0.62 - l * 0.7) * smoothstep(0.55, 0.38, l));
      noir = max(noir, hachure(p, 0.1, 4.5, 0.6 - l * 0.8) * smoothstep(0.34, 0.2, l));
      noir = max(noir, smoothstep(0.1, 0.03, l));
      vec3 papier = vec3(0.92, 0.83, 0.65);
      if (ciel > 0.5) {
        float ln = hachure(p, 0.0, 5.0 + 3.0 * uv.y, 0.22) * smoothstep(0.55, 1.0, uv.y) * 0.7;
        noir = ln;
      }
      c = mix(papier, couleurEncre, clamp(max(noir, encre), 0.0, 1.0));
      c = pow(c, vec3(2.2));
    } else if (uMode > 1.5 && uMode < 2.5) {
      // Le papier découpé : chaque plan pose son ombre sur le suivant, et son bord attrape la lumière.
      float cz = cT;
      float ombre = 0.0;
      vec2 sens = vec2(-0.72, 0.72) * echelle * pxU;
      for (float i = 1.0; i <= 5.0; i += 1.0) {
        float o = izA(uv + sens * i * 4.0);
        ombre = max(ombre, smoothstep(0.012, 0.05, (o - cz) / cz) * (1.0 - (i - 1.0) / 5.0));
      }
      c *= 1.0 - ombre * 0.5;
      float bord = smoothstep(0.012, 0.05, (cz - izA(uv - sens * 2.0)) / cz);
      c += vec3(0.5, 0.46, 0.38) * bord * 0.5 * (1.0 - ciel);
      c = mix(c, couleurEncre, encre);
    } else {
      c = mix(c, couleurEncre, encre);
    }

    // La brume de chaleur : les plans s'éloignent dans la couleur de l'air, dorée vers le soleil.
    if (uDehors > 0.5 && ciel < 0.5) {
      float h = clamp(P.y / 260.0, 0.0, 1.0);
      float dens = 1.0 - exp(-max(distance - 45.0, 0.0) * uLoin * (1.0 - h * 0.6));
      float vs = clamp(dot(vue, uSoleilDir), 0.0, 1.0);
      vec3 air = mix(uBrume, uBrumeC, pow(vs, 5.0));
      c = mix(c, air, dens);
    }

    // Ce qui brille déborde ; les rayons passent entre les maisons.
    c += texture2D(tBloom, uv).rgb * uBloom;
    if (uRayonsF > 0.001) c += texture2D(tRayons, uv).r * uSoleilC * uRayonsF;

    // Un épaule douce : rien ne change en dessous de 0,8, ce qui dépasse se tasse sans cramer.
    vec3 sur = max(c - 0.8, 0.0);
    c = min(c, vec3(0.8)) + sur / (1.0 + sur * 1.6);

    // Les bandes de couleur, à l'aplat.
    if (uBandes > 0.5) {
      vec3 s = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
      float m = max(s.r, max(s.g, s.b)) + 0.0001;
      float q = floor(m * uBandes + 0.5) / uBandes;
      float k = max(q, 0.08) / m;
      s = mix(s, s * k, 0.8);
      c = pow(s, vec3(2.2));
    }

    // La couleur. Un soleil ambré sur tout le dessin : les ombres vers le brun chaud, les clairs vers le miel.
    if (uMode < 0.5) {
      float l0 = lum(c);
      vec3 chaud = mix(vec3(1.05, 0.93, 0.8), vec3(1.05, 1.0, 0.9), smoothstep(0.1, 0.8, l0));
      c *= mix(vec3(1.0), chaud, uJour * 0.85);
    }
    float g = lum(c);
    c = mix(vec3(g), c, uSat);
    c = pow(max(c, vec3(0.0)), vec3(uContraste));

    if (uMode > 2.5 && uMode < 3.5) {
      // L'aquarelle : le pigment s'amasse au bord des taches, le grain du papier apparaît dans les aplats.
      float g1 = lum(texture2D(tCouleur, uv + vec2(pxU.x * 3.0, 0.0)).rgb), g2 = lum(texture2D(tCouleur, uv - vec2(pxU.x * 3.0, 0.0)).rgb);
      float g3 = lum(texture2D(tCouleur, uv + vec2(0.0, pxU.y * 3.0)).rgb), g4 = lum(texture2D(tCouleur, uv - vec2(0.0, pxU.y * 3.0)).rgb);
      float bordT = clamp(length(vec2(g1 - g2, g3 - g4)) * 2.5, 0.0, 1.0);
      c *= 1.0 - bordT * 0.3;
      float granite = texture2D(tBruit, uv * vec2(aspect, 1.0) * 22.0).r * 0.6 + texture2D(tBruit, uv * vec2(aspect, 1.0) * 61.0).g * 0.4;
      c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.42, 0.72, granite) * 0.14 * uPapier + 0.03);
    }

    vec3 fin = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));

    if (uMode > 3.5) {
      // Le pixel art : une palette courte, tramée.
      float t = bayer(uv * ecran) - 0.5;
      fin = floor(fin * 20.0 + t * 0.9 + 0.5) / 20.0;
    }

    // Le papier : de la fibre, un peu de grain.
    if (uPapier > 0.001 && uMode < 3.5) {
      vec2 p = uv * vec2(aspect, 1.0);
      float fibre = texture2D(tBruit, p * vec2(7.0, 21.0)).r * 0.5 + texture2D(tBruit, p * vec2(37.0, 11.0)).g * 0.5;
      fin *= 1.0 + (fibre - 0.5) * 0.2 * uPapier;
    }
    if (uGrain > 0.0001) fin += (texture2D(tBruit, uv * uRes / 256.0 + fract(uTemps * 3.17) * vec2(0.7, 0.3)).r - 0.5) * uGrain;
    if (uVignette > 0.001) {
      vec2 v = (vUv - 0.5) * vec2(1.0, 1.1);
      float o = smoothstep(0.42, 0.86, length(v));
      fin *= mix(vec3(1.0), vec3(0.72, 0.56, 0.45), o * uVignette * 2.0);
    }
    gl_FragColor = vec4(fin, 1.0);
  }
`;

function bruitTexture() {
  // Du bruit doux qui se répète, quatre canaux différents. Sert au trait, aux nuages, au papier, au grain.
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let g = 90127;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const couche = (cellules) => {
    const v = new Float32Array(cellules * cellules);
    for (let i = 0; i < v.length; i += 1) v[i] = r();
    return (x, y) => {
      const fx = (x / n) * cellules, fy = (y / n) * cellules;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = v[(ix % cellules) + (iy % cellules) * cellules], b = v[((ix + 1) % cellules) + (iy % cellules) * cellules];
      const c = v[(ix % cellules) + ((iy + 1) % cellules) * cellules], d = v[((ix + 1) % cellules) + ((iy + 1) % cellules) * cellules];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  };
  for (let canal = 0; canal < 4; canal += 1) {
    const c1 = couche(8), c2 = couche(16), c3 = couche(32), c4 = couche(64), c5 = couche(128);
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      const v = c1(x, y) * 0.42 + c2(x, y) * 0.26 + c3(x, y) * 0.16 + c4(x, y) * 0.1 + c5(x, y) * 0.06;
      // On étire le contraste : ce bruit s'entasse autour de 0,5.
      data[(x + y * n) * 4 + canal] = Math.max(0, Math.min(255, ((v - 0.5) * 2.1 + 0.5) * 255));
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const BRUIT = bruitTexture();

export function creerRendu(renderer, qualiteId = "haute", styleId = "kafmonde") {
  let q = QUALITES[qualiteId] || QUALITES.haute;
  let style = STYLES[styleId] || STYLES.kafmonde;
  const camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const sceneQuad = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  sceneQuad.add(quad);
  const passe = (materiau, cible) => {
    quad.material = materiau;
    renderer.setRenderTarget(cible);
    renderer.render(sceneQuad, camQuad);
  };
  const plein = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
  const flottant = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...extra });

  let W = 2, H = 2;
  const profondeur = new THREE.DepthTexture(2, 2, THREE.FloatType);
  profondeur.minFilter = profondeur.magFilter = THREE.NearestFilter;
  const rtScene = flottant(2, 2, { depthBuffer: true, depthTexture: profondeur });
  const rtLum = flottant(2, 2);
  const rtAO = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const rtAO2 = rtAO.clone();
  const rtRayons = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const niveaux = 5;
  const rtBas = Array.from({ length: niveaux }, () => flottant(2, 2));
  const rtHaut = Array.from({ length: niveaux }, () => flottant(2, 2));
  const NOIR = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  NOIR.needsUpdate = true;
  const BLANC = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  BLANC.needsUpdate = true;

  const commun = { tProf: { value: profondeur }, uInvPV: { value: new THREE.Matrix4() }, uNear: { value: 0.5 }, uFar: { value: 8000 } };
  const copie = plein("uniform sampler2D tCouleur; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tCouleur, vUv); }", { tCouleur: { value: rtScene.texture } });
  const faireAO = (nb) => plein(AO_FS, { ...commun, tBruit: { value: BRUIT }, uRes: { value: new THREE.Vector2() }, uResP: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uRayon: { value: 1.25 } }, { NB_AO: nb.toFixed(1) });
  let mAO = q.ao ? faireAO(q.ao) : null;
  const mAOFlou = plein(AO_FLOU_FS, { ...commun, tAO: { value: rtAO.texture }, uRes: { value: new THREE.Vector2() } });
  const mSeuil = plein(SEUIL_FS, { tCouleur: { value: rtLum.texture } });
  const mDescend = plein(DESCEND_FS, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
  const mRemonte = plein(REMONTE_FS, { tSrc: { value: null }, tBase: { value: null }, uPx: { value: new THREE.Vector2() }, uFort: { value: 1 } });
  const faireRayons = (nb) => plein(RAYONS_FS, { tProf: { value: profondeur }, uSoleil: { value: new THREE.Vector2() }, uAspect: { value: 1 } }, { NB_RAYONS: nb.toFixed(1) });
  let mRayons = q.rayons ? faireRayons(q.rayons) : null;
  const uF = {
    ...commun, tCouleur: { value: rtLum.texture }, tAO: { value: rtAO2.texture }, tBloom: { value: NOIR }, tRayons: { value: NOIR }, tBruit: { value: BRUIT }, uRes: { value: new THREE.Vector2() },
    uCam: { value: new THREE.Vector3() }, uSoleilDir: { value: new THREE.Vector3(0, 1, 0) }, uSoleilC: { value: new THREE.Color("#ffe2b0") }, uBrume: { value: new THREE.Color("#e9d8b8") }, uBrumeC: { value: new THREE.Color("#ffd6a0") }, uEncreC: { value: new THREE.Color() },
    uTemps: { value: 0 }, uJour: { value: 1 }, uNuages: { value: 0.6 }, uDehors: { value: 1 }, uLoin: { value: 0.0006 }, uNuit: { value: 0 },
    uEncre: { value: 1 }, uLargeur: { value: 1 }, uTremble: { value: 1 }, uVivant: { value: 0 }, uCreux: { value: 1 }, uAoF: { value: 1 }, uAoOk: { value: 1 }, uHach: { value: 0 }, uPapier: { value: 0 }, uGrain: { value: 0 }, uBandes: { value: 0 }, uSat: { value: 1 }, uContraste: { value: 1 }, uVignette: { value: 0 }, uBloom: { value: 0.6 }, uRayonsF: { value: 0 }, uMode: { value: 0 },
  };
  const mFinal = plein(FINAL_FS, uF);

  // Les lumières locales.
  const MAX = 256;
  const geoL = new THREE.InstancedBufferGeometry();
  const ico = new THREE.IcosahedronGeometry(1, 1);
  geoL.index = ico.index;
  geoL.setAttribute("position", ico.attributes.position);
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const aCoul = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const aFen = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  const aFen2 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  for (const [n, a] of [["aPos", aPos], ["aCoul", aCoul], ["aFen", aFen], ["aFen2", aFen2]]) { a.setUsage(THREE.DynamicDrawUsage); geoL.setAttribute(n, a); }
  const uL = { ...commun, tAlbedo: { value: rtScene.texture }, uRes: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uGain: { value: 3 }, uTemps: { value: 0 }, uPas: { value: q.ssombres }, uPV: { value: new THREE.Matrix4() } };
  const mL = new THREE.ShaderMaterial({ vertexShader: LUMIERE_VS, fragmentShader: LUMIERE_FS, uniforms: uL, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.BackSide, toneMapped: false });
  const volumes = new THREE.Mesh(geoL, mL);
  volumes.frustumCulled = false;
  const sceneL = new THREE.Scene();
  sceneL.add(volumes);

  const pv = new THREE.Matrix4(), soleilEcran = new THREE.Vector3();
  const obj = {
    get style() { return style; },
    get qualite() { return q; },
    regler(id) { if (STYLES[id]) style = STYLES[id]; },
    reglerQualite(id) {
      if (!QUALITES[id]) return;
      q = QUALITES[id];
      mAO = q.ao ? faireAO(q.ao) : null;
      mRayons = q.rayons ? faireRayons(q.rayons) : null;
      uL.uPas.value = q.ssombres;
      obj.echelleAvant = obj.echelleAvant || 1;
      this.redim(W / (obj.echelleAvant || 1), H / (obj.echelleAvant || 1));
    },
    redim(w, h) {
      obj.echelleAvant = q.echelle;
      W = Math.max(2, Math.round(w * q.echelle));
      H = Math.max(2, Math.round(h * q.echelle));
      rtScene.setSize(W, H);
      rtLum.setSize(W, H);
      const dw = Math.max(2, W >> 1), dh = Math.max(2, H >> 1);
      rtAO.setSize(dw, dh);
      rtAO2.setSize(dw, dh);
      rtRayons.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2));
      for (let i = 0; i < niveaux; i += 1) {
        const k = 2 ** (i + 1);
        rtBas[i].setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)));
        rtHaut[i].setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)));
      }
      uF.uRes.value.set(W, H);
      uL.uRes.value.set(W, H);
      mAOFlou.uniforms.uRes.value.set(dw, dh);
      if (mAO) { mAO.uniforms.uRes.value.set(dw, dh); mAO.uniforms.uResP.value.set(W, H); }
    },
    /* lampes : [{ x, y, z, r, c: Color ou [r, g, b], i, phase }] ; une fenêtre ajoute n: [x, y, z], hl, hh, nx, ny, recul. */
    lumieres(lampes) {
      const n = Math.min(MAX, lampes.length);
      for (let k = 0; k < n; k += 1) {
        const l = lampes[k];
        aPos.setXYZW(k, l.x, l.y, l.z, l.r);
        const [r, g, b] = Array.isArray(l.c) ? l.c : [l.c.r, l.c.g, l.c.b];
        const i = l.i ?? 1;
        aCoul.setXYZW(k, r * i, g * i, b * i, l.phase ?? 0);
        if (l.n) {
          aFen.setXYZW(k, l.n[0], l.n[1], l.n[2], l.hl);
          aFen2.setXYZW(k, l.hh, l.nx ?? 1, l.ny ?? 2, l.recul ?? 1.5);
        } else {
          aFen.setXYZW(k, 0, 0, 0, 0);
          aFen2.setXYZW(k, 0, 0, 0, 0);
        }
      }
      aPos.needsUpdate = aCoul.needsUpdate = aFen.needsUpdate = aFen2.needsUpdate = true;
      geoL.instanceCount = n;
    },
    /* e : { temps, jour, nuit, nuages, dehors, soleilDir, soleilC, brume, brumeC, loin, gain, lampes (0..1), rayons (0..1) } */
    rendre(scene, camera, e) {
      const info = renderer.info;
      info.autoReset = false;
      info.reset();
      renderer.autoClear = true;
      renderer.setRenderTarget(rtScene);
      renderer.clear();
      renderer.render(scene, camera);

      pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      commun.uInvPV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      commun.uNear.value = camera.near;
      commun.uFar.value = camera.far;

      passe(copie, rtLum);
      if (geoL.instanceCount > 0 && e.lampes > 0.01) {
        uL.uCam.value.copy(camera.position);
        uL.uGain.value = e.gain ?? 3;
        uL.uTemps.value = e.temps;
        uL.uPV.value.copy(pv);
        renderer.autoClear = false;
        renderer.setRenderTarget(rtLum);
        renderer.render(sceneL, camera);
        renderer.autoClear = true;
      }

      // Les recoins.
      if (mAO && style.ao > 0.01) {
        mAO.uniforms.uProj.value.copy(camera.projectionMatrix);
        mAO.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
        passe(mAO, rtAO);
        passe(mAOFlou, rtAO2);
        uF.uAoOk.value = 1;
      } else uF.uAoOk.value = 0;

      // Les rayons du soleil : seulement quand il est devant nous et assez bas pour traverser la ville.
      uF.uRayonsF.value = 0;
      uF.tRayons.value = NOIR;
      if (mRayons && e.dehors && e.rayons > 0.01) {
        soleilEcran.copy(camera.position).addScaledVector(e.soleilDir, 3000).project(camera);
        const devant = camera.getWorldDirection(new THREE.Vector3()).dot(e.soleilDir);
        const hors = Math.max(Math.abs(soleilEcran.x), Math.abs(soleilEcran.y));
        const force = e.rayons * THREE.MathUtils.smoothstep(devant, 0.05, 0.5) * (1 - THREE.MathUtils.smoothstep(hors, 1.2, 2.4));
        if (force > 0.01) {
          mRayons.uniforms.uSoleil.value.set(soleilEcran.x * 0.5 + 0.5, soleilEcran.y * 0.5 + 0.5);
          mRayons.uniforms.uAspect.value = W / H;
          passe(mRayons, rtRayons);
          uF.tRayons.value = rtRayons.texture;
          uF.uRayonsF.value = force * 1.05;
        }
      }

      // Le halo.
      passe(mSeuil, rtBas[0]);
      for (let i = 1; i < niveaux; i += 1) {
        mDescend.uniforms.tSrc.value = rtBas[i - 1].texture;
        mDescend.uniforms.uPx.value.set(1 / rtBas[i - 1].width, 1 / rtBas[i - 1].height);
        passe(mDescend, rtBas[i]);
      }
      let dernier = rtBas[niveaux - 1];
      for (let i = niveaux - 2; i >= 0; i -= 1) {
        mRemonte.uniforms.tSrc.value = dernier.texture;
        mRemonte.uniforms.tBase.value = rtBas[i].texture;
        mRemonte.uniforms.uPx.value.set(1 / dernier.width, 1 / dernier.height);
        mRemonte.uniforms.uFort.value = 1;
        passe(mRemonte, rtHaut[i]);
        dernier = rtHaut[i];
      }
      uF.tBloom.value = dernier.texture;

      uF.uCam.value.copy(camera.position);
      uF.uSoleilDir.value.copy(e.soleilDir);
      uF.uSoleilC.value.copy(e.soleilC);
      uF.uBrume.value.copy(e.brume);
      uF.uBrumeC.value.copy(e.brumeC);
      uF.uTemps.value = e.temps;
      uF.uJour.value = e.jour;
      uF.uNuit.value = e.nuit;
      uF.uNuages.value = e.nuages;
      uF.uDehors.value = e.dehors ? 1 : 0;
      uF.uLoin.value = e.loin;
      uF.uBloom.value = e.bloom ?? 0.55;
      const s = style;
      uF.uEncre.value = s.encre;
      uF.uLargeur.value = s.largeur;
      uF.uTremble.value = s.tremble;
      uF.uVivant.value = s.vivant;
      uF.uCreux.value = s.creux;
      uF.uAoF.value = s.ao;
      uF.uHach.value = s.hachures;
      uF.uPapier.value = s.papier;
      uF.uGrain.value = s.grain;
      uF.uBandes.value = s.bandes;
      uF.uSat.value = s.sat;
      uF.uContraste.value = s.contraste;
      uF.uVignette.value = s.vignette;
      uF.uMode.value = s.mode;
      uF.uEncreC.value.set(s.couleurEncre);
      passe(mFinal, null);
      renderer.setRenderTarget(null);
    },
  };
  return obj;
}
