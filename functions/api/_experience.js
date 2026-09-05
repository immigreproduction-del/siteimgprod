// Side-effect-free rules for the V2 carnet and community seasons.
export const SEASON_ACTIONS = Object.freeze(["unique-listen", "daily-kafmusic", "social-post", "social-comment", "playlist-create", "blindtest-score", "kafmillion-game"]);

export const STAMPS = Object.freeze([
  { id: "arrival", title: "Bienvenue à bord", description: "Ton arrivée dans la kommu.", symbol: "01", destination: "passport" },
  { id: "listen", title: "Première écoute", description: "Une première découverte musicale enregistrée.", symbol: "02", destination: "music", actions: ["unique-listen", "daily-kafmusic"] },
  { id: "voice", title: "La voix de la kommu", description: "Ta première publication sur le Social.", symbol: "03", destination: "social-post", actions: ["social-post"] },
  { id: "selector", title: "Aux platines", description: "Ta première playlist créée.", symbol: "04", destination: "music", actions: ["playlist-create"] },
  { id: "player", title: "Entrée sur le plateau", description: "Ton premier résultat de jeu récompensé.", symbol: "05", destination: "games", actions: ["blindtest-score", "kafmillion-game"] },
  { id: "collection", title: "Ta signature", description: "Ton premier objet acquis dans la Kafboutique.", symbol: "06", destination: "shop" },
]);

function validDate(value) { return value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null; }

export function buildStamps(user, ledger = [], firstPurchase = null) {
  const dates = new Map(ledger.map((row) => [row.action, validDate(row.first_at)]));
  return STAMPS.map((stamp) => {
    const candidates = (stamp.actions || []).map((action) => dates.get(action)).filter(Boolean).sort();
    const earnedAt = stamp.id === "arrival" ? validDate(user?.created_at)
      : stamp.id === "collection" ? validDate(firstPurchase) : candidates[0] || null;
    return { id: stamp.id, title: stamp.title, description: stamp.description, symbol: stamp.symbol, destination: stamp.destination, earnedAt };
  });
}

export function seasonConfig(body) {
  const goal = Number(body.value);
  if (!Number.isInteger(goal) || goal < 2 || goal > 10000) throw new Error("Choisis un objectif de 2 à 10 000 membres participants.");
  const description = String(body.description || "").trim().replace(/\s+/g, " ").slice(0, 240);
  if (description.length < 10) throw new Error("Décris le rendez-vous en au moins 10 caractères.");
  const destination = String(body.destination || "music");
  if (!["music", "games", "social", "calendar", "blindtest", "kafmillion"].includes(destination)) throw new Error("Destination de saison invalide.");
  return { goal, description, destination };
}

export function seasonPayload(row, counts, now = new Date()) {
  let config;
  try { config = JSON.parse(row.config_json); } catch { return null; }
  const goal = Number(config?.goal), startsAt = validDate(row.starts_at), endsAt = validDate(row.ends_at);
  if (!startsAt || !endsAt || endsAt <= startsAt || !Number.isInteger(goal) || goal < 2 || goal > 10000) return null;
  const current = Math.max(0, Number(counts?.participants) || 0), time = new Date(now).toISOString();
  return {
    id: row.id, title: row.title, description: String(config.description || ""),
    destination: ["music", "games", "social", "calendar", "blindtest", "kafmillion"].includes(config.destination) ? config.destination : "music",
    startsAt, endsAt, goal, current, percent: Math.min(100, Math.round(current / goal * 100)),
    participated: Boolean(Number(counts?.participated)), complete: current >= goal,
    phase: time < startsAt ? "scheduled" : time >= endsAt ? "ended" : "active",
  };
}
