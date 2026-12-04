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
    expect(enKeys.length).toBeGreaterThan(70);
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

  it('translates all 4 tab titles distinctly between EN and VI', () => {
    expect(TRANSLATIONS.en.tabs.twin3d).not.toBe(TRANSLATIONS.vi.tabs.twin3d);
    expect(TRANSLATIONS.en.tabs.stressFea).not.toBe(TRANSLATIONS.vi.tabs.stressFea);
    expect(TRANSLATIONS.en.tabs.flutterTmd).not.toBe(TRANSLATIONS.vi.tabs.flutterTmd);
    expect(TRANSLATIONS.en.tabs.eurocodeExport).not.toBe(TRANSLATIONS.vi.tabs.eurocodeExport);
  });

  it('contains zero UI emojis across all source, stylesheet, and HTML files', () => {
    const emojiRegex = /\p{Extended_Pictographic}/u;
    const files = [
      path.join(WEB_ROOT, 'index.html'),
      ...collectFiles(SRC_ROOT, ['.ts', '.tsx', '.css']),
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(emojiRegex.test(content), `Unexpected emoji found in ${file}`).toBe(false);
    }
  });
});

describe('OWASP CSP, Zero-SAST & Code-Splitting Architecture Guards', () => {
  it('enforces strict OWASP CSP meta policy without unsafe-eval or meta frame-ancestors warning', () => {
    const html = fs.readFileSync(path.join(WEB_ROOT, 'index.html'), 'utf8');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).not.toContain('unsafe-eval');
    expect(html).not.toContain('frame-ancestors');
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
    expect(viewportSrc).toContain('OrbitControls');
  });

  it('lazy-loads 3D viewport and analytical tabs via React.lazy and splits vendor chunks in Vite config', () => {
    const appSrc = fs.readFileSync(path.join(SRC_ROOT, 'App.tsx'), 'utf8');
    expect(appSrc).toContain("lazy(() => import('./components/Bridge3DViewport'))");
    expect(appSrc).toContain("lazy(() => import('./components/StressBendingTab'))");
    expect(appSrc).toContain("lazy(() => import('./components/FlutterTmdTab'))");
    expect(appSrc).toContain("lazy(() => import('./components/EurocodeExportTab'))");

    const viteCfg = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain("base: '/titan-bridge-fea/'");
    expect(viteCfg).toContain('manualChunks');
    expect(viteCfg).toContain('three-vendor');
  });

  it('defines Structural Blueprint Daylight palette variables accurately', () => {
    const css = fs.readFileSync(path.join(SRC_ROOT, 'styles/blueprint.css'), 'utf8');
    expect(css).toContain('#F4F7FA');
    expect(css).toContain('#FFFFFF');
    expect(css).toContain('#CBD5E1');
    expect(css).toContain('#1E3A8A');
    expect(css).toContain('#0369A1');
    expect(css).toContain('#D97706');
    expect(css).toContain('#DC2626');
  });
});
