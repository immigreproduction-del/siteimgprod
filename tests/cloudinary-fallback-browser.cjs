// Browser regression: a rejected social image upload must retry once on Klip.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const signatureProviders = [];
  const uploadClouds = [];
  const pageErrors = [];

  await context.addInitScript(() => {
    localStorage.setItem("immigre-social-intro-seen", "1");
    localStorage.setItem("immigre-app-content-update-1.2.8-emotes-cadres-kafpoints.1", "1");
    localStorage.setItem("immigre-app-kommu-thanks-v1:preview-member", "1");
  });

  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (url.origin === origin && url.pathname === "/api/cloudinary-config") {
      return route.fulfill({
        json: {
          configured: true,
          signed: true,
          cloudName: "social-images",
          uploadPreset: "social-images-signed",
          providers: {
            image: { configured: true, signed: true, cloudName: "social-images", uploadPreset: "social-images-signed" },
            richMedia: { configured: true, signed: true, cloudName: "social-video", uploadPreset: "social-video-signed" },
            imageFallback: { configured: true, signed: true, cloudName: "klip-backup", uploadPreset: "klip-images-signed" },
          },
        },
      });
    }

    if (url.origin === origin && url.pathname === "/api/cloudinary-signature") {
      const body = request.postDataJSON();
      const provider = body.provider || "image";
      signatureProviders.push(provider);
      const fallback = provider === "image-fallback";
      return route.fulfill({
        json: {
          signature: fallback ? "fallback-signature" : "primary-signature",
          timestamp: body.timestamp,
          folder: body.folder,
          backup: "true",
          format: "webp",
          transformation: "c_limit,w_1920,h_1920,q_auto:good,f_auto",
          apiKey: fallback ? "fallback-key" : "primary-key",
          cloudName: fallback ? "klip-backup" : "social-images",
          uploadPreset: fallback ? "klip-images-signed" : "social-images-signed",
          provider,
        },
      });
    }

    if (url.hostname === "api.cloudinary.com") {
      const cloudName = url.pathname.split("/")[2];
      uploadClouds.push(cloudName);
      if (cloudName === "social-images") {
        return route.fulfill({ status: 403, json: { error: { message: "Storage quota exceeded: account disabled" } } });
      }
      if (cloudName === "klip-backup") {
        return route.fulfill({
          json: {
            secure_url: "https://res.cloudinary.com/klip-backup/image/upload/immigre-social/fallback.webp",
            resource_type: "image",
            public_id: "immigre-social/fallback",
            bytes: 42,
          },
        });
      }
      return route.abort();
    }

    if (url.origin === origin) return route.continue();
    return route.abort();
  });

  try {
    await page.goto(`${origin}/social-app/`, { waitUntil: "domcontentloaded" });
    await page.locator("#hubV2Dashboard").waitFor({ state: "visible" });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("immigre:navigate", { detail: { destination: "social" } })));
    await page.locator("#appComposeButton").waitFor({ state: "visible" });
    await page.locator("#appComposeButton").click();
    await page.locator("#appComposeSheet").waitFor({ state: "visible" });
    await page.locator("#appMediaInput").setInputFiles({ name: "fallback.png", mimeType: "image/png", buffer: tinyPng });
    await page.locator("#appUploadPreview .app-upload-preview-item").waitFor({ state: "visible" });

    assert.deepEqual(signatureProviders, ["image", "image-fallback"]);
    assert.deepEqual(uploadClouds, ["social-images", "klip-backup"]);
    assert.equal(await page.locator("#appUploadPreview .app-upload-preview-item").count(), 1);
    assert.equal(await page.locator("#appMediaButtonLabel").textContent(), "＋ Médias (1/4)");
    assert.deepEqual(pageErrors, []);
    console.log("Cloudinary social image failover verified: primary quota rejection -> Klip upload.");
  } finally {
    await context.close();
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
