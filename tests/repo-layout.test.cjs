const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Cloudflare Pages publishes public/ and nothing else: a file's URL is its path inside it.
const root = path.resolve(__dirname, "..");
const web = path.join(root, "public");

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});

// Web files added at the repo root would silently stop being served.
const strayAtRoot = fs.readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(js|mjs|css|html|webmanifest|sql)$/.test(entry.name))
  .map((entry) => entry.name);
assert.deepEqual(strayAtRoot, [], "Site files belong in public/, SQL in db/");
for (const name of ["_headers", "_redirects", "_routes.json"]) {
  assert.ok(fs.existsSync(path.join(web, name)), `${name} must sit in public/ or Cloudflare ignores it`);
  assert.ok(!fs.existsSync(path.join(root, name)), `${name} must not be at the repo root`);
}

// Anything in public/ can be read by anyone, so private material must never land there.
const privateFile = /\.(sql|md|mjs|env|jks|keystore)$|(^|[\\/])package(-lock)?\.json$/;
const leaked = walk(web).map((file) => path.relative(web, file)).filter((file) => privateFile.test(file));
assert.deepEqual(leaked, [], "These files would be public: move them out of public/");
for (const name of ["functions", "tests", "scripts", "db", "docs", "android", "ios", "twitch-bot"]) {
  assert.ok(!fs.existsSync(path.join(web, name)), `${name}/ must not be published`);
}

// The pages and the offline shell must point at files that really exist in public/.
const missing = (urls, label) => {
  const absent = urls
    .map((url) => url.split(/[?#]/)[0])
    .filter((url) => path.extname(url) && !fs.existsSync(path.join(web, url)));
  assert.deepEqual([...new Set(absent)], [], `${label} references files missing from public/`);
};
for (const page of ["index.html", "social-app/index.html", "monde/index.html", "kafgames-web/index.html", "kafpoints-web/index.html"]) {
  const html = fs.readFileSync(path.join(web, page), "utf8");
  const urls = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((match) => match[1])
    .filter((url) => !/^(?:[a-z]+:|\/\/|#|\$\{)/i.test(url))
    .map((url) => (url.startsWith("/") ? url : `/${path.posix.join(path.posix.dirname(page), url)}`));
  missing(urls, page);
}
for (const worker of ["site-sw.js", "social-app-sw.js"]) {
  const source = fs.readFileSync(path.join(web, worker), "utf8");
  const shell = source.slice(0, source.indexOf("];"));
  missing([...shell.matchAll(/"(\/[^"]*)"/g)].map((match) => match[1]), worker);
}

console.log("Repo layout: public/ holds the site and nothing private.");
