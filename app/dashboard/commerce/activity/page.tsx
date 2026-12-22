"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  IndianRupee,
  Package,
  Users,
  TrendingUp,
  RefreshCw,
  ArrowLeft,
  Calendar,
  ExternalLink,
  X,
} from "lucide-react";

interface ActivitySummary {
  totalOrders: number;
  totalRevenue: number;
  totalItems: number;
  totalItemsSold: number;
  uniqueBuyers: number;
  avgOrderValue: number;
}

interface RevenueDayPoint {
  date: string;
  revenue: number;
  orders: number;
}

interface RevenueCatalogPoint {
  catalogId: string;
  catalogName: string;
  channelNumber: number;
  revenue: number;
  orders: number;
}

interface CatalogOrderRecord {
  id: string;
  catalogId: string;
  channelNumber: number;
  orderMessageId?: string | null;
  itemsJson?: Array<{
    product_retailer_id?: string;
    quantity?: number;
    item_price?: number;
    currency?: string;
  }> | null;
  buyerPhone: string;
  buyerName?: string | null;
  itemsCount: number;
  totalAmount: number;
  currency: string;
  status: string;
  notes?: string | null;
  orderedAt: string;
  catalog?: {
    id: string;
    name: string;
    metaCatalogId?: string | null;
    channelNumber?: number;
  } | null;
}

interface WabaOption {
  id: string;
  wabaId: string;
  displayPhone?: string | null;
}

