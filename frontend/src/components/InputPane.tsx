import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageSquareText,
  Mic,
  MicOff,
  Network,
  PlayCircle,
  Quote,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { VisualWalkthroughModal } from './VisualWalkthroughModal';
import { SAMPLE_MESSAGES, type SampleCategory } from '../data/samples';
import { useDismissiblePopover } from '../hooks/useDismissiblePopover';
import { useLanguage } from '../i18n/LanguageContext';
import { useVoiceDictation, VOICE_LANGUAGES } from '../hooks/useVoiceDictation';
import type { PersistedWorkspace } from '../types/brief';
import { restoreWorkspaceFromText } from '../utils/backupRestore';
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
        error: `Unsupported file type '${file.name}'. Please upload .pdf, .docx, .txt, .md, .eml, .png, .jpg, or .webp files only.`,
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
  onRestoreWorkspace?: (workspace: PersistedWorkspace) => void;
  onOpenHashVerifier?: () => void;
  onOpenScopeCreep?: () => void;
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
  onRestoreWorkspace,
  onOpenHashVerifier,
  onOpenScopeCreep,
}: InputPaneProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);
  const [showSamplePreview, setShowSamplePreview] = useState(false);
  const [previewLightMode, setPreviewLightMode] = useState(false);
  const [samplePickerOpen, setSamplePickerOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [sampleCategory, setSampleCategory] = useState<'all' | SampleCategory>('all');
  const samplePickerRef = useRef<HTMLDivElement | null>(null);
  const voice = useVoiceDictation((transcript) => {
    const sep = rawText.trim().length > 0 ? ' ' : '';
    onChangeRaw(`${rawText}${sep}${transcript}`);
  });

  const closeSamplePicker = useCallback(() => setSamplePickerOpen(false), []);
  useDismissiblePopover(samplePickerOpen, samplePickerRef, closeSamplePicker);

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

  const piiResult = useMemo(() => maskPII(rawText), [rawText]);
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
    .map((f) => ({ key: getFileKey(f), state: fileOcrStates[getFileKey(f)] }))
    .filter((item): item is { key: string; state: FileOcrState } => item.state?.status === 'error' && Boolean(item.state.error))
    .map((item) => ({ key: item.key, message: item.state.error as string }));

  const ocrExtractedCharCount = useMemo(
    () =>
      files.reduce((total, f) => {
        const state = fileOcrStates[getFileKey(f)];
        if (state?.status === 'done' && state.usedOcr && state.extractedText) {
          const text = maskEnabled ? maskPII(state.extractedText).maskedText : state.extractedText;
          return total + text.length;
        }
        return total;
      }, 0),
    [files, fileOcrStates, maskEnabled],
  );

  const isMultiMode = useMemo(() => files.length > 0 || detectThreadMode(rawText), [files.length, rawText]);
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
    // Let native paste update rawText directly (displayText preview handles PII masking)
  };

  const quickChecks = useMemo(() => runQuickCheck(rawText), [rawText]);

  return (
    <section
      aria-label="Client message and document input"
      className="mx-auto max-w-4xl py-6 sm:py-10"
    >
      {/* Hero heading */}
      <div className="mb-6 text-center sm:mb-7">
        <div className="inline-flex flex-wrap items-center justify-center gap-2">
          <h1 className="heading-display text-2xl font-semibold text-[var(--text-primary)] sm:text-[28px]">
            {t.input.heroTitle}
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
              {t.input.multiThread}
            </span>
          )}
        </div>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
          {t.input.heroSubtitle}{' '}
          <span className="font-medium text-[var(--text-primary)]">{t.input.tbcHighlight}</span>.
          <button
            type="button"
            onClick={() => setWalkthroughOpen(true)}
            className="ml-2 inline-flex items-center gap-1 align-baseline text-xs font-medium text-[var(--accent-info)] underline-offset-4 transition hover:underline"
          >
            <PlayCircle className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {t.input.seeHowItWorks}
            <ArrowRight className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </p>
      </div>

      <VisualWalkthroughModal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        onTrySample={() => {
          const first = featuredSamples[0] ?? SAMPLE_MESSAGES[0];
          if (first) selectSample(first.id, first.text);
        }}
      />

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
        className="panel relative overflow-visible transition"
        style={{
          borderColor: dragActive ? 'var(--accent-info)' : undefined,
        }}
      >
        {/* Drag-and-drop overlay */}
        {dragActive && (
          <div
            className="animate-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 backdrop-blur-[2px]"
            style={{
              backgroundColor: 'var(--bg-header)',
              border: '2px dashed var(--accent-info)',
              borderRadius: '14px',
            }}
          >
            <Upload className="h-7 w-7 text-[var(--accent-info)]" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Drop .pdf, .docx, .txt, .md, .eml, or image files to attach
            </p>
            <p className="text-xs text-[var(--text-secondary)]">Max {MAX_FILES} files, 5 MB each</p>
          </div>
        )}

        {/* Top bar: Featured quick-picks + Categorized Sample Picker */}
        <div
          ref={samplePickerRef}
          className="relative flex flex-wrap items-center justify-between gap-2 rounded-t-[14px] border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5"
        >
          <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="mr-1 shrink-0 text-[11px] font-medium text-[var(--text-muted)]">Try a sample:</span>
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

            <div>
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
                  className="animate-popover-in absolute left-4 right-4 top-[44px] z-30 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 shadow-2xl sm:right-auto sm:w-[min(calc(100%-2rem),560px)]"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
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
                      className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
                    {filteredSamples.map((sample) => {
                      const isActive = activeSampleId === sample.id;
                      return (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => selectSample(sample.id, sample.text)}
                          className="card card-interactive flex flex-col items-start gap-1 p-2.5 text-left"
                          style={{
                            borderColor: isActive ? 'var(--accent-info)' : 'var(--border-subtle)',
                            backgroundColor: isActive ? 'var(--tint-info)' : 'var(--bg-card)',
                          }}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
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
                          <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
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
                className="inline-flex h-[26px] items-center gap-1 rounded-full px-2 text-[11px] font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <span
            title="Client-side PII masking guards emails, phone numbers, names, and locations locally before any AI call"
            className="hidden cursor-help items-center gap-1.5 text-[11px] text-[var(--text-muted)] lg:inline-flex"
          >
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
              {ocrErrors.map(({ key, message }) => (
                <div key={key} className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#c47a78]" strokeWidth={1.75} />
                  <span>{message}</span>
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
            placeholder={t.input.placeholder}
            className="input-field block w-full resize-y rounded-[10px] p-4 text-sm leading-relaxed"
          />

          {/* Show character usage bar only when approaching or exceeding limit (>= 70%) */}
          {charCount / charLimit >= 0.7 && (
            <div
              title={`${charCount.toLocaleString()} / ${charLimit.toLocaleString()} characters`}
              className="animate-fade-in mt-2 h-[3px] w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70"
            >
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${Math.min(100, (charCount / charLimit) * 100)}%`,
                  backgroundColor: overLimit
                    ? 'var(--accent-danger)'
                    : 'var(--accent-warning)',
                }}
              />
            </div>
          )}

          {/* Instant Pre-AI Quick Check Pills & PII Payload Preview */}
          {(quickChecks.length > 0 || rawText.trim().length > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {quickChecks.map((pill) => (
                  <span
                    key={pill.id}
                    title={pill.detail}
                    className="animate-pill-in inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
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
                  className="text-[10px] font-medium text-[var(--text-muted)] underline hover:text-[var(--text-primary)]"
                >
                  {showPayloadPreview ? 'Hide AI payload preview' : 'Preview exact AI payload'}
                </button>
              )}
            </div>
          )}

          {showPayloadPreview && rawText.trim().length > 0 && (
            <div className="mt-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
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
                    className="animate-pill-in inline-flex items-center gap-1.5 rounded-full border bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-primary)]"
                    style={{
                      borderColor: isError ? 'var(--accent-danger)' : 'var(--border-strong)',
                    }}
                  >
                    {isProcessing ? (
                      <Loader2 className="h-3 w-3 animate-spin text-[var(--accent-info)]" strokeWidth={1.75} />
                    ) : isImg ? (
                      <ImageIcon className="h-3 w-3 text-[var(--accent-info)]" strokeWidth={1.75} />
                    ) : (
                      <FileText className="h-3 w-3 text-[var(--accent-info)]" strokeWidth={1.75} />
                    )}
                    <span className="max-w-[200px] truncate">{f.name}</span>
                    <span className="text-[var(--text-muted)]">
                      ({Math.max(1, Math.round(f.size / 1024))} KB)
                    </span>
                    {isProcessing && (
                      <span className="font-mono text-[10px] text-[var(--accent-info)] tabular-nums">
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
            className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-[11px]"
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
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[var(--accent-info)]" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]" />
                    )}
                    {idx + 1}. {label}
                  </span>
                );
              })}
            </div>
            {slowLoading && (
              <span className="text-[11px] text-[var(--accent-warning)]">
                Server is waking up (15–45s on first request)…
              </span>
            )}
          </div>
        )}

        {/* Footer toolbar */}
        <div className="flex flex-col gap-3 rounded-b-[14px] border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-[36px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)] focus-visible:outline-offset-2"
              style={{
                borderColor: 'var(--border-info)',
                backgroundColor: 'var(--tint-info)',
              }}
            >
              <Upload className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} strokeWidth={2} aria-hidden="true" />
              <span>
                {files.length > 0 ? `Upload documents (${files.length}/${MAX_FILES})` : 'Upload documents'}
              </span>
              <span className="hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)] md:inline">
                .pdf · .docx · .txt · images
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.eml,.png,.jpg,.jpeg,.webp"
              multiple
              aria-label="Upload PDF, DOCX, TXT, MD, EML, or image files"
              className="sr-only"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {voice.isSupported && (
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-panel)] px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={voice.toggleListening}
                  aria-label={voice.isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                  title={voice.isListening ? 'Listening — click to stop' : 'Dictate client message'}
                  className="inline-flex h-[26px] items-center gap-1 rounded-full px-2 text-[11px] font-medium transition"
                  style={{
                    backgroundColor: voice.isListening ? 'var(--tint-danger)' : 'transparent',
                    color: voice.isListening ? 'var(--accent-danger)' : 'var(--text-secondary)',
                  }}
                >
                  {voice.isListening ? (
                    <MicOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{voice.isListening ? 'Stop' : 'Dictate'}</span>
                </button>
                <select
                  aria-label="Dictation language"
                  value={voice.language}
                  onChange={(e) => voice.setLanguage(e.target.value)}
                  className="rounded-full bg-transparent pr-1 text-[10px] text-[var(--text-muted)] focus:outline-none"
                >
                  {VOICE_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[var(--bg-panel)] text-[var(--text-primary)]">
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <span
              className="font-mono text-[11px] tabular-nums"
              style={{
                color: overLimit ? 'var(--accent-danger)' : 'var(--text-muted)',
              }}
            >
              {charCount.toLocaleString()} / {charLimit.toLocaleString()}
            </span>

            {maskEnabled && totalMasked > 0 && (
              <button
                type="button"
                onClick={() => setShowPayloadPreview((v) => !v)}
                title={`Click to preview exact AI payload. Redacted: ${maskBreakdown}`}
                className="inline-flex h-[22px] items-center gap-1 rounded-full border px-2 font-mono text-[11px] font-medium tabular-nums transition hover:brightness-110"
                style={{
                  color: 'var(--accent-info)',
                  borderColor: 'rgba(122, 151, 191, 0.4)',
                  backgroundColor: 'var(--tint-info)',
                }}
              >
                <Eye className="h-3 w-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Detected &amp; masked: {maskBreakdown}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            {isEmpty && !isLoading ? (
              <span className="text-[11px] text-[var(--text-muted)]">
                Paste a message or pick a sample above
              </span>
            ) : (
              <span className="hidden font-mono text-[10px] text-[var(--text-muted)] md:inline">
                Ctrl+Enter to review
              </span>
            )}
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isLoading || isOcrRunning || ocrErrors.length > 0 || isEmpty || overLimit}
              className="btn-primary group w-full shrink-0 whitespace-nowrap sm:w-auto"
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
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Subtle offline workspace tools strip */}
      {(onRestoreWorkspace || onOpenHashVerifier || onOpenScopeCreep) && (
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-[11px] text-[var(--text-muted)]">Offline tools:</span>
            {onRestoreWorkspace && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRestoreError(null);
                    backupInputRef.current?.click();
                  }}
                  className="btn-secondary h-[30px] px-3 text-[11px]"
                >
                  <Upload className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  Restore Backup (.json / .enc)
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,.enc"
                  aria-label="Restore BriefReady backup file"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !onRestoreWorkspace) return;
                    const text = await file.text();
                    const res = await restoreWorkspaceFromText(text);
                    if (res.ok) {
                      setPendingEncryptedRaw(null);
                      setRestorePassphrase('');
                      setRestoreError(null);
                      onRestoreWorkspace(res.workspace);
                    } else if (res.needsPassphrase) {
                      setPendingEncryptedRaw(text);
                      setRestorePassphrase('');
                      setRestoreError(null);
                    } else {
                      setPendingEncryptedRaw(null);
                      setRestoreError(res.error);
                    }
                  }}
                />
              </>
            )}
            {onOpenHashVerifier && (
              <button
                type="button"
                onClick={onOpenHashVerifier}
                className="btn-secondary h-[30px] px-3 text-[11px]"
              >
                <ShieldCheck className="h-3 w-3" style={{ color: 'var(--accent-success)' }} strokeWidth={1.75} aria-hidden="true" />
                Verify Brief Hash
              </button>
            )}
            {onOpenScopeCreep && (
              <button
                type="button"
                onClick={onOpenScopeCreep}
                className="btn-secondary h-[30px] px-3 text-[11px]"
              >
                <MessageSquareText className="h-3 w-3" style={{ color: 'var(--accent-warning)' }} strokeWidth={1.75} aria-hidden="true" />
                Compare New Message
              </button>
            )}
          </div>

          {pendingEncryptedRaw && onRestoreWorkspace && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await restoreWorkspaceFromText(pendingEncryptedRaw, restorePassphrase);
                if (res.ok) {
                  setPendingEncryptedRaw(null);
                  setRestorePassphrase('');
                  setRestoreError(null);
                  onRestoreWorkspace(res.workspace);
                } else {
                  setRestoreError(res.error);
                }
              }}
              className="mx-auto flex max-w-md flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border-warning)] bg-[var(--tint-warning)] px-3 py-2.5 text-xs"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-warning)' }} aria-hidden="true" />
              <input
                type="password"
                autoFocus
                required
                value={restorePassphrase}
                onChange={(e) => {
                  setRestorePassphrase(e.target.value);
                  setRestoreError(null);
                }}
                placeholder="Enter backup passphrase…"
                aria-label="Encrypted backup passphrase"
                className="input-field min-w-[160px] flex-1 px-2.5 py-1.5 text-xs"
              />
              <button type="submit" className="btn-primary h-[30px] px-3 text-[11px]">
                Decrypt &amp; Open
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingEncryptedRaw(null);
                  setRestorePassphrase('');
                  setRestoreError(null);
                }}
                aria-label="Cancel encrypted backup restore"
                className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </form>
          )}

          {restoreError && (
            <p
              role="alert"
              className="mx-auto max-w-md rounded-[8px] border px-3 py-2 text-center text-xs"
              style={{
                borderColor: 'var(--border-danger)',
                backgroundColor: 'var(--tint-danger)',
                color: 'var(--accent-danger)',
              }}
            >
              {restoreError}
            </p>
          )}
        </div>
      )}

      {/* Compact interactive feature overview */}
      <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setShowSamplePreview(true)}
          className="card card-interactive flex flex-col items-start gap-1.5 p-3 text-left"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-success)',
              backgroundColor: 'var(--tint-success)',
              color: 'var(--accent-success)',
            }}
          >
            <Quote className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Verbatim Quote Proof
          </span>
          <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
            Every claim links to exact offsets; unstated items stay TBC.
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (featuredSamples[0]) {
              selectSample(featuredSamples[0].id, featuredSamples[0].text);
            } else {
              setShowSamplePreview(true);
            }
          }}
          className="card card-interactive flex flex-col items-start gap-1.5 p-3 text-left"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-warning)',
              backgroundColor: 'var(--tint-warning)',
              color: 'var(--accent-warning)',
            }}
          >
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Risks &amp; Vague Terms
          </span>
          <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
            Catch contradictions &amp; buzzwords with measurable quick-picks.
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenScopeCreep) onOpenScopeCreep();
            else setShowSamplePreview(true);
          }}
          className="card card-interactive flex flex-col items-start gap-1.5 p-3 text-left"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-info)',
              backgroundColor: 'var(--tint-info)',
              color: 'var(--accent-info)',
            }}
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Scope Lock &amp; Creep Diff
          </span>
          <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
            Freeze v1 with SHA-256 hash &amp; diff new client messages.
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowSamplePreview((v) => !v)}
          className="card card-interactive flex flex-col items-start gap-1.5 p-3 text-left"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-ai)',
              backgroundColor: 'var(--tint-ai)',
              color: 'var(--accent-ai)',
            }}
          >
            <Network className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Map, Timeline &amp; Exports
          </span>
          <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
            Scope Map, milestones, PDF/SOW, Agent Spec, GitHub &amp; Drive.
          </span>
        </button>
      </div>

      {/* Collapsible below-the-fold sample verified brief preview */}
      <div className="mt-5 text-center">
        <button
          type="button"
          aria-expanded={showSamplePreview}
          onClick={() => setShowSamplePreview((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-3.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <span>Peek at a sample verified brief</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showSamplePreview ? 'rotate-180' : ''}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        {showSamplePreview && (
          <div
            className="animate-fade-in panel mx-auto mt-3 max-w-2xl space-y-3 p-4 text-left transition-colors"
            style={
              previewLightMode
                ? {
                    backgroundColor: '#f7f8fb',
                    borderColor: '#cbd2e1',
                    color: '#15192c',
                  }
                : undefined
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums"
                  style={{
                    borderColor: 'var(--border-success)',
                    backgroundColor: 'var(--tint-success)',
                    color: 'var(--accent-success)',
                  }}
                >
                  Readiness 84/100
                </span>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                  0% silent guesses
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewLightMode((v) => !v)}
                  className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)]"
                >
                  {previewLightMode ? 'Dark Preview' : 'Client Light Preview'}
                </button>
              </div>
              {featuredSamples[0] && (
                <button
                  type="button"
                  onClick={() => {
                    selectSample(featuredSamples[0].id, featuredSamples[0].text);
                    setShowSamplePreview(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="btn-primary h-[28px] px-3 text-[11px]"
                >
                  Try this sample
                  <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
              <div className="card space-y-1 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#7a97bf]">BR-001 · Confirmed</span>
                  <span className="font-mono text-[9px] text-[var(--text-muted)]">[14, 52]</span>
                </div>
                <p className="font-medium text-[var(--text-primary)]">5-page marketing website</p>
                <p className="border-l-2 border-[#7a97bf]/60 pl-2 italic text-[11px] text-[var(--text-secondary)]">
                  &ldquo;need a clean 5-page site with contact form&rdquo;
                </p>
              </div>

              <div className="card space-y-1.5 p-3">
                <span className="font-mono text-[10px] font-semibold" style={{ color: 'var(--accent-warning)' }}>
                  Vague Wording Flagged
                </span>
                <p className="text-[11px] text-[var(--text-primary)]">
                  &ldquo;modern &amp; fast&rdquo; — pick a measurable target:
                </p>
                <div className="flex flex-wrap gap-1">
                  <span className="rounded-full border border-[#363c4d] bg-[#0e1015] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    Under 2s LCP
                  </span>
                  <span className="rounded-full border border-[#363c4d] bg-[#0e1015] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    Mobile-first responsive
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-[11px]">
              <span className="text-[var(--text-secondary)]">
                <strong className="text-[var(--text-primary)]">Timeline:</strong>{' '}
                To be confirmed (not stated in source message)
              </span>
              <span className="font-mono text-[9px] uppercase text-[var(--text-muted)]">
                No silent guess
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-[10px] sm:grid-cols-3">
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2">
                <strong className="block text-[var(--text-primary)]">Verbatim Quotes</strong>
                <span className="text-[var(--text-muted)]">Exact [start, end] offsets</span>
              </div>
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2">
                <strong className="block text-[var(--text-primary)]">No Silent Guesses</strong>
                <span className="text-[var(--text-muted)]">Unstated stays TBC</span>
              </div>
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2">
                <strong className="block text-[var(--text-primary)]">Zero-DB Privacy</strong>
                <span className="text-[var(--text-muted)]">PII masked locally</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Subtle footer note */}
      <p className="mt-3 text-center text-[11px] text-[var(--text-muted)]">
        Zero database storage · Skip passwords or sensitive API keys · Local history is opt-in
      </p>
    </section>
  );
}
