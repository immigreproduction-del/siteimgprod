import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import sharp from "sharp";

const webRoot = fileURLToPath(new URL("../../public/", import.meta.url));
const fallbackAvatarPath = fileURLToPath(new URL("../../public/assets/logos/immigre-production-logo.png", import.meta.url));
const catalogPath = fileURLToPath(new URL("../../public/assets/passport/passport-series.json", import.meta.url));
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const defaultCalibrationUrl = process.env.PASSPORT_CALIBRATION_URL || "https://immigreprod.pages.dev/api/passport-calibration";
let calibrationRequest = null;
let calibrationRequestedAt = 0;

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  }[character]));
}

function resolveSeries(seriesId) {
  return catalog.series.find(({ id }) => id === seriesId)
    || catalog.series.find(({ id }) => id === catalog.defaultSeries)
    || catalog.series[0];
}

function mergeCalibration(series, calibration) {
  if (!calibration) return series;
  const next = {
    ...series,
    avatar: { ...series.avatar, ...calibration.avatar },
    qr: { ...series.qr, ...calibration.qr },
    signatureImage: { ...series.signatureImage, ...calibration.signatureImage },
    fields: { ...series.fields },
  };
  Object.keys(series.fields || {}).forEach((key) => {
    next.fields[key] = { ...series.fields[key], ...calibration.fields?.[key] };
    if (next.fields[key].width && !calibration.fields?.[key]?.maxWidth) next.fields[key].maxWidth = next.fields[key].width;
  });
  return next;
}

async function remoteCalibrations(url = defaultCalibrationUrl) {
  if (!url || url === "off") return {};
  if (!calibrationRequest || Date.now() - calibrationRequestedAt > 60_000) {
    calibrationRequestedAt = Date.now();
    calibrationRequest = fetch(url, { cache: "no-store", signal: AbortSignal.timeout(2500) })
      .then((response) => response.ok ? response.json() : {})
      .then((data) => data.calibrations || {})
      .catch(() => ({}));
  }
  return calibrationRequest;
}

async function calibratedSeries(seriesId, calibration, calibrationUrl) {
  const series = resolveSeries(seriesId);
  if (calibration === false) return series;
  const calibrations = calibration && typeof calibration === "object"
    ? (calibration.calibrations || calibration)
    : await remoteCalibrations(calibrationUrl);
  return mergeCalibration(series, calibrations?.[series.id]);
}

function templatePath(series) {
  const relativePath = String(series.templateUrl || "").replace(/^[/\\]+/, "");
  return resolve(webRoot, relativePath);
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

function avatarMask(avatar) {
  const { width, height, shape, radius = 0 } = avatar;
  if (shape === "rectangle") {
    return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${height}" fill="#fff"/></svg>`);
  }
  if (shape === "circle") {
    return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 2}" fill="#fff"/></svg>`);
  }
  if (shape === "rounded") {
    return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="${width}" height="${height}" rx="${radius}" fill="#fff"/></svg>`);
  }
  return Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><ellipse cx="${width / 2}" cy="${height / 2}" rx="${width / 2}" ry="${height / 2}" fill="#fff"/></svg>`);
}

async function avatarLayer(source, series) {
  const { width, height } = series.avatar;
  let avatar;
  try { avatar = await imageBuffer(source); }
  catch { avatar = await readFile(fallbackAvatarPath); }
  return sharp(avatar)
    .rotate()
    .resize(width, height, { fit: "cover", position: "attention" })
    .composite([{ input: avatarMask(series.avatar), blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function signatureLayer(source, box) {
  const input = await imageBuffer(source);
  const resized = await sharp(input)
    .resize(box.width, box.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .png()
    .toBuffer();
  if (!box.color) return resized;
  return sharp({ create: { width: box.width, height: box.height, channels: 4, background: box.color } })
    .composite([{ input: resized, blend: "dest-in" }])
    .png()
    .toBuffer();
}

function textLayer({ username, createdAt, memberId, level }, series) {
  const values = {
    username: String(username || "Membre"),
    createdAt: formatRegistrationDate(createdAt),
    memberId: displayMemberId(memberId),
    level: displayLevel(level),
  };
  const fields = Object.entries(values).map(([key, value]) => {
    const field = series.fields[key];
    const size = approximateFontSize(value, field);
    return `<text x="${field.x}" y="${field.y}" fill="${series.textColor}" font-family="${escapeXml(series.fontFamily || "Georgia, Times New Roman, serif")}" font-size="${size}" font-weight="500" text-anchor="${field.align === "center" ? "middle" : "start"}" paint-order="stroke" stroke="${series.textStroke || "transparent"}" stroke-width="1.4">${escapeXml(value)}</text>`;
  }).join("");
  return Buffer.from(`<svg width="${catalog.width}" height="${catalog.height}" xmlns="http://www.w3.org/2000/svg">${fields}</svg>`);
}

export async function generatePassport({
  username,
  createdAt,
  memberId,
  level,
  avatarUrl,
  signatureDataUrl,
  series: seriesId = catalog.defaultSeries,
  profileBaseUrl = "https://immigreprod.pages.dev/social-app/",
  calibration,
  calibrationUrl = defaultCalibrationUrl,
} = {}) {
  if (!username || !memberId) throw new TypeError("username et memberId sont obligatoires.");
  if (!signatureDataUrl) throw new TypeError("signatureDataUrl est obligatoire.");

  const series = await calibratedSeries(seriesId, calibration, calibrationUrl);
  const qrUrl = new URL(profileBaseUrl);
  qrUrl.searchParams.set("view", "profile");
  qrUrl.searchParams.set("userId", String(memberId));
  const [avatar, qr, signature] = await Promise.all([
    avatarLayer(avatarUrl, series),
    QRCode.toBuffer(qrUrl.toString(), {
      type: "png",
      width: series.qr.size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: `${series.qr.dark}ff`, light: `${series.qr.light}ff` },
    }),
    signatureLayer(signatureDataUrl, series.signatureImage),
  ]);

  return sharp(templatePath(series))
    .resize(catalog.width, catalog.height, { fit: "fill" })
    .composite([
      { input: avatar, left: series.avatar.x, top: series.avatar.y },
      { input: qr, left: series.qr.x, top: series.qr.y },
      { input: signature, left: series.signatureImage.x, top: series.signatureImage.y },
      { input: textLayer({ username, createdAt, memberId, level }, series), left: 0, top: 0 },
    ])
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

export default generatePassport;
