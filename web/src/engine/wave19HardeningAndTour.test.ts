import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GUIDED_TOUR_STOPS,
  MAX_TOUR_DT_SEC,
  advanceGuidedTour,
  createInitialGuidedTourState,
  jumpToTourStop,
  sampleGuidedTourCamera,
  sampleGuidedTourCameraInto,
  smootherstep01,
  startGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
} from './bridgeGuidedTour';
import {
  BridgeAudioFoley,
  computeBridgeAcousticParams,
  type BridgeAudioTelemetry,
} from '../engines/bridgeAudioFoley';
import { detectRenderTier } from '../graphics/studioStageRuntime';
import { TRANSLATIONS } from '../i18n/translations';

const WEB_ROOT = path.resolve(__dirname, '../..');
const SRC_ROOT = path.resolve(__dirname, '..');

describe('Wave 19A Zero-Lag Hardening & Bundle/Preload Hygiene', () => {
  it('excludes ProjectDocsDrawer, workbench-deep, and postprocessing from modulePreload and chunks postfx separately', () => {
    const viteCfg = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    expect(viteCfg).toContain('docs-dossier');
    expect(viteCfg).toContain('ProjectDocsDrawer');
    expect(viteCfg).toContain('workbench-deep');
    expect(viteCfg).toContain('three-postfx');
    expect(viteCfg).toContain('postprocessing');
  });

  it('lazy-imports postprocessing, removes 2048 shadow maps, and enforces BasicShadowMap on SwiftShader', () => {
    const runtimeSrc = fs.readFileSync(path.join(SRC_ROOT, 'graphics/studioStageRuntime.ts'), 'utf8');
    expect(runtimeSrc).not.toMatch(/^import\s+.*EffectComposer/m);
    expect(runtimeSrc).not.toMatch(/^import\s+.*UnrealBloomPass/m);
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
    expect(runtimeSrc).toContain('THREE.BasicShadowMap');
    expect(runtimeSrc).not.toContain('shadowMapSize: 2048');

    const swProfile = detectRenderTier(null);
    expect(swProfile.tier).toBe('balanced-swiftshader');
    expect(swProfile.shadowMapSize).toBe(512);
    expect(swProfile.enableBloom).toBe(false);
  });

  it('breaks eager 3D engine import in App.tsx, uses React 19 transitions/deferred values, and keeps zero backdrop-filter', () => {
    const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.tsx'), 'utf8');
    expect(appSrc).not.toContain("from './engine/fjordBridge3dEngine'");
    expect(appSrc).toContain('startTransition');
    expect(appSrc).toContain('useDeferredValue');
    expect(appSrc).toContain('{docsOpen &&');

    const drawerSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/SolverDrawer.tsx'), 'utf8');
    expect(drawerSrc).toContain('useDeferredValue');

    const dockSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/TransientDock.tsx'), 'utf8');
    expect(dockSrc).toContain('useDeferredValue');

    const css = fs.readFileSync(path.join(SRC_ROOT, 'styles/blueprint.css'), 'utf8');
    expect(css).not.toMatch(/backdrop-filter\s*:/i);
  });
});

