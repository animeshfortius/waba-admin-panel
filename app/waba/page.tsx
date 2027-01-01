"use client";

import { useState } from "react";
import { ShieldCheck, RefreshCw, AlertTriangle } from "lucide-react";

interface WabaAccount {
  id: string;
  name: string;
  phone: string;
  phoneId: string;
  quality: "HIGH" | "LOW";
  tier: string;
  status: "CONNECTED" | "FLAGGED";
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const INITIAL_WABA_ACCOUNTS: WabaAccount[] = [
  {
    id: "WABA-01",
    name: "Acme Corp Main",
    phone: "+91 9876543210",
    phoneId: "109283746",
    quality: "HIGH",
    tier: "100K/day",
    status: "CONNECTED",
  },
  {
    id: "WABA-02",
    name: "Global Retail Support",
    phone: "+91 9711223344",
    phoneId: "584930219",
    quality: "HIGH",
    tier: "10K/day",
    status: "CONNECTED",
  },
  {
    id: "WABA-03",
    name: "Zeta Marketing",
    phone: "+91 9988776655",
    phoneId: "991827364",
    quality: "LOW",
    tier: "1K/day",
    status: "FLAGGED",
  },
];

export default function WabaAccountsPage() {
  const [wabaAccounts] = useState<WabaAccount[]>(INITIAL_WABA_ACCOUNTS);
  const [refreshing, setRefreshing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string>("");

  const handleRefreshHealth = () => {
    setRefreshing(true);
    setTimeout(() => {
      setLastChecked(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
      setRefreshing(false);
    }, 450);
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › WABA Health</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            WABA Accounts &amp; Phone Health
          </h1>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Monitor WhatsApp Business Accounts, phone number health, and
            messaging limit tiers.
          </p>
        </div>

        {lastChecked && (
          <span
            className="text-[11px] font-bold text-[#043629] bg-[#f3f7f5] border border-slate-200 px-3 py-1.5 rounded-xl tabular-nums"
            style={MONO_FONT}
          >
            Checked: {lastChecked}
          </span>
        )}
      </header>

      <div className={`${CARD_CLASS} overflow-hidden relative`}>
        <div className="p-5 border-b border-slate-100 bg-[#f3f7f5] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-black text-[#043629]">
            Registered WABA Phone Numbers
          </h2>
          <button
            type="button"
            onClick={handleRefreshHealth}
            disabled={refreshing}
            className="text-[#043629] hover:bg-emerald-50 text-xs font-extrabold flex items-center gap-1.5 bg-white border border-slate-200 px-3.5 py-2 rounded-xl transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Refreshing..." : "Refresh Health"}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] text-[#043629] text-[10px] font-black uppercase tracking-[0.1em] border-b border-slate-200/80">
                <th className="p-4">Account Name</th>
                <th className="p-4">Phone Number</th>
                <th className="p-4">Phone Number ID</th>
                <th className="p-4">Messaging Tier</th>
                <th className="p-4">Quality Rating</th>
                <th className="p-4">Connection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wabaAccounts.map((waba) => (
                <tr
                  key={waba.id}
                  className="hover:bg-[#f3f7f5]/80 transition-colors"
                >
                  <td className="p-4 font-bold text-slate-950">{waba.name}</td>
                  <td
                    className="p-4 text-slate-800 tabular-nums"
                    style={MONO_FONT}
                  >
                    {waba.phone}
                  </td>
                  <td
                    className="p-4 text-[11px] text-slate-500 tabular-nums"
                    style={MONO_FONT}
                  >
                    {waba.phoneId}
                  </td>
                  <td
                    className="p-4 text-slate-700 font-semibold tabular-nums"
                    style={MONO_FONT}
                  >
                    {waba.tier}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${
                        waba.quality === "HIGH"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-rose-50 text-rose-800 border-rose-200"
                      }`}
                    >
                      {waba.quality === "HIGH" ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {waba.quality}
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                        waba.status === "CONNECTED"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-rose-50 text-rose-800 border-rose-200"
                      }`}
                    >
                      {waba.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}