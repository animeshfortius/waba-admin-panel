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
      <div className="flex items-center gap-1.5" title="Select Panel Theme">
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
                  ? "scale-110 border-white ring-2 ring-[var(--panel-primary)] shadow-sm"
                  : "border-black/20 opacity-80 hover:opacity-100"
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
                    borderColor: t.swatchHex,
                    boxShadow: `0 0 0 2px ${t.swatchHex}33`,
                  }
                : undefined
            }
            className={`text-left rounded-2xl p-3.5 border transition cursor-pointer flex flex-col justify-between gap-2 ${
              isSelected
                ? "bg-white text-slate-900"
                : "border-slate-200 bg-white/90 text-slate-900 hover:border-slate-300"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="h-6 w-6 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: t.swatchHex }}
              />
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 truncate">
                {t.badge}
              </span>
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                {t.name}
              </div>
              <div className="text-[10px] font-medium text-slate-500 truncate mt-0.5">
                {t.designLabel}
              </div>
              <div
                className="text-[11px] font-semibold mt-1"
                style={{ color: isSelected ? t.swatchHex : "#64748b" }}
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