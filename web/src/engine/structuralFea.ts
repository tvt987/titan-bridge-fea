export type StructuralState = 'SAFE' | 'WARNING' | 'CRITICAL';
export type ComplianceStatus = 'PASS' | 'WARN' | 'FAIL';
export type ExportFormat = 'json' | 'csv';

export interface BridgeAnalysisRequest {
  mainSpanM: number;
  cableSagM: number;
  deckWidthM: number;
  deckDepthM: number;
  deadLoadKnPerM: number;
  truckConvoyCount: number;
  truckMassTons: number;
  windSpeedMs: number;
  tmdEnabled: boolean;
  tmdMassRatio: number;
  steelYieldMpa: number;
  segmentCount: number;
}

export interface SegmentResult {
  index: number;
  positionM: number;
  normalizedPosition: number;
  cableElevationM: number;
  hangerLengthM: number;
  hangerPairLoadKn: number;
  singleHangerTensionKn: number;
  verticalMomentMnm: number;
  lateralMomentMnm: number;
  shearForceKn: number;
  axialStressMpa: number;
  shearStressMpa: number;
  vonMisesMpa: number;
  factorOfSafety: number;
  verticalDeflectionM: number;
  torsionalTwistDeg: number;
  stressState: StructuralState;
}

export interface ComplianceCheck {
  code: string;
  standard: string;
  name: string;
  measuredValue: number;
  limitValue: number;
  unit: string;
  status: ComplianceStatus;
}

export interface BridgeAnalysisResponse {
  status: StructuralState;
  horizontalCableTensionKn: number;
  maxCableTensionPerCableKn: number;
  towerAxialCompressionKn: number;
  saddleSlopeDeg: number;
  verticalBendingFreqHz: number;
  torsionalFlutterFreqHz: number;
  strouhalVortexFreqHz: number;
  vortexLockInVelocityMs: number;
  criticalFlutterVelocityMs: number;
  effectiveFlutterVelocityMs: number;
  uncontrolledTwistDeg: number;
  activeTwistDeg: number;
  tmdAttenuationPct: number;
  maxVonMisesMpa: number;
  minFactorOfSafety: number;
  maxVerticalDeflectionM: number;
  totalHangerLoadKn: number;
  peakSingleHangerKn: number;
  tmdTunedFreqHz: number;
  tmdOptimalDampingRatio: number;
  tmdActiveMassTons: number;
  deterministicDigest: string;
  segments: SegmentResult[];
  complianceChecks: ComplianceCheck[];
}

export interface FlutterSweepPoint {
  windSpeedMs: number;
  strouhalFreqHz: number;
  uncontrolledTwistDeg: number;
  tmdTwistDeg: number;
  uncontrolledVonMisesMpa: number;
  tmdVonMisesMpa: number;
  vortexLockIn: boolean;
}

export interface FlutterSweepResponse {
  verticalBendingFreqHz: number;
  torsionalFlutterFreqHz: number;
  criticalFlutterVelocityMs: number;
  tmdCriticalFlutterVelocityMs: number;
  vortexLockInVelocityMs: number;
  nominalAttenuationPct: number;
  points: FlutterSweepPoint[];
}

export interface DamperPreset {
  id: string;
  name: string;
  massRatio: number;
  tunedFreqHz: number;
  optimalDampingRatio: number;
  activeMassTons: number;
  attenuationPct: number;
  resultingTwistDeg: number;
  resultingMinFoS: number;
}

export interface DamperCatalogResponse {
  baseTorsionalFreqHz: number;
  uncontrolledTwistDeg: number;
  presets: DamperPreset[];
}

export interface EurocodeExportResponse {
  format: ExportFormat;
  standardSuite: string;
  filename: string;
  contentType: string;
  deterministicDigest: string;
  summaryStatus: StructuralState;
  payload: string;
}

export const PHYSICS_CONSTANTS = {
  gravityMs2: 9.81,
  airDensityKgM3: 1.225,
  dragCoefficient: 0.85,
  strouhalNumber: 0.12,
  steelElasticModulusKpa: 210_000_000.0,
  steelShearModulusKpa: 81_000_000.0,
  flangeThicknessM: 0.022,
  webThicknessM: 0.016,
  boxWallThicknessM: 0.018,
  saddleClearanceM: 4.0,
  irvineExtensibilityFactor: 2.25,
  aerodynamicSectionEfficiency: 0.82,
  baseStructuralDamping: 0.005,
  nominalTmdMassRatio: 0.025,
  nominalTmdAttenuation: 0.68,
  cableBreakingLoadPerCableKn: 560_000.0,
} as const;

