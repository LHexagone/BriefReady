import type { WorkspaceSnapshot } from '../types/brief';
import { decryptWorkspaceBackup, encryptWorkspaceBackup } from './cryptoBackup';

export interface EncryptedVaultData {
  version: 1;
  clientTags: string[];
  snapshots: WorkspaceSnapshot[];
  updatedAt: string;
}

const DB_NAME = 'briefready_vault_v1';
const STORE_NAME = 'vault_records';
const RECORD_KEY = 'primary_encrypted_vault';

// In-memory fallback for environments where IndexedDB is unavailable (e.g., jsdom or restricted private windows)
let memoryVaultFallback: string | null = null;

function hasIndexedDb(): boolean {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;
  } catch {
    return false;
  }
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = globalThis.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB vault.'));
  });
}

async function readRawRecord(): Promise<string | null> {
  if (!hasIndexedDb()) {
    return memoryVaultFallback;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    let settled = false;
    let result: string | null = null;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      db.close();
      fn();
    };
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(RECORD_KEY);
    req.onsuccess = () => {
      result = typeof req.result === 'string' ? req.result : null;
    };
    req.onerror = () => finish(() => reject(req.error ?? new Error('Failed to read IndexedDB vault.')));
    tx.oncomplete = () => finish(() => resolve(result));
    tx.onerror = () => finish(() => reject(tx.error ?? new Error('Failed to read IndexedDB vault.')));
    tx.onabort = () => finish(() => reject(tx.error ?? new Error('IndexedDB vault read was aborted.')));
  });
}

async function writeRawRecord(value: string): Promise<void> {
  if (!hasIndexedDb()) {
    memoryVaultFallback = value;
    return;
  }
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      db.close();
      fn();
    };
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, RECORD_KEY);
    req.onerror = () => finish(() => reject(req.error ?? new Error('Failed to write IndexedDB vault.')));
    tx.oncomplete = () => finish(() => resolve());
    tx.onerror = () => finish(() => reject(tx.error ?? new Error('Failed to write IndexedDB vault.')));
    tx.onabort = () => finish(() => reject(tx.error ?? new Error('IndexedDB vault write was aborted.')));
  });
}

export function createEmptyVaultData(): EncryptedVaultData {
  return {
    version: 1,
    clientTags: [],
    snapshots: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function hasEncryptedVault(): Promise<boolean> {
  try {
    const raw = await readRawRecord();
    return Boolean(raw);
  } catch {
    return false;
  }
}

export async function saveEncryptedVault(
  data: EncryptedVaultData,
  passphrase: string,
): Promise<string> {
  const payload: EncryptedVaultData = {
    ...data,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  const envelope = await encryptWorkspaceBackup(JSON.stringify(payload), passphrase);
  await writeRawRecord(envelope);
  return envelope;
}

export async function loadEncryptedVault(passphrase: string): Promise<EncryptedVaultData> {
  const raw = await readRawRecord();
  if (!raw) {
    throw new Error('No encrypted vault found in this browser.');
  }
  const decrypted = await decryptWorkspaceBackup(raw, passphrase);
  let parsed: Partial<EncryptedVaultData>;
  try {
    parsed = JSON.parse(decrypted) as Partial<EncryptedVaultData>;
  } catch {
    throw new Error('Encrypted vault data is corrupted and could not be parsed.');
  }
  return {
    version: 1,
    clientTags: Array.isArray(parsed.clientTags) ? parsed.clientTags : [],
    snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
  };
}

export async function exportRawEncryptedVault(): Promise<string | null> {
  try {
    return await readRawRecord();
  } catch {
    return null;
  }
}

export async function wipeEncryptedVault(): Promise<void> {
  memoryVaultFallback = null;
  if (!hasIndexedDb()) return;
  return new Promise((resolve) => {
    const req = globalThis.indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}
