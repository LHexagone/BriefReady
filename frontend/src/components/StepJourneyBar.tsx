import { Check } from 'lucide-react';

interface StepJourneyBarProps {
  currentStep: 1 | 2 | 3 | 4;
}

const STEPS: { id: 1 | 2 | 3 | 4; label: string }[] = [
  { id: 1, label: 'Paste or Upload' },
  { id: 2, label: 'Review Verified Proof' },
  { id: 3, label: 'Resolve & Lock Scope' },
  { id: 4, label: 'Export Brief' },
];

export function StepJourneyBar({ currentStep }: StepJourneyBarProps) {
  return (
    <nav
      aria-label="BriefReady workflow steps"
      className="mx-auto max-w-7xl overflow-x-auto"
    >
      <ol className="flex min-w-max items-center gap-2 px-1 py-1 text-[11px] font-medium">
        {STEPS.map((step, idx) => {
          const isDone = step.id < currentStep;
          const isActive = step.id === currentStep;
          return (
            <li key={step.id} className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition"
                style={{
                  borderColor: isActive
                    ? 'var(--accent-info)'
                    : isDone
                      ? 'var(--accent-success)'
                      : 'var(--border-subtle)',
                  backgroundColor: isActive
                    ? 'var(--tint-info)'
                    : isDone
                      ? 'var(--tint-success)'
                      : 'var(--bg-panel)',
                  color: isActive
                    ? 'var(--text-primary)'
                    : isDone
                      ? 'var(--accent-success)'
                      : 'var(--text-muted)',
                }}
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current font-mono text-[10px]">
                  {isDone ? <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" /> : step.id}
                </span>
                <span>
                  {step.id}. {step.label}
                </span>
              </span>
              {idx < STEPS.length - 1 && (
                <span className="text-[#3E4452]" aria-hidden="true">
                  →
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
