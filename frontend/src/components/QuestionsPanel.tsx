import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Eye,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { EditableQuestion, QuestionPriority } from '../types/brief';
import {
  formatQuestionsChat,
  formatQuestionsEmail,
  formatQuestionsSlack,
  type MessageTone,
} from '../utils/formatters';

interface QuestionsPanelProps {
  questions: EditableQuestion[];
  scopeLocked?: boolean;
  isResolving?: boolean;
  onToggleQuestion: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onAnswerChange?: (id: string, answer: string) => void;
  onApplyInlineAnswers?: () => void;
  onSelectPreset?: (preset: 'all' | 'p0' | 'none') => void;
  onToggleResolved?: (id: string) => void;
  onAddQuestion: (text: string, priority: QuestionPriority) => void;
  onRemoveQuestion: (id: string) => void;
  onCopyQuestions: (format: 'email' | 'chat' | 'slack', tone: MessageTone) => void;
  onShareQaLink?: () => void;
  onDownloadQaFile?: () => void;
  onImportReplyFile?: (file: File) => void;
  onGoResolve?: () => void;
}

export function QuestionsPanel({
  questions,
  scopeLocked = false,
  isResolving = false,
  onToggleQuestion,
  onEditQuestion,
  onAnswerChange,
  onApplyInlineAnswers,
  onSelectPreset,
  onToggleResolved,
  onAddQuestion,
  onRemoveQuestion,
  onCopyQuestions,
  onShareQaLink,
  onDownloadQaFile,
  onImportReplyFile,
  onGoResolve,
}: QuestionsPanelProps) {
  const { t } = useLanguage();
  const [format, setFormat] = useState<'email' | 'chat' | 'slack'>('email');
  const [tone, setTone] = useState<MessageTone>('friendly');
  const [showPreview, setShowPreview] = useState(false);
  const [showResolved, setShowResolved] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [newQText, setNewQText] = useState('');
  const [newQPriority, setNewQPriority] = useState<QuestionPriority>('P0');

  const openQuestions = useMemo(() => questions.filter((q) => !q.resolved), [questions]);
  const resolvedQuestions = useMemo(() => questions.filter((q) => q.resolved), [questions]);
  const selectedCount = openQuestions.filter((q) => q.selected).length;
  const answeredCount = openQuestions.filter((q) => (q.inline_answer ?? '').trim().length > 0).length;
  const formattedPreview = useMemo(
    () =>
      format === 'email'
        ? formatQuestionsEmail(questions, tone)
        : format === 'slack'
          ? formatQuestionsSlack(questions, tone)
          : formatQuestionsChat(questions, tone),
    [format, tone, questions],
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQText.trim();
    if (!trimmed) return;
    onAddQuestion(trimmed, newQPriority);
    setNewQText('');
    setShowAdd(false);
  };

  return (
    <section
      aria-label="Prioritized client questions"
      className="panel overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            {t.questions.heading}
          </h2>
          {resolvedQuestions.length > 0 && (
            <span
              className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium leading-none"
              style={{
                borderColor: 'var(--border-success)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              {openQuestions.length === 0
                ? 'All resolved'
                : `${resolvedQuestions.length}/${questions.length} resolved`}
            </span>
          )}
          {onSelectPreset && openQuestions.length > 0 && (
            <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)]">
              <button
                type="button"
                onClick={() => onSelectPreset('all')}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
              >
                All
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onSelectPreset('p0')}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
              >
                P0 only
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onSelectPreset('none')}
                className="rounded px-1.5 py-0.5 hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
              >
                None
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="segmented-control" role="group" aria-label="Message tone">
            {(['friendly', 'direct', 'formal'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`segmented-item px-2 py-0.5 text-[10px] capitalize ${
                  tone === t ? 'segmented-item-active' : ''
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="segmented-control">
            <button
              type="button"
              onClick={() => setFormat('email')}
              className={`segmented-item px-2 py-0.5 ${
                format === 'email' ? 'segmented-item-active' : ''
              }`}
            >
              <Mail className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setFormat('chat')}
              className={`segmented-item px-2 py-0.5 ${
                format === 'chat' ? 'segmented-item-active' : ''
              }`}
            >
              <MessageSquare className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Chat
            </button>
            <button
              type="button"
              onClick={() => setFormat('slack')}
              className={`segmented-item px-2 py-0.5 ${
                format === 'slack' ? 'segmented-item-active' : ''
              }`}
            >
              Slack
            </button>
          </div>

          <button
            type="button"
            disabled={scopeLocked}
            onClick={() => setShowAdd((v) => !v)}
            className="btn-secondary h-[28px] px-2.5 text-[11px]"
          >
            <Plus className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
            Add
          </button>
        </div>
      </div>

      <div className="space-y-2 p-4">
        {openQuestions.length === 0 && resolvedQuestions.length > 0 && (
          <div
            className="flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-xs"
            style={{
              borderColor: 'var(--border-success)',
              backgroundColor: 'var(--tint-success)',
              color: 'var(--accent-success)',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            All client questions have been resolved.
          </div>
        )}

        {openQuestions.map((q) => {
          const isCustom = q.id.startsWith('q-custom-');
          return (
            <div
              key={q.id}
              className="group space-y-2 rounded-[10px] border px-3 py-2.5 transition"
              style={{
                backgroundColor: q.selected ? 'var(--bg-card)' : 'transparent',
                borderColor: q.selected ? 'var(--border-strong)' : 'var(--border-subtle)',
                opacity: q.selected ? 1 : 0.75,
              }}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id={`select-${q.id}`}
                  checked={q.selected}
                  onChange={() => onToggleQuestion(q.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#3E4452] bg-[#0e1015] accent-[#e2e6ec]"
                />

                <div className="min-w-0 flex-1 text-xs leading-relaxed">
                  {editingId === q.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={q.question}
                        onChange={(e) => onEditQuestion(q.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 rounded-[6px] border border-[#3E4452] bg-[#0e1015] px-2 py-1 text-xs text-[#e2e6ec] focus:border-[#7a97bf] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="btn-secondary h-[26px] px-2 text-[11px]"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <label htmlFor={`select-${q.id}`} className="block cursor-pointer">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span
                          className="font-mono text-[11px] font-semibold"
                          style={{
                            color:
                              q.priority === 'P0'
                                ? 'var(--accent-danger)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {q.priority}
                        </span>
                        <span className="rounded bg-[#0e1015] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                          {q.risk_type}
                        </span>
                        <span className={q.selected ? 'text-[#e2e6ec]' : 'text-[var(--text-secondary)]'}>
                          {q.question}
                        </span>
                      </span>
                      {q.reason && (
                        <span className="mt-1 block text-[11px] leading-snug text-[var(--text-muted)]">
                          {q.reason}
                        </span>
                      )}
                    </label>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  {onToggleResolved && (
                    <button
                      type="button"
                      disabled={scopeLocked}
                      onClick={() => onToggleResolved(q.id)}
                      aria-label="Mark question resolved"
                      title="Mark resolved"
                      className="rounded p-1 text-[var(--text-muted)] hover:text-[#6fa889] disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={scopeLocked}
                    onClick={() => setEditingId(editingId === q.id ? null : q.id)}
                    aria-label="Edit question"
                    className="rounded p-1 text-[var(--text-muted)] hover:text-[#e2e6ec] disabled:opacity-40"
                  >
                    <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      disabled={scopeLocked}
                      onClick={() => onRemoveQuestion(q.id)}
                      aria-label="Remove question"
                      className="rounded p-1 text-[var(--text-muted)] hover:text-[#c47a78] disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline client answer box (collapsed until toggled or filled) */}
              {onAnswerChange && (
                (expandedAnswerIds[q.id] || (q.inline_answer ?? '').trim().length > 0) ? (
                  <div className="pl-6">
                    <input
                      type="text"
                      disabled={scopeLocked}
                      value={q.inline_answer ?? ''}
                      onChange={(e) => onAnswerChange(q.id, e.target.value)}
                      placeholder="Paste or type the client's answer here…"
                      aria-label={`Client answer for ${q.id}`}
                      className="w-full rounded-[6px] border border-[#242834] bg-[#0d0f14] px-2.5 py-1.5 text-[11px] text-[#e2e6ec] placeholder:text-[#636d7e] focus:border-[#7a97bf] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                ) : (
                  <div className="pl-6">
                    <button
                      type="button"
                      disabled={scopeLocked}
                      onClick={() =>
                        setExpandedAnswerIds((prev) => ({ ...prev, [q.id]: true }))
                      }
                      className="text-[11px] font-medium text-[#636d7e] transition hover:text-[#7a97bf] disabled:opacity-40"
                    >
                      + Log client answer
                    </button>
                  </div>
                )
              )}
            </div>
          );
        })}

        {showAdd && (
          <form onSubmit={handleAdd} className="flex flex-wrap gap-2 border-t border-[#2A2E39] pt-3 sm:flex-nowrap">
            <select
              aria-label="New question priority"
              value={newQPriority}
              onChange={(e) => setNewQPriority(e.target.value as QuestionPriority)}
              className="rounded-full border border-[#3E4452] bg-[#1B1E26] px-2.5 py-1.5 font-mono text-xs text-[#e2e6ec]"
            >
              <option value="P0">P0</option>
              <option value="P1">P1</option>
            </select>
            <input
              type="text"
              aria-label="Custom follow-up question"
              value={newQText}
              onChange={(e) => setNewQText(e.target.value)}
              placeholder="Write a polite follow-up question…"
              className="min-w-[160px] flex-1 rounded-full border border-[#2A2E39] bg-[#1B1E26] px-3.5 py-1.5 text-xs text-[#e2e6ec] placeholder:text-[#565D6D] focus:border-[#3E4452] focus:outline-none"
            />
            <button type="submit" className="btn-primary h-[32px]">
              Add
            </button>
          </form>
        )}

        {showPreview && (
          <div className="animate-fade-up rounded-[10px] border border-[#242834] bg-[#0d0f14] p-3">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <span>
                {format === 'email'
                  ? 'Email Preview'
                  : format === 'slack'
                    ? 'Slack Preview'
                    : 'Chat Preview'}
              </span>
              <span className="font-mono font-normal normal-case">
                {selectedCount} question{selectedCount === 1 ? '' : 's'}
              </span>
            </div>
            {formattedPreview ? (
              <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
                {formattedPreview}
              </pre>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Select at least one question to preview the message.
              </p>
            )}
          </div>
        )}

        {resolvedQuestions.length > 0 && (
          <div className="border-t border-[#242834] pt-3">
            <button
              type="button"
              aria-expanded={showResolved}
              onClick={() => setShowResolved((v) => !v)}
              className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[#e2e6ec]"
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                  style={{ color: 'var(--accent-success)' }}
                  aria-hidden="true"
                />
                Resolved Questions ({resolvedQuestions.length})
              </span>
              {showResolved ? (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {showResolved && (
              <div className="animate-fade-up mt-2 space-y-2">
                {resolvedQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="space-y-1.5 rounded-[10px] border border-[#242834] bg-[#0d0f14]/60 px-3 py-2.5 opacity-85"
                    style={{ borderLeft: '3px solid var(--accent-success)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 text-xs leading-relaxed">
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase leading-none"
                            style={{
                              borderColor: 'var(--border-success)',
                              backgroundColor: 'var(--tint-success)',
                              color: 'var(--accent-success)',
                            }}
                          >
                            Resolved
                          </span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {q.priority}
                          </span>
                          <span className="text-[var(--text-secondary)] line-through decoration-[#363c4d]">
                            {q.question}
                          </span>
                        </span>
                      </div>
                      {onToggleResolved && (
                        <button
                          type="button"
                          disabled={scopeLocked}
                          onClick={() => onToggleResolved(q.id)}
                          aria-label="Reopen question"
                          className="btn-ghost h-[24px] shrink-0 px-2 text-[10px] text-[var(--text-muted)] hover:text-[#e2e6ec]"
                        >
                          <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          Reopen
                        </button>
                      )}
                    </div>

                    {(q.resolved_quote || q.resolved_source) && (
                      <div className="rounded-[6px] border border-[#6fa889]/25 bg-[#0e1015] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
                        {q.resolved_quote && (
                          <span className="italic text-[#e2e6ec]">
                            &ldquo;{q.resolved_quote}&rdquo;
                          </span>
                        )}
                        {q.resolved_source && (
                          <span className="ml-1.5 font-mono text-[10px] text-[#6fa889]">
                            — {q.resolved_source}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-2 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {onApplyInlineAnswers && answeredCount > 0 && (
                <button
                  type="button"
                  disabled={isResolving || scopeLocked}
                  onClick={onApplyInlineAnswers}
                  className="btn-primary h-[34px]"
                >
                  {isResolving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Apply Answers ({answeredCount})
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={() => onCopyQuestions(format, tone)}
                className="btn-secondary h-[34px] px-3.5"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Copy ({format === 'email' ? 'Email' : format === 'slack' ? 'Slack' : 'Chat'})
              </button>
              {onShareQaLink && (
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={onShareQaLink}
                  className="btn-secondary h-[34px] px-3"
                >
                  <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Share Link
                </button>
              )}
              {onDownloadQaFile && (
                <button
                  type="button"
                  disabled={selectedCount === 0}
                  onClick={onDownloadQaFile}
                  title="Download Q&A file fallback for long threads (.briefready-qa.json)"
                  className="btn-secondary h-[34px] px-3"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Q&amp;A File
                </button>
              )}
              {onImportReplyFile && (
                <label className="btn-secondary h-[34px] cursor-pointer px-3">
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Import Reply
                  <input
                    type="file"
                    accept=".json"
                    className="sr-only"
                    aria-label="Import client reply or Q&A file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) onImportReplyFile(file);
                    }}
                  />
                </label>
              )}
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="btn-ghost h-[34px] px-2.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                {showPreview ? 'Hide preview' : 'Preview'}
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              <span className="font-mono text-[var(--text-secondary)] tabular-nums">
                {selectedCount} of {openQuestions.length} selected
                {resolvedQuestions.length > 0 ? ` · ${resolvedQuestions.length} resolved` : ''}
              </span>
              {onGoResolve && (
                <button
                  type="button"
                  onClick={onGoResolve}
                  className="inline-flex items-center gap-1 font-medium hover:underline"
                  style={{ color: 'var(--accent-info)' }}
                >
                  Resolve
                  <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
