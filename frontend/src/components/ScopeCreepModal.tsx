import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  Lock,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type {
  EditableBriefField,
  EditableDeliverable,
  ScopeLockState,
} from '../types/brief';
import { restoreWorkspaceFromText } from '../utils/backupRestore';
import { exportChangeOrderPdf } from '../utils/exporters';
import {
  analyzeScopeCreepMessage,
  buildPolitePushbackMessage,
} from '../utils/scopeCreepCheck';
import { ModalShell } from './ModalShell';

interface ScopeCreepModalProps {
  open: boolean;
  projectTitle: string;
  scopeLock: ScopeLockState;
  deliverables: EditableDeliverable[];
  exclusions: string[];
  fields: EditableBriefField[];
  onClose: () => void;
  onNotify?: (msg: string) => void;
  onOpenChangeOrder?: (prefill: { newRequestText: string; summary: string }) => void;
}

export function ScopeCreepModal({
  open,
  projectTitle,
  scopeLock,
  deliverables,
  exclusions,
  fields,
  onClose,
  onNotify,
  onOpenChangeOrder,
}: ScopeCreepModalProps) {
  const [message, setMessage] = useState('');
  const [tone, setTone] = useState<'friendly' | 'direct' | 'formal'>('friendly');
  const [costDelta, setCostDelta] = useState('');
  const [timelineDelta, setTimelineDelta] = useState('');
  const [copied, setCopied] = useState(false);
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [baselinePassphrase, setBaselinePassphrase] = useState('');
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);
  const [loadedBaseline, setLoadedBaseline] = useState<{
    title: string;
    lockHash: string;
    deliverables: EditableDeliverable[];
    exclusions: string[];
    fields: EditableBriefField[];
  } | null>(null);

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

  const applyLoadedBaseline = (parsed: import('../types/brief').PersistedWorkspace, wasEncrypted: boolean) => {
    const titleVal =
      parsed.briefFields?.find((f) => f.key === 'project_title')?.value?.trim() || projectTitle;
    setLoadedBaseline({
      title: titleVal,
      lockHash: parsed.scopeLock?.lockHash ?? 'BACKUP',
      deliverables: parsed.deliverables ?? [],
      exclusions: parsed.exclusions ?? [],
      fields: parsed.briefFields ?? [],
    });
    setPendingEncryptedRaw(null);
    setBaselinePassphrase('');
    setBaselineError(null);
    onNotify?.(
      `Loaded ${wasEncrypted ? 'encrypted ' : ''}baseline "${titleVal}" from file`,
    );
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
    const ok = exportChangeOrderPdf({
      projectTitle: activeTitle,
      v1LockHash: activeHash,
      v1LockedAt: scopeLock.lockedAt ?? new Date().toISOString(),
      newRequestText: flaggedText,
      summary: flaggedSummary,
      costDelta: costDelta.trim() || 'To be quoted',
      timelineDelta: timelineDelta.trim() || 'To be confirmed',
    });
    if (ok) onNotify?.('Opened v1 → v2 Change Order PDF');
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Paste-to-Check Scope Creep Guard"
      subtitle={`Comparing against ${activeTitle} · #${activeHash.slice(0, 8)}`}
      icon={<ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="warning"
      maxWidthClass="max-w-2xl"
      ariaLabel="Paste-to-Check Scope Creep Guard"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--text-secondary)]">
          {hasBaseline
            ? 'Paste any new mid-project WhatsApp/email message below:'
            : 'Load a saved .briefready.json or .briefready.enc baseline to compare a new message:'}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent-info)] hover:text-[var(--text-primary)]">
          <Upload className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          {loadedBaseline ? 'Switch v1 .json / .enc' : 'Load saved v1 .json / .enc'}
          <input type="file" accept=".json,.enc" onChange={(e) => void handleLoadBackup(e)} className="sr-only" />
        </label>
      </div>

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
          <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-warning)' }} aria-hidden="true" />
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
        rows={4}
        aria-label="New mid-project client message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="e.g., Hey! Also add Razorpay checkout and an Android mobile app before launch. The 5-page brochure site looks great."
        className="input-field w-full p-3 text-xs"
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
              {analysis.coveredCount} Covered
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
              {analysis.creepCount} Net-New Creep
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
              return (
                <div
                  key={`${idx}-${item.sentence.slice(0, 12)}`}
                  className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-xs"
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase" style={{ color }}>
                      {isCovered ? (
                        <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      ) : (
                        <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                      )}
                      {isCovered ? 'Covered' : isExcluded ? 'Explicitly Excluded' : 'Net-New Scope Creep'}
                    </span>
                    {item.matchedRef && (
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {item.matchedRef}
                      </span>
                    )}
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
                  Ready-to-Send Polite Pushback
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
                  placeholder="Change Order cost delta (e.g., +$450)"
                  className="input-field px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  aria-label="Change Order timeline delta"
                  value={timelineDelta}
                  onChange={(e) => setTimelineDelta(e.target.value)}
                  placeholder="Timeline delta (e.g., +5 days)"
                  className="input-field px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => void handleCopyPushback()} className="btn-secondary">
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
                    onClick={() => {
                      onClose();
                      onOpenChangeOrder({
                        newRequestText: flaggedText,
                        summary: flaggedSummary,
                      });
                    }}
                    className="btn-secondary"
                  >
                    Open Change Order
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <button type="button" onClick={handleExportChangeOrder} className="btn-primary">
                  <FileDown className="h-3.5 w-3.5" />
                  Export Change Order PDF
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </ModalShell>
  );
}
