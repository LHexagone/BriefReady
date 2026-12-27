import { useEffect, useRef, useState } from 'react';
import { FileCheck2, X } from 'lucide-react';

interface InfoModalProps {
  open: boolean;
  onClose: () => void;
}

const CHATBOT_COMPARISON = [
  {
    detail: 'Page Count & Scope',
    chatbot: 'Makes up a 5-page site (Home, About, Services, Portfolio, Contact)',
    briefReady: 'Marked Missing; brief field locked to "To be confirmed"',
  },
  {
    detail: 'Design Direction',
    chatbot: 'Assumes a clean layout with animations',
    briefReady: 'Marked Unclear; flags "modern" with the exact quote',
  },
  {
    detail: 'Delivery Date',
    chatbot: 'Suggests a 2 to 3 week timeline',
    briefReady: 'Marked Unclear; flags "quickly" with the exact quote',
  },
  {
    detail: 'Copy & Images',
    chatbot: 'Assumes the client will send all text and photos',
    briefReady: 'Marked Missing; adds a P0 Must-Answer client question',
  },
  {
    detail: 'Source Tracing',
    chatbot: 'No link back to the original message',
    briefReady: 'Every confirmed or unclear point links to a verified quote',
  },
];

const PIPELINE_STEPS = [
  {
    step: 'Step 1',
    title: 'Cleanup, PII Masking & Separation',
    desc: 'Browser toggle masks emails, phones, names, and locations locally before sending. Normalizes line breaks, enforces the 10,000-character limit, and isolates pasted text from system rules.',
  },
  {
    step: 'Step 2',
    title: 'Strict Structured Extraction',
    desc: 'FastAPI calls Gemini Flash (temp 0.0) with strict JSON schema output: never invent page counts, deadlines, budgets, or asset owners.',
  },
  {
    step: 'Step 3',
    title: 'Word-for-Word Quote Verifier',
    desc: 'Python checks every quote verbatim (with normalized-whitespace fallback) and computes exact [start, end] offsets. Unverified claims are dropped and unsupported fields lock to "To be confirmed".',
  },
];

const TEAM_MEMBERS = [
  {
    name: 'Rakshith Naik',
    role: 'Backend & Quote Verification',
    split: '25%',
    details: 'FastAPI server, Pydantic schemas, extraction prompts, Python quote-position checker, tension rules, and rate limiting.',
  },
  {
    name: 'Likhith Raghunandan',
    role: 'Frontend Workspace & Highlighting',
    split: '25%',
    details: 'Split-screen layout, paste input box, sample messages, click-to-highlight viewer, PII masking toggle, and accessibility.',
  },
  {
    name: 'Lochan C Gowda',
    role: 'Brief Editor, Checklist & Export',
    split: '25%',
    details: 'Inline brief editor, Client-Stated vs. Builder-Added tags, deliverables checklist, P0/P1 question picker, and copy templates.',
  },
  {
    name: 'Rohan Raja Prashanth',
    role: 'Research, QA & Deployment',
    split: '25%',
    details: 'Freelancer surveys/interviews, 15-prompt test set, quote-checker unit tests, Vercel/Render deploys, and Round 1–3 docs.',
  },
];

export function InfoModal({ open, onClose }: InfoModalProps) {
  const [tab, setTab] = useState<'comparison' | 'pipeline' | 'team'>('comparison');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const getFocusable = () =>
      dialog
        ? Array.from(
            dialog.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];

    getFocusable()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previouslyFocusedRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="How BriefReady works"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="panel flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#242834] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#363c4d] bg-[#1a1d25] text-[#e2e6ec]">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#e2e6ec]">
                How BriefReady works
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Zero silent guesses · Verified quote offsets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[#1a1d25] hover:text-[#e2e6ec]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="border-b border-[#242834] bg-[#1a1d25] px-5 py-2.5">
          <div className="inline-flex rounded-[8px] border border-[#242834] bg-[#0e1015] p-[3px]">
            {[
              { id: 'comparison', label: 'vs. Chatbot' },
              { id: 'pipeline', label: '3-Step Pipeline' },
              { id: 'team', label: 'Team (25% each)' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'comparison' | 'pipeline' | 'team')}
                className={`rounded-[6px] px-3 py-1 text-xs font-medium transition ${
                  tab === t.id
                    ? 'bg-[#242834] text-[#e2e6ec]'
                    : 'text-[var(--text-secondary)] hover:text-[#e2e6ec]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5 text-xs text-[var(--text-secondary)]">
          {tab === 'comparison' && (
            <div className="space-y-4">
              <p>
                Comparing a standard AI chatbot against BriefReady on{' '}
                <strong className="text-[#e2e6ec]">&ldquo;Build a modern website quickly.&rdquo;</strong>
              </p>
              <div className="overflow-x-auto rounded-[10px] border border-[#242834]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#242834] bg-[#1a1d25] text-[#e2e6ec]">
                      <th className="px-3 py-2 font-medium">Detail</th>
                      <th className="px-3 py-2 font-medium text-[var(--text-secondary)]">Standard Chatbot</th>
                      <th className="px-3 py-2 font-medium" style={{ color: 'var(--accent-success)' }}>
                        BriefReady
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#242834]">
                    {CHATBOT_COMPARISON.map((row) => (
                      <tr key={row.detail} className="align-top">
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-[#e2e6ec]">
                          {row.detail}
                        </td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">{row.chatbot}</td>
                        <td
                          className="px-3 py-2"
                          style={{
                            color: 'var(--accent-success)',
                            backgroundColor: 'rgba(111, 168, 137, 0.05)',
                          }}
                        >
                          {row.briefReady}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="card p-3">
                  <div className="font-mono text-base font-semibold text-[#e2e6ec]">&lt; 3 min</div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">From 30–45 min</div>
                </div>
                <div className="card p-3">
                  <div
                    className="font-mono text-base font-semibold"
                    style={{ color: 'var(--accent-success)' }}
                  >
                    100%
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Verbatim quotes</div>
                </div>
                <div className="card p-3">
                  <div
                    className="font-mono text-base font-semibold"
                    style={{ color: 'var(--accent-info)' }}
                  >
                    0%
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">Silent guesses</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'pipeline' && (
            <div className="space-y-3">
              {PIPELINE_STEPS.map((s) => (
                <div key={s.step} className="card p-3.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-[20px] items-center rounded-full border px-2 font-mono text-[10px] font-medium"
                      style={{
                        color: 'var(--accent-info)',
                        borderColor: 'var(--accent-info)',
                        backgroundColor: 'var(--tint-info)',
                      }}
                    >
                      {s.step}
                    </span>
                    <h3 className="text-xs font-semibold text-[#e2e6ec]">{s.title}</h3>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'team' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TEAM_MEMBERS.map((m) => (
                <div key={m.name} className="card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[#e2e6ec]">{m.name}</h3>
                    <span
                      className="inline-flex h-[20px] items-center rounded-full border px-2 font-mono text-[10px] font-medium"
                      style={{
                        color: 'var(--accent-ai)',
                        borderColor: 'var(--accent-ai)',
                        backgroundColor: 'var(--tint-ai)',
                      }}
                    >
                      {m.split}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[var(--text-secondary)]">{m.role}</div>
                  <p className="mt-1.5 leading-relaxed text-[var(--text-muted)]">{m.details}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
