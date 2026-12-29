import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  Link2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  CLIENT_PORTAL_STRINGS,
  PORTAL_LOCALES,
  type PortalLocale,
} from '../data/clientPortalStrings';
import {
  buildApprovalReceiptUrl,
  computeClientReceiptHash,
  type ClientApprovalReceipt,
  type SharedApprovePayload,
} from '../utils/shareLink';

interface ClientApproveViewProps {
  payload: SharedApprovePayload;
  onBackToApp: () => void;
}

export function ClientApproveView({ payload, onBackToApp }: ClientApproveViewProps) {
  const [locale, setLocale] = useState<PortalLocale>('en');
  const t = CLIENT_PORTAL_STRINGS[locale];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [receipt, setReceipt] = useState<ClientApprovalReceipt | null>(null);
  const [copiedMode, setCopiedMode] = useState<'text' | 'link' | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const scheduleResetCopied = () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedMode(null);
    }, 2200);
  };

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || !agreed) return;
    const approvedAt = new Date().toISOString();
    const receiptHash = await computeClientReceiptHash({
      lockHash: payload.lockHash,
      approvedBy: trimmedName,
      approvedEmail: email.trim() || undefined,
      approvedAt,
    });
    setReceipt({
      title: payload.title,
      lockHash: payload.lockHash,
      approvedBy: trimmedName,
      approvedEmail: email.trim() || undefined,
      approvedAt,
      receiptHash,
    });
  };

  const copySummary = async () => {
    if (!receipt) return;
    const lines = [
      `BriefReady Dual-Party Scope Approval`,
      `Project: ${receipt.title}`,
      `Locked Brief Hash (v1): ${receipt.lockHash}`,
      `Approved By: ${receipt.approvedBy}${receipt.approvedEmail ? ` (${receipt.approvedEmail})` : ''}`,
      `Approved At: ${receipt.approvedAt}`,
      `Client Receipt Hash: ${receipt.receiptHash}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyError(null);
      setCopiedMode('text');
      scheduleResetCopied();
    } catch {
      setCopyError('Could not access clipboard.');
    }
  };

  const copySignedLink = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(buildApprovalReceiptUrl(receipt));
      setCopyError(null);
      setCopiedMode('link');
      scheduleResetCopied();
    } catch {
      setCopyError('Could not access clipboard.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] px-4 py-8 text-[var(--text-primary)]">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)]">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold">{t.approveTitle}</p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {t.approveSubtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Portal UI language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as PortalLocale)}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-primary)]"
            >
              {PORTAL_LOCALES.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button type="button" onClick={onBackToApp} className="btn-secondary">
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {t.openWorkspace}
            </button>
          </div>
        </div>

        <div className="panel space-y-5 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
            <div>
              <h1 className="text-base font-semibold text-[var(--text-primary)]">{payload.title}</h1>
              <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                Scope Lock Hash: <strong style={{ color: 'var(--accent-success)' }}>{payload.lockHash}</strong>
                {payload.lockedAt ? ` · Locked ${payload.lockedAt}` : ''}
              </p>
            </div>
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium"
              style={{
                borderColor: 'var(--border-success)',
                backgroundColor: 'var(--tint-success)',
                color: 'var(--accent-success)',
              }}
            >
              <Lock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              {t.readOnlyLocked}
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              {t.scopeSummaryHeading}
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {payload.fields.map((f) => (
                <div key={f.label} className="card space-y-1 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{f.label}</span>
                    <span className="font-mono text-[9px] uppercase text-[var(--text-muted)]">
                      {f.authorship}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{f.value}</p>
                </div>
              ))}
            </div>
          </div>

          {payload.deliverables.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                {t.deliverablesHeading} ({payload.deliverables.length})
              </h2>
              <ul className="space-y-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs">
                {payload.deliverables.map((d, idx) => (
                  <li key={`${d.item}-${idx}`} className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-primary)]">
                      {d.br_id && (
                        <span className="mr-1.5 font-mono text-[10px]" style={{ color: 'var(--accent-info)' }}>
                          [{d.br_id}]
                        </span>
                      )}
                      {d.item}
                    </span>
                    <span
                      className="font-mono text-[10px]"
                      style={{
                        color:
                          d.status === 'Confirmed'
                            ? 'var(--accent-success)'
                            : 'var(--accent-warning)',
                      }}
                    >
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {payload.exclusions.length > 0 && (
            <div
              className="space-y-1.5 rounded-[10px] border p-3 text-xs"
              style={{
                borderColor: 'var(--border-warning)',
                backgroundColor: 'var(--tint-warning)',
              }}
            >
              <h2 className="font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-warning)' }}>
                {t.exclusionsHeading}
              </h2>
              <ul className="list-disc space-y-1 pl-4 text-[var(--text-primary)]">
                {payload.exclusions.map((ex, i) => (
                  <li key={`${ex}-${i}`}>{ex}</li>
                ))}
              </ul>
            </div>
          )}

          {payload.assumptions.length > 0 && (
            <div className="card space-y-1.5 p-3 text-xs">
              <h2 className="font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.assumptionsHeading}
              </h2>
              <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                {payload.assumptions.map((a, i) => (
                  <li key={`${a}-${i}`}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {receipt ? (
            <div
              className="space-y-3 rounded-[10px] border p-4 text-xs"
              style={{
                borderColor: 'var(--border-success)',
                backgroundColor: 'var(--tint-success)',
              }}
            >
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--accent-success)' }}>
                <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {t.receiptHeading}
              </div>
              <div className="grid gap-1.5 font-mono text-[11px] text-[var(--text-primary)] sm:grid-cols-2">
                <p>
                  <span className="text-[var(--text-muted)]">v1 Lock Hash:</span> {receipt.lockHash}
                </p>
                <p>
                  <span className="text-[var(--text-muted)]">Client Receipt:</span>{' '}
                  <strong style={{ color: 'var(--accent-success)' }}>{receipt.receiptHash}</strong>
                </p>
                <p>
                  <span className="text-[var(--text-muted)]">Approved By:</span> {receipt.approvedBy}
                </p>
                <p>
                  <span className="text-[var(--text-muted)]">Timestamp:</span> {receipt.approvedAt}
                </p>
              </div>
              {copyError && (
                <p role="alert" className="text-[11px] text-[var(--accent-danger)]">
                  {copyError}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => void copySummary()} className="btn-secondary">
                  {copiedMode === 'text' ? (
                    <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-success)' }} strokeWidth={2} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  {copiedMode === 'text' ? 'Copied receipt' : 'Copy Approval Confirmation'}
                </button>
                <button type="button" onClick={() => void copySignedLink()} className="btn-primary">
                  {copiedMode === 'link' ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  {copiedMode === 'link' ? 'Copied signed link' : 'Copy Signed Link (#signed=)'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSign(e)} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">Client Full Name *</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Maya Patel"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">Email (optional)</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="maya@company.com"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </label>
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-inset)] accent-[#6fa889]"
                />
                <span>
                  I confirm that the deliverables, exclusions, and open assumptions above reflect our
                  agreed project scope (hash <strong>{payload.lockHash}</strong>).
                </span>
              </label>
              <button
                type="submit"
                disabled={!name.trim() || !agreed}
                className="btn-primary"
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Generate Signed Approval Receipt
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
