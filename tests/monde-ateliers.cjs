// Electron local, avec les réponses du service et deux autres joueurs simulés.
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const os = require("node:os");

const publicDir = path.resolve(__dirname, "../public");
const output = fs.mkdtempSync(path.join(os.tmpdir(), "kaf-ateliers-"));
app.setPath("userData", path.join(output, "profile"));
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("force-device-scale-factor", "1");
app.on("window-all-closed", () => {});

function fixture() {
  const date = new Date();
  localStorage.setItem("monde-tuto-v1", "1");
  localStorage.setItem("monde-help-seen", "1");
  localStorage.setItem("kafmonde-noel-bienvenue", (date.getFullYear() - (date.getMonth() === 0 ? 1 : 0)) + "-2");
  if (!localStorage.getItem("monde-sac-explo")) localStorage.setItem("monde-sac-explo", '{"pomme":2,"eau-s":1}');
  window.kafmondeApp = { frameless: false };
  window.atelierSent = [];
  window.addEventListener("error", event => console.error(event.error?.stack || event.message));
  window.ImmigreOnline = {
    open(_, callbacks) {
      const receive = (message) => callbacks.onMessage(message);
      window.atelierReceive = receive;
      const timer = setTimeout(() => {
        callbacks.onStatus("online");
        receive({
          t: "welcome", me: { id: "explo", name: "Exploratrice", xp: 236 }, news: [],
          now: Date.now(), friends: ["zoe", "marcel"],
          asks: [{ id: "lise", name: "Lise" }],
          people: [{ id: "zoe", name: "Zoé", look: { p: 2, c: 4 }, s: { x: 520, y: 545, d: 1, vx: 0, vy: 0, k: 0 } }],
          history: [{ id: "zoe", name: "Zoé", text: "Rendez-vous au Studio !", at: Date.now() }],
        });
        receive({
          t: "friends", asks: [{ id: "lise", name: "Lise" }],
          friends: [{ id: "zoe", name: "Zoé", map: "kafville" }, { id: "marcel", name: "Marcel", map: "", seen: Date.now() - 3_600_000 }],
        });
      }, 50);
      return { send(message) { window.atelierSent.push(message); return true; }, close() { clearTimeout(timer); }, online: true };
    },
  };
}