export const DEFAULT_BRIDGE_REQUEST: BridgeAnalysisRequest = {
  mainSpanM: 1400.0,
  cableSagM: 140.0,
  deckWidthM: 24.0,
  deckDepthM: 3.2,
  deadLoadKnPerM: 210.0,
  truckConvoyCount: 16,
  truckMassTons: 44.0,
  windSpeedMs: 44.0,
  tmdEnabled: false,
  tmdMassRatio: 0.025,
  steelYieldMpa: 355.0,
  segmentCount: 28,
};

export interface ScenarioPreset {
  id: string;
  windSpeedMs: number;
  truckConvoyCount: number;
  truckMassTons: number;
  tmdEnabled: boolean;
  tmdMassRatio: number;
}

export const SCENARIO_PRESETS: Record<string, ScenarioPreset> = {
  service: {
    id: 'service',
    windSpeedMs: 14.0,
    truckConvoyCount: 12,
    truckMassTons: 40.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
  },
  tacomaHurricane: {
    id: 'tacomaHurricane',
    windSpeedMs: 44.0,
    truckConvoyCount: 16,
    truckMassTons: 44.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
  },
  tmdStabilized: {
    id: 'tmdStabilized',
    windSpeedMs: 44.0,
    truckConvoyCount: 16,
    truckMassTons: 44.0,
    tmdEnabled: true,
    tmdMassRatio: 0.025,
  },
  cat5Typhoon: {
    id: 'cat5Typhoon',
    windSpeedMs: 54.0,
    truckConvoyCount: 36,
    truckMassTons: 55.0,
    tmdEnabled: false,
    tmdMassRatio: 0.035,
  },
};

function round4(value: number): number {
  const scaled = Math.abs(value) * 10000;
  const rounded = Math.floor(scaled + 0.5 + 1e-12) / 10000;
  return value < 0 ? -rounded : rounded;
}

function classifyState(fos: number, twistDeg: number): StructuralState {
  if (fos < 1.25 || twistDeg >= 8.0) return 'CRITICAL';
  if (fos < 1.65 || twistDeg >= 3.5) return 'WARNING';
  return 'SAFE';
}

// Pure synchronous FIPS 180-4 SHA-256 over ASCII/UTF-8 string for bit-for-bit .NET 10 parity
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function computeDeterministicDigest(
  hTotal: number,
  f1: number,
  ft: number,
  fs: number,
  uCritEff: number,
  activeTwist: number,
  maxVonMises: number,
  minFoS: number,
  segmentCount: number,
): string {
  const canonical =
    `H=${hTotal.toFixed(4)}|f1=${f1.toFixed(4)}|ft=${ft.toFixed(4)}|fs=${fs.toFixed(4)}` +
    `|Uc=${uCritEff.toFixed(4)}|th=${activeTwist.toFixed(4)}|vm=${maxVonMises.toFixed(4)}` +
    `|fos=${minFoS.toFixed(4)}|n=${segmentCount}`;
  return sha256Hex(canonical);
}

