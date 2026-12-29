"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  ShoppingBag,
  IndianRupee,
  ShoppingCart,
  Users,
  Clock,
  CalendarRange,
} from "lucide-react";

export default function CommerceActivityPage() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalItems: 0,
    totalItemsSold: 0,
    uniqueBuyers: 0,
    avgOrderValue: 0,
  });
  const [revenueOverTime, setRevenueOverTime] = useState<
    Array<{ date: string; revenue: number; orders: number }>
  >([]);
  const [revenueByCatalog, setRevenueByCatalog] = useState<
    Array<{ catalogId: string; catalogName: string; revenue: number; orders: number }>
  >([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (fromDate) q.set("from", fromDate);
      if (toDate) q.set("to", toDate);
      const res = await fetch(
        `/api/catalogs/activity${q.toString() ? `?${q}` : ""}`,
        {
          cache: "no-store",
          credentials: "include",
        }
      );
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary || summary);
        setRevenueOverTime(data.revenueOverTime || []);
        setRevenueByCatalog(data.revenueByCatalog || []);
      }
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    load();
  }, [load]);

  const maxTimeRevenue = useMemo(
    () => Math.max(1, ...revenueOverTime.map((d) => Number(d.revenue || 0))),
    [revenueOverTime]
  );

  const maxCatalogRevenue = useMemo(
    () => Math.max(1, ...revenueByCatalog.map((c) => Number(c.revenue || 0))),
    [revenueByCatalog]
  );

  const cardBase =
    "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-4 text-xs text-slate-900"
      style={headingFont}
    >
      <div
        className={`${cardBase} px-5 py-4 flex flex-wrap items-center justify-between gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="flex items-center gap-3 pt-0.5">
          <Link
            href="/dashboard/commerce"
            className="w-8 h-8 rounded-xl bg-[#f3f7f5] border border-slate-200 flex items-center justify-center text-[#043629] hover:bg-emerald-50 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-black text-slate-950 tracking-tight">
                Wa Catalog Activity
              </h1>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-[#043629] border border-emerald-200">
                WHATSAPP
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              All Channels › WA Message › Wa Catalog Activity
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#043629] text-xs font-extrabold text-white hover:bg-[#064e3b] transition cursor-pointer pt-2"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 bg-white border border-slate-200/85 rounded-xl px-3.5 py-2 text-xs shadow-[0_4px_14px_rgba(4,54,41,0.03)]">
          <CalendarRange className="w-4 h-4 text-emerald-700" />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="outline-none bg-transparent font-medium text-slate-800"
          />
          <span className="text-slate-400 font-bold">-</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="outline-none bg-transparent font-medium text-slate-800"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="ml-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className={`${cardBase} p-4 flex items-center gap-3`}>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5 text-[#043629]" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Total Orders
            </div>
            <div className="text-lg font-black text-slate-950 tabular-nums">
              {summary.totalOrders}
            </div>
          </div>
        </div>

        <div className={`${cardBase} p-4 flex items-center gap-3`}>
          <div className="w-10 h-10 rounded-xl bg-emerald-100/80 border border-emerald-200 flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5 text-emerald-700" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Total Revenue
            </div>
            <div className="text-lg font-black text-[#043629] tabular-nums">
              ₹{Number(summary.totalRevenue || 0).toFixed(2)}
            </div>
          </div>
        </div>

        <div className={`${cardBase} p-4 flex items-center gap-3`}>
          <div className="w-10 h-10 rounded-xl bg-[#f3f7f5] border border-slate-200 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5 text-emerald-700" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Total Items
            </div>
            <div className="text-lg font-black text-slate-950 tabular-nums">
              {summary.totalItems}
            </div>
          </div>
        </div>

        <div className={`${cardBase} p-4 flex items-center gap-3`}>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-amber-700" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Unique Buyers
            </div>
            <div className="text-lg font-black text-slate-950 tabular-nums">
              {summary.uniqueBuyers}
            </div>
          </div>
        </div>

        <div className={`${cardBase} p-4 flex items-center gap-3`}>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-[#043629]" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              Avg Order Value
            </div>
            <div className="text-lg font-black text-slate-950 tabular-nums">
              ₹{Number(summary.avgOrderValue || 0).toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className={`${cardBase} p-5 space-y-4`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-950">Revenue Report</h2>
          <span className="text-[11px] font-semibold text-slate-500">
            {fromDate || toDate
              ? `${fromDate || "Start"} → ${toDate || "Latest"}`
              : "All-time window"}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs overflow-hidden bg-[#f3f7f5]/40">
            <div className="flex justify-between px-4 py-3 bg-white">
              <span className="text-slate-500 font-medium">Total Revenue</span>
              <span className="font-extrabold text-[#043629] tabular-nums">
                ₹{Number(summary.totalRevenue || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between px-4 py-3 bg-white">
              <span className="text-slate-500 font-medium">Total Orders</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {summary.totalOrders}
              </span>
            </div>
            <div className="flex justify-between px-4 py-3 bg-white">
              <span className="text-slate-500 font-medium">
                Total Items Sold
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                {summary.totalItemsSold}
              </span>
            </div>
            <div className="flex justify-between px-4 py-3 bg-white">
              <span className="text-slate-500 font-medium">
                Avg. Order Value
              </span>
              <span className="font-bold text-slate-900 tabular-nums">
                ₹{Number(summary.avgOrderValue || 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 bg-white">
            <div className="text-xs font-extrabold text-[#043629] mb-3">
              Revenue Over Time
            </div>
            {revenueOverTime.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                No orders in range
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {revenueOverTime.map((d) => {
                  const pct = Math.max(
                    6,
                    Math.round((Number(d.revenue || 0) / maxTimeRevenue) * 100)
                  );
                  return (
                    <div key={d.date} className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-slate-600">
                          {d.date}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          ₹{Number(d.revenue || 0).toFixed(2)}{" "}
                          <span className="text-[10px] text-slate-400 font-normal">
                            ({d.orders})
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#f3f7f5] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 bg-white">
            <div className="text-xs font-extrabold text-[#043629] mb-3">
              Revenue by Catalog
            </div>
            {revenueByCatalog.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                No catalog sales yet
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {revenueByCatalog.map((c) => {
                  const pct = Math.max(
                    6,
                    Math.round(
                      (Number(c.revenue || 0) / maxCatalogRevenue) * 100
                    )
                  );
                  return (
                    <div key={c.catalogId} className="space-y-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="truncate font-medium text-slate-800">
                          {c.catalogName}
                        </span>
                        <span className="font-bold text-[#043629] tabular-nums shrink-0">
                          ₹{Number(c.revenue || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#f3f7f5] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#043629]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}