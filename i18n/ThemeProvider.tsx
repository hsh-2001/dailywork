"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

export const APP_THEMES = [
  { value: "classic", label: "Classic", description: "Clean and balanced", swatch: ["#f5f7fb", "#ffffff", "#5266d8"] },
  { value: "midnight", label: "Midnight", description: "Easy on the eyes", swatch: ["#111827", "#1f2937", "#9aa8ff"] },
  { value: "lavender", label: "Lavender", description: "Soft purple accents", swatch: ["#f7f3ff", "#ffffff", "#8b5cf6"] },
  { value: "ocean", label: "Ocean", description: "Cool teal accents", swatch: ["#eff8fa", "#ffffff", "#0f8b8d"] },
] as const;

export type AppTheme = (typeof APP_THEMES)[number]["value"];
type ThemeContextValue = { theme: AppTheme; setTheme: (theme: AppTheme) => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "daily-work-theme";
const THEME_CHANGE_EVENT = "daily-work-theme-change";

function subscribeToTheme(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getStoredTheme(): AppTheme {
  const value = window.localStorage.getItem(STORAGE_KEY);
  return APP_THEMES.find((theme) => theme.value === value)?.value ?? "classic";
}

function getServerTheme(): AppTheme {
  return "classic";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribeToTheme, getStoredTheme, getServerTheme);
  useEffect(() => {
    document.documentElement.dataset.appTheme = theme;
    document.documentElement.style.colorScheme = theme === "midnight" ? "dark" : "light";
  }, [theme]);

  const setTheme = useCallback((next: AppTheme) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useAppTheme must be used inside ThemeProvider");
  return value;
}
