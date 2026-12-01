"use client";

import React, { useState } from "react";

interface LogoUploaderProps {
  value: string;
  onChange: (logoDataUrl: string) => void;
}

const MAX_FILE_BYTES = 50 * 1024; // 50 KB
const MAX_WIDTH = 180;
const MAX_HEIGHT = 50;

export default function LogoUploader({ value, onChange }: LogoUploaderProps) {
  const [errorMsg, setErrorMsg] = useState<string>("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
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
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-gray-700">
        Brand Logo Upload
      </label>

      <input
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleFileChange}
        className="block w-full text-xs text-gray-700 border border-gray-300 rounded-lg p-2 bg-white file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
      />

      <p className="text-[11px] text-gray-500">
        Max size: <span className="font-semibold">50 KB</span> | Max dimensions:{" "}
        <span className="font-semibold">180px (Width) × 50px (Height)</span>
      </p>

      {errorMsg && (
        <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </div>
      )}

      {value && !errorMsg && (
        <div className="flex items-center justify-between bg-gray-50 border rounded-lg p-2.5">
          <div className="flex items-center gap-3">
            <img
              src={value}
              alt="Logo Preview"
              style={{ maxWidth: "180px", maxHeight: "50px" }}
              className="object-contain"
            />
            <span className="text-[11px] text-emerald-700 font-medium">
              Logo ready
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs text-red-600 hover:underline cursor-pointer"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}