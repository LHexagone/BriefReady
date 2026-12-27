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
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-up fixed bottom-5 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-medium text-[#e2e6ec] shadow-2xl"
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
        className="ml-1 rounded-full p-0.5 text-[var(--text-muted)] hover:text-[#e2e6ec]"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
