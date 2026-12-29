import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Download,
  EyeOff,
  FileText,
  Lock,
  MessageSquareQuote,
  Mic,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ModalShell } from './ModalShell';

interface VisualWalkthroughModalProps {
  open: boolean;
  onClose: () => void;
  onTrySample?: () => void;
}

interface WalkthroughStep {
  id: string;
  label: string;
  title: string;
  description: string;
  visual: React.ReactNode;
}

const STEPS: WalkthroughStep[] = [
  {
    id: 'request',
    label: '1. Input',
    title: 'Paste, Upload, or Dictate',
    description:
      'Drop messy WhatsApp/email threads, PDFs, DOCX files, or screenshots. BriefReady masks emails, phones, names, and locations locally in your browser before any AI call.',
    visual: (
      <div className="space-y-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-success)] bg-[var(--tint-success)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-success)]">
            <EyeOff className="h-3 w-3" strokeWidth={1.75} />
            PII Masked Locally
          </span>
          <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5">
              <Upload className="h-2.5 w-2.5" /> .pdf · .docx · img
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5">
              <Mic className="h-2.5 w-2.5" /> EN / HI / MR / KN / TE
            </span>
          </div>
        </div>
        <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          <span className="font-mono text-[10px] text-[var(--text-muted)]">[Message 1 · Client]</span>
          <p className="mt-1 text-[var(--text-primary)]">
            &ldquo;Need a simple 3-page website <span className="rounded bg-[var(--tint-success)] px-1 font-mono text-[10px] text-[var(--accent-success)]">[EMAIL_1]</span> launched <strong>ASAP</strong> with a modern feel.&rdquo;
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px]">
          <span className="rounded-full border border-[var(--border-warning)] bg-[var(--tint-warning)] px-2 py-0.5 font-medium text-[var(--accent-warning)]">
            1 vague term detected
          </span>
          <span className="rounded-full border border-[var(--border-info)] bg-[var(--tint-info)] px-2 py-0.5 font-medium text-[var(--accent-info)]">
            Multi-Message Thread
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'clarity',
    label: '2. Clarity',
    title: 'Verify Quotes & Spot Risks',
    description:
      'Every requirement is backed by a verbatim quote from the client. Contradictions and subjective words like "fast", "ASAP", or "modern" are flagged immediately with a live Scope Readiness score.',
    visual: (
      <div className="grid grid-cols-1 gap-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 sm:grid-cols-12">
        <div className="space-y-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-[11px] sm:col-span-5">
          <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
            Source Highlight
          </span>
          <p className="leading-relaxed text-[var(--text-secondary)]">
            &ldquo;Just a{' '}
            <mark className="rounded bg-[var(--tint-danger)] px-1 text-[var(--text-primary)] ring-1 ring-[var(--border-danger)]">
              3-page site
            </mark>{' '}
            … plus a{' '}
            <mark className="rounded bg-[var(--tint-warning)] px-1 text-[var(--text-primary)] ring-1 ring-[var(--border-warning)]">
              10-page catalog
            </mark>
            .&rdquo;
          </p>
        </div>
        <div className="space-y-2 sm:col-span-7">
          <div
            className="flex items-start gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-[11px]"
            style={{ borderLeft: '3px solid var(--accent-danger)' }}
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-danger)]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">Cross-Message Contradiction</p>
              <p className="text-[10px] text-[var(--text-secondary)]">
                Message 1 asks for 3 pages; Message 3 expands to 10 pages + checkout.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-[11px]">
            <span className="text-[var(--text-secondary)]">Scope Readiness Score</span>
            <span className="font-mono font-bold text-[var(--accent-warning)]">68 / 100</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'boundaries',
    label: '3. Boundaries',
    title: 'Resolve Replies & Guard Scope',
    description:
      'Compare any new mid-project message against Locked Scope v1. Instantly classify asks as In Scope, Explicitly Excluded, or New Request — and generate a polite pushback or Change Order.',
    visual: (
      <div className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-warning)]" />
            Scope Creep Diff
          </span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">vs. Locked Scope v1</span>
        </div>
        <div
          className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2"
          style={{ borderLeft: '3px solid var(--accent-success)' }}
        >
          <span className="text-[var(--text-primary)]">&ldquo;Homepage hero &amp; contact form&rdquo;</span>
          <span className="rounded-full bg-[var(--tint-success)] px-2 py-0.5 font-mono text-[9px] font-semibold text-[var(--accent-success)]">
            In Scope
          </span>
        </div>
        <div
          className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2"
          style={{ borderLeft: '3px solid var(--accent-warning)' }}
        >
          <span className="text-[var(--text-primary)]">&ldquo;Also add a mobile app next week&rdquo;</span>
          <span className="rounded-full bg-[var(--tint-warning)] px-2 py-0.5 font-mono text-[9px] font-semibold text-[var(--accent-warning)]">
            New Request
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'questions',
    label: '4. Questions',
    title: 'Send P0/P1 Questions & Edit Brief',
    description:
      'Copy prioritized Email, WhatsApp, or Slack follow-ups — or share a zero-DB #qa= reply link. Keep authorship crystal clear across Client-Stated, Builder-Added, and To be confirmed fields.',
    visual: (
      <div className="space-y-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-[11px]">
        <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
          <span className="flex items-center gap-2 text-[var(--text-primary)]">
            <span className="font-mono text-[10px] font-bold text-[var(--accent-danger)]">P0</span>
            What is the exact launch date and page count?
          </span>
          <MessageSquareQuote className="h-3.5 w-3.5 shrink-0 text-[var(--accent-info)]" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="rounded-full border border-[var(--border-success)] bg-[var(--tint-success)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-success)]">
            Client-Stated
          </span>
          <span className="rounded-full border border-[var(--border-info)] bg-[var(--tint-info)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-info)]">
            Builder-Added
          </span>
          <span className="rounded-full border border-[var(--border-warning)] bg-[var(--tint-warning)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-warning)]">
            To be confirmed
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'export',
    label: '5. Lock & Ship',
    title: 'Scope-Lock & Export Anywhere',
    description:
      'Freeze the brief with a SHA-256 tamper-evident hash, request dual-party client sign-off, and export client-ready PDFs, SOWs, coding-agent SPEC.md, Jira/GitHub tasks, or Timeline calendars.',
    visual: (
      <div className="space-y-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-[11px]">
        <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-success)] bg-[var(--tint-success)] px-3 py-2.5">
          <span className="inline-flex items-center gap-2 font-semibold text-[var(--accent-success)]">
            <Lock className="h-3.5 w-3.5" />
            Scope-Locked v1
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-primary)]">
            <CheckCircle2 className="h-3 w-3 text-[var(--accent-success)]" />
            SHA-256 #A8F21C09
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Client PDF', icon: FileText },
            { label: 'Proposal / SOW', icon: Sparkles },
            { label: 'SPEC.md', icon: Download },
            { label: 'Timeline .ICS', icon: Download },
            { label: 'Google Drive', icon: Download },
          ].map(({ label, icon: Icon }) => (
            <span
              key={label}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-primary)]"
            >
              <Icon className="h-3 w-3 text-[var(--accent-info)]" />
              {label}
            </span>
          ))}
        </div>
      </div>
    ),
  },
];

