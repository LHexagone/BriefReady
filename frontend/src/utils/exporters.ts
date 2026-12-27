import type {
  AnalyzeResponse,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  ResolvedTension,
  ScopeLockState,
} from '../types/brief';

export interface ProofTrailEntry {
  category: string;
  quote: string;
  sourceLabel: string;
}

export function slugifyTitle(title: string): string {
  const cleaned = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  if (!cleaned || cleaned === 'to-be-confirmed') {
    return 'briefready-project-brief';
  }
  return cleaned.endsWith('-brief') ? cleaned : `${cleaned}-brief`;
}

export function buildProofTrail(
  data: AnalyzeResponse | null,
  fields: EditableBriefField[],
  resolvedTensions: Record<string, ResolvedTension>,
): ProofTrailEntry[] {
  const entries: ProofTrailEntry[] = [];
  const seen = new Set<string>();

  const push = (category: string, quote: string, sourceLabel?: string | null) => {
    const q = quote.trim();
    const s = sourceLabel?.trim() || 'Client Message';
    const key = `${category}|${q}|${s}`;
    if (!q || seen.has(key)) return;
    seen.add(key);
    entries.push({ category, quote: q, sourceLabel: s });
  };

  for (const field of fields) {
    for (const q of field.supporting_quotes) {
      push(`Brief: ${field.label}`, q.quote, q.source_label);
    }
  }

  if (data) {
    for (const req of data.extracted_requirements) {
      if (req.quote) {
        push(`Requirement (${req.status})`, req.quote, req.source_label);
      }
    }
    for (const t of data.feasibility_tensions) {
      push(`Tension: ${t.title}`, t.quote_a, t.source_label_a);
      push(`Tension: ${t.title}`, t.quote_b, t.source_label_b);
    }
  }

  for (const rt of Object.values(resolvedTensions)) {
    push(
      `Resolved: ${rt.title}`,
      rt.verified_quote.quote,
      rt.verified_quote.source_label,
    );
  }

  return entries;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ExportBundleInput {
  data: AnalyzeResponse | null;
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  questions: EditableQuestion[];
  resolvedTensions: Record<string, ResolvedTension>;
  scopeLock: ScopeLockState;
}

export function formatClientReadyMarkdown(input: ExportBundleInput): string {
  const { data, fields, deliverables, questions, resolvedTensions, scopeLock } = input;
  const titleField = fields.find((f) => f.key === 'project_title');
  const docTitle =
    titleField && titleField.value !== 'To be confirmed' ? titleField.value : 'Project Brief';
  const statusLabel = scopeLock.locked
    ? `Scope-Locked (${scopeLock.lockedAt ?? 'Locked'})`
    : 'Draft — Pending Scope Lock';

  const lines: string[] = [
    `# ${docTitle}`,
    `**Status:** ${statusLabel}`,
    '',
    '---',
    '',
    '## 1. Structured Project Brief',
    '',
  ];

  for (const field of fields) {
    lines.push(`### ${field.label} [${field.authorship}]`);
    lines.push(field.value);
    if (field.supporting_quotes.length > 0) {
      lines.push('');
      for (const q of field.supporting_quotes) {
        const src = q.source_label ? ` — *${q.source_label}*` : '';
        lines.push(`> "${q.quote}"${src}`);
      }
    }
    if (field.builder_notes.trim()) {
      lines.push('');
      lines.push(`*Builder Note:* ${field.builder_notes.trim()}`);
    }
    lines.push('');
  }

  lines.push('## 2. Deliverables Checklist');
  for (const d of deliverables) {
    const marker = d.status === 'Confirmed' ? '[x]' : '[ ]';
    const tag = d.is_builder_added ? 'Builder-Added' : d.status;
    lines.push(`- ${marker} ${d.item} (${tag})`);
  }
  lines.push('');

  if (scopeLock.acknowledgedAssumptions.length > 0) {
    lines.push('## 3. Acknowledged Open Assumptions');
    for (const item of scopeLock.acknowledgedAssumptions) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  const openQuestions = questions.filter((q) => q.selected);
  if (openQuestions.length > 0) {
    lines.push(`## ${scopeLock.acknowledgedAssumptions.length > 0 ? '4' : '3'}. Open Questions`);
    openQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority}]** ${q.question}`);
    });
    lines.push('');
  }

  const proof = buildProofTrail(data, fields, resolvedTensions);
  lines.push('---', '', '## Proof Trail Appendix', '');
  if (proof.length === 0) {
    lines.push('_No verified source quotes recorded._');
  } else {
    lines.push('| Category | Verified Quote | Source |');
    lines.push('| --- | --- | --- |');
    for (const entry of proof) {
      const safeQ = entry.quote.replace(/\|/g, '\\|').replace(/\n/g, ' ');
      const safeS = entry.sourceLabel.replace(/\|/g, '\\|');
      lines.push(`| ${entry.category} | "${safeQ}" | ${safeS} |`);
    }
  }

  return lines.join('\n').trim();
}

export function formatClientReadyHtml(input: ExportBundleInput): string {
  const { data, fields, deliverables, questions, resolvedTensions, scopeLock } = input;
  const titleField = fields.find((f) => f.key === 'project_title');
  const docTitle =
    titleField && titleField.value !== 'To be confirmed' ? titleField.value : 'Project Brief';
  const badgeColor = scopeLock.locked ? '#047857' : '#b45309';
  const badgeBg = scopeLock.locked ? '#ecfdf5' : '#fffbeb';
  const statusText = scopeLock.locked
    ? `Scope-Locked · ${scopeLock.lockedAt ?? ''}`
    : 'Draft — Pending Scope Lock';

  const proof = buildProofTrail(data, fields, resolvedTensions);
  const openQuestions = questions.filter((q) => q.selected);

  const fieldsHtml = fields
    .map((f) => {
      const tagBg =
        f.authorship === 'Client-Stated'
          ? '#ecfdf5'
          : f.authorship === 'Builder-Added'
            ? '#f5f3ff'
            : '#f1f5f9';
      const tagColor =
        f.authorship === 'Client-Stated'
          ? '#047857'
          : f.authorship === 'Builder-Added'
            ? '#6d28d9'
            : '#475569';
      const quotesHtml = f.supporting_quotes
        .map(
          (q) =>
            `<blockquote>&ldquo;${escapeHtml(q.quote)}&rdquo;${
              q.source_label ? ` <span class="src">— ${escapeHtml(q.source_label)}</span>` : ''
            }</blockquote>`,
        )
        .join('');
      const noteHtml = f.builder_notes.trim()
        ? `<p class="note"><strong>Builder Note:</strong> ${escapeHtml(f.builder_notes.trim())}</p>`
        : '';
      return `
        <div class="field">
          <div class="field-head">
            <span class="field-label">${escapeHtml(f.label)}</span>
            <span class="pill" style="background:${tagBg};color:${tagColor};">${escapeHtml(f.authorship)}</span>
          </div>
          <p class="field-val">${escapeHtml(f.value)}</p>
          ${quotesHtml}
          ${noteHtml}
        </div>
      `;
    })
    .join('');

  const delivHtml = deliverables
    .map((d) => {
      const tag = d.is_builder_added ? 'Builder-Added' : d.status;
      return `<li><span class="chk">${d.status === 'Confirmed' ? '☑' : '☐'}</span> ${escapeHtml(d.item)} <span class="meta">(${escapeHtml(tag)})</span></li>`;
    })
    .join('');

  const assumptionsHtml =
    scopeLock.acknowledgedAssumptions.length > 0
      ? `<section><h2>Open Assumptions</h2><ul>${scopeLock.acknowledgedAssumptions
          .map((a) => `<li>${escapeHtml(a)}</li>`)
          .join('')}</ul></section>`
      : '';

  const questionsHtml =
    openQuestions.length > 0
      ? `<section><h2>Open Questions</h2><ol>${openQuestions
          .map(
            (q) =>
              `<li><strong>[${escapeHtml(q.priority)}]</strong> ${escapeHtml(q.question)}</li>`,
          )
          .join('')}</ol></section>`
      : '';

  const proofHtml =
    proof.length === 0
      ? '<p class="meta">No verified source quotes recorded.</p>'
      : `<table><thead><tr><th>Category</th><th>Verified Quote</th><th>Source</th></tr></thead><tbody>${proof
          .map(
            (e) =>
              `<tr><td>${escapeHtml(e.category)}</td><td>&ldquo;${escapeHtml(e.quote)}&rdquo;</td><td>${escapeHtml(e.sourceLabel)}</td></tr>`,
          )
          .join('')}</tbody></table>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(docTitle)} — BriefReady</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; line-height: 1.5; max-width: 820px; margin: 0 auto; padding: 32px 24px; background: #fff; }
    header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; gap: 16px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 24px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin: 28px 0 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: ${badgeBg}; color: ${badgeColor}; border: 1px solid ${badgeColor}40; }
    .field { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; break-inside: avoid; }
    .field-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .field-label { font-weight: 600; font-size: 13px; }
    .pill { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; }
    .field-val { margin: 6px 0 0; font-size: 14px; }
    blockquote { margin: 8px 0 0; padding-left: 10px; border-left: 3px solid #cbd5e1; color: #475569; font-size: 12px; font-style: italic; }
    .src { font-style: normal; color: #64748b; }
    .note { margin: 8px 0 0; font-size: 12px; background: #f5f3ff; color: #4c1d95; padding: 6px 8px; border-radius: 6px; }
    ul, ol { padding-left: 20px; font-size: 13px; }
    li { margin-bottom: 6px; }
    .chk { margin-right: 4px; }
    .meta { color: #64748b; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; }
    footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 0; } .field, tr { break-inside: avoid; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(docTitle)}</h1>
      <p class="meta">Generated by BriefReady — 100% client-side export</p>
    </div>
    <span class="badge">${escapeHtml(statusText)}</span>
  </header>
  <section>
    <h2>Structured Project Brief</h2>
    ${fieldsHtml}
  </section>
  <section>
    <h2>Deliverables Checklist</h2>
    <ul style="list-style:none;padding-left:0;">${delivHtml}</ul>
  </section>
  ${assumptionsHtml}
  ${questionsHtml}
  <section>
    <h2>Proof Trail Appendix</h2>
    ${proofHtml}
  </section>
  <footer>BriefReady · Verified quotes linked to exact source wording · Zero server storage</footer>
</body>
</html>`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBriefPdf(input: ExportBundleInput): boolean {
  const html = formatClientReadyHtml(input);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  window.setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 150);

  return true;
}
