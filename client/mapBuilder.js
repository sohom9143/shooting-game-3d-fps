/**
 * Arena NEXUS-07 3D Map Builder.
 * OBSTACLES coordinates are an EXACT 1:1 mirror of /server/mapData.js
 * so rendered cover and authoritative server AABB collisions match pixel-for-pixel.
 */

export const MAP_HALF_SIZE = 28;
export const WALL_HEIGHT = 6.5;
export const WALL_THICKNESS = 1.6;

export const OBSTACLES = [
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

function makeMaterial(THREE, key, textures, usePBR) {
  const tex = textures[key];
  if (!usePBR) {
    const basicColors = {
      floor: 0x2d3440,
      concrete: 0x626b78,
      wall: 0x28303b,
      metal: 0x4f5c6e,
      crate: 0x6e6244,
      deck: 0x353f4e,
      hazard: 0xd9a404,
    };
    return new THREE.MeshLambertMaterial({
      color: basicColors[key] || 0x666666,
      map: tex ? tex.map : null,
    });
  }

  const params = {
    map: tex.map,
    bumpMap: tex.bumpMap || null,
    bumpScale: key === "concrete" ? 0.045 : key === "wall" ? 0.06 : 0.035,
    roughnessMap: tex.roughnessMap || null,
    roughness:
      key === "metal"
        ? 0.42
        : key === "deck"
          ? 0.48
          : key === "floor"
            ? 0.78
            : 0.84,
    metalness: key === "metal" ? 0.68 : key === "deck" ? 0.55 : key === "wall" ? 0.3 : 0.1,
  };
  return new THREE.MeshStandardMaterial(params);
}

/**
 * Builds the entire arena inside a THREE.Group and returns { group, sunLight, hemiLight }.
 */
export function buildArena(THREE, scene, textures, qualityPreset) {
  const group = new THREE.Group();
  const usePBR = qualityPreset.pbr;
  const castShadows = qualityPreset.shadows;

  // Skybox & Fog
  scene.background = textures.skybox;
  scene.fog = new THREE.FogExp2(0x1f2b3a, 0.011);

  // Subtle ambient hemisphere light (cool sky / warm ground bounce)
  const hemiLight = new THREE.HemisphereLight(0xaad0ff, 0x3c342e, 0.88);
  hemiLight.position.set(0, 40, 0);
  scene.add(hemiLight);

  // Main directional sun light with crisp tactical shadows
  const sunLight = new THREE.DirectionalLight(0xffe6c4, 1.85);
  sunLight.position.set(34, 46, -24);
  sunLight.castShadow = castShadows;
  sunLight.shadow.mapSize.width = qualityPreset.shadowMapSize;
  sunLight.shadow.mapSize.height = qualityPreset.shadowMapSize;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 140;
  const sc = 38;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0006;
  scene.add(sunLight);

  // Soft cool rim fill light from opposite side for readability without extra shadows
  const fillLight = new THREE.DirectionalLight(0x6fa8ff, 0.5);
  fillLight.position.set(-28, 18, 28);
  scene.add(fillLight);

  // Materials cache
  const mats = {
    floor: makeMaterial(THREE, "floor", textures, usePBR),
    concrete: makeMaterial(THREE, "concrete", textures, usePBR),
    wall: makeMaterial(THREE, "wall", textures, usePBR),
    metal: makeMaterial(THREE, "metal", textures, usePBR),
    crate: makeMaterial(THREE, "crate", textures, usePBR),
    deck: makeMaterial(THREE, "deck", textures, usePBR),
    hazard: makeMaterial(THREE, "hazard", textures, usePBR),
  };

  // Main arena floor
  const floorGeo = new THREE.PlaneGeometry(MAP_HALF_SIZE * 2, MAP_HALF_SIZE * 2);
  const floor = new THREE.Mesh(floorGeo, mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = castShadows;
  group.add(floor);

  // Glowing floor lane guide strips (Red north / Blue south / Cyan mid line)
  const addFloorLine = (x, z, w, d, color) => {
    const geo = new THREE.PlaneGeometry(w, d);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.65,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.015, z);
    group.add(m);
  };
  addFloorLine(0, -18.5, 16, 0.18, 0xff3b5c);
  addFloorLine(0, 18.5, 16, 0.18, 0x2d9cff);
  addFloorLine(-12.5, 0, 14, 0.12, 0x00e5ff);
  addFloorLine(12.5, 0, 14, 0.12, 0x00e5ff);

  // Build all solid obstacles from exact shared geometry
  for (const o of OBSTACLES) {
    const geo = new THREE.BoxGeometry(o.w, o.h, o.d);
    const mat = mats[o.mat] || mats.concrete;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(o.x, o.y + o.h / 2, o.z);
    mesh.castShadow = castShadows && o.h > 0.35;
    mesh.receiveShadow = castShadows;
    group.add(mesh);

    // Optional glowing neon accent strip for competitive readability & high-end look
    if (o.trim) {
      const trimColor = new THREE.Color(o.trim);
      const trimMat = new THREE.MeshBasicMaterial({ color: trimColor });
      const stripH = 0.1;
      const stripGeo = new THREE.BoxGeometry(o.w + 0.06, stripH, o.d + 0.06);
      const strip = new THREE.Mesh(stripGeo, trimMat);
      const trimY = o.h >= 4.0 ? o.y + o.h - 0.35 : o.y + o.h - 0.08;
      strip.position.set(o.x, trimY, o.z);
      group.add(strip);
    }
  }

  // Atmospheric outer stadium skyline / distant industrial towers (purely decorative)
  const skylineMat = new THREE.MeshBasicMaterial({ color: 0x161f2c });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });
  const towerPositions = [
    [-55, -52, 16, 36, 14],
    [-22, -62, 22, 48, 16],
    [18, -60, 18, 42, 14],
    [54, -50, 16, 32, 16],
    [-58, 46, 18, 38, 14],
    [-16, 62, 24, 44, 15],
    [26, 58, 18, 50, 14],
    [58, 44, 14, 34, 14],
    [-64, 0, 14, 28, 22],
    [64, -4, 14, 30, 20],
  ];
  for (const [tx, tz, tw, th, td] of towerPositions) {
    const tGeo = new THREE.BoxGeometry(tw, th, td);
    const tower = new THREE.Mesh(tGeo, skylineMat);
    tower.position.set(tx, th / 2 - 2, tz);
    group.add(tower);

    // Subtle glowing rooftop warning beacon
    const bGeo = new THREE.BoxGeometry(1.2, 0.5, 1.2);
    const beacon = new THREE.Mesh(bGeo, beaconMat);
    beacon.position.set(tx, th - 1.7, tz);
    group.add(beacon);
  }

  // 4 Corner Arena Floodlight Pylons
  const pylonMat = new THREE.MeshBasicMaterial({ color: 0x1c232d });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff });
  for (const [px, pz] of [
    [-28.8, -28.8],
    [28.8, -28.8],
    [-28.8, 28.8],
    [28.8, 28.8],
  ]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13.5, 0.9), pylonMat);
    pole.position.set(px, 6.75, pz);
    group.add(pole);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 2.8), lampMat);
    lamp.position.set(px, 13.7, pz);
    group.add(lamp);
  }

  scene.add(group);
  return { group, sunLight, hemiLight };
}
