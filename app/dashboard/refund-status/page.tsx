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
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";

interface SettlementRow {
  id: string;
  monthKey: string;
  resellerId: string;
  resellerName: string;
  resellerEmail: string;
  resellerRole: string;
  parentId: string | null;
  parentName: string;
  parentActualBalance: string;
  parentVirtualBalance: string;
  totalUsers: number;
  totalUnits: number;
  totalRefund: string;
  totalRefundValue: number;
  currentActualBalance: string;
  currentVirtualBalance: string;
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
  walletSnapshot?: {
    actualBalance: string;
    virtualBalance: string;
  } | null;
  summary: {
    totalCreditRefund: string;
    totalCreditRefundValue: number;
    totalDebitRefund: string;
    totalDebitRefundValue: number;
    totalHoldRefund: string;
    holdCount: number;
    resellersSettled: number;
    subUsersCount: number;
    totalBillableUnits: number;
  };
  creditReport: {
    settlements: SettlementRow[];
    perUserBreakdown: PerUserRow[];
  };
  debitReport: {
    settlements: SettlementRow[];
    perUserBreakdown: PerUserRow[];
  };
  filters: {
    resellers: Array<{ id: string; name: string; email: string; role: string }>;
    subUsers: Array<{ id: string; name: string; email: string; role: string }>;
  };
}

function StatusBadge({ status }: { status: string }) {
  if (status === "CREDITED") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        CREDITED
      </span>
    );
  }
  if (status === "HOLD_INSUFFICIENT_BALANCE") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
        HOLD_INSUFFICIENT_BALANCE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
      {status}
    </span>
  );
}

