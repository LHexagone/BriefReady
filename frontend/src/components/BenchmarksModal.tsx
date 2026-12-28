import { CheckCircle2, ExternalLink, ShieldCheck, X } from 'lucide-react';

interface BenchmarksModalProps {
  open: boolean;
  onClose: () => void;
}

const METRICS = [
  { label: 'Claims confirmed without verbatim quote', value: '0%', tone: 'var(--accent-success)' },
  { label: 'Backend unit & API tests passing', value: '14 / 14', tone: 'var(--accent-info)' },
  { label: 'Frontend Vitest tests passing', value: '35+ tests', tone: 'var(--accent-info)' },
  { label: 'Server-side database storage', value: '0 bytes', tone: 'var(--accent-success)' },
];

const GUARANTEES = [
  'Verbatim quote verification with exact character-offset spans (Python verifier)',
  'Default-ON client-side PII masking (emails, phones, names, locations) + local-only export unmasking',
  'Pure-Python deterministic budget-math conflict and weekend/holiday calendar checks',
  'Quarantined "Needs Human Review" drawer for unverified AI claims',
  'SHA-256 Scope Lock Hash & v1 → v2 Change Order PDF sign-off certificate',
  'Zero-DB shareable Client Q&A links (#qa= / #reply=) & portable .briefready.json backups',
];

export function BenchmarksModal({ open, onClose }: BenchmarksModalProps) {
  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="BriefReady Benchmarks and Trust Scorecard"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-xl space-y-4 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--border-success)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#e2e6ec]">
                Benchmarks &amp; Trust Scorecard
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Deterministic verification guarantees &amp; machine-readable manifest
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close benchmarks"
            className="rounded p-1 text-[var(--text-secondary)] hover:text-[#e2e6ec]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {METRICS.map((m) => (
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

        <div className="space-y-1.5 rounded-[10px] border border-[#242834] bg-[#0e1015] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#e2e6ec]">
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

        <div className="flex items-center justify-between gap-2 pt-1">
          <a
            href="/benchmarks/agent.json"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-info)] hover:underline"
          >
            View /benchmarks/agent.json
            <ExternalLink className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          </a>
          <button type="button" onClick={onClose} className="btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
