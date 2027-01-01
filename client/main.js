/**
 * APEX STRIKE — Main 3D WebGL Game Client.
 * Uses Three.js ES Module CDN + procedural PBR textures + authoritative 20 Hz server sync.
 */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import {
  PLAYER_EYE_HEIGHT,
  WEAPONS,
  QUALITY_PRESETS,
  MODE_INFO,
} from "./config.js";
import { createTexturePack } from "./textures.js";
import { buildArena } from "./mapBuilder.js";
import { SoundEngine } from "./audio.js";
import { Controls } from "./controls.js";
import { NetworkClient } from "./network.js";

// ================= DOM REFERENCES =================
const canvas = document.getElementById("game-canvas");
const lobbyOverlay = document.getElementById("lobby-overlay");
const connectingOverlay = document.getElementById("connecting-overlay");
const connectTitle = document.getElementById("connect-title");
const connectSub = document.getElementById("connect-sub");
const cancelConnectBtn = document.getElementById("cancel-connect-btn");
const lobbyError = document.getElementById("lobby-error");
const serverStatusPill = document.getElementById("server-status-pill");

const playerNameInput = document.getElementById("player-name");
const roomCodeInput = document.getElementById("room-code");
const playBtn = document.getElementById("play-btn");
const modeCards = document.querySelectorAll(".mode-card");
const lobbyQualityBtns = document.querySelectorAll("#lobby-quality button");
const pauseQualityBtns = document.querySelectorAll("#pause-quality button");

const hud = document.getElementById("hud");
const hudRedWrap = document.getElementById("hud-red-wrap");
const hudBlueWrap = document.getElementById("hud-blue-wrap");
const hudRedScore = document.getElementById("hud-red-score");
const hudBlueScore = document.getElementById("hud-blue-score");
const hudTimer = document.getElementById("hud-timer");
const hudStateLabel = document.getElementById("hud-state-label");
const hudRoomCode = document.getElementById("hud-room-code");
const hudPing = document.getElementById("hud-ping");
const hudMenuBtn = document.getElementById("hud-menu-btn");
const hudHpText = document.getElementById("hud-hp-text");
const hudHpFill = document.getElementById("hud-hp-fill");
const hudTeamBadge = document.getElementById("hud-team-badge");
const hudWeaponName = document.getElementById("hud-weapon-name");
const hudAmmo = document.getElementById("hud-ammo");
const hudReserve = document.getElementById("hud-reserve");
const weaponSlotEls = document.querySelectorAll(".w-slot");

const crosshairEl = document.getElementById("crosshair");
const hitMarkerEl = document.getElementById("hit-marker");
const reloadBanner = document.getElementById("reload-banner");
const killFeedEl = document.getElementById("kill-feed");
const damageFlashEl = document.getElementById("damage-flash");
const hurtVignetteEl = document.getElementById("hurt-vignette");

const respawnOverlay = document.getElementById("respawn-overlay");
const respawnKillerEl = document.getElementById("respawn-killer");
const respawnTimerEl = document.getElementById("respawn-timer");

const pauseOverlay = document.getElementById("pause-overlay");
const resumeBtn = document.getElementById("resume-btn");
const leaveBtn = document.getElementById("leave-btn");

const scoreboardOverlay = document.getElementById("scoreboard-overlay");
const boardModeTitle = document.getElementById("board-mode-title");
const boardRoomTitle = document.getElementById("board-room-title");
const boardBody = document.getElementById("board-body");

const matchEndOverlay = document.getElementById("matchend-overlay");
const endResultEl = document.getElementById("end-result");
const endWinnerSubEl = document.getElementById("end-winner-sub");
const endBoardBody = document.getElementById("end-board-body");
const rematchBtn = document.getElementById("rematch-btn");
const endLobbyBtn = document.getElementById("end-lobby-btn");

// ================= APP STATE =================
let selectedMode = "tdm";
let selectedQuality = localStorage.getItem("apex_quality") || (
  "ontouchstart" in window || navigator.maxTouchPoints > 0 ? "medium" : "high"
);
let screenState = "lobby"; // 'lobby' | 'connecting' | 'playing' | 'paused' | 'ended'
let roomCode = "";
let roomMode = "tdm";
let myPlayerId = null;
let myTeam = "ffa";
let lastSnapshot = null;
let lastKillerName = "";

let inputSeq = 0;
let lastInputSendTime = 0;
const INPUT_INTERVAL_MS = 50; // 20 Hz matched to server

// Local player interpolated render state
const localRender = { x: 0, y: 0, z: 0, initialized: false };
const localTarget = { x: 0, y: 0, z: 0, hp: 100, alive: true, ammo: 30, reserve: 120, reloading: false, sprinting: false, respawnTimer: 0 };

// Remote player meshes & interpolation targets
const remotePlayers = new Map(); // id -> { group, legs, body, head, visor, gun, hpFill, target, current, animTime, team, name }

