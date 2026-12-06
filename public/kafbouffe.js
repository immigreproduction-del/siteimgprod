// Kafbouffe: a private category for two accounts (luigi, misty).
// Nothing private lives here: the plan comes from /api/kafbouffe, which answers
// 404 to everyone else. Without that answer the home card and the menu entries stay hidden.
// The view opens on today's day (or on the first Monday before the programme starts);
// the day's progress (meal, snacks, water) is kept per date, and the two weekly
// shopping lists per week, in this device's localStorage.
(() => {
  "use strict";

  const API = "/api/kafbouffe";
  const SHOP_KEY = "kafbouffe-courses-v3:";
  const DAY_KEY = "kafbouffe-jour-v1:";
  const GLASSES = 8;
  const SNACKS_PER_DAY = 4;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { plan: null, loading: null, selected: null, tab: "", openCaddie: null };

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

  // Dates, all in the device's local time.
  function startOfDay(date = new Date()) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }
  function addDays(date, days) { const next = new Date(date); next.setDate(next.getDate() + days); return next; }
  function sameDay(a, b) { return a.getTime() === b.getTime(); }
  function mondayOf(date) { return addDays(startOfDay(date), -((date.getDay() + 6) % 7)); }
  function localDateKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function shortDate(date) { return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); }
  function planStart() {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(state.plan?.weekStart || ""));
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  }
  function beforeStart() { const start = planStart(); return Boolean(start && startOfDay() < start); }
  // The week the meal view shows: the current one, or the first one while it has not started.
  function viewMonday() { return beforeStart() ? planStart() : mondayOf(new Date()); }
  // Monday = 0 … Sunday = 6; -1 before the programme starts.
  function todayIndex() { return beforeStart() ? -1 : (new Date().getDay() + 6) % 7; }
  function dateOfWeekday(index) { return addDays(viewMonday(), index); }

  // The week the shopping lists are for: from Sunday on, the next one (caddie 1 is bought the day before).
  function shopMonday() {
    const next = mondayOf(addDays(new Date(), 1));
    const start = planStart();
    return start && next < start ? start : next;
  }
  function caddies() {
    const monday = shopMonday();
    const shop = readJson(SHOP_KEY + localDateKey(monday), {});
    return (state.plan?.shopping || []).map((caddie, ci) => {
      let count = 0;
      let done = 0;
      let total = 0;
      const groups = (caddie.groups || []).map((group) => ({
        name: group.group,
        items: (group.items || []).map(([name, quantity, price]) => {
          const id = `c${ci}-${count++}`;
          total += Number(price) || 0;
          if (shop[id]) done++;
          return { id, name, quantity, price, done: Boolean(shop[id]) };
        }),
      }));
      return { ...caddie, index: ci, date: addDays(monday, Number(caddie.offset) || 0), groups, count, done, total };
    });
  }
  function caddieOn(date) { return caddies().find((caddie) => sameDay(caddie.date, startOfDay(date))) || null; }
  // Open by default: today's shop, else the next one, else the last one.
  function defaultCaddie(list) {
    const today = startOfDay();
    const found = list.find((c) => sameDay(c.date, today)) || list.find((c) => c.date > today) || list[list.length - 1];
    return found ? found.index : -1;
  }
  function caddieWhen(caddie) {
    const today = startOfDay();
    if (sameDay(caddie.date, today)) return "aujourd'hui";
    if (sameDay(caddie.date, addDays(today, 1))) return "demain";
    return caddie.date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
  }

  function readDay() {
    const day = readJson(DAY_KEY + localDateKey(), {});
    return { breakfast: Boolean(day.breakfast), meal: Boolean(day.meal), snacks: Array.isArray(day.snacks) ? day.snacks.slice(0, SNACKS_PER_DAY) : [], water: Math.min(GLASSES, Number(day.water) || 0) };
  }
  function saveDay(day) { writeJson(DAY_KEY + localDateKey(), day); }
  function dayScore(day) {
    // Breakfast 10, main meal 35, snacks 35, water 20.
    return Math.round((day.breakfast ? 10 : 0) + (day.meal ? 35 : 0) + (day.snacks.length / SNACKS_PER_DAY) * 35 + (day.water / GLASSES) * 20);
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
    const shopToday = caddieOn(new Date());
    const shopLine = shopToday ? `<span class="kb-home-shop">🛒 Aujourd'hui : ${escapeHtml(shopToday.title.toLowerCase())} · ${shopToday.done}/${shopToday.count}</span>` : "";

    if (beforeStart()) {
      const meal = state.plan.meals[0];
      const first = caddies()[0];
      card.style.setProperty("--kb-day", safeColor(meal.color));
      card.innerHTML = `
        <span class="kb-home-top"><small>KAFBOUFFE · ÇA COMMENCE ${escapeHtml(shortDate(planStart()).toUpperCase())}</small></span>
        <strong>${escapeHtml(meal.title)}</strong>
        <span class="kb-home-meta">Le premier repas · ≈ ${escapeHtml(meal.kcal)} kcal · ${escapeHtml(meal.time)}</span>
        ${shopLine || (first ? `<span class="kb-home-shop">🛒 D'ici là : ${escapeHtml(first.title.toLowerCase())}, ${escapeHtml(caddieWhen(first))} · ${first.done}/${first.count}</span>` : "")}
        <span class="kb-home-cta">Voir la semaine et la liste de courses<em aria-hidden="true">›</em></span>`;
      card.setAttribute("aria-label", `Kafbouffe : ça commence ${shortDate(planStart())}, avec ${meal.title}`);
      return;
    }

    const meal = state.plan.meals[todayIndex()];
    const score = dayScore(readDay());
    card.style.setProperty("--kb-day", safeColor(meal.color));
    card.innerHTML = `
      <span class="kb-home-top"><small>KAFBOUFFE · ${escapeHtml(meal.day.toUpperCase())}</small><b>${score}%</b></span>
      <strong>${escapeHtml(meal.title)}</strong>
      <span class="kb-home-meta">≈ ${escapeHtml(meal.kcal)} kcal · ${escapeHtml(meal.protein)} g prot. · ${escapeHtml(meal.time)}</span>
      ${shopLine}
      <span class="kb-bar" aria-hidden="true"><i style="width:${score}%"></i></span>
      <span class="kb-home-cta">${escapeHtml(scoreLine(score))}<em aria-hidden="true">›</em></span>`;
    card.setAttribute("aria-label", `Kafbouffe : ${meal.day}, ${meal.title}, journée à ${score} %${shopToday ? `, ${shopToday.title} aujourd'hui` : ""}`);
  }

  function renderCaddies(prominent) {
    const list = caddies();
    if (!list.length) return "";
    const open = state.openCaddie ?? defaultCaddie(list);
    const today = startOfDay();
    return `
      <section class="kb-block kb-caddies${prominent ? " is-prominent" : ""}" aria-labelledby="kbShopTitle">
        <h3 id="kbShopTitle">Les courses</h3>
        <p class="kb-note">2 caddies par semaine pour que le frais reste frais. Coche au fur et à mesure dans le magasin.</p>
        ${list.map((caddie) => {
          const isOpen = caddie.index === open;
          const isToday = sameDay(caddie.date, today);
          const percent = caddie.count ? Math.round((caddie.done / caddie.count) * 100) : 0;
          return `
          <div class="kb-caddie${isOpen ? " is-open" : ""}${isToday ? " is-today" : ""}${caddie.done === caddie.count ? " is-complete" : ""}">
            <button type="button" class="kb-caddie-head" data-kb-caddie="${caddie.index}" aria-expanded="${isOpen}">
              <span class="kb-caddie-icon" aria-hidden="true">🛒</span>
              <span class="kb-caddie-text"><strong>${escapeHtml(caddie.title)} · ${escapeHtml(caddieWhen(caddie))}</strong><small>${escapeHtml(caddie.covers)}</small></span>
              <span class="kb-caddie-count"><b>${caddie.done}/${caddie.count}</b><small>≈ ${escapeHtml(euros(caddie.total))}</small></span>
            </button>
            <span class="kb-bar" aria-hidden="true"><i style="width:${percent}%"></i></span>
            ${isOpen ? `
            <div class="kb-shop">${caddie.groups.map((group) => `
              <div class="kb-shop-group"><h4>${escapeHtml(group.name)}</h4>${group.items.map((item) => `
                <label class="kb-item${item.done ? " is-done" : ""}" for="kb-item-${item.id}"><input type="checkbox" id="kb-item-${item.id}" data-kb-item="${item.id}"${item.done ? " checked" : ""} /><span class="kb-item-name">${escapeHtml(item.name)}</span><span class="kb-item-qty">${escapeHtml(item.quantity)}</span><span class="kb-item-price">${item.price ? escapeHtml(euros(item.price)) : ""}</span></label>`).join("")}</div>`).join("")}
            </div>
            <div class="kb-total"><div><small>${escapeHtml(caddie.title)}, estimé</small><b>≈ ${escapeHtml(euros(caddie.total))}</b></div><button type="button" class="hub-suite-add" data-kb-reset="${caddie.index}">Tout décocher</button></div>` : ""}
          </div>`;
        }).join("")}
      </section>`;
  }

  function renderView() {
    const root = $("#hubKafbouffeContent");
    if (!root) return;
    const plan = state.plan;
    if (!plan) { root.innerHTML = ""; return; }
    const waiting = beforeStart();
    const today = todayIndex();
    if (state.selected === null) state.selected = Math.max(0, today);
    const index = state.selected;
    const meal = plan.meals[index];
    const isToday = index === today;
    const day = readDay();
    const score = dayScore(day);
    const date = dateOfWeekday(index);
    const shopThatDay = caddieOn(date);
    const shopToday = caddieOn(new Date());

    const days = plan.meals.map((m, i) => {
      const d = dateOfWeekday(i);
      return `<button type="button" class="kb-chip${i === index ? " is-selected" : ""}${i === today ? " is-today" : ""}" data-kb-day="${i}" aria-pressed="${i === index}" aria-label="${escapeHtml(m.day)} ${d.getDate()}"><small>${escapeHtml(m.day.slice(0, 3))}</small><b>${d.getDate()}</b></button>`;
    }).join("");

    let top = "";
    if (waiting) {
      top = `<aside class="kb-start"><small>BIENTÔT</small><p>Ça commence <b>${escapeHtml(shortDate(planStart()))}</b>. D'ici là, fais le caddie 1 et regarde les recettes de la semaine.</p></aside>`;
    } else if (isToday) {
      top = `
      <section class="kb-today" aria-labelledby="kbTodayTitle">
        <header><div><small>TA JOURNÉE</small><h2 id="kbTodayTitle">${escapeHtml(scoreLine(score))}</h2></div><b class="kb-score">${score}%</b></header>
        <span class="kb-bar" aria-hidden="true"><i style="width:${score}%"></i></span>
        ${plan.breakfast ? `<button type="button" class="kb-task${day.breakfast ? " is-done" : ""}" data-kb-breakfast aria-pressed="${day.breakfast}"><span class="kb-tick" aria-hidden="true"></span><span><strong>Petit déj : ${escapeHtml(plan.breakfast.title)}</strong><small>${escapeHtml(plan.breakfast.detail)} · ≈ ${escapeHtml(plan.breakfast.kcal)} kcal</small></span></button>` : ""}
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
      </section>`;
    } else {
      top = `<p class="kb-back"><button type="button" data-kb-day="${today}">← Revenir à aujourd'hui (${escapeHtml(plan.meals[today].day.toLowerCase())})</button></p>`;
    }

    const canSnack = isToday && !waiting;
    const snacks = `
      <section class="kb-block" aria-labelledby="kbSnacksTitle">
        <h3 id="kbSnacksTitle">Les collations</h3>
        <p class="kb-note">${escapeHtml(plan.snacksRule)}</p>
        <div class="kb-snacks">${plan.snacks.map((s) => `
          <button type="button" class="kb-snack" data-kb-snack="${escapeHtml(s.key)}"${canSnack ? "" : " disabled"}>
            <b>${escapeHtml(s.key)}</b><span><strong>${escapeHtml(s.title)}</strong><small>${escapeHtml(s.detail)} · ≈ ${escapeHtml(s.kcal)} kcal, ${escapeHtml(s.protein)} g prot.</small></span>${canSnack ? `<i aria-hidden="true">＋</i>` : ""}
          </button>`).join("")}</div>
      </section>`;

    // Shopping comes right under the hero before the start and on shop days.
    const shopFirst = waiting || Boolean(shopToday);
    const shopping = renderCaddies(shopFirst);

    const tabs = [["week", "Semaine"], ["prep", "Prépa"], ["tips", "Repères"]];
    const tab = state.tab;
    const panel = {
      week: `<div class="kb-week">${plan.meals.map((m, i) => `<button type="button" class="kb-week-row${i === today ? " is-today" : ""}" data-kb-day="${i}" style="--kb-day:${safeColor(m.color)}"><span>${escapeHtml(m.day)} ${dateOfWeekday(i).getDate()}</span><strong>${escapeHtml(m.title)}</strong><small>≈ ${escapeHtml(m.kcal)} kcal</small></button>`).join("")}</div>${plan.joker ? `<aside class="kb-joker"><small>PLAT JOKER · ≈ ${escapeHtml(plan.joker.kcal)} KCAL, ${escapeHtml(plan.joker.protein)} G DE PROTÉINES</small><strong>${escapeHtml(plan.joker.title)}</strong><p>${escapeHtml(plan.joker.detail)}</p></aside>` : ""}`,
      prep: `<p class="kb-note">${escapeHtml(plan.prepNote || "")}</p><ol class="kb-list">${plan.prep.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>`,
      tips: `<div class="kb-targets">${plan.targets.map((t) => `<div><b>${escapeHtml(t.value)}</b><small>${escapeHtml(t.label)}</small></div>`).join("")}</div><ul class="kb-list">${plan.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul><p class="kb-footnote">${escapeHtml(plan.footnote)}</p>`,
    };

    root.style.setProperty("--kb-day", safeColor(meal.color));
    root.innerHTML = `
      <nav class="kb-days" aria-label="Jours de la semaine">${days}</nav>
      <header class="kb-hero">
        <small>${isToday ? "AUJOURD'HUI · " : ""}${escapeHtml(shortDate(date).toUpperCase())}</small>
        <h2>${escapeHtml(meal.title)}</h2>
        <div class="kb-meta"><span>≈ ${escapeHtml(meal.kcal)} kcal</span><span>${escapeHtml(meal.protein)} g de protéines</span><span>⏱ ${escapeHtml(meal.time)}</span>${meal.tag ? `<span>${escapeHtml(meal.tag)}</span>` : ""}${shopThatDay ? `<span>🛒 ${escapeHtml(shopThatDay.title)}</span>` : ""}</div>
      </header>
      ${top}
      ${shopFirst ? shopping : ""}
      <section class="kb-block kb-recipe" aria-labelledby="kbRecipeTitle">
        <h3 id="kbRecipeTitle">La recette</h3>
        <ul class="kb-ingredients">${meal.ingredients.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        <ol class="kb-steps">${meal.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol>
        <p class="kb-dessert">🍓 ${escapeHtml(plan.dessert)}</p>
      </section>
      <aside class="kb-tomorrow"><small>${isToday ? "POUR DEMAIN" : "ET LE LENDEMAIN"}</small><p>${escapeHtml(meal.tomorrow)}</p></aside>
      ${snacks}
      ${shopFirst ? "" : shopping}
      <section class="kb-block" aria-label="Le reste de la semaine">
        <nav class="kb-tabs" role="tablist">${tabs.map(([key, label]) => `<button type="button" role="tab" class="${key === tab ? "is-active" : ""}" aria-selected="${key === tab}" data-kb-tab="${key}">${escapeHtml(label)}</button>`).join("")}</nav>
        ${tab ? `<div class="kb-panel">${panel[tab]}</div>` : `<p class="kb-note">Le menu de la semaine avec le plat joker, la petite prépa après les courses et les repères pour ajuster.</p>`}
      </section>`;
  }

  function updateDay(change) {
    const day = readDay();
    change(day);
    saveDay(day);
    renderAll();
    window.ImmigreV2Polish?.haptic?.("selection");
  }
  function updateShop(change) {
    const key = SHOP_KEY + localDateKey(shopMonday());
    const shop = readJson(key, {});
    change(shop);
    writeJson(key, shop);
    renderAll();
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
    if (target.closest("[data-kb-breakfast]")) return updateDay((day) => { day.breakfast = !day.breakfast; });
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
    const caddie = target.closest("[data-kb-caddie]");
    if (caddie) {
      const index = Number(caddie.dataset.kbCaddie);
      const open = state.openCaddie ?? defaultCaddie(caddies());
      state.openCaddie = open === index ? -1 : index;
      renderView();
      return;
    }
    const tab = target.closest("[data-kb-tab]");
    if (tab) {
      state.tab = state.tab === tab.dataset.kbTab ? "" : tab.dataset.kbTab;
      renderView();
      return;
    }
    const reset = target.closest("[data-kb-reset]");
    if (reset) {
      const prefix = `c${reset.dataset.kbReset}-`;
      updateShop((shop) => { Object.keys(shop).forEach((id) => { if (id.startsWith(prefix)) delete shop[id]; }); });
    }
  });

  document.addEventListener("change", (event) => {
    const box = event.target.closest?.("[data-kb-item]");
    if (!box) return;
    updateShop((shop) => { shop[box.dataset.kbItem] = box.checked; });
  });

  window.addEventListener("immigre:authchange", () => load());
  window.addEventListener("immigre:viewchange", (event) => {
    if (event.detail?.view !== "kafbouffe") return;
    state.selected = Math.max(0, todayIndex());
    state.openCaddie = null;
    if (state.plan) renderView(); else load();
  });
  // The day can change while the app sits in the background.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.plan) renderAll();
  });
  load();
})();
