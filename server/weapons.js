"use strict";

/**
 * Authoritative weapon definitions.
 * Mirrored on client (/client/config.js) for UI & viewmodel timing.
 */
const WEAPONS = {
  ar: {
    id: "ar",
    slot: 1,
    name: "VX-47 AR",
    shortName: "AR",
    magSize: 30,
    reserveStart: 120,
    fireRate: 0.105, // ~571 RPM
    reloadTime: 1.75,
    bodyDamage: 22,
    headDamage: 44, // 2x headshot multiplier
    pellets: 1,
    spread: 0.012,
    sprintSpreadMult: 1.8,
    range: 130,
    falloffStart: 35,
    falloffEnd: 85,
    minDmgMult: 0.72,
    moveSpeedMult: 1.0,
    automatic: true,
  },
  shotgun: {
    id: "shotgun",
    slot: 2,
    name: "M88 BREACHER",
    shortName: "SG",
    magSize: 6,
    reserveStart: 36,
    fireRate: 0.78,
    reloadTime: 2.1,
    bodyDamage: 15, // x8 pellets = 120 max close-range body burst
    headDamage: 30, // 2x headshot multiplier per pellet
    pellets: 8,
    spread: 0.072,
    sprintSpreadMult: 1.35,
    range: 32,
    falloffStart: 7,
    falloffEnd: 26,
    minDmgMult: 0.25,
    moveSpeedMult: 0.96,
    automatic: false,
  },
  sniper: {
    id: "sniper",
    slot: 3,
    name: "SR-9 SPECTRE",
    shortName: "SR",
    magSize: 5,
    reserveStart: 25,
    fireRate: 1.15,
    reloadTime: 2.35,
    bodyDamage: 75,
    headDamage: 150, // 2x headshot multiplier (instant elimination)
    pellets: 1,
    spread: 0.0018,
    sprintSpreadMult: 4.0,
    range: 180,
    falloffStart: 120,
    falloffEnd: 180,
    minDmgMult: 0.9,
    moveSpeedMult: 0.88,
    automatic: false,
  },
};

const WEAPON_IDS = Object.keys(WEAPONS);

function getWeapon(id) {
  return WEAPONS[id] || WEAPONS.ar;
}

function createInitialAmmoMap() {
  const ammo = {};
  const reserve = {};
  for (const id of WEAPON_IDS) {
    ammo[id] = WEAPONS[id].magSize;
    reserve[id] = WEAPONS[id].reserveStart;
  }
  return { ammo, reserve };
}

function computeDistanceFalloff(weapon, dist) {
  if (dist <= weapon.falloffStart) return 1.0;
  if (dist >= weapon.falloffEnd) return weapon.minDmgMult;
  const t = (dist - weapon.falloffStart) / (weapon.falloffEnd - weapon.falloffStart);
  return 1.0 - t * (1.0 - weapon.minDmgMult);
}

module.exports = {
  WEAPONS,
  WEAPON_IDS,
  getWeapon,
  createInitialAmmoMap,
  computeDistanceFalloff,
};
