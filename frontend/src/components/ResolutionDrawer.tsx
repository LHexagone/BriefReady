import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_CLIENT_REPLIES } from '../data/samples';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  BriefFieldUpdate,
  EditableBriefField,
  EditableQuestion,
  FeasibilityTension,
  PromotedDeliverable,
  ResolutionDiff,
  ResolvedTension,
  ScopeCreepAlert,
  VagueTerm,
  VagueTermResolution,
} from '../types/brief';

const FALLBACK_VAGUE_CHOICES = [
  'Define concrete SLA / metric',
  'Agree on reference example',
  'Limit to standard v1 baseline',
];

interface ResolutionDrawerProps {
  activeSampleId: string | null;
  tensions: FeasibilityTension[];
  vagueTerms?: VagueTerm[];
  resolvedTensions: Record<string, ResolvedTension>;
  resolvedVagueTerms?: Record<string, VagueTermResolution>;
  fields: EditableBriefField[];
  questions: EditableQuestion[];
  isResolving: boolean;
  pendingDiff: ResolutionDiff | null;
  onRunResolve: (replyText: string) => void;
  onAcceptTension: (rt: ResolvedTension) => void;
  onAcceptField: (fu: BriefFieldUpdate) => void;
  onAcceptDeliverable: (pd: PromotedDeliverable) => void;
  onRejectItem: (kind: 'tension' | 'field' | 'deliverable', id: string) => void;
  onDismissScopeCreepAlert?: (alertId: string) => void;
  onOpenChangeOrder?: (prefill: { newRequestText: string; summary: string }) => void;
  onAddExclusion?: (clause: string) => void;
  onResolveVagueTerm?: (vt: VagueTerm, definition: string, sendToClient: boolean) => void;
  onClearVagueResolution?: (vagueTermId: string) => void;
  onJumpToTension?: (tensionId: string) => void;
  onJumpToField?: (fieldKey: string) => void;
  onAcceptAll: () => void;
  onClearDiff: () => void;
}

