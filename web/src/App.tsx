import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  analyzeBridge,
  DEFAULT_BRIDGE_REQUEST,
  exportEurocodeReport,
  runTransientHistory,
  SCENARIO_PRESETS,
  type BridgeAnalysisRequest,
} from './engine/structuralFea';
import {
  probeSameOriginApi,
  resolveInitialApiMode,
  type ApiConnectionMode,
} from './engine/apiClient';
import { resolveStudioShortcut } from './engine/wave9Runtime';
import {
  advanceBridgeDirector,
  applyPhaseToBridgeRequest,
  createInitialBridgeDirectorState,
  getBridgeScenarioSpec,
  selectBridgePhase,
  toggleBridgeAutoCycle,
  type BridgeDirectorState,
  type BridgeScenarioPhaseId,
} from './engine/bridgeActivityDirector';
import { LIGHTING_PRESET_HOURS } from './engine/fjordBridge3dEngine';
import type {
  CameraPreset,
  FieldOverlayMode,
  InteractionTool,
  LightingPreset,
  PickedBridgeElement,
} from './components/Bridge3DViewport';
import type { DrawerModuleKey } from './components/SolverDrawer';
import { TRANSLATIONS, type Locale } from './i18n/translations';

const Bridge3DViewport = lazy(() => import('./components/Bridge3DViewport'));
const StructuralElementTree = lazy(() => import('./components/StructuralElementTree'));
const SolverDrawer = lazy(() => import('./components/SolverDrawer'));
const TransientDock = lazy(() => import('./components/TransientDock'));
const PrintableInspectionReport = lazy(() => import('./components/PrintableInspectionReport'));
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

