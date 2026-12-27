import {
  AlertTriangle,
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
  QuestionPriority,
  RequirementStatus,
  RiskType,
} from '../types/brief';

const PILL_BASE =
  'inline-flex h-[22px] items-center gap-1 rounded-full border px-2 text-[11px] font-medium leading-none whitespace-nowrap';

export function StatusBadge({ status }: { status: RequirementStatus }) {
  if (status === 'Confirmed') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-success)',
          borderColor: 'var(--border-success)',
          backgroundColor: 'var(--tint-success)',
        }}
      >
        <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'Unclear') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-warning)',
          borderColor: 'var(--border-warning)',
          backgroundColor: 'var(--tint-warning)',
        }}
      >
        <HelpCircle className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span
      className={PILL_BASE}
      style={{
        color: 'var(--text-secondary)',
        borderColor: 'var(--border-strong)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      <MinusCircle className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
      Missing
    </span>
  );
}

export function RiskBadge({ risk }: { risk: RiskType }) {
  if (risk === 'Timeline') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-danger)',
          borderColor: 'var(--border-danger)',
          backgroundColor: 'var(--tint-danger)',
        }}
      >
        <Clock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Timeline Risk
      </span>
    );
  }
  if (risk === 'Ownership') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-ai)',
          borderColor: 'var(--border-ai)',
          backgroundColor: 'var(--tint-ai)',
        }}
      >
        <UserCheck className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Ownership Risk
      </span>
    );
  }
  return (
    <span
      className={PILL_BASE}
      style={{
        color: 'var(--accent-info)',
        borderColor: 'var(--border-info)',
        backgroundColor: 'var(--tint-info)',
      }}
    >
      <Layers className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
      Scope Risk
    </span>
  );
}

export function AuthorshipBadge({ authorship }: { authorship: Authorship }) {
  if (authorship === 'Client-Stated') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-success)',
          borderColor: 'var(--border-success)',
          backgroundColor: 'var(--tint-success)',
        }}
      >
        <Quote className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Client-Stated
      </span>
    );
  }
  if (authorship === 'Builder-Added') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-ai)',
          borderColor: 'var(--border-ai)',
          backgroundColor: 'var(--tint-ai)',
        }}
      >
        <PenLine className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        Builder-Added
      </span>
    );
  }
  return (
    <span
      className={PILL_BASE}
      style={{
        color: 'var(--text-secondary)',
        borderColor: 'var(--border-strong)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      <Lock className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
      To be confirmed
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  if (priority === 'P0') {
    return (
      <span
        className={PILL_BASE}
        style={{
          color: 'var(--accent-danger)',
          borderColor: 'var(--border-danger)',
          backgroundColor: 'var(--tint-danger)',
        }}
      >
        <AlertTriangle className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
        P0 • Must-Answer
      </span>
    );
  }
  return (
    <span
      className={PILL_BASE}
      style={{
        color: 'var(--text-secondary)',
        borderColor: 'var(--border-strong)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      P1 • Good-to-Know
    </span>
  );
}