// Visual FX
const tracers = []; // { line, life, maxLife }
const sparks = []; // { mesh, vel, life, maxLife }
let hitMarkerTimer = 0;
let damageFlashTimer = 0;
let recoilKick = 0;
let muzzleFlashTimer = 0;
let weaponBobTime = 0;
let footstepTimer = 0;
let reloadAnimTimer = 0;
let reloadAnimDuration = 1;
let localFireCooldown = 0;
let lobbyOrbitAngle = 0;
let prevShotHeld = false;

// Restore saved name
const savedName = localStorage.getItem("apex_callsign");
if (savedName) playerNameInput.value = savedName;

// ================= THREE.JS SETUP =================
const sound = new SoundEngine();
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: QUALITY_PRESETS[selectedQuality]?.antialias ?? true,
  powerPreference: "high-performance",
});
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 280);
camera.rotation.order = "YXZ";
scene.add(camera);

const textures = createTexturePack(THREE);
let arenaHandle = null;

function applyQuality(qKey) {
  const q = QUALITY_PRESETS[qKey] || QUALITY_PRESETS.high;
  selectedQuality = qKey;
  localStorage.setItem("apex_quality", qKey);

  // Sync UI toggle buttons
  for (const grp of [lobbyQualityBtns, pauseQualityBtns]) {
    grp.forEach((btn) => btn.classList.toggle("selected", btn.dataset.quality === qKey));
  }

  renderer.setPixelRatio(q.pixelRatio);
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (q.toneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  } else {
    renderer.toneMapping = THREE.NoToneMapping;
  }

  // Rebuild arena so materials & shadows reflect chosen quality cleanly
  if (arenaHandle) {
    scene.remove(arenaHandle.group);
    scene.remove(arenaHandle.sunLight);
    scene.remove(arenaHandle.hemiLight);
  }
  arenaHandle = buildArena(THREE, scene, textures, q);

  if (muzzlePointLight) {
    muzzlePointLight.visible = q.muzzleLight && muzzleFlashTimer > 0;
  }
}

// ================= FIRST-PERSON VIEWMODEL =================
const viewmodelRoot = new THREE.Group();
camera.add(viewmodelRoot);

const muzzlePointLight = new THREE.PointLight(0xffb347, 0, 12);
muzzlePointLight.position.set(0.18, -0.06, -1.05);
viewmodelRoot.add(muzzlePointLight);

function buildWeaponViewmodels() {
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.38, metalness: 0.78 });
  const gunBody = new THREE.MeshStandardMaterial({ color: 0x2f3947, roughness: 0.48, metalness: 0.55 });
  const accentCyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const accentGold = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xffe49a,
    transparent: true,
    opacity: 0.92,
  });

  const makeMuzzle = (zPos, scale = 1) => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.055 * scale, 0), muzzleMat);
    core.scale.set(1, 1, 2.2);
    g.add(core);
    g.position.set(0, 0.025, zPos);
    g.visible = false;
    return g;
  };

  // Assault Rifle (VX-47 AR)
  const ar = new THREE.Group();
  const arRec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.46), gunBody);
  const arBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), darkMetal);
  arBarrel.rotation.x = Math.PI / 2;
  arBarrel.position.set(0, 0.02, -0.34);
  const arRail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.38), darkMetal);
  arRail.position.set(0, 0.055, -0.02);
  const arSightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.042, 0.07), darkMetal);
  arSightFrame.position.set(0, 0.082, 0.02);
  const arDot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), accentCyan);
  arDot.position.set(0, 0.084, 0.0);
  const arMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.085), darkMetal);
  arMag.position.set(0, -0.1, -0.06);
  arMag.rotation.x = 0.22;
  const arStrip = new THREE.Mesh(new THREE.BoxGeometry(0.079, 0.01, 0.28), accentCyan);
  arStrip.position.set(0, 0.01, -0.04);
  const arMuzzle = makeMuzzle(-0.56, 1.0);
  ar.add(arRec, arBarrel, arRail, arSightFrame, arDot, arMag, arStrip, arMuzzle);
  ar.userData.muzzle = arMuzzle;

  // Shotgun (M88 BREACHER)
  const sg = new THREE.Group();
  const sgRec = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.105, 0.44), gunBody);
  const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 10), darkMetal);
  sgBarrel.rotation.x = Math.PI / 2;
  sgBarrel.position.set(0, 0.025, -0.34);
  const sgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.38, 10), darkMetal);
  sgTube.rotation.x = Math.PI / 2;
  sgTube.position.set(0, -0.022, -0.3);
  const sgPump = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.068, 0.16), accentGold);
  sgPump.position.set(0, -0.024, -0.25);
  const sgMuzzle = makeMuzzle(-0.62, 1.55);
  sg.add(sgRec, sgBarrel, sgTube, sgPump, sgMuzzle);
  sg.userData.muzzle = sgMuzzle;

  // Sniper (SR-9 SPECTRE)
  const sr = new THREE.Group();
  const srRec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.56), darkMetal);
  const srBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.68, 10), darkMetal);
  srBarrel.rotation.x = Math.PI / 2;
  srBarrel.position.set(0, 0.018, -0.52);
  const srScope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.28, 12), gunBody);
  srScope.rotation.x = Math.PI / 2;
  srScope.position.set(0, 0.09, -0.02);
  const srLens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 12), accentCyan);
  srLens.rotation.x = Math.PI / 2;
  srLens.position.set(0, 0.09, 0.125);
  const srStripe = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.36), accentCyan);
  srStripe.position.set(0, 0.0, -0.14);
  const srMuzzle = makeMuzzle(-0.92, 1.35);
  sr.add(srRec, srBarrel, srScope, srLens, srStripe, srMuzzle);
  sr.userData.muzzle = srMuzzle;

  const models = { ar, shotgun: sg, sniper: sr };
  for (const [id, m] of Object.entries(models)) {
    m.visible = id === "ar";
    viewmodelRoot.add(m);
  }
  return models;
}

