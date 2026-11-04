import { mkdir, copyFile } from "node:fs/promises";

await mkdir("android-shell/assets/logos", { recursive: true });
await copyFile("public/assets/logos/immigre-production-logo.png", "android-shell/assets/logos/immigre-production-logo.png");

console.log("Android shell prepared.");
