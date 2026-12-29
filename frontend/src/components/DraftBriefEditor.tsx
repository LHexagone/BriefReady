import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  CornerDownRight,
  Edit3,
  Eye,
  History,
  Link2,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EditableBriefField,
  EditableDeliverable,
  FeasibilityTension,
  HighlightSpan,
  ScopeLockState,
} from '../types/brief';
import { AuthorshipBadge } from './Badges';
import { useLanguage } from '../i18n/LanguageContext';
import { formatBriefMarkdown } from '../utils/formatters';

interface DraftBriefEditorProps {
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  exclusions?: string[];
  openTensions?: FeasibilityTension[];
  activeCardId: string | null;
  scopeLock?: ScopeLockState;
  clientView?: boolean;
  defaultViewMode?: 'edit' | 'markdown' | 'preview';
  onUpdateField: (key: string, value: string, builderNotes: string) => void;
  onResetField: (key: string) => void;
  onToggleDeliverable: (id: string) => void;
  onToggleDeliverablePhase?: (id: string) => void;
  onAddDeliverable: (label: string) => void;
  onRemoveDeliverable: (id: string) => void;
  onAddExclusion?: (clause: string) => void;
  onRemoveExclusion?: (index: number) => void;
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
  onCopyMarkdown: () => void;
}

function fieldHasOpenConflict(
  field: EditableBriefField,
  openTensions: FeasibilityTension[],
): boolean {
  if (openTensions.length === 0) return false;
  return openTensions.some((t) => {
    if (field.key === 'timeline' && t.risk_type === 'Timeline') return true;
    if (field.key === 'confirmed_scope' && t.risk_type === 'Scope') return true;
    if (field.key === 'content_and_responsibilities' && t.risk_type === 'Ownership') return true;
    return field.supporting_quotes.some(
      (q) =>
        (q.quote && t.quote_a && q.quote.includes(t.quote_a)) ||
        (q.quote && t.quote_b && q.quote.includes(t.quote_b)),
    );
  });
}

