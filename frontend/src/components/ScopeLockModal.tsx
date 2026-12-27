import { useEffect, useRef, useState } from 'react';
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
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      setAcknowledged(false);
      return;
    }

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const getFocusable = () =>
      dialog
        ? Array.from(
            dialog.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          )
        : [];

    const first = getFocusable()[0];
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previouslyFocusedRef.current?.focus();
    };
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
        ref={dialogRef}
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
              <h2 className="text-sm font-semibold text-[#e2e6ec]">
                Unresolved Items Remaining
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {openItems.length} open item{openItems.length === 1 ? '' : 's'} remain before locking scope.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scope lock warning"
            className="rounded p-1 text-[var(--text-secondary)] hover:text-[#e2e6ec]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-[10px] border border-[#242834] bg-[#0e1015] p-3 text-xs text-[var(--text-secondary)]">
          {openItems.map((item, idx) => (
            <li key={`${item}-${idx}`} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c9ab6b]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#e2e6ec]">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#363c4d] bg-[#0e1015] accent-[#6fa889]"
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
