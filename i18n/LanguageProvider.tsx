"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import englishTranslations from "@/lang/en.json";
import khmerTranslations from "@/lang/km.json";

export type Language = "en" | "km";
type Dictionary = Record<string, string>;
const translations: Record<Language, Dictionary> = {
  en: englishTranslations,
  km: khmerTranslations,
};

type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const STORAGE_KEY = "daily-work-language";
const LANGUAGE_CHANGE_EVENT = "daily-work-language-change";

export function translateNotificationMessage(message: string, t: (text: string) => string) {
  const telegramStatus = message.match(/^Telegram sender returned HTTP (\d+)\.$/);
  return telegramStatus
    ? t("Telegram sender returned HTTP {status}.").replace("{status}", telegramStatus[1])
    : t(message);
}

function subscribeToLanguage(onChange: () => void) {
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LANGUAGE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getStoredLanguage(): Language {
  return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "km";
}

function getServerLanguage(): Language {
  return "km";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const language = useSyncExternalStore(
    subscribeToLanguage,
    getStoredLanguage,
    getServerLanguage,
  );

  const changeLanguage = useCallback((next: Language) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(LANGUAGE_CHANGE_EVENT));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: changeLanguage,
    t: (text) => translations[language][text] ?? text,
  }), [language, changeLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
