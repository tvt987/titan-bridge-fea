import type { BridgeScenarioPhaseId } from '../engine/bridgeActivityDirector';

export type TelemetryChimeKind = 'enable' | 'phase' | 'tour' | 'alert';

export interface BridgeAudioTelemetry {
  readonly windSpeedMs: number;
  readonly activeTwistDeg: number;
  readonly maxVonMisesMpa: number;
  readonly steelYieldMpa: number;
  readonly cablePretensionFactor: number;
  readonly snappedCableCount: number;
  readonly pointLoadMassTons: number;
  readonly phase: BridgeScenarioPhaseId;
}

export interface BridgeAcousticParams {
  readonly windFilterHz: number;
  readonly windQ: number;
  readonly windGain: number;
  readonly windLfoHz: number;
  readonly windLfoDepthHz: number;
  readonly cableFundamentalHz: number;
  readonly cableHarmonicHz: number;
  readonly cableGain: number;
  readonly rumbleHz: number;
  readonly rumbleGain: number;
}

export interface BridgeAudioStatus {
  readonly enabled: boolean;
  readonly supported: boolean;
  readonly silenced: boolean;
  readonly active: boolean;
}

type AudioContextCtor = typeof AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Pure deterministic acoustic mapping from Nordic Fjord structural FEA telemetry
 * to procedural Web Audio filter/oscillator targets.
 */
export function computeBridgeAcousticParams(telemetry: BridgeAudioTelemetry): BridgeAcousticParams {
  const wind = clamp(telemetry.windSpeedMs, 0, 72);
  const windNorm = wind / 72;
  const twistNorm = clamp(telemetry.activeTwistDeg / 12, 0, 1);
  const stressNorm = clamp(
    telemetry.maxVonMisesMpa / Math.max(100, telemetry.steelYieldMpa),
    0,
    1.25,
  );
  const pretension = clamp(telemetry.cablePretensionFactor, 0.75, 1.35);
  const stormBoost = telemetry.phase === 'storm-gust' ? 1.28 : 1.0;
  const convoyBoost =
    telemetry.phase === 'heavy-convoy' || telemetry.pointLoadMassTons > 40 ? 1.0 : 0.28;

  // Fjord wind resonance bandpass sweeps 210 Hz (calm breeze) -> 1260 Hz (Category-5 gale)
  const windFilterHz = 210 + windNorm * 980 * stormBoost;
  const windQ = 1.65 + windNorm * 2.8 + twistNorm * 1.1;
  const windGain = clamp((0.032 + windNorm * 0.145) * stormBoost, 0.02, 0.22);
  const windLfoHz = 0.16 + windNorm * 0.34;
  const windLfoDepthHz = 45 + windNorm * 260;

  // Steel stay-cable Aeolian harmonic hum pitched linearly by crosswind & pretension
  const snapDetune = telemetry.snappedCableCount > 0 ? 1.0 + telemetry.snappedCableCount * 0.035 : 1.0;
  const cableFundamentalHz = (68 + wind * 2.35) * Math.sqrt(pretension) * snapDetune;
  const cableHarmonicHz = cableFundamentalHz * (1.5 + twistNorm * 0.12);
  const cableGain = clamp(0.018 + windNorm * 0.065 + stressNorm * 0.022, 0.015, 0.115);

  // Subtle box-girder freight/convoy structural resonance rumble
  const rumbleHz = 44 + convoyBoost * 11 + windNorm * 8;
  const rumbleGain = clamp(0.012 + convoyBoost * 0.042 + twistNorm * 0.02, 0.01, 0.085);

  return {
    windFilterHz,
    windQ,
    windGain,
    windLfoHz,
    windLfoDepthHz,
    cableFundamentalHz,
    cableHarmonicHz,
    cableGain,
    rumbleHz,
    rumbleGain,
  };
}

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 2.5): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1024, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Paul Kellet's pink-noise filter with deterministic PRNG (zero external assets)
  let seed = 0x51a7c3d1;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 4294967295) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;

    // Cross-fade loop boundary softly over last 512 samples to avoid seam click
    const fade = i < 256 ? i / 256 : i > length - 256 ? (length - i) / 256 : 1;
    data[i] = clamp(pink * fade, -0.95, 0.95);
  }
  return buffer;
}

const DEFAULT_TELEMETRY: BridgeAudioTelemetry = {
  windSpeedMs: 14,
  activeTwistDeg: 0.4,
  maxVonMisesMpa: 120,
  steelYieldMpa: 355,
  cablePretensionFactor: 1.0,
  snappedCableCount: 0,
  pointLoadMassTons: 0,
  phase: 'ambient',
};

/**
 * Opt-in Procedural Web Audio Nordic Fjord Bridge Foley Engine.
 * - Muted by default (never creates AudioContext until explicit user opt-in).
 * - Synthesizes fjord wind resonance, steel stay-cable harmonic hum, and strain-sensor chimes.
 * - Automatically silences on `tvt:pause-bg-webgl`, `document.hidden`, or Docs modal open.
 */
