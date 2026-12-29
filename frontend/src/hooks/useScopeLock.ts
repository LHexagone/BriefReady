import { useCallback, useMemo, useState } from 'react';
import type {
  AnalyzeResponse,
  EditableBriefField,
  EditableDeliverable,
  ResolvedTension,
  ScopeLockState,
} from '../types/brief';
import { computeScopeLockHash } from '../utils/exporters';

export const INITIAL_SCOPE_LOCK: ScopeLockState = {
  locked: false,
  lockedAt: null,
  acknowledgedAssumptions: [],
};

interface UseScopeLockOptions {
  result: AnalyzeResponse | null;
  resolvedTensions: Record<string, ResolvedTension>;
  briefFields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  projectTitle: string;
  showToast: (message: string, kind?: 'success' | 'error') => void;
}

export function useScopeLock({
  result,
  resolvedTensions,
  briefFields,
  deliverables,
  projectTitle,
  showToast,
}: UseScopeLockOptions) {
  const [scopeLock, setScopeLock] = useState<ScopeLockState>(INITIAL_SCOPE_LOCK);
  const [lockModalOpen, setLockModalOpen] = useState(false);

  const openItemsList = useMemo(() => {
    const items: string[] = [];
    if (result) {
      for (const t of result.feasibility_tensions) {
        if (!resolvedTensions[t.id]) {
          items.push(`Unresolved Tension: ${t.title}`);
        }
      }
    }
    for (const f of briefFields) {
      if (f.authorship === 'To be confirmed') {
        items.push(`${f.label} (To be confirmed)`);
      }
    }
    return items;
  }, [result, resolvedTensions, briefFields]);

  const applyScopeLock = useCallback(
    async (acknowledgedAssumptions: string[], toastMsg: string) => {
      const lockedAt = new Date().toISOString();
      const lockHash = await computeScopeLockHash({
        title: projectTitle || 'Project Scope Brief',
        lockedAt,
        fields: briefFields,
        deliverables,
        assumptions: acknowledgedAssumptions,
      });
      setScopeLock({
        locked: true,
        lockedAt,
        acknowledgedAssumptions,
        lockHash,
      });
      showToast(`${toastMsg} (#${lockHash.slice(0, 8)})`);
    },
    [projectTitle, briefFields, deliverables, showToast],
  );

  const handleRequestLockScope = useCallback(() => {
    if (openItemsList.length > 0) {
      setLockModalOpen(true);
      return;
    }
    void applyScopeLock([], 'Scope locked for export');
  }, [openItemsList.length, applyScopeLock]);

  const handleConfirmLockScope = useCallback(
    (acknowledgedAssumptions: string[]) => {
      setLockModalOpen(false);
      void applyScopeLock(acknowledgedAssumptions, 'Scope locked with Open Assumptions');
    },
    [applyScopeLock],
  );

  return {
    scopeLock,
    setScopeLock,
    lockModalOpen,
    setLockModalOpen,
    openItemsList,
    handleRequestLockScope,
    handleConfirmLockScope,
  };
}
