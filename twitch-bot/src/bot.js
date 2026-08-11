import "dotenv/config";
import tmi from "tmi.js";

function cleanValue(value) {
  return String(value || "").trim();
}

function normalizeOauthToken(value) {
  const token = cleanValue(value).replace(/^bearer\s+/i, "").replace(/^oauth:/i, "");
  return token ? `oauth:${token}` : "";
}

const config = {
  username: cleanValue(process.env.TWITCH_USERNAME).toLowerCase(),
  token: normalizeOauthToken(process.env.TWITCH_OAUTH_TOKEN),
  channel: cleanValue(process.env.TWITCH_CHANNEL).replace(/^#/, "").toLowerCase(),
  queueApi: process.env.RADIO_QUEUE_API || "https://immigreprod.pages.dev/api/radio-queue",
  queueSecret: process.env.RADIO_QUEUE_SECRET || "",
  commandName: (process.env.COMMAND_NAME || "!addmusic").toLowerCase(),
  cooldownSeconds: Number(process.env.COMMAND_COOLDOWN_SECONDS || 8),
};

const cooldowns = new Map();

console.log("Config bot Twitch chargee:", {
  username: config.username,
  channel: config.channel,
  commandName: config.commandName,
  queueApi: config.queueApi,
  hasToken: Boolean(config.token),
  tokenFormat: config.token.startsWith("oauth:") ? "oauth" : "missing",
  hasQueueSecret: Boolean(config.queueSecret),
});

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
    const host = parsedUrl.hostname.toLowerCase();
    const trustedHost = host === "youtube.com"
      || host.endsWith(".youtube.com")
      || host === "youtu.be"
      || host === "soundcloud.com"
      || host.endsWith(".soundcloud.com");
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || parsedUrl.port || !trustedHost) {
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

  console.log("API radio OK:", { pseudo, url });
  return response.json();
}

requireEnv("TWITCH_USERNAME", config.username);
requireEnv("TWITCH_OAUTH_TOKEN", config.token);
requireEnv("TWITCH_CHANNEL", config.channel);
requireEnv("RADIO_QUEUE_SECRET", config.queueSecret);
if (config.queueSecret.length < 32) {
  console.error("RADIO_QUEUE_SECRET doit contenir au moins 32 caractères aléatoires.");
  process.exit(1);
}

const client = new tmi.Client({
  options: { debug: false, messagesLogLevel: "info" },
  identity: {
    username: config.username,
    password: config.token,
  },
  channels: [config.channel],
});

client.on("connected", (address, port) => {
  console.log(`Connecte a Twitch IRC ${address}:${port}`);
});

client.on("join", (channel, username, self) => {
  if (self) {
    console.log(`Bot present dans ${channel}`);
  }
});

client.on("disconnected", (reason) => {
  console.log("Bot deconnecte:", reason);
});

client.on("notice", (channel, messageId, message) => {
  console.log("Notice Twitch:", { channel, messageId, message });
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
  console.log("Commande recue:", { channel, displayName, message });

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
    client.say(channel, `@${displayName} ajoute dans la radio.`);
  } catch (error) {
    console.error(error);
    client.say(channel, `@${displayName} impossible d'ajouter ce lien pour le moment.`);
  }
});

client.connect()
  .then(() => {
    console.log(`Bot connecte sur #${config.channel}. Commande: ${config.commandName}`);
  })
  .catch((error) => {
    console.error("Connexion Twitch impossible.");
    console.error("Verifie que le token appartient bien a TWITCH_USERNAME et possede chat:read + chat:edit.");
    console.error("Le token peut etre mis avec ou sans oauth:, le bot le corrige automatiquement.");
    console.error(error);
    process.exit(1);
  });