export function VisualWalkthroughModal({
  open,
  onClose,
  onTrySample,
}: VisualWalkthroughModalProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setStep((s) => Math.min(STEPS.length - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const current = STEPS[step];
  const isFirst = step === 0;
  const isLast = step === STEPS.length - 1;
  const pct = ((step + 1) / STEPS.length) * 100;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Visual Walkthrough"
      subtitle="How BriefReady turns informal messages into Scope-Locked briefs"
      icon={<Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="info"
      maxWidthClass="max-w-2xl"
      ariaLabel="Visual walkthrough"
      headerExtra={
        <div className="space-y-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/40 px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {STEPS.map((s, idx) => {
              const active = idx === step;
              const done = idx < step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(idx)}
                  className="rounded-full border px-2.5 py-1 text-[10px] font-medium transition-all duration-200"
                  style={{
                    borderColor: active
                      ? 'var(--accent-info)'
                      : done
                        ? 'var(--border-success)'
                        : 'var(--border-subtle)',
                    backgroundColor: active
                      ? 'var(--tint-info)'
                      : done
                        ? 'var(--tint-success)'
                        : 'var(--bg-panel)',
                    color: active
                      ? 'var(--text-primary)'
                      : done
                        ? 'var(--accent-success)'
                        : 'var(--text-muted)',
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
            <div
              className="h-full rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${pct}%`,
                backgroundColor: 'var(--accent-info)',
              }}
            />
          </div>
        </div>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="btn-secondary h-[32px] px-3 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Back
          </button>
          <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            {step + 1} / {STEPS.length}
          </span>
          {isLast ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onTrySample?.();
              }}
              className="btn-primary h-[32px] px-4 text-xs"
            >
              {onTrySample ? 'Try a Sample Brief' : 'Got it'}
              {onTrySample && <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="btn-primary h-[32px] px-4 text-xs"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      }
    >
      <div key={current.id} className="animate-view-switch space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            {current.title}
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {current.description}
          </p>
        </div>
        {current.visual}
      </div>
    </ModalShell>
  );
}
