"use client";

import { useEffect, useState } from "react";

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
  const [directionFilter, setDirectionFilter] = useState<"ALL" | "CREDIT" | "DEBIT">("ALL");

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
  const isAdminOrReseller =
    role === "SUPER_ADMIN" ||
    role === "RESELLER" ||
    role === "WHITE_LABEL_RESELLER";

  const filteredTransactions = transactions.filter((tx) => {
    const isDebit = tx.direction === "DEBIT" || Number(tx.amount || 0) < 0;
    if (directionFilter === "CREDIT" && isDebit) return false;
    if (directionFilter === "DEBIT" && !isDebit) return false;

    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      tx.userName?.toLowerCase().includes(q) ||
      tx.fromUser?.toLowerCase().includes(q) ||
      tx.type?.toLowerCase().includes(q) ||
      tx.description?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto text-xs font-sans">
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div>
          <div className="text-[11px] text-slate-400 font-medium">
            Dashboard › Credit History
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-0.5">
            {role === "SUPER_ADMIN"
              ? "All Users Wallet Credit & Debit History"
              : isAdminOrReseller
              ? "Team & Account Wallet Credit / Debit History"
              : `Wallet Credit & Debit History (${account?.name || account?.username || "User"})`}
          </h1>
        </div>

        {account && (
          <div className="flex flex-wrap gap-3 font-bold">
            <span className="bg-purple-50 text-purple-800 px-3.5 py-2 rounded-xl border border-purple-200">
              {role === "SUPER_ADMIN" ? "Actual Balance" : "Wallet Balance"}: ₹
              {Number(account.walletBalance || 0).toFixed(2)}
            </span>
            {!isNormalUser && (
              <span className="bg-slate-100 text-slate-800 px-3.5 py-2 rounded-xl border border-slate-200">
                Virtual Balance: ₹{Number(account.virtualBalance || 0).toFixed(2)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-bold text-slate-800 text-sm">
              Wallet Credit & Debit Entries ({filteredTransactions.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              Showing only wallet credit and debit entries (message delivery charges excluded)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={directionFilter}
              onChange={(e) =>
                setDirectionFilter(e.target.value as "ALL" | "CREDIT" | "DEBIT")
              }
              className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All (Credit & Debit)</option>
              <option value="CREDIT">Only Credit (+)</option>
              <option value="DEBIT">Only Debit (-)</option>
            </select>

            {isAdminOrReseller && (
              <input
                type="text"
                placeholder="Filter by username, type or remarks..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-500 w-64"
              />
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-400">
            Loading wallet credit & debit history...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-rose-600 font-semibold">{error}</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            No wallet credit or debit entries found.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase border-b font-bold text-[10px]">
                  <th className="p-3">USER</th>
                  <th className="p-3">FROM USER</th>
                  <th className="p-3">AMOUNT</th>
                  <th className="p-3">ENTRY TYPE</th>
                  <th className="p-3">DATE</th>
                  <th className="p-3">REMARKS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const amt = Number(tx.amount || 0);
                  const isDebit = tx.direction === "DEBIT" || amt < 0;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 text-slate-700 font-medium">
                      <td className="p-3 font-bold text-slate-800">{tx.userName}</td>
                      <td className="p-3">{tx.fromUser}</td>
                      <td
                        className={`p-3 font-bold ${
                          isDebit ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {isDebit
                          ? `-₹${Math.abs(amt).toFixed(2)}`
                          : `+₹${Math.abs(amt).toFixed(2)}`}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                            isDebit
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {isDebit ? `DEBIT · ${tx.type}` : `CREDIT · ${tx.type}`}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-500">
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