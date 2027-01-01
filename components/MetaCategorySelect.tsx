"use client";

import React, { useMemo, useState } from "react";
import {
  META_CATEGORY_TREE,
  flattenCategoryTree,
  getChildrenAtPath,
  parseCategoryPath,
} from "@/lib/meta-categories";

interface Props {
  value: string;
  onChange: (nextCategory: string) => void;
  placeholder?: string;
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

export function MetaCategorySelect({
  value,
  onChange,
  placeholder = "Search or pick category...",
}: Props) {
  const [query, setQuery] = useState("");
  const [openSearch, setOpenSearch] = useState(false);

  const allPaths = useMemo(() => flattenCategoryTree(META_CATEGORY_TREE), []);
  const selectedParts = useMemo(() => parseCategoryPath(value), [value]);

  const levels = useMemo(() => {
    const result: { parts: string[]; options: string[] }[] = [];
    let currentParts: string[] = [];

    for (let depth = 0; depth < 4; depth++) {
      const nodes =
        depth === 0 ? META_CATEGORY_TREE : getChildrenAtPath(currentParts);
      if (!nodes.length) break;

      const options = nodes.map((n) => n.name);
      result.push({ parts: [...currentParts], options });

      const activeName = selectedParts[depth];
      if (!activeName || !options.includes(activeName)) break;
      currentParts = [...currentParts, activeName];
    }
    return result;
  }, [selectedParts]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allPaths.filter((p) => p.toLowerCase().includes(q)).slice(0, 30);
  }, [allPaths, query]);

  const handleLevelChange = (depth: number, nextName: string) => {
    const base = selectedParts.slice(0, depth);
    const nextParts = nextName ? [...base, nextName] : base;
    onChange(nextParts.join(" > "));
  };

  return (
    <div className="space-y-2 min-w-[240px] text-xs text-slate-900" style={UI_FONT}>
      <div className="relative">
        <input
          type="text"
          value={openSearch ? query : value}
          onFocus={() => {
            setQuery(value || "");
            setOpenSearch(true);
          }}
          onBlur={() => setTimeout(() => setOpenSearch(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenSearch(true);
          }}
          placeholder={placeholder}
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
        />
        {openSearch && matches.length > 0 && (
          <div
            className={`${CARD_CLASS} absolute z-50 mt-1.5 max-h-56 w-80 overflow-y-auto py-1 shadow-xl relative overflow-x-hidden`}
          >
            <div
              className="sticky top-0 inset-x-0 h-1 z-10"
              style={TOP_BAR_GRADIENT}
            />
            {matches.map((path) => (
              <button
                key={path}
                type="button"
                onMouseDown={() => {
                  onChange(path);
                  setQuery(path);
                  setOpenSearch(false);
                }}
                className="block w-full px-3.5 py-2 text-left text-[11px] font-medium text-slate-700 hover:bg-[#f3f7f5] hover:text-[#043629] cursor-pointer transition"
                style={MONO_FONT}
              >
                {path}
              </button>
            ))}
          </div>
        )}
      </div>

      {levels.map((lvl, idx) => (
        <select
          key={idx}
          value={selectedParts[idx] || ""}
          onChange={(e) => handleLevelChange(idx, e.target.value)}
          className="w-full px-3 py-1.5 text-[11px] font-semibold border border-slate-200 rounded-xl bg-[#f3f7f5] text-[#043629] focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer transition"
        >
          <option value="">
            {idx === 0
              ? "Select Category..."
              : `Select Sub-category ${idx}...`}
          </option>
          {lvl.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
}