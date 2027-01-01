# APEX STRIKE — Free-to-Deploy Multiplayer 3D FPS

A complete, cross-device (PC + Mobile) multiplayer 3D First-Person Shooter featuring an authoritative 20 Hz Node.js WebSocket backend and a high-end procedural PBR Three.js frontend. Zero external asset downloads and 100% free-tier deployable.

### Live Deployment
- **Play Now (GitHub Pages):** https://sohom9143.github.io/shooting-game-3d-fps/client/
- **Authoritative Server (Render.com):** https://shooting-game-3d-fps.onrender.com (`wss://shooting-game-3d-fps.onrender.com`)
- **Health Check:** https://shooting-game-3d-fps.onrender.com/health

## Project Structure

```text
/server
  package.json       # Express + ws + cors (zero native addons)
  server.js          # HTTP /health, CORS, WS heartbeat (30s), 20 Hz sim loop
  mapData.js         # Arena NEXUS-07 AABB obstacles, spawns, raycasting, collision
  weapons.js         # Authoritative weapon stats (AR, Shotgun, Sniper)
  rooms.js           # Matchmaking (1v1, TDM, FFA), private codes, combat & scoring

/client
  index.html         # Glassmorphic lobby, HUD, mobile controls, scoreboard, match-end UI
  style.css          # Responsive sci-fi glassmorphism (PC + mobile portrait/landscape)
  config.js          # Auto-detects localhost vs production Render WSS URL
  textures.js        # Procedural PBR CanvasTextures (diffuse, bump, roughness, skybox)
  mapBuilder.js      # 1:1 mirrored NEXUS-07 geometry + lighting & quality presets
  audio.js           # Procedural Web Audio API synthesizer (guns, reload, footsteps, hits)
  controls.js        # Auto-detect PC Pointer Lock / WASD + mobile virtual stick & aim
  network.js         # WS auto-retry, cold-start wake-up UX, ping latency (ms)
  main.js            # Three.js engine, viewmodels, interpolation, tracers, HUD sync
```

---

## 1. Local Testing

### Start the Authoritative Server
```bash
cd server
npm install
node server.js
```
The server starts on `http://localhost:10000` (check `http://localhost:10000/health`).

### Serve the Static Client
In a second terminal:
```bash
cd client
npx serve . -l 3000
# or with Python:
# python -m http.server 3000
```
Open `http://localhost:3000` in **two browser tabs** (or PC + phone on the same LAN using `?server=ws://<YOUR_PC_IP>:10000`) to test live multiplayer combat!

> **Tip:** `client/config.js` automatically connects to `ws://localhost:10000` when served from `localhost` or `127.0.0.1`, and switches to `PROD_SERVER_URL` in production.

---

## 2. Free Backend Deployment (Render.com)

1. Push this repository to **GitHub**.
2. Sign in to [Render.com](https://render.com) and click **New → Web Service**.
3. Connect your GitHub repository.
4. Configure the service:
   - **Root Directory:** `server`
   - **Environment / Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** `Free` (512 MB RAM)
   - **Health Check Path:** `/health`
5. Click **Create Web Service**.
6. Once live, copy your HTTPS URL (e.g. `https://apex-strike-server.onrender.com`).
7. Open `client/config.js` and update:
   ```js
   export const PROD_SERVER_URL = "wss://apex-strike-server.onrender.com";
   ```
   *(Use `wss://`, NOT `https://`, and no trailing slash.)*

> Render Free sleeps after ~15 minutes of inactivity. The client automatically shows `"Connecting to Game Server… (Free server wake-up may take ~45–60s)"` and retries until awake.

---

## 3. Free Frontend Deployment (GitHub Pages or Netlify)

### Option A — GitHub Pages
1. Update `PROD_SERVER_URL` in `client/config.js` and commit/push.
2. In your GitHub repo, go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** → or use a simple GitHub Action / move `/client` contents to a `gh-pages` branch:
   ```bash
   git subtree push --prefix client origin gh-pages
   ```
4. Set Pages source to the `gh-pages` branch (`/ (root)`). Your game goes live at `https://<username>.github.io/<repo>/`.

### Option B — Netlify (Fastest — 60 seconds)
1. Sign in to [Netlify](https://www.netlify.com) and click **Add new site → Import an existing project** (or drag-and-drop the `/client` folder directly in Netlify Drop).
2. If importing from GitHub, configure:
   - **Base directory:** `client`
   - **Build command:** *(leave blank)*
   - **Publish directory:** `client` (or `.` when base directory is set)
3. Click **Deploy site**.

---

## 4. Controls

### PC (Desktop Browser)
- **Mouse** — Look (Pointer Lock)
- **WASD / Arrow Keys** — Move
- **Shift** — Sprint
- **Space** — Jump
- **Left Click** — Shoot
- **R** — Reload
- **1 / 2 / 3 or Scroll Wheel** — Switch Weapon (AR / Shotgun / Sniper)
- **Tab** — Hold Scoreboard
- **Esc** — Pause / Graphics Quality Menu

### Mobile / Touch (Auto-Detected)
- **Left Virtual Thumbstick** — Move (push fully forward to sprint)
- **Right Drag Zone** — Aim
- **FIRE / JUMP / RLD / GUN** — On-screen action buttons

---

## 5. Weapons & Modes

| Weapon | Key | Mag / Reserve | Body Dmg | Head Dmg (2×) | Notes |
| --- | --- | --- | --- | --- | --- |
| **VX-47 AR** | `1` | 30 / 120 | 22 | 44 | Balanced automatic rifle |
| **M88 BREACHER** | `2` | 6 / 36 | 15 × 8 pellets | 30 × 8 pellets | Close-range burst shotgun |
| **SR-9 SPECTRE** | `3` | 5 / 25 | 75 | 150 | High-precision instant headshot |

| Mode | Max Players | Win Condition | Timer |
| --- | --- | --- | --- |
| **1v1 DUEL** | 2 | First to 10 kills | 3 min |
| **TEAM DEATHMATCH** | 8 (4v4) | First team to 30 kills | 5 min |
| **SOLO FFA** | 8 | First to 15 kills | 5 min |

Supports both **quick-match queues** and optional **private 4-letter room codes**.
