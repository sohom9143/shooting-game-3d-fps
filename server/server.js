"use strict";

const http = require("http");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const { WebSocketServer } = require("ws");
const { RoomManager, MODE_CONFIGS } = require("./rooms");

const PORT = Number(process.env.PORT) || 10000;
const TICK_RATE_HZ = 20;
const TICK_MS = 1000 / TICK_RATE_HZ; // 50ms authoritative loop
const HEARTBEAT_MS = 30000; // 30s WebSocket ping/pong heartbeat

const app = express();
app.use(cors());
app.use(express.json({ limit: "16kb" }));

const roomManager = new RoomManager();

app.get("/", (_req, res) => {
  res.json({
    service: "Apex Strike Authoritative FPS Server",
    status: "ok",
    tickRate: TICK_RATE_HZ,
    modes: Object.keys(MODE_CONFIGS),
    rooms: roomManager.getRoomCount(),
    players: roomManager.getPlayerCount(),
  });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    rooms: roomManager.getRoomCount(),
    players: roomManager.getPlayerCount(),
  });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 4096 });

function sanitizeName(raw) {
  if (typeof raw !== "string") return "OPERATOR";
  const cleaned = raw.replace(/[^a-zA-Z0-9 _\-]/g, "").trim().slice(0, 16);
  return cleaned || "OPERATOR";
}

function sendJson(ws, payload) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

wss.on("connection", (ws) => {
  const playerId = crypto.randomUUID().slice(0, 8);
  ws.playerId = playerId;
  ws.isAlive = true;

  ws.on("pong", () => {
    ws.isAlive = true;
  });

  sendJson(ws, {
    type: "welcome",
    playerId,
    serverTime: Date.now(),
    tickRate: TICK_RATE_HZ,
  });

  ws.on("message", (raw) => {
    ws.isAlive = true;
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!data || typeof data !== "object") return;

    switch (data.type) {
      case "ping": {
        sendJson(ws, { type: "pong", t: data.t, st: Date.now() });
        break;
      }

      case "join": {
        const name = sanitizeName(data.name);
        const mode = typeof data.mode === "string" ? data.mode.toLowerCase() : "ffa";
        const code = typeof data.roomCode === "string" ? data.roomCode : "";
        const result = roomManager.joinRoom(playerId, name, mode, code, ws);
        if (result.error) {
          sendJson(ws, { type: "error", message: result.error });
        }
        break;
      }

      case "input": {
        roomManager.handleInput(playerId, data);
        break;
      }

      case "leave": {
        roomManager.leaveRoom(playerId);
        sendJson(ws, { type: "left" });
        break;
      }

      case "rematch": {
        roomManager.requestRematch(playerId);
        break;
      }

      default:
        break;
    }
  });

  ws.on("close", () => {
    roomManager.leaveRoom(playerId);
  });

  ws.on("error", () => {
    roomManager.leaveRoom(playerId);
  });
});

// Authoritative 20 Hz simulation loop
let lastTick = Date.now();
const simInterval = setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  roomManager.tickAll(dt);
}, TICK_MS);

// 30-second WebSocket ping/pong heartbeat so idle sockets never drop silently
const heartbeatInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      roomManager.leaveRoom(ws.playerId);
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, HEARTBEAT_MS);

wss.on("close", () => {
  clearInterval(simInterval);
  clearInterval(heartbeatInterval);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Apex Strike server listening on port ${PORT} (${TICK_RATE_HZ} Hz tick)`);
});
