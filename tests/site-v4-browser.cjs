// Run against scripts/dev-server.mjs. No production API calls or credentials.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const origin = process.env.V2_TEST_ORIGIN || "http://127.0.0.1:5180";
const output = process.env.V4_SCREENSHOTS;

async function check(browser, width, member) {
  const page = await browser.newPage({
    viewport: { width, height: width < 700 ? 844 : 900 },
    serviceWorkers: "block",
    reducedMotion: width === 320 ? "reduce" : "no-preference",
  });
  const errors = [];
  const firstVisit = member && width === 900;
  const consentChanges = [];
  const liveQueue = [{id:"first",pseudo:"Studio",url:"https://soundcloud.com/preview/one"}];
  const user = member ? { id: "guest-demo", displayName: "Luigi", username: "luigi", activityConsent: firstVisit ? null : false } : null;
  const songs = ["Le prélude d'Elzen", "La commu de Kafka", "Son envie de rager", "Roulette All", "Ne me ban pas encore", "EPIC AEEM (2026 REMIX)"].map((title, index) => ({
    id: "preview-" + index, title, account: "Immigré Production", accountNumber: 2, activeUploadAccount: true,
    plays: 3251 - index * 149, tag: "Kronikes", date: "2026-03-14",
    srcUrl: "https://soundcloud.com/preview/track-" + index,
    artwork: ["/assets/logos/immigre-production-logo-384.webp", "/assets/kronikesanciennes/kronikes-3.png",
      "/assets/app-preview/home-night.webp", "/assets/app-preview/home-evening.webp", "/assets/kronikesanciennes/kronikes-1.png"][index],
    streamUrl: "/assets/games/kafmillion-media/question-1000-kp.mp3",
  }));
  const post = { id:"test-1", authorId:"demo", author:"studio", body:"Kronikes Anciennes", createdAt:new Date().toISOString(), comments:[] };
  const sound = { ...post, id:"song", body:"Vous écoutez quoi ce soir ?", sharedTrackId:songs[0].id, bookmarked:true };
  const photo = { ...post, id:"photo", body:"Dans les coulisses", mediaUrl:songs[3].artwork, mediaType:"image" };
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(9000);
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      if (route.request().resourceType() === "image") return route.fulfill({ path: path.resolve("public/assets/logos/immigre-production-logo-192.webp"), contentType: "image/webp" });
      return route.abort();
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (member && url.pathname === "/api/tracks") return route.fulfill({ json: { tracks:songs } });
    if (url.pathname === "/api/radio-queue") {
      if (route.request().method() === "POST") liveQueue.push({id:"second",...route.request().postDataJSON()});
      if (route.request().method() === "DELETE") liveQueue.shift();
      return route.fulfill({json:{queue:liveQueue}});
    }
    if (url.pathname === "/api/community") {
      const body = route.request().postDataJSON();
      if (body?.action === "set-activity-consent") {
        consentChanges.push(body.consent);
        user.activityConsent = body.consent;
      }
      return route.fulfill({ json: { user, playlists: [], posts: [sound, post, photo], counts: { keur: 3, ouin: 2 } } });
    }
    if (url.pathname === "/api/kafpoints") return route.fulfill({ status: member ? 200 : 401, json: { balance: 13540, lifetime: 19650, level: 4, username: "luigi" } });
    return route.fulfill({ json: {} });
  });
  async function capture(name) {
    await page.locator("html:not([data-turn])").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
    if (output) await page.screenshot({path: path.join(output, name + "-" + width + ".png")});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) console.error(await page.evaluate(() => [...document.querySelectorAll("main *")].filter(el => el.getBoundingClientRect().right > innerWidth + 2).slice(0,12).map(el => [el.id || el.className,el.offsetWidth])));
    assert.ok(overflow <= 1, name + ": overflow of " + overflow + " at " + width);
  }
  try {
    await page.goto(origin, {waitUntil:"domcontentloaded"});
    await page.locator("#pressingPlay:enabled").waitFor();
    await page.locator("#dailyVoteCardKeur").getByText("3 votes").waitFor();
    if (member) await page.locator("#webAppDashboard").waitFor();
    await capture("home");
    assert.ok(await page.locator("#labelReleases button").evaluateAll(buttons => buttons.length === 4 && buttons.every(b =>
      b.querySelector("span").getBoundingClientRect().top >= b.querySelector("img").getBoundingClientRect().bottom
    )), "Keep track titles below the cover art");
    assert.ok(await page.locator(".label-logo").isVisible(), "The label logo must remain visible");
    await page.waitForTimeout(2100); // Longer than all three former automatic prompts.
    assert.equal(await page.locator('[role="dialog"]:visible, #accountWelcomeModal:visible, #dailyVoteModal:visible').count(), 0);
    if (member) {
      if (firstVisit) {
        await page.locator("#activityConsentModal").waitFor();
        assert.deepEqual(consentChanges, []);
        assert.equal(await page.locator("#activityConsentModal").evaluate(node => getComputedStyle(node).position), "static");
        await page.locator("#activityConsentDecline").click();
        await page.locator("#activityConsentModal").waitFor({state:"hidden"});
        assert.deepEqual(consentChanges, [false]);
      }
      const mission = page.locator('[data-web-mission="daily-vote"]');
      await mission.scrollIntoViewIfNeeded();
      await mission.click();
      await page.locator("#dailyVoteCard [data-daily-vote-choice]:focus").waitFor();
      await page.locator("#dailyVoteCard").scrollIntoViewIfNeeded();
      await capture("vote");
    } else {
      await page.locator('#dailyVoteCard [data-daily-vote-choice="keur"]').click();
      await page.locator("#dailyVoteClose").click();
    }
    await page.locator("#pressingList").click();
    assert.equal(await page.locator("#pressingTracks button:visible").count(), 5);
    await page.locator("#pressingList").click();
    await page.locator("#pressingPlay").click();
    if (member) {
      await page.locator("#pressingPlay.is-playing").waitFor();
      await page.locator("#pressingPlay").click();
      await page.locator("#pressingPlay:not(.is-playing)").waitFor();
      await page.locator("#pressingPlay").click();
      await page.locator("#pressingPlay.is-playing").waitFor();
    }
    assert.match(await page.locator("#globalPlayerTitle").innerText(), /Elzen/i);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("immigre-playback-queue")).length), 4);
    await page.locator("#deckLaunch").click();
    await page.locator("#globalMusicPlayer.is-deck.is-vinyl").waitFor();
    if (member && width !== 320) {
      await page.locator("#deckWave").click();
      assert.ok(await page.locator(".deck-wave").isHidden());
      await page.locator("#deckWave").click();
      await page.locator(".deck-wave").waitFor();
    } else assert.ok(await page.locator("#deckWave").isHidden());
    await capture("deck");
    const disc = await page.locator(".global-player-disc").boundingBox();
    assert.ok(disc.width > 180 && disc.x >= 0);
    if (member) {
      await page.mouse.move(disc.x + disc.width * .8, disc.y + disc.height / 2);
      await page.mouse.down();
      await page.locator(".is-scratching").waitFor();
      await page.mouse.move(disc.x + disc.width / 2, disc.y + disc.height * .8, {steps: 10});
      await page.mouse.up();
      assert.equal(await page.locator(".is-scratching").count(),0);
      assert.ok(await page.locator("#globalPlayerAudio").evaluate(a => !a.muted && a.volume > 0));
    }
    if (width === 390) {
      await page.setViewportSize({width:740, height:360});
      await capture("landscape");
      await page.setViewportSize({width:390,height:844});
    }
    await page.locator("#globalPlayerQueueToggle").click();
    await page.locator("#globalPlayerQueue").waitFor();
    await page.keyboard.press("Escape");
    assert.ok(await page.locator("#globalPlayerQueue").isHidden());
    if (member) {
      await page.locator("#globalPlayerToggle").click();
      await page.locator("#globalMusicPlayer:not(.is-playing)").waitFor();
      await page.locator("#globalPlayerToggle").click();
      await page.locator("#globalMusicPlayer.is-playing").waitFor();
    }
    await page.keyboard.press("Escape");
    assert.ok(await page.locator("#deckLaunch:focus").isVisible());
    assert.equal(await page.locator("#globalMusicPlayer.is-vinyl").count(),0);
    await page.locator("#globalPlayerQueueToggle").click();
    await page.locator("#globalPlayerClose").click();
    await capture("mini");
    assert.ok(await page.locator("#globalPlayerQueue").isHidden());
    assert.ok(await page.locator("#globalPlayerReopen:focus").isVisible());
    assert.ok(await page.locator("#globalPlayerToggle").isVisible());
    const mini = await page.locator("#globalMusicPlayer").boundingBox();
    assert.ok(mini.width < 120 && mini.x + mini.width <= width && mini.y > 0);
    if (member) {
      await page.locator("#globalPlayerToggle").click();
      await page.locator("#globalMusicPlayer.is-collapsed:not(.is-playing)").waitFor();
      await page.locator("#globalPlayerToggle").click();
      await page.locator("#globalMusicPlayer.is-collapsed.is-playing").waitFor();
    }
    await page.locator("#globalPlayerReopen").click();
    assert.ok(await page.locator("#globalPlayerClose:focus").isVisible());
    for (const section of ["music", "social", "game", "store", "account", "home"]) {
      if (section === "account") await page.locator("#accountNavButton").click();
      else await page.locator('.main-nav [data-page="' + section + '"]').click();
      await page.locator('body[data-page="' + section + '"]').waitFor();
      if (section === "social") await page.locator('[data-social-post="test-1"]').waitFor();
      await capture(section + "-player");
      if (section === "music") {
        await page.locator("#rackNext").click();
        assert.equal(await page.locator("#rackRank").innerText(), "N° 02");
        await page.keyboard.press("ArrowLeft");
        assert.equal(await page.locator("#rackRank").innerText(), "N° 01");
        const box = await page.locator("#rackSleeves").boundingBox();
        await page.mouse.move(box.x + box.width/2, box.y + box.height/2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width/2 - 60,box.y + box.height/2,{steps:5});
        await page.mouse.up();
        assert.equal(await page.locator("#rackRank").innerText(),"N° 02");
        await page.locator("#rackPrev").click();
      }
      if (section === "game") {
        const choices = page.locator(".arcade-choice");
        assert.equal(await choices.count(), 5);
        await choices.nth(1).click();
        assert.match(await page.locator("#arcadeStart").getAttribute("href"), /game=blindtest/);
        await choices.nth(1).press("ArrowDown");
        assert.match(await page.locator("#arcadeStart").getAttribute("href"), /game=daily-kafmusic/);
        for (let i = 0; i < 5; i++) {
          await choices.nth(i).click();
          const screen = page.locator("#arcadeStage img:visible");
          await screen.evaluate(img => img.decode());
          assert.equal(await choices.nth(i).getAttribute("aria-pressed"), "true");
          assert.equal(await page.locator("#arcadeStart").evaluate(link => link.href),
            await page.locator(".arcade-row > a").nth(i).evaluate(link => link.href));
        }
      }
      if (section === "account" && member) {
        await page.locator('[data-member-jump="memberSettings"]').click();
        await page.locator("#memberSettings[open]").waitFor();
        if (firstVisit) {
          const options = page.locator("#communityActivityToggle");
          await options.locator('[data-presence="private"][aria-pressed="true"]').waitFor();
          await options.locator('[data-presence="public"]').click();
          await options.locator('[data-presence="public"][aria-pressed="true"]').waitFor();
          assert.deepEqual(consentChanges, [false, true]);
        }
      }
      if (section === "home") {
        await page.locator('[data-side="b"]').click();
        await page.locator(".pressing.summer img:visible").evaluate(img => img.decode());
        await capture("summer");
        assert.match(await page.locator("#homeHeroTitle").textContent(), /Summer/);
        assert.match(await page.locator("#globalPlayerTitle").innerText(), /Elzen/i);
        await page.locator('[data-side="a"]').click();
        assert.match(await page.locator("#homeHeroTitle").textContent(), /Kronikes/);
      }
      if (section === "store") {
        await page.locator('[data-look="0"]').click();
        await page.keyboard.press("ArrowRight");
        await capture("shop");
        assert.match(await page.locator("#shopTitle").innerText(),/t-shirt/i);
        await page.locator("#shopOrder").click();
        assert.equal(await page.locator("#shopViewer").isVisible(),false);
        assert.match(await page.locator("#cartCount").textContent(),/1 article/);
        await page.locator("#shopFilters button").filter({hasText:"Kronikes"}).click();
        assert.equal(await page.locator("#productGrid .product-card:visible").count(), 5);
        await page.locator(".cart-header-button").click();
        await page.locator("#cartPage.active").waitFor();
        await capture("cart");
        await page.locator("[data-remove-item]").click();
        assert.match(await page.locator("#cartTotal").textContent(), /^0[,.]00/);
      }
      if (section === "social") {
        assert.ok(await page.locator("#socialFavoritesToggle").evaluate(button => button.scrollWidth <= button.clientWidth + 2));
        if (width < 1100) await page.locator("#socialSidebarCompose").waitFor({state:"hidden"});
        await page.locator('[data-kind="visual"]').click();
        assert.equal(await page.locator("#socialFeed [data-social-post]").count(), 1);
        await page.locator('[data-kind="poll"]').click();
        await page.locator("[data-feed-reset]").click();
        assert.equal(await page.locator("#socialFeed [data-social-post]").count(),3);
        if (member) {
          await page.locator('[data-kind="audio"]').click();
          assert.match(await page.locator("#feedRadio strong").textContent(), /Elzen/i);
          await page.locator("#socialSearchInput").fill("elzen");
          await page.locator("#socialFavoritesToggle").click();
          assert.equal(await page.locator("#socialFeed [data-social-post]").count(),1);
          await page.locator("#socialSearchInput").fill("");
          await page.locator("#socialFavoritesToggle").click();
          await page.locator('[data-kind="all"]').click();
          await page.locator("#socialPostBody").fill("Mon brouillon");
          await page.locator("#composeFold").click();
          await page.locator("#deckLaunch").click();
          await page.locator("#deckShare").click();
          await page.locator("#composeSong").waitFor();
          await capture("share");
          assert.ok(await page.evaluate(() => document.getElementById("socialPostSubmit").getBoundingClientRect().bottom
            <= document.getElementById("globalMusicPlayer").getBoundingClientRect().top), "Share button is clear of the player");
          assert.equal(await page.locator("#socialPostBody").inputValue(), "Mon brouillon");
          await page.locator("#composeSong").click();
          assert.ok(await page.locator("#composeSong").isHidden());
          await page.locator("#attachMusic").click();
          await page.locator("#findSong").fill("rouLette");
          await page.locator("#findSong").press("Enter");
          await page.locator("#composeSong strong").filter({hasText:"Roulette All"}).waitFor();
          assert.equal(await page.locator("#socialPostBody").inputValue(), "Mon brouillon");
          assert.match(await page.locator("#globalPlayerTitle").innerText(), /Elzen/i);
          assert.equal(await page.locator("#socialPostBody").evaluate(input => input === document.activeElement), true);
          await page.locator("#composeSong").click();
          await page.locator("#composeFold").click();
        }
      }
      if (member) assert.equal(await page.locator("#globalPlayerAudio").evaluate(a => a.paused), false);
      assert.match(await page.locator("#globalPlayerTitle").innerText(), /Elzen/i);
    }
    await page.locator("#themeToggle").click();
    await capture("light");
    await page.keyboard.press("/");
    await page.locator("#findSong:focus").waitFor();
    await page.locator("#findSong").fill("prelude ELZEN");
    await capture("finder");
    assert.equal(await page.locator("#finderResults [data-find-play]").count(), 1);
    await page.locator("#findSong").press("Escape");
    assert.ok(await page.locator("#musicFinder").isHidden());
    if (member) {
      await page.locator("#globalPlayerNext").click();
      await page.getByText("La commu de Kafka", {exact:true}).and(page.locator("#globalPlayerTitle")).waitFor();
      await page.locator("#globalMusicPlayer.is-playing").waitFor();
      await page.locator('.main-nav [data-page="music"]').click();
      await page.locator("#musicPage [data-track-search]").click();
      await page.locator("#findSong").fill("elzen");
      await page.locator("#findSong").press("Shift+Enter");
      await page.locator("#findSong").press("Escape");
      const queueBeforeRadio = await page.evaluate(() => localStorage.getItem("immigre-playback-queue"));
      assert.equal(JSON.parse(queueBeforeRadio).length, 4);
      await page.locator('#musicPage [data-page="radio"]').click();
      await page.locator('button[data-tape="kronikes-anciennes"]').click();
      await page.locator("#radioRandomPlay").click();
      await page.locator("#station.running #windTape").waitFor();
      await page.locator("#radioRandomPlay").click();
      await page.locator("#station:not(.running)").waitFor();
      await page.locator("#windTape").press("ArrowRight");
      await page.waitForFunction(() => document.getElementById("globalPlayerAudio").currentTime >= 5);
      await page.locator("#globalPlayerToggle").click();
      await page.locator("#station.running").waitFor();
      await capture("station");
      const first = await page.locator("#globalPlayerTitle").textContent();
      const next = await page.locator("#radioNextTrack strong").textContent();
      assert.notEqual(first,next);
      await page.locator('.main-nav [data-page="social"]').click();
      await page.locator("#socialPage.active").waitFor();
      assert.equal(await page.locator("#globalPlayerAudio").evaluate(node => node.paused), false);
      if (width === 900) {
        await page.locator("#globalPlayerAudio").evaluate(audio => { audio.currentTime = audio.duration - .25; });
        await page.waitForFunction(title => document.getElementById("globalPlayerTitle").textContent === title, next);
      } else await page.locator("#globalPlayerNext").click();
      await page.locator("#globalMusicPlayer.is-playing").waitFor();
      assert.equal(await page.locator("#globalPlayerTitle").textContent(),next);
      await page.locator("#globalPlayerPrevious").click();
      assert.equal(await page.locator("#globalPlayerTitle").textContent(),first);
      await page.locator("#globalPlayerQueueToggle").click();
      await page.locator("#stationLeave").click();
      await page.locator("#globalPlayerQueueClear").click();
      await page.locator("#restoreQueue button").click();
      assert.equal(await page.evaluate(() => localStorage.getItem("immigre-playback-queue")),queueBeforeRadio);
      if (width === 900) {
        await page.locator("#globalPlayerQueueToggle").click();
        await page.locator('.main-nav [data-page="music"]').click();
        await page.locator('#musicPage [data-page="radio"]').click();
        await page.locator("#radioQueue li").first().waitFor();
        await page.locator("#radioQueueActivate").click();
        const iframe = await page.locator("#radioQueueSoundCloudPlayer").elementHandle();
        assert.ok(await page.locator("#globalMusicPlayer").isHidden());
        await page.locator("#radioPseudo").fill("Demo");
        await page.locator("#radioUrl").fill("https://soundcloud.com/preview/two");
        await page.locator("#radioRequestForm button").click();
        await page.locator("#radioQueue li").nth(1).waitFor();
        assert.ok(await iframe.evaluate(node => node.isConnected), "Adding to Twitch should not interrupt the current title");
        await page.locator("#radioQueueNext").click();
        await page.locator('#radioQueueSoundCloudPlayer[src*="two"]').waitFor({state:"attached"});
        await page.locator("#radioRandomPlay").click();
        await page.locator("#station.running").waitFor();
        assert.equal(await page.locator("#radioQueueSoundCloudPlayer").count(),0);
      }
    }
    assert.deepEqual(errors, []);
    console.log("Site V4 passed", width, member ? "member" : "guest");
  } catch (error) {
    console.error(width, errors, error.message.slice(0,600));
    if (output) await page.screenshot({ path: path.join(output, "error-" + width + ".png") });
    process.exitCode = 1;
  } finally { await page.close(); }
}

