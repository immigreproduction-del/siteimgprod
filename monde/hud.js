/* Mon niveau dans le Kafmonde et mes Kafpoints, en haut de l'écran, avec la fiche détaillée.
   L'XP vient du serveur online : chaque tranche de 30 s où l'on fait quelque chose compte (message
   « act »), le site crédite par paquets et renvoie le compte exact (message « xp »). Entre deux, on
   avance ici, pour que la barre bouge tout de suite. Les règles sont celles de functions/api/_monde.js. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const SEEN_KEY = "monde-niveaux-vu";
  const TITLES = [[30, "Kafmonarque"], [20, "Légende du Kafmonde"], [15, "Roi de la piste"], [10, "Pilier de comptoir"], [5, "Habitué"], [3, "Kafvillois"], [1, "Touriste"]];
  const stepXp = (level) => 100 + 50 * (level - 1);
  const number = new Intl.NumberFormat("fr-FR");

  const state = {
    ready: false, xp: 0, level: 1, into: 0, need: 100, title: "Touriste", today: 0, balance: 0, menu: [],
    pending: 0,              // tranches comptées ici mais pas encore confirmées par le site
    rules: { xpPerUnit: 5, unitSeconds: 30, dailyUnits: 240, levelReward: 10, drinkSeconds: 240 },
  };
  const handlers = { levelUp: [], reward: [], change: [] };
  const emit = (name, value) => handlers[name].forEach((handler) => handler(value));

  function levelOf(xp) {
    let level = 1;
    let floor = 0;
    while (xp >= floor + stepXp(level) && level < 500) {
      floor += stepXp(level);
      level += 1;
    }
    return { level, xp, into: xp - floor, need: stepXp(level), title: TITLES.find(([min]) => level >= min)[1] };
  }

  async function load() {
    try {
      const response = await fetch("/api/monde", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (!response.ok) return false;
      const data = await response.json();
      Object.assign(state, data, { ready: true, pending: 0 });
      render();
      return true;
    } catch {
      return false;
    }
  }

  function setXp(xp) {
    const before = state.level;
    Object.assign(state, levelOf(xp));
    if (state.level > before) emit("levelUp", state.level);
    render();
  }

  // Une tranche comptée par le serveur (rien au-delà des 2 h du jour).
  function unit() {
    if (!state.ready || state.today >= state.rules.dailyUnits) return;
    state.today += 1;
    state.pending += 1;
    setXp(state.xp + state.rules.xpPerUnit);
  }

  // Le compte exact, renvoyé par le site après un paquet (avec les Kafpoints des niveaux franchis).
  function confirm(result) {
    if (!state.ready || !Number.isFinite(result?.xp)) return;
    if (Number.isFinite(result.today)) state.today = result.today;
    state.pending = 0;
    setXp(Math.max(result.xp, 0));
    if (result.kp > 0) {
      state.balance += result.kp;
      emit("reward", result);
      render();
    }
  }

  function setBalance(balance) {
    if (!Number.isFinite(balance)) return;
    state.balance = balance;
    render();
  }

  const minutes = (units) => {
    const total = Math.round((units * state.rules.unitSeconds) / 60);
    return total >= 60 ? `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}` : `${total} min`;
  };

  function render() {
    const chip = $("#mondeMe");
    if (!chip || !state.ready) return;
    chip.hidden = false;
    const progress = Math.max(0, Math.min(1, state.into / state.need));
    chip.style.setProperty("--p", progress.toFixed(3));
    $("#mondeLevel").textContent = String(state.level);
    $("#mondeTitle").textContent = state.title;
    $("#mondeKp").textContent = number.format(state.balance);
    chip.setAttribute("aria-label", `Niveau ${state.level}, ${state.title}. ${number.format(state.balance)} Kafpoints.`);
    const panel = $("#mondeProfile");
    panel.style.setProperty("--p", progress.toFixed(3));
    $("#mondeProfileLevel").textContent = String(state.level);
    $("#mondeProfileTitle").textContent = state.title;
    $("#mondeProfileXp").textContent = `${number.format(state.into)} / ${number.format(state.need)} XP avant le niveau ${state.level + 1}`;
    const capped = state.today >= state.rules.dailyUnits;
    $("#mondeProfileToday").textContent = capped
      ? `Aujourd'hui : les ${minutes(state.rules.dailyUnits)} sont faites, l'XP reprend demain.`
      : `Aujourd'hui : ${minutes(state.today)} d'activité comptées sur ${minutes(state.rules.dailyUnits)}.`;
    $("#mondeProfileRule").textContent = `Bouge, parle, danse, trinque : chaque demi-minute éveillée rapporte ${state.rules.xpPerUnit} XP. Au dodo, rien.`;
    $("#mondeProfileReward").textContent = `Chaque niveau te donne ${state.rules.levelReward} Kafpoints.`;
    $("#mondeProfileKp").textContent = number.format(state.balance);
    emit("change", state);
  }

  function build() {
    const chip = $("#mondeMe");
    const panel = $("#mondeProfile");
    for (const coin of document.querySelectorAll(".monde-coin")) window.WorldArt.kafCoin(coin.getContext("2d"), coin.width / 2, coin.height / 2, coin.width / 2 - 2);
    let seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === "1"; } catch {}
    chip.dataset.fresh = String(!seen);
    const toggle = (open) => {
      panel.hidden = !open;
      chip.setAttribute("aria-expanded", String(open));
      if (open && chip.dataset.fresh === "true") {
        chip.dataset.fresh = "false";
        try { localStorage.setItem(SEEN_KEY, "1"); } catch {}
      }
    };
    chip.addEventListener("click", () => toggle(panel.hidden));
    $("#mondeProfileClose").addEventListener("click", () => toggle(false));
    document.addEventListener("pointerdown", (event) => {
      if (!panel.hidden && !panel.contains(event.target) && !chip.contains(event.target)) toggle(false);
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") toggle(false); });
  }

  window.WorldHud = {
    state, build, load, unit, confirm, setBalance, levelOf,
    titleOf: (level) => TITLES.find(([min]) => level >= min)[1],
    on: (name, handler) => handlers[name]?.push(handler),
    format: (value) => number.format(value),
  };
})();