export function validateBridgeRequest(req: BridgeAnalysisRequest): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(req.mainSpanM) || req.mainSpanM < 600 || req.mainSpanM > 2200) {
    errors.push('mainSpanM must be between 600 and 2200 meters.');
  }
  if (!Number.isFinite(req.cableSagM) || req.cableSagM < 60 || req.cableSagM > 240) {
    errors.push('cableSagM must be between 60 and 240 meters.');
  }
  if (!Number.isFinite(req.deckWidthM) || req.deckWidthM < 12 || req.deckWidthM > 36) {
    errors.push('deckWidthM must be between 12 and 36 meters.');
  }
  if (!Number.isFinite(req.deckDepthM) || req.deckDepthM < 1.8 || req.deckDepthM > 6.0) {
    errors.push('deckDepthM must be between 1.8 and 6.0 meters.');
  }
  if (!Number.isFinite(req.deadLoadKnPerM) || req.deadLoadKnPerM < 120 || req.deadLoadKnPerM > 360) {
    errors.push('deadLoadKnPerM must be between 120 and 360 kN/m.');
  }
  if (!Number.isInteger(req.truckConvoyCount) || req.truckConvoyCount < 0 || req.truckConvoyCount > 60) {
    errors.push('truckConvoyCount must be an integer between 0 and 60.');
  }
  if (!Number.isFinite(req.truckMassTons) || req.truckMassTons < 10 || req.truckMassTons > 80) {
    errors.push('truckMassTons must be between 10 and 80 metric tons.');
  }
  if (!Number.isFinite(req.windSpeedMs) || req.windSpeedMs < 0 || req.windSpeedMs > 75) {
    errors.push('windSpeedMs must be between 0 and 75 m/s.');
  }
  if (!Number.isFinite(req.tmdMassRatio) || req.tmdMassRatio < 0.005 || req.tmdMassRatio > 0.05) {
    errors.push('tmdMassRatio must be between 0.005 and 0.05.');
  }
  if (!Number.isFinite(req.steelYieldMpa) || req.steelYieldMpa < 275 || req.steelYieldMpa > 460) {
    errors.push('steelYieldMpa must be between 275 and 460 MPa.');
  }
  if (!Number.isInteger(req.segmentCount) || req.segmentCount < 14 || req.segmentCount > 56) {
    errors.push('segmentCount must be an integer between 14 and 56.');
  }
  return errors;
}

export function computeTmdAttenuationFraction(tmdMassRatio: number): number {
  return Math.min(
    0.82,
    PHYSICS_CONSTANTS.nominalTmdAttenuation * Math.sqrt(tmdMassRatio / PHYSICS_CONSTANTS.nominalTmdMassRatio),
  );
}

