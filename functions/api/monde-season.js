import { MONDE_SEASON_CACHE, mondeMeteo, mondeSeason } from "./_admin-control.js";

// La saison du Kafmonde choisie dans le centre de contrôle (auto, normal, halloween, noel). Le serveur du jeu
// la demande avec le live, toutes les 2 minutes tant qu'il y a du monde, et la donne aux joueurs : personne
// ne la demande de son côté. Gardée 30 s par Cloudflare (le centre de contrôle l'efface quand Luigi change).
const CACHE_SECONDS = 30;

export async function onRequestGet({ env, waitUntil }) {
  const cache = caches.default;
  const key = new Request(MONDE_SEASON_CACHE);
  const cached = await cache.match(key);
  if (cached) return cached;
  const season = env.IMMIGRE_DB ? await mondeSeason(env.IMMIGRE_DB) : null;
  // Le temps imposé (centre de contrôle) voyage avec la saison.
  const meteo = env.IMMIGRE_DB ? await mondeMeteo(env.IMMIGRE_DB) : null;
  const response = new Response(JSON.stringify({ season, meteo }), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${season ? CACHE_SECONDS : 0}` },
  });
  if (season) waitUntil(cache.put(key, response.clone()));
  return response;
}
