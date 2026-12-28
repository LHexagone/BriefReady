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

const CURRENCY_RE = /(?:₹|\$|€|£)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(k|K)?/g;
const TIMELINE_RE =
  /\b(?:by|before|deadline|launch|due|within|next\s+(?:week|month|friday|monday)|[0-9]+\s*(?:days?|weeks?|months?)|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|202\d)\b/i;

export function runQuickCheck(text: string): QuickCheckPill[] {
  const trimmed = text.trim();
  if (trimmed.length < 15) return [];

  const pills: QuickCheckPill[] = [];

  // 1. Conflicting currency figures
  const amounts = new Set<string>();
  let m: RegExpExecArray | null;
  const currencyRegex = new RegExp(CURRENCY_RE.source, 'g');
  while ((m = currencyRegex.exec(trimmed)) !== null) {
    const raw = m[0].replace(/\s+/g, '');
    amounts.add(raw);
  }
  if (amounts.size >= 2) {
    const list = Array.from(amounts).slice(0, 3).join(' vs ');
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
  const foundVague = VAGUE_WORDS.filter((w) => {
    const re = new RegExp(`\\b${w.replace(/\s+/g, '\\s+')}\\b`, 'i');
    return re.test(lower);
  });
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
