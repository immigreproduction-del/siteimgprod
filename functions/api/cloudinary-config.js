import { authenticatedCommunityUser, rateLimit } from "./_security.js";
import { cloudinaryProviders, publicCloudinaryProvider, selectCloudinaryProvider } from "./_cloudinary.js";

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
  const providers = cloudinaryProviders(env);
  const primary = selectCloudinaryProvider(env, "image");
  const richMedia = selectCloudinaryProvider(env, "rich-media");
  const imageFallback = selectCloudinaryProvider(env, "image-fallback");
  return json({
    ...publicCloudinaryProvider(primary),
    providers: {
      image: publicCloudinaryProvider(primary),
      richMedia: publicCloudinaryProvider(richMedia),
      imageFallback: publicCloudinaryProvider(imageFallback),
    },
    social2Configured: providers.richMedia.configured,
    imageFallbackConfigured: providers.imageFallback.configured,
  });
}
