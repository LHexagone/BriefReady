import type { EditableQuestion } from '../types/brief';
import { computeShortHash, downloadTextFile, slugifyTitle } from './exporters/shared';

const MAX_DECOMPRESSED_BYTES = 512 * 1024;

export interface SharedQaPayload {
  title: string;
  questions: Array<{
    id: string;
    priority: 'P0' | 'P1';
    risk_type: 'Scope' | 'Timeline' | 'Ownership';
    question: string;
    reason: string;
    options?: string[];
  }>;
}

export interface SharedReplyPayload {
  title: string;
  answers: Array<{
    question_id: string;
    question: string;
    answer: string;
  }>;
  approvedAt: string;
}

interface CompactQaPayload {
  t: string;
  q: Array<
    | [string, 'P0' | 'P1', 'Scope' | 'Timeline' | 'Ownership', string, string]
    | [string, 'P0' | 'P1', 'Scope' | 'Timeline' | 'Ownership', string, string, string[]]
  >;
}

interface CompactReplyPayload {
  t: string;
  a: Array<[string, string, string]>;
  d: string;
}

export interface ShareUrlLengthStatus {
  length: number;
  warning: boolean;
}

export function getShareUrlLengthStatus(url: string): ShareUrlLengthStatus {
  return {
    length: url.length,
    warning: url.length > 1800,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64Url(str: string): string {
  return bytesToBase64Url(new TextEncoder().encode(str));
}

function fromBase64Url(b64: string): string {
  return new TextDecoder().decode(base64UrlToBytes(b64));
}

/**
 * Synchronous, zero-dependency LZW compressor over UTF-8 byte sequences.
 * Packs 12-bit/variable-width dictionary codes as big-endian 16-bit code points
 * converted to Base64URL so share URLs remain synchronous and URL-safe.
 */
function lzwCompressToBytes(input: string): Uint8Array {
  const data = new TextEncoder().encode(input);
  if (data.length === 0) return new Uint8Array(0);

  const dict = new Map<string, number>();
  for (let i = 0; i < 256; i++) {
    dict.set(String.fromCharCode(i), i);
  }
  let nextCode = 256;
  let w = String.fromCharCode(data[0]);
  const codes: number[] = [];

  for (let i = 1; i < data.length; i++) {
    const c = String.fromCharCode(data[i]);
    const wc = w + c;
    if (dict.has(wc)) {
      w = wc;
    } else {
      codes.push(dict.get(w)!);
      if (nextCode < 65536) {
        dict.set(wc, nextCode++);
      }
      w = c;
    }
  }
  codes.push(dict.get(w)!);

  // Pack codes: 0-127 as 1 byte (0xxxxxxx), 128-32767 as 2 bytes (10xxxxxx xxxxxxxx), 32768-65535 as 3 bytes (11xxxxxx...)
  const out: number[] = [];
  for (const code of codes) {
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x4000) {
      out.push(0x80 | (code >> 8), code & 0xff);
    } else {
      out.push(0xc0, (code >> 8) & 0xff, code & 0xff);
    }
  }
  return new Uint8Array(out);
}

function lzwDecompressFromBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';

  const codes: number[] = [];
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if ((b & 0x80) === 0) {
      codes.push(b);
    } else if ((b & 0xc0) === 0x80) {
      if (i >= bytes.length) throw new Error('Truncated LZW stream');
      codes.push(((b & 0x3f) << 8) | bytes[i++]);
    } else {
      if (i + 1 >= bytes.length) throw new Error('Truncated LZW stream');
      codes.push((bytes[i++] << 8) | bytes[i++]);
    }
  }

  if (codes.length === 0 || codes[0] >= 256) {
    throw new Error('Invalid LZW header');
  }

  const dict: string[] = [];
  for (let i = 0; i < 256; i++) {
    dict[i] = String.fromCharCode(i);
  }
  let nextCode = 256;
  let w = dict[codes[0]];
  let result = w;

  for (let i = 1; i < codes.length; i++) {
    const k = codes[i];
    let entry: string;
    if (k < dict.length && dict[k] !== undefined) {
      entry = dict[k];
    } else if (k === nextCode) {
      entry = w + w[0];
    } else {
      throw new Error('Invalid LZW sequence');
    }
    if (result.length + entry.length > MAX_DECOMPRESSED_BYTES) {
      throw new Error('Decompressed share payload exceeds maximum allowed size');
    }
    result += entry;
    if (nextCode < 65536) {
      dict[nextCode++] = w + entry[0];
    }
    w = entry;
  }

  const decodedBytes = new Uint8Array(result.length);
  for (let i = 0; i < result.length; i++) {
    decodedBytes[i] = result.charCodeAt(i);
  }
  return new TextDecoder().decode(decodedBytes);
}

function encodeCompactPayload(json: string): string {
  const rawB64 = toBase64Url(json);
  const compB64 = bytesToBase64Url(lzwCompressToBytes(json));
  return compB64.length < rawB64.length ? `z.${compB64}` : `c.${rawB64}`;
}

