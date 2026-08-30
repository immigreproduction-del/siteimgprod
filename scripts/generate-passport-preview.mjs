import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { generatePassport } from "../lib/passport/generate-passport.mjs";

const output = resolve(process.argv[2] || ".tmp/passport-preview.png");
await mkdir(dirname(output), { recursive: true });
const png = await generatePassport({
  username: "Louisdegigi",
  createdAt: "2025-01-15T12:00:00.000Z",
  memberId: "preview-luigi-001",
  level: { level: 7, name: "Kafexpert" },
  avatarUrl: resolve("assets/logos/immigre-production-logo.png"),
});
await writeFile(output, png);
console.log(output);
