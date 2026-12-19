// Browser regression for uninterrupted SoundCloud playback on the site and app.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const tracks = Array.from({ length: 4 }, (_, index) => ({
  id: `qa-${index + 1}`,
  title: `Continuité ${index + 1}`,
  account: "Immigré QA",
  accountNumber: 3,
  artwork: "/assets/logos/immigre-production-logo-poster.png",
  date: `2026-09-0${index + 1}T12:00:00Z`,
  plays: index,
  tag: "Test",
  srcUrl: `https://soundcloud.com/example/qa-${index + 1}`,
  src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com/example/qa-${index + 1}`)}&auto_play=false`,
}));
const directTracks = tracks.map((track) => ({ ...track, streamUrl: "/assets/minigame/dunkenchun.mp3" }));

async function installFakeSoundCloud(context) {
  await context.addInitScript(() => {
    const events = { READY: "ready", PLAY: "play", PAUSE: "pause", PLAY_PROGRESS: "play-progress", FINISH: "finish" };
    const widgets = new WeakMap();
    const diagnostics = { starts: [], loads: [], playCalls: {} };

    class FakeWidget {
      constructor(frame) {
        this.frame = frame;
        this.handlers = new Map();
        this.url = "";
        this.position = 0;
        this.duration = 6000;
        this.playing = false;
        this.timer = null;
        this.generation = 0;
      }
      bind(event, handler) {
        if (!this.handlers.has(event)) this.handlers.set(event, new Set());
        this.handlers.get(event).add(handler);
      }
      unbind(event, handler) {
        if (!this.handlers.has(event)) return;
        if (handler) this.handlers.get(event).delete(handler);
        else this.handlers.delete(event);
      }
      emit(event, payload) {
        [...(this.handlers.get(event) || [])].forEach((handler) => handler(payload));
      }
      sourceUrl() {
        if (this.url) return this.url;
        try { return new URL(this.frame.src).searchParams.get("url") || this.frame.src; }
        catch { return this.frame.src || ""; }
      }
      load(url, _options, callback) {
        window.clearInterval(this.timer);
        this.url = url;
        this.position = 0;
        this.duration = url.includes("qa-4") ? 60000 : 6000;
        this.playing = false;
        this.generation += 1;
        diagnostics.loads.push(url);
        window.setTimeout(callback, 10);
      }
      play() {
        const url = this.sourceUrl();
        const key = url.match(/qa-\d/)?.[0] || url;
        diagnostics.playCalls[key] = (diagnostics.playCalls[key] || 0) + 1;
        // Reproduce the production failure: the first play request for track 2
        // is accepted by the widget but emits no PLAY and never leaves 0:00.
        if (key === "qa-2" && diagnostics.playCalls[key] === 1) return;
        if (this.playing) return;
        this.playing = true;
        const generation = this.generation;
        diagnostics.starts.push(url);
        window.setTimeout(() => this.emit(events.PLAY), 5);
        window.clearInterval(this.timer);
        this.timer = window.setInterval(() => {
          if (!this.playing || generation !== this.generation) return;
          this.position = Math.min(this.duration, this.position + 1000);
          this.emit(events.PLAY_PROGRESS, { currentPosition: this.position, duration: this.duration });
          if (this.position < this.duration) return;
          window.clearInterval(this.timer);
          this.playing = false;
          this.emit(events.FINISH);
          // A deliberately late stale event must not skip the newly loaded track.
          window.setTimeout(() => this.emit(events.FINISH), 240);
        }, 30);
      }
      pause() {
        this.playing = false;
        window.clearInterval(this.timer);
        window.setTimeout(() => this.emit(events.PAUSE), 25);
      }
      seekTo(position) { this.position = Number(position || 0); }
      getDuration(callback) { window.setTimeout(() => callback(this.duration), 0); }
      getPosition(callback) { window.setTimeout(() => callback(this.position), 0); }
      setVolume() {}
    }

    function Widget(frame) {
      let widget = widgets.get(frame);
      if (!widget) {
        widget = new FakeWidget(frame);
        widgets.set(frame, widget);
      } else {
        widget.url = "";
        widget.position = 0;
        widget.duration = String(frame.src || "").includes("qa-4") ? 60000 : 6000;
        widget.generation += 1;
      }
      window.setTimeout(() => widget.emit(events.READY), 0);
      return widget;
    }
    Widget.Events = events;
    window.SC = { Widget };
    window.__fakeSoundCloud = diagnostics;
  });
}

async function routePreview(page, payload = tracks) {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname === "/api/tracks") return route.fulfill({ json: { tracks: payload } });
    if (url.origin === origin) return route.continue();
    if (url.hostname === "w.soundcloud.com" && route.request().resourceType() === "document") {
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Test widget</title>" });
    }
    return route.abort();
  });
}

