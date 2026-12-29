import { escapeHtml, printHtmlViaIframe } from './shared';

export interface ChangeOrderInput {
  projectTitle: string;
  v1LockHash: string;
  v1LockedAt: string;
  newRequestText: string;
  summary: string;
  costDelta: string;
  timelineDelta: string;
}

export function formatChangeOrderHtml(input: ChangeOrderInput): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Change Order (v1 to v2) — ${escapeHtml(input.projectTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #f1f5f9; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 32px; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .sub { color: #64748b; font-size: 12px; margin-bottom: 20px; }
    .badge { display: inline-block; font-family: monospace; font-size: 11px; background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; padding: 2px 8px; border-radius: 999px; margin-bottom: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 16px 0; }
    .box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; }
    .val { font-size: 15px; font-weight: 700; margin-top: 4px; }
    blockquote { margin: 12px 0; padding: 12px 14px; border-left: 3px solid #0f172a; background: #f8fafc; font-style: italic; font-size: 13px; }
    .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 28px; }
    .sig { border-top: 1px solid #94a3b8; padding-top: 8px; font-size: 11px; color: #64748b; }
    @page { size: A4; margin: 0; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; border-radius: 0; max-width: none; padding: 16mm; } }
  </style>
</head>
<body>
  <main class="sheet">
    <span class="badge">CHANGE ORDER · v1 → v2</span>
    <h1>${escapeHtml(input.projectTitle)}</h1>
    <p class="sub">Amends Scope-Locked v1 (Hash: <strong>${escapeHtml(input.v1LockHash)}</strong> · Locked: ${escapeHtml(input.v1LockedAt)})</p>
    <p style="font-size:13px;"><strong>Summary:</strong> ${escapeHtml(input.summary)}</p>
    <div class="grid">
      <div class="box"><div class="label">Cost Delta</div><div class="val">${escapeHtml(input.costDelta)}</div></div>
      <div class="box"><div class="label">Timeline Delta</div><div class="val">${escapeHtml(input.timelineDelta)}</div></div>
    </div>
    <div class="label">Verbatim Client Request</div>
    <blockquote>&ldquo;${escapeHtml(input.newRequestText)}&rdquo;</blockquote>
    <div class="sig-grid">
      <div class="sig"><strong>Client Approval</strong><br/>Name / Signature / Date</div>
      <div class="sig"><strong>Builder / Agency Confirmation</strong><br/>Name / Signature / Date</div>
    </div>
  </main>
</body>
</html>`;
}

export function exportChangeOrderPdf(input: ChangeOrderInput): boolean {
  return printHtmlViaIframe(
    formatChangeOrderHtml(input),
    `Change Order — ${input.projectTitle}`,
  );
}
