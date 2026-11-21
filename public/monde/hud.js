/* Mon XP dans le Kafmonde et mes Kafpoints, en haut de l'écran, avec la fiche détaillée.
   L'XP est un simple nombre, sans niveaux (comme sur Blablaland). Elle vient du serveur online :
   seul le temps éveillé compte, par tranches de 30 s (message « act »), et trois minutes éveillées
   rapportent 1 XP, le site crédite par paquets et renvoie le compte exact (message « xp »). Entre deux,
   on avance ici, pour que le compteur bouge tout de suite. Les règles sont celles de
   functions/api/_monde.js. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const SEEN_KEY = "monde-xp-vu";
  const number = new Intl.NumberFormat("fr-FR");

  const state = {
    ready: false, xp: 0, today: 0, balance: 0, menu: [],
    pending: 0,              // tranches comptées ici mais pas encore confirmées par le site
    rules: { unitsPerXp: 6, unitSeconds: 30, dailyUnits: 240, drinkSeconds: 240 },
  };
  const handlers = { change: [] };
  const emit = (name, value) => handlers[name].forEach((handler) => handler(value));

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

  // Des tranches comptées par le serveur (rien au-delà des 2 h du jour) : 1 XP toutes les unitsPerXp.
  function unit(count = 1) {
    if (!state.ready) return;
    for (let i = 0; i < count && state.today < state.rules.dailyUnits; i += 1) {
      state.today += 1;
      state.pending += 1;
      if (state.today % state.rules.unitsPerXp === 0) state.xp += 1;
    }
    render();
  }

  // Le compte exact, renvoyé par le site après un paquet.
  function confirm(result) {
    if (!state.ready || !Number.isFinite(result?.xp)) return;
    if (Number.isFinite(result.today)) state.today = result.today;
    state.pending = 0;
    state.xp = Math.max(result.xp, 0);
    render();
  }

  function setBalance(balance) {
    if (!Number.isFinite(balance)) return;
    state.balance = balance;
    render();
    // Un achat : les missions du comptoir (missions.js) redemandent au site où elles en sont.
    window.WorldMissions?.spent?.();
  }

  const minutes = (units) => {
    const total = Math.round((units * state.rules.unitSeconds) / 60);
    return total >= 60 ? `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")}` : `${total} min`;
  };

  function render() {
    const chip = $("#mondeMe");
    if (!chip || !state.ready) return;
    chip.hidden = false;
    $("#mondeXp").textContent = number.format(state.xp);
    $("#mondeKp").textContent = number.format(state.balance);
    chip.setAttribute("aria-label", `${number.format(state.xp)} XP. ${number.format(state.balance)} Kafpoints.`);
    $("#mondeProfileXp").textContent = number.format(state.xp);
    const capped = state.today >= state.rules.dailyUnits;
    $("#mondeProfileToday").textContent = capped
      ? `Aujourd'hui : les ${minutes(state.rules.dailyUnits)} sont faites, l'XP reprend demain.`
      : `Aujourd'hui : ${minutes(state.today)} d'activité comptées sur ${minutes(state.rules.dailyUnits)}.`;
    const minute = (state.rules.unitsPerXp * state.rules.unitSeconds) / 60;
    $("#mondeProfileRule").textContent = `Bouge, parle, danse, trinque : ${minute === 1 ? "chaque minute éveillée rapporte" : `${minute} minutes éveillées rapportent`} 1 XP. Au dodo, rien.`;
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
    state, build, load, unit, confirm, setBalance,
    on: (name, handler) => handlers[name]?.push(handler),
    format: (value) => number.format(value),
  };
})();
