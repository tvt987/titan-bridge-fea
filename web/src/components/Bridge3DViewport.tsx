import { useEffect, useRef, useState } from 'react';
import {
  FjordBridge3DEngine,
  type BridgeSceneState,
  type CameraPreset,
  type FieldOverlayMode,
  type InteractionTool,
  type LightingPreset,
  type PickedBridgeElement,
  type StageHudSnapshot,
} from '../engine/fjordBridge3dEngine';
import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from '../engine/structuralFea';
import type { BridgeScenarioPhaseId } from '../engine/bridgeActivityDirector';
import type { TranslationBundle } from '../i18n/translations';

export type { CameraPreset, LightingPreset, FieldOverlayMode, InteractionTool, PickedBridgeElement };

interface Bridge3DViewportProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  cameraPreset: CameraPreset;
  lightingPreset: LightingPreset;
  timeOfDayHours: number;
  fieldMode: FieldOverlayMode;
  cutawayEnabled: boolean;
  cutawayStationRatio: number;
  showWindRibbons: boolean;
  transientTimeSec: number;
  transientPlaying: boolean;
  motionPaused: boolean;
  selectedElementId: string | null;
  interactionTool: InteractionTool;
  scenarioPhase: BridgeScenarioPhaseId;
  scenarioAutoCycle: boolean;
  tourActive: boolean;
  tourStopIndex: number;
  soundEnabled: boolean;
  cameraResetToken: number;
  focusTargetRequest: { worldPos: readonly [number, number, number]; token: number } | null;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onToggleMotionPaused: () => void;
  onToggleTour: () => void;
  onTourStopChange: (stopIndex: number) => void;
  onTourInterrupted: () => void;
  onToggleSound: () => void;
  onSelectScenarioPhase: (phase: BridgeScenarioPhaseId) => void;
  onToggleScenarioAutoCycle: () => void;
  onPickElement: (el: PickedBridgeElement) => void;
  onClearFaultBadge: (kind: 'cables' | 'convoy' | 'seismic') => void;
  t: TranslationBundle;
}

