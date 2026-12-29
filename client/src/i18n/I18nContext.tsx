import React, { createContext, useContext, useState } from 'react';
import type { Language } from '@shared/types';
import { TRANSLATIONS } from './translations';

interface I18nValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

const LANG_KEY = 'werewolf_lang';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'vi' ? 'vi' : 'en';
  });

  const setLang = (next: Language) => {
    localStorage.setItem(LANG_KEY, next);
    setLangState(next);
  };

  const t = (key: string): string => {
    return TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  return useContext(I18nContext);
}
