import { describe, expect, it } from 'vitest';
import { CLIENT_PORTAL_STRINGS, PORTAL_LOCALES } from '../../data/clientPortalStrings';
import type { PersistedWorkspace } from '../../types/brief';
import { restoreWorkspaceFromText } from '../backupRestore';
import { encryptWorkspaceBackup } from '../cryptoBackup';
import {
  createEmptyVaultData,
  hasEncryptedVault,
  loadEncryptedVault,
  saveEncryptedVault,
  wipeEncryptedVault,
} from '../encryptedVault';
import { formatGitHubLinearMarkdown } from '../exporters/devHandoff';
import { analyzeScopeCreepMessage } from '../scopeCreepCheck';
import { getShareUrlLengthStatus } from '../shareLink';

describe('Competitive Strategy Features (P0–P2)', () => {
  it('formats GitHub / Linear Markdown with BR-IDs, quotes, and TBC blocking', () => {
    const md = formatGitHubLinearMarkdown('Acme Launch', [
      {
        id: 'd1',
        br_id: 'BR-001',
        item: '5-page marketing website',
        status: 'Confirmed',
        quote: '5-page marketing website',
        start_index: 0,
        end_index: 24,
        source_label: 'Message 1',
      },
      {
        id: 'd2',
        br_id: 'BR-002',
        item: 'SEO setup',
        status: 'To be confirmed',
        quote: null,
        start_index: null,
        end_index: null,
      },
    ]);
    expect(md).toContain('### [BR-001] 5-page marketing website');
    expect(md).toContain('> "5-page marketing website" — *Message 1*');
    expect(md).toContain('### [BR-002] SEO setup');
    expect(md).toContain('Blocked: To be confirmed (BR-002)');
  });

  it('provides complete non-empty UI strings for all 6 Client Portal locales', () => {
    expect(PORTAL_LOCALES.map((l) => l.code)).toEqual(['en', 'hi', 'mr', 'kn', 'te', 'es', 'fr', 'de']);
    const enKeys = Object.keys(CLIENT_PORTAL_STRINGS.en) as Array<keyof typeof CLIENT_PORTAL_STRINGS.en>;
    for (const locale of PORTAL_LOCALES) {
      const dict = CLIENT_PORTAL_STRINGS[locale.code];
      expect(dict).toBeDefined();
      for (const k of enKeys) {
        expect(typeof dict[k]).toBe('string');
        expect(dict[k].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('restores an encrypted .enc baseline and runs Scope Creep Diff', async () => {
    const workspace: PersistedWorkspace = {
      rawText: 'Build a 5-page brochure site.',
      result: {
        normalized_text: 'Build a 5-page brochure site.',
        audit_summary: { input_char_count: 29, verified_quotes_count: 1, filtered_claims_count: 0 },
        extracted_requirements: [],
        vague_terms: [],
        feasibility_tensions: [],
        draft_brief: {} as PersistedWorkspace['result']['draft_brief'],
        deliverables_checklist: [],
        client_questions: [],
      },
      briefFields: [
        {
          key: 'project_title',
          label: 'Project Title',
          value: 'Brochure Site',
          authorship: 'Client-Stated',
          supporting_quotes: [],
          builder_notes: '',
          original_value: 'Brochure Site',
          original_authorship: 'Client-Stated',
        },
      ],
      deliverables: [
        {
          id: 'd1',
          br_id: 'BR-001',
          item: '5-page brochure site',
          status: 'Confirmed',
          quote: '5-page brochure site',
          start_index: 8,
          end_index: 28,
        },
      ],
      questions: [],
      resolvedTensions: {},
      replyRound: 0,
      scopeLock: { locked: true, lockedAt: '2026-12-29T00:00:00Z', acknowledgedAssumptions: [], lockHash: 'SHA256-TEST' },
      exclusions: ['Mobile app'],
      updatedAt: '2026-12-29T00:00:00Z',
    };

    const encrypted = await encryptWorkspaceBackup(JSON.stringify(workspace), 'secret123');
    const needsPw = await restoreWorkspaceFromText(encrypted);
    expect(needsPw.ok).toBe(false);
    if (!needsPw.ok) expect(needsPw.needsPassphrase).toBe(true);

    const restored = await restoreWorkspaceFromText(encrypted, 'secret123');
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      const diff = analyzeScopeCreepMessage(
        'Also add a native mobile app before launch.',
        restored.workspace.deliverables,
        restored.workspace.exclusions ?? [],
        restored.workspace.briefFields,
      );
      expect(diff.excludedCount + diff.creepCount).toBeGreaterThanOrEqual(1);
    }
  });

  it('encrypts, unlocks, rejects wrong passphrase, and wipes the browser vault', async () => {
    await wipeEncryptedVault();
    expect(await hasEncryptedVault()).toBe(false);

    const data = createEmptyVaultData();
    data.clientTags = ['INR billing', 'WhatsApp bullet updates'];
    await saveEncryptedVault(data, 'vault-pass-99');
    expect(await hasEncryptedVault()).toBe(true);

    await expect(loadEncryptedVault('wrong-pass')).rejects.toThrow();

    const loaded = await loadEncryptedVault('vault-pass-99');
    expect(loaded.clientTags).toEqual(['INR billing', 'WhatsApp bullet updates']);

    await wipeEncryptedVault();
    expect(await hasEncryptedVault()).toBe(false);
  });

  it('flags share URLs exceeding 1800 characters', () => {
    expect(getShareUrlLengthStatus('https://example.com/#qa=z.abc').warning).toBe(false);
    expect(getShareUrlLengthStatus(`https://example.com/#qa=z.${'a'.repeat(1850)}`).warning).toBe(true);
  });
});
