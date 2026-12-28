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
  vagueTermsCount?: number;
  openP0Count?: number;
  openItemsCount: number;
  scopeLock: ScopeLockState;
  openExportSignal?: number;
  hasMaskedPii?: boolean;
  unmaskOnExport?: boolean;
  onToggleUnmaskOnExport?: () => void;
  onOpenResolve: () => void;
  onRequestLockScope: () => void;
  onUnlockScope: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onExportHtml: () => void;
  onExportWordDoc?: () => void;
  onExportCsv?: () => void;
  onExportIcs?: () => void;
  onExportJson?: () => void;
  onOpenChangeOrder?: () => void;
  onCopyMarkdown: () => void;
}

export function AuditSummaryBar({
  projectTitle,
  summary,
  missingFieldsCount,
  tensionCount,
  vagueTermsCount = 0,
  openP0Count = 0,
  openItemsCount,
  scopeLock,
  openExportSignal = 0,
  hasMaskedPii = false,
  unmaskOnExport = false,
  onToggleUnmaskOnExport,
  onOpenResolve,
  onRequestLockScope,
  onUnlockScope,
  onExportPdf,
  onExportMarkdown,
  onExportHtml,
  onExportWordDoc,
  onExportCsv,
  onExportIcs,
  onExportJson,
  onOpenChangeOrder,
  onCopyMarkdown,
}: AuditSummaryBarProps) {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showScoreDetail, setShowScoreDetail] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openExportSignal > 0) {
      setShowExportMenu(true);
      barRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [openExportSignal]);

  const totalRisksCount = tensionCount + vagueTermsCount;

  // Deterministic Scope Readiness Score (0–100) with transparent point deductions
  const deductions: Array<{ label: string; points: number }> = [];
  if (tensionCount > 0) {
    deductions.push({
      label: `${tensionCount} open tension${tensionCount === 1 ? '' : 's'}`,
      points: tensionCount * 12,
    });
  }
  if (openP0Count > 0) {
    deductions.push({
      label: `${openP0Count} unresolved P0 question${openP0Count === 1 ? '' : 's'}`,
      points: openP0Count * 10,
    });
  }
  if (missingFieldsCount > 0) {
    deductions.push({
      label: `${missingFieldsCount} TBC field${missingFieldsCount === 1 ? '' : 's'}`,
      points: missingFieldsCount * 8,
    });
  }
  if (vagueTermsCount > 0) {
    deductions.push({
      label: `${vagueTermsCount} vague term${vagueTermsCount === 1 ? '' : 's'}`,
      points: vagueTermsCount * 4,
    });
  }
  const totalDeduction = deductions.reduce((acc, d) => acc + d.points, 0);
  const readinessScore = Math.max(0, Math.min(100, 100 - totalDeduction));

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - readinessScore / 100);

  const statusColor =
    readinessScore >= 80
      ? 'var(--accent-success)'
      : readinessScore >= 50
        ? 'var(--accent-warning)'
        : 'var(--accent-danger)';

  const StatusIcon =
    totalRisksCount > 0
      ? AlertTriangle
      : missingFieldsCount > 0
        ? HelpCircle
        : CheckCircle2;

  const cleanTitle =
    projectTitle.trim() && projectTitle.trim().toLowerCase() !== 'to be confirmed'
      ? projectTitle.trim()
      : 'Project Scope Brief';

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
      {/* Left: Visual Scope Readiness Ring + Project title + Audit telemetry */}
      <div className="flex min-w-0 items-center gap-3">
        {/* Visual Anchor: SVG Scope Readiness Ring (0-100) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowScoreDetail((v) => !v)}
            title="Click to see Scope Readiness Score breakdown"
            aria-label={`Scope Readiness Score ${readinessScore} out of 100`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf]"
          >
            <svg className="h-11 w-11 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
              <circle
                cx="18"
                cy="18"
                r={ringRadius}
                fill="none"
                stroke="#242834"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r={ringRadius}
                fill="none"
                stroke={statusColor}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span
              className="absolute font-mono text-[11px] font-bold tabular-nums"
              style={{ color: statusColor }}
            >
              {readinessScore}
            </span>
          </button>

          {showScoreDetail && (
            <div
              className="animate-fade-in absolute left-0 top-12 z-30 w-64 rounded-[10px] border border-[#363c4d] bg-[#14171e] p-3 text-[11px] shadow-2xl"
              role="dialog"
              aria-label="Scope readiness breakdown"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-semibold text-[#e2e6ec]">Scope Readiness</span>
                <span className="font-mono font-bold" style={{ color: statusColor }}>
                  {readinessScore}/100
                </span>
              </div>
              {deductions.length === 0 ? (
                <p className="text-[#6fa889]">All checks clear — ready to lock scope.</p>
              ) : (
                <ul className="space-y-1 text-[var(--text-secondary)]">
                  {deductions.map((d) => (
                    <li key={d.label} className="flex items-center justify-between gap-2">
                      <span>{d.label}</span>
                      <span className="font-mono text-[#c47a78]">-{d.points}</span>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => setShowScoreDetail(false)}
                className="mt-2 text-[10px] text-[var(--text-muted)] underline hover:text-[#e2e6ec]"
              >
                Close
              </button>
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-1">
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
                {scopeLock.lockHash && (
                  <span className="ml-0.5 font-mono text-[9px] opacity-80">
                    #{scopeLock.lockHash.slice(0, 8)}
                  </span>
                )}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#8b95a5]">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <StatusIcon
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                style={{ color: statusColor }}
                aria-hidden="true"
              />
              <strong className="font-semibold text-[#e2e6ec]">
                {summary.verified_quotes_count}
              </strong>{' '}
              verified
            </span>

            <span className="text-[#2a2f3d]" aria-hidden="true">•</span>

            <span
              className="font-mono tabular-nums"
              title={`${tensionCount} contradiction${tensionCount === 1 ? '' : 's'} + ${vagueTermsCount} vague term${vagueTermsCount === 1 ? '' : 's'}`}
            >
              <strong
                className="font-semibold"
                style={{
                  color: totalRisksCount > 0 ? 'var(--accent-danger)' : 'var(--text-primary)',
                }}
              >
                {totalRisksCount}
              </strong>{' '}
              risk{totalRisksCount === 1 ? '' : 's'}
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
          <>
            {onOpenChangeOrder && (
              <button
                type="button"
                onClick={onOpenChangeOrder}
                className="btn-secondary h-[34px] px-3 text-xs"
              >
                Change Order
              </button>
            )}
            <button
              type="button"
              onClick={onUnlockScope}
              className="btn-secondary h-[34px] px-3.5 text-xs"
            >
              <Unlock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Unlock
            </button>
          </>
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
              {onExportWordDoc && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportWordDoc();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#e2e6ec] transition hover:bg-[#1e222c]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
                  Download Word (.doc)
                </button>
              )}
              {onExportCsv && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportCsv();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs text-[#e2e6ec] transition hover:bg-[#1e222c]"
                >
                  <ListChecks className="h-3.5 w-3.5 text-[#6fa889]" strokeWidth={1.75} aria-hidden="true" />
                  Deliverables CSV (.csv)
                </button>
              )}
              {onExportIcs && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportIcs();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs text-[#e2e6ec] transition hover:bg-[#1e222c]"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#c9ab6b]" strokeWidth={1.75} aria-hidden="true" />
                  Milestones (.ics)
                </button>
              )}
              {onExportJson && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    onExportJson();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs text-[#e2e6ec] transition hover:bg-[#1e222c]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[#8b95a5]" strokeWidth={1.75} aria-hidden="true" />
                  Backup (.briefready.json)
                </button>
              )}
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
              {hasMaskedPii && onToggleUnmaskOnExport && (
                <>
                  <div className="my-1 border-t border-[#242834]" />
                  <label className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:bg-[#1e222c]">
                    <input
                      type="checkbox"
                      checked={unmaskOnExport}
                      onChange={onToggleUnmaskOnExport}
                      className="h-3.5 w-3.5 rounded border-[#363c4d] bg-[#0e1015] accent-[#6fa889]"
                    />
                    <span>Unmask PII on export (local)</span>
                  </label>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
