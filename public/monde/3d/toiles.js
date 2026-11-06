/* Armadillo en 3D — les toiles des dessins (le perso, les passants) : peintes en 2D, puis envoyées à la carte graphique plusieurs fois par seconde.
   Envoyée droit dans une texture sRGB, une toile prend au navigateur un chemin lent : plus d'une milliseconde de carte graphique par toile, et parfois
   dix, ce qui fait sauter une image quand plusieurs passants se redessinent ensemble. Dans une texture RGBA ordinaire, le même envoi est quasi gratuit.
   On envoie donc la toile dans une texture d'étape ordinaire, puis on la recopie, sur la carte, dans sa vraie texture sRGB : le dessin vu est le même
   (au dernier bit près, et seulement sur les bords à demi transparents, que le navigateur dé-prémultiplie à sa façon), et le décodage sRGB comme les
   mipmaps restent faits par le matériel, comme avant. */
import * as THREE from "./vendor/three.module.min.js";

const aEnvoyer = new Set();
const etapes = new Map();
let quad = null, sceneQuad = null, camQuad = null;

// La texture d'un dessin : celle que les matières prennent pour carte. « texture.needsUpdate = true » la fait renvoyer à la prochaine image, comme avant.
export function textureDeToile(toile) {
  const rt = new THREE.WebGLRenderTarget(toile.width, toile.height, {
    colorSpace: THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
  });
  rt.texture.userData.toile = toile;
  Object.defineProperty(rt.texture, "needsUpdate", { set(v) { if (v) aEnvoyer.add(rt); }, configurable: true });
  aEnvoyer.add(rt);
  return rt.texture;
}

function etapePour(w, h) {
  const cle = `${w}x${h}`;
  let t = etapes.get(cle);
  if (!t) {
    // La toile telle quelle, en RGBA ordinaire (internalFormat) : ses octets sont ceux du sRGB, que la recopie décode avant que le matériel ne les réencode.
    t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    t.internalFormat = "RGBA8";
    t.generateMipmaps = false;
    t.minFilter = t.magFilter = THREE.NearestFilter;
    etapes.set(cle, t);
  }
  return t;
}

// Avant de dessiner l'image : les toiles redessinées depuis la dernière fois rejoignent leur texture.
export function envoyerToiles(renderer) {
  if (!aEnvoyer.size) return;
  if (!quad) {
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `uniform sampler2D tSrc; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tSrc, vUv); gl_FragColor = vec4(mix(c.rgb / 12.92, pow((c.rgb + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c.rgb)), c.a); }`,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    }));
    quad.frustumCulled = false;
    sceneQuad = new THREE.Scene();
    sceneQuad.add(quad);
    camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  const avant = renderer.getRenderTarget(), clair = renderer.autoClear;
  renderer.autoClear = false;
  for (const rt of aEnvoyer) {
    const toile = rt.texture.userData.toile;
    const t = etapePour(toile.width, toile.height);
    t.image = toile;
    t.needsUpdate = true;
    quad.material.uniforms.tSrc.value = t;
    renderer.setRenderTarget(rt);
    renderer.render(sceneQuad, camQuad);
  }
  aEnvoyer.clear();
  renderer.setRenderTarget(avant);
  renderer.autoClear = clair;
}
