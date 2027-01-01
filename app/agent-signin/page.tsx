"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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

export default function AgentSigninPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      alert("Please enter username/email and password!");
      return;
    }

    try {
      const res = await fetch("/api/auth/agent-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (data.success) {
        localStorage.setItem("currentAgent", JSON.stringify(data.agent));
        alert("✅ Agent Login Successful!");
        router.push("/dashboard/live-agent?agentMode=true");
      } else {
        alert(`❌ Login failed: ${data.error}`);
      }
    } catch (err) {
      console.error("Login error:", err);
      alert("❌ Network error during agent login.");
    }
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center bg-[#f3f7f5] p-4 text-xs text-slate-900"
      style={UI_FONT}
    >
      <div
        className={`${CARD_CLASS} max-w-md w-full p-8 space-y-6 relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800 mb-1">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span className="tabular-nums" style={MONO_FONT}>
              waba-admin-panel.onrender.com/agent-signin
            </span>
          </div>
          <h2 className="text-2xl font-black text-slate-950 tracking-tight">
            Agent Sign In
          </h2>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Enter your credentials to access your live agent workspace.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block font-bold text-[#043629] mb-1">
              Username / Email
            </label>
            <input
              type="text"
              placeholder="Enter your agent name or email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-3 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 transition"
              style={MONO_FONT}
              required
            />
          </div>

          <div>
            <label className="block font-bold text-[#043629] mb-1">
              Password
            </label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-3 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 transition"
              style={MONO_FONT}
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold py-3 rounded-xl shadow-xs transition cursor-pointer text-sm"
          >
            Sign In as Agent
          </button>
        </form>

        <div className="text-center text-slate-400 text-[11px] font-semibold">
          WABA SaaS Platform | Secure Agent Portal
        </div>
      </div>
    </div>
  );
}