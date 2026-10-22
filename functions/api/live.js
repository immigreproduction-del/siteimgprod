// Kafkalino est-il en direct sur Twitch ? Pour le panneau du live de Kafville : le lecteur Twitch (lourd)
// ne se charge que si la chaîne est en ligne. La page publique de la chaîne le dit
// ("isLiveBroadcast":true) ; la réponse est gardée 2 minutes dans le cache de Cloudflare, donc une seule
// visite à Twitch par chaîne et par 2 minutes, quel que soit le nombre de joueurs.
// En cas de doute (Twitch injoignable), live: null : le jeu charge alors le lecteur comme avant.
const CHANNEL = /^[a-z0-9_]{3,25}$/;
const CACHE_SECONDS = 120;

function json(data, maxAge = CACHE_SECONDS) {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${maxAge}` },
  });
}

export async function onRequestGet({ request, waitUntil }) {
  const channel = (new URL(request.url).searchParams.get("channel") || "kafkalino").toLowerCase();
  if (!CHANNEL.test(channel)) return json({ live: null }, 0);
  const cache = caches.default;
  const key = new Request(`https://cache.immigreprod/live/${channel}`);
  const cached = await cache.match(key);
  if (cached) return cached;
  let live = null;
  try {
    const page = await fetch(`https://www.twitch.tv/${channel}`, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "fr" } });
    if (page.ok) live = (await page.text()).includes('"isLiveBroadcast":true');
  } catch {}
  const response = json({ channel, live }, live === null ? 30 : CACHE_SECONDS);
  waitUntil(cache.put(key, response.clone()));
  return response;
}
