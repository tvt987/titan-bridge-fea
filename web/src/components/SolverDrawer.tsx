import { useDeferredValue, useMemo } from 'react';
import {
  optimizeCablePretension,
  runFlutterSweep,
  SCENARIO_PRESETS,
  type BridgeAnalysisRequest,
  type BridgeAnalysisResponse,
  type TransientHistoryResponse,
} from '../engine/structuralFea';
import type { ApiConnectionMode } from '../engine/apiClient';
import type { FieldOverlayMode } from './Bridge3DViewport';
import type { TranslationBundle } from '../i18n/translations';

export type DrawerModuleKey = 'stress' | 'faults' | 'retrofit' | 'diagrams' | 'optimizer' | 'export';

interface SolverDrawerProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeModule: DrawerModuleKey;
  onModuleChange: (mod: DrawerModuleKey) => void;
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  transientHistory: TransientHistoryResponse;
  fieldMode: FieldOverlayMode;
  cutawayEnabled: boolean;
  cutawayStationRatio: number;
  showWindRibbons: boolean;
  apiMode: ApiConnectionMode;
  onFieldModeChange: (mode: FieldOverlayMode) => void;
  onToggleCutaway: () => void;
  onCutawayStationChange: (ratio: number) => void;
  onToggleWindRibbons: () => void;
  onUpdateRequest: (patch: Partial<BridgeAnalysisRequest>) => void;
  onApplyPreset: (presetKey: keyof typeof SCENARIO_PRESETS) => void;
  onInjectSnapC12: () => void;
  onInjectConvoy120t: () => void;
  onInjectSeismic045g: () => void;
  onInjectTyphoon65ms: () => void;
  onClearFaults: () => void;
  onProbeLiveApi: () => void;
  onOpenPrintDossier: () => void;
  onDownloadJson: () => void;
  onDownloadCsv: () => void;
  t: TranslationBundle;
}

