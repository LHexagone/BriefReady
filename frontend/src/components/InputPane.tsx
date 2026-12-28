import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_MESSAGES, type SampleCategory } from '../data/samples';
import { getFileKey, isImageFile, type FileOcrState } from '../utils/ocr';
import { maskPII } from '../utils/piiMasker';
import { runQuickCheck } from '../utils/quickCheck';

const MAX_TEXT_CHARS = 20000;
const MAX_UPLOAD_CHARS = 25000;
const MAX_FILES = 3;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.eml', '.png', '.jpg', '.jpeg', '.webp'];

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
        error: `Unsupported file type '${file.name}'. Please upload .pdf, .docx, .txt, .png, .jpg, or .webp files only.`,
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
  fileOcrStates?: Record<string, FileOcrState>;
  activeSampleId?: string | null;
  onSelectSampleId?: (sampleId: string | null) => void;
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
  fileOcrStates = {},
  activeSampleId = null,
  onSelectSampleId,
  maskEnabled,
  isLoading,
  slowLoading = false,
  onAnalyze,
}: InputPaneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);
  const [samplePickerOpen, setSamplePickerOpen] = useState(false);
  const [sampleCategory, setSampleCategory] = useState<'all' | SampleCategory>('all');
  const samplePickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!samplePickerOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (samplePickerRef.current && !samplePickerRef.current.contains(e.target as Node)) {
        setSamplePickerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSamplePickerOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [samplePickerOpen]);

  const featuredSamples = SAMPLE_MESSAGES.filter((s) => s.featured);
  const activeSample = SAMPLE_MESSAGES.find((s) => s.id === activeSampleId) ?? null;
  const activeIsNonFeatured = Boolean(activeSample && !activeSample.featured);
  const filteredSamples =
    sampleCategory === 'all'
      ? SAMPLE_MESSAGES
      : SAMPLE_MESSAGES.filter((s) => s.category === sampleCategory);

  const selectSample = (sampleId: string, text: string) => {
    onChangeRaw(text);
    onChangeFiles([]);
    setFileError(null);
    onSelectSampleId?.(sampleId);
    setSamplePickerOpen(false);
  };

  useEffect(() => {
    if (!isLoading) {
      setAnalysisStep(0);
      return;
    }
    setAnalysisStep(0);
    const t1 = window.setTimeout(() => setAnalysisStep(1), 900);
    const t2 = window.setTimeout(() => setAnalysisStep(2), 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isLoading]);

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

  const isOcrRunning = files.some((f) => fileOcrStates[getFileKey(f)]?.status === 'processing');
  const ocrErrors = files
    .map((f) => fileOcrStates[getFileKey(f)])
    .filter((s): s is FileOcrState => s?.status === 'error' && Boolean(s.error))
    .map((s) => s.error as string);

  const ocrExtractedCharCount = files.reduce((total, f) => {
    const state = fileOcrStates[getFileKey(f)];
    if (state?.status === 'done' && state.usedOcr && state.extractedText) {
      const text = maskEnabled ? maskPII(state.extractedText).maskedText : state.extractedText;
      return total + text.length;
    }
    return total;
  }, 0);

  const isMultiMode = files.length > 0 || detectThreadMode(rawText);
  const charLimit = files.length > 0 ? MAX_UPLOAD_CHARS : MAX_TEXT_CHARS;
  const charCount = displayText.length + ocrExtractedCharCount;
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
    // 1. Intercept pasted screenshots / images and route into client-side OCR
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageFiles: File[] = [];
    for (const item of items) {
      if (item.kind === 'file' && /^image\/(png|jpeg|webp)$/i.test(item.type)) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type === 'image/jpeg' ? 'jpg' : item.type === 'image/webp' ? 'webp' : 'png';
          imageFiles.push(new File([blob], `pasted-screenshot-${Date.now()}.${ext}`, { type: item.type }));
        }
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      const { accepted, error } = validateUploadFiles(imageFiles, files.length);
      setFileError(error);
      if (accepted.length > 0) onChangeFiles([...files, ...accepted]);
      return;
    }

    // 2. Preserve local PII masking on pasted text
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

  const quickChecks = runQuickCheck(rawText);

  return (
    <section
      aria-label="Client message and document input"
      className="mx-auto max-w-4xl py-6 sm:py-10"
    >
      {/* Hero heading */}
      <div className="mb-6 text-center sm:mb-7">
        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-[#e2e6ec] sm:text-[28px]">
            Turn messy client threads into verified briefs
          </h1>
          {isMultiMode && (
            <span
              className="inline-flex h-[22px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--accent-info)',
                backgroundColor: 'var(--tint-info)',
                color: 'var(--accent-info)',
              }}
            >
              <MessageSquareText className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Multi-Message Thread
            </span>
          )}
        </div>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#8b95a5]">
          Extract verbatim quotes, catch vague wording or contradictions, and draft follow-up
          questions — anything unstated stays{' '}
          <span className="font-medium text-[#e2e6ec]">To be confirmed</span>.
        </p>
      </div>

      {/* Unified Composer Card with Whole-Card Drag & Drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          setDragActive(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          addFiles(e.dataTransfer.files);
        }}
        className="panel relative overflow-hidden transition"
        style={{
          borderColor: dragActive ? 'var(--accent-info)' : undefined,
        }}
      >
        {/* Drag-and-drop overlay */}
        {dragActive && (
          <div
            className="animate-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 backdrop-blur-[2px]"
            style={{
              backgroundColor: 'rgba(14, 16, 21, 0.85)',
              border: '2px dashed var(--accent-info)',
              borderRadius: '14px',
            }}
          >
            <Upload className="h-7 w-7 text-[#7a97bf]" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium text-[#e2e6ec]">
              Drop .pdf, .docx, .txt, or image files to attach
            </p>
            <p className="text-xs text-[#8b95a5]">Max {MAX_FILES} files, 5 MB each</p>
          </div>
        )}

        {/* Top bar: Featured quick-picks + Categorized Sample Picker */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-[#242834] bg-[#1a1d25]/60 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5" ref={samplePickerRef}>
            <span className="mr-1 text-[11px] font-medium text-[var(--text-muted)]">Try a sample:</span>
            {featuredSamples.map((sample) => {
              const isActive = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => selectSample(sample.id, sample.text)}
                  className="inline-flex h-[26px] items-center rounded-full border px-2.5 text-[11px] font-medium transition"
                  style={{
                    borderColor: isActive ? 'var(--accent-info)' : 'var(--border-strong)',
                    backgroundColor: isActive ? 'var(--tint-info)' : 'var(--bg-panel)',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {sample.label}
                </button>
              );
            })}

            <div className="relative">
              <button
                type="button"
                aria-expanded={samplePickerOpen}
                aria-haspopup="dialog"
                onClick={() => setSamplePickerOpen((v) => !v)}
                className="inline-flex h-[26px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition"
                style={{
                  borderColor:
                    samplePickerOpen || activeIsNonFeatured
                      ? 'var(--accent-info)'
                      : 'var(--border-strong)',
                  backgroundColor:
                    samplePickerOpen || activeIsNonFeatured
                      ? 'var(--tint-info)'
                      : 'var(--bg-panel)',
                  color:
                    samplePickerOpen || activeIsNonFeatured
                      ? 'var(--text-primary)'
                      : 'var(--text-secondary)',
                }}
              >
                <span>
                  {activeIsNonFeatured && activeSample
                    ? activeSample.label
                    : `Browse all (${SAMPLE_MESSAGES.length})`}
                </span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${samplePickerOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {samplePickerOpen && (
                <div
                  role="dialog"
                  aria-label="Sample briefs library"
                  className="animate-fade-in absolute left-0 top-[34px] z-30 w-[min(92vw,560px)] rounded-[12px] border border-[#363c4d] bg-[#14171e] p-3 shadow-2xl"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#242834] pb-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          { id: 'all', label: `All (${SAMPLE_MESSAGES.length})` },
                          { id: 'threads', label: 'Threads' },
                          { id: 'briefs', label: 'Briefs' },
                          { id: 'edge-cases', label: 'Edge Cases' },
                        ] as const
                      ).map((cat) => {
                        const active = sampleCategory === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSampleCategory(cat.id)}
                            className="rounded-full px-2.5 py-1 text-[10px] font-medium transition"
                            style={{
                              backgroundColor: active ? 'var(--tint-info)' : 'transparent',
                              color: active ? 'var(--accent-info)' : 'var(--text-secondary)',
                            }}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSamplePickerOpen(false)}
                      aria-label="Close sample library"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:text-[#e2e6ec]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid max-h-[320px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
                    {filteredSamples.map((sample) => {
                      const isActive = activeSampleId === sample.id;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => selectSample(sample.id, sample.text)}
                          className="card flex flex-col items-start gap-1 p-2.5 text-left transition hover:border-[#7a97bf]/60"
                          style={{
                            borderColor: isActive ? 'var(--accent-info)' : 'var(--border-subtle)',
                            backgroundColor: isActive ? 'var(--tint-info)' : 'var(--bg-card)',
                          }}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-[#e2e6ec]">
                              {sample.label}
                            </span>
                            {isActive && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0"
                                strokeWidth={2}
                                style={{ color: 'var(--accent-info)' }}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <span className="rounded bg-[#0e1015] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                            {sample.tag}
                          </span>
                          <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
                            {sample.summary}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            {(rawText.length > 0 || files.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  onChangeRaw('');
                  onChangeFiles([]);
                  setFileError(null);
                  onSelectSampleId?.(null);
                }}
                className="inline-flex h-[26px] items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text-muted)] transition hover:bg-[#1e222c] hover:text-[#e2e6ec]"
              >
                <X className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <span className="hidden items-center gap-1.5 text-[11px] text-[var(--text-muted)] lg:inline-flex">
            <ShieldCheck
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
              style={{ color: maskEnabled ? 'var(--accent-success)' : 'var(--text-muted)' }}
              aria-hidden="true"
            />
            {maskEnabled
              ? files.length > 0
                ? 'In-memory · PII redacted'
                : 'In-memory · PII masked'
              : 'In-memory · Zero DB storage'}
          </span>
        </div>

        {/* Textarea body */}
        <div className="p-4 pb-3">
          {(fileError || ocrErrors.length > 0) && (
            <div
              role="alert"
              className="mb-3 flex flex-col gap-1 rounded-[10px] border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--accent-danger)',
                backgroundColor: 'var(--tint-danger)',
                color: 'var(--text-primary)',
              }}
            >
              {fileError && (
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#c47a78]" strokeWidth={1.75} />
                  <span>{fileError}</span>
                </div>
              )}
              {ocrErrors.map((msg, i) => (
                <div key={i} className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#c47a78]" strokeWidth={1.75} />
                  <span>{msg}</span>
                </div>
              ))}
            </div>
          )}

          <label htmlFor="client-message-input" className="sr-only">
            Paste client message
          </label>
          <textarea
            id="client-message-input"
            value={displayText}
            onChange={(e) => {
              onChangeRaw(e.target.value);
              if (activeSampleId) onSelectSampleId?.(null);
            }}
            onKeyDown={(e) => {
              if (
                (e.ctrlKey || e.metaKey) &&
                e.key === 'Enter' &&
                !isLoading &&
                !isOcrRunning &&
                ocrErrors.length === 0 &&
                !isEmpty &&
                !overLimit
              ) {
                e.preventDefault();
                onAnalyze();
              }
            }}
            onPaste={handlePaste}
            rows={9}
            placeholder="Paste an email chain, WhatsApp export, Slack note, or Ctrl+V screenshot — or drag & drop .pdf, .docx, .txt, .md, .eml, or images..."
            className="block w-full resize-y rounded-[10px] border border-[#242834] bg-[#0d0f14] p-4 text-sm leading-relaxed text-[#e2e6ec] placeholder:text-[var(--text-muted)] transition focus:border-[#363c4d] focus:outline-none focus:ring-1 focus:ring-[#7a97bf]"
          />

          {/* Instant Pre-AI Quick Check Pills & PII Payload Preview */}
          {(quickChecks.length > 0 || rawText.trim().length > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {quickChecks.map((pill) => (
                  <span
                    key={pill.id}
                    title={pill.detail}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                    style={{
                      borderColor:
                        pill.severity === 'danger'
                          ? 'var(--border-danger)'
                          : 'var(--border-warning)',
                      backgroundColor:
                        pill.severity === 'danger'
                          ? 'var(--tint-danger)'
                          : 'var(--tint-warning)',
                      color:
                        pill.severity === 'danger'
                          ? 'var(--accent-danger)'
                          : 'var(--accent-warning)',
                    }}
                  >
                    <AlertCircle className="h-2.5 w-2.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    {pill.label}
                  </span>
                ))}
              </div>
              {rawText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPayloadPreview((v) => !v)}
                  className="text-[10px] font-medium text-[var(--text-muted)] underline hover:text-[#e2e6ec]"
                >
                  {showPayloadPreview ? 'Hide AI payload preview' : 'Preview exact AI payload'}
                </button>
              )}
            </div>
          )}

          {showPayloadPreview && rawText.trim().length > 0 && (
            <div className="mt-2 rounded-[8px] border border-[#242834] bg-[#0d0f14] p-3">
              <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <span>Exact text sent to AI ({maskEnabled ? 'PII masked' : 'unmasked'})</span>
                <span className="font-mono">{displayText.length.toLocaleString()} chars</span>
              </div>
              <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {displayText}
              </pre>
            </div>
          )}

          {/* Attached file chips */}
          {files.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {files.map((f, idx) => {
                const ocrState = fileOcrStates[getFileKey(f)];
                const isImg = isImageFile(f.name);
                const isError = ocrState?.status === 'error';
                const isProcessing = ocrState?.status === 'processing';
                const isOcrDone = ocrState?.status === 'done' && ocrState.usedOcr;

                return (
                  <span
                    key={`${getFileKey(f)}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-[#1a1d25] px-2.5 py-1 text-[11px] text-[#e2e6ec]"
                    style={{
                      borderColor: isError ? 'var(--accent-danger)' : '#363c4d',
                    }}
                  >
                    {isProcessing ? (
                      <Loader2 className="h-3 w-3 animate-spin text-[#7a97bf]" strokeWidth={1.75} />
                    ) : isImg ? (
                      <ImageIcon className="h-3 w-3 text-[#7a97bf]" strokeWidth={1.75} />
                    ) : (
                      <FileText className="h-3 w-3 text-[#7a97bf]" strokeWidth={1.75} />
                    )}
                    <span className="max-w-[200px] truncate">{f.name}</span>
                    <span className="text-[#636d7e]">
                      ({Math.max(1, Math.round(f.size / 1024))} KB)
                    </span>
                    {isProcessing && (
                      <span className="font-mono text-[10px] text-[#7a97bf] tabular-nums">
                        {ocrState.stageLabel ?? 'OCR'}
                        {ocrState.progress > 0 ? ` ${ocrState.progress}%` : ''}
                      </span>
                    )}
                    {isOcrDone && (
                      <span
                        className="rounded-full px-1.5 py-0.5 font-mono text-[9px] font-medium leading-none"
                        style={{
                          backgroundColor: 'var(--tint-info)',
                          color: 'var(--accent-info)',
                        }}
                      >
                        OCR
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onChangeFiles(files.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${f.name}`}
                      className="rounded-full p-0.5 text-[#8b95a5] hover:text-[#c47a78]"
                    >
                      <X className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Analysis progress strip */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-[#242834] bg-[#14171e] px-4 py-2.5 text-[11px]"
          >
            <div className="flex flex-wrap items-center gap-3">
              {[
                'Masking PII locally',
                'Extracting claims',
                'Verifying verbatim quotes',
              ].map((label, idx) => {
                const isDone = idx < analysisStep;
                const isCurrent = idx === analysisStep;
                return (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 font-medium"
                    style={{
                      color: isDone
                        ? 'var(--accent-success)'
                        : isCurrent
                          ? 'var(--text-primary)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {isDone ? (
                      <Check className="h-3 w-3 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                    ) : isCurrent ? (
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#7a97bf]" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#363c4d]" />
                    )}
                    {idx + 1}. {label}
                  </span>
                );
              })}
            </div>
            {slowLoading && (
              <span className="text-[11px] text-[#c9ab6b]">
                Server is waking up (15–45s on first request)…
              </span>
            )}
          </div>
        )}

        {/* Footer toolbar */}
        <div className="flex flex-col gap-3 border-t border-[#242834] bg-[#1a1d25]/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-[36px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 text-xs font-semibold text-[#e2e6ec] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf] focus-visible:outline-offset-2"
              style={{
                borderColor: 'rgba(122, 151, 191, 0.5)',
                backgroundColor: 'var(--tint-info)',
              }}
            >
              <Upload className="h-3.5 w-3.5 text-[#7a97bf]" strokeWidth={2} aria-hidden="true" />
              <span>
                {files.length > 0 ? `Upload documents (${files.length}/${MAX_FILES})` : 'Upload documents'}
              </span>
              <span className="hidden rounded-full bg-[#0e1015]/60 px-2 py-0.5 font-mono text-[10px] font-medium text-[#8b95a5] md:inline">
                .pdf · .docx · .txt · images
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
              multiple
              aria-label="Upload PDF, DOCX, TXT, or image files"
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <span
              className="font-mono text-[11px] tabular-nums"
              style={{
                color: overLimit ? 'var(--accent-danger)' : 'var(--text-muted)',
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
                  borderColor: 'rgba(122, 151, 191, 0.4)',
                  backgroundColor: 'var(--tint-info)',
                }}
              >
                {totalMasked} hidden ({maskBreakdown})
              </span>
            )}

            {slowLoading && isLoading && (
              <span className="text-[11px] text-[#c9ab6b]">
                Server is waking up (15–45s on first request)…
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:shrink-0">
            <span className="hidden font-mono text-[10px] text-[var(--text-muted)] md:inline">
              Ctrl+Enter
            </span>
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isLoading || isOcrRunning || ocrErrors.length > 0 || isEmpty || overLimit}
              className="btn-primary w-full shrink-0 whitespace-nowrap sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  Analyzing...
                </>
              ) : isOcrRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  Reading files...
                </>
              ) : (
                <>
                  Review brief
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Subtle footer note */}
      <p className="mt-3 text-center text-[11px] text-[var(--text-muted)]">
        Zero database storage · Skip passwords or sensitive API keys · Local history is opt-in
      </p>
    </section>
  );
}
