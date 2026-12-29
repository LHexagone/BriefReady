import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, FileCheck2, Link2, Mic, MicOff, ShieldCheck } from 'lucide-react';
import { useVoiceDictation, VOICE_LANGUAGES } from '../hooks/useVoiceDictation';
import {
  buildReplyShareUrl,
  getShareUrlLengthStatus,
  type SharedQaPayload,
} from '../utils/shareLink';

interface ClientReplyViewProps {
  payload: SharedQaPayload;
  onBackToApp: () => void;
}

export function ClientReplyView({ payload, onBackToApp }: ClientReplyViewProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copiedMode, setCopiedMode] = useState<'text' | 'link' | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [linkWarning, setLinkWarning] = useState<string | null>(null);
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const activeVoiceIdRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const scheduleResetCopied = () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedMode(null);
    }, 2200);
  };

  const voice = useVoiceDictation((transcript) => {
    const qid = activeVoiceIdRef.current;
    if (!qid) return;
    setAnswers((prev) => {
      const existing = prev[qid] ?? '';
      const sep = existing.trim().length > 0 ? ' ' : '';
      return { ...prev, [qid]: `${existing}${sep}${transcript}` };
    });
  });

  useEffect(() => {
    if (!voice.isListening) {
      activeVoiceIdRef.current = null;
      setActiveVoiceId(null);
    }
  }, [voice.isListening]);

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
    try {
      await navigator.clipboard.writeText(lines.join('\n\n'));
      setCopyError(null);
      setCopiedMode('text');
      scheduleResetCopied();
    } catch {
      setCopyError('Could not access clipboard. Please copy your answers manually.');
    }
  };

  const copyReplyLink = async () => {
    const url = buildReplyShareUrl({
      title: payload.title,
      answers: answeredList,
      approvedAt: new Date().toISOString(),
    });
    const status = getShareUrlLengthStatus(url);
    if (status.warning) {
      setLinkWarning(
        `Reply link is ${status.length.toLocaleString()} chars — messaging apps may truncate it. Consider using "Copy Formatted Reply" instead.`,
      );
    } else {
      setLinkWarning(null);
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopyError(null);
      setCopiedMode('link');
      scheduleResetCopied();
    } catch {
      setCopyError('Could not access clipboard to copy the reply link.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)]">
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
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h1 className="text-base font-semibold text-[var(--text-primary)]">{payload.title}</h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Please answer the quick questions below to lock scope and finalize the timeline.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {voice.isSupported && (
                <select
                  aria-label="Voice reply language"
                  value={voice.language}
                  onChange={(e) => voice.setLanguage(e.target.value)}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[10px] text-[var(--text-primary)]"
                >
                  {VOICE_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              )}
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
                style={{
                  borderColor: 'var(--border-success)',
                  backgroundColor: 'var(--tint-success)',
                  color: 'var(--accent-success)',
                }}
              >
                <ShieldCheck className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                No login required
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {payload.questions.map((q, idx) => (
              <div key={q.id} className="card space-y-2 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[var(--accent-danger)]">
                      {idx + 1}. {q.priority}
                    </span>
                    <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-muted)]">
                      {q.risk_type}
                    </span>
                  </div>
                  {voice.isSupported && (
                    <button
                      type="button"
                      onClick={() => {
                        if (voice.isListening && activeVoiceId === q.id) {
                          voice.stopListening();
                          activeVoiceIdRef.current = null;
                          setActiveVoiceId(null);
                        } else {
                          activeVoiceIdRef.current = q.id;
                          setActiveVoiceId(q.id);
                          voice.startListening();
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {voice.isListening && activeVoiceId === q.id ? (
                        <MicOff className="h-3 w-3" style={{ color: 'var(--accent-danger)' }} strokeWidth={1.75} />
                      ) : (
                        <Mic className="h-3 w-3" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} />
                      )}
                      {voice.isListening && activeVoiceId === q.id ? 'Stop' : 'Speak'}
                    </button>
                  )}
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)]">{q.question}</p>
                {q.reason && (
                  <p className="text-[11px] text-[var(--text-muted)]">{q.reason}</p>
                )}
                <textarea
                  rows={2}
                  aria-label={`Answer for question ${idx + 1}: ${q.question}`}
                  value={answers[q.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Type your answer here…"
                  className="input-field w-full p-2.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            {(copyError || linkWarning) && (
              <p
                role={copyError ? 'alert' : 'status'}
                className={`mr-auto text-[11px] ${
                  copyError ? 'text-[var(--accent-danger)]' : 'text-[var(--accent-warning)]'
                }`}
              >
                {copyError ?? linkWarning}
              </p>
            )}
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