export function analyzeBridge(input: Partial<BridgeAnalysisRequest> = {}): BridgeAnalysisResponse {
  const req: BridgeAnalysisRequest = { ...DEFAULT_BRIDGE_REQUEST, ...input };
  const validationErrors = validateBridgeRequest(req);
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join(' '));
  }

  const C = PHYSICS_CONSTANTS;
  const L = req.mainSpanM;
  const f = req.cableSagM;
  const B = req.deckWidthM;
  const D = req.deckDepthM;
  const wd = req.deadLoadKnPerM;
  const U = req.windSpeedMs;
  const mu = req.tmdMassRatio;
  const sy = req.steelYieldMpa;
  const nSeg = req.segmentCount;

  // 1. Distributed vertical & wind loads
  const totalLiveKn = req.truckConvoyCount * req.truckMassTons * C.gravityMs2;
  const wLiveEq = totalLiveKn / L;
  const wTotal = wd + wLiveEq;
  const wWind = (0.5 * C.airDensityKgM3 * U * U * D * C.dragCoefficient) / 1000.0;

  // 2. Parabolic main-cable equilibrium
  const hTotal = (wTotal * L * L) / (8.0 * f);
  const hPerCable = hTotal * 0.5;
  const saddleTan = (4.0 * f) / L;
  const saddleSlopeDeg = (Math.atan(saddleTan) * 180.0) / Math.PI;
  const maxCablePerCable = hPerCable * Math.sqrt(1.0 + saddleTan * saddleTan);
  const towerAxialKn = wTotal * L;

  // 3. Thin-walled steel box-girder section properties
  const massTonsPerM = wTotal / C.gravityMs2;
  const polarInertiaTonsM = (massTonsPerM * (B * B + D * D)) / 12.0;

  const flangeWidth = 0.85 * B;
  const iy =
    2.0 * (flangeWidth * C.flangeThicknessM) * Math.pow(D * 0.5, 2.0) +
    2.0 * ((C.webThicknessM * Math.pow(D, 3.0)) / 12.0);
  const wy = iy / (D * 0.5);
  const wz =
    2.0 * (D * C.webThicknessM) * (0.425 * B) +
    (2.0 * C.flangeThicknessM * flangeWidth * flangeWidth) / 6.0;

  const aCell = 0.75 * B * D;
  const jt = (4.0 * aCell * aCell * C.boxWallThicknessM) / (2.0 * (0.75 * B + D));
  const wt = 2.0 * aCell * C.boxWallThicknessM;

  // 4. Modal natural frequencies
  const f1 =
    (C.irvineExtensibilityFactor / (2.0 * L)) *
    Math.sqrt(
      hTotal / massTonsPerM + Math.pow(Math.PI / L, 2.0) * ((C.steelElasticModulusKpa * iy) / massTonsPerM),
    );
  const ft =
    (1.0 / (2.0 * L)) *
    Math.sqrt((hTotal * Math.pow(B * 0.5, 2.0) + C.steelShearModulusKpa * jt) / polarInertiaTonsM);

  // 5. Strouhal vortex shedding & Selberg critical flutter velocity
  const fs = (C.strouhalNumber * U) / D;
  const vortexLockInVelocity = (ft * D) / C.strouhalNumber;

  const massKgPerM = massTonsPerM * 1000.0;
  const polarKgM = polarInertiaTonsM * 1000.0;
  const freqRatioTerm = Math.max(0.1, 1.0 - Math.pow(f1 / ft, 2.0));
  const uCritBase =
    3.72 *
    ft *
    B *
    Math.sqrt((Math.sqrt(massKgPerM * polarKgM) / (C.airDensityKgM3 * Math.pow(B, 3.0))) * freqRatioTerm);
  const uCrit = C.aerodynamicSectionEfficiency * uCritBase;

  // 6. Den Hartog Optimal TMD
  const attenuationFrac = computeTmdAttenuationFraction(mu);
  const uCritTmd = uCrit * (1.0 + 0.24 * Math.sqrt(mu / C.nominalTmdMassRatio));
  const uCritEff = req.tmdEnabled ? uCritTmd : uCrit;

  const alphaOpt = 1.0 / (1.0 + mu);
  const tmdTunedFreq = alphaOpt * ft;
  const tmdOptDamping = Math.sqrt((3.0 * mu) / (8.0 * Math.pow(1.0 + mu, 3.0)));
  const tmdActiveMassTons = mu * massTonsPerM * L;

  const rU = U / uCrit;
  const rUClamped = Math.min(1.04, rU);
  const zAero = Math.max(0.0012, C.baseStructuralDamping * (1.0 - 0.9 * rUClamped * rUClamped));
  const rUMag = Math.min(1.05, rU);
  const denom = Math.sqrt(Math.pow(1.0 - 0.85 * rUMag * rUMag, 2.0) + Math.pow(2.0 * zAero * rU, 2.0));
  const vortexBump = 1.0 + 0.35 * Math.exp(-Math.pow(fs / ft - 1.0, 2.0) / 0.08);
  const uncontrolledTwistDeg = Math.min(28.0, 0.00145 * U * U * (1.0 / denom) * vortexBump);
  const activeTwistDeg = req.tmdEnabled ? uncontrolledTwistDeg * (1.0 - attenuationFrac) : uncontrolledTwistDeg;
  const appliedAttenuationPct = req.tmdEnabled ? attenuationFrac * 100.0 : 0.0;

  // 7. Normalized convoy envelope
  const dx = L / nSeg;
  const rawConvoy: number[] = [];
  let rawSum = 0.0;
  for (let i = 0; i < nSeg; i++) {
    const u = (i + 0.5) / nSeg;
    const c = 0.35 + 1.3 * Math.exp(-Math.pow(u - 0.5, 2.0) / (2.0 * 0.18 * 0.18));
    rawConvoy.push(c);
    rawSum += c;
  }
  const meanConvoy = rawSum / nSeg;

  // 8. Segment-by-segment FEA envelope
  const segments: SegmentResult[] = [];
  let maxVonMises = 0.0;
  let minFoS = Number.POSITIVE_INFINITY;
  let maxDeflection = 0.0;
  let totalHangerLoad = 0.0;
  let peakSingleHanger = 0.0;

  const staticMidMomentDead = 0.0014 * wd * ((L * L) / 8.0);
  const staticMidMomentLive = 0.042 * wLiveEq * ((L * L) / 8.0);
  const lateralMidMoment = 0.065 * wWind * ((L * L) / 8.0);
  const activeTwistRad = activeTwistDeg * (Math.PI / 180.0);

  for (let i = 0; i < nSeg; i++) {
    const u = (i + 0.5) / nSeg;
    const x = u * L;
    const cNorm = rawConvoy[i] / meanConvoy;

    const hangerLen = C.saddleClearanceM + 4.0 * f * Math.pow(u - 0.5, 2.0);
    const cableElev = hangerLen;

    const hangerPairKn = (wd + wLiveEq * cNorm) * dx;
    const windEccentricKn = ((wWind * dx * (D * 0.5)) / B) * (1.0 + 0.6 * Math.sin(Math.PI * u));
    const singleHangerKn = 0.5 * hangerPairKn + windEccentricKn;

    const parabShape = 4.0 * u * (1.0 - u);
    const sinMode1 = Math.sin(Math.PI * u);
    const twistModeShape = Math.abs(Math.sin(Math.PI * u)) * 0.72 + Math.abs(Math.sin(2.0 * Math.PI * u)) * 0.28;
    const localTwistDeg = activeTwistDeg * twistModeShape;

    const myKnM = (staticMidMomentDead + staticMidMomentLive * cNorm) * parabShape * 1.4;
    const mzKnM = lateralMidMoment * parabShape;
    const vyKn = 0.015 * wTotal * L * Math.abs(0.5 - u);

    const torsionShape = 0.55 * Math.abs(Math.sin(Math.PI * u)) + 0.45 * Math.abs(Math.cos(Math.PI * u));
    const tTorsKnM = C.steelShearModulusKpa * jt * (Math.PI / L) * activeTwistRad * 0.55 * torsionShape;
    const sigmaWarpMpa = 16.5 * localTwistDeg;

    const axialStressMpa = myKnM / (wy * 1000.0) + mzKnM / (wz * 1000.0) + sigmaWarpMpa;
    const shearStressMpa = tTorsKnM / (wt * 1000.0) + vyKn / (2.0 * D * C.webThicknessM * 1000.0);
    const vonMisesMpa = Math.sqrt(axialStressMpa * axialStressMpa + 3.0 * shearStressMpa * shearStressMpa);
    const fos = sy / Math.max(1.0, vonMisesMpa);

    const staticDeflM = ((wLiveEq * L * L) / (8.0 * hTotal)) * 0.65 * sinMode1;
    const aeroHeaveM = 0.065 * activeTwistDeg * sinMode1;
    const vertDeflM = staticDeflM + aeroHeaveM;

    const segState = classifyState(fos, localTwistDeg);

    totalHangerLoad += hangerPairKn;
    if (singleHangerKn > peakSingleHanger) peakSingleHanger = singleHangerKn;
    if (vonMisesMpa > maxVonMises) maxVonMises = vonMisesMpa;
    if (fos < minFoS) minFoS = fos;
    if (vertDeflM > maxDeflection) maxDeflection = vertDeflM;

    segments.push({
      index: i,
      positionM: round4(x),
      normalizedPosition: round4(u),
      cableElevationM: round4(cableElev),
      hangerLengthM: round4(hangerLen),
      hangerPairLoadKn: round4(hangerPairKn),
      singleHangerTensionKn: round4(singleHangerKn),
      verticalMomentMnm: round4(myKnM / 1000.0),
      lateralMomentMnm: round4(mzKnM / 1000.0),
      shearForceKn: round4(vyKn),
      axialStressMpa: round4(axialStressMpa),
      shearStressMpa: round4(shearStressMpa),
      vonMisesMpa: round4(vonMisesMpa),
      factorOfSafety: round4(fos),
      verticalDeflectionM: round4(vertDeflM),
      torsionalTwistDeg: round4(localTwistDeg),
      stressState: segState,
    });
  }

  const overallStatus = classifyState(minFoS, activeTwistDeg);

  // 9. Eurocode & AASHTO Compliance Checks
  const cableSafeLimitKn = C.cableBreakingLoadPerCableKn / 2.2;
  const flutterMarginRatio = U > 0.01 ? uCritEff / U : 99.0;
  const deflLimitM = L / 400.0;
  const vortexSepRatio = Math.abs(fs - ft) / ft;

  const complianceChecks: ComplianceCheck[] = [
    {
      code: 'EC3-ULS-VM',
      standard: 'EN 1993-2 §6.2',
      name: 'Deck Steel Von Mises Yield Reserve',
      measuredValue: round4(minFoS),
      limitValue: 1.5,
      unit: 'FoS',
      status: minFoS >= 1.5 ? 'PASS' : minFoS >= 1.2 ? 'WARN' : 'FAIL',
    },
    {
      code: 'EC3-CBL-TENS',
      standard: 'EN 1993-1-11 §6.2',
      name: 'Main Cable Saddle Tension Limit',
      measuredValue: round4(maxCablePerCable / 1000.0),
      limitValue: round4(cableSafeLimitKn / 1000.0),
      unit: 'MN',
      status:
        maxCablePerCable <= cableSafeLimitKn
          ? 'PASS'
          : maxCablePerCable <= cableSafeLimitKn * 1.15
            ? 'WARN'
            : 'FAIL',
    },
    {
      code: 'EC1-FLUT-MARG',
      standard: 'EN 1991-1-4 §E.1.5',
      name: 'Aerodynamic Flutter Velocity Margin',
      measuredValue: round4(flutterMarginRatio),
      limitValue: 1.2,
      unit: 'Ucrit/U',
      status: flutterMarginRatio >= 1.2 ? 'PASS' : flutterMarginRatio >= 1.05 ? 'WARN' : 'FAIL',
    },
    {
      code: 'EC1-TORS-SLS',
      standard: 'EN 1991-1-4 §8.3',
      name: 'Deck Torsional Twist Serviceability',
      measuredValue: round4(activeTwistDeg),
      limitValue: 3.5,
      unit: 'deg',
      status: activeTwistDeg <= 3.5 ? 'PASS' : activeTwistDeg <= 7.0 ? 'WARN' : 'FAIL',
    },
    {
      code: 'AASHTO-DEFL',
      standard: 'AASHTO LRFD §2.5.2.6',
      name: 'Live-Load & Heave Vertical Deflection',
      measuredValue: round4(maxDeflection),
      limitValue: round4(deflLimitM),
      unit: 'm',
      status: maxDeflection <= deflLimitM ? 'PASS' : maxDeflection <= deflLimitM * 1.15 ? 'WARN' : 'FAIL',
    },
    {
      code: 'EC1-VORTEX-SEP',
      standard: 'EN 1991-1-4 §E.1.3',
      name: 'Strouhal Vortex Lock-In Separation',
      measuredValue: round4(vortexSepRatio),
      limitValue: 0.15,
      unit: '|fs-ft|/ft',
      status: vortexSepRatio >= 0.15 || req.tmdEnabled ? 'PASS' : 'WARN',
    },
  ];

  const hTotalR = round4(hTotal);
  const f1R = round4(f1);
  const ftR = round4(ft);
  const fsR = round4(fs);
  const uCritEffR = round4(uCritEff);
  const activeTwistR = round4(activeTwistDeg);
  const maxVonMisesR = round4(maxVonMises);
  const minFoSR = round4(minFoS);

  const deterministicDigest = computeDeterministicDigest(
    hTotalR,
    f1R,
    ftR,
    fsR,
    uCritEffR,
    activeTwistR,
    maxVonMisesR,
    minFoSR,
    nSeg,
  );

  return {
    status: overallStatus,
    horizontalCableTensionKn: hTotalR,
    maxCableTensionPerCableKn: round4(maxCablePerCable),
    towerAxialCompressionKn: round4(towerAxialKn),
    saddleSlopeDeg: round4(saddleSlopeDeg),
    verticalBendingFreqHz: f1R,
    torsionalFlutterFreqHz: ftR,
    strouhalVortexFreqHz: fsR,
    vortexLockInVelocityMs: round4(vortexLockInVelocity),
    criticalFlutterVelocityMs: round4(uCrit),
    effectiveFlutterVelocityMs: uCritEffR,
    uncontrolledTwistDeg: round4(uncontrolledTwistDeg),
    activeTwistDeg: activeTwistR,
    tmdAttenuationPct: round4(appliedAttenuationPct),
    maxVonMisesMpa: maxVonMisesR,
    minFactorOfSafety: minFoSR,
    maxVerticalDeflectionM: round4(maxDeflection),
    totalHangerLoadKn: round4(totalHangerLoad),
    peakSingleHangerKn: round4(peakSingleHanger),
    tmdTunedFreqHz: round4(tmdTunedFreq),
    tmdOptimalDampingRatio: round4(tmdOptDamping),
    tmdActiveMassTons: round4(tmdActiveMassTons),
    deterministicDigest,
    segments,
    complianceChecks,
  };
}

