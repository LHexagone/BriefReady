import { useEffect, useRef, useState } from 'react';
import { EyeOff, FileCheck2, History, Info, Moon, RotateCcw, ShieldCheck, Sun } from 'lucide-react';
import type { WorkspaceSnapshot } from '../types/brief';
import { HistoryDrawer } from './HistoryDrawer';
import { StepJourneyBar } from './StepJourneyBar';

interface HeaderProps {
  hasResult: boolean;
  isInputMode: boolean;
  maskEnabled: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  currentStep: 1 | 2 | 3 | 4;
  localHistoryEnabled: boolean;
  snapshots: WorkspaceSnapshot[];
  canSaveSnapshot: boolean;
  onSelectStep: (step: 1 | 2 | 3 | 4) => void;
  onToggleMask: () => void;
  onOpenInfo: () => void;
  onOpenBenchmarks?: () => void;
  onToggleLocalHistory: (enabled: boolean) => void;
  onSaveSnapshot: (name: string) => void;
  onResumeSnapshot: (snap: WorkspaceSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearAllHistory: () => void;
  onToggleMode: () => void;
}

export function Header({
  hasResult,
  isInputMode,
  maskEnabled,
  theme = 'dark',
  onToggleTheme,
  currentStep,
  localHistoryEnabled,
  snapshots,
  canSaveSnapshot,
  onSelectStep,
  onToggleMask,
  onOpenInfo,
  onOpenBenchmarks,
  onToggleLocalHistory,
  onSaveSnapshot,
  onResumeSnapshot,
  onDeleteSnapshot,
  onClearAllHistory,
  onToggleMode,
}: HeaderProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!historyOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHistoryOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [historyOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#242834] bg-[#0e1015]/85 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-3 sm:px-5 lg:px-6">
        <div className="relative flex h-[56px] items-center justify-between gap-3">
          {/* Left: Brand mark */}
          <button
            type="button"
            onClick={() => onSelectStep(1)}
            className="flex shrink-0 items-center gap-2.5 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf] focus-visible:outline-offset-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#363c4d] bg-[#1a1d25] text-[#e2e6ec] shadow-sm">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight text-[#e2e6ec]">
                BriefReady
              </span>
              <span className="hidden text-[11px] font-medium text-[var(--text-muted)] xl:inline">
                Scope checker
              </span>
            </div>
          </button>

          {/* Center (Desktop): Interactive Stepper */}
          <div className="hidden lg:flex lg:items-center lg:justify-center">
            <div className="rounded-full border border-[#242834] bg-[#14171e] p-1">
              <StepJourneyBar
                currentStep={currentStep}
                hasResult={hasResult}
                onSelectStep={onSelectStep}
                compact
              />
            </div>
          </div>

          {/* Right: Single Privacy Toggle + Top-Bar Local History Popover + Utilities */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Compact Privacy Shield Pill */}
            <button
              type="button"
              role="switch"
              aria-checked={maskEnabled}
              aria-label="Hide personal info (emails, phone numbers, names, and places)"
              onClick={onToggleMask}
              title={
                maskEnabled
                  ? 'PII masking is ON — emails, phones, names, and places are hidden locally'
                  : 'PII masking is OFF — click to hide personal info locally'
              }
              className="inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf]"
              style={{
                borderColor: maskEnabled ? 'rgba(111, 168, 137, 0.35)' : 'var(--border-strong)',
                backgroundColor: maskEnabled ? 'var(--tint-success)' : 'var(--bg-card)',
                color: maskEnabled ? 'var(--accent-success)' : 'var(--text-secondary)',
              }}
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">PII Mask</span>
              <span
                className="font-mono text-[10px] font-semibold uppercase"
                style={{ color: maskEnabled ? 'var(--accent-success)' : 'var(--text-muted)' }}
              >
                {maskEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Top-Bar Local History Popover Trigger */}
            <div className="sm:relative" ref={historyRef}>
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                aria-expanded={historyOpen}
                aria-haspopup="dialog"
                aria-label="Local session history"
                title="Local session history (browser only)"
                className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf]"
                style={{
                  borderColor: historyOpen
                    ? 'var(--accent-info)'
                    : localHistoryEnabled
                      ? 'rgba(122, 151, 191, 0.35)'
                      : 'var(--border-strong)',
                  backgroundColor: historyOpen || localHistoryEnabled
                    ? 'var(--tint-info)'
                    : 'var(--bg-card)',
                  color: historyOpen || localHistoryEnabled
                    ? 'var(--text-primary)'
                    : 'var(--text-secondary)',
                }}
              >
                <History
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                  style={{
                    color: historyOpen || localHistoryEnabled ? 'var(--accent-info)' : undefined,
                  }}
                  aria-hidden="true"
                />
                <span className="hidden md:inline">History</span>
                {snapshots.length > 0 ? (
                  <span
                    className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums"
                    style={{
                      backgroundColor: 'rgba(122, 151, 191, 0.18)',
                      color: 'var(--accent-info)',
                    }}
                  >
                    {snapshots.length}
                  </span>
                ) : (
                  <span
                    className="font-mono text-[10px] font-semibold uppercase"
                    style={{
                      color: localHistoryEnabled ? 'var(--accent-info)' : 'var(--text-muted)',
                    }}
                  >
                    {localHistoryEnabled ? 'ON' : 'OFF'}
                  </span>
                )}
              </button>

              <HistoryDrawer
                open={historyOpen}
                onClose={() => setHistoryOpen(false)}
                localHistoryEnabled={localHistoryEnabled}
                onToggleLocalHistory={onToggleLocalHistory}
                snapshots={snapshots}
                canSaveSnapshot={canSaveSnapshot}
                onSaveSnapshot={onSaveSnapshot}
                onResumeSnapshot={onResumeSnapshot}
                onDeleteSnapshot={onDeleteSnapshot}
                onClearAll={onClearAllHistory}
              />
            </div>

            {/* Theme toggle */}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="btn-ghost h-[30px] w-[30px] rounded-full p-0"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            )}

            {onOpenBenchmarks && (
              <button
                type="button"
                onClick={onOpenBenchmarks}
                aria-label="Benchmarks and trust scorecard"
                title="Benchmarks & Trust"
                className="btn-ghost h-[30px] w-[30px] rounded-full p-0"
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            {/* How it works icon button */}
            <button
              type="button"
              onClick={onOpenInfo}
              aria-label="How BriefReady works"
              title="How BriefReady works"
              className="btn-ghost h-[30px] w-[30px] rounded-full p-0"
            >
              <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {/* New / Back button */}
            {hasResult && (
              <button
                type="button"
                onClick={onToggleMode}
                className="btn-secondary h-[30px] px-3 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isInputMode ? 'Back to review' : 'New review'}
                </span>
                <span className="sm:hidden">{isInputMode ? 'Back' : 'New'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Stepper row */}
        <div className="flex border-t border-[#242834]/70 py-1.5 lg:hidden">
          <StepJourneyBar
            currentStep={currentStep}
            hasResult={hasResult}
            onSelectStep={onSelectStep}
            compact
          />
        </div>
      </div>
    </header>
  );
}