async function checkPersonal(browser, width) {
  const page = await browser.newPage({ viewport:{width,height:844},serviceWorkers:"block",
    reducedMotion:width < 400 ? "reduce" : "no-preference" });
  page.setDefaultTimeout(7500);
  const errors = [], changes = [];
  page.on("pageerror", e => errors.push(e.message));
  const images = ["night","evening","afternoon"];
  const songs = ["Le prélude d'Elzen","La commu de Kafka","Roulette All","Studio","Face B","Solo","Matin"].map((title,i) => ({
    id:"studio-"+i, title, srcUrl:"https://soundcloud.com/preview/studio-"+i,
    artwork:"/assets/app-preview/home-"+images[i%3]+".webp", account:"Studio",
    streamUrl:"/assets/games/kafmillion-media/question-1000-kp.mp3"
  }));
  let user = {id:"member-v4",username:"camille",displayName:"Camille",activityConsent:false};
  const profile = {...user,bannerUrl:songs[1].artwork,profileTrackId:songs[1].id};
  const post = {id:"demo",authorId:"studio",author:"Studio",body:"Notre sélection",createdAt:new Date().toISOString(),
    sharedTrackId:songs[0].id,comments:[]};
  await page.route("**/*",route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/tracks") return route.fulfill({ json:{tracks:songs} });
    if (url.pathname !== "/api/community") return route.fulfill({json:{}});
    const body = route.request().postDataJSON();
    if (body?.action === "toggle-post-reaction") post.reaction = body.reaction === post.reaction ? "" : body.reaction;
    if (body?.action === "update-profile") {
      changes.push(body);
      Object.assign(profile,body);
    }
    return route.fulfill({json:{user, profile, posts:[post], playlists:[]}});
  });
  const click = selector => page.locator(selector).click();
  async function capture(name) {
    await page.waitForTimeout(400);
    if (output) await page.screenshot({path:path.join(output,name+"-"+width+".png")});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), name + " overflow");
  }
  const key = "immigre-v4-listening:member-v4";
  try {
    await page.goto(origin,{waitUntil:"domcontentloaded"});
    await page.locator("#accountNavButton.is-authenticated").waitFor();
    assert.ok(await page.locator("#homeListening").isHidden());
    await click("#pressingPlay:enabled");
    await page.locator("#globalMusicPlayer.is-playing").waitFor();
    await page.waitForFunction(()=>document.getElementById("globalPlayerAudio").duration > 100);
    await page.locator("#globalPlayerAudio").evaluate(audio=>audio.currentTime = 72);
    await page.locator("[data-resume]").waitFor();
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.mark?.seconds >= 72,key);
    assert.equal(await page.locator("[data-suggestion]").count(),4);
    // Both ends of the same recording and a second account on the same device.
    await page.locator("#globalPlayerAudio").evaluate(audio=>audio.currentTime = audio.duration - 8);
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.mark === null,key);
    await page.locator("#globalPlayerAudio").evaluate(audio=>audio.currentTime = 72);
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.mark?.seconds >= 72,key);
    const firstUser = user;
    user = {id:"other",username:"autre",displayName:"Autre",activityConsent:false};
    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#accountNavButton.is-authenticated").waitFor();
    assert.ok(await page.locator("#homeListening").isHidden());
    user = firstUser;
    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("[data-resume]").waitFor();
    assert.ok(await page.locator("#globalMusicPlayer").isHidden(),"no autoplay on reload");
    assert.match(await page.locator("[data-resume] small").textContent(),/Reprendre à 1:1/);
    const picks = () => page.locator("[data-suggestion]:not([data-resume])").evaluateAll(nodes=>nodes.map(n=>n.dataset.suggestion));
    const initial = await picks();
    await click("#moreSuggestions");
    assert.notDeepEqual(await picks(),initial);
    await page.locator("#homeListening").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    await capture("shelf");
    await click("[data-resume]");
    await page.waitForFunction(()=>document.getElementById("globalPlayerAudio").currentTime >= 72);
    await page.waitForFunction(()=>document.getElementById("globalMusicPlayer").style.getPropertyValue("--cover-hue") !== "39");
    await click("#deckLaunch");
    await capture("palette");
    await click("#deckBack");
    await click('.main-nav [data-page="social"]');
    await page.locator(".social-shared-track.now-playing").waitFor();
    const like = '[data-social-reaction="demo"][data-social-reaction-type="keur"]';
    await click(like);
    await page.locator(like+'[aria-pressed="true"]').waitFor();
    if (width > 400) await page.locator(".reaction-burst").waitFor({state:"attached"});
    else assert.equal(await page.locator(".reaction-burst").count(),0);
    await page.locator(".reaction-burst").waitFor({state:"detached"});
    await click(like);
    await page.locator(like+'[aria-pressed="false"]').waitFor();
    await click("#globalPlayerClose");
    await click("#accountNavButton");
    await click("[data-community-edit-profile]");
    await page.locator("#bannerPreview").waitFor();
    assert.equal(await page.locator("#featuredSong").inputValue(),songs[1].id);
    const save = '#communityProfileForm [type="submit"]';
    await click(save);
    await page.locator("#communityProfileForm").waitFor({state:"hidden"});
    assert.ok(changes.length && !("bannerUrl" in changes[0]) && !("profileTrackId" in changes[0]));
    await click("[data-community-edit-profile]");
    await page.locator("#bannerPreview").waitFor();
    const upload = () => page.locator("#bannerFile").setInputFiles(path.resolve("public/assets/app-preview/home-night.webp"));
    await upload();
    await page.locator("[data-crop-confirm]").waitFor();
    await capture("crop");
    await page.keyboard.press("Escape");
    await page.locator("[data-crop-confirm]").waitFor({state:"hidden"});
    await upload();
    await page.locator(".image-cropper-frame").press("ArrowDown");
    await click("[data-crop-confirm]");
    await page.locator("#featuredSong").selectOption(songs[0].id);
    await page.locator("#featuredSong").scrollIntoViewIfNeeded();
    await capture("edit");
    assert.ok(await page.locator("#communityProfileForm").evaluate(form => {
      const {left,right} = form.getBoundingClientRect();
      return [...form.querySelectorAll("input,textarea,select,button")].filter(el=>el.offsetWidth).every(el=>{
        const box = el.getBoundingClientRect();
        return box.left >= left && box.right <= right + 1;
      });
    }),"All editor controls must fit inside the profile panel");
    await click(save);
    await page.locator("#communityProfileForm").waitFor({state:"hidden"});
    assert.equal(changes[1].profileTrackId, songs[0].id);
    assert.ok(changes[1].bannerUrl.startsWith("data:image/jpeg;base64,") && changes[1].bannerUrl.length < 450000);
    await click("#accountPage [data-community-view-own-profile]");
    const feature = page.locator(".profile-featured .social-shared-track.now-playing");
    await feature.waitFor();
    assert.deepEqual(await page.locator(".profile-strip").evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[1200,400]);
    await capture("featured");
    await feature.click();
    await page.locator("#globalMusicPlayer:not(.is-playing)").waitFor();
    await click("#accountNavButton");
    await click("[data-community-edit-profile]");
    await page.locator("#bannerPreview").waitFor();
    await click("#removeBanner");
    await page.locator("#featuredSong").selectOption("");
    await click(save);
    await page.locator("#communityProfileForm").waitFor({state:"hidden"});
    assert.equal(changes[2].profileTrackId,"");
    assert.equal(changes[2].bannerUrl,"");
    await click('.main-nav [data-page="home"]');
    await click("#listeningSettings");
    await page.locator("#personalControls").waitFor();
    await capture("preferences");
    await click("#forgetPosition");
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).mark,key),null);
    await click("#enableListening");
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).disabled,key),true);
    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#accountNavButton.is-authenticated").waitFor();
    assert.equal(await page.locator("#enableListening").getAttribute("aria-pressed"),"false");
    assert.ok(await page.locator("#homeListening").isHidden());
    user = {id:"another-v4",username:"autre",displayName:"Autre",activityConsent:false};
    await page.goto(origin,{waitUntil:"domcontentloaded"});
    await page.locator("#accountNavButton.is-authenticated").waitFor();
    assert.equal(await page.locator("#enableListening").getAttribute("aria-pressed"),"true");
    assert.ok(await page.locator("#homeListening").isHidden());
    assert.deepEqual(errors,[]);
    console.log("Site V4 passed local listening, deck, profile & Social",width);
  } catch(error) {
    console.error(width,errors);
    if (output) await page.screenshot({path:path.join(output,"studio-failure-"+width+".png")});
    throw error;
  } finally { await page.close(); }
}

