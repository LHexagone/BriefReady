import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { AuditSummaryBar } from './components/AuditSummaryBar';
import { BenchmarksModal } from './components/BenchmarksModal';
import { ChangeOrderModal } from './components/ChangeOrderModal';
import { ClientReplyView } from './components/ClientReplyView';
import { ConnectorOverlay } from './components/ConnectorOverlay';
import { DraftBriefEditor } from './components/DraftBriefEditor';
import { Header } from './components/Header';
import { InfoModal } from './components/InfoModal';
import { InputPane } from './components/InputPane';
import { InteractiveBackground } from './components/InteractiveBackground';
import { QuestionsPanel } from './components/QuestionsPanel';
import { QuoteHighlighter } from './components/QuoteHighlighter';
import { ResolutionDrawer } from './components/ResolutionDrawer';
import { ReviewPanel } from './components/ReviewPanel';
import { ScopeLockModal } from './components/ScopeLockModal';
import { Toast, type ToastState } from './components/Toast';
import { SAMPLE_MESSAGES } from './data/samples';
import type {
  AnalyzeResponse,
  BriefFieldUpdate,
  DraftBrief,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  HighlightSpan,
  PersistedWorkspace,
  PromotedDeliverable,
  QuestionPriority,
  ResolutionDiff,
  ResolvedTension,
  ScopeLockState,
  WorkspaceSnapshot,
} from './types/brief';
import {
  ApiError,
  analyzeMessage,
  analyzeUpload,
  pingHealth,
  resolveBrief,
} from './utils/api';
import {
  computeScopeLockHash,
  downloadTextFile,
  exportBriefPdf,
  exportBriefWordDoc,
  formatClientReadyHtml,
  formatClientReadyMarkdown,
  formatDeliverablesCsv,
  formatMilestonesIcs,
  getExportFileBaseName,
  serializeWorkspaceJson,
} from './utils/exporters';
import {
  buildQaShareUrl,
  parseQaShareHash,
  parseReplyShareHash,
  type SharedQaPayload,
} from './utils/shareLink';
import {
  formatBriefMarkdown,
  formatQuestionsChat,
  formatQuestionsEmail,
  resolveMatchingQuestions,
} from './utils/formatters';
import {
  buildOcrTextFile,
  getFileKey,
  isImageFile,
  isPdfFile,
  processFileForOcr,
  type FileOcrState,
} from './utils/ocr';
import { maskPII } from './utils/piiMasker';
import {
  clearAllLocalHistory,
  deleteSnapshot,
  isLocalHistoryEnabled,
  listSnapshots,
  loadActiveWorkspace,
  saveActiveWorkspace,
  saveSnapshot,
  setLocalHistoryEnabled,
} from './utils/storage';

const INITIAL_LOCK: ScopeLockState = {
  locked: false,
  lockedAt: null,
  acknowledgedAssumptions: [],
};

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
    history: [],
  }));
}

function toDraftBriefObject(fields: EditableBriefField[]): DraftBrief {
  const map = Object.fromEntries(
    fields.map((f) => [
      f.key,
      {
        key: f.key,
        label: f.label,
        value: f.value,
        authorship: f.authorship,
        supporting_quotes: f.supporting_quotes,
        builder_notes: f.builder_notes,
      },
    ]),
  );
  return map as unknown as DraftBrief;
}

