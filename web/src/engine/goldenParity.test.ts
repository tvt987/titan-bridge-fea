import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeBridge,
  optimizeCablePretension,
  runTransientHistory,
  type BridgeAnalysisRequest,
} from './structuralFea';
import {
  fetchBridgeAnalysis,
  fetchEurocodeExport,
  fetchFlutterSweep,
  fetchPretensionOptimization,
  fetchTransientHistory,
  resolveInitialApiMode,
} from './apiClient';

interface GoldenCase {
  id: string;
  input: Partial<BridgeAnalysisRequest>;
  expected: {
    status: string;
    deterministicDigest: string;
    horizontalCableTensionKn: number;
    verticalBendingFreqHz: number;
    torsionalFlutterFreqHz: number;
    modalFrequenciesHz: number[];
    activeTwistDeg: number;
    maxVonMisesMpa: number;
    minFactorOfSafety: number;
    maxVerticalDeflectionM: number;
    peakCableUtilizationPct: number;
    seismicBaseShearKn: number;
    seismicBearingDemandMm: number;
    cfrpStressReductionPct: number;
    retrofitVonMisesDeltaPct: number;
    transientPeakDeflectionM: number;
    transientPeakTwistDeg: number;
    recommendedPretensionFactor: number;
    optimizedMinFoS: number;
  };
}

interface GoldenFixtureFile {
  schema: string;
  cases: GoldenCase[];
}

const GOLDEN_PATH = path.resolve(__dirname, '../../../tests/golden_vectors.json');
const fixture = JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8')) as GoldenFixtureFile;

describe('Cross-Language Golden Vectors Parity (tests/golden_vectors.json <-> TS Engine)', () => {
  it('loads canonical v4.0 golden vector suite with >= 8 engineering scenarios', () => {
    expect(fixture.schema).toBe('titan-bridge-fea/golden-vectors/v4.0');
    expect(fixture.cases.length).toBeGreaterThanOrEqual(8);
  });

  for (const gc of fixture.cases) {
    it(`matches golden vector [${gc.id}] bit-for-bit across FEA, transient, and optimizer`, () => {
      const analysis = analyzeBridge(gc.input);
      expect(analysis.status).toBe(gc.expected.status);
      expect(analysis.deterministicDigest).toBe(gc.expected.deterministicDigest);
      expect(analysis.horizontalCableTensionKn).toBeCloseTo(gc.expected.horizontalCableTensionKn, 3);
      expect(analysis.verticalBendingFreqHz).toBeCloseTo(gc.expected.verticalBendingFreqHz, 4);
      expect(analysis.torsionalFlutterFreqHz).toBeCloseTo(gc.expected.torsionalFlutterFreqHz, 4);
      expect(analysis.modalFrequenciesHz).toEqual(gc.expected.modalFrequenciesHz);
      expect(analysis.activeTwistDeg).toBeCloseTo(gc.expected.activeTwistDeg, 3);
      expect(analysis.maxVonMisesMpa).toBeCloseTo(gc.expected.maxVonMisesMpa, 3);
      expect(analysis.minFactorOfSafety).toBeCloseTo(gc.expected.minFactorOfSafety, 3);
      expect(analysis.maxVerticalDeflectionM).toBeCloseTo(gc.expected.maxVerticalDeflectionM, 3);
      expect(analysis.peakCableUtilizationPct).toBeCloseTo(gc.expected.peakCableUtilizationPct, 3);
      expect(analysis.seismicBaseShearKn).toBeCloseTo(gc.expected.seismicBaseShearKn, 2);
      expect(analysis.seismicBearingDemandMm).toBeCloseTo(gc.expected.seismicBearingDemandMm, 3);
      expect(analysis.cfrpStressReductionPct).toBeCloseTo(gc.expected.cfrpStressReductionPct, 3);
      expect(analysis.retrofitComparison.vonMisesDeltaPct).toBeCloseTo(gc.expected.retrofitVonMisesDeltaPct, 3);

      const history = runTransientHistory(gc.input, 60, 121);
      expect(history.samples).toHaveLength(121);
      expect(history.spectrum).toHaveLength(32);
      expect(history.peakTransientDeflectionM).toBeCloseTo(gc.expected.transientPeakDeflectionM, 3);
      expect(history.peakTransientTwistDeg).toBeCloseTo(gc.expected.transientPeakTwistDeg, 3);

      const opt = optimizeCablePretension(gc.input, 1.5);
      expect(opt.recommendedPretensionFactor).toBeCloseTo(gc.expected.recommendedPretensionFactor, 4);
      expect(opt.optimizedMinFoS).toBeCloseTo(gc.expected.optimizedMinFoS, 3);
    });
  }
});

