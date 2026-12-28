import { useState } from 'react';
import { ArrowLeft, Check, Copy, FileCheck2, Link2, ShieldCheck } from 'lucide-react';
import { buildReplyShareUrl, type SharedQaPayload } from '../utils/shareLink';

interface ClientReplyViewProps {
  payload: SharedQaPayload;
  onBackToApp: () => void;
}

export function ClientReplyView({ payload, onBackToApp }: ClientReplyViewProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copiedMode, setCopiedMode] = useState<'text' | 'link' | null>(null);

  const answeredList = payload.questions
    .map((q) => ({
      question_id: q.id,
      question: q.question,
      answer: (answers[q.id] ?? '').trim(),
    }))
    .filter((a) => a.answer.length > 0);

  const copyFormatted = async () => {
    const lines = [
      `Client Clarification Reply — ${payload.title}`,
      '',
      ...payload.questions.map((q, idx) => {
        const ans = (answers[q.id] ?? '').trim() || '(To be confirmed)';
        return `${idx + 1}. [${q.priority}] ${q.question}\nAnswer: ${ans}`;
      }),
    ];
    await navigator.clipboard.writeText(lines.join('\n\n'));
    setCopiedMode('text');
    window.setTimeout(() => setCopiedMode(null), 2200);
  };

  const copyReplyLink = async () => {
    const url = buildReplyShareUrl({
      title: payload.title,
      answers: answeredList,
      approvedAt: new Date().toISOString(),
    });
    await navigator.clipboard.writeText(url);
    setCopiedMode('link');
    window.setTimeout(() => setCopiedMode(null), 2200);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#363c4d] bg-[#1a1d25]">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold">BriefReady Client Reply</p>
              <p className="text-[11px] text-[var(--text-muted)]">Zero-DB · Direct browser link</p>
            </div>
          </div>
          <button type="button" onClick={onBackToApp} className="btn-secondary">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Open Workspace
          </button>
        </div>

        <div className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#242834] pb-3">
            <div>
              <h1 className="text-base font-semibold text-[#e2e6ec]">{payload.title}</h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Please answer the quick questions below to lock scope and finalize the timeline.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#6fa889]/40 bg-[#6fa889]/10 px-2.5 py-0.5 text-[10px] font-medium text-[#6fa889]">
              <ShieldCheck className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              No login required
            </span>
          </div>

          <div className="space-y-3">
            {payload.questions.map((q, idx) => (
              <div key={q.id} className="card space-y-2 p-3.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[var(--accent-danger)]">
                    {idx + 1}. {q.priority}
                  </span>
                  <span className="rounded bg-[#0e1015] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-muted)]">
                    {q.risk_type}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#e2e6ec]">{q.question}</p>
                {q.reason && (
                  <p className="text-[11px] text-[var(--text-muted)]">{q.reason}</p>
                )}
                <textarea
                  rows={2}
                  value={answers[q.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Type your answer here…"
                  className="w-full rounded-[8px] border border-[#242834] bg-[#0d0f14] p-2.5 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#7a97bf] focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#242834] pt-3">
            <button type="button" onClick={() => void copyFormatted()} className="btn-secondary">
              {copiedMode === 'text' ? (
                <Check className="h-3.5 w-3.5 text-[#6fa889]" strokeWidth={2} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              {copiedMode === 'text' ? 'Copied reply text' : 'Copy Formatted Reply'}
            </button>
            <button
              type="button"
              disabled={answeredList.length === 0}
              onClick={() => void copyReplyLink()}
              className="btn-primary"
            >
              {copiedMode === 'link' ? (
                <Check className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              {copiedMode === 'link' ? 'Copied reply link' : 'Copy Reply Link (#reply=)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
