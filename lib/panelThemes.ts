export type PanelThemeId =
  | "emerald"
  | "midnight"
  | "indigo"
  | "ocean"
  | "amber";

export type PanelDesignId = "saas" | "corporate" | "midnight-pro";

export interface PanelThemeConfig {
  id: PanelThemeId;
  name: string;
  badge: string;
  swatchHex: string;
  designId: PanelDesignId;
  designLabel: string;
  pageBg: string;
  panelBg: string;
  accentBg: string;
  accentHover: string;
  accentText: string;
  accentSoftBg: string;
  accentBorder: string;
  ringClass: string;
}

export const PANEL_THEMES: Record<PanelThemeId, PanelThemeConfig> = {
  emerald: {
    id: "emerald",
    name: "Emerald Mint",
    badge: "Fresh Light",
    swatchHex: "#059669",
    designId: "saas",
    designLabel: "Plus Jakarta Sans · Clean SaaS",
    pageBg: "bg-slate-100 text-slate-900",
    panelBg: "bg-white border-slate-200 text-slate-900",
    accentBg: "bg-emerald-600 text-white",
    accentHover: "hover:bg-emerald-700",
    accentText: "text-emerald-700",
    accentSoftBg: "bg-emerald-50",
    accentBorder: "border-emerald-200",
    ringClass: "focus:border-emerald-600 focus:ring-emerald-500",
  },
  midnight: {
    id: "midnight",
    name: "Midnight Emerald",
    badge: "Dark Pro",
    swatchHex: "#10b981",
    designId: "midnight-pro",
    designLabel: "Plus Jakarta Sans · Dark Slate",
    pageBg: "bg-slate-950 text-white",
    panelBg: "bg-slate-900 border-white/10 text-white",
    accentBg: "bg-emerald-500 text-slate-950",
    accentHover: "hover:bg-emerald-400",
    accentText: "text-emerald-400",
    accentSoftBg: "bg-emerald-500/15",
    accentBorder: "border-emerald-400/30",
    ringClass: "focus:border-emerald-400 focus:ring-emerald-400",
  },
  indigo: {
    id: "indigo",
    name: "Royal Indigo",
    badge: "Crisp Pro",
    swatchHex: "#4f46e5",
    designId: "corporate",
    designLabel: "Inter · Clean Structured",
    pageBg: "bg-indigo-50/60 text-slate-900",
    panelBg: "bg-white border-indigo-100 text-slate-900",
    accentBg: "bg-indigo-600 text-white",
    accentHover: "hover:bg-indigo-700",
    accentText: "text-indigo-700",
    accentSoftBg: "bg-indigo-50",
    accentBorder: "border-indigo-200",
    ringClass: "focus:border-indigo-600 focus:ring-indigo-500",
  },
  ocean: {
    id: "ocean",
    name: "Ocean Teal",
    badge: "Modern SaaS",
    swatchHex: "#0284c7",
    designId: "saas",
    designLabel: "Plus Jakarta Sans · Clean SaaS",
    pageBg: "bg-sky-50/60 text-slate-900",
    panelBg: "bg-white border-sky-100 text-slate-900",
    accentBg: "bg-sky-600 text-white",
    accentHover: "hover:bg-sky-700",
    accentText: "text-sky-700",
    accentSoftBg: "bg-sky-50",
    accentBorder: "border-sky-200",
    ringClass: "focus:border-sky-600 focus:ring-sky-500",
  },
  amber: {
    id: "amber",
    name: "Amber Gold",
    badge: "Executive Dark",
    swatchHex: "#f59e0b",
    designId: "midnight-pro",
    designLabel: "Plus Jakarta Sans · Dark Executive",
    pageBg: "bg-stone-950 text-white",
    panelBg: "bg-stone-900 border-amber-500/20 text-white",
    accentBg: "bg-amber-500 text-stone-950",
    accentHover: "hover:bg-amber-400",
    accentText: "text-amber-400",
    accentSoftBg: "bg-amber-500/15",
    accentBorder: "border-amber-400/30",
    ringClass: "focus:border-amber-400 focus:ring-amber-400",
  },
};

export const PANEL_THEME_LIST = Object.values(PANEL_THEMES);

export function normalizePanelTheme(raw?: string | null): PanelThemeId {
  const key = String(raw || "").trim().toLowerCase() as PanelThemeId;
  return key in PANEL_THEMES ? key : "emerald";
}