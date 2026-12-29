import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  GitCompare,
  HelpCircle,
  Link2,
  ListChecks,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useDismissiblePopover } from '../hooks/useDismissiblePopover';
import type { AuditSummary, ScopeLockState } from '../types/brief';
import {
  computeAmbiguityExposure,
  loadRateConfig,
  saveRateConfig,
  type AmbiguityRateConfig,
  type CurrencyCode,
} from '../utils/ambiguityCost';

interface AuditSummaryBarProps {
  projectTitle: string;
  summary: AuditSummary;
  missingFieldsCount: number;
  tensionCount: number;
  vagueTermsCount?: number;
  openP0Count?: number;
  openItemsCount: number;
  scopeLock: ScopeLockState;
  onOpenResolve: () => void;
  onRequestLockScope: () => void;
  onUnlockScope: () => void;
  onOpenExportHub: () => void;
  onOpenScopeCreep?: () => void;
  onShareApproveLink?: () => void;
  onOpenHashVerifier?: () => void;
  onOpenChangeOrder?: () => void;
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
  onOpenResolve,
  onRequestLockScope,
  onUnlockScope,
  onOpenExportHub,
  onOpenScopeCreep,
  onShareApproveLink,
  onOpenHashVerifier,
  onOpenChangeOrder,
}: AuditSummaryBarProps) {
  const [showGuardMenu, setShowGuardMenu] = useState(false);
  const [showScoreDetail, setShowScoreDetail] = useState(false);
  const [showRatePopover, setShowRatePopover] = useState(false);
  const [rateConfig, setRateConfig] = useState<AmbiguityRateConfig>(() => loadRateConfig());
  const guardMenuRef = useRef<HTMLDivElement | null>(null);
  const scoreRef = useRef<HTMLDivElement | null>(null);
  const rateRef = useRef<HTMLDivElement | null>(null);
  const scoreLeaveTimerRef = useRef<number | null>(null);

  const clearScoreLeaveTimer = useCallback(() => {
    if (scoreLeaveTimerRef.current !== null) {
      window.clearTimeout(scoreLeaveTimerRef.current);
      scoreLeaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearScoreLeaveTimer();
  }, [clearScoreLeaveTimer]);

  useEffect(() => {
    if (!showScoreDetail) return;
    const autoClose = window.setTimeout(() => {
      setShowScoreDetail(false);
    }, 5000);
    return () => window.clearTimeout(autoClose);
  }, [showScoreDetail]);

  const totalRisksCount = tensionCount + vagueTermsCount;

  const exposure = useMemo(
    () =>
      computeAmbiguityExposure({
        missingFieldsCount,
        tensionCount,
        vagueTermsCount,
        openP0Count,
        config: rateConfig,
      }),
    [missingFieldsCount, tensionCount, vagueTermsCount, openP0Count, rateConfig],
  );

  const updateRateConfig = (patch: Partial<AmbiguityRateConfig>) => {
    setRateConfig((prev) => {
      const next = { ...prev, ...patch };
      saveRateConfig(next);
      return next;
    });
  };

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

  const closeGuardMenu = useCallback(() => setShowGuardMenu(false), []);
  const closeScoreDetail = useCallback(() => setShowScoreDetail(false), []);
  const closeRatePopover = useCallback(() => setShowRatePopover(false), []);
  useDismissiblePopover(showGuardMenu, guardMenuRef, closeGuardMenu);
  useDismissiblePopover(showScoreDetail, scoreRef, closeScoreDetail);
  useDismissiblePopover(showRatePopover, rateRef, closeRatePopover);

  const approval = scopeLock.clientApproval;

  return (
    <div
      aria-label="Workspace summary and actions"
      className="panel flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Left: Visual Scope Readiness Ring + Project title + Audit telemetry */}
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="relative shrink-0"
          ref={scoreRef}
          onMouseEnter={() => {
            clearScoreLeaveTimer();
            setShowScoreDetail(true);
          }}
          onMouseLeave={() => {
            clearScoreLeaveTimer();
            scoreLeaveTimerRef.current = window.setTimeout(() => {
              setShowScoreDetail(false);
            }, 220);
          }}
        >
          <button
            type="button"
            onClick={() => setShowScoreDetail((v) => !v)}
            title="Click to see Scope Readiness Score breakdown"
            aria-label={`Scope Readiness Score ${readinessScore} out of 100`}
            className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)]"
          >
            <svg className="h-11 w-11 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
              <circle
                cx="18"
                cy="18"
                r={ringRadius}
                fill="none"
                stroke="var(--border-subtle)"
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
              className="animate-fade-in absolute left-0 top-12 z-30 w-64 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 text-[11px] shadow-2xl"
              role="dialog"
              aria-label="Scope readiness breakdown"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-semibold text-[var(--text-primary)]">Scope Readiness</span>
                <span className="font-mono font-bold" style={{ color: statusColor }}>
                  {readinessScore}/100
                </span>
              </div>
              {deductions.length === 0 ? (
                <p style={{ color: 'var(--accent-success)' }}>
                  All checks clear — ready to lock scope.
                </p>
              ) : (
                <ul className="space-y-1 text-[var(--text-secondary)]">
                  {deductions.map((d) => (
                    <li key={d.label} className="flex items-center justify-between gap-2">
                      <span>{d.label}</span>
                      <span className="font-mono" style={{ color: 'var(--accent-danger)' }}>
                        -{d.points}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)] sm:text-base">
              {cleanTitle}
            </h1>
            {scopeLock.locked && (
              <span
                className="inline-flex h-[20px] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold"
                style={{
                  borderColor: 'var(--border-success)',
                  backgroundColor: 'var(--tint-success)',
                  color: 'var(--accent-success)',
                }}
              >
                <Lock className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                Scope-Locked
                {scopeLock.lockHash && (
                  <span className="ml-0.5 font-mono text-[9px] opacity-85">
                    #{scopeLock.lockHash.slice(0, 8)}
                  </span>
                )}
              </span>
            )}
            {approval && (
              <span
                title={`Client sign-off by ${approval.approvedBy}${approval.approvedEmail ? ` (${approval.approvedEmail})` : ''} at ${approval.approvedAt}`}
                className="inline-flex h-[20px] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold"
                style={{
                  borderColor: 'var(--border-info)',
                  backgroundColor: 'var(--tint-info)',
                  color: 'var(--accent-info)',
                }}
              >
                <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={2} aria-hidden="true" />
                Signed by {approval.approvedBy}
                <span className="ml-0.5 font-mono text-[9px] opacity-85">
                  #{approval.receiptHash.slice(0, 8)}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <StatusIcon
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                style={{ color: statusColor }}
                aria-hidden="true"
              />
              <strong className="font-semibold text-[var(--text-primary)]">
                {summary.verified_quotes_count}
              </strong>{' '}
              verified
            </span>

            <span className="text-[var(--border-strong)]" aria-hidden="true">•</span>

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

            <span className="text-[var(--border-strong)]" aria-hidden="true">•</span>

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
                <span className="text-[var(--border-strong)]" aria-hidden="true">•</span>
                <span className="font-mono tabular-nums">
                  <strong className="font-semibold" style={{ color: 'var(--accent-ai)' }}>
                    {summary.filtered_claims_count}
                  </strong>{' '}
                  filtered
                </span>
              </>
            )}

            <span className="text-[var(--border-strong)]" aria-hidden="true">•</span>

            <span className="font-mono tabular-nums text-[var(--text-muted)]">
              {summary.input_char_count.toLocaleString()} chars
            </span>

            <span className="text-[var(--border-strong)]" aria-hidden="true">•</span>

            <div className="relative inline-block" ref={rateRef}>
              <button
                type="button"
                onClick={() => setShowRatePopover((v) => !v)}
                title="Click to adjust hourly rate & currency for Ambiguity Exposure"
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums transition hover:brightness-110"
                style={{
                  borderColor:
                    exposure.maxHours > 0 ? 'var(--border-warning)' : 'var(--border-success)',
                  backgroundColor:
                    exposure.maxHours > 0 ? 'var(--tint-warning)' : 'var(--tint-success)',
                  color:
                    exposure.maxHours > 0 ? 'var(--accent-warning)' : 'var(--accent-success)',
                }}
              >
                Exposure: {exposure.formattedHours}
                {exposure.maxHours > 0 ? ` (${exposure.formattedCost})` : ''}
              </button>

              {showRatePopover && (
                <div
                  role="dialog"
                  aria-label="Ambiguity Cost Settings"
                  className="animate-fade-in absolute left-0 top-7 z-30 w-60 space-y-2.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 text-[11px] shadow-2xl"
                >
                  <p className="font-semibold text-[var(--text-primary)]">Ambiguity Cost Meter</p>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Currency"
                      value={rateConfig.currency}
                      onChange={(e) =>
                        updateRateConfig({ currency: e.target.value as CurrencyCode })
                      }
                      className="input-field px-2 py-1 text-[11px]"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="INR">INR (₹)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      aria-label="Hourly rate"
                      value={rateConfig.hourlyRate}
                      onChange={(e) =>
                        updateRateConfig({ hourlyRate: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="input-field w-full px-2 py-1 font-mono text-[11px]"
                    />
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Rate saved locally in browser. Drops as tensions, P0s, TBCs, and vague terms resolve.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Streamlined Primary Actions (3-4 max) */}
      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
        {scopeLock.locked ? (
          <>
            <div className="relative" ref={guardMenuRef}>
              <button
                type="button"
                onClick={() => setShowGuardMenu((v) => !v)}
                aria-expanded={showGuardMenu}
                aria-haspopup="menu"
                className="btn-secondary h-[34px] px-3.5 text-xs"
              >
                <ShieldAlert
                  className="h-3.5 w-3.5"
                  style={{ color: 'var(--accent-warning)' }}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Scope Guard
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showGuardMenu ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {showGuardMenu && (
                <div
                  role="menu"
                  aria-label="Post-lock Scope Guard actions"
                  className="animate-fade-in absolute right-0 top-[42px] z-30 w-60 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-panel)] p-1.5 shadow-2xl"
                >
                  {onOpenScopeCreep && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowGuardMenu(false);
                        onOpenScopeCreep();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-card-hover)]"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-warning)' }} strokeWidth={1.75} aria-hidden="true" />
                      Paste-to-Check Scope Creep
                    </button>
                  )}
                  {onOpenChangeOrder && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowGuardMenu(false);
                        onOpenChangeOrder();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-card-hover)]"
                    >
                      <GitCompare className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} aria-hidden="true" />
                      Log Change Order (v1 → v2)
                    </button>
                  )}
                  {onShareApproveLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowGuardMenu(false);
                        onShareApproveLink();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-card-hover)]"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-success)' }} strokeWidth={1.75} aria-hidden="true" />
                      Copy Client Sign-Off Link
                    </button>
                  )}
                  {onOpenHashVerifier && (
                    <>
                      <div className="my-1 border-t border-[var(--border-subtle)]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowGuardMenu(false);
                          onOpenHashVerifier();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-xs text-[var(--text-secondary)] transition hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-success)' }} strokeWidth={1.75} aria-hidden="true" />
                        Verify Brief Hash (Offline)
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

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
          <>
            <button
              type="button"
              onClick={onOpenResolve}
              className="btn-secondary h-[34px] px-3.5 text-xs"
              style={
                openItemsCount > 0
                  ? {
                      borderColor: 'var(--border-warning)',
                      color: 'var(--text-primary)',
                    }
                  : undefined
              }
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

            <button
              type="button"
              onClick={onRequestLockScope}
              className="btn-secondary h-[34px] px-3.5 text-xs"
              style={
                openItemsCount === 0
                  ? {
                      borderColor: 'var(--border-success)',
                      backgroundColor: 'var(--tint-success)',
                      color: 'var(--accent-success)',
                    }
                  : undefined
              }
            >
              <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Lock Scope
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onOpenExportHub}
          className="btn-primary h-[34px] px-4 text-xs"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Export &amp; Ship
        </button>
      </div>
    </div>
  );
}
