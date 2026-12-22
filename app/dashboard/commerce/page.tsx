"use client";

import Link from "next/link";
import { Store, ClipboardList, ShoppingBag } from "lucide-react";

export default function CommerceHubPage() {
  return (
    <div className="min-h-screen bg-[#f4f7f6] p-6 space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-2xs flex items-center gap-2.5">
        <ShoppingBag className="w-4 h-4 text-emerald-700" />
        <h1 className="text-sm font-semibold text-slate-800">Commerce</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
        <Link
          href="/dashboard/commerce/catalogs"
          className="group bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-6 shadow-xs transition flex flex-col items-center justify-center text-center gap-3 min-h-[150px]"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Manage Catalog
            </div>
            <div className="text-xs text-slate-500 mt-1">
              View and Manage Catalog
            </div>
          </div>
        </Link>

        <Link
          href="/dashboard/commerce/activity"
          className="group bg-white border border-slate-200 hover:border-emerald-500 rounded-xl p-6 shadow-xs transition flex flex-col items-center justify-center text-center gap-3 min-h-[150px]"
        >
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-105 transition">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Catalog Activity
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