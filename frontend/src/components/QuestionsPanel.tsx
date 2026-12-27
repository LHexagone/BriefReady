import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import type { EditableQuestion, QuestionPriority } from '../types/brief';

interface QuestionsPanelProps {
  questions: EditableQuestion[];
  scopeLocked?: boolean;
  isResolving?: boolean;
  onToggleQuestion: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onAnswerChange?: (id: string, answer: string) => void;
  onApplyInlineAnswers?: () => void;
  onAddQuestion: (text: string, priority: QuestionPriority) => void;
  onRemoveQuestion: (id: string) => void;
  onCopyQuestions: (format: 'email' | 'chat') => void;
}

export function QuestionsPanel({
  questions,
  scopeLocked = false,
  isResolving = false,
  onToggleQuestion,
  onEditQuestion,
  onAnswerChange,
  onApplyInlineAnswers,
  onAddQuestion,
  onRemoveQuestion,
  onCopyQuestions,
}: QuestionsPanelProps) {
  const [format, setFormat] = useState<'email' | 'chat'>('email');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [newQText, setNewQText] = useState('');
  const [newQPriority, setNewQPriority] = useState<QuestionPriority>('P0');

  const selectedCount = questions.filter((q) => q.selected).length;
  const answeredCount = questions.filter((q) => (q.inline_answer ?? '').trim().length > 0).length;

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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E39] px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#e2e6ec]">
          Client Questions (P0 / P1)
        </h2>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-[#2A2E39] bg-[#0e1015] p-[3px]">
            <button
              type="button"
              onClick={() => setFormat('email')}
              className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-medium transition ${
                format === 'email'
                  ? 'bg-[#2A2E39] text-[#e2e6ec]'
                  : 'text-[#8b95a5] hover:text-[#e2e6ec]'
              }`}
            >
              <Mail className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setFormat('chat')}
              className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-medium transition ${
                format === 'chat'
                  ? 'bg-[#2A2E39] text-[#e2e6ec]'
                  : 'text-[#8b95a5] hover:text-[#e2e6ec]'
              }`}
            >
              <MessageSquare className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Chat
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
        {questions.map((q) => {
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
                      <span
                        className="mr-1.5 font-mono text-[11px] font-semibold"
                        style={{
                          color:
                            q.priority === 'P0'
                              ? 'var(--accent-danger)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {q.priority}
                      </span>
                      <span className={q.selected ? 'text-[#e2e6ec]' : 'text-[#8b95a5]'}>
                        {q.question}
                      </span>
                    </label>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <button
                    type="button"
                    disabled={scopeLocked}
                    onClick={() => setEditingId(editingId === q.id ? null : q.id)}
                    aria-label="Edit question"
                    className="rounded p-1 text-[#565D6D] hover:text-[#e2e6ec] disabled:opacity-40"
                  >
                    <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      disabled={scopeLocked}
                      onClick={() => onRemoveQuestion(q.id)}
                      aria-label="Remove question"
                      className="rounded p-1 text-[#565D6D] hover:text-[#c47a78] disabled:opacity-40"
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
              value={newQPriority}
              onChange={(e) => setNewQPriority(e.target.value as QuestionPriority)}
              className="rounded-full border border-[#3E4452] bg-[#1B1E26] px-2.5 py-1.5 font-mono text-xs text-[#e2e6ec]"
            >
              <option value="P0">P0</option>
              <option value="P1">P1</option>
            </select>
            <input
              type="text"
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

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#2A2E39] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {onApplyInlineAnswers && answeredCount > 0 && (
              <button
                type="button"
                disabled={isResolving || scopeLocked}
                onClick={onApplyInlineAnswers}
                className="btn-primary"
              >
                {isResolving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                    Verifying...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Apply Answers to Brief ({answeredCount})
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => onCopyQuestions(format)}
              className="btn-secondary h-[36px] px-3.5"
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Copy Questions ({format === 'email' ? 'Email' : 'Chat'})
            </button>
          </div>

          <span className="font-mono text-[11px] text-[#8b95a5] tabular-nums">
            {selectedCount} of {questions.length} selected
          </span>
        </div>
      </div>
    </section>
  );
}
