import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exportBriefPdf,
  formatClientReadyHtml,
  formatClientReadyMarkdown,
  getExportFileBaseName,
  slugifyTitle,
} from '../exporters';
import {
  clearAllLocalHistory,
  isLocalHistoryEnabled,
  listSnapshots,
  loadActiveWorkspace,
  saveActiveWorkspace,
  saveSnapshot,
  setLocalHistoryEnabled,
} from '../storage';
import { validateUploadFiles } from '../../components/InputPane';
import type {
  AnalyzeResponse,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  PersistedWorkspace,
  ScopeLockState,
} from '../../types/brief';

function makeLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('validateUploadFiles', () => {
  it('accepts valid pdf, docx, txt, and image files up to 3 files and 5 MB', () => {
    const f1 = new File(['hello'], 'brief.pdf', { type: 'application/pdf' });
    const f2 = new File(['world'], 'notes.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const f3 = new File(['chat'], 'thread.txt', { type: 'text/plain' });

    const res = validateUploadFiles([f1, f2, f3], 0);
    expect(res.error).toBeNull();
    expect(res.accepted).toHaveLength(3);

    const png = new File(['img'], 'screen.png', { type: 'image/png' });
    const jpg = new File(['img'], 'photo.jpg', { type: 'image/jpeg' });
    const jpeg = new File(['img'], 'scan.JPEG', { type: 'image/jpeg' });
    const webp = new File(['img'], 'shot.webp', { type: 'image/webp' });
    expect(validateUploadFiles([png, jpg, jpeg], 0).error).toBeNull();
    expect(validateUploadFiles([webp], 0).error).toBeNull();
  });

  it('rejects unsupported extensions, empty files, oversized files, and >3 files', () => {
    const zip = new File(['x'], 'archive.zip', { type: 'application/zip' });
    expect(validateUploadFiles([zip], 0).error).toMatch(/Unsupported file type/i);

    const empty = new File([], 'empty.txt', { type: 'text/plain' });
    expect(validateUploadFiles([empty], 0).error).toMatch(/empty/i);

    const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.pdf', { type: 'application/pdf' });
    expect(validateUploadFiles([huge], 0).error).toMatch(/5 MB/i);

    const extra = new File(['ok'], 'fourth.txt', { type: 'text/plain' });
    expect(validateUploadFiles([extra], 3).error).toMatch(/at most 3 files/i);
  });
});

describe('exporters', () => {
  const fields: EditableBriefField[] = [
    {
      key: 'project_title',
      label: 'Project Title',
      value: 'Acme Brochure Site',
      authorship: 'Client-Stated',
      original_value: 'Acme Brochure Site',
      original_authorship: 'Client-Stated',
      supporting_quotes: [
        {
          quote: '3-page brochure site',
          start_index: 0,
          end_index: 20,
          source_label: 'Message 1 — Maya',
        },
      ],
      builder_notes: 'Exclude blog from Phase 1',
    },
    {
      key: 'timeline',
      label: 'Timeline',
      value: 'To be confirmed',
      authorship: 'To be confirmed',
      original_value: 'To be confirmed',
      original_authorship: 'To be confirmed',
      supporting_quotes: [],
      builder_notes: '',
    },
  ];
  const deliverables: EditableDeliverable[] = [
    {
      id: 'd1',
      item: '3-page brochure site',
      status: 'Confirmed',
      quote: '3-page brochure site',
      start_index: 0,
      end_index: 20,
    },
  ];
  const questions: EditableQuestion[] = [
    {
      id: 'q-1',
      priority: 'P0',
      question: 'What is the target launch date?',
      reason: 'Missing timeline',
      risk_type: 'Timeline',
      selected: true,
    },
  ];
  const scopeLock: ScopeLockState = {
    locked: true,
    lockedAt: '2026-12-27 20:00',
    acknowledgedAssumptions: ['Timeline (To be confirmed)'],
  };

  it('slugifies project titles cleanly', () => {
    expect(slugifyTitle('Acme Brochure Site!')).toBe('acme-brochure-site-brief');
    expect(slugifyTitle('To be confirmed')).toBe('briefready-project-brief');
  });

  it('derives export base filenames from the project_title field', () => {
    expect(getExportFileBaseName(fields)).toBe('briefready-acme-brochure-site-brief');
    expect(
      getExportFileBaseName([{ ...fields[0], value: 'To be confirmed' }]),
    ).toBe('briefready-project-brief');
    expect(
      getExportFileBaseName([{ ...fields[0], value: 'BriefReady Portal' }]),
    ).toBe('briefready-portal-brief');
    expect(getExportFileBaseName([])).toBe('briefready-project-brief');
  });

  it('sets document.title and iframe document.title to project filename during PDF export and restores it', () => {
    vi.useFakeTimers();
    const originalWindow = globalThis.window;
    const originalDocument = globalThis.document;

    let titleAtPrint = '';
    const iframeDoc = {
      title: '',
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
    };
    const parentNode = {
      removeChild: vi.fn(),
    };
    const iframeWin = {
      document: iframeDoc,
      focus: vi.fn(),
      print: vi.fn(() => {
        titleAtPrint = mockDocument.title;
      }),
      addEventListener: vi.fn(),
    };
    const iframeEl = {
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      contentDocument: iframeDoc,
      contentWindow: iframeWin,
      parentNode,
    };
    const mockDocument = {
      title: 'BriefReady — Project Brief Review Tool',
      createElement: vi.fn(() => iframeEl),
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    };
    const mockWindow = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      addEventListener: vi.fn(),
    };

    vi.stubGlobal('document', mockDocument);
    vi.stubGlobal('window', mockWindow);

    try {
      const ok = exportBriefPdf({
        data: null,
        fields,
        deliverables,
        questions,
        resolvedTensions: {},
        scopeLock,
      });
      expect(ok).toBe(true);
      expect(iframeDoc.title).toBe('briefready-acme-brochure-site-brief');

      vi.advanceTimersByTime(150);
      expect(iframeWin.print).toHaveBeenCalledTimes(1);
      expect(titleAtPrint).toBe('briefready-acme-brochure-site-brief');

      vi.advanceTimersByTime(60_000);
      expect(mockDocument.title).toBe('BriefReady — Project Brief Review Tool');
      expect(parentNode.removeChild).toHaveBeenCalledWith(iframeEl);
    } finally {
      vi.stubGlobal('document', originalDocument);
      vi.stubGlobal('window', originalWindow);
      vi.useRealTimers();
    }
  });

  it('generates Markdown and HTML exports with Proof Trail Appendix and authorship tags', () => {
    const bundle = {
      data: null as AnalyzeResponse | null,
      fields,
      deliverables,
      questions,
      resolvedTensions: {},
      scopeLock,
    };

    const md = formatClientReadyMarkdown(bundle);
    expect(md).toContain('# Acme Brochure Site');
    expect(md).toContain('Scope-Locked');
    expect(md).toContain('[Client-Stated]');
    expect(md).toContain('## Proof Trail Appendix');
    expect(md).toContain('3-page brochure site');
    expect(md).toContain('Message 1 — Maya');

    const html = formatClientReadyHtml(bundle);
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Proof Trail Appendix');
    expect(html).toContain('Exclude blog from Phase 1');
    expect(html).toContain('Timeline (To be confirmed)');
    expect(html).toContain('@page');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain('.no-print');
    expect(html).toContain('1 / 1 confirmed');
    expect(html).toContain('Scope-Locked');
    expect(html).not.toContain('2026-12-27 20:00');
    expect(html).not.toContain('Exported');
    expect(html).toContain('P0 • Must-Answer');
    expect(html).toContain('Missing timeline');
  });

  it('renders resolved tensions section and escapes HTML special characters safely', () => {
    const html = formatClientReadyHtml({
      data: null,
      fields: [
        {
          ...fields[0],
          value: 'Portal <script>alert(1)</script>',
        },
      ],
      deliverables,
      questions,
      resolvedTensions: {
        t1: {
          tension_id: 't1',
          title: 'Launch date vs full CMS',
          resolution_summary: 'Ship brochure site first; CMS moves to Phase 2.',
          verified_quote: {
            quote: 'Launch brochure site first <now>',
            start_index: 0,
            end_index: 32,
            source_label: 'Reply 2 — Maya',
          },
        },
      },
      scopeLock,
    });

    expect(html).toContain('Resolved Conflicts &amp; Decisions');
    expect(html).toContain('Launch date vs full CMS');
    expect(html).toContain('Ship brochure site first; CMS moves to Phase 2.');
    expect(html).toContain('Reply 2 — Maya');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('storage (opt-in defaults to OFF)', () => {
  beforeEach(() => {
    const mock = makeLocalStorageMock();
    vi.stubGlobal('window', { localStorage: mock });
  });

  it('defaults local history to OFF (false)', () => {
    expect(isLocalHistoryEnabled()).toBe(false);
    setLocalHistoryEnabled(true);
    expect(isLocalHistoryEnabled()).toBe(true);
  });

  it('saves, restores, snapshots, and clears local workspace history', () => {
    const sampleWorkspace: PersistedWorkspace = {
      rawText: 'Build a website',
      result: {
        normalized_text: 'Build a website',
        audit_summary: { input_char_count: 15, verified_quotes_count: 1, filtered_claims_count: 0 },
        extracted_requirements: [],
        vague_terms: [],
        feasibility_tensions: [],
        draft_brief: {} as AnalyzeResponse['draft_brief'],
        deliverables_checklist: [],
        client_questions: [],
      },
      briefFields: [],
      deliverables: [],
      questions: [],
      resolvedTensions: {},
      replyRound: 1,
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      updatedAt: new Date().toISOString(),
    };

    expect(saveActiveWorkspace(sampleWorkspace).ok).toBe(true);
    expect(loadActiveWorkspace()?.rawText).toBe('Build a website');

    const snapRes = saveSnapshot('Initial Review', sampleWorkspace);
    expect(snapRes.ok).toBe(true);
    expect(listSnapshots()).toHaveLength(1);

    clearAllLocalHistory();
    expect(loadActiveWorkspace()).toBeNull();
    expect(listSnapshots()).toHaveLength(0);
  });

  it('handles QuotaExceededError gracefully without throwing', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        },
        removeItem: () => {},
      },
    });
    const res = setLocalHistoryEnabled(true);
    expect(res.ok).toBe(false);
    expect(res.quotaExceeded).toBe(true);
  });
});
