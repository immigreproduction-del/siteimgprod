// Kafbouffe: a private category for two accounts (luigi, misty).
// Nothing private lives here: the plan comes from /api/kafbouffe, which answers
// 404 to everyone else. Without that answer the menu entry stays hidden.
(() => {
  "use strict";

  const API = "/api/kafbouffe";
  const STORAGE_KEY = "kafbouffe-courses-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { plan: null, loading: null, checked: readChecked() };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function readChecked() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}; } catch { return {}; }
  }

  function saveChecked() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.checked)); } catch { /* private mode */ }
  }

  function euros(value) {
    return `${Number(value).toFixed(2).replace(".", ",")} €`;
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
        state.plan = body?.plan || null;
      } catch {
        state.plan = null;
      }
      setEntriesVisible(Boolean(state.plan));
      render();
      if (!state.plan) leaveIfOpen();
    })();
    try { await state.loading; } finally { state.loading = null; }
  }

  function render() {
    const root = $("#hubKafbouffeContent");
    if (!root) return;
    const plan = state.plan;
    if (!plan) { root.innerHTML = ""; return; }
    let index = 0;
    let total = 0;
    const shopping = plan.shopping.map((group) => `
      <div class="kb-shop-group"><h3>${escapeHtml(group.group)}</h3>${group.items.map(([name, quantity, price]) => {
        const id = `kb-item-${index++}`;
        total += Number(price) || 0;
        const done = Boolean(state.checked[id]);
        return `<label class="kb-item${done ? " is-done" : ""}" for="${id}"><input type="checkbox" id="${id}" data-kb-item${done ? " checked" : ""} /><span class="kb-item-name">${escapeHtml(name)}</span><span class="kb-item-qty">${escapeHtml(quantity)}</span><span class="kb-item-price">${price ? escapeHtml(euros(price)) : ""}</span></label>`;
      }).join("")}</div>`).join("");

    root.innerHTML = `
      <div class="kb-targets">${plan.targets.map((t) => `<div><b>${escapeHtml(t.value)}</b><small>${escapeHtml(t.label)}</small></div>`).join("")}</div>
      <div class="kb-day" role="img" aria-label="Journée type : 4 collations et un gros repas">
        <span class="kb-snack">275</span><span class="kb-snack">275</span><span class="kb-meal">Gros repas ≈ 1 100</span><span class="kb-snack">275</span><span class="kb-snack">275</span>
      </div>
      <p class="kb-note">${escapeHtml(plan.dayNote)}</p>
      <nav class="kb-tabs" role="tablist" aria-label="Parties de la Kafbouffe">
        <button type="button" role="tab" class="is-active" aria-selected="true" data-kb-tab="week">Semaine</button>
        <button type="button" role="tab" aria-selected="false" data-kb-tab="snacks">Collations</button>
        <button type="button" role="tab" aria-selected="false" data-kb-tab="shop">Courses</button>
        <button type="button" role="tab" aria-selected="false" data-kb-tab="prep">Préparation</button>
      </nav>
      <section class="kb-panel" data-kb-panel="week">
        <p class="kb-note">${escapeHtml(plan.dessert)}</p>
        <div class="kb-meals">${plan.meals.map((meal) => `
          <article class="kb-meal-card">
            <header><span>${escapeHtml(meal.day)}</span><small>≈ ${escapeHtml(meal.kcal)} kcal · ${escapeHtml(meal.protein)} g prot.</small></header>
            <h3>${escapeHtml(meal.title)}</h3>
            <ul>${meal.ingredients.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
            <p>${escapeHtml(meal.steps)}</p>
            ${meal.tag ? `<em>${escapeHtml(meal.tag)}</em>` : ""}
          </article>`).join("")}</div>
      </section>
      <section class="kb-panel" data-kb-panel="snacks" hidden>
        <p class="kb-note">${escapeHtml(plan.snacksRule)}</p>
        <div class="kb-snacks">${plan.snacks.map((s) => `<div><b>${escapeHtml(s.key)}. ${escapeHtml(s.title)}</b><small>${escapeHtml(s.detail)} · ≈ ${escapeHtml(s.kcal)} kcal, ${escapeHtml(s.protein)} g prot.</small></div>`).join("")}</div>
      </section>
      <section class="kb-panel" data-kb-panel="shop" hidden>
        <div class="kb-shop">${shopping}</div>
        <div class="kb-total"><div><small>Total estimé de la semaine</small><b>≈ ${escapeHtml(euros(total))}</b></div><button type="button" class="hub-suite-add" data-kb-reset>Tout décocher</button></div>
      </section>
      <section class="kb-panel" data-kb-panel="prep" hidden>
        <h3 class="kb-subtitle">Le dimanche (1 h 30)</h3>
        <ol class="kb-list">${plan.prep.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
        <h3 class="kb-subtitle">Pour tenir et ajuster</h3>
        <ul class="kb-list">${plan.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul>
        <p class="kb-footnote">${escapeHtml(plan.footnote)}</p>
      </section>`;
  }

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-kb-tab]");
    if (tab) {
      const name = tab.dataset.kbTab;
      $$("[data-kb-tab]").forEach((button) => {
        const active = button === tab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
      });
      $$("[data-kb-panel]").forEach((panel) => { panel.hidden = panel.dataset.kbPanel !== name; });
      return;
    }
    if (event.target.closest("[data-kb-reset]")) {
      state.checked = {};
      saveChecked();
      $$("[data-kb-item]").forEach((box) => { box.checked = false; box.closest(".kb-item")?.classList.remove("is-done"); });
    }
  });

  document.addEventListener("change", (event) => {
    const box = event.target.closest?.("[data-kb-item]");
    if (!box) return;
    state.checked[box.id] = box.checked;
    box.closest(".kb-item")?.classList.toggle("is-done", box.checked);
    saveChecked();
  });

  window.addEventListener("immigre:authchange", () => load());
  window.addEventListener("immigre:viewchange", (event) => {
    if (event.detail?.view === "kafbouffe" && !state.plan) load();
  });
  load();
})();
