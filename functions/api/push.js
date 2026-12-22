const textEncoder = new TextEncoder();
let firebaseAccessTokenCache = null;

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

function pemToBytes(value) {
  const normalized = String(value || "").replace(/\\n/g, "\n");
  const base64 = normalized
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!base64) throw new Error("Clé privée Firebase absente.");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function firebaseAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (firebaseAccessTokenCache?.token && firebaseAccessTokenCache.expiresAt > now + 60) {
    return firebaseAccessTokenCache.token;
  }
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(env.FIREBASE_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const header = base64UrlJson({ alg: "RS256", typ: "JWT" });
  const claims = base64UrlJson({
    iss: String(env.FIREBASE_CLIENT_EMAIL),
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const signingInput = `${header}.${claims}`;
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    textEncoder.encode(signingInput)
  ));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${signingInput}.${bytesToBase64Url(signature)}`,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error(`Authentification Firebase impossible (${response.status}).`);
  }
  firebaseAccessTokenCache = {
    token: data.access_token,
    expiresAt: now + Math.max(300, Number(data.expires_in) || 3600),
  };
  return data.access_token;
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

export function fcmConfigured(env) {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}

export async function sendFcmPush(env, token, payload) {
  if (!fcmConfigured(env)) return false;
  const normalizedToken = String(token || "").trim();
  if (normalizedToken.length < 20 || normalizedToken.length > 4096 || !/^[A-Za-z0-9_:.-]+$/.test(normalizedToken)) {
    throw new Error("Jeton FCM invalide.");
  }
  const accessToken = await firebaseAccessToken(env);
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(String(env.FIREBASE_PROJECT_ID))}/messages:send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      message: {
        token: normalizedToken,
        data: {
          title: String(payload?.title || "Immigré App").slice(0, 100),
          body: String(payload?.body || "Nouvelle notification").slice(0, 300),
          url: String(payload?.url || "/social-app/").slice(0, 500),
          tag: String(payload?.tag || "immigre-app").slice(0, 100),
          // APK 2.1.0 et plus : photo de la personne, « Répondre » et « Keur ». Les anciennes versions l'ignorent.
          ...(payload?.image ? { image: String(payload.image).slice(0, 600) } : {}),
          ...(payload?.actions ? {
            actions: String(payload.actions).slice(0, 20),
            postId: String(payload.postId || "").slice(0, 100),
            commentId: String(payload.commentId || "").slice(0, 100),
          } : {}),
        },
        android: { priority: "high", ttl: "300s" },
      },
    }),
  });
  if (!response.ok) {
    const responseBody = await response.text().catch(() => "");
    const error = new Error(`Firebase push ${response.status}`);
    error.status = response.status;
    error.responseBody = responseBody.slice(0, 500);
    throw error;
  }
  return true;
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
  if (!userId || (!pushConfigured(env) && !fcmConfigured(env))) return 0;
  let sent = 0;
  if (pushConfigured(env)) {
    try {
      const result = await db.prepare("SELECT id, endpoint, p256dh, auth FROM community_push_subscriptions WHERE user_id = ?")
        .bind(userId)
        .all();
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
    } catch (error) {
      if (!/community_push_subscriptions|no such table/i.test(String(error?.message || error))) throw error;
    }
  }
  if (fcmConfigured(env)) {
    try {
      const result = await db.prepare("SELECT id, token FROM community_fcm_tokens WHERE user_id = ?")
        .bind(userId)
        .all();
      for (const row of result.results || []) {
        try {
          await sendFcmPush(env, row.token, payload);
          sent += 1;
        } catch (error) {
          console.error("FCM push failed", row.id, error?.status || error?.message || "unknown", error?.responseBody || "");
          if ([400, 404].includes(Number(error?.status)) && /UNREGISTERED|registration token/i.test(String(error?.responseBody || ""))) {
            await db.prepare("DELETE FROM community_fcm_tokens WHERE id = ?").bind(row.id).run();
          }
        }
      }
    } catch (error) {
      if (!/community_fcm_tokens|no such table/i.test(String(error?.message || error))) throw error;
    }
  }
  return sent;
}
