import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { AuditSummaryBar } from './components/AuditSummaryBar';
import { ConnectorOverlay } from './components/ConnectorOverlay';
import { DraftBriefEditor } from './components/DraftBriefEditor';
import { Header } from './components/Header';
import { InfoModal } from './components/InfoModal';
import { InputPane } from './components/InputPane';
import { QuestionsPanel } from './components/QuestionsPanel';
import { QuoteHighlighter } from './components/QuoteHighlighter';
import { ReviewPanel } from './components/ReviewPanel';
import { Toast, type ToastState } from './components/Toast';
import { SAMPLE_MESSAGES } from './data/samples';
import type {
  AnalyzeResponse,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  HighlightSpan,
  QuestionPriority,
} from './types/brief';
import { ApiError, analyzeMessage } from './utils/api';
import {
  formatBriefMarkdown,
  formatQuestionsChat,
  formatQuestionsEmail,
} from './utils/formatters';
import { maskPII } from './utils/piiMasker';

function toEditableBrief(data: AnalyzeResponse): EditableBriefField[] {
  const b = data.draft_brief;
  const raw = [
    b.project_title,
    b.objective,
    b.confirmed_scope,
    b.timeline,
    b.constraints_and_budget,
    b.content_and_responsibilities,
    b.definition_of_done,
  ];
  return raw.map((f) => ({
    ...f,
    original_value: f.value,
    original_authorship: f.authorship,
  }));
}

