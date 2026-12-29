import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export type ModalIconTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconTone?: ModalIconTone;
  maxWidthClass?: string;
  ariaLabel?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  headerExtra?: React.ReactNode;
  bodyClassName?: string;
}

const TONE_STYLES: Record<ModalIconTone, React.CSSProperties> = {
  info: {
    borderColor: 'var(--border-info)',
    backgroundColor: 'var(--tint-info)',
    color: 'var(--accent-info)',
  },
  success: {
    borderColor: 'var(--border-success)',
    backgroundColor: 'var(--tint-success)',
    color: 'var(--accent-success)',
  },
  warning: {
    borderColor: 'var(--border-warning)',
    backgroundColor: 'var(--tint-warning)',
    color: 'var(--accent-warning)',
  },
  danger: {
    borderColor: 'var(--border-danger)',
    backgroundColor: 'var(--tint-danger)',
    color: 'var(--accent-danger)',
  },
  neutral: {
    borderColor: 'var(--border-strong)',
    backgroundColor: 'var(--bg-card)',
    color: 'var(--text-primary)',
  },
};

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  iconTone = 'neutral',
  maxWidthClass = 'max-w-xl',
  ariaLabel,
  footer,
  headerExtra,
  bodyClassName = 'space-y-4 overflow-y-auto p-5',
  children,
}: ModalShellProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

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
    if (first && !dialog?.contains(document.activeElement)) {
      first.focus();
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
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
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className={`panel animate-modal-in flex max-h-[88vh] w-full ${maxWidthClass} flex-col overflow-hidden shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                style={TONE_STYLES[iconTone]}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {title}
              </h2>
              {subtitle && (
                <p className="truncate text-[11px] text-[var(--text-muted)]">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="shrink-0 rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {headerExtra}

        <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/40 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
