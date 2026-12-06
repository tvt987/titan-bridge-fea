import * as THREE from 'three';
import { DisposableRegistry, type PbrTextureStack } from './proceduralPbrFoundry';
import type { PickedBridgeElement } from '../engine/fjordBridge3dEngine';

// ---------------------------------------------------------------------------
// Deterministic Seeded Noise Helpers (Zero External Assets, 100% Procedural)
// ---------------------------------------------------------------------------

function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function hash2Periodic(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  return hash2(x, y, seed);
}

function smoothFade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smoothFade(x - x0);
  const ty = smoothFade(y - y0);
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x0 + 1, y0, seed);
  const v01 = hash2(x0, y0 + 1, seed);
  const v11 = hash2(x0 + 1, y0 + 1, seed);
  const nx0 = v00 + (v10 - v00) * tx;
  const nx1 = v01 + (v11 - v01) * tx;
  return nx0 + (nx1 - nx0) * ty;
}

function periodicNoise(u: number, v: number, freq: number, seed: number): number {
  const p = Math.max(1, Math.round(freq));
  const fx = u * p;
  const fy = v * p;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smoothFade(fx - x0);
  const ty = smoothFade(fy - y0);
  const v00 = hash2Periodic(x0, y0, p, seed);
  const v10 = hash2Periodic(x0 + 1, y0, p, seed);
  const v01 = hash2Periodic(x0, y0 + 1, p, seed);
  const v11 = hash2Periodic(x0 + 1, y0 + 1, p, seed);
  return (v00 + (v10 - v00) * tx) * (1 - ty) + (v01 + (v11 - v01) * tx) * ty;
}

function periodicFbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * periodicNoise(u, v, f, seed + i * 71);
    norm += amp;
    f *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function ridgedFbm2D(x: number, y: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, y * freq, seed + i * 101);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += amp * ridge * ridge;
    norm += amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(v * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-5));
  return t * t * (3 - 2 * t);
}

