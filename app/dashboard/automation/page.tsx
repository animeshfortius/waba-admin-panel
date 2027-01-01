"use client";

import React from "react";
import { useRouter } from "next/navigation";

interface AutomationMenuCard {
  number: string;
  title: string;
  subtitle: string;
  href: string;
  icon: string;
}

const AUTOMATION_MENUS: AutomationMenuCard[] = [
  {
    number: "1",
    title: "Chatbot Builder",
    subtitle: "Open Chatbot Builder page",
    href: "/dashboard/automation/builder",
    icon: "🔀",
  },
  {
    number: "2",
    title: "AI Chatbot",
    subtitle: "Open AI Chatbot page",
    href: "/dashboard/automation/ai",
    icon: "🤖",
  },
  {
    number: "3",
    title: "WhatsApp Flows",
    subtitle: "Open WhatsApp Flows page",
    href: "/dashboard/automation/flows",
    icon: "📲",
  },
  {
    number: "4",
    title: "QR Code",
    subtitle: "Open QR Code page",
    href: "/dashboard/automation/qr-code",
    icon: "🔳",
  },
];

export default function AutomationPage() {
  const router = useRouter();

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
                Dashboard › Automation
              </span>
            </div>
            <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950">
              Automation
            </h1>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold font-mono text-emerald-800 tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {AUTOMATION_MENUS.length} Modules
          </span>
        </div>
      </header>

      <div className="grid w-full max-w-none grid-cols-1 gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {AUTOMATION_MENUS.map((menu) => (
          <button
            key={menu.href}
            type="button"
            onClick={() => router.push(menu.href)}
            className={`${cardBase} group flex cursor-pointer items-start gap-3.5 p-5 text-left transition hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-50/35`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-50 text-xl transition group-hover:scale-105 group-hover:border-emerald-400 group-hover:bg-[#043629] group-hover:text-white">
              {menu.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-black tracking-tight text-[#043629] transition group-hover:text-emerald-800 tabular-nums">
                  {menu.number}. {menu.title}
                </span>
                <span className="shrink-0 font-mono text-xs font-black text-emerald-700 transition group-hover:translate-x-0.5">
                  →
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500">
                {menu.subtitle}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}