const MAX_RAW_B64_CHARS = Math.ceil((MAX_DECOMPRESSED_BYTES * 4) / 3) + 16;

function decodePayloadString(encoded: string): string {
  if (encoded.startsWith('z.')) {
    return lzwDecompressFromBytes(base64UrlToBytes(encoded.slice(2)));
  }
  const raw = encoded.startsWith('c.') ? encoded.slice(2) : encoded;
  if (raw.length > MAX_RAW_B64_CHARS) {
    throw new Error('Share link payload exceeds maximum allowed size.');
  }
  return fromBase64Url(raw);
}

function getBaseUrl(origin = ''): string {
  return (
    origin ||
    (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '')
  );
}

export function buildQaShareUrl(
  title: string,
  questions: EditableQuestion[],
  origin = '',
  optionsByQuestionId?: Record<string, string[]>,
): string {
  const compact: CompactQaPayload = {
    t: title,
    q: questions
      .filter((q) => q.selected && !q.resolved)
      .map((q) => {
        const opts = optionsByQuestionId?.[q.id]?.filter((o) => o.trim().length > 0);
        if (opts && opts.length > 0) {
          return [q.id, q.priority, q.risk_type, q.question, q.reason, opts];
        }
        return [q.id, q.priority, q.risk_type, q.question, q.reason];
      }),
  };
  return `${getBaseUrl(origin)}#qa=${encodeCompactPayload(JSON.stringify(compact))}`;
}

