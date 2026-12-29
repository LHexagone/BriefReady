import { describe, expect, it } from 'vitest';
import type { PersistedWorkspace, ScopeLockState } from '../../types/brief';
import { restoreWorkspaceFromText } from '../backupRestore';
import { encryptWorkspaceBackup } from '../cryptoBackup';
import { parseWorkspaceJson, serializeWorkspaceJson } from '../exporters';

function makeMinimalWorkspace(scopeLock?: ScopeLockState): PersistedWorkspace {
  return {
    rawText: 'Build a 3-page brochure site.',
    result: {
      normalized_text: 'Build a 3-page brochure site.',
      audit_summary: {
        input_char_count: 29,
        verified_quotes_count: 1,
        filtered_claims_count: 0,
      },
      extracted_requirements: [],
      vague_terms: [],
      feasibility_tensions: [],
      draft_brief: {
        project_title: {
          key: 'project_title',
          label: 'Project Title',
          value: 'Brochure Site',
          authorship: 'Client-Stated',
          supporting_quotes: [],
          builder_notes: '',
        },
        objective: {
          key: 'objective',
          label: 'Objective',
          value: 'To be confirmed',
          authorship: 'To be confirmed',
          supporting_quotes: [],
          builder_notes: '',
        },
        confirmed_scope: {
          key: 'confirmed_scope',
          label: 'Confirmed Scope',
          value: '3-page brochure site',
          authorship: 'Client-Stated',
          supporting_quotes: [],
          builder_notes: '',
        },
        timeline: {
          key: 'timeline',
          label: 'Timeline',
          value: 'To be confirmed',
          authorship: 'To be confirmed',
          supporting_quotes: [],
          builder_notes: '',
        },
        constraints_and_budget: {
          key: 'constraints_and_budget',
          label: 'Constraints & Budget',
          value: 'To be confirmed',
          authorship: 'To be confirmed',
          supporting_quotes: [],
          builder_notes: '',
        },
        content_and_responsibilities: {
          key: 'content_and_responsibilities',
          label: 'Content & Responsibilities',
          value: 'To be confirmed',
          authorship: 'To be confirmed',
          supporting_quotes: [],
          builder_notes: '',
        },
        definition_of_done: {
          key: 'definition_of_done',
          label: 'Definition of Done',
          value: 'To be confirmed',
          authorship: 'To be confirmed',
          supporting_quotes: [],
          builder_notes: '',
        },
      },
      deliverables_checklist: [],
      client_questions: [],
    },
    briefFields: [],
    deliverables: [],
    questions: [],
    resolvedTensions: {},
    replyRound: 1,
    scopeLock: scopeLock ?? {
      locked: false,
      lockedAt: null,
      acknowledgedAssumptions: [],
    },
    exclusions: [],
    activeSampleId: null,
    updatedAt: '2026-12-29T05:00:00Z',
  };
}

describe('Backup restore & persistent client approval', () => {
  it('restores a valid .briefready.json backup including clientApproval receipt', async () => {
    const ws = makeMinimalWorkspace({
      locked: true,
      lockedAt: '2026-12-29T05:00:00Z',
      acknowledgedAssumptions: [],
      lockHash: 'AABBCCDD11223344',
      clientApproval: {
        approvedBy: 'Maya Patel',
        approvedEmail: 'maya@example.com',
        approvedAt: '2026-12-29T05:15:00Z',
        receiptHash: '9988776655443322',
      },
    });
    const raw = serializeWorkspaceJson(ws);

    const parsed = parseWorkspaceJson<PersistedWorkspace>(raw);
    expect(parsed?.scopeLock.clientApproval?.approvedBy).toBe('Maya Patel');

    const res = await restoreWorkspaceFromText(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.wasEncrypted).toBe(false);
      expect(res.workspace.scopeLock.lockHash).toBe('AABBCCDD11223344');
      expect(res.workspace.scopeLock.clientApproval?.receiptHash).toBe('9988776655443322');
    }
  });

  it('rejects empty, malformed, and incomplete JSON backups', async () => {
    expect((await restoreWorkspaceFromText('')).ok).toBe(false);
    expect((await restoreWorkspaceFromText('not json')).ok).toBe(false);
    expect((await restoreWorkspaceFromText(serializeWorkspaceJson({ foo: 'bar' }))).ok).toBe(false);
  });

  it('handles encrypted .briefready.enc backups with passphrase prompt, wrong key, and valid decrypt', async () => {
    const raw = serializeWorkspaceJson(makeMinimalWorkspace());
    const encrypted = await encryptWorkspaceBackup(raw, 'secret123');

    const noPass = await restoreWorkspaceFromText(encrypted);
    expect(noPass.ok).toBe(false);
    if (!noPass.ok) {
      expect(noPass.needsPassphrase).toBe(true);
    }

    const wrongPass = await restoreWorkspaceFromText(encrypted, 'wrongkey');
    expect(wrongPass.ok).toBe(false);
    if (!wrongPass.ok) {
      expect(wrongPass.needsPassphrase).toBe(true);
    }

    const valid = await restoreWorkspaceFromText(encrypted, 'secret123');
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.wasEncrypted).toBe(true);
      expect(valid.workspace.rawText).toBe('Build a 3-page brochure site.');
    }
  });
});
