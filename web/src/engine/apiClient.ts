/**
 * Titan Bridge FEA v4.0 — Zero-Error Dual-Mode Full-Stack API Client
 * (`LIVE API` vs `DETERMINISTIC TWIN`).
 *
 * Wave 11 Guarantee:
 * - NEVER fires blind `fetch('http://localhost:...')` or unrequested `/api/v1/*`
 *   calls on static GitHub Pages (`tvt987.github.io`) or ephemeral static preview servers.
 * - Defaults cleanly to `deterministic-twin` (1:1 SHA-256 parity with `.NET 10 TitanBridge.Core`).
 * - Activates same-origin `/api/v1/*` live calls when `?api=live` is present or when
 *   explicitly probed by the engineer under Docker Compose Nginx / Vite dev proxy.
 */

import {
  analyzeBridge,
  exportEurocodeReport,
  optimizeCablePretension,
  runFlutterSweep,
  runTransientHistory,
  type BridgeAnalysisRequest,
  type BridgeAnalysisResponse,
  type EurocodeExportResponse,
  type ExportFormat,
  type FlutterSweepResponse,
  type PretensionOptimizationResponse,
  type TransientHistoryResponse,
} from './structuralFea';

export type ApiConnectionMode = 'live' | 'deterministic-twin';

export interface LiveHealthStatus {
  reachable: boolean;
  mode: ApiConnectionMode;
  runtime: string;
  version: string;
}

export function isStaticPagesHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host.endsWith('github.io');
}

export function resolveInitialApiMode(): ApiConnectionMode {
  if (typeof window === 'undefined') return 'deterministic-twin';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('api') === 'live' && !isStaticPagesHost()) {
      return 'live';
    }
    const win = window as unknown as { __TITAN_LIVE_API__?: boolean };
    if (win.__TITAN_LIVE_API__ === true && !isStaticPagesHost()) {
      return 'live';
    }
  } catch {
    // Ignore malformed query string
  }
  return 'deterministic-twin';
}

export async function probeSameOriginApi(): Promise<LiveHealthStatus> {
  if (typeof window === 'undefined' || isStaticPagesHost()) {
    return {
      reachable: false,
      mode: 'deterministic-twin',
      runtime: 'TS-IEEE754 Twin',
      version: '4.0.0',
    };
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1600);
    const resp = await fetch('/api/v1/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!resp.ok) {
      return {
        reachable: false,
        mode: 'deterministic-twin',
        runtime: 'TS-IEEE754 Twin',
        version: '4.0.0',
      };
    }
    const body = (await resp.json()) as {
      status?: string;
      runtime?: string;
      version?: string;
    };
    const ok = body.status === 'healthy';
    return {
      reachable: ok,
      mode: ok ? 'live' : 'deterministic-twin',
      runtime: body.runtime ?? '.NET 10',
      version: body.version ?? '3.0.0',
    };
  } catch {
    return {
      reachable: false,
      mode: 'deterministic-twin',
      runtime: 'TS-IEEE754 Twin',
      version: '4.0.0',
    };
  }
}

export async function fetchBridgeAnalysis(
  mode: ApiConnectionMode,
  request: BridgeAnalysisRequest,
): Promise<{ data: BridgeAnalysisResponse; resolvedMode: ApiConnectionMode }> {
  if (mode === 'live' && !isStaticPagesHost()) {
    try {
      const resp = await fetch('/api/v1/analyze-bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (resp.ok) {
        const data = (await resp.json()) as BridgeAnalysisResponse;
        return { data, resolvedMode: 'live' };
      }
    } catch {
      // Seamless deterministic fallback
    }
  }
  return { data: analyzeBridge(request), resolvedMode: 'deterministic-twin' };
}

export async function fetchFlutterSweep(
  mode: ApiConnectionMode,
  request: BridgeAnalysisRequest,
  maxWindMs = 68.0,
  stepMs = 2.0,
): Promise<{ data: FlutterSweepResponse; resolvedMode: ApiConnectionMode }> {
  if (mode === 'live' && !isStaticPagesHost()) {
    try {
      const resp = await fetch('/api/v1/flutter-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridge: request, maxWindMs, stepMs }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as FlutterSweepResponse;
        return { data, resolvedMode: 'live' };
      }
    } catch {
      // Fallback
    }
  }
  return { data: runFlutterSweep(request, maxWindMs, stepMs), resolvedMode: 'deterministic-twin' };
}

export async function fetchTransientHistory(
  mode: ApiConnectionMode,
  request: BridgeAnalysisRequest,
  durationSec = 60.0,
  sampleCount = 121,
): Promise<{ data: TransientHistoryResponse; resolvedMode: ApiConnectionMode }> {
  if (mode === 'live' && !isStaticPagesHost()) {
    try {
      const resp = await fetch('/api/v1/transient-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridge: request, durationSec, sampleCount }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as TransientHistoryResponse;
        return { data, resolvedMode: 'live' };
      }
    } catch {
      // Fallback
    }
  }
  return { data: runTransientHistory(request, durationSec, sampleCount), resolvedMode: 'deterministic-twin' };
}

export async function fetchPretensionOptimization(
  mode: ApiConnectionMode,
  request: BridgeAnalysisRequest,
  targetMinFoS = 1.5,
): Promise<{ data: PretensionOptimizationResponse; resolvedMode: ApiConnectionMode }> {
  if (mode === 'live' && !isStaticPagesHost()) {
    try {
      const resp = await fetch('/api/v1/optimize-pretension', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridge: request, targetMinFoS }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as PretensionOptimizationResponse;
        return { data, resolvedMode: 'live' };
      }
    } catch {
      // Fallback
    }
  }
  return { data: optimizeCablePretension(request, targetMinFoS), resolvedMode: 'deterministic-twin' };
}

export async function fetchEurocodeExport(
  mode: ApiConnectionMode,
  request: BridgeAnalysisRequest,
  format: ExportFormat,
): Promise<{ data: EurocodeExportResponse; resolvedMode: ApiConnectionMode }> {
  if (mode === 'live' && !isStaticPagesHost()) {
    try {
      const resp = await fetch('/api/v1/export-eurocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bridge: request, format }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as EurocodeExportResponse;
        return { data, resolvedMode: 'live' };
      }
    } catch {
      // Fallback
    }
  }
  return { data: exportEurocodeReport(request, format), resolvedMode: 'deterministic-twin' };
}
