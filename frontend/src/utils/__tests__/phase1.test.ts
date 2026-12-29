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
    expect(res.maskedText).toContain('[REDACTED EMAIL #1]');
    expect(res.maskedText).toContain('[REDACTED PHONE #1]');
    expect(res.maskedText).toContain('[REDACTED LOCATION #1]');
    expect(restorePII(res.maskedText, res.replacements)).toContain('maya@example.com');
    expect(restorePII(res.maskedText, res.replacements)).toContain('555-123-4567');
    expect(restorePII(res.maskedText, res.replacements)).toContain('Bengaluru');
    // Idempotency check
    const second = maskPII(res.maskedText);
    expect(second.maskedText).toBe(res.maskedText);
    expect(second.replacements).toHaveLength(0);
  });

  it('restores multiple distinct people and locations accurately across separate export fields', () => {
    const raw = 'Hi Sarah,\nI am Priya. We have a shop in Bengaluru, offices in Austin, TX.';
    const res = maskPII(raw);
    expect(res.maskedText).toContain('[REDACTED NAME #1]');
    expect(res.maskedText).toContain('[REDACTED NAME #2]');
    expect(res.maskedText).toContain('[REDACTED LOCATION #1]');
    expect(res.maskedText).toContain('[REDACTED LOCATION #2]');

    const multiFields: EditableBriefField[] = [
      {
        key: 'project_title',
        label: 'Project Title',
        value: 'Lead: [REDACTED NAME #2] in [REDACTED LOCATION #1]',
        authorship: 'Client-Stated',
        supporting_quotes: [],
        builder_notes: 'Also notify [REDACTED NAME #1]',
        original_value: 'Lead: [REDACTED NAME #2] in [REDACTED LOCATION #1]',
        original_authorship: 'Client-Stated',
      },
      {
        key: 'objective',
        label: 'Objective',
        value: 'Expand [REDACTED LOCATION #2] store with [REDACTED NAME #1]',
        authorship: 'Client-Stated',
        supporting_quotes: [],
        builder_notes: '',
        original_value: 'Expand [REDACTED LOCATION #2] store with [REDACTED NAME #1]',
        original_authorship: 'Client-Stated',
      },
    ];

    const md = formatClientReadyMarkdown({
      data: null,
      fields: multiFields,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      unmaskPii: true,
      piiReplacements: res.replacements,
    });
    expect(md).toContain('Lead: Priya in Austin, TX');
    expect(md).toContain('Expand Bengaluru store with Sarah');
    expect(md).toContain('Also notify Sarah');

    const html = formatClientReadyHtml({
      data: null,
      fields: multiFields,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      unmaskPii: true,
      piiReplacements: res.replacements,
    });
    expect(html).toContain('Lead: Priya in Austin, TX');
    expect(html).toContain('Expand Bengaluru store with Sarah');
    expect(html).toContain('Also notify Sarah');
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

  it('unmasks PII in HTML supporting quotes and builder notes and avoids undefined CSS vars', () => {
    const masked = maskPII('Email maya@example.com for our shop in Bengaluru.');
    const fieldsWithPii: EditableBriefField[] = [
      {
        ...sampleFields[0],
        supporting_quotes: [
          {
            quote: 'Email [REDACTED EMAIL] for details',
            start_index: 0,
            end_index: 34,
          },
        ],
        builder_notes: 'Confirm with [REDACTED EMAIL] in [REDACTED LOCATION]',
      },
    ];
    const html = formatClientReadyHtml({
      data: null,
      fields: fieldsWithPii,
      deliverables: sampleDeliverables,
      questions: sampleQuestions,
      resolvedTensions: {},
      scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      unmaskPii: true,
      piiReplacements: masked.replacements,
    });
    expect(html).toContain('Email maya@example.com for details');
    expect(html).toContain('Confirm with maya@example.com in Bengaluru');
    expect(html).not.toContain('var(--slate-bg)');
  });
});
