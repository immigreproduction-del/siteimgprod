import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const preferredPort = Number.parseInt(process.env.PORT || "5173", 10);
const root = process.cwd();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".apk": "application/vnd.android.package-archive",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
  const requestedPath = url.pathname === "/"
    ? "/index.html"
    : url.pathname === "/assets/downloads/Immigre-App-latest.apk"
      ? "/assets/downloads/Immigre-App-v1.2.7.apk"
    : url.pathname === "/app" || url.pathname === "/app/"
      ? "/app/index.html"
    : url.pathname === "/social-app" || url.pathname === "/social-app/"
      ? "/social-app/index.html"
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

    if (range && extname(filePath) === ".mp4") {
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

    const file = await readFile(filePath);
    response.writeHead(200, {
      "Accept-Ranges": "bytes",
      "Content-Length": fileStat.size,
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