export function runFlutterSweep(
  bridge: Partial<BridgeAnalysisRequest> = {},
  maxWindMs = 68.0,
  stepMs = 2.0,
): FlutterSweepResponse {
  if (!Number.isFinite(maxWindMs) || maxWindMs < 20 || maxWindMs > 80) {
    throw new Error('maxWindMs must be between 20 and 80 m/s.');
  }
  if (!Number.isFinite(stepMs) || stepMs < 1 || stepMs > 10) {
    throw new Error('stepMs must be between 1 and 10 m/s.');
  }
  const req: BridgeAnalysisRequest = { ...DEFAULT_BRIDGE_REQUEST, ...bridge };
  const baseUnc = analyzeBridge({ ...req, tmdEnabled: false });
  const baseTmd = analyzeBridge({ ...req, tmdEnabled: true });

  const points: FlutterSweepPoint[] = [];
  for (let w = 0; w <= maxWindMs + 1e-9; w += stepMs) {
    const clampedW = Math.min(75.0, round4(w));
    const unc = analyzeBridge({ ...req, windSpeedMs: clampedW, tmdEnabled: false });
    const tmd = analyzeBridge({ ...req, windSpeedMs: clampedW, tmdEnabled: true });
    const lockIn = Math.abs(unc.strouhalVortexFreqHz - unc.torsionalFlutterFreqHz) / unc.torsionalFlutterFreqHz < 0.18;

    points.push({
      windSpeedMs: clampedW,
      strouhalFreqHz: unc.strouhalVortexFreqHz,
      uncontrolledTwistDeg: unc.uncontrolledTwistDeg,
      tmdTwistDeg: tmd.activeTwistDeg,
      uncontrolledVonMisesMpa: unc.maxVonMisesMpa,
      tmdVonMisesMpa: tmd.maxVonMisesMpa,
      vortexLockIn: lockIn,
    });
  }

  return {
    verticalBendingFreqHz: baseUnc.verticalBendingFreqHz,
    torsionalFlutterFreqHz: baseUnc.torsionalFlutterFreqHz,
    criticalFlutterVelocityMs: baseUnc.criticalFlutterVelocityMs,
    tmdCriticalFlutterVelocityMs: baseTmd.effectiveFlutterVelocityMs,
    vortexLockInVelocityMs: baseUnc.vortexLockInVelocityMs,
    nominalAttenuationPct: round4(computeTmdAttenuationFraction(req.tmdMassRatio) * 100.0),
    points,
  };
}

