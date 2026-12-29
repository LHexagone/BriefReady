export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export interface AmbiguityRateConfig {
  hourlyRate: number;
  currency: CurrencyCode;
}

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
};

export const DEFAULT_RATE_CONFIG: AmbiguityRateConfig = {
  hourlyRate: 100,
  currency: 'USD',
};

const STORAGE_KEY = 'briefready_rate_config';

export function loadRateConfig(): AmbiguityRateConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_RATE_CONFIG;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RATE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AmbiguityRateConfig>;
    const currency: CurrencyCode =
      parsed.currency && parsed.currency in CURRENCY_SYMBOLS ? parsed.currency : 'USD';
    const hourlyRate =
      typeof parsed.hourlyRate === 'number' && Number.isFinite(parsed.hourlyRate) && parsed.hourlyRate >= 0
        ? Math.min(100000, Math.round(parsed.hourlyRate))
        : DEFAULT_RATE_CONFIG.hourlyRate;
    return { hourlyRate, currency };
  } catch {
    return DEFAULT_RATE_CONFIG;
  }
}

export function saveRateConfig(config: AmbiguityRateConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export interface AmbiguityExposureResult {
  minHours: number;
  maxHours: number;
  minCost: number;
  maxCost: number;
  symbol: string;
  formattedHours: string;
  formattedCost: string;
}

export function computeAmbiguityExposure(input: {
  missingFieldsCount: number;
  tensionCount: number;
  vagueTermsCount: number;
  openP0Count: number;
  config: AmbiguityRateConfig;
}): AmbiguityExposureResult {
  const { missingFieldsCount, tensionCount, vagueTermsCount, openP0Count, config } = input;
  const minHours =
    tensionCount * 4 + missingFieldsCount * 2 + openP0Count * 2 + vagueTermsCount * 1;
  const maxHours =
    tensionCount * 8 + missingFieldsCount * 5 + openP0Count * 4 + vagueTermsCount * 3;
  const rate = Math.max(0, config.hourlyRate);
  const minCost = Math.round(minHours * rate);
  const maxCost = Math.round(maxHours * rate);
  const symbol = CURRENCY_SYMBOLS[config.currency] ?? '$';

  const fmtNum = (n: number) => n.toLocaleString('en-US');

  return {
    minHours,
    maxHours,
    minCost,
    maxCost,
    symbol,
    formattedHours: maxHours === 0 ? '0 hrs' : `+${minHours}–${maxHours} hrs`,
    formattedCost:
      maxCost === 0 ? `${symbol}0` : `${symbol}${fmtNum(minCost)}–${symbol}${fmtNum(maxCost)}`,
  };
}
