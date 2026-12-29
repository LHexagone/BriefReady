import {
  buildProofTrail,
  createPiiRestorer,
  resolveDocumentTitle,
  type ExportBundleInput,
} from './shared';

export function formatClientReadyMarkdown(input: ExportBundleInput): string {
  const {
    data,
    fields,
    deliverables,
    questions,
    resolvedTensions,
    resolvedVagueTerms = {},
    scopeLock,
    exclusions = [],
    unmaskPii = false,
    piiReplacements = [],
  } = input;
  const maybeRestore = createPiiRestorer(unmaskPii, piiReplacements);
  const docTitle = resolveDocumentTitle(fields, maybeRestore, 'Project Brief');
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
    const brPrefix = d.br_id ? `[${d.br_id}] ` : '';
    lines.push(`- ${marker} ${brPrefix}${maybeRestore(d.item)} (${tag})`);
    if (d.acceptance_criteria) {
      lines.push(`  - *Acceptance:* ${maybeRestore(d.acceptance_criteria)}`);
    }
  }
  lines.push('');

  if (exclusions.length > 0) {
    lines.push(`## ${nextNum()}. Explicit Exclusions (Out of Scope)`);
    for (const ex of exclusions) {
      lines.push(`- ${maybeRestore(ex)}`);
    }
    lines.push('');
  }

  const vagueResolutions = Object.values(resolvedVagueTerms);
  if (vagueResolutions.length > 0) {
    lines.push(`## ${nextNum()}. Clarified Vague Terms (Provenance Log)`);
    lines.push('_Post-review clarifications recorded separately from original verbatim client quotes._');
    lines.push('');
    for (const vr of vagueResolutions) {
      lines.push(`- **"${maybeRestore(vr.term)}"** → ${maybeRestore(vr.chosen_definition)} _(${vr.provenance})_`);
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