function buildSobelNormal(height: Float32Array, size: number, strength: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(size * size * 4));
  const mask = size - 1;
  const sample = (x: number, y: number): number => height[(y & mask) * size + (x & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      out[idx] = clampByte(-dx * inv * 0.5 + 0.5);
      out[idx + 1] = clampByte(-dy * inv * 0.5 + 0.5);
      out[idx + 2] = clampByte(inv * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function wrapTex(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  rx: number,
  ry: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Crisp Scandinavian Architectural C60 Precast Concrete PBR Stack
//    (Clean light silver-ivory Nordic concrete - zero dark muddy brown stripes)
// ---------------------------------------------------------------------------

export function createNordicConcretePbr(registry: DisposableRegistry): PbrTextureStack {
  const size = 256;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const panelV = (v * 4) % 1;
    const jointH = panelV < 0.012 || panelV > 0.988 ? 1.0 : 0.0;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const panelU = (u * 2) % 1;
      const jointV = panelU < 0.01 || panelU > 0.99 ? 1.0 : 0.0;
      const joint = Math.max(jointH, jointV);

      const fine = periodicFbm(u, v, 16, 4, 211);
      const subtleCloud = periodicFbm(u, v, 4, 3, 257);

      const tieU = ((u * 2 + 0.5) % 1) - 0.5;
      const tieV = ((v * 4 + 0.5) % 1) - 0.5;
      const tieD = Math.hypot(tieU * 0.75, tieV * 0.5);
      const tieHole = tieD < 0.022 ? 1.0 - tieD / 0.022 : 0.0;

      // Bright cool architectural Nordic precast concrete (Hardanger / Millau aesthetic)
      const base = 0.80 + (subtleCloud - 0.5) * 0.065 + (fine - 0.5) * 0.055;
      const lum = clamp01(base - joint * 0.085 - tieHole * 0.14);

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(lum * 0.96);
      albedo[idx + 1] = clampByte(lum * 0.98);
      albedo[idx + 2] = clampByte(lum * 1.01);
      albedo[idx + 3] = 255;

      const rg = clampByte(clamp01(0.62 + (1 - fine) * 0.16 + joint * 0.14));
      rough[idx] = rg;
      rough[idx + 1] = rg;
      rough[idx + 2] = rg;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.58 + (fine - 0.5) * 0.16 - joint * 0.28 - tieHole * 0.45);
    }
  }

  const normalRgba = buildSobelNormal(height, size, 1.85);
  const map = wrapTex(albedo, size, THREE.SRGBColorSpace, 1, 3);
  const normalMap = wrapTex(normalRgba, size, THREE.NoColorSpace, 1, 3);
  const roughnessMap = wrapTex(rough, size, THREE.NoColorSpace, 1, 3);
  registry.trackMany([map, normalMap, roughnessMap]);

  const stack: PbrTextureStack = {
    id: 'nordic-c60-concrete',
    size,
    map,
    normalMap,
    roughnessMap,
    setRepeat(rx: number, ry: number) {
      map.repeat.set(rx, ry);
      normalMap.repeat.set(rx, ry);
      roughnessMap.repeat.set(rx, ry);
      return stack;
    },
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
  return stack;
}

// ---------------------------------------------------------------------------
// 2. High-Relief Striated Norwegian Granite Rock Strata PBR Stack
//    (Neutral bright rock micro-detail designed to pair with 3D elevation vertex colors!)
// ---------------------------------------------------------------------------

export function createNordicGraniteStrataPbr(registry: DisposableRegistry): PbrTextureStack {
  const size = 256;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = periodicFbm(u, v, 4, 3, 701) * 0.22;
      // Organic fractured Nordic granite crags + subtle geological cleavage strata
      const strata = 0.5 + 0.5 * Math.sin(((u * 0.28 + v * 0.96) * 5.0 + warp * 9.0) * Math.PI * 2);
      const ridgeRaw = 1.0 - Math.abs(periodicFbm(u, v, 6, 4, 733) * 2.0 - 1.0);
      const crag = ridgeRaw * ridgeRaw;
      const micro = periodicFbm(u, v, 20, 3, 773);

      const h = clamp01(crag * 0.62 + strata * 0.14 + micro * 0.24);
      height[y * size + x] = h;

      // High-value neutral albedo (0.78..1.0) so vertexColors drive snow & granite cleanly
      const lum = clamp01(0.79 + h * 0.21);
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(lum * 0.98);
      albedo[idx + 1] = clampByte(lum * 0.99);
      albedo[idx + 2] = clampByte(lum);
      albedo[idx + 3] = 255;

      const rg = clampByte(clamp01(0.8 + (1.0 - h) * 0.16));
      rough[idx] = rg;
      rough[idx + 1] = rg;
      rough[idx + 2] = rg;
      rough[idx + 3] = 255;
    }
  }

  const normalRgba = buildSobelNormal(height, size, 2.55);
  const map = wrapTex(albedo, size, THREE.SRGBColorSpace, 6, 6);
  const normalMap = wrapTex(normalRgba, size, THREE.NoColorSpace, 6, 6);
  const roughnessMap = wrapTex(rough, size, THREE.NoColorSpace, 6, 6);
  registry.trackMany([map, normalMap, roughnessMap]);

  const stack: PbrTextureStack = {
    id: 'nordic-granite-strata',
    size,
    map,
    normalMap,
    roughnessMap,
    setRepeat(rx: number, ry: number) {
      map.repeat.set(rx, ry);
      normalMap.repeat.set(rx, ry);
      roughnessMap.repeat.set(rx, ry);
      return stack;
    },
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
  return stack;
}

// ---------------------------------------------------------------------------
// 3. Corrugated ISO 40ft Shipping Container Steel PBR Stack
// ---------------------------------------------------------------------------

export function createCorrugatedContainerPbr(registry: DisposableRegistry): PbrTextureStack {
  const size = 256;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const isRail = v < 0.09 || v > 0.91;
    const isLogoBand = v > 0.42 && v < 0.56;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const isCornerPost = u < 0.055 || u > 0.945;
      const rib = 0.5 + 0.5 * Math.cos(u * 26 * Math.PI * 2);
      const grime = periodicFbm(u, v, 8, 3, 419);

      let lum = 0.78 + rib * 0.22 - grime * 0.08;
      let h = 0.35 + rib * 0.55;
      let rg = 0.44 + (1 - rib) * 0.16;

      if (isRail || isCornerPost) {
        lum = 0.72 - grime * 0.06;
        h = 0.92;
        rg = 0.52;
      } else if (isLogoBand && u > 0.24 && u < 0.76) {
        // Subtle light maritime shipping-line stenciled stripe across corrugated ribs
        lum = lerp(lum, 0.98, 0.42);
      }

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(lum);
      albedo[idx + 1] = clampByte(lum);
      albedo[idx + 2] = clampByte(lum);
      albedo[idx + 3] = 255;

      const rb = clampByte(rg);
      rough[idx] = rb;
      rough[idx + 1] = rb;
      rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = h;
    }
  }

  const normalRgba = buildSobelNormal(height, size, 3.8);
  const map = wrapTex(albedo, size, THREE.SRGBColorSpace, 1, 1);
  const normalMap = wrapTex(normalRgba, size, THREE.NoColorSpace, 1, 1);
  const roughnessMap = wrapTex(rough, size, THREE.NoColorSpace, 1, 1);
  registry.trackMany([map, normalMap, roughnessMap]);

  const stack: PbrTextureStack = {
    id: 'corrugated-iso-container',
    size,
    map,
    normalMap,
    roughnessMap,
    setRepeat(rx: number, ry: number) {
      map.repeat.set(rx, ry);
      normalMap.repeat.set(rx, ry);
      roughnessMap.repeat.set(rx, ry);
      return stack;
    },
    dispose() {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
  return stack;
}

// ---------------------------------------------------------------------------
// 4. Norwegian Fjord Granite Mountains, Snow Ridges & Multi-Tier Spruces
// ---------------------------------------------------------------------------

function evalHeadlandHeight(side: -1 | 1, wx: number, wz: number, deckY: number): number {
  // Natural glacier fjord bay widens gracefully in the foreground (+Z) while staying dramatic & tight at the bridge span (z=0)
  const bayFlare = smoothstep(26.0, 128.0, wz) * 48.0;
  const inland = side * wx - (54.0 + bayFlare);
  if (inland <= 0) return -7.5;

  const shoreT = clamp01(inland / 64.0);
  const steepWall = Math.pow(shoreT, 0.68);
  const ridged = ridgedFbm2D(wx * 0.017 + side * 3.1, wz * 0.016 + 1.7, 4, 821);
  const macro = valueNoise2D(wx * 0.0085 + 5.2, wz * 0.0085 - 2.3, 863);
  const coastCape = Math.exp(-Math.pow(wz / 82.0, 2)) * 14.5 * clamp01(shoreT * 1.6);
  const flankPeak = Math.exp(-Math.pow((Math.abs(wz) - 64.0) / 48.0, 2)) * 22.0 * smoothstep(0.18, 0.85, shoreT);

  let y = -6.8 + steepWall * (25.0 + ridged * 38.0 + macro * 14.0) + coastCape + flankPeak;

  // Carve crisp rock-cut highway approach shelf aligned with bridge viaduct at z = 0
  const roadBlend = Math.exp(-Math.pow(wz / 5.6, 2)) * smoothstep(0.12, 0.42, shoreT);
  if (side * wx > 60 && roadBlend > 0.02) {
    const shelfY = deckY - 0.88;
    y = lerp(y, shelfY, roadBlend * 0.92);
  }
  return y;
}

function applyFjordBiomeVertexColors(
  geo: THREE.BufferGeometry,
  snowStartY: number,
  snowFullY: number,
  isDistantPeak = false,
): void {
  geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const wetShore = new THREE.Color('#283644');
  const pineMeadow = new THREE.Color('#274c35');
  const alpineHeath = new THREE.Color('#3b5d42');
  const graniteDark = new THREE.Color('#475567');
  const graniteLight = new THREE.Color('#6a7a8d');
  const glacialSnow = new THREE.Color('#f1f7fd');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = clamp01(norm.getY(i));
    const slope = 1.0 - ny;
    const patch = valueNoise2D(x * 0.045, z * 0.045, 911);

    // Base elevation transition: wet slate waterline -> Nordic emerald pine & heather
    const vegT = smoothstep(2.2, 11.5, y);
    tmp.copy(wetShore).lerp(patch > 0.5 ? alpineHeath : pineMeadow, vegT);

    // Steep glaciated granite cliff strata exposure
    const cliffExposure = smoothstep(0.16, 0.44, slope) * smoothstep(3.0, 14.0, y);
    const highRock = smoothstep(snowStartY - 12.0, snowStartY + 2.0, y) * 0.62;
    const rockMix = clamp01(Math.max(cliffExposure, highRock));
    const rockCol = patch > 0.48 ? graniteLight : graniteDark;
    tmp.lerp(rockCol, rockMix);

    // Crisp alpine snow-dusted summits & glacial couloirs (clings to ledges/crests, leaves sheer rock exposed)
    const snowElev = smoothstep(snowStartY + (patch - 0.5) * 9.0, snowFullY + (patch - 0.5) * 7.0, y);
    const snowSlopeHold = 1.0 - smoothstep(0.36, 0.68, slope);
    const snowFactor = clamp01(snowElev * (isDistantPeak ? Math.max(0.32, snowSlopeHold) : snowSlopeHold));
    tmp.lerp(glacialSnow, snowFactor);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createStarSpruceTierGeometry(
  baseRadius: number,
  height: number,
  lobes: number,
): THREE.BufferGeometry {
  const segs = lobes * 2;
  const geo = new THREE.ConeGeometry(baseRadius, height, segs, 1, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < height * 0.42) {
      const ang = Math.atan2(z, x);
      const flute = 0.78 + 0.22 * Math.cos(ang * lobes);
      pos.setX(i, x * flute);
      pos.setZ(i, z * flute);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildNordicFjordTerrain(
  scene: THREE.Scene,
  concreteMat: THREE.MeshStandardMaterial,
  lampGlowMat: THREE.MeshStandardMaterial,
  deckY: number,
  halfSpan: number,
  approachSpan: number,
  reg: DisposableRegistry,
): void {
  const granitePbr = createNordicGraniteStrataPbr(reg);
  const terrainMat = reg.track(
    new THREE.MeshStandardMaterial({
      map: granitePbr.map,
      normalMap: granitePbr.normalMap,
      roughnessMap: granitePbr.roughnessMap,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );

  // Highway approach abutments & backstay anchor blocks seated into carved rock headlands
  const abutmentGeo = reg.track(new THREE.BoxGeometry(12.5, 16.0, 11.4));
  const anchorBlockGeo = reg.track(new THREE.BoxGeometry(7.8, 8.2, 9.6));
  const abutmentInst = new THREE.InstancedMesh(abutmentGeo, concreteMat, 2);
  const anchorInst = new THREE.InstancedMesh(anchorBlockGeo, concreteMat, 2);
  abutmentInst.castShadow = true;
  abutmentInst.receiveShadow = true;
  anchorInst.castShadow = true;
  const dummy = new THREE.Object3D();

  for (let idx = 0; idx < 2; idx++) {
    const side: -1 | 1 = idx === 0 ? -1 : 1;
    const geo = reg.track(new THREE.PlaneGeometry(185, 290, 58, 58));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const centerX = side * 144;

    for (let i = 0; i < pos.count; i++) {
      const wx = centerX + pos.getX(i);
      const wz = pos.getZ(i);
      pos.setY(i, evalHeadlandHeight(side, wx, wz, deckY));
    }
    applyFjordBiomeVertexColors(geo, 36.0, 56.0, false);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.position.set(centerX, 0, 0);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);

    dummy.position.set(side * (halfSpan + approachSpan - 1), deckY - 7.5, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    abutmentInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(side * 75.5, deckY - 3.6, 0);
    dummy.updateMatrix();
    anchorInst.setMatrixAt(idx, dummy.matrix);
  }
  abutmentInst.instanceMatrix.needsUpdate = true;
  anchorInst.instanceMatrix.needsUpdate = true;
  scene.add(abutmentInst, anchorInst);

  // Towering Glacial Hardanger / Geiranger Distant Alpine Fjord Ranges
  const buildAlpineRange = (
    centerZ: number,
    width: number,
    depth: number,
    peakH: number,
    notchX: number,
    notchWidth: number,
    seedShift: number,
    snowStart: number,
    snowFull: number,
  ): void => {
    const geo = reg.track(new THREE.PlaneGeometry(width, depth, 88, 24));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const v = (lz + depth * 0.5) / depth;
      const envZ = Math.pow(Math.sin(clamp01(v) * Math.PI), 0.72);
      const ridge1 = ridgedFbm2D(lx * 0.0095 + seedShift, lz * 0.011 + seedShift * 1.7, 4, 947);
      const ridge2 = ridgedFbm2D(lx * 0.022 - seedShift, lz * 0.024, 3, 983);
      // U-shaped glacier fjord valley opening framing the distant channel
      const valley = 1.0 - 0.76 * Math.exp(-Math.pow((lx - notchX) / notchWidth, 2));
      const shoulderBoost = 1.0 + 0.35 * Math.exp(-Math.pow((Math.abs(lx - notchX) - notchWidth * 1.45) / 68.0, 2));
      const y = -8.0 + envZ * valley * shoulderBoost * (16.0 + ridge1 * peakH + ridge2 * 18.0);
      pos.setY(i, y);
    }
    applyFjordBiomeVertexColors(geo, snowStart, snowFull, true);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.position.set(0, 0, centerZ);
    scene.add(mesh);
  };

  // Primary Norwegian fjord mountain wall framing the bridge span
  buildAlpineRange(-188, 680, 148, 86, 12, 66, 1.4, 38.0, 62.0);
  // High snow-capped alpine glacier peaks rising further down the fjord corridor
  buildAlpineRange(-315, 820, 155, 118, -32, 92, 4.9, 44.0, 74.0);
  // Behind-camera enclosing fjord ridge for 360-degree orbit continuity
  buildAlpineRange(255, 680, 130, 62, 0, 72, 8.3, 36.0, 58.0);

  // Classic Red-and-White Norwegian Coastal Fjord Lighthouse on North Headland Promontory
  const lhX = -71;
  const lhZ = 24;
  const lhGroundY = evalHeadlandHeight(-1, lhX, lhZ, deckY);
  const lhGroup = new THREE.Group();
  lhGroup.position.set(lhX, Math.max(10.5, lhGroundY - 0.6), lhZ);

  const lhWhiteMat = reg.track(new THREE.MeshStandardMaterial({ color: '#f3f7fc', roughness: 0.45, metalness: 0.08 }));
  const lhRedMat = reg.track(new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.42, metalness: 0.12 }));
  const lhDarkMat = reg.track(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.68 }));

  const lhPlinth = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.75, 2.25, 2.2, 10)), concreteMat);
  lhPlinth.position.y = 1.1;
  lhPlinth.castShadow = true;
  const lhTowerLow = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.22, 1.56, 3.8, 12)), lhWhiteMat);
  lhTowerLow.position.y = 4.0;
  lhTowerLow.castShadow = true;
  const lhRedBand = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.06, 1.22, 2.4, 12)), lhRedMat);
  lhRedBand.position.y = 7.1;
  lhRedBand.castShadow = true;
  const lhGallery = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.38, 1.24, 0.38, 12)), lhDarkMat);
  lhGallery.position.y = 8.45;
  const lhLantern = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.76, 0.78, 1.45, 12)), lampGlowMat);
  lhLantern.position.y = 9.35;
  const lhCupola = new THREE.Mesh(reg.track(new THREE.ConeGeometry(0.92, 1.05, 12)), lhRedMat);
  lhCupola.position.y = 10.55;
  lhGroup.add(lhPlinth, lhTowerLow, lhRedBand, lhGallery, lhLantern, lhCupola);
  scene.add(lhGroup);

  // 280 Layered 3-Tier Sculpted Nordic Alpine Spruces rooted to exact headland heightfield!
  const treeCount = 280;
  const trunkGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.28, 2.4, 6));
  const tier1Geo = reg.track(createStarSpruceTierGeometry(1.85, 3.3, 6));
  const tier2Geo = reg.track(createStarSpruceTierGeometry(1.38, 2.95, 6));
  const tier3Geo = reg.track(createStarSpruceTierGeometry(0.84, 2.55, 5));

  const trunkMat = reg.track(new THREE.MeshStandardMaterial({ color: '#3b2c22', roughness: 0.92 }));
  const foliageMat = reg.track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.84, metalness: 0.02 }));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const tier1Inst = new THREE.InstancedMesh(tier1Geo, foliageMat, treeCount);
  const tier2Inst = new THREE.InstancedMesh(tier2Geo, foliageMat, treeCount);
  const tier3Inst = new THREE.InstancedMesh(tier3Geo, foliageMat, treeCount);
  tier1Inst.castShadow = true;
  tier2Inst.castShadow = true;

  const sprucePalette = [
    new THREE.Color('#163827'),
    new THREE.Color('#1d4730'),
    new THREE.Color('#235238'),
    new THREE.Color('#1a3f2f'),
    new THREE.Color('#2d5c42'),
  ];
  const frostedTip = new THREE.Color('#7ca094');
  const tmpCol = new THREE.Color();

  let placed = 0;
  for (let attempt = 0; attempt < 900 && placed < treeCount; attempt++) {
    const side: -1 | 1 = attempt % 2 === 0 ? -1 : 1;
    const r1 = hash2(attempt, 17, 307);
    const r2 = hash2(attempt, 53, 613);
    const r3 = hash2(attempt, 97, 881);

    const wx = side * (62 + r1 * 102);
    const wz = (r2 - 0.5) * 215;
    if (Math.abs(wz) < 11.5) continue; // Keep highway corridor clear
    if (side === -1 && wz > 36 && wx > -92) continue; // Keep foreground left camera border clean
    if (side === -1 && Math.hypot(wx - lhX, wz - lhZ) < 8.5) continue; // Keep lighthouse promontory clear

    const groundY = evalHeadlandHeight(side, wx, wz, deckY);
    if (groundY < 4.5 || groundY > 40.5) continue; // Natural timberline

    const scale = (0.78 + r3 * 1.15) * (1.0 - smoothstep(28.0, 40.0, groundY) * 0.34);
    const yaw = r1 * Math.PI * 2;
    const baseY = groundY - 0.35;

    dummy.position.set(wx, baseY + 1.1 * scale, wz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(wx, baseY + 2.75 * scale, wz);
    dummy.rotation.set(0, yaw + 0.3, 0);
    dummy.updateMatrix();
    tier1Inst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(wx, baseY + 4.55 * scale, wz);
    dummy.rotation.set(0, yaw + 0.9, 0);
    dummy.updateMatrix();
    tier2Inst.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(wx, baseY + 6.25 * scale, wz);
    dummy.rotation.set(0, yaw + 1.5, 0);
    dummy.updateMatrix();
    tier3Inst.setMatrixAt(placed, dummy.matrix);

    const frostMix = smoothstep(29.0, 39.5, groundY) * 0.45;
    tmpCol.copy(sprucePalette[placed % sprucePalette.length]).lerp(frostedTip, frostMix);
    tier1Inst.setColorAt(placed, tmpCol);
    tmpCol.multiplyScalar(1.07);
    tier2Inst.setColorAt(placed, tmpCol);
    tmpCol.lerp(frostedTip, frostMix * 0.7);
    tier3Inst.setColorAt(placed, tmpCol);
    placed++;
  }

  // Hide unused slots if any
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = placed; i < treeCount; i++) {
    trunkInst.setMatrixAt(i, dummy.matrix);
    tier1Inst.setMatrixAt(i, dummy.matrix);
    tier2Inst.setMatrixAt(i, dummy.matrix);
    tier3Inst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  tier1Inst.instanceMatrix.needsUpdate = true;
  tier2Inst.instanceMatrix.needsUpdate = true;
  tier3Inst.instanceMatrix.needsUpdate = true;
  if (tier1Inst.instanceColor) tier1Inst.instanceColor.needsUpdate = true;
  if (tier2Inst.instanceColor) tier2Inst.instanceColor.needsUpdate = true;
  if (tier3Inst.instanceColor) tier3Inst.instanceColor.needsUpdate = true;
  scene.add(trunkInst, tier1Inst, tier2Inst, tier3Inst);
}

