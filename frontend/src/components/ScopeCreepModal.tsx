import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type {
  ChangeOrderRecord,
  EditableBriefField,
  EditableDeliverable,
  ScopeLockState,
} from '../types/brief';
import { ModalShell } from './ModalShell';
import { ScopeCreepAnalyzer, type ScopeCreepPrefill } from './ScopeCreepAnalyzer';

interface ScopeCreepModalProps {
  open: boolean;
  projectTitle: string;
  scopeLock: ScopeLockState;
  deliverables: EditableDeliverable[];
  exclusions: string[];
  fields: EditableBriefField[];
  onClose: () => void;
  onNotify?: (msg: string) => void;
  onAddExclusion?: (clause: string) => void;
  onOpenChangeOrder?: (prefill: ScopeCreepPrefill) => void;
  onRecordChangeOrder?: (record: ChangeOrderRecord) => void;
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
  onAddExclusion,
  onOpenChangeOrder,
  onRecordChangeOrder,
}: ScopeCreepModalProps) {
  const [activeBaseline, setActiveBaseline] = useState<{
    title: string;
    lockHash: string;
  } | null>(null);

  const displayTitle = activeBaseline?.title ?? projectTitle;
  const displayHash = activeBaseline?.lockHash ?? scopeLock.lockHash ?? 'DRAFT';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Paste-to-Check Scope Creep Guard"
      subtitle={`Comparing against ${displayTitle} · #${displayHash.slice(0, 8)}`}
      icon={<ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="warning"
      maxWidthClass="max-w-2xl"
      ariaLabel="Paste-to-Check Scope Creep Guard"
    >
      <ScopeCreepAnalyzer
        projectTitle={projectTitle}
        scopeLock={scopeLock}
        deliverables={deliverables}
        exclusions={exclusions}
        fields={fields}
        allowBaselineUpload
        showSampleButton
        placeholder="e.g., Hey! Also add Razorpay checkout and an Android mobile app before launch. The 5-page brochure site looks great."
        onAddExclusion={onAddExclusion}
        onNotify={onNotify}
        onActiveBaselineChange={setActiveBaseline}
        onRecordChangeOrder={onRecordChangeOrder}
        onOpenChangeOrder={
          onOpenChangeOrder
            ? (prefill) => {
                onClose();
                onOpenChangeOrder(prefill);
              }
            : undefined
        }
      />
    </ModalShell>
  );
}
