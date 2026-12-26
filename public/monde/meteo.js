/* Kafmonde — la météo qu'on voit : nuages, pluie, grêle, neige, blizzard, brouillard, sable, foudre, arc-en-ciel, aurore,
   flaques, neige qui tient, parapluies. Le temps qu'il fait vient de climat.js (le même chez tous) ; ici, on le dessine.

   Seulement dans les applis (Windows, APK, iPhone) : ACTIVE. Sur le site, tout reste comme avant. ?meteo=orage l'allume
   aussi dans un navigateur, pour essayer (les noms : WorldClimat.TEMPS).

   app.js nous appelle au bon moment de chaque image (paintScene) :
   - ground : flaques et neige tenue, derrière les persos ;    - person : le parapluie, avec son perso ;
   - veil : le décor s'assombrit, l'éclair l'illumine ;        - sky : ce qu'on voit dans le ciel (peint par-dessous) ;
   - front : ce qui tombe et ce qui voile, devant tout ;       - windows : la pluie derrière les vitres, dedans.
   Les nuages sont calculés par la carte graphique (WebGL) sur une petite toile, rafraîchie moins souvent que le jeu. Un
   téléphone en fait moins (qualite) ; « moins d'animations » (réglage de l'appareil) adoucit l'éclair et calme le reste. */
