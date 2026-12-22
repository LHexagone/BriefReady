import { useState } from 'react';
import {
  AlertTriangle,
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
} from '../types/brief';
import { RiskBadge, StatusBadge } from './Badges';

interface ReviewPanelProps {
  data: AnalyzeResponse;
  activeCardId: string | null;
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
}

export function ReviewPanel({ data, activeCardId, onHighlight }: ReviewPanelProps) {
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
      {/* Header matching the stacked reference feel */}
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
        {/* Feasibility tensions */}
        {hasTensions &&
          data.feasibility_tensions.map((t, index) => {
            const isSelected = activeCardId === t.id;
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
                  borderLeft: isPrimary
                    ? '3px solid var(--accent-danger)'
                    : '3px solid var(--accent-warning)',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--accent-danger)' }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[#F1F5F9]">{t.title}</h3>
                  </div>
                  <RiskBadge risk={t.risk_type} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
                  {t.description}
                </p>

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
                    className="btn-secondary !h-[26px] text-[11px]"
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
                  </button>
                  <button
                    type="button"
                    onClick={() => onHighlight([{ start: t.start_b, end: t.end_b }], t.id)}
                    className="rounded-full border border-[#3E4452] bg-[#14161C] px-2.5 py-0.5 text-[11px] italic text-[#94A3B8] hover:text-[#F1F5F9]"
                  >
                    &ldquo;{t.quote_b}&rdquo;
                  </button>
                </div>
              </div>
            );
          })}

        {/* Vague terms as compact clickable rows */}
        {hasVague && (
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
                  className="card flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left transition hover:border-[#3E4452]"
                  style={{
                    borderColor: isSelected
                      ? 'var(--accent-info)'
                      : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2 text-xs">
                    <HelpCircle
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--accent-warning)' }}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-[#F1F5F9]">
                      &ldquo;{vt.term}&rdquo;
                    </span>
                    <span className="truncate text-[#94A3B8]">{vt.clarification_note}</span>
                  </div>
                  <span className="text-[11px] font-medium text-[#565D6D]">
                    {vt.risk_type} risk
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {!hasTensions && !hasVague && (
          <p className="text-xs text-[#94A3B8]">
            No internal timeline conflicts or vague buzzwords detected.
          </p>
        )}

        {/* Collapsible Verified Requirements Breakdown */}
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
                {(['All', 'Confirmed', 'Unclear', 'Missing'] as const).map((status) => (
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
                    {status}
                  </button>
                ))}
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
