"use client";

import { useEffect, useState } from "react";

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

export default function ChangePasswordPage() {
  const [userId, setUserId] = useState<string>("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const id = data?.user?.id || data?.id || "";
        if (id) setUserId(String(id));
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setMessage({
        text: "Naye passwords match nahi ho rahe hain!",
        type: "error",
      });
      return;
    }

    setLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: userId || undefined,
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setMessage({ text: data.error, type: "error" });
      }
    } catch {
      setMessage({
        text: "Server se connect nahi ho paya.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Account › Security</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Change Password
          </h1>
        </div>
        {userId && (
          <span
            className="text-[11px] font-bold text-[#043629] bg-[#f3f7f5] border border-slate-200 px-3 py-1.5 rounded-xl tabular-nums"
            style={MONO_FONT}
          >
            UID: {userId}
          </span>
        )}
      </header>

      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Update Password Form Section */}
        <div
          className={`${CARD_CLASS} md:col-span-2 p-8 relative overflow-hidden`}
        >
          <div className="mb-6">
            <h2 className="text-lg font-black text-slate-950 tracking-tight">
              Update Password
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Choose a strong, unique password.
            </p>
          </div>

          {message.text && (
            <div
              className={`p-3 mb-4 rounded-xl text-xs font-bold border ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-rose-50 text-rose-700 border-rose-200"
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[10px] font-black text-[#043629] uppercase tracking-[0.1em] mb-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="Enter Current Password..."
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f3f7f5] border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-emerald-600 transition"
                style={MONO_FONT}
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-[#043629] uppercase tracking-[0.1em] mb-1">
                New Password
              </label>
              <input
                type="password"
                placeholder="Enter New Password..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f3f7f5] border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-emerald-600 transition"
                style={MONO_FONT}
                required
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-[#043629] uppercase tracking-[0.1em] mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                placeholder="Confirm Your Password..."
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#f3f7f5] border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-emerald-600 transition"
                style={MONO_FONT}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold rounded-xl transition shadow-xs text-xs cursor-pointer disabled:opacity-50"
            >
              {loading ? "Updating..." : "Update Password Now"}
            </button>
          </form>
        </div>

        {/* Password Policy Box */}
        <div className={`${CARD_CLASS} p-6 h-fit relative overflow-hidden`}>
          <h3 className="text-[10px] font-black text-[#043629] uppercase tracking-[0.12em] mb-4 flex items-center gap-2">
            <span>🔒</span> Password Policy
          </h3>
          <ul className="space-y-3 text-xs text-slate-600 font-medium">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              At least 8 characters long
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Uppercase &amp; lowercase letters
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              At least one number (0–9)
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              At least one special character
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}