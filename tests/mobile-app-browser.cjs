// Run against scripts/dev-server.mjs with Playwright and Chrome. No external API or physical device is used.
const { chromium, devices } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const config = require("../public/app-update.json");
const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const headers = fs.readFileSync(path.join(__dirname, "../public/_headers"), "utf8");
const policy = headers.split(/\r?\n\/social-app\/\r?\n/)[1].split(/\r?\n\r?\n/)[0];
assert.match(policy, /! Permissions-Policy\s+Permissions-Policy: camera=\(self\)/);
const responseHeaders = {
  "Permissions-Policy": policy.match(/Permissions-Policy: (.*)/)[1],
  "Content-Security-Policy": headers.match(/Content-Security-Policy: (.*)/)[1],
};

async function phone(browser, android, oldBuild = false) {
  const context = await browser.newContext({
    ...devices[android ? "Pixel 7" : "iPhone 13"],
    serviceWorkers: "block", permissions: ["camera"], reducedMotion: "reduce",
  });
  const errors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ android, build, version }) => {
    localStorage.setItem("immigre-app-content-update-" + version, "1");
    localStorage.setItem("immigre-wrap-done-" + new Date().getFullYear(), "1");
    const callbacks = {};
    window.qa = {
      build, attempts: 0, csp: [],
      fire: (name, data) => callbacks[name]?.forEach(fn => fn(data)),
    };
    addEventListener("securitypolicyviolation", e => {
      if (e.blockedURI === "inline") qa.csp.push(e.violatedDirective);
    });
    if (!android) {
      Object.defineProperty(navigator, "standalone", { value: true });
      navigator.serviceWorker.getRegistration = async () => ({
        pushManager: {
          getSubscription: async () => ({
            endpoint: "https://example.test/qa-web-push",
            unsubscribe: async () => { sessionStorage.setItem("qa-unsubscribed", "1"); return true; },
          }),
        },
      });
      return;
    }
    const addListener = async (name, fn) => { (callbacks[name] ||= []).push(fn); };
    window.Capacitor = {
      getPlatform: () => "android", isNativePlatform: () => true, isPluginAvailable: () => false,
      Plugins: {
        App: { addListener },
        ImmigreUpdate: {
          addListener,
          getVersion: async () => ({ versionCode: qa.build }),
          installUpdate: async () => ++qa.attempts === 1 ? { requiresPermission: true } : { started: true },
        },
        ImmigreNotifications: {
          getStatus: async () => ({ supported: true, granted: true }),
          getToken: async () => ({ token: "qa-device" }),
        },
      },
    };
  }, { android, build: config.versionCode - Number(oldBuild), version: config.contentVersion });

  let user = { id: "qa", username: "camille", displayName: "Camille", activityConsent: true };
  const writes = [];
  const signatures = [];
  const uploadedUrl = "https://res.cloudinary.com/qa/video/upload/test.mp4";
  let releaseUpload;
  const firstUpload = new Promise(resolve => { releaseUpload = resolve; });
  let releaseFeed;
  const feed = new Promise(resolve => { releaseFeed = resolve; });
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.href === "https://api.cloudinary.com/v1_1/qa/auto/upload") {
      if (req.method() === "OPTIONS") return route.fulfill({ headers: { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST" } });
      await firstUpload;
      return route.fulfill({
        headers: { "Access-Control-Allow-Origin": origin },
        json: { secure_url: uploadedUrl, resource_type: "video", public_id: "test" },
      });
    }
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/social-app/") {
      const response = await route.fetch();
      return route.fulfill({ response, headers: { ...response.headers(), ...responseHeaders } });
    }
    if (url.pathname === "/monde/") return route.fulfill({ contentType: "text/html", body: "<p>Jeu de test</p>" });
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/cloudinary-config") return route.fulfill({
      json: { configured: true, signed: true, cloudName: "qa", uploadPreset: "test" },
    });
    if (url.pathname === "/api/cloudinary-signature") {
      signatures.push(req.postDataJSON());
      return route.fulfill({ json: { apiKey: "test", signature: "test", format: "mp4" } });
    }
    if (url.searchParams.get("view") === "social-feed") await feed;
    if (url.pathname === "/api/community" && req.method() === "POST") {
      const body = req.postDataJSON();
      writes.push(body);
      if (body.action === "logout") user = null;
    }
    return route.fulfill({ json: {
      user, userChoice: "keur", tracks: [], posts: [], groups: [], notifications: [],
      albums: [], playlists: [], products: [], kapsules: [], unread: 0,
    } });
  });

  try {
    await page.goto(origin + "/social-app/?view=music", { waitUntil: "domcontentloaded" });
    if (oldBuild) {
      releaseFeed();
      const install = page.locator("#hubNativeUpdateInstall");
      await page.waitForFunction(() => qa.attempts === 1 && !document.querySelector("#hubNativeUpdateInstall").disabled);
      assert.match(await install.textContent(), /Continuer/);
      await install.click();
      await page.waitForFunction(() => qa.attempts === 2);
      await page.evaluate(() => qa.fire("updateState", { status: "failed" }));
      assert.equal(await install.isEnabled(), true);
      await install.click();
      await page.waitForFunction(() => qa.attempts === 3);
      const resume = () => page.evaluate(() => {
        qa.fire("updateState", { status: "installing" });
        qa.fire("appStateChange", { isActive: false });
        qa.fire("appStateChange", { isActive: true });
      });
      await resume();
      await page.waitForFunction(() => !document.querySelector("#hubNativeUpdateInstall").disabled);
      assert.equal(await page.locator("#hubNativeUpdate").isVisible(), true);
      assert.equal(await page.evaluate(() => qa.attempts), 3);
      await install.click();
      await page.waitForFunction(() => qa.attempts === 4);
      await page.evaluate(() => { qa.build++; });
      await resume();
      await page.locator("#hubNativeUpdate").waitFor({ state: "hidden" });
    } else {
      const tab = view => page.locator('.app-bottom-nav [data-app-view="' + view + '"]').click();
      assert.equal(await page.evaluate(() => window.ImmigreSocialKit.navState().screen), "music");
      await tab("games");
      const received = page.waitForResponse(r => r.url().includes("view=social-feed"));
      releaseFeed();
      await (await received).finished();
      await page.waitForLoadState("networkidle");
      assert.equal(await page.locator(".app-view.is-active").getAttribute("data-app-screen"), "games");
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => window.ImmigreSocialKit.navState().screen), "games");
      await tab("feed");
      await page.locator("[data-kapsule-create]").first().click();
      await page.waitForFunction(() => document.querySelector("[data-kapsule-live]")?.srcObject?.active);
      const video = page.locator("[data-kapsule-video]");
      await video.setInputFiles({ name: "test.avi", mimeType: "video/x-msvideo", buffer: Buffer.from("test") });
      assert.match(await page.locator("[data-kapsule-status]").textContent(), /MP4, MOV/);
      const mov = { name: "test.mov", mimeType: "video/quicktime", buffer: Buffer.from("test") };
      await video.setInputFiles(mov);
      const upload = page.waitForRequest(req => req.method() === "POST" && req.url().endsWith("/qa/auto/upload"));
      await page.locator("[data-kapsule-publish]").click();
      await upload;
      await page.locator("[data-kapsule-composer-close]").click();
      await page.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Test", "NotAllowedError"); };
      });
      await page.locator("[data-kapsule-create]").first().click();
      await page.locator("[data-kapsule-gallery]:visible").waitFor();
      assert.match(await page.locator("[data-kapsule-status]").textContent(), /Galerie/);
      const sent = page.waitForResponse(r => r.url().endsWith("/qa/auto/upload") && r.request().method() === "POST");
      releaseUpload();
      await (await sent).finished();
      await page.waitForLoadState("networkidle");
      assert.equal(writes.some(body => body.action === "add-kapsule"), false);
      await video.setInputFiles({ ...mov, mimeType: "application/octet-stream" });
      await page.locator("[data-kapsule-publish]").click();
      await page.locator("[data-kapsule-publish]").waitFor({ state: "detached" });
      assert.deepEqual(signatures.map(s => [s.provider, s.media_kind]), [["rich-media", "video"], ["rich-media", "video"]]);
      assert.deepEqual(writes.filter(body => body.action === "add-kapsule").map(body => body.media.url), [uploadedUrl]);
      if (android) {
        await tab("home");
        await page.locator("[data-kafmonde-open]:visible").first().click();
        await page.locator("[data-rendu]").first().click();
        await page.frameLocator(".kafmonde-frame").locator("p").waitFor();
        await page.evaluate(() => {
          let panel = true;
          document.querySelector(".kafmonde-frame").contentWindow.MondeMobile = {
            back: () => { const opened = panel; panel = false; return opened; },
          };
          qa.fire("backButton");
        });
        assert.equal(await page.locator(".kafmonde-frame").count(), 1);
        await page.evaluate(() => qa.fire("backButton"));
        assert.equal(await page.locator(".kafmonde-frame").count(), 0);
      }
      await page.evaluate(() => ImmigreSocialKit.go("settings"));
      await page.locator('[data-settings-section="account"]').click();
      page.once("dialog", dialog => dialog.accept());
      await Promise.all([page.waitForURL(origin + "/social-app/"), page.locator("#appLogout").click()]);
      const logout = writes.find(body => body.action === "logout");
      assert.equal(logout?.fcmToken, android ? "qa-device" : "");
      assert.equal(logout?.endpoint, android ? "" : "https://example.test/qa-web-push");
      if (!android) assert.equal(await page.evaluate(() => sessionStorage.getItem("qa-unsubscribed")), "1");
      assert.equal(await page.locator("#appCurrentSession").isHidden(), true);
      assert.equal(await page.locator("#appPasswordSettingsCard").isHidden(), true);
      assert.equal(await page.evaluate(() => localStorage.getItem("immigre-v2-identity")), null);
    }
    assert.deepEqual(await page.evaluate(() => qa.csp), []);
    assert.deepEqual(errors, []);
  } finally {
    releaseFeed();
    releaseUpload();
    await context.close();
  }
}

