"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";

export const FONT_FAMILIES = [
  { value: "nunito", label: "Nunito", variable: "--font-nunito", sample: "Friendly and rounded" },
  { value: "fredoka", label: "Fredoka", variable: "--font-fredoka", sample: "Playful and bold" },
  { value: "comic-neue", label: "Comic Neue", variable: "--font-comic-neue", sample: "Comic and casual" },
  { value: "baloo-2", label: "Baloo 2", variable: "--font-baloo-2", sample: "Soft and bubbly" },
  { value: "poppins", label: "Poppins", variable: "--font-poppins", sample: "Modern and geometric" },
  { value: "montserrat", label: "Montserrat", variable: "--font-montserrat", sample: "Clean and confident" },
  { value: "roboto", label: "Roboto", variable: "--font-roboto", sample: "Simple and familiar" },
  { value: "open-sans", label: "Open Sans", variable: "--font-open-sans", sample: "Clear and readable" },
  { value: "lobster", label: "Lobster", variable: "--font-lobster", sample: "Fun script style" },
  { value: "playfair-display", label: "Playfair Display", variable: "--font-playfair-display", sample: "Classic and expressive" },
] as const;

export type FontFamily = (typeof FONT_FAMILIES)[number]["value"];
type FontContextValue = { fontFamily: FontFamily; setFontFamily: (fontFamily: FontFamily) => void };

const FontContext = createContext<FontContextValue | null>(null);
const STORAGE_KEY = "daily-work-font-family";
const FONT_CHANGE_EVENT = "daily-work-font-family-change";

function subscribeToFont(onChange: () => void) {
  window.addEventListener(FONT_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(FONT_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getStoredFont(): FontFamily {
  const value = window.localStorage.getItem(STORAGE_KEY);
  return FONT_FAMILIES.find((font) => font.value === value)?.value ?? "nunito";
}

function getServerFont(): FontFamily {
  return "nunito";
}

export function FontProvider({ children }: { children: React.ReactNode }) {
  const fontFamily = useSyncExternalStore(subscribeToFont, getStoredFont, getServerFont);

  const setFontFamily = useCallback((next: FontFamily) => {
    window.localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(FONT_CHANGE_EVENT));
  }, []);

  useEffect(() => {
    const font = FONT_FAMILIES.find((option) => option.value === fontFamily) ?? FONT_FAMILIES[0];
    document.documentElement.style.setProperty("--app-font-family", `var(${font.variable})`);
  }, [fontFamily]);

  const value = useMemo(() => ({ fontFamily, setFontFamily }), [fontFamily, setFontFamily]);
  return <FontContext.Provider value={value}>{children}</FontContext.Provider>;
}

export function useFontFamily() {
  const value = useContext(FontContext);
  if (!value) throw new Error("useFontFamily must be used inside FontProvider");
  return value;
}
