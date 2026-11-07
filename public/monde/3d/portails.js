/* Armadillo en 3D — les portes ouvertes. Par une porte, on voit l'autre côté pour de vrai : une prise de vue de l'autre scène, faite depuis le seuil
   avec tout le dessin (main.js, voirAuTravers), puis posée sur une forme simple de ce qu'il y a derrière : le sol, et un fond à quelques mètres.
   Chaque point de la porte cherche où le regard touche cette forme, puis où ce point tombe sur la prise de vue : quand la caméra se déplace,
   le sol glisse comme un sol et le fond comme un fond. Ce n'est pas exact (un poteau tout près ne se décale pas comme il devrait), mais on y croit.
   Avant la première prise : une porte qui donne dehors montre le jour (le ciel pâle, le sable) ; une porte qui donne dans une salle, une pièce
   chaude et sombre, son plancher, son comptoir, ses lampes et quelques silhouettes. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";

/* Les nombres qu'on voudra régler : la salle du saloon vue de la rue, la nuit. Lus à chaque image (des uniformes qui lisent .v). La nuit, le tirage
   (rendu.js) ternit et jaunit ce qui n'est pas une lampe : la chaleur pousse donc la prise vers un ambre très saturé, qui ressort orangé. */
export const REGLAGES_PORTAILS = {
  lueur: { nom: "Salle vue par la porte, la nuit : éclat de la salle", v: 1.8, min: 0, max: 6, pas: 0.05 },
  chaleur: { nom: "Salle vue par la porte, la nuit : chaleur (0 la prise telle quelle, 1 ambrée)", v: 1, min: 0, max: 1, pas: 0.05 },
  penombre: { nom: "Salle vue par la porte, la nuit : pénombre vers les bords et au fond", v: 0.6, min: 0, max: 1, pas: 0.05 },
};
const lu = (cle) => ({ get value() { return REGLAGES_PORTAILS[cle].v; } });

/* La toile d'une prise de vue. Ses niveaux flous servent au bord : ce que la prise n'a pas vu (le plancher tout contre le seuil) prend la couleur
   moyenne d'à côté. Les portes des pièces partagent les leurs (cibleCommune) : on n'est jamais que dans une pièce, et l'on y refait la prise en entrant. */
function nouvelleCible() {
  const c = new THREE.WebGLRenderTarget(1280, 720, { depthBuffer: false });
  c.texture.generateMipmaps = true;
  c.texture.minFilter = THREE.LinearMipmapLinearFilter;
  return c;
}
const communes = [];
export const cibleCommune = (i) => (communes[i] ||= nouvelleCible());

/* Une porte qui laisse voir. repli : "jour" ou "salle", ce qu'elle montre avant d'avoir une vraie prise de vue.
   Rend { m : la matière, U : ses réglages, cible : la toile où main.js pose la prise de vue }. */
