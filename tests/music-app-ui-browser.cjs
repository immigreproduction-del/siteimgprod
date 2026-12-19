const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const permalinks = [
  "le-prelude-delzen-10", "la-commu-de-kafka-11", "son-envie-de-rager-12", "roulette-all-1", "ne-me-ban-pas-encore-2",
  "epic-aeem-2026-remix-1", "sup_nono-outrun-2026-remix-2", "k-kom-kanet-2026-remix-3", "synthwave-aeem2026-remix-4", "fafanou-grosse-merde-2026-remix-5",
];
const tracks = permalinks.map((permalink, index) => ({
  id: `prod-2-${permalink}`,
  title: `Titre album ${index + 1}`,
  account: "Immigré Production 2",
  accountNumber: 2,
  artwork: "/assets/logos/immigre-production-logo-poster.png",
  date: "2026-09-01T12:00:00Z",
  plays: index,
  tag: "prod-2",
  srcUrl: `https://soundcloud.com/immigreproduction2/${permalink}`,
  streamUrl: "/assets/games/kafmillion-media/theme-1.mp3",
  durationMs: 6000,
}));

async function prepare(context) {
  await context.addInitScript(({ contentVersion }) => {
    localStorage.setItem("immigre-social-intro-seen", "1");
    localStorage.setItem("immigre-release-2.0-v2-seen", "1");
    localStorage.setItem("immigre-app-merged-announcement-v1", "1");
    localStorage.setItem(`immigre-app-content-update-${contentVersion}`, "1");
  }, require("../public/app-update.json"));
  const page = await context.newPage();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/api/tracks") return route.fulfill({ json: { tracks } });
    if (url.pathname === "/api/albums") return route.fulfill({ json: { albums: [
      { id: "kronikes-anciennes", title: "Kronikes Anciennes", year: "Album", artwork: "/assets/logos/immigre-production-logo-poster.png", tracks: tracks.slice(0, 7) },
      { id: "summer-mix-2026", title: "Summer Mix 2026", year: "2026", artwork: "/assets/logos/immigre-production-logo-poster.png", tracks: tracks.slice(7) },
    ] } });
    if (url.pathname === "/api/products") return route.fulfill({ json: { products: [] } });
    if (url.pathname === "/api/experience") return route.fulfill({ json: { user: null, stamps: [], seasons: [] } });
    if (url.pathname === "/api/community" && url.searchParams.get("view") === "session") return route.fulfill({ json: { user: null } });
    if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "QA" } });
    return route.continue();
  });
  return page;
}

async function verify(browser, name, userAgent, preview) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent, serviceWorkers: "block" });
  const page = await prepare(context);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${origin}/social-app/?view=music&${preview}`, { waitUntil: "domcontentloaded" });
  const grid = page.locator("#hubTrackGrid");
  await grid.locator(":scope > article").first().waitFor();
  await page.locator('[data-layout="list"]').click();
  assert.equal(await grid.getAttribute("data-music-layout"), "list", `${name}: list mode attribute`);
  assert.equal(await grid.evaluate((element) => element.classList.contains("is-list-layout")), true, `${name}: list mode class`);
  assert.equal(await grid.evaluate((element) => element.style.getPropertyPriority("grid-template-columns")), "important", `${name}: mobile-safe inline layout`);
  assert.equal(await grid.locator(":scope > article").first().evaluate((card) => getComputedStyle(card).gridTemplateColumns.startsWith("82px")), true, `${name}: list layout must be visible`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await grid.locator(":scope > article").first().waitFor();
  assert.equal(await grid.getAttribute("data-music-layout"), "list", `${name}: list mode must persist`);
  await page.locator('[data-hub-music-tab="albums"]').click();
  await page.locator('[data-hub-album="kronikes-anciennes"]').click();
  assert.equal(await page.locator("#hubAlbumGrid iframe").count(), 0, `${name}: albums must not embed a SoundCloud player`);
  assert.equal(await page.locator("[data-hub-album-play]").count(), 7, `${name}: every album track must remain in the app`);
  await page.locator("[data-hub-play-album]").click();
  assert.equal(await page.locator("#hubPlayerTitle").textContent(), "Titre album 1", `${name}: album must use the Immigré player`);
  await page.locator("#hubMiniOpen").click();
  await page.locator("#hubNext").click();
  await page.waitForFunction(() => document.querySelector("#hubPlayerTitle")?.textContent === "Titre album 2");
  assert.deepEqual(errors, [], `${name}: runtime errors`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    await verify(browser, "Android", "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36", "previewAndroidUi=1");
    await verify(browser, "iOS", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", "previewIosUi=1");
    console.log("Music layouts and internal album playback verified on Android and iOS surfaces.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
