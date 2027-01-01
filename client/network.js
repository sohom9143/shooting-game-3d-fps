/**
 * WebSocket Networking Client with Render Free-Tier Cold-Start Handling.
 * Handles auto-retry, ping/pong latency measurement (ms), and event routing.
 */
import { SERVER_URL, HEALTH_URL } from "./config.js";

export class NetworkClient {
  constructor(handlers = {}) {
    this.url = SERVER_URL;
    this.healthUrl = HEALTH_URL;
    this.handlers = handlers;
    this.ws = null;
    this.connected = false;
    this.connecting = false;
    this.playerId = null;
    this.pingMs = 0;
    this.pingInterval = null;
    this.retryTimer = null;
    this.shouldConnect = false;
    this.retryAttempt = 0;
    this.connectStartedAt = 0;
    this.pendingJoin = null;
  }

  async wakeServer() {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(this.healthUrl, {
        method: "GET",
        mode: "cors",
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (this.handlers.onServerHealth) {
          this.handlers.onServerHealth("online", data);
        }
        return true;
      }
    } catch {
      // Server may be sleeping on Render Free tier
    }
    if (this.handlers.onServerHealth) {
      this.handlers.onServerHealth("waking", null);
    }
    return false;
  }

  connectAndJoin(joinPayload) {
    this.pendingJoin = joinPayload;
    this.shouldConnect = true;
    this.retryAttempt = 0;
    this.connectStartedAt = Date.now();

    if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: "join", ...joinPayload });
      return;
    }
    this._openSocket();
  }

  _openSocket() {
    if (!this.shouldConnect) return;
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.onmessage = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }

    this.connecting = true;
    this.retryAttempt++;
    const elapsed = Math.floor((Date.now() - this.connectStartedAt) / 1000);
    if (this.handlers.onStatus) {
      this.handlers.onStatus(
        "Connecting to Game Server…",
        elapsed > 3
          ? `Free server wake-up may take ~45–60s (attempt ${this.retryAttempt}, ${elapsed}s)`
          : "Free server wake-up may take ~45–60s"
      );
    }

    let ws;
    try {
      ws = new WebSocket(this.url);
    } catch (err) {
      this._scheduleRetry("Invalid server URL configured in config.js");
      return;
    }

    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.connecting = false;
      this.retryAttempt = 0;
      this._startPingLoop();
      if (this.pendingJoin) {
        this.send({ type: "join", ...this.pendingJoin });
      }
      if (this.handlers.onConnect) this.handlers.onConnect();
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "welcome") {
        this.playerId = msg.playerId;
      } else if (msg.type === "pong") {
        const rtt = Math.max(0, Math.round(performance.now() - Number(msg.t || 0)));
        this.pingMs = rtt;
        if (this.handlers.onPing) this.handlers.onPing(rtt);
        return;
      }

      if (this.handlers.onMessage) {
        this.handlers.onMessage(msg);
      }
    };

    ws.onerror = () => {
      // onclose fires right after onerror
    };

    ws.onclose = () => {
      const wasConnected = this.connected;
      this.connected = false;
      this.connecting = false;
      this._stopPingLoop();

      if (this.shouldConnect) {
        if (wasConnected && this.handlers.onDisconnect) {
          this.handlers.onDisconnect();
        }
        this._scheduleRetry();
      }
    };
  }

  _scheduleRetry(customMsg) {
    if (!this.shouldConnect) return;
    clearTimeout(this.retryTimer);
    const delay = Math.min(4000, 1200 + this.retryAttempt * 500);
    const elapsed = Math.floor((Date.now() - this.connectStartedAt) / 1000);
    if (this.handlers.onStatus) {
      this.handlers.onStatus(
        "Connecting to Game Server…",
        customMsg || `Free server wake-up may take ~45–60s (retrying · ${elapsed}s)`
      );
    }
    if (this.retryAttempt === 1 || this.retryAttempt % 3 === 0) {
      this.wakeServer();
    }

    this.retryTimer = setTimeout(() => {
      this._openSocket();
    }, delay);
  }

  _startPingLoop() {
    this._stopPingLoop();
    const doPing = () => {
      if (this.connected) {
        this.send({ type: "ping", t: performance.now() });
      }
    };
    doPing();
    this.pingInterval = setInterval(doPing, 2000);
  }

  _stopPingLoop() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  leaveRoom() {
    this.pendingJoin = null;
    this.send({ type: "leave" });
  }

  disconnect() {
    this.shouldConnect = false;
    this.pendingJoin = null;
    clearTimeout(this.retryTimer);
    this._stopPingLoop();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.connected = false;
    this.connecting = false;
  }
}
