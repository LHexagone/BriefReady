import { describe, expect, it } from 'vitest';
import { CLIENT_PORTAL_STRINGS, PORTAL_LOCALES } from '../../data/clientPortalStrings';
import { VOICE_LANGUAGES } from '../../hooks/useVoiceDictation';
import { LOCALE_OPTIONS, TRANSLATIONS } from '../../i18n/translations';
import type { EditableBriefField, EditableDeliverable, ScopeLockState } from '../../types/brief';
import {
  computeScopeLockHash,
  formatClientReadyMarkdown,
  formatCodingAgentSpec,
  formatDeliverablesCsv,
  formatSowHtml,
  DEFAULT_SOW_CONFIG,
} from '../exporters';
import { computeReadinessScore } from '../readiness';
import { parseReplyFile } from '../shareLink';
import { calculateTimeline } from '../timelineCalculator';

const SAMPLE_FIELDS: EditableBriefField[] = [
  {
    key: 'project_title',
    label: 'Project Title',
    value: 'Acme Storefront',
    original_value: 'Acme Storefront',
    authorship: 'Client-Stated',
    original_authorship: 'Client-Stated',
    supporting_quotes: [],
    builder_notes: '',
  },
];

const SAMPLE_DELIVERABLES: EditableDeliverable[] = [
  {
    id: 'd1',
    br_id: 'BR-001',
    item: 'Checkout flow',
    status: 'Confirmed',
    phase: 'MVP',
    quote: 'Checkout flow',
    start_index: 0,
    end_index: 13,
  },
  {
    id: 'd2',
    br_id: 'BR-002',
    item: 'Loyalty points',
    status: 'To be confirmed',
    phase: 'Phase 2',
    quote: null,
    start_index: null,
    end_index: null,
  },
];

const LOCKED_WITH_APPROVAL: ScopeLockState = {
  locked: true,
  lockedAt: '2026-01-10T10:00:00Z',
  lockHash: 'ABCDEF1234567890',
  acknowledgedAssumptions: [],
  clientApproval: {
    approvedBy: 'Priya Sharma',
    approvedEmail: 'priya@acme.example',
    approvedAt: '2026-01-11T09:00:00Z',
    receiptHash: '9988776655443322',
  },
};

