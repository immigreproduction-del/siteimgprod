const SOCIAL2_DEFAULT_CLOUD_NAME = "x19ynm6a";
const SOCIAL2_DEFAULT_UPLOAD_PRESET = "immigre_social2";

function clean(value) {
  return String(value || "").trim();
}

function buildProvider({ cloudName, apiKey, apiSecret, uploadPreset, id, fallback = false }) {
  const provider = {
    id,
    cloudName: clean(cloudName),
    apiKey: clean(apiKey),
    apiSecret: clean(apiSecret),
    uploadPreset: clean(uploadPreset),
    fallback,
  };
  provider.configured = Boolean(provider.cloudName && provider.apiKey && provider.apiSecret && provider.uploadPreset);
  return provider;
}

export function cloudinaryProviders(env) {
  const image = buildProvider({
    id: "image",
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
    uploadPreset: env.CLOUDINARY_UPLOAD_PRESET,
  });
  const richMedia = buildProvider({
    id: "rich-media",
    cloudName: env.CLOUDINARY_SOCIAL2_CLOUD_NAME || SOCIAL2_DEFAULT_CLOUD_NAME,
    apiKey: env.CLOUDINARY_SOCIAL2_API_KEY,
    apiSecret: env.CLOUDINARY_SOCIAL2_API_SECRET,
    uploadPreset: env.CLOUDINARY_SOCIAL2_UPLOAD_PRESET || SOCIAL2_DEFAULT_UPLOAD_PRESET,
  });
  const imageFallback = buildProvider({
    id: "image-fallback",
    cloudName: env.CLOUDINARY_KLIP_CLOUD_NAME,
    apiKey: env.CLOUDINARY_KLIP_API_KEY,
    apiSecret: env.CLOUDINARY_KLIP_API_SECRET,
    uploadPreset: env.CLOUDINARY_KLIP_IMAGE_UPLOAD_PRESET,
  });
  return { image, richMedia, imageFallback };
}

export function selectCloudinaryProvider(env, requestedProvider = "image") {
  const providers = cloudinaryProviders(env);
  if (requestedProvider === "image-fallback") return providers.imageFallback;
  if (requestedProvider === "rich-media" && providers.richMedia.configured) return providers.richMedia;
  if (requestedProvider === "rich-media") return { ...providers.image, id: "image", fallback: true };
  return providers.image;
}

export function publicCloudinaryProvider(provider) {
  return {
    id: provider.id,
    configured: provider.configured,
    signed: Boolean(provider.configured),
    cloudName: provider.cloudName,
    apiKey: provider.apiKey,
    uploadPreset: provider.uploadPreset,
    fallback: provider.fallback,
  };
}

// Parses https://res.cloudinary.com/<cloud>/<image|video|raw>/upload/[transformations/][v123/]<public_id>.<ext>
export function cloudinaryAssetFromUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { return null; }
  if (url.hostname !== "res.cloudinary.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const [cloudName, resourceType, deliveryType, ...rest] = parts;
  if (!cloudName || !["image", "video", "raw"].includes(resourceType) || deliveryType !== "upload" || !rest.length) return null;
  const versionIndex = rest.findIndex((part) => /^v\d+$/.test(part));
  const transformation = /^[a-z]{1,3}_[^,]+(,[a-z]{1,3}_[^,]+)*$/;
  let idParts = versionIndex >= 0 ? rest.slice(versionIndex + 1) : [...rest];
  if (versionIndex < 0) while (idParts.length > 1 && transformation.test(idParts[0])) idParts.shift();
  const last = idParts.pop() || "";
  const publicId = decodeURIComponent([...idParts, resourceType === "raw" ? last : last.replace(/\.[^.]+$/, "")].join("/"));
  return publicId ? { cloudName, resourceType, publicId } : null;
}

async function sha1Hex(text) {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Deletes one uploaded asset with the signed Admin API of the account that hosts it.
// Returns "deleted", "missing" (already gone), "unconfigured" (no key for that account) or "failed".
export async function destroyCloudinaryAsset(env, mediaUrl, storedPublicId = "") {
  const asset = cloudinaryAssetFromUrl(mediaUrl);
  if (!asset) return "unconfigured";
  const provider = Object.values(cloudinaryProviders(env)).find((item) => item.cloudName === asset.cloudName && item.apiKey && item.apiSecret);
  if (!provider) return "unconfigured";
  const publicId = String(storedPublicId || "").trim() || asset.publicId;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = await sha1Hex(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${provider.apiSecret}`);
  const form = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), invalidate: "true", api_key: provider.apiKey, signature });
  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(provider.cloudName)}/${asset.resourceType}/destroy`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => ({}));
    if (data.result === "ok") return "deleted";
    if (data.result === "not found") return "missing";
    return "failed";
  } catch {
    return "failed";
  }
}
