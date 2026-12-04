import { useMemo } from 'react';
import {
  getDamperCatalog,
  runFlutterSweep,
  type BridgeAnalysisRequest,
  type BridgeAnalysisResponse,
} from '../engine/structuralFea';
import type { TranslationBundle } from '../i18n/translations';

interface FlutterTmdTabProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  onApplyTmdPreset: (massRatio: number) => void;
  t: TranslationBundle;
}

export default function FlutterTmdTab({
  request,
  analysis,
  onApplyTmdPreset,
  t,
}: FlutterTmdTabProps) {
  const sweep = useMemo(() => runFlutterSweep(request, 68, 2), [request]);
  const dampers = useMemo(
    () => getDamperCatalog(request.mainSpanM, request.windSpeedMs),
    [request.mainSpanM, request.windSpeedMs],
  );

  const chartW = 780;
  const chartH = 290;
  const padL = 56;
  const padR = 26;
  const padT = 24;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxWindAxis = 68;
  const maxTwistAxis = 30;

  const toX = (w: number) => padL + (Math.min(maxWindAxis, w) / maxWindAxis) * plotW;
  const toY = (deg: number) => padT + plotH - (Math.min(maxTwistAxis, deg) / maxTwistAxis) * plotH;

  const uncPolyline = sweep.points
    .map((p) => `${toX(p.windSpeedMs).toFixed(1)},${toY(p.uncontrolledTwistDeg).toFixed(1)}`)
    .join(' ');
  const tmdPolyline = sweep.points
    .map((p) => `${toX(p.windSpeedMs).toFixed(1)},${toY(p.tmdTwistDeg).toFixed(1)}`)
    .join(' ');

  const lockInMinX = toX(Math.max(0, sweep.vortexLockInVelocityMs * 0.82));
  const lockInMaxX = toX(Math.min(maxWindAxis, sweep.vortexLockInVelocityMs * 1.18));
  const critX = toX(sweep.criticalFlutterVelocityMs);
  const tmdCritX = toX(sweep.tmdCriticalFlutterVelocityMs);
  const activeX = toX(request.windSpeedMs);
  const activeUncY = toY(analysis.uncontrolledTwistDeg);
  const activeTmdY = toY(analysis.uncontrolledTwistDeg * (1 - sweep.nominalAttenuationPct / 100));

  const maxFreqScale = Math.max(2.0, analysis.strouhalVortexFreqHz * 1.15);

  return (
    <div className="tab-grid-stack">
      <div className="charts-two-col">
        <article className="bp-card chart-card">
          <div className="card-head-row">
            <div>
              <h3 className="card-title">{t.flutterTab.sweepTitle}</h3>
              <p className="card-subtitle">{t.flutterTab.sweepSub}</p>
            </div>
          </div>
          <div className="chart-legend-row">
            <span className="chart-key"><i className="key-line key-red" />{t.flutterTab.uncontrolledCurve}</span>
            <span className="chart-key"><i className="key-line key-steel" />{t.flutterTab.tmdCurve} (-{sweep.nominalAttenuationPct.toFixed(0)}%)</span>
            <span className="chart-key"><i className="key-box key-amber-band" />{t.flutterTab.vortexLockInZone}</span>
          </div>
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="analytical-svg" role="img" aria-label={t.flutterTab.sweepTitle}>
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

            {/* Strouhal Vortex Lock-In Band */}
            <rect
              x={lockInMinX}
              y={padT}
              width={Math.max(8, lockInMaxX - lockInMinX)}
              height={plotH}
              fill="rgba(217, 119, 6, 0.14)"
            />

            {[5, 10, 15, 20, 25].map((deg) => {
              const gy = toY(deg);
              return (
                <g key={deg}>
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={gy + 4} textAnchor="end" className="svg-axis-label">{deg}</text>
                </g>
              );
            })}

            {/* Uncontrolled & TMD Critical Flutter Velocity Lines */}
            <line x1={critX} y1={padT} x2={critX} y2={padT + plotH} stroke="#DC2626" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={critX - 4} y={padT + 14} textAnchor="end" className="svg-callout-red">
              U_crit {sweep.criticalFlutterVelocityMs.toFixed(1)} m/s
            </text>

            <line x1={tmdCritX} y1={padT} x2={tmdCritX} y2={padT + plotH} stroke="#0369A1" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={Math.min(padL + plotW - 4, tmdCritX - 4)} y={padT + 30} textAnchor="end" className="svg-callout-steel">
              TMD {sweep.tmdCriticalFlutterVelocityMs.toFixed(1)} m/s
            </text>

            {/* Current Wind Vertical Line */}
            <line x1={activeX} y1={padT} x2={activeX} y2={padT + plotH} stroke="#1E3A8A" strokeWidth="1.2" strokeDasharray="2 2" />

            <polyline points={uncPolyline} fill="none" stroke="#DC2626" strokeWidth="2.8" />
            <polyline points={tmdPolyline} fill="none" stroke="#0369A1" strokeWidth="2.8" />

            {/* Delta Attenuation Bracket at Active Wind Speed */}
            <line x1={activeX} y1={activeUncY} x2={activeX} y2={activeTmdY} stroke="#1E3A8A" strokeWidth="2" />
            <circle cx={activeX} cy={activeUncY} r="4.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx={activeX} cy={activeTmdY} r="4.5" fill="#0369A1" stroke="#FFFFFF" strokeWidth="1.4" />

            {[0, 12, 24, 36, 48, 60, 68].map((w) => (
              <text key={w} x={toX(w)} y={chartH - 12} textAnchor="middle" className="svg-axis-label">
                {w} m/s
              </text>
            ))}
            <text x={padL - 8} y={padT - 6} textAnchor="end" className="svg-axis-unit">deg</text>
          </svg>
        </article>

        <article className="bp-card chart-card">
          <h3 className="card-title">{t.flutterTab.strouhalTitle}</h3>
          <p className="card-subtitle">{t.flutterTab.strouhalSub}</p>

          <div className="freq-bars">
            {[
              { label: t.flutterTab.verticalMode, val: analysis.verticalBendingFreqHz, color: '#1E3A8A' },
              { label: t.flutterTab.torsionalMode, val: analysis.torsionalFlutterFreqHz, color: '#D97706' },
              { label: 'Den Hartog f_tmd', val: analysis.tmdTunedFreqHz, color: '#0369A1' },
              { label: t.flutterTab.strouhalFreq, val: analysis.strouhalVortexFreqHz, color: '#DC2626' },
            ].map((bar) => (
              <div key={bar.label} className="freq-bar-row">
                <div className="freq-bar-meta">
                  <span>{bar.label}</span>
                  <strong className="mono">{bar.val.toFixed(4)} Hz</strong>
                </div>
                <div className="freq-track">
                  <div
                    className="freq-fill"
                    style={{
                      width: `${Math.min(100, (bar.val / maxFreqScale) * 100).toFixed(1)}%`,
                      backgroundColor: bar.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="strouhal-formula-box">
            <div className="mono">f_s = St * U / D = 0.12 * {request.windSpeedMs.toFixed(1)} / {request.deckDepthM.toFixed(1)} = {analysis.strouhalVortexFreqHz.toFixed(3)} Hz</div>
            <div className="mono">{t.flutterTab.lockInSpeed}: U_v = f_t * D / St = {analysis.vortexLockInVelocityMs.toFixed(2)} m/s</div>
            <div className="mono">TMD Mass: {analysis.tmdActiveMassTons.toFixed(1)} t | zeta_opt = {(analysis.tmdOptimalDampingRatio * 100).toFixed(2)}%</div>
          </div>
        </article>
      </div>

      <article className="bp-card table-card">
        <div className="card-head-row">
          <div>
            <h3 className="card-title">{t.flutterTab.damperMatrixTitle}</h3>
            <p className="card-subtitle">{t.flutterTab.damperMatrixSub}</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="bp-table">
            <thead>
              <tr>
                <th>{t.flutterTab.colPreset}</th>
                <th>{t.flutterTab.colMassRatio}</th>
                <th>{t.flutterTab.colTunedFreq}</th>
                <th>{t.flutterTab.colOptDamping}</th>
                <th>{t.flutterTab.colActiveMass}</th>
                <th>{t.flutterTab.colAttenuation}</th>
                <th>{t.flutterTab.colTwist}</th>
                <th>{t.flutterTab.colFos}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {dampers.presets.map((preset) => {
                const isSelected = request.tmdEnabled && Math.abs(request.tmdMassRatio - preset.massRatio) < 0.001;
                return (
                  <tr key={preset.id} className={isSelected ? 'row-highlighted' : ''}>
                    <td>{preset.name}</td>
                    <td className="mono">{(preset.massRatio * 100).toFixed(1)}%</td>
                    <td className="mono">{preset.tunedFreqHz.toFixed(4)} Hz</td>
                    <td className="mono">{(preset.optimalDampingRatio * 100).toFixed(2)}%</td>
                    <td className="mono">{preset.activeMassTons.toFixed(0)} t</td>
                    <td className="mono strong-steel">-{preset.attenuationPct.toFixed(1)}%</td>
                    <td className="mono">{preset.resultingTwistDeg.toFixed(2)} deg</td>
                    <td className="mono">{preset.resultingMinFoS.toFixed(2)}</td>
                    <td>
                      <button
                        type="button"
                        className={`preset-apply-btn ${isSelected ? 'active' : ''}`}
                        onClick={() => onApplyTmdPreset(preset.massRatio)}
                      >
                        {isSelected ? t.flutterTab.activeLabel : t.flutterTab.applyPreset}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
