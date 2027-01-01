"use client";

import { useState, useEffect } from "react";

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

function isResellerRole(role?: string | null): boolean {
  const r = String(role || "").toUpperCase();
  return r === "RESELLER" || r === "WHITE_LABEL_RESELLER";
}

export default function BalanceTransferModal({
  user,
  onClose,
  onSuccess,
}: {
  user: any;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const targetIsReseller = isResellerRole(user?.role);

  const [balanceType, setBalanceType] = useState<"VIRTUAL" | "ACTUAL">(
    targetIsReseller ? "ACTUAL" : "VIRTUAL"
  );
  const [actionType, setActionType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [amount, setAmount] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setBalanceType(isResellerRole(user?.role) ? "ACTUAL" : "VIRTUAL");
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!user?.id || Number.isNaN(numericAmount) || numericAmount <= 0) {
      alert("Please enter a valid positive amount.");
      return;
    }
    if (!confirmPassword.trim()) {
      alert("Please enter your account password to confirm.");
      return;
    }

    setLoading(true);
    try {
      const effectiveBalanceType: "VIRTUAL" | "ACTUAL" = targetIsReseller
        ? "ACTUAL"
        : balanceType;

      const res = await fetch("/api/wallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          targetUserId: user.id,
          amount: numericAmount,
          type: actionType,
          balanceType: effectiveBalanceType,
          confirmPassword: confirmPassword.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        alert(data.message || "Balance updated successfully!");
        setAmount("");
        setConfirmPassword("");
        onSuccess();
      } else {
        alert(data.message || data.error || "Transfer failed");
      }
    } catch (err) {
      console.error("Transfer modal error:", err);
      alert("Network error while transferring balance.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center z-50 p-4 text-xs"
      style={UI_FONT}
    >
      <div
        className={`${CARD_CLASS} max-w-md w-full p-6 shadow-2xl space-y-4 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />

        <div className="flex justify-between items-start gap-3 border-b border-slate-100 pb-3 pt-0.5">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Wallet › Transfer</span>
            </div>
            <h3 className="text-base font-black text-slate-950 tracking-tight mt-0.5">
              Transfer Funds ({user?.username || user?.name || "User"})
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Role:{" "}
              <span className="font-bold text-[#043629]">
                {user?.role || "USER"}
              </span>{" "}
              — Actual:{" "}
              <span className="tabular-nums font-semibold text-slate-800" style={MONO_FONT}>
                ₹{Number(user?.actualBalance ?? 0).toFixed(2)}
              </span>{" "}
              • Virtual:{" "}
              <span className="tabular-nums font-semibold text-slate-800" style={MONO_FONT}>
                ₹{Number(user?.virtualBalance ?? 0).toFixed(2)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-[#043629] font-black text-lg cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
              Transaction Type
            </label>
            <select
              value={actionType}
              onChange={(e) =>
                setActionType(e.target.value === "DEBIT" ? "DEBIT" : "CREDIT")
              }
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600 font-bold cursor-pointer"
            >
              <option value="CREDIT">Credit (Add Balance)</option>
              <option value="DEBIT">Debit (Deduct Balance)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
              Balance Wallet
            </label>
            {targetIsReseller ? (
              <div className="w-full border border-emerald-200 bg-emerald-50 text-emerald-800 rounded-xl px-3 py-2.5 font-extrabold">
                Synced (Actual + Virtual)
              </div>
            ) : (
              <div className="w-full border border-slate-200 bg-[#f3f7f5] text-[#043629] rounded-xl px-3 py-2.5 font-extrabold">
                Virtual Balance Only (User Account)
              </div>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
              Amount (₹)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount"
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600 font-bold tabular-nums"
              style={MONO_FONT}
              required
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
              Confirm Your Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Enter account password"
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-[#f3f7f5] text-slate-900 focus:bg-white focus:outline-none focus:border-emerald-600"
              style={MONO_FONT}
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#f3f7f5] border border-slate-200 text-slate-700 rounded-xl font-bold hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold disabled:opacity-50 shadow-xs cursor-pointer transition"
            >
              {loading ? "Processing..." : "Confirm Transfer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}