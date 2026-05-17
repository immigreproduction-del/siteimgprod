import "dotenv/config";
import tmi from "tmi.js";

const config = {
  username: process.env.TWITCH_USERNAME,
  token: process.env.TWITCH_OAUTH_TOKEN,
  channel: process.env.TWITCH_CHANNEL,
  queueApi: process.env.RADIO_QUEUE_API || "https://siteimgprod.pages.dev/api/radio-queue",
  queueSecret: process.env.RADIO_QUEUE_SECRET || "",
  commandName: (process.env.COMMAND_NAME || "!addmusic").toLowerCase(),
  cooldownSeconds: Number(process.env.COMMAND_COOLDOWN_SECONDS || 8),
};

const cooldowns = new Map();

function requireEnv(name, value) {
  if (!value) {
    throw new Error(`Variable manquante dans .env: ${name}`);
  }
}

function parseMusicRequest(message) {
  const parts = message.trim().split(/\s+/);
  const command = (parts.shift() || "").toLowerCase();

  if (command !== config.commandName) {
    return null;
  }

  const url = parts[0];
  if (!url) {
    return { error: `Utilisation: ${config.commandName} [lien]` };
  }

  try {
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return { error: "Lien invalide." };
    }

    return { url: parsedUrl.toString() };
  } catch {
    return { error: "Lien invalide." };
  }
}

function isOnCooldown(username) {
  const now = Date.now();
  const availableAt = cooldowns.get(username) || 0;

  if (now < availableAt) {
    return Math.ceil((availableAt - now) / 1000);
  }

  cooldowns.set(username, now + config.cooldownSeconds * 1000);
  return 0;
}

async function addToRadioQueue(pseudo, url) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (config.queueSecret) {
    headers["x-radio-secret"] = config.queueSecret;
  }

  const response = await fetch(config.queueApi, {
    method: "POST",
    headers,
    body: JSON.stringify({ pseudo, url }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`API ${response.status}: ${body}`);
  }

  return response.json();
}

requireEnv("TWITCH_USERNAME", config.username);
requireEnv("TWITCH_OAUTH_TOKEN", config.token);
requireEnv("TWITCH_CHANNEL", config.channel);

const client = new tmi.Client({
  options: { debug: false },
  identity: {
    username: config.username,
    password: config.token,
  },
  channels: [config.channel],
});

client.on("message", async (channel, tags, message, self) => {
  if (self) {
    return;
  }

  const request = parseMusicRequest(message);
  if (!request) {
    return;
  }

  const displayName = tags["display-name"] || tags.username || "Anonyme";

  if (request.error) {
    client.say(channel, `@${displayName} ${request.error}`);
    return;
  }

  const remaining = isOnCooldown(tags.username || displayName.toLowerCase());
  if (remaining) {
    client.say(channel, `@${displayName} attends encore ${remaining}s avant de proposer un autre son.`);
    return;
  }

  try {
    await addToRadioQueue(displayName, request.url);
    client.say(channel, `@${displayName} ajouté dans la radio.`);
  } catch (error) {
    console.error(error);
    client.say(channel, `@${displayName} impossible d'ajouter ce lien pour le moment.`);
  }
});

client.connect().then(() => {
  console.log(`Bot connecté sur #${config.channel}. Commande: ${config.commandName}`);
});
