"use client";

import Link from "next/link";
import { Store, ClipboardList, ShoppingBag, ArrowUpRight } from "lucide-react";

export default function CommerceHubPage() {
  const cardBase =
    "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-5 text-xs text-slate-900"
      style={headingFont}
    >
      <div
        className={`${cardBase} px-5 py-4 flex items-center justify-between gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="flex items-center gap-3 pt-0.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#043629]">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
              Dashboard › WhatsApp Commerce
            </div>
            <h1 className="text-base font-black text-slate-950 tracking-tight">
              Commerce
            </h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
        <Link
          href="/dashboard/commerce/catalogs"
          className={`group ${cardBase} hover:border-[#043629]/60 p-6 transition flex flex-col items-center justify-center text-center gap-3.5 min-h-[175px] relative overflow-hidden`}
        >
          <div className="w-13 h-13 rounded-2xl bg-[#043629] text-emerald-300 flex items-center justify-center group-hover:scale-105 transition shadow-xs">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-950 inline-flex items-center gap-1">
              <span>Manage Catalog</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700 opacity-70 group-hover:opacity-100 transition" />
            </div>
            <div className="text-xs text-slate-500 mt-1">
              View and Manage Catalog
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/commerce/activity"
          className={`group ${cardBase} hover:border-[#043629]/60 p-6 transition flex flex-col items-center justify-center text-center gap-3.5 min-h-[175px] relative overflow-hidden`}
        >
          <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#043629] flex items-center justify-center group-hover:scale-105 transition">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-950 inline-flex items-center gap-1">
              <span>Catalog Activity</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700 opacity-70 group-hover:opacity-100 transition" />
            </div>
            <div className="text-xs text-slate-500 mt-1">
              View and Manage Catalog Activity
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}