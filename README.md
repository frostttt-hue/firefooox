# Firefox in WebAssembly (Render demo)

A self-contained Node server that serves the Firefox-in-WASM chrome demo with the headers and networking proxy it needs:

- **COOP / COEP** so `SharedArrayBuffer` works in the browser
- **Wisp** WebSocket proxy at `/wisp/` for in-tab browsing
- Static front-end under `public/`
- Large binary (`gecko.wasm`, ~227 MB) downloaded from GitHub Release **v1** at build time

Based on [HeyPuter/firefox-wasm](https://github.com/HeyPuter/firefox-wasm) (MPL-2.0).

## Repo

**https://github.com/frostttt-hue/firefooox** (branch `main`)

Public so Render can download release assets **without** a `GITHUB_TOKEN`. If you make the repo private later, set `GITHUB_TOKEN` on the Render service.

## Local run

```bash
git clone https://github.com/frostttt-hue/firefooox.git
cd firefooox
npm install          # also downloads gecko.wasm via postinstall
PORT=43177 npm start
```

Open `http://127.0.0.1:43177/`. Health check: `GET /healthz`.

## Render

`render.yaml` defines a free Node web service:

| | |
|---|---|
| **Build** | `npm install` |
| **Start** | `npm start` |
| **Health** | `/healthz` |
| **Bind** | `0.0.0.0:$PORT` (Render sets `PORT`) |

Connect this GitHub repo in the Render Dashboard (or apply the Blueprint). No required env vars for a public release.

Optional overrides:

- `RELEASE_TAG` (default `v1`)
- `RELEASE_ASSET_BASE` (default `https://github.com/frostttt-hue/firefooox/releases/download/v1`)
- `GITHUB_TOKEN` / `GH_TOKEN` for private releases
- `HOST` (default `0.0.0.0`)

## Release assets

Tag **v1** ships:

- `gecko.wasm` — Gecko engine WebAssembly binary  
  https://github.com/frostttt-hue/firefooox/releases/download/v1/gecko.wasm

`chrome-assets.tar.zst` (~18 MB) is committed under `public/` (under GitHub’s 100 MB file limit).
