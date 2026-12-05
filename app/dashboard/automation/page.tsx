"use client";

import React, { useState } from "react";

type AutomationMenuKey =
  | "CHATBOT_BUILDER"
  | "AI_CHATBOT"
  | "WHATSAPP_FLOWS"
  | "QR_CODE";

const AUTOMATION_MENUS: {
  key: AutomationMenuKey;
  number: string;
  title: string;
  subtitle: string;
  icon: string;
}[] = [
  {
    key: "CHATBOT_BUILDER",
    number: "1",
    title: "Chatbot Builder",
    subtitle: "Flow setup & automation rules",
    icon: "🔀",
  },
  {
    key: "AI_CHATBOT",
    number: "2",
    title: "AI Chatbot",
    subtitle: "AI assistant configuration",
    icon: "🤖",
  },
  {
    key: "WHATSAPP_FLOWS",
    number: "3",
    title: "WhatsApp Flows",
    subtitle: "Interactive WhatsApp screens",
    icon: "📲",
  },
  {
    key: "QR_CODE",
    number: "4",
    title: "QR Code",
    subtitle: "Chat entry QR codes",
    icon: "🔳",
  },
];

export default function AutomationPage() {
  const [selectedMenu, setSelectedMenu] =
    useState<AutomationMenuKey>("CHATBOT_BUILDER");

  const activeItem =
    AUTOMATION_MENUS.find((item) => item.key === selectedMenu) ||
    AUTOMATION_MENUS[0];

  return (
    <div className="space-y-5 max-w-7xl mx-auto text-xs font-sans">
      {/* Top Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5">
        <div className="text-[11px] font-medium text-slate-400">
          Dashboard › Automation
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-0.5">
          Automation
        </h1>
      </div>

      {/* 4 Proper Menu Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AUTOMATION_MENUS.map((menu) => {
          const isSelected = selectedMenu === menu.key;
          return (
            <button
              key={menu.key}
              type="button"
              onClick={() => setSelectedMenu(menu.key)}
              className={`text-left p-4 rounded-2xl border transition cursor-pointer flex items-start gap-3 ${
                isSelected
                  ? "bg-emerald-50/70 border-emerald-600 shadow-sm ring-2 ring-emerald-500/15"
                  : "bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/60"
              }`}
            >
              <span className="text-xl leading-none mt-0.5">{menu.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-slate-900">
                  {menu.number}. {menu.title}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {menu.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Option Workspace Area */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{activeItem.icon}</span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {activeItem.number}. {activeItem.title}
              </h2>
              <p className="text-[11px] text-slate-500">
                {activeItem.subtitle}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
            Selected
          </span>
        </div>

        <div className="text-xs text-slate-500 py-8 text-center">
          <strong>
            {activeItem.number}. {activeItem.title}
          </strong>{" "}
          ke andar ka kaam aapke batane ke hisaab se add kiya jayega.
        </div>
      </div>
    </div>
  );
}