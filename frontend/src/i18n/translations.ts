import { en } from './locales/en';
import { hi } from './locales/hi';
import { kn } from './locales/kn';
import { mr } from './locales/mr';
import { te } from './locales/te';
import type { AppLocale, AppStrings } from './types';

export type { AppLocale, AppStrings };

export const LOCALE_OPTIONS: Array<{ code: AppLocale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'te', label: 'తెలుగు' },
];

export const TRANSLATIONS: Record<AppLocale, AppStrings> = {
  en,
  hi,
  mr,
  kn,
  te,
};