function triggerDownload(filename: string, content: string, mimeType: string, withUtf8Bom = false): void {
  const payload = withUtf8Bom ? `\uFEFF${content}` : content;
  const blob = new Blob([payload], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [request, setRequest] = useState<BridgeAnalysisRequest>(DEFAULT_BRIDGE_REQUEST);
  const [apiMode, setApiMode] = useState<ApiConnectionMode>(() => resolveInitialApiMode());

  // Persistent 3D Stage & Workbench State (canvas NEVER unmounts!)
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('FJORD_SPAN');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('daylight');
  const [timeOfDayHours, setTimeOfDayHours] = useState<number>(LIGHTING_PRESET_HOURS.daylight);
  const [fieldMode, setFieldMode] = useState<FieldOverlayMode>('von-mises');
  const [cutawayEnabled, setCutawayEnabled] = useState<boolean>(false);
  const [cutawayStationRatio, setCutawayStationRatio] = useState<number>(0.5);
  const [showWindRibbons, setShowWindRibbons] = useState<boolean>(false);
  const [motionPaused, setMotionPaused] = useState<boolean>(false);
  const [director, setDirector] = useState<BridgeDirectorState>(() =>
    createInitialBridgeDirectorState('ambient', false),
  );
  const [cameraResetToken, setCameraResetToken] = useState<number>(0);

  // Interactive Selection, Tree, Drawer & Transient Scrubber
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [interactionTool, setInteractionTool] = useState<InteractionTool>('inspect');
  const [focusTargetRequest, setFocusTargetRequest] = useState<{
    worldPos: readonly [number, number, number];
    token: number;
  } | null>(null);

  const [treeCollapsed, setTreeCollapsed] = useState<boolean>(false);
  const [drawerCollapsed, setDrawerCollapsed] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [activeModule, setActiveModule] = useState<DrawerModuleKey>('stress');
  const [transientTimeSec, setTransientTimeSec] = useState<number>(18.0);
  const [transientPlaying, setTransientPlaying] = useState<boolean>(false);
  const [printReportOpen, setPrintReportOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);

  const t = TRANSLATIONS[locale];
  const analysis = useMemo(() => analyzeBridge(request), [request]);
  const transientHistory = useMemo(() => runTransientHistory(request, 60, 121), [request]);

  // Transient time-history playback tick (when user presses Play in bottom scrubber)
  useEffect(() => {
    if (!transientPlaying) return;
    const timer = window.setInterval(() => {
      setTransientTimeSec((prev) => (prev + 0.5 > 60 ? 0 : Number((prev + 0.5).toFixed(1))));
    }, 120);
    return () => window.clearInterval(timer);
  }, [transientPlaying]);

  // Wave 18 Living World Auto-Cycle Director timer
  useEffect(() => {
    if (!director.autoCycle || motionPaused) return;
    const timer = window.setInterval(() => {
      setDirector((prev) => {
        const next = advanceBridgeDirector(prev, 1.0, 1.0);
        if (next.activePhase !== prev.activePhase) {
          const spec = getBridgeScenarioSpec(next.activePhase);
          setRequest((reqPrev) => applyPhaseToBridgeRequest(reqPrev, next.activePhase));
          setShowWindRibbons(spec.showWindRibbons);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [director.autoCycle, motionPaused]);

  // Wave 15: Pause background WebGL loop while A4 Printable Inspection Dossier modal is open
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: printReportOpen } }));
    return () => {
      if (printReportOpen) {
        window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
      }
    };
  }, [printReportOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    const modOrder: readonly DrawerModuleKey[] = ['stress', 'faults', 'retrofit', 'diagrams', 'optimizer', 'export'];
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveStudioShortcut(e);
      if (action) {
        if (action.type === 'tab') {
          setDrawerCollapsed(false);
          setActiveModule(modOrder[action.index]);
        } else if (action.type === 'togglePause') {
          e.preventDefault();
          setMotionPaused((prev) => !prev);
        } else if (action.type === 'resetCamera') {
          setCameraPreset('FJORD_SPAN');
          setCameraResetToken((prev) => prev + 1);
        } else if (action.type === 'toggleLang') {
          setLocale((prev) => (prev === 'en' ? 'vi' : 'en'));
        } else if (action.type === 'toggleHelp') {
          setShortcutsOpen((prev) => !prev);
        } else if (action.type === 'closeHelp') {
          setShortcutsOpen(false);
          setPrintReportOpen(false);
        }
        return;
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '5') {
          setDrawerCollapsed(false);
          setActiveModule('optimizer');
        } else if (e.key === '6') {
          setDrawerCollapsed(false);
          setActiveModule('export');
        } else if (e.key === 'c' || e.key === 'C') {
          setCutawayEnabled((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateRequest = useCallback((patch: Partial<BridgeAnalysisRequest>) => {
    setRequest((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectLighting = useCallback((preset: LightingPreset) => {
    setLightingPreset(preset);
    setTimeOfDayHours(LIGHTING_PRESET_HOURS[preset]);
  }, []);

  const handleSelectScenarioPhase = useCallback((phase: BridgeScenarioPhaseId) => {
    const spec = getBridgeScenarioSpec(phase);
    setDirector((prev) => selectBridgePhase(prev, phase));
    setRequest((prev) => applyPhaseToBridgeRequest(prev, phase));
    setShowWindRibbons(spec.showWindRibbons);
  }, []);

  const handleToggleScenarioAutoCycle = useCallback(() => {
    setDirector((prev) => toggleBridgeAutoCycle(prev));
  }, []);

  const handleToggleCutaway = useCallback(() => {
    setCutawayEnabled((prev) => {
      const next = !prev;
      setCameraPreset(next ? 'BOX_CUTAWAY' : 'FJORD_SPAN');
      return next;
    });
  }, []);

  const handleToggleCableSnap = useCallback((cableIndex: number) => {
    setRequest((prev) => {
      const exists = prev.snappedCableIndices.includes(cableIndex);
      if (exists) {
        return {
          ...prev,
          snappedCableIndices: prev.snappedCableIndices.filter((c) => c !== cableIndex),
        };
      }
      if (prev.snappedCableIndices.length >= 6) return prev;
      return {
        ...prev,
        snappedCableIndices: [...prev.snappedCableIndices, cableIndex].sort((a, b) => a - b),
      };
    });
  }, []);

  const handlePick3DElement = useCallback(
    (el: PickedBridgeElement) => {
      setSelectedElementId(el.id);
      if (interactionTool === 'snap-cable' && el.kind === 'cable' && el.index !== undefined) {
        handleToggleCableSnap(el.index);
        return;
      }
      if (interactionTool === 'drop-convoy' && el.spanRatio !== undefined) {
        const clamped = Math.min(0.92, Math.max(0.08, Number(el.spanRatio.toFixed(2))));
        setRequest((prev) => ({
          ...prev,
          pointLoadMassTons: prev.pointLoadMassTons > 0 ? prev.pointLoadMassTons : 120,
          pointLoadPositionRatio: clamped,
        }));
        return;
      }
      if (el.kind === 'tmd') {
        setCutawayEnabled(true);
        setCameraPreset('BOX_CUTAWAY');
        setDrawerCollapsed(false);
        setActiveModule('retrofit');
      } else if (el.kind === 'cable' && el.index !== undefined) {
        // Direct click on cable in inspect mode focuses & opens faults drawer so user can immediately snap/inspect
        setDrawerCollapsed(false);
        setActiveModule('faults');
      }
    },
    [interactionTool, handleToggleCableSnap],
  );

  const handleSelectTreeElement = useCallback((id: string, worldPos?: readonly [number, number, number]) => {
    setSelectedElementId(id);
    if (worldPos) {
      setFocusTargetRequest({ worldPos, token: Date.now() });
    }
  }, []);

  const handleApplyPreset = useCallback((presetKey: keyof typeof SCENARIO_PRESETS) => {
    const p = SCENARIO_PRESETS[presetKey];
    setRequest((prev) => ({
      ...prev,
      windSpeedMs: p.windSpeedMs,
      truckConvoyCount: p.truckConvoyCount,
      truckMassTons: p.truckMassTons,
      tmdEnabled: p.tmdEnabled,
      tmdMassRatio: p.tmdMassRatio,
      snappedCableIndices: [...p.snappedCableIndices],
      pointLoadMassTons: p.pointLoadMassTons,
      pointLoadPositionRatio: p.pointLoadPositionRatio,
      seismicPgaG: p.seismicPgaG,
      cfrpRetrofit: p.cfrpRetrofit,
      cablePretensionFactor: p.cablePretensionFactor,
    }));
  }, []);

  const handleDownloadJson = useCallback(() => {
    const exp = exportEurocodeReport(request, 'json');
    triggerDownload(exp.filename, exp.payload, exp.contentType, false);
  }, [request]);

  const handleDownloadCsv = useCallback(() => {
    const exp = exportEurocodeReport(request, 'csv');
    triggerDownload(exp.filename, exp.payload, exp.contentType, true);
  }, [request]);

  const handleProbeLiveApi = useCallback(async () => {
    const res = await probeSameOriginApi();
    setApiMode(res.mode);
  }, []);

  const lightingButtons: readonly { id: LightingPreset; label: string }[] = [
    { id: 'daylight', label: t.lighting.daylight },
    { id: 'golden', label: t.lighting.golden },
    { id: 'storm', label: t.lighting.storm },
    { id: 'night', label: t.lighting.night },
  ];

  return (
    <div className="cae-app-shell">
      {/* Compact Top Structural Command Bar (<= 50px) */}
      <header className="cae-command-bar">
        <div className="cmd-brand">
          <div className="cmd-mark" aria-hidden="true">
            <svg viewBox="0 0 36 36" width="26" height="26">
              <rect x="1" y="1" width="34" height="34" rx="5" fill="#0f294a" stroke="#38bdf8" strokeWidth="1.6" />
              <path
                d="M4 26H32M11 8L6 26M11 8L16 26M25 8L20 26M25 8L30 26M11 10L25 22M25 10L11 22"
                stroke="#f8fafc"
                strokeWidth="1.7"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="cmd-titles">
            <h1 className="cmd-title">{t.appTitle}</h1>
            <span className="cmd-sub mono">{t.appCode}</span>
          </div>
        </div>

        {/* Diurnal Lighting / Weather Preset Switcher */}
        <div className="cmd-pill-group" role="group" aria-label="Nordic Fjord Lighting">
          {lightingButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              className={`cmd-pill ${lightingPreset === btn.id ? 'active' : ''}`}
              onClick={() => handleSelectLighting(btn.id)}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {/* Quick Section Cutaway & A/B Diff Triggers */}
        <div className="cmd-pill-group">
          <button
            type="button"
            className={`cmd-pill accent ${cutawayEnabled ? 'active' : ''}`}
            onClick={handleToggleCutaway}
          >
            {t.fieldModes.cutawayToggle}
          </button>
          <button
            type="button"
            className={`cmd-pill ${fieldMode === 'retrofit-diff' ? 'active' : ''}`}
            onClick={() => {
              setFieldMode((prev) => (prev === 'retrofit-diff' ? 'von-mises' : 'retrofit-diff'));
              setDrawerCollapsed(false);
              setActiveModule('retrofit');
            }}
          >
            {t.fieldModes.retrofitDiff}
          </button>
        </div>

        {/* Status, Engine Mode, Shortcuts & Bilingual Switch */}
        <div className="cmd-right-actions">
          <span className="cmd-mode-pill mono">
            {apiMode === 'live' ? t.engineBadgeLive : t.engineBadgeTwin}
          </span>
          <span className={`cmd-status-pill status-${analysis.status.toLowerCase()}`}>
            {t.statusLabels[analysis.status]}
          </span>
          <Suspense fallback={null}>
            <ProjectDocsDrawer locale={locale} />
          </Suspense>
          <button
            type="button"
            className={`cmd-util-btn ${shortcutsOpen ? 'active' : ''}`}
            onClick={() => setShortcutsOpen((prev) => !prev)}
            title="?"
          >
            {t.shortcuts.triggerLabel}
          </button>
          <div className="cmd-lang-switch" role="group" aria-label="Language">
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

      {/* Main Persistent CAE Workspace (Left Tree + Persistent 3D Stage + Right 6-Module Drawer) */}
      <main className="cae-workspace-grid">
        <Suspense fallback={<aside className="cae-tree-rail" />}>
          <StructuralElementTree
            collapsed={treeCollapsed}
            onToggleCollapse={() => setTreeCollapsed((prev) => !prev)}
            request={request}
            analysis={analysis}
            selectedElementId={selectedElementId}
            interactionTool={interactionTool}
            onSelectTool={setInteractionTool}
            onSelectElement={handleSelectTreeElement}
            onToggleCableSnap={handleToggleCableSnap}
            onFocusCutawayTmd={() => {
              setSelectedElementId('tmd-chamber');
              setCutawayEnabled(true);
              setCameraPreset('BOX_CUTAWAY');
              setDrawerCollapsed(false);
              setActiveModule('retrofit');
            }}
            t={t}
          />
        </Suspense>

        <div className="cae-center-column">
          <Suspense fallback={<div className="cae-viewport-loading mono">{t.viewport.loading3d}</div>}>
            <Bridge3DViewport
              request={request}
              analysis={analysis}
              cameraPreset={cameraPreset}
              lightingPreset={lightingPreset}
              timeOfDayHours={timeOfDayHours}
              fieldMode={fieldMode}
              cutawayEnabled={cutawayEnabled}
              cutawayStationRatio={cutawayStationRatio}
              showWindRibbons={showWindRibbons}
              transientTimeSec={transientTimeSec}
              transientPlaying={transientPlaying}
              motionPaused={motionPaused}
              selectedElementId={selectedElementId}
              interactionTool={interactionTool}
              scenarioPhase={director.activePhase}
              scenarioAutoCycle={director.autoCycle}
              cameraResetToken={cameraResetToken}
              focusTargetRequest={focusTargetRequest}
              onCameraPresetChange={(preset) => {
                setCameraPreset(preset);
                if (preset === 'BOX_CUTAWAY') setCutawayEnabled(true);
              }}
              onToggleMotionPaused={() => setMotionPaused((prev) => !prev)}
              onSelectScenarioPhase={handleSelectScenarioPhase}
              onToggleScenarioAutoCycle={handleToggleScenarioAutoCycle}
              onPickElement={handlePick3DElement}
              onClearFaultBadge={(kind) => {
                if (kind === 'cables') updateRequest({ snappedCableIndices: [] });
                else if (kind === 'convoy') updateRequest({ pointLoadMassTons: 0 });
                else if (kind === 'seismic') updateRequest({ seismicPgaG: 0 });
              }}
              t={t}
            />
          </Suspense>

          <Suspense fallback={null}>
            <TransientDock
              history={transientHistory}
              timeSec={transientTimeSec}
              playing={transientPlaying}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
              onTogglePlay={() => setTransientPlaying((prev) => !prev)}
              onTimeChange={(val) => {
                setTransientPlaying(false);
                setTransientTimeSec(val);
              }}
              t={t}
            />
          </Suspense>
        </div>

        <Suspense fallback={<aside className="cae-solver-drawer" />}>
          <SolverDrawer
            collapsed={drawerCollapsed}
            onToggleCollapse={() => setDrawerCollapsed((prev) => !prev)}
            activeModule={activeModule}
            onModuleChange={setActiveModule}
            request={request}
            analysis={analysis}
            transientHistory={transientHistory}
            fieldMode={fieldMode}
            cutawayEnabled={cutawayEnabled}
            cutawayStationRatio={cutawayStationRatio}
            showWindRibbons={showWindRibbons}
            apiMode={apiMode}
            onFieldModeChange={setFieldMode}
            onToggleCutaway={handleToggleCutaway}
            onCutawayStationChange={setCutawayStationRatio}
            onToggleWindRibbons={() => setShowWindRibbons((prev) => !prev)}
            onUpdateRequest={updateRequest}
            onApplyPreset={handleApplyPreset}
            onInjectSnapC12={() => handleToggleCableSnap(12)}
            onInjectConvoy120t={() => updateRequest({ pointLoadMassTons: 120, pointLoadPositionRatio: 0.5 })}
            onInjectSeismic045g={() => updateRequest({ seismicPgaG: 0.45 })}
            onInjectTyphoon65ms={() => updateRequest({ windSpeedMs: 65, tmdEnabled: false })}
            onClearFaults={() =>
              updateRequest({
                snappedCableIndices: [],
                pointLoadMassTons: 0,
                seismicPgaG: 0,
                windSpeedMs: 14,
              })
            }
            onProbeLiveApi={handleProbeLiveApi}
            onOpenPrintDossier={() => setPrintReportOpen(true)}
            onDownloadJson={handleDownloadJson}
            onDownloadCsv={handleDownloadCsv}
            t={t}
          />
        </Suspense>
      </main>

      {/* Branded A4 Print/PDF Inspection Dossier Modal */}
      {printReportOpen && (
        <Suspense fallback={null}>
          <PrintableInspectionReport
            request={request}
            analysis={analysis}
            onClose={() => setPrintReportOpen(false)}
            onDownloadJson={handleDownloadJson}
            onDownloadCsv={handleDownloadCsv}
            t={t}
          />
        </Suspense>
      )}

      {/* Keyboard Shortcuts Popover */}
      {shortcutsOpen && (
        <aside className="shortcut-popover" role="dialog" aria-label={t.shortcuts.title}>
          <div className="shortcut-popover-head">
            <span>{t.shortcuts.title}</span>
            <button type="button" className="cmd-util-btn" onClick={() => setShortcutsOpen(false)}>
              {t.shortcuts.closeLabel}
            </button>
          </div>
          <div className="shortcut-list">
            <div className="shortcut-row">
              <span>{t.shortcuts.modulesDesc}</span>
              <kbd className="kbd-chip mono">1-6</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.cutawayDesc}</span>
              <kbd className="kbd-chip mono">C</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.spaceDesc}</span>
              <kbd className="kbd-chip mono">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.resetDesc}</span>
              <kbd className="kbd-chip mono">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.langDesc}</span>
              <kbd className="kbd-chip mono">L</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcuts.helpDesc}</span>
              <kbd className="kbd-chip mono">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
