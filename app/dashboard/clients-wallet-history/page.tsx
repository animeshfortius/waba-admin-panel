"use client";

import { useCallback, useEffect, useState } from "react";

interface ParentOption {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "RESELLER" | "WHITE_LABEL_RESELLER" | "USER" | "SUPER_ADMIN" | "ADMIN";
  parentId: string | null;
}

interface LedgerUser {
  id: string;
  username?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  parentId?: string | null;
  parentName?: string | null;
}

interface LedgerEntry {
  id: string;
  userId: string;
  amount: number;
  type: "CREDIT" | "DEBIT";
  bucket: "ACTUAL" | "VIRTUAL";
  source?: string;
  remarks?: string;
  createdAt: string;
  user?: LedgerUser | null;
}

interface LedgerSummary {
  totalCredit: number;
  totalDebit: number;
  actualCredit: number;
  actualDebit: number;
  virtualCredit: number;
  virtualDebit: number;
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

export default function ClientsWalletHistoryPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [selectableParents, setSelectableParents] = useState<ParentOption[]>([]);
  const [scope, setScope] = useState<"ALL_ACCOUNTS" | "DOWNLINE">("DOWNLINE");
  const [summary, setSummary] = useState<LedgerSummary>({
    totalCredit: 0,
    totalDebit: 0,
    actualCredit: 0,
    actualDebit: 0,
    virtualCredit: 0,
    virtualDebit: 0,
  });

  const [q, setQ] = useState("");
  const [parentId, setParentId] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [bucketFilter, setBucketFilter] = useState("ALL");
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
        parentId,
        role: roleFilter,
        bucket: bucketFilter,
        type: typeFilter,
        from: fromDate,
        to: toDate,
      });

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
      setSelectableParents(data.selectableParents || []);
      setEntries(data.entries || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError("Network error while fetching clients wallet history.");
    } finally {
      setLoading(false);
    }
  }, [q, parentId, roleFilter, bucketFilter, typeFilter, fromDate, toDate]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-[#043629]">
            Clients Wallet History
          </h1>
          <p className="text-xs text-slate-600 font-medium">
            {scope === "ALL_ACCOUNTS"
              ? "Admin view: All Resellers, White-Label Resellers & Users (Actual + Virtual, Credit & Debit)."
              : "Hierarchy view: Accounts under your Reseller / White-Label tree (Actual + Virtual, Credit & Debit)."}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-white border border-emerald-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-emerald-700">
            Total Credit (Actual + Virtual)
          </div>
          <div className="text-base font-black text-[#043629] mt-1">
            +{formatINR(summary.totalCredit)}
          </div>
        </div>
        <div className="bg-white border border-rose-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-rose-700">
            Total Debit (Actual + Virtual)
          </div>
          <div className="text-base font-black text-rose-800 mt-1">
            -{formatINR(summary.totalDebit)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-slate-600">
            Actual (+ / -)
          </div>
          <div className="text-xs font-black text-slate-900 mt-1">
            +{formatINR(summary.actualCredit)} / -{formatINR(summary.actualDebit)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-[10px] font-extrabold uppercase text-slate-600">
            Virtual (+ / -)
          </div>
          <div className="text-xs font-black text-slate-900 mt-1">
            +{formatINR(summary.virtualCredit)} / -{formatINR(summary.virtualDebit)}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search account, parent, email, remarks..."
          className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs flex-1 min-w-[210px]"
        />

        <select
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold min-w-[220px]"
        >
          <option value="">All Accounts in Scope (Drill-Down)</option>
          {selectableParents.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.role === "WHITE_LABEL_RESELLER" ? "White-Label Reseller" : "Reseller"})
            </option>
          ))}
        </select>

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
          value={bucketFilter}
          onChange={(e) => setBucketFilter(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold"
        >
          <option value="ALL">Actual + Virtual</option>
          <option value="ACTUAL">Actual Only</option>
          <option value="VIRTUAL">Virtual Only</option>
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
            Loading wallet history...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs font-bold text-rose-700">
            {error}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-xs font-bold text-slate-500">
            No wallet history records found for this filter.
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
                        {item.user?.name ||
                          item.user?.username ||
                          item.user?.email ||
                          item.userId}
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-medium">
                        {item.user?.parentName || "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {roleLabel}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#043629]">
                        {item.bucket}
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