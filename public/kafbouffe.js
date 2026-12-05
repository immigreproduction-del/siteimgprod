// Kafbouffe: a private category for two accounts (luigi, misty).
// Nothing private lives here: the plan comes from /api/kafbouffe, which answers
// 404 to everyone else. Without that answer the home card and the menu entries stay hidden.
// The view opens on today's day; the day's progress (meal, snacks, water) is kept per date
// in this device's localStorage.
(() => {
  "use strict";

  const API = "/api/kafbouffe";
  const SHOP_KEY = "kafbouffe-courses-v1";
  const DAY_KEY = "kafbouffe-jour-v1:";
  const GLASSES = 8;
  const SNACKS_PER_DAY = 4;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { plan: null, loading: null, selected: null, tab: "", shop: readJson(SHOP_KEY, {}) };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; } catch { return fallback; }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
  }
  function euros(value) { return `${Number(value).toFixed(2).replace(".", ",")} €`; }
  function safeColor(value) { return /^#[0-9a-f]{6}$/i.test(String(value)) ? value : "#e0902f"; }

  // Monday = 0 … Sunday = 6, from the device's local date.
  function todayIndex() { return (new Date().getDay() + 6) % 7; }
  function localDateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function dateOfWeekday(index) {
    const date = new Date();
    date.setDate(date.getDate() + (index - todayIndex()));
    return date;
  }

  function readDay() {
    const day = readJson(DAY_KEY + localDateKey(), {});
    return { meal: Boolean(day.meal), snacks: Array.isArray(day.snacks) ? day.snacks.slice(0, SNACKS_PER_DAY) : [], water: Math.min(GLASSES, Number(day.water) || 0) };
  }
  function saveDay(day) { writeJson(DAY_KEY + localDateKey(), day); }
  function dayScore(day) {
    return Math.round((day.meal ? 40 : 0) + (day.snacks.length / SNACKS_PER_DAY) * 40 + (day.water / GLASSES) * 20);
  }
  function scoreLine(score) {
    if (score >= 100) return "Journée validée, bien joué 💪";
    if (score >= 70) return "Presque, tiens bon jusqu'au bout";
    if (score >= 30) return "Bien lancé, continue comme ça";
    if (score > 0) return "C'est parti, première étape faite";
    return "Ta journée commence ici";
  }

  function setEntriesVisible(visible) {
    $$("[data-kafbouffe-entry]").forEach((entry) => { entry.hidden = !visible; });
  }
  function leaveIfOpen() {
    if (document.body.dataset.appScreen === "kafbouffe") {
      window.dispatchEvent(new CustomEvent("immigre:navigate", { detail: { destination: "home" } }));
    }
  }

  async function load() {
    if (state.loading) return state.loading;
    state.loading = (async () => {
      try {
        const response = await fetch(API, { credentials: "same-origin", cache: "no-store" });
        const body = response.ok ? await response.json() : null;
        state.plan = Array.isArray(body?.plan?.meals) && body.plan.meals.length === 7 ? body.plan : null;
      } catch {
        state.plan = null;
      }
      setEntriesVisible(Boolean(state.plan));
      renderAll();
      if (!state.plan) leaveIfOpen();
    })();
    try { await state.loading; } finally { state.loading = null; }
  }

  function renderAll() { renderHome(); renderView(); }

  function renderHome() {
    const card = $("#kbHomeCard");
    if (!card) return;
    if (!state.plan) { card.innerHTML = ""; return; }
    const meal = state.plan.meals[todayIndex()];
    const day = readDay();
    const score = dayScore(day);
    card.style.setProperty("--kb-day", safeColor(meal.color));
    card.innerHTML = `
      <span class="kb-home-top"><small>KAFBOUFFE · ${escapeHtml(meal.day.toUpperCase())}</small><b>${score}%</b></span>
      <strong>${escapeHtml(meal.title)}</strong>
      <span class="kb-home-meta">≈ ${escapeHtml(meal.kcal)} kcal · ${escapeHtml(meal.protein)} g prot. · ${escapeHtml(meal.time)}</span>
      <span class="kb-bar" aria-hidden="true"><i style="width:${score}%"></i></span>
      <span class="kb-home-cta">${escapeHtml(scoreLine(score))}<em aria-hidden="true">›</em></span>`;
    card.setAttribute("aria-label", `Kafbouffe : ${meal.day}, ${meal.title}, journée à ${score} %`);
  }

  function renderView() {
    const root = $("#hubKafbouffeContent");
    if (!root) return;
    const plan = state.plan;
    if (!plan) { root.innerHTML = ""; return; }
    const today = todayIndex();
    if (state.selected === null) state.selected = today;
    const index = state.selected;
    const meal = plan.meals[index];
    const isToday = index === today;
    const day = readDay();
    const score = dayScore(day);
    const date = dateOfWeekday(index);
    const dateLabel = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

    const days = plan.meals.map((m, i) => {
      const d = dateOfWeekday(i);
      return `<button type="button" class="kb-chip${i === index ? " is-selected" : ""}${i === today ? " is-today" : ""}" data-kb-day="${i}" aria-pressed="${i === index}" aria-label="${escapeHtml(m.day)}"><small>${escapeHtml(m.day.slice(0, 3))}</small><b>${d.getDate()}</b></button>`;
    }).join("");

    const tracker = isToday ? `
      <section class="kb-today" aria-labelledby="kbTodayTitle">
        <header><div><small>TA JOURNÉE</small><h2 id="kbTodayTitle">${escapeHtml(scoreLine(score))}</h2></div><b class="kb-score">${score}%</b></header>
        <span class="kb-bar" aria-hidden="true"><i style="width:${score}%"></i></span>
        <button type="button" class="kb-task${day.meal ? " is-done" : ""}" data-kb-meal aria-pressed="${day.meal}"><span class="kb-tick" aria-hidden="true"></span><span><strong>Gros repas + dessert</strong><small>${escapeHtml(meal.title)}</small></span></button>
        <div class="kb-task-row">
          <div class="kb-task-label"><strong>Collations</strong><small>${day.snacks.length}/${SNACKS_PER_DAY} · touche une collation plus bas pour l'ajouter</small></div>
          <div class="kb-slots">${Array.from({ length: SNACKS_PER_DAY }, (_, i) => day.snacks[i]
            ? `<button type="button" class="kb-slot is-full" data-kb-unsnack="${i}" aria-label="Retirer la collation ${escapeHtml(day.snacks[i])}">${escapeHtml(day.snacks[i])}</button>`
            : `<span class="kb-slot" aria-hidden="true"></span>`).join("")}</div>
        </div>
        <div class="kb-task-row">
          <div class="kb-task-label"><strong>Eau</strong><small>${(day.water * 0.25).toFixed(2).replace(".", ",").replace(/,?0+$/, "") || "0"} L sur 2 L</small></div>
          <div class="kb-glasses">${Array.from({ length: GLASSES }, (_, i) => `<button type="button" class="kb-glass${i < day.water ? " is-full" : ""}" data-kb-water="${i + 1}" aria-label="${i + 1} verre${i ? "s" : ""}"></button>`).join("")}</div>
        </div>
      </section>` : `<p class="kb-back"><button type="button" data-kb-day="${today}">← Revenir à aujourd'hui (${escapeHtml(plan.meals[today].day.toLowerCase())})</button></p>`;

    const snacks = `
      <section class="kb-block" aria-labelledby="kbSnacksTitle">
        <h3 id="kbSnacksTitle">Les collations</h3>
        <p class="kb-note">${escapeHtml(plan.snacksRule)}</p>
        <div class="kb-snacks">${plan.snacks.map((s) => `
          <button type="button" class="kb-snack" data-kb-snack="${escapeHtml(s.key)}"${isToday ? "" : " disabled"}>
            <b>${escapeHtml(s.key)}</b><span><strong>${escapeHtml(s.title)}</strong><small>${escapeHtml(s.detail)} · ≈ ${escapeHtml(s.kcal)} kcal, ${escapeHtml(s.protein)} g prot.</small></span>${isToday ? `<i aria-hidden="true">＋</i>` : ""}
          </button>`).join("")}</div>
      </section>`;

    let shopIndex = 0;
    let total = 0;
    const shopping = plan.shopping.map((group) => `
      <div class="kb-shop-group"><h4>${escapeHtml(group.group)}</h4>${group.items.map(([name, quantity, price]) => {
        const id = `kb-item-${shopIndex++}`;
        total += Number(price) || 0;
        const done = Boolean(state.shop[id]);
        return `<label class="kb-item${done ? " is-done" : ""}" for="${id}"><input type="checkbox" id="${id}" data-kb-item${done ? " checked" : ""} /><span class="kb-item-name">${escapeHtml(name)}</span><span class="kb-item-qty">${escapeHtml(quantity)}</span><span class="kb-item-price">${price ? escapeHtml(euros(price)) : ""}</span></label>`;
      }).join("")}</div>`).join("");
    const shopDone = Object.values(state.shop).filter(Boolean).length;

    const tabs = [["week", "Semaine"], ["shop", `Courses ${shopDone}/${shopIndex}`], ["prep", "Prépa"], ["tips", "Repères"]];
    const tab = state.tab;
    const panel = {
      week: `<div class="kb-week">${plan.meals.map((m, i) => `<button type="button" class="kb-week-row${i === today ? " is-today" : ""}" data-kb-day="${i}" style="--kb-day:${safeColor(m.color)}"><span>${escapeHtml(m.day)}</span><strong>${escapeHtml(m.title)}</strong><small>≈ ${escapeHtml(m.kcal)} kcal</small></button>`).join("")}</div>`,
      shop: `<div class="kb-shop">${shopping}</div><div class="kb-total"><div><small>Total estimé de la semaine</small><b>≈ ${escapeHtml(euros(total))}</b></div><button type="button" class="hub-suite-add" data-kb-reset>Tout décocher</button></div>`,
      prep: `<p class="kb-note">Le dimanche, 1 h 30 pour que le reste de la semaine aille vite.</p><ol class="kb-list">${plan.prep.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>`,
      tips: `<div class="kb-targets">${plan.targets.map((t) => `<div><b>${escapeHtml(t.value)}</b><small>${escapeHtml(t.label)}</small></div>`).join("")}</div><ul class="kb-list">${plan.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul><p class="kb-footnote">${escapeHtml(plan.footnote)}</p>`,
    };

    root.style.setProperty("--kb-day", safeColor(meal.color));
    root.innerHTML = `
      <nav class="kb-days" aria-label="Jours de la semaine">${days}</nav>
      <header class="kb-hero">
        <small>${isToday ? "AUJOURD'HUI · " : ""}${escapeHtml(dateLabel.toUpperCase())}</small>
        <h2>${escapeHtml(meal.title)}</h2>
        <div class="kb-meta"><span>≈ ${escapeHtml(meal.kcal)} kcal</span><span>${escapeHtml(meal.protein)} g de protéines</span><span>⏱ ${escapeHtml(meal.time)}</span>${meal.tag ? `<span>${escapeHtml(meal.tag)}</span>` : ""}</div>
      </header>
      ${tracker}
      <section class="kb-block kb-recipe" aria-labelledby="kbRecipeTitle">
        <h3 id="kbRecipeTitle">La recette</h3>
        <ul class="kb-ingredients">${meal.ingredients.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        <ol class="kb-steps">${meal.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
        <p class="kb-dessert">🍓 ${escapeHtml(plan.dessert)}</p>
      </section>
      <aside class="kb-tomorrow"><small>${isToday ? "POUR DEMAIN" : "ET LE LENDEMAIN"}</small><p>${escapeHtml(meal.tomorrow)}</p></aside>
      ${snacks}
      <section class="kb-block" aria-label="Le reste de la semaine">
        <nav class="kb-tabs" role="tablist">${tabs.map(([key, label]) => `<button type="button" role="tab" class="${key === tab ? "is-active" : ""}" aria-selected="${key === tab}" data-kb-tab="${key}">${escapeHtml(label)}</button>`).join("")}</nav>
        ${tab ? `<div class="kb-panel">${panel[tab]}</div>` : `<p class="kb-note">Le menu de la semaine, les courses, la prépa du dimanche et les repères pour ajuster.</p>`}
      </section>`;
  }

  function updateDay(change) {
    const day = readDay();
    change(day);
    saveDay(day);
    renderAll();
    window.ImmigreV2Polish?.haptic?.("selection");
  }

  document.addEventListener("click", (event) => {
    if (!state.plan) return;
    const target = event.target;
    const dayButton = target.closest("[data-kb-day]");
    if (dayButton) {
      state.selected = Number(dayButton.dataset.kbDay);
      renderView();
      $("#hubKafbouffeView")?.scrollIntoView?.({ block: "start" });
      return;
    }
    if (target.closest("[data-kb-meal]")) return updateDay((day) => { day.meal = !day.meal; });
    const snack = target.closest("[data-kb-snack]");
    if (snack && !snack.disabled) {
      return updateDay((day) => { if (day.snacks.length < SNACKS_PER_DAY) day.snacks.push(snack.dataset.kbSnack); });
    }
    const unsnack = target.closest("[data-kb-unsnack]");
    if (unsnack) return updateDay((day) => { day.snacks.splice(Number(unsnack.dataset.kbUnsnack), 1); });
    const glass = target.closest("[data-kb-water]");
    if (glass) {
      const count = Number(glass.dataset.kbWater);
      return updateDay((day) => { day.water = day.water === count ? count - 1 : count; });
    }
    const tab = target.closest("[data-kb-tab]");
    if (tab) {
      state.tab = state.tab === tab.dataset.kbTab ? "" : tab.dataset.kbTab;
      renderView();
      return;
    }
    if (target.closest("[data-kb-reset]")) {
      state.shop = {};
      writeJson(SHOP_KEY, state.shop);
      renderView();
    }
  });

  document.addEventListener("change", (event) => {
    const box = event.target.closest?.("[data-kb-item]");
    if (!box) return;
    state.shop[box.id] = box.checked;
    writeJson(SHOP_KEY, state.shop);
    renderView();
  });

  window.addEventListener("immigre:authchange", () => load());
  window.addEventListener("immigre:viewchange", (event) => {
    if (event.detail?.view !== "kafbouffe") return;
    state.selected = todayIndex();
    if (state.plan) renderView(); else load();
  });
  // The day can change while the app sits in the background.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.plan) renderAll();
  });
  load();
})();
