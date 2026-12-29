import { Check, ChevronRight } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export type WorkspaceStep = 1 | 2 | 3 | 4 | 5;

interface StepJourneyBarProps {
  currentStep: WorkspaceStep;
  hasResult?: boolean;
  reviewIssuesCount?: number;
  openItemsCount?: number;
  openP0Count?: number;
  onSelectStep?: (step: WorkspaceStep) => void;
  compact?: boolean;
}

export function StepJourneyBar({
  currentStep,
  hasResult = false,
  reviewIssuesCount = 0,
  openItemsCount = 0,
  openP0Count = 0,
  onSelectStep,
  compact = false,
}: StepJourneyBarProps) {
  const { t } = useLanguage();

  const steps: { id: WorkspaceStep; label: string }[] = [
    { id: 1, label: t.steps.request },
    { id: 2, label: t.steps.clarity },
    { id: 3, label: t.steps.boundaries },
    { id: 4, label: t.steps.questions },
    { id: 5, label: t.steps.export },
  ];

  return (
    <nav aria-label="BriefReady workflow steps" className="no-scrollbar overflow-x-auto">
      <ol
        className={`flex min-w-max items-center ${compact ? 'gap-1' : 'gap-1.5'} text-[11px] font-medium`}
      >
        {steps.map((step, idx) => {
          const isDone = step.id < currentStep;
          const isActive = step.id === currentStep;
          const isReachable = step.id === 1 || hasResult;
          const canClick = Boolean(onSelectStep && isReachable);

          const chipContent = (
            <>
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] leading-none"
                style={{
                  borderColor: isActive
                    ? 'var(--accent-info)'
                    : isDone
                      ? 'var(--accent-success)'
                      : 'var(--border-strong)',
                  backgroundColor: isActive
                    ? 'var(--accent-info)'
                    : isDone
                      ? 'var(--tint-success)'
                      : 'transparent',
                  color: isActive
                    ? 'var(--bg-canvas)'
                    : isDone
                      ? 'var(--accent-success)'
                      : 'var(--text-muted)',
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                {isDone ? (
                  <Check className="animate-pill-in h-2.5 w-2.5" strokeWidth={2.75} aria-hidden="true" />
                ) : (
                  step.id
                )}
              </span>
              <span>{step.label}</span>
              {hasResult && step.id === 2 && reviewIssuesCount > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--tint-warning)',
                    color: 'var(--accent-warning)',
                  }}
                >
                  {reviewIssuesCount}
                </span>
              )}
              {hasResult && step.id === 3 && openItemsCount > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--tint-warning)',
                    color: 'var(--accent-warning)',
                  }}
                >
                  {openItemsCount}
                </span>
              )}
              {hasResult && step.id === 4 && openP0Count > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--tint-danger)',
                    color: 'var(--accent-danger)',
                  }}
                >
                  {openP0Count} P0
                </span>
              )}
            </>
          );

          const chipClass = `inline-flex items-center gap-1.5 rounded-full border ${
            compact ? 'px-2.5 py-1' : 'px-3 py-1'
          } transition-all duration-300 ${
            canClick ? 'cursor-pointer hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]' : 'cursor-default'
          }`;

          const chipStyle: React.CSSProperties = {
            borderColor: isActive
              ? 'rgba(122, 151, 191, 0.55)'
              : isDone
                ? 'rgba(111, 168, 137, 0.35)'
                : 'transparent',
            backgroundColor: isActive
              ? 'var(--tint-info)'
              : isDone
                ? 'rgba(111, 168, 137, 0.06)'
                : 'transparent',
            color: isActive
              ? 'var(--text-primary)'
              : isDone
                ? 'var(--accent-success)'
                : isReachable
                  ? 'var(--text-secondary)'
                  : 'var(--text-muted)',
            boxShadow: isActive ? '0 0 0 1px rgba(122, 151, 191, 0.25)' : undefined,
          };

          return (
            <li key={step.id} className="flex items-center gap-1">
              {canClick ? (
                <button
                  type="button"
                  onClick={() => onSelectStep?.(step.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={chipClass}
                  style={chipStyle}
                >
                  {chipContent}
                </button>
              ) : (
                <span
                  aria-current={isActive ? 'step' : undefined}
                  className={chipClass}
                  style={chipStyle}
                >
                  {chipContent}
                </span>
              )}
              {idx < steps.length - 1 && (
                <ChevronRight
                  className="h-3 w-3 shrink-0"
                  style={{ color: isDone ? 'var(--accent-success)' : 'var(--border-strong)' }}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
