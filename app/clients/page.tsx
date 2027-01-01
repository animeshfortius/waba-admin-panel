"use client";

import { useState } from "react";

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

export default function ClientsPage() {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("RESELLER");
  const [balance, setBalance] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          email,
          password,
          role,
          walletBalance: balance,
        }),
      });

      const data = await res.json();
      if (data.success) {
        alert(`${role} Account Successfully Created!`);
        setName("");
        setEmail("");
        setPassword("");
        setBalance(0);
        setShowModal(false);
      } else {
        alert("Error: " + data.error);
      }
    } catch {
      alert("Network error while creating account.");
    } finally {
      setSubmitting(false);
    }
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
            <span>Admin Home › Clients</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Client Management
          </h1>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Manage SaaS tenants, resellers, track usage and allocate credits
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="bg-[#043629] hover:bg-[#064e3b] text-white px-4 py-2.5 rounded-xl font-extrabold transition cursor-pointer shadow-xs shrink-0"
        >
          + Add New Reseller / User
        </button>
      </header>

      {/* Modal / Form Popup */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px] flex items-center justify-center p-4 z-50">
          <div
            className={`${CARD_CLASS} p-6 w-full max-w-md space-y-4 text-slate-900 relative overflow-hidden`}
          >
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={TOP_BAR_GRADIENT}
            />
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-[#043629] font-black cursor-pointer"
              aria-label="Close modal"
            >
              ✕
            </button>
            <h2 className="text-lg font-black text-slate-950 tracking-tight pt-0.5">
              Create Reseller or User Account
            </h2>
            <form onSubmit={handleCreateAccount} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Account Type
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold cursor-pointer"
                >
                  <option value="RESELLER">Reseller Account</option>
                  <option value="USER">Direct User Account</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  style={MONO_FONT}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.1em] text-[#043629] mb-1">
                  Initial Wallet Balance (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={balance}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    setBalance(Number.isNaN(parsed) ? 0 : parsed);
                  }}
                  className="w-full border border-slate-200 p-2.5 rounded-xl text-slate-900 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 tabular-nums"
                  style={MONO_FONT}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 bg-[#f3f7f5] hover:bg-slate-100 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}