"use client";

import * as React from "react";

export type Lang = "en" | "bn";
export type Bilingual = { en: string; bn: string };

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  t: (m: Bilingual) => string;
};

const I18nCtx = React.createContext<Ctx | null>(null);
const STORAGE_KEY = "nsfs-lang";
const COOKIE_KEY = "nsfs-lang";

function readInitialLang(): Lang {
  if (typeof document === "undefined") return "en";
  // localStorage takes precedence (client-side persisted choice)
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
    if (saved === "en" || saved === "bn") return saved;
  } catch {
    /* ignore */
  }
  // cookie fallback
  const m = document.cookie.match(/(?:^|;\s*)nsfs-lang=(en|bn)/);
  if (m) return m[1] as Lang;
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<Lang>("en");

  React.useEffect(() => {
    const initial = readInitialLang();
    setLangState(initial);
    document.documentElement.lang = initial === "bn" ? "bn" : "en";
  }, []);

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    document.cookie = `${COOKIE_KEY}=${l}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    document.documentElement.lang = l === "bn" ? "bn" : "en";
  }, []);

  const toggle = React.useCallback(() => {
    setLang(lang === "en" ? "bn" : "en");
  }, [lang, setLang]);

  const t = React.useCallback(
    (m: Bilingual) => (lang === "bn" ? m.bn : m.en),
    [lang],
  );

  const value = React.useMemo(() => ({ lang, setLang, toggle, t }), [lang, setLang, toggle, t]);

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useLanguage(): Ctx {
  const ctx = React.useContext(I18nCtx);
  if (!ctx) {
    // Outside provider — return a no-op default so server-rendered components don't crash.
    return {
      lang: "en",
      setLang: () => {},
      toggle: () => {},
      t: (m: Bilingual) => m.en,
    };
  }
  return ctx;
}

/** Inline shorthand: <T en="Hello" bn="হ্যালো" />. */
export function T({ en, bn }: Bilingual) {
  const { t } = useLanguage();
  return <>{t({ en, bn })}</>;
}