// ---------------------------------------------------------------------------
// 5. Sculpted Architectural A-Frame / Inverted-Y Concrete & Titanium Pylons
//    (Hardanger / Millau Viaduct Aesthetic + Glass Observation Gallery + Saddles)
// ---------------------------------------------------------------------------

/**
 * Builds a smoothly tapered chamfered-octagon architectural concrete leg
 * directly between 3D endpoints p0 -> p1 with independent X/Z tapering!
 */
function createTaperedChamferedBeamGeo(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  rx0: number,
  rz0: number,
  rx1: number,
  rz1: number,
  chamfer = 0.24,
): THREE.BufferGeometry {
  const ringProfile: readonly [number, number][] = [
    [1 - chamfer, 1],
    [1, 1 - chamfer],
    [1, -(1 - chamfer)],
    [1 - chamfer, -1],
    [-(1 - chamfer), -1],
    [-1, -(1 - chamfer)],
    [-1, 1 - chamfer],
    [-(1 - chamfer), 1],
  ];
  const n = ringProfile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const length = p0.distanceTo(p1);
  const vRepeat = Math.max(1, length / 12);

  // 2 rings (start & end) with duplicate seam vertex for clean cylindrical UV wrap
  const rings = 2;
  for (let r = 0; r < rings; r++) {
    const t = r / (rings - 1);
    const cx = lerp(p0.x, p1.x, t);
    const cy = lerp(p0.y, p1.y, t);
    const cz = lerp(p0.z, p1.z, t);
    const rx = lerp(rx0, rx1, t);
    const rz = lerp(rz0, rz1, t);
    for (let i = 0; i <= n; i++) {
      const [px, pz] = ringProfile[i % n];
      positions.push(cx + px * rx, cy, cz + pz * rz);
      uvs.push(i / n, t * vRepeat);
    }
  }

  const stride = n + 1;
  for (let i = 0; i < n; i++) {
    const a = i;
    const b = i + 1;
    const c = stride + i;
    const d = stride + i + 1;
    indices.push(a, c, b, b, c, d);
  }

  // Top & bottom cap fans
  const botCenter = positions.length / 3;
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < n; i++) {
    indices.push(botCenter, i, i + 1);
  }

  const topCenter = positions.length / 3;
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < n; i++) {
    indices.push(topCenter, stride + i + 1, stride + i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface PylonBuildConfig {
  readonly xPos: number;
  readonly id: string;
  readonly label: string;
  readonly deckY: number;
  readonly pylonNeckY: number;
  readonly pylonTopY: number;
  readonly concreteMat: THREE.MeshStandardMaterial;
  readonly titaniumMat: THREE.MeshStandardMaterial;
  readonly pylonFloodMat: THREE.MeshStandardMaterial;
  readonly beaconMat: THREE.MeshStandardMaterial;
  readonly lampGlowMat: THREE.MeshStandardMaterial;
  readonly pickTargets: THREE.Object3D[];
  readonly reg: DisposableRegistry;
}

export function buildArchitecturalAFramePylon(scene: THREE.Scene, cfg: PylonBuildConfig): void {
  const {
    xPos,
    id,
    label,
    deckY,
    pylonNeckY,
    pylonTopY,
    concreteMat,
    titaniumMat,
    pylonFloodMat,
    beaconMat,
    lampGlowMat,
    pickTargets,
    reg,
  } = cfg;

  const group = new THREE.Group();
  group.position.set(xPos, 0, 0);

  // 1. Chamfered 3-Tier Ice-Breaker Cutwater Marine Caisson Foundation + AO Waterline Collar
  const makeCutwaterShape = (rx: number, rz: number, noseZ: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(0, noseZ);
    s.lineTo(rx, rz);
    s.lineTo(rx, -rz);
    s.lineTo(0, -noseZ);
    s.lineTo(-rx, -rz);
    s.lineTo(-rx, rz);
    s.closePath();
    return s;
  };

  const wetBasaltMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1f2d3b', roughness: 0.36, metalness: 0.16 }),
  );
  const darkTrimMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#2b3b4e', roughness: 0.38, metalness: 0.65 }),
  );
  const galleryGlassMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#102d4a',
      emissive: new THREE.Color('#275b88'),
      emissiveIntensity: 0.32,
      roughness: 0.08,
      metalness: 0.82,
    }),
  );

  // Submerged & splash-zone dark wet granite caisson plinth
  const lowerCaissonGeo = reg.track(
    new THREE.ExtrudeGeometry(makeCutwaterShape(5.0, 6.2, 11.4), {
      depth: 3.6,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.3,
      bevelThickness: 0.25,
    }),
  );
  lowerCaissonGeo.rotateX(-Math.PI / 2);
  const lowerCaisson = new THREE.Mesh(lowerCaissonGeo, wetBasaltMat);
  lowerCaisson.position.y = -2.4;
  lowerCaisson.castShadow = true;
  lowerCaisson.receiveShadow = true;
  group.add(lowerCaisson);

  // Brushed-titanium marine fender ice-armor belt at waterline
  const fenderGeo = reg.track(
    new THREE.ExtrudeGeometry(makeCutwaterShape(5.28, 6.42, 11.68), {
      depth: 0.42,
      bevelEnabled: false,
    }),
  );
  fenderGeo.rotateX(-Math.PI / 2);
  const fenderMesh = new THREE.Mesh(fenderGeo, darkTrimMat);
  fenderMesh.position.y = 0.68;
  group.add(fenderMesh);

  // Upper stepped architectural concrete pier cap deck
  const upperCaissonGeo = reg.track(
    new THREE.ExtrudeGeometry(makeCutwaterShape(4.1, 5.4, 9.9), {
      depth: 2.35,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.24,
      bevelThickness: 0.22,
    }),
  );
  upperCaissonGeo.rotateX(-Math.PI / 2);
  const upperCaisson = new THREE.Mesh(upperCaissonGeo, concreteMat);
  upperCaisson.position.y = 1.15;
  upperCaisson.castShadow = true;
  upperCaisson.receiveShadow = true;
  group.add(upperCaisson);

  // Dual-layer crisp waterline surf/foam collar hugging the cutwater prow
  const foamOuterMat = reg.track(
    new THREE.MeshBasicMaterial({ color: '#eef8ff', transparent: true, opacity: 0.48, depthWrite: false }),
  );
  const foamShape = makeCutwaterShape(6.2, 7.2, 13.0);
  foamShape.holes.push(makeCutwaterShape(4.95, 6.1, 11.2));
  const foamGeo = reg.track(new THREE.ShapeGeometry(foamShape));
  foamGeo.rotateX(-Math.PI / 2);
  const foamRing = new THREE.Mesh(foamGeo, foamOuterMat);
  foamRing.position.y = 0.11;
  group.add(foamRing);

  const innerFoamMat = reg.track(
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.68, depthWrite: false }),
  );
  const innerFoamShape = makeCutwaterShape(5.55, 6.62, 12.05);
  innerFoamShape.holes.push(makeCutwaterShape(4.95, 6.1, 11.2));
  const innerFoamGeo = reg.track(new THREE.ShapeGeometry(innerFoamShape));
  innerFoamGeo.rotateX(-Math.PI / 2);
  const innerFoamRing = new THREE.Mesh(innerFoamGeo, innerFoamMat);
  innerFoamRing.position.y = 0.14;
  group.add(innerFoamRing);

  // 2. Sculpted Tapered Chamfered A-Frame / Inverted-Y Concrete & Titanium Legs
  const zBase = 7.15;
  const zDeck = 5.55;
  const zNeck = 1.05;
  const yBase = 3.35;
  const yDeckJoint = deckY + 0.55;

  const legSegments: readonly [THREE.Vector3, THREE.Vector3, number, number, number, number][] = [
    // Lower battered piers (caisson -> roadway portal)
    [new THREE.Vector3(0, yBase, -zBase), new THREE.Vector3(0, yDeckJoint, -zDeck), 1.98, 1.38, 1.66, 1.18],
    [new THREE.Vector3(0, yBase, zBase), new THREE.Vector3(0, yDeckJoint, zDeck), 1.98, 1.38, 1.66, 1.18],
    // Upper sweeping A-frame legs (roadway -> inverted-Y neck convergence)
    [new THREE.Vector3(0, yDeckJoint - 0.15, -zDeck), new THREE.Vector3(0, pylonNeckY + 0.25, -zNeck), 1.66, 1.16, 1.24, 0.94],
    [new THREE.Vector3(0, yDeckJoint - 0.15, zDeck), new THREE.Vector3(0, pylonNeckY + 0.25, zNeck), 1.66, 1.16, 1.24, 0.94],
  ];

  for (const [p0, p1, rx0, rz0, rx1, rz1] of legSegments) {
    const legGeo = reg.track(createTaperedChamferedBeamGeo(p0, p1, rx0, rz0, rx1, rz1, 0.28));
    const legMesh = new THREE.Mesh(legGeo, concreteMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    group.add(legMesh);

    // Recessed brushed-titanium structural architectural spine along both +-X faces of each leg
    for (const xSign of [-1, 1]) {
      const sp0 = new THREE.Vector3(xSign * (rx0 * 0.96), p0.y + 0.3, p0.z);
      const sp1 = new THREE.Vector3(xSign * (rx1 * 0.96), p1.y - 0.2, p1.z);
      const spineGeo = reg.track(createTaperedChamferedBeamGeo(sp0, sp1, 0.16, rz0 * 0.34, 0.14, rz1 * 0.32, 0.15));
      const spineMesh = new THREE.Mesh(spineGeo, titaniumMat);
      group.add(spineMesh);
    }
  }

  // 3. Precision Concrete Portal Cross-Struts, Haunches & Diagonal V-Bracing
  const addStrut = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    radX: number,
    radZ: number,
    mat: THREE.Material,
  ): void => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const box = new THREE.Mesh(reg.track(new THREE.BoxGeometry(radX * 2, len, radZ * 2)), mat);
    box.position.copy(p0).addScaledVector(dir, 0.5);
    box.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  };

  // Lower deck-support concrete crossbeam + sculpted chamfered haunches
  const lowerBeam = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.2, 1.95, zDeck * 2.08)), concreteMat);
  lowerBeam.position.set(0, deckY - 1.55, 0);
  lowerBeam.castShadow = true;
  lowerBeam.receiveShadow = true;
  group.add(lowerBeam);

  // Titanium fascia trim on roadway crossbeam
  const lowerTrim = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.38, 0.32, zDeck * 1.96)), titaniumMat);
  lowerTrim.position.set(0, deckY - 0.68, 0);
  group.add(lowerTrim);

  // Tapered concrete corbel haunches under lower crossbeam
  for (const zSign of [-1, 1]) {
    addStrut(
      new THREE.Vector3(0, deckY - 4.4, zSign * (zDeck + 0.2)),
      new THREE.Vector3(0, deckY - 1.6, zSign * (zDeck - 2.2)),
      1.12,
      0.62,
      concreteMat,
    );
  }

  // Mid-tower architectural portal cross-strut (y = 26.8) + crisp diagonal V-braces
  const midY = 26.8;
  const midT = (midY - yDeckJoint) / (pylonNeckY - yDeckJoint);
  const zMid = lerp(zDeck, zNeck, midT);
  const midBeam = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.35, 1.38, zMid * 2.02)), concreteMat);
  midBeam.position.set(0, midY, 0);
  midBeam.castShadow = true;
  group.add(midBeam);

  // Diagonal architectural titanium/concrete K-braces framing the upper portal opening
  const diagBottomY = deckY + 2.4;
  const diagBottomZ = lerp(zDeck, zNeck, (diagBottomY - yDeckJoint) / (pylonNeckY - yDeckJoint)) - 0.45;
  for (const zSign of [-1, 1]) {
    addStrut(
      new THREE.Vector3(0, diagBottomY, zSign * diagBottomZ),
      new THREE.Vector3(0, midY - 0.25, zSign * 0.35),
      0.55,
      0.42,
      titaniumMat,
    );
  }

  // 4. Glass Maintenance & Observation Gallery nested in Upper Portal (y = 35.6)
  const galY = 35.6;
  const galT = (galY - yDeckJoint) / (pylonNeckY - yDeckJoint);
  const zGal = lerp(zDeck, zNeck, galT);
  const galSpanZ = zGal * 2.04;

  const galFloor = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.65, 0.52, galSpanZ + 0.4)), concreteMat);
  galFloor.position.set(0, galY - 1.12, 0);
  const galRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.78, 0.48, galSpanZ + 0.5)), concreteMat);
  galRoof.position.set(0, galY + 1.12, 0);
  const galGlass = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.42, 1.82, galSpanZ - 0.15)), galleryGlassMat);
  galGlass.position.set(0, galY, 0);
  const galGlowStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.48, 0.16, galSpanZ - 0.4)), lampGlowMat);
  galGlowStrip.position.set(0, galY + 0.78, 0);
  group.add(galFloor, galRoof, galGlass, galGlowStrip);

  // Vertical titanium glazing mullions across the glass observation gallery
  const mullionGeo = reg.track(new THREE.BoxGeometry(2.54, 1.88, 0.12));
  const mullionInst = new THREE.InstancedMesh(mullionGeo, titaniumMat, 5);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 5; i++) {
    const mz = -galSpanZ * 0.36 + (i / 4) * (galSpanZ * 0.72);
    dummy.position.set(0, galY, mz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mullionInst.setMatrixAt(i, dummy.matrix);
  }
  mullionInst.instanceMatrix.needsUpdate = true;
  group.add(mullionInst);

  // 5. Tapered Upper Cable-Anchor Spire & Precision Steel Stay-Cable Anchor Saddles
  const neckCollar = new THREE.Mesh(
    reg.track(
      createTaperedChamferedBeamGeo(
        new THREE.Vector3(0, pylonNeckY - 0.6, 0),
        new THREE.Vector3(0, pylonNeckY + 0.9, 0),
        1.78,
        2.35,
        1.64,
        1.72,
        0.26,
      ),
    ),
    titaniumMat,
  );
  neckCollar.castShadow = true;
  group.add(neckCollar);

  // Tapered monolithic architectural concrete spire needle (y = 43.0 .. pylonTopY)
  const spireGeo = reg.track(
    createTaperedChamferedBeamGeo(
      new THREE.Vector3(0, pylonNeckY + 0.6, 0),
      new THREE.Vector3(0, pylonTopY, 0),
      1.58,
      1.66,
      1.08,
      1.18,
      0.28,
    ),
  );
  const spireMesh = new THREE.Mesh(spireGeo, concreteMat);
  spireMesh.castShadow = true;
  spireMesh.receiveShadow = true;
  group.add(spireMesh);

  // Stepped brushed-steel upper stay-cable anchor saddle housings (12 precision pairs!)
  const saddleSteelMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#6b7f96', roughness: 0.28, metalness: 0.86 }),
  );
  const saddleGeo = reg.track(new THREE.BoxGeometry(2.68, 0.30, 2.48));
  const saddleInst = new THREE.InstancedMesh(saddleGeo, saddleSteelMat, 12);
  saddleInst.castShadow = true;
  for (let j = 0; j < 12; j++) {
    const f = j / 11;
    const sy = pylonNeckY + 1.15 + f * (pylonTopY - pylonNeckY - 2.35);
    const sxScale = lerp(1.04, 0.74, f);
    const szScale = lerp(1.0, 0.82, f);
    dummy.position.set(0, sy, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sxScale, 1, szScale);
    dummy.updateMatrix();
    saddleInst.setMatrixAt(j, dummy.matrix);
  }
  saddleInst.instanceMatrix.needsUpdate = true;
  group.add(saddleInst);

  // Architectural crown cap, lighting accent collar, lightning spire & dual aviation beacons
  const crownCap = new THREE.Mesh(
    reg.track(
      createTaperedChamferedBeamGeo(
        new THREE.Vector3(0, pylonTopY - 0.1, 0),
        new THREE.Vector3(0, pylonTopY + 1.65, 0),
        1.18,
        1.28,
        0.46,
        0.52,
        0.3,
      ),
    ),
    titaniumMat,
  );
  group.add(crownCap);

  const lightningSpire = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.05, 0.14, 3.2, 8)), titaniumMat);
  lightningSpire.position.set(0, pylonTopY + 3.1, 0);
  group.add(lightningSpire);

  const floodStrip = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.38, 0.44, 3.52)), pylonFloodMat);
  floodStrip.position.set(0, pylonNeckY + 0.15, 0);
  group.add(floodStrip);

  const beaconTop = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.36, 10, 8)), beaconMat);
  beaconTop.position.set(0, pylonTopY + 4.75, 0);
  const beaconSideA = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.24, 8, 6)), beaconMat);
  beaconSideA.position.set(0, pylonTopY + 1.35, 1.05);
  const beaconSideB = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.24, 8, 6)), beaconMat);
  beaconSideB.position.set(0, pylonTopY + 1.35, -1.05);
  group.add(beaconTop, beaconSideA, beaconSideB);

  // Lead-Rubber Seismic Isolation Bearings (interactive raycast targets!)
  const bearingInst = new THREE.InstancedMesh(reg.track(new THREE.CylinderGeometry(0.68, 0.76, 0.78, 12)), titaniumMat, 2);
  for (let i = 0; i < 2; i++) {
    dummy.position.set(0, deckY - 0.56, (i === 0 ? -1 : 1) * 2.15);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bearingInst.setMatrixAt(i, dummy.matrix);
  }
  bearingInst.instanceMatrix.needsUpdate = true;
  bearingInst.userData.pickElement = {
    id: xPos < 0 ? 'bearing-north' : 'bearing-south',
    kind: 'bearing',
    label: xPos < 0 ? 'Seismic LRB Bearing (North)' : 'Seismic LRB Bearing (South)',
    worldPos: [xPos, deckY - 0.56, 0],
  } satisfies PickedBridgeElement;
  group.add(bearingInst);
  pickTargets.push(bearingInst);

  // Invisible bounding hull for effortless pylon click picking
  const pickMat = reg.track(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  const pickHull = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.2, pylonTopY + 2, 12.6)), pickMat);
  pickHull.position.set(0, pylonTopY * 0.5, 0);
  pickHull.userData.pickElement = {
    id,
    kind: 'pylon',
    label,
    worldPos: [xPos, 38, 0],
  } satisfies PickedBridgeElement;
  group.add(pickHull);
  pickTargets.push(pickHull);

  scene.add(group);
}

