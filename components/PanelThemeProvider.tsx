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
    swatch: string;
    mid: string;
    core: string;
    tint: string;
  }
> = {
  emerald: {
    primary: "#059669",
    primaryHover: "#047857",
    softBg: "#ecfdf5",
    border: "#a7f3d0",
    text: "#047857",
    swatch: "#059669",
    mid: "#0b6e4f",
    core: "#064e3b",
    tint: "#ecfdf5",
  },
  midnight: {
    primary: "#0f766e",
    primaryHover: "#115e59",
    softBg: "#f0fdfa",
    border: "#99f6e4",
    text: "#115e59",
    swatch: "#0f766e",
    mid: "#115e59",
    core: "#134e4a",
    tint: "#f0fdfa",
  },
  indigo: {
    primary: "#4f46e5",
    primaryHover: "#4338ca",
    softBg: "#eef2ff",
    border: "#c7d2fe",
    text: "#4338ca",
    swatch: "#4f46e5",
    mid: "#3730a3",
    core: "#312e81",
    tint: "#eef2ff",
  },
  ocean: {
    primary: "#0284c7",
    primaryHover: "#0369a1",
    softBg: "#f0f9ff",
    border: "#bae6fd",
    text: "#0369a1",
    swatch: "#0284c7",
    mid: "#0369a1",
    core: "#0c4a6e",
    tint: "#f0f9ff",
  },
  amber: {
    primary: "#d97706",
    primaryHover: "#b45309",
    softBg: "#fffbeb",
    border: "#fde68a",
    text: "#b45309",
    swatch: "#d97706",
    mid: "#b45309",
    core: "#78350f",
    tint: "#fffbeb",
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
  themeId: "emerald",
  theme: PANEL_THEMES.emerald,
  setThemeId: () => {},
  designId: "saas",
  setDesignId: () => {},
});

function applyThemeToDocument(id: PanelThemeId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const vars = THEME_CSS_VARS[id];

  root.dataset.panelTheme = id;
  // Keep light/front-white card contrast consistent across all selected themes
  root.classList.remove("dark");

  root.style.setProperty("--panel-primary", vars.primary);
  root.style.setProperty("--panel-primary-hover", vars.primaryHover);
  root.style.setProperty("--panel-soft-bg", vars.softBg);
  root.style.setProperty("--panel-border", vars.border);
  root.style.setProperty("--panel-text", vars.text);

  root.style.setProperty("--wa-swatch", vars.swatch);
  root.style.setProperty("--wa-mid", vars.mid);
  root.style.setProperty("--wa-core", vars.core);
  root.style.setProperty("--wa-tint", vars.tint);
}

function applyDesignToDocument(design: PanelDesignId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.panelDesign = design;
}

export function PanelThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeState] = useState<PanelThemeId>("emerald");
  const [designId, setDesignState] = useState<PanelDesignId>("saas");

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem("panelThemeId");
      const initial = normalizePanelTheme(saved);
      setThemeState(initial);
      applyThemeToDocument(initial);
      window.localStorage.setItem(STORAGE_KEY, initial);
    } catch {
      applyThemeToDocument("emerald");
    }

    try {
      const savedDesign =
        window.localStorage.getItem(DESIGN_STORAGE_KEY) ||
        window.localStorage.getItem("panelDesignId");
      const initialDesign = normalizePanelDesign(savedDesign);
      setDesignState(initialDesign);
      applyDesignToDocument(initialDesign);
      window.localStorage.setItem(DESIGN_STORAGE_KEY, initialDesign);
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
      if (e.key === STORAGE_KEY || e.key === "panelThemeId") {
        const next = normalizePanelTheme(e.newValue);
        setThemeState(next);
        applyThemeToDocument(next);
      }
      if (e.key === DESIGN_STORAGE_KEY || e.key === "panelDesignId") {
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
      window.localStorage.setItem("panelThemeId", normalized);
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
      window.localStorage.setItem("panelDesignId", normalized);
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