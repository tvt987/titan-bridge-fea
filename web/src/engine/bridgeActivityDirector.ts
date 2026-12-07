import type { BridgeAnalysisRequest } from './structuralFea';

export type LightingPreset = 'golden' | 'storm' | 'daylight' | 'night';

export const LIGHTING_PRESET_HOURS: Readonly<Record<LightingPreset, number>> = {
  daylight: 10.5,
  golden: 17.25,
  storm: 14.4,
  night: 20.5,
};

export type BridgeScenarioPhaseId = 'ambient' | 'heavy-convoy' | 'storm-gust' | 'drone-scan';

export type CableBotMissionMode =
  | 'cable-climb-ndt'
  | 'midspan-load-track'
  | 'storm-clamp-monitor'
  | 'pylon-crown-sync';

export type GantryScanMode =
  | 'span-patrol'
  | 'convoy-deflection-lock'
  | 'tmd-damp-scan'
  | 'pier-clearance-audit';

export type DroneMissionMode =
  | 'perimeter-patrol'
  | 'convoy-escort'
  | 'wind-hold'
  | 'pylon-lidar-scan';

export interface BridgeScenarioPhaseSpec {
  readonly id: BridgeScenarioPhaseId;
  readonly index: number;
  readonly accentHex: string;
  readonly durationSec: number;
  readonly trainSpeedScale: number;
  readonly truckSpeedScale: number;
  readonly boatSpeedScale: number;
  readonly cableBotSpeedScale: number;
  readonly loadWaveIntensity: number;
  readonly windGustIntensity: number;
  readonly tmdGlowIntensity: number;
  readonly lidarIntensity: number;
  readonly ultrasonicPulseIntensity: number;
  readonly gantryScanIntensity: number;
  readonly cableBotMode: CableBotMissionMode;
  readonly gantryMode: GantryScanMode;
  readonly droneMode: DroneMissionMode;
  readonly showWindRibbons: boolean;
  readonly requestPatch: Partial<BridgeAnalysisRequest>;
}

export interface BridgeDirectorState {
  readonly activePhase: BridgeScenarioPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly transitionCount: number;
}

export interface BridgeChoreographyFrame {
  readonly phase: BridgeScenarioPhaseId;
  readonly phaseSpec: BridgeScenarioPhaseSpec;
  readonly phaseProgress01: number;
  readonly trainSpeed: number;
  readonly truckSpeedScale: number;
  readonly boatSpeedScale: number;
  readonly cableBotSpeedScale: number;
  readonly loadWaveIntensity: number;
  readonly windGustIntensity: number;
  readonly tmdPulseStrength: number;
  readonly lidarFanOpacity: number;
  readonly lidarScanSweep01: number;
  readonly ultrasonicPulseOpacity: number;
  readonly gantryScanOpacity: number;
  readonly cableBotMode: CableBotMissionMode;
  readonly gantryMode: GantryScanMode;
  readonly droneMode: DroneMissionMode;
}

export const BRIDGE_PHASE_ORDER: readonly BridgeScenarioPhaseId[] = [
  'ambient',
  'heavy-convoy',
  'storm-gust',
  'drone-scan',
];

