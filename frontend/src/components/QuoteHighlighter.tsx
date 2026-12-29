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
  cardId?: string;
  targetTab?: 'risks' | 'brief';
}

interface TextSegment {
  start: number;
  end: number;
  text: string;
  kind: HighlightKind | null;
  isActive: boolean;
  label?: string;
  cardId?: string;
  targetTab?: 'risks' | 'brief';
}

interface QuoteHighlighterProps {
  data: AnalyzeResponse;
  activeSpans: HighlightSpan[];
  maskEnabled: boolean;
  onClearActive: () => void;
  onCopyOriginal: () => void;
  onSelectSample: (sampleId: string) => void;
  onEditOriginal: () => void;
  onSelectQuote?: (cardId: string, span: HighlightSpan, targetTab: 'risks' | 'brief') => void;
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
    let bestCardId: string | undefined;
    let bestTargetTab: 'risks' | 'brief' | undefined;
    for (const m of marks) {
      if (m.start <= start && m.end >= end && m.priority > bestPriority) {
        bestKind = m.kind;
        bestPriority = m.priority;
        bestLabel = m.label;
        bestCardId = m.cardId;
        bestTargetTab = m.targetTab;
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
      cardId: bestCardId,
      targetTab: bestTargetTab,
    });
  }

  return segments;
}

