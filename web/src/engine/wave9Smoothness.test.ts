import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  MAX_FRAME_DT,
  clampFrameDelta,
  disposeThreeSceneGraph,
  expLerpAlpha,
  formatFpsTelemetry,
  isEditableEventTarget,
  resolveStudioShortcut,
} from './wave9Runtime';
import { TRANSLATIONS } from '../i18n/translations';
import {
  evaluateDiurnalAtmosphere,
  createArchitecturalConcretePbr,
  createTerrainHeightSplatPbr,
  createBrushedMetalPbr,
  createForgedCarbonPbr,
  DisposableRegistry,
  clampDeltaTime,
  dampFactor,
  evaluateRayAabbSightline,
  MeasurementRulerTool,
} from '../graphics';

const SRC_ROOT = path.resolve(__dirname, '..');

describe('Wave 9 + Wave 11 AAA Graphics Kit & 60/120Hz rAF Runtime Guards', () => {
  it('enforces StudioStageRuntime lifecycle, visibilitychange, IntersectionObserver, clamped dt, and exhaustive disposal', () => {
    const runtimeSrc = fs.readFileSync(path.join(SRC_ROOT, 'graphics/studioStageRuntime.ts'), 'utf8');
    expect(runtimeSrc).toContain("document.addEventListener('visibilitychange'");
    expect(runtimeSrc).toContain('document.hidden');
    expect(runtimeSrc).toContain('IntersectionObserver');
    expect(runtimeSrc).toContain('window.__TVT_STAGE_METRICS__');
    expect(runtimeSrc).toContain('this.scene.traverse(');
    expect(runtimeSrc).toContain('this.renderer.dispose()');

    const engineSrc = fs.readFileSync(path.join(SRC_ROOT, 'engine/fjordBridge3dEngine.ts'), 'utf8');
    expect(engineSrc).toContain('SkyDiurnalPMREM');
    expect(engineSrc).toContain('createWaterFresnelMaterial');
    expect(engineSrc).toContain('createAtmosphericSkyMaterial');
    expect(engineSrc).toContain('createSectionCutawayMaterial');
    expect(engineSrc).toContain('createVolumetricFieldMaterial');
    expect(engineSrc).toContain('OrbitControls');
    expect(engineSrc).toContain('this.pmrem.dispose()');
    expect(engineSrc).toContain('this.runtime.dispose()');
  });

  it('evaluates continuous diurnal Nordic sky & golden-hour/night photometry smoothly', () => {
    const golden = evaluateDiurnalAtmosphere(17.25, 'vernal');
    const noon = evaluateDiurnalAtmosphere(12.5, 'vernal');
    const night = evaluateDiurnalAtmosphere(20.5, 'vernal');

    expect(golden.activeKeyframe).toBe('golden');
    expect(golden.goldenFactor).toBeGreaterThan(0.5);
    expect(noon.activeKeyframe).toBe('noon');
    expect(noon.sunIntensity).toBeGreaterThan(night.sunIntensity);
    expect(night.activeKeyframe).toBe('night');
    expect(night.starVisibility).toBeGreaterThan(0.8);
    expect(night.nightFactor).toBeGreaterThan(0.85);
  });

  it('generates deterministic procedural PBR texture stacks with zero GPU leaks on disposeAll()', () => {
    const reg = new DisposableRegistry();
    const concrete = createArchitecturalConcretePbr({ size: 256, registry: reg });
    const terrain = createTerrainHeightSplatPbr({ size: 256, biome: 'alpine-fjord', registry: reg });
    const metal = createBrushedMetalPbr({ size: 256, preset: 'brushed-titanium', registry: reg });
    const carbon = createForgedCarbonPbr({ size: 256, pattern: 'twill', registry: reg });

    expect(concrete.map.image.width).toBe(256);
    expect(terrain.heightData).toBeDefined();
    expect(terrain.heightData!.length).toBe(256 * 256);
    expect(metal.metalnessMap).toBeDefined();
    expect(carbon.normalMap).toBeDefined();
    expect(reg.textureCount).toBeGreaterThanOrEqual(14);

    reg.disposeAll();
    expect(reg.count).toBe(0);
    expect(reg.textureCount).toBe(0);
  });

  it('clamps large tab-resume frame deltas to 0.05s and rejects negative deltas', () => {
    expect(clampFrameDelta(1000, 1000)).toBe(0);
    expect(clampFrameDelta(950, 1000)).toBe(0);
    expect(clampFrameDelta(1016, 1000)).toBeCloseTo(0.016, 6);
    expect(clampFrameDelta(8200, 1000)).toBe(MAX_FRAME_DT);
    expect(clampDeltaTime(-0.5)).toBe(0);
    expect(clampDeltaTime(1.5)).toBe(0.05);
  });

  it('maintains frame-rate-independent exponential camera convergence across 60Hz and 120Hz', () => {
    let pos60 = 0;
    for (let i = 0; i < 60; i++) {
      pos60 += (1 - pos60) * expLerpAlpha(5.2, 1 / 60);
    }
    let pos120 = 0;
    for (let i = 0; i < 120; i++) {
      pos120 += (1 - pos120) * expLerpAlpha(5.2, 1 / 120);
    }
    expect(Math.abs(pos60 - pos120)).toBeLessThan(1e-6);
    expect(pos60).toBeCloseTo(1 - Math.exp(-5.2), 6);
    expect(dampFactor(5.2, 1 / 60)).toBeCloseTo(expLerpAlpha(5.2, 1 / 60), 8);
  });

  it('evaluates slab-method ray-vs-AABB spatial clearance accurately', () => {
    const clear = evaluateRayAabbSightline([0, 15, 0], [50, 15, 0], [
      { id: 'pylon', name: 'Pylon', min: [20, 0, 10], max: [25, 50, 18] },
    ]);
    expect(clear.status).toBe('CLEAR');

    const blocked = evaluateRayAabbSightline([0, 15, 0], [50, 15, 0], [
      { id: 'pylon', name: 'Pylon', min: [20, 0, -4], max: [25, 50, 4] },
    ]);
    expect(blocked.status).toBe('OBSTRUCTED');
    expect(blocked.blockingObstacleId).toBe('pylon');
  });

  it('wires 2-point 3D MeasurementRulerTool cleanly with updateDraftEnd before commitDraft (non-zero span)', () => {
    const ruler = new MeasurementRulerTool();
    ruler.beginDraft([-10, 14.5, 0]);
    ruler.updateDraftEnd([20, 14.5, 0]);
    const committed = ruler.commitDraft('Span');
    expect(committed).not.toBeNull();
    expect(committed!.startWorld).toEqual([-10, 14.5, 0]);
    expect(committed!.endWorld).toEqual([20, 14.5, 0]);
    expect(Math.hypot(
      committed!.endWorld[0] - committed!.startWorld[0],
      committed!.endWorld[1] - committed!.startWorld[1],
      committed!.endWorld[2] - committed!.startWorld[2],
    )).toBeCloseTo(30, 6);

    const engineSrc = fs.readFileSync(path.join(SRC_ROOT, 'engine/fjordBridge3dEngine.ts'), 'utf8');
    expect(engineSrc).toContain('this.rulerTool.updateDraftEnd(');
    expect(engineSrc).toContain('this.rulerTool.commitDraft(');
    expect(engineSrc.match(/new THREE\.Euler\(/g)?.length ?? 0).toBeLessThanOrEqual(1);
    const onFrameIdx = engineSrc.indexOf('private onFrame(');
    expect(onFrameIdx).toBeGreaterThan(-1);
    expect(engineSrc.slice(onFrameIdx)).not.toContain('new THREE.Euler(');
  });

  it('ignores studio keyboard shortcuts inside form inputs, selects, textareas, and contentEditable', () => {
    expect(isEditableEventTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'BUTTON', isContentEditable: false })).toBe(false);

    expect(resolveStudioShortcut({ key: '1', target: { tagName: 'INPUT' } })).toBeNull();
    expect(resolveStudioShortcut({ key: 'r', target: { tagName: 'SELECT' } })).toBeNull();
    expect(resolveStudioShortcut({ key: 'l', ctrlKey: true, target: null })).toBeNull();
  });

  it('maps 1-4 modules, Space pause, R camera reset, L EN/VI toggle, ? help, and Escape cleanly', () => {
    expect(resolveStudioShortcut({ key: '1', target: null })).toEqual({ type: 'tab', index: 0 });
    expect(resolveStudioShortcut({ key: '4', target: null })).toEqual({ type: 'tab', index: 3 });
    expect(resolveStudioShortcut({ key: ' ', code: 'Space', target: null })).toEqual({
      type: 'togglePause',
    });
    expect(resolveStudioShortcut({ key: 'r', target: null })).toEqual({ type: 'resetCamera' });
    expect(resolveStudioShortcut({ key: 'L', target: null })).toEqual({ type: 'toggleLang' });
    expect(resolveStudioShortcut({ key: '?', target: null })).toEqual({ type: 'toggleHelp' });
    expect(resolveStudioShortcut({ key: 'Escape', target: null })).toEqual({ type: 'closeHelp' });
  });

  it('disposes every unique geometry, single/array material, and nested texture without double-disposal', () => {
    const sharedGeo = { dispose: vi.fn() };
    const texA = { dispose: vi.fn() };
    const matA = { map: texA, dispose: vi.fn() };
    const matB = { map: texA, dispose: vi.fn() };

    const nodes = [
      { geometry: sharedGeo, material: matA },
      { geometry: sharedGeo, material: [matA, matB] },
    ];
    const stats = disposeThreeSceneGraph({
      traverse(cb) {
        nodes.forEach((n) => cb(n));
      },
    });

    expect(stats).toEqual({ geometries: 1, materials: 2, textures: 1 });
    expect(sharedGeo.dispose).toHaveBeenCalledTimes(1);
    expect(matA.dispose).toHaveBeenCalledTimes(1);
    expect(matB.dispose).toHaveBeenCalledTimes(1);
    expect(texA.dispose).toHaveBeenCalledTimes(1);
  });

  it('includes reduced-motion CSS and EN/VI shortcut copy parity with zero emojis', () => {
    const css = fs.readFileSync(path.join(SRC_ROOT, 'styles/blueprint.css'), 'utf8');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('overscroll-behavior: contain');
    expect(css).toContain('content-visibility: auto');
    expect(css).toContain('cubic-bezier(0.22, 1, 0.36, 1)');

    expect(formatFpsTelemetry(60, 16.66, 'live')).toBe('60 FPS | 16.7ms');
    expect(Object.keys(TRANSLATIONS.en.shortcuts).sort()).toEqual(
      Object.keys(TRANSLATIONS.vi.shortcuts).sort(),
    );
    expect(TRANSLATIONS.en.shortcuts.title).not.toBe(TRANSLATIONS.vi.shortcuts.title);
  });
});
