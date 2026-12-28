import { useState } from 'react';
import { FileCode2, FileDown, GitCompare, X } from 'lucide-react';
import type { ScopeLockState } from '../types/brief';
import {
  downloadTextFile,
  exportChangeOrderPdf,
  formatChangeOrderHtml,
} from '../utils/exporters';

interface ChangeOrderModalProps {
  open: boolean;
  projectTitle: string;
  scopeLock: ScopeLockState;
  onClose: () => void;
  onExported?: (msg: string) => void;
}

export function ChangeOrderModal({
  open,
  projectTitle,
  scopeLock,
  onClose,
  onExported,
}: ChangeOrderModalProps) {
  const [newRequestText, setNewRequestText] = useState('');
  const [summary, setSummary] = useState('');
  const [costDelta, setCostDelta] = useState('');
  const [timelineDelta, setTimelineDelta] = useState('');

  if (!open) return null;

  const input = {
    projectTitle,
    v1LockHash: scopeLock.lockHash ?? 'LOCAL-LOCK',
    v1LockedAt: scopeLock.lockedAt ?? new Date().toISOString(),
    newRequestText: newRequestText.trim(),
    summary: summary.trim() || 'Additional scope requested after v1 Scope Lock.',
    costDelta: costDelta.trim() || 'To be quoted',
    timelineDelta: timelineDelta.trim() || 'To be confirmed',
  };

  const canExport = newRequestText.trim().length > 0;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Log scope change order"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-xl space-y-4 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--border-warning)',
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--accent-warning)',
              }}
            >
              <GitCompare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#e2e6ec]">
                Log Scope Change (v1 → v2)
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Locked v1 reference: <span className="font-mono">#{input.v1LockHash.slice(0, 8)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change order modal"
            className="rounded p-1 text-[var(--text-secondary)] hover:text-[#e2e6ec]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
              New Client Request (verbatim quote)
            </label>
            <textarea
              rows={3}
              value={newRequestText}
              onChange={(e) => setNewRequestText(e.target.value)}
              placeholder='e.g. "Can we also add Razorpay checkout and a mobile app?"'
              className="w-full rounded-[8px] border border-[#242834] bg-[#0d0f14] p-2.5 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#7a97bf] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
              Change Summary
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Briefly describe the added/changed scope"
              className="w-full rounded-[8px] border border-[#242834] bg-[#0d0f14] px-3 py-2 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#7a97bf] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                Cost Delta (optional)
              </label>
              <input
                type="text"
                value={costDelta}
                onChange={(e) => setCostDelta(e.target.value)}
                placeholder="e.g. +$450 or +₹15,000"
                className="w-full rounded-[8px] border border-[#242834] bg-[#0d0f14] px-3 py-2 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#7a97bf] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                Timeline Delta (optional)
              </label>
              <input
                type="text"
                value={timelineDelta}
                onChange={(e) => setTimelineDelta(e.target.value)}
                placeholder="e.g. +5 business days"
                className="w-full rounded-[8px] border border-[#242834] bg-[#0d0f14] px-3 py-2 text-xs text-[#e2e6ec] placeholder:text-[var(--text-muted)] focus:border-[#7a97bf] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={!canExport}
            onClick={() => {
              downloadTextFile(
                formatChangeOrderHtml(input),
                `change-order-${input.v1LockHash.slice(0, 8).toLowerCase()}.html`,
                'text/html;charset=utf-8',
              );
              onExported?.('Downloaded Change Order HTML');
            }}
            className="btn-secondary"
          >
            <FileCode2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Download HTML
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={() => {
              const ok = exportChangeOrderPdf(input);
              if (ok) onExported?.('Opened Change Order PDF print view');
            }}
            className="btn-primary"
          >
            <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export Change Order PDF
          </button>
        </div>
      </div>
    </div>
  );
}
