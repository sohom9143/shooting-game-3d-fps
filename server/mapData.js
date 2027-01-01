"use strict";

/**
 * Shared authoritative arena geometry: NEXUS-07 (56m x 56m).
 * Every box uses center (x, z), bottom elevation y, and dimensions (w, h, d).
 * Mirrored exactly in /client/mapBuilder.js for pixel-perfect collision sync.
 */

const MAP_HALF_SIZE = 28;
const WALL_HEIGHT = 6.5;
const WALL_THICKNESS = 1.6;

const PLAYER_CONFIG = {
  radius: 0.42,
  height: 1.8,
  eyeHeight: 1.62,
  headBottom: 1.38,
  headTop: 1.84,
  headHalfWidth: 0.24,
  bodyHalfWidth: 0.38,
  stepHeight: 0.48,
  walkSpeed: 6.4,
  sprintSpeed: 9.2,
  jumpVelocity: 8.6,
  gravity: 22.5,
  maxHp: 100,
  respawnTime: 3.0,
};

/**
 * Arena solid obstacles (walls, platforms, ramps, cover crates, sniper towers).
 * mat: 'concrete' | 'wall' | 'metal' | 'crate' | 'deck' | 'hazard'
 * trim: optional neon accent color hex string
 */
const OBSTACLES = [
  // Perimeter walls (visual + collision boundaries)
  { id: "wall_n", x: 0, y: 0, z: -28.8, w: 59.2, h: WALL_HEIGHT, d: WALL_THICKNESS, mat: "wall", trim: "#ff3b5c" },
  { id: "wall_s", x: 0, y: 0, z: 28.8, w: 59.2, h: WALL_HEIGHT, d: WALL_THICKNESS, mat: "wall", trim: "#2d9cff" },
  { id: "wall_w", x: -28.8, y: 0, z: 0, w: WALL_THICKNESS, h: WALL_HEIGHT, d: 56, mat: "wall", trim: "#00e5ff" },
  { id: "wall_e", x: 28.8, y: 0, z: 0, w: WALL_THICKNESS, h: WALL_HEIGHT, d: 56, mat: "wall", trim: "#ffb020" },

  // Central Elevated Tactical Deck (y = 0..1.6)
  { id: "center_deck", x: 0, y: 0, z: 0, w: 10, h: 1.6, d: 10, mat: "deck", trim: "#00e5ff" },

  // Stepped Ramps to Central Deck (North & South, 0.4m rise per step)
  { id: "c_step_n1", x: 0, y: 0, z: -8.2, w: 4.4, h: 0.4, d: 1.6, mat: "metal" },
  { id: "c_step_n2", x: 0, y: 0, z: -6.9, w: 4.4, h: 0.8, d: 1.4, mat: "metal" },
  { id: "c_step_n3", x: 0, y: 0, z: -5.6, w: 4.4, h: 1.2, d: 1.4, mat: "metal" },

  { id: "c_step_s1", x: 0, y: 0, z: 8.2, w: 4.4, h: 0.4, d: 1.6, mat: "metal" },
  { id: "c_step_s2", x: 0, y: 0, z: 6.9, w: 4.4, h: 0.8, d: 1.4, mat: "metal" },
  { id: "c_step_s3", x: 0, y: 0, z: 5.6, w: 4.4, h: 1.2, d: 1.4, mat: "metal" },

  // Low chest-high cover bars on top of Central Deck (East & West flanks)
  { id: "center_cover_w", x: -4.4, y: 1.6, z: 0, w: 0.8, h: 1.15, d: 4.6, mat: "hazard", trim: "#00e5ff" },
  { id: "center_cover_e", x: 4.4, y: 1.6, z: 0, w: 0.8, h: 1.15, d: 4.6, mat: "hazard", trim: "#00e5ff" },

  // Mid-lane Heavy Support Pillars (4 symmetrical pillars around center)
  { id: "pillar_nw", x: -10.5, y: 0, z: -10.5, w: 2.6, h: 5.2, d: 2.6, mat: "concrete", trim: "#ff3b5c" },
  { id: "pillar_ne", x: 10.5, y: 0, z: -10.5, w: 2.6, h: 5.2, d: 2.6, mat: "concrete", trim: "#ff3b5c" },
  { id: "pillar_sw", x: -10.5, y: 0, z: 10.5, w: 2.6, h: 5.2, d: 2.6, mat: "concrete", trim: "#2d9cff" },
  { id: "pillar_se", x: 10.5, y: 0, z: 10.5, w: 2.6, h: 5.2, d: 2.6, mat: "concrete", trim: "#2d9cff" },

  // Waist-high Tactical Barriers flanking mid lane (Red & Blue sides)
  { id: "bar_n_w", x: -5.5, y: 0, z: -15.5, w: 5.2, h: 1.25, d: 1.0, mat: "concrete", trim: "#ff3b5c" },
  { id: "bar_n_e", x: 5.5, y: 0, z: -15.5, w: 5.2, h: 1.25, d: 1.0, mat: "concrete", trim: "#ff3b5c" },
  { id: "bar_s_w", x: -5.5, y: 0, z: 15.5, w: 5.2, h: 1.25, d: 1.0, mat: "concrete", trim: "#2d9cff" },
  { id: "bar_s_e", x: 5.5, y: 0, z: 15.5, w: 5.2, h: 1.25, d: 1.0, mat: "concrete", trim: "#2d9cff" },

  // Red Base Spawn Shield Wall (North, -Z)
  { id: "red_shield", x: 0, y: 0, z: -21.2, w: 8.0, h: 2.8, d: 1.2, mat: "concrete", trim: "#ff3b5c" },
  { id: "red_crate_w", x: -14.5, y: 0, z: -21.0, w: 2.4, h: 2.2, d: 2.4, mat: "crate" },
  { id: "red_crate_e", x: 14.5, y: 0, z: -21.0, w: 2.4, h: 2.2, d: 2.4, mat: "crate" },

  // Blue Base Spawn Shield Wall (South, +Z)
  { id: "blue_shield", x: 0, y: 0, z: 21.2, w: 8.0, h: 2.8, d: 1.2, mat: "concrete", trim: "#2d9cff" },
  { id: "blue_crate_w", x: -14.5, y: 0, z: 21.0, w: 2.4, h: 2.2, d: 2.4, mat: "crate" },
  { id: "blue_crate_e", x: 14.5, y: 0, z: 21.0, w: 2.4, h: 2.2, d: 2.4, mat: "crate" },

  // West Sniper Platform & Steps (X = -22)
  { id: "west_deck", x: -22.2, y: 0, z: 0, w: 5.4, h: 1.6, d: 11.0, mat: "deck", trim: "#00e5ff" },
  { id: "west_rail_n", x: -19.8, y: 1.6, z: -2.8, w: 0.6, h: 1.1, d: 3.4, mat: "hazard" },
  { id: "west_rail_s", x: -19.8, y: 1.6, z: 2.8, w: 0.6, h: 1.1, d: 3.4, mat: "hazard" },
  { id: "w_step_n1", x: -22.2, y: 0, z: -8.6, w: 3.6, h: 0.4, d: 1.6, mat: "metal" },
  { id: "w_step_n2", x: -22.2, y: 0, z: -7.4, w: 3.6, h: 0.8, d: 1.4, mat: "metal" },
  { id: "w_step_n3", x: -22.2, y: 0, z: -6.2, w: 3.6, h: 1.2, d: 1.4, mat: "metal" },
  { id: "w_step_s1", x: -22.2, y: 0, z: 8.6, w: 3.6, h: 0.4, d: 1.6, mat: "metal" },
  { id: "w_step_s2", x: -22.2, y: 0, z: 7.4, w: 3.6, h: 0.8, d: 1.4, mat: "metal" },
  { id: "w_step_s3", x: -22.2, y: 0, z: 6.2, w: 3.6, h: 1.2, d: 1.4, mat: "metal" },

  // East Sniper Platform & Steps (X = +22)
  { id: "east_deck", x: 22.2, y: 0, z: 0, w: 5.4, h: 1.6, d: 11.0, mat: "deck", trim: "#ffb020" },
  { id: "east_rail_n", x: 19.8, y: 1.6, z: -2.8, w: 0.6, h: 1.1, d: 3.4, mat: "hazard" },
  { id: "east_rail_s", x: 19.8, y: 1.6, z: 2.8, w: 0.6, h: 1.1, d: 3.4, mat: "hazard" },
  { id: "e_step_n1", x: 22.2, y: 0, z: -8.6, w: 3.6, h: 0.4, d: 1.6, mat: "metal" },
  { id: "e_step_n2", x: 22.2, y: 0, z: -7.4, w: 3.6, h: 0.8, d: 1.4, mat: "metal" },
  { id: "e_step_n3", x: 22.2, y: 0, z: -6.2, w: 3.6, h: 1.2, d: 1.4, mat: "metal" },
  { id: "e_step_s1", x: 22.2, y: 0, z: 8.6, w: 3.6, h: 0.4, d: 1.6, mat: "metal" },
  { id: "e_step_s2", x: 22.2, y: 0, z: 7.4, w: 3.6, h: 0.8, d: 1.4, mat: "metal" },
  { id: "e_step_s3", x: 22.2, y: 0, z: 6.2, w: 3.6, h: 1.2, d: 1.4, mat: "metal" },

  // Side Lane Stacked Crates & Tactical Boxes
  { id: "side_w_n1", x: -13.5, y: 0, z: -4.2, w: 2.0, h: 1.5, d: 2.0, mat: "crate" },
  { id: "side_w_n2", x: -13.5, y: 1.5, z: -4.2, w: 1.5, h: 1.3, d: 1.5, mat: "metal" },
  { id: "side_w_s1", x: -13.5, y: 0, z: 4.2, w: 2.0, h: 1.5, d: 2.0, mat: "crate" },

  { id: "side_e_n1", x: 13.5, y: 0, z: -4.2, w: 2.0, h: 1.5, d: 2.0, mat: "crate" },
  { id: "side_e_s1", x: 13.5, y: 0, z: 4.2, w: 2.0, h: 1.5, d: 2.0, mat: "crate" },
  { id: "side_e_s2", x: 13.5, y: 1.5, z: 4.2, w: 1.5, h: 1.3, d: 1.5, mat: "metal" },

  // Corner shipping containers (creates clean flanking paths)
  { id: "cont_nw", x: -21.5, y: 0, z: -18.5, w: 5.5, h: 2.8, d: 2.6, mat: "metal", trim: "#ff3b5c" },
  { id: "cont_ne", x: 21.5, y: 0, z: -18.5, w: 5.5, h: 2.8, d: 2.6, mat: "metal", trim: "#ff3b5c" },
  { id: "cont_sw", x: -21.5, y: 0, z: 18.5, w: 5.5, h: 2.8, d: 2.6, mat: "metal", trim: "#2d9cff" },
  { id: "cont_se", x: 21.5, y: 0, z: 18.5, w: 5.5, h: 2.8, d: 2.6, mat: "metal", trim: "#2d9cff" },

  // Low jumpable cover cubes in outer alleys
  { id: "alley_w_n", x: -24.5, y: 0, z: -13.0, w: 2.0, h: 1.2, d: 1.8, mat: "crate" },
  { id: "alley_e_n", x: 24.5, y: 0, z: -13.0, w: 2.0, h: 1.2, d: 1.8, mat: "crate" },
  { id: "alley_w_s", x: -24.5, y: 0, z: 13.0, w: 2.0, h: 1.2, d: 1.8, mat: "crate" },
  { id: "alley_e_s", x: 24.5, y: 0, z: 13.0, w: 2.0, h: 1.2, d: 1.8, mat: "crate" },
];

