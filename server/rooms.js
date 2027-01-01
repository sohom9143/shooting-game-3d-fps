"use strict";

const {
  PLAYER_CONFIG,
  SPAWNS,
  rayIntersectsAABB,
  raycastWalls,
  resolvePlayerCollision,
} = require("./mapData");
const {
  WEAPONS,
  WEAPON_IDS,
  getWeapon,
  createInitialAmmoMap,
  computeDistanceFalloff,
} = require("./weapons");

const MODE_CONFIGS = {
  "1v1": {
    id: "1v1",
    label: "1v1 DUEL",
    maxPlayers: 2,
    scoreLimit: 10,
    timeLimit: 180, // 3 minutes
    teamBased: false,
  },
  tdm: {
    id: "tdm",
    label: "TEAM DEATHMATCH",
    maxPlayers: 8,
    scoreLimit: 30,
    timeLimit: 300, // 5 minutes
    teamBased: true,
  },
  ffa: {
    id: "ffa",
    label: "SOLO FFA",
    maxPlayers: 8,
    scoreLimit: 15,
    timeLimit: 300, // 5 minutes
    teamBased: false,
  },
};

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // Omit I/O for clarity
const POST_MATCH_DELAY = 12.0; // seconds before auto-restart if players stay

function generateRoomCode(existingRooms) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function clamp(v, min, max) {
  if (!Number.isFinite(v)) return 0;
  return v < min ? min : v > max ? max : v;
}

