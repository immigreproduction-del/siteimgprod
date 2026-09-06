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
