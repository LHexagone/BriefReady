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
    changeOrders = [],
    calculatedTimeline,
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
    const phaseTag = d.phase ? ` · ${d.phase}` : '';
    const brPrefix = d.br_id ? `[${d.br_id}] ` : '';
    lines.push(`- ${marker} ${brPrefix}${maybeRestore(d.item)} (${tag}${phaseTag})`);
    if (d.acceptance_criteria) {
      lines.push(`  - *Acceptance:* ${maybeRestore(d.acceptance_criteria)}`);
    }
  }
  lines.push('');

  if (calculatedTimeline) {
    lines.push(`## ${nextNum()}. Calculated Delivery Schedule`);
    lines.push(
      `- **Window:** ${calculatedTimeline.startDate} → ${calculatedTimeline.estimatedEndDate} (${calculatedTimeline.totalWorkingDays} working days / ${calculatedTimeline.totalCalendarDays} calendar days)`,
    );
    lines.push(`- **Estimated Effort:** ${calculatedTimeline.totalHours} hrs (incl. ${calculatedTimeline.bufferDays} buffer day(s))`);
    lines.push('');
  }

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
      const safeCat = entry.category.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      const safeQ = maybeRestore(entry.quote).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      const safeS = entry.sourceLabel.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      lines.push(`| ${safeCat} | "${safeQ}" | ${safeS} |`);
    }
  }

  if (changeOrders.length > 0) {
    lines.push(`## ${nextNum()}. Logged Change Orders (v1 → v2)`);
    for (const co of changeOrders) {
      lines.push(
        `- **${maybeRestore(co.summary)}** (${co.costDelta} · ${co.timelineDelta} · ref v1 \`#${co.v1LockHash.slice(0, 8)}\`): "${maybeRestore(co.newRequestText)}"`,
      );
    }
    lines.push('');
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
      ...(scopeLock.clientApproval
        ? [
            `- **Client Sign-Off:** ${scopeLock.clientApproval.approvedBy}${scopeLock.clientApproval.approvedEmail ? ` (${scopeLock.clientApproval.approvedEmail})` : ''} on ${scopeLock.clientApproval.approvedAt} · Receipt \`#${scopeLock.clientApproval.receiptHash.slice(0, 8)}\``,
          ]
        : []),
      '',
      '| Role | Name | Signature | Date |',
      '| --- | --- | --- | --- |',
      `| Client | ${scopeLock.clientApproval ? scopeLock.clientApproval.approvedBy : '__________________'} | ${scopeLock.clientApproval ? `Signed (#${scopeLock.clientApproval.receiptHash.slice(0, 8)})` : '__________________'} | ${scopeLock.clientApproval ? scopeLock.clientApproval.approvedAt.slice(0, 10) : '__________'} |`,
      '| Builder | __________________ | __________________ | __________ |',
    );
  }

  return lines.join('\n').trim();
}
