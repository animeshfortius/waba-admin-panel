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

  return (
    <div className="w-full max-w-none min-w-0 space-y-5 text-xs font-sans">
      <div className="w-full bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
        <div className="text-[11px] font-medium text-slate-400">
          Dashboard › Automation
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-0.5">
          Automation
        </h1>
      </div>

      <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AUTOMATION_MENUS.map((menu) => (
          <button
            key={menu.href}
            type="button"
            onClick={() => router.push(menu.href)}
            className="text-left p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-500 hover:shadow-sm transition cursor-pointer flex items-start gap-3.5 group"
          >
            <span className="text-2xl leading-none mt-0.5 group-hover:scale-105 transition">
              {menu.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm text-slate-900">
                {menu.number}. {menu.title}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {menu.subtitle}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}