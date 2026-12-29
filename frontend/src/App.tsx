import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Download,
  FileText,
  LayoutGrid,
  Loader2,
  Lock,
  MessageSquareQuote,
  Network,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { AuditSummaryBar } from './components/AuditSummaryBar';
import { BoundariesStepView } from './components/BoundariesStepView';
import { ConnectorOverlay } from './components/ConnectorOverlay';
import { DraftBriefEditor } from './components/DraftBriefEditor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import type { WorkspaceStep } from './components/StepJourneyBar';
import type { InfoModalTab } from './components/InfoModal';
import { InputPane } from './components/InputPane';
import { InteractiveBackground } from './components/InteractiveBackground';
import { ModalShell } from './components/ModalShell';
import { QuestionsPanel } from './components/QuestionsPanel';
import { QuoteHighlighter } from './components/QuoteHighlighter';
import { ReviewPanel } from './components/ReviewPanel';
import { Toast, type ToastState } from './components/Toast';

const loadChangeOrder = () => import('./components/ChangeOrderModal');
const loadCommandPalette = () => import('./components/CommandPaletteModal');
const loadExportHub = () => import('./components/ExportHubModal');
const loadHashVerifier = () => import('./components/HashVerifierModal');
const loadInfo = () => import('./components/InfoModal');
const loadScopeCreep = () => import('./components/ScopeCreepModal');
const loadScopeFlowMap = () => import('./components/ScopeFlowMap');
const loadScopeLock = () => import('./components/ScopeLockModal');
const loadTimeline = () => import('./components/TimelineCalculatorModal');
const loadSow = () => import('./components/SowModal');

const ChangeOrderModal = lazy(() =>
  loadChangeOrder().then((m) => ({ default: m.ChangeOrderModal })),
);
const CommandPaletteModal = lazy(() =>
  loadCommandPalette().then((m) => ({ default: m.CommandPaletteModal })),
);
const ClientApproveView = lazy(() =>
  import('./components/ClientApproveView').then((m) => ({ default: m.ClientApproveView })),
);
const ClientReplyView = lazy(() =>
  import('./components/ClientReplyView').then((m) => ({ default: m.ClientReplyView })),
);
const ExportHubModal = lazy(() =>
  loadExportHub().then((m) => ({ default: m.ExportHubModal })),
);
const HashVerifierModal = lazy(() =>
  loadHashVerifier().then((m) => ({ default: m.HashVerifierModal })),
);
const InfoModal = lazy(() =>
  loadInfo().then((m) => ({ default: m.InfoModal })),
);
const ScopeCreepModal = lazy(() =>
  loadScopeCreep().then((m) => ({ default: m.ScopeCreepModal })),
);
const ScopeFlowMap = lazy(() =>
  loadScopeFlowMap().then((m) => ({ default: m.ScopeFlowMap })),
);
const ScopeLockModal = lazy(() =>
  loadScopeLock().then((m) => ({ default: m.ScopeLockModal })),
);
const TimelineCalculatorModal = lazy(() =>
  loadTimeline().then((m) => ({
    default: m.TimelineCalculatorModal,
  })),
);
const TimelineCalculatorPanel = lazy(() =>
  loadTimeline().then((m) => ({
    default: m.TimelineCalculatorPanel,
  })),
);
const SowModal = lazy(() =>
  loadSow().then((m) => ({ default: m.SowModal })),
);
import { SAMPLE_MESSAGES } from './data/samples';
import { useLanguage } from './i18n/LanguageContext';
import { useResolution } from './hooks/useResolution';
import { INITIAL_SCOPE_LOCK, useScopeLock } from './hooks/useScopeLock';
import type {
  AnalyzeResponse,
  ChangeOrderRecord,
  DraftBrief,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  HighlightSpan,
  PersistedWorkspace,
  QuestionPriority,
  TimelineConfigState,
  VagueTerm,
  VagueTermResolution,
  WorkspaceSnapshot,
} from './types/brief';
import {
  ApiError,
  analyzeMessage,
  analyzeUpload,
  isAbortError,
  pingHealth,
} from './utils/api';
import { computeReadinessScore } from './utils/readiness';
import {
  calculateTimeline,
  formatCalculatedTimelineIcs,
  getTodayIso,
} from './utils/timelineCalculator';
import { resolveProjectTitle } from './utils/formatters';
import { initMagneticButtons } from './utils/magneticButtons';
import {
  DEFAULT_SOW_CONFIG,
  downloadTextFile,
  exportBriefPdf,
  exportBriefWordDoc,
  formatClientReadyHtml,
  formatClientReadyMarkdown,
  formatCodingAgentSpec,
  formatDeliverablesCsv,
  formatGitHubIssuesScript,
  formatGitHubLinearMarkdown,
  formatJiraLinearCsv,
  getExportFileBaseName,
  serializeWorkspaceJson,
  type SowConfig,
} from './utils/exporters';
import { encryptWorkspaceBackup } from './utils/cryptoBackup';
import { restoreWorkspaceFromText } from './utils/backupRestore';
import {
  buildApproveShareUrl,
  buildQaShareUrl,
  downloadQaFile,
  getShareUrlLengthStatus,
  parseApprovalReceiptHash,
  parseApproveShareHash,
  parseQaFile,
  parseQaShareHash,
  parseReplyFile,
  parseReplyShareHash,
  type SharedApprovePayload,
  type SharedQaPayload,
} from './utils/shareLink';
import {
  formatBriefMarkdown,
  formatQuestionsChat,
  formatQuestionsEmail,
  formatQuestionsSlack,
} from './utils/formatters';
import {
  buildOcrTextFile,
  getFileKey,
  isImageFile,
  isPdfFile,
  processFileForOcr,
  terminateOcrWorker,
  type FileOcrState,
} from './utils/ocr';
import { maskPII } from './utils/piiMasker';
import {
  exportBriefToGoogleDrive,
  getGoogleDriveAuthState,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  type GoogleDriveUploadResult,
} from './utils/googleDriveExport';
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
  const getField = (key: keyof DraftBrief, label: string) => {
    const f = fields.find((item) => item.key === key);
    if (f) {
      return {
        key: f.key,
        label: f.label,
        value: f.value,
        authorship: f.authorship,
        supporting_quotes: f.supporting_quotes,
        builder_notes: f.builder_notes,
      };
    }
    return {
      key,
      label,
      value: 'To be confirmed',
      authorship: 'To be confirmed' as const,
      supporting_quotes: [],
      builder_notes: '',
    };
  };

  return {
    project_title: getField('project_title', 'Project Title'),
    objective: getField('objective', 'Objective'),
    confirmed_scope: getField('confirmed_scope', 'Confirmed Scope'),
    timeline: getField('timeline', 'Timeline'),
    constraints_and_budget: getField('constraints_and_budget', 'Constraints & Budget'),
    content_and_responsibilities: getField(
      'content_and_responsibilities',
      'Content & Responsibilities',
    ),
    definition_of_done: getField('definition_of_done', 'Definition of Done'),
  };
}

