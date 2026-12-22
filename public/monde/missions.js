/* Kafmonde — les missions du jour. Le site tire 3 missions par joueur et par jour (functions/api/_monde-missions.js :
   le catalogue, le tirage, la paie) ; ici, on les affiche (panneau « Missions », pastille du nombre restant) et on compte
   ce que le site ne voit pas : les lieux traversés, les secondes de danse, d'assise, de nage, de ski, les pas, les sauts,
   les messages, émotes et gestes envoyés, les canettes, les défis joués. Les commandes au comptoir, le supermarché, les
   vœux, la cabine du DJ et le quiz, c'est le site qui les compte (progress) : on lui redemande après chaque achat.
   La progression du jour est gardée sur l'appareil ; une mission finie est envoyée au site (claim), qui la paie une fois
   (10 Kafpoints, 30 de bonus avec la troisième). Branchements : app.js (tick à chaque image, sent à chaque message),
   duels.js (fin d'un défi), hud.js (un achat : le solde a bougé). */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const ENDPOINT = "/api/monde-missions";
  const STRIDE = 60;   // un pas, comme les bruits de pas d'app.js
  const TIME = new Set(["dance", "sit", "swim", "climb", "ski", "luge", "crowd", "awake"]);
  const TIERS = { 1: "Facile", 2: "Moyenne", 3: "Aventure" };
  const parisDay = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  };

  const state = {
    status: "loading",   // loading, guest, ready, error
    day: "", missions: [], reward: 10, bonus: 30, bonusDone: false,
    local: { p: {}, maps: [] },
    claiming: new Set(), retryAt: {},
  };
  let options = {};
  let saveAt = 0;
  let dirty = false;

  // ---------- La progression ----------

  const keyOf = () => `kafmonde-missions:${state.day}:${state.missions.map((m) => m.id).join(",")}`;
  function restore() {
    // Les jours passés ne servent plus : la sauvegarde du compte (compte.js) ne les emporte pas.
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith("kafmonde-missions:") && key !== keyOf()) localStorage.removeItem(key);
    } catch {}
    try {
      const saved = JSON.parse(localStorage.getItem(keyOf()) || "null");
      state.local = saved && typeof saved.p === "object" ? { p: saved.p, maps: Array.isArray(saved.maps) ? saved.maps : [] } : { p: {}, maps: [] };
    } catch {
      state.local = { p: {}, maps: [] };
    }
  }
  function save(force = false) {
    if (!dirty || !state.day) return;
    const now = Date.now();
    if (!force && now - saveAt < 4000) return;
    saveAt = now;
    dirty = false;
    try { localStorage.setItem(keyOf(), JSON.stringify(state.local)); } catch {}
  }

  const progressOf = (m) => Math.min(m.goal, m.server ? m.progress || 0 : m.kind === "maps" ? state.local.maps.length : state.local.p[m.id] || 0);
  const open = () => state.missions.filter((m) => !m.done);

  function bump(m, amount) {
    if (m.done || m.server || amount <= 0) return;
    const before = state.local.p[m.id] || 0;
    if (before >= m.goal) return;
    state.local.p[m.id] = Math.min(m.goal, before + amount);
    dirty = true;
    if (state.local.p[m.id] >= m.goal) { save(true); claim(m); }
  }

  // ---------- Le site ----------

  async function load() {
    try {
      const response = await fetch(ENDPOINT, { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
      if (response.status === 401) { state.status = "guest"; render(); return; }
      if (!response.ok) throw new Error();
      take(await response.json());
    } catch {
      if (state.status !== "ready") state.status = "error";
      render();
    }
  }

  function take(data) {
    if (!data || !Array.isArray(data.missions)) return;
    const changed = data.day !== state.day || data.missions.map((m) => m.id).join() !== state.missions.map((m) => m.id).join();
    Object.assign(state, { status: "ready", day: data.day, missions: data.missions, reward: data.reward, bonus: data.bonus, bonusDone: Boolean(data.bonusDone) });
    if (changed) restore();
    // Le lieu où l'on est compte tout de suite.
    const here = options.mapId?.();
    if (here && !state.local.maps.includes(here)) { state.local.maps.push(here); dirty = true; }
    render();
    for (const m of open()) if (progressOf(m) >= m.goal) claim(m);
  }

  async function claim(m) {
    if (m.done || state.claiming.has(m.id) || Date.now() < (state.retryAt[m.id] || 0)) return;
    state.claiming.add(m.id);
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", id: m.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || "");
      const label = m.label;
      quiet = true;
      window.WorldHud?.setBalance?.(data.balance);
      quiet = false;
      if (data.state) take(data.state);
      else m.done = true;
      options.joy?.();
      options.flash?.(`✅ Mission réussie : ${label}${data.credited ? ` · +${data.credited} KP` : ""}`, 5000);
      options.sound?.("jackpot");
      pulse();
      if (data.bonus) setTimeout(() => { options.flash?.(`🎉 Les 3 missions du jour ! +${data.bonus} KP de bonus`, 5500); options.sound?.("jackpot"); }, 5200);
    } catch {
      state.retryAt[m.id] = Date.now() + 30_000;
    } finally {
      state.claiming.delete(m.id);
      render();
    }
  }

  // Un achat (le solde a bougé) : si une mission du comptoir attend, on redemande au site où on en est.
  let quiet = false;
  let spentTimer = 0;
  function spent() {
    if (quiet || state.status !== "ready" || !open().some((m) => m.server)) return;
    clearTimeout(spentTimer);
    spentTimer = setTimeout(load, 1200);
  }

  // ---------- Ce que fait le joueur ----------

  // À chaque image (app.js) : info = { map, body, jumps, others, awake, climbing, riding }.
  function tick(dt, info) {
    if (state.status !== "ready" || !open().length) return;
    const { map, body } = info;
    if (map && !state.local.maps.includes(map)) {
      state.local.maps.push(map);
      dirty = true;
      for (const m of open()) if (m.kind === "maps" && state.local.maps.length >= m.goal) claim(m);
    }
    for (const m of open()) {
      if (m.server || (m.map && m.map !== map)) continue;
      switch (m.kind) {
        case "visit": bump(m, 1); break;
        case "dance": if (body.dance) bump(m, dt); break;
        case "sit": if (body.sit) bump(m, dt); break;
        case "swim": if (body.swim) bump(m, dt); break;
        case "climb": if (info.climbing) bump(m, dt); break;
        case "jump": bump(m, info.jumps); break;
        case "walk": if (body.ground && !info.riding && !body.swim && !body.sit) bump(m, (Math.abs(body.vx) * dt) / STRIDE); break;
        case "ski": if (body.gear === "ski" && Math.abs(body.vx) > 20) bump(m, dt); break;
        case "luge": if (body.gear === "luge" && Math.abs(body.vx) > 20) bump(m, dt); break;
        case "crowd": if (info.others >= (m.others || 1)) bump(m, dt); break;
        case "awake": if (info.awake) bump(m, dt); break;
        default: break;
      }
    }
    save();
  }

  // Chaque message envoyé au lieu (app.js send).
  function sent(message) {
    if (state.status !== "ready" || !message?.t) return;
    const kind = { say: "say", emo: "emo", ges: "ges", tchin: "tchin", soda: "soda" }[message.t]
      || (message.t === "sort" && Number(message.k) < 8 ? "trick" : "");
    if (!kind) return;
    for (const m of open()) if (m.kind === kind && (!m.map || m.map === options.mapId?.())) bump(m, 1);
    // Un mot à dire dans le tchat (« Joyeux Noël ») : sans les accents ni les majuscules.
    if (kind === "say") {
      const text = String(message.text || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
      for (const m of open()) if (m.kind === "word" && m.words?.some((word) => text.includes(word))) bump(m, 1);
    }
  }

  // Un paquet du sapin accepté par le serveur (noel.js) : pas à l'envoi, il peut être refusé.
  function present() {
    if (state.status !== "ready") return;
    for (const m of open()) if (m.kind === "present") bump(m, 1);
  }

  // Un défi fini (duels.js).
  function duel(won) {
    if (state.status !== "ready") return;
    for (const m of open()) if (m.kind === "duel" || (m.kind === "duelWin" && won)) bump(m, 1);
  }

  // ---------- Le panneau ----------

  const panel = () => $("#mondeMissions");
  const isOpen = () => panel() && !panel().hidden;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const amount = (m, value) => (TIME.has(m.kind) ? clock(value) : new Intl.NumberFormat("fr-FR").format(Math.floor(value)));

  function untilMidnight() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const left = 24 * 60 - (Number(parts.hour) * 60 + Number(parts.minute));
    return left >= 60 ? `${Math.floor(left / 60)} h ${String(left % 60).padStart(2, "0")}` : `${left} min`;
  }

  function badge() {
    const dot = $("#mondeMissionsBadge");
    if (!dot) return;
    const left = state.status === "ready" ? open().length : 0;
    dot.textContent = String(left);
    dot.hidden = left === 0;
    const mobile = $("#mmenuMissionsBadge");
    if (mobile) { mobile.textContent = String(left); mobile.hidden = left === 0; }
  }

  function pulse() {
    const button = $("#mondeMissionsOpen");
    if (!button) return;
    button.classList.remove("is-pulse");
    void button.offsetWidth;
    button.classList.add("is-pulse");
  }

  function render() {
    badge();
    if (!isOpen()) return;
    const body = $("#mondeMissionsBody");
    const foot = $("#mondeMissionsFoot");
    body.replaceChildren();
    if (state.status !== "ready") {
      const note = document.createElement("p");
      note.className = "monde-missions-empty";
      note.textContent = state.status === "guest" ? "Konnecte-toi à l'Immigré App pour recevoir tes missions du jour."
        : state.status === "loading" ? "Les missions arrivent…" : "Les missions ne répondent pas. Réessaie dans un instant.";
      body.append(note);
      foot.textContent = "";
      return;
    }
    for (const m of state.missions) {
      const value = progressOf(m);
      const card = document.createElement("article");
      card.className = "monde-mission";
      card.dataset.tier = String(m.tier);
      card.dataset.done = String(Boolean(m.done));
      const head = document.createElement("header");
      const tier = document.createElement("span");
      tier.className = "monde-mission-tier";
      tier.textContent = TIERS[m.tier] || "";
      const reward = document.createElement("b");
      reward.className = "monde-mission-kp";
      reward.textContent = m.done ? "✓ Payée" : `+${state.reward} KP`;
      head.append(tier, reward);
      const title = document.createElement("h3");
      title.textContent = m.label;
      const hint = document.createElement("p");
      hint.textContent = m.hint || "";
      card.append(head, title, hint);
      if (m.goal > 1 || TIME.has(m.kind)) {
        const bar = document.createElement("div");
        bar.className = "monde-mission-bar";
        const fill = document.createElement("i");
        fill.style.width = `${Math.round((m.done ? 1 : value / m.goal) * 100)}%`;
        const count = document.createElement("small");
        count.textContent = `${amount(m, m.done ? m.goal : value)} / ${amount(m, m.goal)}${m.kind === "walk" ? " pas" : ""}`;
        bar.append(fill);
        card.append(bar, count);
      } else if (state.claiming.has(m.id)) {
        const count = document.createElement("small");
        count.textContent = "Le site vérifie…";
        card.append(count);
      }
      body.append(card);
    }
    const done = state.missions.filter((m) => m.done).length;
    foot.textContent = state.bonusDone ? `Bonus de ${state.bonus} KP gagné. Nouvelles missions dans ${untilMidnight()}.`
      : `${done}/3 · les trois rapportent ${state.bonus} KP de bonus. Nouvelles missions dans ${untilMidnight()}.`;
  }

  function show() {
    panel().hidden = false;
    $("#mondeMissionsOpen")?.setAttribute("aria-expanded", "true");
    render();
    load();
  }
  function hide() {
    if (!panel()) return;
    panel().hidden = true;
    $("#mondeMissionsOpen")?.setAttribute("aria-expanded", "false");
  }

  // options : flash(text, ms), sound(name), mapId().
  function build(config) {
    options = config;
    $("#mondeMissionsOpen")?.addEventListener("click", () => (isOpen() ? hide() : show()));
    $("#mondeMissionsClose")?.addEventListener("click", hide);
    $("#mondeMissionsOpen")?.addEventListener("animationend", (event) => { if (event.target === event.currentTarget) event.currentTarget.classList.remove("is-pulse"); });
    document.addEventListener("pointerdown", (event) => {
      if (isOpen() && !panel().contains(event.target) && !$("#mondeMissionsOpen")?.contains(event.target) && !event.target.closest?.("[data-m]")) hide();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); });
    load();
    // Minuit à Paris : de nouvelles missions. Le panneau ouvert suit les secondes.
    setInterval(() => {
      if (state.day && parisDay() !== state.day) load();
      if (isOpen()) render();
    }, 1000);
    addEventListener("pagehide", () => save(true));
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(true); });
  }

  window.WorldMissions = { build, tick, sent, present, duel, spent, load, open: show, close: hide, state };
})();
