import { useState } from 'react';
import {
  Archive,
  Calendar,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileDown,
  FileText,
  ListChecks,
  Lock,
  ShieldCheck,
  Terminal,
  Upload,
} from 'lucide-react';
import { ModalShell } from './ModalShell';

export type ExportHubTab = 'client' | 'handoff' | 'archive';

interface ExportHubModalProps {
  open: boolean;
  onClose: () => void;
  projectTitle: string;
  isLocked: boolean;
  lockHash?: string | null;
  hasMaskedPii: boolean;
  unmaskOnExport: boolean;
  onToggleUnmaskOnExport: () => void;
  onExportPdf: () => void;
  onOpenSowModal: () => void;
  onExportWordDoc: () => void;
  onExportHtml: () => void;
  onExportMarkdown: () => void;
  onCopyMarkdown: () => void;
  onExportAgentSpec: () => void;
  onExportGitHubCli: () => void;
  onExportGitHubMarkdown?: () => void;
  onExportJiraCsv: () => void;
  onExportCsv: () => void;
  onExportIcs: () => void;
  onExportJson: () => void;
  onExportEncryptedJson: () => void;
  onOpenHashVerifier: () => void;
  onTriggerRestore?: () => void;
}

interface ExportActionCardProps {
  icon: React.ReactNode;
  title: string;
  meta: string;
  description: string;
  onClick: () => void;
  accentColor?: string;
}

function ExportActionCard({
  icon,
  title,
  meta,
  description,
  onClick,
  accentColor = 'var(--accent-info)',
}: ExportActionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card group flex w-full cursor-pointer items-start gap-3 p-3.5 text-left transition hover:border-[var(--accent-info)] hover:bg-[var(--bg-card-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)]"
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] transition group-hover:border-[var(--border-strong)]"
        style={{ color: accentColor }}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {title}
          </span>
          <span className="shrink-0 rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[var(--text-muted)]">
            {meta}
          </span>
        </div>
        <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
    </button>
  );
}

