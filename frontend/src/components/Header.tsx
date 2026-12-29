import { useCallback, useRef, useState } from 'react';
import { EyeOff, FileCheck2, History, Info, Moon, RotateCcw, Sun } from 'lucide-react';
import { useDismissiblePopover } from '../hooks/useDismissiblePopover';
import { useLanguage } from '../i18n/LanguageContext';
import { LOCALE_OPTIONS } from '../i18n/translations';
import type { PersistedWorkspace, WorkspaceSnapshot } from '../types/brief';
import { HistoryDrawer } from './HistoryDrawer';
import { StepJourneyBar, type WorkspaceStep } from './StepJourneyBar';

interface HeaderProps {
  hasResult: boolean;
  isInputMode: boolean;
  maskEnabled: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  currentStep: WorkspaceStep;
  reviewIssuesCount?: number;
  openItemsCount?: number;
  openP0Count?: number;
  localHistoryEnabled: boolean;
  snapshots: WorkspaceSnapshot[];
  canSaveSnapshot: boolean;
  onSelectStep: (step: WorkspaceStep) => void;
  onToggleMask: () => void;
  onOpenInfo: () => void;
  onToggleLocalHistory: (enabled: boolean) => void;
  onSaveSnapshot: (name: string) => void;
  onResumeSnapshot: (snap: WorkspaceSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearAllHistory: () => void;
  onImportBackup?: (file: File) => void;
  onBuildCurrentWorkspace?: () => PersistedWorkspace | null;
  onToggleMode: () => void;
}

export function Header({
  hasResult,
  isInputMode,
  maskEnabled,
  theme = 'dark',
  onToggleTheme,
  currentStep,
  reviewIssuesCount = 0,
  openItemsCount = 0,
  openP0Count = 0,
  localHistoryEnabled,
  snapshots,
  canSaveSnapshot,
  onSelectStep,
  onToggleMask,
  onOpenInfo,
  onToggleLocalHistory,
  onSaveSnapshot,
  onResumeSnapshot,
  onDeleteSnapshot,
  onClearAllHistory,
  onImportBackup,
  onBuildCurrentWorkspace,
  onToggleMode,
}: HeaderProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement | null>(null);
  const { locale, setLocale, t } = useLanguage();

  const closeHistory = useCallback(() => setHistoryOpen(false), []);
  useDismissiblePopover(historyOpen, historyRef, closeHistory);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-3 sm:px-5 lg:px-6">
        <div className="relative flex h-[56px] items-center justify-between gap-3">
          {/* Left: Brand mark */}
          <button
            type="button"
            onClick={() => onSelectStep(1)}
            className="flex shrink-0 items-center gap-2.5 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)] focus-visible:outline-offset-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                BriefReady
              </span>
              <span className="hidden text-[11px] font-medium text-[var(--text-muted)] xl:inline">
                Scope checker
              </span>
            </div>
          </button>

          {/* Center (Desktop): Interactive Stepper */}
          <div className="hidden lg:flex lg:items-center lg:justify-center">
            <div className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1">
              <StepJourneyBar
                currentStep={currentStep}
                hasResult={hasResult}
                onSelectStep={onSelectStep}
                compact
              />
            </div>
          </div>

          {/* Right: Language Switcher + Privacy Toggle + Top-Bar Local History Popover + Utilities */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Compact Multilingual Switcher */}
            <div
              className="segmented-control hidden rounded-full p-0.5 sm:inline-flex"
              role="group"
              aria-label="Language"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLocale(opt.code)}
                  className={`segmented-item rounded-full px-2 py-0.5 text-[10px] ${
                    locale === opt.code ? 'segmented-item-active' : ''
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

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
              <span className="hidden sm:inline">{t.header.piiMask}</span>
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
                <span className="hidden md:inline">{t.header.history}</span>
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
                onImportBackup={onImportBackup}
                onBuildCurrentWorkspace={onBuildCurrentWorkspace}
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

            {/* How it works & Trust Benchmarks button */}
            <button
              type="button"
              onClick={onOpenInfo}
              aria-label="How BriefReady works and trust benchmarks"
              title="How it works & Trust Benchmarks"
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
                  {isInputMode ? t.header.backToReview : t.header.newReview}
                </span>
                <span className="sm:hidden">{isInputMode ? 'Back' : 'New'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Stepper row */}
        <div className="flex border-t border-[var(--border-subtle)]/70 py-1.5 lg:hidden">
          <StepJourneyBar
            currentStep={currentStep}
            hasResult={hasResult}
            reviewIssuesCount={reviewIssuesCount}
            openItemsCount={openItemsCount}
            openP0Count={openP0Count}
            onSelectStep={onSelectStep}
            compact
          />
        </div>
      </div>
    </header>
  );
}
