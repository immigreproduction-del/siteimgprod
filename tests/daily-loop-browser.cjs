// Browser regression for Daily Loop discovery, resume, queue and resilient preferences.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const tracks = Array.from({ length: 4 }, (_, index) => ({
  id: `daily-${index + 1}`,
  title: `Daily Loop ${index + 1}`,
  account: index < 3 ? "Immigré Production 3" : "Immigré Production 2",
  accountNumber: index < 3 ? 3 : 2,
  artwork: "/assets/logos/immigre-production-logo-poster.png",
  date: `2026-09-0${index + 1}T12:00:00Z`,
  plays: 100 - index,
  tag: index < 3 ? "prod-3" : "prod-2",
  srcUrl: `https://soundcloud.com/example/daily-${index + 1}`,
  streamUrl: "/assets/games/kafmillion-media/theme-1.mp3",
}));

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  await context.addInitScript(({ snapshot }) => {
    localStorage.setItem("immigre-social-intro-seen", "1");
    localStorage.setItem("immigre-app-merged-upgrade-v1", "1");
    localStorage.setItem("immigre-app-content-update-1.2.8-emotes-cadres-kafpoints.1", "1");
    localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
    localStorage.setItem("immigre-music-resume-v1", JSON.stringify(snapshot));
  }, { snapshot: { trackId: "daily-1", position: 10, duration: 120, updatedAt: new Date().toISOString() } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/tracks") return route.fulfill({ json: { tracks } });
    if (url.pathname === "/api/products") return route.fulfill({ json: { products: [] } });
    if (url.pathname === "/api/app-config") return route.fulfill({ json: { version: "qa", flags: { dailyLoop: true, musicDiscovery: true, playbackResume: true, universeThemes: true, offlineStatus: true, anonymousDiagnostics: true } } });
    if (url.pathname === "/api/client-events") return route.fulfill({ json: { accepted: 1, stored: false }, status: 202 });
    return route.continue();
  });

  try {
    await page.goto(`${origin}/social-app/`, { waitUntil: "domcontentloaded" });
    await page.locator("#hubV2ProgramV2 .exp-today").waitFor({ state: "visible" });
    assert.equal(await page.locator(".exp-day-context").count(), 1);
    assert.equal(await page.locator(".exp-week-rhythm > span").count(), 7);

    await page.evaluate(() => window.ImmigreExperienceBridge.navigate("music"));
    await page.locator("#hubMusicDiscovery").waitFor({ state: "visible" });
    assert.match(await page.locator(".hub-resume-card").innerText(), /Daily Loop 1/);
    assert.equal(await page.locator(".hub-discovery-list article").count(), 4);

    await page.locator('#hubTrackGrid [data-hub-favorite="daily-1"]').click();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("immigre-music-favorites-v1") || "[]")), ["daily-1"]);
    await page.locator('[data-hub-discovery-mode="favorites"]').click();
    assert.equal(await page.locator(".hub-discovery-list article").count(), 1);

    await page.locator('#hubTrackGrid [data-hub-queue="daily-2"]').click();
    await page.locator('#hubTrackGrid [data-hub-queue="daily-3"]').click();
    assert.deepEqual(await page.locator(".hub-queue-item strong").allTextContents(), ["Daily Loop 2", "Daily Loop 3"]);
    await page.locator('[data-hub-move-queue="1"][data-direction="-1"]').click();
    assert.deepEqual(await page.locator(".hub-queue-item strong").allTextContents(), ["Daily Loop 3", "Daily Loop 2"]);

    await page.locator(".hub-resume-card").click();
    await page.waitForFunction(() => document.querySelector("#hubPlayerTitle")?.textContent === "Daily Loop 1" && document.querySelector("#hubPlayerStatus")?.textContent === "Lecture en cours");
    assert.ok(await page.locator("#hubAudio").evaluate((audio) => audio.currentTime >= 9), "Resume should seek close to the saved position");
    assert.equal(await page.locator("#hubPlayerFavorite").getAttribute("aria-pressed"), "true");

    await page.evaluate(() => {
      const scale = document.querySelector("#appTextScale"); scale.value = "large"; scale.dispatchEvent(new Event("change", { bubbles: true }));
      const contrast = document.querySelector("#appHighContrast"); contrast.checked = true; contrast.dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.equal(await page.locator("html").getAttribute("data-immigre-text"), "large");
    assert.ok(await page.locator("html").evaluate((element) => element.classList.contains("immigre-high-contrast")));

    await context.setOffline(true);
    await page.waitForFunction(() => document.querySelector("#immigreNetworkStatus")?.classList.contains("is-visible"));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors, []);
  } finally {
    await context.setOffline(false).catch(() => {});
    await context.close();
    await browser.close();
  }
  console.log("Daily Loop verified: personalized program, recommendations, favorites, resume, queue ordering, preferences and offline status.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