const weaponModels = buildWeaponViewmodels();
let activeWeaponId = "ar";
viewmodelRoot.position.set(0.24, -0.22, -0.44);

function updateActiveViewmodel(wId) {
  activeWeaponId = wId;
  for (const [id, m] of Object.entries(weaponModels)) {
    m.visible = id === wId;
  }
  const w = WEAPONS[wId] || WEAPONS.ar;
  hudWeaponName.textContent = w.name;
  weaponSlotEls.forEach((el) => el.classList.toggle("active", el.dataset.slot === wId));
}

// ================= REMOTE PLAYER MODELS =================
function makeNameplateSprite(name, team) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "rgba(8, 12, 20, 0.72)";
  ctx.fillRect(16, 10, 224, 44);
  ctx.strokeStyle = team === "red" ? "#ff3b5c" : team === "blue" ? "#2d9cff" : "#00e5ff";
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 10, 224, 44);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.34, 1);
  sprite.position.set(0, 2.22, 0);
  return sprite;
}

function createRemotePlayerMesh(player) {
  const g = new THREE.Group();
  const teamColor =
    player.team === "red" ? 0xff3b5c : player.team === "blue" ? 0x2d9cff : 0xf5a623;
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x2a313d,
    roughness: 0.7,
    metalness: 0.2,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.45,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshBasicMaterial({
    color: player.team === "red" ? 0xff7088 : player.team === "blue" ? 0x70d4ff : 0xffe066,
  });

  // Articulated legs
  const legGeo = new THREE.BoxGeometry(0.2, 0.68, 0.22);
  const legL = new THREE.Mesh(legGeo, suitMat);
  legL.position.set(-0.14, 0.34, 0);
  const legR = new THREE.Mesh(legGeo, suitMat);
  legR.position.set(0.14, 0.34, 0);
  g.add(legL, legR);

  // Torso armored vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.68, 0.36), armorMat);
  torso.position.set(0, 1.02, 0);
  g.add(torso);

  // Shoulder pads
  const padGeo = new THREE.BoxGeometry(0.16, 0.18, 0.3);
  const padL = new THREE.Mesh(padGeo, suitMat);
  padL.position.set(-0.36, 1.24, 0);
  const padR = new THREE.Mesh(padGeo, suitMat);
  padR.position.set(0.36, 1.24, 0);
  g.add(padL, padR);

  // Head + forward visor (facing -Z to match server yaw convention)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), suitMat);
  head.position.set(0, 1.6, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.06), visorMat);
  visor.position.set(0, 1.62, -0.19);
  g.add(head, visor);

  // Enemy weapon silhouette pointing -Z
  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.12, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.7, roughness: 0.4 })
  );
  gun.position.set(0.32, 1.08, -0.34);
  g.add(gun);

  const label = makeNameplateSprite(player.name, player.team);
  g.add(label);

  // Shadows
  g.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  g.position.set(player.x, player.y, player.z);
  g.rotation.y = player.yaw;
  scene.add(g);

  return {
    group: g,
    legL,
    legR,
    gun,
    team: player.team,
    name: player.name,
    target: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, alive: player.alive },
    current: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch },
    animTime: 0,
  };
}

function clearRemotePlayers() {
  for (const rp of remotePlayers.values()) {
    scene.remove(rp.group);
  }
  remotePlayers.clear();
}

// ================= FX: TRACERS & SPARKS =================
function spawnTracer(start, end, color = 0xffd166) {
  const geo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(start[0], start[1], start[2]),
    new THREE.Vector3(end[0], end[1], end[2]),
  ]);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
  });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.1, maxLife: 0.1 });
}