export default function App() {
  const { t } = useLanguage();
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
  const [rightTab, setRightTab] = useState<'all' | 'risks' | 'brief' | 'questions' | 'boundaries' | 'map' | 'timeline'>('risks');
  const [boundariesSubView, setBoundariesSubView] = useState<'diff' | 'resolve'>('diff');
  const [timelineConfig, setTimelineConfig] = useState<TimelineConfigState>(() => ({
    startDate: getTodayIso(),
    workdaysOnly: true,
    bufferPercent: 15,
    hoursPerDay: 6,
    defaultDaysPerDeliverable: 3,
    customDurations: {},
    customTitles: {},
    excludedIds: [],
  }));
  const [sowConfig, setSowConfig] = useState<SowConfig>(DEFAULT_SOW_CONFIG);
  const [changeOrders, setChangeOrders] = useState<ChangeOrderRecord[]>([]);
  const [vaultClientTags, setVaultClientTags] = useState<string[]>([]);
  const scopeLockRef = useRef(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [exportHubOpen, setExportHubOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [googleDriveState, setGoogleDriveState] = useState<{
    signedIn: boolean;
    email: string | null;
    exporting: boolean;
    lastUpload: GoogleDriveUploadResult | null;
    error: string | null;
  }>(() => {
    const auth = getGoogleDriveAuthState();
    return {
      signedIn: auth.signedIn,
      email: auth.email,
      exporting: false,
      lastUpload: null,
      error: null,
    };
  });

  const [, setHasExported] = useState(false);
  const [unmaskOnExport, setUnmaskOnExport] = useState(false);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [resolvedVagueTerms, setResolvedVagueTerms] = useState<
    Record<string, import('./types/brief').VagueTermResolution>
  >({});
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
  const [infoInitialTab, setInfoInitialTab] = useState<InfoModalTab>('comparison');
  const [changeOrderOpen, setChangeOrderOpen] = useState(false);
  const [changeOrderPrefill, setChangeOrderPrefill] = useState<{
    newRequestText: string;
    summary: string;
    costDelta?: string;
    timelineDelta?: string;
  } | null>(null);
  const [hashVerifierOpen, setHashVerifierOpen] = useState(false);
  const [scopeCreepOpen, setScopeCreepOpen] = useState(false);
  const [sowOpen, setSowOpen] = useState(false);
  const [encModalOpen, setEncModalOpen] = useState(false);
  const [encPassphrase, setEncPassphrase] = useState('');
  const [encError, setEncError] = useState<string | null>(null);
  const [pendingImportEncRaw, setPendingImportEncRaw] = useState<string | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const globalRestoreInputRef = useRef<HTMLInputElement | null>(null);
  const [sharedQaPayload, setSharedQaPayload] = useState<SharedQaPayload | null>(() =>
    typeof window !== 'undefined' ? parseQaShareHash(window.location.hash) : null,
  );
  const [sharedApprovePayload, setSharedApprovePayload] = useState<SharedApprovePayload | null>(() =>
    typeof window !== 'undefined' ? parseApproveShareHash(window.location.hash) : null,
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);
  const slowTimer = useRef<number | null>(null);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const ocrControllersRef = useRef<Map<string, AbortController>>(new Map());
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const pendingReplyAnswersRef = useRef<Map<string, string> | null>(null);

  const [pendingReplyVersion, setPendingReplyVersion] = useState(0);

  useEffect(() => {
    const controllers = ocrControllersRef.current;
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (slowTimer.current) window.clearTimeout(slowTimer.current);
      analyzeAbortRef.current?.abort();
      for (const ctrl of controllers.values()) {
        ctrl.abort();
      }
      controllers.clear();
      void terminateOcrWorker();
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

  const projectTitle = useMemo(
    () => resolveProjectTitle(briefFields, activeSampleId),
    [briefFields, activeSampleId],
  );

  const openResolveView = useCallback(() => {
    setBoundariesSubView('resolve');
    setRightTab('boundaries');
  }, []);

  const {
    resolvedTensions,
    setResolvedTensions,
    replyRound,
    setReplyRound,
    isResolving,
    pendingDiff,
    setPendingDiff,
    runResolve,
    handleAcceptTension,
    handleAcceptField,
    handleAcceptDeliverable,
    handleRejectItem,
    handleDismissScopeCreepAlert,
    handleAcceptAll,
  } = useResolution({
    result,
    locked: scopeLockRef.current,
    briefFields,
    setBriefFields,
    deliverables,
    setDeliverables,
    questions,
    setQuestions,
    maskEnabled,
    toDraftBriefObject,
    onOpenResolveView: openResolveView,
    setError,
    setRetryCountdown,
    showToast,
  });

  const {
    scopeLock,
    setScopeLock,
    lockModalOpen,
    setLockModalOpen,
    openItemsList,
    handleRequestLockScope,
    handleConfirmLockScope,
  } = useScopeLock({
    result,
    resolvedTensions,
    briefFields,
    deliverables,
    exclusions,
    projectTitle,
    showToast,
  });

  useEffect(() => {
    scopeLockRef.current = scopeLock.locked;
  }, [scopeLock.locked]);

  const handleRecordChangeOrder = useCallback((record: ChangeOrderRecord) => {
    setChangeOrders((prev) => [record, ...prev]);
  }, []);

  const handleResolveVagueTerm = useCallback(
    (vt: VagueTerm, definition: string, sendToClient: boolean) => {
      const provenance: VagueTermResolution['provenance'] = sendToClient
        ? 'Sent to client'
        : 'Resolved by freelancer';
      setResolvedVagueTerms((prev) => ({
        ...prev,
        [vt.id]: {
          vague_term_id: vt.id,
          term: vt.term,
          chosen_definition: definition,
          provenance,
          resolved_at: new Date().toISOString(),
        },
      }));
      if (sendToClient) {
        setQuestions((prev) => [
          ...prev,
          {
            id: `q-custom-${Date.now()}`,
            priority: 'P0',
            question: `For "${vt.term}", can we agree on: ${definition}?`,
            reason: `Turns subjective word "${vt.term}" into a measurable target.`,
            risk_type: vt.risk_type,
            selected: true,
            inline_answer: '',
          },
        ]);
        showToast(`Added "${vt.term}" clarification to Client Questions`);
      } else {
        showToast(`Clarified "${vt.term}" (${provenance})`);
      }
    },
    [showToast],
  );

  const handleClearVagueResolution = useCallback((vagueTermId: string) => {
    setResolvedVagueTerms((prev) => {
      const next = { ...prev };
      delete next[vagueTermId];
      return next;
    });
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
  useEffect(() => initMagneticButtons(), []);

  useEffect(() => {
    void pingHealth();
    const preloadChunks = () => {
      void loadExportHub();
      void loadCommandPalette();
      void loadScopeLock();
      void loadInfo();
      void loadScopeFlowMap();
      void loadTimeline();
      void loadSow();
      void loadScopeCreep();
      void loadChangeOrder();
      void loadHashVerifier();
    };
    const idleId =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(preloadChunks)
        : window.setTimeout(preloadChunks, 300);
    return () => {
      if (typeof window.cancelIdleCallback === 'function' && typeof idleId === 'number') {
        window.cancelIdleCallback(idleId);
      } else {
        window.clearTimeout(idleId as number);
      }
    };
  }, []);

  useEffect(() => {
    const handleHash = () => {
      const h = window.location.hash;
      setSharedQaPayload(parseQaShareHash(h));
      setSharedApprovePayload(parseApproveShareHash(h));
      if (h === '#benchmarks') {
        setInfoInitialTab('benchmarks');
        setInfoOpen(true);
      }

      const receipt = parseApprovalReceiptHash(h);
      if (receipt) {
        let applied = false;
        let mismatch = false;
        setScopeLock((prev) => {
          if (!prev.locked) {
            applied = true;
            return {
              ...prev,
              locked: true,
              lockedAt: prev.lockedAt ?? receipt.approvedAt,
              lockHash: prev.lockHash ?? receipt.lockHash,
              clientApproval: {
                approvedBy: receipt.approvedBy,
                approvedEmail: receipt.approvedEmail,
                approvedAt: receipt.approvedAt,
                receiptHash: receipt.receiptHash,
              },
            };
          }
          if (!prev.lockHash || prev.lockHash.toUpperCase() === receipt.lockHash.toUpperCase()) {
            applied = true;
            return {
              ...prev,
              clientApproval: {
                approvedBy: receipt.approvedBy,
                approvedEmail: receipt.approvedEmail,
                approvedAt: receipt.approvedAt,
                receiptHash: receipt.receiptHash,
              },
            };
          }
          mismatch = true;
          return prev;
        });
        if (mismatch) {
          showToast(
            `Approval receipt hash mismatch (#${receipt.lockHash.slice(0, 8)} does not match current Scope Lock).`,
            'error',
          );
        } else if (applied) {
          showToast(
            `Client ${receipt.approvedBy} signed off #${receipt.lockHash.slice(0, 8)} (receipt #${receipt.receiptHash.slice(0, 8)})`,
          );
        }
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      const reply = parseReplyShareHash(h);
      if (reply && reply.answers.length > 0) {
        pendingReplyAnswersRef.current = new Map(
          reply.answers.map((a) => [a.question_id, a.answer]),
        );
        setPendingReplyVersion((v) => v + 1);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [setScopeLock, showToast]);

  const applyWorkspaceState = useCallback(
    (w: PersistedWorkspace, toastMessage?: string) => {
      setRawText(w.rawText ?? '');
      setResult(w.result);
      setBriefFields(w.briefFields);
      setDeliverables(w.deliverables);
      setQuestions(w.questions);
      setResolvedTensions(w.resolvedTensions ?? {});
      setResolvedVagueTerms(w.resolvedVagueTerms ?? {});
      setReplyRound(w.replyRound ?? 1);
      setScopeLock(w.scopeLock ?? INITIAL_SCOPE_LOCK);
      setExclusions(w.exclusions ?? []);
      if (w.timelineConfig) setTimelineConfig(w.timelineConfig);
      if (w.sowConfig) setSowConfig(w.sowConfig);
      setChangeOrders(w.changeOrders ?? []);
      setActiveSampleId(w.activeSampleId ?? null);
      setPendingDiff(null);
      setActiveSpans([]);
      setActiveCardId(null);
      setError(null);
      setMode('workspace');
      if (toastMessage) showToast(toastMessage);
    },
    [setPendingDiff, setReplyRound, setResolvedTensions, setScopeLock, showToast],
  );

  // Restore draft ONLY if user explicitly opted in to local history
  useEffect(() => {
    if (!isLocalHistoryEnabled()) return;
    const saved = loadActiveWorkspace();
    if (!saved) return;
    applyWorkspaceState(saved, 'Draft restored from local browser storage');
  }, [applyWorkspaceState]);

  // Apply deferred #reply= share-link answers safely outside setState updaters (StrictMode-safe)
  useEffect(() => {
    const answerMap = pendingReplyAnswersRef.current;
    if (!answerMap || questions.length === 0) return;
    pendingReplyAnswersRef.current = null;
    setQuestions((prev) =>
      prev.map((q) =>
        answerMap.has(q.id) ? { ...q, inline_answer: answerMap.get(q.id) } : q,
      ),
    );
    openResolveView();
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    showToast(
      `Imported ${answerMap.size} client answer${answerMap.size === 1 ? '' : 's'} — ready to verify`,
    );
  }, [questions.length, pendingReplyVersion, showToast]);

  const buildWorkspacePayload = useCallback(
    (): PersistedWorkspace | null => {
      if (!result) return null;
      return {
        rawText,
        result,
        briefFields,
        deliverables,
        questions,
        resolvedTensions,
        resolvedVagueTerms,
        replyRound,
        scopeLock,
        exclusions,
        timelineConfig,
        sowConfig,
        changeOrders,
        activeSampleId,
        updatedAt: new Date().toISOString(),
      };
    },
    [
      rawText,
      result,
      briefFields,
      deliverables,
      questions,
      resolvedTensions,
      resolvedVagueTerms,
      replyRound,
      scopeLock,
      exclusions,
      timelineConfig,
      sowConfig,
      changeOrders,
      activeSampleId,
    ],
  );

  // Debounced auto-save active workspace when local history is enabled
  useEffect(() => {
    if (!localHistoryEnabled || !result) return;
    const timer = window.setTimeout(() => {
      const payload = buildWorkspacePayload();
      if (!payload) return;
      const res = saveActiveWorkspace(payload);
      if (!res.ok && res.error) {
        setStorageWarning(res.error);
      } else if (res.ok && storageWarning) {
        setStorageWarning(null);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [localHistoryEnabled, result, buildWorkspacePayload, storageWarning]);

  // Countdown timer for HTTP 429
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const id = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [retryCountdown]);

  // Global Ctrl+K / Cmd+K Quick Actions & Feature Directory shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Escape clears active highlight focus when drawers/modals are closed
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"]')) return;
      if (!infoOpen && !lockModalOpen && !exportHubOpen && !changeOrderOpen && !scopeCreepOpen && !sowOpen && !hashVerifierOpen && !encModalOpen && !timelineModalOpen) {
        setActiveSpans([]);
        setActiveCardId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen, lockModalOpen, exportHubOpen, changeOrderOpen, scopeCreepOpen, sowOpen, hashVerifierOpen, encModalOpen, timelineModalOpen]);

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
        setResolvedVagueTerms({});
        setPendingDiff(null);
        setReplyRound(1);
        setScopeLock(INITIAL_SCOPE_LOCK);
        setExclusions([]);
        setChangeOrders([]);
        setHasExported(false);
        setActiveSpans([]);
        setActiveCardId(null);
        setRightTab(
          data.feasibility_tensions.length > 0 || data.vague_terms.length > 0 ? 'risks' : 'brief',
        );
        setMode('workspace');
        showToast('Brief reviewed — quotes verified word-for-word');
      } catch (err) {
        if (isAbortError(err)) return;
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

  const piiReplacements = useMemo(
    () => (mode === 'workspace' && maskEnabled && rawText ? maskPII(rawText).replacements : []),
    [mode, maskEnabled, rawText],
  );

  const calculatedTimeline = useMemo(
    () =>
      calculateTimeline({
        projectTitle,
        timelineText: briefFields.find((f) => f.key === 'timeline')?.value ?? '',
        deliverables,
        startDate: timelineConfig.startDate,
        workdaysOnly: timelineConfig.workdaysOnly,
        bufferPercent: timelineConfig.bufferPercent,
        hoursPerDay: timelineConfig.hoursPerDay,
        defaultDaysPerDeliverable: timelineConfig.defaultDaysPerDeliverable,
        customDurations: timelineConfig.customDurations,
        customTitles: timelineConfig.customTitles,
        excludedIds: new Set(timelineConfig.excludedIds),
      }),
    [projectTitle, briefFields, deliverables, timelineConfig],
  );

  const exportBundle = useMemo(
    () => ({
      data: result,
      fields: briefFields,
      deliverables,
      questions,
      resolvedTensions,
      resolvedVagueTerms,
      scopeLock,
      exclusions,
      changeOrders,
      calculatedTimeline,
      unmaskPii: unmaskOnExport,
      piiReplacements,
    }),
    [result, briefFields, deliverables, questions, resolvedTensions, resolvedVagueTerms, scopeLock, exclusions, changeOrders, calculatedTimeline, unmaskOnExport, piiReplacements],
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

  const handleToggleDeliverablePhase = useCallback((id: string) => {
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, phase: d.phase === 'Phase 2' ? 'MVP' : 'Phase 2' } : d,
      ),
    );
  }, []);

  const handleExportGoogleDrive = useCallback(async () => {
    setGoogleDriveState((prev) => ({ ...prev, exporting: true, error: null }));
    try {
      let auth = getGoogleDriveAuthState();
      if (!auth.signedIn || !auth.accessToken) {
        const signedIn = await signInWithGoogleDrive();
        auth = { signedIn: true, accessToken: signedIn.accessToken, email: signedIn.email };
      }
        const htmlContent = formatClientReadyHtml(exportBundle);
        const uploaded = await exportBriefToGoogleDrive({
          title: projectTitle,
          htmlContent,
          accessToken: auth.accessToken!,
        });
        setHasExported(true);
        setGoogleDriveState({
          signedIn: true,
          email: auth.email,
          exporting: false,
          lastUpload: uploaded,
          error: null,
        });
        showToast(`Exported "${uploaded.name}" to Google Drive`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Drive export failed';
        setGoogleDriveState((prev) => ({
          ...prev,
          exporting: false,
          error: msg,
        }));
        showToast(msg, 'error');
      }
    },
    [exportBundle, projectTitle, showToast],
  );

  const handleSignOutGoogleDrive = useCallback(() => {
    signOutGoogleDrive();
    setGoogleDriveState({
      signedIn: false,
      email: null,
      exporting: false,
      lastUpload: null,
      error: null,
    });
    showToast('Signed out of Google Drive');
  }, [showToast]);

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
    const payload = buildWorkspacePayload();
    if (!payload) return;
    const res = saveSnapshot(name, payload);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
      showToast(res.error, 'error');
      return;
    }
    setSnapshots(listSnapshots());
    showToast(`Saved snapshot: ${name}`);
  };

  const handleRestoreWorkspace = useCallback(
    (w: PersistedWorkspace) => {
      applyWorkspaceState(w, 'Workspace restored from backup');
      setRightTab('brief');
    },
    [applyWorkspaceState],
  );

  const handleImportBackupFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const qaPayload = parseQaFile(text);
      if (qaPayload) {
        setSharedQaPayload(qaPayload);
        showToast(`Opened client Q&A file (${qaPayload.questions.length} question(s))`);
        return;
      }
      const replyPayload = parseReplyFile(text);
      if (replyPayload && replyPayload.answers.length > 0) {
        const answerMap = new Map(
          replyPayload.answers.map((a) => [a.question_id, a.answer]),
        );
        setQuestions((prev) =>
          prev.map((q) =>
            answerMap.has(q.id) ? { ...q, inline_answer: answerMap.get(q.id) } : q,
          ),
        );
        openResolveView();
        showToast(
          `Imported ${answerMap.size} client answer${answerMap.size === 1 ? '' : 's'} from file — ready to verify`,
        );
        return;
      }
      const res = await restoreWorkspaceFromText(text);
      if (res.ok) {
        handleRestoreWorkspace(res.workspace);
      } else if (res.needsPassphrase) {
        setPendingImportEncRaw(text);
        setImportPassphrase('');
        setImportError(null);
      } else {
        showToast(res.error, 'error');
      }
    },
    [handleRestoreWorkspace, openResolveView, showToast],
  );

  const handleResumeSnapshot = (snap: WorkspaceSnapshot) => {
    applyWorkspaceState(snap.workspace, `Resumed snapshot: ${snap.name}`);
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

  const { openQuestionsCount, resolvedQuestionsCount, selectedQuestionsCount, openP0Count } =
    useMemo(() => {
      let open = 0;
      let resolved = 0;
      let selected = 0;
      let p0 = 0;
      for (const q of questions) {
        if (q.resolved) {
          resolved++;
        } else {
          open++;
          if (q.selected) selected++;
          if (q.priority === 'P0') p0++;
        }
      }
      return {
        openQuestionsCount: open,
        resolvedQuestionsCount: resolved,
        selectedQuestionsCount: selected,
        openP0Count: p0,
      };
    }, [questions]);

  const vagueTermsCount = useMemo(
    () => (result ? result.vague_terms.filter((v) => !resolvedVagueTerms[v.id]).length : 0),
    [result, resolvedVagueTerms],
  );

  const risksAndVagueCount = openTensionsCount + vagueTermsCount;

  const currentStep: WorkspaceStep =
    mode === 'input' || !result
      ? 1
      : exportHubOpen
        ? 5
        : rightTab === 'questions'
          ? 4
          : rightTab === 'boundaries'
            ? 3
            : 2;

  const handleSelectStep = (step: WorkspaceStep) => {
    if (step === 1) {
      setMode('input');
      return;
    }
    if (!result) return;
    setMode('workspace');
    if (step === 2) {
      setRightTab('risks');
      return;
    }
    if (step === 3) {
      setRightTab('boundaries');
      return;
    }
    if (step === 4) {
      setRightTab('questions');
      return;
    }
    if (step === 5) {
      setExportHubOpen(true);
    }
  };

  if (sharedApprovePayload) {
    return (
      <Suspense fallback={null}>
        <ClientApproveView
          payload={sharedApprovePayload}
          onBackToApp={() => {
            setSharedApprovePayload(null);
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }}
        />
      </Suspense>
    );
  }

  if (sharedQaPayload) {
    return (
      <Suspense fallback={null}>
        <ClientReplyView
          payload={sharedQaPayload}
          onBackToApp={() => {
            setSharedQaPayload(null);
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }}
        />
      </Suspense>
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
        reviewIssuesCount={openTensionsCount + vagueTermsCount}
        openItemsCount={openItemsList.length}
        openP0Count={openP0Count}
        localHistoryEnabled={localHistoryEnabled}
        snapshots={snapshots}
        canSaveSnapshot={result !== null}
        onSelectStep={handleSelectStep}
        onToggleMask={handleToggleMask}
        onOpenInfo={() => {
          setInfoInitialTab('comparison');
          setInfoOpen(true);
        }}
        onToggleLocalHistory={handleToggleLocalHistory}
        onSaveSnapshot={handleSaveSnapshot}
        onBuildCurrentWorkspace={buildWorkspacePayload}
        onVaultTagsChange={setVaultClientTags}
        onResumeSnapshot={handleResumeSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onClearAllHistory={handleClearAllHistory}
        onImportBackup={(file) => void handleImportBackupFile(file)}
        onToggleMode={() => setMode((m) => (m === 'input' ? 'workspace' : 'input'))}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-5 sm:py-5 lg:px-6">
          {/* Deterministic fallback notice */}
          {mode === 'workspace' && result?.fallback_used && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-2.5 text-xs"
              style={{
                borderColor: 'var(--accent-warning)',
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--text-primary)',
              }}
            >
              <span>
                Deterministic fallback mode used — upstream AI extraction was unavailable. Retry when ready for full AI analysis.
              </span>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAnalysis(rawText, files)}
                className="btn-secondary h-[28px] px-2.5 text-[11px]"
              >
                <RefreshCw className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                Retry AI
              </button>
            </div>
          )}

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
            <div key="mode-input" className="animate-view-switch">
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
                onRestoreWorkspace={handleRestoreWorkspace}
                onOpenHashVerifier={() => setHashVerifierOpen(true)}
                onOpenScopeCreep={() => setScopeCreepOpen(true)}
              />
            </div>
          ) : (
            <div key="mode-workspace" className="animate-view-switch space-y-4">
              <AuditSummaryBar
                projectTitle={projectTitle}
                summary={result.audit_summary}
                missingFieldsCount={missingFieldsCount}
                tensionCount={openTensionsCount}
                vagueTermsCount={vagueTermsCount}
                openP0Count={openP0Count}
                openItemsCount={openItemsList.length}
                scopeLock={scopeLock}
                onOpenResolve={() => {
                  setBoundariesSubView('resolve');
                  setRightTab('boundaries');
                }}
                onRequestLockScope={handleRequestLockScope}
                onUnlockScope={() => {
                  setScopeLock(INITIAL_SCOPE_LOCK);
                  showToast('Scope unlocked for editing');
                }}
                onOpenExportHub={() => setExportHubOpen(true)}
                onOpenChangeOrder={() => {
                  setChangeOrderPrefill(null);
                  setChangeOrderOpen(true);
                }}
                onOpenScopeCreep={() => setScopeCreepOpen(true)}
                onShareApproveLink={() => {
                  if (!scopeLock.locked || !scopeLock.lockHash) return;
                  const url = buildApproveShareUrl({
                    title: projectTitle,
                    lockedAt: scopeLock.lockedAt ?? new Date().toISOString(),
                    lockHash: scopeLock.lockHash,
                    fields: briefFields.map((f) => ({
                      label: f.label,
                      value: f.value,
                      authorship: f.authorship,
                    })),
                    deliverables: deliverables.map((d) => ({
                      br_id: d.br_id,
                      item: d.item,
                      status: d.status,
                    })),
                    exclusions,
                    assumptions: scopeLock.acknowledgedAssumptions,
                  });
                  const approveStatus = getShareUrlLengthStatus(url);
                  if (approveStatus.warning) {
                    void copyText(
                      url,
                      `Copied link (${approveStatus.length} chars — long URL, consider Encrypted Backup .enc)`,
                    );
                  } else {
                    void copyText(url, 'Copied dual-party Client Sign-Off link (#approve=z.)');
                  }
                }}
                onOpenHashVerifier={() => setHashVerifierOpen(true)}
              />

              <div
                ref={workspaceRef}
                className="relative grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
              >
                {isLoading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="animate-fade-in absolute inset-0 z-30 flex items-start justify-center rounded-[14px] bg-[var(--bg-canvas)]/75 pt-24 backdrop-blur-[2px]"
                  >
                    <div className="panel flex flex-col items-center gap-2 px-6 py-4 text-center shadow-2xl">
                      <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} aria-hidden="true" />
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Analyzing brief…</p>
                      {slowLoading && (
                        <p className="text-[11px]" style={{ color: 'var(--accent-warning)' }}>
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
                <div className="lg:col-span-4">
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
                <div className="space-y-4 lg:col-span-8">
                  {/* Right-pane focus tabs */}
                  <div
                    role="tablist"
                    aria-label="Workspace sections"
                    className="liquid-glass flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-1"
                  >
                      {(
                        [
                          { id: 'all', label: t.tabs.all, badge: null, icon: LayoutGrid },
                          {
                            id: 'risks',
                            label: t.tabs.clarity,
                            badge: risksAndVagueCount > 0 ? String(risksAndVagueCount) : null,
                            icon: AlertTriangle,
                          },
                          {
                            id: 'boundaries',
                            label: t.tabs.boundaries,
                            badge: scopeLock.locked
                              ? 'v1'
                              : openItemsList.length > 0
                                ? String(openItemsList.length)
                                : null,
                            icon: Shield,
                          },
                          {
                            id: 'questions',
                            label: t.tabs.questions,
                            badge:
                              questions.length > 0 && openQuestionsCount === 0
                                ? 'Done'
                                : resolvedQuestionsCount > 0
                                  ? `${openQuestionsCount} open`
                                  : `${selectedQuestionsCount}/${questions.length}`,
                            icon: MessageSquareQuote,
                          },
                          {
                            id: 'brief',
                            label: t.tabs.brief,
                            badge: scopeLock.locked
                              ? 'Locked'
                              : missingFieldsCount > 0
                                ? `${missingFieldsCount} TBC`
                                : null,
                            icon: FileText,
                          },
                          {
                            id: 'map',
                            label: t.tabs.map,
                            badge: null,
                            icon: Network,
                          },
                          {
                            id: 'timeline',
                            label: t.tabs.timeline,
                            badge: null,
                            icon: CalendarClock,
                          },
                        ] as const
                      ).map((tab) => {
                        const TabIcon = tab.icon;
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
                            className={`inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all duration-150 ${
                              active
                                ? 'bg-[var(--bg-card-hover)] text-[var(--text-primary)] shadow-sm'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/60 hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <TabIcon
                              className="h-3.5 w-3.5 shrink-0 opacity-80"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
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

                  <div key={rightTab} className="animate-view-switch space-y-4">
                  {(rightTab === 'all' || rightTab === 'risks') && (
                    <div key={`risks-${rightTab}`} className="animate-view-switch">
                      <ReviewPanel
                        data={result}
                        activeCardId={activeCardId}
                        resolvedTensions={resolvedTensions}
                        resolvedVagueTerms={resolvedVagueTerms}
                        onHighlight={(spans, cardId) => {
                          setActiveSpans(spans);
                          setActiveCardId(cardId);
                        }}
                        onQuickResolveTension={handleQuickResolveTension}
                        onAskClientTension={() => setRightTab('questions')}
                        onAddExclusion={handleAddExclusion}
                        onResolveVagueTerm={handleResolveVagueTerm}
                        onClearVagueResolution={handleClearVagueResolution}
                      />
                    </div>
                  )}
                  {(rightTab === 'all' || rightTab === 'brief') && (
                    <DraftBriefEditor
                      fields={briefFields}
                      deliverables={deliverables}
                      exclusions={exclusions}
                      openTensions={
                        result
                          ? result.feasibility_tensions.filter((t) => !resolvedTensions[t.id])
                          : []
                      }
                      activeCardId={activeCardId}
                      scopeLock={scopeLock}
                      onUpdateField={handleUpdateField}
                      onResetField={handleResetField}
                      onToggleDeliverable={handleToggleDeliverable}
                      onToggleDeliverablePhase={handleToggleDeliverablePhase}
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
                          formatBriefMarkdown(briefFields, deliverables, exclusions),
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
                      onCopyQuestions={(format, tone) => {
                        const content =
                          format === 'email'
                            ? formatQuestionsEmail(questions, tone)
                            : format === 'slack'
                              ? formatQuestionsSlack(questions, tone)
                              : formatQuestionsChat(questions, tone);
                        if (!content) return;
                        const count = questions.filter((q) => q.selected && !q.resolved).length;
                        void copyText(
                          content,
                          `Copied ${count} question${count === 1 ? '' : 's'} (${format})`,
                        );
                      }}
                      onShareQaLink={() => {
                        const url = buildQaShareUrl(projectTitle, questions);
                        const status = getShareUrlLengthStatus(url);
                        if (status.warning) {
                          void copyText(
                            url,
                            `Copied link (${status.length} chars — long URL, consider Q&A File)`,
                          );
                        } else {
                          void copyText(url, 'Copied compressed client Q&A link (#qa=z.)');
                        }
                      }}
                      onDownloadQaFile={() => {
                        downloadQaFile(projectTitle, questions);
                        showToast('Downloaded .briefready-qa.json fallback');
                      }}
                      onImportReplyFile={(file) => void handleImportBackupFile(file)}
                      onGoResolve={openResolveView}
                    />
                  )}
                  {rightTab === 'boundaries' && (
                    <BoundariesStepView
                      projectTitle={projectTitle}
                      activeSampleId={activeSampleId}
                      scopeLock={scopeLock}
                      tensions={result?.feasibility_tensions ?? []}
                      vagueTerms={result?.vague_terms ?? []}
                      resolvedTensions={resolvedTensions}
                      resolvedVagueTerms={resolvedVagueTerms}
                      fields={briefFields}
                      deliverables={deliverables}
                      exclusions={exclusions}
                      questions={questions}
                      changeOrders={changeOrders}
                      isResolving={isResolving}
                      pendingDiff={pendingDiff}
                      onRequestLockScope={handleRequestLockScope}
                      onOpenChangeOrder={(prefill) => {
                        setChangeOrderPrefill(prefill ?? null);
                        setChangeOrderOpen(true);
                      }}
                      onRecordChangeOrder={handleRecordChangeOrder}
                      onShareQaLink={() => {
                        const url = buildQaShareUrl(projectTitle, questions);
                        void copyText(url, 'Copied client reply link (#qa=z.)');
                      }}
                      onRunResolve={(replyText) => void runResolve(replyText)}
                      onAcceptTension={handleAcceptTension}
                      onAcceptField={handleAcceptField}
                      onAcceptDeliverable={handleAcceptDeliverable}
                      onRejectItem={handleRejectItem}
                      onDismissScopeCreepAlert={handleDismissScopeCreepAlert}
                      onAddExclusion={handleAddExclusion}
                      onResolveVagueTerm={handleResolveVagueTerm}
                      onClearVagueResolution={handleClearVagueResolution}
                      onJumpToTension={(tensionId) => {
                        setRightTab('risks');
                        setActiveCardId(tensionId);
                      }}
                      onJumpToField={(fieldKey) => {
                        setRightTab('brief');
                        setActiveCardId(`brief-${fieldKey}`);
                      }}
                      onAcceptAll={handleAcceptAll}
                      onClearDiff={() => setPendingDiff(null)}
                      onNotify={(msg) => showToast(msg)}
                      subView={boundariesSubView}
                      onChangeSubView={setBoundariesSubView}
                    />
                  )}
                  {rightTab === 'map' && (
                    <ErrorBoundary>
                      <Suspense fallback={null}>
                        <div className="animate-fade-up">
                          <ScopeFlowMap
                            title={projectTitle}
                            deliverables={deliverables}
                            fields={briefFields}
                            exclusions={exclusions}
                            onHighlight={(spans, cardId) => {
                              setActiveSpans(spans);
                              setActiveCardId(cardId);
                            }}
                            onOpenResolve={openResolveView}
                          />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}
                  {rightTab === 'timeline' && (
                    <ErrorBoundary>
                      <Suspense fallback={null}>
                        <div className="animate-fade-up panel p-4">
                          <TimelineCalculatorPanel
                            projectTitle={projectTitle}
                            timelineText={briefFields.find((f) => f.key === 'timeline')?.value ?? ''}
                            deliverables={deliverables}
                            config={timelineConfig}
                            onChangeConfig={setTimelineConfig}
                            onApplyToBrief={
                              scopeLock.locked
                                ? undefined
                                : (summary) => {
                                    handleUpdateField('timeline', summary, 'Generated by Timeline Calculator');
                                    showToast('Applied calculated schedule to Brief Timeline');
                                  }
                            }
                            onNotify={(msg) => showToast(msg)}
                          />
                        </div>
                      </Suspense>
                    </ErrorBoundary>
                  )}

                  </div>

                  {/* Subtle contextual next-step bar to keep the flow effortless */}
                  {rightTab !== 'all' && (
                    <div className="panel animate-fade-up flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                      <span className="text-[var(--text-muted)]">
                        {rightTab === 'risks' && t.nextStep.risks}
                        {rightTab === 'boundaries' && t.nextStep.boundaries}
                        {rightTab === 'questions' && t.nextStep.questions}
                        {rightTab === 'brief' && t.nextStep.brief}
                        {rightTab === 'map' && t.nextStep.map}
                        {rightTab === 'timeline' && t.nextStep.timeline}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rightTab === 'risks' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRightTab('brief')}
                              className="btn-ghost h-[28px] px-2.5 text-[11px]"
                            >
                              Draft Brief
                            </button>
                            <button
                              type="button"
                              onClick={() => setRightTab('boundaries')}
                              className="btn-secondary h-[28px] px-3 text-[11px]"
                            >
                              Next: Boundaries
                              <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        {rightTab === 'boundaries' && (
                          <button
                            type="button"
                            onClick={() => setRightTab('questions')}
                            className="btn-secondary h-[28px] px-3 text-[11px]"
                          >
                            Next: Questions
                            <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                        {rightTab === 'questions' && (
                          <button
                            type="button"
                            onClick={() => setRightTab('brief')}
                            className="btn-secondary h-[28px] px-3 text-[11px]"
                          >
                            Next: Draft Brief
                            <ArrowRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                        {rightTab === 'brief' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRightTab('map')}
                              className="btn-ghost h-[28px] px-2.5 text-[11px]"
                            >
                              <Network className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                              Scope Map
                            </button>
                            <button
                              type="button"
                              onClick={() => setRightTab('timeline')}
                              className="btn-ghost h-[28px] px-2.5 text-[11px]"
                            >
                              <CalendarClock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                              Timeline
                            </button>
                            <button
                              type="button"
                              onClick={() => setExportHubOpen(true)}
                              className="btn-primary h-[28px] px-3 text-[11px]"
                            >
                              <Download className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                              Export &amp; Ship
                            </button>
                          </>
                        )}
                        {rightTab === 'map' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRightTab('timeline')}
                              className="btn-secondary h-[28px] px-3 text-[11px]"
                            >
                              Timeline Calculator
                            </button>
                            <button
                              type="button"
                              onClick={() => setExportHubOpen(true)}
                              className="btn-primary h-[28px] px-3 text-[11px]"
                            >
                              <Download className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                              Export &amp; Ship
                            </button>
                          </>
                        )}
                        {rightTab === 'timeline' && (
                          <button
                            type="button"
                            onClick={() => setExportHubOpen(true)}
                            className="btn-primary h-[28px] px-3 text-[11px]"
                          >
                            <Download className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                            Export &amp; Ship
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
      </main>

      {lockModalOpen && (
        <Suspense fallback={null}>
          <ScopeLockModal
            open={lockModalOpen}
            openItems={openItemsList}
            onClose={() => setLockModalOpen(false)}
            onGoResolve={() => {
              setLockModalOpen(false);
              openResolveView();
            }}
            onConfirmLock={handleConfirmLockScope}
          />
        </Suspense>
      )}

      <input
        ref={globalRestoreInputRef}
        type="file"
        accept=".json,.enc"
        className="sr-only"
        aria-label="Restore backup file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void handleImportBackupFile(file);
        }}
      />

      {exportHubOpen && (
        <Suspense fallback={null}>
          <ExportHubModal
            open={exportHubOpen}
            onClose={() => setExportHubOpen(false)}
            projectTitle={projectTitle}
            isLocked={scopeLock.locked}
            lockHash={scopeLock.lockHash}
            hasMaskedPii={piiReplacements.length > 0}
            unmaskOnExport={unmaskOnExport}
            onToggleUnmaskOnExport={() => setUnmaskOnExport((v) => !v)}
            readinessScore={
              computeReadinessScore({
                openTensionsCount,
                openP0Count,
                missingFieldsCount,
                openVagueTermsCount: vagueTermsCount,
              }).score
            }
            missingFieldsCount={missingFieldsCount}
            openTensionsCount={openTensionsCount}
            questions={questions}
            onCopyText={(text, msg) => void copyText(text, msg)}
            onJumpToBoundaries={() => {
              setExportHubOpen(false);
              setRightTab('boundaries');
            }}
            googleDriveState={googleDriveState}
            onExportGoogleDrive={() => void handleExportGoogleDrive()}
            onSignOutGoogleDrive={handleSignOutGoogleDrive}
            onExportPdf={handleExportPdf}
            onOpenSowModal={() => setSowOpen(true)}
            onExportWordDoc={() => {
              exportBriefWordDoc(exportBundle);
              setHasExported(true);
              showToast(`Downloaded ${getSlug()}.doc`);
            }}
            onExportHtml={handleExportHtml}
            onExportMarkdown={handleExportMarkdown}
            onCopyMarkdown={() =>
              void copyText(
                formatBriefMarkdown(briefFields, deliverables, exclusions),
                'Draft brief copied as Markdown',
              )
            }
            onExportAgentSpec={() => {
              const filename = `${getSlug()}-SPEC.md`;
              downloadTextFile(
                formatCodingAgentSpec(exportBundle),
                filename,
                'text/markdown;charset=utf-8',
              );
              setHasExported(true);
              showToast(`Downloaded coding-agent ${filename}`);
            }}
            onExportGitHubCli={() => {
              const filename = `${getSlug()}-github-issues.sh`;
              downloadTextFile(
                formatGitHubIssuesScript(
                  projectTitle,
                  deliverables,
                  result?.extracted_requirements ?? [],
                ),
                filename,
                'text/x-shellscript;charset=utf-8',
              );
              showToast(`Downloaded ${filename}`);
            }}
            onExportGitHubMarkdown={() => {
              const filename = `${getSlug()}-issues.md`;
              downloadTextFile(
                formatGitHubLinearMarkdown(
                  projectTitle,
                  deliverables,
                  result?.extracted_requirements ?? [],
                ),
                filename,
                'text/markdown;charset=utf-8',
              );
              showToast(`Downloaded ${filename}`);
            }}
            onExportJiraCsv={() => {
              const filename = `${getSlug()}-jira-linear.csv`;
              downloadTextFile(
                formatJiraLinearCsv(
                  projectTitle,
                  deliverables,
                  result?.extracted_requirements ?? [],
                ),
                filename,
                'text/csv;charset=utf-8',
              );
              showToast(`Downloaded ${filename}`);
            }}
            onExportCsv={() => {
              const filename = `${getSlug()}-deliverables.csv`;
              downloadTextFile(
                formatDeliverablesCsv(deliverables),
                filename,
                'text/csv;charset=utf-8',
              );
              setHasExported(true);
              showToast(`Downloaded ${filename}`);
            }}
            onExportIcs={() => {
              const filename = `${getSlug()}-milestones.ics`;
              downloadTextFile(
                formatCalculatedTimelineIcs(projectTitle, calculatedTimeline.milestones),
                filename,
                'text/calendar;charset=utf-8',
              );
              setHasExported(true);
              showToast(`Downloaded ${filename}`);
            }}
            onOpenTimelineCalculator={() => setTimelineModalOpen(true)}
            onExportJson={() => {
              const payload = buildWorkspacePayload();
              if (!payload) return;
              const filename = `${getSlug()}.briefready.json`;
              downloadTextFile(
                serializeWorkspaceJson(payload),
                filename,
                'application/json;charset=utf-8',
              );
              setHasExported(true);
              showToast(`Downloaded ${filename}`);
            }}
            onExportEncryptedJson={() => {
              setEncPassphrase('');
              setEncError(null);
              setEncModalOpen(true);
            }}
            onOpenHashVerifier={() => setHashVerifierOpen(true)}
            onTriggerRestore={() => globalRestoreInputRef.current?.click()}
          />
        </Suspense>
      )}

      {timelineModalOpen && (
        <Suspense fallback={null}>
          <TimelineCalculatorModal
            open={timelineModalOpen}
            onClose={() => setTimelineModalOpen(false)}
            projectTitle={projectTitle}
            timelineText={briefFields.find((f) => f.key === 'timeline')?.value ?? ''}
            deliverables={deliverables}
            config={timelineConfig}
            onChangeConfig={setTimelineConfig}
            onApplyToBrief={
              scopeLock.locked
                ? undefined
                : (summary) => {
                    handleUpdateField('timeline', summary, 'Generated by Timeline Calculator');
                    showToast('Applied calculated schedule to Brief Timeline');
                  }
            }
            onNotify={(msg) => showToast(msg)}
          />
        </Suspense>
      )}

      {infoOpen && (
        <Suspense fallback={null}>
          <InfoModal
            open={infoOpen}
            initialTab={infoInitialTab}
            onClose={() => setInfoOpen(false)}
          />
        </Suspense>
      )}
      {hashVerifierOpen && (
        <Suspense fallback={null}>
          <HashVerifierModal open={hashVerifierOpen} onClose={() => setHashVerifierOpen(false)} />
        </Suspense>
      )}
      {scopeCreepOpen && (
        <Suspense fallback={null}>
          <ScopeCreepModal
            open={scopeCreepOpen}
            projectTitle={projectTitle}
            scopeLock={scopeLock}
            deliverables={deliverables}
            exclusions={exclusions}
            fields={briefFields}
            onClose={() => setScopeCreepOpen(false)}
            onNotify={(msg) => showToast(msg)}
            onAddExclusion={handleAddExclusion}
            onRecordChangeOrder={handleRecordChangeOrder}
            onOpenChangeOrder={(prefill) => {
              setChangeOrderPrefill(prefill);
              setChangeOrderOpen(true);
            }}
          />
        </Suspense>
      )}
      {sowOpen && (
        <Suspense fallback={null}>
          <SowModal
            open={sowOpen}
            bundle={exportBundle}
            config={sowConfig}
            onChangeConfig={setSowConfig}
            vaultClientTags={vaultClientTags}
            onClose={() => setSowOpen(false)}
            onExported={(msg) => {
              setHasExported(true);
              showToast(msg);
            }}
          />
        </Suspense>
      )}

      <ModalShell
        open={encModalOpen}
        onClose={() => setEncModalOpen(false)}
        title="Export Encrypted Backup (.briefready.enc)"
        subtitle="Encrypted locally with WebCrypto AES-256-GCM (PBKDF2 SHA-256)"
        icon={<Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        iconTone="warning"
        maxWidthClass="max-w-md"
        ariaLabel="Export encrypted backup"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const payload = buildWorkspacePayload();
            if (!payload) return;
            try {
              const plaintext = serializeWorkspaceJson(payload);
              const encrypted = await encryptWorkspaceBackup(plaintext, encPassphrase);
              const filename = `${getSlug()}.briefready.enc`;
              downloadTextFile(encrypted, filename, 'application/json;charset=utf-8');
              setEncModalOpen(false);
              setEncPassphrase('');
              setHasExported(true);
              showToast(`Downloaded encrypted backup ${filename}`);
            } catch (err) {
              setEncError(err instanceof Error ? err.message : 'Encryption failed.');
            }
          }}
        >
          <p className="text-xs text-[var(--text-secondary)]">
            Your passphrase never leaves this browser. Keep it safe to decrypt or verify this backup later.
          </p>
          <input
            type="password"
            autoFocus
            required
            minLength={4}
            value={encPassphrase}
            onChange={(e) => {
              setEncPassphrase(e.target.value);
              setEncError(null);
            }}
            placeholder="Enter passphrase (min 4 characters)"
            className="input-field w-full px-3 py-2 text-xs"
          />
          {encError && <p className="text-xs text-[var(--accent-danger)]">{encError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setEncModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Encrypt &amp; Download
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={pendingImportEncRaw !== null}
        onClose={() => {
          setPendingImportEncRaw(null);
          setImportPassphrase('');
          setImportError(null);
        }}
        title="Decrypt Encrypted Backup"
        subtitle="Passphrase stays local — decrypted in browser with WebCrypto"
        icon={<Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        iconTone="warning"
        maxWidthClass="max-w-md"
        ariaLabel="Decrypt encrypted backup"
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pendingImportEncRaw) return;
            const res = await restoreWorkspaceFromText(pendingImportEncRaw, importPassphrase);
            if (res.ok) {
              setPendingImportEncRaw(null);
              setImportPassphrase('');
              setImportError(null);
              handleRestoreWorkspace(res.workspace);
            } else {
              setImportError(res.error);
            }
          }}
        >
          <input
            type="password"
            autoFocus
            required
            value={importPassphrase}
            onChange={(e) => {
              setImportPassphrase(e.target.value);
              setImportError(null);
            }}
            placeholder="Enter backup passphrase"
            className="input-field w-full px-3 py-2 text-xs"
          />
          {importError && <p className="text-xs text-[var(--accent-danger)]">{importError}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPendingImportEncRaw(null);
                setImportPassphrase('');
                setImportError(null);
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Decrypt &amp; Restore
            </button>
          </div>
        </form>
      </ModalShell>

      {changeOrderOpen && (
        <Suspense fallback={null}>
          <ChangeOrderModal
            open={changeOrderOpen}
            projectTitle={projectTitle}
            scopeLock={scopeLock}
            initialRequestText={changeOrderPrefill?.newRequestText}
            initialSummary={changeOrderPrefill?.summary}
            initialCostDelta={changeOrderPrefill?.costDelta}
            initialTimelineDelta={changeOrderPrefill?.timelineDelta}
            onClose={() => setChangeOrderOpen(false)}
            onRecordChangeOrder={handleRecordChangeOrder}
            onExported={(msg) => showToast(msg)}
          />
        </Suspense>
      )}
      {commandPaletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open={commandPaletteOpen}
            onClose={() => setCommandPaletteOpen(false)}
            hasResult={result !== null}
            isLocked={scopeLock.locked}
            maskEnabled={maskEnabled}
            theme={theme}
            onSelectTab={(tab) => {
              if (!result) return;
              setMode('workspace');
              setRightTab(tab);
            }}
            onOpenResolve={() => {
              if (!result) return;
              setMode('workspace');
              setBoundariesSubView('resolve');
              setRightTab('boundaries');
            }}
            onToggleLock={() => {
              if (!result) return;
              if (scopeLock.locked) {
                setScopeLock(INITIAL_SCOPE_LOCK);
                showToast('Scope unlocked for editing');
              } else {
                handleRequestLockScope();
              }
            }}
            onOpenScopeCreep={() => setScopeCreepOpen(true)}
            onOpenChangeOrder={() => {
              setChangeOrderPrefill(null);
              setChangeOrderOpen(true);
            }}
            onShareQaLink={() => {
              if (!result) return;
              const url = buildQaShareUrl(projectTitle, questions);
              void copyText(url, 'Copied client Q&A link (#qa=z.)');
            }}
            onShareApproveLink={() => {
              if (!scopeLock.locked || !scopeLock.lockHash) return;
              const url = buildApproveShareUrl({
                title: projectTitle,
                lockedAt: scopeLock.lockedAt ?? new Date().toISOString(),
                lockHash: scopeLock.lockHash,
                fields: briefFields.map((f) => ({
                  label: f.label,
                  value: f.value,
                  authorship: f.authorship,
                })),
                deliverables: deliverables.map((d) => ({
                  br_id: d.br_id,
                  item: d.item,
                  status: d.status,
                })),
                exclusions,
                assumptions: scopeLock.acknowledgedAssumptions,
              });
              void copyText(url, 'Copied dual-party Client Sign-Off link (#approve=z.)');
            }}
            onOpenHashVerifier={() => setHashVerifierOpen(true)}
            onTriggerRestore={() => globalRestoreInputRef.current?.click()}
            onOpenExportHub={() => setExportHubOpen(true)}
            onExportPdf={handleExportPdf}
            onOpenSowModal={() => setSowOpen(true)}
            onExportAgentSpec={() => {
              const filename = `${getSlug()}-SPEC.md`;
              downloadTextFile(
                formatCodingAgentSpec(exportBundle),
                filename,
                'text/markdown;charset=utf-8',
              );
              setHasExported(true);
              showToast(`Downloaded coding-agent ${filename}`);
            }}
            onToggleMask={handleToggleMask}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onOpenInfo={() => {
              setInfoInitialTab('comparison');
              setInfoOpen(true);
            }}
          />
        </Suspense>
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
