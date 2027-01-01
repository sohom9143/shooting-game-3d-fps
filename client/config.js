/**
 * Client configuration & mirrored weapon definitions.
 * Production backend is live on Render.com (wss://shooting-game-3d-fps.onrender.com).
 */
const IS_LOCAL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "" ||
  window.location.protocol === "file:";

export const PROD_SERVER_URL = "wss://shooting-game-3d-fps.onrender.com";
export const PROD_HEALTH_URL = "https://shooting-game-3d-fps.onrender.com/health";

// Allows optional override via URL param ?server=wss://custom.example.com
const rawOverride = new URLSearchParams(window.location.search).get("server");
const validOverride =
  rawOverride && /^(wss?:\/\/)/i.test(rawOverride.trim())
    ? rawOverride.trim().replace(/\/+$/, "")
    : null;

export const SERVER_URL =
  validOverride ||
  (IS_LOCAL ? "ws://localhost:10000" : PROD_SERVER_URL);

export const HEALTH_URL = validOverride
  ? validOverride.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://") + "/health"
  : IS_LOCAL
    ? "http://localhost:10000/health"
    : PROD_HEALTH_URL;

export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_HEIGHT = 1.8;

export const MODE_INFO = {
  "1v1": { id: "1v1", label: "1v1 DUEL", target: 10, desc: "First to 10 kills · 3 min" },
  tdm: { id: "tdm", label: "TEAM DEATHMATCH", target: 30, desc: "4v4 Teams · First to 30 · 5 min" },
  ffa: { id: "ffa", label: "SOLO FFA", target: 15, desc: "Free-For-All · First to 15 · 5 min" },
};

export const WEAPONS = {
  ar: {
    id: "ar",
    slot: 1,
    name: "VX-47 AR",
    shortName: "AR",
    magSize: 30,
    fireRate: 0.105,
    reloadTime: 1.75,
    spread: 0.012,
    recoilPitch: 0.014,
    recoilKick: 0.075,
    automatic: true,
    fovZoom: 72,
    tracerColor: 0xffd166,
    muzzleColor: 0xffa834,
  },
  shotgun: {
    id: "shotgun",
    slot: 2,
    name: "M88 BREACHER",
    shortName: "SG",
    magSize: 6,
    fireRate: 0.78,
    reloadTime: 2.1,
    spread: 0.072,
    recoilPitch: 0.052,
    recoilKick: 0.19,
    automatic: false,
    fovZoom: 78,
    tracerColor: 0xff9f43,
    muzzleColor: 0xff7b29,
  },
  sniper: {
    id: "sniper",
    slot: 3,
    name: "SR-9 SPECTRE",
    shortName: "SR",
    magSize: 5,
    fireRate: 1.15,
    reloadTime: 2.35,
    spread: 0.0018,
    recoilPitch: 0.078,
    recoilKick: 0.24,
    automatic: false,
    fovZoom: 68,
    tracerColor: 0x00f0ff,
    muzzleColor: 0x80f7ff,
  },
};

export const WEAPON_ORDER = ["ar", "shotgun", "sniper"];

export const QUALITY_PRESETS = {
  low: {
    label: "LOW",
    pixelRatio: 0.75,
    shadows: false,
    shadowMapSize: 512,
    pbr: false,
    toneMapping: false,
    muzzleLight: false,
    tracers: true,
    antialias: false,
  },
  medium: {
    label: "MEDIUM",
    pixelRatio: 1.0,
    shadows: true,
    shadowMapSize: 1024,
    pbr: true,
    toneMapping: true,
    muzzleLight: true,
    tracers: true,
    antialias: true,
  },
  high: {
    label: "HIGH",
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    shadows: true,
    shadowMapSize: 2048,
    pbr: true,
    toneMapping: true,
    muzzleLight: true,
    tracers: true,
    antialias: true,
  },
};