// ---------------------------------------------------------------------------
// 6. Sculpted Flared-Bow Panamax Container Vessel + Twin-V Bow & Stern Wakes
// ---------------------------------------------------------------------------

function evalPanamaxHalfBeam(uBow: number, vHeight: number): number {
  // uBow: 0.0 = stern transom (-16.8), 1.0 = razor bow stem (+18.2)
  // vHeight: 0.0 = keel, 0.45 = waterline, 1.0 = upper gunwale sheer
  const maxHalfBeam = 3.65;
  let longTaper = 1.0;
  if (uBow < 0.18) {
    // Sleek cruiser stern tuck
    const st = uBow / 0.18;
    longTaper = 0.72 + 0.28 * Math.pow(st, 0.65);
  } else if (uBow > 0.62) {
    // Graceful Panamax flared bow curve converging sharply to stem
    const bt = (uBow - 0.62) / 0.38;
    const waterlineCurve = Math.pow(Math.max(0, 1.0 - Math.pow(bt, 1.65)), 0.72);
    const flareCurve = Math.pow(Math.max(0, 1.0 - Math.pow(bt, 2.35)), 0.58);
    // Upper gunwale flares outward noticeably wider than lower waterline!
    const flareMix = smoothstep(0.32, 0.96, vHeight);
    longTaper = lerp(waterlineCurve, flareCurve, flareMix);
  }
  // Bilge turn near keel
  const bilge = 0.74 + 0.26 * Math.pow(smoothstep(0.0, 0.35, vHeight), 0.55);
  return maxHalfBeam * longTaper * bilge;
}

