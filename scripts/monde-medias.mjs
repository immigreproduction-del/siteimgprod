import fs from "node:fs";
const root = new URL("../public/", import.meta.url);
const html = fs.readFileSync(new URL("monde/index.html", root), "utf8");
const urls = new Set();
const FILE = /["'`]((?:\/(?:assets|monde)\/|\$\{[A-Za-z_$][\w$]*\})[^"'`\s]*?\.(?:webp|png|jpe?g|mp3|m4a|ogg|webm|mp4)(?:\?v=\d+)?)["'`]/g;
const DIR = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*["'`](\/(?:assets|monde)\/[^"'`$]*\/)["'`]/g;
for (const [, file] of html.matchAll(/<script src="\/(monde\/[^"?]+\.js)/g)) {
  const script = fs.readFileSync(new URL(file, root), "utf8");
  const dirs = new Map([...script.matchAll(DIR)].map(([, name, dir]) => [name, dir]));
  for (const [, raw] of script.matchAll(FILE)) {
    const url = raw.replace(/^\$\{([\w$]+)\}/, (token, key) => dirs.get(key) || token);
    if (/^\/(monde|assets)\//.test(url) && !url.includes("${") && fs.existsSync(new URL(url.slice(1), root))) urls.add(url);
  }
}
const dest = new URL("monde/medias.json", root);
const content = JSON.stringify([...urls].sort(), null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (fs.readFileSync(dest, "utf8").replaceAll("\r\n", "\n") !== content) throw Error("Exécuter node scripts/monde-medias.mjs");
} else fs.writeFileSync(dest, content);
console.log(urls.size, "médias du Kafmonde");
