const textEncoder = new TextEncoder();

export function isTrustedPushEndpoint(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const host = url.hostname.toLowerCase();
    return host === "fcm.googleapis.com"
      || host === "updates.push.services.mozilla.com"
      || host === "push.services.mozilla.com"
      || host.endsWith(".push.apple.com");
  } catch {
    return false;
  }
}

function concatBytes(...parts) {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value) {
  const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "===".slice((normalized.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function hmac(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, dataBytes));
}

async function hkdfExtract(salt, input) {
  return hmac(salt.length ? salt : new Uint8Array(32), input);
}

async function hkdfExpand(prk, info, length) {
  const output = [];
  let previous = new Uint8Array();
  let counter = 1;
  while (output.reduce((total, part) => total + part.length, 0) < length) {
    previous = await hmac(prk, concatBytes(previous, info, Uint8Array.of(counter)));
    output.push(previous);
    counter += 1;
  }
  return concatBytes(...output).slice(0, length);
}

function base64UrlJson(value) {
  return bytesToBase64Url(textEncoder.encode(JSON.stringify(value)));
}

function vapidJwk(env) {
  const publicKey = base64UrlToBytes(env.VAPID_PUBLIC_KEY);
  const privateKey = base64UrlToBytes(env.VAPID_PRIVATE_KEY);
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateKey.length !== 32) {
    throw new Error("VAPID keys invalides.");
  }
  return {
    kty: "EC",
    crv: "P-256",
    x: bytesToBase64Url(publicKey.slice(1, 33)),
    y: bytesToBase64Url(publicKey.slice(33, 65)),
    d: bytesToBase64Url(privateKey),
  };
}

async function createVapidAuthorization(env, endpoint) {
  const publicKey = base64UrlToBytes(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey(
    "jwk",
    vapidJwk(env),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const header = base64UrlJson({ typ: "JWT", alg: "ES256" });
  const payload = base64UrlJson({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: env.VAPID_SUBJECT || "mailto:immigreproduction@gmail.com",
  });
  const signingInput = textEncoder.encode(`${header}.${payload}`);
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    signingInput
  ));
  return {
    authorization: `vapid t=${header}.${payload}.${bytesToBase64Url(signature)}, k=${bytesToBase64Url(publicKey)}`,
    publicKey: bytesToBase64Url(publicKey),
  };
}

async function encryptPayload(subscription, payload) {
  const receiverPublic = base64UrlToBytes(subscription.keys.p256dh);
  const authSecret = base64UrlToBytes(subscription.keys.auth);
  if (receiverPublic.length !== 65 || authSecret.length !== 16) {
    throw new Error("Abonnement push invalide.");
  }

  const receiverKey = await crypto.subtle.importKey(
    "raw",
    receiverPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const senderKeys = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const senderPublic = new Uint8Array(await crypto.subtle.exportKey("raw", senderKeys.publicKey));
  const sharedSecret = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: receiverKey },
    senderKeys.privateKey,
    256
  ));
  const authInfo = concatBytes(
    textEncoder.encode("WebPush: info\0"),
    receiverPublic,
    senderPublic
  );
  const prkKey = await hkdfExtract(authSecret, sharedSecret);
  const ikm = await hkdfExpand(prkKey, authInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(prk, textEncoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, textEncoder.encode("Content-Encoding: nonce\0"), 12);
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const padded = concatBytes(textEncoder.encode(JSON.stringify(payload)), Uint8Array.of(2));
  const body = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, tagLength: 128 },
    aesKey,
    padded
  ));
  const recordSize = 4096;
  const header = new Uint8Array(16 + 4 + 1 + senderPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, recordSize);
  header[20] = senderPublic.length;
  header.set(senderPublic, 21);
  return { body: concatBytes(header, body) };
}

export function pushConfigured(env) {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export function pushPublicKey(env) {
  return pushConfigured(env) ? String(env.VAPID_PUBLIC_KEY) : "";
}

export async function sendWebPush(env, subscription, payload) {
  if (!pushConfigured(env)) return false;
  if (!isTrustedPushEndpoint(subscription.endpoint)) throw new Error("Destination push non autorisée.");
  const encrypted = await encryptPayload(subscription, payload);
  const vapid = await createVapidAuthorization(env, subscription.endpoint);
  const response = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: vapid.authorization,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "300",
      Urgency: "normal",
    },
    body: encrypted.body,
  });
  if (!response.ok) {
    const error = new Error(`Push provider ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return true;
}

export async function sendPushToUser(db, env, userId, payload) {
  if (!userId || !pushConfigured(env)) return 0;
  let result;
  try {
    result = await db.prepare("SELECT id, endpoint, p256dh, auth FROM community_push_subscriptions WHERE user_id = ?")
      .bind(userId)
      .all();
  } catch (error) {
    if (/community_push_subscriptions|no such table/i.test(String(error?.message || error))) return 0;
    throw error;
  }
  let sent = 0;
  for (const row of result.results || []) {
    try {
      await sendWebPush(env, { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload);
      sent += 1;
    } catch (error) {
      console.error("Web push failed", row.id, error?.status || error?.message || "unknown");
      if ([404, 410].includes(Number(error?.status))) {
        await db.prepare("DELETE FROM community_push_subscriptions WHERE id = ?").bind(row.id).run();
      }
    }
  }
  return sent;
}
