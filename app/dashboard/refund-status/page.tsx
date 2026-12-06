"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RefreshCw,
  ShieldAlert,
  Wallet,
  Users,
  Layers,
  CheckCircle2,
  Play,
} from "lucide-react";

interface SettlementRow {
  id: string;
  monthKey: string;
  resellerId: string;
  resellerName: string;
  resellerEmail: string;
  resellerRole: string;
  parentName: string;
  totalUsers: number;
  totalUnits: number;
  totalRefund: string;
  totalRefundValue: number;
  currentActualBalance: string;
  status: string;
  creditedAt: string;
  periodStart: string;
  periodEnd: string;
  notes: string;
}

interface CategoryBreakdown {
  category: string;
  billableUnits: number;
  childRate: number;
  parentRate: number;
  marginPerUnit: number;
  refundAmount: number;
}

interface PerUserRow {
  settlementId: string;
  monthKey: string;
  beneficiaryId: string;
  beneficiaryName: string;
  sourceUserId: string;
  sourceUserName: string;
  sourceUserEmail: string;
  sourceUserRole: string;
  billableUnits: number;
  refundAmount: number;
  refundAmountFormatted: string;
  categories: CategoryBreakdown[];
}

interface RefundStatusPayload {
  success: boolean;
  role: string;
  isSuperAdmin: boolean;
  summary: {
    totalRefund: string;
    totalRefundValue: number;
    resellersSettled: number;
    subUsersCount: number;
    totalBillableUnits: number;
  };
  settlements: SettlementRow[];
  perUserBreakdown: PerUserRow[];
  filters: {
    resellers: Array<{ id: string; name: string; email: string; role: string }>;
    subUsers: Array<{ id: string; name: string; email: string; role: string }>;
  };
}

