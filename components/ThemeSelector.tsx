"use client";

import {
  PANEL_THEME_LIST,
  PanelThemeId,
  normalizePanelTheme,
} from "@/lib/panelThemes";
import { usePanelTheme } from "@/components/PanelThemeProvider";

interface ThemeSelectorProps {
  value?: string | null;
  onChange?: (themeId: PanelThemeId) => void;
  compact?: boolean;
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

export default function ThemeSelector({
  value,
  onChange,
  compact = false,
}: ThemeSelectorProps) {
  const { themeId, setThemeId } = usePanelTheme();
  const activeId = value ? normalizePanelTheme(value) : themeId;

  const handleSelect = (nextId: PanelThemeId) => {
    setThemeId(nextId);
    onChange?.(nextId);
  };

  if (compact) {
    return (
      <div
        className="flex items-center gap-1.5"
        title="Select Panel Theme"
        style={UI_FONT}
      >
        {PANEL_THEME_LIST.map((t) => {
          const isSelected = t.id === activeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelect(t.id)}
              aria-label={`Switch to ${t.name}`}
              title={`${t.name} (${t.badge})`}
              className={`h-6 w-6 rounded-full flex items-center justify-center transition cursor-pointer border ${
                isSelected
                  ? "scale-110 border-white ring-2 ring-[#043629] shadow-sm"
                  : "border-slate-300 opacity-80 hover:opacity-100"
              }`}
              style={{ backgroundColor: t.swatchHex }}
            >
              {isSelected ? (
                <span className="h-2 w-2 rounded-full bg-white" />
              ) : null}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs text-slate-900"
      style={UI_FONT}
    >
      {PANEL_THEME_LIST.map((t) => {
        const isSelected = t.id === activeId;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => handleSelect(t.id)}
            style={
              isSelected
                ? {
                    borderColor: "#043629",
                    boxShadow: "0 0 0 2px rgba(4, 54, 41, 0.16)",
                  }
                : undefined
            }
            className={`${CARD_CLASS} relative overflow-hidden text-left p-4 transition cursor-pointer flex flex-col justify-between gap-2.5 ${
              isSelected
                ? "bg-white text-slate-950"
                : "bg-[#f3f7f5]/75 text-slate-900 hover:bg-white hover:border-slate-300"
            }`}
          >
            {isSelected && (
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={TOP_BAR_GRADIENT}
              />
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span
                className="h-6 w-6 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: t.swatchHex }}
              />
              <span
                className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#f3f7f5] text-[#043629] border border-slate-200 truncate"
                style={MONO_FONT}
              >
                {t.badge}
              </span>
            </div>

            <div>
              <div className="text-xs font-black text-slate-950">
                {t.name}
              </div>
              <div className="text-[10px] font-medium text-slate-500 truncate mt-0.5">
                {t.designLabel}
              </div>
              <div
                className="text-[11px] font-extrabold mt-1.5"
                style={{ color: isSelected ? "#043629" : "#64748b" }}
              >
                {isSelected ? "Active Everywhere" : "Click to apply"}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}