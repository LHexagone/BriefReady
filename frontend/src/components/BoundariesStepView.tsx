import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Link2,
  Lock,
  PlusCircle,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  BriefFieldUpdate,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  FeasibilityTension,
  PromotedDeliverable,
  ResolutionDiff,
  ResolvedTension,
  ScopeLockState,
  VagueTerm,
  VagueTermResolution,
} from '../types/brief';
import {
  analyzeScopeCreepMessage,
  buildPolitePushbackMessage,
} from '../utils/scopeCreepCheck';
import { ResolutionDrawer } from './ResolutionDrawer';

const SAMPLE_CREEP_MESSAGE =
  'Quick update — can we also add a dark mode toggle, multi-language support, and export to Google Drive? Also we need to move the launch date up by 1 week if possible.';

interface BoundariesStepViewProps {
  projectTitle: string;
  activeSampleId: string | null;
  scopeLock: ScopeLockState;
  tensions: FeasibilityTension[];
  vagueTerms: VagueTerm[];
  resolvedTensions: Record<string, ResolvedTension>;
  resolvedVagueTerms: Record<string, VagueTermResolution>;
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  exclusions: string[];
  questions: EditableQuestion[];
  isResolving: boolean;
  pendingDiff: ResolutionDiff | null;
  onRequestLockScope: () => void;
  onOpenChangeOrder: (prefill?: { newRequestText: string; summary: string }) => void;
  onShareQaLink: () => void;
  onRunResolve: (replyText: string) => void;
  onAcceptTension: (rt: ResolvedTension) => void;
  onAcceptField: (fu: BriefFieldUpdate) => void;
  onAcceptDeliverable: (pd: PromotedDeliverable) => void;
  onRejectItem: (kind: 'tension' | 'field' | 'deliverable', id: string) => void;
  onAddExclusion: (clause: string) => void;
  onResolveVagueTerm: (vt: VagueTerm, definition: string, sendToClient: boolean) => void;
  onClearVagueResolution: (vagueTermId: string) => void;
  onJumpToTension: (tensionId: string) => void;
  onJumpToField: (fieldKey: string) => void;
  onAcceptAll: () => void;
  onClearDiff: () => void;
  onNotify: (msg: string) => void;
  defaultSubView?: 'diff' | 'resolve';
}

