import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Link2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { SAMPLE_MESSAGES } from '../data/samples';
import type { AnalyzeResponse, HighlightSpan } from '../types/brief';
import { maskPII } from '../utils/piiMasker';

type HighlightKind = 'confirmed' | 'unclear' | 'tension' | 'pii';

interface RawMark {
  start: number;
  end: number;
  kind: HighlightKind;
  priority: number;
  label?: string;
}

interface TextSegment {
  start: number;
  end: number;
  text: string;
  kind: HighlightKind | null;
  isActive: boolean;
  label?: string;
}

interface QuoteHighlighterProps {
  data: AnalyzeResponse;
  activeSpans: HighlightSpan[];
  maskEnabled: boolean;
  onClearActive: () => void;
  onCopyOriginal: () => void;
  onSelectSample: (sampleId: string) => void;
  onEditOriginal: () => void;
}

function buildSegments(
  text: string,
  marks: RawMark[],
  activeSpans: HighlightSpan[],
): TextSegment[] {
  const len = text.length;
  if (len === 0) return [];

  const points = new Set<number>([0, len]);
  for (const m of marks) {
    if (m.start >= 0 && m.end <= len && m.start < m.end) {
      points.add(m.start);
      points.add(m.end);
    }
  }
  for (const a of activeSpans) {
    if (a.start >= 0 && a.end <= len && a.start < a.end) {
      points.add(a.start);
      points.add(a.end);
    }
  }

  const sorted = Array.from(points).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;

    let bestKind: HighlightKind | null = null;
    let bestPriority = -1;
    let bestLabel: string | undefined;
    for (const m of marks) {
      if (m.start <= start && m.end >= end && m.priority > bestPriority) {
        bestKind = m.kind;
        bestPriority = m.priority;
        bestLabel = m.label;
      }
    }

    const isActive = activeSpans.some((a) => a.start <= start && a.end >= end);

    segments.push({
      start,
      end,
      text: text.slice(start, end),
      kind: bestKind,
      isActive,
      label: bestLabel,
    });
  }

  return segments;
}

const KIND_STYLES: Record<Exclude<HighlightKind, 'pii'>, React.CSSProperties> = {
  confirmed: {
    backgroundColor: 'var(--tint-success)',
    borderLeft: '3px solid var(--accent-success)',
    color: 'var(--text-primary)',
    padding: '1px 5px',
    borderRadius: '4px',
  },
  unclear: {
    backgroundColor: 'var(--tint-warning)',
    borderLeft: '3px solid var(--accent-warning)',
    color: 'var(--text-primary)',
    padding: '1px 5px',
    borderRadius: '4px',
  },
  tension: {
    backgroundColor: 'var(--tint-danger)',
    borderLeft: '3px solid var(--accent-danger)',
    color: 'var(--text-primary)',
    padding: '1px 5px',
    borderRadius: '4px',
  },
};

const PII_TOKEN_REGEX = /\[REDACTED (?:EMAIL|PHONE|NAME|LOCATION)\]/g;

