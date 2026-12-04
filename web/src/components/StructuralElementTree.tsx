import { useState } from 'react';
import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from '../engine/structuralFea';
import type { InteractionTool } from './Bridge3DViewport';
import type { TranslationBundle } from '../i18n/translations';

interface StructuralElementTreeProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  selectedElementId: string | null;
  interactionTool: InteractionTool;
  onSelectTool: (tool: InteractionTool) => void;
  onSelectElement: (id: string, worldPos?: readonly [number, number, number]) => void;
  onToggleCableSnap: (cableIndex: number) => void;
  onFocusCutawayTmd: () => void;
  t: TranslationBundle;
}

export default function StructuralElementTree({
  collapsed,
  onToggleCollapse,
  request,
  analysis,
  selectedElementId,
  interactionTool,
  onSelectTool,
  onSelectElement,
  onToggleCableSnap,
  onFocusCutawayTmd,
  t,
}: StructuralElementTreeProps) {
  const [cablesOpen, setCablesOpen] = useState(true);

  if (collapsed) {
    return (
      <aside className="cae-tree-rail collapsed" aria-label={t.tree.title}>
        <button
          type="button"
          className="rail-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={t.tree.expand}
          title={t.tree.expand}
        >
          &gt;
        </button>
        <span className="rail-vertical-label mono">{t.tree.title}</span>
      </aside>
    );
  }

  const tools: readonly { id: InteractionTool; label: string }[] = [
    { id: 'inspect', label: t.tree.toolInspect },
    { id: 'snap-cable', label: t.tree.toolSnapCable },
    { id: 'drop-convoy', label: t.tree.toolDropConvoy },
    { id: 'measure', label: t.tree.toolMeasure },
  ];

  const snappedCount = request.snappedCableIndices.length;

  return (
    <aside className="cae-tree-rail" aria-label={t.tree.title}>
      <div className="rail-top-head">
        <span className="rail-heading">{t.tree.title}</span>
        <button
          type="button"
          className="rail-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={t.tree.collapse}
          title={t.tree.collapse}
        >
          &lt;
        </button>
      </div>

      {/* Direct 3D Click Tool Mode */}
      <div className="tree-tool-block">
        <span className="mini-section-label">{t.tree.clickToolLabel}</span>
        <div className="tree-tool-grid" role="group" aria-label={t.tree.clickToolLabel}>
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={`tool-mode-btn ${interactionTool === tool.id ? 'active' : ''}`}
              onClick={() => onSelectTool(tool.id)}
            >
              {tool.label}
            </button>
          ))}
        </div>
      </div>

      {/* Structural Assembly Hierarchy */}
      <div className="tree-scroll-area">
        <button
          type="button"
          className={`tree-node-btn ${selectedElementId === 'pylon-north' ? 'selected' : ''}`}
          onClick={() => onSelectElement('pylon-north', [-46, 36, 0])}
        >
          <span className="node-tag mono">P-N</span>
          <span className="node-name">{t.tree.northPylon}</span>
          <span className="node-meta mono">{(analysis.towerAxialCompressionKn / 2000).toFixed(0)} MN</span>
        </button>

        <button
          type="button"
          className={`tree-node-btn ${selectedElementId === 'pylon-south' ? 'selected' : ''}`}
          onClick={() => onSelectElement('pylon-south', [46, 36, 0])}
        >
          <span className="node-tag mono">P-S</span>
          <span className="node-name">{t.tree.southPylon}</span>
          <span className="node-meta mono">{(analysis.towerAxialCompressionKn / 2000).toFixed(0)} MN</span>
        </button>

        <button
          type="button"
          className={`tree-node-btn ${selectedElementId?.startsWith('deck-seg') ? 'selected' : ''}`}
          onClick={() => onSelectElement('deck-seg-14', [0, 14.5, 0])}
        >
          <span className="node-tag mono">BOX</span>
          <span className="node-name">{t.tree.mainSpanDeck}</span>
          <span className="node-meta mono">{analysis.maxVonMisesMpa.toFixed(0)} MPa</span>
        </button>

        <button
          type="button"
          className={`tree-node-btn ${selectedElementId === 'tmd-chamber' ? 'selected' : ''}`}
          onClick={onFocusCutawayTmd}
        >
          <span className={`node-tag mono ${request.tmdEnabled ? 'ok' : 'warn'}`}>TMD</span>
          <span className="node-name">{t.tree.tmdAssembly}</span>
          <span className="node-meta mono">{request.tmdEnabled ? `-${analysis.tmdAttenuationPct.toFixed(0)}%` : 'OFF'}</span>
        </button>

        <button
          type="button"
          className={`tree-node-btn ${selectedElementId?.startsWith('bearing') ? 'selected' : ''}`}
          onClick={() => onSelectElement('bearing-north', [-46, 13.5, 0])}
        >
          <span className={`node-tag mono ${request.seismicPgaG > 0.25 ? 'crit' : ''}`}>LRB</span>
          <span className="node-name">{t.tree.seismicBearings}</span>
          <span className="node-meta mono">{analysis.seismicBearingDemandMm.toFixed(0)} mm</span>
        </button>

        {/* Expandable 24 Stay Cables C1-C24 Array */}
        <div className="tree-group-block">
          <button
            type="button"
            className="tree-group-head"
            onClick={() => setCablesOpen((prev) => !prev)}
            aria-expanded={cablesOpen}
          >
            <span>{cablesOpen ? 'v' : '>'} {t.tree.stayCables}</span>
            <span className={`mono ${snappedCount > 0 ? 'text-crit' : 'text-muted'}`}>
              {snappedCount > 0 ? `${snappedCount} ${t.tree.snappedBadge}` : `${analysis.peakCableUtilizationPct.toFixed(0)}%`}
            </span>
          </button>

          {cablesOpen && (
            <div className="tree-cable-list">
              {analysis.stayCables.map((cable) => {
                const isSel = selectedElementId === `cable-${cable.index}`;
                const wx = -46 + cable.spanPositionRatio * 92;
                return (
                  <div
                    key={cable.code}
                    className={`tree-cable-row ${isSel ? 'selected' : ''} state-${cable.state.toLowerCase()}`}
                  >
                    <button
                      type="button"
                      className="cable-select-btn"
                      onClick={() => onSelectElement(`cable-${cable.index}`, [wx, 24, 0])}
                    >
                      <span className="mono cable-code">{cable.code}</span>
                      <span className="cable-bar-track">
                        <span
                          className={`cable-bar-fill state-${cable.state.toLowerCase()}`}
                          style={{ width: `${Math.min(100, cable.utilizationPct * 1.4)}%` }}
                        />
                      </span>
                      <span className="mono cable-pct">
                        {cable.snapped ? '0%' : `${cable.utilizationPct.toFixed(0)}%`}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`cable-snap-mini ${cable.snapped ? 'repair' : 'snap'}`}
                      onClick={() => onToggleCableSnap(cable.index)}
                      title={cable.snapped ? t.tree.repairAction : t.tree.snapAction}
                    >
                      {cable.snapped ? t.tree.repairAction : t.tree.snapAction}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