const ranking = {
  top: [
    { id: "zoe", name: "Zoé", rank: 1, xp: 640 },
    { id: "lise", name: "Lise", rank: 1, xp: 640, avatar: "/monde/appli-icone.png" },
    { id: "explo", name: "Exploratrice", rank: 3, xp: 236 },
    { id: "marcel", name: "Marcel", rank: 4, xp: 70 },
  ],
  me: { rank: 3, xp: 236 }, you: "explo", players: 4,
};
const missions = {
  day: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date()),
  reward: 20, bonus: 45, bonusDone: false,
  missions: [
    { id: "visit", tier: 1, kind: "maps", label: "Deux lieux", hint: "Change de décor.", goal: 2 },
    { id: "drink", tier: 2, kind: "buy", label: "Un verre", hint: "Sers-toi au bar.", goal: 1, done: true, server: true },
    { id: "steps", tier: 3, kind: "walk", label: "Une promenade", hint: "Garde le rythme.", goal: 800 },
  ],
};
const mime = { ".js": "application/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".ttf": "font/ttf", ".mp3": "audio/mpeg", ".ogg": "audio/ogg" };
const server = http.createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/online-client.js") {
    response.setHeader("Content-Type", "application/javascript; charset=utf-8");
    response.end(`(${fixture.toString()})()`);
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    const data = ({
      "/api/monde": url.searchParams.has("vue") ? ranking : { xp: 236, balance: 1824, today: 24 },
      "/api/monde-missions": missions,
      "/api/tracks": [],
    })[url.pathname] || { live: false };
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify(data));
    return;
  }
  const filename = path.resolve(publicDir, "." + decodeURIComponent(url.pathname) + (url.pathname.endsWith("/") ? "index.html" : ""));
  if (!filename.startsWith(publicDir + path.sep) || !fs.statSync(filename, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404);
    response.end();
    return;
  }
  response.setHeader("Content-Type", mime[path.extname(filename)] || "application/octet-stream");
  fs.createReadStream(filename).on("error", () => response.destroy()).pipe(response);
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
app.whenReady().then(() => server.listen(0, "127.0.0.1", async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  const win = new BrowserWindow({ width: 1280, height: 720, useContentSize: true, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  const page = win.webContents;
  const run = (code) => page.executeJavaScript(code).catch(error => { throw new Error(code, { cause: error }); });
  const click = (selector) => run(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const check = async (label, expression) => {
    for (let attempt = 0; attempt < 36; attempt += 1) {
      const value = await run(`Boolean(${expression})`);
      if (value) return;
      await wait(60);
    }
    assert.fail(label);
  };
  const capture = async (name) => {
    if (!process.env.KAF_ATELIERS_SHOTS) return;
    await wait(300);
    const shot = await page.capturePage();
    assert.equal(shot.isEmpty(), false);
    fs.writeFileSync(path.join(output, name + ".png"), shot.toPNG());
  };
  const boot = async (season) => {
    await win.loadURL(base + "monde/?appli&carte=kafville&fete=" + season + "&heure=20");
    await check("Démarrage du client et montage des ateliers", 'document.querySelector("#mondeStatus").hidden && !document.querySelector("#mondeLoading") && document.querySelector("#at-vitrine-tab")');
  };
  page.session.webRequest.onBeforeRequest((request, reply) => reply({ cancel: !request.url.startsWith(base) && !/^(data:|blob:)/.test(request.url) }));
  const errors = [];
  page.on("console-message", (details) => {
    if (details.level === "error" && !details.message.startsWith("Failed to load resource")) errors.push([details.message, details.sourceId, details.lineNumber]);
  });
  const runDuel = (game) => run(`atelierReceive({ t: "duel", d: { id: "local-challenge", a: "zoe", an: "Zoé", b: "explo", bn: "Exploratrice", g: "${game}", st: "ask" } })`);
  try {
    await boot("normal");
    await click("#mondeBagOpen");
    assert.equal(await run('WorldInventory.count("pomme")'), 2);
    await check("Ancien sac réparti par usage", '/Pomme/i.test(document.querySelector("#mondeBagList").textContent) && /Eau/i.test(document.querySelector("#atBagDrinks").textContent)');
    await capture("classique-sac");
    await run('WorldNeeds.state.food = 40');
    await click("#mondeBagList button");
    assert.equal(await run('WorldInventory.count("pomme")'), 1);
    assert.equal(await run('document.querySelector("#mondeBag").hidden'), true);

    await click("#mondeFriendsOpen");
    await check("Présences, demandes et portrait réel", 'document.querySelector("[data-group=online] canvas") && /Lise/.test(document.querySelector("[data-group=incoming]").textContent)');
    await capture("classique-repertoire");
    await run('const search = document.querySelector(".at-friend-tools input"); search.value = "zoe"; search.dispatchEvent(new Event("input"));');
    await check("Recherche insensible aux accents", '!document.querySelector("[data-group=online]").hidden && document.querySelector("[data-group=offline]").hidden');
    await click("#mondeFriendsClose");

    await click("#mondeMissionsOpen");
    await check("Récompenses et progression du service", 'document.querySelector(".monde-missions-sum").textContent.includes("20 KP") && document.querySelector("[role=progressbar][aria-valuenow=\\"1\\"]") && document.querySelector(".monde-mission[data-done=true]")');
    await capture("classique-missions");
    await click("#mondeMe");
    await check("Podium avec silhouettes et ex æquo dans le classement", 'document.querySelectorAll("#atPodium canvas").length === 2 && document.querySelector("#mondeRankList").textContent.includes("Lise") && document.querySelector(".at-id-name").textContent === "Exploratrice"');
    await capture("classique-podium");

    await click("#mondeSoundOpen");
    await run('const first = document.querySelector("#at-tab-audio"); first.focus(); first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));');
    await check("Navigation au clavier dans la console", 'document.activeElement.id === "at-tab-display" && !document.querySelector("#at-console-display").hidden && document.querySelector("#at-console-audio").hidden');
    await click("#at-tab-audio");
    await capture("classique-console");
    await click("#mondeSoundOpen");
    await click(".app-sons-open");
    await click(".at-board-config");
    await run('const palette = document.querySelector("#at-board-ah select"); palette.value = "mint"; palette.dispatchEvent(new Event("change")); WorldSound.sample = () => { window.atelierSamples = (window.atelierSamples || 0) + 1; }; void 0;');
    await click("#at-board-ah button");
    assert.equal(await run('WorldBoard.charges()'), 5);
    assert.equal(await run('atelierSent.filter(message => message.t === "snd").length'), 0);
    await click('[data-sound="ah"]');
    assert.equal(await run('WorldBoard.charges()'), 4);
    assert.equal(await run('atelierSent.filter(message => message.t === "snd").at(-1).s'), 0);
    assert.equal(await run('window.atelierSamples'), 2);
    await capture("classique-soundboard");
    await click(".app-sons-open");

    await click("#mondeLookOpen");
    await click("#at-vitrine-tab");
    const previousLook = await run('WorldLook.get()');
    await click('.at-wardrobe-shelf[data-kind="hats"] button:not([disabled]):not([hidden])');
    assert.deepEqual(await run('WorldLook.get()'), previousLook);
    await check("Article dans la cabine et aperçu privé", 'document.querySelector(".at-wardrobe-shelf button[aria-pressed=true]") && !document.querySelector("#at-vitrine").hidden');
    await capture("classique-vitrine");
    await click("#kmWear");
    assert.notEqual(await run('WorldLook.get().h'), previousLook.h);

    await runDuel("morpion");
    await check("Carte de défi entrante", 'document.querySelector("#mondeDuel").dataset.game === "morpion" && !document.querySelector("#mondeDuel").hidden');
    await run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));');
    await check("Échap replie le défi sans réponse réseau", 'document.querySelector("#mondeDuel").dataset.folded === "true" && !atelierSent.some(message => message.t === "duel")');
    await click(".at-duel-toggle");
    await capture("classique-defi");
    await run('document.querySelector(".monde-duel-actions .monde-primary").click()');
    assert.equal(await run('atelierSent.find(message => message.t === "duel").a'), "yes");
    await click("#mondeLogOpen");
    await check("Fenêtre de discussion autonome et fil existant", '!document.querySelector("#kafEchanges.at-chat-window").hidden && document.querySelector(".echanges-resultats").textContent.includes("Rendez-vous au Studio")');
    await capture("classique-tchat");
    await click(".echanges-close");

    win.setContentSize(560, 420);
    await boot("noel");
    await check("Variante Noël et pads restaurés après rechargement", 'document.documentElement.dataset.season === "noel" && document.querySelector("[data-sound=ah]").dataset.hue === "mint"');
    await click("#mondeBagOpen");
    await check("Sac accessible dans la petite fenêtre", 'document.querySelector("#mondeBag").getBoundingClientRect().right <= innerWidth && document.querySelector("#mondeBag").getBoundingClientRect().bottom <= innerHeight && document.querySelector("#mondeBag").scrollWidth <= document.querySelector("#mondeBag").clientWidth');
    await capture("noel-petite-fenetre-sac");
    await click("#mondeLookOpen");
    await click("#at-vitrine-tab");
    await check("Articles d’hiver dans la même vitrine", '!document.querySelector("[data-kind=winter-hats]").hidden');
    await capture("noel-petite-fenetre-vitrine");
    assert.deepEqual(errors, []);
    console.log("Sac, amis, missions, podium, console, pads, essayage, duel et tchat vérifiés, y compris à Noël en 560 × 420.");
    if (process.env.KAF_ATELIERS_SHOTS) console.log(output);
  } catch (error) {
    console.error(error, errors);
    process.exitCode = 1;
  } finally {
    win.destroy();
    server.close();
    app.exit(process.exitCode || 0);
  }
}));
