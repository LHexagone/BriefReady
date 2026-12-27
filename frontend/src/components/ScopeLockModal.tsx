import { useEffect, useState } from 'react';
import { AlertTriangle, Lock, X } from 'lucide-react';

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
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Scope lock warning"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-lg space-y-4 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--accent-warning)',
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--accent-warning)',
              }}
            >
              <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Unresolved Items Remaining
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {openItems.length} open item{openItems.length === 1 ? '' : 's'} remain before locking scope.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scope lock warning"
            className="rounded p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-[10px] border border-[#2A2E39] bg-[#0B0C10] p-3 text-xs text-[#94A3B8]">
          {openItems.map((item, idx) => (
            <li key={`${item}-${idx}`} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5C85B]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#F1F5F9]">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#3E4452] bg-[#0B0C10] accent-[#6EE7A0]"
          />
          <span>
            I acknowledge these remaining items as <strong>Open Assumptions</strong> and want to lock this brief for export.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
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
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            Lock Scope Anyway
          </button>
        </div>
      </div>
    </div>
  );
}
