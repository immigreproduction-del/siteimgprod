// Site public V4 : scène d'accueil, couleur vivante, et aucune annonce imposée à l'arrivée.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const read = (file) => readFileSync(join(__dirname, "../public", file), "utf8");
const html = read("index.html");
const site = read("script.js");
const v4 = read("site-v4.js");
const worker = read("site-sw.js");

// Chargement : la feuille V4 en dernier, le script après script.js (il lit window.ImmigreSite).
const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((match) => match[1]);
assert.match(sheets.at(-1), /^site-v4\.css/);
assert.ok(html.indexOf('src="script.js?v=') < html.indexOf('src="site-v4.js?v='));
for (const file of ["/site-v4.css", "/site-v4.js"]) assert.ok(worker.includes(`"${file}"`), `${file} manque au cache hors ligne`);

// Chaque identifiant visé par la V4 existe une seule fois dans la page.
const ids = new Set([...v4.matchAll(/\$\("#([\w-]+)"\)/g)].map((match) => match[1]));
assert.ok(ids.size >= 10);
for (const id of ids) assert.equal(html.split(`id="${id}"`).length - 1, 1, `#${id}`);

// Le pont expose tout ce que la V4 appelle.
const bridge = site.slice(site.indexOf("window.ImmigreSite = {"), site.indexOf("\n};", site.indexOf("window.ImmigreSite = {")));
for (const [, name] of v4.matchAll(/\bsite\.(\w+)\(/g)) assert.match(bridge, new RegExp(`\\b${name}:`), name);
for (const [, name] of v4.matchAll(/addEventListener\("(immigre:[\w-]+)"/g)) assert.ok(site.includes(`notifySite("${name}")`), name);

// Plus aucune fenêtre d'annonce ouverte toute seule devant un visiteur.
for (const gone of ["maybeOpenAccountWelcome", "maybeOpenSocialAppAnnouncement", "showKafpointsBetaAnnouncement"]) assert.ok(!site.includes(gone), gone);

// Accueil allégé : une scène et trois panneaux. Classement, vote et missions vivent dans leur page.
const page = (id) => { const start = html.indexOf(`id="${id}"`); return html.slice(start, html.lastIndexOf("<section", html.indexOf('class="page-view', start))); };
assert.equal(page("homePage").match(/<section /g).length, 5);
assert.ok(page("musicPage").includes('id="homeTopList"'));
assert.ok(page("gamePage").includes('id="dailyVoteCard"'));
assert.ok(page("accountPage").includes('id="webAppDashboard"'));

// Animations : le réglage du système par défaut, et un bouton pour décider autrement.
assert.ok(html.split("data-motion-toggle").length - 1 >= 2);
assert.match(v4, /choice \? choice === "off" : reducedMotion\.matches/);
// Un pseudo-élément dans :is() est invalide et annule la règle sans prévenir.
assert.doesNotMatch(read("site-v4.css").replace(/\/\*[\s\S]*?\*\//g, ""), /:is\([^)]*::/);

console.log("site-v4 : ok");
