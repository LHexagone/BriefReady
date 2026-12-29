import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, GitFork } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  EditableBriefField,
  EditableDeliverable,
  HighlightSpan,
} from '../types/brief';

export function buildMermaidScopeFlow(
  title: string,
  deliverables: EditableDeliverable[],
  fields: EditableBriefField[],
  exclusions: string[],
): string {
  const cleanLabel = (s: string) =>
    s.replace(/["\[\]{}()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 48) || 'Item';

  const lines: string[] = [
    'flowchart LR',
    `  ROOT["${cleanLabel(title)}"]`,
  ];

  const confirmed = deliverables.filter((d) => d.status === 'Confirmed');
  const tbcDelivs = deliverables.filter((d) => d.status !== 'Confirmed');
  const tbcFields = fields.filter((f) => f.authorship === 'To be confirmed');

  if (confirmed.length > 0) {
    lines.push('  subgraph CONFIRMED["Confirmed Scope (BR-XXX)"]');
    confirmed.forEach((d, idx) => {
      const ref = d.br_id || `BR-${String(idx + 1).padStart(3, '0')}`;
      lines.push(`    C${idx}["${ref}: ${cleanLabel(d.item)}"]`);
    });
    lines.push('  end');
    confirmed.forEach((_, idx) => lines.push(`  ROOT --> C${idx}`));
  }

  const tbcNodes = [
    ...tbcDelivs.map((d) => `${d.br_id ? `${d.br_id}: ` : ''}${cleanLabel(d.item)}`),
    ...tbcFields.map((f) => `${cleanLabel(f.label)} (TBC)`),
  ];
  if (tbcNodes.length > 0) {
    lines.push('  subgraph TBC["Needs Clarification (TBC)"]');
    tbcNodes.forEach((lbl, idx) => lines.push(`    T${idx}["${lbl}"]`));
    lines.push('  end');
    tbcNodes.forEach((_, idx) => lines.push(`  ROOT -.-> T${idx}`));
  }

  if (exclusions.length > 0) {
    lines.push('  subgraph EXCL["Out of Scope / Excluded"]');
    exclusions.forEach((ex, idx) => lines.push(`    E${idx}["DO NOT BUILD: ${cleanLabel(ex)}"]`));
    lines.push('  end');
    exclusions.forEach((_, idx) => lines.push(`  ROOT -.- E${idx}`));
  }

  return lines.join('\n');
}

interface ScopeFlowMapProps {
  title: string;
  deliverables: EditableDeliverable[];
  fields: EditableBriefField[];
  exclusions: string[];
  onHighlight: (spans: HighlightSpan[], cardId: string) => void;
  onOpenResolve: () => void;
}

export function ScopeFlowMap({
  title,
  deliverables,
  fields,
  exclusions,
  onHighlight,
  onOpenResolve,
}: ScopeFlowMapProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const confirmed = deliverables.filter((d) => d.status === 'Confirmed');
  const tbcDelivs = deliverables.filter((d) => d.status !== 'Confirmed');
  const tbcFields = fields.filter((f) => f.authorship === 'To be confirmed');

  const mermaidSource = useMemo(
    () => buildMermaidScopeFlow(title, deliverables, fields, exclusions),
    [title, deliverables, fields, exclusions],
  );

  const copyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(mermaidSource);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section aria-label="Evidence-grounded scope flow map" className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2">
          <GitFork className="h-4 w-4" style={{ color: 'var(--accent-info)' }} strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            {t.map.heading}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-2 text-[10px] text-[var(--text-muted)] sm:inline-flex">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-success)' }} /> Confirmed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full border border-dashed" style={{ borderColor: 'var(--accent-warning)' }} /> TBC
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--text-muted)' }} /> Excluded
            </span>
          </span>
          <button
            type="button"
            onClick={() => void copyMermaid()}
            className="btn-secondary h-[28px] px-2.5 text-[11px]"
          >
            {copied ? (
              <Check className="h-3 w-3" style={{ color: 'var(--accent-success)' }} strokeWidth={2} />
            ) : (
              <Copy className="h-3 w-3" strokeWidth={1.75} />
            )}
            {copied ? t.map.copiedMermaid : t.map.copyMermaid}
          </button>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3.5 py-2.5 text-center">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            Project Root
          </p>
          <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
        </div>

        <div className="stagger-children grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Confirmed Column */}
          <div
            className="space-y-2 rounded-[10px] border p-3"
            style={{
              borderColor: 'var(--border-success)',
              backgroundColor: 'var(--tint-success)',
            }}
          >
            <p
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent-success)' }}
            >
              Confirmed ({confirmed.length})
            </p>
            {confirmed.length === 0 ? (
              <p className="text-[11px] italic text-[var(--text-muted)]">
                No confirmed deliverables yet.
              </p>
            ) : (
              confirmed.map((d) => {
                const hasSpan = d.start_index !== null && d.end_index !== null;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={!hasSpan}
                    onClick={() =>
                      hasSpan &&
                      onHighlight([{ start: d.start_index!, end: d.end_index! }], d.id)
                    }
                    title={hasSpan ? 'Click to inspect verbatim source quote' : d.item}
                    className="card-interactive block w-full rounded-[8px] border border-[var(--border-success)] bg-[var(--bg-panel)] p-2.5 text-left text-xs disabled:cursor-default"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-1">
                      {d.br_id && (
                        <span
                          className="inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                          style={{
                            backgroundColor: 'var(--tint-success)',
                            color: 'var(--accent-success)',
                          }}
                        >
                          {d.br_id}
                        </span>
                      )}
                      <span
                        className="inline-block rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                        style={{
                          borderColor:
                            d.phase === 'Phase 2' ? 'var(--border-warning)' : 'var(--border-info)',
                          color:
                            d.phase === 'Phase 2' ? 'var(--accent-warning)' : 'var(--accent-info)',
                        }}
                      >
                        {d.phase ?? 'MVP'}
                      </span>
                    </div>
                    <p className="font-medium text-[var(--text-primary)]">{d.item}</p>
                    {hasSpan && (
                      <p className="mt-1 truncate text-[10px] italic text-[var(--text-muted)]">
                        &ldquo;{d.quote}&rdquo;
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* TBC Column */}
          <div
            className="space-y-2 rounded-[10px] border border-dashed p-3"
            style={{
              borderColor: 'var(--border-warning)',
              backgroundColor: 'var(--tint-warning)',
            }}
          >
            <p
              className="font-mono text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent-warning)' }}
            >
              Needs Clarification ({tbcDelivs.length + tbcFields.length})
            </p>
            {tbcDelivs.length === 0 && tbcFields.length === 0 ? (
              <p className="text-[11px] italic" style={{ color: 'var(--accent-success)' }}>
                All items clarified!
              </p>
            ) : (
              <>
                {tbcDelivs.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={onOpenResolve}
                    className="card-interactive block w-full rounded-[8px] border border-dashed border-[var(--border-warning)] bg-[var(--bg-panel)] p-2.5 text-left text-xs"
                  >
                    {d.br_id && (
                      <span
                        className="mb-1 inline-block rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                        style={{
                          backgroundColor: 'var(--tint-warning)',
                          color: 'var(--accent-warning)',
                        }}
                      >
                        {d.br_id}
                      </span>
                    )}
                    <p className="font-medium text-[var(--text-primary)]">{d.item}</p>
                    <p className="mt-0.5 text-[10px]" style={{ color: 'var(--accent-warning)' }}>
                      Click to resolve →
                    </p>
                  </button>
                ))}
                {tbcFields.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={onOpenResolve}
                    className="card-interactive block w-full rounded-[8px] border border-dashed border-[var(--border-warning)] bg-[var(--bg-panel)] p-2 text-left text-xs"
                  >
                    <p className="font-medium text-[var(--text-secondary)]">{f.label}</p>
                    <p className="text-[10px] italic" style={{ color: 'var(--accent-warning)' }}>
                      To be confirmed
                    </p>
                  </button>
                ))}
              </>
            )}
          </div>

          {/* Excluded Column */}
          <div className="space-y-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Out of Scope ({exclusions.length})
            </p>
            {exclusions.length === 0 ? (
              <p className="text-[11px] italic text-[var(--text-muted)]">
                No explicit exclusions added yet.
              </p>
            ) : (
              exclusions.map((ex, idx) => (
                <div
                  key={`${ex}-${idx}`}
                  className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs text-[var(--text-secondary)]"
                >
                  <span className="font-mono text-[9px] uppercase text-[var(--text-muted)]">
                    Do Not Build
                  </span>
                  <p className="mt-0.5">{ex}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
