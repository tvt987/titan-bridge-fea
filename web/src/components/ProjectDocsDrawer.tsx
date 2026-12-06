import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Locale } from '../i18n/translations';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';

export interface ProjectDocEntry {
  readonly id: string;
  readonly filename: string;
  readonly code: string;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly content: string;
}

export const PROJECT_DOCS_ENTRIES: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    filename: 'docs/01-project-overview.md',
    code: '01',
    labelVi: 'Tổng Quan',
    labelEn: 'Overview',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    filename: 'docs/02-user-guide.md',
    code: '02',
    labelVi: 'Hướng Dẫn',
    labelEn: 'User Guide',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    filename: 'docs/03-tech-architecture.md',
    code: '03',
    labelVi: 'Công Nghệ',
    labelEn: 'Tech & Arch',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    filename: 'docs/04-engineering-skills.md',
    code: '04',
    labelVi: 'Kỹ Năng',
    labelEn: 'Eng Skills',
    content: skillsDoc,
  },
];

interface TocSection {
  readonly id: string;
  readonly text: string;
}

type MarkdownBlock =
  | { readonly type: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly id: string; readonly text: string }
  | { readonly type: 'hr' }
  | { readonly type: 'code'; readonly lang: string; readonly code: string }
  | { readonly type: 'blockquote'; readonly lines: readonly string[] }
  | {
      readonly type: 'table';
      readonly headers: readonly string[];
      readonly alignments: readonly ('left' | 'center' | 'right')[];
      readonly rows: readonly (readonly string[])[];
    }
  | { readonly type: 'list'; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly type: 'paragraph'; readonly text: string };