export function BoundariesStepView({
  projectTitle,
  activeSampleId,
  scopeLock,
  tensions,
  vagueTerms,
  resolvedTensions,
  resolvedVagueTerms,
  fields,
  deliverables,
  exclusions,
  questions,
  isResolving,
  pendingDiff,
  onRequestLockScope,
  onOpenChangeOrder,
  onShareQaLink,
  onRunResolve,
  onAcceptTension,
  onAcceptField,
  onAcceptDeliverable,
  onRejectItem,
  onAddExclusion,
  onResolveVagueTerm,
  onClearVagueResolution,
  onJumpToTension,
  onJumpToField,
  onAcceptAll,
  onClearDiff,
  onNotify,
  defaultSubView = 'diff',
}: BoundariesStepViewProps) {
  const { t } = useLanguage();
  const [subView, setSubView] = useState<'diff' | 'resolve'>(defaultSubView);
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState<'friendly' | 'direct' | 'formal'>('friendly');

  const analysis = useMemo(
    () =>
      message.trim()
        ? analyzeScopeCreepMessage(message, deliverables, exclusions, fields)
        : null,
    [message, deliverables, exclusions, fields],
  );

  const pushback = useMemo(
    () =>
      analysis
        ? buildPolitePushbackMessage({
            projectTitle,
            v1LockHash: scopeLock.lockHash ?? 'DRAFT',
            creepItems: analysis.items,
            tone,
          })
        : '',
    [analysis, projectTitle, scopeLock.lockHash, tone],
  );

  const inScopeCount = analysis?.coveredCount ?? 0;
  const newRequestCount = analysis?.creepCount ?? 0;
  const changedCount = analysis?.excludedCount ?? 0;

  const baselineItems = useMemo(() => {
    const list: Array<{ id: string; label: string; category: string }> = [];
    for (const d of deliverables.filter((item) => item.status === 'Confirmed')) {
      list.push({
        id: `d-${d.id}`,
        label: d.item,
        category: d.phase === 'Phase 2' ? 'Phase 2' : 'Core feature',
      });
    }
    for (const f of fields.filter(
      (field) =>
        field.authorship !== 'To be confirmed' &&
        (field.key === 'confirmed_scope' ||
          field.key === 'timeline' ||
          field.key === 'constraints_and_budget' ||
          field.key === 'content_and_responsibilities'),
    )) {
      list.push({
        id: `f-${f.key}`,
        label: `${f.label}: ${f.value}`,
        category: f.key === 'timeline' ? 'Timeline' : 'Client agreement',
      });
    }
    return list;
  }, [deliverables, fields]);

  const copyPushback = async () => {
    if (!pushback) return;
    try {
      await navigator.clipboard.writeText(pushback);
      onNotify('Copied polite scope pushback message');
    } catch {
      onNotify('Could not access clipboard');
    }
  };

  return (
    <div className="space-y-4">
      {/* Subheader bar */}
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t.boundaries.title}
            </h2>
            {analysis && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2.5 py-0.5 font-mono text-[10px]">
                <span style={{ color: 'var(--accent-success)' }}>{inScopeCount} In Scope</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span style={{ color: 'var(--accent-info)' }}>{newRequestCount} New</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span style={{ color: 'var(--accent-warning)' }}>{changedCount} Changed</span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">{t.boundaries.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="segmented-control" role="tablist" aria-label="Boundaries view">
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'diff'}
              onClick={() => setSubView('diff')}
              className={`segmented-item ${subView === 'diff' ? 'segmented-item-active' : ''}`}
            >
              <ShieldAlert className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              {t.boundaries.diffMode}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'resolve'}
              onClick={() => setSubView('resolve')}
              className={`segmented-item ${subView === 'resolve' ? 'segmented-item-active' : ''}`}
            >
              <Sparkles className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              {t.boundaries.resolveMode}
            </button>
          </div>

          <button
            type="button"
            onClick={onShareQaLink}
            className="btn-secondary h-[30px] text-[11px]"
          >
            <Link2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            {t.boundaries.copyReplyLink}
          </button>
        </div>
      </div>

      {subView === 'resolve' ? (
        <ResolutionDrawer
          activeSampleId={activeSampleId}
          tensions={tensions}
          vagueTerms={vagueTerms}
          resolvedTensions={resolvedTensions}
          resolvedVagueTerms={resolvedVagueTerms}
          fields={fields}
          questions={questions}
          isResolving={isResolving}
          pendingDiff={pendingDiff}
          onRunResolve={onRunResolve}
          onAcceptTension={onAcceptTension}
          onAcceptField={onAcceptField}
          onAcceptDeliverable={onAcceptDeliverable}
          onRejectItem={onRejectItem}
          onAddExclusion={onAddExclusion}
          onResolveVagueTerm={onResolveVagueTerm}
          onClearVagueResolution={onClearVagueResolution}
          onJumpToTension={onJumpToTension}
          onJumpToField={onJumpToField}
          onAcceptAll={onAcceptAll}
          onClearDiff={onClearDiff}
        />
      ) : (
        <>
          {/* Two-column diff view */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Left: Locked Scope v1 */}
            <section className="panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Lock
                    className="h-3.5 w-3.5"
                    style={{
                      color: scopeLock.locked
                        ? 'var(--accent-success)'
                        : 'var(--text-muted)',
                    }}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                    Locked Scope v1
                  </h3>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    ({baselineItems.length})
                  </span>
                </div>
                {scopeLock.locked ? (
                  <span
                    className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      borderColor: 'var(--border-success)',
                      backgroundColor: 'var(--tint-success)',
                      color: 'var(--accent-success)',
                    }}
                  >
                    {t.boundaries.lockedSnapshot}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onRequestLockScope}
                    className="btn-secondary h-[24px] px-2 text-[10px]"
                  >
                    {t.boundaries.lockNow}
                  </button>
                )}
              </div>

              <div className="space-y-2 p-4">
                {baselineItems.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No confirmed scope items yet. Confirm deliverables in Draft Brief or run Resolve first.
                  </p>
                ) : (
                  baselineItems.map((item) => (
                    <div
                      key={item.id}
                      className="card flex items-start justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--accent-success)' }}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="text-[var(--text-primary)]">{item.label}</span>
                      </div>
                      <span className="shrink-0 rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                        {item.category}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Right: New Client Message Diff */}
            <section className="panel flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  {t.boundaries.newMessageDiff}
                </h3>
                <div className="flex items-center gap-1.5">
                  {message.trim() && (
                    <button
                      type="button"
                      onClick={() => setMessage('')}
                      className="btn-ghost h-[24px] px-2 text-[10px]"
                    >
                      × {t.boundaries.clear}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMessage(SAMPLE_CREEP_MESSAGE)}
                    className="btn-secondary h-[24px] px-2 text-[10px]"
                  >
                    {t.boundaries.loadSample}
                  </button>
                </div>
              </div>

              <div className="flex flex-1 flex-col space-y-3 p-4">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={3}
                  placeholder="Paste a new WhatsApp or email message from your client to diff against Locked Scope v1…"
                  className={
                    analysis && analysis.items.length > 0
                      ? 'input-field block min-h-[110px] w-full resize-y p-3 text-xs leading-relaxed'
                      : 'input-field block min-h-[260px] w-full flex-1 resize-none p-3 text-xs leading-relaxed'
                  }
                />

                {analysis && analysis.items.length > 0 && (
                  <div className="space-y-2">
                    {analysis.items.map((item, idx) => {
                      const isInScope = item.classification === 'covered';
                      const isOut = item.classification === 'scope_creep';
                      const accent = isInScope
                        ? 'var(--accent-success)'
                        : isOut
                          ? 'var(--accent-info)'
                          : 'var(--accent-warning)';
                      const badgeLabel = isInScope
                        ? 'In Scope'
                        : isOut
                          ? 'New Request'
                          : 'Changed';
                      const hasTimelineTension = /launch|deadline|week|date|friday|timeline/i.test(
                        item.sentence,
                      );

                      return (
                        <div
                          key={`${idx}-${item.sentence.slice(0, 12)}`}
                          className="card space-y-1.5 p-3 text-xs"
                          style={{ borderLeft: `3px solid ${accent}` }}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                              style={{
                                borderColor: accent,
                                color: accent,
                                backgroundColor: isInScope
                                  ? 'var(--tint-success)'
                                  : isOut
                                    ? 'var(--tint-info)'
                                    : 'var(--tint-warning)',
                              }}
                            >
                              {isInScope ? (
                                <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                              ) : isOut ? (
                                <PlusCircle className="h-3 w-3" strokeWidth={1.75} />
                              ) : (
                                <AlertTriangle className="h-3 w-3" strokeWidth={1.75} />
                              )}
                              {badgeLabel}
                            </span>
                            {hasTimelineTension && !isInScope && (
                              <span
                                className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                                style={{
                                  borderColor: 'var(--border-danger)',
                                  backgroundColor: 'var(--tint-danger)',
                                  color: 'var(--accent-danger)',
                                }}
                              >
                                Timeline Tension
                              </span>
                            )}
                          </div>
                          <p className="text-[var(--text-primary)]">&ldquo;{item.sentence}&rdquo;</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">{item.reason}</p>
                        </div>
                      );
                    })}

                    {pushback && (
                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            Polite Pushback Draft
                          </span>
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label="Pushback tone"
                              value={tone}
                              onChange={(e) =>
                                setTone(e.target.value as 'friendly' | 'direct' | 'formal')
                              }
                              className="input-field px-2 py-0.5 text-[10px]"
                            >
                              <option value="friendly">Friendly</option>
                              <option value="direct">Direct</option>
                              <option value="formal">Formal</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void copyPushback()}
                              className="btn-secondary h-[24px] px-2 text-[10px]"
                            >
                              <Copy className="h-3 w-3" strokeWidth={1.75} />
                              Copy
                            </button>
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--text-secondary)]">
                          {pushback}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Bottom action bar */}
          <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <button
              type="button"
              onClick={onShareQaLink}
              className="btn-secondary h-[34px] text-xs"
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {t.boundaries.shareLinkLabel}
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenChangeOrder(
                  message.trim()
                    ? {
                        newRequestText: message.trim(),
                        summary: `Updated scope diff (${newRequestCount} new, ${changedCount} changed)`,
                      }
                    : undefined,
                )
              }
              className="btn-primary h-[34px] text-xs"
            >
              {t.boundaries.approveV2}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
