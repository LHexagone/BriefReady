import { describe, expect, it } from 'vitest';
import { maskPII } from '../piiMasker';
import {
  formatBriefMarkdown,
  formatBriefPlainText,
  formatQuestionsChat,
  formatQuestionsEmail,
  resolveMatchingQuestions,
} from '../formatters';
import type {
  EditableBriefField,
  EditableDeliverable,
  EditableQuestion,
} from '../../types/brief';

describe('maskPII', () => {
  it('replaces emails and phone numbers locally', () => {
    const input = 'Call me at 555-234-5678 or email maya@northwind.example for details.';
    const result = maskPII(input);
    expect(result.emailCount).toBe(1);
    expect(result.phoneCount).toBe(1);
    expect(result.maskedText).toContain('[REDACTED EMAIL #1]');
    expect(result.maskedText).toContain('[REDACTED PHONE #1]');
    expect(result.maskedText).not.toContain('maya@northwind.example');
    expect(result.maskedText).not.toContain('555-234-5678');
  });

  it('leaves plain text and prices untouched', () => {
    const input = 'Budget is around $2,500 before June 15, 2026.';
    const result = maskPII(input);
    expect(result.emailCount).toBe(0);
    expect(result.phoneCount).toBe(0);
    expect(result.maskedText).toBe(input);
  });

  it('redacts names and places without removing project details', () => {
    const input = [
      'Hi Sarah,',
      'My name is David Kim and I run a clinic at 450 Market Street in Austin, TX 78701.',
      'We are based in Bengaluru and need a 5-page website (Home, Menu, Catering, About, Contact) before June 15.',
      'Budget is $2,500 using Stripe. Contact Dr. Priya Nair.',
      '',
      'Thanks,',
      'Maya Patel',
    ].join('\n');

    const result = maskPII(input);
    expect(result.nameCount).toBeGreaterThanOrEqual(3);
    expect(result.locationCount).toBeGreaterThanOrEqual(2);
    expect(result.maskedText).not.toContain('Sarah');
    expect(result.maskedText).not.toContain('David Kim');
    expect(result.maskedText).not.toContain('Priya Nair');
    expect(result.maskedText).not.toContain('Maya Patel');
    expect(result.maskedText).not.toContain('450 Market Street');
    expect(result.maskedText).not.toContain('Austin, TX');
    expect(result.maskedText).not.toContain('Bengaluru');

    // Important project details preserved
    expect(result.maskedText).toContain('5-page website (Home, Menu, Catering, About, Contact)');
    expect(result.maskedText).toContain('June 15');
    expect(result.maskedText).toContain('$2,500');
    expect(result.maskedText).toContain('Stripe');

    // Strictly idempotent
    const second = maskPII(result.maskedText);
    expect(second.maskedText).toBe(result.maskedText);
  });

  it('keeps generic greetings like Hi there untouched', () => {
    const input = 'Hi there, we need a website by Friday.';
    const result = maskPII(input);
    expect(result.nameCount).toBe(0);
    expect(result.maskedText).toBe(input);
  });

  it('is idempotent when applied repeatedly for live client-side masking', () => {
    const input = 'Reach me at maya@northwind.example or 555-234-5678.';
    const once = maskPII(input);
    const twice = maskPII(once.maskedText);
    expect(twice.maskedText).toBe(once.maskedText);
    expect(twice.emailCount).toBe(0);
    expect(twice.phoneCount).toBe(0);
  });
});

