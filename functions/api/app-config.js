import { secureApiResponse } from "./_security.js";
import { activeAdminOperations } from "./_admin-control.js";

function enabled(value, fallback = true) {
  if (value === undefined || value === null || value === "") return fallback;
  return !["0", "false", "off", "disabled"].includes(String(value).toLowerCase());
}

function publicDestination(value) {
  const raw = String(value || "/social-app/").trim().slice(0, 300);
  return /^\/(?!\/)[^\s]*$/.test(raw) ? raw : "/social-app/";
}

function publicImage(value) {
  const raw = String(value || "").trim().slice(0, 500);
  if (!raw || /^\/(?!\/)[^\s]*$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com" ? url.href : "";
  } catch {
    return "";
  }
}

export async function onRequestGet(context) {
  const env = context.env || {};
  const operations = env.IMMIGRE_DB ? await activeAdminOperations(env.IMMIGRE_DB).catch(() => []) : [];
  const announcements = operations.flatMap((operation) => {
    const configured = operation.type === "announcement" ? operation.config : operation.config?.announcement;
    if (!configured?.message) return [];
    return [{
      id: operation.id,
      version: String(operation.updatedAt || operation.startsAt || "1"),
      title: String(configured.title || operation.title || "Immigré App").slice(0, 80),
      message: String(configured.message || "").slice(0, 360),
      imageUrl: publicImage(configured.imageUrl),
      ctaLabel: String(configured.ctaLabel || "Découvrir").slice(0, 40),
      url: publicDestination(configured.url),
      audience: ["all", "members", "guests"].includes(configured.audience || operation.audience) ? (configured.audience || operation.audience) : "all",
      display: configured.display === "banner" ? "banner" : "modal",
      priority: ["normal", "important", "critical"].includes(configured.priority) ? configured.priority : "normal",
      frequency: ["once", "daily", "session"].includes(configured.frequency) ? configured.frequency : "once",
      startsAt: operation.startsAt,
      endsAt: operation.endsAt,
      context: operation.type === "announcement" ? "Annonce de la Kommu" : operation.title,
    }];
  });
  const response = new Response(JSON.stringify({
    version: String(env.APP_CONFIG_VERSION || "2026.09-v2-polish"),
    flags: {
      dailyLoop: enabled(env.FEATURE_DAILY_LOOP),
      musicDiscovery: enabled(env.FEATURE_MUSIC_DISCOVERY),
      playbackResume: enabled(env.FEATURE_PLAYBACK_RESUME),
      universeThemes: enabled(env.FEATURE_UNIVERSE_THEMES),
      offlineStatus: enabled(env.FEATURE_OFFLINE_STATUS),
      anonymousDiagnostics: enabled(env.FEATURE_ANONYMOUS_DIAGNOSTICS),
      polishV2: enabled(env.FEATURE_POLISH_V2),
      ambientHome: enabled(env.FEATURE_AMBIENT_HOME),
      smartPreload: enabled(env.FEATURE_SMART_PRELOAD),
      offlineActions: enabled(env.FEATURE_OFFLINE_ACTIONS),
      performanceHealth: enabled(env.FEATURE_PERFORMANCE_HEALTH),
    },
    announcements,
  }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
  return secureApiResponse(response);
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  return secureApiResponse(new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { "Content-Type": "application/json; charset=utf-8", Allow: "GET" } }));
}
