import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { generatePassport } from "../lib/passport/generate-passport.mjs";

const output = resolve(process.argv[2] || ".tmp/passport-preview.png");
const series = process.argv[3] || "classic";
await mkdir(dirname(output), { recursive: true });
const signatureSvg = `<svg width="900" height="260" xmlns="http://www.w3.org/2000/svg"><path d="M110 170 C180 45 205 210 285 105 S390 215 460 100 S585 205 665 92 C720 45 748 142 808 96" fill="none" stroke="#d8b469" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const png = await generatePassport({
  username: "Louisdegigi",
  createdAt: "2025-01-15T12:00:00.000Z",
  memberId: "preview-luigi-001",
  level: { level: 7, name: "Kafexpert" },
  avatarUrl: resolve("public/assets/logos/immigre-production-logo.png"),
  signatureDataUrl: `data:image/svg+xml;base64,${Buffer.from(signatureSvg).toString("base64")}`,
  series,
});
await writeFile(output, png);
console.log(output);
