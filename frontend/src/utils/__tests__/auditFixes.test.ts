import { describe, expect, it } from 'vitest';
import { formatGitHubIssuesScript } from '../exporters/devHandoff';
import { csvCell } from '../exporters/shared';
import { formatSowHtml } from '../exporters/sow';
import { resolveMatchingQuestions, resolveProjectTitle } from '../formatters';
import { runQuickCheck } from '../quickCheck';
import { parseApproveShareHash, parseQaShareHash } from '../shareLink';
import { calculateTimeline, formatCalculatedTimelineIcs } from '../timelineCalculator';
import type { AnalyzeResponse, EditableBriefField, EditableQuestion } from '../../types/brief';

const baseField = (key: string, value: string): EditableBriefField => ({
  key,
  label: key,
  value,
  original_value: value,
  authorship: value === 'To be confirmed' ? 'To be confirmed' : 'Client-Stated',
  original_authorship: value === 'To be confirmed' ? 'To be confirmed' : 'Client-Stated',
  supporting_quotes: [],
  builder_notes: '',
});

describe('Audit regression fixes', () => {
  it('sanitizes newlines in bash comment of formatGitHubIssuesScript', () => {
    const script = formatGitHubIssuesScript('My Project\nrm -rf / # injected', []);
    expect(script).toContain('# Project: My Project rm -rf / # injected');
    expect(script).not.toContain('\nrm -rf /');
  });

  it('neutralizes CSV formula injection with leading whitespace or tab', () => {
    expect(csvCell('\t=CMD()')).toBe('"\'\t=CMD()"');
    expect(csvCell(' =HYPERLINK("x")')).toBe('"\' =HYPERLINK(""x"")"');
    expect(csvCell('Normal text')).toBe('"Normal text"');
  });

  it('filters malformed entries in shareLink parsers and rejects oversized raw payloads', () => {
    const oversized = `#qa=c.${'A'.repeat(700_000)}`;
    expect(parseQaShareHash(oversized)).toBeNull();

    const malformedQa = `#qa=${btoa(JSON.stringify({ t: 'Test', q: [['q1', 'P0', 'Scope', 'Valid?', 'Reason'], [null, 123]] }))}`;
    const parsedQa = parseQaShareHash(malformedQa);
    expect(parsedQa?.questions).toHaveLength(1);
    expect(parsedQa?.questions[0].id).toBe('q1');

    const malformedApprove = `#approve=${btoa(JSON.stringify({ title: 'T', lockHash: 'H', fields: [{ label: 'Ok', value: 'Val' }, { label: 123 }], deliverables: [{ item: 'D', status: 'Confirmed' }, null] }))}`;
    const parsedApprove = parseApproveShareHash(malformedApprove);
    expect(parsedApprove?.fields).toHaveLength(1);
    expect(parsedApprove?.deliverables).toHaveLength(1);
  });

  it('handles NaN numeric inputs in calculateTimeline and escapes ICS backslashes/UIDs', () => {
    const res = calculateTimeline({
      projectTitle: 'Demo',
      timelineText: '4 weeks',
      deliverables: [],
      startDate: '2026-01-05',
      workdaysOnly: true,
      bufferPercent: Number.NaN,
      hoursPerDay: Number.NaN,
      defaultDaysPerDeliverable: Number.NaN,
      customDurations: { kickoff: Number.NaN },
    });
    expect(Number.isFinite(res.totalWorkingDays)).toBe(true);
    expect(Number.isFinite(res.totalHours)).toBe(true);
    expect(res.totalWorkingDays).toBeGreaterThan(0);

    const ics = formatCalculatedTimelineIcs('Path\\Project', [
      {
        id: 'bad id\r\nX',
        title: 'Build\\Test',
        phase: 'MVP',
        startDate: '2026-01-05',
        endDate: '2026-01-06',
        durationDays: 2,
        included: true,
      },
    ]);
    expect(ics).toContain('UID:badidX-');
    expect(ics).toContain('Path\\\\Project');
    expect(ics).toContain('Build\\\\Test');
  });

  it('does not flag equivalent currency formats as budget conflicts in runQuickCheck', () => {
    const pills = runQuickCheck('Our budget is $5,000 for phase one and $5000 total ($5k cap) by June.');
    expect(pills.some((p) => p.id === 'budget-conflict')).toBe(false);
  });

  it('clamps SOW milestone amounts to prevent negative handoff and handles NaN fees', () => {
    const minimalData = {
      normalized_text: 'test',
      audit_summary: { input_char_count: 4, verified_quotes_count: 0, filtered_claims_count: 0 },
      extracted_requirements: [],
      vague_terms: [],
      feasibility_tensions: [],
      draft_brief: {} as AnalyzeResponse['draft_brief'],
      deliverables_checklist: [],
      client_questions: [],
    };
    const html = formatSowHtml(
      {
        data: minimalData,
        fields: [baseField('project_title', 'SOW Test')],
        deliverables: [],
        questions: [],
        resolvedTensions: {},
        scopeLock: { locked: false, lockedAt: null, acknowledgedAssumptions: [] },
      },
      {
        totalFee: 1000,
        currency: 'USD',
        depositPct: 70,
        betaPct: 50,
        handoffPct: -20,
        revisionCap: 2,
        paymentTerms: 'Net 15',
        validityDays: 14,
      },
    );
    expect(html).not.toContain('$-200');
    expect(html).not.toContain('$NaN');
  });

  it('uses shared resolveProjectTitle fallback chain and avoids over-resolving unrelated questions', () => {
    expect(resolveProjectTitle([baseField('project_title', 'To be confirmed'), baseField('objective', 'Build a booking portal')])).toBe(
      'Build a booking portal',
    );
    expect(resolveProjectTitle([baseField('project_title', 'Acme Site')])).toBe('Acme Site');

    const questions: EditableQuestion[] = [
      { id: 'q1', priority: 'P0', risk_type: 'Scope', question: 'How many pages should the brochure site have?', reason: 'Scope', selected: true },
      { id: 'q2', priority: 'P0', risk_type: 'Scope', question: 'Which payment gateway should we integrate?', reason: 'Payments', selected: true },
    ];
    const updated = resolveMatchingQuestions(questions, {
      kind: 'tension',
      riskType: 'Scope',
      title: 'Brochure pages count',
      summary: 'Client confirmed 5 pages',
      quote: '5 pages total',
      source: 'Reply #1',
    });
    expect(updated.find((q) => q.id === 'q1')?.resolved).toBe(true);
    expect(updated.find((q) => q.id === 'q2')?.resolved).toBeFalsy();
  });
});
