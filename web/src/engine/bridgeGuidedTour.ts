export type GuidedTourStopId =
  | 'cable-crawler'
  | 'heavy-convoy'
  | 'ferry-drone'
  | 'fjord-panorama';

export interface GuidedTourStopSpec {
  readonly id: GuidedTourStopId;
  readonly index: number;
  readonly durationSec: number;
  readonly transitionSec: number;
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly driftPos: readonly [number, number, number];
  readonly driftTarget: readonly [number, number, number];
}

export interface GuidedTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly prevStopIndex: number;
  readonly stopElapsedSec: number;
  readonly totalElapsedSec: number;
  readonly completedLoops: number;
}

export interface GuidedTourCameraSample {
  readonly stopId: GuidedTourStopId;
  readonly stopIndex: number;
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly transitionAlpha01: number;
  readonly dwellProgress01: number;
}

export interface GuidedTourAdvanceResult {
  readonly state: GuidedTourState;
  readonly stopChanged: boolean;
}

export const GUIDED_TOUR_STOPS: readonly GuidedTourStopSpec[] = [
  {
    // Stop 1: Hero 3/4 closeup of Articulated Main-Cable Climbing Inspection Robot + North Pylon + Hovering LiDAR Drone
    id: 'cable-crawler',
    index: 0,
    durationSec: 5.6,
    transitionSec: 1.25,
    pos: [-13.5, 32.8, 28.5],
    target: [-25.5, 28.2, 2.2],
    driftPos: [-17.5, 34.4, 25.8],
    driftTarget: [-28.8, 30.2, 2.0],
  },
  {
    // Stop 2: Heavy Freight Convoy flexing the main deck + Under-Deck Maintenance Gantry scanning soffit deflection
    id: 'heavy-convoy',
    index: 1,
    durationSec: 5.6,
    transitionSec: 1.75,
    pos: [14.5, 20.5, 25.5],
    target: [-2.5, 14.4, 0.5],
    driftPos: [8.5, 21.8, 27.5],
    driftTarget: [-6.0, 14.0, 0.5],
  },
  {
    // Stop 3: Nordic Fjord Electric Ferry gliding under the main span + Autonomous Wind/LiDAR Drone beside pylon
    id: 'ferry-drone',
    index: 2,
    durationSec: 5.6,
    transitionSec: 1.75,
    pos: [-18.0, 14.0, 48.0],
    target: [4.0, 11.5, 8.0],
    driftPos: [-12.0, 16.5, 45.0],
    driftTarget: [6.0, 13.5, 6.0],
  },
  {
    // Stop 4: Majestic Full Nordic Fjord Suspension Span Panorama
    id: 'fjord-panorama',
    index: 3,
    durationSec: 5.6,
    transitionSec: 1.8,
    pos: [-64.0, 29.0, 112.0],
    target: [-2.0, 23.0, -2.0],
    driftPos: [-60.0, 30.2, 110.0],
    driftTarget: [1.0, 22.6, -2.0],
  },
];

export const MAX_TOUR_DT_SEC = 0.05;