function spawnImpactSparks(pos, count = 4) {
  const geo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd880 });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    scene.add(m);
    sparks.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 7,
        1.5 + Math.random() * 5,
        (Math.random() - 0.5) * 7
      ),
      life: 0.24 + Math.random() * 0.14,
      maxLife: 0.35,
    });
  }
}

function triggerHitMarker(headshot, killed) {
  hitMarkerTimer = killed ? 0.24 : 0.16;
  hitMarkerEl.classList.remove("hidden", "headshot", "kill");
  if (killed) hitMarkerEl.classList.add("kill");
  else if (headshot) hitMarkerEl.classList.add("headshot");
}

function addKillFeedEntry(msg) {
  const item = document.createElement("div");
  item.className = "kf-item" + (msg.headshot ? " hs" : "");

  const kClass =
    msg.killerTeam === "red" ? "kf-red" : msg.killerTeam === "blue" ? "kf-blue" : "kf-ffa";
  const vClass =
    msg.victimTeam === "red" ? "kf-red" : msg.victimTeam === "blue" ? "kf-blue" : "kf-ffa";
  const wShort = (WEAPONS[msg.weapon]?.shortName || msg.weapon || "GUN").toUpperCase();
  const hsTag = msg.headshot ? " [HS]" : "";

  const kSpan = document.createElement("span");
  kSpan.className = kClass;
  kSpan.textContent = msg.killerName;

  const wSpan = document.createElement("span");
  wSpan.className = "kf-weapon";
  wSpan.textContent = wShort + hsTag;

  const vSpan = document.createElement("span");
  vSpan.className = vClass;
  vSpan.textContent = msg.victimName;

  item.append(kSpan, wSpan, vSpan);
  killFeedEl.prepend(item);

  while (killFeedEl.children.length > 5) {
    killFeedEl.lastChild.remove();
  }

  setTimeout(() => {
    item.remove();
  }, 6000);
}

// ================= CONTROLS & NETWORK =================
const controls = new Controls(canvas, {
  onWeaponSwitch: (wId) => {
    updateActiveViewmodel(wId);
    reloadAnimTimer = 0;
    sound.playSwitch();
  },
  onReload: () => {
    const w = WEAPONS[activeWeaponId] || WEAPONS.ar;
    if (!localTarget.reloading && localTarget.ammo < w.magSize && localTarget.reserve > 0) {
      sound.playReload(w.reloadTime);
      reloadAnimDuration = w.reloadTime;
      reloadAnimTimer = w.reloadTime;
    }
  },
  onPause: () => {
    if (screenState === "playing") {
      screenState = "paused";
      controls.setActive(false);
      pauseOverlay.classList.remove("hidden");
    }
  },
  onScoreboard: (show) => {
    if (screenState === "playing") {
      scoreboardOverlay.classList.toggle("hidden", !show);
      if (show) renderScoreboard();
    }
  },
});

const network = new NetworkClient({
  onServerHealth: (status, data) => {
    if (!serverStatusPill) return;
    if (status === "online") {
      const count = typeof data?.players === "number" ? ` · ${data.players} online` : "";
      serverStatusPill.textContent = `● Server Online${count}`;
      serverStatusPill.className = "server-status online";
    } else {
      serverStatusPill.textContent = "◐ Waking free server (~45s)…";
      serverStatusPill.className = "server-status waking";
    }
  },
  onStatus: (title, sub) => {
    connectTitle.textContent = title;
    connectSub.textContent = sub;
  },
  onPing: (ms) => {
    hudPing.textContent = `${ms} ms`;
    hudPing.style.color = ms < 80 ? "#38f2a0" : ms < 160 ? "#ffc43d" : "#ff6b84";
  },
  onDisconnect: () => {
    if (screenState === "playing" || screenState === "paused") {
      showConnecting("Reconnecting to Game Server…", "Connection lost — attempting auto-recovery");
    }
  },
  onMessage: handleServerMessage,
});

function showConnecting(title, sub) {
  screenState = "connecting";
  lobbyOverlay.classList.add("hidden");
  hud.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  matchEndOverlay.classList.add("hidden");
  respawnOverlay.classList.add("hidden");
  connectingOverlay.classList.remove("hidden");
  connectTitle.textContent = title;
  connectSub.textContent = sub;
  controls.setActive(false);
}

function returnToLobby(errMsg = "") {
  screenState = "lobby";
  network.disconnect();
  controls.setActive(false);
  clearRemotePlayers();
  viewmodelRoot.visible = false;
  lastSnapshot = null;
  localRender.initialized = false;

  hud.classList.add("hidden");
  connectingOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  scoreboardOverlay.classList.add("hidden");
  matchEndOverlay.classList.add("hidden");
  respawnOverlay.classList.add("hidden");
  hurtVignetteEl.classList.add("hidden");
  lobbyOverlay.classList.remove("hidden");

  if (errMsg) {
    lobbyError.textContent = errMsg;
    lobbyError.classList.remove("hidden");
  } else {
    lobbyError.classList.add("hidden");
  }
}

