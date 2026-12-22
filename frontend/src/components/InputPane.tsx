import { ArrowRight, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { SAMPLE_MESSAGES } from '../data/samples';
import { maskPII } from '../utils/piiMasker';

const MAX_CHARS = 10000;

interface InputPaneProps {
  rawText: string;
  onChangeRaw: (value: string) => void;
  maskEnabled: boolean;
  onToggleMask: () => void;
  isLoading: boolean;
  onAnalyze: () => void;
}

export function InputPane({
  rawText,
  onChangeRaw,
  maskEnabled,
  onToggleMask,
  isLoading,
  onAnalyze,
}: InputPaneProps) {
  const piiResult = maskPII(rawText);
  const totalMasked =
    piiResult.emailCount +
    piiResult.phoneCount +
    piiResult.nameCount +
    piiResult.locationCount;
  const displayText = maskEnabled ? piiResult.maskedText : rawText;

  const maskBreakdown = [
    piiResult.emailCount > 0 ? `${piiResult.emailCount} email${piiResult.emailCount > 1 ? 's' : ''}` : null,
    piiResult.phoneCount > 0 ? `${piiResult.phoneCount} phone${piiResult.phoneCount > 1 ? 's' : ''}` : null,
    piiResult.nameCount > 0 ? `${piiResult.nameCount} name${piiResult.nameCount > 1 ? 's' : ''}` : null,
    piiResult.locationCount > 0 ? `${piiResult.locationCount} place${piiResult.locationCount > 1 ? 's' : ''}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const charCount = displayText.length;
  const overLimit = charCount > MAX_CHARS;
  const isEmpty = rawText.trim().length === 0;

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!maskEnabled) return;
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    e.preventDefault();

    // If the textarea is empty or fully selected, store the full raw paste so
    // toggling "Hide contact info" off can reveal the original unmasked message.
    const el = e.currentTarget;
    const isReplacingAll =
      rawText.length === 0 || (el.selectionStart === 0 && el.selectionEnd === el.value.length);

    if (isReplacingAll) {
      onChangeRaw(pasted);
      return;
    }

    const before = el.value.slice(0, el.selectionStart);
    const after = el.value.slice(el.selectionEnd);
    onChangeRaw(before + pasted + after);
  };

  return (
    <section
      aria-label="Client message input"
      className="mx-auto max-w-4xl py-4 sm:py-8"
    >
      {/* Left-aligned, compact workbench header */}
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[#F1F5F9] sm:text-2xl">
          Paste a client message
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">
          Pull out confirmed facts, flag vague wording or timeline conflicts, and draft follow-up
          questions. Anything unstated stays <span className="text-[#F1F5F9]">To be confirmed</span>.
        </p>
      </div>

      <div className="panel overflow-hidden">
        {/* Privacy strip + @a_dark Toggle Switch */}
        <div
          className="flex flex-col gap-3 border-b border-[#2A2E39] px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 text-[#94A3B8]">
            <ShieldAlert
              className="h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--accent-warning)' }}
              aria-hidden="true"
            />
            <span>In-memory only. Skip passwords or sensitive personal details.</span>
          </div>

          <div className="flex items-center justify-between gap-2.5 sm:justify-end">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F1F5F9]">
              <EyeOff className="h-3.5 w-3.5 text-[#94A3B8]" strokeWidth={1.5} aria-hidden="true" />
              Hide personal info
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={maskEnabled}
              aria-label="Hide personal info (emails, phone numbers, names, and places)"
              onClick={onToggleMask}
              className="relative flex h-[24px] w-[44px] shrink-0 items-center rounded-full border border-[#3E4452] bg-[#0B0C10] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6CA4F8]"
            >
              <span
                className="h-[18px] w-[18px] rounded-full transition-transform"
                style={{
                  transform: maskEnabled ? 'translateX(20px)' : 'translateX(0px)',
                  backgroundColor: maskEnabled ? '#F1F5F9' : '#565D6D',
                }}
              />
            </button>
          </div>
        </div>

        {/* Sample message pills */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#2A2E39] px-4 py-2.5">
          <span className="text-[11px] font-medium text-[#565D6D]">Samples:</span>
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onChangeRaw(sample.text)}
              className="btn-secondary"
            >
              <span>{sample.label}</span>
            </button>
          ))}
        </div>

        {/* Textarea (masks emails & phones live on screen when toggle is ON) */}
        <div className="p-4">
          <label htmlFor="client-message-input" className="sr-only">
            Paste client message
          </label>
          <textarea
            id="client-message-input"
            value={displayText}
            onChange={(e) => onChangeRaw(e.target.value)}
            onPaste={handlePaste}
            rows={9}
            placeholder="Drop in an email, WhatsApp text, or Slack note from a client..."
            className="w-full resize-y rounded-[10px] border border-[#2A2E39] bg-[#1B1E26] p-3.5 text-sm leading-relaxed text-[#F1F5F9] placeholder:text-[#565D6D] focus:border-[#3E4452] focus:outline-none focus:ring-1 focus:ring-[#6CA4F8]"
          />

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className="font-mono tabular-nums"
                style={{
                  color: overLimit ? 'var(--accent-danger)' : 'var(--text-secondary)',
                }}
              >
                {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
              </span>
              {maskEnabled && totalMasked > 0 && (
                <span
                  title={`Redacted: ${maskBreakdown}`}
                  className="inline-flex h-[22px] items-center rounded-full border px-2 font-mono text-[11px] font-medium tabular-nums"
                  style={{
                    color: 'var(--accent-info)',
                    borderColor: 'var(--accent-info)',
                    backgroundColor: 'var(--tint-info)',
                  }}
                >
                  {totalMasked} hidden ({maskBreakdown})
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={isLoading || isEmpty || overLimit}
              className="btn-primary w-full sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                  Checking quotes...
                </>
              ) : (
                <>
                  Review brief
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