describe('formatters', () => {
  const fields: EditableBriefField[] = [
    {
      key: 'project_title',
      label: 'Project Title',
      value: 'Website refresh',
      authorship: 'Client-Stated',
      original_value: 'Website refresh',
      original_authorship: 'Client-Stated',
      supporting_quotes: [{ quote: '5-page website', start_index: 0, end_index: 14 }],
      builder_notes: 'Confirm CMS choice',
    },
    {
      key: 'timeline',
      label: 'Timeline',
      value: 'To be confirmed',
      authorship: 'To be confirmed',
      original_value: 'To be confirmed',
      original_authorship: 'To be confirmed',
      supporting_quotes: [],
      builder_notes: '',
    },
  ];

  const deliverables: EditableDeliverable[] = [
    {
      id: 'd1',
      item: '5-page website',
      status: 'Confirmed',
      quote: '5-page website',
      start_index: 0,
      end_index: 14,
    },
  ];

  const questions: EditableQuestion[] = [
    {
      id: 'q1',
      priority: 'P0',
      question: 'What is your target launch date?',
      reason: 'Missing timeline',
      risk_type: 'Timeline',
      selected: true,
    },
    {
      id: 'q2',
      priority: 'P1',
      question: 'Any reference sites?',
      reason: 'Vague style',
      risk_type: 'Scope',
      selected: false,
    },
  ];

  it('formats Markdown and plain text draft briefs', () => {
    const md = formatBriefMarkdown(fields, deliverables);
    expect(md).toContain('# Project Brief (Draft)');
    expect(md).toContain('[Client-Stated]');
    expect(md).toContain('Confirm CMS choice');
    expect(md).toContain('[x] 5-page website');

    const txt = formatBriefPlainText(fields, deliverables);
    expect(txt).toContain('PROJECT BRIEF (DRAFT)');
    expect(txt).toContain('TIMELINE (To be confirmed)');
  });

  it('formats only checked questions for email and chat', () => {
    const email = formatQuestionsEmail(questions);
    expect(email).toContain('What is your target launch date?');
    expect(email).not.toContain('Any reference sites?');

    const chat = formatQuestionsChat(questions);
    expect(chat).toContain('1. What is your target launch date?');
    expect(chat).not.toContain('Any reference sites?');
  });

  it('excludes resolved questions from email and chat templates', () => {
    const withResolved: EditableQuestion[] = [
      { ...questions[0], resolved: true, selected: true },
      { ...questions[1], selected: true },
    ];
    const email = formatQuestionsEmail(withResolved);
    expect(email).not.toContain('What is your target launch date?');
    expect(email).toContain('Any reference sites?');

    const chat = formatQuestionsChat(withResolved);
    expect(chat).not.toContain('What is your target launch date?');
    expect(chat).toContain('1. Any reference sites?');
  });

  it('resolveMatchingQuestions marks matching questions resolved for each event kind', () => {
    const base: EditableQuestion[] = [
      {
        id: 'q-time',
        priority: 'P0',
        question: 'What is your target launch date?',
        reason: 'Missing timeline',
        risk_type: 'Timeline',
        selected: true,
      },
      {
        id: 'q-budget',
        priority: 'P0',
        question: 'Do you have a fixed budget ceiling?',
        reason: 'Budget not specified',
        risk_type: 'Scope',
        selected: true,
        inline_answer: '$5,000 fixed ceiling',
      },
      {
        id: 'q-deliv',
        priority: 'P1',
        question: 'Should we include the payment integration?',
        reason: 'Unclear checkout deliverable',
        risk_type: 'Scope',
        selected: true,
      },
      {
        id: 'q-owner',
        priority: 'P0',
        question: 'Who will supply final logo and copy assets?',
        reason: 'Missing ownership',
        risk_type: 'Ownership',
        selected: true,
      },
    ];

    // tension event
    const afterTension = resolveMatchingQuestions(base, {
      kind: 'tension',
      riskType: 'Timeline',
      title: 'Conflicting deadline',
      summary: 'Client agreed on June 30',
      quote: 'Launch June 30',
      source: 'Client Reply #1',
    });
    expect(afterTension.find((q) => q.id === 'q-time')?.resolved).toBe(true);
    expect(afterTension.find((q) => q.id === 'q-time')?.selected).toBe(false);
    expect(afterTension.find((q) => q.id === 'q-time')?.resolved_quote).toBe('Launch June 30');
    expect(afterTension.find((q) => q.id === 'q-owner')?.resolved).toBeUndefined();

    // field event
    const afterField = resolveMatchingQuestions(afterTension, {
      kind: 'field',
      fieldKey: 'content_and_responsibilities',
      fieldLabel: 'Content & Responsibilities',
      quote: 'We will supply logo and copy',
      source: 'Client Reply #1',
    });
    expect(afterField.find((q) => q.id === 'q-owner')?.resolved).toBe(true);
    expect(afterField.find((q) => q.id === 'q-deliv')?.resolved).toBeUndefined();

    // deliverable event
    const afterDeliv = resolveMatchingQuestions(afterField, {
      kind: 'deliverable',
      item: 'Payment checkout integration',
      quote: 'Yes, include payment integration',
      source: 'Client Reply #1',
    });
    expect(afterDeliv.find((q) => q.id === 'q-deliv')?.resolved).toBe(true);

    // inline_answers event
    const afterInline = resolveMatchingQuestions(afterDeliv, {
      kind: 'inline_answers',
      source: 'Client Reply #1',
    });
    expect(afterInline.find((q) => q.id === 'q-budget')?.resolved).toBe(true);
    expect(afterInline.find((q) => q.id === 'q-budget')?.resolved_quote).toBe('$5,000 fixed ceiling');
  });
});
