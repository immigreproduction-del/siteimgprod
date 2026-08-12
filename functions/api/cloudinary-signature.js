import { authenticatedCommunityUser, rateLimit, readLimitedJson, sameOriginError } from "./_security.js";
import { selectCloudinaryProvider } from "./_cloudinary.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function sha1Hex(value) {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  const originError = sameOriginError(request);
  if (originError) return originError;
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);
  const limited = await rateLimit(request, env, { scope: "cloudinary-sign", limit: 8, windowSeconds: 600, subject: user.id });
  if (limited) return limited;
  const dailyLimited = await rateLimit(request, env, { scope: "cloudinary-sign-daily", limit: 40, windowSeconds: 86400, subject: user.id });
  if (dailyLimited) return dailyLimited;

  const body = await readLimitedJson(request, 4096);
  const requestedProvider = body.provider === "rich-media" ? "rich-media" : "image";
  const provider = selectCloudinaryProvider(env, requestedProvider);
  const { apiSecret: secret, apiKey, uploadPreset, cloudName } = provider;
  if (!secret || !apiKey || !uploadPreset || !cloudName) {
    return json({ error: "La signature Cloudinary n'est pas configurée." }, 503);
  }

  const timestamp = Number(body.timestamp || Math.floor(Date.now() / 1000));
  if (!Number.isInteger(timestamp) || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
    return json({ error: "Timestamp Cloudinary invalide." }, 400);
  }
  if (body.folder && body.folder !== "immigre-social") return json({ error: "Dossier Cloudinary invalide." }, 400);
  if (body.upload_preset && body.upload_preset !== uploadPreset) return json({ error: "Preset Cloudinary invalide." }, 400);

  const params = Object.entries({ folder: "immigre-social", timestamp, upload_preset: uploadPreset })
    .map(([key, value]) => [key, String(value)])
    .sort(([left], [right]) => left.localeCompare(right));
  const serialized = params.map(([key, value]) => `${key}=${value}`).join("&");
  const signature = await sha1Hex(`${serialized}${secret}`);
  return json({
    signature,
    timestamp,
    apiKey,
    cloudName,
    folder: "immigre-social",
    uploadPreset,
    provider: provider.id,
    fallback: provider.fallback,
  });
}
