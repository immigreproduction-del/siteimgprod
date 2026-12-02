/* Le KafBar : la carte des verres, payés en Kafpoints. Le site encaisse et renvoie un reçu signé ;
   app.js le passe au serveur online, qui met le verre dans la main du joueur (tout le lieu le voit).
   Ouvert depuis la fiche d'un joueur, la carte sert à lui offrir un verre (sans la tournée).
   À la cabine du DJ de la Kafboîte, c'est la carte des effets (confettis, fumée, lasers).
   Chaque comptoir a sa carte (map.bar.menu) : le KafBar par défaut, le Kafkafé (café, soupe) sur la
   cafetière de la Kafkuisine, le Kebab des Sables (kebabs, thé) à l'échoppe de l'Oasis. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const Art = window.WorldArt;
  const Hud = window.WorldHud;
  const icons = new Map();
  let options = null;
  let busy = "";
  let gift = null;          // { id, name } : le verre est pour quelqu'un d'autre
  let counter = "bar";      // « bar » ou « dj »
  let menuId = "kafbar";    // la carte du comptoir (voir COUNTERS)

  // Les comptoirs : leur nom, ce qu'on y lit en attendant (pour soi, pour quelqu'un), le verre de leur
  // bouton et celui de la fiche ; order range la carte (les cafés ensemble, puis les thés…).
  const COUNTERS = {
    kafbar: { title: "KafBar", icon: "pression", offer: "Offrir un verre", wait: "Le barman prépare ta commande…", waitFor: "Le barman prépare le verre de", served: "Servi au comptoir.", full: "Finis d'abord ton verre." },
    kafkafe: { title: "Kafkafé", icon: "cafe", offer: "Offrir un café", wait: "La cafetière chauffe…", waitFor: "La cafetière chauffe pour", served: "Servi tout chaud.", full: "Finis d'abord ce que tu as en main." },
    kafkebab: { title: "Kebab des Sables", icon: "kebab", offer: "Offrir un kebab", wait: "La broche tourne…", waitFor: "La broche tourne pour", served: "Servi sur le comptoir.", full: "Finis d'abord ce que tu as en main." },
    kafe: { title: "Kafé Chez Kaf", icon: "cappu-vanille", order: ["chocolat-noel", "vin-chaud", "cafe", "cappu-vanille", "cappu-noisette", "cappu-pistache", "macchiato", "the", "the-cannelle", "chocolat"], noel: ["chocolat-noel", "vin-chaud"], offer: "Offrir un kafé", wait: "La machine siffle…", waitFor: "La machine siffle pour", served: "Servi au comptoir, à boire sur place.", full: "Finis d'abord ce que tu as en main." },
    chalet: { title: "Le Chalet", icon: "fondue", order: ["fondue", "raclette", "tartiflette", "croute", "tarte-myrtilles", "chocolat-chalet", "vin-chaud", "genepi"], offer: "Offrir un plat", wait: "Le serveur file en cuisine…", waitFor: "Le serveur file en cuisine pour", served: "Servi bien chaud.", full: "Finis d'abord ce que tu as en main." },
    saloon: { title: "Saloon d'Armadillo", icon: "whisky", order: ["moonshine", "whisky", "rhum", "bourbon", "biere-tiede", "salsepareille", "cafe", "haricots", "ragout"], offer: "Offrir un verre", wait: "Le barman attrape la bouteille…", waitFor: "Le barman attrape la bouteille pour", served: "Servi sec, sur le comptoir.", full: "Finis d'abord ce que tu as en main." },
    distributeur: { title: "Distributeur", icon: "kafcola", order: ["kafcola", "kafcola-zero", "orange-bulles", "limonade", "pomme-bulles", "soda-fraise", "tropical", "menthe-glacee", "the-peche", "kafe-glace", "kafeine", "eau", "eau-gazeuse"], offer: "Offrir une canette", wait: "La machine ronronne…", waitFor: "La machine ronronne pour", served: "Clonk. Dans le bac.", full: "Finis d'abord ce que tu as en main." },
    kafevitrine: { title: "Vitrine du Kafé", icon: "croissant", order: ["pain-epice", "buche", "etoile-cannelle", "croissant", "cookie", "muffin", "fraisier", "fondant"], noel: ["pain-epice", "buche", "etoile-cannelle"], offer: "Offrir une douceur", wait: "Kafette sort une assiette…", waitFor: "Kafette sort une assiette pour", served: "À manger sur place.", full: "Finis d'abord ce que tu as en main." },
  };
  const counterOf = (id) => COUNTERS[id] || COUNTERS.kafbar;

  // Le verre en grand (la tournée : deux chopes qui trinquent).
  function icon(id) {
    // Un même verre peut changer d'allure d'un lieu à l'autre (art.js, localDrinks).
    const key = `${options.map?.()}·${id}`;
    if (!icons.has(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = 80;
      canvas.height = 80;
      canvas.className = "monde-bar-icon";
      const c = canvas.getContext("2d");
      if (EFFECT_ICONS[id]) EFFECT_ICONS[id](c);
      else if (id === "tournee") {
        c.scale(2.4, 2.4);
        Art.drawDrink(c, "pression", 10.5, 29, 1, -0.22, -1);
        Art.drawDrink(c, "pression", 23, 29, 1, 0.22, 1);
      } else {
        c.scale(3, 3);
        Art.drawDrink(c, id, 12.6, 24, 1, 0, 1);
      }
      icons.set(key, canvas);
    }
    return icons.get(key);
  }

  // Les effets du DJ en petit : des confettis, un nuage, trois rayons.
  const EFFECT_ICONS = {
    confettis(c) {
      const colors = ["#ff5fb4", "#ffd23e", "#62d9ff", "#8dff7a", "#b48cff"];
      for (let i = 0; i < 16; i += 1) {
        c.save();
        c.translate(14 + ((i * 37) % 54), 12 + ((i * 23) % 56));
        c.rotate(i * 0.9);
        c.fillStyle = colors[i % colors.length];
        c.fillRect(-5, -2, 10, 4);
        c.restore();
      }
    },
    fumee(c) {
      for (const [x, y, r] of [[26, 50, 18], [44, 44, 22], [58, 54, 15], [38, 58, 16]]) {
        const glow = c.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, "rgba(225, 205, 255, .95)");
        glow.addColorStop(1, "rgba(200, 160, 255, 0)");
        c.fillStyle = glow;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
    laser(c) {
      c.lineCap = "round";
      [["#ff2bd6", 0.55], ["#3dff8a", 0], ["#2bd9ff", -0.55]].forEach(([color, a]) => {
        c.strokeStyle = color;
        c.lineWidth = 3;
        c.shadowColor = color;
        c.shadowBlur = 8;
        c.beginPath();
        c.moveTo(40, 10);
        c.lineTo(40 + Math.sin(a) * 66, 10 + Math.cos(a) * 66);
        c.stroke();
      });
      c.shadowBlur = 0;
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(40, 10, 5, 0, Math.PI * 2);
      c.fill();
    },
  };

  function note(text, error = false) {
    const line = $("#mondeBarNote");
    line.textContent = text;
    line.dataset.error = String(error);
  }

  function render() {
    const { menu, effects = [], balance, ready } = Hud.state;
    $("#mondeBarBalance").textContent = ready ? Hud.format(balance) : "…";
    $("#mondeBarTitle").textContent = counter === "dj" ? "Cabine du DJ" : gift ? `Offrir à ${gift.name}` : counterOf(menuId).title;
    $("#mondeBar").dataset.gift = String(Boolean(gift));
    $("#mondeBar").dataset.counter = counter;
    // Une boisson est à son comptoir (bar), et parfois à d'autres aussi (also).
    // À Noël, certains comptoirs servent en plus leurs boissons de saison (noel), en tête de carte.
    const seasonal = counter === "dj" ? [] : counterOf(menuId).noel || [];
    const winter = window.WorldFete?.season?.() === "noel";
    const items = counter === "dj" ? effects : menu.filter((drink) => seasonal.includes(drink.id) ? winter : ((drink.bar || "kafbar") === menuId || drink.also?.includes(menuId)) && (!gift || !drink.round));
    const rank = counter === "dj" ? null : counterOf(menuId).order;
    if (rank) items.sort((a, b) => (rank.indexOf(a.id) + 1 || 99) - (rank.indexOf(b.id) + 1 || 99));
    $("#mondeBarMenu").replaceChildren(...items.map((drink) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "monde-bar-item";
      button.classList.toggle("is-round", Boolean(drink.round));
      button.disabled = Boolean(busy) || balance < drink.cost;
      const text = document.createElement("span");
      text.className = "monde-bar-text";
      const name = document.createElement("strong");
      name.textContent = drink.name;
      const detail = document.createElement("small");
      detail.textContent = drink.detail;
      text.append(name, detail);
      const price = document.createElement("span");
      price.className = "monde-bar-price";
      price.textContent = busy === drink.id ? "…" : `${drink.cost} KP`;
      button.append(icon(drink.id), text, price);
      button.addEventListener("click", () => order(drink));
      item.append(button);
      return item;
    }));
  }

  async function order(drink) {
    if (busy) return;
    const dj = counter === "dj";
    const place = counterOf(menuId);
    if (!dj && !gift && !drink.round && options.holding()) return note(place.full, true);
    const to = gift;
    busy = drink.id;
    note(dj ? "Le DJ prépare son effet…" : to ? `${place.waitFor} ${to.name}…` : drink.round ? "Le barman sort les chopes pour tout le monde…" : place.wait);
    render();
    try {
      const response = await fetch("/api/monde", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: dj ? "effect" : "order", item: drink.id, map: options.map(), ...(to ? { to: to.id } : {}) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.receipt) throw new Error(data.error || (dj ? "Le DJ ne répond pas. Réessaie." : "Le bar ne répond pas. Réessaie."));
      Hud.setBalance(data.balance);
      busy = "";
      close();
      if (dj) options.onEffect(data.receipt, drink);
      else options.onReceipt(data.receipt, drink, to);
    } catch (error) {
      note(error.message, true);
    } finally {
      busy = "";
      if (isOpen()) render();
    }
  }

  const isOpen = () => !$("#mondeBar").hidden;

  // config.to : { id, name } pour offrir le verre à quelqu'un ; config.counter : « dj » pour la cabine ;
  // config.menu : la carte du comptoir (map.bar.menu, le KafBar sinon).
  function open(config = {}) {
    counter = config.counter === "dj" ? "dj" : "bar";
    gift = counter === "bar" ? config.to || null : null;
    menuId = COUNTERS[config.menu] ? config.menu : "kafbar";
    $("#mondeBar").hidden = false;
    const minutes = Math.round(Hud.state.rules.drinkSeconds / 60);
    if (counter === "dj") note("Payé une fois, vu par toute la salle.");
    else note(gift ? `${gift.name} le reçoit tout de suite dans sa main. Ça dure ${minutes} minutes.` : `${counterOf(menuId).served} Ça dure ${minutes} minutes.`);
    render();
    // Le solde a pu bouger ailleurs (missions, autre page) : on le relit en ouvrant.
    Hud.load().then(() => { if (isOpen() && !busy) render(); });
  }

  function close() {
    $("#mondeBar").hidden = true;
    gift = null;
  }

  function build(config) {
    options = config;
    $("#mondeBarClose").addEventListener("click", close);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
    Hud.on("change", () => { if (isOpen() && !busy) render(); });
    // Le bouton du comptoir (en bas à droite) montre la touche qui l'ouvre : ↓ en général, ↑ là où la carte le dit
    // (map.bar.up : un sol en profondeur, où ↓ ramène dans la salle). app.js y écrit ↓ : on remet la vraie touche.
    const key = $("#mondeActionKey");
    if (key && window.MutationObserver) {
      const fix = () => {
        const up = window.WorldMaps?.[options.map?.()]?.bar?.up;
        if (up && $("#mondeAction")?.dataset.action === "bar" && key.textContent === "↓") key.textContent = "↑";
      };
      new MutationObserver(fix).observe(key, { childList: true, characterData: true, subtree: true });
    }
  }

  // Ce qui est ouvert : « bar », « gift », « dj » ou rien.
  const mode = () => (!isOpen() ? "" : counter === "dj" ? "dj" : gift ? "gift" : "bar");
  window.WorldBar = { build, open, close, isOpen, mode, toggle: (config) => (isOpen() ? close() : open(config)), counter: counterOf };
})();
