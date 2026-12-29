import { describe, expect, it } from 'vitest';
import {
  formatChangeOrderHtml,
  formatDeliverablesCsv,
  formatMilestonesIcs,
  parseWorkspaceJson,
  serializeWorkspaceJson,
} from '../exporters';
import {
  buildQaShareUrl,
  buildReplyShareUrl,
  getShareUrlLengthStatus,
  parseQaFile,
  parseQaShareHash,
  parseReplyShareHash,
  serializeQaFile,
} from '../shareLink';
import type { EditableDeliverable, EditableQuestion } from '../../types/brief';

const sampleQuestions: EditableQuestion[] = [
  {
    id: 'q-1',
    priority: 'P0',
    question: 'What is the target launch date?',
    reason: 'No deadline stated',
    risk_type: 'Timeline',
    selected: true,
  },
];

const sampleDeliverables: EditableDeliverable[] = [
  {
    id: 'deliv-1',
    item: 'Home page, "Hero" section',
    status: 'Confirmed',
    quote: 'Home page',
    start_index: 0,
    end_index: 9,
    source_label: 'Message 1',
  },
];

describe('Phase 3 upgrades', () => {
  it('round-trips shareable client Q&A and reply URL hashes with zero DB', () => {
    const qaUrl = buildQaShareUrl('Bakery Site', sampleQuestions, 'https://briefready.local/');
    const qaHash = qaUrl.slice(qaUrl.indexOf('#'));
    const parsedQa = parseQaShareHash(qaHash);
    expect(parsedQa?.title).toBe('Bakery Site');
    expect(parsedQa?.questions[0]?.id).toBe('q-1');

    const replyUrl = buildReplyShareUrl(
      {
        title: 'Bakery Site',
        answers: [{ question_id: 'q-1', question: 'Launch date?', answer: 'Jan 15' }],
        approvedAt: '2026-12-28T18:00:00Z',
      },
      'https://briefready.local/',
    );
    const replyHash = replyUrl.slice(replyUrl.indexOf('#'));
    const parsedReply = parseReplyShareHash(replyHash);
    expect(parsedReply?.answers[0]?.answer).toBe('Jan 15');
  });

  it('compresses long share payloads, supports legacy uncompressed hashes, and round-trips .briefready-qa.json', () => {
    const longQuestions: EditableQuestion[] = Array.from({ length: 7 }, (_, i) => ({
      id: `q-${i + 1}`,
      priority: i < 4 ? 'P0' : 'P1',
      question: `Please confirm exact scope, acceptance criteria, and ownership for deliverable module #${i + 1} before kickoff.`,
      reason: 'Missing concrete specification in the original client message thread.',
      risk_type: i % 2 === 0 ? 'Scope' : 'Timeline',
      selected: true,
    }));
    const rawUncompressed = btoa(
      JSON.stringify({
        title: 'Northwind Bakery Platform',
        questions: longQuestions.map(({ id, priority, risk_type, question, reason }) => ({
          id,
          priority,
          risk_type,
          question,
          reason,
        })),
      }),
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const compressedUrl = buildQaShareUrl(
      'Northwind Bakery Platform',
      longQuestions,
      'https://briefready.local/',
    );
    expect(compressedUrl).toContain('#qa=z.');
    expect(compressedUrl.length).toBeLessThan(`https://briefready.local/#qa=${rawUncompressed}`.length);

    const parsedCompressed = parseQaShareHash(compressedUrl.slice(compressedUrl.indexOf('#')));
    expect(parsedCompressed?.questions).toHaveLength(7);
    expect(parsedCompressed?.questions[6]?.id).toBe('q-7');

    // Backward-compatible decoding of legacy uncompressed hash
    const parsedLegacy = parseQaShareHash(`#qa=${rawUncompressed}`);
    expect(parsedLegacy?.title).toBe('Northwind Bakery Platform');
    expect(parsedLegacy?.questions).toHaveLength(7);

    // Length status helper & file fallback
    expect(getShareUrlLengthStatus(compressedUrl).length).toBe(compressedUrl.length);
    const serialized = serializeQaFile('Northwind Bakery Platform', longQuestions);
    const parsedFile = parseQaFile(serialized);
    expect(parsedFile?.questions).toHaveLength(7);
    expect(parseQaFile('invalid')).toBeNull();
  });

  it('formats RFC-4180 CSV and valid VCALENDAR ICS exports', () => {
    const csv = formatDeliverablesCsv(sampleDeliverables);
    expect(csv).toContain('"Item","Status","Authorship"');
    expect(csv).toContain('"Home page, ""Hero"" section"');

    const ics = formatMilestonesIcs('Bakery Site', 'Jan 15', sampleDeliverables);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('Bakery Site');
  });

  it('serializes and validates portable .briefready.json workspace backups', () => {
    const raw = serializeWorkspaceJson({ result: {}, briefFields: [] });
    expect(parseWorkspaceJson(raw)).not.toBeNull();
    expect(parseWorkspaceJson('not-json')).toBeNull();
    expect(parseWorkspaceJson('{"foo":"bar"}')).toBeNull();
  });

  it('renders a clean 1-page Change Order HTML with v1 hash, deltas, and @page margin 0', () => {
    const html = formatChangeOrderHtml({
      projectTitle: 'Bakery Site',
      v1LockHash: 'A1B2C3D4',
      v1LockedAt: '2026-12-28T17:00:00Z',
      newRequestText: 'Can we also add Razorpay checkout?',
      summary: 'Add online payment integration',
      costDelta: '+₹15,000',
      timelineDelta: '+5 business days',
    });
    expect(html).toContain('A1B2C3D4');
    expect(html).toContain('+₹15,000');
    expect(html).toContain('+5 business days');
    expect(html).toContain('margin: 0;');
  });
});
