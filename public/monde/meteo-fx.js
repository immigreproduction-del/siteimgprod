/* Kafmonde — la météo, l'étage de cinéma : l'image du jeu, une fois peinte (avant les pseudos et les bulles, qui restent nets),
   passe par la carte graphique et revient sur la toile. Gouttes qui glissent sur l'objectif et déforment ce qu'il y a derrière,
   air qui tremble de chaleur, givre qui gagne les bords, rayons du soleil entre les nuages, halos des lampes dans la brume,
   secousse et lumière de la foudre, couleurs du temps. Ordinateur seulement, en Qualité (meteo.js, capture).
   Si la machine peine, ou si la toile ne peut pas être relue, l'étage s'éteint et le jeu continue sans lui. */
(() => {
  "use strict";

  const VERTEX = "attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  const FRAGMENT = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D image;
    uniform vec2 taille, soleil, secousse;
    uniform float t, pluie, chaud, givre, sable, rayons, halo, eclair, gris, nuit;
    float h1(float n) { return fract(sin(n * 91.345) * 47453.547); }
    float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    vec2 h22(vec2 p) { return vec2(h2(p), h2(p + 71.7)); }
    float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }

    // L'épaisseur d'eau sur la vitre : des perles posées, qui vivent et sèchent, et des gouttes qui coulent avec leur traînée.
    float perles(vec2 p, float n) {
      p *= n;
      vec2 c = floor(p), f = fract(p) - 0.5, a = h22(c + n);
      float vie = fract(t * 0.07 + h2(c + 3.1)), r = 0.06 + 0.16 * a.x;
      float ici = step(1.0 - 0.2 * pluie, h2(c + 9.7 + floor(t * 0.07 + h2(c + 3.1))));
      return ici * smoothstep(r, 0.0, length((f - (a - 0.5) * 0.55) * vec2(1.0, 0.85))) * smoothstep(0.0, 0.05, vie) * smoothstep(1.0, 0.6, vie);
    }
    float coulees(vec2 p, float n) {
      p.x *= n;
      float col = floor(p.x), a = h1(col + n), fx = fract(p.x) - 0.5;
      if (a > 0.36 * pluie) return 0.0;
      float cycle = t * (0.05 + 0.06 * h1(col + 4.0)) + a * 7.0, q = fract(cycle);
      // Elle descend par à-coups.
      float y = q * 1.35 - 0.1 + 0.03 * sin(q * 38.0);
      float x = 0.22 * sin(p.y * 9.0 + a * 40.0) * 0.6 + (h1(col + floor(cycle)) - 0.5) * 0.3;
      float dx = fx - x, dy = (p.y - y) * n;
      float tete = smoothstep(0.17, 0.0, length(vec2(dx, dy * 0.75)));
      float queue = smoothstep(0.075, 0.0, abs(dx)) * step(p.y, y) * smoothstep(0.34, 0.0, y - p.y);
      float restes = smoothstep(0.09, 0.0, length(vec2(dx, fract(p.y * n * 1.3) - 0.5))) * step(p.y, y) * smoothstep(0.5, 0.05, y - p.y);
      return max(tete, max(queue * 0.35, restes * 0.6));
    }
    float eau(vec2 p) { return max(max(perles(p, 9.0), perles(p + 4.3, 17.0) * 0.7), coulees(p, 11.0)); }

    // Des cristaux : la distance au bord de cellules étirées, à deux échelles.
    float cristaux(vec2 p) {
      float s = 0.0, a = 0.65;
      for (int o = 0; o < 2; o++) {
        vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y)), r = g + h22(i + g) - f; float d = dot(r, r);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        s += a * smoothstep(0.22, 0.0, sqrt(d2) - sqrt(d1)); a *= 0.55; p = mat2(1.7, 1.3, -1.3, 1.7) * p + 5.0;
      }
      return s;
    }
    float clarte(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }

    void main() {
      float asp = taille.x / taille.y;
      vec2 v = uv + secousse, q = vec2(v.x * asp, v.y), m = abs(uv - 0.5) * 2.0;
      // Au milieu, où l'on joue, la vitre reste presque propre.
      float bord = smoothstep(0.25, 1.05, length(m * vec2(0.85, 0.9)));
      vec2 dec = vec2(0.0);
      float verre = 0.0;
      if (pluie > 0.02) {
        float k = 0.12 + 0.88 * bord, e = 0.0022, c = eau(q);
        vec2 n = vec2(eau(q + vec2(e, 0.0)) - c, eau(q + vec2(0.0, e)) - c);
        dec += clamp(n * 0.11, -0.05, 0.05) * k;
        verre = clamp(n.y * -1.3 - n.x * 0.5, -0.05, 0.5) * k;
      }
      if (chaud > 0.02) {
        float bande = smoothstep(0.12, 0.6, uv.y);
        dec += vec2(bruit(vec2(q.x * 26.0, q.y * 44.0 + t * 3.4)) - 0.5, bruit(vec2(q.x * 20.0 + 9.0, q.y * 38.0 + t * 3.0)) - 0.5) * vec2(0.0062, 0.004) * chaud * bande;
      }
      float glace = 0.0;
      if (givre > 0.02) {
        float b = max(m.x, m.y) + 0.35 * m.x * m.y + 0.22 * (bruit(q * 5.0) - 0.5);
        float zone = smoothstep(1.32 - 0.46 * givre, 1.36, b);
        if (zone > 0.001) { float x = cristaux(q * 7.0); glace = zone * (0.32 + 0.68 * x); dec += (vec2(x, bruit(q * 14.0)) - 0.5) * 0.018 * zone; }
      }
      vec2 w = clamp(v + dec, 0.001, 0.999);
      vec4 fond = texture2D(image, w);
      vec3 c = fond.rgb;

      float grain = h2(gl_FragCoord.xy + fract(t) * 61.0);
      // La lumière qui file depuis le soleil (ou l'éclair) et que le décor coupe.
      float force = max(rayons * (1.0 - eclair), eclair * 0.26);
      if (force > 0.02) {
        vec2 pas = (soleil - w) / 22.0, s = w + pas * grain; float somme = 0.0, poids = 1.0;
        for (int i = 0; i < 20; i++) { vec4 z = texture2D(image, clamp(s, 0.001, 0.999)); somme += smoothstep(0.62, 0.98, clarte(z.rgb)) * step(s.y, 0.62) * poids; poids *= 0.93; s += pas; }
        float portee = exp(-1.5 * length((w - soleil) * vec2(asp, 1.0)));
        c += mix(vec3(1.0, 0.86, 0.56), vec3(0.72, 0.8, 1.0), clamp(eclair * 2.0, 0.0, 1.0)) * somme / 13.0 * force * portee * fond.a;
      }
      // Les lampes et les fenêtres bavent dans l'air mouillé.
      if (halo > 0.02) {
        vec3 b = vec3(0.0); float a = grain * 6.283;
        for (int i = 0; i < 16; i++) { float f = float(i) + 0.5; float r = 0.075 * sqrt(f / 16.0); vec2 o = vec2(cos(a + f * 2.4), sin(a + f * 2.4)) * r * vec2(1.0 / asp, 1.0);
          vec3 z = texture2D(image, clamp(w + o, 0.001, 0.999)).rgb; b += z * smoothstep(0.5, 0.95, max(z.r, max(z.g, z.b))) * (1.0 - r * 7.0); }
        c += b / 16.0 * halo * (1.0 - 0.85 * eclair) * vec3(1.0, 0.92, 0.8) * fond.a;
      }
      c += verre * (0.3 + 0.5 * c);
      c = mix(c, vec3(0.86, 0.94, 1.0) * mix(1.0, 0.72, nuit), clamp(glace, 0.0, 1.0) * 0.82 * fond.a);
      // Les couleurs du temps.
      float l = clarte(c);
      c = mix(c, vec3(l) * vec3(0.92, 1.0, 1.1), 0.2 * gris);
      c = mix(c, (c - 0.5 * fond.a) * 1.08 + 0.5 * fond.a, max(gris, chaud) * 0.8);
      c *= mix(vec3(1.0), vec3(1.05, 1.0, 0.9), max(chaud, sable));
      c *= 1.0 - (0.22 * gris + 0.18 * sable) * smoothstep(0.75, 1.5, length(m));
      gl_FragColor = vec4(clamp(c, 0.0, fond.a), fond.a);
    }`;

  const NOMS = ["taille", "soleil", "secousse", "t", "pluie", "chaud", "givre", "sable", "rayons", "halo", "eclair", "gris", "nuit"];
  let gl = null, toile = null, lieux = null, texture = null, mort = false;
  let avant = 0, lent = 0;

  function demarre() {
    toile = document.createElement("canvas");
    toile.addEventListener("webglcontextlost", (event) => { event.preventDefault(); mort = true; });
    try {
      gl = toile.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (!gl) { mort = true; return; }
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "shader");
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "link");
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const p = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(p);
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [cle, valeur] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, cle, valeur);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      lieux = Object.fromEntries(NOMS.map((nom) => [nom, gl.getUniformLocation(program, nom)]));
    } catch (error) { console.warn("Effets météo :", error); mort = true; }
  }

  // Rend vrai si l'image a été refaite.
  function rendre(canvas, e, now) {
    if (mort) return false;
    const utile = Math.max(e.pluie, e.chaud, e.givre, e.sable, e.rayons, e.halo, e.eclair, e.gris * 0.5, Math.abs(e.secousse[0]) * 100);
    const ecart = now - avant;
    avant = now;
    if (utile < 0.03) { lent = 0; return false; }
    // Sous 26 images par seconde pendant quatre secondes : trop lourd pour cette machine.
    if (ecart < 250) lent = ecart > 38 ? lent + ecart : Math.max(0, lent - ecart * 2);
    if (lent > 4000) { mort = true; console.info("Effets météo coupés : la machine peine."); return false; }
    if (!gl) demarre();
    if (mort) return false;
    if (toile.width !== canvas.width || toile.height !== canvas.height) { toile.width = canvas.width; toile.height = canvas.height; gl.viewport(0, 0, toile.width, toile.height); }
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); } catch (error) { console.warn("Effets météo :", error); mort = true; return false; }
    gl.uniform2f(lieux.taille, toile.width, toile.height);
    gl.uniform2f(lieux.soleil, ...e.soleil);
    gl.uniform2f(lieux.secousse, ...e.secousse);
    for (const nom of NOMS.slice(3)) gl.uniform1f(lieux[nom], e[nom]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(toile, 0, 0);
    ctx.restore();
    return true;
  }

  window.WorldMeteoFx = { rendre, get actif() { return Boolean(gl) && !mort; }, get mort() { return mort; } };
})();
