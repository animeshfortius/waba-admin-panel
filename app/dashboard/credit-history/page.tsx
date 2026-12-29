"use client";

import { useEffect, useMemo, useState } from "react";

interface CreditItem {
  id: string;
  userId?: string;
  userName: string;
  userRole?: string;
  fromUser: string;
  amount: number;
  direction?: "CREDIT" | "DEBIT";
  type: string;
  createdAt: string;
  description: string;
}

interface AccountInfo {
  id: string;
  username: string;
  name: string;
  role: string;
  walletBalance: number;
  virtualBalance: number;
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const HEADING_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

function isWalletOnlyItem(tx: CreditItem): boolean {
  const combined = `${tx.type || ""} ${tx.description || ""}`.toLowerCase();
  return !(
    combined.includes("delivered") ||
    combined.includes("delivery") ||
    combined.includes("camp_") ||
    combined.includes("campaign")
  );
}

export default function CreditHistoryPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [transactions, setTransactions] = useState<CreditItem[]>([]);
  const [filterQuery, setFilterQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<
    "ALL" | "CREDIT" | "DEBIT"
  >("ALL");

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/credit-history", {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (cancelled) return;

        if (!res.ok || !data.success) {
          setError(data.error || "Unable to load credit history");
          return;
        }

        const list = Array.isArray(data.transactions)
          ? data.transactions.filter(isWalletOnlyItem)
          : [];
        setAccount(data.account || null);
        setTransactions(list);
      } catch {
        if (!cancelled) {
          setError("Network error while loading credit history");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, []);

  const role = String(account?.role || "USER").toUpperCase();
  const isNormalUser = role === "USER";

  const filteredTransactions = useMemo(
    () =>
      transactions.filter((tx) => {
        const isDebit = tx.direction === "DEBIT" || Number(tx.amount || 0) < 0;
        if (directionFilter === "CREDIT" && isDebit) return false;
        if (directionFilter === "DEBIT" && !isDebit) return false;

        const q = filterQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          tx.fromUser?.toLowerCase().includes(q) ||
          tx.type?.toLowerCase().includes(q) ||
          tx.description?.toLowerCase().includes(q)
        );
      }),
    [transactions, directionFilter, filterQuery]
  );

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 md:p-6 w-full min-w-0 space-y-5 text-xs text-slate-900"
      style={HEADING_FONT}
    >
      <div
        className={`${CARD_CLASS} w-full flex flex-wrap justify-between items-center gap-4 px-5 py-4 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="text-[11px] text-slate-500 font-medium">
            Dashboard › Credit History
          </div>
          <h1 className="text-lg font-black text-slate-950 tracking-tight mt-0.5">
            My Wallet Credit &amp; Debit History (
            {account?.name || account?.username || "Account"})
          </h1>
        </div>

        {account && (
          <div className="flex flex-wrap gap-3 font-bold">
            <span className="bg-emerald-50 text-[#043629] px-3.5 py-2 rounded-xl border border-emerald-200 tabular-nums">
              {role === "SUPER_ADMIN" ? "Actual Balance" : "Wallet Balance"}: ₹
              {Number(account.walletBalance || 0).toFixed(2)}
            </span>
            {!isNormalUser && (
              <span className="bg-[#f3f7f5] text-slate-800 px-3.5 py-2 rounded-xl border border-slate-200 tabular-nums">
                Virtual Balance: ₹{Number(account.virtualBalance || 0).toFixed(2)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className={`${CARD_CLASS} w-full p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="font-black text-slate-950 text-sm">
              My Wallet Credit &amp; Debit Entries ({filteredTransactions.length})
            </h2>
            <span className="text-[11px] text-slate-500">
              Showing wallet credit &amp; debit entries for your logged-in account only
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={directionFilter}
              onChange={(e) =>
                setDirectionFilter(e.target.value as "ALL" | "CREDIT" | "DEBIT")
              }
              className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-[#f3f7f5] text-slate-800 font-semibold focus:bg-white focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="ALL">All (Credit &amp; Debit)</option>
              <option value="CREDIT">Only Credit (+)</option>
              <option value="DEBIT">Only Debit (-)</option>
            </select>

            <input
              type="text"
              placeholder="Search by source, type or remarks..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="border border-slate-200 rounded-xl px-3.5 py-2 text-xs bg-[#f3f7f5] text-slate-800 focus:bg-white focus:outline-none focus:border-emerald-600 w-60"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-400 font-medium">
            Loading your wallet credit &amp; debit history...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-600 font-semibold bg-rose-50/60 border border-rose-200 rounded-xl">
            {error}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-slate-400 font-medium">
            No wallet credit or debit entries found for your account.
          </div>
        ) : (
          <div className="w-full overflow-x-auto rounded-xl border border-slate-200/85">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f3f7f5] text-[#043629] uppercase border-b font-black text-[10px]">
                  <th className="p-3 whitespace-nowrap">ACCOUNT</th>
                  <th className="p-3 whitespace-nowrap">FROM / TO</th>
                  <th className="p-3 whitespace-nowrap">AMOUNT</th>
                  <th className="p-3 whitespace-nowrap">ENTRY TYPE</th>
                  <th className="p-3 whitespace-nowrap">DATE</th>
                  <th className="p-3">REMARKS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const amt = Number(tx.amount || 0);
                  const isDebit = tx.direction === "DEBIT" || amt < 0;
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#f3f7f5]/70 text-slate-700 font-medium transition"
                    >
                      <td className="p-3 font-bold text-slate-900 whitespace-nowrap">
                        {tx.userName}
                      </td>
                      <td className="p-3 whitespace-nowrap">{tx.fromUser}</td>
                      <td
                        className={`p-3 font-bold whitespace-nowrap tabular-nums ${
                          isDebit ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {isDebit
                          ? `-₹${Math.abs(amt).toFixed(2)}`
                          : `+₹${Math.abs(amt).toFixed(2)}`}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${
                            isDebit
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isDebit
                            ? `DEBIT · ${tx.type}`
                            : `CREDIT · ${tx.type}`}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3 text-slate-600">{tx.description}</td>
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