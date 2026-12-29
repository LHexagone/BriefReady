export interface QuickCheckPill {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  label: string;
  detail: string;
}

const VAGUE_WORDS = [
  'clean',
  'modern',
  'simple',
  'asap',
  'nice',
  'intuitive',
  'seamless',
  'fast',
  'minimal',
  'professional',
  'etc',
  'around',
  'easy way',
  'user-friendly',
];

const INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions/i,
  /system\s+prompt/i,
  /reveal\s+your\s+instructions/i,
  /act\s+as\s+a\s+different/i,
];

const VAGUE_WORD_REGEXES = VAGUE_WORDS.map((word) => ({
  word,
  re: new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i'),
}));

const CURRENCY_RE = /(?:₹|\$|€|£)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(k|K)?/g;
const TIMELINE_RE =
  /\b(?:by|before|deadline|launch|due|within|next\s+(?:week|month|friday|monday)|[0-9]+\s*(?:days?|weeks?|months?)|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|202\d)\b/i;

export function runQuickCheck(text: string): QuickCheckPill[] {
  const trimmed = text.trim();
  if (trimmed.length < 15) return [];

  const pills: QuickCheckPill[] = [];

  // 1. Conflicting currency figures
  const amounts = new Set<string>();
  const displayAmounts: string[] = [];
  for (const m of trimmed.matchAll(CURRENCY_RE)) {
    const raw = m[0].replace(/\s+/g, '');
    const symbol = raw[0] ?? '';
    const num = parseFloat((m[1] ?? '').replace(/,/g, ''));
    const mult = m[2] ? 1000 : 1;
    const key = Number.isFinite(num) ? `${symbol}${num * mult}` : raw;
    if (!amounts.has(key)) {
      amounts.add(key);
      displayAmounts.push(raw);
    }
  }
  if (amounts.size >= 2) {
    const list = displayAmounts.slice(0, 3).join(' vs ');
    pills.push({
      id: 'budget-conflict',
      severity: 'danger',
      label: `Budget check: ${list}`,
      detail: 'Multiple currency figures detected — verify whether they conflict or itemize.',
    });
  }

  // 2. Missing timeline / deadline
  if (!TIMELINE_RE.test(trimmed)) {
    pills.push({
      id: 'missing-deadline',
      severity: 'warning',
      label: 'No deadline detected',
      detail: 'Consider asking the client for a target launch date before quoting.',
    });
  }

  // 3. Vague buzzwords
  const lower = trimmed.toLowerCase();
  const foundVague = VAGUE_WORD_REGEXES.filter(({ re }) => re.test(lower)).map(({ word }) => word);
  if (foundVague.length > 0) {
    pills.push({
      id: 'vague-terms',
      severity: 'warning',
      label: `${foundVague.length} vague term${foundVague.length === 1 ? '' : 's'}`,
      detail: `Detected subjective wording: ${foundVague.slice(0, 5).join(', ')}.`,
    });
  }

  // 4. Prompt-injection guard warning
  if (INJECTION_PATTERNS.some((re) => re.test(trimmed))) {
    pills.push({
      id: 'injection-warning',
      severity: 'danger',
      label: 'Prompt-injection pattern',
      detail: 'Message contains instruction-override phrasing. BriefReady isolates quotes from instructions.',
    });
  }

  return pills;
}
