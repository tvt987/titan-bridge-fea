import { describe, expect, it } from 'vitest';
import {
  analyzeBridge,
  computeTmdAttenuationFraction,
  DEFAULT_BRIDGE_REQUEST,
  exportEurocodeReport,
  getDamperCatalog,
  PHYSICS_CONSTANTS,
  runFlutterSweep,
  SCENARIO_PRESETS,
  sha256Hex,
  validateBridgeRequest,
} from './structuralFea';

describe('Titan Bridge FEA — Parabolic Cable & Modal Mechanics', () => {
  it('computes exact parabolic horizontal cable tension H = w*L^2 / (8*f)', () => {
    const res = analyzeBridge({ mainSpanM: 1400, cableSagM: 140, deadLoadKnPerM: 210, truckConvoyCount: 0 });
    const expectedH = (210 * 1400 * 1400) / (8 * 140);
    expect(Math.abs(res.horizontalCableTensionKn - expectedH)).toBeLessThan(0.01);
  });

  it('adds live truck convoy weight accurately to cable tension', () => {
    const empty = analyzeBridge({ truckConvoyCount: 0 });
    const loaded = analyzeBridge({ truckConvoyCount: 24, truckMassTons: 50 });
    const addedW = (24 * 50 * PHYSICS_CONSTANTS.gravityMs2) / 1400;
    const expectedDeltaH = (addedW * 1400 * 1400) / (8 * 140);
    expect(Math.abs(loaded.horizontalCableTensionKn - empty.horizontalCableTensionKn - expectedDeltaH)).toBeLessThan(0.05);
  });

  it.each([
    [800, 80],
    [1200, 120],
    [1400, 140],
    [1800, 180],
    [2000, 200],
  ])('maintains constant 21.80 deg saddle slope at 10% sag-to-span ratio (%i m / %i m)', (span, sag) => {
    const res = analyzeBridge({ mainSpanM: span, cableSagM: sag });
    const expectedDeg = (Math.atan(0.4) * 180) / Math.PI;
    expect(Math.abs(res.saddleSlopeDeg - expectedDeg)).toBeLessThan(0.01);
  });

  it('doubles horizontal cable tension when sag is halved', () => {
    const deep = analyzeBridge({ cableSagM: 180 });
    const shallow = analyzeBridge({ cableSagM: 90 });
    expect(Math.abs(shallow.horizontalCableTensionKn / deep.horizontalCableTensionKn - 2.0)).toBeLessThan(0.001);
  });

  it('computes max cable tension per cable as (H/2)/cos(theta)', () => {
    const res = analyzeBridge();
    const thetaRad = (res.saddleSlopeDeg * Math.PI) / 180;
    const expected = (res.horizontalCableTensionKn * 0.5) / Math.cos(thetaRad);
    expect(Math.abs(res.maxCableTensionPerCableKn - expected)).toBeLessThan(0.5);
  });

  it('conserves exact total vertical weight across all suspender hangers', () => {
    const req = { ...DEFAULT_BRIDGE_REQUEST, deadLoadKnPerM: 225, truckConvoyCount: 20, truckMassTons: 45, segmentCount: 32 };
    const res = analyzeBridge(req);
    const expectedTotal = req.deadLoadKnPerM * req.mainSpanM + req.truckConvoyCount * req.truckMassTons * 9.81;
    expect(Math.abs(res.totalHangerLoadKn - expectedTotal)).toBeLessThan(0.5);
  });

  it('produces symmetric parabolic hanger lengths with minimum clearance at mid-span', () => {
    const res = analyzeBridge({ segmentCount: 28 });
    expect(res.segments).toHaveLength(28);
    for (let i = 0; i < 14; i++) {
      expect(Math.abs(res.segments[i].hangerLengthM - res.segments[27 - i].hangerLengthM)).toBeLessThan(0.001);
    }
    expect(res.segments[0].hangerLengthM).toBeGreaterThan(res.segments[13].hangerLengthM);
    expect(res.segments[13].hangerLengthM).toBeGreaterThanOrEqual(PHYSICS_CONSTANTS.saddleClearanceM);
  });

  it('computes tower axial compression equal to total span weight', () => {
    const res = analyzeBridge({ mainSpanM: 1400, deadLoadKnPerM: 210, truckConvoyCount: 16, truckMassTons: 44 });
    const expected = 210 * 1400 + 16 * 44 * 9.81;
    expect(Math.abs(res.towerAxialCompressionKn - expected)).toBeLessThan(0.5);
  });

  it('concentrates live truck convoy hanger load near mid-span', () => {
    const res = analyzeBridge({ truckConvoyCount: 40, truckMassTons: 60, segmentCount: 28 });
    expect(res.segments[14].hangerPairLoadKn).toBeGreaterThan(res.segments[0].hangerPairLoadKn);
  });

  it('increases windward single hanger tension under lateral hurricane drag', () => {
    const calm = analyzeBridge({ windSpeedMs: 0 });
    const storm = analyzeBridge({ windSpeedMs: 50 });
    expect(Math.abs(calm.segments[14].singleHangerTensionKn - 0.5 * calm.segments[14].hangerPairLoadKn)).toBeLessThan(0.01);
    expect(storm.segments[14].singleHangerTensionKn).toBeGreaterThan(0.5 * storm.segments[14].hangerPairLoadKn);
  });

  it('places vertical f1 and torsional ft in realistic long-span suspension range', () => {
    const res = analyzeBridge();
    expect(res.verticalBendingFreqHz).toBeGreaterThan(0.08);
    expect(res.verticalBendingFreqHz).toBeLessThan(0.16);
    expect(res.torsionalFlutterFreqHz).toBeGreaterThan(0.18);
    expect(res.torsionalFlutterFreqHz).toBeLessThan(0.36);
    expect(res.torsionalFlutterFreqHz).toBeGreaterThan(res.verticalBendingFreqHz * 1.8);
  });

  it('lowers natural frequencies for longer main spans and raises ft for deeper decks', () => {
    const shortSpan = analyzeBridge({ mainSpanM: 900, cableSagM: 90 });
    const longSpan = analyzeBridge({ mainSpanM: 2000, cableSagM: 200 });
    expect(longSpan.verticalBendingFreqHz).toBeLessThan(shortSpan.verticalBendingFreqHz);
    expect(longSpan.torsionalFlutterFreqHz).toBeLessThan(shortSpan.torsionalFlutterFreqHz);

    const shallowDeck = analyzeBridge({ deckDepthM: 2.0 });
    const deepDeck = analyzeBridge({ deckDepthM: 5.0 });
    expect(deepDeck.torsionalFlutterFreqHz).toBeGreaterThan(shallowDeck.torsionalFlutterFreqHz);
  });

  it.each([
    [10, 3.2],
    [25, 3.2],
    [44, 3.2],
    [60, 4.0],
  ])('computes Strouhal vortex shedding fs = St * U / D (%i m/s, D=%f m)', (wind, depth) => {
    const res = analyzeBridge({ windSpeedMs: wind, deckDepthM: depth });
    const expected = (PHYSICS_CONSTANTS.strouhalNumber * wind) / depth;
    expect(Math.abs(res.strouhalVortexFreqHz - expected)).toBeLessThan(0.0005);
  });

  it('computes vortex lock-in velocity matching ft * D / St', () => {
    const res = analyzeBridge({ deckDepthM: 3.2 });
    const expected = (res.torsionalFlutterFreqHz * 3.2) / PHYSICS_CONSTANTS.strouhalNumber;
    expect(Math.abs(res.vortexLockInVelocityMs - expected)).toBeLessThan(0.05);
  });
});

