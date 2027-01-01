"use client";

import React from "react";
import Link from "next/link";

export default function AiChatbotPage() {
  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  return (
    <div
      className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-slate-900"
      style={headingFont}
    >
      <header className="sticky top-0 z-20 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="flex w-full flex-col gap-3 px-4 py-4 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
                Dashboard › Automation › AI Chatbot
              </span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950 tabular-nums">
              2. AI Chatbot
            </h1>
          </div>

          <Link
            href="/dashboard/automation"
            className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-4 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950 cursor-pointer"
          >
            ← Back
          </Link>
        </div>
      </header>

      <div className="w-full max-w-none px-4 py-5 sm:px-6">
        <div className={`${cardBase} p-6 text-xs font-semibold text-slate-600`}>
          AI Chatbot page ready — yahan ka kaam aapke hisaab se banayenge.
        </div>
      </div>
    </div>
  );
}