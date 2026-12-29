import { useState } from 'react';
import { FileCode2, FileDown, FileText } from 'lucide-react';
import { CURRENCY_SYMBOLS, loadRateConfig, type CurrencyCode } from '../utils/ambiguityCost';
import {
  DEFAULT_SOW_CONFIG,
  downloadTextFile,
  exportSowPdf,
  formatSowHtml,
  getExportFileBaseName,
  type ExportBundleInput,
  type SowConfig,
} from '../utils/exporters';
import { ModalShell } from './ModalShell';

interface SowModalProps {
  open: boolean;
  bundle: ExportBundleInput;
  config?: SowConfig;
  onChangeConfig?: (next: SowConfig) => void;
  vaultClientTags?: string[];
  onClose: () => void;
  onExported?: (msg: string) => void;
}

const PRESETS: Array<{ label: string; deposit: number; beta: number; handoff: number }> = [
  { label: '40 / 30 / 30', deposit: 40, beta: 30, handoff: 30 },
  { label: '50 / 50', deposit: 50, beta: 0, handoff: 50 },
  { label: '30 / 40 / 30', deposit: 30, beta: 40, handoff: 30 },
];

export function SowModal({
  open,
  bundle,
  config: controlledConfig,
  onChangeConfig,
  vaultClientTags = [],
  onClose,
  onExported,
}: SowModalProps) {
  const rateConfig = loadRateConfig();
  const [internalConfig, setInternalConfig] = useState<SowConfig>(() => {
    const tagLower = vaultClientTags.map((t) => t.toLowerCase());
    const currency: CurrencyCode = tagLower.some((t) => t.includes('inr'))
      ? 'INR'
      : tagLower.some((t) => t.includes('eur'))
        ? 'EUR'
        : tagLower.some((t) => t.includes('gbp'))
          ? 'GBP'
          : rateConfig.currency;
    const revMatch = vaultClientTags.join(' ').match(/(\d+)[\s-]*(round|revision)/i);
    return {
      ...DEFAULT_SOW_CONFIG,
      currency,
      revisionCap: revMatch ? Number(revMatch[1]) || 2 : DEFAULT_SOW_CONFIG.revisionCap,
    };
  });
  const config = controlledConfig ?? internalConfig;
  const setConfig = (updater: SowConfig | ((prev: SowConfig) => SowConfig)) => {
    const next = typeof updater === 'function' ? updater(config) : updater;
    setInternalConfig(next);
    onChangeConfig?.(next);
  };
  const estimatedFromTimeline =
    bundle.calculatedTimeline && rateConfig.hourlyRate > 0
      ? Math.round(bundle.calculatedTimeline.totalHours * rateConfig.hourlyRate)
      : null;

  const sym = CURRENCY_SYMBOLS[config.currency] ?? '$';
  const fmt = (pct: number) =>
    `${sym}${Math.round((Math.max(0, config.totalFee) * pct) / 100).toLocaleString('en-US')}`;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Proposal & Statement of Work (SOW)"
      subtitle="Attach milestone splits, revision cap, and payment terms to your verified brief"
      icon={<FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="info"
      maxWidthClass="max-w-xl"
      ariaLabel="Proposal and Statement of Work Builder"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              const filename = `${getExportFileBaseName(bundle.fields)}-sow.html`;
              downloadTextFile(formatSowHtml(bundle, config), filename, 'text/html;charset=utf-8');
              onExported?.(`Downloaded ${filename}`);
            }}
            className="btn-secondary"
          >
            <FileCode2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Download SOW HTML
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = exportSowPdf(bundle, config);
              if (ok) onExported?.('Opened SOW PDF print view');
            }}
            className="btn-primary"
          >
            <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Export SOW PDF
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Currency</span>
          <select
            value={config.currency}
            onChange={(e) => setConfig((c) => ({ ...c, currency: e.target.value as CurrencyCode }))}
            className="input-field w-full px-2.5 py-2 text-xs"
          >
            <option value="USD">USD ($)</option>
            <option value="INR">INR (₹)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </label>
        <label className="space-y-1 text-xs sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">Total Fixed Fee</span>
            {estimatedFromTimeline !== null && estimatedFromTimeline > 0 && (
              <button
                type="button"
                onClick={() =>
                  setConfig((c) => ({ ...c, totalFee: estimatedFromTimeline, currency: rateConfig.currency }))
                }
                className="text-[10px] font-medium underline"
                style={{ color: 'var(--accent-info)' }}
              >
                Use timeline est. ({CURRENCY_SYMBOLS[rateConfig.currency]}{estimatedFromTimeline.toLocaleString('en-US')})
              </button>
            )}
          </div>
          <input
            type="number"
            min={0}
            value={config.totalFee}
            onChange={(e) => setConfig((c) => ({ ...c, totalFee: Math.max(0, Number(e.target.value) || 0) }))}
            className="input-field w-full px-3 py-2 font-mono text-xs"
          />
        </label>
      </div>

      <div className="space-y-2">
        <span className="block text-xs text-[var(--text-secondary)]">Milestone Payment Split</span>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const active =
              config.depositPct === p.deposit &&
              config.betaPct === p.beta &&
              config.handoffPct === p.handoff;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() =>
                  setConfig((c) => ({
                    ...c,
                    depositPct: p.deposit,
                    betaPct: p.beta,
                    handoffPct: p.handoff,
                  }))
                }
                className="rounded-full border px-3 py-1 font-mono text-[11px] transition"
                style={{
                  borderColor: active ? 'var(--accent-info)' : 'var(--border-strong)',
                  backgroundColor: active ? 'var(--tint-info)' : 'var(--bg-card)',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-center font-mono text-[11px]">
          <div>
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Deposit ({config.depositPct}%)</div>
            <div className="font-semibold text-[var(--text-primary)]">{fmt(config.depositPct)}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Beta ({config.betaPct}%)</div>
            <div className="font-semibold text-[var(--text-primary)]">{fmt(config.betaPct)}</div>
          </div>
          <div>
            <div className="text-[9px] uppercase text-[var(--text-muted)]">Handoff ({config.handoffPct}%)</div>
            <div className="font-semibold text-[var(--text-primary)]">{fmt(config.handoffPct)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Revision Rounds</span>
          <input
            type="number"
            min={0}
            max={10}
            value={config.revisionCap}
            onChange={(e) => setConfig((c) => ({ ...c, revisionCap: Math.max(0, Number(e.target.value) || 0) }))}
            className="input-field w-full px-3 py-2 font-mono text-xs"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Validity (days)</span>
          <input
            type="number"
            min={1}
            max={90}
            value={config.validityDays}
            onChange={(e) => setConfig((c) => ({ ...c, validityDays: Math.max(1, Number(e.target.value) || 14) }))}
            className="input-field w-full px-3 py-2 font-mono text-xs"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Payment Terms</span>
          <input
            type="text"
            value={config.paymentTerms}
            onChange={(e) => setConfig((c) => ({ ...c, paymentTerms: e.target.value }))}
            className="input-field w-full px-3 py-2 text-xs"
          />
        </label>
      </div>
    </ModalShell>
  );
}
