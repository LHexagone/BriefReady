import { useEffect, useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface ScopeLockModalProps {
  open: boolean;
  openItems: string[];
  onClose: () => void;
  onGoResolve: () => void;
  onConfirmLock: (acknowledgedAssumptions: string[]) => void;
}

export function ScopeLockModal({
  open,
  openItems,
  onClose,
  onGoResolve,
  onConfirmLock,
}: ScopeLockModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (!open) setAcknowledged(false);
  }, [open]);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Unresolved Items Remaining"
      subtitle={`${openItems.length} open item${openItems.length === 1 ? '' : 's'} remain before locking scope.`}
      icon={<AlertTriangle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
      iconTone="warning"
      maxWidthClass="max-w-lg"
      ariaLabel="Scope lock warning"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              setAcknowledged(false);
              onGoResolve();
            }}
            className="btn-secondary"
          >
            Go Resolve Open Items
          </button>
          <button
            type="button"
            disabled={!acknowledged}
            onClick={() => {
              setAcknowledged(false);
              onConfirmLock(openItems);
            }}
            className="btn-primary"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            Lock Scope Anyway
          </button>
        </>
      }
    >
      <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs text-[var(--text-secondary)]">
        {openItems.map((item, idx) => (
          <li key={`${item}-${idx}`} className="flex items-start gap-2">
            <span
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: 'var(--accent-warning)' }}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-inset)] accent-[#6fa889]"
        />
        <span>
          I acknowledge these remaining items as <strong>Open Assumptions</strong> and want to lock this brief for export.
        </span>
      </label>
    </ModalShell>
  );
}
