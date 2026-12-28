import type {
  AnalyzeResponse,
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  ResolvedTension,
  ScopeLockState,
} from '../types/brief';
import { restorePII, type PiiReplacement } from './piiMasker';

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

export function getExportFileBaseName(fields: EditableBriefField[]): string {
  const titleField = fields.find((f) => f.key === 'project_title');
  const slug = slugifyTitle(titleField?.value ?? '');
  return slug.startsWith('briefready-') ? slug : `briefready-${slug}`;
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
  exclusions?: string[];
  unmaskPii?: boolean;
  piiReplacements?: PiiReplacement[];
}

export async function computeScopeLockHash(payload: {
  title: string;
  lockedAt: string;
  fields: EditableBriefField[];
  deliverables: EditableDeliverable[];
  assumptions: string[];
}): Promise<string> {
  const canonical = JSON.stringify({
    title: payload.title,
    lockedAt: payload.lockedAt,
    fields: payload.fields.map((f) => ({ k: f.key, v: f.value, a: f.authorship })),
    deliverables: payload.deliverables.map((d) => ({ i: d.item, s: d.status })),
    assumptions: payload.assumptions,
  });

  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoded = new TextEncoder().encode(canonical);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16)
      .toUpperCase();
  }

  // Deterministic fallback for non-WebCrypto environments
  let h = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

export function formatClientReadyMarkdown(input: ExportBundleInput): string {
  const {
    data,
    fields,
    deliverables,
    questions,
    resolvedTensions,
    scopeLock,
    exclusions = [],
    unmaskPii = false,
    piiReplacements = [],
  } = input;
  const maybeRestore = (t: string) =>
    unmaskPii && piiReplacements.length > 0 ? restorePII(t, piiReplacements) : t;
  const titleField = fields.find((f) => f.key === 'project_title');
  const docTitle =
    titleField && titleField.value !== 'To be confirmed'
      ? maybeRestore(titleField.value)
      : 'Project Brief';
  const statusLabel = scopeLock.locked
    ? `Scope-Locked (${scopeLock.lockedAt ?? 'Locked'}${scopeLock.lockHash ? ` · Hash ${scopeLock.lockHash}` : ''})`
    : 'Draft — Pending Scope Lock';

  let sectionIdx = 0;
  const nextNum = () => ++sectionIdx;

  const lines: string[] = [
    `# ${docTitle}`,
    `**Status:** ${statusLabel}`,
    '',
    '---',
    '',
    `## ${nextNum()}. Structured Project Brief`,
    '',
  ];

  for (const field of fields) {
    lines.push(`### ${field.label} [${field.authorship}]`);
    lines.push(maybeRestore(field.value));
    if (field.supporting_quotes.length > 0) {
      lines.push('');
      for (const q of field.supporting_quotes) {
        const src = q.source_label ? ` — *${q.source_label}*` : '';
        lines.push(`> "${maybeRestore(q.quote)}"${src}`);
      }
    }
    if (field.builder_notes.trim()) {
      lines.push('');
      lines.push(`*Builder Note:* ${maybeRestore(field.builder_notes.trim())}`);
    }
    lines.push('');
  }

  lines.push(`## ${nextNum()}. Deliverables Checklist`);
  for (const d of deliverables) {
    const marker = d.status === 'Confirmed' ? '[x]' : '[ ]';
    const tag = d.is_builder_added ? 'Builder-Added' : d.status;
    lines.push(`- ${marker} ${maybeRestore(d.item)} (${tag})`);
  }
  lines.push('');

  if (exclusions.length > 0) {
    lines.push(`## ${nextNum()}. Explicit Exclusions (Out of Scope)`);
    for (const ex of exclusions) {
      lines.push(`- ${maybeRestore(ex)}`);
    }
    lines.push('');
  }

  if (scopeLock.acknowledgedAssumptions.length > 0) {
    lines.push(`## ${nextNum()}. Acknowledged Open Assumptions`);
    for (const item of scopeLock.acknowledgedAssumptions) {
      lines.push(`- ${maybeRestore(item)}`);
    }
    lines.push('');
  }

  const openQuestions = questions.filter((q) => q.selected && !q.resolved);
  if (openQuestions.length > 0) {
    lines.push(`## ${nextNum()}. Open Questions`);
    openQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority}]** ${maybeRestore(q.question)}`);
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
      const safeQ = maybeRestore(entry.quote).replace(/\|/g, '\\|').replace(/\n/g, ' ');
      const safeS = entry.sourceLabel.replace(/\|/g, '\\|');
      lines.push(`| ${entry.category} | "${safeQ}" | ${safeS} |`);
    }
  }

  if (scopeLock.locked) {
    lines.push(
      '',
      '---',
      '',
      `## ${nextNum()}. Scope Lock Certificate & Sign-Off`,
      '',
      `- **Locked Timestamp:** ${scopeLock.lockedAt ?? new Date().toISOString()}`,
      `- **Scope Lock Hash:** \`${scopeLock.lockHash ?? 'LOCAL-LOCK'}\``,
      '',
      '| Role | Name | Signature | Date |',
      '| --- | --- | --- | --- |',
      '| Client | __________________ | __________________ | __________ |',
      '| Builder | __________________ | __________________ | __________ |',
    );
  }

  return lines.join('\n').trim();
}