export const BRIDGE_SCENARIO_PHASES: Readonly<Record<BridgeScenarioPhaseId, BridgeScenarioPhaseSpec>> = {
  ambient: {
    id: 'ambient',
    index: 0,
    accentHex: '#38bdf8',
    durationSec: 10.0,
    trainSpeedScale: 0.9,
    truckSpeedScale: 1.0,
    boatSpeedScale: 1.0,
    cableBotSpeedScale: 1.0,
    loadWaveIntensity: 0.3,
    windGustIntensity: 0.12,
    tmdGlowIntensity: 0.35,
    lidarIntensity: 0.24,
    ultrasonicPulseIntensity: 0.88,
    gantryScanIntensity: 0.65,
    cableBotMode: 'cable-climb-ndt',
    gantryMode: 'span-patrol',
    droneMode: 'perimeter-patrol',
    showWindRibbons: false,
    requestPatch: {
      windSpeedMs: 14.0,
      truckConvoyCount: 14,
      truckMassTons: 40.0,
      pointLoadMassTons: 0.0,
      pointLoadPositionRatio: 0.5,
      tmdEnabled: true,
      cfrpRetrofit: false,
      snappedCableIndices: [],
      seismicPgaG: 0.0,
    },
  },
  'heavy-convoy': {
    id: 'heavy-convoy',
    index: 1,
    accentHex: '#f59e0b',
    durationSec: 10.0,
    trainSpeedScale: 1.55,
    truckSpeedScale: 1.4,
    boatSpeedScale: 1.15,
    cableBotSpeedScale: 0.72,
    loadWaveIntensity: 1.0,
    windGustIntensity: 0.22,
    tmdGlowIntensity: 0.72,
    lidarIntensity: 0.4,
    ultrasonicPulseIntensity: 0.96,
    gantryScanIntensity: 1.0,
    cableBotMode: 'midspan-load-track',
    gantryMode: 'convoy-deflection-lock',
    droneMode: 'convoy-escort',
    showWindRibbons: false,
    requestPatch: {
      windSpeedMs: 22.0,
      truckConvoyCount: 32,
      truckMassTons: 62.0,
      pointLoadMassTons: 120.0,
      pointLoadPositionRatio: 0.5,
      tmdEnabled: true,
      cfrpRetrofit: false,
      snappedCableIndices: [],
      seismicPgaG: 0.0,
    },
  },
  'storm-gust': {
    id: 'storm-gust',
    index: 2,
    accentHex: '#22d3ee',
    durationSec: 10.0,
    trainSpeedScale: 0.52,
    truckSpeedScale: 0.58,
    boatSpeedScale: 0.72,
    cableBotSpeedScale: 0.35,
    loadWaveIntensity: 0.45,
    windGustIntensity: 1.0,
    tmdGlowIntensity: 1.0,
    lidarIntensity: 0.28,
    ultrasonicPulseIntensity: 0.92,
    gantryScanIntensity: 0.85,
    cableBotMode: 'storm-clamp-monitor',
    gantryMode: 'tmd-damp-scan',
    droneMode: 'wind-hold',
    showWindRibbons: true,
    requestPatch: {
      windSpeedMs: 58.0,
      truckConvoyCount: 10,
      truckMassTons: 42.0,
      pointLoadMassTons: 0.0,
      pointLoadPositionRatio: 0.5,
      tmdEnabled: true,
      cfrpRetrofit: true,
      snappedCableIndices: [],
      seismicPgaG: 0.0,
    },
  },
  'drone-scan': {
    id: 'drone-scan',
    index: 3,
    accentHex: '#10b981',
    durationSec: 10.0,
    trainSpeedScale: 0.78,
    truckSpeedScale: 0.85,
    boatSpeedScale: 0.95,
    cableBotSpeedScale: 1.25,
    loadWaveIntensity: 0.32,
    windGustIntensity: 0.16,
    tmdGlowIntensity: 0.52,
    lidarIntensity: 1.0,
    ultrasonicPulseIntensity: 1.0,
    gantryScanIntensity: 0.78,
    cableBotMode: 'pylon-crown-sync',
    gantryMode: 'pier-clearance-audit',
    droneMode: 'pylon-lidar-scan',
    showWindRibbons: false,
    requestPatch: {
      windSpeedMs: 16.0,
      truckConvoyCount: 14,
      truckMassTons: 40.0,
      pointLoadMassTons: 0.0,
      pointLoadPositionRatio: 0.5,
      tmdEnabled: true,
      cfrpRetrofit: true,
      snappedCableIndices: [],
      seismicPgaG: 0.0,
    },
  },
};

export function createInitialBridgeDirectorState(
  initialPhase: BridgeScenarioPhaseId = 'ambient',
  autoCycle = false,
): BridgeDirectorState {
  return {
    activePhase: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    transitionCount: 0,
  };
}

export function getBridgeScenarioSpec(phase: BridgeScenarioPhaseId): BridgeScenarioPhaseSpec {
  return BRIDGE_SCENARIO_PHASES[phase];
}

export function getNextBridgePhase(phase: BridgeScenarioPhaseId): BridgeScenarioPhaseId {
  const idx = BRIDGE_PHASE_ORDER.indexOf(phase);
  return BRIDGE_PHASE_ORDER[(idx + 1) % BRIDGE_PHASE_ORDER.length];
}

