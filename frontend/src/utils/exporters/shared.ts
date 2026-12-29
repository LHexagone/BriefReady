import type {
  AnalyzeResponse,
  ChangeOrderRecord,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  ResolvedTension,
  ScopeLockState,
  VagueTermResolution,
} from '../../types/brief';
import type { calculateTimeline } from '../timelineCalculator';
import { restorePII, type PiiReplacement } from '../piiMasker';

export interface ProofTrailEntry {
  category: string;
  quote: string;
  sourceLabel: string;
}

export interface ExportBundleInput {
  data: AnalyzeResponse | null;
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  questions: EditableQuestion[];
  resolvedTensions: Record<string, ResolvedTension>;
  resolvedVagueTerms?: Record<string, VagueTermResolution>;
  scopeLock: ScopeLockState;
  exclusions?: string[];
  changeOrders?: ChangeOrderRecord[];
  calculatedTimeline?: ReturnType<typeof calculateTimeline>;
  ambiguityExposure?: { formattedHours: string; formattedCost: string };
  unmaskPii?: boolean;
  piiReplacements?: PiiReplacement[];
}

export function slugifyTitle(title: string): string {
  const cleaned = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (!cleaned || cleaned === 'to-be-confirmed') {
    return 'briefready-project-brief';
  }
  return cleaned.endsWith('-brief') ? cleaned : `${cleaned}-brief`;
}

export function getExportFileBaseName(fields: EditableBriefField[]): string {
  const titleField = fields.find((f) => f.key === 'project_title');
  const slug = slugifyTitle(titleField?.value ?? '');
  return slug.startsWith('briefready-') ? slug : `briefready-${slug}`;
}

export function buildProofTrail(
  data: AnalyzeResponse | null,
  fields: EditableBriefField[],
  resolvedTensions: Record<string, ResolvedTension>,
): ProofTrailEntry[] {
  const entries: ProofTrailEntry[] = [];
  const seen = new Set<string>();

  const push = (category: string, quote: string, sourceLabel?: string | null) => {
    const q = quote.trim();
    const s = sourceLabel?.trim() || 'Client Message';
    const key = `${category}|${q}|${s}`;
    if (!q || seen.has(key)) return;
    seen.add(key);
    entries.push({ category, quote: q, sourceLabel: s });
  };

  for (const field of fields) {
    for (const q of field.supporting_quotes) {
      push(`Brief: ${field.label}`, q.quote, q.source_label);
    }
  }

  if (data) {
    for (const req of data.extracted_requirements) {
      if (req.quote) {
        push(`Requirement (${req.status})`, req.quote, req.source_label);
      }
    }
    for (const t of data.feasibility_tensions) {
      push(`Tension: ${t.title}`, t.quote_a, t.source_label_a);
      push(`Tension: ${t.title}`, t.quote_b, t.source_label_b);
    }
  }

  for (const rt of Object.values(resolvedTensions)) {
    push(
      `Resolved: ${rt.title}`,
      rt.verified_quote.quote,
      rt.verified_quote.source_label,
    );
  }

  return entries;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function csvCell(value: string): string {
  const normalized = (value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[\s\t]*[=+\-@]/.test(normalized) || normalized.startsWith('\t')
    ? `'${normalized}`
    : normalized;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function createPiiRestorer(
  unmaskPii = false,
  piiReplacements: PiiReplacement[] = [],
): (text: string) => string {
  if (!unmaskPii || piiReplacements.length === 0) return (t) => t;
  return (t) => restorePII(t, piiReplacements);
}

export function resolveDocumentTitle(
  fields: EditableBriefField[],
  maybeRestore: (text: string) => string,
  fallback = 'Project Brief',
): string {
  const titleField = fields.find((f) => f.key === 'project_title');
  return titleField && titleField.value !== 'To be confirmed'
    ? maybeRestore(titleField.value)
    : fallback;
}

export async function computeShortHash(canonical: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(canonical);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16)
      .toUpperCase();
  }

  // Deterministic fallback for non-WebCrypto environments
  let h = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export async function computeScopeLockHash(payload: {
  title: string;
  lockedAt: string;
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  assumptions: string[];
  exclusions?: string[];
}): Promise<string> {
  const base: Record<string, unknown> = {
    title: payload.title,
    lockedAt: payload.lockedAt,
    fields: payload.fields.map((f) => ({ k: f.key, v: f.value, a: f.authorship })),
    deliverables: payload.deliverables.map((d) => ({ i: d.item, s: d.status })),
    assumptions: payload.assumptions,
  };
  if (payload.exclusions && payload.exclusions.length > 0) {
    base.exclusions = payload.exclusions;
  }
  const canonical = JSON.stringify(base);
  return computeShortHash(canonical);
}

export function printHtmlViaIframe(html: string, title?: string): boolean {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.parentNode?.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();
  if (title) doc.title = title;

  window.setTimeout(() => {
    const previousTitle = document.title;
    let cleanedUp = false;
    let fallbackTimer: number | null = null;

    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (fallbackTimer !== null) {
        window.clearTimeout?.(fallbackTimer);
        fallbackTimer = null;
      }
      win.removeEventListener?.('afterprint', cleanup);
      document.title = previousTitle;
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    try {
      if (title) document.title = title;
      win.addEventListener?.('afterprint', cleanup);
      win.focus();
      win.print();
    } catch {
      cleanup();
      return;
    }

    // Fallback cleanup in case the browser does not fire afterprint (e.g. headless/cancelled)
    fallbackTimer = window.setTimeout(cleanup, 60_000);
  }, 150);

  return true;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
