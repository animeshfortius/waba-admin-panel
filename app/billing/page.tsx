"use client";

import { useState } from "react";
import {
  Wallet,
  CreditCard,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  DollarSign,
  X,
} from "lucide-react";

interface Transaction {
  id: string;
  clientName: string;
  type: "RECHARGE" | "DEDUCTION";
  amount: string;
  date: string;
  status: "SUCCESS" | "FAILED";
}

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: "TXN-901",
    clientName: "Acme Corp",
    type: "RECHARGE",
    amount: "+₹5,000",
    date: "Today, 02:15 PM",
    status: "SUCCESS",
  },
  {
    id: "TXN-902",
    clientName: "Global Retail Inc",
    type: "DEDUCTION",
    amount: "-₹1,240",
    date: "Today, 11:30 AM",
    status: "SUCCESS",
  },
  {
    id: "TXN-903",
    clientName: "TechNova Solutions",
    type: "RECHARGE",
    amount: "+₹2,000",
    date: "Yesterday",
    status: "SUCCESS",
  },
];

export default function BillingPage() {
  const [transactions, setTransactions] =
    useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [clientName, setClientName] = useState("");
  const [creditAmount, setCreditAmount] = useState("");

  const handleAddCredit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(creditAmount);
    if (!clientName.trim() || Number.isNaN(numeric) || numeric <= 0) {
      alert("Please enter a valid client name and credit amount.");
      return;
    }

    const nextTxn: Transaction = {
      id: `TXN-${Math.floor(904 + Math.random() * 90)}`,
      clientName: clientName.trim(),
      type: "RECHARGE",
      amount: `+₹${numeric.toLocaleString("en-IN")}`,
      date: "Just now",
      status: "SUCCESS",
    };

    setTransactions((prev) => [nextTxn, ...prev]);
    setClientName("");
    setCreditAmount("");
    setShowAddFunds(false);
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Admin Home › Billing</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Wallet &amp; Billing Management
          </h1>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Monitor tenant wallet balances, credit recharges, and Meta
            conversation costs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddFunds(true)}
          className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Manual Credit
        </button>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className={`${CARD_CLASS} p-5 flex items-center gap-4 relative overflow-hidden`}
        >
          <div className="p-3 bg-emerald-50 text-[#043629] border border-emerald-200 rounded-xl">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
              Total Pool Balance
            </p>
            <p
              className="text-2xl font-black text-slate-950 tabular-nums mt-0.5"
              style={MONO_FONT}
            >
              ₹45,200
            </p>
          </div>
        </div>

        <div
          className={`${CARD_CLASS} p-5 flex items-center gap-4 relative overflow-hidden`}
        >
          <div className="p-3 bg-[#f3f7f5] text-[#043629] border border-slate-200 rounded-xl">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
              Recharges (This Month)
            </p>
            <p
              className="text-2xl font-black text-slate-950 tabular-nums mt-0.5"
              style={MONO_FONT}
            >
              ₹1,28,000
            </p>
          </div>
        </div>

        <div
          className={`${CARD_CLASS} p-5 flex items-center gap-4 relative overflow-hidden`}
        >
          <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400">
              Avg. Cost / Msg
            </p>
            <p
              className="text-2xl font-black text-slate-950 tabular-nums mt-0.5"
              style={MONO_FONT}
            >
              ₹0.78
            </p>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className={`${CARD_CLASS} overflow-hidden relative`}>
        <div className="p-5 border-b border-slate-100 bg-[#f3f7f5] flex items-center justify-between">
          <h2 className="text-sm font-black text-[#043629]">
            Recent Wallet Transactions
          </h2>
          <span
            className="text-[11px] font-bold text-emerald-800 tabular-nums"
            style={MONO_FONT}
          >
            {transactions.length} entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f3f7f5] text-[#043629] text-[10px] font-black uppercase tracking-[0.1em] border-b border-slate-200/80">
                <th className="p-4">Transaction ID</th>
                <th className="p-4">Client Name</th>
                <th className="p-4">Type</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Date &amp; Time</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((txn) => (
                <tr
                  key={txn.id}
                  className="hover:bg-[#f3f7f5]/80 transition-colors"
                >
                  <td
                    className="p-4 text-xs text-slate-500 tabular-nums"
                    style={MONO_FONT}
                  >
                    {txn.id}
                  </td>
                  <td className="p-4 font-bold text-slate-950">
                    {txn.clientName}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${
                        txn.type === "RECHARGE"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {txn.type === "RECHARGE" ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                      {txn.type}
                    </span>
                  </td>
                  <td
                    className={`p-4 font-bold tabular-nums ${
                      txn.type === "RECHARGE"
                        ? "text-emerald-700"
                        : "text-slate-950"
                    }`}
                    style={MONO_FONT}
                  >
                    {txn.amount}
                  </td>
                  <td
                    className="p-4 text-slate-500 tabular-nums"
                    style={MONO_FONT}
                  >
                    {txn.date}
                  </td>
                  <td className="p-4">
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                      {txn.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Manual Credit Modal */}
      {showAddFunds && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            className={`${CARD_CLASS} max-w-md w-full p-6 space-y-4 relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <div className="flex items-center justify-between pt-0.5">
              <h3 className="text-base font-black text-slate-950">
                Add Manual Credit
              </h3>
              <button
                type="button"
                onClick={() => setShowAddFunds(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-[#f3f7f5] hover:text-[#043629] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCredit} className="space-y-4">
              <div>
                <label className="block font-bold text-[#043629] mb-1">
                  Client Name
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Acme Corp"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-[#043629] mb-1">
                  Credit Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddFunds(false)}
                  className="border border-slate-200 bg-[#f3f7f5] text-slate-700 font-bold px-4 py-2 rounded-xl hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2 rounded-xl cursor-pointer"
                >
                  Credit Wallet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}