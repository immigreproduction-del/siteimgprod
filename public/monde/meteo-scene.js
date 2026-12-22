/* Kafmonde — la météo qui agit sur le décor et les persos : la foudre qui tombe pour de vrai (et parfois sur quelqu'un), les
   choses que le vent emporte, l'eau qui goutte des toits, les ombres des nuages, les bonshommes de neige.
   meteo.js nous donne ses outils (creer) et nous appelle à chaque image. La foudre est la même chez tous : l'heure, l'endroit
   et la cible viennent de la graine de l'éclair (climat.js). */
(() => {
  "use strict";

  const { hache, lisse } = window.WorldClimat;
  const W = 1280, H = 720, TAU = Math.PI * 2, INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  // o : { calme, phone, chute(x), sols(), abri(p), nappe(couleur), visible(ctx), dansEau(x, y), qualite() }
  function creer(o) {
    let coups = [];                 // la foudre tombée : { at, x, y, graine, cible }
    let vus = new Set();
    const grilles = new WeakMap();  // perso -> l'heure (commune) où il a pris la foudre
    let volants = [], gouttes = [], bords = null, prochain = 0, resteGoutte = 0;
    let atelier = null;

    function arrive() { coups = []; volants = []; gouttes = []; bords = null; }

    // ---------- La foudre qui tombe ----------

    // Un éclair tout proche touche le sol. Une fois sur trois, elle choisit quelqu'un resté dehors.
    const tombe = (e) => e.loin < 1.3;
    function foudre(eclairs, gens, t, map, moi) {
      for (const e of eclairs) {
        const age = t - e.at;
        if (!tombe(e) || age < 0 || age > 20 || vus.has(e.at)) continue;
        vus.add(e.at);
        if (vus.size > 60) vus.delete(vus.values().next().value);
        if (map.drawsPeople) continue;
        let x = 60 + e.x * (W - 120), y = NaN, cible = null;
        // Arrivé après coup : seulement la trace par terre.
        const dehors = age < 0.6 ? gens.filter((p) => !p.vanish && !p.body.swim && !o.abri(p)).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1)) : [];
        if (dehors.length && hache(e.graine, 801) < 0.34) {
          cible = dehors[Math.floor(hache(e.graine, 802) * dehors.length)];
          x = cible.body.x; y = cible.body.y;
          grilles.set(cible, t);
        } else for (let i = 0; i < 6 && !Number.isFinite(y); i += 1) { x = 60 + hache(e.graine, 810 + i) * (W - 120); y = o.chute(x, hache(e.graine, 820 + i)); }
        if (!Number.isFinite(y)) continue;
        coups.push({ at: e.at, x, y, graine: e.graine, cible, eau: o.dansEau(x, y) });
        // Le souffle : tout près, on décolle. Chacun ne bouge que son propre perso.
        const me = moi?.body;
        if (age < 0.6 && me && me.ground && !me.sit && !me.swim && !me.climb && Math.abs(me.x - x) < 170 && Math.abs(me.y - y) < 120) {
          // Sans quitter le sol, la physique annulerait l'élan.
          me.ground = null; me.launched = me.time;
          me.vy = -(cible?.isMe ? 640 : 430);
          if (!cible?.isMe) me.vx = Math.sign(me.x - x || 1) * 190;
        }
      }
      coups = coups.filter((c) => t - c.at < 26);
    }
    const brule = (p, t) => { const at = grilles.get(p); return at !== undefined && t - at < 7 && t >= at - 1; };
    // La secousse de l'image, en parts d'écran.
    function secousse(t) {
      if (o.calme()) return [0, 0];
      let k = 0;
      for (const c of coups) { const age = t - c.at; if (age > 0 && age < 0.7) k = Math.max(k, (1 - age / 0.7) ** 2); }
      return [Math.sin(t * 83) * 0.0045 * k, Math.cos(t * 71) * 0.006 * k];
    }

    function traits(c) {
      if (c.traits) return c.traits;
      const tronc = new Path2D(), branches = new Path2D();
      let n = 0;
      const r = () => hache(c.graine, 850 + (n += 1));
      let y = -10, x = c.x + (r() - 0.5) * 320;
      tronc.moveTo(x, y);
      while (y < c.y - 14) {
        const suite = Math.min(c.y - 6, y + 14 + r() * 26), part = (suite - y) / (c.y - y);
        // Elle zigzague, mais finit pile sur sa cible.
        x += (c.x - x) * part + (r() - 0.5) * 46 * Math.min(1, (c.y - suite) / 90);
        y = suite;
        tronc.lineTo(x, y);
        if (r() < 0.3) {
          let bx = x, by = y; const sens = r() < 0.5 ? -1 : 1;
          branches.moveTo(bx, by);
          for (let i = 0; i < 3 + r() * 5; i += 1) { bx += sens * (6 + r() * 24); by += 6 + r() * 20; branches.lineTo(bx, by); }
        }
      }
      tronc.lineTo(c.x, c.y);
      return (c.traits = { tronc, branches });
    }

    function impacts(ctx, t) {
      for (const c of coups) {
        const age = t - c.at;
        if (age < 0 || age > 1.6) continue;
        const { tronc, branches } = age < 0.5 ? traits(c) : {};
        ctx.save();
        ctx.lineJoin = ctx.lineCap = "round";
        if (tronc) {
          const k = o.calme() ? Math.sin((Math.PI * age) / 0.5) * 0.75 : Math.max(Math.exp(-(((age - 0.05) / 0.07) ** 2)), 0.65 * Math.exp(-(((age - 0.21) / 0.06) ** 2)), 0.3 * Math.exp(-(((age - 0.36) / 0.08) ** 2)));
          ctx.globalCompositeOperation = "lighter";
          for (const [large, alpha, couleur] of [[26, 0.13, "#7f93ff"], [11, 0.35, "#b9c6ff"], [4, 1, "#ffffff"]]) {
            ctx.globalAlpha = alpha * k; ctx.strokeStyle = couleur;
            ctx.lineWidth = large; ctx.stroke(tronc);
            ctx.lineWidth = large * 0.45; ctx.stroke(branches);
          }
          const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 150);
          g.addColorStop(0, `rgba(240, 244, 255, ${0.7 * k})`); g.addColorStop(0.3, `rgba(170, 186, 255, ${0.24 * k})`); g.addColorStop(1, "rgba(120, 140, 255, 0)");
          ctx.globalAlpha = 1; ctx.fillStyle = g;
          ctx.fillRect(c.x - 150, c.y - 150, 300, 300);
          ctx.globalCompositeOperation = "source-over";
        }
        // L'onde au sol, puis la terre (ou l'eau) projetée.
        const q = age / 0.45;
        if (q < 1) {
          ctx.globalAlpha = 0.8 * (1 - q); ctx.strokeStyle = "#e8eeff"; ctx.lineWidth = 5 * (1 - q) + 1;
          ctx.beginPath(); ctx.ellipse(c.x, c.y, 20 + 130 * q, 5 + 24 * q, 0, 0, TAU); ctx.stroke();
        }
        for (let i = 0; i < 26; i += 1) {
          const a = -Math.PI * (0.1 + 0.8 * hache(c.graine, 900 + i)), v = 130 + 330 * hache(c.graine, 930 + i), vie = 0.5 + 0.9 * hache(c.graine, 960 + i);
          if (age > vie) continue;
          const x = c.x + Math.cos(a) * v * age, y = c.y + Math.sin(a) * v * age + 520 * age * age, etincelle = i % 2 === 0;
          if (y > c.y + 14) continue;
          ctx.globalAlpha = clamp((1 - age / vie) * 2);
          if (etincelle) {
            ctx.strokeStyle = i % 4 ? "#ffe48a" : "#ffffff"; ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 11, y - (Math.sin(a) * v + 1040 * age) * 0.03); ctx.stroke();
          } else {
            ctx.fillStyle = c.eau ? "#bfe6ff" : "#5a3b2a"; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(x, y, 2 + 3 * hache(c.graine, 990 + i), 0, TAU); ctx.fill(); if (!c.eau) ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // Derrière les persos : le sol noirci, les braises, la fumée. Ça s'efface en vingt secondes.
    function traces(ctx, t) {
      for (const c of coups) {
        const age = t - c.at;
        if (age < 0.05 || c.eau || (c.cible && Math.abs(c.cible.body.y - c.y) > 60)) continue;
        const k = clamp((26 - age) / 8);
        ctx.save();
        ctx.globalAlpha = 0.72 * k; ctx.fillStyle = "#17101c";
        ctx.beginPath(); ctx.ellipse(c.x, c.y + 2, 30, 6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#17101c"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU + hache(c.graine, 700 + i), r = 32 + 22 * hache(c.graine, 720 + i); ctx.moveTo(c.x + Math.cos(a) * 20, c.y + 2 + Math.sin(a) * 4); ctx.lineTo(c.x + Math.cos(a) * r, c.y + 2 + Math.sin(a) * r * 0.2); }
        ctx.stroke();
        const chaud = clamp(1 - age / 7);
        if (chaud > 0) {
          ctx.globalAlpha = chaud * (0.75 + 0.25 * Math.sin(t * 7)); ctx.fillStyle = "#ff8a3c";
          for (let i = 0; i < 6; i += 1) { ctx.beginPath(); ctx.ellipse(c.x + (hache(c.graine, 740 + i) - 0.5) * 44, c.y + 2 + (hache(c.graine, 750 + i) - 0.5) * 7, 2.6, 1.4, 0, 0, TAU); ctx.fill(); }
        }
        fumee(ctx, c.x, c.y - 4, t, clamp(1 - age / 14), c.graine);
        ctx.restore();
      }
    }
    function fumee(ctx, x, y, t, force, graine) {
      if (force <= 0) return;
      ctx.fillStyle = "#6d6679";
      for (let i = 0; i < 6; i += 1) {
        const q = (t * 0.45 + i / 6 + hache(graine, 770)) % 1;
        ctx.globalAlpha = 0.42 * force * Math.sin(Math.PI * q);
        ctx.beginPath(); ctx.arc(x + Math.sin(q * 5 + i) * 8 + q * 14, y - q * 74, 4 + 13 * q, 0, TAU); ctx.fill();
      }
    }

    // ---------- Les persos : carbonisés, ou devenus bonshommes de neige ----------

    function person(ctx, p, x, y, t, dessine) {
      const at = grilles.get(p), age = t - at;
      if (at !== undefined && age >= 0 && age < 7) {
        // Tout noir, les yeux ronds, la fumée. Ça part tout seul.
        const k = clamp((7 - age) / 1.6), taille = window.WorldArt.topOf(p);
        atelier ||= document.createElement("canvas");
        if (atelier.width !== 480) atelier.width = atelier.height = 480;
        const g = atelier.getContext("2d");
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, 480, 480);
        g.setTransform(2, 0, 0, 2, 240 - x * 2, 380 - y * 2);
        try { dessine(g); } catch { return; }
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(24, 17, 26, .93)"; g.fillRect(0, 0, 480, 480);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.drawImage(atelier, x - 120, y - 190, 240, 240);
        const tremble = o.calme() ? 0 : Math.sin(t * 60) * 1.2 * clamp(1.4 - age), sens = (p.anim?.turn ?? 1) >= 0 ? 1 : -1, oeil = y - taille * 0.6;
        for (const s of [-1, 1]) {
          ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x + s * 8 + sens * 3 + tremble, oeil, 6.4, 0, TAU); ctx.fill();
          ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + s * 8 + sens * 3 + tremble, oeil, 1.7, 0, TAU); ctx.fill();
        }
        // Les cheveux dressés.
        ctx.strokeStyle = "#17101c"; ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.beginPath();
        for (let i = -3; i <= 3; i += 1) { ctx.moveTo(x + i * 4, y - taille + 5 + Math.abs(i)); ctx.lineTo(x + i * 8 + tremble, y - taille - 12 + Math.abs(i) * 3); }
        ctx.stroke();
        fumee(ctx, x, y - taille, t, clamp(1.1 - age / 7), 3);
        ctx.restore();
      }
      // Resté immobile sous la neige assez longtemps : la carotte et les bras en branches (vivant.js compte la neige).
      const neige = window.WorldVivant?.of?.(p)?.snow || 0, k = lisse(0.72, 0.95, neige);
      if (k > 0.02 && !p.body.sit) {
        const taille = window.WorldArt.topOf(p), sens = (p.anim?.turn ?? 1) >= 0 ? 1 : -1;
        ctx.save();
        ctx.globalAlpha = k; ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
        ctx.fillStyle = "#f7fbff";
        ctx.beginPath(); ctx.moveTo(x - 36, y + 3); ctx.quadraticCurveTo(x - 30, y - 13, x - 15, y - 10); ctx.quadraticCurveTo(x, y - 17, x + 15, y - 10); ctx.quadraticCurveTo(x + 30, y - 13, x + 36, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#5b3a26"; ctx.lineWidth = 3;
        for (const s of [-1, 1]) { const bx = x + s * 21, by = y - taille * 0.36; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + s * 20, by - 13); ctx.moveTo(bx + s * 13, by - 8); ctx.lineTo(bx + s * 15, by - 18); ctx.moveTo(bx + s * 13, by - 8); ctx.lineTo(bx + s * 22, by - 5); ctx.stroke(); }
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillStyle = "#ff8a2b";
        const nez = y - taille * 0.5;
        ctx.beginPath(); ctx.moveTo(x + sens * 4, nez - 4); ctx.lineTo(x + sens * 24, nez + 1); ctx.lineTo(x + sens * 4, nez + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // ---------- Ce que le vent emporte ----------

    const FORMES = {
      feuille(ctx, v) { ctx.fillStyle = v.couleur; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -7, 9, 0); ctx.quadraticCurveTo(0, 7, -8, 0); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(5, 0); ctx.stroke(); },
      papier(ctx, v) { ctx.fillStyle = "#fffaf0"; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.quadraticCurveTo(0, -8 + 5 * Math.sin(v.a * 2), 10, -12); ctx.lineTo(10, 12); ctx.quadraticCurveTo(0, 8, -10, 12); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); for (const y of [-5, 0, 5]) { ctx.moveTo(-6, y); ctx.lineTo(6, y); } ctx.stroke(); },
      chaussette(ctx) { ctx.fillStyle = "#ff8fb8"; ctx.beginPath(); ctx.moveTo(-6, -13); ctx.lineTo(4, -13); ctx.lineTo(4, 3); ctx.lineTo(14, 8); ctx.quadraticCurveTo(14, 14, 7, 14); ctx.lineTo(-4, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ffffff"; ctx.fillRect(-6, -13, 10, 5); ctx.strokeRect(-6, -13, 10, 5); },
      parapluie(ctx) { ctx.fillStyle = "#e5405f"; ctx.beginPath(); ctx.moveTo(-27, 0); ctx.quadraticCurveTo(0, 32, 27, 0); ctx.quadraticCurveTo(13, 7, 0, 1); ctx.quadraticCurveTo(-13, 7, -27, 0); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, 44); ctx.arc(-4, 44, 4, 0, Math.PI); ctx.stroke(); },
      chapeau(ctx) { ctx.fillStyle = "#8a5a34"; ctx.beginPath(); ctx.ellipse(0, 6, 23, 6, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-12, 5); ctx.quadraticCurveTo(-11, -15, -4, -12); ctx.quadraticCurveTo(0, -8, 4, -12); ctx.quadraticCurveTo(11, -15, 12, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); },
      boule(ctx) { ctx.strokeStyle = "#7a5430"; ctx.lineWidth = 2; ctx.fillStyle = "rgba(196, 146, 84, .55)"; ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill(); for (let i = 0; i < 7; i += 1) { ctx.beginPath(); ctx.ellipse(0, 0, 19 - (i % 3) * 3, 6 + i * 1.8, i * 0.9, 0, TAU); ctx.stroke(); } },
      brindille(ctx) { ctx.strokeStyle = "#4b3324"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-15, 2); ctx.lineTo(15, -2); ctx.stroke(); ctx.strokeStyle = "#2f7a4b"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = -10; i < 15; i += 4) { ctx.moveTo(i, 0); ctx.lineTo(i + 5, -8); ctx.moveTo(i, 0); ctx.lineTo(i + 5, 8); } ctx.stroke(); },
      // Très rare : un cochon. Il a l'air de bien le vivre.
      cochon(ctx) { ctx.fillStyle = "#ff9fc4"; ctx.beginPath(); ctx.ellipse(0, 0, 27, 20, 0, 0, TAU); ctx.fill(); ctx.stroke(); for (const [a, b] of [[-13, 17], [-4, 20], [8, 19], [16, 15]]) { ctx.beginPath(); ctx.ellipse(a, b, 4, 6, 0, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(12, -16); ctx.lineTo(16, -27); ctx.lineTo(23, -12); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ff7fb0"; ctx.beginPath(); ctx.ellipse(26, 0, 6, 8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; for (const [a, b, r] of [[25, -2, 1.3], [27, 3, 1.3], [14, -6, 2.6]]) { ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.fill(); } ctx.beginPath(); ctx.arc(-29, -3, 5, 0, 5); ctx.stroke(); },
    };
    const PAR_REGION = {
      ville: ["feuille", "feuille", "feuille", "papier", "papier", "chaussette", "parapluie"], cote: ["feuille", "papier", "chapeau", "parapluie", "chaussette"],
      desert: ["boule", "boule", "boule", "chapeau", "papier"], montagne: ["brindille", "brindille", "brindille", "chaussette"],
    };
    const FEUILLES = ["#7fbf4d", "#d9a441", "#c9643b", "#ff9cc7"];
    const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

    function vole(dt, m, map) {
      const fort = lisse(0.42, 0.95, m.p.vent), sens = Math.sign(m.souffle) || 1;
      prochain -= dt * fort;
      if (fort > 0.03 && prochain < 0 && !map.drawsPeople && volants.length < 14 * o.qualite()) {
        prochain = 0.25 + Math.random() * 0.8;
        const genre = m.p.vent > 0.8 && Math.random() < 0.012 ? "cochon" : hasard(PAR_REGION[m.region] || PAR_REGION.ville), sol = genre === "boule";
        const x = sens > 0 ? -50 : W + 50;
        volants.push({ genre, sol, x, y: sol ? NaN : 90 + Math.random() * 430, vx: 0, vy: 0, a: Math.random() * TAU, tour: 2 + Math.random() * 5, prise: 0.7 + Math.random() * 0.6, couleur: hasard(FEUILLES), k: genre === "cochon" ? 1.1 : 0.7 + Math.random() * 0.5, g: Math.random() * 9 });
      }
      for (const v of volants) {
        const vent = 640 * m.souffle * (0.55 + 0.6 * m.rafale) * v.prise;
        v.vx += (vent * (v.sol ? 0.62 : 1) - v.vx) * Math.min(1, dt * 1.6);
        v.x += v.vx * dt;
        if (v.sol) {
          // Elle roule et rebondit sur le vrai sol.
          const bas = o.chute(clamp(v.x, 4, W - 4), 0.35 + 0.05 * v.g) - 17 * v.k;
          if (!Number.isFinite(v.y)) v.y = Number.isFinite(bas) ? bas : 560;
          v.vy += 900 * dt; v.y += v.vy * dt;
          if (Number.isFinite(bas) && v.y > bas) { v.y = bas; v.vy = -90 - Math.random() * 210 * fort; }
          v.a += (v.vx / 19) * dt;
        } else {
          v.y += (Math.sin(v.x / 90 + v.g) * 70 + Math.cos(v.x / 37 + v.g) * 40 + 14) * dt;
          v.a += v.tour * dt * clamp(Math.abs(v.vx) / 300, 0.2, 1.6) * sens;
        }
      }
      volants = volants.filter((v) => v.x > -90 && v.x < W + 90 && !(v.y > H + 60) && (fort > 0.01 || Math.abs(v.vx) > 20));
    }
    function lesVolants(ctx) {
      const [a, b] = o.visible(ctx);
      for (const v of volants) {
        if (v.x < a - 60 || v.x > b + 60 || !Number.isFinite(v.y)) continue;
        ctx.save();
        ctx.translate(v.x, v.y); ctx.rotate(v.a); ctx.scale(v.k, v.genre === "feuille" || v.genre === "papier" ? v.k * (0.35 + 0.65 * Math.abs(Math.sin(v.a * 1.7))) : v.k);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = ctx.lineCap = "round";
        FORMES[v.genre](ctx, v);
        ctx.restore();
      }
    }

    // ---------- L'eau qui goutte des toits, bien après la pluie ----------

    function goutte(dt, eau, gel) {
      if (!bords) {
        const { liste, allee } = o.sols();
        bords = [];
        for (const s of liste) {
          if (s.x2 - s.x1 < 40 || s.ice || s.bounce) continue;
          for (const x of [s.x1 + 2, s.x2 - 2, lerp(s.x1, s.x2, hache(Math.round(s.x1), 640))]) {
            const y = s.y1 + ((s.y2 - s.y1) * (x - s.x1)) / (s.x2 - s.x1);
            let bas = Infinity;
            for (const q of liste) if (q !== s && x > q.x1 && x < q.x2) { const z = q.y1 + ((q.y2 - q.y1) * (x - q.x1)) / (q.x2 - q.x1); if (z > y + 60 && z < bas) bas = z; }
            if (bas === Infinity && allee) bas = o.chute(x, 0.05);
            if (x > 4 && x < W - 4 && y > 50 && bas > y + 60 && bas < H) bords.push({ x, y: y + 9, bas });
          }
        }
      }
      if (bords.length && eau > 0.18 && gel < 0.4) {
        resteGoutte += dt * Math.min(26, bords.length * 1.5) * eau * o.qualite();
        while (resteGoutte > 1) { resteGoutte -= 1; if (gouttes.length < 60) { const b = hasard(bords); gouttes.push({ x: b.x + (Math.random() - 0.5) * 7, y: b.y, vy: 20, bas: b.bas, fin: 0 }); } }
      }
      for (const g of gouttes) { if (g.fin) { g.fin += dt; continue; } g.vy += 980 * dt; g.y += g.vy * dt; if (g.y > g.bas) { g.y = g.bas; g.fin = 0.001; } }
      gouttes = gouttes.filter((g) => g.fin < 0.28);
    }
    function lesGouttes(ctx) {
      if (!gouttes.length) return;
      ctx.save();
      ctx.lineCap = "round";
      for (const g of gouttes) {
        if (g.fin) {
          const q = g.fin / 0.28;
          ctx.globalAlpha = 0.85 * (1 - q); ctx.strokeStyle = "#e6f5ff"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.ellipse(g.x, g.y, 2 + 9 * q, 1 + 2.4 * q, 0, 0, TAU);
          for (const s of [-1, 1]) { ctx.moveTo(g.x + s * 3, g.y - 2); ctx.lineTo(g.x + s * (4 + 7 * q), g.y - 3 - 8 * Math.sin(Math.PI * q)); }
          ctx.stroke();
        } else { ctx.globalAlpha = 0.9; ctx.strokeStyle = "#d6eeff"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x, g.y - Math.min(13, 2 + g.vy * 0.02)); ctx.stroke(); }
      }
      ctx.restore();
    }

    // ---------- Les ombres des nuages, qui passent sur le décor ----------

    function ombres(ctx, m, jour, derive) {
      const k = lisse(0.12, 0.4, m.p.nuage) * (1 - lisse(0.35, 0.75, m.p.gris)) * lisse(0.25, 0.8, jour);
      if (k < 0.03) return;
      const image = o.nappe("26,30,78");
      ctx.globalAlpha = 0.5 * k;
      const pas = (((-derive % 2100) + 2100) % 2100) / 2100;
      ctx.drawImage(image, pas * 256, 0, (W / 2100) * 256, 128, 0, 60, W, 860);
      ctx.globalAlpha = 1;
    }

    return {
      forme: (ctx, genre, v) => FORMES[genre](ctx, v),
      arrive, foudre, tombe, brule, secousse, impacts, traces, person, ombres,
      tick(dt, m, map, eau, gel) { vole(dt, m, map); goutte(dt, eau, gel); },
      front(ctx, t) { lesGouttes(ctx); lesVolants(ctx); impacts(ctx, t); },
    };
  }

  window.WorldMeteoScene = { creer };
})();
