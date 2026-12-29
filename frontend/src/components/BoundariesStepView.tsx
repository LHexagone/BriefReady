import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitCompare,
  Link2,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  BriefFieldUpdate,
  ChangeOrderRecord,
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
import { ResolutionDrawer } from './ResolutionDrawer';
import { ScopeCreepAnalyzer, type ScopeCreepPrefill } from './ScopeCreepAnalyzer';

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
  changeOrders?: ChangeOrderRecord[];
  isResolving: boolean;
  pendingDiff: ResolutionDiff | null;
  onRequestLockScope: () => void;
  onOpenChangeOrder: (prefill?: ScopeCreepPrefill) => void;
  onRecordChangeOrder?: (record: ChangeOrderRecord) => void;
  onShareQaLink: () => void;
  onRunResolve: (replyText: string) => void;
  onAcceptTension: (rt: ResolvedTension) => void;
  onAcceptField: (fu: BriefFieldUpdate) => void;
  onAcceptDeliverable: (pd: PromotedDeliverable) => void;
  onRejectItem: (kind: 'tension' | 'field' | 'deliverable', id: string) => void;
  onDismissScopeCreepAlert?: (alertId: string) => void;
  onAddExclusion: (clause: string) => void;
  onResolveVagueTerm: (vt: VagueTerm, definition: string, sendToClient: boolean) => void;
  onClearVagueResolution: (vagueTermId: string) => void;
  onJumpToTension: (tensionId: string) => void;
  onJumpToField: (fieldKey: string) => void;
  onAcceptAll: () => void;
  onClearDiff: () => void;
  onNotify: (msg: string) => void;
  defaultSubView?: 'diff' | 'resolve';
  subView?: 'diff' | 'resolve';
  onChangeSubView?: (view: 'diff' | 'resolve') => void;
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
  changeOrders = [],
  isResolving,
  pendingDiff,
  onRequestLockScope,
  onOpenChangeOrder,
  onRecordChangeOrder,
  onShareQaLink,
  onRunResolve,
  onAcceptTension,
  onAcceptField,
  onAcceptDeliverable,
  onRejectItem,
  onDismissScopeCreepAlert,
  onAddExclusion,
  onResolveVagueTerm,
  onClearVagueResolution,
  onJumpToTension,
  onJumpToField,
  onAcceptAll,
  onClearDiff,
  onNotify,
  defaultSubView = 'diff',
  subView: controlledSubView,
  onChangeSubView,
}: BoundariesStepViewProps) {
  const { t } = useLanguage();
  const [internalSubView, setInternalSubView] = useState<'diff' | 'resolve'>(defaultSubView);
  const subView = controlledSubView ?? internalSubView;
  const setSubView = (next: 'diff' | 'resolve') => {
    setInternalSubView(next);
    onChangeSubView?.(next);
  };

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

  return (
    <div className="space-y-4">
      {/* Subheader bar */}
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t.boundaries.title}
          </h2>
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

      <div key={subView} className="animate-view-switch space-y-4">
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
          onDismissScopeCreepAlert={onDismissScopeCreepAlert}
          onOpenChangeOrder={onOpenChangeOrder}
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
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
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
                      className="card flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--accent-success)' }}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="leading-snug text-[var(--text-primary)]">{item.label}</span>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                        {item.category}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Right: Unified Scope Creep Analyzer */}
            <section className="panel flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  {t.boundaries.newMessageDiff}
                </h3>
              </div>

              <div className="flex-1 p-4">
                <ScopeCreepAnalyzer
                  projectTitle={projectTitle}
                  scopeLock={scopeLock}
                  deliverables={deliverables}
                  exclusions={exclusions}
                  fields={fields}
                  showSampleButton
                  tallWhenEmpty
                  onAddExclusion={onAddExclusion}
                  onNotify={onNotify}
                  onOpenChangeOrder={onOpenChangeOrder}
                  onRecordChangeOrder={onRecordChangeOrder}
                />
              </div>
            </section>
          </div>

          {/* Logged Change Orders (v1 -> v2) */}
          {changeOrders.length > 0 && (
            <section className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  <GitCompare
                    className="h-3.5 w-3.5"
                    style={{ color: 'var(--accent-warning)' }}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Logged Change Orders ({changeOrders.length})
                </h3>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  Included in exports
                </span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {changeOrders.map((co) => (
                  <div key={co.id} className="space-y-1 px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{co.summary}</span>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                          {co.costDelta}
                        </span>
                        <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                          {co.timelineDelta}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          v1 #{co.v1LockHash.slice(0, 8)}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] italic text-[var(--text-secondary)]">
                      &ldquo;{co.newRequestText}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Bottom action bar */}
          <div className="panel flex flex-wrap items-center justify-end gap-3 px-4 py-3">
            <button
              type="button"
              onClick={() => onOpenChangeOrder()}
              className="btn-primary h-[34px] text-xs"
            >
              {t.boundaries.approveV2}
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
      </div>
    </div>
  );
}
