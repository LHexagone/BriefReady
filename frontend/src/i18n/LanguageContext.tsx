import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { TRANSLATIONS, type AppLocale, type AppStrings } from './translations';

interface LanguageContextValue {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  t: AppStrings;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: TRANSLATIONS.en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(() => {
    try {
      const saved = localStorage.getItem('briefready_locale');
      if (
        saved === 'en' ||
        saved === 'hi' ||
        saved === 'mr' ||
        saved === 'kn' ||
        saved === 'te'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem('briefready_locale', locale);
    } catch {
      // ignore storage errors
    }
  }, [locale]);

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale: setLocaleState,
        t: TRANSLATIONS[locale],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
