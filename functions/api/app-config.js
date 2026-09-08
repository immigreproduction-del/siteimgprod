import { secureApiResponse } from "./_security.js";

function enabled(value, fallback = true) {
  if (value === undefined || value === null || value === "") return fallback;
  return !["0", "false", "off", "disabled"].includes(String(value).toLowerCase());
}

export async function onRequestGet(context) {
  const env = context.env || {};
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
  }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
  return secureApiResponse(response);
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  return secureApiResponse(new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { "Content-Type": "application/json; charset=utf-8", Allow: "GET" } }));
}
