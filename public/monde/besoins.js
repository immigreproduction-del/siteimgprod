/* Kafmonde — la faim et la soif : deux jauges de 100 à 0, en haut près de l'XP. Tout est calculé ici, sur
   l'horloge de la page (rien n'est demandé au serveur) et gardé sur l'appareil, par compte. C'est bouger qui les
   vide : marcher (le rythme de référence), plus encore grimper, nager ou être en l'air, et un peu à chaque saut. À
   l'arrêt (planté là, assis), en dodo ou page fermée, ça ne baisse presque pas (voir RATE).
   Plus c'est vide, plus on traîne : le niveau de fatigue (0 à 3) règle la marche et le saut (physics.js), et
   voyage avec l'état du perso pour que chacun voie les autres ralentir. Jamais de mort, jamais de blocage :
   même épuisé on avance, à 30 % de la vitesse. Boire et manger remplissent : les verres et plats du bar, du
   Kebab des Sables, du studio (canettes gratuites), du banquet du Trône. Pour tout le monde, pas de réglage. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const STORE = "monde-besoins";
  const FULL = { food: 105 * 60, thirst: 65 * 60 };   // secondes éveillé en marchant pour tout vider
  // Vitesse de consommation selon ce qu'on fait (1 = en marche). À l'arrêt, presque rien.
  const RATE = { walk: 1, effort: 1.3, still: 0.05, asleep: 0.03 };
  const AWAY = 0.03;                                  // une absence (page fermée ou cachée) : comme en dodo
  const AWAY_FLOOR = 8;                               // en revenant, jamais en dessous de ça (si on était au-dessus)
  const JUMP_COST = 0.12;                             // points perdus par saut
  const LEVELS = [25, 10, 0.5];                       // sous 25 % : traîne ; sous 10 % : ultra ralenti ; vide : épuisé
  const NAMES = { food: "Faim", thirst: "Soif" };

  // Ce que chaque verre ou plat rend (t : soif, f : faim). Les canettes du frigo du studio sont gratuites.
  const GAIN = {
    pression: { t: 22 }, brune: { t: 18, f: 8 }, neon: { t: 25 }, diabolo: { t: 40 }, tournee: { t: 22 },
    cafe: { t: 18, f: 4 }, soupe: { f: 32, t: 10 }, kebab: { f: 55 }, kebabalg: { f: 55 }, the: { t: 35 },
    // Le Kafé Chez Kaf : ses boissons chaudes, puis ses pâtisseries (mangées sur place, en main).
    "cappu-pistache": { t: 22, f: 6 }, "cappu-vanille": { t: 22, f: 6 }, "cappu-noisette": { t: 22, f: 6 }, chocolat: { t: 20, f: 12 },
    macchiato: { t: 22, f: 6 }, "the-cannelle": { t: 35 }, "chocolat-noel": { t: 22, f: 14 },
    croissant: { f: 22 }, cookie: { f: 16 }, muffin: { f: 24 }, fraisier: { f: 28, t: 4 }, fondant: { f: 30 }, "pain-epice": { f: 18 }, buche: { f: 30 }, "etoile-cannelle": { f: 12 },
    // Le saloon d'Armadillo.
    whisky: { t: 8 }, bourbon: { t: 10 }, rhum: { t: 8 }, moonshine: { t: 5 }, "biere-tiede": { t: 20 }, salsepareille: { t: 36 },
    ragout: { f: 50, t: 8 }, haricots: { f: 35 },
    // Le chalet, en haut du télésiège.
    fondue: { f: 55, t: 4 }, raclette: { f: 55 }, tartiflette: { f: 50 }, croute: { f: 38 }, "tarte-myrtilles": { f: 24, t: 2 },
    "chocolat-chalet": { t: 22, f: 12 }, "vin-chaud": { t: 24 }, genepi: { t: 8 },
    // Le distributeur de la Gare Kafville.
    kafcola: { t: 28 }, "kafcola-zero": { t: 28 }, "orange-bulles": { t: 28 }, limonade: { t: 30 }, "pomme-bulles": { t: 28 },
    "soda-fraise": { t: 28 }, tropical: { t: 28 }, "menthe-glacee": { t: 32 }, "the-peche": { t: 32 }, "kafe-glace": { t: 22, f: 3 },
    kafeine: { t: 20, f: 2 }, eau: { t: 40 }, "eau-gazeuse": { t: 36 },
    soda0: { t: 25 }, soda1: { t: 25 }, soda2: { t: 25 }, soda3: { t: 25 }, soda4: { t: 25 },
  };

  const state = { ready: false, food: 100, thirst: 100, id: "", last: 0, savedAt: 0, saveTimer: 0, grumbleAt: 0, tier: 0 };
  let hooks = { murmur: () => {}, flash: () => {}, sound: () => {}, change: () => {} };

  const clamp = (value) => Math.max(0, Math.min(100, value));
  const tierOf = (value) => (value <= LEVELS[2] ? 3 : value < LEVELS[1] ? 2 : value < LEVELS[0] ? 1 : 0);
  const tier = () => Math.max(tierOf(state.food), tierOf(state.thirst));

  function save() {
    if (!state.ready) return;
    try {
      localStorage.setItem(`${STORE}-${state.id}`, JSON.stringify({ f: Math.round(state.food * 10) / 10, t: Math.round(state.thirst * 10) / 10, at: Date.now(), last: state.last }));
    } catch {}
  }

  // En arrivant (le compte est connu) : on reprend les jauges de cet appareil, et l'absence les a un peu vidées.
  function start(id) {
    if (state.ready && state.id === (id || "anonyme")) return;   // un changement de lieu rouvre la connexion, pas les jauges
    state.id = id || "anonyme";
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(`${STORE}-${state.id}`) || "null"); } catch {}
    if (saved && Number.isFinite(saved.f) && Number.isFinite(saved.t)) {
      const away = Math.max(0, Math.min(24 * 3600, (Date.now() - (saved.at || Date.now())) / 1000));
      const lose = (value, full) => (value <= AWAY_FLOOR ? value : Math.max(AWAY_FLOOR, value - (away / full) * 100 * AWAY));
      state.food = clamp(lose(saved.f, FULL.food));
      state.thirst = clamp(lose(saved.t, FULL.thirst));
      state.last = saved.last || 0;
    } else {
      state.food = 100;
      state.thirst = 100;
    }
    state.ready = true;
    state.tier = tier();
    state.grumbleAt = performance.now() + 40_000;
    render();
    hooks.change(state.tier);
  }

  // Une image de jeu : awake (pas en dodo), moving (en marche), effort (grimpe, nage, en l'air), jumps (sauts depuis la dernière image).
  function tick(dt, { awake = true, moving = false, effort = false, jumps = 0 } = {}) {
    if (!state.ready) return;
    const rate = (effort ? RATE.effort : moving ? RATE.walk : awake ? RATE.still : RATE.asleep) * dt;
    state.food = clamp(state.food - (rate * 100) / FULL.food - jumps * JUMP_COST * 0.5);
    state.thirst = clamp(state.thirst - (rate * 100) / FULL.thirst - jumps * JUMP_COST);
    const now = performance.now();
    if (now - state.savedAt > 10_000) { state.savedAt = now; save(); }
    const next = tier();
    if (next !== state.tier) {
      const worse = next > state.tier;
      state.tier = next;
      if (worse) hooks.flash(next >= 3 ? "Tu es à bout : trouve de quoi boire ou manger." : next === 2 ? "Tu n'en peux presque plus…" : "Tu commences à traîner : il faudrait boire ou manger.");
      hooks.change(next);
    }
    // Le ventre ou la gorge se plaignent, de loin en loin.
    if (awake && now > state.grumbleAt && (state.food < 50 || state.thirst < 50)) {
      const hungry = state.food < state.thirst;
      hooks.murmur(hungry ? ["*mon ventre gargouille*", "j'ai faim…", "un kebab, vite"][Math.floor(Math.random() * 3)] : ["*gorge sèche*", "j'ai soif…", "une canette, vite"][Math.floor(Math.random() * 3)]);
      if (hungry) hooks.sound("gurgle");
      state.grumbleAt = now + 70_000 + Math.random() * 60_000 - (tier() >= 2 ? 30_000 : 0);
    }
    if (Math.floor(now / 500) !== Math.floor((now - dt * 1000) / 500)) render();
  }

  // La page était cachée (autre onglet, téléphone verrouillé) : le temps passé compte comme une absence.
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!hiddenAt || !state.ready) return;
    const away = Math.min(24 * 3600, (Date.now() - hiddenAt) / 1000);
    hiddenAt = 0;
    if (state.food > AWAY_FLOOR) state.food = clamp(Math.max(AWAY_FLOOR, state.food - (away / FULL.food) * 100 * AWAY));
    if (state.thirst > AWAY_FLOOR) state.thirst = clamp(Math.max(AWAY_FLOOR, state.thirst - (away / FULL.thirst) * 100 * AWAY));
    state.tier = tier();
    save();
    render();
    hooks.change(state.tier);
  });

  function give({ f = 0, t = 0 }) {
    if (!state.ready) return;
    const before = [state.food, state.thirst];
    state.food = clamp(state.food + f);
    state.thirst = clamp(state.thirst + t);
    state.tier = tier();
    for (const [name, index] of [["food", 0], ["thirst", 1]]) {
      if ((name === "food" ? f : t) > 0 && (name === "food" ? state.food : state.thirst) > before[index]) pulse(name);
    }
    save();
    render();
    hooks.change(state.tier);
  }

  // Un verre ou un plat que je viens de recevoir. stamp : l'heure du verre, pour ne pas le compter deux fois
  // (la page le redemande au serveur en changeant de lieu ou en rechargeant).
  function consume(item, stamp) {
    const gain = GAIN[item];
    if (!gain || !state.ready || (stamp && Math.abs(stamp - state.last) <= 2)) return;
    if (stamp) state.last = stamp;
    give(gain);
  }

  function pulse(name) {
    const element = $(name === "food" ? "#mondeNeedFood" : "#mondeNeedThirst");
    if (!element) return;
    element.classList.remove("is-gain");
    void element.offsetWidth;
    element.classList.add("is-gain");
  }

  function render() {
    const box = $("#mondeNeeds");
    if (!box) return;
    box.hidden = !state.ready;
    for (const [name, value] of [["food", state.food], ["thirst", state.thirst]]) {
      const element = $(name === "food" ? "#mondeNeedFood" : "#mondeNeedThirst");
      if (!element) continue;
      const level = tierOf(value);
      element.dataset.level = String(level);
      element.firstElementChild.nextElementSibling.firstElementChild.style.width = `${Math.max(2, Math.round(value))}%`;
      const label = `${NAMES[name]} : ${Math.round(value)} %`;
      element.dataset.label = label;
      element.setAttribute("aria-label", label);
    }
  }

  function build(config) {
    hooks = { ...hooks, ...config };
    // Au toucher : le chiffre s'affiche un instant (le survol n'existe pas).
    for (const element of document.querySelectorAll(".monde-need")) {
      element.addEventListener("click", () => {
        element.dataset.show = "true";
        setTimeout(() => { element.dataset.show = "false"; }, 2200);
      });
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
    window.addEventListener("pagehide", save);
  }

  window.WorldNeeds = { build, start, tick, give, consume, tier, state };
})();
