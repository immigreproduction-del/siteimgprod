// La présentation reste locale. Le compte, les votes et la musique restent gérés par leurs modules.
(() => {
  const root = document.documentElement;
  const $ = (selector) => document.querySelector(selector);
  const themes = [...document.querySelectorAll("[data-v4-theme]")];
  const decor = $("#v4Season");
  const touch = $("#v4Touch");
  const events = $("#appActiveEvents");
  const world = $(".kafmonde-teaser");
  const studio = $("#v4Studio");

  function remember(key, value) {
    root.dataset[key] = value;
    try { localStorage.setItem("immigre-v4-" + key, value); } catch {}
  }

  function paintTheme() {
    for (const button of themes) {
      button.setAttribute("aria-pressed", String(button.dataset.v4Theme === (root.dataset.theme || "studio")));
    }
    const color = getComputedStyle(document.body).getPropertyValue("--v4-base").trim();
    if (color) $('meta[name="theme-color"]').content = color;
  }

  function paintSeason() {
    const now = new Date();
    const choice = root.dataset.decor || "auto";
    let season = choice;
    if (choice === "auto") {
      if (window.ImmigreNoel?.isActive()) season = "winter";
      else if (now.getMonth() === 9 && now.getDate() >= 20) season = "spooky";
      else season = !events.hidden && events.childElementCount ? "party" : "none";
    }
    if (season === root.dataset.season) return;
    root.dataset.season = season;
    const label = { winter: "Noël au Studio", spooky: "Halloween", party: "Fête de la Kommu" }[season];
    $(".v4-season-label").textContent = label || "";
    window.dispatchEvent(new CustomEvent("immigre:season"));
  }

  function tap() {
    if (touch.checked) window.ImmigreFx?.haptic?.("light");
  }
  touch.checked = root.dataset.touch !== "off";
  touch.addEventListener("change", () => {
    remember("touch", touch.checked ? "on" : "off");
    tap();
  });
  for (const button of themes) button.addEventListener("click", () => {
    remember("theme", button.dataset.v4Theme);
    paintTheme();
    tap();
  });
  decor.value = root.dataset.decor || "auto";
  decor.addEventListener("change", () => {
    remember("decor", decor.value);
    paintSeason();
    tap();
  });
  new MutationObserver(paintSeason).observe(events, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) paintSeason(); });
  window.addEventListener("immigre:viewchange", event => {
    if (event.detail.view === "home") paintSeason();
  });
  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.matches("[data-v4-shop]")) window.ImmigreKafcenter?.open("shop");
    if (button.matches("[data-v4-world]") && !world.hidden) world.click();
    if (event.isTrusted && button.matches(".app-bottom-nav button, .app-kommu-switcher button, [data-v4-shop], [data-v4-world], .v4-shortcuts button, #v4Studio, #hubStartRadio")) tap();
  });
  function syncWorldAccess() {
    document.body.classList.toggle("v4-world-available", !world.hidden);
  }
  new MutationObserver(syncWorldAccess).observe(world, { attributes: true, attributeFilter: ["hidden"] });
  studio.addEventListener("click", () => window.dispatchEvent(new CustomEvent("immigre:play-daily-kafmusic", { detail: { studio: true } })));
  paintTheme();
  paintSeason();
  syncWorldAccess();
})();
