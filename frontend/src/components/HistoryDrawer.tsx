import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, GitCompare, History, Lock, Plus, RotateCcw, Save, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type { PersistedWorkspace, WorkspaceSnapshot } from '../types/brief';
import {
  createEmptyVaultData,
  exportRawEncryptedVault,
  hasEncryptedVault,
  loadEncryptedVault,
  saveEncryptedVault,
  wipeEncryptedVault,
  type EncryptedVaultData,
} from '../utils/encryptedVault';
import { downloadTextFile } from '../utils/exporters/shared';
import { ModalShell } from './ModalShell';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  localHistoryEnabled: boolean;
  onToggleLocalHistory: (enabled: boolean) => void;
  snapshots: WorkspaceSnapshot[];
  canSaveSnapshot: boolean;
  onSaveSnapshot: (name: string) => void;
  onResumeSnapshot: (snap: WorkspaceSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearAll: () => void;
  onImportBackup?: (file: File) => void;
  onBuildCurrentWorkspace?: () => PersistedWorkspace | null;
  onVaultTagsChange?: (tags: string[]) => void;
}

const SUGGESTED_NAMES = ['Initial Review', 'After Client Reply #1', 'Scope-Locked Final'];
const DEFAULT_CLIENT_TAGS = ['INR billing', 'WhatsApp bullet updates', '2-round revision cap'];