export default function RefundStatusPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [runningCron, setRunningCron] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionBanner, setActionBanner] = useState("");

  const [activeTab, setActiveTab] = useState<"CREDIT" | "DEBIT">("CREDIT");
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

  useEffect(() => {
    setSelectedSettlementId("ALL");
  }, [activeTab]);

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
          `Month ${json.monthKey} processed: ${
            json.settledResellersCount
          } settled, ${
            json.holdResellersCount || 0
          } on hold (low balance), total credited ₹${Number(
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

  const currentSection =
    !data?.isSuperAdmin && activeTab === "DEBIT"
      ? data?.debitReport
      : data?.creditReport;

  const activeSettlements = currentSection?.settlements || [];
  const activePerUserRows = (currentSection?.perUserBreakdown || []).filter(
    (row) =>
      selectedSettlementId === "ALL"
        ? true
        : row.settlementId === selectedSettlementId
  );

  const hasAnyHold = (data?.summary?.holdCount ?? 0) > 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reseller Margin & Refund Status
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monthly rate-spread refunds processed on the 1st at 00:01 AM IST
            with balance verification and per-user margin breakdown.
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

      {/* Wallet Snapshot for Reseller */}
      {!data?.isSuperAdmin && data?.walletSnapshot && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
          <div className="font-medium">
            Your Wallet Snapshot:{" "}
            <span className="font-bold text-slate-900">
              Actual Balance: ₹{data.walletSnapshot.actualBalance}
            </span>{" "}
            <span className="text-slate-400 mx-1">|</span>
            <span>
              Virtual Balance: ₹{data.walletSnapshot.virtualBalance}
            </span>
          </div>
          <div className="text-slate-500">
            Sub-reseller settlements verify parent actualBalance before debit/credit.
          </div>
        </div>
      )}

      {/* Reseller Credit vs Debit Tabs */}
      {!data?.isSuperAdmin && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("CREDIT")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium border transition ${
              activeTab === "CREDIT"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>Credit Report (Refund Received)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("DEBIT")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium border transition ${
              activeTab === "DEBIT"
                ? "bg-amber-600 text-white border-amber-600"
                : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Debit Report (Given to Sub-Resellers)</span>
          </button>
        </div>
      )}

      {actionBanner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {hasAnyHold && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">
              Insufficient Parent Balance Hold ({data?.summary?.holdCount ?? 0}
              ):
            </span>{" "}
            One or more sub-reseller refunds of ₹
            {data?.summary?.totalHoldRefund ?? "0.0000"} are on{" "}
            <span className="font-mono text-xs font-semibold">
              HOLD_INSUFFICIENT_BALANCE
            </span>{" "}
            because the parent reseller&apos;s actualBalance was lower than the
            required refund. Check row notes for exact shortfall.
          </div>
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
            <span>
              {data?.isSuperAdmin
                ? "Total Refund Credited"
                : activeTab === "CREDIT"
                ? "Total Refund Received (Credit)"
                : "Total Refund Given (Debit)"}
            </span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            ₹
            {!data?.isSuperAdmin && activeTab === "DEBIT"
              ? data?.summary.totalDebitRefund ?? "0.0000"
              : data?.summary.totalCreditRefund ?? "0.0000"}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hasAnyHold
              ? `Hold / Low Balance: ₹${data?.summary.totalHoldRefund ?? "0.0000"}`
              : "Settled actualBalance entries"}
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

        {(data?.isSuperAdmin || activeTab === "DEBIT") && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {data?.isSuperAdmin
                ? "Reseller / White-Label"
                : "Sub-Reseller Account"}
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
            {activeSettlements.map((s) => (
              <option key={s.id} value={s.id}>
                {s.monthKey} — {s.resellerName} (₹{s.totalRefund}) [{s.status}]
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table 1: Reseller / Settlement Status */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {data?.isSuperAdmin
                ? "Under-Reseller Refund Status"
                : activeTab === "CREDIT"
                ? "Refund Credit Status (Received)"
                : "Refund Debit Status (Given to Sub-Resellers)"}
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to filter the per-user breakdown table below.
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
                <th className="py-3 px-4 text-right">Refund Amount</th>
                <th className="py-3 px-4 text-right">Actual Balance</th>
                <th className="py-3 px-4">Status & Notes</th>
                <th className="py-3 px-4">Credited At (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeSettlements.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {loading
                      ? "Loading refund status..."
                      : "No refund settlements found for selected filter."}
                  </td>
                </tr>
              ) : (
                activeSettlements.map((s) => (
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
                    <td
                      className={`py-3 px-4 text-right font-semibold ${
                        !data?.isSuperAdmin && activeTab === "DEBIT"
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {!data?.isSuperAdmin && activeTab === "DEBIT"
                        ? `-₹${s.totalRefund}`
                        : `+₹${s.totalRefund}`}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-800">
                      <div>₹{s.currentActualBalance}</div>
                      {s.parentId && (
                        <div className="text-[11px] text-slate-500">
                          Parent Actual: ₹{s.parentActualBalance}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={s.status} />
                      {s.notes && (
                        <div className="text-[11px] text-slate-500 mt-1 max-w-xs">
                          {s.notes}
                        </div>
                      )}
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
              Category-wise rate spread (Child Rate − Parent Rate) × billable
              units per user account.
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
                {(data?.isSuperAdmin || activeTab === "DEBIT") && (
                  <th className="py-3 px-4">Beneficiary Reseller</th>
                )}
                <th className="py-3 px-4">User Account</th>
                <th className="py-3 px-4">Rate & Category Details</th>
                <th className="py-3 px-4 text-right">Billable Units</th>
                <th className="py-3 px-4 text-right">Refund Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activePerUserRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      data?.isSuperAdmin || activeTab === "DEBIT" ? 6 : 5
                    }
                    className="py-8 px-4 text-center text-slate-500"
                  >
                    {loading
                      ? "Loading per-user refund breakdown..."
                      : "No per-user refund breakdown rows available."}
                  </td>
                </tr>
              ) : (
                activePerUserRows.map((row) => (
                  <tr
                    key={`${row.settlementId}-${row.sourceUserId}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {row.monthKey}
                    </td>
                    {(data?.isSuperAdmin || activeTab === "DEBIT") && (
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