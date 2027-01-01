"use client";

import React, { useState } from "react";

interface LogoUploaderProps {
  value: string;
  onChange: (logoDataUrl: string) => void;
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

const MAX_FILE_BYTES = 50 * 1024; // 50 KB
const MAX_WIDTH = 180;
const MAX_HEIGHT = 50;

export default function LogoUploader({ value, onChange }: LogoUploaderProps) {
  const [errorMsg, setErrorMsg] = useState<string>("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/svg+xml",
    ];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg("Sirf PNG, JPG, WEBP ya SVG image allow hai.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      setErrorMsg(`File size ${kb} KB hai. Maximum 50 KB allowed hai.`);
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const img = new Image();

      img.onload = () => {
        if (img.naturalWidth > MAX_WIDTH || img.naturalHeight > MAX_HEIGHT) {
          setErrorMsg(
            `Image size ${img.naturalWidth}x${img.naturalHeight}px hai. Maximum ${MAX_WIDTH}x${MAX_HEIGHT}px (Width up to 180px, Height up to 50px) allowed hai.`
          );
          e.target.value = "";
          return;
        }

        setErrorMsg("");
        onChange(result);
      };

      img.onerror = () => {
        setErrorMsg("Invalid image file. Kripya dobara try karein.");
        e.target.value = "";
      };

      img.src = result;
    };

    reader.onerror = () => {
      setErrorMsg("File read karne mein error aaya.");
      e.target.value = "";
    };

    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-2.5 text-xs text-slate-900" style={UI_FONT}>
      <label className="block text-[10px] font-black uppercase tracking-[0.12em] text-[#043629]">
        Brand Logo Upload
      </label>

      <input
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleFileChange}
        className="block w-full text-xs text-slate-700 border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] focus:bg-white file:mr-3 file:py-1.5 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-extrabold file:bg-[#043629] file:text-white hover:file:bg-[#064e3b] cursor-pointer transition"
      />

      <p className="text-[11px] text-slate-500" style={MONO_FONT}>
        Max size: <span className="font-bold text-[#043629]">50 KB</span> | Max
        dimensions:{" "}
        <span className="font-bold text-[#043629]">180px × 50px</span>
      </p>

      {errorMsg && (
        <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
          {errorMsg}
        </div>
      )}

      {value && !errorMsg && (
        <div
          className={`${CARD_CLASS} flex items-center justify-between gap-3 bg-[#f3f7f5] px-4 py-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={value}
              alt="Logo Preview"
              style={{ maxWidth: "180px", maxHeight: "50px" }}
              className="object-contain rounded bg-white p-1 border border-slate-200/80"
            />
            <span className="text-[11px] text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shrink-0">
              Logo ready
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs font-extrabold text-rose-700 hover:underline cursor-pointer shrink-0"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}