export function getDamperCatalog(mainSpanM = 1400.0, windSpeedMs = 44.0): DamperCatalogResponse {
  const clampedSpan = Math.min(2200.0, Math.max(600.0, mainSpanM));
  const clampedWind = Math.min(75.0, Math.max(0.0, windSpeedMs));
  const baseReq: BridgeAnalysisRequest = {
    ...DEFAULT_BRIDGE_REQUEST,
    mainSpanM: clampedSpan,
    windSpeedMs: clampedWind,
    tmdEnabled: false,
  };
  const unc = analyzeBridge(baseReq);

  const specs = [
    { id: 'tmd-light-10', name: 'Serviceability Trim Pendulum (1.0% Mass Ratio)', mu: 0.01 },
    { id: 'tmd-nominal-25', name: 'Den Hartog Nominal Dual-Cell TMD (2.5% Mass Ratio)', mu: 0.025 },
    { id: 'tmd-typhoon-35', name: 'Typhoon Grade Twin-Box TMD (3.5% Mass Ratio)', mu: 0.035 },
    { id: 'tmd-extreme-50', name: 'Category-5 Active-Assisted TMD (5.0% Mass Ratio)', mu: 0.05 },
  ];

  const presets: DamperPreset[] = specs.map((spec) => {
    const res = analyzeBridge({ ...baseReq, tmdEnabled: true, tmdMassRatio: spec.mu });
    return {
      id: spec.id,
      name: spec.name,
      massRatio: spec.mu,
      tunedFreqHz: res.tmdTunedFreqHz,
      optimalDampingRatio: res.tmdOptimalDampingRatio,
      activeMassTons: res.tmdActiveMassTons,
      attenuationPct: res.tmdAttenuationPct,
      resultingTwistDeg: res.activeTwistDeg,
      resultingMinFoS: res.minFactorOfSafety,
    };
  });

  return {
    baseTorsionalFreqHz: unc.torsionalFlutterFreqHz,
    uncontrolledTwistDeg: unc.uncontrolledTwistDeg,
    presets,
  };
}

