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
          try {
            localStorage.setItem("immigre-release-1.2.8-kaflegende-seen", "1");
            localStorage.setItem("immigre-app-merged-announcement-v1", "1");
            localStorage.setItem("immigre-social-intro-seen", "1");
            localStorage.setItem("immigre-app-content-update-1.2.8-emotes-cadres-kafpoints.1", "1");
            localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
          } catch { /* Third-party frames are blocked in this isolated test. */ }
        });
        const page = await context.newPage(), errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.route("**/*", async (handler) => {
          const url = new URL(handler.request().url());
          if (url.origin !== origin) return handler.abort();
          if (url.pathname === "/api/tracks") return handler.fulfill({ json: { tracks: Array.from({ length: 29 }, (_, i) => ({ id: "qa-" + i, title: "Écoute " + String(i + 1).padStart(2, "0"), account: "Immigré", accountNumber: 1, artwork: "/assets/logos/immigre-production-logo-poster.png", date: "2026-09-01", plays: 0, tag: "Test", url: "https://soundcloud.com/example/track" })) } });
          if (url.pathname === "/api/experience") return handler.fulfill({ json: { user: null, stamps: [], seasons: [], seasonsAvailable: true } });
          if (url.pathname === "/api/community" && url.searchParams.get("view") === "session") return handler.fulfill({ json: { user: null, authenticated: false } });
          if (url.pathname === "/api/community" && url.searchParams.get("view") === "recent-activity") return handler.fulfill({ json: { activity: [], onlineMembers: [], summary: {}, personalRecap: null } });
          if (url.pathname.startsWith("/api/")) return handler.fulfill({ status: 503, json: { error: "Local isolated test" } });
          return handler.continue();
        });
        await page.goto(`${origin}${route}`, { waitUntil: "domcontentloaded" });
        if (surface === "app") await page.locator("#hubV2Dashboard").waitFor({ state: "visible" });
        else await page.locator("#homePage").waitFor();
        await page.waitForTimeout(1800);
        const screenshot = path.join(out, `${surface}-${width}.png`);
        await page.screenshot({ path: screenshot, fullPage: true });
        const layout = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, shell: (document.querySelector(".experience-shell") || document.querySelector("#hubHomeView") || document.querySelector("#homePage")).getBoundingClientRect().toJSON(), blockers: [...document.querySelectorAll('[role="dialog"]:not([hidden])')].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.id || e.className) }));
        console.log(JSON.stringify({ surface, width, errors, layout, screenshot }));
        assert.equal(errors.length, 0, `${surface}: uncaught runtime errors`);
        assert.ok(layout.scroll <= width + 1, `${surface}: horizontal overflow (${layout.scroll})`);
        if (surface === "app") {
          assert.equal(await page.locator("[data-exp-search], [data-exp-focus]").count(), 0);
          await page.locator("#hubHomeDailyKafmusic #hubDailyKafmusic").waitFor({ state: "attached" });
          assert.equal(await page.locator("#hubV2Dashboard .hub-preview-hero").isVisible(), true);
          assert.equal(await page.locator("#hubV2ProgramV2 .exp-today").isVisible(), true);
          assert.equal(await page.locator("#hubIdeaTeaser").isVisible(), true);
          assert.equal(await page.locator("#hubFeaturedTrack").isHidden(), true);
          await page.evaluate(() => window.ImmigreExperienceBridge.navigate("music"));
        } else {
          assert.equal(await page.locator(".experience-shell").count(), 0);
          if (!await page.locator("#accountWelcomeModal").isHidden()) await page.locator("button[data-account-modal-close]").click();
          await page.locator('[data-page="music"]').first().click();
        }
        const grid = page.locator(surface === "app" ? "#hubTrackGrid" : "#trackGrid");
        await grid.waitFor({ state: "visible" });
        assert.equal(await grid.locator(":scope > article").count(), 12);
        await page.getByRole('button', { name: 'Page 2', exact: true }).click();
        assert.equal(await grid.locator(":scope > article").count(), 12);
        await page.getByRole('button', { name: 'Page 3', exact: true }).click();
        assert.equal(await grid.locator(":scope > article").count(), 5);
        await page.locator('[data-layout="list"]').click();
        assert.equal(await grid.getAttribute("data-music-layout"), "list");
        await page.keyboard.press("Control+k");
        const search = page.locator(surface === "app" ? "#hubMusicSearch" : ".music-library-tools input");
        assert.ok(await search.evaluate(el => el === document.activeElement));
        await search.fill("ecoute 01");
        assert.equal(await grid.locator(":scope > article").count(), 1);
        await search.fill("aucun-titre-inexistant");
        assert.equal(await grid.locator(":scope > article").count(), 0);
        await search.fill("");
        assert.equal(await grid.locator(":scope > article").count(), 12);
        assert.equal(await page.locator('[aria-current="page"]').textContent(), "1");
        assert.equal(await grid.locator(surface === "app" ? "[data-hub-play]" : "[data-play-track]").count(), 12);
        await grid.locator(surface === "app" ? "[data-hub-queue]" : "[data-queue-add]").first().click();
        assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key) || "[]").length, surface === "app" ? "immigre-app-hub-queue" : "immigre-playback-queue"), 1);
        await page.screenshot({ path: path.join(out, surface + "-music-list-" + width + ".png"), fullPage: true, animations: "disabled" });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await page.locator('[data-layout="grid"]').click();
        await page.screenshot({ path: path.join(out, surface + "-music-grid-" + width + ".png"), fullPage: true });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.deepEqual(errors, []);
        await context.close();
      }
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