export default function CommerceActivityPage() {
  const [wabaAccounts, setWabaAccounts] = useState<WabaOption[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const [summary, setSummary] = useState<ActivitySummary>({
    totalOrders: 0,
    totalRevenue: 0,
    totalItems: 0,
    totalItemsSold: 0,
    uniqueBuyers: 0,
    avgOrderValue: 0,
  });
  const [revenueOverTime, setRevenueOverTime] = useState<RevenueDayPoint[]>([]);
  const [revenueByCatalog, setRevenueByCatalog] = useState<
    RevenueCatalogPoint[]
  >([]);
  const [recentOrders, setRecentOrders] = useState<CatalogOrderRecord[]>([]);
  const [selectedOrder, setSelectedOrder] =
    useState<CatalogOrderRecord | null>(null);

  useEffect(() => {
    fetch("/api/catalogs/sync", {
      cache: "no-store",
      credentials: "include",
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.wabaAccounts)) {
          setWabaAccounts(d.wabaAccounts);
          const stored =
            typeof window !== "undefined"
              ? localStorage.getItem("activeWabaId") || ""
              : "";
          const valid = d.wabaAccounts.find(
            (w: WabaOption) => w.wabaId === stored
          );
          if (valid) setSelectedWabaId(valid.wabaId);
        }
      })
      .catch(() => {});
  }, []);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (selectedWabaId) params.set("wabaId", selectedWabaId);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);

      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(`/api/catalogs/activity${qs}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();

      if (data.success) {
        setSummary(
          data.summary || {
            totalOrders: 0,
            totalRevenue: 0,
            totalItems: 0,
            totalItemsSold: 0,
            uniqueBuyers: 0,
            avgOrderValue: 0,
          }
        );
        setRevenueOverTime(
          Array.isArray(data.revenueOverTime) ? data.revenueOverTime : []
        );
        setRevenueByCatalog(
          Array.isArray(data.revenueByCatalog) ? data.revenueByCatalog : []
        );
        setRecentOrders(
          Array.isArray(data.recentOrders) ? data.recentOrders : []
        );
      } else {
        setError(data.error || "Failed to load catalog activity.");
      }
    } catch (err: any) {
      setError(err?.message || "Network error loading catalog activity.");
    } finally {
      setLoading(false);
    }
  }, [selectedWabaId, fromDate, toDate]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const maxDailyRevenue = Math.max(
    1,
    ...revenueOverTime.map((d) => Number(d.revenue || 0))
  );

  return (
    <div className="w-full px-6 py-6 space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="text-xs text-slate-400">Commerce › Activity</div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-emerald-600" />
            <span>Catalog Orders &amp; Revenue Activity</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track incoming WhatsApp cart orders, revenue trends, and unique
            buyers across connected catalogs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/commerce/catalogs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Manage Catalogs</span>
          </Link>

          <select
            value={selectedWabaId}
            onChange={(e) => setSelectedWabaId(e.target.value)}
            className="max-w-[230px] truncate px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
          >
            <option value="">All WABA Channels</option>
            {wabaAccounts.map((w) => (
              <option key={w.id} value={w.wabaId}>
                {w.displayPhone || w.wabaId}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="outline-none text-slate-700"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="outline-none text-slate-700"
            />
          </div>

          {(fromDate || toDate || selectedWabaId) && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
                setSelectedWabaId("");
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={loadActivity}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.totalOrders}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Total Revenue</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 tabular-nums mt-1.5">
            ₹{Number(summary.totalRevenue || 0).toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Items Sold</span>
            <Package className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.totalItemsSold}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Across {summary.totalItems} catalog SKUs
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Unique Buyers</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.uniqueBuyers}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-500">
            <span>Avg Order Value</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            ₹{Number(summary.avgOrderValue || 0).toFixed(2)}
          </div>
        </div>
      </div>

      {/* Revenue Over Time & Breakdown by Catalog */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Daily Revenue &amp; Order Trend
            </h2>
            <span className="text-xs text-slate-400">
              {revenueOverTime.length} active day(s)
            </span>
          </div>

          {revenueOverTime.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No order trend data for the selected filter.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {revenueOverTime.map((pt) => {
                const widthPct = Math.max(
                  4,
                  Math.round((Number(pt.revenue || 0) / maxDailyRevenue) * 100)
                );
                return (
                  <div key={pt.date} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-600">{pt.date}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        ₹{Number(pt.revenue || 0).toFixed(2)} ({pt.orders}{" "}
                        {pt.orders === 1 ? "order" : "orders"})
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Revenue by Catalog
          </h2>

          {revenueByCatalog.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No catalog sales recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {revenueByCatalog.map((cat) => (
                <div
                  key={cat.catalogId}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 truncate">
                      {cat.catalogName}
                    </div>
                    <div className="text-xs text-slate-500">
                      Channel #{cat.channelNumber} • {cat.orders} order(s)
                    </div>
                  </div>
                  <div className="font-semibold text-sm text-emerald-700 tabular-nums shrink-0">
                    ₹{Number(cat.revenue || 0).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent WhatsApp Cart Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent WhatsApp Cart Orders
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any order to inspect itemized SKUs sent by the customer on
              WhatsApp.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Showing {recentOrders.length} latest
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading orders...
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No WhatsApp catalog orders received yet. Once a customer submits a
            cart on WhatsApp, it will appear here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/70">
                  <th className="py-3.5 px-4">Date &amp; Time</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Catalog</th>
                  <th className="py-3.5 px-4">Items</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentOrders.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => setSelectedOrder(ord)}
                    className="hover:bg-slate-50/80 cursor-pointer"
                  >
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {new Date(ord.orderedAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {ord.buyerName || ord.buyerPhone}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {ord.buyerPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      <div className="font-medium">
                        {ord.catalog?.name || "WhatsApp Catalog"}
                      </div>
                      {ord.catalog?.metaCatalogId && (
                        <div className="font-mono text-slate-400">
                          {ord.catalog.metaCatalogId}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums font-medium text-slate-800">
                      {ord.itemsCount}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {ord.currency} {Number(ord.totalAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                        {ord.status || "RECEIVED"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(ord);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-300 hover:bg-slate-100 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Line-Items Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">
                  Order Details
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedOrder.buyerName || selectedOrder.buyerPhone} (
                  {selectedOrder.buyerPhone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Catalog:</span>
                <span className="font-medium text-slate-900">
                  {selectedOrder.catalog?.name || "WhatsApp Catalog"}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Ordered At:</span>
                <span>{new Date(selectedOrder.orderedAt).toLocaleString()}</span>
              </div>
              {selectedOrder.notes && (
                <div className="p-2.5 rounded-lg bg-slate-50 border text-slate-700">
                  <strong>Customer Note:</strong> {selectedOrder.notes}
                </div>
              )}
            </div>

            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-500">
                  <tr>
                    <th className="p-2.5">SKU / Retailer ID</th>
                    <th className="p-2.5">Qty</th>
                    <th className="p-2.5 text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {Array.isArray(selectedOrder.itemsJson) &&
                  selectedOrder.itemsJson.length > 0 ? (
                    selectedOrder.itemsJson.map((line, i) => (
                      <tr key={i}>
                        <td className="p-2.5 font-mono text-slate-800">
                          {line.product_retailer_id || "SKU"}
                        </td>
                        <td className="p-2.5 tabular-nums">
                          {line.quantity || 1}
                        </td>
                        <td className="p-2.5 text-right tabular-nums">
                          {line.currency || selectedOrder.currency}{" "}
                          {Number(line.item_price || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={3}
                        className="p-3 text-center text-slate-400"
                      >
                        Item breakdown not attached ({selectedOrder.itemsCount}{" "}
                        item(s))
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <span className="text-sm font-semibold text-slate-700">
                Total Amount
              </span>
              <span className="text-lg font-bold text-emerald-700 tabular-nums">
                {selectedOrder.currency}{" "}
                {Number(selectedOrder.totalAmount || 0).toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}