describe('Wave 19C 4-Stop Guided Cinematic Camera Tour Kinematics', () => {
  it('defines 4 distinct Nordic Fjord non-human robotics & span stops in deterministic order', () => {
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      'cable-crawler',
      'heavy-convoy',
      'ferry-drone',
      'fjord-panorama',
    ]);
    for (let i = 0; i < GUIDED_TOUR_STOPS.length; i++) {
      expect(GUIDED_TOUR_STOPS[i].index).toBe(i);
      expect(GUIDED_TOUR_STOPS[i].durationSec).toBeGreaterThan(GUIDED_TOUR_STOPS[i].transitionSec);
    }
  });

  it('evaluates C2-continuous smootherstep easing and clamps out-of-range inputs', () => {
    expect(smootherstep01(-0.4)).toBe(0);
    expect(smootherstep01(0)).toBe(0);
    expect(smootherstep01(0.5)).toBeCloseTo(0.5, 6);
    expect(smootherstep01(1)).toBe(1);
    expect(smootherstep01(2.5)).toBe(1);
    expect(smootherstep01(Number.NaN)).toBe(0);
  });

  it('glides smoothly through all 4 stops, clamps large dt to 0.05s, and wraps cleanly', () => {
    let state = createInitialGuidedTourState();
    expect(state.active).toBe(false);

    // Toggle ON starts at stop 0
    state = toggleGuidedTour(state);
    expect(state.active).toBe(true);
    expect(state.stopIndex).toBe(0);

    // Clamp huge tab-resume dt strictly to MAX_TOUR_DT_SEC (0.05s)
    const clamped = advanceGuidedTour(state, 4.0);
    expect(clamped.state.stopElapsedSec).toBeCloseTo(MAX_TOUR_DT_SEC, 6);
    expect(clamped.stopChanged).toBe(false);

    // Reject negative and non-finite dt
    expect(advanceGuidedTour(state, -0.5).state).toBe(state);
    expect(advanceGuidedTour(state, Number.NaN).state).toBe(state);

    // Step fine 0.05s ticks across all 4 stops and verify loop wrap
    const visited: number[] = [state.stopIndex];
    let transitions = 0;
    for (let step = 0; step < 500; step++) {
      const res = advanceGuidedTour(state, 0.05);
      state = res.state;
      if (res.stopChanged) {
        transitions += 1;
        visited.push(state.stopIndex);
      }
      if (state.completedLoops >= 1) break;
    }

    expect(visited).toEqual([0, 1, 2, 3, 0]);
    expect(transitions).toBe(4);
    expect(state.completedLoops).toBe(1);

    // Manual jump and stop work cleanly
    const jumped = jumpToTourStop(state, 2);
    expect(jumped.active).toBe(true);
    expect(jumped.stopIndex).toBe(2);
    expect(jumped.stopElapsedSec).toBe(0);

    const stopped = stopGuidedTour(jumped);
    expect(stopped.active).toBe(false);
    expect(advanceGuidedTour(stopped, 0.05).state).toBe(stopped);
  });

  it('matches zero-allocation sampleGuidedTourCameraInto with sampleGuidedTourCamera across transition and dwell', () => {
    const active = startGuidedTour(createInitialGuidedTourState(), 1);
    const midTransition = advanceGuidedTour(active, 0.9, 1.0).state;
    const midDwell = advanceGuidedTour(active, 3.2, 4.0).state;

    for (const s of [midTransition, midDwell]) {
      const sample = sampleGuidedTourCamera(s);
      const pos = { x: 0, y: 0, z: 0 };
      const target = { x: 0, y: 0, z: 0 };
      const meta = sampleGuidedTourCameraInto(s, pos, target);

      expect(meta.stopId).toBe(sample.stopId);
      expect(pos.x).toBeCloseTo(sample.pos[0], 6);
      expect(pos.y).toBeCloseTo(sample.pos[1], 6);
      expect(pos.z).toBeCloseTo(sample.pos[2], 6);
      expect(target.x).toBeCloseTo(sample.target[0], 6);
      expect(target.y).toBeCloseTo(sample.target[1], 6);
      expect(target.z).toBeCloseTo(sample.target[2], 6);
    }

    expect(sampleGuidedTourCamera(midTransition).transitionAlpha01).toBeGreaterThan(0);
    expect(sampleGuidedTourCamera(midTransition).transitionAlpha01).toBeLessThan(1);
    expect(sampleGuidedTourCamera(midDwell).transitionAlpha01).toBe(1);
    expect(sampleGuidedTourCamera(midDwell).dwellProgress01).toBeGreaterThan(0);
  });
});

