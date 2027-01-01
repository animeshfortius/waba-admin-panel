"use client";

import { useEffect, useState } from "react";

interface CaptchaBoxProps {
  value: string;
  onChange: (val: string) => void;
  onCodeChange?: (generatedCode: string) => void;
  refreshTrigger?: number;
}

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const CAPTCHA_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCaptchaCode(length = 5): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * CAPTCHA_CHARS.length);
    result += CAPTCHA_CHARS[idx];
  }
  return result;
}

export default function CaptchaBox({
  value,
  onChange,
  onCodeChange,
  refreshTrigger = 0,
}: CaptchaBoxProps) {
  const [captchaCode, setCaptchaCode] = useState("");

  const refreshCaptcha = () => {
    const nextCode = generateCaptchaCode(5);
    setCaptchaCode(nextCode);
    onChange("");
    onCodeChange?.(nextCode);
  };

  useEffect(() => {
    refreshCaptcha();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  return (
    <div className="space-y-2 text-xs" style={UI_FONT}>
      <label className="block text-[10px] font-black uppercase tracking-[0.12em] text-[#043629]">
        Security Captcha (Case-Insensitive)
      </label>

      <div className="flex items-center gap-2.5">
        <div
          aria-label="Captcha code"
          className="select-none px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-base font-black tracking-[0.28em] text-[#043629] italic line-through decoration-slate-400/60 shadow-[0_4px_14px_rgba(4,54,41,0.04)] tabular-nums"
          style={MONO_FONT}
        >
          {captchaCode || "-----"}
        </div>

        <button
          type="button"
          onClick={refreshCaptcha}
          title="Refresh Captcha"
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-xs font-extrabold text-[#043629] transition cursor-pointer"
        >
          ↻ Refresh
        </button>
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter captcha shown above"
        autoComplete="off"
        className="w-full rounded-xl border border-slate-200 bg-[#f3f7f5] focus:bg-white px-3.5 py-2.5 text-xs font-bold tracking-[0.18em] text-slate-900 placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
        style={MONO_FONT}
      />
    </div>
  );
}