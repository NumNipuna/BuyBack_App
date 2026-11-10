"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeName = "sky" | "midnight" | "pearl";

type ThemeContextValue = { theme: ThemeName; setTheme: (theme: ThemeName) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_KEY = "buyback-theme-v1";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>("sky");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved !== "sky" && saved !== "midnight" && saved !== "pearl") return;
    const timer = window.setTimeout(() => setTheme(saved), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const themes: { id: ThemeName; label: string; swatch: string }[] = [
    { id: "sky", label: "Frost", swatch: "#eaf0f8" },
    { id: "midnight", label: "Navy", swatch: "#00245E" },
    { id: "pearl", label: "Blush", swatch: "#f4e8e2" },
  ];

  return (
    <div className="theme-switcher" role="group" aria-label="Choose appearance theme">
      <span className="theme-switcher-label">THEME</span>
      {themes.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`theme-option${theme === item.id ? " theme-option-active" : ""}`}
          aria-label={`${item.label} theme`}
          aria-pressed={theme === item.id}
          title={item.label}
          onClick={() => setTheme(item.id)}
        >
          <span className="theme-swatch" style={{ background: item.swatch }} />
          <span className="theme-option-label">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
