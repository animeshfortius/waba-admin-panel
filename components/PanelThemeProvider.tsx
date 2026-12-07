"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";
import {
  PANEL_THEMES,
  PanelThemeConfig,
  PanelThemeId,
  normalizePanelTheme,
} from "@/lib/panelThemes";

const STORAGE_KEY = "waba_panel_theme";
const THEME_EVENT_NAME = "waba-panel-theme-updated";

const THEME_CSS_VARS: Record<
  PanelThemeId,
  {
    primary: string;
    primaryHover: string;
    softBg: string;
    border: string;
    text: string;
  }
> = {
  emerald: {
    primary: "#059669",
    primaryHover: "#047857",
    softBg: "#ecfdf5",
    border: "#a7f3d0",
    text: "#047857",
  },
  midnight: {
    primary: "#10b981",
    primaryHover: "#34d399",
    softBg: "rgba(16, 185, 129, 0.14)",
    border: "rgba(52, 211, 153, 0.35)",
    text: "#34d399",
  },
  indigo: {
    primary: "#4f46e5",
    primaryHover: "#4338ca",
    softBg: "#eef2ff",
    border: "#c7d2fe",
    text: "#4338ca",
  },
  ocean: {
    primary: "#0284c7",
    primaryHover: "#0369a1",
    softBg: "#f0f9ff",
    border: "#bae6fd",
    text: "#0369a1",
  },
  amber: {
    primary: "#f59e0b",
    primaryHover: "#fbbf24",
    softBg: "rgba(245, 158, 11, 0.14)",
    border: "rgba(251, 191, 36, 0.35)",
    text: "#fbbf24",
  },
};

interface PanelThemeContextValue {
  themeId: PanelThemeId;
  theme: PanelThemeConfig;
  setThemeId: (nextTheme: PanelThemeId | string) => void;
}

const PanelThemeContext = createContext<PanelThemeContextValue>({
  themeId: "midnight",
  theme: PANEL_THEMES.midnight,
  setThemeId: () => {},
});

function applyThemeToDocument(id: PanelThemeId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const vars = THEME_CSS_VARS[id];
  const config = PANEL_THEMES[id];

  root.dataset.panelTheme = id;
  if (config?.designId) {
    root.dataset.panelDesign = config.designId;
  }

  const isDark = id === "midnight" || id === "amber";
  root.classList.toggle("dark", isDark);

  root.style.setProperty("--panel-primary", vars.primary);
  root.style.setProperty("--panel-primary-hover", vars.primaryHover);
  root.style.setProperty("--panel-soft-bg", vars.softBg);
  root.style.setProperty("--panel-border", vars.border);
  root.style.setProperty("--panel-text", vars.text);
}

export function PanelThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeState] = useState<PanelThemeId>("midnight");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial = normalizePanelTheme(saved);
      setThemeState(initial);
      applyThemeToDocument(initial);
    } catch {
      applyThemeToDocument("midnight");
    }

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ themeId?: string }>;
      const next = normalizePanelTheme(customEvent?.detail?.themeId);
      setThemeState(next);
      applyThemeToDocument(next);
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = normalizePanelTheme(e.newValue);
        setThemeState(next);
        applyThemeToDocument(next);
      }
    };

    window.addEventListener(THEME_EVENT_NAME, handleCustomEvent);
    window.addEventListener("storage", handleStorageEvent);

    return () => {
      window.removeEventListener(THEME_EVENT_NAME, handleCustomEvent);
      window.removeEventListener("storage", handleStorageEvent);
    };
  }, []);

  const setThemeId = useCallback((nextTheme: PanelThemeId | string) => {
    const normalized = normalizePanelTheme(nextTheme);
    setThemeState(normalized);
    applyThemeToDocument(normalized);

    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
      window.dispatchEvent(
        new CustomEvent(THEME_EVENT_NAME, { detail: { themeId: normalized } })
      );
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  const value = useMemo(
    () => ({
      themeId,
      theme: PANEL_THEMES[themeId],
      setThemeId,
    }),
    [themeId, setThemeId]
  );

  return (
    <PanelThemeContext.Provider value={value}>
      {children}
    </PanelThemeContext.Provider>
  );
}

export function usePanelTheme() {
  return useContext(PanelThemeContext);
}