const KIND_STYLES: Record<Exclude<HighlightKind, 'pii'>, React.CSSProperties> = {
  confirmed: {
    backgroundColor: 'var(--tint-success)',
    borderBottom: '2px solid var(--accent-success)',
    color: 'var(--text-primary)',
    padding: '1px 4px',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  unclear: {
    backgroundColor: 'var(--tint-warning)',
    borderBottom: '2px solid var(--accent-warning)',
    color: 'var(--text-primary)',
    padding: '1px 4px',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  tension: {
    backgroundColor: 'var(--tint-danger)',
    borderBottom: '2px solid var(--accent-danger)',
    color: 'var(--text-primary)',
    padding: '1px 4px',
    borderRadius: '4px',
    cursor: 'pointer',
  },
};

const PII_TOKEN_REGEX = /\[REDACTED (?:EMAIL|PHONE|NAME|LOCATION)(?:\s*#\d+)?\]/g;

export function QuoteHighlighter({
  data,
  activeSpans,
  maskEnabled,
  onClearActive,
  onCopyOriginal,
  onSelectSample,
  onEditOriginal,
  onSelectQuote,
}: QuoteHighlighterProps) {
  const activeRef = useRef<HTMLElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true),
  );

  const hasRedactedTokens = useMemo(
    () => new RegExp(PII_TOKEN_REGEX.source).test(data.normalized_text),
    [data.normalized_text],
  );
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
            cardId: req.id,
            targetTab: 'risks',
          });
        } else if (req.status === 'Unclear') {
          marks.push({
            start: req.start_index,
            end: req.end_index,
            kind: 'unclear',
            priority: 2,
            cardId: req.id,
            targetTab: 'risks',
          });
        }
      }
    }

    for (const vt of data.vague_terms) {
      marks.push({
        start: vt.start_index,
        end: vt.end_index,
        kind: 'unclear',
        priority: 2,
        cardId: vt.id,
        targetTab: 'risks',
      });
    }

    for (const t of data.feasibility_tensions) {
      marks.push({
        start: t.start_a,
        end: t.end_a,
        kind: 'tension',
        priority: 3,
        cardId: t.id,
        targetTab: 'risks',
      });
      marks.push({
        start: t.start_b,
        end: t.end_b,
        kind: 'tension',
        priority: 3,
        cardId: t.id,
        targetTab: 'risks',
      });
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

  const groupedSegments = useMemo(
    () =>
      hasMultipleSegments
        ? sourceGroups.map((group) => {
            const localMarks: RawMark[] = allMarks
              .filter(
                (m) => m.start < group.char_offset_end && m.end > group.char_offset_start,
              )
              .map((m) => ({
                ...m,
                start: Math.max(0, m.start - group.char_offset_start),
                end: Math.min(group.text.length, m.end - group.char_offset_start),
              }));
            const localActive: HighlightSpan[] = activeSpans
              .filter(
                (a) => a.start < group.char_offset_end && a.end > group.char_offset_start,
              )
              .map((a) => ({
                start: Math.max(0, a.start - group.char_offset_start),
                end: Math.min(group.text.length, a.end - group.char_offset_start),
              }));
            return {
              group,
              groupSegs: buildSegments(group.text, localMarks, localActive),
            };
          })
        : [],
    [hasMultipleSegments, sourceGroups, allMarks, activeSpans],
  );

  useEffect(() => {
    if (activeSpans.length === 0) return;
    if (!mobileOpen) {
      setMobileOpen(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeSpans, mobileOpen]);

  let assignedActiveRef = false;

  const renderSpans = (spans: TextSegment[], offset = 0) =>
    spans.map((seg) => {
      if (!seg.kind && !seg.isActive) {
        return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
      }

      if (seg.kind === 'pii') {
        return (
          <span
            key={`${seg.start}-${seg.end}`}
            className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0.5 align-middle font-mono text-[11px] font-medium"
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

      const isInteractive = Boolean(onSelectQuote && seg.cardId && seg.targetTab);

      return (
        <mark
          key={`${seg.start}-${seg.end}`}
          ref={shouldAttachRef ? activeRef : undefined}
          data-active-highlight={shouldAttachRef ? 'true' : undefined}
          style={style}
          role={isInteractive ? 'button' : undefined}
          tabIndex={isInteractive ? 0 : undefined}
          title={isInteractive ? 'Jump to linked finding' : undefined}
          onClick={
            isInteractive
              ? () =>
                  onSelectQuote?.(
                    seg.cardId!,
                    { start: seg.start + offset, end: seg.end + offset },
                    seg.targetTab!,
                  )
              : undefined
          }
          onKeyDown={
            isInteractive
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectQuote?.(
                      seg.cardId!,
                      { start: seg.start + offset, end: seg.end + offset },
                      seg.targetTab!,
                    );
                  }
                }
              : undefined
          }
          className={`${seg.isActive ? 'highlight-active' : ''} ${
            isInteractive ? 'cursor-pointer transition hover:brightness-125 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#7a97bf]' : ''
          }`}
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Client Request
          </h2>
          {hasMultipleSegments && (
            <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
              {sourceGroups.length} segments
            </span>
          )}
          <button
            type="button"
            onClick={onCopyOriginal}
            title="Copy message text"
            aria-label="Copy original client request"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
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
            className="h-[28px] cursor-pointer rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-medium text-[var(--text-secondary)] focus:border-[var(--accent-info)] focus:outline-none"
          >
            <option value="" disabled>
              Load sample…
            </option>
            {(['threads', 'briefs', 'edge-cases'] as const).map((cat) => {
              const items = SAMPLE_MESSAGES.filter((s) => s.category === cat);
              if (items.length === 0) return null;
              const label =
                cat === 'threads' ? 'Threads' : cat === 'briefs' ? 'Briefs' : 'Edge Cases';
              return (
                <optgroup key={cat} label={label}>
                  {items.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </optgroup>
              );
            })}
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

      {!mobileOpen && (
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs text-[var(--text-secondary)] lg:hidden"
        >
          <span className="truncate">{data.normalized_text}</span>
          <span className="shrink-0 font-medium text-[#7a97bf]">Show message</span>
        </button>
      )}

      <div className={`${mobileOpen ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col lg:flex`}>
        {/* Legend + Linked quote pill + Edit */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-4 py-2 text-[11px] font-medium text-[var(--text-secondary)]">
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
                  borderColor: 'rgba(122, 151, 191, 0.4)',
                  backgroundColor: 'var(--tint-info)',
                  color: 'var(--accent-info)',
                }}
              >
                <Link2 className="h-2.5 w-2.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {activeSpans.length} linked
                <button
                  type="button"
                  onClick={onClearActive}
                  className="ml-0.5 font-semibold underline hover:text-[#e2e6ec]"
                >
                  Clear
                </button>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onEditOriginal}
            className="inline-flex items-center gap-1 text-[11px] text-[#8b95a5] hover:text-[#e2e6ec]"
          >
            <Edit3 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Edit
          </button>
        </div>

        {/* Highlighted body (grouped by source_label when multi-segment) */}
        <div
          data-quote-scroll-container="true"
          className="min-h-0 max-h-72 flex-1 overflow-y-auto p-4 lg:max-h-[calc(100vh-14.5rem)]"
        >
          {(data.pii_redacted_server_side || hasRedactedTokens || (maskEnabled && totalRedacted > 0)) && (
            <div
              className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#242834] px-3 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'rgba(111, 168, 137, 0.06)',
                color: 'var(--accent-success)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {data.pii_redacted_server_side
                  ? 'Uploaded file PII redacted in-memory before analysis.'
                  : hasRedactedTokens
                    ? 'Personal info masked locally before analysis.'
                    : 'PII masking is ON for your next review — re-run to redact personal info in this message.'}
              </span>
            </div>
          )}
          {hasMultipleSegments ? (
            <div className="space-y-3">
              {groupedSegments.map(({ group, groupSegs }) => (
                  <div
                    key={group.segment_id}
                    data-segment-id={group.segment_id}
                    className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-1.5 text-[11px]">
                      <span className="font-semibold" style={{ color: 'var(--accent-info)' }}>
                        {group.source_label}
                      </span>
                      {group.timestamp_optional && (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {group.timestamp_optional}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-[1.8] text-[var(--text-primary)]">
                      {renderSpans(groupSegs, group.char_offset_start)}
                    </p>
                  </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
              <p className="whitespace-pre-wrap break-words text-sm leading-[1.8] text-[var(--text-primary)]">
                {renderSpans(segments)}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
