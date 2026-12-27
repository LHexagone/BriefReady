import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Filter,
  HelpCircle,
} from 'lucide-react';
import type {
  AnalyzeResponse,
  HighlightSpan,
  RequirementStatus,
  ResolvedTension,
} from '../types/brief';
import { RiskBadge, StatusBadge } from './Badges';

interface ReviewPanelProps {
  data: AnalyzeResponse;
  activeCardId: string | null;
  resolvedTensions?: Record<string, ResolvedTension>;
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
}

export function ReviewPanel({
  data,
  activeCardId,
  resolvedTensions = {},
  onHighlight,
}: ReviewPanelProps) {
  const [showAllReqs, setShowAllReqs] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | RequirementStatus>('All');

  const filteredReqs =
    statusFilter === 'All'
      ? data.extracted_requirements
      : data.extracted_requirements.filter((r) => r.status === statusFilter);

  const hasTensions = data.feasibility_tensions.length > 0;
  const hasVague = data.vague_terms.length > 0;

  return (
    <section
      aria-labelledby="tensions-heading"
      className="panel overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] px-4 py-3">
        <h2
          id="tensions-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[#F1F5F9]"
        >
          Feasibility Tensions &amp; Risks
        </h2>

        <button
          type="button"
          onClick={() => setShowAllReqs((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium transition hover:text-[#F1F5F9]"
          style={{ color: 'var(--accent-info)' }}
        >
          <Filter className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
          {showAllReqs
            ? 'Hide requirements'
            : `All requirements (${data.extracted_requirements.length})`}
          {showAllReqs ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="space-y-2.5 p-4">
        {hasTensions &&
          data.feasibility_tensions.map((t, index) => {
            const isSelected = activeCardId === t.id;
            const resolved = resolvedTensions[t.id];
            const isPrimary = index === 0;
            return (
              <div
                key={t.id}
                data-connector-card={t.id}
                className="card p-3.5 transition"
                style={{
                  borderColor: isSelected
                    ? 'var(--accent-info)'
                    : 'var(--border-subtle)',
                  borderLeft: resolved
                    ? '3px solid var(--accent-success)'
                    : isPrimary
                      ? '3px solid var(--accent-danger)'
                      : '3px solid var(--accent-warning)',
                  opacity: resolved ? 0.9 : 1,
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {resolved ? (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0"
                        strokeWidth={1.5}
                        style={{ color: 'var(--accent-success)' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="h-4 w-4 shrink-0"
                        strokeWidth={1.5}
                        style={{ color: 'var(--accent-danger)' }}
                        aria-hidden="true"
                      />
                    )}
                    <h3 className="text-sm font-semibold text-[#F1F5F9]">{t.title}</h3>
                    {t.is_cross_message && (
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: 'var(--accent-danger)',
                          backgroundColor: 'var(--tint-danger)',
                          color: 'var(--accent-danger)',
                        }}
                      >
                        Cross-Message Contradiction
                      </span>
                    )}
                    {resolved && (
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: 'var(--accent-success)',
                          backgroundColor: 'var(--tint-success)',
                          color: 'var(--accent-success)',
                        }}
                      >
                        Resolved
                      </span>
                    )}
                  </div>
                  <RiskBadge risk={t.risk_type} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                  {t.description}
                </p>

                {resolved && (
                  <div className="mt-2 rounded-[6px] border border-[#6EE7A0]/30 bg-[#0B0C10] px-2.5 py-1.5 text-[11px] text-[#6EE7A0]">
                    <strong>Resolution:</strong> {resolved.resolution_summary}{' '}
                    <span className="italic text-[#94A3B8]">
                      (&ldquo;{resolved.verified_quote.quote}&rdquo;)
                    </span>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onHighlight(
                        [
                          { start: t.start_a, end: t.end_a },
                          { start: t.start_b, end: t.end_b },
                        ],
                        t.id,
                      )
                    }
                    className="btn-secondary h-[26px] text-[11px]"
                  >
                    <Crosshair className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    Link both quotes
                  </button>
                  <button
                    type="button"
                    onClick={() => onHighlight([{ start: t.start_a, end: t.end_a }], t.id)}
                    className="rounded-full border border-[#3E4452] bg-[#14161C] px-2.5 py-0.5 text-[11px] italic text-[#94A3B8] hover:text-[#F1F5F9]"
                  >
                    &ldquo;{t.quote_a}&rdquo;
                    {t.source_label_a && (
                      <span className="ml-1 not-italic text-[#6CA4F8]">
                        ({t.source_label_a})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHighlight([{ start: t.start_b, end: t.end_b }], t.id)}
                    className="rounded-full border border-[#3E4452] bg-[#14161C] px-2.5 py-0.5 text-[11px] italic text-[#94A3B8] hover:text-[#F1F5F9]"
                  >
                    &ldquo;{t.quote_b}&rdquo;
                    {t.source_label_b && (
                      <span className="ml-1 not-italic text-[#6CA4F8]">
                        ({t.source_label_b})
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}

        {hasVague && (
          <div className={`space-y-2 ${hasTensions ? 'border-t border-[#242834] pt-3' : ''}`}>
            {hasTensions && (
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
                Vague Wording to Clarify ({data.vague_terms.length})
              </h3>
            )}
            <div className="space-y-1.5">
              {data.vague_terms.map((vt) => {
                const isSelected = activeCardId === vt.id;
                return (
                  <button
                    key={vt.id}
                    type="button"
                    data-connector-card={vt.id}
                    onClick={() =>
                      onHighlight([{ start: vt.start_index, end: vt.end_index }], vt.id)
                    }
                    className="card flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition hover:border-[#363c4d] sm:flex-row sm:items-center sm:justify-between"
                    style={{
                      borderColor: isSelected
                        ? 'var(--accent-info)'
                        : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex min-w-0 items-start gap-2 text-xs">
                      <HelpCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.75}
                        style={{ color: 'var(--accent-warning)' }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="font-semibold text-[#F1F5F9]">
                          &ldquo;{vt.term}&rdquo;
                        </span>{' '}
                        <span className="text-[#94A3B8]">{vt.clarification_note}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-5 text-[11px] sm:pl-0">
                      {vt.source_label && (
                        <span className="text-[#6CA4F8]">{vt.source_label}</span>
                      )}
                      <span className="font-medium text-[#64748b]">
                        {vt.risk_type} risk
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!hasTensions && !hasVague && (
          <p className="text-xs text-[#94A3B8]">
            No internal timeline conflicts or vague buzzwords detected.
          </p>
        )}

        {showAllReqs && (
          <div className="space-y-2.5 border-t border-[#2A2E39] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#565D6D]">
                Verified Requirements
              </span>
              <div
                className="flex flex-wrap gap-0.5 rounded-[8px] border border-[#2A2E39] bg-[#0B0C10] p-[2px]"
                role="group"
                aria-label="Filter requirements by status"
              >
                {(['All', 'Confirmed', 'Unclear', 'Missing'] as const).map((status) => {
                  const count =
                    status === 'All'
                      ? data.extracted_requirements.length
                      : data.extracted_requirements.filter((r) => r.status === status).length;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`rounded-[6px] px-2 py-0.5 text-[11px] font-medium transition ${
                        statusFilter === status
                          ? 'bg-[#2A2E39] text-[#F1F5F9]'
                          : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                      }`}
                    >
                      {status} <span className="opacity-70">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {filteredReqs.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-[#2A2E39] p-3 text-center text-xs text-[#565D6D]">
                  No requirements match this filter.
                </p>
              ) : (
                filteredReqs.map((req) => {
                  const hasSpan = req.start_index !== null && req.end_index !== null;
                  const isSelected = activeCardId === req.id;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      data-connector-card={req.id}
                      disabled={!hasSpan}
                      onClick={() =>
                        hasSpan &&
                        onHighlight([{ start: req.start_index!, end: req.end_index! }], req.id)
                      }
                      className="card flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:border-[#3E4452] disabled:cursor-default disabled:opacity-90"
                      style={{
                        borderColor: isSelected
                          ? 'var(--accent-info)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#565D6D]">
                          {req.type}
                        </span>
                        <span className="text-[#F1F5F9]">{req.summary}</span>
                        {req.source_label && (
                          <span className="ml-2 text-[10px] text-[#6CA4F8]">
                            {req.source_label}
                          </span>
                        )}
                      </div>
                      <StatusBadge status={req.status} />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
