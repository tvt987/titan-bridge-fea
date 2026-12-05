import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../i18n/translations';

const WEB_ROOT = path.resolve(__dirname, '../..');
const SRC_ROOT = path.resolve(__dirname, '..');

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function flattenKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [];
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

describe('Bilingual EN/VI Completeness & Zero-Emoji Guard', () => {
  it('has identical translation key sets across EN and VI locales', () => {
    const enKeys = flattenKeys(TRANSLATIONS.en);
    const viKeys = flattenKeys(TRANSLATIONS.vi);
    expect(enKeys.length).toBeGreaterThan(100);
    expect(viKeys).toEqual(enKeys);
  });

  it('has non-empty strings for all EN and VI translation entries', () => {
    const inspectValues = (obj: unknown) => {
      for (const v of Object.values(obj as Record<string, unknown>)) {
        if (typeof v === 'string') {
          expect(v.trim().length).toBeGreaterThan(0);
        } else if (v && typeof v === 'object') {
          inspectValues(v);
        }
      }
    };
    inspectValues(TRANSLATIONS.en);
    inspectValues(TRANSLATIONS.vi);
  });

  it('translates all 6 deep drawer modules and lighting presets distinctly between EN and VI', () => {
    expect(TRANSLATIONS.en.drawer.modStress).not.toBe(TRANSLATIONS.vi.drawer.modStress);
    expect(TRANSLATIONS.en.drawer.modFaults).not.toBe(TRANSLATIONS.vi.drawer.modFaults);
    expect(TRANSLATIONS.en.drawer.modRetrofit).not.toBe(TRANSLATIONS.vi.drawer.modRetrofit);
    expect(TRANSLATIONS.en.drawer.modDiagrams).not.toBe(TRANSLATIONS.vi.drawer.modDiagrams);
    expect(TRANSLATIONS.en.drawer.modOptimizer).not.toBe(TRANSLATIONS.vi.drawer.modOptimizer);
    expect(TRANSLATIONS.en.drawer.modExport).not.toBe(TRANSLATIONS.vi.drawer.modExport);
    expect(TRANSLATIONS.en.lighting.golden).not.toBe(TRANSLATIONS.vi.lighting.golden);
    expect(TRANSLATIONS.en.lighting.night).not.toBe(TRANSLATIONS.vi.lighting.night);
  });

  it('contains zero UI emojis or dingbats across all source, stylesheet, and HTML files', () => {
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
    const files = [
      path.join(WEB_ROOT, 'index.html'),
      ...collectFiles(SRC_ROOT, ['.ts', '.tsx', '.css']),
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(emojiRegex.test(content), `Unexpected emoji/dingbat found in ${file}`).toBe(false);
    }
  });
});

describe('OWASP CSP, Zero-SAST, Zero-External-CDN & Lazy-Chunk Architecture Guards', () => {
  it('enforces strict OWASP CSP meta policy without unsafe-eval, external CDNs, or localhost blind connect', () => {
    const html = fs.readFileSync(path.join(WEB_ROOT, 'index.html'), 'utf8');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).not.toContain('unsafe-eval');
    expect(html).not.toContain('frame-ancestors');
    expect(html).not.toContain('localhost:');
  });

  it('contains zero SAST dangerous DOM/script sinks across src/', () => {
    const files = collectFiles(SRC_ROOT, ['.ts', '.tsx']).filter((f) => !f.endsWith('.test.ts'));
    const bannedPatterns = [
      /\binnerHTML\b/,
      /\bouterHTML\b/,
      /\bdangerouslySetInnerHTML\b/,
      /\beval\s*\(/,
      /\bnew\s+Function\b/,
      /\bdocument\.write\b/,
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of bannedPatterns) {
        expect(pattern.test(content), `SAST sink ${pattern} matched in ${file}`).toBe(false);
      }
    }
  });

  it('mounts Three.js safely with replaceChildren() and provides SVG fallback', () => {
    const viewportSrc = fs.readFileSync(path.join(SRC_ROOT, 'components/Bridge3DViewport.tsx'), 'utf8');
    expect(viewportSrc).toContain('replaceChildren(');
    expect(viewportSrc).toContain('webglFailed');
    expect(viewportSrc).toContain('fallback-bridge-svg');
  });

  it('keeps 3D viewport persistent (never unmounted on module switch) and lazy-loads heavy chunks', () => {
    const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.tsx'), 'utf8');
    expect(appSrc).toContain("lazy(() => import('./components/Bridge3DViewport'))");
    expect(appSrc).toContain("lazy(() => import('./components/StructuralElementTree'))");
    expect(appSrc).toContain("lazy(() => import('./components/SolverDrawer'))");
    expect(appSrc).toContain("lazy(() => import('./components/TransientDock'))");
    expect(appSrc).toContain("lazy(() => import('./components/PrintableInspectionReport'))");
    // Ensure Bridge3DViewport is rendered unconditionally inside main workspace
    expect(appSrc).not.toContain("activeTab === 'twin3d'");

    const viteCfg = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain("base: '/titan-bridge-fea/'");
    expect(viteCfg).toContain('manualChunks');
    expect(viteCfg).toContain('three-vendor');
    expect(viteCfg).toContain('graphics-aaa');
    expect(viteCfg).toContain('workbench-deep');
  });

  it('enforces Nordic CAE high-contrast dark-slate palette and zero horizontal overflow CSS', () => {
    const css = fs.readFileSync(path.join(SRC_ROOT, 'styles/blueprint.css'), 'utf8');
    expect(css).toContain('overflow-x: clip');
    expect(css).not.toMatch(/html,\s*body[^{]*\{[^}]*overflow-x:\s*hidden/);
    expect(css).toContain('minmax(0, 1fr)');
    expect(css).toContain('@media print');
    expect(css).toContain('#38bdf8');
    expect(css).toContain('#f59e0b');
    expect(css).toContain('#ef4444');
    expect(css).toContain('#10b981');
  });
});