// Precompute AABB bounds for fast collision & raycasting
const OBSTACLE_AABBS = OBSTACLES.map((o) => ({
  id: o.id,
  minX: o.x - o.w / 2,
  maxX: o.x + o.w / 2,
  minY: o.y,
  maxY: o.y + o.h,
  minZ: o.z - o.d / 2,
  maxZ: o.z + o.d / 2,
}));

// Spawn points (all verified clear of obstacles)
const SPAWNS = {
  duel: [
    { x: -23.5, y: 0, z: -24.2, yaw: -2.4 },
    { x: 23.5, y: 0, z: 24.2, yaw: 0.75 },
  ],
  red: [
    { x: -3.0, y: 0, z: -24.5, yaw: Math.PI },
    { x: 3.0, y: 0, z: -24.5, yaw: Math.PI },
    { x: -9.5, y: 0, z: -24.0, yaw: Math.PI - 0.2 },
    { x: 9.5, y: 0, z: -24.0, yaw: Math.PI + 0.2 },
    { x: -19.0, y: 0, z: -24.5, yaw: Math.PI - 0.35 },
    { x: 19.0, y: 0, z: -24.5, yaw: Math.PI + 0.35 },
  ],
  blue: [
    { x: -3.0, y: 0, z: 24.5, yaw: 0 },
    { x: 3.0, y: 0, z: 24.5, yaw: 0 },
    { x: -9.5, y: 0, z: 24.0, yaw: 0.2 },
    { x: 9.5, y: 0, z: 24.0, yaw: -0.2 },
    { x: -19.0, y: 0, z: 24.5, yaw: 0.35 },
    { x: 19.0, y: 0, z: 24.5, yaw: -0.35 },
  ],
  ffa: [
    { x: -23.5, y: 0, z: -24.2, yaw: -2.35 },
    { x: 23.5, y: 0, z: -24.2, yaw: 2.35 },
    { x: -23.5, y: 0, z: 24.2, yaw: -0.78 },
    { x: 23.5, y: 0, z: 24.2, yaw: 0.78 },
    { x: -16.0, y: 0, z: 0, yaw: -Math.PI / 2 },
    { x: 16.0, y: 0, z: 0, yaw: Math.PI / 2 },
    { x: 0, y: 0, z: -12.5, yaw: Math.PI },
    { x: 0, y: 0, z: 12.5, yaw: 0 },
    { x: -10.5, y: 0, z: -20.5, yaw: Math.PI - 0.4 },
    { x: 10.5, y: 0, z: 20.5, yaw: -0.4 },
  ],
};

