import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileCheck2 } from 'lucide-react';
import { ModalShell } from './ModalShell';

export type InfoModalTab = 'comparison' | 'pipeline' | 'benchmarks' | 'team';

interface InfoModalProps {
  open: boolean;
  initialTab?: InfoModalTab;
  onClose: () => void;
}

interface AgentBenchmarkManifest {
  version?: string;
  metrics?: {
    confirmed_without_verbatim_quote_pct?: number;
    backend_tests_passing?: string;
    frontend_tests_passing?: string;
    server_database_bytes?: number;
  };
}

const FALLBACK_METRICS = [
  { label: 'Claims confirmed without verbatim quote', value: '0%', tone: 'var(--accent-success)' },
  { label: 'Backend unit & API tests passing', value: '30 / 30', tone: 'var(--accent-info)' },
  { label: 'Frontend Vitest tests passing', value: '54 / 54', tone: 'var(--accent-info)' },
  { label: 'Server-side database storage', value: '0 bytes', tone: 'var(--accent-success)' },
];

const GUARANTEES = [
  'Verbatim quote verification with segment-aware character-offset spans (Python verifier)',
  'Fabricated-specifics & semantic-overlap guard quarantining ungrounded claims',
  'Default-ON indexed client-side PII masking (#1, #2) + local-only export unmasking',
  'Pure-Python deterministic budget-math conflict and dynamic-year holiday calendar checks',
  'Proxy-aware thread-safe rate limiting, security headers & graceful fallback extraction',
  'SHA-256 Scope Lock Hash, Change Order PDF & compressed zero-DB share links (#qa=z. / #reply=z.)',
];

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
    desc: 'Browser toggle masks emails, phones, names, and locations locally before sending. Normalizes line breaks, enforces the 20,000-character limit, and isolates pasted text from system rules.',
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

export function InfoModal({ open, initialTab = 'comparison', onClose }: InfoModalProps) {
  const [tab, setTab] = useState<InfoModalTab>(initialTab);
  const [manifest, setManifest] = useState<AgentBenchmarkManifest | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'benchmarks') return;
    let cancelled = false;
    fetch('/benchmarks/agent.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AgentBenchmarkManifest | null) => {
        if (!cancelled && data) setManifest(data);
      })
      .catch(() => {
        // Keep fallback values offline
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab]);

  const metrics = manifest?.metrics
    ? [
        {
          label: 'Claims confirmed without verbatim quote',
          value: `${manifest.metrics.confirmed_without_verbatim_quote_pct ?? 0}%`,
          tone: 'var(--accent-success)',
        },
        {
          label: 'Backend unit & API tests passing',
          value: manifest.metrics.backend_tests_passing ?? '30 / 30',
          tone: 'var(--accent-info)',
        },
        {
          label: 'Frontend Vitest tests passing',
          value: manifest.metrics.frontend_tests_passing ?? '54 / 54',
          tone: 'var(--accent-info)',
        },
        {
          label: 'Server-side database storage',
          value: `${manifest.metrics.server_database_bytes ?? 0} bytes`,
          tone: 'var(--accent-success)',
        },
      ]
    : FALLBACK_METRICS;

  const tabsHeader = (
    <div className="overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-5 py-2.5">
      <div className="segmented-control min-w-max" role="tablist" aria-label="About BriefReady sections">
        {(
          [
            { id: 'comparison', label: 'vs. Chatbot' },
            { id: 'pipeline', label: '3-Step Pipeline' },
            { id: 'benchmarks', label: 'Benchmarks & Trust' },
            { id: 'team', label: 'Team (25% each)' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`segmented-item px-3 py-1 text-xs ${
              tab === t.id ? 'segmented-item-active' : ''
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="How BriefReady works"
      subtitle="Zero silent guesses · Verified quote offsets · Trust scorecard"
      icon={<FileCheck2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
      iconTone="neutral"
      maxWidthClass="max-w-2xl"
      ariaLabel="How BriefReady works"
      headerExtra={tabsHeader}
      bodyClassName="space-y-4 overflow-y-auto p-5 text-xs text-[var(--text-secondary)]"
    >
      {tab === 'comparison' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="card space-y-1.5 p-3">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Raw Client Message
              </span>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                &ldquo;Build a{' '}
                <span
                  className="rounded px-1 py-0.5 font-medium"
                  style={{ backgroundColor: 'var(--tint-warning)', color: 'var(--accent-warning)' }}
                >
                  modern
                </span>{' '}
                website{' '}
                <span
                  className="rounded px-1 py-0.5 font-medium"
                  style={{ backgroundColor: 'var(--tint-warning)', color: 'var(--accent-warning)' }}
                >
                  quickly
                </span>
                .&rdquo;
              </p>
            </div>
            <div className="card space-y-1.5 p-3">
              <span
                className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--accent-success)' }}
              >
                BriefReady Output
              </span>
              <div className="flex flex-wrap gap-1.5 text-[10px] font-medium">
                <span
                  className="rounded-full border px-2 py-0.5"
                  style={{
                    borderColor: 'var(--border-warning)',
                    backgroundColor: 'var(--tint-warning)',
                    color: 'var(--accent-warning)',
                  }}
                >
                  Pages: To be confirmed
                </span>
                <span
                  className="rounded-full border px-2 py-0.5"
                  style={{
                    borderColor: 'var(--border-warning)',
                    backgroundColor: 'var(--tint-warning)',
                    color: 'var(--accent-warning)',
                  }}
                >
                  Deadline: To be confirmed
                </span>
              </div>
            </div>
          </div>
          <p>
            Comparing a standard AI chatbot against BriefReady on{' '}
            <strong className="text-[var(--text-primary)]">&ldquo;Build a modern website quickly.&rdquo;</strong>
          </p>
          <div className="overflow-x-auto rounded-[10px] border border-[var(--border-subtle)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]">
                  <th className="px-3 py-2 font-medium">Detail</th>
                  <th className="px-3 py-2 font-medium text-[var(--text-secondary)]">Standard Chatbot</th>
                  <th className="px-3 py-2 font-medium" style={{ color: 'var(--accent-success)' }}>
                    BriefReady
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {CHATBOT_COMPARISON.map((row) => (
                  <tr key={row.detail} className="align-top">
                    <td className="whitespace-nowrap px-3 py-2 font-medium text-[var(--text-primary)]">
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
              <div className="font-mono text-base font-semibold text-[var(--text-primary)]">&lt; 3 min</div>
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
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">{s.title}</h3>
              </div>
              <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'benchmarks' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              Live metrics loaded from{' '}
              <code className="font-mono text-[var(--text-secondary)]">/benchmarks/agent.json</code>
              {manifest?.version ? ` · v${manifest.version}` : ''}
            </p>
            <a
              href="/benchmarks/agent.json"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-info)] hover:underline"
            >
              View JSON
              <ExternalLink className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {metrics.map((m) => (
              <div key={m.label} className="card space-y-1 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {m.label}
                </p>
                <p className="font-mono text-base font-bold" style={{ color: m.tone }}>
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              Deterministic Guardrails
            </p>
            <ul className="space-y-1.5 pt-1 text-xs text-[var(--text-secondary)]">
              {GUARANTEES.map((g) => (
                <li key={g} className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.75}
                    style={{ color: 'var(--accent-success)' }}
                    aria-hidden="true"
                  />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TEAM_MEMBERS.map((m) => (
            <div key={m.name} className="card p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">{m.name}</h3>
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
    </ModalShell>
  );
}