export default function App() {
  const [rawText, setRawText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [fileOcrStates, setFileOcrStates] = useState<Record<string, FileOcrState>>({});
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [mode, setMode] = useState<'input' | 'workspace'>('input');
  const [maskEnabled, setMaskEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [slowLoading, setSlowLoading] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);

  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [briefFields, setBriefFields] = useState<EditableBriefField[]>([]);
  const [deliverables, setDeliverables] = useState<EditableDeliverable[]>([]);
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);
  const [activeSpans, setActiveSpans] = useState<HighlightSpan[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'all' | 'risks' | 'brief' | 'questions' | 'resolve'>('risks');
  const [exportMenuSignal, setExportMenuSignal] = useState(0);

  // Improvement 2 state
  const [resolvedTensions, setResolvedTensions] = useState<Record<string, ResolvedTension>>({});
  const [replyRound, setReplyRound] = useState(1);
  const [isResolving, setIsResolving] = useState(false);
  const [pendingDiff, setPendingDiff] = useState<ResolutionDiff | null>(null);
  const [scopeLock, setScopeLock] = useState<ScopeLockState>(INITIAL_LOCK);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [hasExported, setHasExported] = useState(false);
  const [unmaskOnExport, setUnmaskOnExport] = useState(false);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('briefready_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('briefready_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Improvement 3 state (opt-in defaults to OFF)
  const [localHistoryEnabled, setHistoryEnabledState] = useState<boolean>(() =>
    isLocalHistoryEnabled(),
  );
  const [snapshots, setSnapshots] = useState<WorkspaceSnapshot[]>(() => listSnapshots());
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [infoOpen, setInfoOpen] = useState(false);
  const [benchmarksOpen, setBenchmarksOpen] = useState(false);
  const [changeOrderOpen, setChangeOrderOpen] = useState(false);
  const [sharedQaPayload, setSharedQaPayload] = useState<SharedQaPayload | null>(() =>
    typeof window !== 'undefined' ? parseQaShareHash(window.location.hash) : null,
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const slowTimer = useRef<number | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const ocrControllersRef = useRef<Map<string, AbortController>>(new Map());
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controllers = ocrControllersRef.current;
    return () => {
      for (const ctrl of controllers.values()) {
        ctrl.abort();
      }
      controllers.clear();
    };
  }, []);

  const handleFilesChange = useCallback((nextFiles: File[]) => {
    setFiles(nextFiles);
    const nextKeys = new Set(nextFiles.map((f) => getFileKey(f)));

    // Abort and clean up removed files
    for (const [key, ctrl] of ocrControllersRef.current.entries()) {
      if (!nextKeys.has(key)) {
        ctrl.abort();
        ocrControllersRef.current.delete(key);
      }
    }

    setFileOcrStates((prev) => {
      const next: Record<string, FileOcrState> = {};
      for (const key of nextKeys) {
        if (prev[key]) next[key] = prev[key];
      }
      return next;
    });

    for (const file of nextFiles) {
      const key = getFileKey(file);
      if (!isImageFile(file.name) && !isPdfFile(file.name)) continue;
      if (ocrControllersRef.current.has(key)) continue;

      const controller = new AbortController();
      ocrControllersRef.current.set(key, controller);

      const initialLabel = isPdfFile(file.name) ? 'Checking PDF...' : 'Loading OCR...';
      setFileOcrStates((prev) => {
        if (prev[key]?.status === 'done' || prev[key]?.status === 'processing') return prev;
        return {
          ...prev,
          [key]: { status: 'processing', progress: 0, stageLabel: initialLabel, usedOcr: false },
        };
      });

      void processFileForOcr(file, {
        signal: controller.signal,
        onProgress: (progress, stageLabel) => {
          if (controller.signal.aborted) return;
          setFileOcrStates((prev) => ({
            ...prev,
            [key]: {
              ...(prev[key] ?? { usedOcr: false }),
              status: 'processing',
              progress,
              stageLabel,
            },
          }));
        },
      })
        .then((ocrResult) => {
          if (controller.signal.aborted) return;
          setFileOcrStates((prev) => ({
            ...prev,
            [key]: {
              status: 'done',
              progress: 100,
              usedOcr: ocrResult.usedOcr,
              extractedText: ocrResult.text ?? undefined,
              pageCount: ocrResult.pageCount,
              truncatedPages: ocrResult.truncatedPages,
            },
          }));
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          const message =
            err instanceof Error ? err.message : `Could not extract text from '${file.name}'.`;
          setFileOcrStates((prev) => ({
            ...prev,
            [key]: {
              status: 'error',
              progress: 0,
              usedOcr: false,
              error: message,
            },
          }));
        })
        .finally(() => {
          if (ocrControllersRef.current.get(key) === controller) {
            ocrControllersRef.current.delete(key);
          }
        });
    }
  }, []);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const handleAddExclusion = useCallback(
    (clause: string) => {
      const trimmed = clause.trim();
      if (!trimmed) return;
      setExclusions((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
      showToast('Added Out-of-Scope boundary clause');
    },
    [showToast],
  );

  const handleQuickResolveTension = useCallback(
    (tensionId: string, choice: 'a' | 'b') => {
      if (!result) return;
      const tension = result.feasibility_tensions.find((t) => t.id === tensionId);
      if (!tension) return;
      const quote = choice === 'a' ? tension.quote_a : tension.quote_b;
      const start = choice === 'a' ? tension.start_a : tension.start_b;
      const end = choice === 'a' ? tension.end_a : tension.end_b;
      const segId = choice === 'a' ? tension.segment_id_a : tension.segment_id_b;
      const srcLabel = choice === 'a' ? tension.source_label_a : tension.source_label_b;
      setResolvedTensions((prev) => ({
        ...prev,
        [tension.id]: {
          tension_id: tension.id,
          title: tension.title,
          resolution_summary: `Selected Quote ${choice.toUpperCase()} as authoritative.`,
          verified_quote: {
            quote,
            start_index: start,
            end_index: end,
            segment_id: segId ?? null,
            source_label: srcLabel ?? 'Client Message',
          },
        },
      }));
      showToast(`Tension resolved using Quote ${choice.toUpperCase()}`);
    },
    [result, showToast],
  );

  // Wake Render free-tier backend early on app load & inspect hash routes
  useEffect(() => {
    void pingHealth();
    const handleHash = () => {
      const h = window.location.hash;
      setSharedQaPayload(parseQaShareHash(h));
      if (h === '#benchmarks') setBenchmarksOpen(true);
      const reply = parseReplyShareHash(h);
      if (reply && reply.answers.length > 0) {
        const answerMap = new Map(reply.answers.map((a) => [a.question_id, a.answer]));
        setQuestions((prev) =>
          prev.map((q) =>
            answerMap.has(q.id) ? { ...q, inline_answer: answerMap.get(q.id) } : q,
          ),
        );
        setRightTab('resolve');
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        showToast(`Imported ${reply.answers.length} client answer${reply.answers.length === 1 ? '' : 's'} — ready to verify`);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [showToast]);

  // Restore draft ONLY if user explicitly opted in to local history
  useEffect(() => {
    if (!isLocalHistoryEnabled()) return;
    const saved = loadActiveWorkspace();
    if (!saved) return;
    setRawText(saved.rawText);
    setResult(saved.result);
    setBriefFields(saved.briefFields);
    setDeliverables(saved.deliverables);
    setQuestions(saved.questions);
    setResolvedTensions(saved.resolvedTensions ?? {});
    setReplyRound(saved.replyRound ?? 1);
    setScopeLock(saved.scopeLock ?? INITIAL_LOCK);
    setActiveSampleId(saved.activeSampleId ?? null);
    setMode('workspace');
    showToast('Draft restored from local browser storage');
  }, [showToast]);

  // Auto-save active workspace when local history is enabled
  useEffect(() => {
    if (!localHistoryEnabled || !result) return;
    const payload: PersistedWorkspace = {
      rawText,
      result,
      briefFields,
      deliverables,
      questions,
      resolvedTensions,
      replyRound,
      scopeLock,
      activeSampleId,
      updatedAt: new Date().toISOString(),
    };
    const res = saveActiveWorkspace(payload);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    } else if (res.ok && storageWarning) {
      setStorageWarning(null);
    }
  }, [
    localHistoryEnabled,
    result,
    rawText,
    briefFields,
    deliverables,
    questions,
    resolvedTensions,
    replyRound,
    scopeLock,
    activeSampleId,
    storageWarning,
  ]);

  // Countdown timer for HTTP 429
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const id = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [retryCountdown]);

  // Escape clears active highlight focus when drawers/modals are closed
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !infoOpen && !lockModalOpen) {
        setActiveSpans([]);
        setActiveCardId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen, lockModalOpen]);

  const runAnalysis = useCallback(
    async (textToAnalyze: string, filesToUpload: File[] = files) => {
      if (filesToUpload.length > 0) {
        const stillProcessing = filesToUpload.some(
          (f) => fileOcrStates[getFileKey(f)]?.status === 'processing',
        );
        if (stillProcessing) return;

        const failedState = filesToUpload
          .map((f) => fileOcrStates[getFileKey(f)])
          .find((s) => s?.status === 'error');
        if (failedState) {
          setError({
            message: failedState.error ?? 'Remove the unreadable file before reviewing.',
            retryable: false,
          });
          return;
        }
      }

      // Cancel any stale in-flight request
      if (analyzeAbortRef.current) {
        analyzeAbortRef.current.abort();
      }
      const controller = new AbortController();
      analyzeAbortRef.current = controller;

      setError(null);
      setIsLoading(true);
      setSlowLoading(false);
      if (slowTimer.current) window.clearTimeout(slowTimer.current);
      slowTimer.current = window.setTimeout(() => setSlowLoading(true), 6000);

      try {
        const payloadText = maskEnabled ? maskPII(textToAnalyze).maskedText : textToAnalyze;
        const preparedFiles = filesToUpload.map((file) => {
          const ocrState = fileOcrStates[getFileKey(file)];
          if (ocrState?.usedOcr && ocrState.extractedText) {
            const textForUpload = maskEnabled
              ? maskPII(ocrState.extractedText).maskedText
              : ocrState.extractedText;
            return buildOcrTextFile(file.name, textForUpload);
          }
          return file;
        });

        const data =
          preparedFiles.length > 0
            ? await analyzeUpload(preparedFiles, payloadText, maskEnabled, controller.signal)
            : await analyzeMessage(payloadText, controller.signal);

        if (controller.signal.aborted) return;

        setResult(data);
        setBriefFields(toEditableBrief(data));
        setDeliverables(data.deliverables_checklist.map((d) => ({ ...d })));
        setQuestions(
          data.client_questions.map((q) => ({
            ...q,
            selected: q.priority === 'P0',
            inline_answer: '',
          })),
        );
        setResolvedTensions({});
        setPendingDiff(null);
        setReplyRound(1);
        setScopeLock(INITIAL_LOCK);
        setHasExported(false);
        setActiveSpans([]);
        setActiveCardId(null);
        setRightTab(
          data.feasibility_tensions.length > 0 || data.vague_terms.length > 0 ? 'risks' : 'brief',
        );
        setMode('workspace');
        showToast('Brief reviewed — quotes verified word-for-word');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError) {
          if (err.status === 429 && err.retryAfterSeconds) {
            setRetryCountdown(err.retryAfterSeconds);
          }
          setError({ message: err.message, retryable: err.retryable });
        } else {
          setError({
            message: 'Something went wrong while analyzing the message. Please try again.',
            retryable: true,
          });
        }
      } finally {
        if (slowTimer.current) window.clearTimeout(slowTimer.current);
        if (analyzeAbortRef.current === controller) {
          setIsLoading(false);
          setSlowLoading(false);
        }
      }
    },
    [files, fileOcrStates, maskEnabled, showToast],
  );

  const runResolve = useCallback(
    async (replyText: string) => {
      if (!result) return;
      const inlineAnswers = questions
        .filter((q) => (q.inline_answer ?? '').trim().length > 0)
        .map((q) => ({
          question_id: q.id,
          question_text: q.question,
          client_answer: maskEnabled
            ? maskPII(q.inline_answer ?? '').maskedText
            : (q.inline_answer ?? '').trim(),
        }));
      const maskedReply = maskEnabled ? maskPII(replyText).maskedText : replyText;

      setIsResolving(true);
      setError(null);
      try {
        const diff = await resolveBrief({
          current_brief: toDraftBriefObject(briefFields),
          open_tensions: result.feasibility_tensions.filter((t) => !resolvedTensions[t.id]),
          deliverables,
          original_segments: result.segments ?? [],
          client_reply_text: maskedReply,
          question_answers: inlineAnswers,
          reply_round: replyRound,
        });
        setPendingDiff(diff);
        setRightTab('resolve');
        showToast(
          `Verified ${diff.verified_quotes_count} resolution quote${diff.verified_quotes_count === 1 ? '' : 's'}`,
        );
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 429 && err.retryAfterSeconds) {
            setRetryCountdown(err.retryAfterSeconds);
          }
          setError({ message: err.message, retryable: err.retryable });
        } else {
          setError({
            message: 'Could not verify client reply. Please try again.',
            retryable: true,
          });
        }
      } finally {
        setIsResolving(false);
      }
    },
    [result, questions, briefFields, resolvedTensions, deliverables, replyRound, maskEnabled, showToast],
  );

  const handleAcceptTension = (rt: ResolvedTension) => {
    const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
    const riskType = result?.feasibility_tensions.find((t) => t.id === rt.tension_id)?.risk_type;
    setResolvedTensions((prev) => ({ ...prev, [rt.tension_id]: rt }));
    setQuestions((prev) =>
      resolveMatchingQuestions(prev, {
        kind: 'tension',
        riskType,
        title: rt.title,
        summary: rt.resolution_summary,
        quote: rt.verified_quote.quote,
        source: rt.verified_quote.source_label ?? label,
      }),
    );
    setPendingDiff((prev) =>
      prev
        ? {
            ...prev,
            resolved_tensions: prev.resolved_tensions.filter((x) => x.tension_id !== rt.tension_id),
          }
        : null,
    );
    showToast(`Resolved tension: ${rt.title}`);
  };

  const handleAcceptField = (fu: BriefFieldUpdate) => {
    const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
    setBriefFields((prev) =>
      prev.map((f) => {
        if (f.key !== fu.field_key) return f;
        return {
          ...f,
          value: fu.proposed_value,
          authorship: 'Client-Stated',
          supporting_quotes: [...f.supporting_quotes, fu.verified_quote],
          history: [
            ...(f.history ?? []),
            {
              timestamp: new Date().toLocaleTimeString(),
              from: f.authorship,
              to: 'Client-Stated',
              source: label,
            },
          ],
        };
      }),
    );
    setQuestions((prev) =>
      resolveMatchingQuestions(prev, {
        kind: 'field',
        fieldKey: fu.field_key,
        fieldLabel: fu.field_label,
        quote: fu.verified_quote.quote,
        source: fu.verified_quote.source_label ?? label,
      }),
    );
    setPendingDiff((prev) =>
      prev
        ? {
            ...prev,
            updated_brief_fields: prev.updated_brief_fields.filter(
              (x) => x.field_key !== fu.field_key,
            ),
          }
        : null,
    );
    showToast(`Updated ${fu.field_label} (Client-Stated)`);
  };

  const handleAcceptDeliverable = (pd: PromotedDeliverable) => {
    const label = pendingDiff?.reply_source_label ?? `Client Reply #${replyRound}`;
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === pd.deliverable_id
          ? { ...d, status: 'Confirmed', quote: pd.verified_quote.quote }
          : d,
      ),
    );
    setQuestions((prev) =>
      resolveMatchingQuestions(prev, {
        kind: 'deliverable',
        item: pd.item,
        quote: pd.verified_quote.quote,
        source: pd.verified_quote.source_label ?? label,
      }),
    );
    setPendingDiff((prev) =>
      prev
        ? {
            ...prev,
            promoted_deliverables: prev.promoted_deliverables.filter(
              (x) => x.deliverable_id !== pd.deliverable_id,
            ),
          }
        : null,
    );
    showToast(`Confirmed deliverable: ${pd.item}`);
  };

  const handleRejectItem = (kind: 'tension' | 'field' | 'deliverable', id: string) => {
    setPendingDiff((prev) => {
      if (!prev) return null;
      if (kind === 'tension') {
        return {
          ...prev,
          resolved_tensions: prev.resolved_tensions.filter((x) => x.tension_id !== id),
        };
      }
      if (kind === 'field') {
        return {
          ...prev,
          updated_brief_fields: prev.updated_brief_fields.filter((x) => x.field_key !== id),
        };
      }
      return {
        ...prev,
        promoted_deliverables: prev.promoted_deliverables.filter((x) => x.deliverable_id !== id),
      };
    });
  };

  const handleAcceptAll = () => {
    if (!pendingDiff) return;
    const label = pendingDiff.reply_source_label ?? `Client Reply #${replyRound}`;
    pendingDiff.resolved_tensions.forEach(handleAcceptTension);
    pendingDiff.updated_brief_fields.forEach(handleAcceptField);
    pendingDiff.promoted_deliverables.forEach(handleAcceptDeliverable);
    setQuestions((prev) =>
      resolveMatchingQuestions(prev, { kind: 'inline_answers', source: label }),
    );
    setPendingDiff(null);
    setReplyRound((r) => r + 1);
    showToast('All verified updates applied to brief');
  };

  const handleToggleQuestionResolved = (id: string) => {
    if (scopeLock.locked) return;
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        if (q.resolved) {
          return { ...q, resolved: false, selected: q.priority === 'P0' };
        }
        return {
          ...q,
          resolved: true,
          selected: false,
          resolved_source: q.resolved_source ?? 'Marked resolved',
        };
      }),
    );
  };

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
    handleFilesChange([]);
    setActiveSampleId(sampleId);
    void runAnalysis(found.text, []);
  };

  const handleUpdateField = (key: string, value: string, builderNotes: string) => {
    if (scopeLock.locked) return;
    setBriefFields((prev) =>
      prev.map((f) => {
        if (f.key !== key) return f;
        const edited = value !== f.original_value || builderNotes.trim().length > 0;
        const nextAuth = edited ? 'Builder-Added' : f.original_authorship;
        const changedAuth = nextAuth !== f.authorship;
        return {
          ...f,
          value,
          builder_notes: builderNotes,
          authorship: nextAuth,
          history: changedAuth
            ? [
                ...(f.history ?? []),
                {
                  timestamp: new Date().toLocaleTimeString(),
                  from: f.authorship,
                  to: nextAuth,
                  source: 'Builder-Added Edit',
                },
              ]
            : f.history,
        };
      }),
    );
  };

  const handleResetField = (key: string) => {
    if (scopeLock.locked) return;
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
    if (scopeLock.locked) return;
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, status: d.status === 'Confirmed' ? 'To be confirmed' : 'Confirmed' }
          : d,
      ),
    );
  };

  const handleAddDeliverable = (label: string) => {
    if (scopeLock.locked) return;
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
    if (scopeLock.locked) return;
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
  };

  const openItemsList = useMemo(() => {
    const items: string[] = [];
    if (result) {
      for (const t of result.feasibility_tensions) {
        if (!resolvedTensions[t.id]) {
          items.push(`Unresolved Tension: ${t.title}`);
        }
      }
    }
    for (const f of briefFields) {
      if (f.authorship === 'To be confirmed') {
        items.push(`${f.label} (To be confirmed)`);
      }
    }
    return items;
  }, [result, resolvedTensions, briefFields]);

  const applyScopeLock = async (acknowledgedAssumptions: string[], toastMsg: string) => {
    const lockedAt = new Date().toISOString();
    const lockHash = await computeScopeLockHash({
      title: projectTitle || 'Project Scope Brief',
      lockedAt,
      fields: briefFields,
      deliverables,
      assumptions: acknowledgedAssumptions,
    });
    setScopeLock({
      locked: true,
      lockedAt,
      acknowledgedAssumptions,
      lockHash,
    });
    showToast(`${toastMsg} (#${lockHash.slice(0, 8)})`);
  };

  const handleRequestLockScope = () => {
    if (openItemsList.length > 0) {
      setLockModalOpen(true);
      return;
    }
    void applyScopeLock([], 'Scope locked for export');
  };

  const handleConfirmLockScope = (acknowledgedAssumptions: string[]) => {
    setLockModalOpen(false);
    void applyScopeLock(acknowledgedAssumptions, 'Scope locked with Open Assumptions');
  };

  const piiReplacements = useMemo(
    () => (maskEnabled && rawText ? maskPII(rawText).replacements : []),
    [maskEnabled, rawText],
  );

  const exportBundle = useMemo(
    () => ({
      data: result,
      fields: briefFields,
      deliverables,
      questions,
      resolvedTensions,
      scopeLock,
      exclusions,
      unmaskPii: unmaskOnExport,
      piiReplacements,
    }),
    [result, briefFields, deliverables, questions, resolvedTensions, scopeLock, exclusions, unmaskOnExport, piiReplacements],
  );

  const getSlug = () => getExportFileBaseName(briefFields);

  const handleExportPdf = () => {
    const fileBaseName = getSlug();
    const ok = exportBriefPdf(exportBundle);
    if (ok) {
      setHasExported(true);
      showToast(`Opening print-to-PDF view (${fileBaseName}.pdf)`);
    } else {
      showToast('Could not open print view', 'error');
    }
  };

  const handleExportMarkdown = () => {
    const filename = `${getSlug()}.md`;
    downloadTextFile(
      formatClientReadyMarkdown(exportBundle),
      filename,
      'text/markdown;charset=utf-8',
    );
    setHasExported(true);
    showToast(`Downloaded ${filename}`);
  };

  const handleExportHtml = () => {
    const filename = `${getSlug()}.html`;
    downloadTextFile(
      formatClientReadyHtml(exportBundle),
      filename,
      'text/html;charset=utf-8',
    );
    setHasExported(true);
    showToast(`Downloaded ${filename}`);
  };

  const handleToggleLocalHistory = (enabled: boolean) => {
    const res = setLocalHistoryEnabled(enabled);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
      return;
    }
    setHistoryEnabledState(enabled);
    showToast(
      enabled
        ? 'Local draft history enabled (browser only)'
        : 'Local draft history disabled',
    );
  };

  const handleSaveSnapshot = (name: string) => {
    if (!result) return;
    const res = saveSnapshot(name, {
      rawText,
      result,
      briefFields,
      deliverables,
      questions,
      resolvedTensions,
      replyRound,
      scopeLock,
      activeSampleId,
      updatedAt: new Date().toISOString(),
    });
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
      showToast(res.error, 'error');
      return;
    }
    setSnapshots(listSnapshots());
    showToast(`Saved snapshot: ${name}`);
  };

  const handleResumeSnapshot = (snap: WorkspaceSnapshot) => {
    const w = snap.workspace;
    setRawText(w.rawText);
    setResult(w.result);
    setBriefFields(w.briefFields);
    setDeliverables(w.deliverables);
    setQuestions(w.questions);
    setResolvedTensions(w.resolvedTensions ?? {});
    setReplyRound(w.replyRound ?? 1);
    setScopeLock(w.scopeLock ?? INITIAL_LOCK);
    setActiveSampleId(w.activeSampleId ?? null);
    setMode('workspace');
    showToast(`Resumed snapshot: ${snap.name}`);
  };

  const handleDeleteSnapshot = (id: string) => {
    deleteSnapshot(id);
    setSnapshots(listSnapshots());
    showToast('Snapshot deleted');
  };

  const handleClearAllHistory = () => {
    clearAllLocalHistory();
    setSnapshots([]);
    setStorageWarning(null);
    showToast('All local browser history cleared');
  };

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      showToast('Could not access clipboard', 'error');
    }
  };

  const missingFieldsCount = useMemo(
    () => briefFields.filter((f) => f.authorship === 'To be confirmed').length,
    [briefFields],
  );

  const openTensionsCount = useMemo(
    () => (result ? result.feasibility_tensions.filter((t) => !resolvedTensions[t.id]).length : 0),
    [result, resolvedTensions],
  );

  const risksAndVagueCount = useMemo(
    () => openTensionsCount + (result ? result.vague_terms.length : 0),
    [openTensionsCount, result],
  );

  const openQuestionsCount = useMemo(
    () => questions.filter((q) => !q.resolved).length,
    [questions],
  );

  const resolvedQuestionsCount = useMemo(
    () => questions.filter((q) => q.resolved).length,
    [questions],
  );

  const selectedQuestionsCount = useMemo(
    () => questions.filter((q) => q.selected && !q.resolved).length,
    [questions],
  );

  const projectTitle = useMemo(() => {
    const raw = briefFields.find((f) => f.key === 'project_title')?.value?.trim() ?? '';
    if (raw && raw.toLowerCase() !== 'to be confirmed') return raw;
    if (activeSampleId) {
      const sample = SAMPLE_MESSAGES.find((s) => s.id === activeSampleId);
      if (sample) return sample.label;
    }
    const obj = briefFields.find((f) => f.key === 'objective')?.value?.trim() ?? '';
    if (obj && obj.toLowerCase() !== 'to be confirmed') {
      return obj.length > 48 ? `${obj.slice(0, 48).trim()}…` : obj;
    }
    return 'Project Scope Brief';
  }, [briefFields, activeSampleId]);

  const vagueTermsCount = useMemo(
    () => (result ? result.vague_terms.length : 0),
    [result],
  );

  const openP0Count = useMemo(
    () => questions.filter((q) => !q.resolved && q.priority === 'P0').length,
    [questions],
  );

  const currentStep: 1 | 2 | 3 | 4 =
    mode === 'input' || !result
      ? 1
      : hasExported
        ? 4
        : scopeLock.locked || Object.keys(resolvedTensions).length > 0
          ? 3
          : 2;

  const handleSelectStep = (step: 1 | 2 | 3 | 4) => {
    if (step === 1) {
      setMode('input');
      return;
    }
    if (!result) return;
    if (step === 2) {
      setMode('workspace');
      setRightTab('risks');
      return;
    }
    if (step === 3) {
      setMode('workspace');
      setRightTab('resolve');
      return;
    }
    if (step === 4) {
      setMode('workspace');
      setRightTab('brief');
      setExportMenuSignal((n) => n + 1);
    }
  };

  if (sharedQaPayload) {
    return (
      <ClientReplyView
        payload={sharedQaPayload}
        onBackToApp={() => {
          setSharedQaPayload(null);
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col">
      <InteractiveBackground />
      <Header
        hasResult={result !== null}
        isInputMode={mode === 'input'}
        maskEnabled={maskEnabled}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        currentStep={currentStep}
        localHistoryEnabled={localHistoryEnabled}
        snapshots={snapshots}
        canSaveSnapshot={result !== null}
        onSelectStep={handleSelectStep}
        onToggleMask={handleToggleMask}
        onOpenInfo={() => setInfoOpen(true)}
        onOpenBenchmarks={() => setBenchmarksOpen(true)}
        onToggleLocalHistory={handleToggleLocalHistory}
        onSaveSnapshot={handleSaveSnapshot}
        onResumeSnapshot={handleResumeSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onClearAllHistory={handleClearAllHistory}
        onToggleMode={() => setMode((m) => (m === 'input' ? 'workspace' : 'input'))}
      />

      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-5 sm:py-5 lg:px-6">
          {/* Storage quota warning */}
          {storageWarning && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-3 rounded-[12px] border px-4 py-2.5 text-xs"
              style={{
                borderColor: 'var(--accent-warning)',
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{storageWarning}</span>
              <button
                type="button"
                onClick={() => setStorageWarning(null)}
                className="underline"
              >
                Dismiss
              </button>
            </div>
          )}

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
                <span>
                  {error.message}
                  {retryCountdown > 0 ? ` (Retry available in ${retryCountdown}s)` : ''}
                </span>
              </div>
              {error.retryable && (
                <button
                  type="button"
                  disabled={retryCountdown > 0 || isLoading}
                  onClick={() => void runAnalysis(rawText, files)}
                  className="btn-secondary"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {retryCountdown > 0 ? `Retry (${retryCountdown}s)` : 'Retry'}
                </button>
              )}
            </div>
          )}

          {mode === 'input' || !result ? (
            <InputPane
              rawText={rawText}
              onChangeRaw={setRawText}
              files={files}
              onChangeFiles={handleFilesChange}
              fileOcrStates={fileOcrStates}
              activeSampleId={activeSampleId}
              onSelectSampleId={setActiveSampleId}
              maskEnabled={maskEnabled}
              onToggleMask={handleToggleMask}
              isLoading={isLoading}
              slowLoading={slowLoading}
              onAnalyze={() => void runAnalysis(rawText, files)}
            />
          ) : (
            <div className="space-y-4">
              <AuditSummaryBar
                projectTitle={projectTitle}
                summary={result.audit_summary}
                missingFieldsCount={missingFieldsCount}
                tensionCount={openTensionsCount}
                vagueTermsCount={vagueTermsCount}
                openP0Count={openP0Count}
                openItemsCount={openItemsList.length}
                scopeLock={scopeLock}
                openExportSignal={exportMenuSignal}
                hasMaskedPii={piiReplacements.length > 0}
                unmaskOnExport={unmaskOnExport}
                onToggleUnmaskOnExport={() => setUnmaskOnExport((v) => !v)}
                onOpenResolve={() => setRightTab('resolve')}
                onRequestLockScope={handleRequestLockScope}
                onUnlockScope={() => {
                  setScopeLock(INITIAL_LOCK);
                  showToast('Scope unlocked for editing');
                }}
                onExportPdf={handleExportPdf}
                onExportMarkdown={handleExportMarkdown}
                onExportHtml={handleExportHtml}
                onExportWordDoc={() => {
                  exportBriefWordDoc(exportBundle);
                  setHasExported(true);
                  showToast(`Downloaded ${getSlug()}.doc`);
                }}
                onExportCsv={() => {
                  const filename = `${getSlug()}-deliverables.csv`;
                  downloadTextFile(
                    formatDeliverablesCsv(deliverables),
                    filename,
                    'text/csv;charset=utf-8',
                  );
                  showToast(`Downloaded ${filename}`);
                }}
                onExportIcs={() => {
                  const filename = `${getSlug()}-milestones.ics`;
                  const timelineVal =
                    briefFields.find((f) => f.key === 'timeline')?.value ?? '';
                  downloadTextFile(
                    formatMilestonesIcs(projectTitle, timelineVal, deliverables),
                    filename,
                    'text/calendar;charset=utf-8',
                  );
                  showToast(`Downloaded ${filename}`);
                }}
                onExportJson={() => {
                  if (!result) return;
                  const filename = `${getSlug()}.briefready.json`;
                  downloadTextFile(
                    serializeWorkspaceJson({
                      rawText,
                      result,
                      briefFields,
                      deliverables,
                      questions,
                      resolvedTensions,
                      replyRound,
                      scopeLock,
                      exclusions,
                      activeSampleId,
                      updatedAt: new Date().toISOString(),
                    }),
                    filename,
                    'application/json;charset=utf-8',
                  );
                  showToast(`Downloaded ${filename}`);
                }}
                onOpenChangeOrder={() => setChangeOrderOpen(true)}
                onCopyMarkdown={() =>
                  void copyText(
                    formatBriefMarkdown(briefFields, deliverables),
                    'Draft brief copied as Markdown',
                  )
                }
              />

              <div
                ref={workspaceRef}
                className="relative grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
              >
                {isLoading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="animate-fade-in absolute inset-0 z-30 flex items-start justify-center rounded-[14px] bg-[#0e1015]/75 pt-24 backdrop-blur-[2px]"
                  >
                    <div className="panel flex flex-col items-center gap-2 px-6 py-4 text-center shadow-2xl">
                      <Loader2 className="h-5 w-5 animate-spin text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#e2e6ec]">Analyzing brief…</p>
                      {slowLoading && (
                        <p className="text-[11px] text-[#c9ab6b]">
                          Server is waking up (15–45s on first request)…
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <ConnectorOverlay
                  containerRef={workspaceRef}
                  activeCardId={activeCardId}
                  activeKey={activeSpans.map((s) => `${s.start}:${s.end}`).join(',')}
                />

                {/* Left Pane */}
                <div className="lg:col-span-5">
                  <QuoteHighlighter
                    data={result}
                    activeSpans={activeSpans}
                    maskEnabled={maskEnabled}
                    onClearActive={() => {
                      setActiveSpans([]);
                      setActiveCardId(null);
                    }}
                    onCopyOriginal={() =>
                      void copyText(result.normalized_text, 'Client message copied')
                    }
                    onSelectSample={handleSelectSample}
                    onEditOriginal={() => setMode('input')}
                    onSelectQuote={(cardId, span, targetTab) => {
                      if (rightTab !== 'all' && rightTab !== targetTab) {
                        setRightTab(targetTab);
                      }
                      setActiveSpans([span]);
                      setActiveCardId(cardId);
                      window.requestAnimationFrame(() => {
                        const target = workspaceRef.current?.querySelector(
                          `[data-connector-card="${cardId}"]`,
                        );
                        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      });
                    }}
                  />
                </div>

                {/* Right Pane */}
                <div className="space-y-4 lg:col-span-7">
                  {/* Right-pane focus tabs */}
                  <div className="flex overflow-x-auto">
                    <div
                      role="tablist"
                      aria-label="Workspace sections"
                      className="inline-flex min-w-max items-center gap-1 rounded-[10px] border border-[#242834] bg-[#14171e] p-1"
                    >
                      {(
                        [
                          { id: 'all', label: 'All', badge: null },
                          {
                            id: 'risks',
                            label: 'Risks & Proof',
                            badge: risksAndVagueCount > 0 ? String(risksAndVagueCount) : null,
                          },
                          {
                            id: 'brief',
                            label: 'Draft Brief',
                            badge: scopeLock.locked
                              ? 'Locked'
                              : missingFieldsCount > 0
                                ? `${missingFieldsCount} TBC`
                                : null,
                          },
                          {
                            id: 'questions',
                            label: 'Questions',
                            badge:
                              questions.length > 0 && openQuestionsCount === 0
                                ? 'Done'
                                : resolvedQuestionsCount > 0
                                  ? `${openQuestionsCount} open`
                                  : `${selectedQuestionsCount}/${questions.length}`,
                          },
                          {
                            id: 'resolve',
                            label: 'Resolve',
                            badge: openItemsList.length > 0 ? String(openItemsList.length) : 'Done',
                          },
                        ] as const
                      ).map((tab) => {
                        const active = rightTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => {
                              setRightTab(tab.id);
                              if (tab.id !== 'all') {
                                setActiveCardId(null);
                                setActiveSpans([]);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'bg-[#1e222c] text-[#e2e6ec] shadow-sm'
                                : 'text-[#8b95a5] hover:text-[#e2e6ec]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            {tab.badge && (
                              <span
                                className="rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none"
                                style={{
                                  backgroundColor:
                                    tab.badge === 'Done'
                                      ? 'var(--tint-success)'
                                      : active
                                        ? 'var(--tint-info)'
                                        : 'rgba(139, 149, 165, 0.1)',
                                  color:
                                    tab.badge === 'Done'
                                      ? 'var(--accent-success)'
                                      : active
                                        ? 'var(--accent-info)'
                                        : 'var(--text-muted)',
                                }}
                              >
                                {tab.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(rightTab === 'all' || rightTab === 'risks') && (
                    <ReviewPanel
                      data={result}
                      activeCardId={activeCardId}
                      resolvedTensions={resolvedTensions}
                      onHighlight={(spans, cardId) => {
                        setActiveSpans(spans);
                        setActiveCardId(cardId);
                      }}
                      onQuickResolveTension={handleQuickResolveTension}
                      onAskClientTension={() => setRightTab('questions')}
                      onAddExclusion={handleAddExclusion}
                    />
                  )}
                  {(rightTab === 'all' || rightTab === 'brief') && (
                    <DraftBriefEditor
                      fields={briefFields}
                      deliverables={deliverables}
                      exclusions={exclusions}
                      activeCardId={activeCardId}
                      scopeLock={scopeLock}
                      onUpdateField={handleUpdateField}
                      onResetField={handleResetField}
                      onToggleDeliverable={handleToggleDeliverable}
                      onAddDeliverable={handleAddDeliverable}
                      onRemoveDeliverable={handleRemoveDeliverable}
                      onAddExclusion={handleAddExclusion}
                      onRemoveExclusion={(idx) =>
                        setExclusions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      onHighlight={(spans, cardId) => {
                        setActiveSpans(spans);
                        setActiveCardId(cardId);
                      }}
                      onCopyMarkdown={() =>
                        void copyText(
                          formatBriefMarkdown(briefFields, deliverables),
                          'Draft brief copied as Markdown',
                        )
                      }
                    />
                  )}
                  {(rightTab === 'all' || rightTab === 'questions') && (
                    <QuestionsPanel
                      questions={questions}
                      scopeLocked={scopeLock.locked}
                      isResolving={isResolving}
                      onToggleQuestion={(id) =>
                        setQuestions((prev) =>
                          prev.map((q) => (q.id === id ? { ...q, selected: !q.selected } : q)),
                        )
                      }
                      onSelectPreset={(preset) =>
                        setQuestions((prev) =>
                          prev.map((q) =>
                            q.resolved
                              ? q
                              : {
                                  ...q,
                                  selected:
                                    preset === 'all'
                                      ? true
                                      : preset === 'none'
                                        ? false
                                        : q.priority === 'P0',
                                },
                          ),
                        )
                      }
                      onToggleResolved={handleToggleQuestionResolved}
                      onEditQuestion={(id, text) =>
                        setQuestions((prev) =>
                          prev.map((q) => (q.id === id ? { ...q, question: text } : q)),
                        )
                      }
                      onAnswerChange={(id, answer) =>
                        setQuestions((prev) =>
                          prev.map((q) => (q.id === id ? { ...q, inline_answer: answer } : q)),
                        )
                      }
                      onApplyInlineAnswers={() => void runResolve('')}
                      onAddQuestion={(text: string, priority: QuestionPriority) => {
                        setQuestions((prev) => [
                          ...prev,
                          {
                            id: `q-custom-${Date.now()}`,
                            priority,
                            question: text,
                            reason: 'Added by builder',
                            risk_type: 'Scope',
                            selected: true,
                            inline_answer: '',
                          },
                        ]);
                        showToast('Custom question added');
                      }}
                      onRemoveQuestion={(id) =>
                        setQuestions((prev) => prev.filter((q) => q.id !== id))
                      }
                      onCopyQuestions={(format) => {
                        const content =
                          format === 'email'
                            ? formatQuestionsEmail(questions)
                            : formatQuestionsChat(questions);
                        if (!content) return;
                        const count = questions.filter((q) => q.selected && !q.resolved).length;
                        void copyText(
                          content,
                          `Copied ${count} question${count === 1 ? '' : 's'} (${format})`,
                        );
                      }}
                      onShareQaLink={() => {
                        const url = buildQaShareUrl(projectTitle, questions);
                        void copyText(url, 'Copied zero-DB client Q&A link (#qa=...)');
                      }}
                    />
                  )}
                  {rightTab === 'resolve' && (
                    <ResolutionDrawer
                      activeSampleId={activeSampleId}
                      tensions={result?.feasibility_tensions ?? []}
                      onAddExclusion={handleAddExclusion}
                      resolvedTensions={resolvedTensions}
                      fields={briefFields}
                      questions={questions}
                      isResolving={isResolving}
                      pendingDiff={pendingDiff}
                      onRunResolve={(replyText) => void runResolve(replyText)}
                      onAcceptTension={handleAcceptTension}
                      onAcceptField={handleAcceptField}
                      onAcceptDeliverable={handleAcceptDeliverable}
                      onRejectItem={handleRejectItem}
                      onAcceptAll={handleAcceptAll}
                      onClearDiff={() => setPendingDiff(null)}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
      </main>

      <ScopeLockModal
        open={lockModalOpen}
        openItems={openItemsList}
        onClose={() => setLockModalOpen(false)}
        onGoResolve={() => {
          setLockModalOpen(false);
          setRightTab('resolve');
        }}
        onConfirmLock={handleConfirmLockScope}
      />

      <InfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
      <BenchmarksModal open={benchmarksOpen} onClose={() => setBenchmarksOpen(false)} />
      <ChangeOrderModal
        open={changeOrderOpen}
        projectTitle={projectTitle}
        scopeLock={scopeLock}
        onClose={() => setChangeOrderOpen(false)}
        onExported={(msg) => showToast(msg)}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
