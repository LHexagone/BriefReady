import { EyeOff, FileCheck2, History, Info, ListChecks, RotateCcw } from 'lucide-react';

interface HeaderProps {
  hasResult: boolean;
  isInputMode: boolean;
  maskEnabled: boolean;
  openItemsCount?: number;
  onToggleMask: () => void;
  onOpenInfo: () => void;
  onOpenHistory: () => void;
  onOpenResolve?: () => void;
  onToggleMode: () => void;
}

export function Header({
  hasResult,
  isInputMode,
  maskEnabled,
  openItemsCount = 0,
  onToggleMask,
  onOpenInfo,
  onOpenHistory,
  onOpenResolve,
  onToggleMode,
}: HeaderProps) {
  return (
    <header className="mx-auto max-w-7xl">
      <div className="panel flex flex-col gap-3 px-4 py-2.5 md:min-h-[52px] md:flex-row md:items-center md:justify-between md:py-2">
        {/* Left: Brand mark */}
        <div className="flex items-center justify-between gap-3 md:justify-start">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3E4452] bg-[#1B1E26] text-[#F1F5F9]">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-[#F1F5F9]">
                BriefReady
              </h1>
              <span className="hidden text-xs text-[#565D6D] lg:inline">
                Scope checker
              </span>
            </div>
          </div>

          {/* Mobile right controls */}
          <div className="flex items-center gap-1.5 md:hidden">
            {hasResult && !isInputMode && onOpenResolve && (
              <button
                type="button"
                onClick={onOpenResolve}
                aria-label="Resolve open items"
                className="btn-secondary !h-8 !px-2.5 text-xs"
              >
                <ListChecks className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                {openItemsCount > 0 && <span>{openItemsCount}</span>}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenHistory}
              aria-label="Local session history"
              className="btn-secondary !h-8 !px-2.5"
            >
              <History className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenInfo}
              aria-label="How BriefReady works"
              className="btn-secondary !h-8 !px-2.5"
            >
              <Info className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            {hasResult && (
              <button
                type="button"
                onClick={onToggleMode}
                className="btn-primary !h-8 !px-3 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                {isInputMode ? 'Back' : 'New'}
              </button>
            )}
          </div>
        </div>

        {/* Center: Global Privacy Shield Toggle */}
        <div className="flex items-center justify-between gap-2.5 border-t border-[#2A2E39] pt-2.5 md:justify-center md:border-t-0 md:pt-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8]">
            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>
              Hide personal info:{' '}
              <strong className={maskEnabled ? 'text-[#F1F5F9]' : 'text-[#565D6D]'}>
                {maskEnabled ? 'ON' : 'OFF'}
              </strong>
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={maskEnabled}
            aria-label="Hide personal info (emails, phone numbers, names, and places)"
            onClick={onToggleMask}
            className="relative flex h-[24px] w-[44px] shrink-0 items-center rounded-full border border-[#3E4452] bg-[#0B0C10] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6CA4F8]"
          >
            <span
              className="h-[18px] w-[18px] rounded-full transition-transform"
              style={{
                transform: maskEnabled ? 'translateX(20px)' : 'translateX(0px)',
                backgroundColor: maskEnabled ? '#F1F5F9' : '#565D6D',
              }}
            />
          </button>
        </div>

        {/* Desktop right controls */}
        <div className="hidden md:flex md:items-center md:gap-2">
          {hasResult && !isInputMode && onOpenResolve && (
            <button
              type="button"
              onClick={onOpenResolve}
              className="btn-secondary"
            >
              <ListChecks className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Resolve
              {openItemsCount > 0 && (
                <span
                  className="ml-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none"
                  style={{
                    backgroundColor: 'var(--tint-warning)',
                    color: 'var(--accent-warning)',
                  }}
                >
                  {openItemsCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenHistory}
            className="btn-secondary"
          >
            <History className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            History
          </button>
          <button
            type="button"
            onClick={onOpenInfo}
            className="btn-secondary"
          >
            <Info className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            How it works
          </button>
          {hasResult && (
            <button
              type="button"
              onClick={onToggleMode}
              className="btn-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              {isInputMode ? 'Back to review' : 'New review'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
