import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  Lock,
  PlusCircle,
  Upload,
} from 'lucide-react';
import type {
  ChangeOrderRecord,
  EditableBriefField,
  EditableDeliverable,
  PersistedWorkspace,
  ScopeLockState,
} from '../types/brief';
import { restoreWorkspaceFromText } from '../utils/backupRestore';
import { exportChangeOrderPdf } from '../utils/exporters';
import {
  analyzeScopeCreepMessage,
  buildPolitePushbackMessage,
} from '../utils/scopeCreepCheck';

const SAMPLE_CREEP_MESSAGE =
  'Quick update — can we also add a dark mode toggle, multi-language support, and export to Google Drive? Also we need to move the launch date up by 1 week if possible.';

export interface ScopeCreepPrefill {
  newRequestText: string;
  summary: string;
  costDelta?: string;
  timelineDelta?: string;
}

interface ScopeCreepAnalyzerProps {
  projectTitle: string;
  scopeLock: ScopeLockState;
  deliverables: EditableDeliverable[];
  exclusions: string[];
  fields: EditableBriefField[];
  allowBaselineUpload?: boolean;
  showSampleButton?: boolean;
  tallWhenEmpty?: boolean;
  placeholder?: string;
  onAddExclusion?: (clause: string) => void;
  onNotify?: (msg: string) => void;
  onOpenChangeOrder?: (prefill: ScopeCreepPrefill) => void;
  onRecordChangeOrder?: (record: ChangeOrderRecord) => void;
  onActiveBaselineChange?: (info: { title: string; lockHash: string } | null) => void;
}