function formatTimer(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function renderScoreboard() {
  if (!lastSnapshot) return;
  boardModeTitle.textContent = MODE_INFO[roomMode]?.label || roomMode.toUpperCase();
  boardRoomTitle.textContent = `ROOM ${roomCode}`;

  const sorted = [...lastSnapshot.players].sort(
    (a, b) => b.kills - a.kills || a.deaths - b.deaths
  );
  boardBody.innerHTML = "";
  for (const p of sorted) {
    const tr = document.createElement("tr");
    if (p.id === myPlayerId) tr.className = "me";
    const kd = (p.kills / Math.max(1, p.deaths)).toFixed(2);
    const teamLabel = p.team === "ffa" ? "SOLO" : p.team.toUpperCase();
    const tColor = p.team === "red" ? "#ff6b84" : p.team === "blue" ? "#5eb3ff" : "#00e5ff";

    const tdName = document.createElement("td");
    tdName.textContent = p.name;
    const tdTeam = document.createElement("td");
    tdTeam.textContent = teamLabel;
    tdTeam.style.color = tColor;
    const tdK = document.createElement("td");
    tdK.textContent = String(p.kills);
    const tdD = document.createElement("td");
    tdD.textContent = String(p.deaths);
    const tdKD = document.createElement("td");
    tdKD.textContent = kd;

    tr.append(tdName, tdTeam, tdK, tdD, tdKD);
    boardBody.appendChild(tr);
  }
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case "error": {
      returnToLobby(msg.message || "Could not join room.");
      break;
    }

    case "joined": {
      myPlayerId = msg.playerId;
      roomCode = msg.roomCode;
      roomMode = msg.mode;
      myTeam = msg.team;
      hudRoomCode.textContent = `ROOM ${roomCode}`;
      hudTeamBadge.textContent = myTeam === "ffa" ? "SOLO" : `${myTeam.toUpperCase()} TEAM`;
      hudTeamBadge.style.color =
        myTeam === "red" ? "#ff6b84" : myTeam === "blue" ? "#5eb3ff" : "#00e5ff";

      const isTeam = roomMode === "tdm";
      hudRedWrap.style.display = isTeam ? "flex" : "none";
      hudBlueWrap.style.display = isTeam ? "flex" : "none";

      connectingOverlay.classList.add("hidden");
      lobbyOverlay.classList.add("hidden");
      matchEndOverlay.classList.add("hidden");
      pauseOverlay.classList.add("hidden");
      hud.classList.remove("hidden");
      viewmodelRoot.visible = true;
      screenState = "playing";
      controls.setActive(true);
      controls.requestPointerLock();
      break;
    }

    case "state": {
      lastSnapshot = msg;
      updateFromSnapshot(msg);
      break;
    }

    case "shot": {
      const w = WEAPONS[msg.weapon] || WEAPONS.ar;
      const isMe = msg.id === myPlayerId;
      if (isMe) {
        sound.playShot(msg.weapon, 0);
        recoilKick = Math.min(0.28, recoilKick + w.recoilKick);
        controls.addRecoil(w.recoilPitch * (0.85 + Math.random() * 0.3));
        muzzleFlashTimer = 0.055;
      } else {
        const dx = msg.origin[0] - localRender.x;
        const dy = msg.origin[1] - (localRender.y + PLAYER_EYE_HEIGHT);
        const dz = msg.origin[2] - localRender.z;
        const dist = Math.hypot(dx, dy, dz);
        sound.playShot(msg.weapon, dist);
      }

      if (QUALITY_PRESETS[selectedQuality]?.tracers && Array.isArray(msg.hits)) {
        // Compute slight muzzle offset for local shots so tracers come out of barrel
        const start = isMe
          ? [
              camera.position.x + Math.cos(controls.yaw) * 0.14,
              camera.position.y - 0.12,
              camera.position.z - Math.sin(controls.yaw) * 0.14,
            ]
          : msg.origin;

        for (const end of msg.hits) {
          spawnTracer(start, end, w.tracerColor);
          if (!isMe || msg.weapon !== "shotgun") {
            spawnImpactSparks(end, msg.weapon === "sniper" ? 6 : 3);
          }
        }
      }
      break;
    }

    case "reload": {
      const dur = Number(msg.duration) || 1.7;
      reloadAnimDuration = dur;
      reloadAnimTimer = dur;
      sound.playReload(dur);
      break;
    }

    case "hit": {
      triggerHitMarker(msg.headshot, msg.killed);
      sound.playHitMarker(msg.headshot);
      if (msg.killed) sound.playKill(msg.headshot);
      break;
    }

    case "damaged": {
      damageFlashTimer = 0.28;
      damageFlashEl.classList.add("show");
      sound.playDamaged();
      break;
    }

    case "kill": {
      addKillFeedEntry(msg);
      if (msg.victimId === myPlayerId) {
        lastKillerName = msg.killerName;
        sound.playDeath();
      }
      break;
    }

    case "matchStart": {
      matchEndOverlay.classList.add("hidden");
      respawnOverlay.classList.add("hidden");
      killFeedEl.innerHTML = "";
      localRender.initialized = false;
      if (screenState === "ended") {
        screenState = "playing";
        controls.setActive(true);
        controls.requestPointerLock();
      }
      break;
    }

    case "matchEnd": {
      showMatchEnd(msg);
      break;
    }
  }
}

