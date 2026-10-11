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

function incomingOptimization(mediaKind) {
  if (mediaKind === "voice") return { format: "mp3", transformation: "du_30,af_44100,br_96k" };
  if (mediaKind === "gif") return { format: "gif", transformation: "c_limit,h_960,w_960,q_auto" };
  if (mediaKind === "audio") {
    return {
      format: "mp3",
      transformation: "af_44100,br_192k",
    };
  }
  if (mediaKind === "video") {
    return {
      format: "mp4",
      // Keep the transformation to portable Cloudinary flags. The old
      // audio_(value_160k) expression is rejected by the upload API.
      transformation: "c_limit,h_1280,w_1280,vc_h264:main,ac_aac,af_44100,q_auto",
    };
  }
  return {
    format: "jpg",
    transformation: "c_limit,h_2048,w_2048,q_auto:good",
  };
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
  const requestedProvider = ["rich-media", "image-fallback"].includes(body.provider) ? body.provider : "image";
  const defaultMediaKind = requestedProvider === "rich-media" ? "video" : "image";
  const mediaKind = ["image", "gif", "video", "audio", "voice"].includes(body.media_kind) ? body.media_kind : defaultMediaKind;
  if ((requestedProvider !== "rich-media") !== (["image", "gif"].includes(mediaKind))) {
    return json({ error: "Type de média Cloudinary invalide." }, 400);
  }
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
  // Le preset reste résolu côté serveur pour valider la configuration, mais
  // n'est pas envoyé avec cet upload signé : tout paramètre d'upload transmis
  // à Cloudinary doit aussi appartenir à la chaîne canonique de signature.

  const optimization = incomingOptimization(mediaKind);
  const uploadParams = {
    backup: "false",
    folder: "immigre-social",
    format: optimization.format,
    timestamp,
    transformation: optimization.transformation,
  };
  const params = Object.entries(uploadParams)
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
    mediaKind,
    backup: uploadParams.backup,
    format: uploadParams.format,
    transformation: uploadParams.transformation,
  });
}