export function exportEurocodeReport(
  bridge: Partial<BridgeAnalysisRequest> = {},
  format: ExportFormat = 'json',
): EurocodeExportResponse {
  if (format !== 'json' && format !== 'csv') {
    throw new Error("format must be either 'json' or 'csv'.");
  }
  const req: BridgeAnalysisRequest = { ...DEFAULT_BRIDGE_REQUEST, ...bridge };
  const analysis = analyzeBridge(req);
  const suite = 'EN 1993-2 / EN 1991-1-4 / AASHTO LRFD';

  if (format === 'json') {
    const reportDoc = {
      schema: 'titan-bridge-fea/eurocode-report/v3.0',
      standardSuite: suite,
      deterministicDigest: analysis.deterministicDigest,
      overallStatus: analysis.status,
      inputs: req,
      summary: {
        horizontalCableTensionKn: analysis.horizontalCableTensionKn,
        maxCableTensionPerCableKn: analysis.maxCableTensionPerCableKn,
        towerAxialCompressionKn: analysis.towerAxialCompressionKn,
        saddleSlopeDeg: analysis.saddleSlopeDeg,
        verticalBendingFreqHz: analysis.verticalBendingFreqHz,
        torsionalFlutterFreqHz: analysis.torsionalFlutterFreqHz,
        strouhalVortexFreqHz: analysis.strouhalVortexFreqHz,
        criticalFlutterVelocityMs: analysis.criticalFlutterVelocityMs,
        effectiveFlutterVelocityMs: analysis.effectiveFlutterVelocityMs,
        uncontrolledTwistDeg: analysis.uncontrolledTwistDeg,
        activeTwistDeg: analysis.activeTwistDeg,
        tmdAttenuationPct: analysis.tmdAttenuationPct,
        maxVonMisesMpa: analysis.maxVonMisesMpa,
        minFactorOfSafety: analysis.minFactorOfSafety,
        maxVerticalDeflectionM: analysis.maxVerticalDeflectionM,
      },
      complianceChecks: analysis.complianceChecks,
      segments: analysis.segments,
    };
    return {
      format: 'json',
      standardSuite: suite,
      filename: 'titan-bridge-eurocode-report.json',
      contentType: 'application/json',
      deterministicDigest: analysis.deterministicDigest,
      summaryStatus: analysis.status,
      payload: JSON.stringify(reportDoc, null, 2),
    };
  }

  const lines = [
    'segment_index,position_m,cable_elev_m,hanger_load_kn,single_hanger_kn,vertical_moment_mnm,lateral_moment_mnm,axial_stress_mpa,shear_stress_mpa,von_mises_mpa,fos,deflection_m,twist_deg,status',
    ...analysis.segments.map((seg) =>
      [
        seg.index,
        seg.positionM.toFixed(4),
        seg.cableElevationM.toFixed(4),
        seg.hangerPairLoadKn.toFixed(4),
        seg.singleHangerTensionKn.toFixed(4),
        seg.verticalMomentMnm.toFixed(4),
        seg.lateralMomentMnm.toFixed(4),
        seg.axialStressMpa.toFixed(4),
        seg.shearStressMpa.toFixed(4),
        seg.vonMisesMpa.toFixed(4),
        seg.factorOfSafety.toFixed(4),
        seg.verticalDeflectionM.toFixed(4),
        seg.torsionalTwistDeg.toFixed(4),
        seg.stressState,
      ].join(','),
    ),
  ];

  return {
    format: 'csv',
    standardSuite: suite,
    filename: 'titan-bridge-eurocode-segments.csv',
    contentType: 'text/csv',
    deterministicDigest: analysis.deterministicDigest,
    summaryStatus: analysis.status,
    payload: `${lines.join('\n')}\n`,
  };
}
