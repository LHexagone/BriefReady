import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CornerDownLeft,
  Download,
  EyeOff,
  FileCode2,
  FileDown,
  FileText,
  GitCompare,
  Info,
  LayoutGrid,
  Link2,
  Lock,
  MessageSquareQuote,
  Moon,
  Network,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Unlock,
  Upload,
} from 'lucide-react';
import { ModalShell } from './ModalShell';

export interface CommandPaletteAction {
  id: string;
  group: 'Workspace Views' | 'Scope & Proof Tools' | 'Export & Handoff' | 'Preferences';
  label: string;
  description: string;
  keywords?: string;
  icon: React.ReactNode;
  requiresResult?: boolean;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  hasResult: boolean;
  isLocked: boolean;
  maskEnabled: boolean;
  theme: 'dark' | 'light';
  onSelectTab: (tab: 'all' | 'risks' | 'boundaries' | 'questions' | 'brief' | 'map' | 'timeline') => void;
  onOpenResolve: () => void;
  onToggleLock: () => void;
  onOpenScopeCreep: () => void;
  onOpenChangeOrder: () => void;
  onShareQaLink: () => void;
  onShareApproveLink: () => void;
  onOpenHashVerifier: () => void;
  onTriggerRestore: () => void;
  onOpenExportHub: () => void;
  onExportPdf: () => void;
  onOpenSowModal: () => void;
  onExportAgentSpec: () => void;
  onToggleMask: () => void;
  onToggleTheme: () => void;
  onOpenInfo: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  hasResult,
  isLocked,
  maskEnabled,
  theme,
  onSelectTab,
  onOpenResolve,
  onToggleLock,
  onOpenScopeCreep,
  onOpenChangeOrder,
  onShareQaLink,
  onShareApproveLink,
  onOpenHashVerifier,
  onTriggerRestore,
  onOpenExportHub,
  onExportPdf,
  onOpenSowModal,
  onExportAgentSpec,
  onToggleMask,
  onToggleTheme,
  onOpenInfo,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => {
    const list: CommandPaletteAction[] = [
      {
        id: 'view-risks',
        group: 'Workspace Views',
        label: 'Risks & Proof',
        description: 'Inspect contradictions, vague wording, and verbatim quotes',
        keywords: 'tensions conflicts quotes audit',
        icon: <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('risks'),
      },
      {
        id: 'view-boundaries',
        group: 'Workspace Views',
        label: 'Boundaries & Scope Diff',
        description: 'Compare new client messages against Locked Scope v1',
        keywords: 'creep diff exclusions',
        icon: <Shield className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('boundaries'),
      },
      {
        id: 'view-resolve',
        group: 'Workspace Views',
        label: 'Client Reply Resolve',
        description: 'Paste client replies and verify proposed brief updates',
        keywords: 'answer update merge',
        icon: <Sparkles className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onOpenResolve,
      },
      {
        id: 'view-questions',
        group: 'Workspace Views',
        label: 'Client Questions (P0 / P1)',
        description: 'Draft, edit, and copy prioritized follow-up questions',
        keywords: 'email chat whatsapp slack',
        icon: <MessageSquareQuote className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('questions'),
      },
      {
        id: 'view-brief',
        group: 'Workspace Views',
        label: 'Draft Brief Editor',
        description: 'Edit fields, authorship tags, deliverables, and exclusions',
        keywords: 'markdown edit preview checklist',
        icon: <FileText className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('brief'),
      },
      {
        id: 'view-map',
        group: 'Workspace Views',
        label: 'Visual Scope Flow Map',
        description: 'Explore deliverables, dependencies, and exclusions visually',
        keywords: 'diagram graph visual',
        icon: <Network className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('map'),
      },
      {
        id: 'view-timeline',
        group: 'Workspace Views',
        label: 'Timeline Calculator',
        description: 'Estimate delivery milestones and export calendar dates',
        keywords: 'schedule milestones ics calendar',
        icon: <CalendarClock className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('timeline'),
      },
      {
        id: 'view-all',
        group: 'Workspace Views',
        label: 'All Workspace Sections',
        description: 'View risks, brief, and questions stacked together',
        keywords: 'combined stack',
        icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: () => onSelectTab('all'),
      },
      {
        id: 'tool-lock',
        group: 'Scope & Proof Tools',
        label: isLocked ? 'Unlock Scope' : 'Lock Scope (v1)',
        description: isLocked
          ? 'Re-open the brief for edits'
          : 'Freeze the brief with a SHA-256 verification hash',
        keywords: 'freeze hash sha256 signoff',
        icon: isLocked ? (
          <Unlock className="h-4 w-4" strokeWidth={1.75} />
        ) : (
          <Lock className="h-4 w-4" strokeWidth={1.75} />
        ),
        requiresResult: true,
        onSelect: onToggleLock,
      },
      {
        id: 'tool-creep',
        group: 'Scope & Proof Tools',
        label: 'Scope Creep Checker',
        description: 'Paste any new message to flag out-of-scope asks',
        keywords: 'compare diff pushback',
        icon: <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: onOpenScopeCreep,
      },
      {
        id: 'tool-change-order',
        group: 'Scope & Proof Tools',
        label: 'Log Change Order (v1 → v2)',
        description: 'Document added requests, impact, and approval terms',
        keywords: 'amendment delta',
        icon: <GitCompare className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onOpenChangeOrder,
      },
      {
        id: 'tool-qa-link',
        group: 'Scope & Proof Tools',
        label: 'Copy Client Q&A Link',
        description: 'Share a compressed zero-DB reply link with your client',
        keywords: 'share url reply',
        icon: <Link2 className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onShareQaLink,
      },
      ...(isLocked
        ? [
            {
              id: 'tool-approve-link',
              group: 'Scope & Proof Tools' as const,
              label: 'Copy Client Sign-Off Link',
              description: 'Send dual-party approval link for Scope-Locked v1',
              keywords: 'approve signature receipt',
              icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />,
              requiresResult: true,
              onSelect: onShareApproveLink,
            },
          ]
        : []),
      {
        id: 'tool-verify',
        group: 'Scope & Proof Tools',
        label: 'Verify Brief Hash (Offline)',
        description: 'Check SHA-256 tamper resistance locally in your browser',
        keywords: 'integrity sha256 proof',
        icon: <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: onOpenHashVerifier,
      },
      {
        id: 'tool-restore',
        group: 'Scope & Proof Tools',
        label: 'Restore Backup (.json / .enc)',
        description: 'Re-open an exported or AES-encrypted workspace file',
        keywords: 'import load encrypted',
        icon: <Upload className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: onTriggerRestore,
      },
      {
        id: 'export-hub',
        group: 'Export & Handoff',
        label: 'Open Export & Handoff Hub',
        description: 'PDF, SOW, Word, HTML, Markdown, GitHub, Jira, Drive & Backup',
        keywords: 'download ship share',
        icon: <Download className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onOpenExportHub,
      },
      {
        id: 'export-pdf',
        group: 'Export & Handoff',
        label: 'Export Client Brief PDF',
        description: 'Print-ready PDF with Proof Trail appendix',
        keywords: 'print document',
        icon: <FileDown className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onExportPdf,
      },
      {
        id: 'export-sow',
        group: 'Export & Handoff',
        label: 'Proposal / SOW Builder',
        description: 'Add pricing, milestones, revision caps & payment terms',
        keywords: 'contract statement of work',
        icon: <FileText className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onOpenSowModal,
      },
      {
        id: 'export-agent',
        group: 'Export & Handoff',
        label: 'Export Coding Agent Spec',
        description: 'Download structured SPEC.md for AI coding tools',
        keywords: 'markdown developer handoff',
        icon: <FileCode2 className="h-4 w-4" strokeWidth={1.75} />,
        requiresResult: true,
        onSelect: onExportAgentSpec,
      },
      {
        id: 'pref-mask',
        group: 'Preferences',
        label: maskEnabled ? 'Turn PII Masking OFF' : 'Turn PII Masking ON',
        description: 'Hide emails, phones, names, and locations locally',
        keywords: 'privacy redact shield',
        icon: <EyeOff className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: onToggleMask,
      },
      {
        id: 'pref-theme',
        group: 'Preferences',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        description: 'Toggle between dark and light interface themes',
        keywords: 'appearance color',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.75} />
          ),
        onSelect: onToggleTheme,
      },
      {
        id: 'pref-info',
        group: 'Preferences',
        label: 'How BriefReady Works & Benchmarks',
        description: 'View verification guarantees, comparison, and privacy details',
        keywords: 'about help docs trust',
        icon: <Info className="h-4 w-4" strokeWidth={1.75} />,
        onSelect: onOpenInfo,
      },
    ];
    return list;
  }, [
    isLocked,
    maskEnabled,
    theme,
    onSelectTab,
    onOpenResolve,
    onToggleLock,
    onOpenScopeCreep,
    onOpenChangeOrder,
    onShareQaLink,
    onShareApproveLink,
    onOpenHashVerifier,
    onTriggerRestore,
    onOpenExportHub,
    onExportPdf,
    onOpenSowModal,
    onExportAgentSpec,
    onToggleMask,
    onToggleTheme,
    onOpenInfo,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => {
      const hay = `${a.label} ${a.description} ${a.group} ${a.keywords ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [actions, query]);

  const grouped = useMemo(() => {
    const order: CommandPaletteAction['group'][] = [
      'Workspace Views',
      'Scope & Proof Tools',
      'Export & Handoff',
      'Preferences',
    ];
    return order
      .map((group) => ({
        group,
        items: filtered.filter((a) => a.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const runAction = (action: CommandPaletteAction) => {
    if (action.requiresResult && !hasResult) return;
    onClose();
    action.onSelect();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Quick Actions & Features"
      subtitle="Jump to any BriefReady view, tool, or export"
      icon={<Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="info"
      maxWidthClass="max-w-xl"
      ariaLabel="Quick actions and feature directory"
      bodyClassName="flex flex-col overflow-hidden p-0"
      footer={
        <div className="flex w-full items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd-hint">↑↓</kbd> navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd-hint">↵</kbd> select
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd-hint">Esc</kbd> close
            </span>
          </span>
          <span className="font-mono text-[10px]">{filtered.length} items</span>
        </div>
      }
    >
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-4 py-2.5">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
                );
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault();
                runAction(filtered[activeIndex]);
              }
            }}
            placeholder="Search views, tools, exports, or settings…"
            aria-label="Search features and actions"
            className="input-field w-full py-2 pl-8 pr-3 text-xs"
          />
        </div>
      </div>

      <div className="max-h-[55vh] overflow-y-auto p-2.5">
        {grouped.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--text-muted)]">
            No matching features for &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <div className="space-y-3">
            {grouped.map(({ group, items }) => (
              <div key={group} className="space-y-1">
                <p className="px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {group}
                </p>
                {items.map((item) => {
                  const flatIndex = filtered.indexOf(item);
                  const isActive = flatIndex === activeIndex;
                  const disabled = Boolean(item.requiresResult && !hasResult);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => runAction(item)}
                      className={`flex w-full items-center gap-3 rounded-[9px] border px-2.5 py-2 text-left transition ${
                        disabled
                          ? 'cursor-not-allowed border-transparent opacity-45'
                          : isActive
                            ? 'border-[var(--border-info)] bg-[var(--tint-info)]'
                            : 'border-transparent hover:bg-[var(--bg-card-hover)]'
                      }`}
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
                        style={{
                          color: isActive && !disabled ? 'var(--accent-info)' : 'var(--text-secondary)',
                        }}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          {disabled && (
                            <span className="shrink-0 rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
                              Analyze a brief first
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-[var(--text-secondary)]">
                          {item.description}
                        </p>
                      </div>
                      {isActive && !disabled && (
                        <CornerDownLeft
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent-info)]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