export function formatClientReadyHtml(input: ExportBundleInput): string {
  const {
    data,
    fields,
    deliverables,
    questions,
    resolvedTensions,
    scopeLock,
    exclusions = [],
    unmaskPii = false,
    piiReplacements = [],
  } = input;
  const maybeRestore = (t: string) =>
    unmaskPii && piiReplacements.length > 0 ? restorePII(t, piiReplacements) : t;
  const titleField = fields.find((f) => f.key === 'project_title');
  const docTitle =
    titleField && titleField.value !== 'To be confirmed'
      ? maybeRestore(titleField.value)
      : 'Project Brief';

  const statusTone = scopeLock.locked ? 'emerald' : 'amber';
  const statusText = scopeLock.locked
    ? 'Scope-Locked'
    : 'Draft — Pending Scope Lock';

  const proof = buildProofTrail(data, fields, resolvedTensions);
  const openQuestions = questions.filter((q) => q.selected && !q.resolved);
  const resolvedList = Object.values(resolvedTensions);
  const confirmedDeliverables = deliverables.filter((d) => d.status === 'Confirmed').length;

  const sectionHeader = (num: string, title: string, meta?: string) => `
    <div class="section-head">
      <div class="section-title-group">
        <span class="section-num">${num}</span>
        <h2>${escapeHtml(title)}</h2>
      </div>
      ${meta ? `<span class="section-meta">${escapeHtml(meta)}</span>` : ''}
    </div>
  `;

  const authorshipClass = (authorship: EditableBriefField['authorship']) => {
    if (authorship === 'Client-Stated') return 'emerald';
    if (authorship === 'Builder-Added') return 'violet';
    return 'slate';
  };

  const riskClass = (risk: EditableQuestion['risk_type']) => {
    if (risk === 'Timeline') return 'rose';
    if (risk === 'Ownership') return 'violet';
    return 'sky';
  };

  const fieldsHtml =
    fields.length === 0
      ? '<p class="empty-note">No brief fields recorded.</p>'
      : `<div class="fields-grid">${fields
          .map((f) => {
            const tone = authorshipClass(f.authorship);
            const isTbc = f.value.trim().toLowerCase() === 'to be confirmed';
            const quotesHtml = f.supporting_quotes
              .map(
                (q) => `
                  <blockquote class="quote-block">
                    <p>&ldquo;${escapeHtml(q.quote)}&rdquo;</p>
                    ${
                      q.source_label
                        ? `<cite class="quote-src">${escapeHtml(q.source_label)}</cite>`
                        : ''
                    }
                  </blockquote>
                `,
              )
              .join('');
            const noteHtml = f.builder_notes.trim()
              ? `<div class="builder-note"><span class="note-label">Builder Note</span><span class="note-text">${escapeHtml(f.builder_notes.trim())}</span></div>`
              : '';
            return `
              <article class="field-card accent-${tone}">
                <div class="field-head">
                  <span class="field-label">${escapeHtml(f.label)}</span>
                  <span class="pill pill-${tone}"><span class="pill-dot"></span>${escapeHtml(f.authorship)}</span>
                </div>
                <p class="field-val${isTbc ? ' is-tbc' : ''}">${escapeHtml(maybeRestore(f.value))}</p>
                ${quotesHtml}
                ${noteHtml}
              </article>
            `;
          })
          .join('')}</div>`;

  const delivHtml =
    deliverables.length === 0
      ? '<p class="empty-note">No deliverables listed.</p>'
      : `<div class="checklist">${deliverables
          .map((d) => {
            const isConfirmed = d.status === 'Confirmed';
            const tag = d.is_builder_added ? 'Builder-Added' : d.status;
            const tagTone = d.is_builder_added ? 'violet' : isConfirmed ? 'emerald' : 'slate';
            const attrParts: string[] = [];
            if (d.source_label) attrParts.push(d.source_label);
            if (d.quote) attrParts.push(`“${d.quote}”`);
            const attribution = attrParts.length
              ? `<div class="check-meta">${escapeHtml(attrParts.join(' · '))}</div>`
              : '';
            return `
              <div class="check-row">
                <span class="check-box${isConfirmed ? ' is-checked' : ''}" aria-hidden="true">${
                  isConfirmed
                    ? '<svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2L5 8.7L9.5 3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
                    : ''
                }</span>
                <div class="check-body">
                  <div class="check-item">${escapeHtml(maybeRestore(d.item))}</div>
                  ${attribution}
                </div>
                <span class="pill pill-${tagTone}"><span class="pill-dot"></span>${escapeHtml(tag)}</span>
              </div>
            `;
          })
          .join('')}</div>`;

  const orderedSections: Array<{ title: string; meta?: string; bodyHtml: string }> = [
    {
      title: 'Structured Project Brief',
      meta: `${fields.length} fields`,
      bodyHtml: fieldsHtml,
    },
    {
      title: 'Deliverables Checklist',
      meta: `${confirmedDeliverables} of ${deliverables.length} confirmed`,
      bodyHtml: delivHtml,
    },
  ];

  if (exclusions.length > 0) {
    orderedSections.push({
      title: 'Explicit Exclusions (Out of Scope)',
      meta: `${exclusions.length} items`,
      bodyHtml: `<div class="callout-amber"><ul>${exclusions
        .map((ex) => `<li>${escapeHtml(maybeRestore(ex))}</li>`)
        .join('')}</ul></div>`,
    });
  }

  if (resolvedList.length > 0) {
    orderedSections.push({
      title: 'Resolved Conflicts & Decisions',
      meta: `${resolvedList.length} resolved`,
      bodyHtml: `<div class="stack">
        ${resolvedList
          .map(
            (rt) => `
              <article class="field-card accent-emerald">
                <div class="field-head">
                  <span class="field-label">${escapeHtml(rt.title)}</span>
                  <span class="pill pill-emerald"><span class="pill-dot"></span>Resolved</span>
                </div>
                <p class="field-val">${escapeHtml(maybeRestore(rt.resolution_summary))}</p>
                ${
                  rt.verified_quote?.quote
                    ? `<blockquote class="quote-block">
                        <p>&ldquo;${escapeHtml(maybeRestore(rt.verified_quote.quote))}&rdquo;</p>
                        ${
                          rt.verified_quote.source_label
                            ? `<cite class="quote-src">${escapeHtml(rt.verified_quote.source_label)}</cite>`
                            : ''
                        }
                      </blockquote>`
                    : ''
                }
              </article>
            `,
          )
          .join('')}
      </div>`,
    });
  }

  if (scopeLock.acknowledgedAssumptions.length > 0) {
    orderedSections.push({
      title: 'Acknowledged Open Assumptions',
      meta: `${scopeLock.acknowledgedAssumptions.length} items`,
      bodyHtml: `<div class="callout-amber">
        <ul>
          ${scopeLock.acknowledgedAssumptions
            .map((a) => `<li>${escapeHtml(maybeRestore(a))}</li>`)
            .join('')}
        </ul>
      </div>`,
    });
  }

  if (openQuestions.length > 0) {
    orderedSections.push({
      title: 'Open Questions',
      meta: `${openQuestions.length} selected`,
      bodyHtml: `<div class="stack">
        ${openQuestions
          .map((q, idx) => {
            const pTone = q.priority === 'P0' ? 'rose' : 'slate';
            const pLabel = q.priority === 'P0' ? 'P0 • Must-Answer' : 'P1 • Good-to-Know';
            const rTone = riskClass(q.risk_type);
            const answerHtml = q.inline_answer?.trim()
              ? `<div class="answer-note"><span class="note-label">Client Answer</span><span class="note-text">${escapeHtml(maybeRestore(q.inline_answer.trim()))}</span></div>`
              : '';
            return `
              <article class="question-card">
                <div class="question-top">
                  <span class="q-index">${String(idx + 1).padStart(2, '0')}</span>
                  <div class="question-badges">
                    <span class="pill pill-${pTone}">${escapeHtml(pLabel)}</span>
                    <span class="pill pill-${rTone}">${escapeHtml(q.risk_type)} Risk</span>
                  </div>
                </div>
                <p class="question-text">${escapeHtml(maybeRestore(q.question))}</p>
                ${q.reason ? `<p class="question-reason">${escapeHtml(maybeRestore(q.reason))}</p>` : ''}
                ${answerHtml}
              </article>
            `;
          })
          .join('')}
      </div>`,
    });
  }

  const proofHtml =
    proof.length === 0
      ? '<p class="empty-note">No verified source quotes recorded.</p>'
      : `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width: 24%;">Category</th>
                <th style="width: 54%;">Verified Quote</th>
                <th style="width: 22%;">Source</th>
              </tr>
            </thead>
            <tbody>
              ${proof
                .map(
                  (e) => `
                    <tr>
                      <td><span class="cat-tag">${escapeHtml(e.category)}</span></td>
                      <td class="quote-cell">&ldquo;${escapeHtml(maybeRestore(e.quote))}&rdquo;</td>
                      <td class="src-cell">${escapeHtml(e.sourceLabel)}</td>
                    </tr>
                  `,
                )
                .join('')}
            </tbody>
          </table>
        </div>`;

  orderedSections.push({
    title: 'Proof Trail Appendix',
    meta: `${proof.length} verified`,
    bodyHtml: proofHtml,
  });

  if (scopeLock.locked) {
    orderedSections.push({
      title: 'Scope Lock Certificate & Sign-Off',
      meta: 'Approval Record',
      bodyHtml: `<div class="cert-box">
        <div class="cert-meta">
          <span><strong>Lock Hash:</strong> <span class="cert-hash">${escapeHtml(scopeLock.lockHash ?? 'LOCAL-LOCK')}</span></span>
          ${
            scopeLock.lockHash && scopeLock.lockedAt
              ? `<span><strong>Locked At:</strong> ${escapeHtml(scopeLock.lockedAt)}</span>`
              : ''
          }
        </div>
        <div class="sig-grid">
          <div class="sig-col">
            <div class="sig-role">Client Approval</div>
            <div>Name / Signature / Date</div>
          </div>
          <div class="sig-col">
            <div class="sig-role">Builder / Agency Confirmation</div>
            <div>Name / Signature / Date</div>
          </div>
        </div>
      </div>`,
    });
  }

  const sectionsHtml = orderedSections
    .map(
      (sec, idx) => `<section class="doc-section">
        ${sectionHeader(String(idx + 1).padStart(2, '0'), sec.title, sec.meta)}
        ${sec.bodyHtml}
      </section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(docTitle)} — BriefReady</title>
  <style>
    :root {
      --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

      --canvas: #f1f5f9;
      --paper: #ffffff;
      --surface-subtle: #f8fafc;
      --surface-pill: #f1f5f9;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;

      --ink: #0f172a;
      --ink-secondary: #334155;
      --ink-muted: #64748b;
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      padding: 24px 16px 48px;
      font-family: var(--font-sans);
      background: var(--canvas);
      color: var(--ink);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }

    .toolbar {
      max-width: 860px;
      margin: 0 auto 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 14px;
      background: var(--paper);
      border: 1px solid var(--border);
      border-radius: 10px;
      font-size: 12px;
      color: var(--ink-muted);
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 500;
      color: var(--ink-secondary);
    }

    .toolbar-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background: var(--ink);
    }

    .print-btn {
      appearance: none;
      border: 1px solid var(--ink);
      background: var(--ink);
      color: #ffffff;
      font-family: var(--font-sans);
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 999px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: opacity 150ms ease;
    }

    .print-btn:hover { opacity: 0.9; }

    .sheet {
      max-width: 860px;
      margin: 0 auto;
      background: var(--paper);
      border: 1px solid var(--border);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03);
    }

    .accent-bar {
      height: 3px;
      background: var(--ink);
    }

    .masthead {
      background: var(--paper);
      color: var(--ink);
      padding: 28px 32px 24px;
      border-bottom: 1px solid var(--border);
    }

    .masthead-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .brand-icon {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: var(--surface-pill);
      border: 1px solid var(--border-strong);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--ink);
      flex-shrink: 0;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }

    .brand-name {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--ink);
    }

    .brand-eyebrow {
      font-family: var(--font-mono);
      font-size: 9.5px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--ink-muted);
      margin-top: 2px;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.01em;
      white-space: nowrap;
    }

    .status-emerald {
      background: var(--ink);
      color: #ffffff;
      border: 1px solid var(--ink);
    }

    .status-amber {
      background: var(--surface-pill);
      color: var(--ink-secondary);
      border: 1px solid var(--border-strong);
    }

    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: currentColor;
    }

    h1 {
      margin: 0 0 6px;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
      color: var(--ink);
    }

    .masthead-sub {
      margin: 0;
      font-size: 12.5px;
      color: var(--ink-muted);
    }

    .kpi-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 28px;
      margin-top: 20px;
      padding: 14px 16px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-radius: 8px;
    }

    .kpi {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .kpi-label {
      font-family: var(--font-mono);
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: var(--ink-muted);
    }

    .kpi-val {
      font-family: var(--font-mono);
      font-size: 15px;
      font-weight: 600;
      color: var(--ink);
      font-variant-numeric: tabular-nums;
    }

    .content {
      padding: 28px 32px 24px;
    }

    .doc-section {
      margin-bottom: 28px;
    }

    .doc-section:last-child {
      margin-bottom: 0;
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 8px;
      margin-bottom: 14px;
      border-bottom: 1.5px solid var(--border);
      break-after: avoid;
      page-break-after: avoid;
    }

    .section-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .section-num {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      color: var(--ink-muted);
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      padding: 2px 6px;
      border-radius: 5px;
    }

    h2 {
      margin: 0;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ink);
    }

    .section-meta {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-muted);
      white-space: nowrap;
    }

    .fields-grid, .stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .field-card {
      background: var(--paper);
      border: 1px solid var(--border);
      border-left: 3px solid var(--ink);
      border-radius: 8px;
      padding: 13px 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .accent-emerald, .accent-violet { border-left-color: var(--ink); }
    .accent-slate { border-left-color: var(--border-strong); }

    .field-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 6px;
    }

    .field-label {
      font-size: 12.5px;
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.01em;
    }

    .field-val {
      margin: 0;
      font-size: 13.5px;
      color: var(--ink-secondary);
      white-space: pre-wrap;
      line-height: 1.55;
    }

    .field-val.is-tbc {
      color: var(--ink-muted);
      font-style: italic;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 600;
      line-height: 1.4;
      white-space: nowrap;
      border: 1px solid var(--border-strong);
      background: var(--surface-pill);
      color: var(--ink-secondary);
    }

    .pill-dot {
      width: 5px;
      height: 5px;
      border-radius: 999px;
      background: currentColor;
      flex-shrink: 0;
    }

    .pill-emerald,
    .pill-violet,
    .pill-amber,
    .pill-sky,
    .pill-slate {
      background: var(--surface-pill);
      color: var(--ink-secondary);
      border-color: var(--border-strong);
    }

    .pill-rose {
      background: var(--ink);
      color: #ffffff;
      border-color: var(--ink);
    }

    .quote-block {
      margin: 9px 0 0;
      padding: 7px 11px;
      background: var(--surface-subtle);
      border-left: 2.5px solid var(--border-strong);
      border-radius: 0 6px 6px 0;
      color: var(--ink-secondary);
      font-size: 12px;
      line-height: 1.45;
    }

    .quote-block p {
      margin: 0;
      font-style: italic;
    }

    .quote-src {
      display: block;
      margin-top: 3px;
      font-style: normal;
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--ink-muted);
    }

    .builder-note, .answer-note {
      margin-top: 9px;
      padding: 7px 10px;
      border-radius: 6px;
      font-size: 12px;
      line-height: 1.45;
      display: flex;
      gap: 8px;
      align-items: baseline;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-left: 3px solid var(--ink);
      color: var(--ink-secondary);
    }

    .note-label {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--ink);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .note-text {
      color: inherit;
    }

    .checklist {
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
    }

    .check-row {
      display: flex;
      align-items: flex-start;
      gap: 11px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .check-row:last-child {
      border-bottom: none;
    }

    .check-box {
      width: 16px;
      height: 16px;
      border-radius: 4px;
      border: 1.5px solid var(--border-strong);
      background: var(--paper);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 2px;
      flex-shrink: 0;
      color: #ffffff;
    }

    .check-box.is-checked {
      background: var(--ink);
      border-color: var(--ink);
    }

    .check-body {
      flex: 1;
      min-width: 0;
    }

    .check-item {
      font-size: 13px;
      font-weight: 500;
      color: var(--ink);
    }

    .check-meta {
      margin-top: 2px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--ink-muted);
    }

    .callout-amber {
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      border-left: 3px solid var(--ink);
      border-radius: 8px;
      padding: 12px 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .callout-amber ul {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      color: var(--ink-secondary);
    }

    .callout-amber li {
      margin-bottom: 4px;
    }

    .callout-amber li:last-child {
      margin-bottom: 0;
    }

    .question-card {
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 15px;
      background: var(--paper);
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .question-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }

    .q-index {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      color: var(--ink-muted);
    }

    .question-badges {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .question-text {
      margin: 0;
      font-size: 13px;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.45;
    }

    .question-reason {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--ink-muted);
    }

    .table-wrap {
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }

    thead {
      display: table-header-group;
    }

    th {
      background: var(--surface-subtle);
      color: var(--ink-secondary);
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      text-align: left;
      padding: 9px 12px;
      border-bottom: 1px solid var(--border);
    }

    td {
      padding: 9px 12px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
      line-height: 1.45;
    }

    tbody tr:nth-child(even) {
      background: var(--surface-subtle);
    }

    tbody tr:last-child td {
      border-bottom: none;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .cat-tag {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      color: var(--ink-secondary);
      background: var(--slate-bg);
      padding: 2px 7px;
      border-radius: 5px;
    }

    .quote-cell {
      color: var(--ink);
      font-style: italic;
    }

    .src-cell {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-muted);
    }

    .empty-note {
      margin: 0;
      padding: 12px 14px;
      font-size: 12.5px;
      color: var(--ink-muted);
      font-style: italic;
      background: var(--surface-subtle);
      border: 1px dashed var(--border-strong);
      border-radius: 8px;
    }

    footer {
      padding: 14px 32px;
      background: var(--surface-subtle);
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 11px;
      color: var(--ink-muted);
    }

    .footer-brand {
      font-weight: 600;
      color: var(--ink-secondary);
    }

    @page {
      size: A4;
      margin: 0;
    }

    @media print {
      body {
        background: #ffffff;
        padding: 0;
      }

      .no-print {
        display: none !important;
      }

      .sheet {
        max-width: none;
        border: none;
        border-radius: 0;
        box-shadow: none;
        padding: 14mm 16mm;
      }

      .masthead {
        padding: 0 0 18px;
        background: transparent;
      }

      .content {
        padding: 20px 0 12px;
      }

      .field-card,
      .check-row,
      .question-card,
      .cert-box,
      tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      footer {
        padding: 12px 0 0;
        background: transparent;
      }

      .table-wrap {
        overflow: visible;
      }
    }

    .cert-box {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #f8fafc;
      padding: 18px 20px;
    }

    .cert-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 16px;
      font-size: 12px;
      color: var(--ink-secondary);
    }

    .cert-hash {
      font-family: var(--font-mono);
      font-weight: 700;
      color: #065f46;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      padding: 2px 8px;
      border-radius: 6px;
    }

    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 10px;
    }

    .sig-col {
      border-top: 1px solid #94a3b8;
      padding-top: 8px;
      font-size: 11px;
      color: var(--ink-muted);
    }

    .sig-role {
      font-weight: 600;
      color: var(--ink);
      margin-bottom: 4px;
    }

    @media (max-width: 600px) {
      .masthead, .content, footer {
        padding-left: 18px;
        padding-right: 18px;
      }
      h1 { font-size: 21px; }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-left">
      <span class="toolbar-dot" aria-hidden="true"></span>
      <span>BriefReady Client-Ready Export · 100% local</span>
    </div>
    <button type="button" class="print-btn" onclick="window.print()">
      Print / Save as PDF
    </button>
  </div>

  <main class="sheet">
    <div class="accent-bar"></div>

    <header class="masthead">
      <div class="masthead-top">
        <div class="brand">
          <div class="brand-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <path d="m9 15 2 2 4-4"/>
            </svg>
          </div>
          <div class="brand-text">
            <span class="brand-name">BriefReady</span>
            <span class="brand-eyebrow">Project Scope Brief</span>
          </div>
        </div>
        <span class="status-badge status-${statusTone}">
          <span class="status-dot" aria-hidden="true"></span>
          ${escapeHtml(statusText)}
        </span>
      </div>

      <h1>${escapeHtml(docTitle)}</h1>
      <p class="masthead-sub">Structured scope brief with verified source-quote proof trail — generated client-side.</p>

      <div class="kpi-strip">
        <div class="kpi">
          <span class="kpi-label">Deliverables</span>
          <span class="kpi-val">${confirmedDeliverables} / ${deliverables.length} confirmed</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Verified Quotes</span>
          <span class="kpi-val">${proof.length}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Open Questions</span>
          <span class="kpi-val">${openQuestions.length}</span>
        </div>
        ${
          resolvedList.length > 0
            ? `<div class="kpi">
                <span class="kpi-label">Resolved</span>
                <span class="kpi-val">${resolvedList.length}</span>
              </div>`
            : ''
        }
      </div>
    </header>

    <div class="content">
      ${sectionsHtml}
    </div>

    <footer>
      <span><span class="footer-brand">BriefReady</span> · Verified quotes linked to exact source wording</span>
      <span>Zero server storage</span>
    </footer>
  </main>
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
  const fileBaseName = getExportFileBaseName(input.fields);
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
  doc.title = fileBaseName;

  const win = iframe.contentWindow;
  window.setTimeout(() => {
    const previousTitle = document.title;
    let restored = false;
    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
    };

    try {
      document.title = fileBaseName;
      win.addEventListener?.('afterprint', restoreTitle, { once: true });
      window.addEventListener?.('afterprint', restoreTitle, { once: true });
      win.focus();
      win.print();
    } finally {
      window.setTimeout(() => {
        restoreTitle();
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 150);

  return true;
}

// ---------------------------------------------------------------------------
// Phase 3: Expanded Exports (CSV, ICS, Word .doc, JSON Backup, Change Order)
// ---------------------------------------------------------------------------

function csvCell(value: string): string {
  const safe = (value ?? '').replace(/\r?\n/g, ' ');
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatDeliverablesCsv(deliverables: EditableDeliverable[]): string {
  const rows = [['Item', 'Status', 'Authorship', 'Source Label', 'Source Quote'].map(csvCell).join(',')];
  for (const d of deliverables) {
    const authorship = d.is_builder_added ? 'Builder-Added' : d.status;
    rows.push(
      [d.item, d.status, authorship, d.source_label ?? '', d.quote ?? '']
        .map(csvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

export function formatMilestonesIcs(
  title: string,
  timelineValue: string,
  deliverables: EditableDeliverable[],
): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const baseDate = new Date();
  const formatDay = (d: Date) =>
    `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BriefReady//Scope Milestones//EN',
    'CALSCALE:GREGORIAN',
  ];

  const items = deliverables.length > 0 ? deliverables : [{ id: 'kickoff', item: `Kickoff: ${title}` }];
  items.slice(0, 12).forEach((d, idx) => {
    const start = new Date(baseDate.getTime() + (idx + 1) * 7 * 86400000);
    const end = new Date(start.getTime() + 86400000);
    const desc = timelineValue && timelineValue !== 'To be confirmed' ? timelineValue : 'Milestone from BriefReady';
    lines.push(
      'BEGIN:VEVENT',
      `UID:${d.id || idx}-${nowStamp}@briefready.local`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${formatDay(start)}`,
      `DTEND;VALUE=DATE:${formatDay(end)}`,
      `SUMMARY:${title} — ${d.item.replace(/[\r\n,]/g, ' ')}`,
      `DESCRIPTION:${desc.replace(/[\r\n]/g, ' ')}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportBriefWordDoc(input: ExportBundleInput): void {
  const filename = `${getExportFileBaseName(input.fields)}.doc`;
  const html = formatClientReadyHtml(input).replace(
    '<html lang="en">',
    '<html xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">',
  );
  downloadTextFile(html, filename, 'application/msword;charset=utf-8');
}

export function serializeWorkspaceJson(workspace: unknown): string {
  return JSON.stringify({ format: 'briefready-session-v1', exportedAt: new Date().toISOString(), workspace }, null, 2);
}

export function parseWorkspaceJson<T = unknown>(raw: string): T | null {
  try {
    const parsed = JSON.parse(raw) as { workspace?: T; result?: unknown; briefFields?: unknown };
    const candidate = (parsed && parsed.workspace ? parsed.workspace : parsed) as Record<string, unknown>;
    if (candidate && typeof candidate === 'object' && 'result' in candidate && 'briefFields' in candidate) {
      return candidate as unknown as T;
    }
    return null;
  } catch {
    return null;
  }
}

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
  const html = formatChangeOrderHtml(input);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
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
