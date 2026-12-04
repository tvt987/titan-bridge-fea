import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  analyzeBridge,
  DEFAULT_BRIDGE_REQUEST,
  SCENARIO_PRESETS,
  type BridgeAnalysisRequest,
} from './engine/structuralFea';
import { resolveStudioShortcut } from './engine/wave9Runtime';
import type { CameraPreset } from './components/Bridge3DViewport';
import { TRANSLATIONS, type Locale } from './i18n/translations';

const Bridge3DViewport = lazy(() => import('./components/Bridge3DViewport'));
const StressBendingTab = lazy(() => import('./components/StressBendingTab'));
const FlutterTmdTab = lazy(() => import('./components/FlutterTmdTab'));
const EurocodeExportTab = lazy(() => import('./components/EurocodeExportTab'));

type TabKey = 'twin3d' | 'stressFea' | 'flutterTmd' | 'eurocodeExport';

export default function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<TabKey>('twin3d');
  const [request, setRequest] = useState<BridgeAnalysisRequest>(DEFAULT_BRIDGE_REQUEST);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('SPAN');
  const [motionPaused, setMotionPaused] = useState<boolean>(false);
  const [cameraResetToken, setCameraResetToken] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  const t = TRANSLATIONS[locale];
  const analysis = useMemo(() => analyzeBridge(request), [request]);

  useEffect(() => {
    const tabOrder: readonly TabKey[] = ['twin3d', 'stressFea', 'flutterTmd', 'eurocodeExport'];
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveStudioShortcut(e);
      if (!action) return;
      if (action.type === 'tab') {
        setActiveTab(tabOrder[action.index]);
      } else if (action.type === 'togglePause') {
        e.preventDefault();
        setMotionPaused((prev) => !prev);
      } else if (action.type === 'resetCamera') {
        setCameraPreset('SPAN');
        setCameraResetToken((prev) => prev + 1);
      } else if (action.type === 'toggleLang') {
        setLocale((prev) => (prev === 'en' ? 'vi' : 'en'));
      } else if (action.type === 'toggleHelp') {
        setShortcutsOpen((prev) => !prev);
      } else if (action.type === 'closeHelp') {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateField = <K extends keyof BridgeAnalysisRequest>(key: K, value: BridgeAnalysisRequest[K]) => {
    setRequest((prev) => ({ ...prev, [key]: value }));
  };

  const applyScenario = (presetKey: keyof typeof SCENARIO_PRESETS) => {
    const p = SCENARIO_PRESETS[presetKey];
    setRequest((prev) => ({
      ...prev,
      windSpeedMs: p.windSpeedMs,
      truckConvoyCount: p.truckConvoyCount,
      truckMassTons: p.truckMassTons,
      tmdEnabled: p.tmdEnabled,
      tmdMassRatio: p.tmdMassRatio,
    }));
  };

  const handleApplyTmdPreset = (massRatio: number) => {
    setRequest((prev) => ({
      ...prev,
      tmdEnabled: true,
      tmdMassRatio: massRatio,
    }));
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'twin3d', label: t.tabs.twin3d },
    { key: 'stressFea', label: t.tabs.stressFea },
    { key: 'flutterTmd', label: t.tabs.flutterTmd },
    { key: 'eurocodeExport', label: t.tabs.eurocodeExport },
  ];

  return (
    <div className="bp-shell">
      <header className="bp-header">
        <div className="header-brand">
          <div className="blueprint-mark" aria-hidden="true">
            <svg viewBox="0 0 36 36" width="32" height="32">
              <rect x="1" y="1" width="34" height="34" rx="4" fill="#1E3A8A" />
              <path d="M5 26H31M10 9V26M26 9V26M5 23Q18 10 31 23" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            </svg>
          </div>
          <div className="brand-copy">
            <div className="brand-eyebrow">
              <span className="mono">{t.appCode}</span>
              <span className="eyebrow-sep">|</span>
              <span className="mono">{t.sheetMeta}</span>
            </div>
            <h1 className="brand-title">{t.appTitle}</h1>
            <p className="brand-subtitle">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="header-actions">
          <span className="engine-pill mono">{t.engineBadge}</span>
          <span className={`status-pill status-${analysis.status.toLowerCase()}`}>
            {t.statusLabels[analysis.status]}
          </span>
          <button
            type="button"
            className={`shortcut-trigger ${shortcutsOpen ? 'active' : ''}`}
            onClick={() => setShortcutsOpen((prev) => !prev)}
            aria-expanded={shortcutsOpen}
            aria-label={t.shortcuts.title}
            title="?"
          >
            {t.shortcuts.triggerLabel}
          </button>
          <div className="lang-switch" role="group" aria-label="Language">
            <button
              type="button"
              className={locale === 'en' ? 'active' : ''}
              onClick={() => setLocale('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={locale === 'vi' ? 'active' : ''}
              onClick={() => setLocale('vi')}
            >
              VI
            </button>
          </div>
        </div>
      </header>

      <nav className="bp-tabbar" aria-label="Primary Engineering Workspaces">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`bp-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
            aria-current={activeTab === tab.key ? 'page' : undefined}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section className="kpi-strip" aria-label="Primary Structural Telemetry">
        <div className="bp-card kpi-card">
          <span className="kpi-label">{t.kpis.cableTension}</span>
          <strong className="kpi-val mono">{(analysis.horizontalCableTensionKn / 1000).toFixed(1)} MN</strong>
          <span className="kpi-sub mono">{t.kpis.cableTensionSub}</span>
        </div>

        <div className={`bp-card kpi-card accent-${analysis.maxVonMisesMpa >= 280 ? 'crit' : analysis.maxVonMisesMpa >= 180 ? 'warn' : 'steel'}`}>
          <span className="kpi-label">{t.kpis.vonMises}</span>
          <strong className="kpi-val mono">{analysis.maxVonMisesMpa.toFixed(1)} MPa</strong>
          <span className="kpi-sub mono">
            {t.kpis.vonMisesSub}: {request.steelYieldMpa} MPa
          </span>
        </div>

        <div className={`bp-card kpi-card accent-${analysis.activeTwistDeg >= 8 ? 'crit' : analysis.activeTwistDeg >= 3.5 ? 'warn' : 'steel'}`}>
          <span className="kpi-label">{t.kpis.flutterTwist}</span>
          <strong className="kpi-val mono">{analysis.activeTwistDeg.toFixed(2)} deg</strong>
          <span className="kpi-sub mono">
            {request.tmdEnabled
              ? `TMD -${analysis.tmdAttenuationPct.toFixed(0)}% (raw ${analysis.uncontrolledTwistDeg.toFixed(2)} deg)`
              : `${t.kpis.flutterTwistSub} (U_crit ${analysis.criticalFlutterVelocityMs.toFixed(1)} m/s)`}
          </span>
        </div>

        <div className="bp-card kpi-card">
          <span className="kpi-label">{t.kpis.modalFreqs}</span>
          <strong className="kpi-val mono">
            {analysis.verticalBendingFreqHz.toFixed(3)} / {analysis.torsionalFlutterFreqHz.toFixed(3)} Hz
          </strong>
          <span className="kpi-sub mono">
            {t.kpis.modalFreqsSub}: {analysis.strouhalVortexFreqHz.toFixed(3)} Hz
          </span>
        </div>

        <div className={`bp-card kpi-card accent-${analysis.minFactorOfSafety < 1.25 ? 'crit' : analysis.minFactorOfSafety < 1.65 ? 'warn' : 'steel'}`}>
          <span className="kpi-label">{t.kpis.factorOfSafety}</span>
          <strong className="kpi-val mono">{analysis.minFactorOfSafety.toFixed(2)}x</strong>
          <span className="kpi-sub mono">{t.kpis.fosSub}</span>
        </div>
      </section>

      <main className="bp-main">
        {activeTab === 'twin3d' && (
          <div className="hero-split-grid">
            <Suspense fallback={<div className="bp-card suspense-box">{t.viewport.loading3d}</div>}>
              <Bridge3DViewport
                request={request}
                analysis={analysis}
                cameraPreset={cameraPreset}
                motionPaused={motionPaused}
                cameraResetToken={cameraResetToken}
                onCameraPresetChange={setCameraPreset}
                onToggleMotionPaused={() => setMotionPaused((prev) => !prev)}
                t={t}
              />
            </Suspense>

            <aside className="bp-card control-rail">
              <div className="rail-head">
                <h2 className="card-title">{t.controls.panelTitle}</h2>
              </div>

              <div className={`tmd-command-box ${request.tmdEnabled ? 'engaged' : 'standby'}`}>
                <div className="tmd-head-row">
                  <span className="tmd-title">{t.controls.tmdToggleTitle}</span>
                  <span className={`tmd-state-badge ${request.tmdEnabled ? 'on' : 'off'}`}>
                    {request.tmdEnabled ? t.controls.tmdEngaged : t.controls.tmdDisengaged}
                  </span>
                </div>
                <button
                  type="button"
                  className={`tmd-toggle-btn ${request.tmdEnabled ? 'engaged' : 'standby'}`}
                  onClick={() => updateField('tmdEnabled', !request.tmdEnabled)}
                >
                  {request.tmdEnabled ? t.controls.tmdDisengageAction : t.controls.tmdEngageAction}
                </button>
                <p className="tmd-note">{t.controls.tmdAttenuationNote}</p>
              </div>

              <div className="preset-block">
                <span className="section-mini-title">{t.controls.presetsTitle}</span>
                <div className="preset-grid">
                  <button type="button" className="preset-btn" onClick={() => applyScenario('service')}>
                    {t.controls.presetService}
                  </button>
                  <button type="button" className="preset-btn" onClick={() => applyScenario('tacomaHurricane')}>
                    {t.controls.presetHurricane}
                  </button>
                  <button type="button" className="preset-btn" onClick={() => applyScenario('tmdStabilized')}>
                    {t.controls.presetTmdStabilized}
                  </button>
                  <button type="button" className="preset-btn" onClick={() => applyScenario('cat5Typhoon')}>
                    {t.controls.presetCat5}
                  </button>
                </div>
              </div>

              <div className="slider-stack">
                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.windSpeed}</span>
                    <strong className="mono">{request.windSpeedMs.toFixed(0)} m/s</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={68}
                    step={1}
                    value={request.windSpeedMs}
                    onChange={(e) => updateField('windSpeedMs', Number(e.target.value))}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.truckConvoy}</span>
                    <strong className="mono">{request.truckConvoyCount}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={2}
                    value={request.truckConvoyCount}
                    onChange={(e) => updateField('truckConvoyCount', Number(e.target.value))}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.mainSpan}</span>
                    <strong className="mono">{request.mainSpanM.toFixed(0)} m</strong>
                  </div>
                  <input
                    type="range"
                    min={800}
                    max={2000}
                    step={50}
                    value={request.mainSpanM}
                    onChange={(e) => updateField('mainSpanM', Number(e.target.value))}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.cableSag}</span>
                    <strong className="mono">{request.cableSagM.toFixed(0)} m</strong>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={220}
                    step={5}
                    value={request.cableSagM}
                    onChange={(e) => updateField('cableSagM', Number(e.target.value))}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.tmdMassRatio}</span>
                    <strong className="mono">{(request.tmdMassRatio * 100).toFixed(1)}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.5}
                    value={Number((request.tmdMassRatio * 100).toFixed(1))}
                    onChange={(e) => updateField('tmdMassRatio', Number(e.target.value) / 100)}
                  />
                </label>

                <label className="slider-row">
                  <div className="slider-meta">
                    <span>{t.controls.steelGrade}</span>
                    <strong className="mono">S{request.steelYieldMpa}</strong>
                  </div>
                  <select
                    className="bp-select"
                    value={request.steelYieldMpa}
                    onChange={(e) => updateField('steelYieldMpa', Number(e.target.value))}
                  >
                    <option value={275}>S275 (275 MPa)</option>
                    <option value={355}>S355 (355 MPa)</option>
                    <option value={420}>S420 (420 MPa)</option>
                    <option value={460}>S460 (460 MPa)</option>
                  </select>
                </label>
              </div>
            </aside>
          </div>
        )}

        {activeTab !== 'twin3d' && (
          <div className="bp-card quick-toolbar">
            <label className="quick-slider">
              <span>{t.controls.windSpeed}: <strong className="mono">{request.windSpeedMs.toFixed(0)} m/s</strong></span>
              <input
                type="range"
                min={0}
                max={68}
                step={1}
                value={request.windSpeedMs}
                onChange={(e) => updateField('windSpeedMs', Number(e.target.value))}
              />
            </label>
            <button
              type="button"
              className={`tmd-inline-btn ${request.tmdEnabled ? 'engaged' : 'standby'}`}
              onClick={() => updateField('tmdEnabled', !request.tmdEnabled)}
            >
              {request.tmdEnabled ? t.controls.tmdDisengageAction : t.controls.tmdEngageAction}
            </button>
          </div>
        )}

        {activeTab === 'stressFea' && (
          <Suspense fallback={<div className="bp-card suspense-box">{t.viewport.loading3d}</div>}>
            <StressBendingTab request={request} analysis={analysis} t={t} />
          </Suspense>
        )}

        {activeTab === 'flutterTmd' && (
          <Suspense fallback={<div className="bp-card suspense-box">{t.viewport.loading3d}</div>}>
            <FlutterTmdTab
              request={request}
              analysis={analysis}
              onApplyTmdPreset={handleApplyTmdPreset}
              t={t}
            />
          </Suspense>
        )}

        {activeTab === 'eurocodeExport' && (
          <Suspense fallback={<div className="bp-card suspense-box">{t.viewport.loading3d}</div>}>
            <EurocodeExportTab request={request} analysis={analysis} t={t} />
          </Suspense>
        )}
      </main>

      <footer className="bp-footer mono">{t.footer}</footer>

      {shortcutsOpen && (
        <aside className="shortcut-popover" role="dialog" aria-label={t.shortcuts.title}>
          <div className="shortcut-popover-head">
            <span className="shortcut-popover-title">{t.shortcuts.title}</span>
            <button
              type="button"
              className="shortcut-close-btn"
              onClick={() => setShortcutsOpen(false)}
            >
              {t.shortcuts.closeLabel}
            </button>
          </div>
          <div className="shortcut-list">
            <div className="shortcut-row">
              <span>{t.shortcuts.tabsDesc}</span>
              <kbd className="kbd-chip">1-4</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.spaceDesc}</span>
              <kbd className="kbd-chip">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.resetDesc}</span>
              <kbd className="kbd-chip">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.langDesc}</span>
              <kbd className="kbd-chip">L</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.helpDesc}</span>
              <kbd className="kbd-chip">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
