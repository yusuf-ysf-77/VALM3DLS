"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { DOMAIN_LABELS_BY_LANG, TRANSLATIONS } from "./translations";
import { localizeDefect, localizeRule, localizeTraceLog } from "./ruleTranslationsEn";

const LANG_KEY = "valmedls_lang_v1";
const listeners = new Set();
let cachedRaw = undefined;
let cachedLang = "id";

function subscribeLang(cb) {
  listeners.add(cb);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", cb);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", cb);
    }
  };
}

function getClientLang() {
  if (typeof window === "undefined") return "id";
  try {
    const raw = window.localStorage.getItem(LANG_KEY);
    if (raw === cachedRaw) return cachedLang;
    cachedRaw = raw;
    cachedLang = raw === "en" ? "en" : "id";
    return cachedLang;
  } catch {
    return "id";
  }
}

function writeLang(nextLang) {
  const normalized = nextLang === "en" ? "en" : "id";
  cachedRaw = normalized;
  cachedLang = normalized;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LANG_KEY, normalized);
    } catch {
      // ignore quota errors
    }
  }
  for (const fn of listeners) fn();
}

const LanguageContext = createContext({
  lang: "id",
  setLang: () => {},
  toggleLang: () => {},
  t: TRANSLATIONS.id,
  domainLabels: DOMAIN_LABELS_BY_LANG.id,
  localizeRule: (r) => r,
  localizeDefect: (d) => d,
  localizeTraceLog: (tr) => tr,
});

export function LanguageProvider({ children }) {
  const lang = useSyncExternalStore(subscribeLang, getClientLang, () => "id");

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    writeLang(next);
  }, []);

  const toggleLang = useCallback(() => {
    writeLang(getClientLang() === "id" ? "en" : "id");
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      toggleLang,
      t: TRANSLATIONS[lang] || TRANSLATIONS.id,
      domainLabels: DOMAIN_LABELS_BY_LANG[lang] || DOMAIN_LABELS_BY_LANG.id,
      localizeRule: (rule) => localizeRule(rule, lang),
      localizeDefect: (defect) => localizeDefect(defect, lang),
      localizeTraceLog: (trace) => localizeTraceLog(trace, lang),
    }),
    [lang, setLang, toggleLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