function updateFromSnapshot(msg) {
  hudTimer.textContent = formatTimer(msg.timeRemaining);
  hudStateLabel.textContent =
    msg.roomState === "waiting" ? "WAITING FOR PLAYERS" : msg.roomState === "ended" ? "FINISHED" : "MATCH";

  if (msg.mode === "tdm") {
    hudRedScore.textContent = String(msg.scores.red || 0);
    hudBlueScore.textContent = String(msg.scores.blue || 0);
  }

  const seenIds = new Set();

  for (const p of msg.players) {
    if (p.id === myPlayerId) {
      const wasDead = !localTarget.alive;
      localTarget.x = p.x;
      localTarget.y = p.y;
      localTarget.z = p.z;
      localTarget.hp = p.hp;
      localTarget.alive = p.alive;
      localTarget.ammo = p.ammo;
      localTarget.reserve = p.reserveAmmo;
      localTarget.reloading = p.reloading;
      localTarget.sprinting = p.sprinting;
      localTarget.respawnTimer = p.respawnTimer;

      // Sync camera angles strictly on initial spawn or respawn
      if (!localRender.initialized || (wasDead && p.alive)) {
        localRender.x = p.x;
        localRender.y = p.y;
        localRender.z = p.z;
        localRender.initialized = true;
        controls.setAngles(p.yaw, p.pitch);
      }

      // HUD update
      hudHpText.textContent = String(Math.max(0, Math.round(p.hp)));
      const hpPct = Math.max(0, Math.min(100, p.hp));
      hudHpFill.style.width = `${hpPct}%`;
      hudHpFill.classList.toggle("low", hpPct <= 30);
      hurtVignetteEl.classList.toggle("hidden", !(p.alive && hpPct <= 35));

      hudAmmo.textContent = String(p.ammo);
      hudReserve.textContent = String(p.reserveAmmo);
      reloadBanner.classList.toggle("hidden", !p.reloading);

      if (!p.alive && screenState === "playing") {
        respawnOverlay.classList.remove("hidden");
        respawnKillerEl.textContent = lastKillerName ? `Eliminated by ${lastKillerName}` : "";
        respawnTimerEl.textContent = p.respawnTimer.toFixed(1);
        viewmodelRoot.visible = false;
      } else {
        respawnOverlay.classList.add("hidden");
        viewmodelRoot.visible = screenState === "playing" || screenState === "paused";
      }
    } else {
      seenIds.add(p.id);
      let rp = remotePlayers.get(p.id);
      if (!rp) {
        rp = createRemotePlayerMesh(p);
        remotePlayers.set(p.id, rp);
      }
      rp.target.x = p.x;
      rp.target.y = p.y;
      rp.target.z = p.z;
      rp.target.yaw = p.yaw;
      rp.target.pitch = p.pitch;
      rp.target.alive = p.alive;
      rp.group.visible = p.alive;
    }
  }

  // Remove disconnected remote players
  for (const [id, rp] of remotePlayers.entries()) {
    if (!seenIds.has(id)) {
      scene.remove(rp.group);
      remotePlayers.delete(id);
    }
  }

  if (!scoreboardOverlay.classList.contains("hidden")) {
    renderScoreboard();
  }
}

function showMatchEnd(msg) {
  screenState = "ended";
  controls.setActive(false);
  pauseOverlay.classList.add("hidden");
  respawnOverlay.classList.add("hidden");
  scoreboardOverlay.classList.add("hidden");
  matchEndOverlay.classList.remove("hidden");

  const w = msg.winner || { type: "draw", name: "DRAW" };
  let isWin = false;
  if (w.type === "draw") {
    endResultEl.textContent = "DRAW";
    endResultEl.className = "end-result draw";
    endWinnerSubEl.textContent = "TIED MATCH";
  } else {
    isWin =
      (w.type === "team" && w.team === myTeam) ||
      (w.type === "player" && w.id === myPlayerId);
    endResultEl.textContent = isWin ? "VICTORY" : "DEFEAT";
    endResultEl.className = isWin ? "end-result" : "end-result defeat";
    endWinnerSubEl.textContent = `${w.name} WINS`;
  }

  endBoardBody.innerHTML = "";
  (msg.scoreboard || []).forEach((p, idx) => {
    const tr = document.createElement("tr");
    if (p.id === myPlayerId) tr.className = "me";
    const tLabel = p.team === "ffa" ? "SOLO" : p.team.toUpperCase();
    const cells = [idx + 1, p.name, tLabel, p.kills, p.deaths];
    cells.forEach((val) => {
      const td = document.createElement("td");
      td.textContent = String(val);
      tr.appendChild(td);
    });
    endBoardBody.appendChild(tr);
  });
}

