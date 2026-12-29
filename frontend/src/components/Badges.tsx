import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Layers,
  Lock,
  MinusCircle,
  PenLine,
  Quote,
  UserCheck,
} from 'lucide-react';
import type {
  Authorship,
  RequirementStatus,
  RiskType,
} from '../types/brief';

const PILL_BASE =
  'inline-flex h-[22px] items-center gap-1 rounded-full border px-2 text-[11px] font-medium leading-none whitespace-nowrap';

type PillTone = 'success' | 'warning' | 'danger' | 'ai' | 'info' | 'neutral';

const PILL_TONE_STYLES: Record<PillTone, React.CSSProperties> = {
  success: {
    color: 'var(--accent-success)',
    borderColor: 'var(--border-success)',
    backgroundColor: 'var(--tint-success)',
  },
  warning: {
    color: 'var(--accent-warning)',
    borderColor: 'var(--border-warning)',
    backgroundColor: 'var(--tint-warning)',
  },
  danger: {
    color: 'var(--accent-danger)',
    borderColor: 'var(--border-danger)',
    backgroundColor: 'var(--tint-danger)',
  },
  ai: {
    color: 'var(--accent-ai)',
    borderColor: 'var(--border-ai)',
    backgroundColor: 'var(--tint-ai)',
  },
  info: {
    color: 'var(--accent-info)',
    borderColor: 'var(--border-info)',
    backgroundColor: 'var(--tint-info)',
  },
  neutral: {
    color: 'var(--text-secondary)',
    borderColor: 'var(--border-strong)',
    backgroundColor: 'var(--bg-card)',
  },
};

function Pill({
  tone,
  icon,
  label,
}: {
  tone: PillTone;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <span className={PILL_BASE} style={PILL_TONE_STYLES[tone]}>
      {icon}
      {label}
    </span>
  );
}

const ICON_CLS = 'h-3 w-3';

export function StatusBadge({ status }: { status: RequirementStatus }) {
  if (status === 'Confirmed') {
    return (
      <Pill
        tone="success"
        icon={<CheckCircle2 className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Confirmed"
      />
    );
  }
  if (status === 'Unclear') {
    return (
      <Pill
        tone="warning"
        icon={<HelpCircle className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Unclear"
      />
    );
  }
  return (
    <Pill
      tone="neutral"
      icon={<MinusCircle className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
      label="Missing"
    />
  );
}

export function RiskBadge({ risk }: { risk: RiskType }) {
  if (risk === 'Timeline') {
    return (
      <Pill
        tone="danger"
        icon={<Clock className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Timeline Risk"
      />
    );
  }
  if (risk === 'Ownership') {
    return (
      <Pill
        tone="ai"
        icon={<UserCheck className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Ownership Risk"
      />
    );
  }
  return (
    <Pill
      tone="info"
      icon={<Layers className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
      label="Scope Risk"
    />
  );
}

export function AuthorshipBadge({ authorship }: { authorship: Authorship }) {
  if (authorship === 'Client-Stated') {
    return (
      <Pill
        tone="success"
        icon={<Quote className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Client-Stated"
      />
    );
  }
  if (authorship === 'Builder-Added') {
    return (
      <Pill
        tone="ai"
        icon={<PenLine className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
        label="Builder-Added"
      />
    );
  }
  return (
    <Pill
      tone="neutral"
      icon={<Lock className={ICON_CLS} strokeWidth={1.5} aria-hidden="true" />}
      label="To be confirmed"
    />
  );
}
