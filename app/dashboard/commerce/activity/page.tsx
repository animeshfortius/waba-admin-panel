"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, ShoppingBag, IndianRupee, ShoppingCart, Users, Clock } from "lucide-react";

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
  const [revenueOverTime, setRevenueOverTime] = useState<Array<{ date: string; revenue: number; orders: number }>>([]);
  const [revenueByCatalog, setRevenueByCatalog] = useState<Array<{ catalogId: string; catalogName: string; revenue: number; orders: number }>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (fromDate) q.set("from", fromDate);
      if (toDate) q.set("to", toDate);
      const res = await fetch(`/api/catalogs/activity${q.toString() ? `?${q}` : ""}`, {
        cache: "no-store",
        credentials: "include",
      });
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

  return (
    <div className="min-h-screen bg-[#f4f7f6] p-5 space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link href="/dashboard/commerce" className="text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-slate-900">Wa Catalog Activity</h1>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                WHATSAPP
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              All Channels › WA Message › Wa Catalog Activity
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs">
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="outline-none" />
        <span className="text-slate-400">-</span>
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="outline-none" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <ShoppingBag className="w-5 h-5 text-blue-600" />
          <div>
            <div className="text-[11px] text-slate-500">Total Orders</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{summary.totalOrders}</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <IndianRupee className="w-5 h-5 text-emerald-600" />
          <div>
            <div className="text-[11px] text-slate-500">Total Revenue</div>
            <div className="text-lg font-bold text-emerald-700 tabular-nums">
              ₹{Number(summary.totalRevenue || 0).toFixed(2)}
            </div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <ShoppingCart className="w-5 h-5 text-blue-500" />
          <div>
            <div className="text-[11px] text-slate-500">Total Items</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{summary.totalItems}</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <Users className="w-5 h-5 text-amber-500" />
          <div>
            <div className="text-[11px] text-slate-500">Unique Buyers</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">{summary.uniqueBuyers}</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
          <Clock className="w-5 h-5 text-rose-500" />
          <div>
            <div className="text-[11px] text-slate-500">Avg Order Value</div>
            <div className="text-lg font-bold text-slate-900 tabular-nums">
              ₹{Number(summary.avgOrderValue || 0).toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Revenue Report</h2>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 border border-slate-200 rounded-lg divide-y text-xs">
            <div className="flex justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Total Revenue</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                ₹{Number(summary.totalRevenue || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Total Orders</span>
              <span className="font-semibold tabular-nums">{summary.totalOrders}</span>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Total Items Sold</span>
              <span className="font-semibold tabular-nums">{summary.totalItemsSold}</span>
            </div>
            <div className="flex justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Avg. Order Value</span>
              <span className="font-semibold tabular-nums">
                ₹{Number(summary.avgOrderValue || 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs font-semibold text-slate-700 mb-2">Revenue Over Time</div>
            {revenueOverTime.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                No orders in range
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {revenueOverTime.map((d) => (
                  <div key={d.date} className="flex justify-between">
                    <span className="font-mono text-slate-600">{d.date}</span>
                    <span className="font-semibold tabular-nums">₹{d.revenue.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs font-semibold text-slate-700 mb-2">Revenue by Catalog</div>
            {revenueByCatalog.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                No catalog sales yet
              </div>
            ) : (
              <div className="space-y-1.5 text-xs">
                {revenueByCatalog.map((c) => (
                  <div key={c.catalogId} className="flex justify-between">
                    <span className="truncate">{c.catalogName}</span>
                    <span className="font-semibold tabular-nums">₹{c.revenue.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}