import { useCallback, useRef, useState } from 'react';
import {
  EyeOff,
  FileCheck2,
  History,
  Info,
  Moon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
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
  onVaultTagsChange?: (tags: string[]) => void;
  onToggleMode: () => void;
  onOpenCommandPalette?: () => void;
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
  onVaultTagsChange,
  onToggleMode,
  onOpenCommandPalette,
}: HeaderProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement | null>(null);
  const prefsRef = useRef<HTMLDivElement | null>(null);
  const { locale, setLocale, t } = useLanguage();

  const closeHistory = useCallback(() => setHistoryOpen(false), []);
  const closePrefs = useCallback(() => setPrefsOpen(false), []);
  useDismissiblePopover(historyOpen, historyRef, closeHistory);
  useDismissiblePopover(prefsOpen, prefsRef, closePrefs);

  return (
    <header className="liquid-glass sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-header)]">
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <div className="relative flex h-[56px] items-center justify-between gap-3">
          {/* Left: Brand mark */}
          <button
            type="button"
            onClick={() => onSelectStep(1)}
            className="group flex shrink-0 items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)] focus-visible:outline-offset-2"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm transition-colors duration-200 group-hover:border-[var(--accent-info)]">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              BriefReady
            </span>
          </button>

          {/* Center (Desktop): Interactive Stepper */}
          <div className="hidden min-w-0 xl:flex xl:items-center xl:justify-center">
            <div className="liquid-glass rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)]/80 p-1">
              <StepJourneyBar
                currentStep={currentStep}
                hasResult={hasResult}
                onSelectStep={onSelectStep}
                reviewIssuesCount={reviewIssuesCount}
                openItemsCount={openItemsCount}
                openP0Count={openP0Count}
                compact
              />
            </div>
          </div>

          {/* Right: Clean, minimal controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {/* Quick Actions (Ctrl+K) */}
            {onOpenCommandPalette && (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                aria-label="Quick actions and feature directory (Ctrl+K)"
                title="Quick actions & all features (Ctrl+K)"
                className="btn-secondary h-[30px] gap-1.5 px-2.5 text-[11px]"
              >
                <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <kbd className="kbd-hint hidden sm:inline-flex">Ctrl K</kbd>
              </button>
            )}

            {/* Compact Privacy Shield Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={maskEnabled}
              aria-label="Hide personal info (emails, phone numbers, names, and places)"
              onClick={onToggleMask}
              title={
                maskEnabled
                  ? 'PII Mask is ON — click to show personal info'
                  : 'PII Mask is OFF — click to hide personal info locally'
              }
              className="liquid-icon-btn inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)]"
              style={{
                borderColor: maskEnabled ? 'var(--border-success)' : 'var(--border-strong)',
                backgroundColor: maskEnabled ? 'var(--tint-success)' : 'var(--bg-card)',
                color: maskEnabled ? 'var(--accent-success)' : 'var(--text-secondary)',
                boxShadow: maskEnabled
                  ? 'inset 0 1px 0 rgba(255,255,255,0.14), 0 0 12px rgba(118, 184, 149, 0.24)'
                  : undefined,
              }}
            >
              <EyeOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {/* Compact Local History Trigger */}
            <div className="sm:relative" ref={historyRef}>
              <button
                type="button"
                onClick={() => {
                  setPrefsOpen(false);
                  setHistoryOpen((v) => !v);
                }}
                aria-expanded={historyOpen}
                aria-haspopup="dialog"
                aria-label="Local session history"
                title="Local session history (browser only)"
                className={`liquid-icon-btn inline-flex h-[30px] cursor-pointer items-center justify-center gap-1.5 rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)] ${
                  snapshots.length > 0 ? 'px-2.5 text-[11px] font-medium' : 'w-[30px]'
                }`}
                style={{
                  borderColor: historyOpen
                    ? 'var(--accent-info)'
                    : localHistoryEnabled
                      ? 'var(--border-info)'
                      : 'var(--border-strong)',
                  backgroundColor:
                    historyOpen || localHistoryEnabled ? 'var(--tint-info)' : 'var(--bg-card)',
                  color:
                    historyOpen || localHistoryEnabled
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                  boxShadow:
                    historyOpen || localHistoryEnabled
                      ? 'inset 0 1px 0 rgba(255,255,255,0.14), 0 0 12px rgba(134, 167, 212, 0.24)'
                      : undefined,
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
                {snapshots.length > 0 && (
                  <span
                    className="font-mono text-[10px] font-semibold leading-none tabular-nums"
                    style={{ color: 'var(--accent-info)' }}
                  >
                    {snapshots.length}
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
                onVaultTagsChange={onVaultTagsChange}
              />
            </div>

            {/* Consolidated Preferences Popover (Theme, Language, Info) */}
            <div className="relative" ref={prefsRef}>
              <button
                type="button"
                onClick={() => {
                  setHistoryOpen(false);
                  setPrefsOpen((v) => !v);
                }}
                aria-expanded={prefsOpen}
                aria-haspopup="dialog"
                aria-label="Preferences, language, theme, and help"
                title="Preferences, language & help"
                className="liquid-icon-btn inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)]"
                style={{
                  borderColor: prefsOpen ? 'var(--accent-info)' : 'var(--border-subtle)',
                  backgroundColor: prefsOpen ? 'var(--tint-info)' : 'transparent',
                  color: prefsOpen ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>

              {prefsOpen && (
                <div
                  role="dialog"
                  aria-label={t.header.prefsTitle}
                  className="liquid-glass animate-popover-in absolute right-0 top-[40px] z-50 w-72 space-y-3 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-panel)]/90 p-3.5"
                >
                  {onToggleTheme && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        {t.header.appearance}
                      </span>
                      <div className="segmented-control p-0.5" role="group" aria-label={t.header.appearance}>
                        <button
                          type="button"
                          onClick={() => theme !== 'dark' && onToggleTheme()}
                          className={`segmented-item rounded-md px-2 py-1 text-[10px] ${
                            theme === 'dark' ? 'segmented-item-active' : ''
                          }`}
                        >
                          <Moon className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          {t.header.dark}
                        </button>
                        <button
                          type="button"
                          onClick={() => theme !== 'light' && onToggleTheme()}
                          className={`segmented-item rounded-md px-2 py-1 text-[10px] ${
                            theme === 'light' ? 'segmented-item-active' : ''
                          }`}
                        >
                          <Sun className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          {t.header.light}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      {t.header.language}
                    </span>
                    <div className="segmented-control flex w-full flex-wrap gap-0.5 p-1" role="group" aria-label={t.header.language}>
                      {LOCALE_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setLocale(opt.code)}
                          className={`segmented-item rounded-md px-2 py-1 text-[10px] ${
                            locale === opt.code ? 'segmented-item-active' : ''
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[var(--border-subtle)] pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPrefsOpen(false);
                        onOpenInfo();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
                    >
                      <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {t.header.howItWorks}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* New / Back button (only when a brief has been analyzed) */}
            {hasResult && (
              <button
                type="button"
                onClick={onToggleMode}
                className="btn-secondary h-[30px] px-3 text-[11px]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                <span>{isInputMode ? t.header.backToReview : t.header.newReview}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile/Tablet Stepper row */}
        <div className="flex border-t border-[var(--border-subtle)]/70 py-1.5 xl:hidden">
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
