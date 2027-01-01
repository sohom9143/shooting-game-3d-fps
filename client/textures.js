/**
 * Procedural PBR Texture Generator (CanvasTexture).
 * Produces paired albedo (map), bumpMap, and roughnessMap textures
 * plus an atmospheric equirectangular skybox dome — zero external assets, zero 404s.
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 512) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

function configureTexture(THREE, canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function addNoiseOverlay(ctx, size, rand, alpha = 0.08, dark = true) {
  for (let i = 0; i < size * 7; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3;
    const v = dark ? Math.floor(rand() * 45) : 200 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`;
    ctx.fillRect(x, y, r, r);
  }
}

export function createFloorTextures(THREE) {
  const size = 512;
  const rand = mulberry32(101);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);
  const rough = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = rough.getContext("2d");

  // Base asphalt/tactical slate
  dctx.fillStyle = "#2b313c";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#c8c8c8";
  rctx.fillRect(0, 0, size, size);

  // Subtle 2x2 concrete-composite tiles
  const step = size / 2;
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const shade = 40 + Math.floor(rand() * 14);
      dctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
      dctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);

      // Smooth worn center on roughness map
      const g = rctx.createRadialGradient(
        gx * step + step / 2,
        gy * step + step / 2,
        20,
        gx * step + step / 2,
        gy * step + step / 2,
        step * 0.65
      );
      g.addColorStop(0, "rgba(110,110,110,0.6)");
      g.addColorStop(1, "rgba(210,210,210,0.4)");
      rctx.fillStyle = g;
      rctx.fillRect(gx * step, gy * step, step, step);
    }
  }

  // Fine tactical inner grid lines
  dctx.strokeStyle = "rgba(0, 229, 255, 0.08)";
  dctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = (i * size) / 4;
    dctx.beginPath();
    dctx.moveTo(p, 0);
    dctx.lineTo(p, size);
    dctx.moveTo(0, p);
    dctx.lineTo(size, p);
    dctx.stroke();
  }

  // Deep expansion seams
  dctx.strokeStyle = "#161a22";
  dctx.lineWidth = 6;
  bctx.strokeStyle = "#222222";
  bctx.lineWidth = 8;
  rctx.strokeStyle = "#f2f2f2";
  rctx.lineWidth = 8;
  for (const p of [0, step, size]) {
    for (const c of [dctx, bctx, rctx]) {
      c.beginPath();
      c.moveTo(p, 0);
      c.lineTo(p, size);
      c.moveTo(0, p);
      c.lineTo(size, p);
      c.stroke();
    }
  }

  // Micro corner crosshairs
  dctx.strokeStyle = "rgba(255,255,255,0.14)";
  dctx.lineWidth = 2;
  for (const x of [step / 2, step * 1.5]) {
    for (const y of [step / 2, step * 1.5]) {
      dctx.beginPath();
      dctx.moveTo(x - 8, y);
      dctx.lineTo(x + 8, y);
      dctx.moveTo(x, y - 8);
      dctx.lineTo(x, y + 8);
      dctx.stroke();
    }
  }

  addNoiseOverlay(dctx, size, rand, 0.14, true);
  addNoiseOverlay(dctx, size, rand, 0.06, false);
  addNoiseOverlay(bctx, size, rand, 0.25, true);

  return {
    map: configureTexture(THREE, diff, 14, 14, true),
    bumpMap: configureTexture(THREE, bump, 14, 14, false),
    roughnessMap: configureTexture(THREE, rough, 14, 14, false),
  };
}

export function createConcreteTextures(THREE) {
  const size = 512;
  const rand = mulberry32(202);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);
  const rough = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = rough.getContext("2d");

  dctx.fillStyle = "#5c6470";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#d8d8d8";
  rctx.fillRect(0, 0, size, size);

  // Subtle vertical weathering streaks
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const w = 6 + rand() * 24;
    const grad = dctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, "rgba(25,28,34,0.16)");
    grad.addColorStop(0.5, "rgba(25,28,34,0.03)");
    grad.addColorStop(1, "rgba(20,24,30,0.22)");
    dctx.fillStyle = grad;
    dctx.fillRect(x, 0, w, size);
  }

  // Architectural formwork panel seams
  dctx.strokeStyle = "#343a44";
  dctx.lineWidth = 4;
  bctx.strokeStyle = "#333333";
  bctx.lineWidth = 5;
  for (let i = 1; i < 2; i++) {
    const p = i * (size / 2);
    dctx.beginPath();
    dctx.moveTo(0, p);
    dctx.lineTo(size, p);
    dctx.moveTo(p, 0);
    dctx.lineTo(p, size);
    dctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, p);
    bctx.lineTo(size, p);
    bctx.moveTo(p, 0);
    bctx.lineTo(p, size);
    bctx.stroke();
  }

  // Tie holes
  for (const x of [64, 192, 320, 448]) {
    for (const y of [64, 192, 320, 448]) {
      dctx.fillStyle = "#2b3038";
      dctx.beginPath();
      dctx.arc(x, y, 5, 0, Math.PI * 2);
      dctx.fill();
      bctx.fillStyle = "#181818";
      bctx.beginPath();
      bctx.arc(x, y, 6, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  addNoiseOverlay(dctx, size, rand, 0.16, true);
  addNoiseOverlay(dctx, size, rand, 0.1, false);
  addNoiseOverlay(bctx, size, rand, 0.28, true);

  return {
    map: configureTexture(THREE, diff, 1, 1, true),
    bumpMap: configureTexture(THREE, bump, 1, 1, false),
    roughnessMap: configureTexture(THREE, rough, 1, 1, false),
  };
}

export function createWallTextures(THREE) {
  const size = 512;
  const rand = mulberry32(303);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);
  const rough = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = rough.getContext("2d");

  dctx.fillStyle = "#262c36";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#b0b0b0";
  rctx.fillRect(0, 0, size, size);

  // Ribbed ballistic steel wall slats
  for (let y = 0; y < size; y += 64) {
    dctx.fillStyle = y % 128 === 0 ? "#2d3542" : "#222832";
    dctx.fillRect(0, y + 3, size, 58);

    bctx.fillStyle = "#a8a8a8";
    bctx.fillRect(0, y + 4, size, 56);
    bctx.fillStyle = "#303030";
    bctx.fillRect(0, y, size, 4);

    // Subtle specular highlight band
    dctx.fillStyle = "rgba(180,200,230,0.05)";
    dctx.fillRect(0, y + 5, size, 10);
  }

  // Vertical structural columns
  for (const x of [0, 256]) {
    dctx.fillStyle = "#1a1f28";
    dctx.fillRect(x, 0, 14, size);
    rctx.fillStyle = "#707070";
    rctx.fillRect(x, 0, 14, size);
  }

  addNoiseOverlay(dctx, size, rand, 0.1, true);
  addNoiseOverlay(bctx, size, rand, 0.18, true);

  return {
    map: configureTexture(THREE, diff, 4, 1, true),
    bumpMap: configureTexture(THREE, bump, 4, 1, false),
    roughnessMap: configureTexture(THREE, rough, 4, 1, false),
  };
}

export function createMetalTextures(THREE) {
  const size = 512;
  const rand = mulberry32(404);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);
  const rough = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = rough.getContext("2d");

  dctx.fillStyle = "#485464";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#707070";
  rctx.fillRect(0, 0, size, size);

  // Brushed horizontal grain
  for (let i = 0; i < 650; i++) {
    const y = rand() * size;
    const w = 40 + rand() * 180;
    const x = rand() * size;
    dctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)";
    dctx.fillRect(x, y, w, 1 + rand() * 2);
  }

  // Border frame & rivets
  dctx.strokeStyle = "#2b333d";
  dctx.lineWidth = 14;
  dctx.strokeRect(7, 7, size - 14, size - 14);
  bctx.strokeStyle = "#c0c0c0";
  bctx.lineWidth = 12;
  bctx.strokeRect(8, 8, size - 16, size - 16);

  // Corrugation ribs
  for (let x = 48; x < size - 40; x += 48) {
    dctx.fillStyle = "rgba(0,0,0,0.18)";
    dctx.fillRect(x, 24, 12, size - 48);
    dctx.fillStyle = "rgba(255,255,255,0.08)";
    dctx.fillRect(x + 12, 24, 6, size - 48);
    bctx.fillStyle = "#505050";
    bctx.fillRect(x, 24, 12, size - 48);
    bctx.fillStyle = "#b8b8b8";
    bctx.fillRect(x + 12, 24, 6, size - 48);
  }

  // Rivet dots around frame
  for (let i = 28; i <= size - 28; i += 64) {
    for (const [rx, ry] of [
      [i, 18],
      [i, size - 18],
      [18, i],
      [size - 18, i],
    ]) {
      dctx.fillStyle = "#6c7a8d";
      dctx.beginPath();
      dctx.arc(rx, ry, 5, 0, Math.PI * 2);
      dctx.fill();
      bctx.fillStyle = "#ffffff";
      bctx.beginPath();
      bctx.arc(rx, ry, 5, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  return {
    map: configureTexture(THREE, diff, 1, 1, true),
    bumpMap: configureTexture(THREE, bump, 1, 1, false),
    roughnessMap: configureTexture(THREE, rough, 1, 1, false),
  };
}

export function createCrateTextures(THREE) {
  const size = 512;
  const rand = mulberry32(505);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");

  // Military olive-amber armored crate
  dctx.fillStyle = "#665c42";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#777777";
  bctx.fillRect(0, 0, size, size);

  // Horizontal slat lines
  for (let y = 0; y < size; y += 64) {
    dctx.fillStyle = y % 128 === 0 ? "rgba(0,0,0,0.08)" : "rgba(255,245,210,0.05)";
    dctx.fillRect(0, y, size, 60);
    bctx.fillStyle = "#454545";
    bctx.fillRect(0, y, size, 4);
  }

  // Diagonal reinforced brace
  dctx.strokeStyle = "#3f3827";
  dctx.lineWidth = 34;
  dctx.beginPath();
  dctx.moveTo(40, 40);
  dctx.lineTo(size - 40, size - 40);
  dctx.moveTo(size - 40, 40);
  dctx.lineTo(40, size - 40);
  dctx.stroke();

  bctx.strokeStyle = "#d0d0d0";
  bctx.lineWidth = 32;
  bctx.beginPath();
  bctx.moveTo(40, 40);
  bctx.lineTo(size - 40, size - 40);
  bctx.moveTo(size - 40, 40);
  bctx.lineTo(40, size - 40);
  bctx.stroke();

  // Outer armored frame
  dctx.strokeStyle = "#2f2a1d";
  dctx.lineWidth = 42;
  dctx.strokeRect(21, 21, size - 42, size - 42);
  bctx.strokeStyle = "#e6e6e6";
  bctx.lineWidth = 40;
  bctx.strokeRect(21, 21, size - 42, size - 42);

  // Subtle stencil label
  dctx.fillStyle = "rgba(255, 200, 90, 0.72)";
  dctx.font = "bold 38px monospace";
  dctx.textAlign = "center";
  dctx.fillText("TAC-07", size / 2, 108);

  // Corner metal brackets
  dctx.fillStyle = "#3b424c";
  for (const [cx, cy] of [
    [0, 0],
    [size - 56, 0],
    [0, size - 56],
    [size - 56, size - 56],
  ]) {
    dctx.fillRect(cx, cy, 56, 56);
  }

  addNoiseOverlay(dctx, size, rand, 0.14, true);

  return {
    map: configureTexture(THREE, diff, 1, 1, true),
    bumpMap: configureTexture(THREE, bump, 1, 1, false),
  };
}

export function createDeckTextures(THREE) {
  const size = 512;
  const rand = mulberry32(606);
  const diff = makeCanvas(size);
  const bump = makeCanvas(size);
  const rough = makeCanvas(size);

  const dctx = diff.getContext("2d");
  const bctx = bump.getContext("2d");
  const rctx = rough.getContext("2d");

  dctx.fillStyle = "#333c4a";
  dctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#707070";
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#959595";
  rctx.fillRect(0, 0, size, size);

  // Diamond tread pattern
  for (let y = 16; y < size; y += 32) {
    for (let x = 16; x < size; x += 32) {
      const alt = ((x + y) / 32) % 2 === 0;
      for (const [ctx, col, lw] of [
        [dctx, "#4f5b6e", 4],
        [bctx, "#e5e5e5", 5],
        [rctx, "#505050", 5],
      ]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(alt ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillStyle = col;
        ctx.fillRect(-7, -lw / 2, 14, lw);
        ctx.restore();
      }
    }
  }

  // Cyan perimeter panel trim lines
  dctx.strokeStyle = "rgba(0, 229, 255, 0.25)";
  dctx.lineWidth = 4;
  dctx.strokeRect(4, 4, size - 8, size - 8);

  addNoiseOverlay(dctx, size, rand, 0.1, true);

  return {
    map: configureTexture(THREE, diff, 2, 2, true),
    bumpMap: configureTexture(THREE, bump, 2, 2, false),
    roughnessMap: configureTexture(THREE, rough, 2, 2, false),
  };
}

export function createHazardTextures(THREE) {
  const size = 256;
  const rand = mulberry32(707);
  const diff = makeCanvas(size);
  const dctx = diff.getContext("2d");

  dctx.fillStyle = "#2b3038";
  dctx.fillRect(0, 0, size, size);

  // Industrial top/bottom chevron stripes
  dctx.save();
  dctx.beginPath();
  dctx.rect(0, 0, size, 64);
  dctx.clip();
  dctx.fillStyle = "#f2b705";
  dctx.fillRect(0, 0, size, 64);
  dctx.fillStyle = "#1a1d22";
  for (let x = -size; x < size * 2; x += 48) {
    dctx.beginPath();
    dctx.moveTo(x, 0);
    dctx.lineTo(x + 24, 0);
    dctx.lineTo(x - 16, 64);
    dctx.lineTo(x - 40, 64);
    dctx.closePath();
    dctx.fill();
  }
  dctx.restore();

  // Steel lower plate
  dctx.fillStyle = "#414a57";
  dctx.fillRect(0, 64, size, size - 64);
  dctx.strokeStyle = "#22272f";
  dctx.lineWidth = 8;
  dctx.strokeRect(4, 68, size - 8, size - 72);

  addNoiseOverlay(dctx, size, rand, 0.16, true);

  return {
    map: configureTexture(THREE, diff, 2, 1, true),
  };
}

/**
 * Generates an atmospheric twilight/golden-hour sky dome texture.
 */
