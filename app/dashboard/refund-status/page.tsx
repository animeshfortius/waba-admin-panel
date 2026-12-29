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

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

function StatusBadge({ status }: { status: string }) {
  if (status === "CREDITED") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-[#043629]">
        CREDITED
      </span>
    );
  }
  if (status === "HOLD_INSUFFICIENT_BALANCE") {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
        HOLD_INSUFFICIENT_BALANCE
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#f3f7f5] border border-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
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
      <div
        className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 text-xs text-slate-900"
        style={HEADING_FONT}
      >
        <div className="p-6 max-w-2xl mx-auto">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900 shadow-xs">
            <div className="flex items-center gap-3 font-black text-base mb-2">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>Access Restricted</span>
            </div>
            <p className="text-xs text-rose-800">
              Refund Status is available only to Admin and Reseller / White-Label
              accounts.
            </p>
          </div>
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
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 space-y-5 w-full text-xs text-slate-900"
      style={HEADING_FONT}
    >
      {/* Header */}
      <div
        className={`${CARD_CLASS} p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="text-[11px] text-slate-500 font-medium">
            Reports › Reseller Refunds
          </div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight text-slate-950 mt-0.5">
            Reseller Margin &amp; Refund Status
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monthly rate-spread refunds processed on the 1st at 00:01 AM IST
            with balance verification and per-user margin breakdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.isSuperAdmin && (
            <button
              type="button"
              onClick={handleRunMonthlySettlement}
              disabled={runningCron || loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#043629] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#064e3b] disabled:opacity-50 transition cursor-pointer shadow-xs"
            >
              <Play className="w-4 h-4" />
              <span>{runningCron ? "Processing..." : "Run Settlement"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchRefundStatus}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#043629] hover:bg-[#f3f7f5] disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Wallet Snapshot for Reseller */}
      {!data?.isSuperAdmin && data?.walletSnapshot && (
        <div
          className={`${CARD_CLASS} px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700`}
        >
          <div className="font-medium tabular-nums">
            Your Wallet Snapshot:{" "}
            <span className="font-black text-[#043629]">
              Actual Balance: ₹{data.walletSnapshot.actualBalance}
            </span>{" "}
            <span className="text-slate-300 mx-1">|</span>
            <span>
              Virtual Balance: ₹{data.walletSnapshot.virtualBalance}
            </span>
          </div>
          <div className="text-[11px] text-slate-500">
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
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold border transition cursor-pointer ${
              activeTab === "CREDIT"
                ? "bg-[#043629] text-white border-[#043629] shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-[#f3f7f5]"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>Credit Report (Refund Received)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("DEBIT")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold border transition cursor-pointer ${
              activeTab === "DEBIT"
                ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-[#f3f7f5]"
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Debit Report (Given to Sub-Resellers)</span>
          </button>
        </div>
      )}

      {actionBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#043629] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {hasAnyHold && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">
              Insufficient Parent Balance Hold ({data?.summary?.holdCount ?? 0}
              ):
            </span>{" "}
            One or more sub-reseller refunds of ₹
            {data?.summary?.totalHoldRefund ?? "0.0000"} are on{" "}
            <span className="font-mono text-[11px] font-bold">
              HOLD_INSUFFICIENT_BALANCE
            </span>{" "}
            because the parent reseller&apos;s actualBalance was lower than the
            required refund. Check row notes for exact shortfall.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${CARD_CLASS} p-4`}>
          <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-wider">
            <span>
              {data?.isSuperAdmin
                ? "Total Refund Credited"
                : activeTab === "CREDIT"
                ? "Total Refund Received (Credit)"
                : "Total Refund Given (Debit)"}
            </span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-950 tabular-nums">
            ₹
            {!data?.isSuperAdmin && activeTab === "DEBIT"
              ? data?.summary.totalDebitRefund ?? "0.0000"
              : data?.summary.totalCreditRefund ?? "0.0000"}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {hasAnyHold
              ? `Hold / Low Balance: ₹${data?.summary.totalHoldRefund ?? "0.0000"}`
              : "Settled actualBalance entries"}
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-wider">
            <span>Resellers Settled</span>
            <Layers className="w-4 h-4 text-[#043629]" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-950 tabular-nums">
            {data?.summary.resellersSettled ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Reseller &amp; White-Label accounts
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-wider">
            <span>Sub-Users Covered</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-950 tabular-nums">
            {data?.summary.subUsersCount ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Per-user margin accounts
          </div>
        </div>

        <div className={`${CARD_CLASS} p-4`}>
          <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-wider">
            <span>Eligible Units</span>
            <CheckCircle2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-950 tabular-nums">
            {data?.summary.totalBillableUnits ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Settled delivered / read units
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        className={`${CARD_CLASS} p-4 grid grid-cols-1 md:grid-cols-4 gap-4`}
      >
        <div>
          <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
            Month Key (YYYY-MM)
          </label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
          />
        </div>

        {(data?.isSuperAdmin || activeTab === "DEBIT") && (
          <div>
            <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
              {data?.isSuperAdmin
                ? "Reseller / White-Label"
                : "Sub-Reseller Account"}
            </label>
            <select
              value={resellerId}
              onChange={(e) => setResellerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
            User Account (Per-User Filter)
          </label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer"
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
          <label className="block text-[10px] font-black text-[#043629] uppercase tracking-wider mb-1">
            Settlement Batch Filter
          </label>
          <select
            value={selectedSettlementId}
            onChange={(e) => setSelectedSettlementId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer"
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
      <div className={`${CARD_CLASS} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-950">
              {data?.isSuperAdmin
                ? "Under-Reseller Refund Status"
                : activeTab === "CREDIT"
                ? "Refund Credit Status (Received)"
                : "Refund Debit Status (Given to Sub-Resellers)"}
            </h2>
            <p className="text-[11px] text-slate-500">
              Click any row to filter the per-user breakdown table below.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] border-b border-slate-200 text-[10px] font-black uppercase text-[#043629] tracking-wider">
                <th className="py-3 px-4 whitespace-nowrap">Month</th>
                <th className="py-3 px-4 whitespace-nowrap">Reseller Account</th>
                <th className="py-3 px-4 whitespace-nowrap">Role / Parent</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Users</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Units</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Refund Amount
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Actual Balance
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Status &amp; Notes</th>
                <th className="py-3 px-4 whitespace-nowrap">Credited At (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeSettlements.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-8 px-4 text-center text-slate-500 font-medium"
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
                    className={`cursor-pointer hover:bg-[#f3f7f5]/70 transition ${
                      selectedSettlementId === s.id ? "bg-emerald-50/70" : ""
                    }`}
                  >
                    <td className="py-3 px-4 font-bold text-slate-950 whitespace-nowrap tabular-nums">
                      {s.monthKey}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-950">
                        {s.resellerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.resellerEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[11px] font-bold text-[#043629]">
                        {s.resellerRole}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Parent: {s.parentName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                      {s.totalUsers}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                      {s.totalUnits}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-black whitespace-nowrap tabular-nums ${
                        !data?.isSuperAdmin && activeTab === "DEBIT"
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {!data?.isSuperAdmin && activeTab === "DEBIT"
                        ? `-₹${s.totalRefund}`
                        : `+₹${s.totalRefund}`}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-800 whitespace-nowrap tabular-nums">
                      <div className="font-mono font-bold">
                        ₹{s.currentActualBalance}
                      </div>
                      {s.parentId && (
                        <div className="text-[10px] text-slate-500 font-mono">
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
                    <td className="py-3 px-4 text-[11px] text-slate-500 font-mono whitespace-nowrap tabular-nums">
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
      <div className={`${CARD_CLASS} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-950">
              Per-User Account Refund Breakdown
            </h2>
            <p className="text-[11px] text-slate-500">
              Category-wise rate spread (Child Rate − Parent Rate) × billable
              units per user account.
            </p>
          </div>
          {selectedSettlementId !== "ALL" && (
            <button
              type="button"
              onClick={() => setSelectedSettlementId("ALL")}
              className="text-xs font-bold text-[#043629] hover:underline cursor-pointer"
            >
              Show All Settlements
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] border-b border-slate-200 text-[10px] font-black uppercase text-[#043629] tracking-wider">
                <th className="py-3 px-4 whitespace-nowrap">Month</th>
                {(data?.isSuperAdmin || activeTab === "DEBIT") && (
                  <th className="py-3 px-4 whitespace-nowrap">
                    Beneficiary Reseller
                  </th>
                )}
                <th className="py-3 px-4 whitespace-nowrap">User Account</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  Rate &amp; Category Details
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Billable Units
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Refund Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activePerUserRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      data?.isSuperAdmin || activeTab === "DEBIT" ? 6 : 5
                    }
                    className="py-8 px-4 text-center text-slate-500 font-medium"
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
                    className="hover:bg-[#f3f7f5]/70 transition"
                  >
                    <td className="py-3 px-4 font-bold text-slate-950 whitespace-nowrap tabular-nums">
                      {row.monthKey}
                    </td>
                    {(data?.isSuperAdmin || activeTab === "DEBIT") && (
                      <td className="py-3 px-4 text-slate-800 font-medium">
                        {row.beneficiaryName}
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-950">
                        {row.sourceUserName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.sourceUserEmail} ({row.sourceUserRole})
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="space-y-1 tabular-nums">
                        {row.categories.map((c, idx) => (
                          <div
                            key={`${c.category}-${idx}`}
                            className="text-[11px] text-slate-600"
                          >
                            <span className="font-bold text-[#043629]">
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
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                      {row.billableUnits}
                    </td>
                    <td className="py-3 px-4 text-right font-black text-emerald-700 whitespace-nowrap tabular-nums">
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