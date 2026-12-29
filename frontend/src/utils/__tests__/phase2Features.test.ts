import { describe, expect, it } from 'vitest';
import { buildMermaidScopeFlow } from '../../components/ScopeFlowMap';
import {
  decryptWorkspaceBackup,
  encryptWorkspaceBackup,
  isEncryptedBackup,
} from '../cryptoBackup';
import {
  DEFAULT_SOW_CONFIG,
  formatCodingAgentSpec,
  formatSowHtml,
} from '../exporters';
import {
  analyzeScopeCreepMessage,
  buildPolitePushbackMessage,
} from '../scopeCreepCheck';
import type { EditableBriefField, EditableDeliverable, EditableQuestion } from '../../types/brief';

const fields: EditableBriefField[] = [
  {
    key: 'project_title',
    label: 'Project Title',
    value: 'Northwind Bakery Website',
    authorship: 'Client-Stated',
    original_value: 'Northwind Bakery Website',
    original_authorship: 'Client-Stated',
    supporting_quotes: [{ quote: '5-page website', start_index: 0, end_index: 14 }],
    builder_notes: 'Deploy on Vercel',
  },
  {
    key: 'confirmed_scope',
    label: 'Confirmed Scope',
    value: '5-page brochure website with catering inquiry form',
    authorship: 'Client-Stated',
    original_value: '5-page brochure website with catering inquiry form',
    original_authorship: 'Client-Stated',
    supporting_quotes: [{ quote: '5-page website', start_index: 0, end_index: 14 }],
    builder_notes: '',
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
    br_id: 'BR-001',
    item: '5-page brochure website',
    status: 'Confirmed',
    quote: '5-page website',
    start_index: 0,
    end_index: 14,
    acceptance_criteria: 'Given scope, When built, Then 5 pages render.',
  },
  {
    id: 'd2',
    br_id: 'BR-002',
    item: 'SEO metadata setup',
    status: 'To be confirmed',
    quote: null,
    start_index: null,
    end_index: null,
  },
];

const questions: EditableQuestion[] = [
  {
    id: 'q1',
    priority: 'P0',
    question: 'What is the target launch date?',
    reason: 'Missing deadline',
    risk_type: 'Timeline',
    selected: true,
  },
];

const exclusions = ['Mobile app'];

describe('Phase 2 features', () => {
  it('generates Coding-Agent SPEC.md with BR-XXX, NON-GOALS, and OPEN QUESTIONS', () => {
    const spec = formatCodingAgentSpec({
      data: null,
      fields,
      deliverables,
      questions,
      resolvedTensions: {},
      scopeLock: { locked: true, lockedAt: '2026-12-29T05:00:00Z', acknowledgedAssumptions: [], lockHash: 'DEADBEEF' },
      exclusions,
    });
    expect(spec).toContain('# SPEC.md — Northwind Bakery Website');
    expect(spec).toContain('BR-001: 5-page brochure website');
    expect(spec).toContain('## 2. NON-GOALS / DO NOT BUILD');
    expect(spec).toContain('DO NOT BUILD:** Mobile app');
    expect(spec).toContain('## 3. OPEN QUESTIONS (DO NOT GUESS)');
    expect(spec).toContain('SEO metadata setup');
    expect(spec).toContain('What is the target launch date?');
  });

  it('classifies covered, excluded, and net-new scope creep sentences and generates polite pushback', () => {
    const msg = [
      'The 5-page brochure website layout looks great.',
      'Can you also build the mobile app before Friday?',
      'Also add Razorpay subscription checkout next week.',
    ].join(' ');
    const analysis = analyzeScopeCreepMessage(msg, deliverables, exclusions, fields);
    expect(analysis.coveredCount).toBe(1);
    expect(analysis.excludedCount).toBe(1);
    expect(analysis.creepCount).toBe(1);

    const friendly = buildPolitePushbackMessage({
      projectTitle: 'Northwind Bakery',
      v1LockHash: 'A1B2C3D4',
      creepItems: analysis.items,
      tone: 'friendly',
    });
    const direct = buildPolitePushbackMessage({
      projectTitle: 'Northwind Bakery',
      v1LockHash: 'A1B2C3D4',
      creepItems: analysis.items,
      tone: 'direct',
    });
    const formal = buildPolitePushbackMessage({
      projectTitle: 'Northwind Bakery',
      v1LockHash: 'A1B2C3D4',
      creepItems: analysis.items,
      tone: 'formal',
    });
    expect(friendly).toContain('#A1B2C3D4');
    expect(direct).toContain('Change Order');
    expect(formal).toContain('Kind regards');
  });

  it('builds a valid Mermaid flowchart LR with Confirmed, TBC, and Excluded nodes', () => {
    const mermaid = buildMermaidScopeFlow('Northwind Bakery', deliverables, fields, exclusions);
    expect(mermaid).toContain('flowchart LR');
    expect(mermaid).toContain('CONFIRMED');
    expect(mermaid).toContain('BR-001');
    expect(mermaid).toContain('TBC');
    expect(mermaid).toContain('DO NOT BUILD: Mobile app');
  });

  it('formats Proposal / SOW HTML with milestone split amounts, revision cap, and @page margin 0', () => {
    const html = formatSowHtml(
      {
        data: null,
        fields,
        deliverables,
        questions,
        resolvedTensions: {},
        scopeLock: { locked: true, lockedAt: '2026-12-29T05:00:00Z', acknowledgedAssumptions: [], lockHash: 'A1B2C3D4' },
        exclusions,
      },
      { ...DEFAULT_SOW_CONFIG, totalFee: 3000, currency: 'USD', depositPct: 40, betaPct: 30, handoffPct: 30, revisionCap: 3 },
    );
    expect(html).toContain('Statement of Work');
    expect(html).toContain('$3,000');
    expect(html).toContain('$1,200');
    expect(html).toContain('$900');
    expect(html).toContain('3 rounds');
    expect(html).toContain('BR-001');
    expect(html).toContain('margin: 0;');
  });

  it('encrypts and decrypts .briefready.enc backups with AES-256-GCM and rejects wrong passphrases', async () => {
    const payload = JSON.stringify({ format: 'briefready-session-v1', workspace: { rawText: 'Secret NDA brief' } });
    const encrypted = await encryptWorkspaceBackup(payload, 'correct-horse-123');
    expect(isEncryptedBackup(encrypted)).toBe(true);
    expect(encrypted).not.toContain('Secret NDA brief');

    const decrypted = await decryptWorkspaceBackup(encrypted, 'correct-horse-123');
    expect(decrypted).toBe(payload);

    await expect(decryptWorkspaceBackup(encrypted, 'wrong-passphrase')).rejects.toThrow(/Incorrect passphrase/i);
  });
});
