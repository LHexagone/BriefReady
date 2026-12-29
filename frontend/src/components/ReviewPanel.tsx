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
  VagueTerm,
  VagueTermResolution,
} from '../types/brief';
import { useLanguage } from '../i18n/LanguageContext';
import { RiskBadge, StatusBadge } from './Badges';

interface ReviewPanelProps {
  data: AnalyzeResponse;
  activeCardId: string | null;
  resolvedTensions?: Record<string, ResolvedTension>;
  resolvedVagueTerms?: Record<string, VagueTermResolution>;
  clientView?: boolean;
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
  onQuickResolveTension?: (tensionId: string, choice: 'a' | 'b') => void;
  onAskClientTension?: (tensionId: string) => void;
  onAddExclusion?: (clause: string) => void;
  onPickVagueChoice?: (term: string, choice: string) => void;
  onResolveVagueTerm?: (vt: VagueTerm, definition: string, sendToClient: boolean) => void;
  onClearVagueResolution?: (vagueTermId: string) => void;
}

export function ReviewPanel({
  data,
  activeCardId,
  resolvedTensions = {},
  resolvedVagueTerms = {},
  clientView = false,
  onHighlight,
  onQuickResolveTension,
  onAskClientTension,
  onAddExclusion,
  onPickVagueChoice,
  onResolveVagueTerm,
  onClearVagueResolution,
}: ReviewPanelProps) {
  const { t } = useLanguage();
  const [showAllReqs, setShowAllReqs] = useState(false);
  const [showQuarantine, setShowQuarantine] = useState(false);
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <h2
          id="tensions-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]"
        >
          {t.review.heading}
        </h2>

        <button
          type="button"
          aria-expanded={showAllReqs}
          onClick={() => setShowAllReqs((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-medium transition hover:text-[var(--text-primary)]"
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

      <div className="stagger-children space-y-2.5 p-4">
        {data.deterministic_checks && data.deterministic_checks.length > 0 && (
          <div className="space-y-1.5 rounded-[10px] border border-[#c9ab6b]/35 bg-[#c9ab6b]/10 p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#c9ab6b]">
              Deterministic Checks (Pure Python)
            </h3>
            {data.deterministic_checks.map((chk) => (
              <div key={chk.id} className="text-xs leading-snug text-[#e2e6ec]">
                <span className="font-semibold">{chk.title}</span>{' '}
                <span className="text-[var(--text-secondary)]">{chk.detail}</span>
              </div>
            ))}
          </div>
        )}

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
                    <h3 className="text-sm font-semibold text-[#e2e6ec]">{t.title}</h3>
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
                <p className="mt-1.5 text-xs leading-relaxed text-[#8b95a5]">
                  {t.description}
                </p>

                {resolved && (
                  <div
                    className="mt-2 rounded-[6px] border bg-[var(--bg-inset)] px-2.5 py-1.5 text-[11px]"
                    style={{
                      borderColor: 'var(--border-success)',
                      color: 'var(--accent-success)',
                    }}
                  >
                    <strong>Resolution:</strong> {resolved.resolution_summary}{' '}
                    <span className="italic text-[var(--text-secondary)]">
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
                    className="inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-0.5 text-[11px] italic text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <span
                      className="mr-1.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold not-italic"
                      style={{
                        backgroundColor: 'var(--tint-info)',
                        color: 'var(--accent-info)',
                      }}
                    >
                      A
                    </span>
                    &ldquo;{t.quote_a}&rdquo;
                    {t.source_label_a && (
                      <span className="ml-1 not-italic" style={{ color: 'var(--accent-info)' }}>
                        ({t.source_label_a})
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHighlight([{ start: t.start_b, end: t.end_b }], t.id)}
                    className="inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-0.5 text-[11px] italic text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <span
                      className="mr-1.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold not-italic"
                      style={{
                        backgroundColor: 'var(--tint-warning)',
                        color: 'var(--accent-warning)',
                      }}
                    >
                      B
                    </span>
                    &ldquo;{t.quote_b}&rdquo;
                    {t.source_label_b && (
                      <span className="ml-1 not-italic" style={{ color: 'var(--accent-info)' }}>
                        ({t.source_label_b})
                      </span>
                    )}
                  </button>
                </div>

                {!resolved && !clientView && (onQuickResolveTension || onAskClientTension || onAddExclusion) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#242834] pt-2">
                    {onQuickResolveTension && (
                      <>
                        <button
                          type="button"
                          onClick={() => onQuickResolveTension(t.id, 'a')}
                          className="btn-secondary h-[24px] px-2 text-[10px]"
                        >
                          Use Quote A
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickResolveTension(t.id, 'b')}
                          className="btn-secondary h-[24px] px-2 text-[10px]"
                        >
                          Use Quote B
                        </button>
                      </>
                    )}
                    {onAskClientTension && (
                      <button
                        type="button"
                        onClick={() => onAskClientTension(t.id)}
                        className="btn-ghost h-[24px] px-2 text-[10px]"
                      >
                        Ask Client
                      </button>
                    )}
                    {onAddExclusion && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddExclusion(
                            `Excluded until confirmed: ${t.title} (${t.quote_b})`,
                          )
                        }
                        className="btn-ghost h-[24px] px-2 text-[10px] text-[#c9ab6b] hover:text-[#e2e6ec]"
                      >
                        + Out of Scope
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

        {hasVague && (
          <div className={`space-y-2 ${hasTensions ? 'border-t border-[#242834] pt-3' : ''}`}>
            {hasTensions && (
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Vague Wording to Clarify ({data.vague_terms.length})
              </h3>
            )}
            <div className="space-y-1.5">
              {data.vague_terms.map((vt) => {
                const isSelected = activeCardId === vt.id;
                const vagueRes = resolvedVagueTerms[vt.id];
                return (
                  <div
                    key={vt.id}
                    data-connector-card={vt.id}
                    className="card space-y-2 px-3 py-2.5 text-left transition hover:border-[var(--border-strong)]"
                    style={{
                      borderColor: isSelected
                        ? 'var(--accent-info)'
                        : vagueRes
                          ? 'var(--border-success)'
                          : 'var(--border-subtle)',
                      backgroundColor: vagueRes ? 'var(--tint-success)' : undefined,
                    }}
                  >
                    <div className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight([{ start: vt.start_index, end: vt.end_index }], vt.id)
                        }
                        className="flex min-w-0 flex-1 items-start gap-2 text-left text-xs"
                      >
                        {vagueRes ? (
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            strokeWidth={1.75}
                            style={{ color: 'var(--accent-success)' }}
                            aria-hidden="true"
                          />
                        ) : (
                          <HelpCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            strokeWidth={1.75}
                            style={{ color: 'var(--accent-warning)' }}
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)]">
                            &ldquo;{vt.term}&rdquo;
                          </span>{' '}
                          {vagueRes ? (
                            <span className="text-[var(--text-secondary)]">
                              → {vagueRes.chosen_definition}
                            </span>
                          ) : (
                            <span className="text-[var(--text-secondary)]">
                              {vt.clarification_note}
                            </span>
                          )}
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-2 pl-5 text-[11px] sm:pl-0">
                        {vagueRes ? (
                          <>
                            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                              {vagueRes.provenance}
                            </span>
                            {!clientView && onClearVagueResolution && (
                              <button
                                type="button"
                                onClick={() => onClearVagueResolution(vt.id)}
                                className="text-[10px] font-medium text-[var(--text-muted)] underline hover:text-[var(--text-primary)]"
                              >
                                Undo
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            {vt.source_label && (
                              <span style={{ color: 'var(--accent-info)' }}>{vt.source_label}</span>
                            )}
                            <span className="font-medium text-[var(--text-muted)]">
                              {vt.risk_type} risk
                            </span>
                            {!clientView && onAddExclusion && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAddExclusion(
                                    `Boundary: "${vt.term}" is limited to the agreed standard baseline unless scoped separately.`,
                                  )
                                }
                                className="rounded border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-warning)] hover:bg-[var(--bg-card-hover)]"
                              >
                                + Boundary Clause
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!clientView &&
                      !vagueRes &&
                      vt.suggested_choices &&
                      vt.suggested_choices.length > 0 &&
                      (onResolveVagueTerm || onPickVagueChoice) && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)]/70 pl-5 pt-2">
                          <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                            Measurable quick-picks:
                          </span>
                          {vt.suggested_choices.slice(0, 3).map((choice) => (
                            <button
                              key={choice}
                              type="button"
                              onClick={() =>
                                onResolveVagueTerm
                                  ? onResolveVagueTerm(vt, choice, true)
                                  : onPickVagueChoice?.(vt.term, choice)
                              }
                              title="Record this measurable option and add to client questions"
                              className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2.5 py-0.5 text-[10px] text-[var(--text-secondary)] transition hover:border-[var(--accent-info)] hover:text-[var(--text-primary)]"
                            >
                              + {choice}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!hasTensions && !hasVague && (
          <p className="text-xs text-[#8b95a5]">
            No internal timeline conflicts or vague buzzwords detected.
          </p>
        )}

        {!clientView && data.audit_summary.filtered_claims_count > 0 && (
          <div className="border-t border-[#242834] pt-3">
            <button
              type="button"
              aria-expanded={showQuarantine}
              onClick={() => setShowQuarantine((v) => !v)}
              className="flex w-full items-center justify-between rounded-[8px] border border-[#9988b8]/30 bg-[#9988b8]/10 px-3 py-2 text-left text-xs font-medium text-[#e2e6ec] transition hover:border-[#9988b8]/55"
            >
              <span>
                Needs Human Review · {data.audit_summary.filtered_claims_count} unverified claim
                {data.audit_summary.filtered_claims_count === 1 ? '' : 's'} quarantined
              </span>
              {showQuarantine ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
            {showQuarantine && (
              <div className="mt-2 space-y-1.5 rounded-[8px] border border-[#242834] bg-[#0e1015] p-3 text-xs">
                {data.filtered_claims && data.filtered_claims.length > 0 ? (
                  data.filtered_claims.map((fc, idx) => (
                    <div
                      key={`${fc.category}-${idx}`}
                      className="rounded border border-[#242834] bg-[#14171e] px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[10px] uppercase text-[#9988b8]">
                        {fc.category}
                      </span>
                      <p className="font-medium text-[#e2e6ec]">{fc.claim}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{fc.reason}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Unverified AI claims were automatically dropped because they lacked a verbatim quote in the source text.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {showAllReqs && (
          <div className="space-y-2.5 border-t border-[#242834] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Verified Requirements
              </span>
              <div
                className="segmented-control"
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
                      className={`segmented-item px-2 py-0.5 ${
                        statusFilter === status ? 'segmented-item-active' : ''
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
                <p className="rounded-[10px] border border-dashed border-[#242834] p-3 text-center text-xs text-[var(--text-muted)]">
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
                      className="card flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:border-[#363c4d] disabled:cursor-default disabled:opacity-90"
                      style={{
                        borderColor: isSelected
                          ? 'var(--accent-info)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        {req.br_id && (
                          <span className="mr-1.5 rounded bg-[#0e1015] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#7a97bf]">
                            {req.br_id}
                          </span>
                        )}
                        <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          {req.type}
                        </span>
                        <span className="text-[#e2e6ec]">{req.summary}</span>
                        {req.source_label && (
                          <span className="ml-2 text-[10px] text-[#7a97bf]">
                            {req.source_label}
                          </span>
                        )}
                        {req.acceptance_criteria && (
                          <p className="mt-1 text-[10px] leading-snug text-[var(--text-muted)]">
                            {req.acceptance_criteria}
                          </p>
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
