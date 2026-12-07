import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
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
import {
  evalMainParabolicCablePoint,
  evalMainParabolicCableTangent,
} from '../graphics/livingBridgeActors';
import { DEFAULT_BRIDGE_REQUEST, analyzeBridge } from './structuralFea';
import { TRANSLATIONS } from '../i18n/translations';

const SRC_ROOT = path.resolve(__dirname, '..');

describe('Wave 21B Living World Non-Human Bridge Robotics Activity Director', () => {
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

  it('evaluates distinct non-human robotic choreography cues across all 4 living world phases', () => {
    const ambient = evaluateBridgeChoreography('ambient', 2.0, 1.0);
    const convoy = evaluateBridgeChoreography('heavy-convoy', 2.0, 1.0);
    const storm = evaluateBridgeChoreography('storm-gust', 2.0, 1.0);
    const drone = evaluateBridgeChoreography('drone-scan', 2.0, 1.0);

    expect(ambient.cableBotMode).toBe('cable-climb-ndt');
    expect(ambient.gantryMode).toBe('span-patrol');
    expect(ambient.ultrasonicPulseOpacity).toBeGreaterThan(0.5);

    expect(convoy.loadWaveIntensity).toBeGreaterThan(ambient.loadWaveIntensity);
    expect(convoy.trainSpeed).toBeGreaterThan(ambient.trainSpeed);
    expect(convoy.cableBotMode).toBe('midspan-load-track');
    expect(convoy.gantryMode).toBe('convoy-deflection-lock');
    expect(convoy.gantryScanOpacity).toBeGreaterThan(ambient.gantryScanOpacity);
    expect(convoy.droneMode).toBe('convoy-escort');

    expect(storm.windGustIntensity).toBe(1.0);
    expect(storm.phaseSpec.showWindRibbons).toBe(true);
    expect(storm.trainSpeed).toBeLessThan(ambient.trainSpeed);
    expect(storm.cableBotMode).toBe('storm-clamp-monitor');
    expect(storm.gantryMode).toBe('tmd-damp-scan');

    expect(drone.lidarFanOpacity).toBeGreaterThan(ambient.lidarFanOpacity);
    expect(drone.droneMode).toBe('pylon-lidar-scan');
    expect(drone.cableBotMode).toBe('pylon-crown-sync');
    expect(drone.gantryMode).toBe('pier-clearance-audit');
  });

  it('computes exact symmetric parabolic main-cable geometry and unit tangents for the cable-climbing robot', () => {
    const pNorth = evalMainParabolicCablePoint(0, 1, 46, 57.1, 18.8, 1.24, 2.85, new THREE.Vector3());
    const pMid = evalMainParabolicCablePoint(0.5, 1, 46, 57.1, 18.8, 1.24, 2.85, new THREE.Vector3());
    const pSouth = evalMainParabolicCablePoint(1, 1, 46, 57.1, 18.8, 1.24, 2.85, new THREE.Vector3());

    expect(pNorth.x).toBeCloseTo(-46, 6);
    expect(pNorth.y).toBeCloseTo(57.1, 6);
    expect(pMid.x).toBeCloseTo(0, 6);
    expect(pMid.y).toBeCloseTo(18.8, 6);
    expect(pSouth.x).toBeCloseTo(46, 6);
    expect(pSouth.y).toBeCloseTo(57.1, 6);

    const tMid = evalMainParabolicCableTangent(0.5, 1, 46, 57.1, 18.8, 1.24, 2.85, new THREE.Vector3());
    expect(tMid.length()).toBeCloseTo(1, 6);
    expect(tMid.x).toBeCloseTo(1, 6);
    expect(tMid.y).toBeCloseTo(0, 6);

    const tQuarter = evalMainParabolicCableTangent(0.25, 1, 46, 57.1, 18.8, 1.24, 2.85, new THREE.Vector3());
    expect(tQuarter.length()).toBeCloseTo(1, 6);
    expect(tQuarter.x).toBeGreaterThan(0);
    expect(tQuarter.y).toBeLessThan(0);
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

  it('enforces EN/VI translation parity, zero cartoon humans, zero PointLights, and clamped-dt robotics craft', () => {
    expect(TRANSLATIONS.en.livingWorld.phaseAmbient).toBe('Cable Bot Patrol');
    expect(TRANSLATIONS.vi.livingWorld.phaseAmbient).toBe('Robot Leo Cáp');
    expect(TRANSLATIONS.en.livingWorld.phaseHeavyConvoy).toBe('Heavy Convoy');
    expect(TRANSLATIONS.vi.livingWorld.phaseHeavyConvoy).toBe('Đoàn Tải Nặng');
    expect(TRANSLATIONS.en.livingWorld.phaseStormGust).toBe('Storm Gust');
    expect(TRANSLATIONS.vi.livingWorld.phaseStormGust).toBe('Gió Bão Cấp 12');
    expect(TRANSLATIONS.en.livingWorld.phaseDroneScan).toBe('Drone LiDAR Scan');
    expect(TRANSLATIONS.vi.livingWorld.phaseDroneScan).toBe('Drone Quét LiDAR');

    // Verify ZERO references to any human engineer in live scenario & tour copy
    const enLiving = Object.values(TRANSLATIONS.en.livingWorld).join(' ').toLowerCase();
    const viLiving = Object.values(TRANSLATIONS.vi.livingWorld).join(' ').toLowerCase();
    expect(enLiving).not.toContain('engineer');
    expect(enLiving).not.toContain('theodolite');
    expect(viLiving).not.toContain('kỹ sư');
    expect(viLiving).not.toContain('kinh vĩ');

    const actorsSrc = fs.readFileSync(path.join(SRC_ROOT, 'graphics/livingBridgeActors.ts'), 'utf8');
    expect(actorsSrc).not.toMatch(/new\s+(?:THREE\.)?PointLight\b/);
    expect(actorsSrc).not.toContain('PointLight');
    expect(actorsSrc).toContain('Math.min(0.05');
    expect(actorsSrc).toContain('reg.track(');
    // Wave 21B: Zero cartoon human figure builders; authentic non-human bridge robotics present
    expect(actorsSrc).not.toContain('buildSculptedStructuralEngineer');
    expect(actorsSrc).not.toContain('hairDome');
    expect(actorsSrc).not.toContain('theodolite');
    expect(actorsSrc).toContain('buildMainParabolicSuspensionCables');
    expect(actorsSrc).toContain('buildCableClimbingRobot');
    expect(actorsSrc).toContain('buildUnderDeckMaintenanceGantry');
    expect(actorsSrc).toContain('buildNordicElectricFerry');
  });
});