async function verifyDirectMobilePlayback(browser, { name, userAgent, url, capacitor = false }) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent, serviceWorkers: "block" });
  await context.addInitScript(({ withCapacitor, contentVersion, versionCode }) => {
    localStorage.setItem("immigre-social-intro-seen", "1");
    localStorage.setItem(`immigre-app-content-update-${contentVersion}`, "1");
    localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
    if (!withCapacitor) return;
    const listener = async () => ({ remove: async () => {} });
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        App: { addListener: listener },
        Haptics: { impact: async () => {} },
        ImmigreAudio: {
          getCapabilities: async () => ({ engineVersion: 4, appVersionCode: versionCode, systemSessionStable: true, nativeAudioStable: false }),
          initialize: async () => {},
          addListener: listener,
          updateSession: async () => {},
          stopSession: async () => {},
        },
      },
    };
  }, { withCapacitor: capacitor, ...require("../public/app-update.json") });
  const page = await context.newPage();
  await routePreview(page, directTracks);
  await page.goto(`${origin}${url}`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-hub-play="qa-1"]').click();
  for (let index = 1; index <= 4; index += 1) {
    await page.waitForFunction((expected) => {
      const audio = document.querySelector("#hubAudio");
      return document.querySelector("#hubPlayerTitle")?.textContent === expected
        && document.querySelector("#hubPlayerStatus")?.textContent === "Lecture en cours"
        && audio && Number.isFinite(audio.duration) && audio.duration > 0 && !audio.paused;
    }, `Continuité ${index}`, { timeout: 8000 });
    if (index < 4) {
      await page.evaluate(() => {
        const audio = document.querySelector("#hubAudio");
        audio.currentTime = Math.max(0, audio.duration - 0.08);
      });
    }
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name} player must not overflow`);
  await context.close();
}

async function waitForFourTracks(page) {
  try {
    await page.waitForFunction(() => window.__fakeSoundCloud?.starts?.length >= 4, null, { timeout: 12000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({ fake: window.__fakeSoundCloud, title: document.querySelector("#hubPlayerTitle, #globalPlayerTitle")?.textContent, status: document.querySelector("#hubPlayerStatus, #globalPlayerToggle")?.textContent, cards: [...document.querySelectorAll("[data-hub-play]")].map((item) => item.dataset.hubPlay), next: document.querySelector("#hubPlayerNextTitle")?.textContent }));
    throw new Error(`Playback continuity timeout: ${JSON.stringify(diagnostics)}`, { cause: error });
  }
  return page.evaluate(() => ({
    starts: window.__fakeSoundCloud.starts.slice(0, 4),
    playCalls: { ...window.__fakeSoundCloud.playCalls },
  }));
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const siteContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    await installFakeSoundCloud(siteContext);
    await siteContext.addInitScript(() => {
      localStorage.setItem("immigre-release-2.0-v2-seen", "1");
      localStorage.setItem("immigre-app-merged-announcement-v1", "1");
    });
    const sitePage = await siteContext.newPage();
    await routePreview(sitePage);
    await sitePage.goto(`${origin}/music`, { waitUntil: "domcontentloaded" });
    await sitePage.addLocatorHandler(sitePage.locator("#accountWelcomeModal:visible"), () =>
      sitePage.locator("#accountWelcomeModal button[data-account-modal-close]").click()
    );
    await sitePage.locator('#trackGrid [data-play-track="qa-1"]').click();
    const siteResult = await waitForFourTracks(sitePage);
    assert.deepEqual(siteResult.starts.map((url) => url.match(/qa-\d/)?.[0]), ["qa-1", "qa-2", "qa-3", "qa-4"]);
    assert.ok(siteResult.playCalls["qa-2"] >= 2, "The site must retry a track stuck at 0:00");
    assert.equal(await sitePage.locator("#globalPlayerTitle").textContent(), "Continuité 4");
    assert.equal(await sitePage.locator("#globalPlayerToggle").getAttribute("aria-label"), "Pause");
    await siteContext.close();

    const iosContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
      serviceWorkers: "block",
    });
    await installFakeSoundCloud(iosContext);
    await iosContext.addInitScript(({ contentVersion }) => {
      localStorage.setItem("immigre-social-intro-seen", "1");
      localStorage.setItem(`immigre-app-content-update-${contentVersion}`, "1");
      localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
    }, require("../public/app-update.json"));
    const iosPage = await iosContext.newPage();
    await routePreview(iosPage);
    await iosPage.goto(`${origin}/social-app/?view=music&previewIosUi=1`, { waitUntil: "domcontentloaded" });
    await iosPage.locator('[data-hub-play="qa-1"]').click();
    const iosResult = await waitForFourTracks(iosPage);
    assert.deepEqual(iosResult.starts.map((url) => url.match(/qa-\d/)?.[0]), ["qa-1", "qa-2", "qa-3", "qa-4"]);
    assert.ok(iosResult.playCalls["qa-2"] >= 2, "The iOS fallback must retry a track stuck at 0:00");
    assert.equal(await iosPage.locator("#hubPlayerTitle").textContent(), "Continuité 4");
    await iosPage.waitForFunction(() => document.querySelector("#hubPlayerStatus")?.textContent === "Lecture en cours");
    assert.equal(await iosPage.locator("#hubPlayerStatus").textContent(), "Lecture en cours");
    assert.ok(await iosPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await iosContext.close();

    await verifyDirectMobilePlayback(browser, {
      name: "iOS",
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
      url: "/social-app/?view=music&previewIosUi=1",
    });
    await verifyDirectMobilePlayback(browser, {
      name: "Android APK",
      userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36",
      url: "/social-app/?view=music&previewAndroidUi=1",
      capacitor: true,
    });

    console.log("Music continuity verified on the classic site, iOS fallback, iOS direct player and Android APK player (4 consecutive tracks each; stalled second start recovered).");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
