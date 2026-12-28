import { describe, expect, it } from 'vitest';
import { computeScopeLockHash, formatClientReadyHtml, formatClientReadyMarkdown } from '../exporters';
import { formatQuestionsChat, formatQuestionsEmail } from '../formatters';
import { maskPII, restorePII } from '../piiMasker';
import type { EditableBriefField, EditableDeliverable, EditableQuestion } from '../../types/brief';

const sampleFields: EditableBriefField[] = [
  {
    key: 'project_title',
    label: 'Project Title',
    value: 'Bakery Website in [REDACTED LOCATION]',
    authorship: 'Client-Stated',
    supporting_quotes: [],
    builder_notes: '',
    original_value: 'Bakery Website in [REDACTED LOCATION]',
    original_authorship: 'Client-Stated',
  },
];

const sampleDeliverables: EditableDeliverable[] = [
  {
    id: 'd1',
    item: 'Home page',
    status: 'Confirmed',
    quote: 'Home page',
    start_index: 0,
    end_index: 9,
  },
];

const sampleQuestions: EditableQuestion[] = [
  {
    id: 'q1',
    priority: 'P0',
    question: 'What is the launch deadline?',
    reason: 'No date stated',
    risk_type: 'Timeline',
    selected: true,
  },
];

describe('Phase 1 upgrades', () => {
  it('masks and restores PII locally without leaving redacted tokens', () => {
    const raw = 'Hi Sarah, reach me at maya@example.com or 555-123-4567. Our shop in Bengaluru.';
    const res = maskPII(raw);
    expect(res.maskedText).toContain('[REDACTED EMAIL]');
    expect(res.maskedText).toContain('[REDACTED PHONE]');
    expect(res.maskedText).toContain('[REDACTED LOCATION]');
    expect(restorePII(res.maskedText, res.replacements)).toContain('maya@example.com');
    expect(restorePII(res.maskedText, res.replacements)).toContain('555-123-4567');
    expect(restorePII(res.maskedText, res.replacements)).toContain('Bengaluru');
  });

  it('numbers HTML export sections strictly sequentially and includes Scope Lock Certificate', () => {
    const html = formatClientReadyHtml({
      data: null,
      fields: sampleFields,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: {
        locked: true,
        lockedAt: '2026-12-28T17:30:00Z',
        acknowledgedAssumptions: ['Hosting TBD'],
        lockHash: 'A1B2C3D4E5F67890',
      },
      exclusions: ['Mobile app excluded'],
    });

    const nums = Array.from(html.matchAll(/<span class="section-num">(\d+)<\/span>/g)).map(
      (m) => m[1],
    );
    expect(nums).toEqual(['01', '02', '03', '04', '05', '06', '07']);
    expect(html).toContain('A1B2C3D4E5F67890');
    expect(html).toContain('@page');
    expect(html).toContain('margin: 0;');
  });

  it('unmasks PII in Markdown export only when unmaskPii is true', () => {
    const masked = maskPII('Our shop in Bengaluru.');
    const mdMasked = formatClientReadyMarkdown({
      data: null,
      fields: sampleFields,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      unmaskPii: false,
      piiReplacements: masked.replacements,
    });
    expect(mdMasked).toContain('[REDACTED LOCATION]');

    const mdUnmasked = formatClientReadyMarkdown({
      data: null,
      fields: sampleFields,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      unmaskPii: true,
      piiReplacements: masked.replacements,
    });
    expect(mdUnmasked).toContain('Bakery Website in Bengaluru');
  });

  it('computes a deterministic scope lock hash', async () => {
    const h1 = await computeScopeLockHash({
      title: 'Test',
      lockedAt: '2026-12-28T00:00:00Z',
      fields: sampleFields,
      deliverables: sampleDeliverables,
      assumptions: [],
    });
    const h2 = await computeScopeLockHash({
      title: 'Test',
      lockedAt: '2026-12-28T00:00:00Z',
      fields: sampleFields,
      deliverables: sampleDeliverables,
      assumptions: [],
    });
    expect(h1).toBe(h2);
    expect(h1.length).toBeGreaterThanOrEqual(8);
  });

  it('formats follow-up email and chat messages across all 3 tones', () => {
    expect(formatQuestionsEmail(sampleQuestions, 'friendly')).toContain('Thanks for sharing');
    expect(formatQuestionsEmail(sampleQuestions, 'direct')).toContain('Must-answer (P0)');
    expect(formatQuestionsEmail(sampleQuestions, 'formal')).toContain('Kind regards');
    expect(formatQuestionsChat(sampleQuestions, 'direct')).toContain('Quick clarifications');
  });
});