export function ScopeCreepAnalyzer({
  projectTitle,
  scopeLock,
  deliverables,
  exclusions,
  fields,
  allowBaselineUpload = false,
  showSampleButton = true,
  tallWhenEmpty = false,
  placeholder = 'Paste a new WhatsApp or email message from your client to diff against Locked Scope v1…',
  onAddExclusion,
  onNotify,
  onOpenChangeOrder,
  onRecordChangeOrder,
  onActiveBaselineChange,
}: ScopeCreepAnalyzerProps) {
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState<'friendly' | 'direct' | 'formal'>('friendly');
  const [costDelta, setCostDelta] = useState('');
  const [timelineDelta, setTimelineDelta] = useState('');
  const [copied, setCopied] = useState(false);
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [baselinePassphrase, setBaselinePassphrase] = useState('');
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [loadedBaseline, setLoadedBaseline] = useState<{
    title: string;
    lockHash: string;
    deliverables: EditableDeliverable[];
    exclusions: string[];
    fields: EditableBriefField[];
  } | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeTitle = loadedBaseline?.title ?? projectTitle;
  const activeHash = loadedBaseline?.lockHash ?? scopeLock.lockHash ?? 'DRAFT';
  const activeDeliverables = loadedBaseline?.deliverables ?? deliverables;
  const activeExclusions = loadedBaseline?.exclusions ?? exclusions;
  const activeFields = loadedBaseline?.fields ?? fields;

  const analysis = useMemo(
    () =>
      message.trim()
        ? analyzeScopeCreepMessage(message, activeDeliverables, activeExclusions, activeFields)
        : null,
    [message, activeDeliverables, activeExclusions, activeFields],
  );

  const pushback = useMemo(
    () =>
      analysis
        ? buildPolitePushbackMessage({
            projectTitle: activeTitle,
            v1LockHash: activeHash,
            creepItems: analysis.items,
            tone,
          })
        : '',
    [analysis, activeTitle, activeHash, tone],
  );

  const applyLoadedBaseline = (parsed: PersistedWorkspace, wasEncrypted: boolean) => {
    const titleVal =
      parsed.briefFields?.find((f) => f.key === 'project_title')?.value?.trim() || projectTitle;
    const lockHash = parsed.scopeLock?.lockHash ?? 'BACKUP';
    setLoadedBaseline({
      title: titleVal,
      lockHash,
      deliverables: parsed.deliverables ?? [],
      exclusions: parsed.exclusions ?? [],
      fields: parsed.briefFields ?? [],
    });
    onActiveBaselineChange?.({ title: titleVal, lockHash });
    setPendingEncryptedRaw(null);
    setBaselinePassphrase('');
    setBaselineError(null);
    onNotify?.(`Loaded ${wasEncrypted ? 'encrypted ' : ''}baseline "${titleVal}" from file`);
  };

  const handleLoadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    const res = await restoreWorkspaceFromText(raw);
    if (res.ok) {
      applyLoadedBaseline(res.workspace, res.wasEncrypted);
    } else if (res.needsPassphrase) {
      setPendingEncryptedRaw(raw);
      setBaselinePassphrase('');
      setBaselineError(null);
    } else {
      setPendingEncryptedRaw(null);
      setBaselineError(res.error);
      onNotify?.(res.error);
    }
  };

  const hasBaseline =
    Boolean(loadedBaseline) || activeDeliverables.length > 0 || activeFields.length > 0;

  const handleCopyPushback = async () => {
    if (!pushback) return;
    try {
      await navigator.clipboard.writeText(pushback);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
      onNotify?.('Copied polite pushback message');
    } catch {
      onNotify?.('Could not access clipboard');
    }
  };

  const flaggedText = analysis
    ? analysis.items
        .filter((i) => i.classification !== 'covered')
        .map((i) => i.sentence)
        .join(' ') || message.trim()
    : '';
  const flaggedSummary = analysis
    ? `Adds ${analysis.creepCount} net-new and ${analysis.excludedCount} excluded item(s) beyond v1.`
    : '';

  const handleExportChangeOrder = () => {
    if (!analysis) return;
    const resolvedCost = costDelta.trim() || 'To be quoted';
    const resolvedTimeline = timelineDelta.trim() || 'To be confirmed';
    const ok = exportChangeOrderPdf({
      projectTitle: activeTitle,
      v1LockHash: activeHash,
      v1LockedAt: scopeLock.lockedAt ?? new Date().toISOString(),
      newRequestText: flaggedText,
      summary: flaggedSummary,
      costDelta: resolvedCost,
      timelineDelta: resolvedTimeline,
    });
    if (ok) {
      onRecordChangeOrder?.({
        id: `co-${Date.now()}`,
        createdAt: new Date().toISOString(),
        v1LockHash: activeHash,
        newRequestText: flaggedText,
        summary: flaggedSummary,
        costDelta: resolvedCost,
        timelineDelta: resolvedTimeline,
      });
      onNotify?.('Opened v1 → v2 Change Order PDF & logged change');
    }
  };

  return (
    <div className="space-y-3">
      {(allowBaselineUpload || showSampleButton || message.trim()) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--text-secondary)]">
            {hasBaseline
              ? 'Paste a new mid-project WhatsApp or email message below:'
              : 'Load a saved .briefready.json or .briefready.enc baseline to compare:'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {allowBaselineUpload && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-info)] hover:text-[var(--text-primary)]">
                <Upload className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {loadedBaseline ? 'Switch v1 .json / .enc' : 'Load v1 .json / .enc'}
                <input
                  type="file"
                  accept=".json,.enc"
                  onChange={(e) => void handleLoadBackup(e)}
                  className="sr-only"
                />
              </label>
            )}
            {message.trim() && (
              <button
                type="button"
                onClick={() => setMessage('')}
                className="btn-ghost h-[24px] px-2 text-[10px]"
              >
                × Clear
              </button>
            )}
            {showSampleButton && (
              <button
                type="button"
                onClick={() => setMessage(SAMPLE_CREEP_MESSAGE)}
                className="btn-secondary h-[24px] px-2 text-[10px]"
              >
                Load sample reply
              </button>
            )}
          </div>
        </div>
      )}

      {pendingEncryptedRaw && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await restoreWorkspaceFromText(pendingEncryptedRaw, baselinePassphrase);
            if (res.ok) {
              applyLoadedBaseline(res.workspace, res.wasEncrypted);
            } else {
              setBaselineError(res.error);
            }
          }}
          className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border-warning)] bg-[var(--tint-warning)] px-3 py-2 text-xs"
        >
          <Lock
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--accent-warning)' }}
            aria-hidden="true"
          />
          <input
            type="password"
            autoFocus
            required
            value={baselinePassphrase}
            onChange={(e) => {
              setBaselinePassphrase(e.target.value);
              setBaselineError(null);
            }}
            placeholder="Enter .enc baseline passphrase…"
            aria-label="Encrypted baseline passphrase"
            className="input-field min-w-[160px] flex-1 px-2.5 py-1 text-xs"
          />
          <button type="submit" className="btn-primary h-[28px] px-3 text-[11px]">
            Decrypt &amp; Load Baseline
          </button>
        </form>
      )}

      {baselineError && (
        <p role="alert" className="text-xs" style={{ color: 'var(--accent-danger)' }}>
          {baselineError}
        </p>
      )}

      <textarea
        rows={tallWhenEmpty && !analysis ? 6 : 3}
        aria-label="New mid-project client message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={placeholder}
        className={`input-field block w-full resize-y p-3 text-xs leading-relaxed ${
          tallWhenEmpty && !analysis ? 'min-h-[200px]' : ''
        }`}
      />

      {analysis && analysis.items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span
              className="rounded-full border px-2.5 py-0.5"
              style={{
                borderColor: 'var(--border-success)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              {analysis.coveredCount} In Scope
            </span>
            <span
              className="rounded-full border px-2.5 py-0.5"
              style={{
                borderColor: 'var(--border-danger)',
                backgroundColor: 'var(--tint-danger)',
                color: 'var(--accent-danger)',
              }}
            >
              {analysis.excludedCount} Excluded
            </span>
            <span
              className="rounded-full border px-2.5 py-0.5"
              style={{
                borderColor: 'var(--border-warning)',
                backgroundColor: 'var(--tint-warning)',
                color: 'var(--accent-warning)',
              }}
            >
              {analysis.creepCount} New Request
            </span>
          </div>

          <div className="space-y-1.5">
            {analysis.items.map((item, idx) => {
              const isCovered = item.classification === 'covered';
              const isExcluded = item.classification === 'excluded';
              const color = isCovered
                ? 'var(--accent-success)'
                : isExcluded
                  ? 'var(--accent-danger)'
                  : 'var(--accent-warning)';
              const bg = isCovered
                ? 'var(--tint-success)'
                : isExcluded
                  ? 'var(--tint-danger)'
                  : 'var(--tint-warning)';
              const label = isCovered
                ? 'In Scope'
                : isExcluded
                  ? 'Explicitly Excluded'
                  : 'New Request';
              const hasTimelineTension =
                !isCovered && /launch|deadline|week|date|friday|timeline/i.test(item.sentence);

              return (
                <div
                  key={`${idx}-${item.sentence.slice(0, 12)}`}
                  className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-xs"
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase"
                        style={{ borderColor: color, color, backgroundColor: bg }}
                      >
                        {isCovered ? (
                          <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                        ) : isExcluded ? (
                          <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                        ) : (
                          <PlusCircle className="h-3 w-3" strokeWidth={2} />
                        )}
                        {label}
                      </span>
                      {hasTimelineTension && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            borderColor: 'var(--border-danger)',
                            backgroundColor: 'var(--tint-danger)',
                            color: 'var(--accent-danger)',
                          }}
                        >
                          Timeline Tension
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {item.matchedRef && (
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {item.matchedRef}
                        </span>
                      )}
                      {!isCovered && !isExcluded && !loadedBaseline && onAddExclusion && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddExclusion(`Out of scope (mid-project ask): "${item.sentence}"`)
                          }
                          className="rounded border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-warning)] transition hover:bg-[var(--bg-card-hover)]"
                        >
                          + Out of Scope
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[var(--text-primary)]">&ldquo;{item.sentence}&rdquo;</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.reason}</p>
                </div>
              );
            })}
          </div>

          {pushback && (
            <div className="card space-y-2.5 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                  Polite Pushback Draft
                </span>
                <div className="segmented-control">
                  {(['friendly', 'direct', 'formal'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTone(t)}
                      className={`segmented-item px-2 py-0.5 text-[10px] capitalize ${
                        tone === t ? 'segmented-item-active' : ''
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
                {pushback}
              </pre>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="Change Order cost delta"
                  value={costDelta}
                  onChange={(e) => setCostDelta(e.target.value)}
                  placeholder="Cost delta (e.g., +$450 or +₹15,000)"
                  className="input-field px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  aria-label="Change Order timeline delta"
                  value={timelineDelta}
                  onChange={(e) => setTimelineDelta(e.target.value)}
                  placeholder="Timeline delta (e.g., +5 business days)"
                  className="input-field px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPushback()}
                  className="btn-secondary"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-success)' }} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy Pushback'}
                </button>
                {onOpenChangeOrder && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenChangeOrder({
                        newRequestText: flaggedText,
                        summary: flaggedSummary,
                        costDelta: costDelta.trim() || undefined,
                        timelineDelta: timelineDelta.trim() || undefined,
                      })
                    }
                    className="btn-secondary"
                  >
                    Open Change Order
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportChangeOrder}
                  className="btn-primary"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  Export Change Order PDF
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