export default function RefundStatusPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [runningCron, setRunningCron] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionBanner, setActionBanner] = useState("");

  const [monthKey, setMonthKey] = useState("");
  const [resellerId, setResellerId] = useState("ALL");
  const [userId, setUserId] = useState("ALL");
  const [selectedSettlementId, setSelectedSettlementId] = useState<string>("ALL");

  const [data, setData] = useState<RefundStatusPayload | null>(null);

  const fetchRefundStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setForbidden(false);

    try {
      const params = new URLSearchParams();
      if (monthKey.trim()) params.set("monthKey", monthKey.trim());
      if (resellerId && resellerId !== "ALL") params.set("resellerId", resellerId);
      if (userId && userId !== "ALL") params.set("userId", userId);

      const query = params.toString();
      const res = await fetch(
        `/api/reports/reseller-refunds${query ? `?${query}` : ""}`,
        { cache: "no-store" }
      );

      if (res.status === 403) {
        setForbidden(true);
        setLoading(false);
        return;
      }

      if (res.status === 401) {
        router.replace("/login");
        return;
      }

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || "Failed to load refund status");
      } else {
        setData(json);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Network error while loading refund status");
    } finally {
      setLoading(false);
    }
  }, [monthKey, resellerId, userId, router]);

  useEffect(() => {
    fetchRefundStatus();
  }, [fetchRefundStatus]);

  const handleRunMonthlySettlement = async () => {
    if (!data?.isSuperAdmin || runningCron) return;
    setRunningCron(true);
    setActionBanner("");
    setErrorMsg("");

    try {
      const res = await fetch("/api/cron/monthly-reseller-refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          monthKey.trim() ? { monthKey: monthKey.trim() } : {}
        ),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error || "Settlement run failed");
      } else {
        setActionBanner(
          `Month ${json.monthKey} processed: ${json.settledResellersCount} reseller(s) settled, total credited ₹${Number(
            json.totalRefundCredited || 0
          ).toFixed(4)}`
        );
        await fetchRefundStatus();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Error running settlement");
    } finally {
      setRunningCron(false);
    }
  };

  if (forbidden) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-900">
          <div className="flex items-center gap-3 font-semibold text-base mb-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <span>Access Restricted</span>
          </div>
          <p className="text-sm text-red-800">
            Refund Status is available only to Admin and Reseller / White-Label
            accounts.
          </p>
        </div>
      </div>
    );
  }

  const visiblePerUserRows = (data?.perUserBreakdown || []).filter((row) =>
    selectedSettlementId === "ALL"
      ? true
      : row.settlementId === selectedSettlementId
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reseller Margin & Refund Status
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monthly rate-spread refunds credited to Reseller / White-Label
            actualBalance on the 1st at 00:01 AM IST (Total & Per-User
            breakdown).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {data?.isSuperAdmin && (
            <button
              type="button"
              onClick={handleRunMonthlySettlement}
              disabled={runningCron || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              <span>{runningCron ? "Processing..." : "Run Settlement"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchRefundStatus}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {actionBanner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
            <span>Total Refund Credited</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ₹{data?.summary.totalRefund ?? "0.0000"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Credited to actualBalance
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
            <span>Resellers Settled</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {data?.summary.resellersSettled ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Reseller & White-Label accounts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
            <span>Sub-Users Covered</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {data?.summary.subUsersCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Per-user margin accounts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 uppercase">
            <span>Eligible Units</span>
            <CheckCircle2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {data?.summary.totalBillableUnits ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Settled delivered / read units
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Month Key (YYYY-MM)
          </label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        {data?.isSuperAdmin && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Reseller / White-Label
            </label>
            <select
              value={resellerId}
              onChange={(e) => setResellerId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="ALL">All Resellers</option>
              {(data?.filters.resellers || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.role})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            User Account (Per-User Filter)
          </label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
          >
            <option value="ALL">All Sub-Users</option>
            {(data?.filters.subUsers || []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} {u.email ? `(${u.email})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Settlement Batch Filter
          </label>
          <select
            value={selectedSettlementId}
            onChange={(e) => setSelectedSettlementId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
          >
            <option value="ALL">All Settlements</option>
            {(data?.settlements || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.monthKey} — {s.resellerName} (₹{s.totalRefund})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table 1: Reseller Total Refund Status */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {data?.isSuperAdmin
                ? "Reseller-Wise Refund Status"
                : "My Monthly Refund Status"}
            </h2>
            <p className="text-xs text-slate-500">
              Total margin refund credited into reseller actualBalance per month.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4">Reseller Account</th>
                <th className="py-3 px-4">Role / Parent</th>
                <th className="py-3 px-4 text-right">Users</th>
                <th className="py-3 px-4 text-right">Units</th>
                <th className="py-3 px-4 text-right">Total Refund</th>
                <th className="py-3 px-4 text-right">Actual Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Credited At (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.settlements || []).length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {loading
                      ? "Loading monthly refund status..."
                      : "No monthly refund settlements found for selected filter."}
                  </td>
                </tr>
              ) : (
                (data?.settlements || []).map((s) => (
                  <tr
                    key={s.id}
                    onClick={() =>
                      setSelectedSettlementId((prev) =>
                        prev === s.id ? "ALL" : s.id
                      )
                    }
                    className={`cursor-pointer hover:bg-slate-50 ${
                      selectedSettlementId === s.id ? "bg-emerald-50/50" : ""
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {s.monthKey}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {s.resellerName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.resellerEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-semibold text-slate-700">
                        {s.resellerRole}
                      </div>
                      <div className="text-xs text-slate-500">
                        Parent: {s.parentName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {s.totalUsers}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {s.totalUnits}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                      ₹{s.totalRefund}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-800">
                      ₹{s.currentActualBalance}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {s.creditedAt}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2: Per-User Account Refund Breakdown */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Per-User Account Refund Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Exact margin refund earned per sub-user account based on rate
              difference (Child Rate - Parent Rate).
            </p>
          </div>
          {selectedSettlementId !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedSettlementId("ALL")}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Show All Settlements
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                <th className="py-3 px-4">Month</th>
                {data?.isSuperAdmin && (
                  <th className="py-3 px-4">Beneficiary Reseller</th>
                )}
                <th className="py-3 px-4">User Account</th>
                <th className="py-3 px-4">Rate & Category Details</th>
                <th className="py-3 px-4 text-right">Billable Units</th>
                <th className="py-3 px-4 text-right">User Refund Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visiblePerUserRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={data?.isSuperAdmin ? 6 : 5}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {loading
                      ? "Loading per-user refund breakdown..."
                      : "No per-user refund breakdown rows available."}
                  </td>
                </tr>
              ) : (
                visiblePerUserRows.map((row) => (
                  <tr
                    key={`${row.settlementId}-${row.sourceUserId}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {row.monthKey}
                    </td>
                    {data?.isSuperAdmin && (
                      <td className="py-3 px-4 text-slate-800">
                        {row.beneficiaryName}
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {row.sourceUserName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.sourceUserEmail} ({row.sourceUserRole})
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        {row.categories.map((c, idx) => (
                          <div
                            key={`${c.category}-${idx}`}
                            className="text-xs text-slate-600"
                          >
                            <span className="font-semibold text-slate-800">
                              {c.category}
                            </span>
                            : Child ₹{c.childRate.toFixed(4)} − Parent ₹
                            {c.parentRate.toFixed(4)} = Margin ₹
                            {c.marginPerUnit.toFixed(4)}/unit ({c.billableUnits}{" "}
                            units)
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {row.billableUnits}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                      ₹{row.refundAmountFormatted}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}