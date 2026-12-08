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
  PanelDesignId,
  PanelThemeConfig,
  PanelThemeId,
  normalizePanelTheme,
} from "@/lib/panelThemes";

const STORAGE_KEY = "waba_panel_theme";
const DESIGN_STORAGE_KEY = "waba_panel_design";
const THEME_EVENT_NAME = "waba-panel-theme-updated";
const DESIGN_EVENT_NAME = "waba-panel-design-updated";

export function normalizePanelDesign(raw?: string | null): PanelDesignId {
  const key = String(raw || "").trim().toLowerCase() as PanelDesignId;
  return key === "saas" || key === "corporate" || key === "midnight-pro"
    ? key
    : "saas";
}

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
  designId: PanelDesignId;
  setDesignId: (nextDesign: PanelDesignId | string) => void;
}

const PanelThemeContext = createContext<PanelThemeContextValue>({
  themeId: "midnight",
  theme: PANEL_THEMES.midnight,
  setThemeId: () => {},
  designId: "saas",
  setDesignId: () => {},
});

function applyThemeToDocument(id: PanelThemeId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const vars = THEME_CSS_VARS[id];

  root.dataset.panelTheme = id;

  const isDark = id === "midnight" || id === "amber";
  root.classList.toggle("dark", isDark);

  root.style.setProperty("--panel-primary", vars.primary);
  root.style.setProperty("--panel-primary-hover", vars.primaryHover);
  root.style.setProperty("--panel-soft-bg", vars.softBg);
  root.style.setProperty("--panel-border", vars.border);
  root.style.setProperty("--panel-text", vars.text);
}

function applyDesignToDocument(design: PanelDesignId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.panelDesign = design;
}

export function PanelThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeState] = useState<PanelThemeId>("midnight");
  const [designId, setDesignState] = useState<PanelDesignId>("saas");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const initial = normalizePanelTheme(saved);
      setThemeState(initial);
      applyThemeToDocument(initial);
    } catch {
      applyThemeToDocument("midnight");
    }

    try {
      const savedDesign = window.localStorage.getItem(DESIGN_STORAGE_KEY);
      const initialDesign = normalizePanelDesign(savedDesign);
      setDesignState(initialDesign);
      applyDesignToDocument(initialDesign);
    } catch {
      applyDesignToDocument("saas");
    }

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ themeId?: string }>;
      const next = normalizePanelTheme(customEvent?.detail?.themeId);
      setThemeState(next);
      applyThemeToDocument(next);
    };

    const handleDesignEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ designId?: string }>;
      const next = normalizePanelDesign(customEvent?.detail?.designId);
      setDesignState(next);
      applyDesignToDocument(next);
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = normalizePanelTheme(e.newValue);
        setThemeState(next);
        applyThemeToDocument(next);
      }
      if (e.key === DESIGN_STORAGE_KEY) {
        const next = normalizePanelDesign(e.newValue);
        setDesignState(next);
        applyDesignToDocument(next);
      }
    };

    window.addEventListener(THEME_EVENT_NAME, handleCustomEvent);
    window.addEventListener(DESIGN_EVENT_NAME, handleDesignEvent);
    window.addEventListener("storage", handleStorageEvent);

    return () => {
      window.removeEventListener(THEME_EVENT_NAME, handleCustomEvent);
      window.removeEventListener(DESIGN_EVENT_NAME, handleDesignEvent);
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

  const setDesignId = useCallback((nextDesign: PanelDesignId | string) => {
    const normalized = normalizePanelDesign(nextDesign);
    setDesignState(normalized);
    applyDesignToDocument(normalized);

    try {
      window.localStorage.setItem(DESIGN_STORAGE_KEY, normalized);
      window.dispatchEvent(
        new CustomEvent(DESIGN_EVENT_NAME, { detail: { designId: normalized } })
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
      designId,
      setDesignId,
    }),
    [themeId, setThemeId, designId, setDesignId]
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