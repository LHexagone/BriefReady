import type {
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
} from '../types/brief';

export function formatBriefMarkdown(
  fields: EditableBriefField[],
  deliverables: EditableDeliverable[],
): string {
  const lines: string[] = ['# Project Brief (Draft)', ''];

  for (const field of fields) {
    lines.push(`## ${field.label} [${field.authorship}]`);
    lines.push(field.value);
    if (field.supporting_quotes.length > 0) {
      lines.push('');
      for (const q of field.supporting_quotes) {
        lines.push(`> "${q.quote}"`);
      }
    }
    if (field.builder_notes.trim()) {
      lines.push('');
      lines.push(`*Builder Note:* ${field.builder_notes.trim()}`);
    }
    lines.push('');
  }

  lines.push('## Deliverables Checklist');
  for (const d of deliverables) {
    const marker = d.status === 'Confirmed' ? '[x]' : '[ ]';
    const tag = d.is_builder_added ? 'Builder-Added' : d.status;
    lines.push(`- ${marker} ${d.item} (${tag})`);
  }

  return lines.join('\n').trim();
}

export function formatBriefPlainText(
  fields: EditableBriefField[],
  deliverables: EditableDeliverable[],
): string {
  const lines: string[] = ['PROJECT BRIEF (DRAFT)', '=====================', ''];

  for (const field of fields) {
    lines.push(`${field.label.toUpperCase()} (${field.authorship})`);
    lines.push(field.value);
    if (field.builder_notes.trim()) {
      lines.push(`Builder Note: ${field.builder_notes.trim()}`);
    }
    lines.push('');
  }

  lines.push('DELIVERABLES CHECKLIST');
  for (const d of deliverables) {
    const tag = d.is_builder_added ? 'Builder-Added' : d.status;
    lines.push(`- ${d.item} [${tag}]`);
  }

  return lines.join('\n').trim();
}

export function formatQuestionsEmail(questions: EditableQuestion[]): string {
  const selected = questions.filter((q) => q.selected);
  if (selected.length === 0) return '';

  const p0 = selected.filter((q) => q.priority === 'P0');
  const p1 = selected.filter((q) => q.priority === 'P1');

  const lines: string[] = [
    'Hi,',
    '',
    'Thanks for sharing your project details! Before I put together a clear quote and timeline, could you help clarify a few quick points?',
    '',
  ];

  if (p0.length > 0) {
    lines.push('Needed to finalize scope & timeline:');
    p0.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
  }

  if (p1.length > 0) {
    lines.push('Helpful to confirm before final handoff:');
    p1.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
  }

  lines.push('Once you confirm these, I will send back an updated brief and quote.');
  lines.push('');
  lines.push('Best,');

  return lines.join('\n');
}

export function formatQuestionsChat(questions: EditableQuestion[]): string {
  const selected = questions.filter((q) => q.selected);
  if (selected.length === 0) return '';

  const lines: string[] = [
    'Hey! Thanks for reaching out. Quick questions so I can give you an accurate quote:',
    '',
  ];

  selected.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
  });

  lines.push('');
  lines.push('Once confirmed, I will send over the finalized brief & timeline!');
  return lines.join('\n');
}