export class BridgeAudioFoley {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windLfo: OscillatorNode | null = null;
  private windLfoGain: GainNode | null = null;
  private cableFundOsc: OscillatorNode | null = null;
  private cableHarmOsc: OscillatorNode | null = null;
  private cableFilter: BiquadFilterNode | null = null;
  private cableGain: GainNode | null = null;
  private rumbleOsc: OscillatorNode | null = null;
  private rumbleGain: GainNode | null = null;

  private enabled = false;
  private hiddenSilenced = false;
  private modalPausedSilenced = false;
  private externalSilenced = false;
  private disposed = false;
  private telemetry: BridgeAudioTelemetry = DEFAULT_TELEMETRY;
  private readonly supported: boolean;
  private readonly onStatusChange?: (status: BridgeAudioStatus) => void;

  public constructor(onStatusChange?: (status: BridgeAudioStatus) => void) {
    this.supported = resolveAudioContextCtor() !== null;
    this.onStatusChange = onStatusChange;
    this.attachLifecycleListeners();
  }

  public getStatus(): BridgeAudioStatus {
    const silenced = this.isSilenced();
    return {
      enabled: this.enabled,
      supported: this.supported,
      silenced,
      active: this.enabled && !silenced && this.ctx !== null,
    };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isSupported(): boolean {
    return this.supported;
  }

  public isSilenced(): boolean {
    return this.hiddenSilenced || this.modalPausedSilenced || this.externalSilenced;
  }

  public setEnabled(nextEnabled: boolean): boolean {
    if (this.disposed) return false;
    if (!nextEnabled) {
      this.enabled = false;
      this.applyMasterGain(0);
      this.emitStatus();
      return false;
    }

    if (!this.ensureGraph()) {
      this.enabled = false;
      this.emitStatus();
      return false;
    }

    this.enabled = true;
    this.syncAudioParameters(this.telemetry);
    if (!this.isSilenced()) {
      this.resumeContextSafe();
      this.applyMasterGain(0.52);
      this.playTelemetryChime('enable');
    } else {
      this.applyMasterGain(0);
    }
    this.emitStatus();
    return true;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  public setExternalSilence(silenced: boolean): void {
    if (this.externalSilenced === silenced) return;
    this.externalSilenced = silenced;
    this.refreshGate();
  }

  public updateTelemetry(next: BridgeAudioTelemetry): void {
    this.telemetry = next;
    if (!this.ctx || !this.enabled || this.disposed) return;
    this.syncAudioParameters(next);
  }

  /**
   * Triggers a crisp strain-sensor telemetry chime (no-op when muted, silenced, or unsupported).
   */
  public playTelemetryChime(kind: TelemetryChimeKind = 'phase'): void {
    if (this.disposed || !this.enabled || this.isSilenced() || !this.ctx || !this.masterGain) {
      return;
    }
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const env = ctx.createGain();

      let f1 = 880;
      let f2 = 1320;
      let dur = 0.24;
      let peak = 0.14;

      if (kind === 'enable') {
        f1 = 660;
        f2 = 990;
        dur = 0.22;
        peak = 0.11;
      } else if (kind === 'tour') {
        f1 = 784;
        f2 = 1174.66;
        dur = 0.26;
        peak = 0.12;
      } else if (kind === 'alert') {
        f1 = 587.33;
        f2 = 880;
        dur = 0.34;
        peak = 0.16;
      }

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(f1, now);
      oscB.frequency.setValueAtTime(f2, now + 0.045);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      oscA.connect(env);
      oscB.connect(env);
      env.connect(this.masterGain);

      oscA.start(now);
      oscB.start(now + 0.04);
      oscA.stop(now + dur + 0.02);
      oscB.stop(now + dur + 0.04);

      oscB.onended = () => {
        try {
          oscA.disconnect();
          oscB.disconnect();
          env.disconnect();
        } catch {
          // Safe cleanup in restricted contexts
        }
      };
    } catch {
      // Never throw on Web Audio scheduling glitches
    }
  }

  private ensureGraph(): boolean {
    if (this.ctx) return true;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return false;

    try {
      const ctx = new Ctor();
      const now = ctx.currentTime;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(ctx.destination);

      // 1. Nordic Fjord Wind Resonance (pink noise -> resonant bandpass modulated by gust LFO)
      const windBuffer = createPinkNoiseBuffer(ctx, 2.5);
      const windSource = ctx.createBufferSource();
      windSource.buffer = windBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(340, now);
      windFilter.Q.setValueAtTime(2.0, now);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.06, now);

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.setValueAtTime(0.22, now);

      const windLfoGain = ctx.createGain();
      windLfoGain.gain.setValueAtTime(85, now);

      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);

      // 2. Steel Stay-Cable Harmonic Hum (dual detuned oscillators -> warm lowpass)
      const cableFundOsc = ctx.createOscillator();
      cableFundOsc.type = 'triangle';
      cableFundOsc.frequency.setValueAtTime(100, now);

      const cableHarmOsc = ctx.createOscillator();
      cableHarmOsc.type = 'sine';
      cableHarmOsc.frequency.setValueAtTime(150, now);

      const cableFilter = ctx.createBiquadFilter();
      cableFilter.type = 'lowpass';
      cableFilter.frequency.setValueAtTime(480, now);
      cableFilter.Q.setValueAtTime(1.4, now);

      const cableGain = ctx.createGain();
      cableGain.gain.setValueAtTime(0.03, now);

      cableFundOsc.connect(cableFilter);
      cableHarmOsc.connect(cableFilter);
      cableFilter.connect(cableGain);
      cableGain.connect(masterGain);

      // 3. Structural Deck Convoy Sub-Rumble
      const rumbleOsc = ctx.createOscillator();
      rumbleOsc.type = 'sine';
      rumbleOsc.frequency.setValueAtTime(48, now);

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.02, now);