(() => {
  "use strict";

  const Climat = window.WorldClimat;
  const { hache, onde, lisse } = Climat;
  const W = 1280, H = 720, TAU = Math.PI * 2;
  const INK = "#1f1226";
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const mod = (a, n) => ((a % n) + n) % n;
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const phone = () => Boolean(window.MondeMobile?.phone);

  // L'appli Windows (appli-detect.js) ; ou le Kafmonde ouvert dans l'app Immigré Prod (kafmonde-app.js : un cadre sur sa page).
  const ACTIVE = (() => {
    if (document.documentElement.classList.contains("kafapp") || Climat.force) return true;
    try { return window.parent !== window && Boolean(window.parent.ImmigreKafmondeAudio); } catch { return false; }
  })();

  // Ces cartes font déjà tomber leur neige ; les Pistes dessinent tout leur temps elles-mêmes (maps/piste.js, avec notre climat).
  const DEJA_NEIGE = new Set(["station", "lac", "telesiege"]);
  const SEULE = new Set(["piste"]);
  // Elles penchent déjà leurs persos dans le vent, ou les tiennent assis.
  const PENCHE = new Set(["sahara", "sommet", "piste", "lac", "telesiege", "station"]);
  const MONTAGNE = new Set(["lac", "piste", "sommet", "station", "telesiege", "pistes"]);

  let options = {};
  let map = null, mapId = "", t = 0, vu = 0;
  let m = null, sol = { eau: 0, neige: 0, glace: 0, sable: 0 };
  let clair = null;          // l'éclair en cours : { x, loin, graine, force }
  let coule = 0, pousse = 0; // le chemin fait par la pluie et la neige (vers le bas, avec le vent)
  // Défilement du ciel et de ses ombres, indépendant de la vitesse des particules.
  const vitesseNuages = (meteo) => (0.004 + 0.02 * meteo.p.vent) / 3 * (meteo.souffle < 0 ? -1 : 1);
  let pousseNuage = 0;
  let gens = [];

  // Ne pas confondre une rotation ou un retour d’arrière-plan avec une baisse durable.
  // Sous 23 Hz, alléger uniquement le dessin. Attendre plusieurs secondes fluides avant de réessayer.
  let leger = false, dernier = 0, duree = 0, images = 0, reprise = 0;
  function cadence(now) {
    const dt = now - dernier;
    dernier = now;
    if (dt <= 0 || dt > 400 || document.hidden) { duree = images = reprise = 0; return; }
    duree += dt;
    images += 1;
    if (duree < 1500) return;
    const hz = images * 1000 / duree;
    if (hz < 23) leger = true;
    reprise = leger && hz > 28 ? reprise + 1 : 0;
    if (reprise >= 4) { leger = false; reprise = 0; }
    duree = images = 0;
  }
  const qualite = () => phone() ? (leger ? 0.2 : options.lite?.() ? 0.28 : 0.48) : options.lite?.() ? 0.6 : 1;
  const visible = (ctx) => {
    const view = window.kafView;
    if (!view || !view.layers.has(ctx.canvas)) return [0, W];
    const k = ctx.getTransform();
    return k.a > 0 ? [(view.x0 - k.e) / k.a, (view.x1 - k.e) / k.a] : [0, W];
  };
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const dehors = () => ACTIVE && m && map && !map.indoor;

  // Ce que le temps fait au décor et aux persos (meteo-scene.js), et l'étage de cinéma (meteo-fx.js).
  const Scene = window.WorldMeteoScene.creer({
    calme: () => calme.matches, phone, qualite, visible,
    chute: (x, k) => chute(x, k), sols: () => lesSols(), nappe: (c) => nappe(c), dansEau: (x, y) => dansEau(x, y),
    abri: (p) => etatDe(p).abri,
  });
  // Ce qu'on peut jouer : la tornade, le parapluie qui plane, les flaques, le mur de sable (meteo-jeu.js).
  const Jeu = window.WorldMeteoJeu.creer({
    calme: () => calme.matches, phone, qualite, visible,
    chute: (x, k) => chute(x, k), sols: () => lesSols(), dansEau: (x, y) => dansEau(x, y), flaques: () => (sol.glace > 0.4 || sol.neige > 0.5 ? [] : lesFlaques()),
    forme: Scene.forme, ouvert: (p) => etatDe(p).ouvert, abri: (p) => etatDe(p).abri, eau: () => sol.eau,
  });
  const Fx = window.WorldMeteoFx;
  let essai = null;          // un aperçu en cours (apercu) : ni persos, ni effets du lieu où l'on est
  const seule = () => !essai && SEULE.has(mapId);
  let cinema = false;        // l'image d'avant est passée par meteo-fx.js : ses gouttes remplacent les nôtres

  // ---------- À chaque image ----------

  function tick(people, dt, now, heure, id, carte) {
    if (!ACTIVE || !carte) return;
    if (id !== mapId || carte !== map) arrive(id, carte);
    if (phone()) cadence(now);
    t = heure;
    gens = people;
    // Le climat bouge lentement : dix fois par seconde suffit.
    if (now - vu > 100 || !m) {
      vu = now;
      m = Climat.a(id, t);
      sol = Climat.sol(id, t);
      foudre();
      window.WorldSound?.meteo?.({
        pluie: m.p.pluie, grele: m.p.grele, neige: m.p.neige, sable: m.p.sable, vent: Math.min(1.3, Math.abs(m.souffle) + 0.6 * Jeu.pres), rafale: Math.max(m.rafale, Jeu.pres), dedans: Boolean(carte.indoor),
        profond: carte.indoor && !["kafe", "chalet", "saloon", "sherif", "qg", "studio", "kafkuisine", "supermarche"].includes(id),
      });
    }
    lueur();
    const pas = Math.min(dt, 0.1) * (calme.matches ? 0.45 : 1);
    coule += pas;
    pousse += pas * m.souffle;
    pousseNuage += pas * vitesseNuages(m);
    if (carte.indoor) { for (const p of people) redresse(p); return; }
    for (const p of people) vis(p, dt, now);
    if (!SEULE.has(id)) { Scene.foudre(eclairs, people, t, carte, people.find((p) => p.isMe)); Scene.tick(pas, m, carte, sol.eau, sol.glace); Jeu.tick(people, Math.min(dt, 0.1), t, m, carte); }
    eclabousse(pas, now);
    grelons(pas);
  }

  function arrive(id, carte) {
    for (const p of gens) redresse(p);
    map = carte; mapId = id; m = null;
    gouttes = []; billes = [];
    sols = null; flaques = null; cielA = -Infinity;
    Scene.arrive();
    Jeu.arrive();
  }

  // ---------- La foudre ----------

  const entendus = new Set();
  let eclairs = [];
  function foudre() {
    eclairs = m.p.orage > 0.02 ? Climat.eclairs(mapId, t) : eclairs.filter((e) => t - e.at < 24);
    for (const e of eclairs) {
      const retard = t - e.at - e.loin / 0.34;
      if (retard < 0 || retard > 1.5 || entendus.has(e.at)) continue;
      entendus.add(e.at);
      if (entendus.size > 80) entendus.delete(entendus.values().next().value);
      window.WorldSound?.tonnerre?.(e.loin, e.x * W, Boolean(map?.indoor));
      // Tout près : le téléphone le sent.
      if (e.loin < 1.6 && phone()) try { navigator.vibrate?.(e.loin < 0.7 ? [70, 40, 160] : [90]); } catch {}
    }
  }
  function lueur() {
    clair = null;
    for (const e of eclairs) {
      const age = t - e.at;
      if (age < 0 || age > 0.55) continue;
      // Deux ou trois lueurs, qui montent et retombent en douceur.
      // « Moins d'animations » : une seule lueur, faible et lente, sans rien qui clignote.
      const force = calme.matches ? 0.4 * Math.sin((Math.PI * age) / 0.55) : Math.exp(-(((age - 0.05) / 0.05) ** 2)) + 0.6 * Math.exp(-(((age - 0.21) / 0.05) ** 2)) + 0.25 * Math.exp(-(((age - 0.36) / 0.07) ** 2));
      clair = { ...e, age, force: Math.min(1, force) * lerp(1, 0.4, clamp(e.loin / 5)) };
    }
  }

  // ---------- Les sols ----------

  // Là où tombe la pluie : le sol le plus haut à cette abscisse ; dans une carte en profondeur, n'importe où sur l'allée.
  let sols = null;
  const plat = (s) => Number.isFinite(s.x1) && Number.isFinite(s.y1) && Number.isFinite(s.y2) && !(s.move || s.hidden || s.hold) && s.x2 > s.x1;
  const hauteur = (s, x) => s.y1 + (s.y2 - s.y1) * ((x - s.x1) / (s.x2 - s.x1));
  function lesSols() {
    if (sols) return sols;
    const liste = (map.surfaces || []).filter(plat);
    const haut = new Float32Array(W / 8 + 1).fill(NaN);
    for (const s of liste) for (let i = Math.max(0, Math.ceil(s.x1 / 8)); i <= Math.min(W / 8, Math.floor(s.x2 / 8)); i += 1) {
      const y = hauteur(s, i * 8);
      if (y > 40 && y < H && !(haut[i] <= y)) haut[i] = y;
    }
    const allee = map.depth ? (map.climbs || []).find((z) => z.walk && Number.isFinite(z.y1)) : null;
    return (sols = { liste, haut, allee });
  }
  function fondAllee(z, x) {
    const b = typeof z.back === "function" ? z.back(x) : z.back;
    return clamp(Number.isFinite(b) ? b : z.y1, z.y1, z.y2);
  }
  // k (0 à 1) : où, dans la profondeur de l'allée ; sans lui, au hasard.
  function chute(x, k = Math.sqrt(Math.random())) {
    const s = lesSols();
    if (s.allee) { const y = fondAllee(s.allee, x); return lerp(y, s.allee.y2, k); }
    return s.haut[Math.round(clamp(x, 0, W) / 8)];
  }
  const dansEau = (x, y) => (map.waters || []).some((w) => x > w.x1 && x < w.x2 && y > w.y - 6);
  // À l'abri : un sol (un toit, un balcon) juste au-dessus de la tête. Plus haut (un rempart, une île), la pluie passe devant.
  function abrite(x, y) {
    const s = lesSols();
    return !s.allee && s.liste.some((q) => { const h = y - hauteur(q, x); return x > q.x1 && x < q.x2 && h > 78 && h < 150; });
  }

  // ---------- Les persos ----------

  const etats = new WeakMap();
  const etatDe = (p) => { let e = etats.get(p); if (!e) etats.set(p, (e = { ouvert: 0, veut: false, abri: false, vuA: 0, penche: 0, graine: graine(p.id) })); return e; };
  const graine = (id) => { let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const xDe = (p) => p.body.x + (p.offsetX || 0);
  const yDe = (p) => p.body.y + (p.offsetY || 0) + (p.sink || 0);

  function redresse(p) {
    const e = etats.get(p);
    if (!e) return;
    if (e.penche) { e.penche = 0; p.windLean = 0; }
    e.ouvert = 0;
  }
  function vis(p, dt, now) {
    const e = etatDe(p), { body } = p;
    if (now - e.vuA > 250) {
      e.vuA = now;
      e.abri = abrite(body.x, body.y);
      const libre = !p.vanish && !body.swim && !body.gear && !body.sliding && !(body.climb && !body.aisle) && !body.dance && !p.drink && !p.gesture && !p.windPivot && !map.drawsPeople && !Scene.brule(p, t);
      const arrose = Math.max(m.p.pluie, m.p.grele);
      // Il s'ouvre quand il pleut vraiment, se ferme quand ça s'arrête ; pas au moindre changement.
      e.veut = libre && !e.abri && arrose > (e.veut ? 0.14 : 0.3);
      // Sous le parapluie d'à côté, on garde le sien fermé (le même chez tous : le plus petit numéro le tient).
      e.partage = null;
      if (e.veut) for (const q of gens) {
        const f = q !== p && etats.get(q);
        if (f && f.veut && !f.partage && f.graine < e.graine && Math.abs(q.body.x - body.x) < 40 && Math.abs(q.body.y - body.y) < 24) { e.partage = q; break; }
      }
    }
    const cible = e.veut && !e.partage ? 1 : 0;
    e.ouvert += (cible - e.ouvert) * Math.min(1, dt * 7);
    if (e.ouvert < 0.01) e.ouvert = 0;
    // Sans rien sur la tête, on est trempé en dix secondes (la suite, les gouttes, la secousse : vivant.js).
    const s = window.WorldVivant?.of?.(p);
    if (s && !e.abri && mapId !== "lac") {
      const force = m.p.pluie * (e.veut ? (m.p.vent > 0.7 ? 0.35 : 0) : 1);
      if (force > 0.1) { s.wet = Math.min(1, s.wet + dt * (force / 9 + 1 / 26)); s.shaken = false; s.dryFor = 0; }
    }
    if (!PENCHE.has(mapId) && !Jeu.occupe(p)) {
      const fort = lisse(0.45, 0.95, Math.abs(m.souffle)) * (e.abri || body.sit || body.swim || body.climb ? 0 : 1);
      // Face au vent, on se penche dedans ; un téléphone garde ses persos tout faits, sauf en pleine tempête.
      const vers = fort > (phone() ? 0.5 : 0.02) ? -Math.sign(m.souffle) * (0.05 + 0.1 * fort) + Math.sin(now / 90 + (e.graine % 7)) * 0.012 * fort : 0;
      e.penche += (vers - e.penche) * Math.min(1, dt * 4);
      if (Math.abs(e.penche) < 0.002) { if (p.windLean && !vers) p.windLean = 0; e.penche = 0; } else p.windLean = e.penche;
    }
  }
  // Le vent d'une vraie tempête pousse (physics.js) : le même calcul chez tous, avec l'heure commune.
  let poussee = { id: "", n: -1, v: 0 };
  function push(carte, heure) {
    if (!ACTIVE || !carte || carte.indoor || carte.wind || carte.still) return 0;
    const n = Math.floor(heure * 5);
    if (poussee.id !== carte.id || poussee.n !== n) {
      const { p, souffle } = Climat.a(carte.id, n / 5);
      poussee = { id: carte.id, n, v: 46 * souffle * lisse(0.6, 1, p.vent) };
    }
    return poussee.v;
  }

  const TOILES = [["#e5405f", "#ff8fa2"], ["#2f7de1", "#8fc4ff"], ["#ffcf3f", "#fff0a8"], ["#8546ba", "#ce9bf0"], ["#25a77c", "#8fe6c2"], ["#ff8a3c", "#ffd0a0"], ["#3a3550", "#8f88ad"]];
  function person(ctx, p, x, y, now, dessine) {
    if (!dehors()) return;
    if (dessine && !SEULE.has(mapId)) { Scene.person(ctx, p, x, y, t, dessine); Jeu.person(ctx, p, x, y, t); }
    const e = etats.get(p);
    if (!e || e.ouvert < 0.02) return;
    const taille = window.WorldArt.topOf(p), k = e.ouvert;
    const cote = (p.anim?.turn ?? 1) >= 0 ? 1 : -1;
    // Une grosse rafale le retourne.
    const envers = m.p.vent > 0.85 && m.rafale > 0.72 && hache(Math.floor(t / 3), e.graine) < 0.45;
    const [fonce, vif] = TOILES[e.graine % TOILES.length];
    ctx.save();
    ctx.translate(x + cote * 11, y - taille * 0.42);
    ctx.rotate(-m.souffle * 0.22 + (p.windLean || 0) + Math.sin(now / 420 + e.graine) * 0.03);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = INK;
    const h = taille * 0.58 + 20, r = 33 * (0.15 + 0.85 * k), f = 17 * (envers ? -0.7 : 1);
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -h - 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(-3.4, 8, 3.4, 0, Math.PI); ctx.stroke();
    ctx.translate(0, -h);
    // La toile : quatre pans, festonnés en bas.
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i += 1) {
      const a = -r + (i * r) / 2, b = a + r / 2;
      ctx.beginPath();
      ctx.moveTo(0, -f);
      ctx.quadraticCurveTo(a * 0.92, -f * 0.95, a, 4);
      ctx.quadraticCurveTo((a + b) / 2, envers ? 6 : -1.5, b, 4);
      ctx.quadraticCurveTo(b * 0.92, -f * 0.95, 0, -f);
      ctx.fillStyle = i % 2 ? vif : fonce;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Ce qui tombe ----------

  // Trois profondeurs : loin (fin, pâle), au milieu, tout près.
  const grains = (n, sel) => Array.from({ length: n }, (_, i) => ({ x: hache(i, sel), y: hache(i, sel + 1), v: 0.8 + 0.4 * hache(i, sel + 2), g: hache(i, sel + 3), rang: hache(i, sel + 4) }));
  const PLUIE = [
    { liste: grains(190, 100), vite: 760, long: 15, large: 0.9, alpha: 0.3 },
    { liste: grains(130, 110), vite: 1050, long: 25, large: 1.4, alpha: 0.38 },
    { liste: grains(38, 120), vite: 1500, long: 46, large: 2.1, alpha: 0.3 },
  ];
  const NEIGE = [
    { liste: grains(210, 200), vite: 26, r: 1.5, alpha: 0.65, tire: 190 },
    { liste: grains(150, 210), vite: 46, r: 2.6, alpha: 0.88, tire: 290 },
    { liste: grains(52, 220), vite: 82, r: 4.6, alpha: 0.95, tire: 430 },
    { liste: grains(10, 230), vite: 130, r: 13, alpha: 0.3, tire: 640 },
  ];

  function pluie(ctx, force, lumiere, box = null) {
    if (force < 0.03) return;
    const [g, d] = box ? [box.x, box.x + box.w] : visible(ctx);
    const q = qualite(), x0 = box ? box.x : 0, y0 = box ? box.y : 0, w = box ? box.w : W, h = box ? box.h : H;
    const pente = m.souffle * 0.62;
    ctx.lineCap = "butt";
    ctx.strokeStyle = lumiere > 0.45 ? "#eaf4ff" : "#a9c0ea";
    PLUIE.forEach((c, i) => {
      if (box && i === 2) return;
      const n = c.liste.length * q * (box ? 0.35 : 1);
      ctx.globalAlpha = Math.min(1, c.alpha * (0.55 + 0.45 * force) * (essai ? 1.8 : 1));
      ctx.lineWidth = c.large * (essai?.gros || 1);
      ctx.beginPath();
      for (let j = 0; j < n; j += 1) {
        const o = c.liste[j];
        if (o.rang > force * 1.05) continue;
        const chemin = o.y * (h + 80) + coule * c.vite * o.v;
        const y = y0 + mod(chemin, h + 80) - 50;
        // Chaque passage recommence ailleurs : sinon les mêmes gouttes reviennent aux mêmes places.
        const tour = Math.floor(chemin / (h + 80));
        const x = x0 + mod(o.x * (w + 120) + tour * 211.7 + (y - y0) * pente, w + 120) - 60;
        if (x < g - 40 || x > d + 40) continue;
        const long = c.long * o.v * (box ? 0.6 : 1);
        ctx.moveTo(x, y);
        ctx.lineTo(x - long * pente, y - long);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  let flocon = null;
  function leFlocon() {
    if (flocon) return flocon;
    flocon = toile(32, 32);
    const g = flocon.getContext("2d"), d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    d.addColorStop(0, "rgba(255,255,255,1)"); d.addColorStop(0.42, "rgba(255,255,255,.95)"); d.addColorStop(0.7, "rgba(226,238,255,.4)"); d.addColorStop(1, "rgba(220,234,255,0)");
    g.fillStyle = d; g.fillRect(0, 0, 32, 32);
    return flocon;
  }
  function neige(ctx, force, lumiere, box = null) {
    if (force < 0.02) return;
    const [g, d] = box ? [box.x, box.x + box.w] : visible(ctx);
    const q = qualite(), x0 = box ? box.x : 0, y0 = box ? box.y : 0, w = box ? box.w : W, h = box ? box.h : H;
    const image = leFlocon(), fort = lisse(0.6, 1, m.p.vent);
    NEIGE.forEach((c, i) => {
      if (box && i > 1) return;
      const n = c.liste.length * (i === 3 ? 1 : q) * (box ? 0.3 : 1);
      ctx.globalAlpha = c.alpha * (0.72 + 0.28 * lumiere);
      for (let j = 0; j < n; j += 1) {
        const o = c.liste[j];
        if (o.rang > force * 1.05) continue;
        const y = y0 + mod(o.y * (h + 60) + coule * c.vite * o.v * (1 + 1.6 * fort), h + 60) - 30;
        const x = x0 + mod(o.x * (w + 80) + pousse * c.tire * o.v * (1 + fort) + Math.sin(coule * (0.5 + o.g) + o.g * 40) * (5 + 9 * o.g), w + 80) - 40;
        if (x < g - 20 || x > d + 20) continue;
        const r = c.r * (0.7 + 0.6 * o.g) * (box ? 0.7 : 1) * (essai && i < 3 ? essai.gros * 0.8 : 1);
        ctx.drawImage(image, x - r, y - r, r * 2, r * 2);
      }
    });
    // Le blizzard : des traînées à l'horizontale.
    if (fort > 0.05 && !box) {
      ctx.globalAlpha = 0.62 * fort;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let j = 0; j < 130 * q; j += 1) {
        const o = PLUIE[0].liste[j];
        if (o.rang > fort * force) continue;
        const x = mod(o.x * (W + 80) + pousse * 1250 * o.v, W + 80) - 40, y = mod(o.y * H + coule * 120 * o.v, H);
        if (x < g - 40 || x > d + 40) continue;
        const long = (12 + 20 * o.g) * Math.sign(m.souffle || 1);
        ctx.moveTo(x, y); ctx.lineTo(x - long, y - Math.abs(long) * 0.12);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Les gouttes qui s'écrasent : une petite couronne au sol, un rond sur l'eau.
  let gouttes = [], reste = 0;
  function eclabousse(dt, now) {
    gouttes = gouttes.filter((g) => now - g.at < g.vie);
    if (m.p.pluie < 0.08 || map.drawsPeople) return;
    reste += dt * 150 * m.p.pluie * qualite();
    while (reste > 1) {
      reste -= 1;
      if (gouttes.length > 70) continue;
      const x = Math.random() * W;
      const eau = (map.waters || []).find((w) => x > w.x1 && x < w.x2);
      const y = eau ? eau.y + 3 + Math.random() * Math.min(60, Math.max(0, (eau.bottom || eau.y + 30) - eau.y) * 0.3) : chute(x);
      if (Number.isFinite(y)) gouttes.push({ x, y, at: now, vie: eau ? 520 : 210, eau: Boolean(eau), r: (0.7 + Math.random() * 0.6) * (map.depth ? 0.55 + 0.6 * clamp((y - 380) / 320) : 1) });
    }
  }
  function lesGouttes(ctx, now) {
    if (!gouttes.length) return;
    const [g, d] = visible(ctx);
    ctx.strokeStyle = "#eef7ff";
    ctx.lineWidth = 1.2;
    ctx.lineCap = "round";
    for (const o of gouttes) {
      if (o.x < g || o.x > d) continue;
      const k = clamp((now - o.at) / o.vie);
      ctx.globalAlpha = (o.eau ? 0.5 : 0.75) * (1 - k);
      ctx.beginPath();
      if (o.eau) ctx.ellipse(o.x, o.y, 2 + 12 * k * o.r, 0.8 + 3 * k * o.r, 0, 0, TAU);
      else for (const s of [-1, 0, 1]) {
        const a = s * (2 + 6 * k) * o.r, b = (3 + 7 * Math.sin(Math.PI * Math.min(1, k + 0.2))) * o.r * (s ? 0.75 : 1);
        ctx.moveTo(o.x + a * 0.55, o.y - b * 0.4); ctx.lineTo(o.x + a, o.y - b);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Les grêlons : ils tombent, rebondissent deux fois, roulent et fondent.
  let billes = [], resteG = 0;
  function grelons(dt) {
    for (const b of billes) {
      b.age += dt;
      b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.vy > 0 && b.y > b.sol) { b.y = b.sol; b.vy = b.bonds < 3 ? -b.vy * 0.34 : 0; b.vx = b.vx * 0.5 + (Math.random() - 0.5) * 60; b.bonds += 1; if (b.bonds > 3) b.vx = 0; }
    }
    billes = billes.filter((b) => b.age < 2.6);
    if (m.p.grele < 0.08 || map.drawsPeople) return;
    resteG += dt * 75 * m.p.grele * qualite();
    while (resteG > 1) {
      resteG -= 1;
      const x = Math.random() * W, y = chute(x);
      if (!Number.isFinite(y) || dansEau(x, y) || billes.length > 150) continue;
      const pente = m.souffle * 200;
      billes.push({ x: x - pente * 0.6, y: y - 620, vx: pente, vy: 620, sol: y - 1, r: 1.8 + Math.random() * 2, bonds: 0, age: 0 });
    }
  }
  function laGrele(ctx) {
    if (!billes.length) return;
    ctx.fillStyle = "#f4fbff";
    ctx.strokeStyle = "rgba(70, 96, 150, .75)";
    ctx.lineWidth = 0.9;
    for (const b of billes) {
      ctx.globalAlpha = clamp((2.6 - b.age) * 2);
      ctx.beginPath(); ctx.arc(b.x, b.y - b.r, b.r, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- La brume et le sable : un nuage de bruit qui se répète, fait une fois, qui glisse sur trois rangs ----------

  const brumes = {};
  function nappe(couleur) {
    if (brumes[couleur]) return brumes[couleur];
    const w = 256, h = 128, c = toile(w, h), g = c.getContext("2d"), image = g.createImageData(w, h);
    const [r, v, b] = couleur.split(",").map(Number);
    const bruit = (x, y, px, py, sel) => {
      const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, s = f * f * (3 - 2 * f), u = e * e * (3 - 2 * e);
      const q = (a, d) => hache(mod(a, px) + mod(d, py) * 977, sel);
      return lerp(lerp(q(i, j), q(i + 1, j), s), lerp(q(i, j + 1), q(i + 1, j + 1), s), u);
    };
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      let n = 0, a = 0.52;
      for (let o = 0; o < 4; o += 1) { const p = 3 << o; n += a * bruit((x / w) * p, (y / h) * p, p, p, 300 + o); a *= 0.5; }
      const k = (y * w + x) * 4;
      image.data[k] = r; image.data[k + 1] = v; image.data[k + 2] = b;
      // En haut et en bas, elle s'efface : pas de bord net.
      image.data[k + 3] = 255 * lisse(0.3, 0.78, n) * Math.sin((Math.PI * (y + 0.5)) / h) ** 0.7;
    }
    // Trois fois de suite : on y découpe une seule fenêtre, sans couture entre deux morceaux.
    c.width = w * 3;
    for (let i = 0; i < 3; i += 1) g.putImageData(image, i * w, 0);
    return (brumes[couleur] = c);
  }
  function glisse(ctx, image, y, h, vite, alpha, large) {
    if (alpha < 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(image, (mod(-vite, large) / large) * 256, 0, (W / large) * 256, 128, 0, y, W, h);
  }
  function brume(ctx, force, lumiere) {
    if (force < 0.02) return;
    const teinte = lumiere > 0.5 ? "232,238,250" : lumiere > 0.15 ? "168,176,206" : "92,102,142";
    // Par pluie légère, une seule passe suffit sur téléphone.
    if (phone() && (leger || force < 0.25)) {
      ctx.fillStyle = `rgba(${teinte}, ${force * 0.62})`;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const image = nappe(teinte), derive = pousse * 60 + coule * 9;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(${teinte}, ${0.34 * force})`); g.addColorStop(0.55, `rgba(${teinte}, ${0.5 * force})`); g.addColorStop(1, `rgba(${teinte}, ${0.24 * force})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    glisse(ctx, image, 130, 330, derive * 0.5, 0.75 * force, 1500);
    if (!phone() || !options.lite?.()) glisse(ctx, image, 300, 330, derive + 400, 0.8 * force, 1150);
    if (!phone()) glisse(ctx, image, 470, 300, derive * 1.8 + 150, 0.62 * force, 900);
    ctx.globalAlpha = 1;
  }
  function sable(ctx, force) {
    if (force < 0.02) return;
    const image = nappe("226,160,84"), vent = pousse * 520;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(214, 142, 66, ${0.42 * force})`); g.addColorStop(1, `rgba(232, 176, 104, ${0.3 * force})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    glisse(ctx, image, -40, 460, vent * 0.6, 0.62 * force, 1300);
    glisse(ctx, image, 240, 480, vent + 300, 0.78 * force, 1000);
    // Des grains qui filent au ras de l'image.
    const [a, b] = visible(ctx);
    ctx.globalAlpha = 0.55 * force;
    ctx.strokeStyle = "#ffe2ac";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let j = 0; j < 150 * qualite(); j += 1) {
      const o = PLUIE[0].liste[j];
      if (o.rang > force) continue;
      const x = mod(o.x * (W + 60) + pousse * 1350 * o.v, W + 60) - 30, y = 120 + mod(o.y * 600 + Math.sin(coule * 2 + o.g * 30) * 14, 600);
      if (x < a - 20 || x > b + 20) continue;
      ctx.moveTo(x, y); ctx.lineTo(x - (6 + 16 * o.g) * Math.sign(m.souffle || 1), y + 1);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // ---------- Le sol : les flaques et la neige qui tient ----------

  let flaques = null;
  function lesFlaques() {
    if (flaques) return flaques;
    flaques = [];
    // Emplacements choisis sur le dessin de chaque carte. Aucun placement
    // implicite sur les toits, le sable ou les cartes sans sol adapté.
    if (!map.puddles || map.indoor || map.drawsPeople) return flaques;
    const { liste, allee } = lesSols();
    const terre = liste.filter((q) => q.solid && !q.seat && !q.stairs && !q.glide && !q.slip && !q.ice && !q.bounce);
    const solA = (x) => {
      const q = terre.find((q) => x >= q.x1 && x <= q.x2);
      return q ? hauteur(q, x) : NaN;
    };
    for (const [i, place] of map.puddles.entries()) {
      const { x, r } = place, h = r * (allee ? 0.17 : 0.14);
      const y = allee ? place.y : solA(x) + 3;
      // Le contour ondulé peut dépasser le rayon de 19 %.
      const bord = r * 1.2, haut = h * 1.2;
      if (!(r > 0 && x >= bord && x <= W - bord && y >= haut && y <= H - haut)) continue;
      if (map.waters?.some((w) => x + bord >= w.x1 && x - bord <= w.x2 && y + haut >= w.y - 6)) continue;
      if (flaques.some((f) => Math.abs(x - f.x) < 1.2 * (r + f.r) && Math.abs(y - f.y) < 1.2 * (h + f.h))) continue;
      let libre = true;
      for (let j = -10; j <= 10; j += 1) {
        const u = x + bord * j / 10;
        if (allee) {
          if (u < allee.x1 || u > allee.x2 || y + haut > allee.y2 || y - haut < fondAllee(allee, u)) libre = false;
        } else if (!(Math.abs(solA(u) + 3 - y) <= 4) || abrite(u, y)) libre = false;
        if (!libre) break;
      }
      if (libre) flaques.push({ x, y, r, h, seuil: 0.15 + 0.55 * hache(i + 1, 401), graine: hache(i + 1, 402) });
    }
    return flaques;
  }

  // L'image finie : elle passe par l'étage de cinéma, puis on en garde une petite copie, ce que reflètent les flaques et ce que déforment les gouttes (Windows, Qualité).
  let miroir = null, miroirA = 0;
  function capture(canvas, now) {
    cinema = false;
    if (!ACTIVE || !m || phone() || options.lite?.() || !canvas.width) return;
    if (dehors() && !SEULE.has(mapId)) {
      const S = window.WorldSky.state(), { p } = m, k = clamp(canvas.width / (W * (canvas.height / H)));
      const plein = S.light * (1 - lisse(0.1, 0.5, p.gris));
      const feu = clair && clair.loin < 4.5 ? clair.force : 0;
      cinema = Fx.rendre(canvas, {
        t: coule % 1000, pluie: lisse(0.2, 0.9, p.pluie), chaud: Math.max(p.chaud, (m.temperature > 27 ? 0.4 : 0)) * lisse(0.2, 0.7, S.light), sable: p.sable, gris: p.gris * (1 - p.neige * 0.7),
        givre: lisse(0.35, 1, p.neige) * (0.5 + 0.5 * p.vent), nuit: 1 - S.light, eclair: feu * k,
        rayons: plein * (0.3 + 0.55 * lisse(0.15, 0.5, p.nuage) + 0.5 * S.warm), halo: (1 - S.light) * Math.max(p.brume, p.pluie * 0.8, p.neige * 0.55, sol.eau * 0.4) * 1.5,
        soleil: feu > 0.05 ? [clair.x, 0.12] : [S.sun.x / W, S.sun.y / H], secousse: Scene.secousse(t).map((v, i) => v + Jeu.secousse(t)[i]),
      }, now);
    }
    if (!dehors() || (sol.eau < 0.12 && m.p.pluie < 0.5) || now - miroirA < 32) return;
    miroirA = now;
    miroir ||= toile(640, 360);
    miroir.getContext("2d").drawImage(canvas, 0, 0, 640, 360);
  }

  // Dans une carte en profondeur : une couche sur toute l'allée, plus mince au fond, avec des creux.
  let nappeSol = null;
  function tapisAllee(ctx, s, k) {
    if (nappeSol?.pour !== s) {
      const { allee } = s, c = toile(640, 360), g = c.getContext("2d");
      g.scale(0.5, 0.5);
      g.beginPath();
      for (let x = 0; x <= W; x += 16) g.lineTo(x, fondAllee(allee, x) + 3);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      g.clip();
      const haut = allee.y1, d = g.createLinearGradient(0, haut, 0, H);
      d.addColorStop(0, "rgba(240, 247, 255, .5)"); d.addColorStop(0.35, "rgba(244, 250, 255, .78)"); d.addColorStop(1, "rgba(250, 253, 255, .9)");
      g.fillStyle = d;
      g.fillRect(0, haut, W, H - haut);
      g.globalAlpha = 0.5;
      g.drawImage(nappe("150,180,226"), 0, 0, 512, 128, 0, haut, W, H - haut);
      nappeSol = { pour: s, c };
    }
    ctx.save();
    ctx.globalAlpha = 0.72 * k;
    ctx.drawImage(nappeSol.c, 0, 0, W, H);
    ctx.restore();
  }

  // Le tapis de neige le long du sol, vu de côté : un bourrelet blanc, un peu bleu dessous, qui épaissit avec la couche.
  let bourrelet = null;
  function tapis(ctx, k) {
    const s = lesSols();
    if (map.drawsPeople) return;
    if (s.allee) return tapisAllee(ctx, s, k);
    if (bourrelet?.pour !== s) {
      const trait = new Path2D();
      for (const q of s.liste) {
        if (q.ice || q.bounce || q.seat || q.stairs || q.x2 - q.x1 < 14 || Math.abs(q.y2 - q.y1) > (q.x2 - q.x1) * 1.2) continue;
        let leve = true;
        for (let x = q.x1; ; x = Math.min(q.x2, x + 9)) {
          const y = hauteur(q, x) + 2.5 + Math.sin(x * 0.11) * 1.3 + Math.sin(x * 0.043) * 1.2;
          // Pas au fond de l'eau.
          if (dansEau(x, y - 8)) leve = true;
          else if (leve) { trait.moveTo(x, y); leve = false; } else trait.lineTo(x, y);
          if (x >= q.x2) break;
        }
      }
      bourrelet = { pour: s, trait };
    }
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.globalAlpha = Math.min(1, k * 1.6);
    ctx.translate(0, 2.5 * k);
    ctx.strokeStyle = "#a9c3ea"; ctx.lineWidth = 3 + 9 * k; ctx.stroke(bourrelet.trait);
    ctx.translate(0, -2.2 * k);
    ctx.strokeStyle = "#f7fbff"; ctx.lineWidth = 2 + 8 * k; ctx.stroke(bourrelet.trait);
    ctx.restore();
  }

  // Une allée trempée renvoie tout ce qui est derrière elle : le décor à l'envers, pâle, qui frissonne (ordinateur).
  function mouille(ctx, eau) {
    const s = lesSols();
    if (!s.allee || !miroir || performance.now() - miroirA > 200 || map.drawsPeople) return;
    let fond = 0;
    for (let x = 0; x <= W; x += 64) fond += fondAllee(s.allee, x) / 21;
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) ctx.lineTo(x, fondAllee(s.allee, x) + 4);
    ctx.lineTo(W, Math.min(H, s.allee.y2 + 30)); ctx.lineTo(0, Math.min(H, s.allee.y2 + 30)); ctx.closePath();
    ctx.clip();
    ctx.translate(0, fond * 2); ctx.scale(1, -1);
    // Par bandes : chacune glisse un peu de côté.
    const bande = 10, haut = Math.max(0, 2 * fond - H);
    for (let y = haut; y < fond; y += bande) {
      ctx.globalAlpha = 0.3 * lisse(0.12, 0.8, eau) * (0.35 + 0.65 * ((y - haut) / Math.max(1, fond - haut)));
      ctx.drawImage(miroir, 0, y / 2, 640, bande / 2, Math.sin(y * 0.21 + coule * 2.6) * 2.4, y, W, bande);
    }
    ctx.restore();
  }

  function ground(ctx) {
    if (!dehors()) return;
    // La neige qui tient, hors de Noël (là, elle est déjà dans le dessin des cartes) : celle de noel-deco.js, qui la pose sur les vrais contours.
    if (sol.neige > 0.06 && !MONTAGNE.has(mapId) && window.WorldFete?.season?.() !== "noel" && window.NoelDeco?.drawCaps) {
      ctx.save();
      ctx.globalAlpha = lisse(0.05, 0.6, sol.neige);
      window.NoelDeco.drawCaps(ctx, map, [], t, [], false, true);
      ctx.restore();
    }
    if (sol.neige > 0.06 && !MONTAGNE.has(mapId) && window.WorldFete?.season?.() !== "noel") tapis(ctx, lisse(0.05, 0.7, sol.neige));
    Scene.traces(ctx, t);
    if (!SEULE.has(mapId)) { Jeu.derriere(ctx, t); Jeu.ombres(ctx, clair, gens); }
    const eau = Math.max(sol.eau, sol.glace * 0.9);
    if (eau < 0.12 || sol.neige > 0.5) return;
    mouille(ctx, eau);
    const jour = window.WorldSky?.state?.().light ?? 1, gel = clamp(sol.glace * 1.4 - sol.eau) * clamp(1 - m.p.pluie * 3), now = performance.now();
    const [a, b] = visible(ctx);
    const reflet = miroir && now - miroirA < 200;
    ctx.save();
    for (const f of lesFlaques()) {
      const k = lisse(f.seuil, f.seuil + 0.35, eau);
      if (k <= 0 || f.x + 1.2 * f.r < a || f.x - 1.2 * f.r > b) continue;
      const r = f.r * (0.45 + 0.55 * k), h = f.h * (0.5 + 0.5 * k);
      // Une courbe douce par flaque, réutilisée tant que son niveau ne change pas.
      if (f.niveau !== k) {
        const forme = new Path2D(), points = [];
        for (let i = 0; i < 16; i += 1) {
          const q = (i / 16) * TAU, e = 1 + 0.12 * Math.sin(q * 3 + f.graine * 20) + 0.07 * Math.sin(q * 5 + f.graine * 9);
          points.push([f.x + Math.cos(q) * r * e, f.y + Math.sin(q) * h * e]);
        }
        let [x, y] = points[15];
        forme.moveTo((x + points[0][0]) / 2, (y + points[0][1]) / 2);
        for (let i = 0; i < points.length; i += 1) {
          [x, y] = points[i];
          const [a, b] = points[(i + 1) % points.length];
          forme.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2);
        }
        forme.closePath();
        f.forme = forme; f.niveau = k;
      }
      const forme = f.forme;
      ctx.globalAlpha = k * 0.68;
      const teinte = gel > 0.3 ? "gel" : jour > 0.4 ? "jour" : "nuit";
      if (f.teinte !== teinte) {
        const refletCiel = ctx.createLinearGradient(0, f.y - f.h, 0, f.y + f.h);
        refletCiel.addColorStop(0, teinte === "gel" ? "#adcce9" : teinte === "jour" ? "#4c6a88" : "#1c294b");
        refletCiel.addColorStop(1, teinte === "gel" ? "#edfaff" : teinte === "jour" ? "#b9dcef" : "#53668b");
        f.refletCiel = refletCiel; f.teinte = teinte;
      }
      ctx.fillStyle = f.refletCiel;
      ctx.fill(forme);
      ctx.strokeStyle = jour > 0.4 ? "#496684" : "#17274b";
      ctx.lineWidth = 0.85;
      ctx.stroke(forme);
      if (reflet && gel < 0.5) {
        ctx.save();
        ctx.clip(forme);
        // Ce qui est au-dessus, à l'envers, écrasé, et qui ondule.
        const haut = Math.min(f.y - 2, 150), onduleX = Math.sin(coule * 3 + f.graine * 30) * 1.5;
        ctx.globalAlpha = 0.62 * k;
        ctx.translate(0, f.y - h);
        ctx.scale(1, -1);
        const sx = clamp((f.x - r) / 2, 0, 639), sw = Math.min(r, 640 - sx);
        if (sw > 1 && haut > 4) ctx.drawImage(miroir, sx, (f.y - haut) / 2, sw, haut / 2, f.x - r + onduleX, -h * 2.2, r * 2, h * 2.2);
        ctx.restore();
      }
      ctx.globalAlpha = 0.7 * k;
      ctx.strokeStyle = gel > 0.3 ? "#ffffff" : "rgba(222, 238, 255, .8)";
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(f.x - r * 0.2, f.y - h * 0.35, r * 0.45, h * 0.28, 0, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
      // Les ronds de la pluie.
      if (m.p.pluie > 0.1 && gel < 0.3) for (let i = 0; i < 2; i += 1) {
        const u = coule * 1.7 + f.graine * 7 + i * 0.5, n = Math.floor(u), q = u - n;
        ctx.globalAlpha = 0.75 * k * (1 - q) * Math.min(1, m.p.pluie * 1.6);
        ctx.beginPath(); ctx.ellipse(f.x + (hache(n, 410 + i) - 0.5) * r, f.y + (hache(n, 412 + i) - 0.5) * h * 0.6, 1 + r * 0.4 * q, 0.5 + h * 0.4 * q, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- La lumière ----------

  // Sur le décor et les persos seulement (source-atop) : le jour baisse, l'éclair éclaire.
  function veil(ctx) {
    if (!dehors() || seule()) return;
    const jour = window.WorldSky?.state?.().light ?? 1, { gris, chaud } = m.p;
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    if (!essai && !leger) Scene.ombres(ctx, m, jour, pousseNuage * 9000);
    if (gris > 0.02) {
      ctx.fillStyle = m.p.neige > 0.2 ? `rgba(150, 168, 204, ${0.3 * gris})` : `rgba(44, 56, 92, ${(0.2 + 0.24 * jour) * gris})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (chaud > 0.05 && jour > 0.2) { ctx.fillStyle = `rgba(255, 176, 74, ${0.13 * chaud * jour})`; ctx.fillRect(0, 0, W, H); }
    if (clair && clair.force > 0.02) {
      const g = ctx.createRadialGradient(clair.x * W, 40, 20, clair.x * W, 40, 1000);
      g.addColorStop(0, `rgba(232, 240, 255, ${0.34 * clair.force})`); g.addColorStop(1, `rgba(196, 210, 255, ${0.14 * clair.force})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // ---------- Les nuages (WebGL) ----------

  const VERTEX = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";
  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 taille; uniform vec2 soleil; uniform float derive, temps, couvert, gris, eclair, eclairX;
    uniform vec3 haut, bas, lisere;
    float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
    float dense(vec2 p) { vec2 w = vec2(fbm(p * 0.7 + temps * 0.6), fbm(p * 0.7 + 19.0)); return fbm(p + 0.9 * (w - 0.5)); }
    void main() {
      vec2 uv = (gl_FragCoord.xy - vec2(taille.z, 0.0)) / taille.xy;
      // En perspective : les nuages se tassent vers l'horizon.
      float fond = uv.y * 0.95 + 0.2;
      vec2 p = vec2((uv.x - 0.5) * 3.6 / fond, 2.4 / fond) + vec2(derive * 40.0, 40.0);
      float d = dense(p);
      float seuil = mix(0.68, 0.22, couvert);
      float a = smoothstep(seuil, seuil + 0.13, d);
      vec2 vers = normalize(soleil - uv + 0.001) * vec2(0.24, -0.24);
      float ombre = clamp(0.56 + (d - dense(p + vers)) * 3.6, 0.0, 1.0);
      // Trois tons doux, comme le reste du dessin.
      ombre = mix(ombre, smoothstep(0.2, 0.36, ombre) * 0.45 + smoothstep(0.55, 0.7, ombre) * 0.55, 0.5);
      float coeur = smoothstep(seuil + 0.08, seuil + 0.36, d);
      vec3 c = mix(bas, haut, ombre * (1.0 - 0.5 * coeur * mix(0.7, 1.0, gris)));
      float pres = exp(-3.5 * distance(uv, soleil));
      c += lisere * (1.0 - coeur) * a * (0.03 + 0.3 * pres);
      c += eclair * vec3(0.75, 0.8, 1.0) * (0.25 + 1.1 * exp(-3.0 * abs(uv.x - eclairX))) * (0.35 + 0.65 * d);
      // Ciel bouché : plus un trou.
      a = max(a * mix(0.94, 1.0, gris), smoothstep(0.25, 0.75, gris) * 0.94);
      a *= mix(smoothstep(0.0, 0.2, uv.y), 1.0, smoothstep(0.3, 0.6, gris));
      gl_FragColor = vec4(min(c, 1.0) * a, a);
    }`;
  let gl = null, glCanvas = null, uniformes = null, glMort = false;
  let ciel = null, cielA = 0, deriveCiel = 0;
  // Réserve de chaque côté pour déplacer la texture entre deux calculs WebGL.
  const margeCiel = 32;
  function demarreGL() {
    const petit = phone();
    glCanvas = toile(petit ? 256 + 2 * margeCiel : 640, petit ? 128 : 320);
    const abandonne = () => { glMort = true; gl = null; };
    glCanvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); abandonne(); });
    try {
      gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
      if (!gl) return abandonne();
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
      uniformes = Object.fromEntries(["taille", "soleil", "derive", "temps", "couvert", "gris", "eclair", "eclairX", "haut", "bas", "lisere"].map((nom) => [nom, gl.getUniformLocation(program, nom)]));
    } catch (error) { console.warn("Nuages :", error); abandonne(); }
  }
  const mele = (a, b, k) => a.map((v, i) => lerp(v, b[i], clamp(k)));
  const BAS_CIEL = 560;
  function peintNuages(now, S) {
    // La vignette en direct peut lire le ciel complet, jamais y écrire.
    if (essai?.partage) return;
    const attente = phone() ? (options.lite?.() ? 320 : 200) : essai ? 0 : options.lite?.() ? 100 : 33;
    if (ciel && now - cielA < attente && !(clair && !phone())) return;
    if (!gl && !glMort) demarreGL();
    if (!gl) return;
    cielA = now;
    if (!essai) deriveCiel = pousseNuage;
    const { nuage, neige: flocons, sable: poudre } = m.p, gris = Math.max(m.p.gris, poudre * 0.9, m.p.brume * 0.8, flocons * 0.75), nuit = 1 - S.light;
    let hautC = mele([1, 1, 1], [0.6, 0.64, 0.73], gris), basC = mele([0.6, 0.68, 0.88], [0.24, 0.28, 0.38], gris);
    if (flocons > 0.1) { hautC = mele(hautC, [0.9, 0.93, 0.98], flocons); basC = mele(basC, [0.66, 0.72, 0.84], flocons); }
    if (poudre > 0.1) { hautC = mele(hautC, [0.93, 0.72, 0.45], poudre); basC = mele(basC, [0.6, 0.38, 0.2], poudre); }
    hautC = mele(hautC, [1, 0.76, 0.6], S.warm * 0.8 * (1 - gris * 0.6)); basC = mele(basC, [0.56, 0.38, 0.56], S.warm * 0.7);
    hautC = mele(hautC, [0.24, 0.28, 0.46], nuit * 0.94); basC = mele(basC, [0.08, 0.1, 0.22], nuit * 0.94);
    const astre = S.light > 0.3 || !S.moon ? S.sun : S.moon;
    const L = mele(mele([1, 0.96, 0.8], [1, 0.6, 0.4], S.warm), [0.4, 0.46, 0.7], nuit).map((v) => v * (1 - gris * 0.9));
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    const marge = phone() ? margeCiel : 0;
    gl.uniform3f(uniformes.taille, glCanvas.width - 2 * marge, glCanvas.height, marge);
    gl.uniform2f(uniformes.soleil, astre.x / W, 1 - astre.y / BAS_CIEL);
    gl.uniform1f(uniformes.derive, pousseNuage % 400);
    gl.uniform1f(uniformes.temps, (coule * 0.02) % 1000);
    gl.uniform1f(uniformes.couvert, nuage);
    gl.uniform1f(uniformes.gris, gris);
    gl.uniform1f(uniformes.eclair, clair?.force || 0);
    gl.uniform1f(uniformes.eclairX, clair?.x || 0);
    gl.uniform3fv(uniformes.haut, hautC); gl.uniform3fv(uniformes.bas, basC); gl.uniform3fv(uniformes.lisere, L);
    // Un aperçu ne montre qu'un bout de ciel : on ne calcule que lui, il peut donc suivre chaque image.
    const kx = glCanvas.width / W, ky = glCanvas.height / BAS_CIEL, c = phone() ? null : essai?.cadre;
    const x = c ? Math.max(0, Math.floor(c.x * kx) - 2) : 0, y = c ? Math.max(0, Math.floor(c.y * ky) - 2) : 0;
    const l = c ? Math.min(glCanvas.width - x, Math.ceil(c.l * kx) + 5) : glCanvas.width, h = c ? Math.min(glCanvas.height - y, Math.ceil(c.h * ky) + 5) : glCanvas.height;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, glCanvas.height - y - h, l, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Recopiée tout de suite sur une toile ordinaire : relire la toile WebGL à chaque image coûterait cher.
    ciel ||= toile(glCanvas.width, glCanvas.height);
    const g = ciel.getContext("2d");
    g.globalCompositeOperation = "copy";
    g.drawImage(glCanvas, x, y, l, h, x, y, l, h);
  }

  // Le tracé d'un éclair : le même chez tous (sa graine).
  const traces = new Map();
  function traceDe(e) {
    if (traces.has(e.graine)) return traces.get(e.graine);
    const tronc = new Path2D(), branches = new Path2D();
    let n = 0;
    const r = () => hache(e.graine, 500 + (n += 1));
    const file = (chemin, x, y, fin, pente, niveau) => {
      chemin.moveTo(x, y);
      while (y < fin) {
        y += 12 + r() * 22; x += (r() - 0.5) * 44 + pente;
        chemin.lineTo(x, y);
        if (niveau < 2 && r() < 0.2) { file(branches, x, y, Math.min(fin, y + 50 + r() * 130), (r() - 0.5) * 34, niveau + 1); chemin.moveTo(x, y); }
      }
    };
    file(tronc, e.x * W, 20, 330 + 170 * r(), (r() - 0.5) * 8, 0);
    if (traces.size > 12) traces.clear();
    const trace = { tronc, branches };
    traces.set(e.graine, trace);
    return trace;
  }

  function defileNuages(ctx) {
    ctx.imageSmoothingEnabled = true;
    if (!phone()) return ctx.drawImage(ciel, 0, 0, W, BAS_CIEL);
    const bord = W * margeCiel / (ciel.width - 2 * margeCiel);
    // Même projection que le shader : le vent déplace davantage le haut du ciel.
    // Les aperçus ont leur propre horloge et ne pilotent jamais le défilement du jeu.
    const delta = essai ? 0 : deriveCiel - pousseNuage;
    const dx = clamp(delta * W * 40 / 3.6, -bord / 1.15, bord / 1.15);
    ctx.save();
    ctx.transform(1, 0, -0.95 * dx / BAS_CIEL, 1, 1.15 * dx, 0);
    ctx.drawImage(ciel, -bord, 0, W + 2 * bord, BAS_CIEL);
    ctx.restore();
  }

  // Dans le ciel, peint par-dessous le décor (destination-over) : du plus proche au plus loin.
  function sky(ctx) {
    if (!dehors()) return;
    const S = window.WorldSky.state(), now = performance.now(), { p } = m;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    // Celle qui tombe est dessinée devant, jusqu'à sa cible (meteo-scene.js).
    if (clair && clair.loin < 4.5 && (essai || !Scene.tombe(clair)) && clair.age < 0.5) {
      const { tronc, branches } = traceDe(clair), k = Math.min(1, clair.force * (calme.matches ? 2 : 1.4)) * lerp(1, 0.6, clair.loin / 5);
      ctx.lineJoin = ctx.lineCap = "round";
      for (const [large, alpha, couleur] of [[2.6, 1, "#ffffff"], [7, 0.5, "#cfd9ff"], [17, 0.2, "#93a6ff"]]) {
        ctx.globalAlpha = alpha * k; ctx.strokeStyle = couleur;
        ctx.lineWidth = large * lerp(1.15, 0.5, clair.loin / 5); ctx.stroke(tronc);
        ctx.lineWidth *= 0.5; ctx.stroke(branches);
      }
      ctx.globalAlpha = 1;
    }
    if (p.tornade > 0.02) tornade(ctx, p.tornade);
    if (!essai && !seule()) { Jeu.murLoin(ctx, t); if (!leger) Jeu.rideaux(ctx, m, S.light, pousseNuage * 6000); }
    if (p.nuage > 0.03 || p.gris > 0.03) {
      if (!leger) peintNuages(now, S);
      if (!leger && ciel && gl) defileNuages(ctx);
      else {
        // Sans carte graphique : la nappe de brume, étirée dans le ciel.
        glisse(ctx, nappe(S.light > 0.4 ? "232,238,250" : "92,102,142"), -60, 420, pousseNuage * 2400, 0.95 * p.nuage, 1100);
        ctx.globalAlpha = 1;
      }
      const bouche = Math.max(p.gris, p.sable * 0.9, p.brume * 0.8, p.neige * 0.75);
      if (bouche > 0.3) {
        const k = lisse(0.3, 0.7, bouche), nuit = 1 - S.light, c = mele(p.neige > 0.2 ? [190, 202, 226] : p.sable > 0.3 ? [214, 158, 96] : p.brume > 0.4 ? [184, 192, 212] : [112, 124, 150], [22, 28, 54], nuit).map(Math.round);
        ctx.fillStyle = `rgba(${c}, ${0.94 * k})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
    const jour = S.light * (1 - p.gris);
    if (m.arc > 0.03 && jour > 0.2) arcEnCiel(ctx, m.arc * jour, S);
    if (m.aurore > 0.05 && S.light < 0.12 && (essai || mapId !== "sommet")) aurore(ctx, m.aurore * (1 - S.light * 8));
    ctx.restore();
  }

  function arcEnCiel(ctx, k, S) {
    // À l'opposé du soleil.
    const x = S.sun.x < W / 2 ? 860 : 420, r = 430;
    const g = ctx.createRadialGradient(x, 560, r - 44, x, 560, r);
    const bandes = ["150, 90, 230", "80, 130, 255", "90, 215, 140", "255, 232, 110", "255, 160, 70", "255, 90, 90"];
    g.addColorStop(0, "rgba(150, 90, 230, 0)");
    bandes.forEach((c, i) => g.addColorStop(0.12 + i * 0.15, `rgba(${c}, ${0.5 * k})`));
    g.addColorStop(1, "rgba(255, 90, 90, 0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, 560, r, 0, TAU); ctx.arc(x, 560, r - 44, 0, TAU, true); ctx.fill();
  }

  // Peinte en petit, colonne par colonne, puis étirée : des voiles continus, sans couture.
  let voile = null, voileA = 0;
  function aurore(ctx, k) {
    const now = performance.now(), L = 320, HV = 100;
    if (!voile || now - voileA > (phone() ? 120 : 50)) {
      voileA = now;
      voile ||= toile(L, HV);
      const g = voile.getContext("2d");
      g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, L, HV); g.globalCompositeOperation = "lighter";
      for (const [i, c] of ["96, 255, 170", "110, 190, 255", "220, 110, 255"].entries()) {
        for (let x = 0; x < L; x += 2) {
          const X = x * 4, y = 46 + i * 11 + 13 * Math.sin(X * 0.006 + coule * 0.09 + i * 2) + 5 * Math.sin(X * 0.017 - coule * 0.13);
          // Les plis : des rayons serrés qui courent le long du voile.
          const plis = 0.5 + 0.5 * onde(X / 26 + coule * 0.5 * (i % 2 ? -1 : 1), 610 + i);
          const force = (0.2 + 0.5 * plis) * lisse(-0.7, 0.5, onde(X / 230 + coule * 0.05, 600 + i));
          if (force < 0.01) continue;
          const h = 40 + 14 * Math.sin(X * 0.013 + i) + 12 * plis, d = g.createLinearGradient(0, y - h, 0, y + 6);
          d.addColorStop(0, `rgba(${i ? c : "190, 110, 255"}, 0)`); d.addColorStop(0.45, `rgba(${c}, ${force * 0.3})`); d.addColorStop(0.86, `rgba(${c}, ${force})`); d.addColorStop(1, `rgba(${c}, 0)`);
          g.fillStyle = d; g.fillRect(x, y - h, 2, h + 6);
        }
      }
    }
    ctx.globalAlpha = Math.min(1, k); ctx.imageSmoothingEnabled = true;
    ctx.drawImage(voile, 0, 0, W, 420);
    ctx.globalAlpha = 1;
  }

  function tornade(ctx, k) {
    const x0 = mod(t * 5, W + 300) - 150, bas = 440;
    ctx.globalAlpha = 0.85 * k;
    for (let i = 0; i < 26; i += 1) {
      const u = i / 25, y = lerp(bas, 60, u), r = 6 + 74 * u ** 1.8, x = x0 + Math.sin(coule * 1.3 + u * 4) * (22 * (1 - u) + 6);
      ctx.fillStyle = i % 2 ? "rgba(120, 88, 66, .6)" : "rgba(146, 110, 82, .6)";
      ctx.beginPath(); ctx.ellipse(x + Math.sin(coule * 7 + i) * 3, y, r, 9 + 8 * u, Math.sin(coule * 5 + i) * 0.08, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = "rgba(190, 142, 92, .5)";
    for (let i = 0; i < 8; i += 1) { const a = coule * 4 + i * 0.8; ctx.beginPath(); ctx.arc(x0 + Math.cos(a) * 34, bas + Math.sin(a) * 7, 13, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // ---------- Devant tout ----------

  function front(ctx, now) {
    if (!dehors() || seule()) return;
    const jour = window.WorldSky?.state?.().light ?? 1, { p } = m;
    ctx.save();
    brume(ctx, p.brume, jour);
    sable(ctx, p.sable);
    // La lumière de l'éclair passe aussi dans l'air.
    if (clair && clair.force > 0.05) { ctx.fillStyle = `rgba(214, 226, 255, ${0.07 * clair.force})`; ctx.fillRect(0, 0, W, H); }
    pluie(ctx, p.pluie, jour);
    if (essai) grelePale(ctx, p.grele); else { lesGouttes(ctx, now); laGrele(ctx); }
    neige(ctx, !essai && DEJA_NEIGE.has(mapId) ? Math.max(0, p.neige - 0.35) * 1.5 : p.neige, jour);
    if (!essai) { Scene.front(ctx, t); Jeu.front(ctx, t, m); if (!cinema) objectif(ctx); }
    ctx.restore();
  }

  // Sous la grosse pluie, des gouttes sur l'image, qui la montrent à l'envers comme de vraies gouttes (Windows, Qualité).
  const PERLES = grains(16, 700);
  function objectif(ctx) {
    const k = lisse(0.55, 0.95, m.p.pluie);
    if (k < 0.05 || !miroir || performance.now() - miroirA > 200) return;
    for (const [i, o] of PERLES.entries()) {
      const u = coule / (7 + 6 * o.v) + o.rang, n = Math.floor(u), q = u - n;
      if (hache(n, 710 + i) > k * 0.85) continue;
      const r = 5 + 9 * o.g, x = 30 + hache(n, 730 + i) * (W - 60), tombe = Math.max(0, q - 0.55) / 0.45;
      const y = 30 + hache(n, 750 + i) * 420 + tombe ** 2 * 320, a = Math.min(1, q * 9) * Math.min(1, (1 - q) * 7);
      ctx.save();
      ctx.globalAlpha = 0.85 * a;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r * (1 + 0.35 * tombe), 0, 0, TAU);
      ctx.clip();
      ctx.translate(x, y); ctx.scale(-1, -1);
      const sx = clamp(x / 2 - r * 1.7, 0, 640 - r * 3.4), sy = clamp(y / 2 - r * 1.7, 0, 360 - r * 3.4);
      ctx.drawImage(miroir, sx, sy, r * 3.4, r * 3.4, -r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
      ctx.restore();
      ctx.globalAlpha = 0.8 * a;
      ctx.strokeStyle = "rgba(255, 255, 255, .85)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.58, r * 0.68, 0, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
      ctx.strokeStyle = "rgba(20, 30, 60, .35)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r * (1 + 0.35 * tombe), 0, 0.15, Math.PI - 0.15); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Dedans : par les fenêtres ----------

  // vitres : les fenêtres que noel.js connaît (WINDOWS), des contours en coordonnées de carte.
  function windows(ctx, now) {
    if (!ACTIVE || !m || !map?.indoor) return;
    const liste = window.WorldNoel?.windows?.(mapId);
    if (!liste) return;
    const jour = window.WorldSky?.state?.().light ?? 1, { p } = m;
    for (const [i, contour] of liste.entries()) {
      const xs = contour.map(([x]) => x), ys = contour.map(([, y]) => y);
      const box = { x: Math.min(...xs), y: Math.min(...ys) };
      box.w = Math.max(...xs) - box.x; box.h = Math.max(...ys) - box.y;
      ctx.save();
      ctx.beginPath(); contour.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.clip();
      if (p.gris > 0.05) { ctx.fillStyle = p.neige > 0.2 ? `rgba(198, 210, 232, ${0.35 * p.gris})` : `rgba(48, 58, 90, ${0.5 * p.gris})`; ctx.fillRect(box.x, box.y, box.w, box.h); }
      if (p.brume > 0.1) { ctx.fillStyle = `rgba(214, 222, 238, ${0.6 * p.brume})`; ctx.fillRect(box.x, box.y, box.w, box.h); }
      if (p.sable > 0.1) { ctx.fillStyle = `rgba(222, 152, 76, ${0.6 * p.sable})`; ctx.fillRect(box.x, box.y, box.w, box.h); }
      if (clair && clair.force > 0.05) { ctx.fillStyle = `rgba(228, 236, 255, ${0.75 * clair.force})`; ctx.fillRect(box.x, box.y, box.w, box.h); }
      pluie(ctx, p.pluie, jour, box);
      neige(ctx, p.neige, jour, box);
      // La vitre : des gouttes qui descendent par à-coups, le givre dans les coins quand il gèle.
      if (sol.eau > 0.1 && mapId !== "egouts") {
        ctx.strokeStyle = "rgba(232, 244, 255, .7)"; ctx.fillStyle = "rgba(240, 249, 255, .9)"; ctx.lineWidth = 1;
        for (let j = 0; j < 9; j += 1) {
          const o = PERLES[j], u = coule * (0.05 + 0.06 * o.v) + o.rang + i * 0.3, n = Math.floor(u), q = u - n;
          const y = box.y + box.h * clamp(q + 0.05 * Math.sin(q * 30)), x = box.x + box.w * hache(n, 760 + j + i * 20) + Math.sin(q * 14 + j) * 1.4;
          ctx.globalAlpha = Math.min(1, sol.eau * 1.4) * 0.8;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.6, y - 12 * o.v); ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y, 1.5, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      const givre = lisse(-2, -9, m.temperature);
      if (givre > 0.05 && mapId !== "egouts") for (const [cx, cy] of [[box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]) {
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.min(box.w, box.h) * 0.55);
        g.addColorStop(0, `rgba(240, 250, 255, ${0.85 * givre})`); g.addColorStop(1, "rgba(240, 250, 255, 0)");
        ctx.fillStyle = g; ctx.fillRect(box.x, box.y, box.w, box.h);
      }
      ctx.restore();
    }
  }

  // ---------- Un aperçu : le ciel d'un lieu, seul (meteo-vignette.js) ----------

  function grelePale(ctx, force) {
    if (force < 0.05) return;
    ctx.fillStyle = "#f4fbff";
    ctx.beginPath();
    for (const o of PLUIE[0].liste) {
      if (o.rang > force * 0.7) continue;
      const y = mod(o.y * 780 + coule * 900 * o.v, 780) - 40, x = mod(o.x * 1360 + y * m.souffle * 0.4, 1360) - 40, r = (2 + 2 * o.g) * essai.gros * 0.8;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  // La toile est vide. On prend un instant la place du lieu demandé (l'intérieur où l'on est n'a pas de ciel), et on rend tout en sortant.
  const etatsApercu = new WeakMap();
  // file : l'heure défile (une autre heure est demandée au Kafmétéo) : pas d'éclairs, ils clignoteraient.
  function apercu(ctx, { id, heure, gros, cadre, file = false, direct = false }) {
    const carte = window.WorldMaps?.[id];
    if (!ACTIVE || !carte) return;
    let e = etatsApercu.get(ctx.canvas);
    if (!e) etatsApercu.set(ctx.canvas, (e = { coule: 50, pousse: 0, nuage: 3 + 40 * hache(id.length, id.charCodeAt(0)), vu: performance.now(), ciel: null, cielA: 0, id: "" }));
    if (e.id !== id) { e.id = id; e.cielA = -Infinity; }
    const partage = direct && phone() && id === mapId && !map?.indoor && ciel && gl && cielA > 0;
    const avant = [map, mapId, t, m, sol, clair, eclairs, coule, pousse, pousseNuage, ciel, cielA];
    const now = performance.now(), dt = Math.min(0.2, (now - e.vu) / 1000) * (calme.matches ? 0.45 : 1);
    e.vu = now;
    ctx.save();
    try {
      essai = { gros, cadre, partage };
      map = carte; mapId = id; t = heure;
      m = Climat.a(id, t);
      // Le vent change en douceur, même quand l'heure défile.
      m.souffle = e.souffle = e.souffle === undefined ? m.souffle : e.souffle + (m.souffle - e.souffle) * Math.min(1, dt * 4);
      eclairs = !file && m.p.orage > 0.02 ? Climat.eclairs(id, t) : [];
      lueur();
      coule = e.coule += dt; pousse = e.pousse += dt * m.souffle; pousseNuage = e.nuage += dt * vitesseNuages(m);
      if (!partage) ({ ciel, cielA } = e);
      sky(ctx);
      // En plein jour, pas d'horizon jaune : sans décor devant, il virerait au kaki. Le soir et le matin gardent leurs couleurs.
      const S = window.WorldSky.state(), jour = Climat.lisse(0.12, 0.42, S.altitude);
      window.WorldSky.backdrop(ctx, coule, jour ? { ...carte.sky, bottom: lerp(carte.sky?.bottom || 560, 980, jour) } : carte.sky);
      if (m.p.chaud > 0.02) {
        const chaleur = ctx.createLinearGradient(0, cadre.y, 0, cadre.y + cadre.h);
        chaleur.addColorStop(0, "rgba(255, 150, 60, 0)"); chaleur.addColorStop(1, `rgba(255, 128, 48, ${0.75 * m.p.chaud * S.light})`);
        ctx.fillStyle = chaleur; ctx.fillRect(cadre.x, cadre.y, cadre.l, cadre.h);
      }
      // Un ciel tout blanc avalerait les flocons et les textes : on le bleuit un peu, derrière ce qui tombe.
      const { neige: blanc, brume, pluie: eau, gris } = m.p, pale = S.light * Math.max(blanc, brume * 0.8, eau * 0.5, gris * 0.5, m.p.nuage * 0.45);
      if (pale > 0.02) { ctx.fillStyle = `rgba(44, 58, 112, ${0.42 * Math.min(1, pale)})`; ctx.fillRect(0, 0, W, H); }
      front(ctx, now);
      if (!partage) { e.ciel = ciel; e.cielA = cielA; }
    } finally {
      essai = null;
      [map, mapId, t, m, sol, clair, eclairs, coule, pousse, pousseNuage, ciel, cielA] = avant;
      ctx.restore();
    }
  }

  // ---------- Pour les autres modules ----------

  // La météo est un plus : si elle se trompe, elle s'arrête et le jeu continue (une erreur ici figerait toute l'image).
  let panne = false;
  const garde = (f) => (...args) => {
    if (panne) return undefined;
    try { return f(...args); } catch (error) {
      panne = true;
      m = null;
      console.error("Météo arrêtée :", error);
      window.WorldSound?.meteo?.({});
      for (const p of gens) redresse(p);
      if (args[0]?.canvas) { args[0].globalAlpha = 1; args[0].globalCompositeOperation = "source-over"; }
      return undefined;
    }
  };

  window.WorldMeteo = {
    active: ACTIVE,
    build: (config) => { options = config; },
    ...Object.fromEntries(Object.entries({ tick, ground, veil, sky, person, front, windows, capture }).map(([nom, f]) => [nom, garde(f)])),
    push, apercu,
    // Il neige ici, assez pour blanchir les bonnets ; il fait froid (la buée, les frissons : vivant.js).
    neige: () => Boolean(m && map && !map.indoor && m.p.neige > 0.15),
    froid: () => Boolean(m && map && !map.indoor && m.temperature < 3),
    // Le sol sous les pas (app.js, groundOf) : "snow", "wet" ou null.
    sol: () => (!dehors() ? null : sol.neige > 0.4 ? "snow" : sol.eau > 0.45 ? "wet" : null),
    get ici() { return m; },
    get etatSol() { return sol; },
  };
})();