/**
 * Ray-vs-AABB intersection (slab method).
 * Returns distance t >= 0 along ray direction (must be unit vector) up to maxDist, or null.
 */
function rayIntersectsAABB(ox, oy, oz, dx, dy, dz, box, maxDist) {
  let tmin = 0;
  let tmax = maxDist;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin >= 0 && tmin <= maxDist) return tmin;
  if (tmax >= 0 && tmax <= maxDist && tmin < 0) return tmax;
  return null;
}

/**
 * Cast ray against all map walls/obstacles.
 * Returns closest hit distance <= maxDist.
 */
function raycastWalls(ox, oy, oz, dx, dy, dz, maxDist) {
  let closest = maxDist;
  for (let i = 0; i < OBSTACLE_AABBS.length; i++) {
    const t = rayIntersectsAABB(ox, oy, oz, dx, dy, dz, OBSTACLE_AABBS[i], closest);
    if (t !== null && t < closest) {
      closest = t;
    }
  }
  return closest;
}

/**
 * Resolve horizontal circle/AABB overlap against obstacles at player's vertical band.
 * Also supports automatic step-up for low stairs/curbs (<= PLAYER_CONFIG.stepHeight).
 */
function resolvePlayerCollision(p) {
  const r = PLAYER_CONFIG.radius;
  const h = PLAYER_CONFIG.height;
  const stepH = PLAYER_CONFIG.stepHeight;

  // Clamp to interior map boundaries
  const limit = MAP_HALF_SIZE - r;
  if (p.x < -limit) p.x = -limit;
  if (p.x > limit) p.x = limit;
  if (p.z < -limit) p.z = -limit;
  if (p.z > limit) p.z = limit;

  // Two passes for clean corner sliding
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < OBSTACLE_AABBS.length; i++) {
      const b = OBSTACLE_AABBS[i];

      // Horizontal overlap check using player square footprint
      const pMinX = p.x - r;
      const pMaxX = p.x + r;
      const pMinZ = p.z - r;
      const pMaxZ = p.z + r;

      if (pMaxX <= b.minX || pMinX >= b.maxX || pMaxZ <= b.minZ || pMinZ >= b.maxZ) {
        continue;
      }

      // Check vertical overlap
      if (p.y >= b.maxY - 0.001 || p.y + h <= b.minY + 0.001) {
        continue;
      }

      // Auto step-up onto low ledges/stairs when moving near ground level
      const rise = b.maxY - p.y;
      if (rise > 0 && rise <= stepH && p.vy <= 0.5) {
        // Ensure no ceiling obstacle right above the stepped position
        p.y = b.maxY;
        p.vy = 0;
        p.grounded = true;
        continue;
      }

      // Push out along minimum penetration axis (X or Z)
      const overlapLeft = pMaxX - b.minX;
      const overlapRight = b.maxX - pMinX;
      const overlapFront = pMaxZ - b.minZ;
      const overlapBack = b.maxZ - pMinZ;

      const minXOverlap = Math.min(overlapLeft, overlapRight);
      const minZOverlap = Math.min(overlapFront, overlapBack);

      if (minXOverlap < minZOverlap) {
        if (overlapLeft < overlapRight) p.x -= overlapLeft;
        else p.x += overlapRight;
      } else {
        if (overlapFront < overlapBack) p.z -= overlapFront;
        else p.z += overlapBack;
      }
    }
  }

  // Final vertical ground/platform resolution
  let highestFloor = 0;
  for (let i = 0; i < OBSTACLE_AABBS.length; i++) {
    const b = OBSTACLE_AABBS[i];
    if (
      p.x + r > b.minX + 0.01 &&
      p.x - r < b.maxX - 0.01 &&
      p.z + r > b.minZ + 0.01 &&
      p.z - r < b.maxZ - 0.01
    ) {
      if (b.maxY <= p.y + stepH + 0.02 && b.maxY > highestFloor && p.vy <= 0.05) {
        highestFloor = b.maxY;
      }
      // Head bonk against underside of elevated box
      if (p.vy > 0 && p.y < b.minY && p.y + h > b.minY && p.y + h < b.maxY) {
        p.y = b.minY - h;
        p.vy = 0;
      }
    }
  }

  if (p.y <= highestFloor + 0.01 && p.vy <= 0) {
    p.y = highestFloor;
    p.vy = 0;
    p.grounded = true;
  } else if (p.y > highestFloor + 0.06) {
    p.grounded = false;
  }
}

module.exports = {
  MAP_HALF_SIZE,
  WALL_HEIGHT,
  PLAYER_CONFIG,
  OBSTACLES,
  OBSTACLE_AABBS,
  SPAWNS,
  rayIntersectsAABB,
  raycastWalls,
  resolvePlayerCollision,
};