/** Quintic C2-continuous smootherstep for zero-jerk cinematic camera easing. */
export function smootherstep01(rawT: number): number {
  const t = Math.max(0, Math.min(1, Number.isFinite(rawT) ? rawT : 0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function createInitialGuidedTourState(): GuidedTourState {
  return {
    active: false,
    stopIndex: 0,
    prevStopIndex: GUIDED_TOUR_STOPS.length - 1,
    stopElapsedSec: 0,
    totalElapsedSec: 0,
    completedLoops: 0,
  };
}

export function startGuidedTour(state: GuidedTourState, startIndex = 0): GuidedTourState {
  const count = GUIDED_TOUR_STOPS.length;
  const clamped = ((Math.floor(startIndex) % count) + count) % count;
  const prevIdx = state.active ? state.stopIndex : count - 1;
  return {
    active: true,
    stopIndex: clamped,
    prevStopIndex: prevIdx,
    stopElapsedSec: 0,
    totalElapsedSec: 0,
    completedLoops: state.completedLoops,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  return state.active ? stopGuidedTour(state) : startGuidedTour(state, 0);
}

export function jumpToTourStop(state: GuidedTourState, nextIndex: number): GuidedTourState {
  const count = GUIDED_TOUR_STOPS.length;
  const clamped = ((Math.floor(nextIndex) % count) + count) % count;
  return {
    active: true,
    stopIndex: clamped,
    prevStopIndex: state.stopIndex,
    stopElapsedSec: 0,
    totalElapsedSec: state.totalElapsedSec,
    completedLoops: state.completedLoops,
  };
}

export function advanceGuidedTour(
  state: GuidedTourState,
  rawDtSec: number,
  maxDtSec = MAX_TOUR_DT_SEC,
): GuidedTourAdvanceResult {
  if (!state.active || !Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return { state, stopChanged: false };
  }

  const dt = Math.min(maxDtSec, rawDtSec);
  const spec = GUIDED_TOUR_STOPS[state.stopIndex] ?? GUIDED_TOUR_STOPS[0];
  const nextStopElapsed = state.stopElapsedSec + dt;
  const nextTotal = state.totalElapsedSec + dt;

  if (nextStopElapsed >= spec.durationSec) {
    const nextIdx = (state.stopIndex + 1) % GUIDED_TOUR_STOPS.length;
    const wrapped = nextIdx === 0;
    return {
      stopChanged: true,
      state: {
        active: true,
        stopIndex: nextIdx,
        prevStopIndex: state.stopIndex,
        stopElapsedSec: nextStopElapsed - spec.durationSec,
        totalElapsedSec: nextTotal,
        completedLoops: state.completedLoops + (wrapped ? 1 : 0),
      },
    };
  }

  return {
    stopChanged: false,
    state: {
      ...state,
      stopElapsedSec: nextStopElapsed,
      totalElapsedSec: nextTotal,
    },
  };
}

function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Zero-allocation camera sampler for 60/120Hz Three.js rAF loops.
 * Writes interpolated position and look target directly into pre-allocated mutable tuples/objects.
 */
export function sampleGuidedTourCameraInto(
  state: GuidedTourState,
  outPos: { x: number; y: number; z: number },
  outTarget: { x: number; y: number; z: number },
): { readonly stopId: GuidedTourStopId; readonly stopIndex: number; readonly transitionAlpha01: number; readonly dwellProgress01: number } {
  const cur = GUIDED_TOUR_STOPS[state.stopIndex] ?? GUIDED_TOUR_STOPS[0];
  const prev = GUIDED_TOUR_STOPS[state.prevStopIndex] ?? GUIDED_TOUR_STOPS[GUIDED_TOUR_STOPS.length - 1];
  const elapsed = Math.max(0, state.stopElapsedSec);

  if (elapsed < cur.transitionSec) {
    const alpha = smootherstep01(elapsed / Math.max(0.001, cur.transitionSec));
    // Smooth glide from previous stop's drift end into current stop's hero entry
    outPos.x = lerpScalar(prev.driftPos[0], cur.pos[0], alpha);
    outPos.y = lerpScalar(prev.driftPos[1], cur.pos[1], alpha);
    outPos.z = lerpScalar(prev.driftPos[2], cur.pos[2], alpha);

    outTarget.x = lerpScalar(prev.driftTarget[0], cur.target[0], alpha);
    outTarget.y = lerpScalar(prev.driftTarget[1], cur.target[1], alpha);
    outTarget.z = lerpScalar(prev.driftTarget[2], cur.target[2], alpha);

    return {
      stopId: cur.id,
      stopIndex: cur.index,
      transitionAlpha01: alpha,
      dwellProgress01: 0,
    };
  }

  const dwellSpan = Math.max(0.001, cur.durationSec - cur.transitionSec);
  const dwellAlpha = smootherstep01((elapsed - cur.transitionSec) / dwellSpan);
  outPos.x = lerpScalar(cur.pos[0], cur.driftPos[0], dwellAlpha);
  outPos.y = lerpScalar(cur.pos[1], cur.driftPos[1], dwellAlpha);
  outPos.z = lerpScalar(cur.pos[2], cur.driftPos[2], dwellAlpha);

  outTarget.x = lerpScalar(cur.target[0], cur.driftTarget[0], dwellAlpha);
  outTarget.y = lerpScalar(cur.target[1], cur.driftTarget[1], dwellAlpha);
  outTarget.z = lerpScalar(cur.target[2], cur.driftTarget[2], dwellAlpha);

  return {
    stopId: cur.id,
    stopIndex: cur.index,
    transitionAlpha01: 1,
    dwellProgress01: dwellAlpha,
  };
}

export function sampleGuidedTourCamera(state: GuidedTourState): GuidedTourCameraSample {
  const pos = { x: 0, y: 0, z: 0 };
  const target = { x: 0, y: 0, z: 0 };
  const meta = sampleGuidedTourCameraInto(state, pos, target);
  return {
    stopId: meta.stopId,
    stopIndex: meta.stopIndex,
    pos: [pos.x, pos.y, pos.z],
    target: [target.x, target.y, target.z],
    transitionAlpha01: meta.transitionAlpha01,
    dwellProgress01: meta.dwellProgress01,
  };
}