function distSq(ax, az, bx, bz) {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function getPlayerHitboxes(p) {
  const bw = PLAYER_CONFIG.bodyHalfWidth;
  const hw = PLAYER_CONFIG.headHalfWidth;
  return {
    body: {
      minX: p.x - bw,
      maxX: p.x + bw,
      minY: p.y,
      maxY: p.y + PLAYER_CONFIG.headBottom,
      minZ: p.z - bw,
      maxZ: p.z + bw,
    },
    head: {
      minX: p.x - hw,
      maxX: p.x + hw,
      minY: p.y + PLAYER_CONFIG.headBottom,
      maxY: p.y + PLAYER_CONFIG.headTop,
      minZ: p.z - hw,
      maxZ: p.z + hw,
    },
  };
}

class Room {
  constructor(code, mode, isPrivate) {
    this.code = code;
    this.mode = MODE_CONFIGS[mode] ? mode : "ffa";
    this.config = MODE_CONFIGS[this.mode];
    this.isPrivate = Boolean(isPrivate);
    this.players = new Map(); // playerId -> player state
    this.sockets = new Map(); // playerId -> WebSocket
    this.state = "waiting"; // 'waiting' | 'active' | 'ended'
    this.timeRemaining = this.config.timeLimit;
    this.postMatchTimer = 0;
    this.scores = { red: 0, blue: 0 };
    this.winner = null;
    this.matchNumber = 0;
  }

  get size() {
    return this.players.size;
  }

  isFull() {
    return this.players.size >= this.config.maxPlayers;
  }

  broadcast(payload) {
    const raw = JSON.stringify(payload);
    for (const ws of this.sockets.values()) {
      if (ws.readyState === 1) {
        ws.send(raw);
      }
    }
  }

  sendTo(playerId, payload) {
    const ws = this.sockets.get(playerId);
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  assignTeam() {
    if (!this.config.teamBased) return "ffa";
    let red = 0;
    let blue = 0;
    for (const p of this.players.values()) {
      if (p.team === "red") red++;
      else if (p.team === "blue") blue++;
    }
    return red <= blue ? "red" : "blue";
  }

  pickSpawn(player) {
    let candidates;
    if (this.mode === "1v1") {
      candidates = SPAWNS.duel;
    } else if (this.mode === "tdm") {
      candidates = player.team === "red" ? SPAWNS.red : SPAWNS.blue;
    } else {
      candidates = SPAWNS.ffa;
    }

    // Collect living opponents
    const enemies = [];
    for (const other of this.players.values()) {
      if (other.id === player.id || !other.alive) continue;
      if (this.config.teamBased && other.team === player.team) continue;
      enemies.push(other);
    }

    if (enemies.length === 0) {
      if (this.mode === "1v1") {
        // Put the 1st player at corner 0, 2nd at opposite corner 1
        const idx = this.players.size % 2;
        return candidates[idx];
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Choose spawn with maximum minimum distance to any living enemy
    let best = candidates[0];
    let bestMinDist = -1;
    for (let i = 0; i < candidates.length; i++) {
      const sp = candidates[i];
      let minDist = Infinity;
      for (let j = 0; j < enemies.length; j++) {
        const d = distSq(sp.x, sp.z, enemies[j].x, enemies[j].z);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = sp;
      }
    }
    return best;
  }

  resetPlayerForSpawn(p) {
    const sp = this.pickSpawn(p);
    const { ammo, reserve } = createInitialAmmoMap();
    p.x = sp.x;
    p.y = sp.y;
    p.z = sp.z;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.yaw = sp.yaw;
    p.pitch = 0;
    p.hp = PLAYER_CONFIG.maxHp;
    p.alive = true;
    p.respawnTimer = 0;
    p.grounded = true;
    p.sprinting = false;
    p.weapon = p.weapon && WEAPONS[p.weapon] ? p.weapon : "ar";
    p.weaponAmmo = ammo;
    p.weaponReserve = reserve;
    p.reloading = false;
    p.reloadTimer = 0;
    p.fireCooldown = 0;
    p.prevShoot = false;
    p.prevJump = false;
    p.spawnProtect = 1.0; // Brief spawn protection
  }

  addPlayer(id, name, ws) {
    const team = this.assignTeam();
    const { ammo, reserve } = createInitialAmmoMap();
    const player = {
      id,
      name,
      team,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      hp: PLAYER_CONFIG.maxHp,
      maxHp: PLAYER_CONFIG.maxHp,
      weapon: "ar",
      weaponAmmo: ammo,
      weaponReserve: reserve,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      kills: 0,
      deaths: 0,
      alive: true,
      respawnTimer: 0,
      grounded: true,
      sprinting: false,
      spawnProtect: 1.0,
      seq: 0,
      prevShoot: false,
      prevJump: false,
      input: {
        seq: 0,
        moveX: 0,
        moveZ: 0,
        yaw: 0,
        pitch: 0,
        jump: false,
        sprint: false,
        shoot: false,
        reload: false,
        weapon: "ar",
      },
    };

    this.players.set(id, player);
    this.sockets.set(id, ws);
    this.resetPlayerForSpawn(player);

    // Notify newcomer with full room metadata
    this.sendTo(id, {
      type: "joined",
      playerId: id,
      roomCode: this.code,
      mode: this.mode,
      modeLabel: this.config.label,
      scoreLimit: this.config.scoreLimit,
      timeLimit: this.config.timeLimit,
      team,
      isPrivate: this.isPrivate,
    });

    this.broadcast({
      type: "playerJoined",
      id,
      name,
      team,
    });

    // Auto-start match once at least 2 players are in the room
    if (this.state === "waiting" && this.players.size >= 2) {
      this.startMatch();
    }

    return player;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.sockets.delete(id);

    this.broadcast({
      type: "playerLeft",
      id,
      name: p.name,
    });

    if (this.players.size < 2 && this.state === "active") {
      // Revert to waiting so lone remaining player can warm up freely
      this.state = "waiting";
      this.timeRemaining = this.config.timeLimit;
    }
  }

  handleInput(id, data) {
    const p = this.players.get(id);
    if (!p) return;

    const seq = Number.isInteger(data.seq) ? data.seq : p.seq;
    const moveX = clamp(Number(data.moveX) || 0, -1, 1);
    const moveZ = clamp(Number(data.moveZ) || 0, -1, 1);
    const yaw = Number.isFinite(Number(data.yaw)) ? Number(data.yaw) : p.yaw;
    const pitch = clamp(Number(data.pitch) || 0, -1.52, 1.52);
    const jump = Boolean(data.jump);
    const sprint = Boolean(data.sprint);
    const shoot = Boolean(data.shoot);
    const reload = Boolean(data.reload);
    const weapon = typeof data.weapon === "string" && WEAPONS[data.weapon] ? data.weapon : p.weapon;

    // Normalize diagonal movement vector so strafe-running isn't faster
    let nx = moveX;
    let nz = moveZ;
    const mag = Math.hypot(nx, nz);
    if (mag > 1) {
      nx /= mag;
      nz /= mag;
    }

    p.input = { seq, moveX: nx, moveZ: nz, yaw, pitch, jump, sprint, shoot, reload, weapon };
    p.seq = seq;

    // Apply orientation immediately for responsive hit registration
    if (p.alive) {
      p.yaw = yaw;
      p.pitch = pitch;
    }
  }

  startMatch() {
    this.matchNumber++;
    this.state = "active";
    this.timeRemaining = this.config.timeLimit;
    this.postMatchTimer = 0;
    this.scores = { red: 0, blue: 0 };
    this.winner = null;

    // Reset all players' stats & spawn them cleanly
    let duelIdx = 0;
    for (const p of this.players.values()) {
      p.kills = 0;
      p.deaths = 0;
      const { ammo, reserve } = createInitialAmmoMap();
      p.weaponAmmo = ammo;
      p.weaponReserve = reserve;
      p.hp = PLAYER_CONFIG.maxHp;
      p.alive = true;
      p.respawnTimer = 0;
      p.reloading = false;
      p.reloadTimer = 0;
      p.fireCooldown = 0;
      p.spawnProtect = 1.0;

      if (this.mode === "1v1") {
        const sp = SPAWNS.duel[duelIdx % 2];
        duelIdx++;
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
        p.yaw = sp.yaw;
        p.pitch = 0;
      } else {
        const sp = this.pickSpawn(p);
        p.x = sp.x;
        p.y = sp.y;
        p.z = sp.z;
        p.yaw = sp.yaw;
        p.pitch = 0;
      }
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.grounded = true;
    }

    this.broadcast({
      type: "matchStart",
      mode: this.mode,
      matchNumber: this.matchNumber,
      scoreLimit: this.config.scoreLimit,
      timeLimit: this.config.timeLimit,
    });
  }

  endMatch(winnerInfo) {
    if (this.state === "ended") return;
    this.state = "ended";
    this.winner = winnerInfo;
    this.postMatchTimer = POST_MATCH_DELAY;

    const scoreboard = this.buildScoreboard();
    this.broadcast({
      type: "matchEnd",
      winner: winnerInfo,
      scores: { ...this.scores },
      scoreboard,
      nextMatchIn: POST_MATCH_DELAY,
    });
  }

  requestRematch(playerId) {
    if (!this.players.has(playerId)) return;
    if (this.state === "ended") {
      if (this.players.size >= 2) {
        this.startMatch();
      } else {
        this.state = "waiting";
        this.timeRemaining = this.config.timeLimit;
        for (const p of this.players.values()) {
          p.kills = 0;
          p.deaths = 0;
          this.resetPlayerForSpawn(p);
        }
      }
    }
  }

  buildScoreboard() {
    const list = [];
    for (const p of this.players.values()) {
      list.push({
        id: p.id,
        name: p.name,
        team: p.team,
        kills: p.kills,
        deaths: p.deaths,
      });
    }
    list.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    return list;
  }

  startReload(p) {
    if (p.reloading) return;
    const w = getWeapon(p.weapon);
    const curAmmo = p.weaponAmmo[w.id];
    const curReserve = p.weaponReserve[w.id];
    if (curAmmo >= w.magSize || curReserve <= 0) return;

    p.reloading = true;
    p.reloadTimer = w.reloadTime;
    this.sendTo(p.id, {
      type: "reload",
      weapon: w.id,
      duration: w.reloadTime,
    });
  }

  fireWeapon(shooter) {
    const w = getWeapon(shooter.weapon);
    if (shooter.reloading || shooter.fireCooldown > 0) return;
    if (shooter.weaponAmmo[w.id] <= 0) {
      this.startReload(shooter);
      return;
    }

    shooter.weaponAmmo[w.id] -= 1;
    shooter.fireCooldown = w.fireRate;
    shooter.spawnProtect = 0; // Shooting drops spawn protection immediately

    // Eye position
    const ox = shooter.x;
    const oy = shooter.y + PLAYER_CONFIG.eyeHeight;
    const oz = shooter.z;

    // Base forward look vector from (yaw, pitch)
    const cosPitch = Math.cos(shooter.pitch);
    const sinPitch = Math.sin(shooter.pitch);
    const bdx = -Math.sin(shooter.yaw) * cosPitch;
    const bdy = sinPitch;
    const bdz = -Math.cos(shooter.yaw) * cosPitch;

    // Right and Up basis vectors for circular spread
    const rx = Math.cos(shooter.yaw);
    const ry = 0;
    const rz = -Math.sin(shooter.yaw);

    const ux = -Math.sin(shooter.yaw) * -sinPitch;
    const uy = cosPitch;
    const uz = -Math.cos(shooter.yaw) * -sinPitch;

    const spreadAngle = shooter.sprinting ? w.spread * w.sprintSpreadMult : w.spread;

    const tracers = [];
    const damageByVictim = new Map(); // victimId -> { damage, headshot, victim }

    for (let pel = 0; pel < w.pellets; pel++) {
      // Uniform-ish random offset inside disc
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spreadAngle;
      const sx = Math.cos(angle) * rad;
      const sy = Math.sin(angle) * rad;

      let dx = bdx + rx * sx + ux * sy;
      let dy = bdy + ry * sx + uy * sy;
      let dz = bdz + rz * sx + uz * sy;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len;
      dy /= len;
      dz /= len;

      // 1. Check solid walls first so shots never pass through cover
      const wallDist = raycastWalls(ox, oy, oz, dx, dy, dz, w.range);

      // 2. Test all living enemies against head (2x) and body hitboxes
      let bestDist = wallDist;
      let hitVictim = null;
      let hitHead = false;

      for (const target of this.players.values()) {
        if (target.id === shooter.id || !target.alive) continue;
        if (this.config.teamBased && target.team === shooter.team) continue;

        const boxes = getPlayerHitboxes(target);
        const headT = rayIntersectsAABB(ox, oy, oz, dx, dy, dz, boxes.head, bestDist);
        const bodyT = rayIntersectsAABB(ox, oy, oz, dx, dy, dz, boxes.body, bestDist);

        if (headT !== null && (bodyT === null || headT <= bodyT + 0.35)) {
          if (headT < bestDist) {
            bestDist = headT;
            hitVictim = target;
            hitHead = true;
          }
        } else if (bodyT !== null && bodyT < bestDist) {
          bestDist = bodyT;
          hitVictim = target;
          hitHead = false;
        }
      }

      const endX = ox + dx * bestDist;
      const endY = oy + dy * bestDist;
      const endZ = oz + dz * bestDist;
      tracers.push([
        Number(endX.toFixed(2)),
        Number(endY.toFixed(2)),
        Number(endZ.toFixed(2)),
      ]);

      if (hitVictim) {
        const falloff = computeDistanceFalloff(w, bestDist);
        const rawDmg = (hitHead ? w.headDamage : w.bodyDamage) * falloff;
        const dmg = Math.max(1, Math.round(rawDmg));
        const prev = damageByVictim.get(hitVictim.id);
        if (prev) {
          prev.damage += dmg;
          prev.headshot = prev.headshot || hitHead;
        } else {
          damageByVictim.set(hitVictim.id, { damage: dmg, headshot: hitHead, victim: hitVictim });
        }
      }
    }

    // Broadcast shot visual/audio event for all clients (tracers + muzzle flash)
    this.broadcast({
      type: "shot",
      id: shooter.id,
      weapon: w.id,
      origin: [Number(ox.toFixed(2)), Number(oy.toFixed(2)), Number(oz.toFixed(2))],
      hits: tracers,
    });

    // Apply damage per victim
    for (const entry of damageByVictim.values()) {
      const victim = entry.victim;
      if (!victim.alive || victim.spawnProtect > 0) continue;

      victim.hp = Math.max(0, victim.hp - entry.damage);
      const killed = victim.hp <= 0;

      // Discrete hit event for shooter & victim feedback
      this.sendTo(shooter.id, {
        type: "hit",
        victimId: victim.id,
        damage: entry.damage,
        headshot: entry.headshot,
        killed,
      });

      this.sendTo(victim.id, {
        type: "damaged",
        attackerId: shooter.id,
        attackerX: Number(shooter.x.toFixed(2)),
        attackerZ: Number(shooter.z.toFixed(2)),
        damage: entry.damage,
        headshot: entry.headshot,
      });

      if (killed) {
        this.handleKill(shooter, victim, w.id, entry.headshot);
      }
    }

    // Auto-reload when magazine hits 0 and reserve ammo remains
    if (shooter.weaponAmmo[w.id] <= 0 && shooter.weaponReserve[w.id] > 0) {
      this.startReload(shooter);
    }
  }

  handleKill(killer, victim, weaponId, headshot) {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths += 1;
    victim.reloading = false;
    victim.reloadTimer = 0;
    victim.respawnTimer = PLAYER_CONFIG.respawnTime;

    killer.kills += 1;

    if (this.config.teamBased && this.state === "active") {
      if (killer.team === "red") this.scores.red += 1;
      else if (killer.team === "blue") this.scores.blue += 1;
    }

    this.broadcast({
      type: "kill",
      killerId: killer.id,
      killerName: killer.name,
      killerTeam: killer.team,
      victimId: victim.id,
      victimName: victim.name,
      victimTeam: victim.team,
      weapon: weaponId,
      headshot: Boolean(headshot),
    });

    // Check win conditions only during active match
    if (this.state === "active") {
      if (this.config.teamBased) {
        if (this.scores.red >= this.config.scoreLimit) {
          this.endMatch({ type: "team", team: "red", name: "RED TEAM" });
        } else if (this.scores.blue >= this.config.scoreLimit) {
          this.endMatch({ type: "team", team: "blue", name: "BLUE TEAM" });
        }
      } else {
        if (killer.kills >= this.config.scoreLimit) {
          this.endMatch({ type: "player", id: killer.id, name: killer.name, team: killer.team });
        }
      }
    }
  }

  tick(dt) {
    // Handle post-match countdown
    if (this.state === "ended") {
      this.postMatchTimer -= dt;
      if (this.postMatchTimer <= 0) {
        if (this.players.size >= 2) {
          this.startMatch();
        } else {
          this.state = "waiting";
          this.timeRemaining = this.config.timeLimit;
        }
      }
      this.broadcastState();
      return;
    }

    // Active match timer
    if (this.state === "active") {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        if (this.config.teamBased) {
          if (this.scores.red > this.scores.blue) {
            this.endMatch({ type: "team", team: "red", name: "RED TEAM" });
          } else if (this.scores.blue > this.scores.red) {
            this.endMatch({ type: "team", team: "blue", name: "BLUE TEAM" });
          } else {
            this.endMatch({ type: "draw", name: "DRAW" });
          }
        } else {
          const board = this.buildScoreboard();
          if (board.length >= 2 && board[0].kills === board[1].kills) {
            this.endMatch({ type: "draw", name: "DRAW" });
          } else if (board.length > 0) {
            this.endMatch({
              type: "player",
              id: board[0].id,
              name: board[0].name,
              team: board[0].team,
            });
          }
        }
        this.broadcastState();
        return;
      }
    }

    // Per-player physics, weapons, and respawn simulation
    for (const p of this.players.values()) {
      if (!p.alive) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          this.resetPlayerForSpawn(p);
        }
        continue;
      }

      if (p.spawnProtect > 0) {
        p.spawnProtect = Math.max(0, p.spawnProtect - dt);
      }

      const inp = p.input;

      // Weapon switch cancels reload
      if (inp.weapon && inp.weapon !== p.weapon && WEAPONS[inp.weapon]) {
        p.weapon = inp.weapon;
        p.reloading = false;
        p.reloadTimer = 0;
        p.fireCooldown = Math.max(p.fireCooldown, 0.25);
      }

      const w = getWeapon(p.weapon);

      // Fire cooldown
      if (p.fireCooldown > 0) {
        p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      }

      // Reload timer
      if (p.reloading) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          const needed = w.magSize - p.weaponAmmo[w.id];
          const taken = Math.min(needed, p.weaponReserve[w.id]);
          p.weaponAmmo[w.id] += taken;
          p.weaponReserve[w.id] -= taken;
          p.reloading = false;
          p.reloadTimer = 0;
        }
      } else if (inp.reload) {
        this.startReload(p);
      }

      // Movement direction in world space from yaw
      const fx = -Math.sin(p.yaw);
      const fz = -Math.cos(p.yaw);
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);

      // moveZ: +1 forward, -1 backward; moveX: +1 right, -1 left
      let wishX = fx * inp.moveZ + rx * inp.moveX;
      let wishZ = fz * inp.moveZ + rz * inp.moveX;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 1) {
        wishX /= wishLen;
        wishZ /= wishLen;
      }

      const movingForward = inp.moveZ > 0.1;
      const canSprint = inp.sprint && movingForward && !inp.shoot && !p.reloading;
      p.sprinting = canSprint && wishLen > 0.1;

      const baseSpeed = p.sprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;
      const speed = baseSpeed * w.moveSpeedMult;

      p.vx = wishX * speed;
      p.vz = wishZ * speed;

      // Jumping
      if (inp.jump && !p.prevJump && p.grounded) {
        p.vy = PLAYER_CONFIG.jumpVelocity;
        p.grounded = false;
      }
      p.prevJump = inp.jump;

      // Gravity & integrate position
      p.vy -= PLAYER_CONFIG.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      resolvePlayerCollision(p);

      // Firing
      const wantsFire = w.automatic ? inp.shoot : inp.shoot && !p.prevShoot;
      if (wantsFire && p.fireCooldown <= 0 && !p.reloading) {
        this.fireWeapon(p);
      }
      p.prevShoot = inp.shoot;
    }

    this.broadcastState();
  }

  broadcastState() {
    const playersPayload = [];
    for (const p of this.players.values()) {
      const wId = p.weapon;
      playersPayload.push({
        id: p.id,
        name: p.name,
        team: p.team,
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        yaw: Math.round(p.yaw * 1000) / 1000,
        pitch: Math.round(p.pitch * 1000) / 1000,
        hp: p.hp,
        weapon: wId,
        ammo: p.weaponAmmo[wId],
        reserveAmmo: p.weaponReserve[wId],
        reloading: p.reloading,
        kills: p.kills,
        deaths: p.deaths,
        alive: p.alive,
        respawnTimer: Math.max(0, Math.round(p.respawnTimer * 10) / 10),
        sprinting: p.sprinting,
        seq: p.seq,
      });
    }

    this.broadcast({
      type: "state",
      t: Date.now(),
      roomState: this.state,
      mode: this.mode,
      timeRemaining: Math.max(0, Math.round(this.timeRemaining * 10) / 10),
      scores: { ...this.scores },
      players: playersPayload,
    });
  }
}

