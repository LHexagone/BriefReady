import type { PersistedWorkspace, WorkspaceSnapshot } from '../types/brief';

const ENABLED_KEY = 'briefready_local_history_enabled';
const ACTIVE_KEY = 'briefready_active_workspace_v3';
const SNAPSHOTS_KEY = 'briefready_snapshots_v3';

export interface StorageResult<T = void> {
  ok: boolean;
  data?: T;
  quotaExceeded?: boolean;
  error?: string;
}

function isQuotaError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22)
  );
}

/**
 * Defaults to ``false`` (OFF) per user privacy preference — drafts are only
 * saved in browser ``localStorage`` after the user explicitly enables it.
 */
export function isLocalHistoryEnabled(): boolean {
  try {
    return window.localStorage.getItem(ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLocalHistoryEnabled(enabled: boolean): StorageResult {
  try {
    window.localStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaError(err),
      error: 'Unable to update local storage preference in this browser.',
    };
  }
}

export function saveActiveWorkspace(workspace: PersistedWorkspace): StorageResult {
  try {
    window.localStorage.setItem(ACTIVE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaError(err),
      error: isQuotaError(err)
        ? 'Browser storage quota exceeded. Consider deleting old snapshots or exporting your brief.'
        : 'Could not save draft locally in this browser.',
    };
  }
}

export function loadActiveWorkspace(): PersistedWorkspace | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedWorkspace;
    if (!parsed || !parsed.result || !Array.isArray(parsed.briefFields)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function listSnapshots(): WorkspaceSnapshot[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkspaceSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnapshot(name: string, workspace: PersistedWorkspace): StorageResult<WorkspaceSnapshot> {
  const existing = listSnapshots();
  const snap: WorkspaceSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Snapshot',
    createdAt: new Date().toISOString(),
    workspace,
  };
  try {
    const next = [snap, ...existing].slice(0, 20);
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    return { ok: true, data: snap };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaError(err),
      error: isQuotaError(err)
        ? 'Browser storage quota exceeded while saving snapshot. Delete older snapshots to free space.'
        : 'Could not save snapshot locally in this browser.',
    };
  }
}

export function deleteSnapshot(id: string): StorageResult {
  try {
    const next = listSnapshots().filter((s) => s.id !== id);
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaError(err),
      error: 'Could not delete snapshot from local storage.',
    };
  }
}

export function clearAllLocalHistory(): StorageResult {
  try {
    window.localStorage.removeItem(ACTIVE_KEY);
    window.localStorage.removeItem(SNAPSHOTS_KEY);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not clear local history in this browser.',
    };
  }
}
