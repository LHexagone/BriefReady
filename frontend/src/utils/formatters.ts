import { SAMPLE_MESSAGES } from '../data/samples';
import type {
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
  RiskType,
} from '../types/brief';

export function resolveProjectTitle(
  briefFields: EditableBriefField[],
  activeSampleId?: string | null,
): string {
  const titleField = briefFields.find((f) => f.key === 'project_title');
  if (titleField && titleField.value && titleField.value !== 'To be confirmed') {
    return titleField.value;
  }
  if (activeSampleId) {
    const sample = SAMPLE_MESSAGES.find((s) => s.id === activeSampleId);
    if (sample) return sample.label;
  }
  const objField = briefFields.find((f) => f.key === 'objective');
  if (objField && objField.value && objField.value !== 'To be confirmed') {
    return objField.value.slice(0, 60);
  }
  return 'Project Scope Brief';
}

export type QuestionResolutionEvent =
  | {
      kind: 'tension';
      riskType?: RiskType;
      title: string;
      summary: string;
      quote: string;
      source: string;
    }
  | {
      kind: 'field';
      fieldKey: string;
      fieldLabel: string;
      quote: string;
      source: string;
    }
  | {
      kind: 'deliverable';
      item: string;
      quote: string;
      source: string;
    }
  | {
      kind: 'inline_answers';
      source: string;
    };

const STOPWORDS = new Set([
  'with',
  'from',
  'that',
  'this',
  'have',
  'will',
  'your',
  'what',
  'when',
  'which',
  'final',
  'setup',
  'needs',
  'need',
  'about',
  'could',
  'would',
  'should',
  'please',
  'their',
  'there',
  'into',
  'before',
  'after',
]);

function significantKeywords(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return Array.from(new Set(words.filter((w) => w.length >= 4 && !STOPWORDS.has(w))));
}

