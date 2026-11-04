import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const icon = "public/assets/app-icons/social-512.png";
const iconTarget = "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png";
const splashFolder = "ios/App/App/Assets.xcassets/Splash.imageset";
const splashNames = ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"];

await mkdir("ios/App/App/Assets.xcassets/AppIcon.appiconset", { recursive: true });
await mkdir(splashFolder, { recursive: true });
await sharp(icon).resize(1024, 1024, { kernel: "lanczos3" }).png().toFile(iconTarget);

const artwork = await sharp(icon).resize(700, 700, { kernel: "lanczos3" }).png().toBuffer();
const splash = await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: "#101114" },
}).composite([{ input: artwork, left: 1016, top: 1016 }]).png().toBuffer();
for (const filename of splashNames) {
  await sharp(splash).toFile(`${splashFolder}/${filename}`);
}

console.log("iOS icon and splash prepared from the Immigré App artwork.");