export function ResolutionDrawer({
  activeSampleId,
  tensions,
  vagueTerms = [],
  resolvedTensions,
  resolvedVagueTerms = {},
  fields,
  questions,
  isResolving,
  pendingDiff,
  onRunResolve,
  onAcceptTension,
  onAcceptField,
  onAcceptDeliverable,
  onRejectItem,
  onDismissScopeCreepAlert,
  onOpenChangeOrder,
  onAddExclusion,
  onResolveVagueTerm,
  onClearVagueResolution,
  onJumpToTension,
  onJumpToField,
  onAcceptAll,
  onClearDiff,
}: ResolutionDrawerProps) {
  const { t } = useLanguage();
  const [replyText, setReplyText] = useState('');
  const [showQuarantine, setShowQuarantine] = useState(false);
  const [expandedVagueId, setExpandedVagueId] = useState<string | null>(
    vagueTerms[0]?.id ?? null,
  );
  const [customVagueInput, setCustomVagueInput] = useState<Record<string, string>>({});
  const [sendToClientMap, setSendToClientMap] = useState<Record<string, boolean>>({});

  const openTensions = tensions.filter((t) => !resolvedTensions[t.id]);
  const tbcFields = fields.filter((f) => f.authorship === 'To be confirmed');
  const totalTracked = tensions.length + fields.filter((f) => f.original_authorship === 'To be confirmed').length;
  const resolvedCount = Math.max(0, totalTracked - (openTensions.length + tbcFields.length));
  const inlineAnsweredQuestions = questions.filter((q) => (q.inline_answer ?? '').trim().length > 0);
  const inlineAnsweredCount = inlineAnsweredQuestions.length;

  const sampleKey = activeSampleId && SAMPLE_CLIENT_REPLIES[activeSampleId] ? activeSampleId : 'default';

  const hasDiffItems =
    pendingDiff &&
    (pendingDiff.resolved_tensions.length > 0 ||
      pendingDiff.updated_brief_fields.length > 0 ||
      pendingDiff.promoted_deliverables.length > 0 ||
      (pendingDiff.scope_creep_alerts?.length ?? 0) > 0);

  return (
    <section
      aria-label="Resolve open items"
      className="panel overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          {t.resolve.heading}
        </h2>
        <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
          {totalTracked > 0
            ? `${resolvedCount} of ${totalTracked} resolved`
            : 'All resolved'}
        </span>
      </div>

      {/* Body */}
      <div className="space-y-4 p-4">
          {/* Open items summary */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Active Open Items ({openTensions.length + tbcFields.length})
            </h3>
            {openTensions.length === 0 && tbcFields.length === 0 ? (
              <div
                className="flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-xs"
                style={{
                  borderColor: 'var(--accent-success)',
                  backgroundColor: 'var(--tint-success)',
                  color: 'var(--accent-success)',
                }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                All feasibility tensions and TBC fields are resolved. Ready to lock scope!
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {openTensions.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onJumpToTension?.(t.id)}
                    title="Jump to tension in Clarity Breakdown"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition hover:brightness-110"
                    style={{
                      borderColor: 'var(--accent-danger)',
                      backgroundColor: 'var(--tint-danger)',
                      color: 'var(--accent-danger)',
                    }}
                  >
                    <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                    {t.title}
                  </button>
                ))}
                {tbcFields.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => onJumpToField?.(f.key)}
                    title="Jump to field in Draft Brief"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#363c4d] bg-[#1a1d25] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--accent-info)] hover:text-[var(--text-primary)]"
                  >
                    {f.label} (TBC)
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Inline Vague-Word Resolution Chips */}
          {vagueTerms.length > 0 && onResolveVagueTerm && (
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Clarify Vague Wording ({Object.keys(resolvedVagueTerms).length}/{vagueTerms.length} resolved)
              </h3>
              <div className="space-y-1.5">
                {vagueTerms.map((vt) => {
                  const res = resolvedVagueTerms[vt.id];
                  const isExpanded = !res && expandedVagueId === vt.id;
                  const choices =
                    vt.suggested_choices && vt.suggested_choices.length > 0
                      ? vt.suggested_choices.slice(0, 3)
                      : FALLBACK_VAGUE_CHOICES;
                  const sendToClient = Boolean(sendToClientMap[vt.id]);
                  const customVal = customVagueInput[vt.id] ?? '';

                  if (res) {
                    return (
                      <div
                        key={vt.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-xs"
                        style={{
                          borderColor: 'var(--border-success)',
                          backgroundColor: 'var(--tint-success)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-[var(--text-primary)]">
                            &ldquo;{vt.term}&rdquo;
                          </span>{' '}
                          <span className="text-[var(--text-secondary)]">→ {res.chosen_definition}</span>
                          <span className="ml-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                            {res.provenance}
                          </span>
                        </div>
                        {onClearVagueResolution && (
                          <button
                            type="button"
                            onClick={() => onClearVagueResolution(vt.id)}
                            className="text-[10px] font-medium text-[var(--text-muted)] underline hover:text-[var(--text-primary)]"
                          >
                            Undo
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={vt.id}
                      className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedVagueId(isExpanded ? null : vt.id)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <span>
                          <span className="font-semibold text-[#e2e6ec]">&ldquo;{vt.term}&rdquo;</span>{' '}
                          <span className="text-[11px] text-[var(--text-muted)]">
                            — {vt.clarification_note}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-[#7a97bf]">
                          {isExpanded ? 'Hide' : 'Clarify'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {choices.map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                onClick={() => onResolveVagueTerm(vt, choice, sendToClient)}
                                className="rounded-full border border-[#363c4d] bg-[#14171e] px-2.5 py-1 text-[10px] font-medium text-[var(--text-primary)] transition hover:border-[#7a97bf] hover:bg-[var(--tint-info)]"
                              >
                                {choice}
                              </button>
                            ))}
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const trimmed = customVal.trim();
                              if (!trimmed) return;
                              onResolveVagueTerm(vt, trimmed, sendToClient);
                              setCustomVagueInput((prev) => ({ ...prev, [vt.id]: '' }));
                            }}
                            className="flex flex-wrap items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={customVal}
                              onChange={(e) =>
                                setCustomVagueInput((prev) => ({ ...prev, [vt.id]: e.target.value }))
                              }
                              placeholder="Or type a measurable target…"
                              aria-label={`Custom measurable definition for ${vt.term}`}
                              className="input-field min-w-[160px] flex-1 px-2.5 py-1 text-[11px]"
                            />
                            <button type="submit" className="btn-secondary h-[26px] px-2.5 text-[10px]">
                              Apply
                            </button>
                          </form>

                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
                            <input
                              type="checkbox"
                              checked={sendToClient}
                              onChange={(e) =>
                                setSendToClientMap((prev) => ({
                                  ...prev,
                                  [vt.id]: e.target.checked,
                                }))
                              }
                              className="h-3 w-3 rounded border-[var(--border-strong)] accent-[#7a97bf]"
                            />
                            Send to client (adds a P0 confirmation question instead of marking resolved internally)
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Client Reply Input */}
          <div className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="client-reply-textarea"
                className="text-xs font-semibold text-[#e2e6ec]"
              >
                Paste Client Follow-Up Reply
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {replyText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setReplyText('')}
                    className="btn-ghost h-[26px] px-2 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    × Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReplyText(SAMPLE_CLIENT_REPLIES[sampleKey])}
                  className="btn-secondary h-[26px] text-[11px]"
                >
                  <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                  Load Sample Client Reply
                </button>
              </div>
            </div>

            <textarea
              id="client-reply-textarea"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (
                  (e.ctrlKey || e.metaKey) &&
                  e.key === 'Enter' &&
                  !isResolving &&
                  (replyText.trim().length > 0 || inlineAnsweredCount > 0)
                ) {
                  e.preventDefault();
                  onRunResolve(replyText);
                }
              }}
              rows={5}
              placeholder="Paste the client's follow-up email or WhatsApp reply here…"
              className="input-field textarea-autogrow block w-full resize-y p-3 text-xs leading-relaxed"
            />

            {inlineAnsweredCount > 0 && (
              <div
                className="space-y-2 rounded-[8px] border p-3"
                style={{
                  borderColor: 'var(--border-info)',
                  backgroundColor: 'var(--tint-info)',
                }}
              >
                <p className="text-[11px] font-semibold" style={{ color: 'var(--accent-info)' }}>
                  Queued Client Answers ({inlineAnsweredCount}) — ready to verify
                </p>
                <ul className="space-y-1.5 text-[11px]">
                  {inlineAnsweredQuestions.map((q) => (
                    <li
                      key={q.id}
                      className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                    >
                      <p className="text-[var(--text-secondary)]">
                        <span className="mr-1.5 font-mono font-semibold" style={{ color: 'var(--accent-info)' }}>
                          {q.priority}
                        </span>
                        {q.question}
                      </p>
                      <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                        &ldquo;{q.inline_answer}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isResolving || (replyText.trim().length === 0 && inlineAnsweredCount === 0)}
                onClick={() => onRunResolve(replyText)}
                className="btn-primary"
              >
                {isResolving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                    Verifying reply...
                  </>
                ) : (
                  'Verify & Preview Updates'
                )}
              </button>
            </div>
          </div>

          {/* Side-by-side verified diff */}
          {pendingDiff && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e2e6ec]">
                    Verified Proposed Diff
                  </h3>
                  <p className="text-[11px] text-[#8b95a5]">
                    {pendingDiff.verified_quotes_count} quote{pendingDiff.verified_quotes_count === 1 ? '' : 's'} verified
                    {pendingDiff.filtered_claims_count > 0
                      ? ` · ${pendingDiff.filtered_claims_count} unverified claim${pendingDiff.filtered_claims_count === 1 ? '' : 's'} dropped`
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClearDiff}
                    className="btn-secondary h-[28px] text-[11px]"
                  >
                    Dismiss
                  </button>
                  {hasDiffItems && (
                    <button
                      type="button"
                      onClick={onAcceptAll}
                      className="btn-primary h-[28px] px-3 text-[11px]"
                    >
                      <Check className="h-3 w-3" strokeWidth={2} />
                      Accept All Verified Updates
                    </button>
                  )}
                </div>
              </div>

              {!hasDiffItems && (
                <p className="rounded-[10px] border border-dashed border-[#242834] p-4 text-center text-xs text-[var(--text-secondary)]">
                  No new verified updates found in that reply. Try adding specific dates, scope decisions, budget, or ownership details.
                </p>
              )}

              {/* Resolved tensions */}
              {pendingDiff.resolved_tensions.map((rt) => (
                <div
                  key={rt.tension_id}
                  className="card space-y-2 p-3.5"
                  style={{ borderLeft: '3px solid var(--accent-success)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#e2e6ec]">
                      Resolve Tension: {rt.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRejectItem('tension', rt.tension_id)}
                        className="btn-secondary h-[24px] px-2 text-[11px]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptTension(rt)}
                        className="btn-primary h-[24px] px-2.5 text-[11px]"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#8b95a5]">{rt.resolution_summary}</p>
                  <blockquote className="rounded border-l-2 border-[#6fa889] bg-[#0e1015] px-2.5 py-1.5 text-[11px] italic text-[#e2e6ec]">
                    &ldquo;{rt.verified_quote.quote}&rdquo;
                    {rt.verified_quote.source_label && (
                      <span className="ml-1.5 not-italic text-[var(--text-muted)]">
                        — {rt.verified_quote.source_label}
                      </span>
                    )}
                  </blockquote>
                </div>
              ))}

              {/* Scope Creep Alerts */}
              {pendingDiff.scope_creep_alerts &&
                pendingDiff.scope_creep_alerts.map((alert: ScopeCreepAlert) => (
                  <div
                    key={alert.id}
                    className="card space-y-2 p-3.5"
                    style={{ borderLeft: '3px solid var(--accent-danger)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                          style={{
                            borderColor: 'var(--border-danger)',
                            backgroundColor: 'var(--tint-danger)',
                            color: 'var(--accent-danger)',
                          }}
                        >
                          Scope Creep Alert · {alert.impact_type}
                        </span>
                        <span className="text-xs font-semibold text-[#e2e6ec]">
                          {alert.summary}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onOpenChangeOrder && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenChangeOrder({
                                newRequestText: alert.verified_quote.quote,
                                summary: alert.summary,
                              })
                            }
                            className="btn-secondary h-[24px] px-2.5 text-[11px]"
                          >
                            Log Change Order
                          </button>
                        )}
                        {onAddExclusion && (
                          <button
                            type="button"
                            onClick={() =>
                              onAddExclusion(
                                `Deferred to Phase 2 / Out of Scope: "${alert.verified_quote.quote}"`,
                              )
                            }
                            className="btn-secondary h-[24px] px-2.5 text-[11px]"
                          >
                            Defer to Out-of-Scope
                          </button>
                        )}
                        {onDismissScopeCreepAlert && (
                          <button
                            type="button"
                            onClick={() => onDismissScopeCreepAlert(alert.id)}
                            className="btn-ghost h-[24px] px-2 text-[11px]"
                          >
                            Dismiss
                          </button>
                        )}
                      </div>
                    </div>
                    <blockquote className="rounded border-l-2 border-[#c47a78] bg-[#0e1015] px-2.5 py-1.5 text-[11px] italic text-[#e2e6ec]">
                      &ldquo;{alert.verified_quote.quote}&rdquo;
                    </blockquote>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {alert.recommended_action}
                    </p>
                  </div>
                ))}

              {/* Updated brief fields */}
              {pendingDiff.updated_brief_fields.map((fu) => {
                const isTbcToConfirmed =
                  fu.previous_value.trim().toLowerCase() === 'to be confirmed';
                return (
                  <div
                    key={fu.field_key}
                    className="card space-y-2 p-3.5"
                    style={{
                      borderLeft: isTbcToConfirmed
                        ? '3px solid var(--accent-success)'
                        : '3px solid var(--accent-warning)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#e2e6ec]">
                          Brief Field: {fu.field_label}
                        </span>
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                          style={{
                            borderColor: isTbcToConfirmed
                              ? 'var(--border-success)'
                              : 'var(--border-warning)',
                            backgroundColor: isTbcToConfirmed
                              ? 'var(--tint-success)'
                              : 'var(--tint-warning)',
                            color: isTbcToConfirmed
                              ? 'var(--accent-success)'
                              : 'var(--accent-warning)',
                          }}
                        >
                          {isTbcToConfirmed ? 'TBC → Confirmed' : 'Changed'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRejectItem('field', fu.field_key)}
                          className="btn-secondary h-[24px] px-2 text-[11px]"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcceptField(fu)}
                          className="btn-primary h-[24px] px-2.5 text-[11px]"
                        >
                          Accept
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      <div className="rounded-[6px] border border-[#242834] bg-[#0e1015] p-2">
                        <span className="block text-[10px] uppercase text-[var(--text-muted)]">Previous</span>
                        <span className={`text-[var(--text-secondary)] ${isTbcToConfirmed ? '' : 'line-through'}`}>
                          {fu.previous_value}
                        </span>
                    </div>
                    <div className="rounded-[6px] border border-[#7a97bf]/40 bg-[#0e1015] p-2">
                      <span className="block text-[10px] uppercase text-[#7a97bf]">Proposed (Client-Stated)</span>
                      <span className="text-[#e2e6ec]">{fu.proposed_value}</span>
                    </div>
                  </div>
                  {fu.has_builder_notes && (
                    <p className="text-[11px] text-[#9988b8]">
                      Existing Builder-Added notes on this field will be preserved.
                    </p>
                  )}
                  <blockquote className="rounded border-l-2 border-[#7a97bf] bg-[#0e1015] px-2.5 py-1.5 text-[11px] italic text-[#e2e6ec]">
                    &ldquo;{fu.verified_quote.quote}&rdquo;
                    {fu.verified_quote.source_label && (
                      <span className="ml-1.5 not-italic text-[var(--text-muted)]">
                        — {fu.verified_quote.source_label}
                      </span>
                    )}
                  </blockquote>
                </div>
                );
              })}

              {/* Promoted deliverables */}
              {pendingDiff.promoted_deliverables.map((pd) => (
                <div
                  key={pd.deliverable_id}
                  className="card space-y-2 p-3.5"
                  style={{ borderLeft: '3px solid var(--accent-success)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#e2e6ec]">
                      Confirm Deliverable: {pd.item}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRejectItem('deliverable', pd.deliverable_id)}
                        className="btn-secondary h-[24px] px-2 text-[11px]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptDeliverable(pd)}
                        className="btn-primary h-[24px] px-2.5 text-[11px]"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#8b95a5]">
                    {pd.previous_status} → <strong className="text-[#6fa889]">{pd.new_status}</strong>
                  </p>
                  <blockquote className="rounded border-l-2 border-[#6fa889] bg-[#0e1015] px-2.5 py-1.5 text-[11px] italic text-[#e2e6ec]">
                    &ldquo;{pd.verified_quote.quote}&rdquo;
                  </blockquote>
                </div>
              ))}

              {/* Still Open After This Reply (from backend /api/resolve) */}
              {pendingDiff.still_open_items && pendingDiff.still_open_items.length > 0 && (
                <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs">
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Still Open After This Reply ({pendingDiff.still_open_items.length})
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-[11px] text-[var(--text-secondary)]">
                    {pendingDiff.still_open_items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Quarantined unverified claims from /api/resolve */}
              {pendingDiff.filtered_claims && pendingDiff.filtered_claims.length > 0 && (
                <div>
                  <button
                    type="button"
                    aria-expanded={showQuarantine}
                    onClick={() => setShowQuarantine((v) => !v)}
                    className="flex w-full items-center justify-between rounded-[8px] border border-[var(--border-strong)] bg-[var(--tint-ai)] px-3 py-2 text-left text-xs font-medium text-[var(--text-primary)]"
                  >
                    <span>
                      Quarantined Unverified Claims ({pendingDiff.filtered_claims.length})
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {showQuarantine ? 'Hide' : 'Show'}
                    </span>
                  </button>
                  {showQuarantine && (
                    <div className="mt-1.5 space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-xs">
                      {pendingDiff.filtered_claims.map((fc, idx) => (
                        <div
                          key={`${fc.category}-${idx}`}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5"
                        >
                          <span className="font-mono text-[10px] uppercase text-[var(--accent-ai)]">
                            {fc.category}
                          </span>
                          <p className="font-medium text-[var(--text-primary)]">{fc.claim}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">{fc.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
      </div>
    </section>
  );
}
