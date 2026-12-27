import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileDown,
  FileText,
  HelpCircle,
  ListChecks,
  Lock,
  Unlock,
} from 'lucide-react';
import type { AuditSummary, ScopeLockState } from '../types/brief';

interface AuditSummaryBarProps {
  projectTitle: string;
  summary: AuditSummary;
  missingFieldsCount: number;
  tensionCount: number;
  openItemsCount: number;
  scopeLock: ScopeLockState;
  openExportSignal?: number;
  onOpenResolve: () => void;
  onRequestLockScope: () => void;
  onUnlockScope: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onExportHtml: () => void;
  onCopyMarkdown: () => void;
}

export function AuditSummaryBar({
  projectTitle,
  summary,
  missingFieldsCount,
  tensionCount,
  openItemsCount,
  scopeLock,
  openExportSignal = 0,
  onOpenResolve,
  onRequestLockScope,
  onUnlockScope,
  onExportPdf,
  onExportMarkdown,
  onExportHtml,
  onCopyMarkdown,
}: AuditSummaryBarProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openExportSignal > 0) {
      setShowExportMenu(true);
      barRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [openExportSignal]);

  const totalClaims = summary.verified_quotes_count + summary.filtered_claims_count;
  const verifyRate =
    totalClaims === 0
      ? 100
      : Math.round((summary.verified_quotes_count / totalClaims) * 100);

  const readinessTotal =
    summary.verified_quotes_count + missingFieldsCount + tensionCount;
  const verifiedPct =
    readinessTotal === 0 ? 100 : (summary.verified_quotes_count / readinessTotal) * 100;
  const tbcPct =
    readinessTotal === 0 ? 0 : (missingFieldsCount / readinessTotal) * 100;
  const riskPct =
    readinessTotal === 0 ? 0 : (tensionCount / readinessTotal) * 100;
  const readinessScore = Math.round(verifiedPct);

  const statusColor =
    tensionCount > 0
      ? 'var(--accent-danger)'
      : missingFieldsCount > 0
        ? 'var(--accent-warning)'
        : 'var(--accent-success)';

  const StatusIcon =
    tensionCount > 0
      ? AlertTriangle
      : missingFieldsCount > 0
        ? HelpCircle
        : CheckCircle2;

  const cleanTitle =
    projectTitle.trim() && projectTitle.trim().toLowerCase() !== 'to be confirmed'
      ? projectTitle.trim()
      : 'Untitled Project Brief';

  useEffect(() => {
    if (!showExportMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowExportMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showExportMenu]);

  return (
    <div
      ref={barRef}
      aria-label="Workspace summary and actions"
      className="panel flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Left: Project title + Audit telemetry */}
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="truncate text-sm font-semibold tracking-tight text-[#e2e6ec] sm:text-base">
            {cleanTitle}
          </h1>
          {scopeLock.locked && (
            <span
              className="inline-flex h-[20px] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold"
              style={{
                borderColor: 'rgba(111, 168, 137, 0.4)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              <Lock className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
              Scope-Locked
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[#8b95a5]">
          {/* Brief readiness multi-segment bar (verified + TBC + risks) */}
          <span
            className="inline-flex items-center gap-1.5 font-mono tabular-nums"
            title={`Brief readiness: ${readinessScore}% (${summary.verified_quotes_count} verified, ${missingFieldsCount} TBC, ${tensionCount} open risk${tensionCount === 1 ? '' : 's'}) · Quote verification: ${verifyRate}%`}
          >
            <StatusIcon
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={1.75}
              style={{ color: statusColor }}
              aria-hidden="true"
            />
            <strong className="font-semibold text-[#e2e6ec]">
              {summary.verified_quotes_count}
            </strong>
            <span>verified</span>
            <span
              className="ml-0.5 flex h-[6px] w-20 overflow-hidden rounded-full bg-[#242834]"
              aria-hidden="true"
            >
              {verifiedPct > 0 && (
                <span
                  className="h-full transition-all"
                  style={{
                    width: `${verifiedPct}%`,
                    backgroundColor: 'var(--accent-success)',
                  }}
                />
              )}
              {tbcPct > 0 && (
                <span
                  className="h-full transition-all"
                  style={{
                    width: `${tbcPct}%`,
                    backgroundColor: 'var(--accent-warning)',
                  }}
                />
              )}
              {riskPct > 0 && (
                <span
                  className="h-full transition-all"
                  style={{
                    width: `${riskPct}%`,
                    backgroundColor: 'var(--accent-danger)',
                  }}
                />
              )}
            </span>
            <span style={{ color: statusColor }}>{readinessScore}%</span>
          </span>

          <span className="text-[#2a2f3d]" aria-hidden="true">•</span>

          <span className="font-mono tabular-nums">
            <strong
              className="font-semibold"
              style={{
                color: tensionCount > 0 ? 'var(--accent-danger)' : 'var(--text-primary)',
              }}
            >
              {tensionCount}
            </strong>{' '}
            risk{tensionCount === 1 ? '' : 's'}
          </span>

          <span className="text-[#2a2f3d]" aria-hidden="true">•</span>

          <span className="font-mono tabular-nums">
            <strong
              className="font-semibold"
              style={{
                color: missingFieldsCount > 0 ? 'var(--accent-warning)' : 'var(--text-primary)',
              }}
            >
              {missingFieldsCount}
            </strong>{' '}
            TBC
          </span>

          {summary.filtered_claims_count > 0 && (
            <>
              <span className="text-[#2a2f3d]" aria-hidden="true">•</span>
              <span className="font-mono tabular-nums">
                <strong
                  className="font-semibold"
                  style={{ color: 'var(--accent-ai)' }}
                >
                  {summary.filtered_claims_count}
                </strong>{' '}
                filtered
              </span>
            </>
          )}

          <span className="text-[#2a2f3d]" aria-hidden="true">•</span>

          <span className="font-mono tabular-nums text-[var(--text-muted)]">
            {summary.input_char_count.toLocaleString()} chars
          </span>
        </div>
      </div>

      {/* Right: Primary Workspace Actions */}
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
        <button
          type="button"
          onClick={onOpenResolve}
          className="btn-secondary h-[34px] px-3.5 text-xs"
        >
          <ListChecks className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Resolve
          {openItemsCount > 0 && (
            <span
              className="ml-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tabular-nums"
              style={{
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--accent-warning)',
              }}
            >
              {openItemsCount}
            </span>
          )}
        </button>

        {scopeLock.locked ? (
          <button
            type="button"
            onClick={onUnlockScope}
            className="btn-secondary h-[34px] px-3.5 text-xs"
          >
            <Unlock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Unlock
          </button>
        ) : (
          <button
            type="button"
            onClick={onRequestLockScope}
            className="btn-secondary h-[34px] px-3.5 text-xs"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Lock Scope
          </button>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowExportMenu((v) => !v)}
            aria-expanded={showExportMenu}
            aria-haspopup="menu"
            className="btn-primary h-[34px] px-4 text-xs"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showExportMenu ? 'rotate-180' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {showExportMenu && (
            <div
              className="animate-fade-in absolute right-0 top-[42px] z-30 w-56 rounded-[12px] border border-[#363c4d] bg-[#14171e] p-1.5 shadow-2xl"
              role="menu"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowExportMenu(false);
                  onExportPdf();
                }}
                className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#e2e6ec] transition hover:bg-[#1e222c]"
              >
                <FileDown className="h-3.5 w-3.5 text-[#6fa889]" strokeWidth={1.75} aria-hidden="true" />
                Download PDF Brief
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowExportMenu(false);
                  onExportMarkdown();
                }}
                className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#e2e6ec] transition hover:bg-[#1e222c]"
              >
                <FileText className="h-3.5 w-3.5 text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
                Download Markdown (.md)
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowExportMenu(false);
                  onExportHtml();
                }}
                className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#e2e6ec] transition hover:bg-[#1e222c]"
              >
                <FileCode2 className="h-3.5 w-3.5 text-[#9988b8]" strokeWidth={1.75} aria-hidden="true" />
                Download HTML (.html)
              </button>
              <div className="my-1 border-t border-[#242834]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowExportMenu(false);
                  onCopyMarkdown();
                }}
                className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs text-[#8b95a5] transition hover:bg-[#1e222c] hover:text-[#e2e6ec]"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Copy Markdown
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