      rumbleOsc.connect(rumbleGain);
      rumbleGain.connect(masterGain);

      windSource.start(now);
      windLfo.start(now);
      cableFundOsc.start(now);
      cableHarmOsc.start(now);
      rumbleOsc.start(now);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.windSource = windSource;
      this.windFilter = windFilter;
      this.windGain = windGain;
      this.windLfo = windLfo;
      this.windLfoGain = windLfoGain;
      this.cableFundOsc = cableFundOsc;
      this.cableHarmOsc = cableHarmOsc;
      this.cableFilter = cableFilter;
      this.cableGain = cableGain;
      this.rumbleOsc = rumbleOsc;
      this.rumbleGain = rumbleGain;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  private syncAudioParameters(telemetry: BridgeAudioTelemetry): void {
    if (!this.ctx) return;
    const p = computeBridgeAcousticParams(telemetry);
    const now = this.ctx.currentTime;
    const tau = 0.14;

    this.windFilter?.frequency.setTargetAtTime(p.windFilterHz, now, tau);
    this.windFilter?.Q.setTargetAtTime(p.windQ, now, tau);
    this.windGain?.gain.setTargetAtTime(p.windGain, now, tau);
    this.windLfo?.frequency.setTargetAtTime(p.windLfoHz, now, tau);
    this.windLfoGain?.gain.setTargetAtTime(p.windLfoDepthHz, now, tau);

    this.cableFundOsc?.frequency.setTargetAtTime(p.cableFundamentalHz, now, tau);
    this.cableHarmOsc?.frequency.setTargetAtTime(p.cableHarmonicHz, now, tau);
    this.cableFilter?.frequency.setTargetAtTime(Math.min(1800, p.cableHarmonicHz * 2.4), now, tau);
    this.cableGain?.gain.setTargetAtTime(p.cableGain, now, tau);

    this.rumbleOsc?.frequency.setTargetAtTime(p.rumbleHz, now, tau);
    this.rumbleGain?.gain.setTargetAtTime(p.rumbleGain, now, tau);
  }

  private applyMasterGain(target: number): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const tau = target > 0 ? 0.14 : 0.06;
      this.masterGain.gain.setTargetAtTime(Math.max(0, target), now, tau);
    } catch {
      // Safe fallback
    }
  }

  private resumeContextSafe(): void {
    if (!this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore autoplay resume errors
    }
  }

  private refreshGate(): void {
    if (this.disposed) return;
    if (!this.enabled || this.isSilenced()) {
      this.applyMasterGain(0);
    } else {
      this.resumeContextSafe();
      this.syncAudioParameters(this.telemetry);
      this.applyMasterGain(0.52);
    }
    this.emitStatus();
  }

  private emitStatus(): void {
    this.onStatusChange?.(this.getStatus());
  }

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    this.hiddenSilenced = document.hidden;
    this.refreshGate();
  };

  private readonly handlePauseBgWebgl = (ev: Event): void => {
    const paused = Boolean((ev as CustomEvent<{ paused?: boolean }>).detail?.paused);
    this.modalPausedSilenced = paused;
    this.refreshGate();
  };

  private attachLifecycleListeners(): void {
    if (typeof document !== 'undefined') {
      this.hiddenSilenced = document.hidden;
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('tvt:pause-bg-webgl', this.handlePauseBgWebgl);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('tvt:pause-bg-webgl', this.handlePauseBgWebgl);
    }

    const stoppable = [this.windSource, this.windLfo, this.cableFundOsc, this.cableHarmOsc, this.rumbleOsc];
    for (const node of stoppable) {
      if (!node) continue;
      try {
        node.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    const nodes = [
      this.windFilter,
      this.windGain,
      this.windLfoGain,
      this.cableFilter,
      this.cableGain,
      this.rumbleGain,
      this.masterGain,
    ];
    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    if (this.ctx) {
      try {
        void this.ctx.close().catch(() => {});
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }
  }
}
