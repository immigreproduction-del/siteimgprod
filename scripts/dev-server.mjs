import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const preferredPort = Number.parseInt(process.env.PORT || "5173", 10);
const root = fileURLToPath(new URL("../public", import.meta.url));
const preview = process.env.IMMIGRE_PREVIEW_V4 === "1"
  ? await import("./site-preview-v4.mjs")
  : process.env.IMMIGRE_PREVIEW_V2 === "1" ? await import("./experience-preview-data.mjs") : null;
const { apkUrl } = JSON.parse(await readFile(join(root, "app-update.json"), "utf8"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".json": "application/json; charset=utf-8",
  ".apk": "application/vnd.android.package-archive",
};

async function previewRequestBody(request) {
  if (!preview || request.method === "GET" || request.method === "HEAD") return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) return null;
    chunks.push(chunk);
  }
  if (!chunks.length) return null;
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { return null; }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    const body = await previewRequestBody(request);
    const result = preview ? await preview.previewApi(url, request.method, body) : { status: 503, data: { error: "Les API Cloudflare ne sont pas exécutées par ce serveur local." } };
    response.writeHead(result.status || 200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    response.end(JSON.stringify(result.data));
    return;
  }
  const requestedPath = url.pathname === "/"
    ? "/index.html"
    : url.pathname === "/assets/downloads/Immigre-App-latest.apk"
      ? apkUrl
    : url.pathname === "/app" || url.pathname === "/app/"
      ? "/app/index.html"
    : url.pathname === "/social-app" || url.pathname === "/social-app/"
      ? "/social-app/index.html"
    : url.pathname === "/social-app/admin" || url.pathname === "/social-app/admin/"
      ? "/index.html"
      : url.pathname;
  const filePath = normalize(join(root, requestedPath));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const fileStat = await stat(filePath);
    const range = request.headers.range;
    const type = types[extname(filePath)] ?? "application/octet-stream";

    if (range && [".mp4", ".mp3"].includes(extname(filePath))) {
      const [startText, endText] = range.replace("bytes=", "").split("-");
      const start = Number.parseInt(startText, 10);
      const end = endText ? Number.parseInt(endText, 10) : fileStat.size - 1;

      response.writeHead(206, {
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${fileStat.size}`,
        "Content-Type": type,
      });
      createReadStream(filePath, { start, end }).pipe(response);
      return;
    }

    let file = await readFile(filePath);
    if (preview && extname(filePath) === ".html") {
      file = Buffer.from(file.toString().replace(/(<body[^>]*>)/i, '$1<div style="position:relative;z-index:100;background:#f6d69a;color:#292216;padding:9px 16px;text-align:center;font:13px/1.4 system-ui">APERÇU LOCAL · Compte et sons de démonstration · Actions en lecture seule</div>'));
    }
    response.writeHead(200, {
      "Accept-Ranges": "bytes",
      "Content-Length": file.length,
      "Content-Type": type,
    });
    response.end(file);
  } catch {
    if (!extname(filePath)) {
      const file = await readFile(join(root, "index.html"));
      response.writeHead(200, {
        "Content-Length": file.length,
        "Content-Type": types[".html"],
      });
      response.end(file);
      return;
    }

    response.writeHead(404);
    response.end("Not found");
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE" && server.address() === null) {
    server.listen(0, "127.0.0.1");
    return;
  }

  throw error;
});

server.listen(preferredPort, "127.0.0.1", () => {
  const address = server.address();
  console.log(`Immigré Production site: http://127.0.0.1:${address.port}`);
});
