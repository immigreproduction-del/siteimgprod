import { authenticatedCommunityUser, rateLimit } from "./_security.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestGet({ request, env }) {
  const user = await authenticatedCommunityUser(request, env);
  if (!user) return json({ error: "Authentication required" }, 401);
  const limited = await rateLimit(request, env, { scope: "cloudinary-config", limit: 30, windowSeconds: 60, subject: user.id });
  if (limited) return limited;
  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  const uploadPreset = String(env.CLOUDINARY_UPLOAD_PRESET || "").trim();
  return json({
    configured: Boolean(cloudName && apiKey && env.CLOUDINARY_API_SECRET && uploadPreset),
    signed: Boolean(cloudName && apiKey && env.CLOUDINARY_API_SECRET),
    cloudName,
    apiKey,
    uploadPreset,
  });
}
