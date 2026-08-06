function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestGet({ env }) {
  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  const uploadPreset = String(env.CLOUDINARY_UPLOAD_PRESET || "").trim();
  return json({
    configured: Boolean(cloudName && uploadPreset),
    signed: Boolean(cloudName && apiKey && env.CLOUDINARY_API_SECRET),
    cloudName,
    apiKey,
    uploadPreset,
  });
}
