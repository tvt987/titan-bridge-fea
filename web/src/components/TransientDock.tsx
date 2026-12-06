import { useDeferredValue, useMemo } from 'react';
import type { TransientHistoryResponse } from '../engine/structuralFea';
import type { TranslationBundle } from '../i18n/translations';

interface TransientDockProps {
  history: TransientHistoryResponse;
  timeSec: number;
  playing: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onTimeChange: (t: number) => void;
  t: TranslationBundle;
}

export default function TransientDock({
  history,
  timeSec,
  playing,
  collapsed,
  onToggleCollapse,
  onTogglePlay,
  onTimeChange,
  t,
}: TransientDockProps) {
  const deferredHistory = useDeferredValue(history);

  const activeSample = useMemo(() => {
    const idx = Math.min(
      deferredHistory.samples.length - 1,
      Math.max(0, Math.round((timeSec / Math.max(1, deferredHistory.durationSec)) * (deferredHistory.samples.length - 1))),
    );
    return deferredHistory.samples[idx] ?? deferredHistory.samples[0];
  }, [deferredHistory, timeSec]);

  const { deflPath, twistPath, seismicPath, cursorX } = useMemo(() => {
    const W = 760;
    const H = 56;
    const samples = deferredHistory.samples;
    const maxD = Math.max(0.5, deferredHistory.peakTransientDeflectionM * 1.12);
    const maxTw = Math.max(2.0, deferredHistory.peakTransientTwistDeg * 1.15);

    const dPts = samples.map((s, i) => {
      const x = (i / Math.max(1, samples.length - 1)) * W;
      const y = H - 4 - (Math.max(0, s.midspanDeflectionM) / maxD) * (H - 10);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const tPts = samples.map((s, i) => {
      const x = (i / Math.max(1, samples.length - 1)) * W;
      const y = H * 0.5 - (s.torsionalTwistDeg / maxTw) * (H * 0.42);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const sPts = samples.map((s, i) => {
      const x = (i / Math.max(1, samples.length - 1)) * W;
      const y = H * 0.5 - (s.seismicGroundAccelG / 0.55) * (H * 0.42);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const cx = (timeSec / Math.max(1, deferredHistory.durationSec)) * W;
    return {
      deflPath: dPts.join(' '),
      twistPath: tPts.join(' '),
      seismicPath: sPts.join(' '),
      cursorX: cx,
    };
  }, [deferredHistory, timeSec]);

  return (
    <section className={`cae-transient-dock ${collapsed ? 'collapsed' : ''}`} aria-label={t.transient.title}>
      <div className="transient-head-bar">
        <div className="transient-left-controls">
          <button type="button" className={`transient-play-btn ${playing ? 'playing' : ''}`} onClick={onTogglePlay}>
            {playing ? t.transient.pause : t.transient.play}
          </button>
          <span className="transient-title">{t.transient.title}</span>
          <span className="mono transient-clock">t = {timeSec.toFixed(1)}s / {history.durationSec.toFixed(0)}s</span>
        </div>

        <div className="transient-readouts mono">
          <span className="readout-pill cyan">
            {t.transient.deflectionLabel}: {activeSample.midspanDeflectionM.toFixed(2)}m
          </span>
          <span className="readout-pill amber">
            {t.transient.twistLabel}: {activeSample.torsionalTwistDeg.toFixed(2)} deg
          </span>
          <span className="readout-pill slate">
            {t.transient.cableLabel}: {activeSample.peakCableTensionMn.toFixed(2)} MN
          </span>
          {Math.abs(activeSample.seismicGroundAccelG) > 0.001 && (
            <span className="readout-pill violet">
              {t.transient.seismicLabel}: {activeSample.seismicGroundAccelG.toFixed(2)}g
            </span>
          )}
          <button type="button" className="rail-collapse-btn" onClick={onToggleCollapse}>
            {collapsed ? '^' : 'v'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="transient-wave-row">
          <div className="transient-svg-wrap">
            <svg className="transient-scope-svg" viewBox="0 0 760 56" preserveAspectRatio="none">
              <line x1="0" y1="28" x2="760" y2="28" stroke="#1e2f4a" strokeWidth="1" strokeDasharray="3 3" />
              <path d={seismicPath} fill="none" stroke="#a78bfa" strokeWidth="1.2" opacity="0.7" />
              <path d={deflPath} fill="none" stroke="#38bdf8" strokeWidth="1.8" />
              <path d={twistPath} fill="none" stroke="#f59e0b" strokeWidth="1.5" />
              <line x1={cursorX} y1="0" x2={cursorX} y2="56" stroke="#f8fafc" strokeWidth="1.6" />
              <circle cx={cursorX} cy="28" r="3" fill="#f8fafc" />
            </svg>
          </div>
          <input
            type="range"
            className="transient-range"
            aria-label={t.transient.title}
            min={0}
            max={history.durationSec}
            step={0.5}
            value={timeSec}
            onChange={(e) => onTimeChange(Number(e.target.value))}
          />
        </div>
      )}
    </section>
  );
}
