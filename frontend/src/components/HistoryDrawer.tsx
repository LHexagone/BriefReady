import { useState } from 'react';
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
      className="animate-fade-in absolute right-0 top-[52px] z-50 flex max-h-[calc(100vh-5.5rem)] w-[400px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-[14px] border border-[#363c4d] bg-[#12141a] shadow-2xl sm:top-[42px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#242834] px-4 py-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#6CA4F8]" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-xs font-semibold text-[#F1F5F9]">Local History</h2>
          <span className="rounded-full bg-[#181b23] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
            Browser only
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close local history"
          className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#1e222c] hover:text-[#F1F5F9]"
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
              <p className="text-xs font-semibold text-[#F1F5F9]">
                Auto-save drafts locally
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Stored in browser localStorage — never sent to a database.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={localHistoryEnabled}
              aria-label="Save Drafts Locally in This Browser"
              onClick={() => onToggleLocalHistory(!localHistoryEnabled)}
              className="relative flex h-[22px] w-[40px] shrink-0 items-center rounded-full border border-[#363c4d] bg-[#0b0c10] p-[2px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6CA4F8]"
            >
              <span
                className="h-[16px] w-[16px] rounded-full transition-transform"
                style={{
                  transform: localHistoryEnabled ? 'translateX(18px)' : 'translateX(0px)',
                  backgroundColor: localHistoryEnabled ? '#6EE7A0' : '#64748b',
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
              className="btn-secondary h-[24px] px-2.5 text-[10px] hover:border-[#F28B82] hover:text-[#F28B82]"
            >
              <Trash2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              Clear All
            </button>
          </div>
        </div>

        {/* Save snapshot */}
        {canSaveSnapshot && (
          <div className="card space-y-2 p-3">
            <h3 className="text-[11px] font-semibold text-[#F1F5F9]">Save Snapshot</h3>
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_NAMES.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSnapName(n)}
                  className="rounded-full border border-[#363c4d] bg-[#0d0f14] px-2 py-0.5 text-[10px] text-[#94A3B8] transition hover:text-[#F1F5F9]"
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
                className="min-w-0 flex-1 rounded-full border border-[#242834] bg-[#0d0f14] px-3 py-1 text-xs text-[#F1F5F9] placeholder:text-[#64748b] focus:border-[#6CA4F8] focus:outline-none"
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
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
              Saved Snapshots ({snapshots.length})
            </h3>
            {snapshots.length >= 2 && (
              <span className="text-[10px] text-[#94A3B8]">Check 2 to compare</span>
            )}
          </div>

          {snapshots.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[#242834] p-3.5 text-center text-[11px] text-[#64748b]">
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
                        className="h-3.5 w-3.5 shrink-0 rounded border-[#363c4d] bg-[#0b0c10] accent-[#6CA4F8]"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#F1F5F9]">{snap.name}</p>
                        <p className="truncate text-[10px] text-[#64748b]">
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
                        className="rounded p-1 text-[#64748b] hover:text-[#F28B82]"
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

        {/* Revision Diff */}
        {snapA && snapB && (
          <div className="space-y-2 border-t border-[#242834] pt-3">
            <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F1F5F9]">
              <GitCompare className="h-3.5 w-3.5 text-[#6CA4F8]" strokeWidth={1.75} aria-hidden="true" />
              Diff: {snapA.name} vs. {snapB.name}
            </h3>
            <div className="overflow-x-auto rounded-[8px] border border-[#242834]">
              <table className="w-full text-left text-[10px]">
                <thead className="bg-[#0d0f14] text-[#64748b]">
                  <tr>
                    <th className="p-1.5">Field</th>
                    <th className="p-1.5">{snapA.name}</th>
                    <th className="p-1.5">{snapB.name}</th>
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
                          backgroundColor: changed ? 'rgba(108, 164, 248, 0.08)' : undefined,
                        }}
                      >
                        <td className="p-1.5 font-semibold text-[#F1F5F9]">{fa.label}</td>
                        <td className="p-1.5 text-[#94A3B8]">
                          {fa.value}
                          <span className="block text-[9px] text-[#64748b]">[{fa.authorship}]</span>
                        </td>
                        <td className="p-1.5 text-[#F1F5F9]">
                          {fb?.value ?? '—'}
                          <span className="block text-[9px] text-[#64748b]">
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
  );
}
