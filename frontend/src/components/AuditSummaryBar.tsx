import { CheckCircle2 } from 'lucide-react';
import type { AuditSummary } from '../types/brief';

interface AuditSummaryBarProps {
  summary: AuditSummary;
  missingFieldsCount: number;
  tensionCount: number;
}

export function AuditSummaryBar({
  summary,
  missingFieldsCount,
  tensionCount,
}: AuditSummaryBarProps) {
  const totalClaims = summary.verified_quotes_count + summary.filtered_claims_count;
  const verifyRate =
    totalClaims === 0
      ? 100
      : Math.round((summary.verified_quotes_count / totalClaims) * 100);

  return (
    <div
      aria-label="Quote verification audit summary"
      className="panel flex flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[#94A3B8]">
        <span className="font-mono tabular-nums">
          <strong className="font-semibold text-[#F1F5F9]">
            {summary.input_char_count.toLocaleString()}
          </strong>{' '}
          chars
        </span>
        <span className="text-[#2A2E39]" aria-hidden="true">•</span>
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <CheckCircle2
            className="h-3.5 w-3.5"
            strokeWidth={1.5}
            style={{ color: 'var(--accent-success)' }}
            aria-hidden="true"
          />
          <strong className="font-semibold text-[#F1F5F9]">
            {summary.verified_quotes_count}
          </strong>{' '}
          verified
        </span>
        {summary.filtered_claims_count > 0 && (
          <>
            <span className="text-[#2A2E39]" aria-hidden="true">•</span>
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
        <span className="text-[#2A2E39]" aria-hidden="true">•</span>
        <span className="font-mono tabular-nums">
          <strong className="font-semibold text-[#F1F5F9]">{missingFieldsCount}</strong>{' '}
          TBC
        </span>
        <span className="text-[#2A2E39]" aria-hidden="true">•</span>
        <span className="font-mono tabular-nums">
          <strong
            className="font-semibold"
            style={{ color: tensionCount > 0 ? 'var(--accent-danger)' : 'var(--text-primary)' }}
          >
            {tensionCount}
          </strong>{' '}
          risk{tensionCount === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex items-center gap-2.5 sm:w-40">
        <div
          className="h-[6px] flex-1 overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--tint-success)' }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${verifyRate}%`,
              backgroundColor: 'var(--accent-success)',
            }}
          />
        </div>
        <span
          className="font-mono text-[11px] font-medium tabular-nums"
          style={{ color: 'var(--accent-success)' }}
        >
          {verifyRate}%
        </span>
      </div>
    </div>
  );
}
