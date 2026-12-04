// La régie du studio (Kafmonde, regie.js) : chercher une vidéo YouTube, et les vidéos qui vont avec une autre
// (suggestions, lecture auto). Sans clé d'API : on demande à YouTube ce que demande sa propre page (youtubei),
// et on ne garde que l'utile. Gardé une heure au bord du réseau (caches.default) : la même recherche ne repart pas.
//   GET /api/youtube?q=texte        → { items: [{ id, title, channel, len, views, live }] }
//   GET /api/youtube?related=ID     → pareil, les vidéos à suivre de ID
import { rateLimit } from "./_security.js";

const ID = /^[\w-]{11}$/;
const CLIENT = { clientName: "WEB", clientVersion: "2.20251201.01.00", hl: "fr", gl: "FR" };
const MAX = 20;

function json(data, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    },
  });
}

const text = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value.simpleText === "string") return value.simpleText;
  if (typeof value.content === "string") return value.content;
  if (Array.isArray(value.runs)) return value.runs.map((run) => run.text || "").join("");
  return "";
};
const clip = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);

// Parcourt la réponse et ramasse ce qui ressemble à une vidéo : l'ancien format (videoRenderer,
// compactVideoRenderer) et le nouveau (lockupViewModel de type vidéo).
function collect(data) {
  const items = [];
  const seen = new Set();
  const push = (item) => {
    if (!item || !ID.test(item.id) || seen.has(item.id) || items.length >= MAX) return;
    seen.add(item.id);
    items.push(item);
  };
  const walk = (node, depth = 0) => {
    if (!node || typeof node !== "object" || depth > 40 || items.length >= MAX) return;
    if (Array.isArray(node)) { for (const child of node) walk(child, depth + 1); return; }
    const renderer = node.videoRenderer || node.compactVideoRenderer;
    if (renderer?.videoId) {
      const badges = JSON.stringify(renderer.badges || []) + JSON.stringify(renderer.thumbnailOverlays || []);
      push({
        id: renderer.videoId,
        title: clip(text(renderer.title), 140),
        channel: clip(text(renderer.ownerText || renderer.longBylineText || renderer.shortBylineText), 60),
        len: clip(text(renderer.lengthText), 10),
        views: clip(text(renderer.shortViewCountText || renderer.viewCountText), 30),
        live: /LIVE|EN DIRECT|BADGE_STYLE_TYPE_LIVE_NOW/.test(badges) && !renderer.lengthText,
      });
      return;
    }
    const lockup = node.lockupViewModel;
    if (lockup?.contentType === "LOCKUP_CONTENT_TYPE_VIDEO" && lockup.contentId) {
      const meta = lockup.metadata?.lockupMetadataViewModel;
      const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
      const parts = rows.map((row) => (row.metadataParts || []).map((part) => text(part.text)).filter(Boolean));
      const image = JSON.stringify(lockup.contentImage || {});
      const len = (image.match(/"text":"(\d{1,2}(?::\d{2}){1,2})"/) || [])[1] || "";
      push({
        id: lockup.contentId,
        title: clip(text(meta?.title), 140),
        channel: clip(parts[0]?.[0], 60),
        len,
        views: clip(parts[1]?.[0], 30),
        live: !len && /DIRECT|LIVE/i.test(image),
      });
      return;
    }
    for (const key in node) walk(node[key], depth + 1);
  };
  walk(data);
  return items.filter((item) => item.title);
}

async function ask(endpoint, body) {
  const response = await fetch(`https://www.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": "fr-FR,fr;q=0.9",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      Cookie: "SOCS=CAI",
      Origin: "https://www.youtube.com",
    },
    body: JSON.stringify({ context: { client: CLIENT }, ...body }),
  });
  if (!response.ok) throw new Error(`youtube ${response.status}`);
  return collect(await response.json());
}

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const query = clip(url.searchParams.get("q"), 100);
  const related = String(url.searchParams.get("related") || "");
  if (!query && !ID.test(related)) return json({ error: "q ou related" }, 400);

  // La même demande, déjà faite il y a peu : gardée au bord du réseau.
  const key = new Request(`${url.origin}/api/youtube?${query ? `q=${encodeURIComponent(query.toLowerCase())}` : `related=${related}`}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = await cache?.match(key).catch(() => null);
  if (hit) return hit;

  const limited = await rateLimit(request, env, { scope: "youtube-search", limit: 40, windowSeconds: 60 });
  if (limited) return limited;
  try {
    // EgIQAQ== : seulement des vidéos (pas de chaînes ni de playlists).
    const items = query ? await ask("search", { query, params: "EgIQAQ%3D%3D" }) : (await ask("next", { videoId: related })).filter((item) => item.id !== related);
    const response = json({ items }, 200, query ? 3600 : 21600);
    if (cache && items.length) {
      const put = cache.put(key, response.clone()).catch(() => {});
      if (typeof waitUntil === "function") waitUntil(put);
    }
    return response;
  } catch {
    return json({ error: "YouTube ne répond pas", items: [] }, 502);
  }
}
