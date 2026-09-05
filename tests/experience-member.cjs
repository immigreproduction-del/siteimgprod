// Member flows against the isolated, read-only preview (npm run preview:v2).
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  await fs.mkdir(path.resolve(".tmp/v2-review"), { recursive: true });
  try {
    for (const [name, route, width] of [["member-app", "/social-app/", 390]]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
      await context.addInitScript(() => {
        localStorage.setItem("immigre-app-content-update-1.2.8-emotes-cadres-kafpoints.1", "1");
        localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
      });
      const page = await context.newPage(), errors = [];
      page.on("pageerror", (error) => { errors.push(error.message); console.log("PAGE ERROR", error.message); });
      await page.route("**/*", (handler) => new URL(handler.request().url()).origin === "http://127.0.0.1:5180" ? handler.continue() : handler.abort());
      await page.goto(`http://127.0.0.1:5180${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      console.log(JSON.stringify({ name, errors, page: await page.evaluate(() => ({ url: location.href, greeting: document.querySelector("#expGreeting")?.textContent, text: document.body.innerText.slice(0, 350) })) }));
      await page.screenshot({ path: path.resolve(`.tmp/v2-review/${name}-diagnostic.png`), fullPage: true });
      await page.locator("#hubV2ProgramV2 .exp-today").waitFor({ state: "visible", timeout: 5000 });
      if (!await page.locator("#hubUpgrade").isHidden()) await page.locator("#hubUpgradeClose").click();
      assert.deepEqual(errors, []);
      assert.match(await page.locator("#hubV2ProgramV2").innerText(), /2\s*\/\s*5/);
      assert.equal(await page.locator(".experience-shell .exp-passport, #expSeason").count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({ path: path.resolve(`.tmp/v2-review/${name}.png`), fullPage: true });
      assert.equal(await page.locator("#hubV2ProgramV2 .exp-mission").count(), 3);
      await page.evaluate(() => window.ImmigreExperienceBridge.navigate("games"));
      await page.locator("#hubV2GamesView").waitFor({ state: "visible" });
      await page.evaluate(() => window.ImmigreExperienceBridge.navigate("account"));
      await page.locator('.exp-passport [data-exp-go="carnet"]').click();
      assert.equal(await page.locator(".exp-stamp").count(), 6);
      assert.equal(await page.locator(".exp-stamp.is-earned").count(), 4);
      await page.screenshot({ path: path.resolve(`.tmp/v2-review/${name}-carnet.png`) });
      await page.locator('[data-exp-stamp="listen"]').click();
      assert.ok(await page.locator("#expDialogContent").innerText().then((text) => text.includes("Souvenir du")));
      await page.keyboard.press("Escape");
      // Auth transitions must immediately remove private stamp details.
      await page.locator('.exp-passport [data-exp-go="passport"]').click();
      await page.locator("#hubPassportView").waitFor({ state: "visible" });
      await page.evaluate(() => window.ImmigreExperienceBridge.navigate("account"));
      await page.locator('.exp-passport [data-exp-go="carnet"]').click();
      await page.locator('[data-exp-stamp="listen"]').click();
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("immigre:authchange", { detail: { user: null } })));
      assert.equal(await page.locator(".exp-dialog").evaluate((element) => element.open), false);
      assert.equal(await page.locator("#expDialogContent").innerText(), "");
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log("Classic app home: daily program, games, profile passport and identity transitions verified.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