describe('Integration helpers & exporter parity', () => {
  it('computes readiness score with deductions and status labels', () => {
    const clean = computeReadinessScore({
      openTensionsCount: 0,
      openP0Count: 0,
      missingFieldsCount: 0,
      openVagueTermsCount: 0,
    });
    expect(clean.score).toBe(100);
    expect(clean.statusLabel).toBe('Ready to lock');

    const risky = computeReadinessScore({
      openTensionsCount: 2,
      openP0Count: 1,
      missingFieldsCount: 2,
      openVagueTermsCount: 1,
    });
    expect(risky.score).toBe(46);
    expect(risky.statusLabel).toBe('Needs review');
    expect(risky.deductions).toHaveLength(4);
  });

  it('parses briefready-reply-v1 JSON files safely', () => {
    const valid = JSON.stringify({
      format: 'briefready-reply-v1',
      title: 'Acme',
      answers: [{ question_id: 'q1', answer: 'Next Friday' }],
    });
    expect(parseReplyFile(valid)).toMatchObject({
      title: 'Acme',
      answers: [{ question_id: 'q1', answer: 'Next Friday' }],
    });
    expect(parseReplyFile('{"format":"other"}')).toBeNull();
    expect(parseReplyFile('not json')).toBeNull();
  });

  it('keeps scope lock hash backwards compatible when exclusions are empty', async () => {
    const hWithout = await computeScopeLockHash({
      title: 'Acme',
      lockedAt: '2026-01-10T10:00:00Z',
      fields: SAMPLE_FIELDS,
      deliverables: SAMPLE_DELIVERABLES,
      assumptions: [],
    });
    const hEmpty = await computeScopeLockHash({
      title: 'Acme',
      lockedAt: '2026-01-10T10:00:00Z',
      fields: SAMPLE_FIELDS,
      deliverables: SAMPLE_DELIVERABLES,
      assumptions: [],
      exclusions: [],
    });
    const hWithExcl = await computeScopeLockHash({
      title: 'Acme',
      lockedAt: '2026-01-10T10:00:00Z',
      fields: SAMPLE_FIELDS,
      deliverables: SAMPLE_DELIVERABLES,
      assumptions: [],
      exclusions: ['No native mobile app'],
    });
    expect(hEmpty).toBe(hWithout);
    expect(hWithExcl).not.toBe(hWithout);
  });

  it('includes clientApproval, phase, changeOrders, resolvedVagueTerms, and timeline in exports', () => {
    const calc = calculateTimeline({
      projectTitle: 'Acme Storefront',
      timelineText: '2 weeks',
      deliverables: SAMPLE_DELIVERABLES,
      startDate: '2026-01-05',
      workdaysOnly: true,
      bufferPercent: 15,
      hoursPerDay: 6,
      defaultDaysPerDeliverable: 3,
      customDurations: {},
      customTitles: {},
      excludedIds: new Set(),
    });

    const bundle = {
      data: null,
      fields: SAMPLE_FIELDS,
      deliverables: SAMPLE_DELIVERABLES,
      questions: [],
      resolvedTensions: {},
      resolvedVagueTerms: {
        v1: {
          vague_term_id: 'v1',
          term: 'fast',
          chosen_definition: 'Under 2s LCP',
          provenance: 'Resolved by freelancer' as const,
          resolved_at: '2026-01-10T10:00:00Z',
        },
      },
      scopeLock: LOCKED_WITH_APPROVAL,
      exclusions: ['No mobile app'],
      changeOrders: [
        {
          id: 'co1',
          createdAt: '2026-01-12T10:00:00Z',
          v1LockHash: 'ABCDEF1234567890',
          newRequestText: 'Add dark mode',
          summary: 'Adds dark theme',
          costDelta: '+$400',
          timelineDelta: '+2 days',
        },
      ],
      calculatedTimeline: calc,
    };

    const md = formatClientReadyMarkdown(bundle);
    expect(md).toContain('MVP');
    expect(md).toContain('Phase 2');
    expect(md).toContain('Priya Sharma');
    expect(md).toContain('Adds dark theme');
    expect(md).toContain('Calculated Delivery Schedule');

    const sow = formatSowHtml(bundle, DEFAULT_SOW_CONFIG);
    expect(sow).toContain('Phase 2');
    expect(sow).toContain('Priya Sharma');
    expect(sow).toContain('Under 2s LCP');
    expect(sow).toContain('Adds dark theme');
    expect(sow).toContain('Schedule Estimate');

    const spec = formatCodingAgentSpec(bundle);
    expect(spec).toContain('**Phase:** MVP');
    expect(spec).toContain('Priya Sharma');
    expect(spec).toContain('Under 2s LCP');

    const csv = formatDeliverablesCsv(SAMPLE_DELIVERABLES);
    expect(csv).toContain('"Item","Status","Authorship"');
    expect(csv).toContain('"BR-ID","Phase"');
    expect(csv).toContain('"Phase 2"');
  });

  it('provides complete EN, HI, MR, KN, and TE translations across app, portal, and voice', () => {
    const required = ['en', 'hi', 'mr', 'kn', 'te'] as const;
    expect(LOCALE_OPTIONS.map((o) => o.code)).toEqual([...required]);

    const enKeys = Object.keys(TRANSLATIONS.en) as Array<keyof typeof TRANSLATIONS.en>;
    for (const loc of required) {
      const dict = TRANSLATIONS[loc];
      expect(dict).toBeDefined();
      for (const section of enKeys) {
        const enSection = TRANSLATIONS.en[section];
        const locSection = dict[section];
        for (const key of Object.keys(enSection) as Array<keyof typeof enSection>) {
          expect(typeof locSection[key]).toBe('string');
          expect((locSection[key] as string).trim().length).toBeGreaterThan(0);
        }
      }
      expect(CLIENT_PORTAL_STRINGS[loc]).toBeDefined();
      expect(PORTAL_LOCALES.some((p) => p.code === loc)).toBe(true);
    }

    expect(VOICE_LANGUAGES.some((v) => v.code === 'kn-IN')).toBe(true);
    expect(VOICE_LANGUAGES.some((v) => v.code === 'te-IN')).toBe(true);
  });
});
