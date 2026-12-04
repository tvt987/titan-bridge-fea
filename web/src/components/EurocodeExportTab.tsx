import { useMemo, useState } from 'react';
import {
  exportEurocodeReport,
  type BridgeAnalysisRequest,
  type BridgeAnalysisResponse,
  type ExportFormat,
} from '../engine/structuralFea';
import type { TranslationBundle } from '../i18n/translations';

interface EurocodeExportTabProps {
  request: BridgeAnalysisRequest;
  analysis: BridgeAnalysisResponse;
  t: TranslationBundle;
}

export default function EurocodeExportTab({ request, analysis, t }: EurocodeExportTabProps) {
  const [format, setFormat] = useState<ExportFormat>('json');
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => exportEurocodeReport(request, format), [request, format]);

  const handleDownload = () => {
    const blob = new Blob([report.payload], { type: report.contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = report.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(report.payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="tab-grid-stack">
      <article className="bp-card table-card">
        <div className="card-head-row">
          <div>
            <h3 className="card-title">{t.exportTab.matrixTitle}</h3>
            <p className="card-subtitle">{t.exportTab.matrixSub}</p>
          </div>
          <span className={`pill pill-${analysis.status.toLowerCase()}`}>
            {t.statusLabels[analysis.status]}
          </span>
        </div>

        <div className="table-scroll">
          <table className="bp-table">
            <thead>
              <tr>
                <th>{t.exportTab.colCode}</th>
                <th>{t.exportTab.colStandard}</th>
                <th>{t.exportTab.colCheck}</th>
                <th>{t.exportTab.colMeasured}</th>
                <th>{t.exportTab.colLimit}</th>
                <th>{t.exportTab.colResult}</th>
              </tr>
            </thead>
            <tbody>
              {analysis.complianceChecks.map((chk) => (
                <tr key={chk.code}>
                  <td className="mono">{chk.code}</td>
                  <td className="mono">{chk.standard}</td>
                  <td>{chk.name}</td>
                  <td className="mono">
                    {chk.measuredValue.toFixed(2)} {chk.unit}
                  </td>
                  <td className="mono">
                    {chk.limitValue.toFixed(2)} {chk.unit}
                  </td>
                  <td>
                    <span className={`pill pill-check-${chk.status.toLowerCase()}`}>
                      {t.complianceLabels[chk.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <article className="bp-card export-card">
        <div className="export-header-row">
          <div>
            <h3 className="card-title">{t.exportTab.exportTitle}</h3>
            <p className="card-subtitle">{t.exportTab.exportSub}</p>
          </div>
          <div className="export-actions">
            <div className="seg-toggle" role="group" aria-label="Export Format">
              <button
                type="button"
                className={format === 'json' ? 'active' : ''}
                onClick={() => setFormat('json')}
              >
                {t.exportTab.formatJson}
              </button>
              <button
                type="button"
                className={format === 'csv' ? 'active' : ''}
                onClick={() => setFormat('csv')}
              >
                {t.exportTab.formatCsv}
              </button>
            </div>
            <button type="button" className="btn-primary" onClick={handleDownload}>
              {t.exportTab.downloadBtn}
            </button>
            <button type="button" className="btn-secondary" onClick={handleCopy}>
              {copied ? t.exportTab.copiedBtn : t.exportTab.copyBtn}
            </button>
          </div>
        </div>

        <div className="digest-banner">
          <span className="digest-label">{t.exportTab.digestLabel}:</span>
          <code className="digest-hash">{report.deterministicDigest}</code>
        </div>

        <pre className="report-preview" aria-label="Eurocode Export Preview">
          <code>{report.payload}</code>
        </pre>

        <div className="api-hint-box">
          <strong>{t.exportTab.apiHintTitle}</strong>
          <p>{t.exportTab.apiHintBody}</p>
        </div>
      </article>
    </div>
  );
}
