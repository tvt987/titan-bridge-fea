import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from '../engine/structuralFea';
import type { TranslationBundle } from '../i18n/translations';

interface StressBendingTabProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  t: TranslationBundle;
}

export default function StressBendingTab({ request, analysis, t }: StressBendingTabProps) {
  const segments = analysis.segments;
  const chartW = 760;
  const chartH = 260;
  const padL = 56;
  const padR = 54;
  const padT = 22;
  const padB = 36;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxVmAxis = Math.max(request.steelYieldMpa * 1.15, analysis.maxVonMisesMpa * 1.1, 400);
  const maxMomentAxis = Math.max(
    220,
    ...segments.map((s) => s.verticalMomentMnm * 1.18),
  );

  const vmPoints = segments
    .map((s) => {
      const x = padL + s.normalizedPosition * plotW;
      const y = padT + plotH - (s.vonMisesMpa / maxVmAxis) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const vmArea = `${padL},${padT + plotH} ${vmPoints} ${padL + plotW},${padT + plotH}`;

  const momentPoints = segments
    .map((s) => {
      const x = padL + s.normalizedPosition * plotW;
      const y = padT + plotH - (s.verticalMomentMnm / maxMomentAxis) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const yieldY = padT + plotH - (request.steelYieldMpa / maxVmAxis) * plotH;

  // Chart 2: Hanger Load Bars + Parabolic Cable Elevation Curve
  const maxHangerAxis = Math.max(...segments.map((s) => s.hangerPairLoadKn)) * 1.15;
  const maxCableAxis = request.cableSagM + 20;
  const barWidth = Math.max(6, (plotW / segments.length) * 0.64);

  const cablePoints = segments
    .map((s) => {
      const x = padL + s.normalizedPosition * plotW;
      const y = padT + plotH - (s.cableElevationM / maxCableAxis) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="tab-grid-stack">
      <div className="equil-strip">
        <div className="bp-card mini-stat">
          <span className="mini-label">{t.stressTab.maxCableTension}</span>
          <strong className="mini-value">{(analysis.maxCableTensionPerCableKn / 1000).toFixed(2)} MN</strong>
        </div>
        <div className="bp-card mini-stat">
          <span className="mini-label">{t.stressTab.towerCompression}</span>
          <strong className="mini-value">{(analysis.towerAxialCompressionKn / 1000).toFixed(2)} MN</strong>
        </div>
        <div className="bp-card mini-stat">
          <span className="mini-label">{t.stressTab.saddleSlope}</span>
          <strong className="mini-value">{analysis.saddleSlopeDeg.toFixed(2)} deg</strong>
        </div>
        <div className="bp-card mini-stat">
          <span className="mini-label">{t.stressTab.totalHangerLoad}</span>
          <strong className="mini-value">{(analysis.totalHangerLoadKn / 1000).toFixed(2)} MN</strong>
        </div>
        <div className="bp-card mini-stat">
          <span className="mini-label">{t.stressTab.maxDeflection}</span>
          <strong className="mini-value">{analysis.maxVerticalDeflectionM.toFixed(2)} m</strong>
        </div>
      </div>

      <div className="charts-two-col">
        <article className="bp-card chart-card">
          <div className="card-head-row">
            <div>
              <h3 className="card-title">{t.stressTab.envelopeTitle}</h3>
              <p className="card-subtitle">{t.stressTab.envelopeSub}</p>
            </div>
          </div>
          <div className="chart-legend-row">
            <span className="chart-key"><i className="key-line key-navy" />{t.stressTab.vonMisesSeries}</span>
            <span className="chart-key"><i className="key-line key-steel" />{t.stressTab.momentSeries}</span>
            <span className="chart-key"><i className="key-line key-red-dash" />{t.stressTab.yieldLine} ({request.steelYieldMpa} MPa)</span>
          </div>
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="analytical-svg" role="img" aria-label={t.stressTab.envelopeTitle}>
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
            {[0.25, 0.5, 0.75].map((frac) => {
              const gy = padT + plotH * (1 - frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={gy + 4} textAnchor="end" className="svg-axis-label">
                    {Math.round(maxVmAxis * frac)}
                  </text>
                  <text x={padL + plotW + 8} y={gy + 4} textAnchor="start" className="svg-axis-label">
                    {Math.round(maxMomentAxis * frac)}
                  </text>
                </g>
              );
            })}

            <polygon points={vmArea} fill="rgba(30, 58, 138, 0.11)" />
            <line x1={padL} y1={yieldY} x2={padL + plotW} y2={yieldY} stroke="#DC2626" strokeWidth="1.6" strokeDasharray="6 4" />
            <polyline points={momentPoints} fill="none" stroke="#0369A1" strokeWidth="2.2" strokeDasharray="5 3" />
            <polyline points={vmPoints} fill="none" stroke="#1E3A8A" strokeWidth="2.8" />

            {segments.filter((_, idx) => idx % 4 === 0 || idx === segments.length - 1).map((s) => {
              const cx = padL + s.normalizedPosition * plotW;
              const cy = padT + plotH - (s.vonMisesMpa / maxVmAxis) * plotH;
              const dotColor = s.stressState === 'CRITICAL' ? '#DC2626' : s.stressState === 'WARNING' ? '#D97706' : '#1E3A8A';
              return <circle key={s.index} cx={cx} cy={cy} r="3.6" fill={dotColor} stroke="#FFFFFF" strokeWidth="1.2" />;
            })}

            {[0, 0.25, 0.5, 0.75, 1].map((u) => (
              <text key={u} x={padL + u * plotW} y={chartH - 12} textAnchor="middle" className="svg-axis-label">
                {Math.round(u * request.mainSpanM)}m
              </text>
            ))}
            <text x={padL - 8} y={padT - 6} textAnchor="end" className="svg-axis-unit">MPa</text>
            <text x={padL + plotW + 8} y={padT - 6} textAnchor="start" className="svg-axis-unit">MN-m</text>
          </svg>
        </article>

        <article className="bp-card chart-card">
          <div className="card-head-row">
            <div>
              <h3 className="card-title">{t.stressTab.hangerTitle}</h3>
              <p className="card-subtitle">{t.stressTab.hangerSub}</p>
            </div>
          </div>
          <div className="chart-legend-row">
            <span className="chart-key"><i className="key-box key-steel-bar" />{t.stressTab.hangerSeries}</span>
            <span className="chart-key"><i className="key-line key-navy" />{t.stressTab.cableProfileSeries}</span>
          </div>
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="analytical-svg" role="img" aria-label={t.stressTab.hangerTitle}>
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
            {[0.25, 0.5, 0.75].map((frac) => {
              const gy = padT + plotH * (1 - frac);
              return (
                <g key={frac}>
                  <line x1={padL} y1={gy} x2={padL + plotW} y2={gy} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={gy + 4} textAnchor="end" className="svg-axis-label">
                    {(maxHangerAxis * frac / 1000).toFixed(1)}k
                  </text>
                  <text x={padL + plotW + 8} y={gy + 4} textAnchor="start" className="svg-axis-label">
                    {Math.round(maxCableAxis * frac)}m
                  </text>
                </g>
              );
            })}

            {segments.map((s) => {
              const cx = padL + s.normalizedPosition * plotW;
              const bh = (s.hangerPairLoadKn / maxHangerAxis) * plotH;
              return (
                <rect
                  key={s.index}
                  x={cx - barWidth / 2}
                  y={padT + plotH - bh}
                  width={barWidth}
                  height={bh}
                  fill="rgba(3, 105, 161, 0.34)"
                  stroke="#0369A1"
                  strokeWidth="0.9"
                />
              );
            })}

            <polyline points={cablePoints} fill="none" stroke="#1E3A8A" strokeWidth="2.8" />
            {[0, 0.25, 0.5, 0.75, 1].map((u) => (
              <text key={u} x={padL + u * plotW} y={chartH - 12} textAnchor="middle" className="svg-axis-label">
                {Math.round(u * request.mainSpanM)}m
              </text>
            ))}
            <text x={padL - 8} y={padT - 6} textAnchor="end" className="svg-axis-unit">kN</text>
            <text x={padL + plotW + 8} y={padT - 6} textAnchor="start" className="svg-axis-unit">Elev</text>
          </svg>
        </article>
      </div>

      <article className="bp-card table-card">
        <h3 className="card-title">{t.stressTab.tableTitle} ({segments.length})</h3>
        <div className="table-scroll">
          <table className="bp-table">
            <thead>
              <tr>
                <th>{t.stressTab.colSeg}</th>
                <th>{t.stressTab.colPos}</th>
                <th>{t.stressTab.colHanger}</th>
                <th>{t.stressTab.colMoment}</th>
                <th>{t.stressTab.colVonMises}</th>
                <th>{t.stressTab.colFos}</th>
                <th>{t.stressTab.colTwist}</th>
                <th>{t.stressTab.colState}</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => (
                <tr key={seg.index}>
                  <td className="mono">S{String(seg.index + 1).padStart(2, '0')}</td>
                  <td className="mono">{seg.positionM.toFixed(1)}</td>
                  <td className="mono">{seg.hangerPairLoadKn.toFixed(0)}</td>
                  <td className="mono">{seg.verticalMomentMnm.toFixed(1)}</td>
                  <td className="mono">{seg.vonMisesMpa.toFixed(1)}</td>
                  <td className="mono">{seg.factorOfSafety.toFixed(2)}</td>
                  <td className="mono">{seg.torsionalTwistDeg.toFixed(2)}</td>
                  <td>
                    <span className={`pill pill-${seg.stressState.toLowerCase()}`}>
                      {seg.stressState}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
