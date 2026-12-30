#!/usr/bin/env node
/**
 * Download large release assets (gecko.wasm) that are not committed to git.
 *
 * Defaults to the public release on this repo. Override with:
 *   RELEASE_ASSET_BASE  e.g. https://github.com/OWNER/REPO/releases/download/v1
 *   GITHUB_TOKEN        optional; used as Bearer auth for private-repo releases
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const tag = process.env.RELEASE_TAG || "v1";
const defaultBase = `https://github.com/frostttt-hue/firefooox/releases/download/${tag}`;
const base = (process.env.RELEASE_ASSET_BASE || defaultBase).replace(/\/$/, "");

const assets = [
  {
    name: "gecko.wasm",
    dest: path.join(publicDir, "gecko.wasm"),
    required: true,
  },
];

function headers() {
  const h = {
    Accept: "application/octet-stream",
    "User-Agent": "firefox-wasm-demo-asset-fetch",
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    h.Authorization = `Bearer ${token}`;
  }
  return h;
}

async function download(url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.partial`;
  const res = await fetch(url, { headers: headers(), redirect: "follow" });
  if (!res.ok) {
    throw new Error(`GET ${url} -> ${res.status} ${res.statusText}`);
  }
  const total = Number(res.headers.get("content-length") || 0);
  const file = fs.createWriteStream(tmp);
  const reader = res.body.getReader();
  let received = 0;
  let lastLog = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    file.write(Buffer.from(value));
    received += value.byteLength;
    if (total && received - lastLog > 16 * 1024 * 1024) {
      const pct = ((100 * received) / total).toFixed(1);
      console.log(`  … ${pct}% (${(received / 1e6).toFixed(0)} MB)`);
      lastLog = received;
    }
  }
  await new Promise((resolve, reject) => {
    file.end(() => resolve());
    file.on("error", reject);
  });
  fs.renameSync(tmp, dest);
  const size = fs.statSync(dest).size;
  console.log(`saved ${path.relative(root, dest)} (${(size / 1e6).toFixed(1)} MB)`);
}

async function main() {
  for (const asset of assets) {
    if (fs.existsSync(asset.dest) && fs.statSync(asset.dest).size > 0) {
      console.log(`skip ${asset.name}: already present`);
      continue;
    }
    const url = `${base}/${asset.name}`;
    console.log(`downloading ${url}`);
    try {
      await download(url, asset.dest);
    } catch (err) {
      if (asset.required) {
        console.error(`failed to download required asset ${asset.name}:`, err.message);
        console.error(
          "Set RELEASE_ASSET_BASE to the release download prefix, or GITHUB_TOKEN for a private release.",
        );
        process.exit(1);
      }
      console.warn(`optional asset ${asset.name} skipped:`, err.message);
    }
  }
}

main();
