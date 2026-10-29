/* Kafmonde — le sac à dos et les produits du supermarché. Chaque produit a son dessin (le même dans le rayon,
   dans le sac et dans le décor) et ce qu'il rend à la faim et à la soif (f, t : un salé donne soif, un sucre
   cale un peu). Les rayons du supermarché (maps/supermarche.js) l'ouvrent avec openShelf(rayon) : chaque produit
   se paie en Kafpoints (le site encaisse, les prix sont ceux de functions/api/_monde.js) et file dans le sac,
   dans la limite de sa place. Le sac se rouvre n'importe où (bouton en haut, près des jauges) : manger ou boire
   un produit remplit les jauges (besoins.js), un produit à la fois.
   Le contenu du sac reste sur l'appareil, par compte, comme les jauges ; seul l'achat passe par le site. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const STORE = "monde-sac";
  const MAX_EACH = 6;    // de chaque produit
  const MAX_ALL = 20;    // au total
  const TAU = Math.PI * 2;
  const INK = "#2a1d33";

  // ---------- Le petit kit de dessin (grille de 64 × 64, contours encrés) ----------

  const rr = (x, y, w, h, r) => {
    const p = new Path2D();
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
    return p;
  };
  const circle = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const ell = (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
  const poly = (points) => {
    const p = new Path2D();
    points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  };
  const paint = (c, path, color, width = 2.6) => {
    c.fillStyle = color;
    c.fill(path);
    c.lineWidth = width;
    c.strokeStyle = INK;
    c.lineJoin = "round";
    c.lineCap = "round";
    c.stroke(path);
  };
  const line = (c, points, color = INK, width = 2.4) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  };
  const shine = (c, x, y, w, h) => { c.fillStyle = "rgba(255, 255, 255, .6)"; c.fill(rr(x, y, w, h, Math.min(w, h) / 2)); };

  const bottle = ({ body, cap, label, big = false }) => (c) => {
    if (big) {
      paint(c, rr(23, 3, 18, 15, 3), body);
      paint(c, rr(12, 15, 40, 46, 12), body);
      paint(c, rr(22, 0, 20, 8, 2), cap);
      paint(c, rr(12, 32, 40, 16, 2), label, 2.2);
      shine(c, 17, 20, 5, 30);
    } else {
      paint(c, rr(26, 5, 12, 18, 3), body);
      paint(c, rr(19, 18, 26, 42, 9), body);
      paint(c, rr(25, 2, 14, 8, 2), cap);
      paint(c, rr(19, 33, 26, 15, 2), label, 2.2);
      shine(c, 23, 22, 4, 28);
    }
  };
  const can = ({ body, band, text = "#fff" }) => (c) => {
    paint(c, rr(18, 9, 28, 48, 6), body);
    paint(c, ell(32, 10, 14, 4.5), "#d9dde6", 2.2);
    paint(c, rr(18, 28, 28, 12, 1), band, 2.2);
    c.fillStyle = text;
    c.beginPath();
    c.arc(32, 34, 3, 0, TAU);
    c.fill();
    shine(c, 22, 14, 4, 36);
  };
  const carton = ({ body, dot }) => (c) => {
    paint(c, poly([[16, 20], [24, 7], [40, 7], [48, 20]]), "#f4ede0");
    paint(c, rr(16, 18, 32, 42, 3), body);
    paint(c, circle(32, 40, 9), dot, 2.2);
    paint(c, circle(32, 40, 4), "#fff", 1.8);
    shine(c, 20, 24, 4, 30);
  };
  const jar = ({ inside, lid }) => (c) => {
    paint(c, rr(15, 17, 34, 42, 9), "#e5f4ff");
    paint(c, rr(18, 27, 28, 29, 6), inside, 2);
    paint(c, rr(18, 8, 28, 11, 3), lid);
    shine(c, 20, 21, 4, 32);
  };
  const bag = ({ body, accent }) => (c) => {
    const p = new Path2D();
    p.moveTo(12, 12);
    for (let i = 0; i < 6; i += 1) p.lineTo(12 + i * 8 + 4, 8), p.lineTo(12 + (i + 1) * 8, 12);
    p.lineTo(52, 56);
    for (let i = 6; i > 0; i -= 1) p.lineTo(12 + i * 8 - 4, 60), p.lineTo(12 + (i - 1) * 8, 56);
    p.closePath();
    paint(c, p, body);
    paint(c, ell(32, 34, 14, 13), accent, 2.2);
    paint(c, circle(32, 34, 6), "#ffe27a", 2);
    shine(c, 17, 16, 4, 36);
  };
  const tin = ({ label }) => (c) => {
    paint(c, rr(14, 14, 36, 42, 5), "#cfd5df");
    paint(c, rr(14, 24, 36, 22, 1), label, 2.2);
    paint(c, ell(32, 14, 18, 5), "#e8ecf3", 2.2);
    paint(c, circle(32, 35, 6), "#ffe27a", 2);
    shine(c, 18, 28, 3, 22);
  };

  const apple = (color) => (c) => {
    paint(c, circle(26, 37, 17), color);
    paint(c, circle(38, 37, 17), color);
    paint(c, rr(14, 24, 36, 28, 12), color, 0.01);
    line(c, [[32, 22], [34, 10]], "#6b4423", 3.4);
    paint(c, ell(41, 13, 8, 4, -0.5), "#58b84a", 2.2);
    shine(c, 17, 28, 5, 12);
  };
  const banana = (c) => {
    const p = new Path2D();
    p.moveTo(10, 24);
    p.bezierCurveTo(20, 56, 48, 58, 58, 30);
    p.lineTo(52, 26);
    p.bezierCurveTo(46, 44, 26, 46, 16, 20);
    p.closePath();
    paint(c, p, "#ffd83a");
    paint(c, rr(7, 16, 8, 9, 2), "#7a5a23", 2);
    line(c, [[18, 30], [34, 44]], "#e0b000", 2);
  };
  const tomato = (c) => {
    paint(c, ell(32, 38, 22, 19), "#ee3b2f");
    paint(c, poly([[32, 20], [37, 24], [46, 21], [40, 28], [44, 34], [32, 30], [20, 34], [24, 28], [18, 21], [27, 24]]), "#58b84a", 2.2);
    shine(c, 18, 34, 5, 10);
  };
  const carrot = (c) => {
    paint(c, poly([[10, 22], [22, 12], [58, 46], [50, 52]]), "#ff8a1e");
    paint(c, poly([[10, 22], [22, 12], [4, 8]]), "#58b84a", 2);
    paint(c, poly([[10, 22], [4, 8], [3, 24]]), "#44a03a", 2);
    line(c, [[22, 26], [28, 30]], "#d96a00", 2);
    line(c, [[34, 34], [40, 38]], "#d96a00", 2);
  };
  const salad = (c) => {
    paint(c, circle(22, 38, 14), "#7ccf55");
    paint(c, circle(42, 38, 14), "#58b84a");
    paint(c, circle(32, 26, 15), "#9ae070");
    paint(c, circle(32, 44, 13), "#6dc24b");
    line(c, [[32, 18], [32, 34]], "#3f8f34", 2);
  };
  const orange = (c) => {
    paint(c, circle(32, 36, 21), "#ff9a1f");
    paint(c, ell(38, 14, 8, 4, -0.4), "#58b84a", 2.2);
    line(c, [[32, 15], [32, 18]], "#6b4423", 3);
    shine(c, 18, 28, 5, 12);
  };
  const candy = (c) => {
    paint(c, poly([[4, 18], [20, 30], [4, 46]]), "#ff5fb4");
    paint(c, poly([[60, 18], [44, 30], [60, 46]]), "#ff5fb4");
    paint(c, circle(32, 32, 17), "#ff8fd0");
    line(c, [[22, 22], [42, 42]], "#fff", 3);
    line(c, [[28, 17], [46, 35]], "#fff", 3);
    shine(c, 22, 20, 4, 8);
  };
  const loaf = (c) => {
    c.save();
    c.translate(32, 34);
    c.rotate(-0.55);
    paint(c, rr(-30, -9, 60, 18, 9), "#e6a24a");
    for (const x of [-18, -3, 12]) line(c, [[x, -5], [x + 7, 5]], "#a85f1b", 2.6);
    c.restore();
  };
  const pie = (c) => {
    paint(c, ell(32, 44, 26, 12), "#c97a30");
    paint(c, ell(32, 38, 24, 11), "#f0953a");
    paint(c, ell(32, 38, 17, 7), "#f8b24e", 2);
    paint(c, poly([[32, 38], [56, 36], [50, 46]]), "#fff0c8", 2);
    for (const [x, y] of [[20, 37], [28, 40], [38, 34]]) line(c, [[x - 3, y], [x + 3, y]], "#d27a1e", 2);
  };
  const cookie = (c) => {
    paint(c, circle(32, 34, 21), "#d9a05b");
    for (const [x, y] of [[24, 26], [38, 30], [28, 42], [42, 42], [33, 20]]) paint(c, circle(x, y, 3.2), "#5a3420", 1.6);
  };
  // La vitrine du Kafé : un croissant doré et une part de fraisier.
  const croissant = (c) => {
    paint(c, poly([[6, 40], [14, 26], [26, 18], [38, 18], [50, 26], [58, 40], [46, 34], [32, 31], [18, 34]]), "#f0a03c");
    paint(c, poly([[20, 33], [26, 20], [38, 20], [44, 33], [32, 30]]), "#f7bf5a", 2.2);
    for (const [x1, x2] of [[20, 24], [31, 33], [42, 40]]) line(c, [[x1, 22], [x2, 32]], "#b8661c", 2.2);
    shine(c, 27, 22, 9, 3);
  };
  const fraisier = (c) => {
    paint(c, poly([[8, 50], [56, 38], [56, 52], [8, 60]]), "#f3e2c0");
    paint(c, poly([[8, 50], [56, 38], [56, 42], [8, 54]]), "#ff9ac0", 2);
    paint(c, poly([[8, 36], [56, 24], [56, 38], [8, 50]]), "#fff6e8");
    for (const [x, y] of [[16, 42], [30, 38], [44, 35]]) paint(c, ell(x, y, 5, 4), "#ee3b4f", 1.6);
    paint(c, poly([[8, 36], [56, 24], [48, 18], [4, 30]]), "#ff7aa8", 2.4);
    paint(c, circle(34, 16, 7), "#ee3b4f", 2.2);
    paint(c, poly([[30, 10], [34, 6], [38, 10], [34, 12]]), "#58b84a", 1.6);
    shine(c, 30, 12, 3, 4);
  };
  const muffin = (c) => {
    paint(c, poly([[15, 36], [49, 36], [44, 58], [20, 58]]), "#d9a05b");
    for (const x of [24, 32, 40]) line(c, [[x, 38], [x - 1, 56]], "#a86f2f", 2);
    paint(c, ell(32, 30, 20, 15), "#8a5b3a");
    paint(c, ell(32, 24, 12, 7), "#a87650", 2);
    paint(c, circle(32, 14, 4), "#ee3b2f", 2);
  };
  const pizza = (c) => {
    paint(c, poly([[8, 14], [56, 14], [32, 60]]), "#ffc94d");
    paint(c, rr(7, 9, 50, 9, 4), "#c97a30");
    for (const [x, y] of [[24, 24], [38, 24], [31, 38], [29, 28]]) paint(c, circle(x, y, 4.4), "#d6362c", 1.8);
  };
  const iceCream = (c) => {
    paint(c, poly([[21, 33], [43, 33], [32, 61]]), "#e0a45a");
    line(c, [[25, 38], [37, 38]], "#a8691f", 1.8);
    line(c, [[28, 46], [36, 46]], "#a8691f", 1.8);
    paint(c, circle(32, 27, 13), "#ff9fd1");
    paint(c, circle(32, 15, 10), "#fff2b8");
    paint(c, circle(32, 5, 3), "#ee3b2f", 2);
  };
  const popsicle = (c) => {
    paint(c, rr(28, 38, 8, 22, 3), "#e0b680");
    paint(c, rr(18, 4, 28, 40, 14), "#58c8ff");
    paint(c, rr(18, 4, 28, 18, 9), "#ff7aa8", 2.2);
    shine(c, 22, 10, 4, 22);
  };
  const cheese = (c) => {
    paint(c, poly([[6, 40], [58, 22], [58, 46], [6, 46]]), "#ffd23e");
    paint(c, poly([[6, 40], [58, 22], [58, 28], [6, 46]]), "#ffe27a", 2);
    paint(c, circle(22, 41, 3.4), "#e9a91d", 1.6);
    paint(c, circle(40, 36, 3), "#e9a91d", 1.6);
    paint(c, circle(48, 40, 2.4), "#e9a91d", 1.6);
  };
  const yogurt = (c) => {
    paint(c, rr(16, 8, 32, 8, 3), "#dfe5ef");
    paint(c, poly([[16, 16], [48, 16], [43, 58], [21, 58]]), "#fff");
    paint(c, poly([[17, 28], [47, 28], [45, 44], [19, 44]]), "#ff7aa8", 2.2);
    paint(c, circle(32, 36, 4), "#ffe27a", 1.8);
  };
  const sausage = (c) => {
    c.save();
    c.translate(32, 34);
    c.rotate(-0.5);
    paint(c, rr(-28, -9, 56, 18, 9), "#b8402f");
    for (const [x, y] of [[-14, -2], [-2, 3], [10, -3], [18, 2]]) paint(c, circle(x, y, 2.4), "#f1c9b8", 1.2);
    c.restore();
    line(c, [[8, 20], [4, 12]], "#d9a05b", 2.6);
    line(c, [[56, 48], [60, 56]], "#d9a05b", 2.6);
  };

  // ---------- Les produits ----------
  // f : faim rendue, t : soif rendue (négatif : ça donne soif). drink : on boit, sinon on mange.

  const PRODUCTS = {
    "eau-s": { name: "Petite eau", t: 16, drink: true, draw: bottle({ body: "#bfe8ff", cap: "#2f7fd0", label: "#fff" }) },
    "eau-m": { name: "Bouteille d'eau", t: 28, drink: true, draw: bottle({ body: "#aee0ff", cap: "#1f6fc0", label: "#e9f7ff" }) },
    "eau-g": { name: "Grande bouteille d'eau", t: 50, drink: true, draw: bottle({ body: "#9ed8ff", cap: "#1f6fc0", label: "#e9f7ff", big: true }) },
    "jus-pomme": { name: "Jus de pomme", f: 5, t: 30, drink: true, draw: bottle({ body: "#ffd24e", cap: "#4aa83a", label: "#ee3b2f" }) },
    "jus-tomate": { name: "Jus de tomate", f: 7, t: 26, drink: true, draw: bottle({ body: "#e83a2f", cap: "#2a1d33", label: "#fff1d0" }) },
    "jus-orange": { name: "Jus d'orange", f: 5, t: 30, drink: true, draw: bottle({ body: "#ff9a1f", cap: "#58b84a", label: "#fff1d0" }) },
    lait: { name: "Lait", f: 10, t: 24, drink: true, draw: carton({ body: "#fff", dot: "#2f7fd0" }) },
    cola: { name: "Soda cola", f: 2, t: 26, drink: true, draw: can({ body: "#d6362c", band: "#fff" }) },
    "the-glace": { name: "Thé glacé", t: 32, drink: true, draw: can({ body: "#f0b34a", band: "#fff0c8" }) },
    "sirop-menthe": { name: "Sirop de menthe", t: 22, drink: true, draw: bottle({ body: "#5fd99a", cap: "#2a1d33", label: "#e9fff3" }) },
    "sirop-grenadine": { name: "Sirop de grenadine", t: 22, drink: true, draw: bottle({ body: "#ff4f6d", cap: "#2a1d33", label: "#ffe9ee" }) },
    pizza: { name: "Pizza surgelée", f: 55, t: -4, draw: pizza },
    glace: { name: "Glace", f: 12, t: 8, draw: iceCream },
    "glace-baton": { name: "Bâtonnet glacé", f: 8, t: 10, draw: popsicle },
    chips: { name: "Chips", f: 22, t: -6, draw: bag({ body: "#f0b030", accent: "#ee3b2f" }) },
    bonbons: { name: "Bonbons", f: 8, t: -3, draw: candy },
    compote: { name: "Compote", f: 16, t: 6, draw: jar({ inside: "#f6b25a", lid: "#58b84a" }) },
    conserve: { name: "Haricots en boîte", f: 32, t: -2, draw: tin({ label: "#ee3b2f" }) },
    saucisson: { name: "Saucisson", f: 24, t: -6, draw: sausage },
    baguette: { name: "Baguette", f: 30, t: -2, draw: loaf },
    tarte: { name: "Tarte aux courges", f: 48, t: -2, draw: pie },
    biscuits: { name: "Biscuits", f: 18, t: -3, draw: cookie },
    muffin: { name: "Muffin", f: 22, t: -2, draw: muffin },
    croissant: { name: "Croissant", f: 18, t: -3, draw: croissant },
    fraisier: { name: "Part de fraisier", f: 26, t: -2, draw: fraisier },
    pomme: { name: "Pomme", f: 13, t: 7, draw: apple("#e8362f") },
    banane: { name: "Banane", f: 17, t: 2, draw: banana },
    orange: { name: "Orange", f: 12, t: 12, draw: orange },
    tomate: { name: "Tomate", f: 8, t: 8, draw: tomato },
    carotte: { name: "Carotte", f: 9, t: 3, draw: carrot },
    salade: { name: "Salade", f: 10, t: 6, draw: salad },
    fromage: { name: "Fromage", f: 20, t: -2, draw: cheese },
    yaourt: { name: "Yaourt", f: 12, t: 8, draw: yogurt },
  };

  // Les rayons du supermarché, dans l'ordre où l'on y passe, puis la vitrine du Kafé Chez Kaf.
  const SHELVES = {
    frigo: { title: "Boissons", items: ["eau-s", "eau-m", "eau-g", "jus-pomme", "jus-tomate", "jus-orange", "lait", "cola", "the-glace", "sirop-menthe", "sirop-grenadine"] },
    congelo: { title: "Congélateur", items: ["pizza", "glace", "glace-baton"] },
    epicerie: { title: "Épicerie", items: ["chips", "bonbons", "compote", "conserve", "saucisson", "biscuits"] },
    boulangerie: { title: "Boulangerie", items: ["baguette", "tarte", "biscuits", "muffin"] },
    primeurs: { title: "Primeurs", items: ["pomme", "banane", "orange", "tomate", "carotte", "salade"] },
    frais: { title: "Rayon frais", items: ["fromage", "yaourt", "lait"] },
    patisserie: { title: "Vitrine du Kafé", items: ["croissant", "fraisier", "muffin", "tarte", "biscuits"] },
  };

  // Le dessin d'un produit, en grand (une fois, puis recopié).
  const drawn = new Map();
  function icon(id, size = 64) {
    if (!drawn.has(id)) {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const c = canvas.getContext("2d");
      c.scale(2, 2);
      PRODUCTS[id]?.draw(c);
      drawn.set(id, canvas);
    }
    const copy = document.createElement("canvas");
    copy.width = size;
    copy.height = size;
    copy.getContext("2d").drawImage(drawn.get(id), 0, 0, size, size);
    return copy;
  }

  // ---------- Le sac ----------

  const Hud = () => window.WorldHud;
  let busy = false;
  const state = { id: "", items: {}, ready: false, shelf: "" };
  let hooks = { flash: () => {}, sound: () => {} };

  const total = () => Object.values(state.items).reduce((sum, n) => sum + n, 0);
  const count = (id) => state.items[id] || 0;

  function save() {
    if (!state.ready) return;
    try { localStorage.setItem(`${STORE}-${state.id}`, JSON.stringify(state.items)); } catch {}
  }

  function start(id) {
    const who = id || "anonyme";
    if (state.ready && state.id === who) return;
    state.id = who;
    state.items = {};
    try {
      const saved = JSON.parse(localStorage.getItem(`${STORE}-${who}`) || "null");
      for (const [key, n] of Object.entries(saved || {})) if (PRODUCTS[key] && n > 0) state.items[key] = Math.min(MAX_EACH, Math.floor(n));
    } catch {}
    state.ready = true;
    render();
  }

  // De la place pour ce produit ? Renvoie le motif du refus, ou "".
  function room(id) {
    if (!PRODUCTS[id] || !state.ready) return "Pas de sac pour l'instant.";
    if (total() >= MAX_ALL) return "Ton sac est plein.";
    if (count(id) >= MAX_EACH) return `Tu as déjà ${MAX_EACH} ${PRODUCTS[id].name.toLowerCase()}.`;
    return "";
  }

  const priceOf = (id) => Number(Hud()?.state.shop?.[id]) || 0;

  // Acheter un produit : le site encaisse (solde vérifié côté serveur), puis il entre dans le sac. Renvoie le motif du refus, ou "".
  async function buy(id) {
    if (busy) return "Un instant…";
    const refused = room(id);
    if (refused) return refused;
    const hud = Hud();
    const price = priceOf(id);
    if (!hud?.state.ready || !price) return "Le supermarché est fermé pour l'instant.";
    if (hud.state.balance < price) return `Il te faut ${price} Kafpoint${price > 1 ? "s" : ""}.`;
    busy = true;
    try {
      const response = await fetch("/api/monde", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "buy", item: id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) return data.error || "La caisse ne répond pas. Réessaie.";
      hud.setBalance(data.balance);
      state.items[id] = count(id) + 1;
      save();
      return "";
    } catch {
      return "La caisse ne répond pas. Réessaie.";
    } finally {
      busy = false;
      render();
    }
  }

  const sign = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
  function effects(id) {
    const p = PRODUCTS[id];
    const parts = [];
    if (p.f) parts.push(`Faim ${sign(p.f)}`);
    if (p.t) parts.push(`Soif ${sign(p.t)}`);
    return parts.join(" · ");
  }

  // Un produit trouvé (repêché dans les Égouts…) : il entre dans le sac sans passer par la caisse. Renvoie le
  // motif du refus, ou "".
  function give(id) {
    const refused = room(id);
    if (refused) return refused;
    state.items[id] = count(id) + 1;
    save();
    render();
    return "";
  }

  // Manger ou boire un produit du sac : les jauges se remplissent (ou se vident un peu, pour un salé).
  function use(id) {
    const p = PRODUCTS[id];
    const needs = window.WorldNeeds;
    if (!p || !count(id) || !needs?.state.ready) return;
    const helps = (p.f > 0 && needs.state.food < 99.5) || (p.t > 0 && needs.state.thirst < 99.5);
    if (!helps) {
      hooks.flash(p.drink ? "Tu n'as pas soif pour l'instant." : "Tu n'as pas faim pour l'instant.");
      return;
    }
    state.items[id] -= 1;
    if (!state.items[id]) delete state.items[id];
    save();
    needs.give({ f: p.f || 0, t: p.t || 0 });
    hooks.sound(p.drink ? "slurp" : "crunch");
    hooks.flash(`${p.drink ? "Tu bois" : "Tu manges"} : ${p.name.toLowerCase()}. ${effects(id)}`);
    render();
  }

  // ---------- L'écran ----------

  function row({ id, action, label, disabled = false, badge = "" }) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "monde-bar-item";
    button.disabled = disabled;
    const img = icon(id, 46);
    img.className = "monde-bar-icon";
    const text = document.createElement("span");
    text.className = "monde-bar-text";
    const strong = document.createElement("strong");
    strong.textContent = PRODUCTS[id].name + (badge ? `  ${badge}` : "");
    const small = document.createElement("small");
    small.textContent = effects(id) || "Rien de spécial";
    text.append(strong, small);
    const pill = document.createElement("span");
    pill.className = "monde-bar-price";
    pill.textContent = label;
    button.append(img, text, pill);
    button.addEventListener("click", action);
    li.append(button);
    return li;
  }

  function render() {
    const badge = $("#mondeBagCount");
    if (badge) {
      badge.textContent = String(total());
      badge.hidden = !total();
    }
    if (!$("#mondeBag")?.hidden) renderBag();
    if (!$("#mondeShelf")?.hidden) renderShelf();
  }

  function renderBag() {
    const list = $("#mondeBagList");
    list.replaceChildren();
    const ids = Object.keys(PRODUCTS).filter((id) => count(id));
    for (const id of ids) list.append(row({ id, label: PRODUCTS[id].drink ? "Boire" : "Manger", badge: `×${count(id)}`, action: () => use(id) }));
    $("#mondeBagCap").textContent = `${total()} / ${MAX_ALL}`;
    $("#mondeBagNote").textContent = ids.length ? "Un clic : tu manges ou tu bois un produit. Le sac se remplit dans les rayons du supermarché, par la porte de la laverie, sur les Toits." : "Ton sac est vide. Le supermarché est derrière la porte de la laverie, sur les Toits.";
  }

  function renderShelf() {
    const shelf = SHELVES[state.shelf];
    if (!shelf) return;
    $("#mondeShelfTitle").textContent = shelf.title;
    const hud = Hud();
    $("#mondeShelfCap").textContent = `Sac ${total()}/${MAX_ALL}${hud?.state.ready ? ` · ${hud.format(hud.state.balance)} KP` : ""}`;
    const list = $("#mondeShelfList");
    list.replaceChildren();
    for (const id of shelf.items) {
      const own = count(id);
      const price = priceOf(id);
      list.append(row({
        id,
        label: price ? `${price} KP` : "—",
        badge: own ? `×${own}` : "",
        disabled: busy || !price || total() >= MAX_ALL || own >= MAX_EACH || (Hud()?.state.balance ?? 0) < price,
        action: async () => {
          const refused = await buy(id);
          const note = $("#mondeShelfNote");
          note.dataset.error = String(Boolean(refused));
          note.textContent = refused || `${PRODUCTS[id].name} : ${price} KP. Dans le sac.`;
          if (!refused) {
            hooks.sound("coin");
            shelfTaken?.(id);
          }
        },
      }));
    }
  }

  let shelfTaken = null;
  const bagOpen = () => !$("#mondeBag").hidden;
  const shelfOpen = () => !$("#mondeShelf").hidden;

  function openBag(show = true) {
    if (show) {
      $("#mondeShelf").hidden = true;
      $("#mondeBag").hidden = false;
      renderBag();
    } else $("#mondeBag").hidden = true;
    $("#mondeBagOpen")?.setAttribute("aria-expanded", String(show));
  }

  // Un rayon : le sac est refermé, la liste s'affiche. taken(id) est appelé à chaque produit pris (animation du décor).
  function openShelf(id, taken) {
    if (!SHELVES[id] || !state.ready) return;
    state.shelf = id;
    shelfTaken = taken || null;
    $("#mondeBag").hidden = true;
    $("#mondeShelf").hidden = false;
    $("#mondeShelfNote").textContent = "Chaque produit se paie en Kafpoints. Le sac contient 20 produits au plus, 6 de chaque.";
    $("#mondeShelfNote").dataset.error = "false";
    renderShelf();
  }

  function closeShelf() {
    $("#mondeShelf").hidden = true;
    state.shelf = "";
  }

  function build(config) {
    hooks = { ...hooks, ...config };
    $("#mondeBagOpen")?.addEventListener("click", () => openBag(!bagOpen()));
    $("#mondeBagClose")?.addEventListener("click", () => openBag(false));
    $("#mondeShelfClose")?.addEventListener("click", closeShelf);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      openBag(false);
      closeShelf();
    });
    render();
    Hud()?.on?.("change", () => { if (shelfOpen()) renderShelf(); });
  }

  window.WorldInventory = { build, start, buy, give, use, count, total, icon, openShelf, closeShelf, openBag, isOpen: () => bagOpen() || shelfOpen(), products: PRODUCTS, shelves: SHELVES };
})();
