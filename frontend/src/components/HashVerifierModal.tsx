import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import type { PersistedWorkspace } from '../types/brief';
import { decryptWorkspaceBackup, isEncryptedBackup } from '../utils/cryptoBackup';
import { computeScopeLockHash, parseWorkspaceJson } from '../utils/exporters';
import { resolveProjectTitle } from '../utils/formatters';
import { ModalShell } from './ModalShell';

interface HashVerifierModalProps {
  open: boolean;
  onClose: () => void;
}

interface VerifyOutcome {
  ok: boolean;
  expectedHash: string;
  computedHash: string;
  title: string;
  lockedAt: string;
  message: string;
}

export function HashVerifierModal({ open, onClose }: HashVerifierModalProps) {
  const [rawJson, setRawJson] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [expectedInput, setExpectedInput] = useState('');
  const [outcome, setOutcome] = useState<VerifyOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verify = async (jsonText: string) => {
    setError(null);
    setOutcome(null);
    let sourceText = jsonText;
    if (isEncryptedBackup(jsonText)) {
      if (!passphrase) {
        setError('This is an encrypted .briefready.enc backup. Enter its passphrase below and click Verify Hash.');
        return;
      }
      try {
        sourceText = await decryptWorkspaceBackup(jsonText, passphrase);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to decrypt backup.');
        return;
      }
    }
    const parsed = parseWorkspaceJson<PersistedWorkspace>(sourceText);
    if (!parsed) {
      setError('Invalid .briefready.json file. Please upload or paste a valid workspace backup.');
      return;
    }
    const lockedAt = parsed.scopeLock?.lockedAt ?? '';
    const storedHash = (parsed.scopeLock?.lockHash ?? '').trim().toUpperCase();
    const expectedHash = (expectedInput.trim() || storedHash).toUpperCase();
    const title = resolveProjectTitle(parsed.briefFields ?? [], parsed.activeSampleId);

    const computedHash = await computeScopeLockHash({
      title,
      lockedAt,
      fields: parsed.briefFields ?? [],
      deliverables: parsed.deliverables ?? [],
      assumptions: parsed.scopeLock?.acknowledgedAssumptions ?? [],
      exclusions: parsed.exclusions ?? [],
    });

    let matched = computedHash.toUpperCase() === expectedHash;
    let usedLegacy = false;
    if (!matched && parsed.exclusions && parsed.exclusions.length > 0) {
      const legacyHash = await computeScopeLockHash({
        title,
        lockedAt,
        fields: parsed.briefFields ?? [],
        deliverables: parsed.deliverables ?? [],
        assumptions: parsed.scopeLock?.acknowledgedAssumptions ?? [],
      });
      if (legacyHash.toUpperCase() === expectedHash) {
        matched = true;
        usedLegacy = true;
      }
    }

    if (!expectedHash) {
      setError(
        `Computed hash ${computedHash}, but no stored lock hash was found. Paste an expected hash to compare.`,
      );
      return;
    }

    setOutcome({
      ok: matched,
      expectedHash,
      computedHash,
      title,
      lockedAt,
      message: matched
        ? usedLegacy
          ? 'Verified Match (legacy v1 hash without exclusions) — zero tampering detected.'
          : 'Verified Match — zero tampering detected since Scope Lock.'
        : 'Hash Mismatch — the brief contents differ from the original Scope Lock certificate.',
    });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJson(text);
      void verify(text);
    } catch {
      setError('Could not read the selected file. Please try again.');
    }
    e.target.value = '';
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Verify Brief Hash (Offline)"
      subtitle="Recompute the SHA-256 Scope Lock hash locally to verify zero tampering"
      icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      iconTone="success"
      maxWidthClass="max-w-lg"
      ariaLabel="Verify Brief SHA-256 Hash"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">
            Close
          </button>
          <button
            type="button"
            disabled={!rawJson.trim()}
            onClick={() => void verify(rawJson)}
            className="btn-primary"
          >
            Verify Hash
          </button>
        </>
      }
    >
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 py-4 text-xs text-[var(--text-secondary)] transition hover:border-[var(--accent-info)] hover:text-[var(--text-primary)]">
        <Upload className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>Choose a .briefready.json or .briefready.enc backup</span>
        <input type="file" accept=".json,.enc" onChange={(e) => void handleFile(e)} className="sr-only" />
      </label>

      {isEncryptedBackup(rawJson) && (
        <label className="block space-y-1 text-xs">
          <span style={{ color: 'var(--accent-warning)' }}>
            Backup Passphrase (AES-256-GCM decrypt locally)
          </span>
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Enter passphrase to decrypt"
            className="input-field w-full px-3 py-2 text-xs"
          />
        </label>
      )}

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)]">Or paste .briefready.json content</span>
        <textarea
          rows={4}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder='{"format":"briefready-session-v1", ...}'
          className="input-field w-full p-2.5 font-mono text-[11px]"
        />
      </label>

      <label className="block space-y-1 text-xs">
        <span className="text-[var(--text-secondary)]">
          Expected Lock Hash (optional — overrides embedded hash)
        </span>
        <input
          type="text"
          value={expectedInput}
          onChange={(e) => setExpectedInput(e.target.value)}
          placeholder="e.g., A1B2C3D4E5F67890"
          className="input-field w-full px-3 py-2 font-mono text-xs"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-[8px] border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--border-danger)',
            backgroundColor: 'var(--tint-danger)',
            color: 'var(--accent-danger)',
          }}
        >
          {error}
        </p>
      )}

      {outcome && (
        <div
          className="space-y-1.5 rounded-[10px] border p-3 text-xs"
          style={{
            borderColor: outcome.ok ? 'var(--border-success)' : 'var(--accent-danger)',
            backgroundColor: outcome.ok ? 'var(--tint-success)' : 'var(--tint-danger)',
          }}
        >
          <div
            className="flex items-center gap-2 font-semibold"
            style={{ color: outcome.ok ? 'var(--accent-success)' : 'var(--accent-danger)' }}
          >
            {outcome.ok ? (
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{outcome.message}</span>
          </div>
          <div className="space-y-0.5 font-mono text-[11px] text-[var(--text-primary)]">
            <p>Project: {outcome.title}</p>
            <p>Expected: {outcome.expectedHash}</p>
            <p>Computed: {outcome.computedHash}</p>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