async function visualUpdate(browser, android) {
  const context = await browser.newContext({
    ...devices[android ? "Pixel 7" : "iPhone 13"],
    viewport: android ? { width: 360, height: 800 } : { width: 320, height: 568 },
    reducedMotion: "no-preference", serviceWorkers: "block",
  });
  const user = {
    id: "v4", displayName: "Camille", username: "camille", activityConsent: true,
    kafpoints: { level: 4, name: "Kafhabitué", progress: 10, lifetime: 3600 },
    kafShowcase: [{ type: "title", name: "Kafologue officiel", equipped: true }],
    kafFrame: "frame-kafneon", kafFrameImage: "/assets/kafshop/frame-kafneon.png",
  };
  const track = {
    id: "studio", account: "Immigré Production", title: "Test studio", durationMs: 59000,
    streamUrl: "/assets/games/kafmillion-media/theme-1.mp3", artwork: "/assets/app-preview/home-night.webp",
    srcUrl: "https://soundcloud.com/example/studio",
  };
  const errors = [];
  let banner = "";
  const page = await context.newPage();
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.addInitScript(version => {
    localStorage.setItem("immigre-app-content-update-" + version, "1");
    localStorage.setItem("immigre-wrap-done-" + new Date().getFullYear(), "1");
    Object.defineProperty(navigator, "standalone", { value: true });
  }, config.contentVersion);
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/social-app/") {
      const response = await route.fetch();
      return route.fulfill({ response, headers: { ...response.headers(), ...responseHeaders } });
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/community" && request.method() === "POST") {
      const data = request.postDataJSON();
      if (data.action === "update-profile") banner = data.bannerUrl;
    }
    return route.fulfill({ json: {
      user, profile: { ...user, bannerUrl: banner }, userChoice: "keur", posts: [], playlists: [], albums: [],
      unread: 2, notifications: [], tracks: [track], products: [], queue: [],
      kapsules: [{ userId: "other", displayName: "Lina", items: [{
        id: "k1", mediaType: "image", mediaUrl: "/assets/app-preview/home-evening.webp",
        createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(),
      }] }],
    } });
  });
  const click = selector => page.locator(selector).click();
  const tab = view => click('.app-bottom-nav [data-app-view="' + view + '"]');
  const fits = async () => {
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  try {
    await page.goto(origin + "/social-app/?noel=off", { waitUntil: "networkidle" });
    assert.equal(await page.locator("#v4DailyTrack").innerText(), track.title);
    assert.equal(await page.locator("#v4Stories [data-kapsule-open]").innerText(), "Lina");
    await fits();
    await click("#v4Studio");
    await page.locator("#hubPlayerScreen").waitFor();
    assert.equal(await page.locator("#hubPlayerTitle").textContent(), track.title);
    await page.waitForFunction(() => document.querySelector("#hubPlayerScreen").style.getPropertyValue("--hub-track-accent").includes("74%"));
    await click("#hubPlayerClose");
    await click('.v4-shortcuts [data-app-view="radio"]');
    await click("#hubStartRadio");
    await page.locator("#hubPlayerScreen").waitFor();
    await click("#hubPlayerClose");
    await tab("feed");
    await fits();
    assert.equal(await page.locator("#appKapsules [data-kapsule-open] img").getAttribute("src"), "/assets/app-preview/home-evening.webp");
    await click("#v4Results");
    await click("#appDailyVoteClose");
    await tab("profile");
    await page.locator(".v4-title").waitFor();
    assert.match(await page.locator(".v4-level").textContent(), /4/);
    assert.match(await page.locator(".v4-title").textContent(), /Kafologue officiel/);
    assert.equal(await page.locator(".v4-world").isVisible(), true);
    await fits();
    await click("#appProfileEditButton");
    await click('[data-v4-banner="kafmonde-banner"]');
    await page.locator('#appProfileBannerPreview img[src^="data:image/jpeg"]').waitFor();
    await click("#appProfileEditSubmit");
    await page.locator("#appProfileEditForm").waitFor({ state: "hidden" });
    assert.match(banner, /^data:image\/jpeg;base64,/);
    assert.ok(banner.length < 440000);
    await click("#appProfileSettingsButton");
    await click('[data-settings-section="appearance"]');
    for (const theme of ["amoled", "gold", "studio", "sunset"]) {
      await click('[data-v4-theme="' + theme + '"]');
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
    }
    for (const season of ["winter", "none", "party", "spooky"]) {
      await page.selectOption("#v4Season", season);
      assert.equal(await page.locator("html").getAttribute("data-season"), season);
      assert.equal(await page.evaluate(() => document.body.classList.contains("is-noel")), season === "winter");
    }
    await click("label:has(#v4Touch)");
    await click("label:has(#appReducedMotion)");
    await page.reload({ waitUntil: "networkidle" });
    assert.deepEqual(await page.evaluate(() => {
      const { theme, season, touch } = document.documentElement.dataset;
      return [theme, season, touch, document.documentElement.classList.contains("app-reduced-motion")];
    }), ["sunset", "spooky", "off", true]);
    await tab("profile");
    await page.locator(".app-profile-frame-art").waitFor();
    assert.equal(await page.locator(".app-profile-frame-art").evaluate(el => getComputedStyle(el).animationName), "none");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function offlineLaunch(browser) {
  const context = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await context.route(url => url.origin !== origin, route => route.abort());
    await page.goto(origin + "/social-app/?install=1", { waitUntil: "domcontentloaded" });
    await page.locator("#appInstallGuideIos").waitFor();
    for (const id of ["#appInstallDismiss", "#appInstallGuideClose"]) {
      const bounds = await page.locator(id).boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 568, id + " must fit on a small iPhone");
    }
    await page.locator("#appInstallDismiss").click();
    assert.equal(new URL(page.url()).searchParams.has("install"), false);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const missing = await page.evaluate(async () => {
      const urls = [...document.querySelectorAll('script[src], link[rel="stylesheet"]')]
        .map(node => node.src || node.href).filter(src => new URL(src).origin === location.origin);
      const results = await Promise.all(urls.map(async url => {
        const cached = await caches.match(url);
        return cached?.ok && !cached.headers.get("content-type")?.includes("text/html") ? null : url;
      }));
      return results.filter(Boolean);
    });
    assert.deepEqual(missing, [], "First installation must cache the local scripts and styles");
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    assert.equal(await page.evaluate(() => Boolean(window.ImmigreSocialKit && window.ImmigreKafmonde && window.ImmigreWrap)), true);
    assert.equal(await page.evaluate(() => fetch("/qa-missing.js").then(() => false, () => true)), true);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-fake-device-for-media-stream", "--mute-audio"] });
  try {
    await phone(browser, true, true);
    await phone(browser, true);
    await phone(browser, false);
    await visualUpdate(browser, true);
    await visualUpdate(browser, false);
    await offlineLaunch(browser);
    console.log("Mobile V4, installation recovery, navigation, Kapsules, Android Back, logout and offline restart verified.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
