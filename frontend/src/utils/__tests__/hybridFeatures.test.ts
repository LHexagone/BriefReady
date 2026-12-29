import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../../i18n/translations';
import type { EditableDeliverable, EditableQuestion } from '../../types/brief';
import { formatBriefMarkdown, formatQuestionsSlack } from '../formatters';
import { buildDriveMultipartBody } from '../googleDriveExport';
import { buildQaShareUrl, parseQaShareHash } from '../shareLink';

describe('Phase 1-6 new features', () => {
  it('encodes and decodes #qa= share URLs with optional options', () => {
    const questions: EditableQuestion[] = [
      {
        id: 'q1',
        priority: 'P0',
        risk_type: 'Timeline',
        question: 'Which deadline is firm?',
        reason: 'Conflicting dates',
        selected: true,
      },
    ];
    const url = buildQaShareUrl('Demo Project', questions, 'https://briefready.example/', {
      q1: ['Launch Friday', '3 weeks for copy'],
    });
    const hash = url.slice(url.indexOf('#'));
    const parsed = parseQaShareHash(hash);
    expect(parsed?.title).toBe('Demo Project');
    expect(parsed?.questions[0]?.options).toEqual(['Launch Friday', '3 weeks for copy']);
  });

  it('formats Slack questions with P0/P1 mrkdwn headings', () => {
    const questions: EditableQuestion[] = [
      {
        id: 'q1',
        priority: 'P0',
        risk_type: 'Scope',
        question: 'Confirm page count?',
        reason: 'Scope clarity',
        selected: true,
      },
      {
        id: 'q2',
        priority: 'P1',
        risk_type: 'Ownership',
        question: 'Who supplies copy?',
        reason: 'Ownership clarity',
        selected: true,
      },
    ];
    const slack = formatQuestionsSlack(questions, 'friendly');
    expect(slack).toContain('*P0 — Must Confirm*');
    expect(slack).toContain('*P1 — Good to Confirm*');
    expect(slack).toContain('Confirm page count?');
  });

  it('includes deliverable MVP / Phase 2 tags in markdown', () => {
    const deliverables: EditableDeliverable[] = [
      {
        id: 'd1',
        item: 'Landing page',
        status: 'Confirmed',
        quote: null,
        start_index: null,
        end_index: null,
        phase: 'MVP',
      },
      {
        id: 'd2',
        item: 'Blog CMS',
        status: 'To be confirmed',
        quote: null,
        start_index: null,
        end_index: null,
        phase: 'Phase 2',
      },
    ];
    const md = formatBriefMarkdown([], deliverables);
    expect(md).toContain('[MVP]');
    expect(md).toContain('[Phase 2]');
  });

  it('builds valid multipart/related body for Google Drive upload', () => {
    const body = buildDriveMultipartBody(
      { name: 'Test Brief', mimeType: 'application/vnd.google-apps.document' },
      '<h1>Hello</h1>',
      'text/html',
      'test_boundary',
    );
    expect(body).toContain('--test_boundary');
    expect(body).toContain('application/vnd.google-apps.document');
    expect(body).toContain('<h1>Hello</h1>');
    expect(body).toContain('--test_boundary--');
  });

  it('keeps EN, HI, and MR translation keys in parity', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(Object.keys(TRANSLATIONS.hi).sort()).toEqual(enKeys);
    expect(Object.keys(TRANSLATIONS.mr).sort()).toEqual(enKeys);
  });
});
