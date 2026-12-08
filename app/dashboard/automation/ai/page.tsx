"use client";

import React from "react";
import Link from "next/link";

export default function AiChatbotPage() {
  return (
    <div className="space-y-5 w-full max-w-none min-w-0 text-xs font-sans">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-medium text-slate-400">
            Dashboard › Automation › AI Chatbot
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            2. AI Chatbot
          </h1>
        </div>
        <Link
          href="/dashboard/chatbot"
          className="border border-slate-200 px-3.5 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
        >
          ← Back
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 text-slate-500">
        AI Chatbot page ready — yahan ka kaam aapke hisaab se banayenge.
      </div>
    </div>
  );
}