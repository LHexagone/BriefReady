import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface ToastState {
  message: string;
  variant: 'success' | 'error';
}

interface ToastProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;
  const isError = toast.variant === 'error';

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 right-3 z-50 flex justify-center sm:bottom-5 sm:left-auto sm:right-5 sm:justify-end">
      <div
        role={isError ? 'alert' : 'status'}
        aria-live={isError ? 'assertive' : 'polite'}
        className="pointer-events-auto animate-toast-in flex max-w-full sm:max-w-md items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-medium text-[var(--text-primary)] shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-panel)',
          borderColor: isError ? 'var(--accent-danger)' : 'var(--border-strong)',
        }}
      >
        {isError ? (
          <AlertCircle
            className="h-4 w-4 shrink-0"
            strokeWidth={1.5}
            style={{ color: 'var(--accent-danger)' }}
            aria-hidden="true"
          />
        ) : (
          <CheckCircle2
            className="h-4 w-4 shrink-0"
            strokeWidth={1.5}
            style={{ color: 'var(--accent-success)' }}
            aria-hidden="true"
          />
        )}
        <span className="truncate">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-1 rounded-full p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
