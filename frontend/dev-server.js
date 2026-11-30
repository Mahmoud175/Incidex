/* ==========================================================
   Incidex — frontend dev server (no dependencies)

   Serves the files in this folder and forwards every /api/...
   request to the backend, so the browser sees one origin and the
   session cookie works without any CORS setup.

     1. Start the backend:   npm start            (port 3000)
     2. Start the frontend:  node frontend/dev-server.js
     3. Open http://localhost:5173

   Env vars: FRONTEND_PORT (default 5173), API_TARGET (default http://localhost:3000)
   ========================================================== */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.FRONTEND_PORT) || 5173;
const API_TARGET = new URL(process.env.API_TARGET || "http://localhost:3000");
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

function proxyToApi(req, res) {
  const upstream = http.request(
    {
      hostname: API_TARGET.hostname,
      port: API_TARGET.port || 80,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: API_TARGET.host },
    },
    (apiRes) => {
      res.writeHead(apiRes.statusCode, apiRes.headers);
      apiRes.pipe(res);
    }
  );
  upstream.on("error", () => {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Backend is not running on " + API_TARGET.origin }));
  });
  req.pipe(upstream);
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (urlPath === "/") urlPath = "/index.html";
  const filePath = path.normalize(path.join(ROOT, urlPath));

  // Only serve files inside this folder, and never this script itself
  if (!filePath.startsWith(ROOT + path.sep) || filePath === __filename) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  });
}

http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/") || req.url === "/api") return proxyToApi(req, res);
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      return res.end();
    }
    serveStatic(req, res);
  })
  .listen(PORT, () => {
    console.log(`Incidex frontend: http://localhost:${PORT}  (API -> ${API_TARGET.origin})`);
  });
