"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface UserOption {
  id: string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  role?: string | null;
  actualBalance?: number | null;
  virtualBalance?: number | null;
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

function isResellerRole(role?: string | null): boolean {
  const r = String(role || "").toUpperCase();
  return r === "RESELLER" || r === "WHITE_LABEL_RESELLER";
}

export default function TransferPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserOption[]>([]);
  const [targetUserId, setTargetUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [actionType, setActionType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [balanceType, setBalanceType] = useState<"VIRTUAL" | "ACTUAL">("VIRTUAL");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const role = String(data?.user?.role || "USER").toUpperCase();
        const allowed =
          role === "SUPER_ADMIN" ||
          role === "RESELLER" ||
          role === "WHITE_LABEL_RESELLER";
        if (!allowed) {
          router.replace("/");
          return;
        }
        setAuthorized(true);
      })
      .catch(() => {
        router.replace("/");
      });
  }, [router]);

  const loadUsers = () => {
    fetch("/api/admin/users")
      .then((res) => (res.ok ? res.json() : { users: [] }))
      .then((data) => {
        const list = Array.isArray(data?.users) ? data.users : [];
        setUsers(list);
      })
      .catch((err) => console.error("Error loading users:", err));
  };

  useEffect(() => {
    if (authorized) {
      loadUsers();
    }
  }, [authorized]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === targetUserId) || null,
    [users, targetUserId]
  );

  const selectedIsReseller = isResellerRole(selectedUser?.role);

  useEffect(() => {
    if (!selectedUser) return;
    setBalanceType(isResellerRole(selectedUser.role) ? "ACTUAL" : "VIRTUAL");
  }, [selectedUser]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const effectiveBalanceType: "VIRTUAL" | "ACTUAL" = selectedIsReseller
        ? balanceType
        : "VIRTUAL";

      const res = await fetch("/api/wallet/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: targetUserId.trim(),
          amount: parseFloat(amount),
          type: actionType,
          balanceType: effectiveBalanceType,
          confirmPassword: confirmPassword.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setMessage(data.message || "Transfer successful!");
        setAmount("");
        setConfirmPassword("");
        loadUsers();
      } else {
        setMessage(data.message || data.error || "Transfer failed");
      }
    } catch {
      setMessage("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!authorized) {
    return (
      <div
        className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 text-xs"
        style={UI_FONT}
      >
        <div className={`${CARD_CLASS} p-6 text-slate-500 font-semibold`}>
          Checking transfer permissions...
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      <div
        className={`${CARD_CLASS} max-w-xl mx-auto mt-4 sm:mt-8 overflow-hidden relative`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={TOP_BAR_GRADIENT}
        />

        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>Admin Home › Wallet Transfer</span>
            </div>
            <h1 className="text-lg font-black text-slate-950 tracking-tight mt-0.5">
              Transfer Balance
            </h1>
          </div>

          <Link
            href="/admin/user-management"
            className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] font-extrabold px-3.5 py-2 rounded-xl transition"
          >
            ← Back
          </Link>
        </div>

        <div className="p-6 space-y-4">
          {message && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#043629] font-bold">
              {message}
            </div>
          )}

          <form onSubmit={handleTransfer} className="space-y-4">
            <div>
              <label className="block font-bold text-[#043629] mb-1">
                Select Account / Receiver ID
              </label>
              <select
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="w-full border border-emerald-500/80 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none font-semibold text-slate-800"
              >
                <option value="">-- Choose User / Reseller --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username || u.name || u.email} ({u.role || "USER"}) — A: ₹
                    {Number(u.actualBalance ?? 0).toFixed(2)} | V: ₹
                    {Number(u.virtualBalance ?? 0).toFixed(2)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="Or paste exact Target User ID"
                className="mt-2 w-full border border-slate-200 rounded-xl p-2.5 bg-white text-[11px] focus:outline-none focus:border-emerald-600"
                style={MONO_FONT}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#043629] mb-1">
                  Action Type
                </label>
                <select
                  value={actionType}
                  onChange={(e) =>
                    setActionType(
                      e.target.value === "DEBIT" ? "DEBIT" : "CREDIT"
                    )
                  }
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold text-slate-800"
                >
                  <option value="CREDIT">Credit (Add)</option>
                  <option value="DEBIT">Debit (Deduct)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#043629] mb-1">
                  Balance Type
                </label>
                {!selectedUser || selectedIsReseller ? (
                  <select
                    value={balanceType}
                    onChange={(e) =>
                      setBalanceType(
                        e.target.value === "ACTUAL" ? "ACTUAL" : "VIRTUAL"
                      )
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold text-slate-800"
                  >
                    <option value="VIRTUAL">Virtual Balance</option>
                    <option value="ACTUAL">Actual Balance</option>
                  </select>
                ) : (
                  <div className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] text-[#043629] font-extrabold">
                    Virtual Only (User)
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#043629] mb-1">
                Amount (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                style={MONO_FONT}
                required
              />
            </div>

            <div>
              <label className="block font-bold text-[#043629] mb-1">
                Confirm Account Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                style={MONO_FONT}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#043629] hover:bg-[#064e3b] text-white p-2.5 rounded-xl font-extrabold transition disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {loading ? "Processing..." : "Send Transfer"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}