describe('Titan Bridge FEA — Flutter Resonance, TMD Attenuation & Eurocode Export', () => {
  it('attenuates peak torsional deflection by exactly -68.0% at nominal 2.5% TMD mass ratio', () => {
    const unc = analyzeBridge({ windSpeedMs: 44, tmdEnabled: false, tmdMassRatio: 0.025 });
    const tmd = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true, tmdMassRatio: 0.025 });
    expect(unc.tmdAttenuationPct).toBe(0);
    expect(tmd.tmdAttenuationPct).toBe(68);
    expect(Math.abs(tmd.activeTwistDeg / unc.uncontrolledTwistDeg - 0.32)).toBeLessThan(0.001);
  });

  it('rescues the bridge from CRITICAL to SAFE under 44 m/s hurricane when TMD is engaged', () => {
    const unc = analyzeBridge({ windSpeedMs: 44, tmdEnabled: false });
    const tmd = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true });
    expect(unc.status).toBe('CRITICAL');
    expect(tmd.status).toBe('SAFE');
    expect(tmd.minFactorOfSafety).toBeGreaterThan(1.75);
    expect(tmd.maxVonMisesMpa).toBeLessThan(unc.maxVonMisesMpa * 0.72);
  });

  it('computes Den Hartog optimal TMD frequency and damping ratio accurately', () => {
    const mu = 0.025;
    const res = analyzeBridge({ tmdEnabled: true, tmdMassRatio: mu });
    const expectedFreq = res.torsionalFlutterFreqHz / (1 + mu);
    const expectedDamp = Math.sqrt((3 * mu) / (8 * Math.pow(1 + mu, 3)));
    expect(Math.abs(res.tmdTunedFreqHz - expectedFreq)).toBeLessThan(0.0005);
    expect(Math.abs(res.tmdOptimalDampingRatio - expectedDamp)).toBeLessThan(0.0005);
    expect(res.tmdActiveMassTons).toBeGreaterThan(500);
  });

  it('elevates effective critical flutter velocity by +24% at nominal TMD mass ratio', () => {
    const unc = analyzeBridge({ tmdEnabled: false, tmdMassRatio: 0.025 });
    const tmd = analyzeBridge({ tmdEnabled: true, tmdMassRatio: 0.025 });
    expect(unc.effectiveFlutterVelocityMs).toBe(unc.criticalFlutterVelocityMs);
    expect(Math.abs(tmd.effectiveFlutterVelocityMs / unc.criticalFlutterVelocityMs - 1.24)).toBeLessThan(0.002);
  });

  it('caps TMD attenuation fraction monotonically at 82%', () => {
    expect(computeTmdAttenuationFraction(0.025)).toBeCloseTo(0.68, 6);
    expect(computeTmdAttenuationFraction(0.05)).toBeLessThanOrEqual(0.82);
    expect(computeTmdAttenuationFraction(0.035)).toBeGreaterThan(computeTmdAttenuationFraction(0.025));
  });

  it('verifies continuum Von Mises stress and Factor of Safety on every segment', () => {
    const res = analyzeBridge({ steelYieldMpa: 355, windSpeedMs: 36 });
    for (const seg of res.segments) {
      const expectedVm = Math.sqrt(seg.axialStressMpa ** 2 + 3 * seg.shearStressMpa ** 2);
      expect(Math.abs(seg.vonMisesMpa - expectedVm)).toBeLessThan(0.05);
      const expectedFos = 355 / Math.max(1, seg.vonMisesMpa);
      expect(Math.abs(seg.factorOfSafety - expectedFos)).toBeLessThan(0.01);
    }
  });

  it('scales min Factor of Safety proportionally with steel yield grade', () => {
    const s275 = analyzeBridge({ steelYieldMpa: 275, windSpeedMs: 30 });
    const s460 = analyzeBridge({ steelYieldMpa: 460, windSpeedMs: 30 });
    expect(Math.abs(s460.minFactorOfSafety / s275.minFactorOfSafety - 460 / 275)).toBeLessThan(0.01);
  });

  it('passes all 6 Eurocode/AASHTO compliance checks under calm service conditions', () => {
    const res = analyzeBridge({ windSpeedMs: 12, truckConvoyCount: 12, tmdEnabled: false });
    expect(res.status).toBe('SAFE');
    expect(res.complianceChecks).toHaveLength(6);
    for (const chk of res.complianceChecks) {
      expect(chk.status).toBe('PASS');
    }
  });

  it('saturates uncontrolled flutter at 28 deg fracture regime under 55 m/s typhoon', () => {
    const res = analyzeBridge({ windSpeedMs: 55, tmdEnabled: false });
    expect(res.status).toBe('CRITICAL');
    expect(res.uncontrolledTwistDeg).toBe(28);
    expect(res.minFactorOfSafety).toBeLessThan(1.0);
  });

  it('runs wind flutter sweep with strict TMD dominance and vortex lock-in detection', () => {
    const sweep = runFlutterSweep(DEFAULT_BRIDGE_REQUEST, 68, 2);
    expect(sweep.points).toHaveLength(35);
    expect(sweep.nominalAttenuationPct).toBe(68);
    expect(sweep.tmdCriticalFlutterVelocityMs).toBeGreaterThan(sweep.criticalFlutterVelocityMs);
    for (const pt of sweep.points.filter((p) => p.windSpeedMs > 0)) {
      expect(pt.tmdTwistDeg).toBeLessThan(pt.uncontrolledTwistDeg);
      expect(pt.tmdVonMisesMpa).toBeLessThanOrEqual(pt.uncontrolledVonMisesMpa);
    }
    const fineSweep = runFlutterSweep(DEFAULT_BRIDGE_REQUEST, 40, 1);
    expect(fineSweep.points.some((p) => p.vortexLockIn)).toBe(true);
  });

  it('returns four monotonically stronger Den Hartog damper presets', () => {
    const catalog = getDamperCatalog(1400, 44);
    expect(catalog.presets).toHaveLength(4);
    expect(catalog.presets[1].id).toBe('tmd-nominal-25');
    expect(catalog.presets[1].attenuationPct).toBe(68);
    for (let i = 1; i < catalog.presets.length; i++) {
      expect(catalog.presets[i].attenuationPct).toBeGreaterThan(catalog.presets[i - 1].attenuationPct);
      expect(catalog.presets[i].resultingTwistDeg).toBeLessThan(catalog.presets[i - 1].resultingTwistDeg);
    }
  });

  it('exports valid Eurocode JSON and CSV reports matching deterministic digest', () => {
    const analysis = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true });
    const jsonExp = exportEurocodeReport({ windSpeedMs: 44, tmdEnabled: true }, 'json');
    expect(jsonExp.deterministicDigest).toBe(analysis.deterministicDigest);
    expect(jsonExp.contentType).toBe('application/json');
    const parsed = JSON.parse(jsonExp.payload) as { schema: string; segments: unknown[] };
    expect(parsed.schema).toBe('titan-bridge-fea/eurocode-report/v3.0');
    expect(parsed.segments).toHaveLength(28);

    const csvExp = exportEurocodeReport({ segmentCount: 20 }, 'csv');
    expect(csvExp.contentType).toBe('text/csv');
    const lines = csvExp.payload.trim().split('\n');
    expect(lines).toHaveLength(21);
    expect(lines[0]).toContain('segment_index,position_m');
  });

  it('validates all built-in scenario presets cleanly', () => {
    for (const preset of Object.values(SCENARIO_PRESETS)) {
      const req = { ...DEFAULT_BRIDGE_REQUEST, ...preset };
      expect(validateBridgeRequest(req)).toEqual([]);
      const res = analyzeBridge(req);
      expect(res.segments).toHaveLength(28);
    }
  });

  it.each([
    { mainSpanM: 500 },
    { cableSagM: 40 },
    { windSpeedMs: 95 },
    { segmentCount: 10 },
    { tmdMassRatio: 0.09 },
  ])('rejects out-of-bounds bridge parameter %o', (badPatch) => {
    expect(() => analyzeBridge(badPatch)).toThrow();
  });

  it('computes NIST FIPS 180-4 SHA-256 test vectors accurately', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('matches .NET 10 backend bit-for-bit SHA-256 digest for uncontrolled 44 m/s hurricane', () => {
    const res = analyzeBridge({ windSpeedMs: 44, tmdEnabled: false });
    expect(res.deterministicDigest).toBe('5688a7f5f2e8500f7ffbe5d5e6cff7fa28f05cb9d3fae86c7faef8fea4c50c29');
    expect(res.horizontalCableTensionKn).toBe(376132.8);
    expect(res.activeTwistDeg).toBe(8.8688);
    expect(res.maxVonMisesMpa).toBe(281.4363);
    expect(res.minFactorOfSafety).toBe(1.2614);
  });

  it('matches .NET 10 backend bit-for-bit SHA-256 digest for TMD-stabilized 44 m/s hurricane', () => {
    const res = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true });
    expect(res.deterministicDigest).toBe('2e9f8c34ada203b95079f08388d3d120beb7c02609e83360f3cbb2ee03959455');
    expect(res.activeTwistDeg).toBe(2.838);
    expect(res.maxVonMisesMpa).toBe(199.5932);
    expect(res.minFactorOfSafety).toBe(1.7786);
  });
});
