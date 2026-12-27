import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { SAMPLE_CLIENT_REPLIES } from '../data/samples';
import type {
  BriefFieldUpdate,
  EditableBriefField,
  EditableQuestion,
  FeasibilityTension,
  PromotedDeliverable,
  ResolutionDiff,
  ResolvedTension,
} from '../types/brief';

interface ResolutionDrawerProps {
  open: boolean;
  onClose: () => void;
  activeSampleId: string | null;
  tensions: FeasibilityTension[];
  resolvedTensions: Record<string, ResolvedTension>;
  fields: EditableBriefField[];
  questions: EditableQuestion[];
  isResolving: boolean;
  pendingDiff: ResolutionDiff | null;
  onRunResolve: (replyText: string) => void;
  onAcceptTension: (rt: ResolvedTension) => void;
  onAcceptField: (fu: BriefFieldUpdate) => void;
  onAcceptDeliverable: (pd: PromotedDeliverable) => void;
  onRejectItem: (kind: 'tension' | 'field' | 'deliverable', id: string) => void;
  onAcceptAll: () => void;
  onClearDiff: () => void;
}

export function ResolutionDrawer({
  open,
  onClose,
  activeSampleId,
  tensions,
  resolvedTensions,
  fields,
  questions,
  isResolving,
  pendingDiff,
  onRunResolve,
  onAcceptTension,
  onAcceptField,
  onAcceptDeliverable,
  onRejectItem,
  onAcceptAll,
  onClearDiff,
}: ResolutionDrawerProps) {
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const openTensions = tensions.filter((t) => !resolvedTensions[t.id]);
  const tbcFields = fields.filter((f) => f.authorship === 'To be confirmed');
  const totalTracked = tensions.length + fields.filter((f) => f.original_authorship === 'To be confirmed').length;
  const resolvedCount = Math.max(0, totalTracked - (openTensions.length + tbcFields.length));
  const inlineAnsweredCount = questions.filter((q) => (q.inline_answer ?? '').trim().length > 0).length;

  const sampleKey = activeSampleId && SAMPLE_CLIENT_REPLIES[activeSampleId] ? activeSampleId : 'default';

  const hasDiffItems =
    pendingDiff &&
    (pendingDiff.resolved_tensions.length > 0 ||
      pendingDiff.updated_brief_fields.length > 0 ||
      pendingDiff.promoted_deliverables.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Resolve open items"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#2A2E39] bg-[#14161C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2A2E39] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Resolve Open Items</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {totalTracked > 0
                ? `${resolvedCount} of ${totalTracked} open items resolved`
                : 'All items tracked'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close resolution drawer"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1B1E26] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Open items summary */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#565D6D]">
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
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px]"
                    style={{
                      borderColor: 'var(--accent-danger)',
                      backgroundColor: 'var(--tint-danger)',
                      color: 'var(--accent-danger)',
                    }}
                  >
                    <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                    {t.title}
                  </span>
                ))}
                {tbcFields.map((f) => (
                  <span
                    key={f.key}
                    className="inline-flex items-center gap-1 rounded-full border border-[#3E4452] bg-[#1B1E26] px-2.5 py-1 text-[11px] text-[#94A3B8]"
                  >
                    {f.label} (TBC)
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Client Reply Input */}
          <div className="card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="client-reply-textarea"
                className="text-xs font-semibold text-[#F1F5F9]"
              >
                Paste Client Follow-Up Reply
              </label>
              <button
                type="button"
                onClick={() => setReplyText(SAMPLE_CLIENT_REPLIES[sampleKey])}
                className="btn-secondary !h-[26px] text-[11px]"
              >
                <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                Load Sample Client Reply
              </button>
            </div>

            <textarea
              id="client-reply-textarea"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={5}
              placeholder="Paste the client's follow-up email or WhatsApp reply here…"
              className="w-full resize-y rounded-[8px] border border-[#2A2E39] bg-[#0B0C10] p-3 text-xs leading-relaxed text-[#F1F5F9] placeholder:text-[#565D6D] focus:border-[#6CA4F8] focus:outline-none"
            />

            {inlineAnsweredCount > 0 && (
              <p className="text-[11px] text-[#6CA4F8]">
                + {inlineAnsweredCount} inline question answer{inlineAnsweredCount === 1 ? '' : 's'} will also be verified.
              </p>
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
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F1F5F9]">
                    Verified Proposed Diff
                  </h3>
                  <p className="text-[11px] text-[#94A3B8]">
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
                    className="btn-secondary !h-[28px] text-[11px]"
                  >
                    Dismiss
                  </button>
                  {hasDiffItems && (
                    <button
                      type="button"
                      onClick={onAcceptAll}
                      className="btn-primary !h-[28px] !px-3 text-[11px]"
                    >
                      <Check className="h-3 w-3" strokeWidth={2} />
                      Accept All Verified Updates
                    </button>
                  )}
                </div>
              </div>

              {!hasDiffItems && (
                <p className="rounded-[10px] border border-dashed border-[#2A2E39] p-4 text-center text-xs text-[#94A3B8]">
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
                    <span className="text-xs font-semibold text-[#F1F5F9]">
                      Resolve Tension: {rt.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRejectItem('tension', rt.tension_id)}
                        className="btn-secondary !h-[24px] !px-2 text-[11px]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptTension(rt)}
                        className="btn-primary !h-[24px] !px-2.5 text-[11px]"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#94A3B8]">{rt.resolution_summary}</p>
                  <blockquote className="rounded border-l-2 border-[#6EE7A0] bg-[#0B0C10] px-2.5 py-1.5 text-[11px] italic text-[#F1F5F9]">
                    &ldquo;{rt.verified_quote.quote}&rdquo;
                    {rt.verified_quote.source_label && (
                      <span className="ml-1.5 not-italic text-[#565D6D]">
                        — {rt.verified_quote.source_label}
                      </span>
                    )}
                  </blockquote>
                </div>
              ))}

              {/* Updated brief fields */}
              {pendingDiff.updated_brief_fields.map((fu) => (
                <div
                  key={fu.field_key}
                  className="card space-y-2 p-3.5"
                  style={{ borderLeft: '3px solid var(--accent-info)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F1F5F9]">
                      Brief Field: {fu.field_label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRejectItem('field', fu.field_key)}
                        className="btn-secondary !h-[24px] !px-2 text-[11px]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptField(fu)}
                        className="btn-primary !h-[24px] !px-2.5 text-[11px]"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-[6px] border border-[#2A2E39] bg-[#0B0C10] p-2">
                      <span className="block text-[10px] uppercase text-[#565D6D]">Previous</span>
                      <span className="text-[#94A3B8]">{fu.previous_value}</span>
                    </div>
                    <div className="rounded-[6px] border border-[#6CA4F8]/40 bg-[#0B0C10] p-2">
                      <span className="block text-[10px] uppercase text-[#6CA4F8]">Proposed (Client-Stated)</span>
                      <span className="text-[#F1F5F9]">{fu.proposed_value}</span>
                    </div>
                  </div>
                  {fu.has_builder_notes && (
                    <p className="text-[11px] text-[#B58BF7]">
                      Existing Builder-Added notes on this field will be preserved.
                    </p>
                  )}
                  <blockquote className="rounded border-l-2 border-[#6CA4F8] bg-[#0B0C10] px-2.5 py-1.5 text-[11px] italic text-[#F1F5F9]">
                    &ldquo;{fu.verified_quote.quote}&rdquo;
                    {fu.verified_quote.source_label && (
                      <span className="ml-1.5 not-italic text-[#565D6D]">
                        — {fu.verified_quote.source_label}
                      </span>
                    )}
                  </blockquote>
                </div>
              ))}

              {/* Promoted deliverables */}
              {pendingDiff.promoted_deliverables.map((pd) => (
                <div
                  key={pd.deliverable_id}
                  className="card space-y-2 p-3.5"
                  style={{ borderLeft: '3px solid var(--accent-success)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F1F5F9]">
                      Confirm Deliverable: {pd.item}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRejectItem('deliverable', pd.deliverable_id)}
                        className="btn-secondary !h-[24px] !px-2 text-[11px]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptDeliverable(pd)}
                        className="btn-primary !h-[24px] !px-2.5 text-[11px]"
                      >
                        Accept
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    {pd.previous_status} → <strong className="text-[#6EE7A0]">{pd.new_status}</strong>
                  </p>
                  <blockquote className="rounded border-l-2 border-[#6EE7A0] bg-[#0B0C10] px-2.5 py-1.5 text-[11px] italic text-[#F1F5F9]">
                    &ldquo;{pd.verified_quote.quote}&rdquo;
                  </blockquote>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
