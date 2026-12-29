import { useEffect, useState } from 'react';
import { FileCode2, FileDown, GitCompare } from 'lucide-react';
import type { ChangeOrderRecord, ScopeLockState } from '../types/brief';
import {
  downloadTextFile,
  exportChangeOrderPdf,
  formatChangeOrderHtml,
} from '../utils/exporters';
import { ModalShell } from './ModalShell';

interface ChangeOrderModalProps {
  open: boolean;
  projectTitle: string;
  scopeLock: ScopeLockState;
  initialRequestText?: string;
  initialSummary?: string;
  initialCostDelta?: string;
  initialTimelineDelta?: string;
  onClose: () => void;
  onExported?: (msg: string) => void;
  onRecordChangeOrder?: (record: ChangeOrderRecord) => void;
}

export function ChangeOrderModal({
  open,
  projectTitle,
  scopeLock,
  initialRequestText,
  initialSummary,
  initialCostDelta,
  initialTimelineDelta,
  onClose,
  onExported,
  onRecordChangeOrder,
}: ChangeOrderModalProps) {
  const [newRequestText, setNewRequestText] = useState('');
  const [summary, setSummary] = useState('');
  const [costDelta, setCostDelta] = useState('');
  const [timelineDelta, setTimelineDelta] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialRequestText !== undefined) setNewRequestText(initialRequestText);
    if (initialSummary !== undefined) setSummary(initialSummary);
    if (initialCostDelta !== undefined) setCostDelta(initialCostDelta);
    if (initialTimelineDelta !== undefined) setTimelineDelta(initialTimelineDelta);
  }, [open, initialRequestText, initialSummary, initialCostDelta, initialTimelineDelta]);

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

  const recordNow = () => {
    onRecordChangeOrder?.({
      id: `co-${Date.now()}`,
      createdAt: new Date().toISOString(),
      v1LockHash: input.v1LockHash,
      newRequestText: input.newRequestText,
      summary: input.summary,
      costDelta: input.costDelta,
      timelineDelta: input.timelineDelta,
    });
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Log Scope Change (v1 → v2)"
      subtitle={`Locked v1 reference: #${input.v1LockHash.slice(0, 8)}`}
      icon={<GitCompare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="warning"
      maxWidthClass="max-w-xl"
      ariaLabel="Log scope change order"
      footer={
        <>
          {onRecordChangeOrder && (
            <button
              type="button"
              disabled={!canExport}
              onClick={() => {
                recordNow();
                onExported?.('Change Order logged to workspace');
                onClose();
              }}
              className="btn-secondary"
            >
              Save to Log
            </button>
          )}
          <button
            type="button"
            disabled={!canExport}
            onClick={() => {
              downloadTextFile(
                formatChangeOrderHtml(input),
                `change-order-${input.v1LockHash.slice(0, 8).toLowerCase()}.html`,
                'text/html;charset=utf-8',
              );
              recordNow();
              onExported?.('Downloaded Change Order HTML & logged change');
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
              if (ok) {
                recordNow();
                onExported?.('Opened Change Order PDF print view & logged change');
              }
            }}
            className="btn-primary"
          >
            <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export Change Order PDF
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label
            htmlFor="co-new-request"
            className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
          >
            New Client Request (verbatim quote)
          </label>
          <textarea
            id="co-new-request"
            rows={3}
            value={newRequestText}
            onChange={(e) => setNewRequestText(e.target.value)}
            placeholder='e.g. "Can we also add Razorpay checkout and a mobile app?"'
            className="input-field w-full p-2.5 text-xs"
          />
        </div>

        <div>
          <label
            htmlFor="co-summary"
            className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
          >
            Change Summary
          </label>
          <input
            id="co-summary"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Briefly describe the added/changed scope"
            className="input-field w-full px-3 py-2 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="co-cost-delta"
              className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
            >
              Cost Delta (optional)
            </label>
            <input
              id="co-cost-delta"
              type="text"
              value={costDelta}
              onChange={(e) => setCostDelta(e.target.value)}
              placeholder="e.g. +$450 or +₹15,000"
              className="input-field w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="co-timeline-delta"
              className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]"
            >
              Timeline Delta (optional)
            </label>
            <input
              id="co-timeline-delta"
              type="text"
              value={timelineDelta}
              onChange={(e) => setTimelineDelta(e.target.value)}
              placeholder="e.g. +5 business days"
              className="input-field w-full px-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
