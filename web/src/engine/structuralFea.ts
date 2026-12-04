export type StructuralState = 'SAFE' | 'WARNING' | 'CRITICAL';
export type CableState = 'SAFE' | 'WARNING' | 'CRITICAL' | 'SNAPPED';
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
  // Wave 11 Multi-Hazard, Stay-Cable & Retrofit Extensions
  snappedCableIndices: number[];
  pointLoadMassTons: number;
  pointLoadPositionRatio: number;
  seismicPgaG: number;
  cfrpRetrofit: boolean;
  cablePretensionFactor: number;
}

export interface StayCableResult {
  index: number;
  code: string;
  pylon: 'NORTH' | 'SOUTH';
  spanPositionRatio: number;
  lengthM: number;
  inclinationDeg: number;
  tensionKn: number;
  axialStressMpa: number;
  utilizationPct: number;
  snapped: boolean;
  state: CableState;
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

export interface RetrofitDiffSummary {
  baselineMaxVonMisesMpa: number;
  retrofittedMaxVonMisesMpa: number;
  vonMisesDeltaPct: number;
  baselineTwistDeg: number;
  retrofittedTwistDeg: number;
  twistDeltaPct: number;
  baselineDeflectionM: number;
  retrofittedDeflectionM: number;
  deflectionDeltaPct: number;
  baselineMinFoS: number;
  retrofittedMinFoS: number;
  baselineCriticalFlutterMs: number;
  retrofittedCriticalFlutterMs: number;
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
  modalFrequenciesHz: number[];
  stayCables: StayCableResult[];
  peakCableUtilizationPct: number;
  seismicBaseShearKn: number;
  seismicBearingDemandMm: number;
  cfrpStressReductionPct: number;
  retrofitComparison: RetrofitDiffSummary;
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

export interface TransientSample {
  timeSec: number;
  midspanDeflectionM: number;
  torsionalTwistDeg: number;
  peakCableTensionMn: number;
  seismicGroundAccelG: number;
  convoyCentroidRatio: number;
}

export interface ModalSpectrumBin {
  frequencyHz: number;
  uncontrolledPsd: number;
  activePsd: number;
  modeLabel: string;
}

export interface TransientHistoryResponse {
  durationSec: number;
  modalFrequenciesHz: number[];
  peakTransientDeflectionM: number;
  peakTransientTwistDeg: number;
  samples: TransientSample[];
  spectrum: ModalSpectrumBin[];
}

export interface PretensionCandidate {
  cablePretensionFactor: number;
  minFactorOfSafety: number;
  maxVonMisesMpa: number;
  peakCableUtilizationPct: number;
  compositeReserveScore: number;
  eurocodeCompliant: boolean;
}

export interface PretensionOptimizationResponse {
  recommendedPretensionFactor: number;
  recommendedTmdEnabled: boolean;
  recommendedTmdMassRatio: number;
  recommendedCfrpRetrofit: boolean;
  baselineMinFoS: number;
  optimizedMinFoS: number;
  baselineMaxVonMisesMpa: number;
  optimizedMaxVonMisesMpa: number;
  peakCableUtilizationPct: number;
  candidates: PretensionCandidate[];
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
  stayCableCount: 24,
  stayCableUltimateMpa: 1860.0,
  stayCableAreaM2: 0.048,
  cableLossDaf: 1.65,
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
  snappedCableIndices: [],
  pointLoadMassTons: 0.0,
  pointLoadPositionRatio: 0.5,
  seismicPgaG: 0.0,
  cfrpRetrofit: false,
  cablePretensionFactor: 1.0,
};

export interface ScenarioPreset {
  id: string;
  windSpeedMs: number;
  truckConvoyCount: number;
  truckMassTons: number;
  tmdEnabled: boolean;
  tmdMassRatio: number;
  snappedCableIndices: number[];
  pointLoadMassTons: number;
  pointLoadPositionRatio: number;
  seismicPgaG: number;
  cfrpRetrofit: boolean;
  cablePretensionFactor: number;
}

export const SCENARIO_PRESETS: Record<string, ScenarioPreset> = {
  service: {
    id: 'service',
    windSpeedMs: 14.0,
    truckConvoyCount: 12,
    truckMassTons: 40.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
    snappedCableIndices: [],
    pointLoadMassTons: 0.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.0,
    cfrpRetrofit: false,
    cablePretensionFactor: 1.0,
  },
  tacomaHurricane: {
    id: 'tacomaHurricane',
    windSpeedMs: 44.0,
    truckConvoyCount: 16,
    truckMassTons: 44.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
    snappedCableIndices: [],
    pointLoadMassTons: 0.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.0,
    cfrpRetrofit: false,
    cablePretensionFactor: 1.0,
  },
  tmdStabilized: {
    id: 'tmdStabilized',
    windSpeedMs: 44.0,
    truckConvoyCount: 16,
    truckMassTons: 44.0,
    tmdEnabled: true,
    tmdMassRatio: 0.025,
    snappedCableIndices: [],
    pointLoadMassTons: 0.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.0,
    cfrpRetrofit: true,
    cablePretensionFactor: 1.12,
  },
  cableSnapConvoy: {
    id: 'cableSnapConvoy',
    windSpeedMs: 28.0,
    truckConvoyCount: 22,
    truckMassTons: 48.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
    snappedCableIndices: [12],
    pointLoadMassTons: 120.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.0,
    cfrpRetrofit: false,
    cablePretensionFactor: 1.0,
  },
  seismicEvent: {
    id: 'seismicEvent',
    windSpeedMs: 22.0,
    truckConvoyCount: 16,
    truckMassTons: 44.0,
    tmdEnabled: false,
    tmdMassRatio: 0.025,
    snappedCableIndices: [],
    pointLoadMassTons: 0.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.45,
    cfrpRetrofit: false,
    cablePretensionFactor: 1.0,
  },
  cat5Typhoon: {
    id: 'cat5Typhoon',
    windSpeedMs: 65.0,
    truckConvoyCount: 36,
    truckMassTons: 55.0,
    tmdEnabled: false,
    tmdMassRatio: 0.035,
    snappedCableIndices: [],
    pointLoadMassTons: 0.0,
    pointLoadPositionRatio: 0.5,
    seismicPgaG: 0.0,
    cfrpRetrofit: false,
    cablePretensionFactor: 1.0,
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

export function getStayCableSpanRatio(cableIndex1Based: number): number {
  if (cableIndex1Based <= 12) {
    return 0.04 + (cableIndex1Based - 1) * (0.44 / 11.0);
  }
  return 0.52 + (cableIndex1Based - 13) * (0.44 / 11.0);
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
  if (!Number.isFinite(req.pointLoadMassTons) || req.pointLoadMassTons < 0 || req.pointLoadMassTons > 250) {
    errors.push('pointLoadMassTons must be between 0 and 250 metric tons.');
  }
  if (!Number.isFinite(req.pointLoadPositionRatio) || req.pointLoadPositionRatio < 0.05 || req.pointLoadPositionRatio > 0.95) {
    errors.push('pointLoadPositionRatio must be between 0.05 and 0.95.');
  }
  if (!Number.isFinite(req.seismicPgaG) || req.seismicPgaG < 0 || req.seismicPgaG > 0.6) {
    errors.push('seismicPgaG must be between 0.0 and 0.60 g.');
  }
  if (!Number.isFinite(req.cablePretensionFactor) || req.cablePretensionFactor < 0.75 || req.cablePretensionFactor > 1.35) {
    errors.push('cablePretensionFactor must be between 0.75 and 1.35.');
  }
  if (Array.isArray(req.snappedCableIndices)) {
    if (req.snappedCableIndices.length > 6) {
      errors.push('snappedCableIndices cannot exceed 6 simultaneous snapped cables.');
    }
    for (const idx of req.snappedCableIndices) {
      if (!Number.isInteger(idx) || idx < 1 || idx > PHYSICS_CONSTANTS.stayCableCount) {
        errors.push(`snapped cable index ${idx} must be within 1..${PHYSICS_CONSTANTS.stayCableCount}.`);
      }
    }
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
  return analyzeBridgeInternal(input, true);
}

function analyzeBridgeInternal(
  input: Partial<BridgeAnalysisRequest>,
  includeRetrofitComparison: boolean,
): BridgeAnalysisResponse {
  const req: BridgeAnalysisRequest = {
    ...DEFAULT_BRIDGE_REQUEST,
    ...input,
    snappedCableIndices: input.snappedCableIndices ? [...input.snappedCableIndices] : [],
  };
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
  const syBase = req.steelYieldMpa;
  const nSeg = req.segmentCount;
  const pMassTons = req.pointLoadMassTons;
  const pPosRatio = req.pointLoadPositionRatio;
  const seismicG = req.seismicPgaG;
  const cfrp = req.cfrpRetrofit;
  const pretension = req.cablePretensionFactor;

  const snappedSet = new Set<number>(req.snappedCableIndices);
  const snappedCount = snappedSet.size;

  const cfrpFlexMult = cfrp ? 1.18 : 1.0;
  const cfrpTorsMult = cfrp ? 1.14 : 1.0;
  const sy = cfrp ? syBase * 1.12 : syBase;

  const pDev = (pretension - 1.12) / 0.12;
  const camberMomentFactor =
    Math.abs(pretension - 1.0) < 1e-9
      ? 1.0
      : Math.min(1.42, Math.max(0.84, 0.84 + 0.16 * pDev * pDev));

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
    (2.0 * (flangeWidth * C.flangeThicknessM) * Math.pow(D * 0.5, 2.0) +
      2.0 * ((C.webThicknessM * Math.pow(D, 3.0)) / 12.0)) *
    cfrpFlexMult;
  const wy = iy / (D * 0.5);
  const wz =
    (2.0 * (D * C.webThicknessM) * (0.425 * B) +
      (2.0 * C.flangeThicknessM * flangeWidth * flangeWidth) / 6.0) *
    cfrpFlexMult;

  const aCell = 0.75 * B * D;
  const jt = ((4.0 * aCell * aCell * C.boxWallThicknessM) / (2.0 * (0.75 * B + D))) * cfrpTorsMult;
  const wt = 2.0 * aCell * C.boxWallThicknessM * cfrpTorsMult;

  const cableLossStiffMult = Math.max(0.72, 1.0 - 0.032 * snappedCount);

  // 4. Modal natural frequencies
  const f1 =
    (C.irvineExtensibilityFactor / (2.0 * L)) *
    Math.sqrt(
      hTotal / massTonsPerM + Math.pow(Math.PI / L, 2.0) * ((C.steelElasticModulusKpa * iy) / massTonsPerM),
    ) *
    Math.sqrt(cableLossStiffMult);
  const ft =
    (1.0 / (2.0 * L)) *
    Math.sqrt((hTotal * Math.pow(B * 0.5, 2.0) + C.steelShearModulusKpa * jt) / polarInertiaTonsM) *
    Math.sqrt(cableLossStiffMult);
  const f3 = f1 * 1.84;
  const f4 = ft * 1.92;
  const modalFrequenciesHz = [round4(f1), round4(ft), round4(f3), round4(f4)];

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

  // 7. Eurocode 8 Seismic Demand
  let seismicBaseShearKn = 0.0;
  let seismicBearingDemandMm = 0.0;
  if (seismicG > 0.0) {
    const effSeismicDamping = req.tmdEnabled ? 0.045 : 0.015;
    const eta = Math.sqrt(10.0 / (5.0 + 100.0 * effSeismicDamping));
    const t1Sec = 1.0 / Math.max(f1, 0.05);
    const saSpectrumG = Math.max(
      0.28 * seismicG * eta,
      seismicG * 1.15 * 2.5 * eta * ((0.5 * 2.0) / Math.max(t1Sec * t1Sec, 1.0)),
    );
    seismicBaseShearKn = wTotal * L * saSpectrumG * 0.42;
    seismicBearingDemandMm = seismicG * 420.0 * (req.tmdEnabled ? 0.72 : 1.0);
  }

  // 8. 24-Cable Harp Stay Array (C1..C24) with PTI DC45.1 DAF load redistribution
  const pForceKn = pMassTons * C.gravityMs2;
  const pylonHeadH = f * 1.05;
  const baseCableTensions = new Array<number>(C.stayCableCount);
  const cableU = new Array<number>(C.stayCableCount);
  const cableLen = new Array<number>(C.stayCableCount);
  const cableAngleDeg = new Array<number>(C.stayCableCount);

  for (let k = 1; k <= C.stayCableCount; k++) {
    const uk = getStayCableSpanRatio(k);
    cableU[k - 1] = uk;
    const distFromPylonRatio = k <= 12 ? uk : 1.0 - uk;
    const horizM = distFromPylonRatio * L;
    const anchorH = pylonHeadH * (0.46 + 0.54 * (distFromPylonRatio / 0.48));
    const lenM = Math.sqrt(horizM * horizM + anchorH * anchorH);
    const angleRad = Math.atan2(anchorH, horizM);
    cableLen[k - 1] = lenM;
    cableAngleDeg[k - 1] = angleRad * (180.0 / Math.PI);

    const tribVKn = ((wTotal * L) / C.stayCableCount) * (0.78 + 0.44 * Math.sin(Math.PI * uk));
    const pointShareKn =
      pForceKn > 0.0 ? pForceKn * 0.45 * Math.exp(-Math.pow((uk - pPosRatio) / 0.075, 2.0)) : 0.0;
    const seismicShareKn =
      seismicBaseShearKn > 0.0 ? 0.022 * seismicBaseShearKn * Math.sin(Math.PI * uk) : 0.0;
    const windCableKn = 0.25 * wWind * (L / C.stayCableCount) * (1.0 + 0.5 * Math.sin(Math.PI * uk));
    baseCableTensions[k - 1] =
      ((0.5 * (tribVKn + pointShareKn) + seismicShareKn + windCableKn) / Math.sin(angleRad)) * pretension;
  }

  const finalCableTensions = [...baseCableTensions];
  for (const snapIdx of snappedSet) {
    const lostT = baseCableTensions[snapIdx - 1];
    finalCableTensions[snapIdx - 1] = 0.0;
    for (let delta = -2; delta <= 2; delta++) {
      if (delta === 0) continue;
      const neighbor = snapIdx + delta;
      if (neighbor >= 1 && neighbor <= C.stayCableCount && !snappedSet.has(neighbor)) {
        const share = Math.abs(delta) === 1 ? 0.38 : 0.14;
        finalCableTensions[neighbor - 1] += lostT * share * C.cableLossDaf;
      }
    }
  }

  const stayCables: StayCableResult[] = [];
  let peakCableUtilPct = 0.0;
  for (let k = 1; k <= C.stayCableCount; k++) {
    const isSnapped = snappedSet.has(k);
    const tKn = isSnapped ? 0.0 : finalCableTensions[k - 1];
    const stressMpa = tKn / (C.stayCableAreaM2 * 1000.0);
    const utilPct = (stressMpa / C.stayCableUltimateMpa) * 100.0;
    if (!isSnapped && utilPct > peakCableUtilPct) peakCableUtilPct = utilPct;

    const cState: CableState = isSnapped
      ? 'SNAPPED'
      : utilPct >= 58.0
        ? 'CRITICAL'
        : utilPct >= 45.0
          ? 'WARNING'
          : 'SAFE';

    stayCables.push({
      index: k,
      code: `C${k}`,
      pylon: k <= 12 ? 'NORTH' : 'SOUTH',
      spanPositionRatio: round4(cableU[k - 1]),
      lengthM: round4(cableLen[k - 1]),
      inclinationDeg: round4(cableAngleDeg[k - 1]),
      tensionKn: round4(tKn),
      axialStressMpa: round4(stressMpa),
      utilizationPct: round4(utilPct),
      snapped: isSnapped,
      state: cState,
    });
  }

  // 9. Normalized convoy envelope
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

  // 10. Segment-by-segment FEA envelope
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

    let snapMomentKnM = 0.0;
    let snapDeflM = 0.0;
    for (const snapIdx of snappedSet) {
      const uk = cableU[snapIdx - 1];
      snapMomentKnM +=
        0.0115 * wTotal * L * (L / C.stayCableCount) * C.cableLossDaf * Math.exp(-Math.pow((u - uk) / 0.085, 2.0));
      snapDeflM += 0.48 * Math.exp(-Math.pow((u - uk) / 0.09, 2.0));
    }

    let pointMomentKnM = 0.0;
    let pointShearKn = 0.0;
    let pointDeflM = 0.0;
    if (pForceKn > 0.0) {
      const infl = u <= pPosRatio ? u * (1.0 - pPosRatio) : pPosRatio * (1.0 - u);
      pointMomentKnM = pForceKn * L * (0.095 * infl + 0.068 * Math.exp(-Math.pow((u - pPosRatio) / 0.06, 2.0)));
      pointShearKn = pForceKn * (u <= pPosRatio ? 1.0 - pPosRatio : pPosRatio);
      pointDeflM =
        ((pForceKn * L) / (4.0 * hTotal)) *
        (0.55 * sinMode1 * Math.sin(Math.PI * pPosRatio) + 0.85 * Math.exp(-Math.pow((u - pPosRatio) / 0.075, 2.0)));
    }

    const seismicLatMomentKnM =
      seismicBaseShearKn > 0.0 ? 0.082 * seismicBaseShearKn * (L * 0.25) * parabShape : 0.0;
    const seismicShearKn = seismicBaseShearKn > 0.0 ? 0.28 * seismicBaseShearKn * Math.abs(0.5 - u) : 0.0;
    const seismicHeaveM = seismicG > 0.0 ? 0.78 * seismicG * sinMode1 * (req.tmdEnabled ? 0.74 : 1.0) : 0.0;

    const myKnM =
      (staticMidMomentDead + staticMidMomentLive * cNorm) * parabShape * 1.4 * camberMomentFactor +
      snapMomentKnM +
      pointMomentKnM;
    const mzKnM = lateralMidMoment * parabShape + seismicLatMomentKnM;
    const vyKn = 0.015 * wTotal * L * Math.abs(0.5 - u) + pointShearKn + seismicShearKn;

    const torsionShape = 0.55 * Math.abs(Math.sin(Math.PI * u)) + 0.45 * Math.abs(Math.cos(Math.PI * u));
    const tTorsKnM = C.steelShearModulusKpa * jt * (Math.PI / L) * activeTwistRad * 0.55 * torsionShape;
    const sigmaWarpMpa = (16.5 * localTwistDeg) / (cfrp ? 1.1 : 1.0);

    const axialStressMpa = myKnM / (wy * 1000.0) + mzKnM / (wz * 1000.0) + sigmaWarpMpa;
    const shearStressMpa = tTorsKnM / (wt * 1000.0) + vyKn / (2.0 * D * C.webThicknessM * 1000.0);
    const vonMisesMpa = Math.sqrt(axialStressMpa * axialStressMpa + 3.0 * shearStressMpa * shearStressMpa);
    const fos = sy / Math.max(1.0, vonMisesMpa);

    const staticDeflM = ((wLiveEq * L * L) / (8.0 * hTotal)) * 0.65 * sinMode1;
    const aeroHeaveM = 0.065 * activeTwistDeg * sinMode1;
    const vertDeflM = (staticDeflM + aeroHeaveM) * camberMomentFactor + snapDeflM + pointDeflM + seismicHeaveM;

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

  let overallStatus = classifyState(minFoS, activeTwistDeg);
  if (snappedCount > 0 && overallStatus === 'SAFE' && (minFoS < 1.5 || peakCableUtilPct >= 45.0)) {
    overallStatus = 'WARNING';
  }

  // 11. Eurocode & AASHTO Compliance Checks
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

  let cfrpStressReductionPct = 0.0;
  let retrofitComparison: RetrofitDiffSummary = {
    baselineMaxVonMisesMpa: 0,
    retrofittedMaxVonMisesMpa: 0,
    vonMisesDeltaPct: 0,
    baselineTwistDeg: 0,
    retrofittedTwistDeg: 0,
    twistDeltaPct: 0,
    baselineDeflectionM: 0,
    retrofittedDeflectionM: 0,
    deflectionDeltaPct: 0,
    baselineMinFoS: 0,
    retrofittedMinFoS: 0,
    baselineCriticalFlutterMs: 0,
    retrofittedCriticalFlutterMs: 0,
  };

  if (includeRetrofitComparison) {
    const baseline = analyzeBridgeInternal({ ...req, tmdEnabled: false, cfrpRetrofit: false }, false);
    const retrofitted = analyzeBridgeInternal({ ...req, tmdEnabled: true, cfrpRetrofit: true }, false);
    if (cfrp) {
      const withoutCfrp = analyzeBridgeInternal({ ...req, cfrpRetrofit: false }, false);
      cfrpStressReductionPct =
        withoutCfrp.maxVonMisesMpa > 1e-6 ? round4((1.0 - maxVonMises / withoutCfrp.maxVonMisesMpa) * 100.0) : 0.0;
    }
    retrofitComparison = {
      baselineMaxVonMisesMpa: baseline.maxVonMisesMpa,
      retrofittedMaxVonMisesMpa: retrofitted.maxVonMisesMpa,
      vonMisesDeltaPct:
        baseline.maxVonMisesMpa > 1e-6
          ? round4(((retrofitted.maxVonMisesMpa - baseline.maxVonMisesMpa) / baseline.maxVonMisesMpa) * 100.0)
          : 0.0,
      baselineTwistDeg: baseline.activeTwistDeg,
      retrofittedTwistDeg: retrofitted.activeTwistDeg,
      twistDeltaPct:
        baseline.activeTwistDeg > 1e-6
          ? round4(((retrofitted.activeTwistDeg - baseline.activeTwistDeg) / baseline.activeTwistDeg) * 100.0)
          : 0.0,
      baselineDeflectionM: baseline.maxVerticalDeflectionM,
      retrofittedDeflectionM: retrofitted.maxVerticalDeflectionM,
      deflectionDeltaPct:
        baseline.maxVerticalDeflectionM > 1e-6
          ? round4(
              ((retrofitted.maxVerticalDeflectionM - baseline.maxVerticalDeflectionM) /
                baseline.maxVerticalDeflectionM) *
                100.0,
            )
          : 0.0,
      baselineMinFoS: baseline.minFactorOfSafety,
      retrofittedMinFoS: retrofitted.minFactorOfSafety,
      baselineCriticalFlutterMs: baseline.effectiveFlutterVelocityMs,
      retrofittedCriticalFlutterMs: retrofitted.effectiveFlutterVelocityMs,
    };
  }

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
    modalFrequenciesHz,
    stayCables,
    peakCableUtilizationPct: round4(peakCableUtilPct),
    seismicBaseShearKn: round4(seismicBaseShearKn),
    seismicBearingDemandMm: round4(seismicBearingDemandMm),
    cfrpStressReductionPct: round4(cfrpStressReductionPct),
    retrofitComparison,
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
  const baseUnc = analyzeBridgeInternal({ ...req, tmdEnabled: false }, false);
  const baseTmd = analyzeBridgeInternal({ ...req, tmdEnabled: true }, false);

  const points: FlutterSweepPoint[] = [];
  for (let w = 0; w <= maxWindMs + 1e-9; w += stepMs) {
    const clampedW = Math.min(75.0, round4(w));
    const unc = analyzeBridgeInternal({ ...req, windSpeedMs: clampedW, tmdEnabled: false }, false);
    const tmd = analyzeBridgeInternal({ ...req, windSpeedMs: clampedW, tmdEnabled: true }, false);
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

export function runTransientHistory(
  bridge: Partial<BridgeAnalysisRequest> = {},
  durationSec = 60.0,
  sampleCount = 121,
): TransientHistoryResponse {
  const req: BridgeAnalysisRequest = { ...DEFAULT_BRIDGE_REQUEST, ...bridge };
  const errors = validateBridgeRequest(req);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }
  const dur = Math.min(120.0, Math.max(10.0, durationSec));
  const count = Math.min(241, Math.max(31, Math.round(sampleCount)));

  const active = analyzeBridgeInternal(req, false);
  const unc = analyzeBridgeInternal({ ...req, tmdEnabled: false, cfrpRetrofit: false }, false);

  const f1 = active.verticalBendingFreqHz;
  const ft = active.torsionalFlutterFreqHz;
  const f3 = active.modalFrequenciesHz[2];
  const f4 = active.modalFrequenciesHz[3];
  const fs = active.strouhalVortexFreqHz;
  const basePeakCableMn = Math.max(...active.stayCables.map((c) => c.tensionKn)) / 1000.0;
  const hasSnap = req.snappedCableIndices.length > 0;

  const samples: TransientSample[] = [];
  let peakDefl = 0.0;
  let peakTwist = 0.0;

  for (let i = 0; i < count; i++) {
    const t = (dur * i) / (count - 1);
    const convoyRatio = (t * 0.032) % 1.0;
    const convoyInfluence = Math.sin(Math.PI * convoyRatio);

    const flutterEnv = req.tmdEnabled
      ? 0.65 + 0.35 * Math.exp(-t / 16.0)
      : 0.7 + 0.3 * (1.0 - Math.exp(-t / 14.0));
    const twistT =
      active.activeTwistDeg *
      flutterEnv *
      (0.82 * Math.sin(2.0 * Math.PI * ft * t) + 0.18 * Math.sin(2.0 * Math.PI * f4 * t + 0.6));

    const seismicPulse =
      req.seismicPgaG > 0.0
        ? req.seismicPgaG *
          Math.exp(-Math.pow((t - 18.0) / 7.5, 2.0)) *
          (0.68 * Math.sin(2.0 * Math.PI * (f1 * 3.8) * t) + 0.32 * Math.cos(2.0 * Math.PI * (ft * 2.4) * t))
        : 0.0;

    const snapRing =
      hasSnap && t >= 12.0
        ? 0.34 * Math.exp(-(t - 12.0) * 0.18) * Math.sin(2.0 * Math.PI * f1 * 2.2 * (t - 12.0))
        : 0.0;

    const deflT =
      active.maxVerticalDeflectionM * (0.62 + 0.24 * convoyInfluence) +
      0.14 * active.maxVerticalDeflectionM * Math.sin(2.0 * Math.PI * f1 * t) +
      Math.abs(seismicPulse) * 0.85 +
      snapRing;

    const cableMnT =
      basePeakCableMn * (1.0 + 0.06 * convoyInfluence + 0.08 * Math.abs(seismicPulse) + Math.abs(snapRing) * 0.25);

    if (Math.abs(deflT) > peakDefl) peakDefl = Math.abs(deflT);
    if (Math.abs(twistT) > peakTwist) peakTwist = Math.abs(twistT);

    samples.push({
      timeSec: round4(t),
      midspanDeflectionM: round4(deflT),
      torsionalTwistDeg: round4(twistT),
      peakCableTensionMn: round4(cableMnT),
      seismicGroundAccelG: round4(seismicPulse),
      convoyCentroidRatio: round4(convoyRatio),
    });
  }

  const spectrum: ModalSpectrumBin[] = [];
  const tmdScale = req.tmdEnabled ? 1.0 - computeTmdAttenuationFraction(req.tmdMassRatio) : 1.0;
  for (let b = 0; b < 32; b++) {
    const freq = 0.04 + b * 0.04;
    const p1 = 0.65 * Math.exp(-Math.pow((freq - f1) / 0.032, 2.0));
    const p2 = (0.45 + 0.55 * (unc.uncontrolledTwistDeg / 28.0)) * Math.exp(-Math.pow((freq - ft) / 0.036, 2.0));
    const p3 = 0.32 * Math.exp(-Math.pow((freq - f3) / 0.042, 2.0));
    const p4 = 0.26 * Math.exp(-Math.pow((freq - f4) / 0.045, 2.0));
    const pS = (req.windSpeedMs > 4.0 ? 0.38 : 0.05) * Math.exp(-Math.pow((freq - Math.min(1.24, fs)) / 0.048, 2.0));

    const uncPsd = p1 + p2 + p3 + p4 + pS;
    const actPsd =
      p1 * (req.cfrpRetrofit ? 0.85 : 1.0) +
      p2 * tmdScale * tmdScale +
      p3 * 0.88 +
      p4 * tmdScale +
      pS * (req.tmdEnabled ? 0.45 : 1.0);

    let modeLabel = '';
    if (Math.abs(freq - f1) < 0.025) modeLabel = 'f1';
    else if (Math.abs(freq - ft) < 0.025) modeLabel = 'f2(ft)';
    else if (Math.abs(freq - f3) < 0.025) modeLabel = 'f3';
    else if (Math.abs(freq - f4) < 0.025) modeLabel = 'f4';
    else if (fs <= 1.26 && Math.abs(freq - fs) < 0.025) modeLabel = 'fs';

    spectrum.push({
      frequencyHz: round4(freq),
      uncontrolledPsd: round4(uncPsd),
      activePsd: round4(actPsd),
      modeLabel,
    });
  }

  return {
    durationSec: round4(dur),
    modalFrequenciesHz: active.modalFrequenciesHz,
    peakTransientDeflectionM: round4(peakDefl),
    peakTransientTwistDeg: round4(peakTwist),
    samples,
    spectrum,
  };
}

export function optimizeCablePretension(
  bridge: Partial<BridgeAnalysisRequest> = {},
  targetMinFoS = 1.5,
): PretensionOptimizationResponse {
  const req: BridgeAnalysisRequest = { ...DEFAULT_BRIDGE_REQUEST, ...bridge };
  const errors = validateBridgeRequest(req);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const targetFoS = Math.min(2.5, Math.max(1.25, targetMinFoS));
  const baseline = analyzeBridgeInternal(req, false);

  const grid = [0.8, 0.88, 0.96, 1.0, 1.06, 1.1, 1.12, 1.16, 1.22, 1.28];
  const candidates: PretensionCandidate[] = [];

  const needTmd = baseline.activeTwistDeg > 3.5 || baseline.minFactorOfSafety < targetFoS;
  const recTmdMu = baseline.uncontrolledTwistDeg > 14.0 ? 0.035 : Math.max(0.025, req.tmdMassRatio);
  const needCfrp =
    req.cfrpRetrofit ||
    req.snappedCableIndices.length > 0 ||
    req.seismicPgaG >= 0.3 ||
    req.windSpeedMs >= 52.0;

  let best: PretensionCandidate | null = null;
  for (const p of grid) {
    const probe = analyzeBridgeInternal(
      {
        ...req,
        cablePretensionFactor: p,
        tmdEnabled: needTmd || req.tmdEnabled,
        tmdMassRatio: recTmdMu,
        cfrpRetrofit: needCfrp,
      },
      false,
    );

    const deckReserve = probe.minFactorOfSafety / targetFoS;
    const cableReserve = 45.0 / Math.max(1.0, probe.peakCableUtilizationPct);
    const score = Math.min(deckReserve, cableReserve) * 0.72 + deckReserve * 0.28;
    const compliant = probe.minFactorOfSafety >= targetFoS && probe.peakCableUtilizationPct <= 45.0;

    const cand: PretensionCandidate = {
      cablePretensionFactor: round4(p),
      minFactorOfSafety: probe.minFactorOfSafety,
      maxVonMisesMpa: probe.maxVonMisesMpa,
      peakCableUtilizationPct: probe.peakCableUtilizationPct,
      compositeReserveScore: round4(score),
      eurocodeCompliant: compliant,
    };
    candidates.push(cand);

    if (!best || cand.compositeReserveScore > best.compositeReserveScore) {
      best = cand;
    }
  }

  const winner = best!;
  return {
    recommendedPretensionFactor: winner.cablePretensionFactor,
    recommendedTmdEnabled: needTmd || req.tmdEnabled,
    recommendedTmdMassRatio: round4(recTmdMu),
    recommendedCfrpRetrofit: needCfrp,
    baselineMinFoS: baseline.minFactorOfSafety,
    optimizedMinFoS: winner.minFactorOfSafety,
    baselineMaxVonMisesMpa: baseline.maxVonMisesMpa,
    optimizedMaxVonMisesMpa: winner.maxVonMisesMpa,
    peakCableUtilizationPct: winner.peakCableUtilizationPct,
    candidates,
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
  const unc = analyzeBridgeInternal(baseReq, false);

  const specs = [
    { id: 'tmd-light-10', name: 'Serviceability Trim Pendulum (1.0% Mass Ratio)', mu: 0.01 },
    { id: 'tmd-nominal-25', name: 'Den Hartog Nominal Dual-Cell TMD (2.5% Mass Ratio)', mu: 0.025 },
    { id: 'tmd-typhoon-35', name: 'Typhoon Grade Twin-Box TMD (3.5% Mass Ratio)', mu: 0.035 },
    { id: 'tmd-extreme-50', name: 'Category-5 Active-Assisted TMD (5.0% Mass Ratio)', mu: 0.05 },
  ];

  const presets: DamperPreset[] = specs.map((spec) => {
    const res = analyzeBridgeInternal({ ...baseReq, tmdEnabled: true, tmdMassRatio: spec.mu }, false);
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
  const suite = 'EN 1993-2 / EN 1991-1-4 / EN 1998-1 / AASHTO LRFD';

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
        modalFrequenciesHz: analysis.modalFrequenciesHz,
        peakCableUtilizationPct: analysis.peakCableUtilizationPct,
        seismicBaseShearKn: analysis.seismicBaseShearKn,
        seismicBearingDemandMm: analysis.seismicBearingDemandMm,
        cfrpStressReductionPct: analysis.cfrpStressReductionPct,
      },
      retrofitComparison: analysis.retrofitComparison,
      complianceChecks: analysis.complianceChecks,
      stayCables: analysis.stayCables,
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
