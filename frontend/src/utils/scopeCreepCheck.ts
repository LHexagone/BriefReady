import type { EditableBriefField, EditableDeliverable } from '../types/brief';
import type { MessageTone } from './formatters';

export type CreepClassification = 'covered' | 'excluded' | 'scope_creep';

export interface CreepSentenceResult {
  sentence: string;
  classification: CreepClassification;
  matchedRef?: string;
  reason: string;
}

export interface CreepAnalysisResult {
  items: CreepSentenceResult[];
  coveredCount: number;
  excludedCount: number;
  creepCount: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'will', 'would', 'could', 'should', 'have', 'has', 'had', 'not', 'but',
  'you', 'your', 'our', 'they', 'their', 'them', 'can', 'may', 'all', 'any',
  'just', 'also', 'please', 'need', 'want', 'make', 'like', 'into', 'about',
  'quick', 'quickly', 'hi', 'hey', 'hello', 'thanks', 'thank', 'sure', 'team',
]);

const CREEP_TRIGGER_RE =
  /\b(?:also\s+add|can\s+we\s+add|plus\s+a|extra\s+feature|additionally|instead\s+of|one\s+more\s+thing|by\s+the\s+way|btw|throw\s+in|include\s+a\s+new)\b/i;

function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []) {
    if (!STOP_WORDS.has(w)) out.add(w);
  }
  return out;
}

function overlapCount(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const t of a) {
    if (b.has(t)) count++;
  }
  return count;
}

function splitSentences(raw: string): string[] {
  return raw
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8)
    .filter((s) => !/^(?:hi|hey|hello|thanks|thank you|best|regards|cheers)[,!.\s]*$/i.test(s));
}

export function analyzeScopeCreepMessage(
  newMessage: string,
  deliverables: EditableDeliverable[],
  exclusions: string[],
  fields: EditableBriefField[],
): CreepAnalysisResult {
  const sentences = splitSentences(newMessage);
  const confirmedDeliverables = deliverables.filter((d) => d.status === 'Confirmed');
  const confirmedScopeText = fields
    .filter((f) => f.key === 'confirmed_scope' && f.authorship !== 'To be confirmed')
    .map((f) => f.value)
    .join(' ');
  const scopeTokens = tokens(confirmedScopeText);
  const tokenizedExclusions = exclusions.map((ex) => ({ ex, exTokens: tokens(ex) }));
  const tokenizedDeliverables = confirmedDeliverables.map((d) => ({ d, dTokens: tokens(d.item) }));

  const items: CreepSentenceResult[] = sentences.map((sentence) => {
    const sTokens = tokens(sentence);

    // 1. Check Explicit Exclusions first
    for (const { ex, exTokens } of tokenizedExclusions) {
      if (overlapCount(sTokens, exTokens) >= 2) {
        return {
          sentence,
          classification: 'excluded',
          matchedRef: ex.length > 48 ? `${ex.slice(0, 48).trim()}…` : ex,
          reason: 'Explicitly listed under Out of Scope / Exclusions.',
        };
      }
      // Single-keyword high-signal match for short exclusions like "Mobile app"
      if (exTokens.size >= 1 && exTokens.size <= 2 && overlapCount(sTokens, exTokens) === exTokens.size) {
        return {
          sentence,
          classification: 'excluded',
          matchedRef: ex,
          reason: 'Explicitly listed under Out of Scope / Exclusions.',
        };
      }
    }

    const hasCreepTrigger = CREEP_TRIGGER_RE.test(sentence);

    // 2. Check Confirmed Deliverables (unless sentence explicitly adds new scope)
    if (!hasCreepTrigger) {
      for (const { d, dTokens } of tokenizedDeliverables) {
        const hits = overlapCount(sTokens, dTokens);
        if (hits >= 2 || (dTokens.size === 1 && hits === 1)) {
          return {
            sentence,
            classification: 'covered',
            matchedRef: d.br_id ? `${d.br_id}: ${d.item}` : d.item,
            reason: 'Matches confirmed v1 deliverable.',
          };
        }
      }

      if (scopeTokens.size > 0 && overlapCount(sTokens, scopeTokens) >= 2) {
        return {
          sentence,
          classification: 'covered',
          matchedRef: 'Confirmed Scope',
          reason: 'Covered by confirmed v1 scope statement.',
        };
      }
    }

    // 3. Otherwise flag as net-new Scope Creep
    return {
      sentence,
      classification: 'scope_creep',
      reason: hasCreepTrigger
        ? 'Contains net-new addition phrasing outside locked v1 scope.'
        : 'Not found in locked v1 deliverables — treat as Phase 2 or Change Order.',
    };
  });

  return {
    items,
    coveredCount: items.filter((i) => i.classification === 'covered').length,
    excludedCount: items.filter((i) => i.classification === 'excluded').length,
    creepCount: items.filter((i) => i.classification === 'scope_creep').length,
  };
}

export function buildPolitePushbackMessage(input: {
  projectTitle: string;
  v1LockHash: string;
  creepItems: CreepSentenceResult[];
  tone: MessageTone;
}): string {
  const { projectTitle, v1LockHash, creepItems, tone } = input;
  const flagged = creepItems.filter((i) => i.classification !== 'covered');
  if (flagged.length === 0) return '';

  const bullets = flagged
    .map((item) => {
      const tag = item.classification === 'excluded' ? 'Out of scope' : 'New request';
      return `- [${tag}] "${item.sentence}"`;
    })
    .join('\n');

  const ref = v1LockHash ? ` (ref #${v1LockHash.slice(0, 8)})` : '';

  if (tone === 'direct') {
    return [
      `Quick scope check on ${projectTitle}${ref}:`,
      '',
      'The following items fall outside our agreed v1 scope:',
      bullets,
      '',
      'To protect our launch date, please let me know which option you prefer:',
      '1. Defer these to Phase 2 (no change to v1 cost/timeline)',
      '2. Approve a quick v1 → v2 Change Order with updated cost & delivery date',
    ].join('\n');
  }

  if (tone === 'formal') {
    return [
      `Hello,`,
      '',
      `Thank you for sharing the additional requests for ${projectTitle}. Comparing these against our locked v1 brief${ref}, the following items sit outside the agreed baseline:`,
      '',
      bullets,
      '',
      `To maintain our committed delivery schedule and budget, we can either defer these items to Phase 2 or issue a formal Change Order (v1 → v2) outlining the cost and timeline impact for your approval.`,
      '',
      `Kind regards,`,
    ].join('\n');
  }

  return [
    `Hi! Happy to look into this for ${projectTitle} — just flagging a quick scope check against our locked v1 brief${ref}.`,
    '',
    'These items look new or outside v1:',
    bullets,
    '',
    'I want to make sure we still hit our current timeline without surprises. Should we park these for Phase 2, or would you like me to send a quick v1 → v2 Change Order with the added cost and days?',
  ].join('\n');
}
