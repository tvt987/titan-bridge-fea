import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BRIDGE_PHASE_ORDER,
  BRIDGE_SCENARIO_PHASES,
  advanceBridgeDirector,
  applyPhaseToBridgeRequest,
  createInitialBridgeDirectorState,
  evaluateBridgeChoreography,
  getBridgeScenarioSpec,
  getNextBridgePhase,
  selectBridgePhase,
  toggleBridgeAutoCycle,
} from './bridgeActivityDirector';
import { DEFAULT_BRIDGE_REQUEST, analyzeBridge } from './structuralFea';
import { TRANSLATIONS } from '../i18n/translations';

const SRC_ROOT = path.resolve(__dirname, '..');

describe('Wave 18 Living World Bridge Activity Director', () => {
  it('defines 4 distinct choreography phases in deterministic cyclic order', () => {
    expect(BRIDGE_PHASE_ORDER).toEqual(['ambient', 'heavy-convoy', 'storm-gust', 'drone-scan']);
    expect(getNextBridgePhase('ambient')).toBe('heavy-convoy');
    expect(getNextBridgePhase('heavy-convoy')).toBe('storm-gust');
    expect(getNextBridgePhase('storm-gust')).toBe('drone-scan');
    expect(getNextBridgePhase('drone-scan')).toBe('ambient');

    for (let i = 0; i < BRIDGE_PHASE_ORDER.length; i++) {
      const id = BRIDGE_PHASE_ORDER[i];
      const spec = getBridgeScenarioSpec(id);
      expect(spec.index).toBe(i);
      expect(spec.durationSec).toBeGreaterThan(0);
    }
  });

  it('transitions cleanly on manual selection and resets elapsed clock', () => {
    const s0 = createInitialBridgeDirectorState('ambient', false);
    const s1 = advanceBridgeDirector(s0, 0.04);
    expect(s1.phaseElapsedSec).toBeCloseTo(0.04, 6);

    const s2 = selectBridgePhase(s1, 'heavy-convoy');
    expect(s2.activePhase).toBe('heavy-convoy');
    expect(s2.phaseElapsedSec).toBe(0);
    expect(s2.transitionCount).toBe(1);

    // Selecting the already active phase resets elapsed timer without double-counting transitions
    const s3 = selectBridgePhase(advanceBridgeDirector(s2, 0.03), 'heavy-convoy');
    expect(s3.phaseElapsedSec).toBe(0);
    expect(s3.transitionCount).toBe(1);
  });

  it('cycles deterministically through all 4 phases when Auto-Cycle is enabled and clamps large dt', () => {
    let state = toggleBridgeAutoCycle(createInitialBridgeDirectorState('ambient', false), true);
    expect(state.autoCycle).toBe(true);

    // Verify default 0.05s dt clamp protects against background-tab jumps
    const clamped = advanceBridgeDirector(state, 5.0);
    expect(clamped.phaseElapsedSec).toBeCloseTo(0.05, 6);
    expect(clamped.activePhase).toBe('ambient');

    // Reject negative and non-finite dt values
    expect(advanceBridgeDirector(state, -1.0)).toBe(state);
    expect(advanceBridgeDirector(state, Number.NaN)).toBe(state);

    // Step coarse 1s UI ticks through all 4 phases back to ambient
    const visited = [state.activePhase];
    for (let sec = 0; sec < 40; sec++) {
      state = advanceBridgeDirector(state, 1.0, 1.0);
      if (visited[visited.length - 1] !== state.activePhase) {
        visited.push(state.activePhase);
      }
    }
    expect(visited).toEqual(['ambient', 'heavy-convoy', 'storm-gust', 'drone-scan', 'ambient']);
    expect(state.transitionCount).toBe(4);
  });

  it('evaluates distinct actor choreography cues across all 4 living world phases', () => {
    const ambient = evaluateBridgeChoreography('ambient', 2.0, 1.0);
    const convoy = evaluateBridgeChoreography('heavy-convoy', 2.0, 1.0);
    const storm = evaluateBridgeChoreography('storm-gust', 2.0, 1.0);
    const drone = evaluateBridgeChoreography('drone-scan', 2.0, 1.0);

    expect(convoy.loadWaveIntensity).toBeGreaterThan(ambient.loadWaveIntensity);
    expect(convoy.trainSpeed).toBeGreaterThan(ambient.trainSpeed);
    expect(convoy.laserTarget).toBe('midspan-deck');
    expect(convoy.droneMode).toBe('convoy-escort');

    expect(storm.windGustIntensity).toBe(1.0);
    expect(storm.phaseSpec.showWindRibbons).toBe(true);
    expect(storm.trainSpeed).toBeLessThan(ambient.trainSpeed);
    expect(storm.engineerMode).toBe('wind-bracing');

    expect(drone.lidarFanOpacity).toBeGreaterThan(ambient.lidarFanOpacity);
    expect(drone.droneMode).toBe('pylon-lidar-scan');
    expect(drone.laserTarget).toBe('north-pylon-crown');
    expect(drone.engineerMode).toBe('logging-lidar');
  });

  it('applies scenario FEA request patches immutably and produces valid structural solver output', () => {
    const originalSnap = [...DEFAULT_BRIDGE_REQUEST.snappedCableIndices];
    const convoyReq = applyPhaseToBridgeRequest(DEFAULT_BRIDGE_REQUEST, 'heavy-convoy');
    const stormReq = applyPhaseToBridgeRequest(DEFAULT_BRIDGE_REQUEST, 'storm-gust');

    expect(DEFAULT_BRIDGE_REQUEST.snappedCableIndices).toEqual(originalSnap);
    expect(convoyReq.pointLoadMassTons).toBe(120);
    expect(convoyReq.truckConvoyCount).toBeGreaterThan(DEFAULT_BRIDGE_REQUEST.truckConvoyCount);
    expect(stormReq.windSpeedMs).toBeGreaterThanOrEqual(55);
    expect(stormReq.tmdEnabled).toBe(true);

    const convoyFea = analyzeBridge(convoyReq);
    const stormFea = analyzeBridge(stormReq);
    expect(convoyFea.maxVonMisesMpa).toBeGreaterThan(0);
    expect(stormFea.tmdAttenuationPct).toBeGreaterThan(30);
    expect(BRIDGE_SCENARIO_PHASES['drone-scan'].requestPatch.cfrpRetrofit).toBe(true);
  });

  it('enforces EN/VI translation parity and zero-PointLight, clamped-dt 3D actor craft invariants', () => {
    expect(TRANSLATIONS.en.livingWorld.phaseAmbient).toBe('Ambient Flow');
    expect(TRANSLATIONS.vi.livingWorld.phaseAmbient).toBe('Giao Thông Thường');
    expect(TRANSLATIONS.en.livingWorld.phaseHeavyConvoy).toBe('Heavy Convoy');
    expect(TRANSLATIONS.vi.livingWorld.phaseHeavyConvoy).toBe('Đoàn Tàu Tải Nặng');
    expect(TRANSLATIONS.en.livingWorld.phaseStormGust).toBe('Storm Gust');
    expect(TRANSLATIONS.vi.livingWorld.phaseStormGust).toBe('Thử Gió Bão Cấp 12');
    expect(TRANSLATIONS.en.livingWorld.phaseDroneScan).toBe('Drone Scan');
    expect(TRANSLATIONS.vi.livingWorld.phaseDroneScan).toBe('Drone Quét Trụ Cầu');

    const actorsSrc = fs.readFileSync(path.join(SRC_ROOT, 'graphics/livingBridgeActors.ts'), 'utf8');
    expect(actorsSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight\b/);
    expect(actorsSrc).not.toContain('PointLight');
    expect(actorsSrc).toContain('Math.min(0.05');
    expect(actorsSrc).toContain('reg.track(');
    // Verify hair dome tilts strictly backward so the 3D engineer face stays 100% open
    expect(actorsSrc).toContain('hairDome.rotation.x = -0.62');
  });
});
