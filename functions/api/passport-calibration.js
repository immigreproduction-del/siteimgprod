import { adminRequestIdentity, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";

const CALIBRATION_KEY = "passport-calibrations-v1";
const REFERENCE_WIDTH = 1920;
const REFERENCE_HEIGHT = 1080;
const SNAP = 2;
const FIELD_KEYS = ["username", "createdAt", "memberId", "level"];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function store(env) {
  return env.PASSPORTS_KV || env.PRODUCTS_KV || null;
}

function number(value, fallback, minimum, maximum, snap = false) {
  const parsed = Number(value);
  const safe = Number.isFinite(parsed) ? parsed : fallback;
  const rounded = snap ? Math.round(safe / SNAP) * SNAP : Math.round(safe);
  return Math.min(maximum, Math.max(minimum, rounded));
}

function cleanBox(value, { minimumWidth = 5, minimumHeight = 5 } = {}) {
  const x = number(value?.x, 0, 0, REFERENCE_WIDTH - minimumWidth, true);
  const y = number(value?.y, 0, 0, REFERENCE_HEIGHT - minimumHeight, true);
  const width = number(value?.width, minimumWidth, minimumWidth, REFERENCE_WIDTH - x, true);
  const height = number(value?.height, minimumHeight, minimumHeight, REFERENCE_HEIGHT - y, true);
  return { x, y, width, height };
}

function cleanAvatar(value) {
  const box = cleanBox(value, { minimumWidth: 40, minimumHeight: 40 });
  const shape = ["rectangle", "rounded", "circle"].includes(value?.shape) ? value.shape : "circle";
  const radius = shape === "rounded" ? number(value?.radius, 30, 0, Math.floor(Math.min(box.width, box.height) / 2), true) : 0;
  return { ...box, shape, radius };
}

function cleanQr(value) {
  const zone = cleanBox({
    x: value?.x,
    y: value?.y,
    width: value?.width ?? value?.size,
    height: value?.height ?? value?.size,
  }, { minimumWidth: 60, minimumHeight: 60 });
  const size = Math.min(zone.width, zone.height);
  const x = number(zone.x + (zone.width - size) / 2, zone.x, 0, REFERENCE_WIDTH - size, true);
  const y = number(zone.y + (zone.height - size) / 2, zone.y, 0, REFERENCE_HEIGHT - size, true);
  return { x, y, size };
}

function cleanField(value) {
  const fontSize = number(value?.fontSize, 32, 10, 180);
  const x = number(value?.x, 0, 0, REFERENCE_WIDTH - 20, true);
  const y = number(value?.y, fontSize, fontSize, REFERENCE_HEIGHT, true);
  const maxWidth = number(value?.maxWidth ?? value?.width, 300, 20, REFERENCE_WIDTH - x, true);
  const height = number(value?.height, Math.ceil(fontSize * 1.3), 10, REFERENCE_HEIGHT, true);
  const minFontSize = number(value?.minFontSize, Math.min(20, fontSize), 8, fontSize);
  return { x, y, maxWidth, width: maxWidth, height, fontSize, minFontSize };
}

function cleanCalibration(value) {
  const fields = {};
  FIELD_KEYS.forEach((key) => { fields[key] = cleanField(value?.fields?.[key]); });
  return {
    avatar: cleanAvatar(value?.avatar),
    qr: cleanQr(value?.qr),
    signatureImage: cleanBox(value?.signatureImage, { minimumWidth: 60, minimumHeight: 30 }),
    fields,
  };
}

function cleanSeriesId(value) {
  const id = String(value || "").trim().toLowerCase();
  return /^[a-z0-9-]{2,64}$/.test(id) ? id : "";
}

async function readCalibrations(kv) {
  const value = await kv.get(CALIBRATION_KEY, "json");
  return value && typeof value === "object" && value.series && typeof value.series === "object"
    ? value
    : { version: 1, width: REFERENCE_WIDTH, height: REFERENCE_HEIGHT, series: {} };
}

export async function onRequestGet({ env }) {
  const kv = store(env);
  if (!kv) return json({ configured: false, width: REFERENCE_WIDTH, height: REFERENCE_HEIGHT, calibrations: {} });
  const saved = await readCalibrations(kv);
  return json({ configured: true, width: REFERENCE_WIDTH, height: REFERENCE_HEIGHT, calibrations: saved.series || {} });
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  const limited = await rateLimit(request, env, { scope: "passport-calibration-admin", limit: 40, windowSeconds: 900 });
  if (limited) return limited;
  const body = await readLimitedJson(request, 64000);
  if (!(await adminRequestIdentity(request, env, body.username, body.password))) return json({ error: "Unauthorized" }, 401);

  const kv = store(env);
  if (!kv) return json({ error: "KV binding missing" }, 500);
  const seriesId = cleanSeriesId(body.seriesId);
  if (!seriesId) return json({ error: "Invalid series" }, 400);

  const saved = await readCalibrations(kv);
  if (body.action === "reset") {
    delete saved.series[seriesId];
  } else {
    saved.series[seriesId] = cleanCalibration(body.calibration);
  }
  saved.version = 1;
  saved.width = REFERENCE_WIDTH;
  saved.height = REFERENCE_HEIGHT;
  await kv.put(CALIBRATION_KEY, JSON.stringify(saved));

  return json({
    ok: true,
    seriesId,
    calibration: saved.series[seriesId] || null,
    calibrations: saved.series,
  });
}