export function parseQaShareHash(hash: string): SharedQaPayload | null {
  if (!hash || !hash.includes('#qa=')) return null;
  try {
    const raw = hash.split('#qa=')[1]?.split('&')[0];
    if (!raw) return null;
    const parsed = JSON.parse(decodePayloadString(raw)) as Partial<SharedQaPayload & CompactQaPayload>;
    if (Array.isArray(parsed.q) && typeof parsed.t === 'string') {
      const questions = parsed.q
        .filter(
          (entry) =>
            Array.isArray(entry) &&
            typeof entry[0] === 'string' &&
            typeof entry[1] === 'string' &&
            typeof entry[2] === 'string' &&
            typeof entry[3] === 'string' &&
            typeof entry[4] === 'string',
        )
        .map(([id, priority, risk_type, question, reason, options]) => ({
          id,
          priority,
          risk_type,
          question,
          reason,
          ...(Array.isArray(options) && options.every((o) => typeof o === 'string') && options.length > 0
            ? { options }
            : {}),
        }));
      return {
        title: parsed.t,
        questions,
      };
    }
    if (typeof parsed.title === 'string' && Array.isArray(parsed.questions)) {
      const questions = parsed.questions.filter(
        (q) =>
          q &&
          typeof q === 'object' &&
          typeof q.id === 'string' &&
          typeof q.priority === 'string' &&
          typeof q.risk_type === 'string' &&
          typeof q.question === 'string' &&
          typeof q.reason === 'string',
      );
      return { title: parsed.title, questions };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildReplyShareUrl(payload: SharedReplyPayload, origin = ''): string {
  const compact: CompactReplyPayload = {
    t: payload.title,
    a: payload.answers.map((a) => [a.question_id, a.question, a.answer]),
    d: payload.approvedAt,
  };
  return `${getBaseUrl(origin)}#reply=${encodeCompactPayload(JSON.stringify(compact))}`;
}

export function parseReplyShareHash(hash: string): SharedReplyPayload | null {
  if (!hash || !hash.includes('#reply=')) return null;
  try {
    const raw = hash.split('#reply=')[1]?.split('&')[0];
    if (!raw) return null;
    const parsed = JSON.parse(decodePayloadString(raw)) as Partial<SharedReplyPayload & CompactReplyPayload>;
    if (Array.isArray(parsed.a) && typeof parsed.t === 'string' && typeof parsed.d === 'string') {
      const answers = parsed.a
        .filter(
          (entry): entry is [string, string, string] =>
            Array.isArray(entry) &&
            typeof entry[0] === 'string' &&
            typeof entry[1] === 'string' &&
            typeof entry[2] === 'string',
        )
        .map(([question_id, question, answer]) => ({
          question_id,
          question,
          answer,
        }));
      return {
        title: parsed.t,
        answers,
        approvedAt: parsed.d,
      };
    }
    if (typeof parsed.title === 'string' && Array.isArray(parsed.answers)) {
      const answers = parsed.answers.filter(
        (a) =>
          a &&
          typeof a === 'object' &&
          typeof a.question_id === 'string' &&
          typeof a.question === 'string' &&
          typeof a.answer === 'string',
      );
      return {
        title: parsed.title,
        answers,
        approvedAt: typeof parsed.approvedAt === 'string' ? parsed.approvedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function serializeQaFile(title: string, questions: EditableQuestion[]): string {
  const payload: SharedQaPayload = {
    title,
    questions: questions
      .filter((q) => q.selected && !q.resolved)
      .map((q) => ({
        id: q.id,
        priority: q.priority,
        risk_type: q.risk_type,
        question: q.question,
        reason: q.reason,
      })),
  };
  return JSON.stringify({ format: 'briefready-qa', version: 1, payload }, null, 2);
}

export function parseQaFile(raw: string): SharedQaPayload | null {
  try {
    const parsed = JSON.parse(raw) as { format?: string; payload?: SharedQaPayload };
    if (
      parsed?.format === 'briefready-qa' &&
      parsed.payload &&
      typeof parsed.payload.title === 'string' &&
      Array.isArray(parsed.payload.questions)
    ) {
      return parsed.payload;
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadQaFile(title: string, questions: EditableQuestion[]): boolean {
  if (typeof document === 'undefined') return false;
  const content = serializeQaFile(title, questions);
  const slug = slugifyTitle(title).replace(/-brief$/, '') || 'project';
  downloadTextFile(content, `${slug}.briefready-qa.json`, 'application/json;charset=utf-8');
  return true;
}

// ---------------------------------------------------------------------------
// Phase 1: Dual-Party Client Approval (#approve= / #signed=)
// ---------------------------------------------------------------------------

export interface SharedApprovePayload {
  title: string;
  lockedAt: string;
  lockHash: string;
  fields: Array<{ label: string; value: string; authorship: string }>;
  deliverables: Array<{ br_id?: string | null; item: string; status: string }>;
  exclusions: string[];
  assumptions: string[];
}

export interface ClientApprovalReceipt {
  title: string;
  lockHash: string;
  approvedBy: string;
  approvedEmail?: string;
  approvedAt: string;
  receiptHash: string;
}

export async function computeClientReceiptHash(input: {
  lockHash: string;
  approvedBy: string;
  approvedEmail?: string;
  approvedAt: string;
}): Promise<string> {
  const canonical = JSON.stringify({
    lockHash: input.lockHash,
    approvedBy: input.approvedBy.trim(),
    approvedEmail: (input.approvedEmail ?? '').trim().toLowerCase(),
    approvedAt: input.approvedAt,
  });

  return computeShortHash(canonical);
}

export function buildApproveShareUrl(payload: SharedApprovePayload, origin = ''): string {
  return `${getBaseUrl(origin)}#approve=${encodeCompactPayload(JSON.stringify(payload))}`;
}

export function parseApproveShareHash(hash: string): SharedApprovePayload | null {
  if (!hash || !hash.includes('#approve=')) return null;
  try {
    const raw = hash.split('#approve=')[1]?.split('&')[0];
    if (!raw) return null;
    const parsed = JSON.parse(decodePayloadString(raw)) as Partial<SharedApprovePayload>;
    if (
      typeof parsed.title === 'string' &&
      typeof parsed.lockHash === 'string' &&
      Array.isArray(parsed.fields) &&
      Array.isArray(parsed.deliverables)
    ) {
      return {
        title: parsed.title,
        lockedAt: typeof parsed.lockedAt === 'string' ? parsed.lockedAt : '',
        lockHash: parsed.lockHash,
        fields: parsed.fields.filter(
          (f) => f && typeof f === 'object' && typeof f.label === 'string' && typeof f.value === 'string',
        ),
        deliverables: parsed.deliverables.filter(
          (d) => d && typeof d === 'object' && typeof d.item === 'string' && typeof d.status === 'string',
        ),
        exclusions: Array.isArray(parsed.exclusions)
          ? parsed.exclusions.filter((ex): ex is string => typeof ex === 'string')
          : [],
        assumptions: Array.isArray(parsed.assumptions)
          ? parsed.assumptions.filter((a): a is string => typeof a === 'string')
          : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildApprovalReceiptUrl(receipt: ClientApprovalReceipt, origin = ''): string {
  return `${getBaseUrl(origin)}#signed=${encodeCompactPayload(JSON.stringify(receipt))}`;
}

export function parseApprovalReceiptHash(hash: string): ClientApprovalReceipt | null {
  if (!hash || !hash.includes('#signed=')) return null;
  try {
    const raw = hash.split('#signed=')[1]?.split('&')[0];
    if (!raw) return null;
    const parsed = JSON.parse(decodePayloadString(raw)) as Partial<ClientApprovalReceipt>;
    if (
      typeof parsed.title === 'string' &&
      typeof parsed.lockHash === 'string' &&
      typeof parsed.approvedBy === 'string' &&
      typeof parsed.approvedAt === 'string' &&
      typeof parsed.receiptHash === 'string'
    ) {
      return parsed as ClientApprovalReceipt;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseReplyFile(raw: string): SharedReplyPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SharedReplyPayload & { format?: string }>;
    if (
      parsed &&
      parsed.format === 'briefready-reply-v1' &&
      typeof parsed.title === 'string' &&
      Array.isArray(parsed.answers)
    ) {
      const answers = parsed.answers.filter(
        (a) =>
          a &&
          typeof a === 'object' &&
          typeof a.question_id === 'string' &&
          typeof a.answer === 'string',
      );
      return {
        title: parsed.title,
        answers,
        approvedAt:
          typeof parsed.approvedAt === 'string' ? parsed.approvedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}
