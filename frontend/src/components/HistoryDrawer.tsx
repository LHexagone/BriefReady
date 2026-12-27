import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { GitCompare, History, RotateCcw, Save, Trash2, X } from 'lucide-react';
import type { WorkspaceSnapshot } from '../types/brief';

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
}

const SUGGESTED_NAMES = ['Initial Review', 'After Client Reply #1', 'Scope-Locked Final'];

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
}: HistoryDrawerProps) {
  const [snapName, setSnapName] = useState('Initial Review');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [diffModalOpen, setDiffModalOpen] = useState(false);

  useEffect(() => {
    if (!diffModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDiffModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [diffModalOpen]);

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
      className="animate-fade-in absolute right-0 top-[52px] z-50 flex max-h-[calc(100vh-5.5rem)] w-[400px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-[14px] border border-[#363c4d] bg-[#14171e] shadow-2xl sm:top-[42px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#242834] px-4 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-xs font-semibold text-[#e2e6ec]">Local History</h2>
          <span className="rounded-full bg-[#1a1d25] px-1.5 py-0.5 font-mono text-[10px] text-[#8b95a5]">
            Browser only
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close local history"
          className="rounded-lg p-1 text-[#8b95a5] hover:bg-[#1e222c] hover:text-[#e2e6ec]"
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
              <p className="text-xs font-semibold text-[#e2e6ec]">
                Auto-save drafts locally
              </p>
              <p className="text-[11px] text-[#8b95a5]">
                Stored in browser localStorage — never sent to a database.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={localHistoryEnabled}
              aria-label="Save Drafts Locally in This Browser"
              onClick={() => onToggleLocalHistory(!localHistoryEnabled)}
              className="relative flex h-[22px] w-[40px] shrink-0 items-center rounded-full border border-[#363c4d] bg-[#0e1015] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7a97bf]"
            >
              <span
                className="h-[16px] w-[16px] rounded-full transition-transform"
                style={{
                  transform: localHistoryEnabled ? 'translateX(18px)' : 'translateX(0px)',
                  backgroundColor: localHistoryEnabled ? '#6fa889' : '#636d7e',
                }}
              />
            </button>
          </div>

          <div className="flex justify-end border-t border-[#242834] pt-2">
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                onClearAll();
              }}
              className="btn-secondary h-[24px] px-2.5 text-[10px] hover:border-[#c47a78] hover:text-[#c47a78]"
            >
              <Trash2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Clear All
            </button>
          </div>
        </div>

        {/* Save snapshot */}
        {canSaveSnapshot && (
          <div className="card space-y-2 p-3">
            <h3 className="text-[11px] font-semibold text-[#e2e6ec]">Save Snapshot</h3>
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_NAMES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSnapName(n)}
                  className="rounded-full border border-[#363c4d] bg-[#0d0f14] px-2 py-0.5 text-[10px] text-[#8b95a5] transition hover:text-[#e2e6ec]"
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
                className="min-w-0 flex-1 rounded-full border border-[#242834] bg-[#0d0f14] px-3 py-1 text-xs text-[#e2e6ec] placeholder:text-[#636d7e] focus:border-[#7a97bf] focus:outline-none"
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
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#636d7e]">
              Saved Snapshots ({snapshots.length})
            </h3>
            {snapshots.length >= 2 && (
              <span className="text-[10px] text-[#8b95a5]">Check 2 to compare</span>
            )}
          </div>

          {snapshots.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[#242834] p-3.5 text-center text-[11px] text-[#636d7e]">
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
                        className="h-3.5 w-3.5 shrink-0 rounded border-[#363c4d] bg-[#0e1015] accent-[#7a97bf]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#e2e6ec]">{snap.name}</p>
                        <p className="truncate text-[10px] text-[#636d7e]">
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
                        className="rounded p-1 text-[#636d7e] hover:text-[#c47a78]"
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
          <div className="border-t border-[#242834] pt-3">
            <button
              type="button"
              onClick={() => setDiffModalOpen(true)}
              className="btn-secondary h-[32px] w-full justify-center text-xs"
            >
              <GitCompare className="h-3.5 w-3.5 text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
              Compare Selected (2)
            </button>
          </div>
        )}
      </div>

      {diffModalOpen &&
        snapA &&
        snapB &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Revision diff: ${snapA.name} vs. ${snapB.name}`}
            onClick={() => setDiffModalOpen(false)}
          >
            <div
              className="panel flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#242834] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-[#7a97bf]" strokeWidth={1.75} aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#e2e6ec]">
                    Revision Diff: {snapA.name} vs. {snapB.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDiffModalOpen(false)}
                  aria-label="Close revision diff"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[#1e222c] hover:text-[#e2e6ec]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-5">
                <div className="overflow-x-auto rounded-[10px] border border-[#242834]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0d0f14] text-[var(--text-muted)]">
                      <tr>
                        <th className="p-3 font-medium">Field</th>
                        <th className="p-3 font-medium">{snapA.name}</th>
                        <th className="p-3 font-medium">{snapB.name}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#242834]">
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
                            <td className="whitespace-nowrap p-3 align-top font-semibold text-[#e2e6ec]">
                              {fa.label}
                            </td>
                            <td className="p-3 align-top text-[var(--text-secondary)]">
                              <p className="leading-relaxed">{fa.value}</p>
                              <span className="mt-1 block font-mono text-[10px] text-[var(--text-muted)]">
                                [{fa.authorship}]
                              </span>
                            </td>
                            <td className="p-3 align-top text-[#e2e6ec]">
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
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
