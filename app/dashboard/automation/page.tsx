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
      className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] p-4 sm:p-6 space-y-4 text-xs text-slate-900"
      style={headingFont}
    >
      <div className={`w-full ${cardBase} p-5 relative overflow-hidden`}>
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="pt-0.5">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            Dashboard › Automation
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Automation
          </h1>
        </div>
      </div>

      <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AUTOMATION_MENUS.map((menu) => (
          <button
            key={menu.href}
            type="button"
            onClick={() => router.push(menu.href)}
            className={`text-left p-5 rounded-2xl bg-white border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)] hover:border-emerald-400 hover:bg-emerald-50/35 transition cursor-pointer flex items-start gap-3.5 group`}
          >
            <span className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              {menu.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-black text-sm text-[#043629] group-hover:text-emerald-800 transition tabular-nums">
                {menu.number}. {menu.title}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 font-medium">
                {menu.subtitle}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}