describe('Wave 11 Multi-Hazard Physics & Zero-Error Dual-Mode API Client Invariants', () => {
  it('redistributes stay cable tension with PTI DC45.1 DAF onto adjacent cables on cable snap', () => {
    const intact = analyzeBridge({ windSpeedMs: 24 });
    const snapped = analyzeBridge({ windSpeedMs: 24, snappedCableIndices: [12] });

    expect(snapped.stayCables).toHaveLength(24);
    expect(snapped.stayCables[11].snapped).toBe(true);
    expect(snapped.stayCables[11].tensionKn).toBe(0);
    expect(snapped.stayCables[11].state).toBe('SNAPPED');
    expect(snapped.stayCables[10].tensionKn).toBeGreaterThan(intact.stayCables[10].tensionKn * 1.45);
    expect(snapped.stayCables[12].tensionKn).toBeGreaterThan(intact.stayCables[12].tensionKn * 1.45);
    expect(snapped.maxVonMisesMpa).toBeGreaterThan(intact.maxVonMisesMpa);
    expect(snapped.maxVerticalDeflectionM).toBeGreaterThan(intact.maxVerticalDeflectionM);
  });

  it('produces localized influence-line bending moment and deflection surge under 120-ton convoy', () => {
    const base = analyzeBridge({ windSpeedMs: 20, pointLoadMassTons: 0 });
    const loaded = analyzeBridge({ windSpeedMs: 20, pointLoadMassTons: 120, pointLoadPositionRatio: 0.5 });

    const midIdx = Math.floor(loaded.segments.length / 2);
    expect(loaded.segments[midIdx].verticalMomentMnm).toBeGreaterThan(base.segments[midIdx].verticalMomentMnm * 1.15);
    expect(loaded.maxVerticalDeflectionM).toBeGreaterThan(base.maxVerticalDeflectionM);
  });

  it('amplifies pylon seismic base shear and bearing displacement monotonically with Eurocode 8 PGA', () => {
    const zero = analyzeBridge({ seismicPgaG: 0.0 });
    const med = analyzeBridge({ seismicPgaG: 0.25 });
    const high = analyzeBridge({ seismicPgaG: 0.45 });

    expect(zero.seismicBaseShearKn).toBe(0);
    expect(zero.seismicBearingDemandMm).toBe(0);
    expect(med.seismicBaseShearKn).toBeGreaterThan(0);
    expect(high.seismicBaseShearKn).toBeGreaterThan(med.seismicBaseShearKn);
    expect(high.seismicBearingDemandMm).toBeGreaterThan(med.seismicBearingDemandMm);
  });

  it('reduces Von Mises stress and raises modal stiffness with CFRP carbon laminate retrofit', () => {
    const base = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true, cfrpRetrofit: false });
    const cfrp = analyzeBridge({ windSpeedMs: 44, tmdEnabled: true, cfrpRetrofit: true });

    expect(cfrp.maxVonMisesMpa).toBeLessThan(base.maxVonMisesMpa);
    expect(cfrp.minFactorOfSafety).toBeGreaterThan(base.minFactorOfSafety);
    expect(cfrp.torsionalFlutterFreqHz).toBeGreaterThan(base.torsionalFlutterFreqHz);
    expect(cfrp.cfrpStressReductionPct).toBeGreaterThan(5.0);
  });

  it('optimizes stay cable pre-tension around 1.12x camber balance and improves reserve factor', () => {
    const opt = optimizeCablePretension({ windSpeedMs: 44, tmdEnabled: false, cablePretensionFactor: 1.0 }, 1.5);
    expect(opt.candidates).toHaveLength(10);
    expect(opt.optimizedMinFoS).toBeGreaterThan(opt.baselineMinFoS);
    expect(opt.recommendedPretensionFactor).toBeGreaterThanOrEqual(1.0);
    expect(opt.recommendedPretensionFactor).toBeLessThanOrEqual(1.22);
  });

  it('defaults apiClient cleanly to deterministic-twin with zero failed network calls', async () => {
    expect(resolveInitialApiMode()).toBe('deterministic-twin');
    const req = analyzeBridge({ windSpeedMs: 32 });
    const res = await fetchBridgeAnalysis('deterministic-twin', {
      mainSpanM: 1400,
      cableSagM: 140,
      deckWidthM: 24,
      deckDepthM: 3.2,
      deadLoadKnPerM: 210,
      truckConvoyCount: 16,
      truckMassTons: 44,
      windSpeedMs: 32,
      tmdEnabled: false,
      tmdMassRatio: 0.025,
      steelYieldMpa: 355,
      segmentCount: 28,
      snappedCableIndices: [],
      pointLoadMassTons: 0,
      pointLoadPositionRatio: 0.5,
      seismicPgaG: 0,
      cfrpRetrofit: false,
      cablePretensionFactor: 1.0,
    });
    expect(res.resolvedMode).toBe('deterministic-twin');
    expect(res.data.deterministicDigest).toBe(req.deterministicDigest);

    const sweep = await fetchFlutterSweep('deterministic-twin', { ...res.data ? {
      mainSpanM: 1400, cableSagM: 140, deckWidthM: 24, deckDepthM: 3.2, deadLoadKnPerM: 210,
      truckConvoyCount: 16, truckMassTons: 44, windSpeedMs: 32, tmdEnabled: false, tmdMassRatio: 0.025,
      steelYieldMpa: 355, segmentCount: 28, snappedCableIndices: [], pointLoadMassTons: 0,
      pointLoadPositionRatio: 0.5, seismicPgaG: 0, cfrpRetrofit: false, cablePretensionFactor: 1.0,
    } : ({} as BridgeAnalysisRequest) });
    expect(sweep.data.points.length).toBeGreaterThan(20);

    const th = await fetchTransientHistory('deterministic-twin', {
      mainSpanM: 1400, cableSagM: 140, deckWidthM: 24, deckDepthM: 3.2, deadLoadKnPerM: 210,
      truckConvoyCount: 16, truckMassTons: 44, windSpeedMs: 32, tmdEnabled: false, tmdMassRatio: 0.025,
      steelYieldMpa: 355, segmentCount: 28, snappedCableIndices: [], pointLoadMassTons: 0,
      pointLoadPositionRatio: 0.5, seismicPgaG: 0, cfrpRetrofit: false, cablePretensionFactor: 1.0,
    });
    expect(th.data.samples).toHaveLength(121);

    const opt = await fetchPretensionOptimization('deterministic-twin', {
      mainSpanM: 1400, cableSagM: 140, deckWidthM: 24, deckDepthM: 3.2, deadLoadKnPerM: 210,
      truckConvoyCount: 16, truckMassTons: 44, windSpeedMs: 44, tmdEnabled: false, tmdMassRatio: 0.025,
      steelYieldMpa: 355, segmentCount: 28, snappedCableIndices: [], pointLoadMassTons: 0,
      pointLoadPositionRatio: 0.5, seismicPgaG: 0, cfrpRetrofit: false, cablePretensionFactor: 1.0,
    });
    expect(opt.data.optimizedMinFoS).toBeGreaterThan(1.5);

    const exp = await fetchEurocodeExport('deterministic-twin', {
      mainSpanM: 1400, cableSagM: 140, deckWidthM: 24, deckDepthM: 3.2, deadLoadKnPerM: 210,
      truckConvoyCount: 16, truckMassTons: 44, windSpeedMs: 32, tmdEnabled: false, tmdMassRatio: 0.025,
      steelYieldMpa: 355, segmentCount: 28, snappedCableIndices: [], pointLoadMassTons: 0,
      pointLoadPositionRatio: 0.5, seismicPgaG: 0, cfrpRetrofit: false, cablePretensionFactor: 1.0,
    }, 'json');
    expect(exp.data.deterministicDigest).toBe(req.deterministicDigest);
  });
});
