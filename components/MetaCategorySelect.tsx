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
    <div className="space-y-1.5 min-w-[240px]">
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
          className="w-full px-2 py-1.5 text-xs border rounded bg-white"
        />
        {openSearch && matches.length > 0 && (
          <div className="absolute z-50 mt-1 max-h-52 w-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
            {matches.map((path) => (
              <button
                key={path}
                type="button"
                onMouseDown={() => {
                  onChange(path);
                  setQuery(path);
                  setOpenSearch(false);
                }}
                className="block w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-emerald-50 cursor-pointer"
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
          className="w-full px-2 py-1 text-[11px] border rounded bg-slate-50 text-slate-700"
        >
          <option value="">
            {idx === 0 ? "Select Category..." : `Select Sub-category ${idx}...`}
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