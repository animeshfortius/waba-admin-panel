"use client";

import { useState } from "react";
import ThemeSelector from "@/components/ThemeSelector";
import { usePanelTheme } from "@/components/PanelThemeProvider";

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

export default function GlobalThemeDock() {
  const { themeId, theme } = usePanelTheme();
  const [open, setOpen] = useState(false);

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 select-none text-xs"
      style={UI_FONT}
    >
      {open && (
        <div
          className={`${CARD_CLASS} bg-white/95 text-slate-900 shadow-2xl px-4 py-3 flex items-center gap-3.5 backdrop-blur-sm relative overflow-hidden`}
        >
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={TOP_BAR_GRADIENT}
          />
          <div className="text-left leading-tight pt-0.5">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Theme Dock</span>
            </div>
            <div className="text-xs font-black text-slate-950 mt-0.5">
              {theme.name}
            </div>
            <div
              className="text-[10px] font-medium text-slate-500"
              style={MONO_FONT}
            >
              All menus synced
            </div>
          </div>
          <div className="pt-0.5">
            <ThemeSelector value={themeId} compact />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Switch Panel Theme"
        className="h-10 px-4 rounded-full bg-[#043629] hover:bg-[#064e3b] text-white text-xs font-extrabold shadow-xl border border-white/25 flex items-center gap-2 cursor-pointer transition hover:scale-105"
      >
        <span
          className="h-2.5 w-2.5 rounded-full border border-white/80 shrink-0"
          style={{ backgroundColor: theme.swatchHex || "#34d399" }}
        />
        <span>{open ? "Close" : "Theme"}</span>
      </button>
    </div>
  );
}