import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import sharp from "sharp";

const templatePath = fileURLToPath(new URL("../../assets/passport/member-passport-template.png", import.meta.url));
const fallbackAvatarPath = fileURLToPath(new URL("../../assets/logos/immigre-production-logo.png", import.meta.url));
const layoutPath = fileURLToPath(new URL("../../assets/passport/passport-layout.json", import.meta.url));
const layout = JSON.parse(await readFile(layoutPath, "utf8"));

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  }[character]));
}

function formatRegistrationDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric" }).format(date);
}

function displayMemberId(value) {
  const normalized = String(value || "000000").replace(/[^a-z0-9]/gi, "").toUpperCase();
  return `IM-${(normalized + "00000000").slice(0, 8)}`;
}

function displayLevel(value) {
  if (value && typeof value === "object") {
    const number = Number(value.level || 1);
    return `Niveau ${number}${value.name ? ` - ${value.name}` : ""}`;
  }
  const text = String(value || "1").trim();
  return /^niveau\b/i.test(text) ? text : `Niveau ${text}`;
}

function approximateFontSize(text, field) {
  const preferred = Number(field.fontSize || 36);
  const minimum = Number(field.minFontSize || 22);
  const estimatedWidth = Math.max(1, [...String(text)].length) * preferred * 0.58;
  return Math.max(minimum, Math.min(preferred, Math.floor(preferred * Number(field.maxWidth) / estimatedWidth)));
}

async function imageBuffer(source, fallback = fallbackAvatarPath) {
  if (Buffer.isBuffer(source) || source instanceof Uint8Array) return Buffer.from(source);
  const value = String(source || "").trim();
  if (!value) return readFile(fallback);
  if (/^data:image\//i.test(value)) return Buffer.from(value.slice(value.indexOf(",") + 1), "base64");
  if (/^https?:\/\//i.test(value)) {
    const response = await fetch(value, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Avatar indisponible (${response.status}).`);
    return Buffer.from(await response.arrayBuffer());
  }
  return readFile(value);
}

async function avatarLayer(source) {
  const { width, height } = layout.avatar;
  const mask = Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><ellipse cx="${width / 2}" cy="${height / 2}" rx="${width / 2}" ry="${height / 2}" fill="#fff"/></svg>`);
  let avatar;
  try {
    avatar = await imageBuffer(source);
  } catch {
    avatar = await readFile(fallbackAvatarPath);
  }
  return sharp(avatar)
    .rotate()
    .resize(width, height, { fit: "cover", position: "attention" })
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

function textLayer({ username, createdAt, memberId, level }) {
  const values = {
    username: String(username || "Membre"),
    createdAt: formatRegistrationDate(createdAt),
    memberId: displayMemberId(memberId),
    level: displayLevel(level),
  };
  const fields = Object.entries(values).map(([key, value]) => {
    const field = layout.fields[key];
    const size = approximateFontSize(value, field);
    return `<text x="${field.x}" y="${field.y}" fill="${layout.gold}" font-family="Georgia, Times New Roman, serif" font-size="${size}" font-weight="500" text-anchor="${field.align === "center" ? "middle" : "start"}" paint-order="stroke" stroke="#0b0b0b" stroke-width="1.4">${escapeXml(value)}</text>`;
  }).join("");
  return Buffer.from(`<svg width="${layout.width}" height="${layout.height}" xmlns="http://www.w3.org/2000/svg">${fields}</svg>`);
}

export async function generatePassport({
  username,
  createdAt,
  memberId,
  level,
  avatarUrl,
  signatureDataUrl,
  profileBaseUrl = "https://immigreprod.pages.dev/social-app/",
} = {}) {
  if (!username || !memberId) throw new TypeError("username et memberId sont obligatoires.");
  if (!signatureDataUrl) throw new TypeError("signatureDataUrl est obligatoire.");

  const qrUrl = new URL(profileBaseUrl);
  qrUrl.searchParams.set("view", "profile");
  qrUrl.searchParams.set("userId", String(memberId));
  const [avatar, qr, signature] = await Promise.all([
    avatarLayer(avatarUrl),
    QRCode.toBuffer(qrUrl.toString(), {
      type: "png",
      width: layout.qr.size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: `${layout.ink}ff`, light: `${layout.gold}ff` },
    }),
    imageBuffer(signatureDataUrl).then((input) => sharp(input).resize(layout.signatureImage.width, layout.signatureImage.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()),
  ]);

  return sharp(templatePath)
    .resize(layout.width, layout.height, { fit: "fill" })
    .composite([
      { input: avatar, left: layout.avatar.x, top: layout.avatar.y },
      { input: qr, left: layout.qr.x, top: layout.qr.y },
      { input: signature, left: layout.signatureImage.x, top: layout.signatureImage.y },
      { input: textLayer({ username, createdAt, memberId, level }), left: 0, top: 0 },
    ])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

export default generatePassport;
