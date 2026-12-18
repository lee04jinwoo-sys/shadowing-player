import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type UiLocale = 'ko' | 'zh';

export const UI_LANG_STORAGE_KEY = 'sp_ui_lang';

function readSavedLocale(): UiLocale {
  try {
    const saved = window.localStorage?.getItem(UI_LANG_STORAGE_KEY);
    return saved === 'zh' ? 'zh' : 'ko';
  } catch {
    return 'ko';
  }
}

interface I18nContextValue {
  locale: UiLocale;
  isZh: boolean;
  setLocale: (next: UiLocale) => void;
  toggleLocale: () => void;
  tr: (ko: string, zh: string) => string;
}

const defaultValue: I18nContextValue = {
  locale: 'ko',
  isZh: false,
  setLocale: () => {},
  toggleLocale: () => {},
  tr: (ko) => ko,
};

const I18nContext = createContext<I18nContextValue>(defaultValue);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<UiLocale>(() => readSavedLocale());

  const setLocale = useCallback((next: UiLocale) => {
    setLocaleState(next);
    try {
      window.localStorage?.setItem(UI_LANG_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: UiLocale = prev === 'ko' ? 'zh' : 'ko';
      try {
        window.localStorage?.setItem(UI_LANG_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'ko';
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      isZh: locale === 'zh',
      setLocale,
      toggleLocale,
      tr: (ko: string, zh: string) => (locale === 'zh' ? zh : ko),
    }),
    [locale, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
