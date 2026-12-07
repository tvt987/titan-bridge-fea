import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECT_DOCS_ENTRIES } from '../ProjectDocsDrawer';

const WEB_ROOT = path.resolve(__dirname, '../../..');
const REPO_ROOT = path.resolve(WEB_ROOT, '..');
const EXPECTED_FILES = [
  '01-project-overview.md',
  '02-user-guide.md',
  '03-tech-architecture.md',
  '04-engineering-skills.md',
] as const;

const EMOJI_OR_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const RAW_HTML_INJECTION_RE = /<\s*(script|iframe|object|embed|style|svg|img|a|div|span)\b|javascript:|on(error|load|click)\s*=/i;

describe('Project Documentation Dossier & Embedded Docs Reader Guards', () => {
  it('loads all 4 standalone markdown documents non-empty via Vite ?raw imports', () => {
    expect(PROJECT_DOCS_ENTRIES).toHaveLength(4);
    PROJECT_DOCS_ENTRIES.forEach((entry, idx) => {
      expect(entry.filename).toBe(`docs/${EXPECTED_FILES[idx]}`);
      expect(entry.content.trim().length).toBeGreaterThan(2000);
      expect(entry.content).toContain('# ');
      expect(entry.content).toContain('## ');
    });
  });

  it('keeps web/docs/ and repository-root docs/ byte-for-byte identical across all 4 files', () => {
    for (const filename of EXPECTED_FILES) {
      const webDocPath = path.join(WEB_ROOT, 'docs', filename);
      const rootDocPath = path.join(REPO_ROOT, 'docs', filename);
      expect(fs.existsSync(webDocPath), `Missing ${webDocPath}`).toBe(true);
      expect(fs.existsSync(rootDocPath), `Missing ${rootDocPath}`).toBe(true);

      const webBytes = fs.readFileSync(webDocPath);
      const rootBytes = fs.readFileSync(rootDocPath);
      expect(webBytes.equals(rootBytes), `Drift detected between web/docs/${filename} and docs/${filename}`).toBe(true);
    }
  });

  it('grounds every document in factual Titan Bridge FEA codebase architecture and controls', () => {
    const [overview, userGuide, techArch, skills] = PROJECT_DOCS_ENTRIES.map((d) => d.content);

    expect(overview).toContain('TITAN-FJORD-40');
    expect(overview).toContain('.NET 10');
    expect(overview).toContain('Den Hartog');
    expect(overview).toContain('Living World');

    expect(userGuide).toContain('Fjord Span');
    expect(userGuide).toContain('Cable Bot Patrol');
    expect(userGuide).toContain('Heavy Convoy');
    expect(userGuide).toContain('Storm Gust');
    expect(userGuide).toContain('Drone LiDAR Scan');
    expect(userGuide).toContain('Box Cutaway');

    expect(techArch).toContain('19.0.0');
    expect(techArch).toContain('0.174.0');
    expect(techArch).toContain('SwiftShader');
    expect(techArch).toContain('PointLight');
    expect(techArch).toContain('tvt:pause-bg-webgl');
    expect(techArch).toContain("default-src 'self'");

    expect(skills).toContain('golden_vectors.json');
    expect(skills).toContain('SHA-256');
    expect(skills).toContain('InstancedMesh');
    expect(skills).toContain('Playwright');
  });

  it('contains zero UI emojis, dingbats, or raw HTML injection patterns across all 4 docs and drawer source', () => {
    for (const entry of PROJECT_DOCS_ENTRIES) {
      expect(EMOJI_OR_DINGBAT_RE.test(entry.content), `Emoji/dingbat found in ${entry.filename}`).toBe(false);
      expect(RAW_HTML_INJECTION_RE.test(entry.content), `HTML injection tag found in ${entry.filename}`).toBe(false);
    }

    const drawerSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/components/ProjectDocsDrawer.tsx'), 'utf8');
    expect(EMOJI_OR_DINGBAT_RE.test(drawerSrc)).toBe(false);
    expect(drawerSrc).not.toMatch(/\bdangerouslySetInnerHTML\b|\binnerHTML\b|\beval\s*\(|\bnew\s+Function\b/);
    expect(drawerSrc).toContain('tvt:pause-bg-webgl');
    expect(drawerSrc).toContain('data-testid="project-docs-launcher"');
    expect(drawerSrc).toContain('data-testid="project-docs-drawer"');
    expect(drawerSrc).toContain('data-testid={`project-docs-tab-${idx}`}');
  });
});
