function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function parameterValue(value) {
  if (Array.isArray(value)) {
    return value.join(",");
  }
  if (value && typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  const secret = String(env.CLOUDINARY_API_SECRET || "").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  if (!secret || !apiKey) {
    return json({ error: "La signature Cloudinary n'est pas configurée." }, 503);
  }

  const body = await readJson(request);
  const timestamp = Number(body.timestamp || Math.floor(Date.now() / 1000));
  if (!Number.isInteger(timestamp) || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 3600) {
    return json({ error: "Timestamp Cloudinary invalide." }, 400);
  }

  const excluded = new Set(["file", "cloud_name", "resource_type", "api_key", "signature"]);
  const params = Object.entries({ ...body, timestamp })
    .filter(([key, value]) => !excluded.has(key) && value !== "" && value !== null && value !== undefined)
    .map(([key, value]) => [key, parameterValue(value)])
    .sort(([left], [right]) => left.localeCompare(right));
  const serialized = params.map(([key, value]) => `${key}=${value}`).join("&");
  const signature = await sha256Hex(`${serialized}${secret}`);
  return json({ signature, timestamp, apiKey });
}
