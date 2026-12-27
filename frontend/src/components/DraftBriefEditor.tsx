import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  CornerDownRight,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FileDown,
  FileText,
  History,
  Link2,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  EditableBriefField,
  EditableDeliverable,
  HighlightSpan,
  ScopeLockState,
} from '../types/brief';
import { AuthorshipBadge } from './Badges';
import { formatBriefMarkdown } from '../utils/formatters';

interface DraftBriefEditorProps {
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  activeCardId: string | null;
  scopeLock?: ScopeLockState;
  onUpdateField: (key: string, value: string, builderNotes: string) => void;
  onResetField: (key: string) => void;
  onToggleDeliverable: (id: string) => void;
  onAddDeliverable: (label: string) => void;
  onRemoveDeliverable: (id: string) => void;
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
  onCopyMarkdown: () => void;
  onRequestLockScope?: () => void;
  onUnlockScope?: () => void;
  onExportPdf?: () => void;
  onExportMarkdown?: () => void;
  onExportHtml?: () => void;
}

export function DraftBriefEditor({
  fields,
  deliverables,
  activeCardId,
  scopeLock = { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
  onUpdateField,
  onResetField,
  onToggleDeliverable,
  onAddDeliverable,
  onRemoveDeliverable,
  onHighlight,
  onCopyMarkdown,
  onRequestLockScope,
  onUnlockScope,
  onExportPdf,
  onExportMarkdown,
  onExportHtml,
}: DraftBriefEditorProps) {
  const [viewMode, setViewMode] = useState<'edit' | 'markdown' | 'preview'>('edit');
  const [openNoteKey, setOpenNoteKey] = useState<string | null>(null);
  const [openHistoryKey, setOpenHistoryKey] = useState<string | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [newDeliverable, setNewDeliverable] = useState('');

  const markdownString = useMemo(
    () => formatBriefMarkdown(fields, deliverables),
    [fields, deliverables],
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#F1F5F9]">
            Draft Brief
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
          {/* Scope Lock button */}
          {isLocked ? (
            onUnlockScope && (
              <button
                type="button"
                onClick={onUnlockScope}
                className="btn-secondary !h-[28px] text-[11px]"
              >
                <Unlock className="h-3 w-3" strokeWidth={1.5} />
                Unlock
              </button>
            )
          ) : (
            onRequestLockScope && (
              <button
                type="button"
                onClick={onRequestLockScope}
                className="btn-secondary !h-[28px] text-[11px]"
              >
                <Lock className="h-3 w-3" strokeWidth={1.5} />
                Lock Scope for Export
              </button>
            )
          )}

          {/* Export dropdown */}
          {(onExportPdf || onExportMarkdown || onExportHtml) && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                aria-expanded={showExportMenu}
                className="btn-primary !h-[28px] !px-3 text-[11px]"
              >
                <Download className="h-3 w-3" strokeWidth={1.5} />
                Export
              </button>
              {showExportMenu && (
                <div
                  className="absolute right-0 top-9 z-30 w-52 rounded-[10px] border border-[#3E4452] bg-[#14161C] p-1.5 shadow-xl"
                  role="menu"
                >
                  {onExportPdf && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowExportMenu(false);
                        onExportPdf();
                      }}
                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-xs text-[#F1F5F9] hover:bg-[#1B1E26]"
                    >
                      <FileDown className="h-3.5 w-3.5 text-[#6EE7A0]" strokeWidth={1.5} />
                      Download PDF Brief
                    </button>
                  )}
                  {onExportMarkdown && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowExportMenu(false);
                        onExportMarkdown();
                      }}
                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-xs text-[#F1F5F9] hover:bg-[#1B1E26]"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#6CA4F8]" strokeWidth={1.5} />
                      Download Markdown (.md)
                    </button>
                  )}
                  {onExportHtml && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowExportMenu(false);
                        onExportHtml();
                      }}
                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-xs text-[#F1F5F9] hover:bg-[#1B1E26]"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-[#B58BF7]" strokeWidth={1.5} />
                      Download HTML (.html)
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowExportMenu(false);
                      onCopyMarkdown();
                    }}
                    className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-xs text-[#94A3B8] hover:bg-[#1B1E26] hover:text-[#F1F5F9]"
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Copy Markdown
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Segmented control */}
          <div
            className="inline-flex rounded-[8px] border border-[#2A2E39] bg-[#0B0C10] p-[3px]"
            role="group"
            aria-label="Draft brief view mode"
          >
            {[
              { id: 'markdown', label: 'Markdown', icon: Code2 },
              { id: 'edit', label: 'Edit', icon: Edit3 },
              { id: 'preview', label: 'Preview', icon: Eye },
            ].map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id as 'edit' | 'markdown' | 'preview')}
                  className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? 'bg-[#2A2E39] text-[#F1F5F9]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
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
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] px-4 py-2 text-[11px]"
          style={{
            backgroundColor: 'rgba(110, 231, 160, 0.08)',
            color: 'var(--accent-success)',
          }}
        >
          <span>
            Read-only Scope-Locked brief {scopeLock.lockedAt ? `· Locked ${scopeLock.lockedAt}` : ''}
          </span>
          {scopeLock.acknowledgedAssumptions.length > 0 && (
            <span className="text-[#94A3B8]">
              {scopeLock.acknowledgedAssumptions.length} open assumption(s) acknowledged
            </span>
          )}
        </div>
      )}

      {/* Mode 1: Edit */}
      {viewMode === 'edit' && (
        <div className="divide-y divide-[#2A2E39]">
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
                  backgroundColor: isSelected ? 'rgba(108, 164, 248, 0.05)' : undefined,
                }}
              >
                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-12 sm:gap-3">
                  <div className="flex items-center gap-1.5 sm:col-span-4 sm:pt-1.5">
                    <label
                      htmlFor={`brief-field-${field.key}`}
                      className="text-xs font-semibold text-[#F1F5F9]"
                    >
                      {field.label}
                    </label>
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
                        className="rounded p-0.5 text-[#565D6D] hover:text-[#6CA4F8]"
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
                        className="rounded p-0.5 text-[#565D6D] hover:text-[#6CA4F8]"
                      >
                        <History className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 sm:col-span-8">
                    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                      <input
                        id={`brief-field-${field.key}`}
                        type="text"
                        disabled={isLocked}
                        value={field.value}
                        onChange={(e) => onUpdateField(field.key, e.target.value, field.builder_notes)}
                        className="min-w-[160px] flex-1 rounded-[8px] border border-[#2A2E39] bg-[#1B1E26] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:border-[#3E4452] focus:outline-none focus:ring-1 focus:ring-[#6CA4F8] disabled:cursor-not-allowed disabled:opacity-70"
                      />

                      <div className="flex shrink-0 items-center gap-1.5">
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
                            className="rounded p-1 text-[#565D6D] hover:text-[#F1F5F9]"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                        {!isNoteOpen && !isLocked && (
                          <button
                            type="button"
                            onClick={() => setOpenNoteKey(field.key)}
                            className="rounded-full border border-[#3E4452] bg-[#1B1E26] px-2 py-0.5 text-[10px] font-medium text-[#94A3B8] hover:text-[#F1F5F9]"
                          >
                            + Note
                          </button>
                        )}
                      </div>
                    </div>

                    {openHistoryKey === field.key && history.length > 0 && (
                      <div className="rounded-[6px] border border-[#2A2E39] bg-[#0B0C10] p-2 text-[10px] text-[#94A3B8]">
                        <p className="mb-1 font-semibold uppercase tracking-wider text-[#565D6D]">
                          Change History
                        </p>
                        <ul className="space-y-1">
                          {history.map((h, idx) => (
                            <li key={idx}>
                              <span className="text-[#565D6D]">{h.from}</span> →{' '}
                              <span className="text-[#F1F5F9]">{h.to}</span>{' '}
                              <span className="text-[#6CA4F8]">({h.source})</span>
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
                            value={field.builder_notes}
                            onChange={(e) => onUpdateField(field.key, field.value, e.target.value)}
                            placeholder="Builder note (kept separate from client quote)…"
                            className="min-w-[140px] flex-1 bg-transparent text-[11px] text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none disabled:opacity-70"
                          />
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateField(field.key, field.value, '');
                                setOpenNoteKey(null);
                              }}
                              aria-label="Remove builder note"
                              className="text-[#94A3B8] hover:text-[#F1F5F9]"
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
          <div className="bg-[#1B1E26]/60 px-4 py-3">
            <button
              type="button"
              onClick={() => setShowChecklist((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F1F5F9]">
                <ListChecks
                  className="h-3.5 w-3.5"
                  strokeWidth={1.5}
                  style={{ color: 'var(--accent-info)' }}
                  aria-hidden="true"
                />
                Deliverables Checklist
                <span className="font-mono font-normal normal-case tracking-normal text-[#94A3B8]">
                  ({confirmedCount} confirmed · {tbcCount} TBC)
                </span>
              </span>
              {showChecklist ? (
                <ChevronUp className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            {showChecklist && (
              <div className="mt-3 space-y-2">
                {deliverables.map((d) => (
                  <div
                    key={d.id}
                    data-connector-card={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#2A2E39] bg-[#14161C] px-3 py-2 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        disabled={isLocked}
                        checked={d.status === 'Confirmed'}
                        onChange={() => onToggleDeliverable(d.id)}
                        className="h-4 w-4 shrink-0 rounded border-[#3E4452] bg-[#0B0C10] accent-[#6EE7A0] disabled:opacity-60"
                      />
                      <span
                        className={
                          d.status === 'Confirmed' ? 'text-[#F1F5F9]' : 'text-[#94A3B8]'
                        }
                      >
                        {d.item}
                      </span>
                    </label>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {d.quote && d.start_index !== null && d.end_index !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            onHighlight([{ start: d.start_index!, end: d.end_index! }], d.id)
                          }
                          title="Jump to source quote"
                          className="rounded p-0.5 text-[#565D6D] hover:text-[#6CA4F8]"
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
                          className="p-0.5 text-[#565D6D] hover:text-[#F28B82]"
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
                      value={newDeliverable}
                      onChange={(e) => setNewDeliverable(e.target.value)}
                      placeholder="Add a deliverable item (Builder-Added)…"
                      className="flex-1 rounded-full border border-[#2A2E39] bg-[#14161C] px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#565D6D] focus:border-[#3E4452] focus:outline-none"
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
        </div>
      )}

      {/* Mode 2: Markdown */}
      {viewMode === 'markdown' && (
        <div className="bg-[#0B0C10] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#565D6D]">project-brief.md</span>
            <button type="button" onClick={onCopyMarkdown} className="btn-secondary !h-[26px]">
              <Copy className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Copy Markdown
            </button>
          </div>
          <pre
            className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-[8px] border border-[#2A2E39] bg-[#14161C] p-3 font-mono text-xs leading-relaxed"
            style={{ color: 'var(--accent-success)' }}
          >
            {markdownString}
          </pre>
        </div>
      )}

      {/* Mode 3: Preview */}
      {viewMode === 'preview' && (
        <div className="space-y-4 p-4">
          <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className="card space-y-1 p-3">
                <dt className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F9]">{f.label}</span>
                  <AuthorshipBadge authorship={f.authorship} />
                </dt>
                <dd className="leading-relaxed text-[#94A3B8]">{f.value}</dd>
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
                <li key={d.id} className="flex items-center gap-2 text-[#94A3B8]">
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
                      style={{ borderColor: 'var(--accent-danger)' }}
                    />
                  )}
                  <span className={d.status === 'Confirmed' ? 'text-[#F1F5F9]' : 'text-[#94A3B8]'}>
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