function slugifyHeading(raw: string, index: number): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned ? `sec-${cleaned}-${index}` : `sec-heading-${index}`;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableCells(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function parseTableAlignments(line: string): ('left' | 'center' | 'right')[] {
  return splitTableCells(line).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function parseMarkdownDocument(rawContent: string): {
  readonly blocks: readonly MarkdownBlock[];
  readonly sections: readonly TocSection[];
} {
  const normalized = rawContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  const sections: TocSection[] = [];
  let headingCounter = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // ATX Headings (#..####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const id = slugifyHeading(text, headingCounter);
      headingCounter += 1;
      blocks.push({ type: 'heading', level, id, text });
      if (level === 2) {
        sections.push({ id, text });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableCells(lines[i]);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowTrim = lines[i].trim();
        if (!rowTrim || !rowTrim.includes('|')) break;
        rows.push(splitTableCells(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        cur.startsWith('#') ||
        cur.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, sections };
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx}`;
    tokenIdx += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="docs-inline-code mono">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="docs-strong">
          {renderInlineMarkdown(token.slice(2, -2), `${key}-b`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="docs-em">
          {renderInlineMarkdown(token.slice(1, -1), `${key}-i`)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = linkMatch[2].trim();
        if (/^https?:\/\//i.test(href)) {
          nodes.push(
            <a key={key} className="docs-link" href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>,
          );
        } else {
          nodes.push(
            <span key={key} className="docs-ref mono">
              {label}
            </span>,
          );
        }
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface ProjectDocsDrawerProps {
  readonly locale: Locale;
  readonly defaultOpen?: boolean;
  readonly hideLauncher?: boolean;
  readonly onRequestClose?: () => void;
}

export default function ProjectDocsDrawer({
  locale,
  defaultOpen = false,
  hideLauncher = false,
  onRequestClose,
}: ProjectDocsDrawerProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const closeDrawer = useCallback(() => {
    setIsOpen(false);
    onRequestClose?.();
  }, [onRequestClose]);

  const activeDoc = PROJECT_DOCS_ENTRIES[activeTab] ?? PROJECT_DOCS_ENTRIES[0];
  const parsed = useMemo(() => parseMarkdownDocument(activeDoc.content), [activeDoc.content]);

  // Pause background WebGL stage whenever the Docs Reader drawer is open (0% GPU while reading)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: isOpen } }));
    return () => {
      if (isOpen) {
        window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
      }
    };
  }, [isOpen]);

  // Escape key closes drawer cleanly
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, closeDrawer]);

  // Reset reader scroll to top when switching documents
  useEffect(() => {
    if (isOpen && bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeTab, isOpen]);

  const handleCopyMarkdown = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeDoc.content);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  }, [activeDoc.content]);

  const handleJumpToSection = useCallback((sectionId: string) => {
    const host = bodyRef.current;
    if (!host) return;
    const target = host.querySelector(`[data-doc-section="${sectionId}"]`);
    if (target instanceof HTMLElement) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const launcherLabel = locale === 'vi' ? 'Tài Liệu Dự Án' : 'Docs & Tech';
  const drawerHeading = locale === 'vi' ? 'Hồ Sơ Kỹ Thuật Dự Án' : 'Engineering Dossier & Docs';
  const copyLabel = copied
    ? locale === 'vi'
      ? 'Đã Sao Chép'
      : 'Copied'
    : locale === 'vi'
      ? 'Sao Chép .md'
      : 'Copy Markdown';
  const closeLabel = locale === 'vi' ? 'Đóng' : 'Close';
  const tocHeading = locale === 'vi' ? 'Mục Lục Nhanh' : 'Quick Sections';

  const modalNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="docs-modal-backdrop no-print"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeDrawer();
              }
            }}
          >
            <section
              className="docs-drawer-shell"
              role="dialog"
              aria-modal="true"
              aria-label={drawerHeading}
              data-testid="project-docs-drawer"
            >
              {/* Top Dossier Header */}
              <header className="docs-drawer-head">
                <div className="docs-head-title-wrap">
                  <span className="docs-head-icon" aria-hidden="true">
                    <svg viewBox="0 0 20 20" width="16" height="16">
                      <path
                        d="M4 3h8l4 4v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 3v4h4M6.5 10.5h7M6.5 13.5h5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <div className="docs-head-text">
                    <h2 className="docs-head-title">{drawerHeading}</h2>
                    <span className="docs-head-file mono">{activeDoc.filename}</span>
                  </div>
                </div>

                <div className="docs-head-actions">
                  <button
                    type="button"
                    className={`docs-action-btn ${copied ? 'copied' : ''}`}
                    onClick={handleCopyMarkdown}
                  >
                    {copyLabel}
                  </button>
                  <button
                    type="button"
                    className="docs-action-btn close-btn"
                    onClick={closeDrawer}
                  >
                    {closeLabel} (Esc)
                  </button>
                </div>
              </header>

              {/* 4-File Document Tabs */}
              <nav className="docs-tab-strip" role="tablist" aria-label={drawerHeading}>
                {PROJECT_DOCS_ENTRIES.map((doc, idx) => (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === idx}
                    data-testid={`project-docs-tab-${idx}`}
                    className={`docs-tab-btn ${activeTab === idx ? 'active' : ''}`}
                    onClick={() => setActiveTab(idx)}
                  >
                    <span className="docs-tab-num mono">{doc.code}</span>
                    <span className="docs-tab-label">
                      {locale === 'vi' ? doc.labelVi : `${doc.labelVi} / ${doc.labelEn}`}
                    </span>
                  </button>
                ))}
              </nav>

              {/* Quick Section Jump Strip */}
              {parsed.sections.length > 0 && (
                <div className="docs-toc-strip" aria-label={tocHeading}>
                  <span className="docs-toc-label mono">{tocHeading}:</span>
                  <div className="docs-toc-pills">
                    {parsed.sections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        className="docs-toc-pill"
                        onClick={() => handleJumpToSection(sec.id)}
                      >
                        {sec.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Pure React JSX Markdown Content */}
              <div ref={bodyRef} className="docs-reader-body">
                <article className="docs-md-article">
                  {parsed.blocks.map((block, bIdx) => {
                    const key = `${activeDoc.id}-b-${bIdx}`;
                    if (block.type === 'heading') {
                      const content = renderInlineMarkdown(block.text, key);
                      if (block.level === 1) {
                        return (
                          <h1 key={key} data-doc-section={block.id} className="docs-h1">
                            {content}
                          </h1>
                        );
                      }
                      if (block.level === 2) {
                        return (
                          <h2 key={key} data-doc-section={block.id} className="docs-h2">
                            {content}
                          </h2>
                        );
                      }
                      if (block.level === 3) {
                        return (
                          <h3 key={key} data-doc-section={block.id} className="docs-h3">
                            {content}
                          </h3>
                        );
                      }
                      return (
                        <h4 key={key} data-doc-section={block.id} className="docs-h4">
                          {content}
                        </h4>
                      );
                    }

                    if (block.type === 'hr') {
                      return <hr key={key} className="docs-hr" />;
                    }

                    if (block.type === 'code') {
                      return (
                        <div key={key} className="docs-code-block">
                          {block.lang && <span className="docs-code-lang mono">{block.lang}</span>}
                          <pre className="docs-pre mono">
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );
                    }

                    if (block.type === 'blockquote') {
                      return (
                        <blockquote key={key} className="docs-quote">
                          {block.lines.map((line, lIdx) => (
                            <p key={`${key}-q-${lIdx}`}>{renderInlineMarkdown(line, `${key}-q-${lIdx}`)}</p>
                          ))}
                        </blockquote>
                      );
                    }

                    if (block.type === 'table') {
                      return (
                        <div key={key} className="docs-table-wrap">
                          <table className="docs-table">
                            <thead>
                              <tr>
                                {block.headers.map((header, hIdx) => (
                                  <th
                                    key={`${key}-th-${hIdx}`}
                                    style={{ textAlign: block.alignments[hIdx] ?? 'left' }}
                                  >
                                    {renderInlineMarkdown(header, `${key}-th-${hIdx}`)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr key={`${key}-tr-${rIdx}`}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={`${key}-td-${rIdx}-${cIdx}`}
                                      style={{ textAlign: block.alignments[cIdx] ?? 'left' }}
                                    >
                                      {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }

                    if (block.type === 'list') {
                      const ListTag = block.ordered ? 'ol' : 'ul';
                      return (
                        <ListTag key={key} className={block.ordered ? 'docs-ol' : 'docs-ul'}>
                          {block.items.map((item, itIdx) => (
                            <li key={`${key}-li-${itIdx}`}>
                              {renderInlineMarkdown(item, `${key}-li-${itIdx}`)}
                            </li>
                          ))}
                        </ListTag>
                      );
                    }

                    return (
                      <p key={key} className="docs-p">
                        {renderInlineMarkdown(block.text, key)}
                      </p>
                    );
                  })}
                </article>
              </div>
            </section>
          </div>,
          document.body,
        )
      : null;

  return (
    <Fragment>
      {!hideLauncher && (
        <button
          type="button"
          className={`cmd-docs-btn ${isOpen ? 'active' : ''}`}
          data-testid="project-docs-launcher"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          <svg viewBox="0 0 18 18" width="13" height="13" aria-hidden="true">
            <path
              d="M3.5 2.5h7.2l3.8 3.8v9.2a.8.8 0 0 1-.8.8H3.5a.8.8 0 0 1-.8-.8V3.3a.8.8 0 0 1 .8-.8z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M10.7 2.5v3.8h3.8M5.6 9.6h6.4M5.6 12.4h4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <span>{launcherLabel}</span>
        </button>
      )}
      {modalNode}
    </Fragment>
  );
}
