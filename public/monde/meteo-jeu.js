/* Kafmonde — la météo qui se joue : la tornade qui traverse la carte et emporte tout le monde, le parapluie qui fait planer dans
   la tempête, les flaques où l'on saute, le mur de sable qui avale le décor, les rideaux de pluie à l'horizon et les ombres que
   jettent les éclairs. meteo.js nous donne ses outils (creer) et nous appelle à chaque image.
   L'heure et le chemin de la tornade et du mur viennent du climat (climat.js) : les mêmes chez tous. */
(() => {
  "use strict";

  const Climat = window.WorldClimat, { hache, lisse } = Climat;
  const W = 1280, H = 720, TAU = Math.PI * 2, INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const SAUT = window.WorldPhysics.KEY.jump;
  const LARGE = 230;               // jusqu'où la tornade attire

  // o : { calme, phone, qualite, visible(ctx), sols(), chute(x, k), dansEau(x, y), flaques(), forme(ctx, genre, a), ouvert(p), abri(p), eau() }
  function creer(o) {
    let tor = null, mur = null, pied = NaN, chutes = null, debris = [], jets = [], ronds = [];
    let etats = new WeakMap(), pris = new Set();
    const etatDe = (p) => { let e = etats.get(p); if (!e) etats.set(p, (e = { pris: 0, libre: 0, etourdi: 0, sol: true, pas: 0, vy: 0, plane: 0 })); return e; };

    function arrive() {
      for (const p of pris) lache(p);
      tor = mur = chutes = null; pied = NaN; debris = []; jets = []; ronds = []; etats = new WeakMap(); pris = new Set();
    }
    function lache(p) { const e = etats.get(p); if (e) e.leve = null; pris.delete(p); p.windPivot = 0; p.windLean = 0; }

    // ---------- La tornade ----------

    // Son pied : le sol le plus bas (elle ne grimpe pas sur les îles), ou l'eau.
    function sousElle(x, map) {
      const { liste, allee } = o.sols();
      if (allee) return o.chute(x, 0.3);
      chutes ||= new Map();
      const i = Math.round(clamp(x, 0, W) / 8);
      if (chutes.has(i)) return chutes.get(i);
      let bas = NaN;
      for (const q of liste) if (i * 8 >= q.x1 && i * 8 <= q.x2) { const y = q.y1 + ((q.y2 - q.y1) * (i * 8 - q.x1)) / (q.x2 - q.x1); if (y < H - 4 && !(bas >= y)) bas = y; }
      const eau = (map.waters || []).find((w) => i * 8 > w.x1 && i * 8 < w.x2);
      if (eau && !(bas < eau.y)) bas = eau.y;
      chutes.set(i, bas);
      return bas;
    }

    function tourbillon(gens, dt, t, m, map) {
      const e = Climat.tornadeA(m.lieu, t);
      if (!e || map.drawsPeople || map.still) { if (tor) for (const p of [...pris]) lache(p); tor = null; pied = NaN; debris = []; return; }
      const sens = m.souffle < 0 ? -1 : 1, x = (sens > 0 ? lerp(-260, W + 260, e.k) : lerp(W + 260, -260, e.k)) + 70 * Math.sin(t * 0.7 + e.graine);
      const y = sousElle(x, map);
      if (Number.isFinite(y)) pied = Number.isFinite(pied) ? pied + (y - pied) * Math.min(1, dt * 5) : y;
      else if (!Number.isFinite(pied)) pied = 560;
      tor = { x, y: pied, sens, force: lisse(0, 0.07, e.k) * (1 - lisse(0.93, 1, e.k)), sable: m.region === "desert", graine: e.graine };
      if (!debris.length) {
        const genres = m.region === "desert" ? ["boule", "chapeau", "brindille", "papier"] : m.region === "montagne" ? ["brindille", "chaussette"] : ["feuille", "papier", "chaussette", "parapluie", "brindille", "chapeau"];
        for (let i = 0; i < (o.phone() ? 9 : 18); i += 1) debris.push({ genre: i === 7 ? "cochon" : genres[i % genres.length], u: 0.08 + 0.7 * hache(i, 501), v: 2.4 + 2.6 * hache(i, 502), a: TAU * hache(i, 503), couleur: ["#7fbf4d", "#d9a441", "#c9643b"][i % 3] });
      }
      for (const p of gens) emporte(p, etatDe(p), dt, t, map);
    }

    function emporte(p, e, dt, t, map) {
      const b = p.body, d = tor.x - b.x, pres = Math.abs(d);
      if (p.vanish) return;
      // Dans une carte en profondeur, on ne quitte pas l'allée : c'est le dessin seul qui s'envole, le même chez tous.
      if (o.sols().allee) {
        const k = lisse(150, 40, pres) * tor.force;
        if (k > 0.02 && !b.sit) {
          const a = t * 6.5 + (b.x % 7);
          e.leve = [Math.cos(a) * 62 * k + d * 0.5 * k, -170 * k + Math.sin(t * 5 + b.x) * 12 * k];
          tourne(p, a, k); e.etourdi = t + 3.5;
        } else { e.leve = null; if (pris.has(p)) lache(p); }
        return;
      }
      const libre = !b.sit && !b.swim && !b.climb && !b.gear && !b.sliding && !o.abri(p);
      // Chacun décolle chez lui ; les autres, on ne les fait tourner que lorsqu'ils ont vraiment quitté le sol.
      if (!e.pris && libre && t > e.libre && tor.force > 0.6 && pres < 62 && b.y > tor.y - 330 && b.y < tor.y + 70 && (p.isMe || !b.ground)) { e.pris = t; pris.add(p); if (p.isMe) window.WorldSound?.play?.("whoosh", { x: b.x }); }
      if (e.pris) {
        const age = t - e.pris;
        if (age < 0 || age > 2.7 || tor.force < 0.3 || b.swim || b.sit) {
          // Et hop : éjecté.
          if (age > 0.5) { const cote = hache(Math.round(e.pris), 505) < 0.5 ? -1 : 1; b.vx = cote * 430; b.vy = -420; b.ground = null; b.launched = b.time; }
          e.pris = 0; e.libre = t + 9; e.etourdi = t + 4.5; lache(p);
          return;
        }
        const a = age * 7.5, haut = tor.y - 60 - 210 * lisse(0, 1.8, age), but = tor.x + Math.cos(a) * (34 + 34 * lisse(0, 2, age));
        b.vx = clamp((but - b.x) * 9, -620, 620);
        b.vy = clamp((Math.max(70, haut) - b.y) * 5, -520, 300);
        b.ground = null; b.launched = b.time; b.air = 1;
        tourne(p, a, 1);
        return;
      }
      if (libre && pres < LARGE && (p.isMe || !b.ground)) b.vx += Math.sign(d) * (1 - pres / LARGE) * 1900 * tor.force * dt;
    }
    function tourne(p, a, k) {
      pris.add(p);
      p.windPivot = window.WorldArt.topOf(p) * 0.5;
      p.windLean = o.calme() ? Math.sin(a) * 0.3 * k : (((a % TAU) + TAU) % TAU) * k;
    }

    // Le contour de l'entonnoir à la hauteur u (0 au sol, 1 dans les nuages).
    function anneau(u, t) {
      const haut = tor.y - u * (tor.y + 40), f = tor.force;
      return { y: haut, r: (13 + 26 * u + 205 * u ** 2.6) * (0.25 + 0.75 * f), x: tor.x + Math.sin(t * 1.7 + u * 3.4) * 20 * (1 - u) * (u + 0.15) * 3 + Math.sin(t * 0.8 + u * 5) * 16 * u - tor.sens * 90 * u * u };
    }
    const teintes = () => (tor.sable ? ["#4f3120", "#7c5030", "#a8723f", "#efc88c"] : ["#3f4560", "#616a8a", "#8d97b6", "#c6cfe4"]);
    function entonnoir(ctx, t) {
      if (!tor) return;
      // Juste avant qu'on les dessine : app.js ramène ces décalages vers zéro à chaque image.
      for (const p of pris) { const l = etats.get(p)?.leve; if (l) [p.offsetX, p.offsetY] = l; }
      const [nuit, fonce, moyen, vif] = teintes(), n = o.phone() ? 22 : 36, d = new Path2D();
      const bords = Array.from({ length: n + 1 }, (_, i) => anneau(i / n, t));
      bords.forEach((b) => d.lineTo(b.x - b.r, b.y)); bords.slice().reverse().forEach((b) => d.lineTo(b.x + b.r, b.y)); d.closePath();
      ctx.save();
      ctx.lineJoin = ctx.lineCap = "round";
      objets(ctx, t, false);
      const g = ctx.createLinearGradient(tor.x - 90, 0, tor.x + 90, 0);
      g.addColorStop(0, fonce); g.addColorStop(0.42, moyen); g.addColorStop(1, nuit);
      ctx.globalAlpha = 0.9 * tor.force; ctx.fillStyle = g; ctx.fill(d);
      ctx.globalAlpha = 0.55 * tor.force; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); bords.forEach((b, i) => (i ? ctx.lineTo(b.x - b.r, b.y) : ctx.moveTo(b.x - b.r, b.y))); bords.forEach((b, i) => (i ? ctx.lineTo(b.x + b.r, b.y) : ctx.moveTo(b.x + b.r, b.y))); ctx.stroke();
      // Les stries qui montent en spirale.
      ctx.save(); ctx.clip(d);
      for (let i = 0; i < n * 1.4; i += 1) {
        const u = (i / (n * 1.4) + t * 0.09) % 1, b = anneau(u, t), a = t * (7 - 3 * u) + i * 2.4;
        ctx.globalAlpha = (0.35 + 0.4 * hache(i, 507)) * tor.force * Math.min(1, u * 8);
        ctx.strokeStyle = i % 3 ? (i % 2 ? vif : nuit) : moyen; ctx.lineWidth = 2 + 9 * u;
        ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 0.98, 5 + b.r * 0.2, -0.06 * tor.sens, a % TAU, (a % TAU) + 1.5 + 1.2 * hache(i, 508)); ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }
    function objets(ctx, t, devant) {
      for (const q of debris) {
        const a = q.a + t * q.v;
        if (Math.sin(a) > 0 !== devant) continue;
        const u = clamp(q.u + 0.06 * Math.sin(t * 0.9 + q.a)), b = anneau(u, t), r = b.r + 26 + 40 * q.u;
        ctx.save();
        ctx.globalAlpha = tor.force; ctx.translate(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r * 0.24); ctx.rotate(t * q.v * 1.6 + q.a); ctx.scale(0.8, 0.8);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = ctx.lineCap = "round";
        o.forme(ctx, q.genre, { a, couleur: q.couleur, g: 0, k: 1 });
        ctx.restore();
      }
    }
    // Devant les persos : la poussière du pied, un voile qui tourne, les objets de devant.
    function devantElle(ctx, t) {
      if (!tor) return;
      const [, fonce, moyen, vif] = teintes(), eau = o.dansEau(tor.x, tor.y);
      ctx.save();
      for (let i = 0; i < 20; i += 1) {
        const q = (t * 0.8 + hache(i, 511)) % 1, a = i * 2.4 + t * 5, r = 24 + 95 * q;
        ctx.globalAlpha = 0.5 * Math.sin(Math.PI * q) * tor.force; ctx.fillStyle = eau ? (i % 2 ? "#dff3ff" : "#9fd2f2") : i % 3 ? moyen : i % 2 ? fonce : vif;
        ctx.beginPath(); ctx.arc(tor.x + Math.cos(a) * r, tor.y + 4 + Math.sin(a) * r * 0.16 - 26 * q, 9 + 17 * q, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = vif; ctx.lineCap = "round";
      for (let i = 0; i < 9; i += 1) {
        const u = (i / 9 + t * 0.12) % 0.75, b = anneau(u, t), a = t * 6 + i * 2.1;
        ctx.globalAlpha = 0.4 * tor.force * Math.min(1, u * 7); ctx.lineWidth = 2 + 4 * u;
        ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r + 7, 6 + b.r * 0.2, 0, (a % Math.PI), (a % Math.PI) + 0.9); ctx.stroke();
      }
      objets(ctx, t, true);
      ctx.restore();
    }

    // ---------- Planer au parapluie ----------

    // Saut tenu, parapluie ouvert, assez de vent : on descend tout doucement ; les rafales font remonter.
    function plane(p, e, dt, m, map) {
      const b = p.body, fort = lisse(0.35, 0.6, m.p.vent);
      const oui = fort > 0.05 && !e.pris && o.ouvert(p) > 0.6 && b.k & SAUT && !b.ground && !b.swim && !b.climb && !b.gear && !o.sols().allee && !map.still && b.vy > -160;
      e.plane += ((oui ? 1 : 0) - e.plane) * Math.min(1, dt * 6);
      if (!oui) return;
      const monte = lisse(0.34, 0.7, m.rafale) * lisse(0.6, 0.95, m.p.vent) * lisse(70, 190, b.y);
      const but = lerp(95, -210, monte);
      // La gravité (physics.js, 2700) d'abord annulée, puis un peu plus ; trop vite vers le haut, elle fait le travail.
      if (b.vy > but) b.vy = Math.max(but, b.vy - 4300 * dt);
      b.vx = clamp(b.vx + m.souffle * 520 * dt, -330, 330);
      b.launched = b.time;
    }

    // ---------- Les flaques ----------

    function patauge(p, e, dt, t, gens) {
      const b = p.body, sol = Boolean(b.ground || b.aisle), tombe = sol && !e.sol && e.vy > 380;
      if (!sol) e.vy = Math.max(b.vy, 0);
      e.sol = sol;
      if (!sol || p.vanish || b.sit || b.swim) return;
      if (tombe) e.vy = 0;
      e.pas -= dt;
      const vite = Math.abs(b.vx) > 70;
      if (!tombe && (!vite || e.pas > 0)) return;
      const eau = o.eau();
      if (eau < 0.18) return;
      const f = o.flaques().find((q) => {
        const k = lisse(q.seuil, q.seuil + 0.35, eau);
        const dx = (b.x - q.x) / (q.r * (0.45 + 0.55 * k));
        const dy = (b.y - q.y) / (q.h * (0.5 + 0.5 * k) + 4);
        return eau > q.seuil + 0.08 && dx * dx + dy * dy < 1;
      });
      if (!f) return;
      e.pas = 0.17;
      const n = Math.round((tombe ? 24 : 7) * (0.5 + 0.5 * o.qualite()));
      for (let i = 0; i < n && jets.length < 160; i += 1) {
        const a = tombe ? -Math.PI * (0.12 + 0.76 * Math.random()) : -Math.PI / 2 - Math.sign(b.vx) * (0.3 + 0.6 * Math.random()), v = (tombe ? 190 : 90) + Math.random() * (tombe ? 250 : 130);
        jets.push({ x: b.x + (Math.random() - 0.5) * 18, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, bas: b.y + 3, r: 1.6 + Math.random() * (tombe ? 3.4 : 2) });
      }
      ronds.push({ x: b.x, y: f.y, r: tombe ? f.r * 1.1 : f.r * 0.55, at: t });
      if (tombe) {
        window.WorldSound?.play?.("splash", { x: b.x, y: b.y, vol: 0.4 });
        // Ceux d'à côté prennent tout.
        for (const q of gens) if (Math.abs(q.body.x - b.x) < 75 && Math.abs(q.body.y - b.y) < 40) { const s = window.WorldVivant?.of?.(q); if (s) { s.wet = Math.min(1, s.wet + (q === p ? 0.25 : 0.45)); s.shaken = false; s.dryFor = 0; } }
      }
    }
    function lesJets(ctx, t) {
      ctx.save();
      for (const r of ronds) {
        const q = (t - r.at) / 0.6;
        if (q < 0 || q > 1) continue;
        ctx.globalAlpha = 0.8 * (1 - q); ctx.strokeStyle = "#eaf7ff"; ctx.lineWidth = 2.4 * (1 - q) + 0.5;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, 5 + r.r * q, 1.5 + r.r * 0.16 * q, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 0.92; ctx.fillStyle = "#cfeaff"; ctx.strokeStyle = "rgba(48, 84, 150, .75)"; ctx.lineWidth = 1;
      for (const j of jets) {
        const a = Math.atan2(j.vy, j.vx), l = clamp(Math.hypot(j.vx, j.vy) / 190, 1, 2.2);
        ctx.beginPath(); ctx.ellipse(j.x, j.y, j.r * l, j.r / Math.sqrt(l), a, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // ---------- Le mur de sable ----------

    let bouffee = null;
    function bouffees() {
      if (bouffee) return bouffee;
      return (bouffee = [["#9c683d", "#c38a50"], ["#a9723f", "#cf9759"], ["#935f37", "#b98048"]].map(([ombre, clair]) => {
        // L'ombre, le clair, un éclat.
        const c = document.createElement("canvas"); c.width = c.height = 160;
        const g = c.getContext("2d"), rond = (x, y, r2, couleur) => { g.fillStyle = couleur; g.beginPath(); for (let i = 0; i <= 40; i += 1) { const q = (i / 40) * TAU, e = r2 * (1 + 0.05 * Math.sin(q * 5 + r2)); g.lineTo(x + Math.cos(q) * e, y + Math.sin(q) * e); } g.closePath(); g.fill(); };
        // De la poussière, pas des cailloux : le bord flou, les tons proches.
        rond(80, 80, 64, ombre);
        g.save(); g.globalCompositeOperation = "source-atop"; rond(72, 62, 50, clair); g.globalAlpha = 0.45; rond(66, 48, 27, "#eebf82"); g.restore();
        // Le flou : rapetissée puis étirée (ctx.filter manque sur les iPhone).
        const petit = document.createElement("canvas"); petit.width = petit.height = 20;
        const e = petit.getContext("2d"); e.imageSmoothingQuality = g.imageSmoothingQuality = "high"; e.drawImage(c, 0, 0, 20, 20);
        g.clearRect(0, 0, 160, 160); g.drawImage(petit, 0, 0, 160, 160);
        return c;
      }));
    }
    // Au loin : il monte derrière le décor, d'un bord à l'autre. (Peint sous le décor : le plus proche d'abord.)
    function murLoin(ctx, t) {
      if (!mur || mur.loin <= 0.01) return;
      const b = bouffees(), k = mur.loin, haut = lerp(500, 190, k);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 3);
      for (let rang = 0; rang < 4; rang += 1) for (let i = 0; i < 17; i += 1) {
        const r = 130 + 130 * hache(i, 520 + rang), x = i * 84 - 40 + Math.sin(t * 0.5 + i * 1.7 + rang) * 16, y = haut + (3 - rang) * 62 + 46 * hache(i, 530 + rang) + Math.sin(t * 0.7 + i) * 9;
        ctx.drawImage(b[(i + rang) % 3], x - r / 2, y - r / 2, r, r);
      }
      ctx.fillStyle = "#8a5a34"; ctx.fillRect(0, haut + 150, W, H);
      ctx.restore();
    }
    // Il passe : tout disparaît dedans, puis on y voit un peu mieux.
    function murDevant(ctx, t, sens) {
      if (!mur || mur.passe <= 0 || mur.passe >= 1) return;
      const b = bouffees(), long = 1000, bord = lerp(-140, W + long + 140, mur.passe), n = o.phone() ? 12 : 22;
      ctx.save();
      if (sens < 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      const g = ctx.createLinearGradient(bord - long, 0, bord, 0);
      g.addColorStop(0, "rgba(176, 118, 66, 0)"); g.addColorStop(0.55, "rgba(166, 108, 60, .8)"); g.addColorStop(0.93, "rgba(140, 90, 50, .95)"); g.addColorStop(1, "rgba(140, 90, 50, .95)");
      ctx.fillStyle = g; ctx.fillRect(bord - long, 0, long - 30, H);
      for (let rang = 2; rang >= 0; rang -= 1) for (let i = 0; i < n; i += 1) {
        const r = 130 + 190 * hache(i, 540 + rang) ** 1.5, y = (i / (n - 1)) * (H + 60) - 30, roule = Math.sin(t * 1.6 + i * 1.3 + rang * 2) * 16;
        const x = bord - rang * 62 + 46 * hache(i, 550 + rang) + roule - 90 * (1 - y / H);
        ctx.globalAlpha = 0.96; ctx.drawImage(b[(i + rang) % 3], x - r / 2, y - r / 2 + Math.cos(t * 1.6 + i) * 9, r, r);
      }
      ctx.restore();
    }

    // ---------- Les rideaux de pluie, à l'horizon ----------

    function rideaux(ctx, m, jour, derive) {
      const k = lisse(0.2, 0.6, m.p.pluie) * (1 - lisse(0.6, 1, m.p.brume));
      if (k < 0.03) return;
      const c = jour > 0.4 ? "52, 66, 104" : "10, 14, 36", penche = -m.souffle * 150;
      ctx.save();
      for (let i = 0; i < 4; i += 1) {
        const large = 190 + 170 * hache(i, 560), x = ((((hache(i, 561) * 1900 + derive * (0.7 + 0.5 * hache(i, 562))) % 1900) + 1900) % 1900) - 320;
        const g = ctx.createLinearGradient(x, 0, x + large, 0);
        g.addColorStop(0, `rgba(${c}, 0)`); g.addColorStop(0.35, `rgba(${c}, ${0.5 * k})`); g.addColorStop(0.6, `rgba(${c}, ${0.34 * k})`); g.addColorStop(1, `rgba(${c}, 0)`);
        ctx.fillStyle = g;
        ctx.save(); ctx.transform(1, 0, penche / 520, 1, 0, 0); ctx.fillRect(x, -20, large, 620); ctx.restore();
      }
      ctx.restore();
    }

    // ---------- Les ombres des éclairs ----------

    // L'éclair est derrière : les ombres viennent vers nous, à l'opposé de lui.
    function ombres(ctx, clair, gens) {
      if (!clair || clair.force < 0.12) return;
      ctx.save();
      ctx.fillStyle = "#0b0820";
      for (const p of gens) {
        const b = p.body;
        if (p.vanish || b.swim || !(b.ground || b.aisle)) continue;
        const h = window.WorldArt.topOf(p) * (p.depthScale || 1), biais = clamp((b.x - clair.x * W) / 420, -1.5, 1.5);
        ctx.save();
        ctx.globalAlpha = 0.5 * Math.min(1, clair.force);
        ctx.transform(1, 0, biais, 0.42, b.x, b.y);
        ctx.beginPath(); ctx.ellipse(0, h * 0.56, h * 0.3, h * 0.56, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Les étoiles de celui qui vient de se faire promener.
    function person(ctx, p, x, y, t) {
      const e = etats.get(p);
      if (!e || e.etourdi < t || e.pris || pris.has(p)) return;
      const h = window.WorldArt.topOf(p), k = clamp(e.etourdi - t);
      ctx.save();
      ctx.globalAlpha = k; ctx.fillStyle = "#ffe066"; ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineJoin = "round";
      for (let i = 0; i < 4; i += 1) {
        const a = t * 4 + (i * TAU) / 4, sx = x + Math.cos(a) * 24, sy = y - h - 7 + Math.sin(a) * 6;
        ctx.beginPath(); for (let j = 0; j < 10; j += 1) { const r = j % 2 ? 2.4 : 5.6, q = (j / 10) * TAU - Math.PI / 2; ctx.lineTo(sx + Math.cos(q) * r, sy + Math.sin(q) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    function tick(gens, dt, t, m, map) {
      mur = m.region === "desert" ? Climat.mur(m.lieu, t) : null;
      tourbillon(gens, dt, t, m, map);
      for (const p of gens) { const e = etatDe(p); plane(p, e, dt, m, map); if (!map.drawsPeople) patauge(p, e, dt, t, gens); }
      for (const j of jets) { j.vy += 900 * dt; j.x += j.vx * dt; j.y += j.vy * dt; }
      jets = jets.filter((j) => j.vy < 0 || j.y < j.bas);
      ronds = ronds.filter((r) => t - r.at < 0.6 && t >= r.at);
    }

    return {
      arrive, tick, person, ombres, rideaux, murLoin,
      derriere: entonnoir,
      front(ctx, t, m) { lesJets(ctx, t); devantElle(ctx, t); murDevant(ctx, t, m.souffle < 0 ? -1 : 1); },
      // Le sol vibre quand elle approche.
      secousse(t) { if (!tor || o.calme() || tor.x < -80 || tor.x > W + 80) return [0, 0]; const k = tor.force * 0.0016; return [Math.sin(t * 57) * k, Math.cos(t * 49) * k * 1.3]; },
      get pres() { return tor ? tor.force : 0; },
      occupe: (p) => pris.has(p),
    };
  }

  window.WorldMeteoJeu = { creer };
})();
