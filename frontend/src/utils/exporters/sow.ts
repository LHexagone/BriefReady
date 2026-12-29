import { CURRENCY_SYMBOLS, type CurrencyCode } from '../ambiguityCost';
import {
  buildProofTrail,
  createPiiRestorer,
  escapeHtml,
  getExportFileBaseName,
  printHtmlViaIframe,
  resolveDocumentTitle,
  type ExportBundleInput,
} from './shared';

export interface SowConfig {
  totalFee: number;
  currency: CurrencyCode;
  depositPct: number;
  betaPct: number;
  handoffPct: number;
  revisionCap: number;
  paymentTerms: string;
  validityDays: number;
}

export const DEFAULT_SOW_CONFIG: SowConfig = {
  totalFee: 2500,
  currency: 'USD',
  depositPct: 40,
  betaPct: 30,
  handoffPct: 30,
  revisionCap: 2,
  paymentTerms: 'Net 7 days from invoice date',
  validityDays: 14,
};

export function formatSowHtml(input: ExportBundleInput, config: SowConfig): string {
  const {
    data,
    fields,
    deliverables,
    resolvedTensions,
    scopeLock,
    exclusions = [],
    unmaskPii = false,
    piiReplacements = [],
  } = input;

  const maybeRestore = createPiiRestorer(unmaskPii, piiReplacements);
  const docTitle = resolveDocumentTitle(fields, maybeRestore, 'Project Statement of Work');

  const symbol = CURRENCY_SYMBOLS[config.currency] ?? '$';
  const fmtMoney = (amt: number) => `${symbol}${Math.round(amt).toLocaleString('en-US')}`;
  const totalFee = Math.max(0, config.totalFee);
  const depositAmt = (totalFee * config.depositPct) / 100;
  const betaAmt = (totalFee * config.betaPct) / 100;
  const handoffAmt = totalFee - depositAmt - betaAmt;

  const proof = buildProofTrail(data, fields, resolvedTensions);
  const issuedDate = new Date().toISOString().slice(0, 10);

  const milestones = [
    { name: 'Milestone 1 — Kickoff Deposit', pct: config.depositPct, amt: depositAmt, trigger: 'Upon SOW sign-off (before work starts)' },
    ...(config.betaPct > 0
      ? [{ name: 'Milestone 2 — Beta / Staging Review', pct: config.betaPct, amt: betaAmt, trigger: 'Upon delivery of staging build for review' }]
      : []),
    { name: `Milestone ${config.betaPct > 0 ? '3' : '2'} — Final Handoff`, pct: config.handoffPct, amt: handoffAmt, trigger: 'Prior to production launch / source transfer' },
  ];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Statement of Work — ${escapeHtml(docTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #f1f5f9; line-height: 1.5; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 34px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
    .eyebrow { font-family: monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; }
    h1 { margin: 4px 0 4px; font-size: 24px; letter-spacing: -0.02em; }
    .meta { font-size: 11.5px; color: #475569; text-align: right; font-family: monospace; }
    h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin: 22px 0 10px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }
    .num { text-align: right; font-family: monospace; white-space: nowrap; }
    .terms-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
    .term-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .term-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; }
    .term-val { font-size: 13px; font-weight: 700; margin-top: 2px; }
    ul { margin: 6px 0; padding-left: 18px; font-size: 12.5px; color: #334155; }
    .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 28px; }
    .sig { border-top: 1px solid #94a3b8; padding-top: 8px; font-size: 11px; color: #475569; }
    @page { size: A4; margin: 0; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; border-radius: 0; max-width: none; padding: 14mm 16mm; } }
  </style>
</head>
<body>
  <main class="sheet">
    <div class="top">
      <div>
        <div class="eyebrow">Proposal &amp; Statement of Work (SOW)</div>
        <h1>${escapeHtml(docTitle)}</h1>
        <div style="font-size:12px;color:#64748b;">Every deliverable below traces directly to verified client wording.</div>
      </div>
      <div class="meta">
        <div>Issued: ${escapeHtml(issuedDate)}</div>
        <div>Valid: ${config.validityDays} days</div>
        ${scopeLock.lockHash ? `<div>v1 Hash: ${escapeHtml(scopeLock.lockHash)}</div>` : ''}
      </div>
    </div>

    <h2>01 · Scope &amp; Deliverables (BR-XXX)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:12%;">Ref</th>
          <th style="width:42%;">Deliverable</th>
          <th style="width:14%;">Status</th>
          <th style="width:32%;">Acceptance Criteria</th>
        </tr>
      </thead>
      <tbody>
        ${deliverables
          .map(
            (d, i) => `
          <tr>
            <td style="font-family:monospace;">${escapeHtml(d.br_id || `BR-${String(i + 1).padStart(3, '0')}`)}</td>
            <td>${escapeHtml(maybeRestore(d.item))}</td>
            <td>${escapeHtml(d.status)}</td>
            <td style="font-size:11px;color:#475569;">${escapeHtml(maybeRestore(d.acceptance_criteria ?? 'Confirm before start'))}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>

    ${
      exclusions.length > 0
        ? `<h2>02 · Explicit Exclusions (Out of Scope)</h2>
           <ul>${exclusions.map((ex) => `<li>${escapeHtml(maybeRestore(ex))}</li>`).join('')}</ul>`
        : ''
    }

    <h2>${exclusions.length > 0 ? '03' : '02'} · Investment &amp; Milestone Payment Schedule</h2>
    <div class="terms-grid">
      <div class="term-box"><div class="term-label">Total Fixed Fee</div><div class="term-val">${escapeHtml(fmtMoney(totalFee))}</div></div>
      <div class="term-box"><div class="term-label">Included Revisions</div><div class="term-val">${config.revisionCap} round${config.revisionCap === 1 ? '' : 's'}</div></div>
      <div class="term-box"><div class="term-label">Payment Terms</div><div class="term-val">${escapeHtml(config.paymentTerms)}</div></div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Milestone</th>
          <th>Trigger</th>
          <th class="num">Share</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${milestones
          .map(
            (m) => `
          <tr>
            <td><strong>${escapeHtml(m.name)}</strong></td>
            <td>${escapeHtml(m.trigger)}</td>
            <td class="num">${m.pct}%</td>
            <td class="num"><strong>${escapeHtml(fmtMoney(m.amt))}</strong></td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>

    <h2>${exclusions.length > 0 ? '04' : '03'} · Verified Proof Trail (${proof.length} quotes)</h2>
    ${
      proof.length === 0
        ? '<p style="font-size:12px;color:#64748b;font-style:italic;">No verified quotes recorded.</p>'
        : `<table>
             <thead><tr><th style="width:24%;">Category</th><th>Verbatim Quote</th><th style="width:20%;">Source</th></tr></thead>
             <tbody>
               ${proof
                 .slice(0, 20)
                 .map(
                   (e) =>
                     `<tr><td>${escapeHtml(e.category)}</td><td style="font-style:italic;">&ldquo;${escapeHtml(maybeRestore(e.quote))}&rdquo;</td><td style="font-family:monospace;font-size:11px;">${escapeHtml(e.sourceLabel)}</td></tr>`,
                 )
                 .join('')}
             </tbody>
           </table>`
    }

    <div class="sig-grid">
      <div class="sig"><strong>Client Acceptance</strong><br/>Name / Signature / Date</div>
      <div class="sig"><strong>Builder / Agency Acceptance</strong><br/>Name / Signature / Date</div>
    </div>
  </main>
</body>
</html>`;
}

export function exportSowPdf(input: ExportBundleInput, config: SowConfig): boolean {
  return printHtmlViaIframe(
    formatSowHtml(input, config),
    `${getExportFileBaseName(input.fields)}-sow`,
  );
}