export default function App() {
  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'input' | 'workspace'>('input');
  const [maskEnabled, setMaskEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);

  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [briefFields, setBriefFields] = useState<EditableBriefField[]>([]);
  const [deliverables, setDeliverables] = useState<EditableDeliverable[]>([]);
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);
  const [activeSpans, setActiveSpans] = useState<HighlightSpan[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Escape clears active highlight focus when modal is closed
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !infoOpen) {
        setActiveSpans([]);
        setActiveCardId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen]);

  const runAnalysis = useCallback(
    async (textToAnalyze: string) => {
      setError(null);
      setIsLoading(true);
      try {
        const payloadText = maskEnabled ? maskPII(textToAnalyze).maskedText : textToAnalyze;
        const data = await analyzeMessage(payloadText);
        setResult(data);
        setBriefFields(toEditableBrief(data));
        setDeliverables(data.deliverables_checklist.map((d) => ({ ...d })));
        setQuestions(
          data.client_questions.map((q) => ({
            ...q,
            selected: q.priority === 'P0',
          })),
        );
        setActiveSpans([]);
        setActiveCardId(null);
        setMode('workspace');
        showToast('Brief reviewed — quotes verified word-for-word');
      } catch (err) {
        if (err instanceof ApiError) {
          setError({ message: err.message, retryable: err.retryable });
        } else {
          setError({
            message: 'Something went wrong while analyzing the message. Please try again.',
            retryable: true,
          });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [maskEnabled, showToast],
  );

  const handleToggleMask = () => {
    const next = !maskEnabled;
    setMaskEnabled(next);
    showToast(
      next
        ? 'Personal info hidden locally (emails, phones, names, places)'
        : 'Personal info visible',
    );
  };

  const handleSelectSample = (sampleId: string) => {
    const found = SAMPLE_MESSAGES.find((s) => s.id === sampleId);
    if (!found) return;
    setRawText(found.text);
    void runAnalysis(found.text);
  };

  const handleHighlight = (spans: HighlightSpan[], cardId: string) => {
    setActiveSpans(spans);
    setActiveCardId(cardId);
  };

  const handleClearActive = () => {
    setActiveSpans([]);
    setActiveCardId(null);
  };

  const handleUpdateField = (key: string, value: string, builderNotes: string) => {
    setBriefFields((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        const edited = value !== f.original_value || builderNotes.trim().length > 0;
        return {
          ...f,
          value,
          builder_notes: builderNotes,
          authorship: edited ? 'Builder-Added' : f.original_authorship,
        };
      }),
    );
  };

  const handleResetField = (key: string) => {
    setBriefFields((prev) =>
      prev.map((f) =>
        f.key === key
          ? {
              ...f,
              value: f.original_value,
              builder_notes: '',
              authorship: f.original_authorship,
            }
          : f,
      ),
    );
    showToast('Field restored to verified original');
  };

  const handleToggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, status: d.status === 'Confirmed' ? 'To be confirmed' : 'Confirmed' }
          : d,
      ),
    );
  };

  const handleAddDeliverable = (label: string) => {
    setDeliverables((prev) => [
      ...prev,
      {
        id: `builder-${Date.now()}`,
        item: label,
        status: 'To be confirmed',
        quote: null,
        start_index: null,
        end_index: null,
        is_builder_added: true,
      },
    ]);
    showToast('Deliverable added (Builder-Added)');
  };

  const handleRemoveDeliverable = (id: string) => {
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
  };

  const handleToggleQuestion = (id: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, selected: !q.selected } : q)),
    );
  };

  const handleEditQuestion = (id: string, text: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, question: text } : q)),
    );
  };

  const handleAddQuestion = (text: string, priority: QuestionPriority) => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-custom-${Date.now()}`,
        priority,
        question: text,
        reason: 'Added by builder',
        risk_type: 'Scope',
        selected: true,
      },
    ]);
    showToast('Custom question added');
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      showToast('Could not access clipboard', 'error');
    }
  };

  const handleCopyOriginal = () => {
    if (!result) return;
    void copyText(result.normalized_text, 'Client message copied');
  };

  const handleCopyMarkdown = () => {
    void copyText(formatBriefMarkdown(briefFields, deliverables), 'Draft brief copied as Markdown');
  };

  const handleCopyQuestions = (format: 'email' | 'chat') => {
    const content =
      format === 'email'
        ? formatQuestionsEmail(questions)
        : formatQuestionsChat(questions);
    if (!content) return;
    const count = questions.filter((q) => q.selected).length;
    void copyText(content, `Copied ${count} question${count === 1 ? '' : 's'} (${format})`);
  };

  const missingFieldsCount = useMemo(
    () => briefFields.filter((f) => f.authorship === 'To be confirmed').length,
    [briefFields],
  );

  return (
    <div className="min-h-screen p-3 sm:p-5 lg:p-6">
      <div className="space-y-4 sm:space-y-5">
        <Header
          hasResult={result !== null}
          isInputMode={mode === 'input'}
          maskEnabled={maskEnabled}
          onToggleMask={handleToggleMask}
          onOpenInfo={() => setInfoOpen(true)}
          onToggleMode={() => setMode((m) => (m === 'input' ? 'workspace' : 'input'))}
        />

        <main className="mx-auto max-w-7xl">
          {/* Error & Retry banner */}
          {error && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-sm"
              style={{
                borderColor: 'var(--accent-danger)',
                backgroundColor: 'var(--tint-danger)',
                color: 'var(--text-primary)',
              }}
            >
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  style={{ color: 'var(--accent-danger)' }}
                  aria-hidden="true"
                />
                <span>{error.message}</span>
              </div>
              {error.retryable && (
                <button
                  type="button"
                  onClick={() => void runAnalysis(rawText)}
                  className="btn-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
          )}

          {mode === 'input' || !result ? (
            <InputPane
              rawText={rawText}
              onChangeRaw={setRawText}
              maskEnabled={maskEnabled}
              onToggleMask={handleToggleMask}
              isLoading={isLoading}
              onAnalyze={() => void runAnalysis(rawText)}
            />
          ) : (
            <div className="space-y-4 sm:space-y-5">
              <AuditSummaryBar
                summary={result.audit_summary}
                missingFieldsCount={missingFieldsCount}
                tensionCount={result.feasibility_tensions.length}
              />

              <div
                ref={workspaceRef}
                className="relative grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                <ConnectorOverlay
                  containerRef={workspaceRef}
                  activeCardId={activeCardId}
                  activeKey={activeSpans.map((s) => `${s.start}:${s.end}`).join(',')}
                />

                {/* Left Pane: Sticky Annotated Client Message */}
                <div className="lg:col-span-5">
                  <QuoteHighlighter
                    data={result}
                    activeSpans={activeSpans}
                    maskEnabled={maskEnabled}
                    onClearActive={handleClearActive}
                    onCopyOriginal={handleCopyOriginal}
                    onSelectSample={handleSelectSample}
                    onEditOriginal={() => setMode('input')}
                  />
                </div>

                {/* Right Pane: Stacked Tensions → Draft Brief → Client Questions */}
                <div className="space-y-5 lg:col-span-7">
                  <ReviewPanel
                    data={result}
                    activeCardId={activeCardId}
                    onHighlight={handleHighlight}
                  />
                  <DraftBriefEditor
                    fields={briefFields}
                    deliverables={deliverables}
                    activeCardId={activeCardId}
                    onUpdateField={handleUpdateField}
                    onResetField={handleResetField}
                    onToggleDeliverable={handleToggleDeliverable}
                    onAddDeliverable={handleAddDeliverable}
                    onRemoveDeliverable={handleRemoveDeliverable}
                    onHighlight={handleHighlight}
                    onCopyMarkdown={handleCopyMarkdown}
                  />
                  <QuestionsPanel
                    questions={questions}
                    onToggleQuestion={handleToggleQuestion}
                    onEditQuestion={handleEditQuestion}
                    onAddQuestion={handleAddQuestion}
                    onRemoveQuestion={handleRemoveQuestion}
                    onCopyQuestions={handleCopyQuestions}
                    onCopyDraftBrief={handleCopyMarkdown}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <InfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
