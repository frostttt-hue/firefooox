#!/usr/bin/env node
/**
 * Production demo server for Firefox-in-WASM:
 * - static files from ./public
 * - COOP/COEP so SharedArrayBuffer works
 * - Wisp WebSocket proxy at /wisp/
 * - health check at /healthz
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, "public");
const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 10000);

const COOP = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".zst": "application/zstd",
  ".ico": "image/x-icon",
  ".map": "application/json",
};

wisp.options.allow_loopback_ips = false;
wisp.options.allow_private_ips = false;

function safeJoin(root, reqPath) {
  const decoded = decodeURIComponent((reqPath || "/").split("?")[0]);
  const cleaned = path.posix.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const rel = cleaned === "/" ? "index.html" : cleaned.replace(/^\//, "");
  const abs = path.resolve(root, rel);
  if (!abs.startsWith(root + path.sep) && abs !== root) return null;
  return abs;
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...COOP, ...headers });
  res.end(body);
}

function refuseCrossSiteWrite(req, res) {
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") {
    send(res, 403, "Forbidden");
    return true;
  }
  return false;
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    if (refuseCrossSiteWrite(req, res)) return;
  }

  const url = req.url || "/";
  if (url === "/healthz" || url.startsWith("/healthz?")) {
    send(res, 200, "ok", { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    return;
  }

  if (method !== "GET" && method !== "HEAD") {
    send(res, 405, "Method Not Allowed");
    return;
  }

  let filePath = safeJoin(PUBLIC, url);
  if (!filePath) {
    send(res, 400, "Bad Request");
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    send(res, 404, "Not Found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const headers = {
    "Content-Type": type,
    "Content-Length": String(stat.size),
    "Cache-Control": ext === ".wasm" ? "public, max-age=3600" : "public, max-age=300",
  };

  if (method === "HEAD") {
    res.writeHead(200, { ...COOP, ...headers });
    res.end();
    return;
  }

  res.writeHead(200, { ...COOP, ...headers });
  fs.createReadStream(filePath).pipe(res);
});

server.on("upgrade", (req, socket, head) => {
  if ((req.url || "").startsWith("/wisp")) {
    wisp.routeRequest(req, socket, head);
    return;
  }
  socket.destroy();
});

server.listen(PORT, HOST, () => {
  const wasm = path.join(PUBLIC, "gecko.wasm");
  if (!fs.existsSync(wasm)) {
    console.warn("warning: public/gecko.wasm missing — run npm run download-assets / npm install first");
  }
  console.log(`firefox-wasm-demo listening on http://${HOST}:${PORT}`);
});