export function portail(repli = "jour", cible = nouvelleCible()) {
  const U = {
    tVue: { value: cible.texture }, uPV: { value: new THREE.Matrix4() }, uRepere: { value: new THREE.Matrix4() },
    uFond: { value: new THREE.Vector4(0, 0, 1, 10) }, uSol: { value: 0 }, uOk: { value: 0 }, uRepli: { value: repli === "salle" ? 1 : 0 },
    uTeinte: { value: new THREE.Color(1, 1, 1) }, uFenetres: K.GLOB.uFenetres,
    uLueur: lu("lueur"), uChaleur: lu("chaleur"), uPenombre: lu("penombre"),
  };
  const m = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `varying vec3 vMondeP; varying vec2 vUvP;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vMondeP = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vUvP = uv;`);
    s.fragmentShader = `uniform sampler2D tVue; uniform mat4 uPV, uRepere; uniform vec4 uFond; uniform float uSol, uOk, uRepli, uFenetres, uLueur, uChaleur, uPenombre; uniform vec3 uTeinte; varying vec3 vMondeP; varying vec2 vUvP;
      // Une salle de saloon, en tracé de rayon dans une boîte : la porte en est l'origine, z s'enfonce dans la pièce.
      vec3 salle(vec3 ro, vec3 rd) {
        vec3 B = vec3(4.2, 3.4, 7.5);
        float tx = (sign(rd.x) * B.x - ro.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x);
        float ty = rd.y > 0.0 ? (B.y - ro.y) / rd.y : -ro.y / min(rd.y, -1e-4);
        float tz = (B.z - ro.z) / max(rd.z, 1e-4);
        float t = min(tx, min(ty, tz));
        vec3 h = ro + rd * t;
        vec3 base;
        if (t == ty && rd.y < 0.0) {
          // Le plancher : des lames de vingt centimètres, leurs joints sombres.
          float j = abs(fract(h.x / 0.2) - 0.5) * 2.0;
          base = vec3(0.36, 0.2, 0.1) * (0.88 + 0.12 * fract(sin(floor(h.x / 0.2) * 12.9898) * 43758.5)) * mix(0.55, 1.0, smoothstep(0.86, 0.94, 1.0 - j));
        } else if (t == ty) base = vec3(0.06, 0.04, 0.03);
        else {
          float u = t == tz ? h.x : h.z;
          // Le papier peint à losanges sur un lambris sombre.
          vec2 q = vec2(u * 2.2 + h.y * 2.2, u * 2.2 - h.y * 2.2);
          float los = step(0.92, max(abs(fract(q.x) - 0.5), abs(fract(q.y) - 0.5)) * 2.0);
          base = h.y < 1.05 ? vec3(0.22, 0.12, 0.06) : mix(vec3(0.34, 0.33, 0.19), vec3(0.24, 0.22, 0.12), los);
          if (abs(h.y - 1.05) < 0.04) base = vec3(0.3, 0.17, 0.08);
          if (t == tz) {
            // Au fond, le comptoir et son laiton, les étagères et leurs bouteilles.
            float dans = step(abs(h.x - 0.4), 3.0);
            if (h.y < 1.1) base = mix(base, vec3(0.3, 0.15, 0.07) * (0.8 + 0.2 * step(0.5, fract(h.x * 1.1))), dans);
            else if (h.y < 1.16) base = mix(base, vec3(0.62, 0.46, 0.2), dans);
            else if (h.y > 1.5 && h.y < 2.5) {
              float rang = fract((h.y - 1.5) / 0.5);
              float id = fract(sin(floor(h.x / 0.13) * 78.233 + floor((h.y - 1.5) / 0.5) * 12.9898) * 43758.5);
              vec3 bouteille = id < 0.33 ? vec3(0.35, 0.1, 0.06) : id < 0.66 ? vec3(0.12, 0.25, 0.14) : vec3(0.55, 0.38, 0.12);
              base = mix(base, rang < 0.08 ? vec3(0.25, 0.13, 0.06) : (rang < 0.62 && abs(fract(h.x / 0.13) - 0.5) < 0.28 && id > 0.15 ? bouteille : vec3(0.16, 0.09, 0.05)), dans);
            }
          }
        }
        // Deux lampes pendues ; la lumière tombe en flaques.
        vec3 L1 = vec3(-1.2, 2.9, 3.2), L2 = vec3(1.6, 2.9, 5.6);
        float lum = 0.1 + 1.5 / (1.0 + dot(h - L1, h - L1) * 0.45) + 1.3 / (1.0 + dot(h - L2, h - L2) * 0.45);
        vec3 c = base * lum * vec3(1.0, 0.74, 0.46);
        // Des silhouettes : des œufs debout, en contre-jour, un liseré chaud sur le bord.
        for (int i = 0; i < 4; i += 1) {
          vec3 e = i == 0 ? vec3(-1.7, 0.0, 3.9) : i == 1 ? vec3(0.9, 0.0, 5.9) : i == 2 ? vec3(2.5, 0.0, 4.4) : vec3(-0.3, 0.0, 6.1);
          float hE = i == 1 ? 1.0 : 0.88;
          float te = (e.z - ro.z) / max(rd.z, 1e-4);
          if (te <= 0.0 || te >= t) continue;
          vec3 p = ro + rd * te;
          vec2 d = vec2((p.x - e.x) / (hE * 0.36), (p.y - hE * 0.5) / (hE * 0.5));
          float r = dot(d, d) * (p.y > hE * 0.5 ? 1.0 : 0.92 + 0.08 * d.y * d.y);
          if (r < 1.0) { c = mix(vec3(0.05, 0.03, 0.02), vec3(0.42, 0.24, 0.1), smoothstep(0.6, 1.0, r) * 0.7); t = te; }
        }
        return c * mix(1.0, 0.45, smoothstep(2.0, 8.0, t));
      }
      ${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        vec3 V = normalize(vMondeP - cameraPosition);
        vec3 c;
        // Jusqu'où porte le regard derrière la porte (une salle : le plancher, le fond), en mètres depuis le seuil.
        float prof = 3.0;
        if (uOk > 0.5) {
          // Où le regard touche l'autre côté : le sol, ou le fond.
          float tF = (uFond.w - dot(uFond.xyz, cameraPosition)) / max(dot(uFond.xyz, V), 1e-4);
          float tS = V.y < -1e-4 ? (uSol - cameraPosition.y) / V.y : 1e9;
          vec3 touche = cameraPosition + V * min(tF, tS);
          vec4 q = uPV * vec4(touche, 1.0);
          vec2 uv0 = q.xy / max(q.w, 1e-4) * 0.5 + 0.5, uv = clamp(uv0, vec2(0.002), vec2(0.998));
          float hors = q.w <= 0.0 ? 1.0 : max(max(-uv0.x, uv0.x - 1.0), max(-uv0.y, uv0.y - 1.0));
          if (uRepli > 0.5) prof = (uRepere * vec4(touche, 1.0)).z;
          /* La prise de vue est déjà passée par le tirage (main.js) : on la ramène à la lumière, et on lui rend un peu de sa saturation.
             Une salle, on la prend un peu floue, et plus floue au fond : les étirements de la prise (un poteau tout près, la galerie) s'y fondent. */
          float flou = uRepli > 0.5 ? 0.8 + smoothstep(1.5, 7.0, prof) * 1.0 : 0.0;
          c = pow(textureLod(tVue, uv, flou).rgb, vec3(2.2));
          if (hors > 0.0) c = mix(c, pow(textureLod(tVue, uv, 5.0).rgb, vec3(2.2)) * 0.85, smoothstep(0.0, 0.06, hors));
          c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.92);
        } else if (uRepli < 0.5) {
          // Le jour : le ciel pâle en haut, le sable en bas, l'horizon blanc entre les deux.
          float e = V.y;
          c = e > 0.0 ? mix(vec3(0.84, 0.77, 0.62), vec3(0.5, 0.62, 0.7), smoothstep(0.0, 0.5, e)) : mix(vec3(0.72, 0.5, 0.28), vec3(0.42, 0.25, 0.12), smoothstep(0.0, 0.5, -e));
          c *= uTeinte;
        } else {
          vec3 ro = (uRepere * vec4(vMondeP, 1.0)).xyz;
          c = salle(ro, normalize(mat3(uRepere) * V)) * uTeinte;
        }
        /* Une salle vue de la rue en plein jour : l'œil est fait au soleil, elle paraît sombre ; une pénombre brune, plus épaisse au fond et vers
           les bords de la porte (là où la prise de vue est la plus fausse). On devine toujours la salle, ses lampes, ses gens ; plus ses défauts.
           Le soir, elle luit de l'intérieur. Plus de voile posé dessus (un aplat ambré la rendait laiteuse et plate) : la prise elle-même, réchauffée,
           ses parties claires (les lampes, ce qu'elles éclairent) plus vives que ses ombres, et une pénombre ambrée qui l'assombrit vers les bords
           et au fond. La lumière vient de la salle ; la nuit autour est plus sombre qu'elle. */
        if (uRepli > 0.5) {
          vec2 b = abs(vUvP - 0.5) * 2.0;
          float bord = smoothstep(0.45, 1.0, max(b.x, b.y * 0.85));
          float loin = smoothstep(0.8, 6.5, prof);
          float voile = 0.18 + 0.3 * loin + 0.2 * bord;
          vec3 jour = mix(c * 0.68, vec3(0.05, 0.034, 0.022), voile);
          float l = dot(c, vec3(0.3, 0.59, 0.11));
          vec3 chaud = mix(c, l * vec3(2.0, 0.62, 0.1) + c * 0.1, uChaleur);
          vec3 nuit = chaud * uLueur * (0.6 + 1.2 * smoothstep(0.04, 0.45, l)) * (1.0 - uPenombre * (0.75 * bord + 0.45 * loin));
          c = mix(jour, nuit, uFenetres);
        }
        outgoingLight = c;
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "portail";
  return { m, U, cible };
}

/* Le repère d'une porte : de la pièce (lx, ly, lz, où l'on entre dans le sens ln) vers la ville (x, y, z, dans le sens n). */
export function pieceVersVille(lx, ly, lz, ln, x, y, z, n) {
  const phi = Math.atan2(n[0], n[1]) - Math.atan2(ln[0], ln[1]);
  return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(-lx, -ly, -lz));
}
