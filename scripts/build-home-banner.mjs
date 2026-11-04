import { resolve } from "node:path";
import sharp from "sharp";

const source = resolve(process.argv[2] || "");
const desktopOutput = resolve("public/assets/app-preview/immigre-app-banner.webp");
const mobileOutput = resolve("public/assets/app-preview/immigre-app-banner-mobile.webp");

if (!process.argv[2]) throw new TypeError("Indique le chemin de la bannière source.");

await sharp(source)
  .resize(1920, 640, { fit: "fill" })
  .webp({ quality: 90, effort: 5 })
  .toFile(desktopOutput);

const mobileBackground = Buffer.from(`
  <svg width="1080" height="900" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="base" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#020b22"/>
        <stop offset="0.52" stop-color="#061746"/>
        <stop offset="1" stop-color="#091d59"/>
      </linearGradient>
      <radialGradient id="cyan" cx="88%" cy="50%" r="48%">
        <stop offset="0" stop-color="#0dbfe8" stop-opacity="0.2"/>
        <stop offset="1" stop-color="#0dbfe8" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="violet" cx="42%" cy="82%" r="58%">
        <stop offset="0" stop-color="#8729df" stop-opacity="0.2"/>
        <stop offset="1" stop-color="#8729df" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1080" height="900" fill="url(#base)"/>
    <rect width="1080" height="900" fill="url(#cyan)"/>
    <rect width="1080" height="900" fill="url(#violet)"/>
  </svg>
`);

async function featheredCrop(extract, resize, feather) {
  const layer = await sharp(source).extract(extract).resize(resize).png().toBuffer();
  const mask = Buffer.from(`
    <svg width="${resize.width}" height="${resize.height}" xmlns="http://www.w3.org/2000/svg">
      <defs><filter id="soft"><feGaussianBlur stdDeviation="${feather}"/></filter></defs>
      <rect x="${feather}" y="${feather}" width="${resize.width - feather * 2}" height="${resize.height - feather * 2}" rx="${feather}" fill="white" filter="url(#soft)"/>
    </svg>
  `);
  return sharp(layer).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

const [wave, logo] = await Promise.all([
  featheredCrop({ left: 0, top: 190, width: 1280, height: 534 }, { width: 980, height: 409, fit: "fill" }, 28),
  featheredCrop({ left: 1220, top: 180, width: 952, height: 410 }, { width: 640, height: 276, fit: "fill" }, 25),
]);

await sharp(mobileBackground)
  .composite([
    { input: wave, left: -20, top: 400 },
    { input: logo, left: 420, top: 128 },
  ])
  .webp({ quality: 90, effort: 5 })
  .toFile(mobileOutput);

console.log(desktopOutput);
console.log(mobileOutput);