// ================= UI EVENTS =================
modeCards.forEach((card) => {
  card.addEventListener("click", () => {
    sound.unlock();
    selectedMode = card.dataset.mode;
    modeCards.forEach((c) => c.classList.toggle("selected", c === card));
  });
});

for (const grp of [lobbyQualityBtns, pauseQualityBtns]) {
  grp.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      applyQuality(btn.dataset.quality);
    });
  });
}

playBtn.addEventListener("click", () => {
  sound.unlock();
  const rawName = (playerNameInput.value || "").trim().toUpperCase();
  const name = rawName.replace(/[^A-Z0-9 _\-]/g, "").slice(0, 16) || "OPERATOR";
  const code = (roomCodeInput.value || "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

  localStorage.setItem("apex_callsign", name);
  lobbyError.classList.add("hidden");

  showConnecting("Connecting to Game Server…", "Free server wake-up may take ~45–60s");
  network.connectAndJoin({ name, mode: selectedMode, roomCode: code });
});

cancelConnectBtn.addEventListener("click", () => returnToLobby());

resumeBtn.addEventListener("click", () => {
  sound.unlock();
  pauseOverlay.classList.add("hidden");
  screenState = "playing";
  controls.setActive(true);
  controls.requestPointerLock();
});

leaveBtn.addEventListener("click", () => returnToLobby());
hudMenuBtn.addEventListener("click", () => {
  if (screenState === "playing") {
    screenState = "paused";
    controls.setActive(false);
    pauseOverlay.classList.remove("hidden");
  }
});

rematchBtn.addEventListener("click", () => {
  sound.unlock();
  network.send({ type: "rematch" });
  matchEndOverlay.classList.add("hidden");
  screenState = "playing";
  controls.setActive(true);
  controls.requestPointerLock();
});

endLobbyBtn.addEventListener("click", () => returnToLobby());

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================= SHORTEST ANGLE LERP =================
function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// ================= MAIN RENDER & UPDATE LOOP =================
let prevTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  // Send inputs at 20 Hz while active
  if (screenState === "playing" && network.connected && now - lastInputSendTime >= INPUT_INTERVAL_MS) {
    lastInputSendTime = now;
    inputSeq++;
    const inp = controls.getInput(inputSeq);
    network.send(inp);
  }

  // Lobby / connecting cinematic orbiting camera overlooking NEXUS-07
  if (screenState === "lobby" || screenState === "connecting") {
    lobbyOrbitAngle += dt * 0.14;
    camera.position.set(
      Math.cos(lobbyOrbitAngle) * 24,
      11.5,
      Math.sin(lobbyOrbitAngle) * 24
    );
    camera.lookAt(0, 1.8, 0);
    viewmodelRoot.visible = false;
  } else {
    // Smooth local camera follow
    const posLerp = Math.min(1, dt * 16);
    localRender.x += (localTarget.x - localRender.x) * posLerp;
    localRender.y += (localTarget.y - localRender.y) * posLerp;
    localRender.z += (localTarget.z - localRender.z) * posLerp;

    const bobAmp = localTarget.sprinting ? 0.055 : 0.024;
    const isMoving = Math.hypot(
      controls.getInput(inputSeq).moveX,
      controls.getInput(inputSeq).moveZ
    ) > 0.15;

    if (localTarget.alive && isMoving) {
      weaponBobTime += dt * (localTarget.sprinting ? 13 : 8.5);
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        sound.playFootstep(localTarget.sprinting);
        footstepTimer = localTarget.sprinting ? 0.3 : 0.44;
      }
    } else {
      footstepTimer = 0.08;
    }

    const headBobY = isMoving && localTarget.alive ? Math.sin(weaponBobTime) * bobAmp : 0;

    if (localTarget.alive) {
      camera.position.set(
        localRender.x,
        localRender.y + PLAYER_EYE_HEIGHT + headBobY,
        localRender.z
      );
      camera.rotation.y = controls.yaw;
      camera.rotation.x = controls.pitch;
    } else {
      // Gentle elevated death camera
      camera.position.set(localRender.x, localRender.y + 4.8, localRender.z + 3.2);
      camera.lookAt(localRender.x, localRender.y + 1.0, localRender.z);
    }

    // Dynamic crosshair bloom
    const spreadPx =
      7 +
      (isMoving ? (localTarget.sprinting ? 9 : 4) : 0) +
      recoilKick * 55;
    crosshairEl.style.setProperty("--spread", `${spreadPx.toFixed(1)}px`);

    // Weapon viewmodel sway, sprint bob, recoil kick & reload tilt
    recoilKick = Math.max(0, recoilKick - dt * 1.4);
    const swayX = isMoving ? Math.cos(weaponBobTime * 0.5) * 0.018 : Math.sin(now * 0.0016) * 0.004;
    const swayY = isMoving ? Math.abs(Math.sin(weaponBobTime * 0.5)) * 0.018 : Math.cos(now * 0.002) * 0.003;

    let reloadDrop = 0;
    let reloadTilt = 0;
    if (reloadAnimTimer > 0) {
      reloadAnimTimer = Math.max(0, reloadAnimTimer - dt);
      const p = 1 - reloadAnimTimer / Math.max(0.2, reloadAnimDuration);
      reloadDrop = Math.sin(p * Math.PI) * -0.18;
      reloadTilt = Math.sin(p * Math.PI) * 0.55;
    }

    viewmodelRoot.position.set(
      0.24 + swayX,
      -0.22 - swayY + reloadDrop,
      -0.44 + recoilKick * 0.45
    );
    viewmodelRoot.rotation.set(
      recoilKick * 0.42 - reloadTilt,
      reloadTilt * 0.35,
      reloadTilt * 0.25
    );

    // Muzzle flash
    const activeModel = weaponModels[activeWeaponId];
    if (muzzleFlashTimer > 0) {
      muzzleFlashTimer = Math.max(0, muzzleFlashTimer - dt);
      if (activeModel?.userData.muzzle) activeModel.userData.muzzle.visible = true;
      const q = QUALITY_PRESETS[selectedQuality];
      if (q?.muzzleLight) {
        muzzlePointLight.visible = true;
        muzzlePointLight.color.setHex(WEAPONS[activeWeaponId]?.muzzleColor || 0xffa834);
        muzzlePointLight.intensity = 4.2;
      }
    } else {
      if (activeModel?.userData.muzzle) activeModel.userData.muzzle.visible = false;
      muzzlePointLight.intensity = 0;
      muzzlePointLight.visible = false;
    }

    // Immediate client-side dry/visual fire cooldown feel (server still authoritative)
    if (localFireCooldown > 0) localFireCooldown = Math.max(0, localFireCooldown - dt);
    prevShotHeld = controls.mouseDown || controls.touchShoot;
    void prevShotHeld;
  }

  // Smooth interpolation of remote players (60+ FPS over 20 Hz server snapshots)
  const rLerp = Math.min(1, dt * 13);
  for (const rp of remotePlayers.values()) {
    const prevX = rp.current.x;
    const prevZ = rp.current.z;
    rp.current.x += (rp.target.x - rp.current.x) * rLerp;
    rp.current.y += (rp.target.y - rp.current.y) * rLerp;
    rp.current.z += (rp.target.z - rp.current.z) * rLerp;
    rp.current.yaw = lerpAngle(rp.current.yaw, rp.target.yaw, rLerp);

    rp.group.position.set(rp.current.x, rp.current.y, rp.current.z);
    rp.group.rotation.y = rp.current.yaw;

    const speed = Math.hypot(rp.current.x - prevX, rp.current.z - prevZ) / Math.max(0.001, dt);
    if (speed > 0.35) {
      rp.animTime += dt * Math.min(14, speed * 1.9);
      const swing = Math.sin(rp.animTime) * 0.55;
      rp.legL.rotation.x = swing;
      rp.legR.rotation.x = -swing;
    } else {
      rp.legL.rotation.x *= 0.8;
      rp.legR.rotation.x *= 0.8;
    }
  }

  // Update tracers
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i];
    tr.life -= dt;
    if (tr.life <= 0) {
      scene.remove(tr.line);
      tr.line.geometry.dispose();
      tr.line.material.dispose();
      tracers.splice(i, 1);
    } else {
      tr.line.material.opacity = (tr.life / tr.maxLife) * 0.9;
    }
  }

  // Update sparks
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.life -= dt;
    if (sp.life <= 0) {
      scene.remove(sp.mesh);
      sp.mesh.geometry.dispose();
      sp.mesh.material.dispose();
      sparks.splice(i, 1);
    } else {
      sp.vel.y -= 18 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      const s = Math.max(0.1, sp.life / sp.maxLife);
      sp.mesh.scale.setScalar(s);
    }
  }

  // Hit-marker fade
  if (hitMarkerTimer > 0) {
    hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);
    if (hitMarkerTimer <= 0) hitMarkerEl.classList.add("hidden");
  }

  // Damage flash fade
  if (damageFlashTimer > 0) {
    damageFlashTimer = Math.max(0, damageFlashTimer - dt);
    if (damageFlashTimer <= 0) damageFlashEl.classList.remove("show");
  }

  renderer.render(scene, camera);
}

// Initialize & start loop
applyQuality(selectedQuality);
updateActiveViewmodel("ar");
network.wakeServer();
requestAnimationFrame(animate);
