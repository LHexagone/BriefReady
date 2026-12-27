import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  EyeOff,
  FileText,
  Loader2,
  MessageSquareText,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_MESSAGES } from '../data/samples';
import { maskPII } from '../utils/piiMasker';

const MAX_TEXT_CHARS = 10000;
const MAX_UPLOAD_CHARS = 25000;
const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt'];

function detectThreadMode(text: string): boolean {
  const lines = text.split(/\r?\n/);
  let wa = 0;
  let email = 0;
  let speaker = 0;
  for (const line of lines) {
    const s = line.trim();
    if (/^\[?\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}/.test(s)) wa += 1;
    if (/^(?:From:|On\s+.+wrote:)/i.test(s)) email += 1;
    if (/^[A-Z][A-Za-z0-9 .'\-]{0,28}:\s+\S/.test(s)) speaker += 1;
  }
  return wa >= 2 || email >= 2 || speaker >= 2;
}

export function validateUploadFiles(
  incoming: File[],
  existingCount: number,
): { accepted: File[]; error: string | null } {
  const accepted: File[] = [];
  for (const file of incoming) {
    if (existingCount + accepted.length >= MAX_FILES) {
      return {
        accepted,
        error: `You can upload at most ${MAX_FILES} files per review.`,
      };
    }
    const lower = file.name.toLowerCase();
    const okExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!okExt) {
      return {
        accepted,
        error: `Unsupported file type '${file.name}'. Please upload .pdf, .docx, or .txt files only.`,
      };
    }
    if (file.size === 0) {
      return {
        accepted,
        error: `'${file.name}' is empty. Please choose a file containing text.`,
      };
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return {
        accepted,
        error: `'${file.name}' exceeds the 5 MB per-file size limit.`,
      };
    }
    accepted.push(file);
  }
  return { accepted, error: null };
}

interface InputPaneProps {
  rawText: string;
  onChangeRaw: (value: string) => void;
  files: File[];
  onChangeFiles: (files: File[]) => void;
  onSelectSampleId?: (sampleId: string) => void;
  maskEnabled: boolean;
  onToggleMask: () => void;
  isLoading: boolean;
  slowLoading?: boolean;
  onAnalyze: () => void;
}

export function InputPane({
  rawText,
  onChangeRaw,
  files,
  onChangeFiles,
  onSelectSampleId,
  maskEnabled,
  onToggleMask,
  isLoading,
  slowLoading = false,
  onAnalyze,
}: InputPaneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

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

  const isMultiMode = files.length > 0 || detectThreadMode(rawText);
  const charLimit = files.length > 0 ? MAX_UPLOAD_CHARS : MAX_TEXT_CHARS;
  const charCount = displayText.length;
  const overLimit = charCount > charLimit;
  const isEmpty = rawText.trim().length === 0 && files.length === 0;

  const addFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const { accepted, error } = validateUploadFiles(Array.from(list), files.length);
    setFileError(error);
    if (accepted.length > 0) {
      onChangeFiles([...files, ...accepted]);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!maskEnabled) return;
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    e.preventDefault();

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
      aria-label="Client message and document input"
      className="mx-auto max-w-4xl py-4 sm:py-6"
    >
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-xl font-semibold tracking-tight text-[#F1F5F9] sm:text-2xl">
            Paste a client thread or upload documents
          </h2>
          {isMultiMode && (
            <span
              className="inline-flex h-[22px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--accent-info)',
                backgroundColor: 'var(--tint-info)',
                color: 'var(--accent-info)',
              }}
            >
              <MessageSquareText className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
              Multi-Message Thread
            </span>
          )}
        </div>
        <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">
          Pull out verified facts, flag vague wording or cross-message contradictions, and draft
          follow-up questions. Anything unstated stays{' '}
          <span className="text-[#F1F5F9]">To be confirmed</span>.
        </p>
      </div>

      <div className="panel overflow-hidden">
        {/* Privacy strip + Toggle */}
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
            <span>
              {files.length > 0 && maskEnabled
                ? 'Pasted text masked in browser; uploaded files redacted in-memory before AI call.'
                : 'In-memory only. Zero database storage. Skip passwords or sensitive secrets.'}
            </span>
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
              onClick={() => {
                onChangeRaw(sample.text);
                onChangeFiles([]);
                setFileError(null);
                onSelectSampleId?.(sample.id);
              }}
              className="btn-secondary"
            >
              <span>{sample.label}</span>
            </button>
          ))}
        </div>

        <div className="space-y-3 p-4">
          {/* Drag-and-drop / file picker zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              addFiles(e.dataTransfer.files);
            }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-dashed px-3.5 py-2.5 text-xs transition"
            style={{
              borderColor: dragActive ? 'var(--accent-info)' : 'var(--border-strong)',
              backgroundColor: dragActive ? 'var(--tint-info)' : '#14161C',
            }}
          >
            <div className="flex items-center gap-2.5 text-[#94A3B8]">
              <Upload className="h-4 w-4 shrink-0 text-[#6CA4F8]" strokeWidth={1.5} aria-hidden="true" />
              <span>
                Drop <strong className="text-[#F1F5F9]">.pdf</strong>,{' '}
                <strong className="text-[#F1F5F9]">.docx</strong>, or{' '}
                <strong className="text-[#F1F5F9]">.txt</strong> files here (max {MAX_FILES} files, 5 MB each)
              </span>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary !h-[28px]"
            >
              Choose files
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              multiple
              aria-label="Upload PDF, DOCX, or TXT files"
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          {fileError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[8px] border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--accent-danger)',
                backgroundColor: 'var(--tint-danger)',
                color: 'var(--text-primary)',
              }}
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#F28B82]" strokeWidth={1.5} />
              <span>{fileError}</span>
            </div>
          )}

          {files.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {files.map((f, idx) => (
                <span
                  key={`${f.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#3E4452] bg-[#1B1E26] px-2.5 py-1 text-[11px] text-[#F1F5F9]"
                >
                  <FileText className="h-3 w-3 text-[#6CA4F8]" strokeWidth={1.5} />
                  <span className="max-w-[200px] truncate">{f.name}</span>
                  <span className="text-[#565D6D]">
                    ({Math.max(1, Math.round(f.size / 1024))} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeFiles(files.filter((_, i) => i !== idx))}
                    aria-label={`Remove ${f.name}`}
                    className="text-[#94A3B8] hover:text-[#F28B82]"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Textarea */}
          <label htmlFor="client-message-input" className="sr-only">
            Paste client message
          </label>
          <textarea
            id="client-message-input"
            value={displayText}
            onChange={(e) => onChangeRaw(e.target.value)}
            onPaste={handlePaste}
            rows={8}
            placeholder="Drop in an email chain, WhatsApp export, or Slack note from a client..."
            className="w-full resize-y rounded-[10px] border border-[#2A2E39] bg-[#1B1E26] p-3.5 text-sm leading-relaxed text-[#F1F5F9] placeholder:text-[#565D6D] focus:border-[#3E4452] focus:outline-none focus:ring-1 focus:ring-[#6CA4F8]"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className="font-mono tabular-nums"
                style={{
                  color: overLimit ? 'var(--accent-danger)' : 'var(--text-secondary)',
                }}
              >
                {charCount.toLocaleString()} / {charLimit.toLocaleString()}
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
              {isEmpty && !isLoading && (
                <span className="text-[11px] text-[#565D6D]">
                  Paste a message or attach a file to continue
                </span>
              )}
              {slowLoading && isLoading && (
                <span className="text-[11px] text-[#F5C85B]">
                  Free-tier server is waking up (15–45s on first request)…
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
                  Analyzing...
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
