import type { EditableQuestion } from '../types/brief';

export interface SharedQaPayload {
  title: string;
  questions: Array<{
    id: string;
    priority: 'P0' | 'P1';
    risk_type: 'Scope' | 'Timeline' | 'Ownership';
    question: string;
    reason: string;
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

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildQaShareUrl(title: string, questions: EditableQuestion[], origin = ''): string {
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
  const encoded = toBase64Url(JSON.stringify(payload));
  const base = origin || (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '');
  return `${base}#qa=${encoded}`;
}

export function parseQaShareHash(hash: string): SharedQaPayload | null {
  if (!hash || !hash.includes('#qa=')) return null;
  try {
    const raw = hash.split('#qa=')[1]?.split('&')[0];
    if (!raw) return null;
    return JSON.parse(fromBase64Url(raw)) as SharedQaPayload;
  } catch {
    return null;
  }
}

export function buildReplyShareUrl(payload: SharedReplyPayload, origin = ''): string {
  const encoded = toBase64Url(JSON.stringify(payload));
  const base = origin || (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '');
  return `${base}#reply=${encoded}`;
}

export function parseReplyShareHash(hash: string): SharedReplyPayload | null {
  if (!hash || !hash.includes('#reply=')) return null;
  try {
    const raw = hash.split('#reply=')[1]?.split('&')[0];
    if (!raw) return null;
    return JSON.parse(fromBase64Url(raw)) as SharedReplyPayload;
  } catch {
    return null;
  }
}
