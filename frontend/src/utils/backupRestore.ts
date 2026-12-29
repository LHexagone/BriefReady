import type { PersistedWorkspace } from '../types/brief';
import { decryptWorkspaceBackup, isEncryptedBackup } from './cryptoBackup';
import { parseWorkspaceJson } from './exporters';

export type RestoreWorkspaceResult =
  | { ok: true; workspace: PersistedWorkspace; wasEncrypted: boolean }
  | { ok: false; needsPassphrase?: boolean; error: string };

export async function restoreWorkspaceFromText(
  rawText: string,
  passphrase?: string,
): Promise<RestoreWorkspaceResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'The selected backup file is empty.' };
  }

  let jsonText = trimmed;
  let wasEncrypted = false;

  if (isEncryptedBackup(trimmed)) {
    wasEncrypted = true;
    if (!passphrase) {
      return {
        ok: false,
        needsPassphrase: true,
        error: 'This backup is encrypted. Enter its passphrase to restore.',
      };
    }
    try {
      jsonText = await decryptWorkspaceBackup(trimmed, passphrase);
    } catch (err) {
      return {
        ok: false,
        needsPassphrase: true,
        error: err instanceof Error ? err.message : 'Failed to decrypt backup.',
      };
    }
  }

  const parsed = parseWorkspaceJson<PersistedWorkspace>(jsonText);
  if (!parsed) {
    return {
      ok: false,
      error: 'Invalid backup file. Choose a valid .briefready.json or .briefready.enc file.',
    };
  }

  if (
    !parsed.result ||
    typeof parsed.result !== 'object' ||
    !Array.isArray(parsed.briefFields) ||
    !Array.isArray(parsed.deliverables) ||
    !Array.isArray(parsed.questions)
  ) {
    return {
      ok: false,
      error: 'Backup file is missing required workspace sections.',
    };
  }

  return { ok: true, workspace: parsed, wasEncrypted };
}
