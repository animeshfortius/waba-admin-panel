"use client";

import { useState, useEffect } from "react";

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

export default function LiveAgentPage() {
  const [currentAgent, setCurrentAgent] = useState<any>(null);
  const [view, setView] = useState<"menu" | "live" | "history">("menu");

  useEffect(() => {
    const ag = localStorage.getItem("currentAgent");
    if (ag) {
      try {
        setCurrentAgent(JSON.parse(ag));
      } catch {
        setCurrentAgent(null);
      }
    }
  }, []);

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 w-full text-xs text-slate-900 space-y-5"
      style={HEADING_FONT}
    >
      <div
        className={`${CARD_CLASS} px-5 py-4 flex flex-wrap justify-between items-center gap-3 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="text-[11px] text-slate-500 font-medium">
            Live Agents Configuration
          </div>
          <h1 className="text-lg font-black text-slate-950 tracking-tight mt-0.5">
            {currentAgent
              ? `Agent Workspace: ${currentAgent.name}`
              : "Live Agent Panel"}
          </h1>
        </div>
        <span className="bg-emerald-50 text-[#043629] border border-emerald-200 px-3.5 py-1.5 rounded-xl font-bold">
          Active Session
        </span>
      </div>

      {view === "menu" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto mt-10">
          <div
            onClick={() => setView("live")}
            className={`${CARD_CLASS} p-8 hover:border-[#043629]/60 transition cursor-pointer text-center space-y-4 group relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-3xl group-hover:scale-105 transition">
              🧑‍💼
            </div>
            <h3 className="font-black text-sm text-slate-950">Live Agents</h3>
            <p className="text-slate-500 text-xs">
              Manage your active live chats.
            </p>
          </div>

          <div
            onClick={() => setView("history")}
            className={`${CARD_CLASS} p-8 hover:border-[#043629]/60 transition cursor-pointer text-center space-y-4 group relative overflow-hidden`}
          >
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#f3f7f5] border border-slate-200 flex items-center justify-center text-3xl group-hover:scale-105 transition">
              📑
            </div>
            <h3 className="font-black text-sm text-slate-950">
              Live Agents History
            </h3>
            <p className="text-slate-500 text-xs">
              View and search agent chat history.
            </p>
          </div>
        </div>
      )}

      {view === "live" && (
        <div className={`${CARD_CLASS} p-6 space-y-4`}>
          <button
            onClick={() => setView("menu")}
            className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] font-bold px-4 py-2 rounded-xl cursor-pointer transition"
          >
            ⬅ Back to Menu
          </button>
          <div className="border border-dashed border-emerald-300 bg-[#f3f7f5]/70 rounded-2xl p-12 text-center text-slate-600 font-semibold">
            💬 Active Live Customer Chats Interface
          </div>
        </div>
      )}

      {view === "history" && (
        <div className={`${CARD_CLASS} p-6 space-y-4`}>
          <button
            onClick={() => setView("menu")}
            className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] font-bold px-4 py-2 rounded-xl cursor-pointer transition"
          >
            ⬅ Back to Menu
          </button>
          <div className="border border-dashed border-emerald-300 bg-[#f3f7f5]/70 rounded-2xl p-12 text-center text-slate-600 font-semibold">
            📑 Historical Chat Logs &amp; Audit
          </div>
        </div>
      )}
    </div>
  );
}