export function HistoryDrawer({
  open,
  onClose,
  localHistoryEnabled,
  onToggleLocalHistory,
  snapshots,
  canSaveSnapshot,
  onSaveSnapshot,
  onResumeSnapshot,
  onDeleteSnapshot,
  onClearAll,
  onImportBackup,
  onBuildCurrentWorkspace,
  onVaultTagsChange,
}: HistoryDrawerProps) {
  const { t } = useLanguage();
  const [snapName, setSnapName] = useState('Initial Review');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [diffModalOpen, setDiffModalOpen] = useState(false);

  // Encrypted IndexedDB Vault state (session-scoped passphrase, never written to localStorage)
  const [vaultExists, setVaultExists] = useState(false);
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [vaultInput, setVaultInput] = useState('');
  const [vaultData, setVaultData] = useState<EncryptedVaultData | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    if (!open || !localHistoryEnabled) return;
    let cancelled = false;
    void hasEncryptedVault()
      .then((exists) => {
        if (!cancelled) setVaultExists(exists);
      })
      .catch(() => {
        if (!cancelled) setVaultExists(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, localHistoryEnabled]);

  const closeDiff = useCallback(() => setDiffModalOpen(false), []);

  useEffect(() => {
    if (!open && diffModalOpen) {
      setDiffModalOpen(false);
    }
  }, [open, diffModalOpen]);

  if (!open) return null;

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const snapA = compareIds.length === 2 ? snapshots.find((s) => s.id === compareIds[0]) : undefined;
  const snapB = compareIds.length === 2 ? snapshots.find((s) => s.id === compareIds[1]) : undefined;

  return (
    <div
      role="dialog"
      aria-label="Local session history"
      className="animate-popover-in absolute right-0 top-[52px] z-50 flex max-h-[calc(100vh-5.5rem)] w-[400px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-2xl sm:top-[42px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-xs font-semibold text-[var(--text-primary)]">{t.history.title}</h2>
          <span className="rounded-full bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {t.history.browserOnly}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close local history"
          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
        {/* Privacy control */}
        <div className="card space-y-2.5 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Auto-save drafts locally
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Stored in browser localStorage — never sent to a database.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={localHistoryEnabled}
              aria-label="Save Drafts Locally in This Browser"
              onClick={() => onToggleLocalHistory(!localHistoryEnabled)}
              className="relative flex h-[22px] w-[40px] shrink-0 items-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-info)]"
            >
              <span
                className="h-[16px] w-[16px] rounded-full transition-transform"
                style={{
                  transform: localHistoryEnabled ? 'translateX(18px)' : 'translateX(0px)',
                  backgroundColor: localHistoryEnabled ? 'var(--accent-success)' : 'var(--text-muted)',
                }}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
            {onImportBackup ? (
              <label className="btn-secondary h-[24px] cursor-pointer px-2.5 text-[10px]">
                <Upload className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Import Backup
                <input
                  type="file"
                  accept=".json,.enc"
                  aria-label="Import backup file"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      onImportBackup(file);
                      onClose();
                    }
                  }}
                />
              </label>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                onClearAll();
              }}
              className="btn-secondary h-[24px] px-2.5 text-[10px] hover:border-[var(--accent-danger)] hover:text-[var(--accent-danger)]"
            >
              <Trash2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Clear All
            </button>
          </div>
        </div>

        {/* Save snapshot */}
        {canSaveSnapshot && (
          <div className="card space-y-2 p-3">
            <h3 className="text-[11px] font-semibold text-[var(--text-primary)]">Save Snapshot</h3>
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_NAMES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSnapName(n)}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                >
                  {n}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveSnapshot(snapName);
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                placeholder="Snapshot name…"
                className="input-field min-w-0 flex-1 rounded-full px-3 py-1 text-xs"
              />
              <button type="submit" className="btn-primary h-[30px] px-3 text-xs">
                <Save className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                Save
              </button>
            </form>
          </div>
        )}

        {/* Snapshots list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Saved Snapshots ({snapshots.length})
            </h3>
            {snapshots.length >= 2 && (
              <span className="text-[10px] text-[var(--text-secondary)]">Check 2 to compare</span>
            )}
          </div>

          {snapshots.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[var(--border-subtle)] p-3.5 text-center text-[11px] text-[var(--text-muted)]">
              No saved snapshots yet. Enable auto-save or save a snapshot to track revisions.
            </p>
          ) : (
            <div className="space-y-1.5">
              {snapshots.map((snap) => {
                const checked = compareIds.includes(snap.id);
                return (
                  <div
                    key={snap.id}
                    className="card flex items-center justify-between gap-2 p-2.5 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCompare(snap.id)}
                        aria-label={`Select ${snap.name} for comparison`}
                        className="h-3.5 w-3.5 shrink-0 rounded border-[var(--border-strong)] bg-[var(--bg-inset)] accent-[#7a97bf]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--text-primary)]">{snap.name}</p>
                        <p className="truncate text-[10px] text-[var(--text-muted)]">
                          {new Date(snap.createdAt).toLocaleString()}
                          {snap.workspace.scopeLock.locked ? ' · Locked' : ''}
                        </p>
                      </div>
                    </label>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onResumeSnapshot(snap);
                          onClose();
                        }}
                        className="btn-secondary h-[24px] px-2 text-[10px]"
                      >
                        <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.75} aria-hidden="true" />
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCompareIds((p) => p.filter((x) => x !== snap.id));
                          onDeleteSnapshot(snap.id);
                        }}
                        aria-label={`Delete ${snap.name}`}
                        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Revision Diff Launcher */}
        {snapA && snapB && (
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setDiffModalOpen(true)}
              className="btn-secondary h-[32px] w-full justify-center text-xs"
            >
              <GitCompare className="h-3.5 w-3.5" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} aria-hidden="true" />
              Compare Selected (2)
            </button>
          </div>
        )}

        {/* Opt-in AES-256-GCM Encrypted IndexedDB Vault */}
        {localHistoryEnabled && (
          <div className="card space-y-2.5 border-[var(--border-strong)] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--accent-success)' }} strokeWidth={1.75} />
                <h3 className="text-[11px] font-semibold text-[var(--text-primary)]">
                  Encrypted Browser Vault
                </h3>
              </div>
              <span className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                AES-256-GCM
              </span>
            </div>

            {!vaultData ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const pw = vaultInput.trim();
                  if (pw.length < 4) {
                    setVaultError('Passphrase must be at least 4 characters.');
                    return;
                  }
                  setVaultError(null);
                  try {
                    if (vaultExists) {
                      const loaded = await loadEncryptedVault(pw);
                      setVaultData(loaded);
                      setVaultPassphrase(pw);
                      onVaultTagsChange?.(loaded.clientTags);
                    } else {
                      const empty = createEmptyVaultData();
                      await saveEncryptedVault(empty, pw);
                      setVaultExists(true);
                      setVaultData(empty);
                      setVaultPassphrase(pw);
                      onVaultTagsChange?.([]);
                    }
                    setVaultInput('');
                  } catch (err) {
                    setVaultError(err instanceof Error ? err.message : 'Failed to unlock vault.');
                  }
                }}
                className="space-y-2"
              >
                <p className="text-[10px] text-[var(--text-secondary)]">
                  {vaultExists
                    ? 'Unlock your encrypted IndexedDB vault to access client preference tags and saved briefs.'
                    : 'Encrypt reusable client preference tags and brief snapshots locally in IndexedDB.'}
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={vaultInput}
                    onChange={(e) => {
                      setVaultInput(e.target.value);
                      setVaultError(null);
                    }}
                    placeholder="Vault passphrase (min 4 chars)"
                    aria-label="Encrypted vault passphrase"
                    className="input-field min-w-0 flex-1 px-2.5 py-1 text-[11px]"
                  />
                  <button type="submit" className="btn-primary h-[28px] px-2.5 text-[10px]">
                    <Lock className="h-3 w-3" strokeWidth={1.75} />
                    {vaultExists ? 'Unlock' : 'Enable'}
                  </button>
                </div>
                {vaultExists && (
                  <button
                    type="button"
                    onClick={async () => {
                      await wipeEncryptedVault();
                      setVaultExists(false);
                      setVaultData(null);
                      setVaultPassphrase('');
                      setVaultError(null);
                    }}
                    className="text-[10px] text-[var(--accent-danger)] underline"
                  >
                    Wipe Vault
                  </button>
                )}
              </form>
            ) : (
              <div className="space-y-2.5 text-[11px]">
                <div className="flex flex-wrap gap-1">
                  {DEFAULT_CLIENT_TAGS.map((tag) => {
                    const has = vaultData.clientTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={has}
                        onClick={async () => {
                          const next = { ...vaultData, clientTags: [...vaultData.clientTags, tag] };
                          await saveEncryptedVault(next, vaultPassphrase);
                          setVaultData(next);
                          onVaultTagsChange?.(next.clientTags);
                        }}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent-info)] disabled:opacity-40"
                      >
                        + {tag}
                      </button>
                    );
                  })}
                </div>

                {vaultData.clientTags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {vaultData.clientTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-info)] bg-[var(--tint-info)] px-2 py-0.5 text-[10px] text-[var(--text-primary)]"
                      >
                        {tag}
                        <button
                          type="button"
                          aria-label={`Remove tag ${tag}`}
                          onClick={async () => {
                            const next = {
                              ...vaultData,
                              clientTags: vaultData.clientTags.filter((t) => t !== tag),
                            };
                            await saveEncryptedVault(next, vaultPassphrase);
                            setVaultData(next);
                            onVaultTagsChange?.(next.clientTags);
                          }}
                          className="text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const trimmed = newTag.trim();
                    if (!trimmed || vaultData.clientTags.includes(trimmed)) return;
                    const next = { ...vaultData, clientTags: [...vaultData.clientTags, trimmed] };
                    await saveEncryptedVault(next, vaultPassphrase);
                    setVaultData(next);
                    onVaultTagsChange?.(next.clientTags);
                    setNewTag('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Add client preference tag…"
                    className="input-field min-w-0 flex-1 px-2 py-1 text-[10px]"
                  />
                  <button type="submit" className="btn-secondary h-[26px] px-2 text-[10px]">
                    <Plus className="h-3 w-3" />
                  </button>
                </form>

                {canSaveSnapshot && onBuildCurrentWorkspace && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ws = onBuildCurrentWorkspace();
                      if (!ws) return;
                      const snap: WorkspaceSnapshot = {
                        id: `vault-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
                        name: snapName.trim() || 'Vault Snapshot',
                        createdAt: new Date().toISOString(),
                        workspace: ws,
                      };
                      const next = { ...vaultData, snapshots: [snap, ...vaultData.snapshots].slice(0, 20) };
                      try {
                        await saveEncryptedVault(next, vaultPassphrase);
                        setVaultData(next);
                        setVaultError(null);
                      } catch (err) {
                        setVaultError(err instanceof Error ? err.message : 'Could not save snapshot to vault.');
                      }
                    }}
                    className="btn-secondary h-[26px] w-full justify-center text-[10px]"
                  >
                    <Save className="h-3 w-3" />
                    Save Current Brief to Vault ({vaultData.snapshots.length})
                  </button>
                )}

                {vaultData.snapshots.length > 0 && (
                  <ul className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {vaultData.snapshots.map((snap) => (
                      <li
                        key={snap.id}
                        className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-1 text-[10px]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-[var(--text-primary)]">{snap.name}</p>
                          <p className="font-mono text-[9px] text-[var(--text-muted)]">
                            {new Date(snap.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onResumeSnapshot(snap)}
                            className="font-medium text-[var(--accent-info)] hover:underline"
                          >
                            Resume
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const next = {
                                ...vaultData,
                                snapshots: vaultData.snapshots.filter((s) => s.id !== snap.id),
                              };
                              try {
                                await saveEncryptedVault(next, vaultPassphrase);
                                setVaultData(next);
                                setVaultError(null);
                              } catch (err) {
                                setVaultError(err instanceof Error ? err.message : 'Could not remove snapshot.');
                              }
                            }}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-danger)]"
                            aria-label={`Delete vault snapshot ${snap.name}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const raw = await exportRawEncryptedVault();
                        if (raw) downloadTextFile(raw, 'briefready-vault.enc', 'application/json');
                      } catch (err) {
                        setVaultError(err instanceof Error ? err.message : 'Could not export vault.');
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[10px] text-[var(--accent-info)] hover:underline"
                  >
                    <Download className="h-3 w-3" />
                    Export (.enc)
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setVaultData(null);
                        setVaultPassphrase('');
                      }}
                      className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Lock
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await wipeEncryptedVault();
                          setVaultExists(false);
                          setVaultData(null);
                          setVaultPassphrase('');
                          setVaultError(null);
                        } catch (err) {
                          setVaultError(err instanceof Error ? err.message : 'Could not wipe vault.');
                        }
                      }}
                      className="text-[10px] text-[var(--accent-danger)] hover:underline"
                    >
                      Wipe Vault
                    </button>
                  </div>
                </div>
              </div>
            )}

            {vaultError && (
              <p role="alert" className="text-[10px]" style={{ color: 'var(--accent-danger)' }}>
                {vaultError}
              </p>
            )}
          </div>
        )}
      </div>

      {diffModalOpen &&
        snapA &&
        snapB &&
        typeof document !== 'undefined' &&
        createPortal(
          <ModalShell
            open={diffModalOpen}
            onClose={closeDiff}
            title={`Revision Diff: ${snapA.name} vs. ${snapB.name}`}
            icon={<GitCompare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
            iconTone="info"
            maxWidthClass="max-w-3xl"
            ariaLabel={`Revision diff: ${snapA.name} vs. ${snapB.name}`}
            bodyClassName="overflow-auto p-5"
          >
            <div className="overflow-x-auto rounded-[10px] border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-inset)] text-[var(--text-muted)]">
                  <tr>
                    <th className="p-3 font-medium">Field</th>
                    <th className="p-3 font-medium">{snapA.name}</th>
                    <th className="p-3 font-medium">{snapB.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {snapA.workspace.briefFields.map((fa) => {
                    const fb = snapB.workspace.briefFields.find((x) => x.key === fa.key);
                    const changed = fb && (fa.value !== fb.value || fa.authorship !== fb.authorship);
                    return (
                      <tr
                        key={fa.key}
                        style={{
                          backgroundColor: changed ? 'rgba(122, 151, 191, 0.08)' : undefined,
                        }}
                      >
                        <td className="whitespace-nowrap p-3 align-top font-semibold text-[var(--text-primary)]">
                          {fa.label}
                        </td>
                        <td className="p-3 align-top text-[var(--text-secondary)]">
                          <p className="leading-relaxed">{fa.value}</p>
                          <span className="mt-1 block font-mono text-[10px] text-[var(--text-muted)]">
                            [{fa.authorship}]
                          </span>
                        </td>
                        <td className="p-3 align-top text-[var(--text-primary)]">
                          <p className="leading-relaxed">{fb?.value ?? '—'}</p>
                          <span className="mt-1 block font-mono text-[10px] text-[var(--text-muted)]">
                            [{fb?.authorship ?? '—'}]
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </ModalShell>,
          document.body,
        )}
    </div>
  );
}
