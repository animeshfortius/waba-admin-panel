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
      className="space-y-5 w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] p-4 sm:p-6 text-xs text-slate-900"
      style={headingFont}
    >
      <div className={`${cardBase} p-5 flex items-center justify-between gap-4 relative overflow-hidden`}>
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="space-y-1">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            Dashboard › Automation › AI Chatbot
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
            2. AI Chatbot
          </h1>
        </div>
        <Link
          href="/dashboard/chatbot"
          className="border border-slate-200/90 hover:border-emerald-300 bg-slate-50 hover:bg-emerald-50 px-4 py-2.5 rounded-xl font-extrabold text-slate-800 hover:text-emerald-950 transition cursor-pointer"
        >
          ← Back
        </Link>
      </div>

      <div className={`${cardBase} p-6 text-slate-600 font-semibold`}>
        AI Chatbot page ready — yahan ka kaam aapke hisaab se banayenge.
      </div>
    </div>
  );
}