// Force the profile and both albums to arrive before the full track list.
async function checkArrivalOrder(browser) {
  const page = await browser.newPage({serviceWorkers:"block"});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const song = id => ({id, title:id, srcUrl:"https://soundcloud.com/preview/" + id,
    artwork:"/assets/logos/immigre-production-logo-192.webp",
    streamUrl:"/assets/games/kafmillion-media/question-1000-kp.mp3"});
  let unlockTracks, unlockProfile;
  const waitForTracks = new Promise(resolve => { unlockTracks = resolve; });
  const waitForProfile = new Promise(resolve => { unlockProfile = resolve; });
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (url.pathname === "/api/albums") return route.fulfill({ json:{albums:[
      {id:"kronikes-anciennes", tracks:[song("album-only"), song("also-public")]},
      {id:"summer-mix-2026", tracks:[song("side-b")]},
    ]}});
    if (url.pathname === "/api/tracks") {
      await waitForTracks;
      return route.fulfill({json:{tracks:[song("profile-only"), song("also-public")]}});
    }
    if (url.searchParams.get("view") === "profile") {
      const id = url.searchParams.get("userId");
      if (id === "slow") {
        await waitForProfile;
        return route.fulfill({status:404, json:{error:"Ancien profil"}});
      }
      return route.fulfill({json:{profile:{id,username:id,displayName:id},
        playlists:[{id:"p", name:"Mes titres",ownerId:id,owner:id,trackIds:["profile-only"]}]}});
    }
    return route.fulfill({json:{}});
  });
  try {
    await page.addInitScript(() => localStorage.setItem("immigre-playback-queue", JSON.stringify(["profile-only"])));
    await page.goto(origin + "/profile/slow", {waitUntil:"domcontentloaded"});
    await page.locator('#pressingTracks [data-play-track="album-only"]').waitFor({state:"attached"});
    await page.evaluate(() => navigateToCommunityProfile("actuel"));
    await page.locator("#profileDetail h1").filter({hasText:"actuel"}).waitFor();
    assert.ok(await page.locator("#profileRadio").isHidden());
    const stale = page.waitForResponse(response => response.url().includes("userId=slow"));
    unlockProfile();
    await (await stale).finished();
    unlockTracks();
    await page.locator("#profileRadio").waitFor();
    assert.equal(await page.locator("#profileRadio strong").textContent(),"profile-only");
    assert.equal(await page.locator("#globalPlayerQueueList button strong").textContent(), "profile-only");
    assert.equal(await page.locator("#profileDetail h1").textContent(),"actuel");
    await page.locator('.main-nav [data-page="home"]').click();
    await page.locator("#pressingPlay").click();
    await page.locator("#globalMusicPlayer.is-playing").waitFor();
    assert.match(await page.locator("#globalPlayerTitle").textContent(), /album-only/);
    await page.locator('[data-side="b"]').click();
    await page.locator("#pressingPlay").click();
    assert.match(await page.locator("#globalPlayerTitle").textContent(), /side-b/);
    assert.deepEqual(errors, []);
    console.log("Site V4 passed reordered responses, profile switching and album exclusives");
  } finally {
    unlockProfile();
    unlockTracks();
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel: "chrome", headless:true});
  try {
    await checkArrivalOrder(browser);
    for (const width of [320,390,1280]) await checkPersonal(browser,width);
    const cases = [[320,true],[390,false],[680,false],[900,true],[1100,true],[1280,false]];
    for (let i=0; i<cases.length; i+=3) {
      await Promise.all(cases.slice(i,i+3).map(([width, member]) => check(browser,width,member)));
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