export function selectBridgePhase(
  state: BridgeDirectorState,
  nextPhase: BridgeScenarioPhaseId,
): BridgeDirectorState {
  if (state.activePhase === nextPhase) {
    return {
      ...state,
      phaseElapsedSec: 0,
    };
  }
  return {
    ...state,
    activePhase: nextPhase,
    phaseElapsedSec: 0,
    transitionCount: state.transitionCount + 1,
  };
}

export function toggleBridgeAutoCycle(
  state: BridgeDirectorState,
  forced?: boolean,
): BridgeDirectorState {
  const nextAuto = forced !== undefined ? forced : !state.autoCycle;
  return {
    ...state,
    autoCycle: nextAuto,
    phaseElapsedSec: nextAuto ? 0 : state.phaseElapsedSec,
  };
}

/**
 * Pure deterministic clock advance for the Living World Activity Director.
 * Clamps dt to [0, 0.05] per tick (or uses caller-supplied coarse interval when stepped from UI timer).
 */
export function advanceBridgeDirector(
  state: BridgeDirectorState,
  rawDtSec: number,
  maxStepSec = 0.05,
): BridgeDirectorState {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return state;
  }
  const dt = Math.min(maxStepSec, rawDtSec);
  const spec = BRIDGE_SCENARIO_PHASES[state.activePhase];
  const nextElapsed = state.phaseElapsedSec + dt;

  if (state.autoCycle && nextElapsed >= spec.durationSec) {
    const nextPhase = getNextBridgePhase(state.activePhase);
    return {
      activePhase: nextPhase,
      autoCycle: true,
      phaseElapsedSec: nextElapsed - spec.durationSec,
      transitionCount: state.transitionCount + 1,
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextElapsed,
  };
}

/**
 * Evaluates instantaneous Living World robotic & dynamic-load choreography signals.
 * Pure & allocation-light; suitable for deterministic unit tests and 60/120Hz animation frames.
 */
export function evaluateBridgeChoreography(
  phase: BridgeScenarioPhaseId,
  animSec: number,
  phaseElapsedSec = 0,
): BridgeChoreographyFrame {
  const spec = BRIDGE_SCENARIO_PHASES[phase];
  const safeAnim = Number.isFinite(animSec) ? animSec : 0;
  const safeElapsed = Number.isFinite(phaseElapsedSec) ? Math.max(0, phaseElapsedSec) : 0;
  const phaseProgress01 = Math.min(1, safeElapsed / Math.max(0.1, spec.durationSec));

  const lidarPulse = 0.5 + 0.5 * Math.sin(safeAnim * 3.4);
  const lidarScanSweep01 = 0.5 + 0.5 * Math.sin(safeAnim * 1.35);
  const ultrasonicWave = 0.72 + 0.28 * Math.sin(safeAnim * 7.2);
  const gantryPulse = 0.78 + 0.22 * Math.sin(safeAnim * 5.0);
  const tmdWave = 0.55 + 0.45 * Math.sin(safeAnim * 4.2);

  return {
    phase,
    phaseSpec: spec,
    phaseProgress01,
    trainSpeed: 7.4 * spec.trainSpeedScale,
    truckSpeedScale: spec.truckSpeedScale,
    boatSpeedScale: spec.boatSpeedScale,
    cableBotSpeedScale: spec.cableBotSpeedScale,
    loadWaveIntensity: spec.loadWaveIntensity,
    windGustIntensity: spec.windGustIntensity,
    tmdPulseStrength: spec.tmdGlowIntensity * tmdWave,
    lidarFanOpacity: spec.lidarIntensity * (0.34 + 0.46 * lidarPulse),
    lidarScanSweep01,
    ultrasonicPulseOpacity: spec.ultrasonicPulseIntensity * ultrasonicWave,
    gantryScanOpacity: spec.gantryScanIntensity * gantryPulse,
    cableBotMode: spec.cableBotMode,
    gantryMode: spec.gantryMode,
    droneMode: spec.droneMode,
  };
}

export function applyPhaseToBridgeRequest(
  base: BridgeAnalysisRequest,
  phase: BridgeScenarioPhaseId,
): BridgeAnalysisRequest {
  const patch = BRIDGE_SCENARIO_PHASES[phase].requestPatch;
  return {
    ...base,
    ...patch,
    snappedCableIndices: patch.snappedCableIndices
      ? [...patch.snappedCableIndices]
      : [...base.snappedCableIndices],
  };
}