export function ExportHubModal({
  open,
  onClose,
  projectTitle,
  isLocked,
  lockHash,
  hasMaskedPii,
  unmaskOnExport,
  onToggleUnmaskOnExport,
  onExportPdf,
  onOpenSowModal,
  onExportWordDoc,
  onExportHtml,
  onExportMarkdown,
  onCopyMarkdown,
  onExportAgentSpec,
  onExportGitHubCli,
  onExportGitHubMarkdown,
  onExportJiraCsv,
  onExportCsv,
  onExportIcs,
  onExportJson,
  onExportEncryptedJson,
  onOpenHashVerifier,
  onTriggerRestore,
}: ExportHubModalProps) {
  const [tab, setTab] = useState<ExportHubTab>('client');

  const subtitle = isLocked
    ? `${projectTitle} · Scope-Locked${lockHash ? ` #${lockHash.slice(0, 8)}` : ''}`
    : `${projectTitle} · Draft (unlocked)`;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  const tabBar = (
    <div className="space-y-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-5 py-2.5">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => runAndClose(onExportPdf)}
          className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2 text-left text-[11px] transition hover:border-[var(--accent-success)]"
        >
          <span className="truncate font-semibold text-[var(--text-primary)]">Client Sign-Off</span>
          <span className="shrink-0 font-mono text-[9px]" style={{ color: 'var(--accent-success)' }}>PDF</span>
        </button>
        <button
          type="button"
          onClick={() => runAndClose(onExportGitHubMarkdown ?? onExportGitHubCli)}
          className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2 text-left text-[11px] transition hover:border-[var(--accent-info)]"
        >
          <span className="truncate font-semibold text-[var(--text-primary)]">Dev Handoff</span>
          <span className="shrink-0 font-mono text-[9px]" style={{ color: 'var(--accent-info)' }}>BR-XXX</span>
        </button>
        <button
          type="button"
          onClick={() => runAndClose(onOpenHashVerifier)}
          className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 py-2 text-left text-[11px] transition hover:border-[var(--accent-ai)]"
        >
          <span className="truncate font-mono text-[10px] text-[var(--text-primary)]">
            {lockHash ? `#${lockHash.slice(0, 8)}` : 'Draft'}
          </span>
          <span className="shrink-0 font-mono text-[9px]" style={{ color: 'var(--accent-ai)' }}>Verify</span>
        </button>
      </div>
      <div className="segmented-control" role="tablist" aria-label="Export categories">
        {(
          [
            { id: 'client', label: 'Client Ready', icon: FileText },
            { id: 'handoff', label: 'Dev & PM Handoff', icon: Code2 },
            { id: 'archive', label: 'Archive & Verify', icon: Archive },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`segmented-item px-3 py-1.5 text-xs ${
                active ? 'segmented-item-active' : ''
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Export & Handoff Hub"
      subtitle={subtitle}
      icon={<Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone={isLocked ? 'success' : 'info'}
      maxWidthClass="max-w-2xl"
      ariaLabel="Export and Handoff Hub"
      headerExtra={tabBar}
      footer={
        <button type="button" onClick={onClose} className="btn-secondary">
          Done
        </button>
      }
    >
      {tab === 'client' && (
        <div className="space-y-3">
          {hasMaskedPii && (
            <label
              className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 text-xs"
              style={{
                borderColor: unmaskOnExport ? 'var(--border-warning)' : 'var(--border-success)',
                backgroundColor: unmaskOnExport ? 'var(--tint-warning)' : 'var(--tint-success)',
              }}
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  Unmask PII on export (local only)
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Restores locally masked emails, phones, names, and locations inside downloaded client files.
                </p>
              </div>
              <input
                type="checkbox"
                checked={unmaskOnExport}
                onChange={onToggleUnmaskOnExport}
                className="h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[#6fa889]"
              />
            </label>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <ExportActionCard
              icon={<FileDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Client Brief PDF"
              meta="PDF"
              description="Print-ready brief with Scope Lock badge, authorship tags, and Proof Trail appendix."
              accentColor="var(--accent-success)"
              onClick={() => runAndClose(onExportPdf)}
            />
            <ExportActionCard
              icon={<FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Proposal / SOW Builder"
              meta="PDF / HTML"
              description="Attach fee, milestone splits, revision cap, and payment terms to your verified brief."
              accentColor="var(--accent-info)"
              onClick={() => runAndClose(onOpenSowModal)}
            />
            <ExportActionCard
              icon={<FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Editable Word Document"
              meta=".DOC"
              description="Formatted Word-compatible file ready for legal edits or client redlines."
              accentColor="var(--accent-info)"
              onClick={() => runAndClose(onExportWordDoc)}
            />
            <ExportActionCard
              icon={<FileCode2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Standalone HTML Brief"
              meta=".HTML"
              description="Single self-contained web document for sharing via email or client portals."
              accentColor="var(--accent-ai)"
              onClick={() => runAndClose(onExportHtml)}
            />
            <ExportActionCard
              icon={<FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Markdown Document"
              meta=".MD"
              description="Clean structured Markdown with deliverables checklist and open questions."
              accentColor="var(--accent-info)"
              onClick={() => runAndClose(onExportMarkdown)}
            />
            <ExportActionCard
              icon={<Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Copy Brief Markdown"
              meta="CLIPBOARD"
              description="Copy the formatted draft brief straight to your clipboard for Slack, Notion, or Docs."
              accentColor="var(--text-secondary)"
              onClick={onCopyMarkdown}
            />
          </div>
        </div>
      )}

      {tab === 'handoff' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <ExportActionCard
            icon={<FileCode2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="Coding-Agent SPEC.md"
            meta="SPEC.MD"
            description="Evidence-grounded specification structured for AI coding agents with explicit exclusions."
            accentColor="var(--accent-ai)"
            onClick={() => runAndClose(onExportAgentSpec)}
          />
          <ExportActionCard
            icon={<Terminal className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="GitHub Issues Script"
            meta=".SH"
            description="Ready-to-run gh CLI script to open labeled issues for every verified requirement."
            accentColor="var(--accent-success)"
            onClick={() => runAndClose(onExportGitHubCli)}
          />
          {onExportGitHubMarkdown && (
            <ExportActionCard
              icon={<FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="GitHub / Linear Markdown"
              meta=".MD"
              description="Ready-to-paste issue blocks with BR-IDs, verbatim quotes, and Given/When/Then criteria."
              accentColor="var(--accent-info)"
              onClick={() => runAndClose(onExportGitHubMarkdown)}
            />
          )}
          <ExportActionCard
            icon={<ListChecks className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="Jira / Linear Import"
            meta=".CSV"
            description="Structured issue backlog CSV with BR-IDs, statuses, and acceptance criteria."
            accentColor="var(--accent-info)"
            onClick={() => runAndClose(onExportJiraCsv)}
          />
          <ExportActionCard
            icon={<ListChecks className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="Deliverables Checklist"
            meta=".CSV"
            description="Spreadsheet-friendly deliverable list with confirmation and authorship status."
            accentColor="var(--accent-success)"
            onClick={() => runAndClose(onExportCsv)}
          />
          <ExportActionCard
            icon={<Calendar className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            title="Milestones Calendar"
            meta=".ICS"
            description="Calendar file containing project timeline checkpoints for Google, Outlook, or Apple Calendar."
            accentColor="var(--accent-warning)"
            onClick={() => runAndClose(onExportIcs)}
          />
        </div>
      )}

      {tab === 'archive' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <ExportActionCard
              icon={<FileCode2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Portable Backup"
              meta=".JSON"
              description="Save the entire workspace state, quotes, edits, and lock hash to reopen anytime."
              accentColor="var(--accent-info)"
              onClick={() => runAndClose(onExportJson)}
            />
            <ExportActionCard
              icon={<Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Encrypted Backup"
              meta=".ENC"
              description="Local AES-256-GCM passphrase-encrypted backup. Your passphrase never leaves the browser."
              accentColor="var(--accent-warning)"
              onClick={() => runAndClose(onExportEncryptedJson)}
            />
            <ExportActionCard
              icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
              title="Verify Brief Hash"
              meta="OFFLINE"
              description="Recompute the SHA-256 Scope Lock hash of any backup to confirm zero tampering."
              accentColor="var(--accent-success)"
              onClick={() => runAndClose(onOpenHashVerifier)}
            />
            {onTriggerRestore && (
              <ExportActionCard
                icon={<Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                title="Restore Backup File"
                meta="IMPORT"
                description="Load a previously exported .briefready.json or .briefready.enc workspace."
                accentColor="var(--text-secondary)"
                onClick={() => runAndClose(onTriggerRestore)}
              />
            )}
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Zero server database: portable backups and hash checks run 100% locally in your browser.
          </p>
        </div>
      )}
    </ModalShell>
  );
}