class RoomManager {
  constructor() {
    this.rooms = new Map(); // roomCode -> Room
    this.playerToRoom = new Map(); // playerId -> Room
  }

  getRoomCount() {
    return this.rooms.size;
  }

  getPlayerCount() {
    return this.playerToRoom.size;
  }

  joinRoom(playerId, name, mode, requestedCode, ws) {
    // Clean up if player was somehow already in a room
    this.leaveRoom(playerId);

    const safeMode = MODE_CONFIGS[mode] ? mode : "ffa";
    const cleanCode =
      typeof requestedCode === "string"
        ? requestedCode.trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4)
        : "";

    let room = null;

    if (cleanCode.length === 4) {
      // Join or create specific private room
      room = this.rooms.get(cleanCode);
      if (room) {
        if (room.isFull()) {
          return { error: `Room ${cleanCode} is full.` };
        }
      } else {
        room = new Room(cleanCode, safeMode, true);
        this.rooms.set(cleanCode, room);
      }
    } else {
      // Quick-match queue: find best non-full public room for this mode
      for (const candidate of this.rooms.values()) {
        if (
          !candidate.isPrivate &&
          candidate.mode === safeMode &&
          !candidate.isFull() &&
          candidate.state !== "ended"
        ) {
          room = candidate;
          break;
        }
      }
      if (!room) {
        const code = generateRoomCode(this.rooms);
        room = new Room(code, safeMode, false);
        this.rooms.set(code, room);
      }
    }

    this.playerToRoom.set(playerId, room);
    room.addPlayer(playerId, name, ws);
    return { room };
  }

  leaveRoom(playerId) {
    const room = this.playerToRoom.get(playerId);
    if (!room) return;
    this.playerToRoom.delete(playerId);
    room.removePlayer(playerId);

    // Immediately clean empty rooms to stay well under 512 MB RAM on Render Free
    if (room.size === 0) {
      this.rooms.delete(room.code);
    }
  }

  handleInput(playerId, data) {
    const room = this.playerToRoom.get(playerId);
    if (room) {
      room.handleInput(playerId, data);
    }
  }

  requestRematch(playerId) {
    const room = this.playerToRoom.get(playerId);
    if (room) {
      room.requestRematch(playerId);
    }
  }

  tickAll(dt) {
    for (const [code, room] of this.rooms.entries()) {
      if (room.size === 0) {
        this.rooms.delete(code);
        continue;
      }
      room.tick(dt);
    }
  }
}

module.exports = {
  RoomManager,
  MODE_CONFIGS,
  WEAPON_IDS,
};
