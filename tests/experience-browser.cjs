/* Optional browser QA: run against the local preview; all remote traffic is blocked. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");

(async () => {
  const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const out = path.resolve(".tmp/v2-review");
  await fs.mkdir(out, { recursive: true });
  try {
    for (const [surface, route] of [["site", "/"], ["app", "/social-app/"]]) {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: "reduce", serviceWorkers: "block" });
        await context.addInitScript(() => {
          localStorage.setItem("immigre-release-1.2.8-kaflegende-seen", "1");
          localStorage.setItem("immigre-social-intro-seen", "1");
        });
        const page = await context.newPage(), errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", async (handler) => {
          const url = new URL(handler.request().url());
          if (url.origin !== origin) return handler.abort();
          if (url.pathname === "/api/experience") return handler.fulfill({ json: { user: null, stamps: [], seasons: [], seasonsAvailable: true } });
          if (url.pathname === "/api/community" && url.searchParams.get("view") === "session") return handler.fulfill({ json: { user: null, authenticated: false } });
          if (url.pathname === "/api/community" && url.searchParams.get("view") === "recent-activity") return handler.fulfill({ json: { activity: [], onlineMembers: [], summary: {}, personalRecap: null } });
          if (url.pathname.startsWith("/api/")) return handler.fulfill({ status: 503, json: { error: "Local isolated test" } });
          return handler.continue();
        });
        await page.goto(`${origin}${route}`, { waitUntil: "domcontentloaded" });
        await page.locator(".experience-shell").waitFor();
        await page.waitForTimeout(1800);
        const screenshot = path.join(out, `${surface}-${width}.png`);
        await page.screenshot({ path: screenshot, fullPage: true });
        const layout = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, shell: document.querySelector(".experience-shell").getBoundingClientRect().toJSON(), blockers: [...document.querySelectorAll('[role="dialog"]:not([hidden])')].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.id || e.className) }));
        console.log(JSON.stringify({ surface, width, errors, layout, screenshot }));
        assert.equal(errors.length, 0, `${surface}: uncaught runtime errors`);
        assert.ok(layout.scroll <= width + 1, `${surface}: horizontal overflow (${layout.scroll})`);
        await page.locator("[data-exp-search]").click();
        await page.locator("#expSearchInput").fill("passeport");
        assert.ok(await page.locator(".exp-search-result").count() >= 1);
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".exp-dialog").evaluate((el) => el.open), false);
        await page.locator('.exp-passport [data-exp-go="carnet"]').click();
        assert.ok((await page.locator("#expDialogContent").innerText()).includes("Me connecter"));
        await page.keyboard.press("Escape");
        await page.locator('[data-exp-focus="games"]').click();
        assert.equal(await page.locator('[data-exp-focus="games"]').getAttribute("aria-pressed"), "true");
        await page.locator('.exp-section-heading [data-exp-go="music"]').click();
        assert.equal(await page.locator("body").getAttribute(surface === "app" ? "data-app-screen" : "data-page"), "music");
        await context.close();
      }
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
