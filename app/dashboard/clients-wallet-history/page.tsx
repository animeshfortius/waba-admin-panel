"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

interface LedgerUser {
  id: string;
  username?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  isDrillable?: boolean;
  parentId?: string | null;
  parentName?: string | null;
}

interface LedgerEntry {
  id: string;
  userId: string;
  amount: number;
  type: "CREDIT" | "DEBIT";
  bucket: string;
  source?: string;
  remarks?: string;
  createdAt: string;
  user?: LedgerUser | null;
}

interface SelectedAccountInfo {
  id: string;
  name: string;
  role: string;
  parentId: string | null;
  parentName: string | null;
}

function formatINR(value: number) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function ClientsWalletHistoryContent() {
  const searchParams = useSearchParams();
  const accountId = (searchParams.get("accountId") || "").trim();

  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [selectedAccount, setSelectedAccount] =
    useState<SelectedAccountInfo | null>(null);
  const [scope, setScope] = useState<"ALL_ACCOUNTS" | "DOWNLINE">("DOWNLINE");
  const [summary, setSummary] = useState({ totalCredit: 0, totalDebit: 0 });

  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const applyPreset = (days: number | null) => {
    if (days === null) {
      setFromDate("");
      setToDate("");
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFromDate(toIsoDate(start));
    setToDate(toIsoDate(end));
  };

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        q,
        role: roleFilter,
        type: typeFilter,
        from: fromDate,
        to: toDate,
      });
      if (accountId) params.set("accountId", accountId);

      const res = await fetch(
        `/api/admin/clients-wallet-history?${params.toString()}`,
        { cache: "no-store", credentials: "include" }
      );
      const data = await res.json();

      if (!res.ok || !data?.success) {
        setError(data?.error || "Access denied or failed to load records.");
        setEntries([]);
        return;
      }

      setScope(data.scope === "ALL_ACCOUNTS" ? "ALL_ACCOUNTS" : "DOWNLINE");
      setSelectedAccount(data.selectedAccount || null);
      setEntries(data.entries || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error while fetching clients wallet history.");
    } finally {
      setLoading(false);
    }
  }, [accountId, q, roleFilter, typeFilter, fromDate, toDate]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-black text-[#043629]">
              {selectedAccount
                ? `${selectedAccount.name} — Wallet Recharge History`
                : "Clients Wallet History"}
            </h1>
            {selectedAccount && (
              <Link
                href="/dashboard/clients-wallet-history"
                className="text-xs font-extrabold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1 rounded-lg transition"
              >
                ← All Clients
              </Link>
            )}
            {selectedAccount?.parentId && (
              <Link
                href={`/dashboard/clients-wallet-history?accountId=${encodeURIComponent(
                  selectedAccount.parentId
                )}`}
                className="text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 px-2.5 py-1 rounded-lg transition"
              >
                ↑ {selectedAccount.parentName || "Upline"}
              </Link>
            )}
          </div>
          <p className="text-xs text-slate-600 font-medium">
            {selectedAccount
              ? `Showing wallet recharge entries for ${selectedAccount.name} and its downline Resellers, White-Label Resellers & Users.`
              : scope === "ALL_ACCOUNTS"
              ? "Admin view: Wallet recharge history across Resellers, White-Label Resellers & Users."
              : "Hierarchy view: Wallet recharge history for accounts under your Reseller / White-Label tree."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreset(7)}
            className="bg-white border border-slate-300 hover:bg-emerald-50 text-slate-800 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
          >
            7D
          </button>
          <button
            type="button"
            onClick={() => applyPreset(30)}
            className="bg-white border border-slate-300 hover:bg-emerald-50 text-slate-800 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
          >
            30D
          </button>
          <button
            type="button"
            onClick={() => applyPreset(null)}
            className="bg-white border border-slate-300 hover:bg-emerald-50 text-slate-800 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
          >
            All Dates
          </button>
          <button
            type="button"
            onClick={fetchHistory}
            className="bg-[#043629] hover:bg-[#064e3b] text-white px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer"
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
        <div className="bg-white border border-emerald-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-emerald-700">
            Total Credit (Actual/Virtual)
          </div>
          <div className="text-lg font-black text-[#043629] mt-1">
            +{formatINR(summary.totalCredit)}
          </div>
        </div>
        <div className="bg-white border border-rose-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-rose-700">
            Total Debit (Actual/Virtual)
          </div>
          <div className="text-lg font-black text-rose-800 mt-1">
            -{formatINR(summary.totalDebit)}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search account, parent, email, remarks..."
          className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs flex-1 min-w-[220px]"
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">All Roles</option>
          <option value="RESELLER">Reseller</option>
          <option value="WHITE_LABEL_RESELLER">White-Label Reseller</option>
          <option value="USER">User</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">Credit &amp; Debit</option>
          <option value="CREDIT">Credit Only</option>
          <option value="DEBIT">Debit Only</option>
        </select>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-600">From</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-mono"
          />
          <span className="font-bold text-slate-600">To</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-mono"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs font-bold text-slate-500">
            Loading wallet recharge history...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs font-bold text-rose-700">
            {error}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-xs font-bold text-slate-500">
            No wallet recharge records found for this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#043629] text-white uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Parent / Upline</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Bucket</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Source / Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((item) => {
                  const isDebit = item.type === "DEBIT";
                  const accName =
                    item.user?.name ||
                    item.user?.username ||
                    item.user?.email ||
                    item.userId;
                  const roleLabel =
                    item.user?.role === "WHITE_LABEL_RESELLER"
                      ? "White-Label Reseller"
                      : item.user?.role || "USER";

                  return (
                    <tr key={item.id} className="hover:bg-emerald-50/40">
                      <td className="px-4 py-3 font-mono whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {item.user?.isDrillable ? (
                          <Link
                            href={`/dashboard/clients-wallet-history?accountId=${encodeURIComponent(
                              item.user.id
                            )}`}
                            className="text-[#043629] underline decoration-emerald-500/60 underline-offset-2 hover:text-emerald-700"
                          >
                            {accName}
                          </Link>
                        ) : (
                          accName
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-medium">
                        {item.user?.parentId ? (
                          <Link
                            href={`/dashboard/clients-wallet-history?accountId=${encodeURIComponent(
                              item.user.parentId
                            )}`}
                            className="hover:text-[#043629] hover:underline"
                          >
                            {item.user.parentName || item.user.parentId}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {roleLabel}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#043629] whitespace-nowrap">
                        Actual/Virtual
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            isDebit
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {item.type}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-black ${
                          isDebit ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {isDebit ? "-" : "+"}
                        {formatINR(item.amount)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {[item.source, item.remarks].filter(Boolean).join(" — ") ||
                          "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ClientsWalletHistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f3f7f5] p-6 text-xs font-bold text-slate-500">
          Loading wallet recharge history...
        </div>
      }
    >
      <ClientsWalletHistoryContent />
    </Suspense>
  );
}