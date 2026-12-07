"use client";

import { useState } from "react";
import ThemeSelector from "@/components/ThemeSelector";
import { usePanelTheme } from "@/components/PanelThemeProvider";

export default function GlobalThemeDock() {
  const { themeId, theme } = usePanelTheme();
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 select-none">
      {open && (
        <div className="bg-white/95 text-slate-900 border border-slate-200 shadow-2xl rounded-2xl px-3.5 py-2.5 flex items-center gap-3 backdrop-blur-sm">
          <div className="text-left leading-tight">
            <div className="text-[11px] font-extrabold text-slate-800">
              {theme.name}
            </div>
            <div className="text-[10px] font-medium text-slate-500">
              All menus synced
            </div>
          </div>
          <ThemeSelector value={themeId} compact />
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Switch Panel Theme"
        className="h-10 px-3.5 rounded-full text-white text-xs font-extrabold shadow-xl border border-white/30 flex items-center gap-2 cursor-pointer transition hover:scale-105"
        style={{ backgroundColor: theme.swatchHex }}
      >
        <span className="h-2.5 w-2.5 rounded-full bg-white" />
        <span>{open ? "Close" : "Theme"}</span>
      </button>
    </div>
  );
}