export function DraftBriefEditor({
  fields,
  deliverables,
  exclusions = [],
  openTensions = [],
  activeCardId,
  scopeLock = { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
  clientView = false,
  defaultViewMode = 'edit',
  onUpdateField,
  onResetField,
  onToggleDeliverable,
  onToggleDeliverablePhase,
  onAddDeliverable,
  onRemoveDeliverable,
  onAddExclusion,
  onRemoveExclusion,
  onHighlight,
  onCopyMarkdown,
}: DraftBriefEditorProps) {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'edit' | 'markdown' | 'preview'>(defaultViewMode);
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);
  const [openHistoryKey, setOpenHistoryKey] = useState<string | null>(null);
  const [showChecklist, setShowChecklist] = useState(deliverables.length > 0);
  const [newDeliverable, setNewDeliverable] = useState('');
  const [newExclusion, setNewExclusion] = useState('');

  const markdownString = useMemo(
    () => formatBriefMarkdown(fields, deliverables, exclusions),
    [fields, deliverables, exclusions],
  );

  const confirmedCount = deliverables.filter((d) => d.status === 'Confirmed').length;
  const tbcCount = deliverables.length - confirmedCount;
  const isLocked = scopeLock.locked;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    onAddDeliverable(trimmed);
    setNewDeliverable('');
  };

  return (
    <section
      aria-label="Editable draft brief"
      className="panel overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            {t.brief.heading}
          </h2>
          {isLocked && (
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
              style={{
                borderColor: 'var(--accent-success)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              <Lock className="h-2.5 w-2.5" strokeWidth={2} />
              Scope-Locked
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyMarkdown}
            className="btn-secondary h-[28px] px-2.5 text-[11px]"
          >
            <Copy className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            {t.brief.copyMd}
          </button>

          {/* Segmented control */}
          <div className="segmented-control" role="group" aria-label="Draft brief view mode">
            {[
              { id: 'edit', label: t.brief.edit, icon: Edit3 },
              { id: 'preview', label: t.brief.preview, icon: Eye },
              { id: 'markdown', label: t.brief.markdown, icon: Code2 },
            ].map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id as 'edit' | 'markdown' | 'preview')}
                  className={`segmented-item px-2.5 py-1 ${
                    active ? 'segmented-item-active' : ''
                  }`}
                >
                  <Icon className="hidden h-3 w-3 sm:inline" strokeWidth={1.5} aria-hidden="true" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scope-Locked banner */}
      {isLocked && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242834] px-4 py-2 text-[11px]"
          style={{
            backgroundColor: 'rgba(111, 168, 137, 0.08)',
            color: 'var(--accent-success)',
          }}
        >
          <span>
            Read-only Scope-Locked brief {scopeLock.lockedAt ? `· Locked ${scopeLock.lockedAt}` : ''}
          </span>
          {scopeLock.acknowledgedAssumptions.length > 0 && (
            <span className="text-[#8b95a5]">
              {scopeLock.acknowledgedAssumptions.length} open assumption(s) acknowledged
            </span>
          )}
        </div>
      )}

      {/* Mode 1: Edit */}
      {viewMode === 'edit' && (
        <div key="edit" className="animate-view-switch divide-y divide-[var(--border-subtle)]">
          {fields.map((field) => {
            const cardId = `brief-${field.key}`;
            const isSelected = activeCardId === cardId;
            const isModified =
              field.value !== field.original_value || field.builder_notes.trim().length > 0;
            const isNoteOpen = openNoteKey === field.key || field.builder_notes.trim().length > 0;
            const history = field.history ?? [];
            const firstQuote = field.supporting_quotes[0];

            return (
              <div
                key={field.key}
                data-connector-card={cardId}
                className="px-4 py-2.5 transition"
                style={{
                  backgroundColor: isSelected ? 'rgba(122, 151, 191, 0.05)' : undefined,
                }}
              >
                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-12 sm:gap-3">
                  <div className="flex items-center gap-1.5 sm:col-span-4 sm:pt-1.5">
                    <label
                      htmlFor={`brief-field-${field.key}`}
                      className="text-xs font-semibold text-[#e2e6ec]"
                    >
                      {field.label}
                    </label>
                    {fieldHasOpenConflict(field, openTensions) && (
                      <span
                        className="rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase"
                        style={{
                          borderColor: 'var(--border-danger)',
                          backgroundColor: 'var(--tint-danger)',
                          color: 'var(--accent-danger)',
                        }}
                      >
                        Conflict
                      </span>
                    )}
                    {firstQuote && (
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight(
                            field.supporting_quotes.map((q) => ({
                              start: q.start_index,
                              end: q.end_index,
                            })),
                            cardId,
                          )
                        }
                        title="Highlight source quote"
                        aria-label={`Highlight source quote for ${field.label}`}
                        className="rounded p-0.5 text-[#565D6D] hover:text-[#7a97bf]"
                      >
                        <Link2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHistoryKey(openHistoryKey === field.key ? null : field.key)
                        }
                        title="View change history"
                        aria-label={`View change history for ${field.label}`}
                        className="rounded p-0.5 text-[#565D6D] hover:text-[#7a97bf]"
                      >
                        <History className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 sm:col-span-8">
                    <div className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
                      {field.key === 'project_title' || field.key === 'timeline' ? (
                        <input
                          id={`brief-field-${field.key}`}
                          type="text"
                          disabled={isLocked}
                          value={field.value}
                          onChange={(e) => onUpdateField(field.key, e.target.value, field.builder_notes)}
                          className="input-field min-w-[160px] flex-1 px-2.5 py-1.5 text-xs"
                        />
                      ) : (
                        <textarea
                          id={`brief-field-${field.key}`}
                          rows={2}
                          disabled={isLocked}
                          value={field.value}
                          onChange={(e) => onUpdateField(field.key, e.target.value, field.builder_notes)}
                          className="input-field textarea-autogrow block min-w-[160px] flex-1 resize-y px-2.5 py-1.5 text-xs leading-relaxed"
                        />
                      )}

                      <div className="flex shrink-0 items-center gap-1.5 sm:pt-0.5">
                        <AuthorshipBadge authorship={field.authorship} />
                        {isModified && !isLocked && (
                          <button
                            type="button"
                            onClick={() => {
                              onResetField(field.key);
                              setOpenNoteKey(null);
                            }}
                            title="Reset field"
                            aria-label={`Reset ${field.label}`}
                            className="rounded p-1 text-[#565D6D] hover:text-[#e2e6ec]"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                        {!isNoteOpen && !isLocked && (
                          <button
                            type="button"
                            onClick={() => setOpenNoteKey(field.key)}
                            className="rounded-full border border-[#363c4d] bg-[#1a1d25] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[#e2e6ec]"
                          >
                            + Note
                          </button>
                        )}
                      </div>
                    </div>

                    {openHistoryKey === field.key && history.length > 0 && (
                      <div className="animate-fade-up rounded-[6px] border border-[#242834] bg-[#0e1015] p-2 text-[10px] text-[var(--text-secondary)]">
                        <p className="mb-1 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Change History
                        </p>
                        <ul className="space-y-1">
                          {history.map((h, idx) => (
                            <li key={`${h.timestamp ?? idx}-${h.source}-${h.to}`}>
                              <span className="text-[var(--text-muted)]">{h.from}</span> →{' '}
                              <span className="text-[#e2e6ec]">{h.to}</span>{' '}
                              <span className="text-[#7a97bf]">({h.source})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {isNoteOpen && (
                      <div className="flex items-center gap-1.5 pl-1">
                        <CornerDownRight
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={1.5}
                          style={{ color: 'var(--accent-ai)' }}
                          aria-hidden="true"
                        />
                        <div
                          className="flex flex-1 items-center gap-1.5 rounded-[8px] border border-dashed px-2 py-1"
                          style={{
                            borderColor: 'var(--accent-ai)',
                            backgroundColor: 'var(--tint-ai)',
                          }}
                        >
                          <input
                            type="text"
                            disabled={isLocked}
                            aria-label={`Builder note for ${field.label}`}
                            value={field.builder_notes}
                            onChange={(e) => onUpdateField(field.key, field.value, e.target.value)}
                            placeholder="Builder note (kept separate from client quote)…"
                            className="min-w-[140px] flex-1 bg-transparent text-[11px] text-[#e2e6ec] placeholder:text-[#8b95a5] focus:outline-none disabled:opacity-70"
                          />
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateField(field.key, field.value, '');
                                setOpenNoteKey(null);
                              }}
                              aria-label="Remove builder note"
                              className="text-[#8b95a5] hover:text-[#e2e6ec]"
                            >
                              <X className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Collapsible Deliverables Checklist */}
          <div className="bg-[var(--bg-card)] px-4 py-3">
            <button
              type="button"
              aria-expanded={showChecklist}
              onClick={() => setShowChecklist((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#e2e6ec]">
                <ListChecks
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  style={{ color: 'var(--accent-info)' }}
                  aria-hidden="true"
                />
                Deliverables Checklist
                <span className="font-mono font-normal normal-case tracking-normal text-[#8b95a5]">
                  ({confirmedCount} confirmed · {tbcCount} TBC)
                </span>
              </span>
              {showChecklist ? (
                <ChevronUp className="h-4 w-4 text-[#8b95a5]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#8b95a5]" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            {showChecklist && (
              <div className="mt-3 space-y-2">
                {deliverables.map((d) => (
                  <div
                    key={d.id}
                    data-connector-card={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#242834] bg-[#14171e] px-3 py-2 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={d.status === 'Confirmed'}
                        onChange={() => onToggleDeliverable(d.id)}
                        className="h-4 w-4 shrink-0 rounded border-[#363c4d] bg-[#0e1015] accent-[#6fa889] disabled:opacity-60"
                      />
                      <span
                        className={
                          d.status === 'Confirmed' ? 'text-[#e2e6ec]' : 'text-[#8b95a5]'
                        }
                      >
                        {d.item}
                      </span>
                    </label>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!clientView && onToggleDeliverablePhase && (
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => onToggleDeliverablePhase(d.id)}
                          title="Toggle MVP vs Phase 2"
                          className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition disabled:opacity-50"
                          style={{
                            borderColor:
                              d.phase === 'Phase 2'
                                ? 'var(--border-warning)'
                                : 'var(--border-info)',
                            backgroundColor:
                              d.phase === 'Phase 2'
                                ? 'var(--tint-warning)'
                                : 'var(--tint-info)',
                            color:
                              d.phase === 'Phase 2'
                                ? 'var(--accent-warning)'
                                : 'var(--accent-info)',
                          }}
                        >
                          {d.phase ?? 'MVP'}
                        </button>
                      )}
                      {d.quote && d.start_index !== null && d.end_index !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlight([{ start: d.start_index!, end: d.end_index! }], d.id)
                          }
                          title="Jump to source quote"
                          aria-label={`Jump to source quote for ${d.item}`}
                          className="rounded p-0.5 text-[#565D6D] hover:text-[#7a97bf]"
                        >
                          <Link2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      )}
                      <AuthorshipBadge
                        authorship={
                          d.is_builder_added
                            ? 'Builder-Added'
                            : d.status === 'Confirmed'
                              ? 'Client-Stated'
                              : 'To be confirmed'
                        }
                      />
                      {d.is_builder_added && !isLocked && (
                        <button
                          type="button"
                          onClick={() => onRemoveDeliverable(d.id)}
                          aria-label={`Remove ${d.item}`}
                          className="p-0.5 text-[#565D6D] hover:text-[#c47a78]"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {!isLocked && (
                  <form onSubmit={handleAdd} className="flex gap-2 pt-1">
                    <input
                      type="text"
                      aria-label="New deliverable item"
                      value={newDeliverable}
                      onChange={(e) => setNewDeliverable(e.target.value)}
                      placeholder="Add a deliverable item (Builder-Added)…"
                      className="flex-1 rounded-full border border-[#242834] bg-[#14171e] px-3 py-1.5 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#363c4d] focus:outline-none"
                    />
                    <button type="submit" className="btn-secondary">
                      <Plus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      Add
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Explicit Exclusions / Out of Scope */}
          {(exclusions.length > 0 || (onAddExclusion && !clientView)) && (
            <div className="border-t border-[#242834] px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#e2e6ec]">
                  Explicit Exclusions (Out of Scope)
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {exclusions.length} clause{exclusions.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="space-y-1.5">
                {exclusions.map((clause, idx) => (
                  <div
                    key={`${clause}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-[8px] border border-[#c9ab6b]/30 bg-[#14171e] px-3 py-2 text-xs text-[#e2e6ec]"
                  >
                    <span>{clause}</span>
                    {!isLocked && !clientView && onRemoveExclusion && (
                      <button
                        type="button"
                        onClick={() => onRemoveExclusion(idx)}
                        aria-label="Remove exclusion"
                        className="shrink-0 p-0.5 text-[#565D6D] hover:text-[#c47a78]"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
                {!isLocked && !clientView && onAddExclusion && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = newExclusion.trim();
                      if (!trimmed) return;
                      onAddExclusion(trimmed);
                      setNewExclusion('');
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      aria-label="New out-of-scope exclusion clause"
                      value={newExclusion}
                      onChange={(e) => setNewExclusion(e.target.value)}
                      placeholder="Add an out-of-scope boundary clause…"
                      className="flex-1 rounded-full border border-[#242834] bg-[#14171e] px-3 py-1.5 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#363c4d] focus:outline-none"
                    />
                    <button type="submit" className="btn-secondary">
                      <Plus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      Add
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Markdown */}
      {viewMode === 'markdown' && (
        <div key="markdown" className="animate-view-switch bg-[var(--bg-inset)] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">project-brief.md</span>
            <button type="button" onClick={onCopyMarkdown} className="btn-secondary h-[26px]">
              <Copy className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Copy Markdown
            </button>
          </div>
          <pre
            className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 font-mono text-xs leading-relaxed"
            style={{ color: 'var(--accent-success)' }}
          >
            {markdownString}
          </pre>
        </div>
      )}

      {/* Mode 3: Preview */}
      {viewMode === 'preview' && (
        <div key="preview" className="animate-view-switch space-y-4 p-4">
          <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className="card space-y-1 p-3">
                <dt className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#e2e6ec]">{f.label}</span>
                  <AuthorshipBadge authorship={f.authorship} />
                </dt>
                <dd className="leading-relaxed text-[#8b95a5]">{f.value}</dd>
                {f.builder_notes.trim() && (
                  <dd
                    className="mt-1 rounded-[6px] border px-2 py-1 text-[11px]"
                    style={{
                      borderColor: 'var(--accent-ai)',
                      backgroundColor: 'var(--tint-ai)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <strong>Note:</strong> {f.builder_notes}
                  </dd>
                )}
              </div>
            ))}
          </dl>

          <div>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#565D6D]">
              Deliverables Checklist
            </h4>
            <ul className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              {deliverables.map((d) => (
                <li key={d.id} className="flex items-center gap-2 text-[#8b95a5]">
                  {d.status === 'Confirmed' ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.5}
                      style={{ color: 'var(--accent-success)' }}
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border"
                      style={{ borderColor: 'var(--accent-warning)' }}
                    />
                  )}
                  <span className={d.status === 'Confirmed' ? 'text-[#e2e6ec]' : 'text-[#8b95a5]'}>
                    {d.item}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