export default function Bridge3DViewport({
  request,
  analysis,
  cameraPreset,
  lightingPreset,
  timeOfDayHours,
  fieldMode,
  cutawayEnabled,
  cutawayStationRatio,
  showWindRibbons,
  transientTimeSec,
  transientPlaying,
  motionPaused,
  selectedElementId,
  interactionTool,
  scenarioPhase,
  scenarioAutoCycle,
  tourActive,
  tourStopIndex,
  soundEnabled,
  cameraResetToken,
  focusTargetRequest,
  onCameraPresetChange,
  onToggleMotionPaused,
  onToggleTour,
  onTourStopChange,
  onTourInterrupted,
  onToggleSound,
  onSelectScenarioPhase,
  onToggleScenarioAutoCycle,
  onPickElement,
  onClearFaultBadge,
  t,
}: Bridge3DViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FjordBridge3DEngine | null>(null);
  const onPickRef = useRef(onPickElement);
  onPickRef.current = onPickElement;
  const onTourStopRef = useRef(onTourStopChange);
  onTourStopRef.current = onTourStopChange;
  const onTourInterruptedRef = useRef(onTourInterrupted);
  onTourInterruptedRef.current = onTourInterrupted;

  const [webglFailed, setWebglFailed] = useState(false);
  const [hoveredElement, setHoveredElement] = useState<PickedBridgeElement | null>(null);
  const [hud, setHud] = useState<StageHudSnapshot>({
    fps: 60,
    renderTier: 'high-gpu',
    activeTriangles: 0,
    drawCalls: 0,
    calloutPins: [],
    measurements: [],
  });

  const initialStateRef = useRef<BridgeSceneState>({
    request,
    analysis,
    cameraPreset,
    lightingPreset,
    timeOfDayHours,
    fieldMode,
    cutawayEnabled,
    cutawayStationRatio,
    showWindRibbons,
    transientTimeSec,
    transientPlaying,
    motionPaused,
    selectedElementId,
    interactionTool,
    scenarioPhase,
    tourActive,
  });

  // Mount persistent WebGL2 Fjord Bridge Engine ONCE (never unmounts across tool/drawer switches!)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let engine: FjordBridge3DEngine | null = null;
    try {
      host.replaceChildren();
      engine = new FjordBridge3DEngine(
        host,
        {
          ...initialStateRef.current,
          motionPaused: initialStateRef.current.motionPaused || prefersReducedMotion,
        },
        {
          onPickElement: (el) => onPickRef.current(el),
          onHoverElement: (el) => setHoveredElement(el),
          onHudUpdate: (snap) => setHud(snap),
          onTourStopChange: (idx) => onTourStopRef.current(idx),
          onTourInterrupted: () => onTourInterruptedRef.current(),
        },
      );
      engineRef.current = engine;
    } catch {
      setWebglFailed(true);
    }

    return () => {
      if (engine) {
        engine.dispose();
      }
      engineRef.current = null;
      host.replaceChildren();
    };
  }, []);

  // Push live state into persistent 3D engine without re-creating renderer
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.updateState({
      request,
      analysis,
      cameraPreset,
      lightingPreset,
      timeOfDayHours,
      fieldMode,
      cutawayEnabled,
      cutawayStationRatio,
      showWindRibbons,
      transientTimeSec,
      transientPlaying,
      motionPaused,
      selectedElementId,
      interactionTool,
      scenarioPhase,
      tourActive,
    });
  }, [
    request,
    analysis,
    cameraPreset,
    lightingPreset,
    timeOfDayHours,
    fieldMode,
    cutawayEnabled,
    cutawayStationRatio,
    showWindRibbons,
    transientTimeSec,
    transientPlaying,
    motionPaused,
    selectedElementId,
    interactionTool,
    scenarioPhase,
    tourActive,
  ]);

  // Explicit camera reset token
  useEffect(() => {
    if (cameraResetToken > 0 && engineRef.current) {
      engineRef.current.flyToCameraPreset('FJORD_SPAN');
    }
  }, [cameraResetToken]);

  // Tree element camera focus
  useEffect(() => {
    if (focusTargetRequest && engineRef.current) {
      engineRef.current.focusWorldPoint(focusTargetRequest.worldPos);
    }
  }, [focusTargetRequest]);

  const camButtons: readonly { id: CameraPreset; label: string }[] = [
    { id: 'FJORD_SPAN', label: t.viewport.camFjordSpan },
    { id: 'PYLON_CROWN', label: t.viewport.camPylonCrown },
    { id: 'DECK_ROADWAY', label: t.viewport.camDeckRoadway },
    { id: 'BOX_CUTAWAY', label: t.viewport.camBoxCutaway },
    { id: 'SHIP_CHANNEL', label: t.viewport.camShipChannel },
  ];

  const scenarioButtons: readonly { id: BridgeScenarioPhaseId; label: string; desc: string }[] = [
    { id: 'ambient', label: t.livingWorld.phaseAmbient, desc: t.livingWorld.descAmbient },
    { id: 'heavy-convoy', label: t.livingWorld.phaseHeavyConvoy, desc: t.livingWorld.descHeavyConvoy },
    { id: 'storm-gust', label: t.livingWorld.phaseStormGust, desc: t.livingWorld.descStormGust },
    { id: 'drone-scan', label: t.livingWorld.phaseDroneScan, desc: t.livingWorld.descDroneScan },
  ];
  const activeScenarioDesc =
    scenarioButtons.find((item) => item.id === scenarioPhase)?.desc ?? t.livingWorld.descAmbient;

  const tourStopLabels: readonly string[] = [
    t.viewport.tourStopTower,
    t.viewport.tourStopConvoy,
    t.viewport.tourStopFlutter,
    t.viewport.tourStopPanorama,
  ];
  const activeTourLabel = tourStopLabels[tourStopIndex] ?? tourStopLabels[0];

  const toolHint =
    interactionTool === 'snap-cable'
      ? t.viewport.hintSnap
      : interactionTool === 'drop-convoy'
        ? t.viewport.hintConvoy
        : interactionTool === 'measure'
          ? t.viewport.hintMeasure
          : t.viewport.hintInspect;

  const stressRatioPct = Math.min(140, (analysis.maxVonMisesMpa / request.steelYieldMpa) * 100);

  return (
    <section className="cae-viewport-shell" aria-label="Persistent 3D Nordic Fjord Bridge Viewport">
      {!webglFailed ? (
        <div ref={hostRef} className="cae-canvas-host" data-testid="bridge-3d-canvas-host" />
      ) : (
        <div className="cae-fallback-box">
          <svg
            className="fallback-bridge-svg"
            viewBox="0 0 900 420"
            role="img"
            aria-label={t.viewport.webglFallbackTitle}
          >
            <defs>
              <linearGradient id="fjordSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#124894" />
                <stop offset="58%" stopColor="#4c92d8" />
                <stop offset="100%" stopColor="#c2e2f7" />
              </linearGradient>
              <linearGradient id="fjordSea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0d5f72" />
                <stop offset="100%" stopColor="#062847" />
              </linearGradient>
            </defs>
            <rect width="900" height="270" fill="url(#fjordSky)" />
            <rect y="270" width="900" height="150" fill="url(#fjordSea)" />
            <polygon points="0,275 0,145 110,185 170,275" fill="#2c3a47" />
            <polygon points="900,275 900,140 790,180 730,275" fill="#2c3a47" />
            <line x1="80" y1="215" x2="820" y2="215" stroke="#38bdf8" strokeWidth="7" />
            <polygon points="245,275 268,75 292,275" fill="none" stroke="#e2e8f0" strokeWidth="7" />
            <polygon points="608,275 632,75 655,275" fill="none" stroke="#e2e8f0" strokeWidth="7" />
          </svg>
          <p className="fallback-caption">{t.viewport.webglFallbackNote}</p>
        </div>
      )}

      {/* Top-Left Frosted Live Telemetry Strip */}
      <div className="hud-telemetry-strip">
        <div className={`hud-metric ${stressRatioPct >= 80 ? 'crit' : stressRatioPct >= 60 ? 'warn' : ''}`}>
          <span className="hud-metric-label">{t.kpis.vonMises}</span>
          <strong className="mono">{analysis.maxVonMisesMpa.toFixed(1)} MPa</strong>
        </div>
        <div className={`hud-metric ${analysis.activeTwistDeg >= 8 ? 'crit' : analysis.activeTwistDeg >= 3.5 ? 'warn' : ''}`}>
          <span className="hud-metric-label">{t.kpis.flutterTwist}</span>
          <strong className="mono">{analysis.activeTwistDeg.toFixed(2)} deg</strong>
        </div>
        <div className="hud-metric">
          <span className="hud-metric-label">{t.kpis.deflection}</span>
          <strong className="mono">{analysis.maxVerticalDeflectionM.toFixed(2)} m</strong>
        </div>
        <div className={`hud-metric ${analysis.minFactorOfSafety < 1.25 ? 'crit' : analysis.minFactorOfSafety < 1.5 ? 'warn' : 'safe'}`}>
          <span className="hud-metric-label">{t.kpis.factorOfSafety}</span>
          <strong className="mono">{analysis.minFactorOfSafety.toFixed(2)}x</strong>
        </div>
      </div>

      {/* Active Fault & Retrofit Chips */}
      <div className="hud-chip-row">
        <span className="hud-chip neutral mono">U = {request.windSpeedMs.toFixed(0)} m/s</span>
        {request.tmdEnabled && <span className="hud-chip safe mono">TMD -{analysis.tmdAttenuationPct.toFixed(0)}%</span>}
        {request.cfrpRetrofit && <span className="hud-chip safe mono">CFRP +{analysis.cfrpStressReductionPct.toFixed(0)}%</span>}
        {request.snappedCableIndices.length > 0 && (
          <button
            type="button"
            className="hud-chip crit mono"
            onClick={() => onClearFaultBadge('cables')}
          >
            {request.snappedCableIndices.map((i) => `C${i}`).join(',')} SNAPPED [x]
          </button>
        )}
        {request.pointLoadMassTons > 0 && (
          <button
            type="button"
            className="hud-chip warn mono"
            onClick={() => onClearFaultBadge('convoy')}
          >
            {request.pointLoadMassTons.toFixed(0)}t @ {Math.round(request.pointLoadPositionRatio * request.mainSpanM)}m [x]
          </button>
        )}
        {request.seismicPgaG > 0 && (
          <button
            type="button"
            className="hud-chip crit mono"
            onClick={() => onClearFaultBadge('seismic')}
          >
            {request.seismicPgaG.toFixed(2)}g SEISMIC [x]
          </button>
        )}
      </div>

      {/* Top-Right Compact Camera Preset, Guided Tour & Procedural Sound Bar */}
      <div className="hud-camera-bar" role="group" aria-label="3D Camera Views">
        {camButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            className={`hud-cam-btn ${!tourActive && cameraPreset === btn.id ? 'active' : ''}`}
            onClick={() => onCameraPresetChange(btn.id)}
          >
            {btn.label}
          </button>
        ))}
        <button
          type="button"
          className={`hud-cam-btn hud-tour-pill ${tourActive ? 'active' : ''}`}
          data-testid="bridge-tour-btn"
          aria-pressed={tourActive}
          title={tourActive ? t.viewport.tourStop : activeTourLabel}
          onClick={onToggleTour}
        >
          <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <polygon points="6.6,5.2 11.4,8 6.6,10.8" fill="currentColor" />
          </svg>
          <span>{tourActive ? `${t.viewport.tourStart} ${tourStopIndex + 1}/4` : t.viewport.tourStart}</span>
        </button>
        <button
          type="button"
          className={`hud-cam-btn hud-sound-pill ${soundEnabled ? 'active' : ''}`}
          data-testid="bridge-sound-btn"
          aria-pressed={soundEnabled}
          onClick={onToggleSound}
        >
          <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
            <path
              d="M2.5 6h2.6l3.2-2.7v9.4L5.1 10H2.5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {soundEnabled ? (
              <path
                d="M10.8 5.4a3.4 3.4 0 0 1 0 5.2M12.6 3.7a5.6 5.6 0 0 1 0 8.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M10.8 6l3 4m0-4l-3 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            )}
          </svg>
          <span>{soundEnabled ? t.viewport.soundOn : t.viewport.soundOff}</span>
        </button>
        <button
          type="button"
          className="hud-cam-btn"
          onClick={() => {
            onCameraPresetChange('FJORD_SPAN');
            engineRef.current?.flyToCameraPreset('FJORD_SPAN');
          }}
        >
          {t.viewport.resetView}
        </button>
        <button type="button" className="hud-cam-btn" onClick={onToggleMotionPaused}>
          {motionPaused ? t.viewport.resumeMotion : t.viewport.pauseMotion}
        </button>
      </div>

      {/* Guided Cinematic Tour Active Stop Banner */}
      {tourActive && (
        <div className="hud-tour-banner" data-testid="bridge-tour-banner" role="status">
          <span className="tour-live-dot" aria-hidden="true" />
          <span className="tour-stop-code mono">0{tourStopIndex + 1}/04</span>
          <span className="tour-stop-name">{activeTourLabel}</span>
          <div className="tour-stop-pips" role="group" aria-label={t.viewport.tourStart}>
            {tourStopLabels.map((label, idx) => (
              <button
                key={label}
                type="button"
                className={`tour-pip-btn mono ${tourStopIndex === idx ? 'active' : ''}`}
                aria-label={label}
                title={label}
                onClick={() => engineRef.current?.jumpGuidedTourStop(idx)}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Projected Hover-Only Precision Callout Pins (Zero Overlapping Label Soup) */}
      <div className="hud-callout-layer" aria-hidden="true">
        {hud.calloutPins.map((pin) => (
          <div
            key={pin.id}
            className={`hud-callout-pin role-${pin.role}`}
            style={{ transform: `translate3d(${Math.round(pin.cardX)}px, ${Math.round(pin.cardY)}px, 0)` }}
          >
            <div className="hud-callout-title">{pin.title}</div>
            {pin.subtitle && <div className="hud-callout-sub mono">{pin.subtitle}</div>}
          </div>
        ))}
        {hoveredElement && !hud.calloutPins.some((p) => p.id === hoveredElement.id) && (
          <div className="hud-hover-toast mono">{hoveredElement.label}</div>
        )}
        {hud.measurements.length > 0 && (
          <svg className="hud-ruler-svg">
            {hud.measurements
              .filter((m) => m.visible)
              .map((m) => (
                <g key={m.id}>
                  <line
                    x1={m.start2D.x}
                    y1={m.start2D.y}
                    x2={m.end2D.x}
                    y2={m.end2D.y}
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <circle cx={m.start2D.x} cy={m.start2D.y} r="4" fill="#f59e0b" />
                  <circle cx={m.end2D.x} cy={m.end2D.y} r="4" fill="#f59e0b" />
                  <text
                    x={m.midpoint2D[0]}
                    y={m.midpoint2D[1] - 8}
                    fill="#fef3c7"
                    fontSize="11"
                    textAnchor="middle"
                  >
                    {(m.lengthMeters * (request.mainSpanM / 92)).toFixed(1)} m
                  </text>
                </g>
              ))}
          </svg>
        )}
      </div>

      {/* Unified Zero-Overlap Bottom Viewport Dock (Legend | Live Structural Scenario Bar | Runtime) */}
      <div className="hud-bottom-dock">
        <div className="hud-bottom-left">
          <div className="hud-legend-bar">
            <div className="hud-legend-gradient" />
            <div className="hud-legend-labels mono">
              <span>{t.viewport.legendLow}</span>
              <span>{t.viewport.legendYieldWarn} ({Math.round(request.steelYieldMpa * 0.8)} MPa)</span>
              <span>{request.steelYieldMpa} MPa</span>
            </div>
          </div>
          <div className="hud-tool-hint">
            <span>{toolHint}</span>
            {hud.measurements.length > 0 && (
              <button
                type="button"
                className="hud-inline-clear"
                onClick={() => engineRef.current?.clearMeasurements()}
              >
                {t.viewport.clearRuler}
              </button>
            )}
          </div>
        </div>

        <div className="hud-scenario-dock" role="group" aria-label={t.livingWorld.barLabel}>
          <div className="hud-scenario-caption">
            <span className={`scenario-live-dot phase-${scenarioPhase}`} aria-hidden="true" />
            <span className="scenario-caption-text">{activeScenarioDesc}</span>
          </div>
          <div className="hud-scenario-bar">
            {scenarioButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                className={`hud-scenario-btn phase-${btn.id} ${scenarioPhase === btn.id ? 'active' : ''}`}
                aria-pressed={scenarioPhase === btn.id}
                title={btn.desc}
                onClick={() => onSelectScenarioPhase(btn.id)}
              >
                {btn.label}
              </button>
            ))}
            <span className="scenario-sep" aria-hidden="true" />
            <button
              type="button"
              className={`hud-scenario-btn auto-btn ${scenarioAutoCycle ? 'active' : ''}`}
              aria-pressed={scenarioAutoCycle}
              onClick={onToggleScenarioAutoCycle}
            >
              <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true">
                <path
                  d="M13.2 7.2A5.2 5.2 0 1 0 12 11.4M13.2 3.8v3.4H9.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{t.livingWorld.autoCycle}</span>
            </button>
          </div>
        </div>

        <div className="hud-runtime-pill mono">
          <span>{Math.round(hud.fps)} FPS</span>
          <span>|</span>
          <span>{hud.renderTier === 'high-gpu' ? 'GPU' : 'SW-PARITY'}</span>
          {hud.activeTriangles > 0 && (
            <>
              <span>|</span>
              <span>{(hud.activeTriangles / 1000).toFixed(1)}k tris</span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