function questionMatchesKeywords(q: EditableQuestion, keywords: string[]): boolean {
  if (keywords.length === 0) return false;
  const hay = `${q.question} ${q.reason}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

function questionMatchesField(q: EditableQuestion, fieldKey: string): boolean {
  const hay = `${q.question} ${q.reason}`;
  switch (fieldKey) {
    case 'timeline':
      return (
        q.risk_type === 'Timeline' ||
        /timeline|deadline|launch|date|week|schedule|urgent|asap|quickly/i.test(hay)
      );
    case 'confirmed_scope':
      return (
        q.risk_type === 'Scope' ||
        /scope|page|feature|deliverable|phase|revision|acceptance|done|sign[- ]?off|mvp/i.test(hay)
      );
    case 'objective':
    case 'definition_of_done':
      return /scope|page|feature|deliverable|phase|revision|acceptance|done|sign[- ]?off|mvp/i.test(
        hay,
      );
    case 'constraints_and_budget':
      return /budget|cost|price|payment|constraint|limit|fixed|ceiling/i.test(hay);
    case 'content_and_responsibilities':
      return (
        q.risk_type === 'Ownership' ||
        /copy|content|image|photo|logo|asset|domain|hosting|owner|provide|supply/i.test(hay)
      );
    default:
      return false;
  }
}

export function resolveMatchingQuestions(
  questions: EditableQuestion[],
  event: QuestionResolutionEvent,
): EditableQuestion[] {
  if (event.kind === 'inline_answers') {
    return questions.map((q) => {
      if (q.resolved) return q;
      const ans = (q.inline_answer ?? '').trim();
      if (!ans) return q;
      return {
        ...q,
        resolved: true,
        selected: false,
        resolved_quote: ans,
        resolved_source: event.source,
      };
    });
  }

  const openCountByRisk = new Map<string, number>();
  for (const q of questions) {
    if (!q.resolved) {
      openCountByRisk.set(q.risk_type, (openCountByRisk.get(q.risk_type) ?? 0) + 1);
    }
  }

  return questions.map((q) => {
    if (q.resolved) return q;

    let matches = false;
    if (event.kind === 'tension') {
      const kws = significantKeywords(`${event.title} ${event.summary} ${event.quote}`);
      const isSoleOpen = Boolean(event.riskType && openCountByRisk.get(event.riskType) === 1 && q.risk_type === event.riskType);
      matches = questionMatchesKeywords(q, kws) || isSoleOpen;
    } else if (event.kind === 'field') {
      const kws = significantKeywords(`${event.fieldLabel} ${event.quote}`);
      matches = questionMatchesKeywords(q, kws) || (questionMatchesField(q, event.fieldKey) && (openCountByRisk.get(q.risk_type) ?? 0) <= 1);
    } else if (event.kind === 'deliverable') {
      matches = questionMatchesKeywords(q, significantKeywords(event.item));
    }

    if (!matches) return q;

    return {
      ...q,
      resolved: true,
      selected: false,
      resolved_quote: event.quote,
      resolved_source: event.source,
    };
  });
}

export function formatBriefMarkdown(
  fields: EditableBriefField[],
  deliverables: EditableDeliverable[],
  exclusions: string[] = [],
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
    const phaseTag = d.phase ? ` [${d.phase}]` : '';
    lines.push(`- ${marker} ${d.item}${phaseTag} (${tag})`);
  }

  if (exclusions.length > 0) {
    lines.push('');
    lines.push('## Explicit Exclusions (Out of Scope)');
    for (const ex of exclusions) {
      lines.push(`- ${ex}`);
    }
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
    const phaseTag = d.phase ? ` [${d.phase}]` : '';
    lines.push(`- ${d.item}${phaseTag} [${tag}]`);
  }

  return lines.join('\n').trim();
}

export type MessageTone = 'friendly' | 'direct' | 'formal';

export function formatQuestionsEmail(
  questions: EditableQuestion[],
  tone: MessageTone = 'friendly',
): string {
  const selected = questions.filter((q) => q.selected && !q.resolved);
  if (selected.length === 0) return '';

  const p0 = selected.filter((q) => q.priority === 'P0');
  const p1 = selected.filter((q) => q.priority === 'P1');

  const lines: string[] = [];

  if (tone === 'direct') {
    lines.push('Hi,');
    lines.push('');
    lines.push('Before we lock scope and begin, please confirm the following items:');
    lines.push('');
  } else if (tone === 'formal') {
    lines.push('Hello,');
    lines.push('');
    lines.push(
      'Thank you for sharing your project brief. To finalize the scope, timeline, and quotation accurately, please provide clarification on the items below:',
    );
    lines.push('');
  } else {
    lines.push('Hi,');
    lines.push('');
    lines.push(
      'Thanks for sharing your project details! Before I put together a clear quote and timeline, could you help clarify a few quick points?',
    );
    lines.push('');
  }

  if (p0.length > 0) {
    lines.push(
      tone === 'formal'
        ? 'Required prior to project kickoff (P0):'
        : tone === 'direct'
          ? 'Must-answer (P0):'
          : 'Needed to finalize scope & timeline:',
    );
    p0.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
  }

  if (p1.length > 0) {
    lines.push(
      tone === 'formal'
        ? 'Additional clarifications (P1):'
        : tone === 'direct'
          ? 'Good to confirm (P1):'
          : 'Helpful to confirm before final handoff:',
    );
    p1.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
  }

  if (tone === 'direct') {
    lines.push('Reply inline and I will update the locked brief right away.');
    lines.push('');
    lines.push('Thanks,');
  } else if (tone === 'formal') {
    lines.push(
      'Upon receipt of your responses, I will issue the updated project brief and final quotation for your approval.',
    );
    lines.push('');
    lines.push('Kind regards,');
  } else {
    lines.push('Once you confirm these, I will send back an updated brief and quote.');
    lines.push('');
    lines.push('Best,');
  }

  return lines.join('\n');
}

export function formatQuestionsChat(
  questions: EditableQuestion[],
  tone: MessageTone = 'friendly',
): string {
  const selected = questions.filter((q) => q.selected && !q.resolved);
  if (selected.length === 0) return '';

  const lines: string[] = [];
  if (tone === 'direct') {
    lines.push('Quick clarifications needed before we lock scope:');
    lines.push('');
  } else if (tone === 'formal') {
    lines.push('Hello — thank you for sharing the details. Could you please confirm:');
    lines.push('');
  } else {
    lines.push('Hey! Thanks for reaching out. Quick questions so I can give you an accurate quote:');
    lines.push('');
  }

  selected.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q.question}`);
  });

  lines.push('');
  lines.push('Once confirmed, I will send over the finalized brief & timeline!');
  return lines.join('\n');
}

export function formatQuestionsSlack(
  questions: EditableQuestion[],
  tone: MessageTone = 'friendly',
): string {
  const selected = questions.filter((q) => q.selected && !q.resolved);
  if (selected.length === 0) return '';

  const p0 = selected.filter((q) => q.priority === 'P0');
  const p1 = selected.filter((q) => q.priority === 'P1');
  const lines: string[] = [];

  if (tone === 'direct') {
    lines.push('*Quick clarifications needed before we lock scope:*');
  } else if (tone === 'formal') {
    lines.push('*Hello — please confirm the following items to finalize the brief:*');
  } else {
    lines.push('*Hey! A few quick questions so we can lock scope & timeline:*');
  }

  if (p0.length > 0) {
    lines.push('');
    lines.push('*P0 — Must Confirm*');
    p0.forEach((q, idx) => {
      lines.push(`• ${idx + 1}. ${q.question}`);
    });
  }

  if (p1.length > 0) {
    lines.push('');
    lines.push('*P1 — Good to Confirm*');
    p1.forEach((q, idx) => {
      lines.push(`• ${idx + 1}. ${q.question}`);
    });
  }

  lines.push('');
  lines.push('_Reply in thread and I will update the brief right away._');
  return lines.join('\n');
}
