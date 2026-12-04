import type { BridgeAnalysisRequest, BridgeAnalysisResponse } from '../engine/structuralFea';
import type { TranslationBundle } from '../i18n/translations';

interface PrintableInspectionReportProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  onClose: () => void;
  onDownloadJson: () => void;
  onDownloadCsv: () => void;
  t: TranslationBundle;
}

export default function PrintableInspectionReport({
  request,
  analysis,
  onClose,
  onDownloadJson,
  onDownloadCsv,
  t,
}: PrintableInspectionReportProps) {
  const topCables = [...analysis.stayCables]
    .sort((a, b) => (b.snapped ? 999 : b.utilizationPct) - (a.snapped ? 999 : a.utilizationPct))
    .slice(0, 8);

  return (
    <div className="print-modal-backdrop" role="dialog" aria-modal="true" aria-label={t.report.title}>
      <div className="print-sheet-container">
        <div className="print-sheet-toolbar no-print">
          <div className="print-toolbar-title">{t.report.title}</div>
          <div className="print-toolbar-actions">
            <button type="button" className="cae-btn primary" onClick={() => window.print()}>
              {t.report.printPdf}
            </button>
            <button type="button" className="cae-btn" onClick={onDownloadJson}>
              JSON
            </button>
            <button type="button" className="cae-btn" onClick={onDownloadCsv}>
              CSV
            </button>
            <button type="button" className="cae-btn" onClick={onClose}>
              {t.report.close}
            </button>
          </div>
        </div>

        <article className="a4-inspection-sheet">
          <header className="a4-head">
            <div>
              <div className="a4-eyebrow mono">{t.appCode} // {t.sheetMeta}</div>
              <h1 className="a4-title">{t.report.title}</h1>
              <p className="a4-subtitle">{t.report.subtitle}</p>
            </div>
            <div className={`a4-stamp stamp-${analysis.status.toLowerCase()}`}>
              {t.statusLabels[analysis.status]}
            </div>
          </header>

          <div className="a4-digest-bar mono">
            <span>{t.drawer.digestLabel}: {analysis.deterministicDigest}</span>
          </div>

          <section className="a4-section">
            <h2>{t.report.summarySection}</h2>
            <div className="a4-kpi-grid">
              <div><span>Main Span / Sag</span><strong className="mono">{request.mainSpanM}m / {request.cableSagM}m</strong></div>
              <div><span>Horizontal Tension H</span><strong className="mono">{(analysis.horizontalCableTensionKn / 1000).toFixed(2)} MN</strong></div>
              <div><span>Peak Von Mises</span><strong className="mono">{analysis.maxVonMisesMpa.toFixed(2)} MPa (S{request.steelYieldMpa})</strong></div>
              <div><span>Min Reserve FoS</span><strong className="mono">{analysis.minFactorOfSafety.toFixed(3)}x</strong></div>
              <div><span>Torsional Twist</span><strong className="mono">{analysis.activeTwistDeg.toFixed(2)} deg (U={request.windSpeedMs} m/s)</strong></div>
              <div><span>Modal Freqs f1..f4</span><strong className="mono">{analysis.modalFrequenciesHz.join(' / ')} Hz</strong></div>
              <div><span>Seismic Base Shear</span><strong className="mono">{(analysis.seismicBaseShearKn / 1000).toFixed(2)} MN ({request.seismicPgaG.toFixed(2)}g)</strong></div>
              <div><span>Peak Stay Util</span><strong className="mono">{analysis.peakCableUtilizationPct.toFixed(1)}% (1860 MPa)</strong></div>
            </div>
          </section>

          <section className="a4-section">
            <h2>{t.report.complianceSection}</h2>
            <table className="a4-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Standard</th>
                  <th>Criterion</th>
                  <th>Measured</th>
                  <th>Limit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {analysis.complianceChecks.map((chk) => (
                  <tr key={chk.code}>
                    <td className="mono">{chk.code}</td>
                    <td className="mono">{chk.standard}</td>
                    <td>{chk.name}</td>
                    <td className="mono">{chk.measuredValue.toFixed(2)} {chk.unit}</td>
                    <td className="mono">{chk.limitValue.toFixed(2)} {chk.unit}</td>
                    <td className={`mono st-${chk.status.toLowerCase()}`}>{chk.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="a4-section">
            <h2>{t.report.retrofitSection}</h2>
            <table className="a4-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>{t.drawer.abBaseline}</th>
                  <th>{t.drawer.abRetrofitted}</th>
                  <th>{t.drawer.abDelta}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Peak Von Mises Stress</td>
                  <td className="mono">{analysis.retrofitComparison.baselineMaxVonMisesMpa.toFixed(1)} MPa</td>
                  <td className="mono">{analysis.retrofitComparison.retrofittedMaxVonMisesMpa.toFixed(1)} MPa</td>
                  <td className="mono">{analysis.retrofitComparison.vonMisesDeltaPct.toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>Torsional Flutter Twist</td>
                  <td className="mono">{analysis.retrofitComparison.baselineTwistDeg.toFixed(2)} deg</td>
                  <td className="mono">{analysis.retrofitComparison.retrofittedTwistDeg.toFixed(2)} deg</td>
                  <td className="mono">{analysis.retrofitComparison.twistDeltaPct.toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>Midspan Deflection</td>
                  <td className="mono">{analysis.retrofitComparison.baselineDeflectionM.toFixed(2)} m</td>
                  <td className="mono">{analysis.retrofitComparison.retrofittedDeflectionM.toFixed(2)} m</td>
                  <td className="mono">{analysis.retrofitComparison.deflectionDeltaPct.toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>Minimum Factor of Safety</td>
                  <td className="mono">{analysis.retrofitComparison.baselineMinFoS.toFixed(2)}x</td>
                  <td className="mono">{analysis.retrofitComparison.retrofittedMinFoS.toFixed(2)}x</td>
                  <td className="mono">+{(analysis.retrofitComparison.retrofittedMinFoS - analysis.retrofitComparison.baselineMinFoS).toFixed(2)}x</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="a4-section">
            <h2>{t.report.cableSection}</h2>
            <table className="a4-table">
              <thead>
                <tr>
                  <th>Stay</th>
                  <th>Pylon</th>
                  <th>Length</th>
                  <th>Angle</th>
                  <th>Tension</th>
                  <th>Util %</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {topCables.map((c) => (
                  <tr key={c.code}>
                    <td className="mono">{c.code}</td>
                    <td className="mono">{c.pylon}</td>
                    <td className="mono">{c.lengthM.toFixed(1)} m</td>
                    <td className="mono">{c.inclinationDeg.toFixed(1)} deg</td>
                    <td className="mono">{(c.tensionKn / 1000).toFixed(2)} MN</td>
                    <td className="mono">{c.utilizationPct.toFixed(1)}%</td>
                    <td className="mono">{c.state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </article>
      </div>
    </div>
  );
}