export function createSkyboxTexture(THREE) {
  const w = 1024;
  const h = 512;
  const rand = mulberry32(808);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Sky gradient: deep twilight zenith -> crisp steel blue -> warm amber horizon glow
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#0b1426");
  grad.addColorStop(0.28, "#162d50");
  grad.addColorStop(0.46, "#3a5c7e");
  grad.addColorStop(0.52, "#d88a5b");
  grad.addColorStop(0.56, "#f4b87e");
  grad.addColorStop(0.62, "#243040");
  grad.addColorStop(1.0, "#0e1218");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp glowing sun disc
  const sunX = w * 0.72;
  const sunY = h * 0.44;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 170);
  sunGlow.addColorStop(0.0, "rgba(255, 250, 230, 1)");
  sunGlow.addColorStop(0.08, "rgba(255, 224, 165, 0.9)");
  sunGlow.addColorStop(0.3, "rgba(255, 160, 95, 0.32)");
  sunGlow.addColorStop(1.0, "rgba(255, 120, 60, 0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
  ctx.fill();

  // Soft layered atmospheric cloud bands
  for (let i = 0; i < 36; i++) {
    const cx = rand() * w;
    const cy = h * (0.24 + rand() * 0.24);
    const rw = 50 + rand() * 140;
    const rh = 6 + rand() * 18;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
    const alpha = 0.04 + rand() * 0.09;
    cg.addColorStop(0, `rgba(255, 215, 185, ${alpha})`);
    cg.addColorStop(1, "rgba(255, 215, 185, 0)");
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Faint high-altitude stars
  for (let i = 0; i < 120; i++) {
    const sx = rand() * w;
    const sy = rand() * h * 0.28;
    ctx.fillStyle = `rgba(235, 245, 255, ${0.25 + rand() * 0.55})`;
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

export function createTexturePack(THREE) {
  return {
    floor: createFloorTextures(THREE),
    concrete: createConcreteTextures(THREE),
    wall: createWallTextures(THREE),
    metal: createMetalTextures(THREE),
    crate: createCrateTextures(THREE),
    deck: createDeckTextures(THREE),
    hazard: createHazardTextures(THREE),
    skybox: createSkyboxTexture(THREE),
  };
}