export function QuoteHighlighter({
  data,
  activeSpans,
  maskEnabled,
  onClearActive,
  onCopyOriginal,
  onSelectSample,
  onEditOriginal,
}: QuoteHighlighterProps) {
  const activeRef = useRef<HTMLElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(true);

  const piiPreview = useMemo(
    () => (maskEnabled ? maskPII(data.normalized_text) : null),
    [data.normalized_text, maskEnabled],
  );
  const totalRedacted = piiPreview
    ? piiPreview.emailCount +
      piiPreview.phoneCount +
      piiPreview.nameCount +
      piiPreview.locationCount
    : 0;

  const allMarks = useMemo(() => {
    const marks: RawMark[] = [];

    for (const req of data.extracted_requirements) {
      if (req.start_index !== null && req.end_index !== null) {
        if (req.status === 'Confirmed') {
          marks.push({
            start: req.start_index,
            end: req.end_index,
            kind: 'confirmed',
            priority: 1,
          });
        } else if (req.status === 'Unclear') {
          marks.push({
            start: req.start_index,
            end: req.end_index,
            kind: 'unclear',
            priority: 2,
          });
        }
      }
    }

    for (const vt of data.vague_terms) {
      marks.push({ start: vt.start_index, end: vt.end_index, kind: 'unclear', priority: 2 });
    }

    for (const t of data.feasibility_tensions) {
      marks.push({ start: t.start_a, end: t.end_a, kind: 'tension', priority: 3 });
      marks.push({ start: t.start_b, end: t.end_b, kind: 'tension', priority: 3 });
    }

    const sourceText = data.normalized_text;
    let m: RegExpExecArray | null;
    const regex = new RegExp(PII_TOKEN_REGEX.source, 'g');
    while ((m = regex.exec(sourceText)) !== null) {
      marks.push({
        start: m.index,
        end: m.index + m[0].length,
        kind: 'pii',
        priority: 10,
      });
    }

    return marks;
  }, [data]);

  const segments = useMemo(
    () => buildSegments(data.normalized_text, allMarks, activeSpans),
    [data.normalized_text, allMarks, activeSpans],
  );

  const sourceGroups = data.segments ?? [];
  const hasMultipleSegments = sourceGroups.length > 1;

  useEffect(() => {
    if (activeSpans.length > 0) {
      setMobileOpen(true);
      if (activeRef.current) {
        activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeSpans]);

  let assignedActiveRef = false;

  const renderSpans = (spans: TextSegment[]) =>
    spans.map((seg) => {
      if (!seg.kind && !seg.isActive) {
        return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
      }

      if (seg.kind === 'pii') {
        return (
          <span
            key={`${seg.start}-${seg.end}`}
            className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-[#3E4452] bg-[#0B0C10] px-1.5 py-0.5 align-middle font-mono text-[11px] font-medium"
            style={{ color: 'var(--accent-success)' }}
            title="Masked locally by BriefReady"
          >
            <Lock className="h-2.5 w-2.5" strokeWidth={1.5} aria-hidden="true" />
            {seg.text}
          </span>
        );
      }

      const shouldAttachRef = seg.isActive && !assignedActiveRef;
      if (shouldAttachRef) assignedActiveRef = true;

      const style: React.CSSProperties = seg.kind
        ? KIND_STYLES[seg.kind]
        : {
            backgroundColor: 'var(--tint-info)',
            borderLeft: '3px solid var(--accent-info)',
            color: 'var(--text-primary)',
            padding: '1px 5px',
            borderRadius: '4px',
          };

      return (
        <mark
          key={`${seg.start}-${seg.end}`}
          ref={shouldAttachRef ? activeRef : undefined}
          data-active-highlight={shouldAttachRef ? 'true' : undefined}
          style={style}
          className={seg.isActive ? 'highlight-active' : ''}
        >
          {seg.text}
        </mark>
      );
    });

  return (
    <aside
      aria-label="Original client message with verified highlights"
      className="panel flex flex-col overflow-hidden lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-5.5rem)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-[#F1F5F9]">
            Client Request
          </h2>
          {hasMultipleSegments && (
            <span className="rounded-full border border-[#3E4452] bg-[#1B1E26] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
              {sourceGroups.length} segments
            </span>
          )}
          <button
            type="button"
            onClick={onCopyOriginal}
            title="Copy message text"
            aria-label="Copy original client request"
            className="rounded p-1 text-[#94A3B8] hover:bg-[#1B1E26] hover:text-[#F1F5F9]"
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              e.target.value = '';
              if (val === 'paste') {
                onEditOriginal();
              } else if (val) {
                onSelectSample(val);
              }
            }}
            aria-label="Switch sample client message"
            className="h-[28px] cursor-pointer rounded-full border border-[#3E4452] bg-[#1B1E26] px-2.5 text-[11px] font-medium text-[#94A3B8] focus:border-[#6CA4F8] focus:outline-none"
          >
            <option value="" disabled>
              Load sample…
            </option>
            {SAMPLE_MESSAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
            <option value="paste">+ Paste / Upload…</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Collapse original message' : 'Expand original message'}
            className="btn-secondary h-[28px] px-2 lg:hidden"
          >
            {mobileOpen ? (
              <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className={`${mobileOpen ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col lg:flex`}>
        {/* Legend + Linked quote pill + Edit */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242834] bg-[#181b23]/70 px-4 py-2 text-[11px] font-medium text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-success)' }} />
              Confirmed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-warning)' }} />
              Unclear
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-danger)' }} />
              Tension
            </span>
            {activeSpans.length > 0 && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                style={{
                  borderColor: 'rgba(108, 164, 248, 0.4)',
                  backgroundColor: 'var(--tint-info)',
                  color: 'var(--accent-info)',
                }}
              >
                <Link2 className="h-2.5 w-2.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {activeSpans.length} linked
                <button
                  type="button"
                  onClick={onClearActive}
                  className="ml-0.5 font-semibold underline hover:text-[#F1F5F9]"
                >
                  Clear
                </button>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onEditOriginal}
            className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <Edit3 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Edit
          </button>
        </div>

        {/* Highlighted body (grouped by source_label when multi-segment) */}
        <div className="min-h-0 max-h-72 flex-1 overflow-y-auto p-4 lg:max-h-[calc(100vh-14.5rem)]">
          {(data.pii_redacted_server_side || (maskEnabled && totalRedacted > 0)) && (
            <div
              className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#242834] px-3 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'rgba(110, 231, 160, 0.06)',
                color: 'var(--accent-success)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {data.pii_redacted_server_side
                  ? 'Uploaded file PII redacted in-memory before analysis.'
                  : 'Personal info masked locally in this view.'}
              </span>
            </div>
          )}
          {hasMultipleSegments ? (
            <div className="space-y-3">
              {sourceGroups.map((group) => {
                const localMarks: RawMark[] = allMarks
                  .filter(
                    (m) =>
                      m.start < group.char_offset_end && m.end > group.char_offset_start,
                  )
                  .map((m) => ({
                    ...m,
                    start: Math.max(0, m.start - group.char_offset_start),
                    end: Math.min(group.text.length, m.end - group.char_offset_start),
                  }));
                const localActive: HighlightSpan[] = activeSpans
                  .filter(
                    (a) =>
                      a.start < group.char_offset_end && a.end > group.char_offset_start,
                  )
                  .map((a) => ({
                    start: Math.max(0, a.start - group.char_offset_start),
                    end: Math.min(group.text.length, a.end - group.char_offset_start),
                  }));
                const groupSegs = buildSegments(group.text, localMarks, localActive);
                return (
                  <div
                    key={group.segment_id}
                    data-segment-id={group.segment_id}
                    className="rounded-[10px] border border-[#2A2E39] bg-[#1B1E26] p-3.5"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] pb-1.5 text-[11px]">
                      <span className="font-semibold text-[#6CA4F8]">
                        {group.source_label}
                      </span>
                      {group.timestamp_optional && (
                        <span className="font-mono text-[10px] text-[#565D6D]">
                          {group.timestamp_optional}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-[1.8] text-[#F1F5F9]">
                      {renderSpans(groupSegs)}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[10px] border border-[#242834] bg-[#0d0f14] p-4">
              <p className="whitespace-pre-wrap break-words text-sm leading-[1.8] text-[#F1F5F9]">
                {renderSpans(segments)}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