export default function SolverDrawer({
  collapsed,
  onToggleCollapse,
  activeModule,
  onModuleChange,
  request,
  analysis,
  transientHistory,
  fieldMode,
  cutawayEnabled,
  cutawayStationRatio,
  showWindRibbons,
  apiMode,
  onFieldModeChange,
  onToggleCutaway,
  onCutawayStationChange,
  onToggleWindRibbons,
  onUpdateRequest,
  onApplyPreset,
  onInjectSnapC12,
  onInjectConvoy120t,
  onInjectSeismic045g,
  onInjectTyphoon65ms,
  onClearFaults,
  onProbeLiveApi,
  onOpenPrintDossier,
  onDownloadJson,
  onDownloadCsv,
  t,
}: SolverDrawerProps) {
  const deferredRequest = useDeferredValue(request);
  const deferredAnalysis = useDeferredValue(analysis);
  const flutterSweep = useMemo(
    () => (activeModule === 'diagrams' ? runFlutterSweep(deferredRequest, 68, 2) : null),
    [activeModule, deferredRequest],
  );
  const optimization = useMemo(
    () => (activeModule === 'optimizer' ? optimizeCablePretension(deferredRequest, 1.5) : null),
    [activeModule, deferredRequest],
  );

  // SVG paths for Diagrams Module (all hooks unconditionally executed before collapsed guard)
  const momentPath = useMemo(() => {
    if (activeModule !== 'diagrams') return '';
    const segs = deferredAnalysis.segments;
    const maxM = Math.max(10, ...segs.map((s) => Math.abs(s.verticalMomentMnm)));
    return segs
      .map((s, i) => {
        const x = (i / Math.max(1, segs.length - 1)) * 250;
        const y = 78 - (Math.abs(s.verticalMomentMnm) / maxM) * 68;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [activeModule, deferredAnalysis.segments]);

  const shearPath = useMemo(() => {
    if (activeModule !== 'diagrams') return '';
    const segs = deferredAnalysis.segments;
    const maxV = Math.max(100, ...segs.map((s) => Math.abs(s.shearForceKn)));
    return segs
      .map((s, i) => {
        const x = (i / Math.max(1, segs.length - 1)) * 250;
        const y = 78 - (Math.abs(s.shearForceKn) / maxV) * 66;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [activeModule, deferredAnalysis.segments]);

  const { sweepUncPath, sweepTmdPath } = useMemo(() => {
    if (!flutterSweep) return { sweepUncPath: '', sweepTmdPath: '' };
    const pts = flutterSweep.points;
    const unc = pts
      .map((p, i) => {
        const x = (i / Math.max(1, pts.length - 1)) * 250;
        const y = 78 - (Math.min(28, p.uncontrolledTwistDeg) / 28) * 68;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    const tmd = pts
      .map((p, i) => {
        const x = (i / Math.max(1, pts.length - 1)) * 250;
        const y = 78 - (Math.min(28, p.tmdTwistDeg) / 28) * 68;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { sweepUncPath: unc, sweepTmdPath: tmd };
  }, [flutterSweep]);

  if (collapsed) {
    return (
      <aside className="cae-solver-drawer collapsed" aria-label={t.drawer.title}>
        <button type="button" className="rail-collapse-btn" onClick={onToggleCollapse} aria-label={t.drawer.title}>
          &lt;
        </button>
        <span className="rail-vertical-label mono">{t.drawer.title}</span>
      </aside>
    );
  }

  const modules: readonly { key: DrawerModuleKey; label: string }[] = [
    { key: 'stress', label: t.drawer.modStress },
    { key: 'faults', label: t.drawer.modFaults },
    { key: 'retrofit', label: t.drawer.modRetrofit },
    { key: 'diagrams', label: t.drawer.modDiagrams },
    { key: 'optimizer', label: t.drawer.modOptimizer },
    { key: 'export', label: t.drawer.modExport },
  ];

  const diff = deferredAnalysis.retrofitComparison;

  return (
    <aside className="cae-solver-drawer" aria-label={t.drawer.title}>
      <div className="rail-top-head">
        <span className="rail-heading">{t.drawer.title}</span>
        <button type="button" className="rail-collapse-btn" onClick={onToggleCollapse} aria-label="Collapse">
          &gt;
        </button>
      </div>

      {/* 6 Deep Interactive Module Switcher (3D Canvas stays 100% mounted!) */}
      <div className="drawer-mod-grid" role="tablist" aria-label={t.drawer.title}>
        {modules.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={activeModule === m.key}
            className={`drawer-mod-btn ${activeModule === m.key ? 'active' : ''}`}
            onClick={() => onModuleChange(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="drawer-body">
        {/* MODULE 1: Live 3D Von Mises / Moment / Cable Heatmap & Section Cutaway */}
        {activeModule === 'stress' && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.cutawayHeading}</div>
              <button
                type="button"
                className={`cae-btn full ${cutawayEnabled ? 'accent' : 'primary'}`}
                onClick={onToggleCutaway}
              >
                {cutawayEnabled ? t.drawer.cutawayDisable : t.drawer.cutawayEnable}
              </button>
              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.cutawayStation}</span>
                  <strong className="mono">{Math.round(cutawayStationRatio * request.mainSpanM)} m</strong>
                </div>
                <input
                  type="range"
                  min={0.18}
                  max={0.82}
                  step={0.02}
                  value={cutawayStationRatio}
                  onChange={(e) => onCutawayStationChange(Number(e.target.value))}
                />
              </label>

              <div className="field-pill-grid">
                {(
                  [
                    ['von-mises', t.fieldModes.vonMises],
                    ['bending-moment', t.fieldModes.bendingMoment],
                    ['axial-cable', t.fieldModes.axialCable],
                    ['retrofit-diff', t.fieldModes.retrofitDiff],
                    ['archviz', t.fieldModes.archviz],
                  ] as const
                ).map(([modeKey, label]) => (
                  <button
                    key={modeKey}
                    type="button"
                    className={`mini-pill-btn ${fieldMode === modeKey ? 'active' : ''}`}
                    onClick={() => onFieldModeChange(modeKey)}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`mini-pill-btn ${showWindRibbons ? 'active' : ''}`}
                  onClick={onToggleWindRibbons}
                >
                  {t.drawer.windRibbons}
                </button>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.geometryHeading}</div>
              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.mainSpan}</span>
                  <strong className="mono">{request.mainSpanM.toFixed(0)} m</strong>
                </div>
                <input
                  type="range"
                  min={800}
                  max={2000}
                  step={50}
                  value={request.mainSpanM}
                  onChange={(e) => onUpdateRequest({ mainSpanM: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.cableSag}</span>
                  <strong className="mono">{request.cableSagM.toFixed(0)} m</strong>
                </div>
                <input
                  type="range"
                  min={80}
                  max={220}
                  step={5}
                  value={request.cableSagM}
                  onChange={(e) => onUpdateRequest({ cableSagM: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.deckDepth}</span>
                  <strong className="mono">{request.deckDepthM.toFixed(1)} m</strong>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={5.2}
                  step={0.2}
                  value={request.deckDepthM}
                  onChange={(e) => onUpdateRequest({ deckDepthM: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.steelGrade}</span>
                  <strong className="mono">S{request.steelYieldMpa}</strong>
                </div>
                <select
                  className="cae-select"
                  value={request.steelYieldMpa}
                  onChange={(e) => onUpdateRequest({ steelYieldMpa: Number(e.target.value) })}
                >
                  <option value={275}>S275 (275 MPa)</option>
                  <option value={355}>S355 (355 MPa)</option>
                  <option value={420}>S420 (420 MPa)</option>
                  <option value={460}>S460 (460 MPa)</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {/* MODULE 2: Direct Multi-Hazard & Fault Injector */}
        {activeModule === 'faults' && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.hazardsHeading}</div>
              <div className="hazard-btn-stack">
                <button type="button" className="cae-btn danger full" onClick={onInjectSnapC12}>
                  {t.drawer.injectSnapC12}
                </button>
                <button type="button" className="cae-btn warn full" onClick={onInjectConvoy120t}>
                  {t.drawer.injectConvoy120t}
                </button>
                <button type="button" className="cae-btn danger full" onClick={onInjectSeismic045g}>
                  {t.drawer.injectSeismic045g}
                </button>
                <button type="button" className="cae-btn danger full" onClick={onInjectTyphoon65ms}>
                  {t.drawer.injectTyphoon65ms}
                </button>
                <button type="button" className="cae-btn full" onClick={onClearFaults}>
                  {t.drawer.clearAllFaults}
                </button>
              </div>
            </div>

            <div className="drawer-section">
              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.windSpeed}</span>
                  <strong className="mono">{request.windSpeedMs.toFixed(0)} m/s</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={72}
                  step={1}
                  value={request.windSpeedMs}
                  onChange={(e) => onUpdateRequest({ windSpeedMs: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.seismicPga}</span>
                  <strong className="mono">{request.seismicPgaG.toFixed(2)} g</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.05}
                  value={request.seismicPgaG}
                  onChange={(e) => onUpdateRequest({ seismicPgaG: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.pointLoadMass}</span>
                  <strong className="mono">{request.pointLoadMassTons.toFixed(0)} t</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  step={10}
                  value={request.pointLoadMassTons}
                  onChange={(e) => onUpdateRequest({ pointLoadMassTons: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.pointLoadPos}</span>
                  <strong className="mono">{Math.round(request.pointLoadPositionRatio * request.mainSpanM)} m</strong>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={request.pointLoadPositionRatio}
                  onChange={(e) => onUpdateRequest({ pointLoadPositionRatio: Number(e.target.value) })}
                />
              </label>

              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.truckConvoy}</span>
                  <strong className="mono">{request.truckConvoyCount}</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={2}
                  value={request.truckConvoyCount}
                  onChange={(e) => onUpdateRequest({ truckConvoyCount: Number(e.target.value) })}
                />
              </label>
            </div>
          </div>
        )}

        {/* MODULE 3: Multi-Scenario Presets + A/B Unretrofitted vs TMD/CFRP Retrofit Diff */}
        {activeModule === 'retrofit' && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.presetsHeading}</div>
              <div className="preset-2col">
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('service')}>
                  {t.drawer.presetService}
                </button>
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('tacomaHurricane')}>
                  {t.drawer.presetHurricane}
                </button>
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('tmdStabilized')}>
                  {t.drawer.presetTmdCfrp}
                </button>
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('cableSnapConvoy')}>
                  {t.drawer.presetSnapConvoy}
                </button>
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('seismicEvent')}>
                  {t.drawer.presetSeismic}
                </button>
                <button type="button" className="mini-pill-btn" onClick={() => onApplyPreset('cat5Typhoon')}>
                  {t.drawer.presetCat5}
                </button>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.retrofitHeading}</div>
              <div className="retrofit-toggle-card">
                <div className="toggle-row-head">
                  <span>{t.drawer.tmdToggle}</span>
                  <span className={`state-tag mono ${request.tmdEnabled ? 'ok' : 'warn'}`}>
                    {request.tmdEnabled ? t.drawer.tmdEngaged : t.drawer.tmdStandby}
                  </span>
                </div>
                <button
                  type="button"
                  className={`cae-btn full ${request.tmdEnabled ? 'safe' : 'primary'}`}
                  onClick={() => onUpdateRequest({ tmdEnabled: !request.tmdEnabled })}
                >
                  {request.tmdEnabled ? 'Disable TMD' : 'Engage TMD (-68% Twist)'}
                </button>
                <label className="cae-slider-row">
                  <div className="slider-head">
                    <span>{t.drawer.tmdMassRatio}</span>
                    <strong className="mono">{(request.tmdMassRatio * 100).toFixed(1)}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.5}
                    value={Number((request.tmdMassRatio * 100).toFixed(1))}
                    onChange={(e) => onUpdateRequest({ tmdMassRatio: Number(e.target.value) / 100 })}
                  />
                </label>
              </div>

              <div className="retrofit-toggle-card">
                <div className="toggle-row-head">
                  <span>{t.drawer.cfrpToggle}</span>
                  <span className={`state-tag mono ${request.cfrpRetrofit ? 'ok' : ''}`}>
                    {request.cfrpRetrofit ? t.drawer.cfrpActive : t.drawer.cfrpOff}
                  </span>
                </div>
                <button
                  type="button"
                  className={`cae-btn full ${request.cfrpRetrofit ? 'safe' : 'primary'}`}
                  onClick={() => onUpdateRequest({ cfrpRetrofit: !request.cfrpRetrofit })}
                >
                  {request.cfrpRetrofit ? 'Remove CFRP Laminate' : 'Bond CFRP Soffit (+18% Wy)'}
                </button>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.abDiffHeading}</div>
              <table className="cae-mini-table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>{t.drawer.abBaseline}</th>
                    <th>{t.drawer.abRetrofitted}</th>
                    <th>{t.drawer.abDelta}</th>
                  </tr>
                </thead>
                <tbody className="mono">
                  <tr>
                    <td>Von Mises</td>
                    <td>{diff.baselineMaxVonMisesMpa.toFixed(0)}</td>
                    <td>{diff.retrofittedMaxVonMisesMpa.toFixed(0)}</td>
                    <td className="text-safe">{diff.vonMisesDeltaPct.toFixed(0)}%</td>
                  </tr>
                  <tr>
                    <td>Twist deg</td>
                    <td>{diff.baselineTwistDeg.toFixed(1)}</td>
                    <td>{diff.retrofittedTwistDeg.toFixed(1)}</td>
                    <td className="text-safe">{diff.twistDeltaPct.toFixed(0)}%</td>
                  </tr>
                  <tr>
                    <td>Defl m</td>
                    <td>{diff.baselineDeflectionM.toFixed(2)}</td>
                    <td>{diff.retrofittedDeflectionM.toFixed(2)}</td>
                    <td className="text-safe">{diff.deflectionDeltaPct.toFixed(0)}%</td>
                  </tr>
                  <tr>
                    <td>Min FoS</td>
                    <td>{diff.baselineMinFoS.toFixed(2)}x</td>
                    <td>{diff.retrofittedMinFoS.toFixed(2)}x</td>
                    <td className="text-safe">+{(diff.retrofittedMinFoS - diff.baselineMinFoS).toFixed(2)}x</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MODULE 4: Shear/Moment V(x)/M(x), 4-Mode FFT Spectrum & Flutter Sweep */}
        {activeModule === 'diagrams' && flutterSweep && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.momentShearHeading}</div>
              <svg className="cae-chart-svg" viewBox="0 0 250 84">
                <line x1="0" y1="78" x2="250" y2="78" stroke="#243857" strokeWidth="1" />
                <path d={momentPath} fill="none" stroke="#38bdf8" strokeWidth="2" />
                <path d={shearPath} fill="none" stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="3 2" />
              </svg>
              <div className="chart-legend-inline mono">
                <span className="text-cyan">M(x) max {Math.max(...analysis.segments.map((s) => s.verticalMomentMnm)).toFixed(0)} MNm</span>
                <span className="text-amber">V(x) max {(Math.max(...analysis.segments.map((s) => s.shearForceKn)) / 1000).toFixed(1)} MN</span>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.fftHeading}</div>
              <svg className="cae-chart-svg" viewBox="0 0 250 86">
                {transientHistory.spectrum.map((bin, i) => {
                  const x = i * (250 / transientHistory.spectrum.length);
                  const w = 5.4;
                  const hUnc = Math.min(68, bin.uncontrolledPsd * 52);
                  const hAct = Math.min(68, bin.activePsd * 52);
                  return (
                    <g key={bin.frequencyHz}>
                      <rect x={x} y={76 - hUnc} width={w} height={hUnc} fill="#ef4444" opacity="0.32" />
                      <rect x={x} y={76 - hAct} width={w} height={hAct} fill="#38bdf8" />
                      {bin.modeLabel && (
                        <text x={x + 2} y="10" fill="#e2e8f0" fontSize="8">
                          {bin.modeLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="chart-legend-inline mono">
                <span>f1={analysis.modalFrequenciesHz[0]}Hz</span>
                <span>f2={analysis.modalFrequenciesHz[1]}Hz</span>
                <span>f3={analysis.modalFrequenciesHz[2]}Hz</span>
                <span>f4={analysis.modalFrequenciesHz[3]}Hz</span>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.flutterSweepHeading}</div>
              <svg className="cae-chart-svg" viewBox="0 0 250 84">
                <line x1="0" y1="78" x2="250" y2="78" stroke="#243857" strokeWidth="1" />
                <path d={sweepUncPath} fill="none" stroke="#ef4444" strokeWidth="1.9" />
                <path d={sweepTmdPath} fill="none" stroke="#10b981" strokeWidth="2" />
                <line
                  x1={(request.windSpeedMs / 68) * 250}
                  y1="4"
                  x2={(request.windSpeedMs / 68) * 250}
                  y2="78"
                  stroke="#f8fafc"
                  strokeDasharray="2 2"
                />
              </svg>
              <div className="chart-legend-inline mono">
                <span className="text-crit">Raw Ucrit {flutterSweep.criticalFlutterVelocityMs.toFixed(1)} m/s</span>
                <span className="text-safe">TMD {flutterSweep.tmdCriticalFlutterVelocityMs.toFixed(1)} m/s</span>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 5: Eurocode 3 / AASHTO LRFD Reserve-Factor & Cable Pre-Tension Optimizer */}
        {activeModule === 'optimizer' && optimization && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.optimizerHeading}</div>
              <label className="cae-slider-row">
                <div className="slider-head">
                  <span>{t.drawer.pretensionSlider}</span>
                  <strong className="mono">{(request.cablePretensionFactor * 100).toFixed(0)}%</strong>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  value={request.cablePretensionFactor}
                  onChange={(e) => onUpdateRequest({ cablePretensionFactor: Number(e.target.value) })}
                />
              </label>

              <div className="opt-result-card mono">
                <div>
                  <span>Baseline FoS</span>
                  <strong>{optimization.baselineMinFoS.toFixed(2)}x</strong>
                </div>
                <div>
                  <span>Optimal FoS</span>
                  <strong className="text-safe">{optimization.optimizedMinFoS.toFixed(2)}x</strong>
                </div>
                <div>
                  <span>Rec Pre-Tension</span>
                  <strong>{(optimization.recommendedPretensionFactor * 100).toFixed(0)}%</strong>
                </div>
                <div>
                  <span>Peak Stay Util</span>
                  <strong>{optimization.peakCableUtilizationPct.toFixed(1)}%</strong>
                </div>
              </div>

              <button
                type="button"
                className="cae-btn safe full"
                onClick={() =>
                  onUpdateRequest({
                    cablePretensionFactor: optimization.recommendedPretensionFactor,
                    tmdEnabled: optimization.recommendedTmdEnabled,
                    tmdMassRatio: optimization.recommendedTmdMassRatio,
                    cfrpRetrofit: optimization.recommendedCfrpRetrofit,
                  })
                }
              >
                {t.drawer.applyOptimal}
              </button>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.eurocodeHeading}</div>
              <div className="compliance-list">
                {analysis.complianceChecks.map((chk) => (
                  <div key={chk.code} className={`comp-row status-${chk.status.toLowerCase()}`}>
                    <div className="comp-main">
                      <span className="mono comp-code">{chk.code}</span>
                      <span className="comp-name">{chk.name}</span>
                    </div>
                    <div className="comp-vals mono">
                      <span>{chk.measuredValue.toFixed(2)} / {chk.limitValue.toFixed(2)} {chk.unit}</span>
                      <strong className={`st-${chk.status.toLowerCase()}`}>{chk.status}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODULE 6: Production Engineering Export & Live API Parity */}
        {activeModule === 'export' && (
          <div className="drawer-stack">
            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.exportHeading}</div>
              <div className="hazard-btn-stack">
                <button type="button" className="cae-btn primary full" onClick={onOpenPrintDossier}>
                  {t.drawer.openPrintDossier}
                </button>
                <button type="button" className="cae-btn full" onClick={onDownloadJson}>
                  {t.drawer.downloadJson}
                </button>
                <button type="button" className="cae-btn full" onClick={onDownloadCsv}>
                  {t.drawer.downloadCsv}
                </button>
              </div>
            </div>

            <div className="drawer-section">
              <div className="mini-section-label">{t.drawer.digestLabel}</div>
              <code className="digest-box mono">{analysis.deterministicDigest}</code>
              <div className="api-parity-row">
                <span>{t.drawer.apiModeLabel}</span>
                <strong className="mono">{apiMode === 'live' ? t.engineBadgeLive : t.engineBadgeTwin}</strong>
              </div>
              <button type="button" className="cae-btn full" onClick={onProbeLiveApi}>
                {t.drawer.probeLiveApi}
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
