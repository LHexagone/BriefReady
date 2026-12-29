import { describe, expect, it } from 'vitest';
import { computeAmbiguityExposure, DEFAULT_RATE_CONFIG } from '../ambiguityCost';
import { formatGitHubIssuesScript, formatJiraLinearCsv } from '../exporters';
import {
  buildApprovalReceiptUrl,
  buildApproveShareUrl,
  computeClientReceiptHash,
  parseApprovalReceiptHash,
  parseApproveShareHash,
} from '../shareLink';
import type { EditableDeliverable, ExtractedRequirement } from '../../types/brief';

const sampleDeliverables: EditableDeliverable[] = [
  {
    id: 'deliv-1',
    br_id: 'BR-001',
    item: '5-page brochure site',
    status: 'Confirmed',
    quote: '5-page brochure site',
    start_index: 0,
    end_index: 20,
    source_label: 'Message 1',
    acceptance_criteria:
      'Given the agreed scope, When "5-page brochure site" is delivered, Then it satisfies the requirement.',
  },
  {
    id: 'deliv-2',
    br_id: 'BR-002',
    item: 'SEO setup',
    status: 'To be confirmed',
    quote: null,
    start_index: null,
    end_index: null,
  },
];

const sampleReqs: ExtractedRequirement[] = [
  {
    id: 'req-1',
    br_id: 'BR-003',
    type: 'Feature',
    status: 'Confirmed',
    risk_type: 'Scope',
    summary: 'Contact form',
    quote: 'contact form',
    start_index: 25,
    end_index: 37,
    acceptance_criteria: 'Given the site, When submitted, Then emails owner.',
  },
];

describe('Phase 1 features', () => {
  it('computes Ambiguity Cost exposure and drops cleanly to 0 when resolved', () => {
    const exp = computeAmbiguityExposure({
      missingFieldsCount: 2,
      tensionCount: 1,
      vagueTermsCount: 2,
      openP0Count: 1,
      config: { hourlyRate: 100, currency: 'USD' },
    });
    expect(exp.minHours).toBe(12);
    expect(exp.maxHours).toBe(28);
    expect(exp.formattedCost).toBe('$1,200–$2,800');

    const zero = computeAmbiguityExposure({
      missingFieldsCount: 0,
      tensionCount: 0,
      vagueTermsCount: 0,
      openP0Count: 0,
      config: DEFAULT_RATE_CONFIG,
    });
    expect(zero.maxHours).toBe(0);
    expect(zero.formattedHours).toBe('0 hrs');
  });

  it('exports GitHub Issues CLI script and Jira/Linear CSV with BR-XXX IDs and Given/When/Then criteria', () => {
    const sh = formatGitHubIssuesScript('Bakery Site', sampleDeliverables, sampleReqs);
    expect(sh).toContain('#!/usr/bin/env bash');
    expect(sh).toContain('gh issue create');
    expect(sh).toContain('[BR-001] 5-page brochure site');
    expect(sh).toContain('Given the agreed scope');

    const csv = formatJiraLinearCsv('Bakery Site', sampleDeliverables, sampleReqs);
    expect(csv).toContain('"Issue Type","Key Ref","Summary"');
    expect(csv).toContain('"Epic","BR-EPIC","Bakery Site"');
    expect(csv).toContain('"Story","BR-001","5-page brochure site"');
    expect(csv).toContain('"Task","BR-003","Contact form"');
  });

  it('round-trips #approve= and #signed= URL hashes and computes deterministic client receipt hashes', async () => {
    const approveUrl = buildApproveShareUrl(
      {
        title: 'Bakery Site',
        lockedAt: '2026-12-29T05:00:00Z',
        lockHash: 'A1B2C3D4E5F67890',
        fields: [{ label: 'Timeline', value: 'May 15', authorship: 'Client-Stated' }],
        deliverables: [{ br_id: 'BR-001', item: '5-page brochure site', status: 'Confirmed' }],
        exclusions: ['Mobile app'],
        assumptions: ['Client supplies photos'],
      },
      'https://briefready.local/',
    );
    const parsedApprove = parseApproveShareHash(approveUrl.slice(approveUrl.indexOf('#')));
    expect(parsedApprove?.lockHash).toBe('A1B2C3D4E5F67890');
    expect(parsedApprove?.deliverables[0]?.br_id).toBe('BR-001');
    expect(parsedApprove?.exclusions).toEqual(['Mobile app']);

    const h1 = await computeClientReceiptHash({
      lockHash: 'A1B2C3D4E5F67890',
      approvedBy: 'Maya Patel',
      approvedEmail: 'maya@example.com',
      approvedAt: '2026-12-29T05:30:00Z',
    });
    const h2 = await computeClientReceiptHash({
      lockHash: 'A1B2C3D4E5F67890',
      approvedBy: 'Maya Patel',
      approvedEmail: 'MAYA@example.com',
      approvedAt: '2026-12-29T05:30:00Z',
    });
    expect(h1).toBe(h2);

    const signedUrl = buildApprovalReceiptUrl(
      {
        title: 'Bakery Site',
        lockHash: 'A1B2C3D4E5F67890',
        approvedBy: 'Maya Patel',
        approvedEmail: 'maya@example.com',
        approvedAt: '2026-12-29T05:30:00Z',
        receiptHash: h1,
      },
      'https://briefready.local/',
    );
    const parsedReceipt = parseApprovalReceiptHash(signedUrl.slice(signedUrl.indexOf('#')));
    expect(parsedReceipt?.receiptHash).toBe(h1);
    expect(parsedReceipt?.approvedBy).toBe('Maya Patel');
  });
});
