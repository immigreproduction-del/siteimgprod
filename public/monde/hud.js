/* Mon XP dans le Kafmonde et mes Kafpoints, en haut de l'écran, avec la fiche détaillée (et le classement XP de tout
   le Kafmonde : /api/monde?vue=classement).
   L'XP est un simple nombre, sans niveaux (comme sur Blablaland). Elle vient du serveur online :
   seul le temps éveillé compte, par tranches de 30 s (message « act »), et trois minutes éveillées
   rapportent 1 XP, le site crédite par paquets et renvoie le compte exact (message « xp »). Entre deux,
   on avance ici, pour que le compteur bouge tout de suite. Les règles sont celles de
   functions/api/_monde.js. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const desktop = document.documentElement.classList.contains("kafapp");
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

  // Le classement XP de tout le Kafmonde, relu à l'ouverture de la fiche (au plus une fois par minute).
  const ranking = { at: 0, busy: false };
  async function loadRanking(force = false) {
    if (ranking.busy) return;
    if (!force && Date.now() - ranking.at < 60_000) {
      if (desktop && ranking.data) renderRanking(ranking.data);
      return;
    }
    ranking.busy = true;
    const list = $("#mondeRankList");
    if (!ranking.at) list.innerHTML = '<li class="is-note">Chargement…</li>';
    try {
      const response = await fetch("/api/monde?vue=classement", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error();
      renderRanking(await response.json());
      ranking.at = Date.now();
    } catch {
      if (!ranking.at) list.innerHTML = "<li class=\"is-note\">Classement indisponible pour l’instant.</li>";
    } finally {
      ranking.busy = false;
    }
  }
  function renderRanking(data) {
    ranking.data = data;
    const list = $("#mondeRankList");
    const podium = $("#atPodium");
    const top = Array.isArray(data?.top) ? data.top : [];
    $("#mondeRankMe").textContent = data?.me ? `Toi : ${number.format(data.me.rank)}${data.me.rank === 1 ? "er" : "e"} sur ${number.format(data.players || 0)}` : "";
    list.replaceChildren();
    if (podium) { podium.replaceChildren(); podium.hidden = !top.length; }
    if (!top.length) {
      list.innerHTML = "<li class=\"is-note\">Personne n’a encore d’XP.</li>";
      return;
    }
    const row = (entry, mine, step = false) => {
      const li = document.createElement("li");
      if (mine) li.classList.add("is-me");
      if (step) li.classList.add("at-step", `is-${entry.rank}`);
      const pos = document.createElement("span");
      pos.className = `monde-rank-pos${entry.rank <= 3 ? ` is-${entry.rank}` : ""}`;
      pos.textContent = entry.rank;
      const initial = () => {
        const letter = document.createElement("span");
        letter.className = "monde-rank-face";
        letter.textContent = Array.from((entry.name || "?").trim())[0]?.toUpperCase() || "?";
        letter.setAttribute("aria-hidden", "true");
        return letter;
      };
      let face;
      if (step && window.WorldLook) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 144;
        canvas.setAttribute("aria-hidden", "true");
        if (mine && window.WorldLook.portrait) {
          window.WorldLook.portrait(canvas, 0);
          face = canvas;
        } else if (window.WorldLook.portraitOf?.(canvas, entry.id, 0)) face = canvas;
      }
      if (!face && entry.avatar) {
        face = document.createElement("img");
        face.src = entry.avatar;
        face.alt = "";
        face.loading = "lazy";
        face.addEventListener("error", () => face.replaceWith(initial()), { once: true });
      }
      if (!face) face = initial();
      face.className = "monde-rank-face";
      const name = document.createElement("span");
      name.className = "monde-rank-name";
      name.textContent = entry.name || "Membre";
      const xp = document.createElement("span");
      xp.className = "monde-rank-xp";
      xp.textContent = `${number.format(entry.xp)} XP`;
      li.append(pos, face, name, xp);
      return li;
    };
    const steps = new Set();
    for (const entry of top) {
      const mine = String(entry.id) === String(data.you);
      const step = podium && entry.rank >= 1 && entry.rank <= 3 && !steps.has(entry.rank);
      if (step) steps.add(entry.rank);
      (step ? podium : list).append(row(entry, mine, step));
    }
    // Hors du top : ma ligne à moi, en bas.
    if (data.me && !top.some((entry) => String(entry.id) === String(data.you))) {
      const gap = document.createElement("li");
      gap.className = "is-note";
      gap.textContent = "…";
      list.append(gap, row({ rank: data.me.rank, name: "Toi", xp: data.me.xp, avatar: "" }, true));
    }
    if (!desktop) list.querySelector(".is-me")?.scrollIntoView?.({ block: "nearest" });
  }

  function build() {
    const chip = $("#mondeMe");
    const panel = $("#mondeProfile");
    if (desktop) {
      const podium = document.createElement("ol");
      podium.id = "atPodium";
      podium.className = "at-podium";
      podium.hidden = true;
      podium.setAttribute("aria-label", "Podium du classement XP");
      podium.setAttribute("role", "list");
      $("#mondeRankList").before(podium);
    }
    for (const coin of document.querySelectorAll(".monde-coin")) window.WorldArt.kafCoin(coin.getContext("2d"), coin.width / 2, coin.height / 2, coin.width / 2 - 2);
    let seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === "1"; } catch {}
    chip.dataset.fresh = String(!seen);
    const toggle = (open) => {
      panel.hidden = !open;
      chip.setAttribute("aria-expanded", String(open));
      if (open) loadRanking();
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
    // La place d'un joueur au classement XP (dans le top 50), relu au plus une fois par minute : la fiche d'un joueur.
    rankOf: async (id) => {
      if (!ranking.data || Date.now() - ranking.at > 60_000) await loadRanking();
      const top = ranking.data?.top || [];
      return { rank: top.find((entry) => String(entry.id) === String(id))?.rank || 0, players: ranking.data?.players || 0 };
    },
  };
})();
