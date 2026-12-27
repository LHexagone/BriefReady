import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Local session history"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-[#2A2E39] bg-[#14161C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2A2E39] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#6CA4F8]" strokeWidth={1.5} />
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Local Session History</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1B1E26] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Privacy control */}
          <div className="card space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#F1F5F9]">
                  Save Drafts Locally in This Browser
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  Stored only in browser localStorage — never sent to a server database.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={localHistoryEnabled}
                aria-label="Save Drafts Locally in This Browser"
                onClick={() => onToggleLocalHistory(!localHistoryEnabled)}
                className="relative flex h-[24px] w-[44px] shrink-0 items-center rounded-full border border-[#3E4452] bg-[#0B0C10] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6CA4F8]"
              >
                <span
                  className="h-[18px] w-[18px] rounded-full transition-transform"
                  style={{
                    transform: localHistoryEnabled ? 'translateX(20px)' : 'translateX(0px)',
                    backgroundColor: localHistoryEnabled ? '#6EE7A0' : '#565D6D',
                  }}
                />
              </button>
            </div>

            <div className="flex justify-end border-t border-[#2A2E39] pt-2.5">
              <button
                type="button"
                onClick={() => {
                  setCompareIds([]);
                  onClearAll();
                }}
                className="btn-secondary !h-[26px] text-[11px] hover:border-[#F28B82] hover:text-[#F28B82]"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                Clear All Local History
              </button>
            </div>
          </div>

          {/* Save snapshot */}
          {canSaveSnapshot && (
            <div className="card space-y-2.5 p-4">
              <h3 className="text-xs font-semibold text-[#F1F5F9]">Save Named Snapshot</h3>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_NAMES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSnapName(n)}
                    className="rounded-full border border-[#3E4452] bg-[#0B0C10] px-2.5 py-0.5 text-[10px] text-[#94A3B8] hover:text-[#F1F5F9]"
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
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={snapName}
                  onChange={(e) => setSnapName(e.target.value)}
                  placeholder="Snapshot name…"
                  className="flex-1 rounded-full border border-[#2A2E39] bg-[#0B0C10] px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#565D6D] focus:border-[#6CA4F8] focus:outline-none"
                />
                <button type="submit" className="btn-primary !h-[32px] text-xs">
                  <Save className="h-3 w-3" strokeWidth={1.5} />
                  Save
                </button>
              </form>
            </div>
          )}

          {/* Snapshots list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#565D6D]">
                Saved Snapshots ({snapshots.length})
              </h3>
              {snapshots.length >= 2 && (
                <span className="text-[11px] text-[#94A3B8]">
                  Check 2 to compare revisions
                </span>
              )}
            </div>

            {snapshots.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-[#2A2E39] p-4 text-center text-xs text-[#565D6D]">
                No saved snapshots yet. Enable local history or save a snapshot to track revisions.
              </p>
            ) : (
              <div className="space-y-2">
                {snapshots.map((snap) => {
                  const checked = compareIds.includes(snap.id);
                  return (
                    <div
                      key={snap.id}
                      className="card flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCompare(snap.id)}
                          aria-label={`Select ${snap.name} for comparison`}
                          className="h-3.5 w-3.5 rounded border-[#3E4452] bg-[#0B0C10] accent-[#6CA4F8]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#F1F5F9]">{snap.name}</p>
                          <p className="text-[10px] text-[#565D6D]">
                            {new Date(snap.createdAt).toLocaleString()}
                            {snap.workspace.scopeLock.locked ? ' · Scope-Locked' : ''}
                          </p>
                        </div>
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onResumeSnapshot(snap)}
                          className="btn-secondary !h-[26px] !px-2.5 text-[11px]"
                        >
                          <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                          Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCompareIds((p) => p.filter((x) => x !== snap.id));
                            onDeleteSnapshot(snap.id);
                          }}
                          aria-label={`Delete ${snap.name}`}
                          className="rounded p-1 text-[#565D6D] hover:text-[#F28B82]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Revision Diff */}
          {snapA && snapB && (
            <div className="space-y-2 border-t border-[#2A2E39] pt-4">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F9]">
                <GitCompare className="h-3.5 w-3.5 text-[#6CA4F8]" strokeWidth={1.5} />
                Revision Diff: {snapA.name} vs. {snapB.name}
              </h3>
              <div className="overflow-x-auto rounded-[10px] border border-[#2A2E39]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#0B0C10] text-[#565D6D]">
                    <tr>
                      <th className="p-2">Field</th>
                      <th className="p-2">{snapA.name}</th>
                      <th className="p-2">{snapB.name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2A2E39]">
                    {snapA.workspace.briefFields.map((fa) => {
                      const fb = snapB.workspace.briefFields.find((x) => x.key === fa.key);
                      const changed = fb && (fa.value !== fb.value || fa.authorship !== fb.authorship);
                      return (
                        <tr
                          key={fa.key}
                          style={{
                            backgroundColor: changed ? 'rgba(108, 164, 248, 0.08)' : undefined,
                          }}
                        >
                          <td className="p-2 font-semibold text-[#F1F5F9]">{fa.label}</td>
                          <td className="p-2 text-[#94A3B8]">
                            {fa.value}
                            <span className="block text-[10px] text-[#565D6D]">[{fa.authorship}]</span>
                          </td>
                          <td className="p-2 text-[#F1F5F9]">
                            {fb?.value ?? '—'}
                            <span className="block text-[10px] text-[#565D6D]">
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
          )}
        </div>
      </div>
    </div>
  );
}