function evalPanamaxSheerY(uBow: number): number {
  // Subtle athletic sheer sweep rising up toward forecastle bow
  const bowRise = Math.pow(smoothstep(0.68, 1.0, uBow), 1.6) * 1.38;
  const sternRise = Math.pow(smoothstep(0.18, 0.0, uBow), 1.4) * 0.32;
  return 3.15 + bowRise + sternRise;
}

function createLoftedPanamaxBandGeometry(
  zStart: number,
  zEnd: number,
  vMin: number,
  vMax: number,
  xOffset = 0,
  capTopDeck = false,
): THREE.BufferGeometry {
  const stations = 22;
  const vSteps = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yKeel = -1.35;

  const buildSide = (sideSign: 1 | -1): void => {
    const baseVert = positions.length / 3;
    for (let s = 0; s <= stations; s++) {
      const u = s / stations;
      const z = lerp(zStart, zEnd, u);
      const topY = evalPanamaxSheerY(u);
      for (let j = 0; j <= vSteps; j++) {
        const vt = lerp(vMin, vMax, j / vSteps);
        const y = lerp(yKeel, topY, vt);
        const hb = evalPanamaxHalfBeam(u, vt) + xOffset;
        positions.push(sideSign * hb, y, z);
        uvs.push(u * 4, j / vSteps);
      }
    }
    const stride = vSteps + 1;
    for (let s = 0; s < stations; s++) {
      for (let j = 0; j < vSteps; j++) {
        const a = baseVert + s * stride + j;
        const b = baseVert + (s + 1) * stride + j;
        const c = baseVert + s * stride + (j + 1);
        const d = baseVert + (s + 1) * stride + (j + 1);
        // Outward normals: starboard (+X) uses (c-a)x(b-a) = (+Y)x(+Z) = +X; port (-X) reverses
        if (sideSign > 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  };

  buildSide(1);
  buildSide(-1);

  // Transom stern closure plate at u = 0 (outward normal -Z: (+Y)x(+X) = -Z)
  const sternBase = positions.length / 3;
  const sternTopY = evalPanamaxSheerY(0);
  for (let j = 0; j <= vSteps; j++) {
    const vt = lerp(vMin, vMax, j / vSteps);
    const y = lerp(yKeel, sternTopY, vt);
    const hb = evalPanamaxHalfBeam(0, vt) + xOffset;
    positions.push(-hb, y, zStart, hb, y, zStart);
    uvs.push(0, j / vSteps, 1, j / vSteps);
  }
  for (let j = 0; j < vSteps; j++) {
    const a = sternBase + j * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  // Solid main deck closure cap for upper hull band (outward normal +Y: (+Z)x(+X) = +Y)
  if (capTopDeck) {
    const deckBase = positions.length / 3;
    for (let s = 0; s <= stations; s++) {
      const u = s / stations;
      const z = lerp(zStart, zEnd, u);
      const y = lerp(yKeel, evalPanamaxSheerY(u), vMax);
      const hb = evalPanamaxHalfBeam(u, vMax) + xOffset;
      positions.push(-hb, y, z, hb, y, z);
      uvs.push(0, u * 4, 1, u * 4);
    }
    for (let s = 0; s < stations; s++) {
      const a = deckBase + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const VESSEL_WAKE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VESSEL_WAKE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p *= 2.08;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // After rotateX(-PI/2): vUv.y = 0.0 is at +Z (bow tip), vUv.y = 1.0 is at -Z (far astern)!
    float fromBow = vUv.y;
    float across = abs(vUv.x - 0.5) * 2.0;

    // Crisp narrow bow-shoulder foam collar wrapping cleanly around the flared bow
    float bowCollar = exp(-pow((fromBow - 0.045) / 0.055, 2.0)) * exp(-pow((across - 0.145) / 0.065, 2.0)) * 1.1;
    // Hull-side waterline surf wash running smoothly along the flanks
    float hullBand = smoothstep(0.03, 0.09, fromBow) * smoothstep(0.52, 0.44, fromBow)
      * exp(-pow((across - 0.255) / 0.042, 2.0)) * 0.65;

    // Expanding natural twin-V Kelvin wake arms trailing astern at ~19 deg half-angle
    float vArmPos = 0.11 + fromBow * 0.78;
    float armDist = abs(across - vArmPos);
    float vArm = exp(-pow(armDist / (0.032 + fromBow * 0.048), 2.0)) * smoothstep(0.02, 0.09, fromBow) * 0.85;

    // Subtle secondary feather wavelets inside the Kelvin V
    float innerPos = 0.09 + fromBow * 0.54;
    float innerArm = exp(-pow(abs(across - innerPos) / (0.035 + fromBow * 0.04), 2.0)) * smoothstep(0.08, 0.2, fromBow) * 0.36;

    // Churning emerald-white stern propeller wash trailing behind transom (fromBow > 0.49)
    float sternT = smoothstep(0.47, 0.54, fromBow);
    float sternWash = sternT * exp(-pow(across / (0.14 + (fromBow - 0.48) * 0.24), 2.0)) * 0.88;

    float foamTex = fbm(vec2(vUv.x * 18.0, fromBow * 28.0 - uTime * 2.2));
    float lacy = smoothstep(0.24, 0.78, foamTex);
    float ripples = 0.76 + 0.24 * sin(fromBow * 64.0 - across * 28.0 - uTime * 5.0);
    float fadeTail = smoothstep(1.0, 0.58, fromBow);
    float fadeEdge = smoothstep(1.0, 0.84, across);

    float intensity = (vArm + innerArm + bowCollar + hullBand + sternWash) * (0.45 + lacy * 0.72) * ripples * fadeTail * fadeEdge;
    float alpha = clamp(intensity * uOpacity, 0.0, 0.84);
    if (alpha < 0.015) discard;

    vec3 col = mix(vec3(0.72, 0.92, 0.96), vec3(0.98, 0.995, 1.0), smoothstep(0.18, 0.72, intensity));
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createGlacialWakeMaterial(reg: DisposableRegistry, opacity = 0.82): THREE.ShaderMaterial {
  const mat = reg.track(
    new THREE.ShaderMaterial({
      vertexShader: VESSEL_WAKE_VERTEX_SHADER,
      fragmentShader: VESSEL_WAKE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: opacity },
      },
    }),
  );
  mat.userData.tvtCustomShader = 'GlacialKelvinWakeGLSL';
  return mat;
}

export interface MarineFleetRefs {
  readonly wakeMat: THREE.ShaderMaterial;
  readonly radarScanners: readonly THREE.Object3D[];
}

export function buildPanamaxVesselAndPatrolCutter(
  cargoShipGroup: THREE.Group,
  patrolBoatGroup: THREE.Group,
  titaniumMat: THREE.MeshStandardMaterial,
  beaconMat: THREE.MeshStandardMaterial,
  reg: DisposableRegistry,
): MarineFleetRefs {
  const zStern = -16.8;
  const zBow = 18.2;

  // Materials for AAA Panamax Container Vessel
  const hullNavyMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#142e52', roughness: 0.38, metalness: 0.46 }),
  );
  const hullRedMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#9e2328', roughness: 0.48, metalness: 0.22 }),
  );
  const bootWhiteMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#f3f7fc', roughness: 0.36, metalness: 0.14 }),
  );
  const deckSteelMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.35 }),
  );
  const bridgeGlassMat = reg.track(
    new THREE.MeshStandardMaterial({
      color: '#081b31',
      emissive: new THREE.Color('#18486e'),
      emissiveIntensity: 0.28,
      roughness: 0.08,
      metalness: 0.88,
    }),
  );
  const funnelRedMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#c8262b', roughness: 0.38, metalness: 0.26 }),
  );
  const lifeboatOrangeMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.36, metalness: 0.18 }),
  );
  const navGreenMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: new THREE.Color('#16a34a'), emissiveIntensity: 1.9 }),
  );
  const darkExhaustMat = reg.track(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.65 }),
  );

  // 1. Lofted Flared-Bow 3-Band Hull (Antifouling Red -> Crisp White Waterline -> Dark-Navy Freeboard)
  const lowerHull = new THREE.Mesh(
    reg.track(createLoftedPanamaxBandGeometry(zStern, zBow, 0.0, 0.42, 0.0, false)),
    hullRedMat,
  );
  const bootStripe = new THREE.Mesh(
    reg.track(createLoftedPanamaxBandGeometry(zStern, zBow, 0.41, 0.485, 0.025, false)),
    bootWhiteMat,
  );
  const upperHull = new THREE.Mesh(
    reg.track(createLoftedPanamaxBandGeometry(zStern, zBow, 0.48, 1.0, 0.0, true)),
    hullNavyMat,
  );
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  cargoShipGroup.add(lowerHull, bootStripe, upperHull);

  // Protruding Red Bulbous Bow nose emerging cleanly ahead of forefoot
  const bulbousBow = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.95, 14, 10)), hullRedMat);
  bulbousBow.scale.set(0.84, 0.72, 1.95);
  bulbousBow.position.set(0, -0.18, zBow - 0.55);
  cargoShipGroup.add(bulbousBow);

  // Crisp White Perimeter Gunwale Coaming Rails & Main Cargo Deck Coaming (flush inside tapered hull!)
  const mainDeckPlate = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.1, 0.16, 20.6)), deckSteelMat);
  mainDeckPlate.position.set(0, 3.16, -2.0);
  cargoShipGroup.add(mainDeckPlate);

  for (const xSign of [-1, 1]) {
    const coaming = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.16, 0.42, 18.2)), bootWhiteMat);
    coaming.position.set(xSign * 3.52, 3.36, -1.6);
    cargoShipGroup.add(coaming);
  }

  // Raised Forecastle Bow Breakwater Wave-Shield + Bow Mast + Anchor Pockets
  const breakwater = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.1, 1.05, 0.26)), bootWhiteMat);
  breakwater.position.set(0, 4.24, 12.2);
  breakwater.rotation.x = -0.32;
  const bowMast = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.05, 0.09, 3.2, 6)), bootWhiteMat);
  bowMast.position.set(0, 5.78, 16.2);
  const anchorGeo = reg.track(new THREE.BoxGeometry(0.32, 0.62, 0.48));
  const anchorL = new THREE.Mesh(anchorGeo, darkExhaustMat);
  anchorL.position.set(-2.35, 2.75, 13.8);
  const anchorR = new THREE.Mesh(anchorGeo, darkExhaustMat);
  anchorR.position.set(2.35, 2.75, 13.8);
  cargoShipGroup.add(breakwater, bowMast, anchorL, anchorR);

  // 2. Stepped Multi-Deck White Superstructure + Winged Navigation Bridge (Aft 3/4 Island)
  const islandZ = -8.4;

  // Tier 1: Main accommodation deckhouse
  const tier1 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.1, 2.15, 4.55)), bootWhiteMat);
  tier1.position.set(0, 4.22, islandZ);
  tier1.castShadow = true;
  tier1.receiveShadow = true;

  // Tier 2: Officer accommodation deck (stepped back cleanly)
  const tier2 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.55, 1.85, 3.85)), bootWhiteMat);
  tier2.position.set(0, 6.2, islandZ - 0.22);
  tier2.castShadow = true;

  // Tier 3: Captain's deck
  const tier3 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.95, 1.55, 3.15)), bootWhiteMat);
  tier3.position.set(0, 7.88, islandZ - 0.35);
  tier3.castShadow = true;

  // Recessed dark porthole / cabin window strips across Tiers 1-3
  const portWin1 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(6.16, 0.38, 4.61)), bridgeGlassMat);
  portWin1.position.set(0, 4.58, islandZ);
  const portWin2 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.61, 0.36, 3.91)), bridgeGlassMat);
  portWin2.position.set(0, 6.42, islandZ - 0.22);
  const portWin3 = new THREE.Mesh(reg.track(new THREE.BoxGeometry(5.01, 0.34, 3.21)), bridgeGlassMat);
  portWin3.position.set(0, 8.05, islandZ - 0.35);

  cargoShipGroup.add(tier1, tier2, tier3, portWin1, portWin2, portWin3);

  // Cantilevered Winged Navigation Bridge extending beyond hull beam (width = 9.1!)
  const bridgeY = 9.32;
  const bridgeZ = islandZ + 0.15;
  const bridgeBody = new THREE.Mesh(reg.track(new THREE.BoxGeometry(9.1, 1.32, 2.25)), bootWhiteMat);
  bridgeBody.position.set(0, bridgeY, bridgeZ);
  bridgeBody.castShadow = true;

  // Overhanging aerodynamic bridge roof visor
  const bridgeRoof = new THREE.Mesh(reg.track(new THREE.BoxGeometry(9.35, 0.22, 2.58)), bootWhiteMat);
  bridgeRoof.position.set(0, bridgeY + 0.72, bridgeZ + 0.08);

  // Recessed panoramic dark-sapphire reflective bridge glazing + crisp white structural mullions
  const navGlass = new THREE.Mesh(reg.track(new THREE.BoxGeometry(8.75, 0.62, 2.31)), bridgeGlassMat);
  navGlass.position.set(0, bridgeY + 0.12, bridgeZ + 0.02);
  const navMullionGeo = reg.track(new THREE.BoxGeometry(0.11, 0.66, 2.35));
  const navMullionInst = new THREE.InstancedMesh(navMullionGeo, bootWhiteMat, 7);
  const tmpM = new THREE.Object3D();
  for (let m = 0; m < 7; m++) {
    tmpM.position.set(-3.6 + m * 1.2, bridgeY + 0.12, bridgeZ + 0.02);
    tmpM.updateMatrix();
    navMullionInst.setMatrixAt(m, tmpM.matrix);
  }
  navMullionInst.instanceMatrix.needsUpdate = true;
  cargoShipGroup.add(navMullionInst);

  // Diagonal cantilevered wing support brackets under port & starboard bridge wings
  for (const xSign of [-1, 1]) {
    const wingBrace = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.1, 0.26, 1.35)), bootWhiteMat);
    wingBrace.position.set(xSign * 3.45, bridgeY - 0.95, bridgeZ);
    wingBrace.rotation.z = xSign * 0.42;
    cargoShipGroup.add(wingBrace);

    // Port red / Starboard green bridge-wing navigation lights
    const sideLamp = new THREE.Mesh(
      reg.track(new THREE.SphereGeometry(0.16, 8, 6)),
      xSign < 0 ? beaconMat : navGreenMat,
    );
    sideLamp.position.set(xSign * 4.62, bridgeY + 0.45, bridgeZ + 0.85);
    cargoShipGroup.add(sideLamp);

    // Enclosed international-orange davit lifeboats flanking Tier 2
    const lifeboat = new THREE.Mesh(reg.track(new THREE.CapsuleGeometry(0.38, 1.35, 6, 8)), lifeboatOrangeMat);
    lifeboat.rotation.x = Math.PI / 2;
    lifeboat.position.set(xSign * 3.18, 5.55, islandZ - 0.2);
    cargoShipGroup.add(lifeboat);
  }
  cargoShipGroup.add(bridgeBody, bridgeRoof, navGlass);

  // Tapered Radar Mast, Spinning X/S-Band Scanners & Satcom Radomes atop Navigation Bridge
  const mastBase = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.14, 0.34, 4.2, 8)), bootWhiteMat);
  mastBase.position.set(0, bridgeY + 2.75, bridgeZ - 0.25);
  mastBase.rotation.x = -0.14;
  const yardarm = new THREE.Mesh(reg.track(new THREE.BoxGeometry(3.2, 0.12, 0.14)), titaniumMat);
  yardarm.position.set(0, bridgeY + 3.45, bridgeZ - 0.32);

  const radarBarA = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.75, 0.14, 0.22)), bootWhiteMat);
  radarBarA.position.set(0, bridgeY + 4.88, bridgeZ - 0.54);
  const radarBarB = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.25, 0.12, 0.18)), bootWhiteMat);
  radarBarB.position.set(0, bridgeY + 3.85, bridgeZ + 0.28);

  const radomeGeo = reg.track(new THREE.SphereGeometry(0.42, 10, 8));
  const radomeL = new THREE.Mesh(radomeGeo, bootWhiteMat);
  radomeL.position.set(-1.55, bridgeY + 1.25, bridgeZ - 0.35);
  const radomeR = new THREE.Mesh(radomeGeo, bootWhiteMat);
  radomeR.position.set(1.55, bridgeY + 1.25, bridgeZ - 0.35);
  cargoShipGroup.add(mastBase, yardarm, radarBarA, radarBarB, radomeL, radomeR);

  // Raked Aerodynamic Red-and-Navy Nordic Funnel Stack directly aft of accommodation tower
  const funnelZ = islandZ - 3.05;
  const funnelMain = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.45, 5.2, 2.35)), funnelRedMat);
  funnelMain.position.set(0, 6.45, funnelZ);
  funnelMain.rotation.x = -0.14;
  funnelMain.castShadow = true;

  const funnelStripeWhite = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.52, 0.65, 2.42)), bootWhiteMat);
  funnelStripeWhite.position.set(0, 7.65, funnelZ - 0.18);
  funnelStripeWhite.rotation.x = -0.14;

  const funnelCap = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.5, 0.95, 2.4)), darkExhaustMat);
  funnelCap.position.set(0, 8.95, funnelZ - 0.36);
  funnelCap.rotation.x = -0.14;

  const exhaustPipeL = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8)), darkExhaustMat);
  exhaustPipeL.position.set(-0.48, 9.6, funnelZ - 0.42);
  const exhaustPipeR = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8)), darkExhaustMat);
  exhaustPipeR.position.set(0.48, 9.6, funnelZ - 0.42);
  cargoShipGroup.add(funnelMain, funnelStripeWhite, funnelCap, exhaustPipeL, exhaustPipeR);

  // 3. Ribbed Corrugated Multi-Color ISO 40ft Container Stacks + Steel Lashing Bridges
  const contPbr = createCorrugatedContainerPbr(reg);
  const contMat = reg.track(
    new THREE.MeshStandardMaterial({
      map: contPbr.map,
      normalMap: contPbr.normalMap,
      roughnessMap: contPbr.roughnessMap,
      color: '#ffffff',
      roughness: 0.56,
      metalness: 0.26,
    }),
  );

  // Compute exact container placements across 4 forward bays + 1 aft bay
  interface ContainerPlacement {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly colorIdx: number;
  }
  const placements: ContainerPlacement[] = [];
  const baySpecs: readonly { z: number; cols: number; maxTiers: number }[] = [
    { z: -14.1, cols: 4, maxTiers: 2 }, // Aft bay behind funnel
    { z: -3.55, cols: 4, maxTiers: 4 }, // Mid-aft bay 1
    { z: 0.35, cols: 4, maxTiers: 4 }, // Midships bay 2
    { z: 4.25, cols: 4, maxTiers: 3 }, // Forward bay 3
    { z: 8.15, cols: 3, maxTiers: 2 }, // Bow bay 4 (narrowed to match flared hull)
  ];

  let cSeed = 0;
  for (let b = 0; b < baySpecs.length; b++) {
    const bay = baySpecs[b];
    for (let col = 0; col < bay.cols; col++) {
      const cx = (col - (bay.cols - 1) * 0.5) * 1.54;
      // Natural realistic ship manifest height variation (center slightly taller, SOLAS sightline preserved)
      const isOuter = col === 0 || col === bay.cols - 1;
      const tierCount = Math.max(1, bay.maxTiers - (isOuter && (b + col) % 2 === 0 ? 1 : 0));
      for (let tier = 0; tier < tierCount; tier++) {
        placements.push({
          x: cx,
          y: 3.84 + tier * 1.24,
          z: bay.z,
          colorIdx: (cSeed * 5 + b * 3 + tier * 2 + col) % 7,
        });
        cSeed++;
      }
    }
  }

  const contGeo = reg.track(new THREE.BoxGeometry(1.44, 1.18, 3.56));
  const contInst = new THREE.InstancedMesh(contGeo, contMat, placements.length);
  contInst.castShadow = true;
  contInst.receiveShadow = true;

  // Authentic global maritime container palette (Maersk sky-blue, Hapag orange, Evergreen teal, MSC navy, crimson, oxide, slate)
  const contColors = [
    new THREE.Color('#2894d8'),
    new THREE.Color('#df6f1a'),
    new THREE.Color('#137a6d'),
    new THREE.Color('#b8282f'),
    new THREE.Color('#21457d'),
    new THREE.Color('#9e4028'),
    new THREE.Color('#5a6b80'),
  ];

  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    contInst.setMatrixAt(i, dummy.matrix);
    contInst.setColorAt(i, contColors[p.colorIdx]);
  }
  contInst.instanceMatrix.needsUpdate = true;
  if (contInst.instanceColor) contInst.instanceColor.needsUpdate = true;
  cargoShipGroup.add(contInst);

  // White steel container lashing bridges between bays
  const lashGeo = reg.track(new THREE.BoxGeometry(6.3, 1.85, 0.24));
  const lashInst = new THREE.InstancedMesh(lashGeo, bootWhiteMat, 4);
  const lashZs = [-5.5, -1.6, 2.3, 6.2];
  for (let i = 0; i < lashZs.length; i++) {
    dummy.position.set(0, 4.18, lashZs[i]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lashInst.setMatrixAt(i, dummy.matrix);
  }
  lashInst.instanceMatrix.needsUpdate = true;
  cargoShipGroup.add(lashInst);

  // 4. Animated Twin-V White Foam Bow Wave & Churning Stern Wake Skirt
  const wakeMat = createGlacialWakeMaterial(reg, 0.85);
  const wakeGeo = reg.track(new THREE.PlaneGeometry(28.0, 68.0, 1, 1));
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  // Align plane top edge (+34 local Z) slightly ahead of bulbous bow (+19.4) -> center at z = -14.2
  wakeMesh.position.set(0, 0.11, -14.2);
  cargoShipGroup.add(wakeMesh);

  // 5. Sleek Norwegian Coast Guard / Fjord Pilot Cutter (patrolBoatGroup)
  const pilotHullShape = new THREE.Shape();
  pilotHullShape.moveTo(0, 4.2);
  pilotHullShape.quadraticCurveTo(1.35, 2.1, 1.38, -0.4);
  pilotHullShape.lineTo(1.18, -3.8);
  pilotHullShape.lineTo(-1.18, -3.8);
  pilotHullShape.lineTo(-1.38, -0.4);
  pilotHullShape.quadraticCurveTo(-1.35, 2.1, 0, 4.2);

  const pilotHullGeo = reg.track(
    new THREE.ExtrudeGeometry(pilotHullShape, {
      depth: 1.05,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    }),
  );
  pilotHullGeo.rotateX(-Math.PI / 2);
  const pilotHull = new THREE.Mesh(pilotHullGeo, bootWhiteMat);
  pilotHull.position.y = -0.22;
  const pilotStripe = new THREE.Mesh(reg.track(new THREE.BoxGeometry(2.74, 0.24, 4.4)), lifeboatOrangeMat);
  pilotStripe.position.set(0, 0.56, -0.5);
  const pilotCabin = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.75, 1.05, 2.65)), bootWhiteMat);
  pilotCabin.position.set(0, 1.25, -0.65);
  const pilotGlass = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.81, 0.42, 1.95)), bridgeGlassMat);
  pilotGlass.position.set(0, 1.42, -0.28);
  const pilotRadarArch = new THREE.Mesh(reg.track(new THREE.BoxGeometry(1.6, 0.12, 0.18)), titaniumMat);
  pilotRadarArch.position.set(0, 2.28, -1.25);

  const pilotWakeGeo = reg.track(new THREE.PlaneGeometry(7.2, 18.0, 1, 1));
  pilotWakeGeo.rotateX(-Math.PI / 2);
  const pilotWake = new THREE.Mesh(pilotWakeGeo, wakeMat);
  pilotWake.position.set(0, 0.1, -4.6);

  patrolBoatGroup.add(pilotHull, pilotStripe, pilotCabin, pilotGlass, pilotRadarArch, pilotWake);

  return {
    wakeMat,
    radarScanners: [radarBarA, radarBarB],
  };
}