describe('Wave 19C Procedural Web Audio Nordic Fjord Bridge Foley & Graceful Fallback', () => {
  const baseTelemetry: BridgeAudioTelemetry = {
    windSpeedMs: 14,
    activeTwistDeg: 0.4,
    maxVonMisesMpa: 120,
    steelYieldMpa: 355,
    cablePretensionFactor: 1.0,
    snappedCableCount: 0,
    pointLoadMassTons: 0,
    phase: 'ambient',
  };

  it('is muted by default and degrades gracefully without throwing when Web Audio API is unavailable', () => {
    const foley = new BridgeAudioFoley();
    expect(foley.isEnabled()).toBe(false);
    expect(foley.isSupported()).toBe(false);
    expect(foley.getStatus()).toEqual({
      enabled: false,
      supported: false,
      silenced: false,
      active: false,
    });

    // Attempting to enable in headless Node (no AudioContext) never throws and stays safely disabled
    expect(foley.setEnabled(true)).toBe(false);
    expect(foley.toggle()).toBe(false);
    expect(() => foley.updateTelemetry(baseTelemetry)).not.toThrow();
    expect(() => foley.playTelemetryChime('phase')).not.toThrow();
    expect(() => foley.playTelemetryChime('tour')).not.toThrow();
    expect(() => foley.playTelemetryChime('alert')).not.toThrow();
    expect(() => foley.setExternalSilence(true)).not.toThrow();
    expect(foley.isSilenced()).toBe(true);
    expect(() => foley.setExternalSilence(false)).not.toThrow();
    expect(foley.isSilenced()).toBe(false);
    expect(() => foley.dispose()).not.toThrow();
  });

  it('scales fjord wind resonance and stay-cable harmonic hum monotonically with wind speed and phase', () => {
    const calm = computeBridgeAcousticParams({ ...baseTelemetry, windSpeedMs: 10 });
    const breeze = computeBridgeAcousticParams({ ...baseTelemetry, windSpeedMs: 32 });
    const storm = computeBridgeAcousticParams({
      ...baseTelemetry,
      windSpeedMs: 60,
      activeTwistDeg: 4.5,
      phase: 'storm-gust',
    });
    const convoy = computeBridgeAcousticParams({
      ...baseTelemetry,
      pointLoadMassTons: 120,
      phase: 'heavy-convoy',
    });
    const snapped = computeBridgeAcousticParams({
      ...baseTelemetry,
      snappedCableCount: 2,
    });

    expect(breeze.windFilterHz).toBeGreaterThan(calm.windFilterHz);
    expect(storm.windFilterHz).toBeGreaterThan(breeze.windFilterHz);
    expect(storm.windGain).toBeGreaterThan(calm.windGain);

    expect(breeze.cableFundamentalHz).toBeGreaterThan(calm.cableFundamentalHz);
    expect(storm.cableFundamentalHz).toBeGreaterThan(breeze.cableFundamentalHz);
    expect(storm.cableHarmonicHz).toBeGreaterThan(storm.cableFundamentalHz);
    expect(snapped.cableFundamentalHz).toBeGreaterThan(calm.cableFundamentalHz);

    expect(convoy.rumbleGain).toBeGreaterThan(calm.rumbleGain);
  });

  it('auto-silences on tvt:pause-bg-webgl and visibilitychange, and provides EN/VI sound & tour labels', () => {
    const foleySrc = fs.readFileSync(path.join(SRC_ROOT, 'engines/bridgeAudioFoley.ts'), 'utf8');
    expect(foleySrc).toContain('tvt:pause-bg-webgl');
    expect(foleySrc).toContain('visibilitychange');
    expect(foleySrc).toContain('document.hidden');
    expect(foleySrc).not.toMatch(/https?:\/\//);

    expect(TRANSLATIONS.en.viewport.soundOff).toBe('Sound: OFF');
    expect(TRANSLATIONS.en.viewport.soundOn).toBe('Sound: ON');
    expect(TRANSLATIONS.vi.viewport.soundOff).toContain('TẮT');
    expect(TRANSLATIONS.vi.viewport.soundOn).toContain('BẬT');
    expect(TRANSLATIONS.en.viewport.tourStopTower).not.toBe(TRANSLATIONS.vi.viewport.tourStopTower);
    expect(TRANSLATIONS.en.viewport.tourStopConvoy).not.toBe(TRANSLATIONS.vi.viewport.tourStopConvoy);
    expect(TRANSLATIONS.en.viewport.tourStopFlutter).not.toBe(TRANSLATIONS.vi.viewport.tourStopFlutter);
    expect(TRANSLATIONS.en.viewport.tourStopPanorama).not.toBe(TRANSLATIONS.vi.viewport.tourStopPanorama);
    expect(TRANSLATIONS.en.viewport.tourStopConvoy.toLowerCase()).not.toContain('engineer');
    expect(TRANSLATIONS.vi.viewport.tourStopConvoy.toLowerCase()).not.toContain('kỹ sư');
  });
});
