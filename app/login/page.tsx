"use client";

import { useState } from "react";
import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";
import CaptchaBox from "@/components/CaptchaBox";
import ThemeSelector from "@/components/ThemeSelector";
import { usePanelTheme } from "@/components/PanelThemeProvider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
});

const LAYOUT_OPTIONS = [
  { id: "saas", label: "SaaS" },
  { id: "corporate", label: "Corporate" },
  { id: "midnight-pro", label: "Midnight" },
] as const;

export default function LoginPage() {
  const { themeId, theme, setThemeId, designId, setDesignId } = usePanelTheme();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [captchaInput, setCaptchaInput] = useState("");
  const [expectedCaptcha, setExpectedCaptcha] = useState("");
  const [refreshCaptchaKey, setRefreshCaptchaKey] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (
      !captchaInput.trim() ||
      captchaInput.trim().toLowerCase() !== expectedCaptcha.trim().toLowerCase()
    ) {
      setError("Invalid captcha code. Please try again.");
      setRefreshCaptchaKey((prev) => prev + 1);
      return;
    }

    setLoading(true);
    const cleanUser = username.trim();
    const cleanPass = password.trim();

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: cleanUser,
          password: cleanPass,
          rememberMe,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        setThemeId(themeId);
        setDesignId(designId);
        localStorage.removeItem("currentAgent");
        localStorage.setItem("userId", String(data.user.id));
        localStorage.setItem("userRole", String(data.user.role || "USER"));
        window.location.replace("/dashboard");
      } else {
        setError(data.error || data.message || "Invalid username or password");
        setRefreshCaptchaKey((prev) => prev + 1);
        setLoading(false);
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("Connection failed. Please try again.");
      setRefreshCaptchaKey((prev) => prev + 1);
      setLoading(false);
    }
  };

  return (
    <div
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#07110e] text-slate-900`}
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* Left: Clean Enterprise Auth Card */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-[#f6f8f7] border-r border-slate-200/80">
        <div className="w-full max-w-[400px] space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shadow-sm"
                style={{
                  backgroundColor: theme.swatchHex,
                  fontFamily: "var(--font-jakarta), sans-serif",
                }}
              >
                PP
              </div>
              <div>
                <div
                  className="text-sm font-extrabold tracking-tight text-slate-900"
                  style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
                >
                  Partner Portal
                </div>
                <div className="text-[11px] text-slate-500">
                  WhatsApp Cloud Admin
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Graph v21.0
            </span>
          </div>

          <div className="space-y-1">
            <h1
              className="text-2xl font-extrabold tracking-tight text-slate-900"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in to workspace
            </h1>
            <p className="text-xs text-slate-500">
              Manage WABA numbers, templates, webhooks &amp; live campaigns.
            </p>
          </div>

          {/* Compact Theme & Layout Bar */}
          <div className="rounded-xl bg-white border border-slate-200/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Theme · {theme.name}
              </span>
              <ThemeSelector value={themeId} compact />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Layout
              </span>
              <div className="flex items-center gap-1">
                {LAYOUT_OPTIONS.map((opt) => {
                  const active = designId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDesignId(opt.id)}
                      style={
                        active
                          ? {
                              backgroundColor: theme.swatchHex,
                              borderColor: theme.swatchHex,
                              color: "#ffffff",
                            }
                          : undefined
                      }
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition cursor-pointer ${
                        active
                          ? ""
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin@fortius.in"
                className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:border-slate-900 transition"
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setError(
                      "Contact your Super Admin or support desk to reset credentials."
                    )
                  }
                  className="text-[11px] font-semibold hover:underline cursor-pointer"
                  style={{ color: theme.swatchHex }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 pr-14 text-sm text-slate-900 focus:outline-none focus:border-slate-900 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold tracking-wider text-slate-500 hover:text-slate-900 px-2 py-1 rounded-md cursor-pointer"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <CaptchaBox
              value={captchaInput}
              onChange={setCaptchaInput}
              onCodeChange={setExpectedCaptcha}
              refreshTrigger={refreshCaptchaKey}
            />

            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300 h-4 w-4 cursor-pointer"
              />
              <span>Keep this session active</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl text-white text-sm font-bold tracking-tight shadow-sm hover:brightness-105 transition disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              style={{
                backgroundColor: theme.swatchHex,
                fontFamily: "var(--font-jakarta), sans-serif",
              }}
            >
              {loading ? "Authenticating..." : "Continue to Dashboard →"}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-400">
            <span>Tenant-isolated RBAC</span>
            <span>Fortius Infocom</span>
          </div>
        </div>
      </div>

      {/* Right: Real Product UI Preview (No Stickers, No Clutter) */}
      <div
        className="hidden lg:flex lg:col-span-7 flex-col justify-between p-10 xl:p-14 text-white relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at 80% 15%, ${theme.swatchHex}40, transparent 45%), linear-gradient(160deg, #0b1915 0%, #060d0b 100%)`,
        }}
      >
        <div className="flex items-center justify-between text-xs text-emerald-200/70">
          <span className="font-semibold tracking-wide uppercase text-[11px]">
            Official WhatsApp Business API Cloud
          </span>
          <span
            className="text-emerald-300"
            style={{ fontFamily: "var(--font-mono), monospace" }}
          >
            99.98% Uptime
          </span>
        </div>

        {/* Mocked Console Window */}
        <div className="my-auto rounded-2xl border border-white/10 bg-[#0d1d18]/90 shadow-[0_30px_90px_rgba(0,0,0,0.55)] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-3 text-[11px] text-slate-400 font-mono">
                waba-console / campaigns / festive-vip
              </span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
              Webhook Healthy
            </span>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                <div className="text-[11px] text-slate-400">Delivered</div>
                <div
                  className="text-2xl font-bold text-white mt-1"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  98.6%
                </div>
                <div className="text-[10px] text-emerald-400 mt-1">
                  +2.4% vs last week
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                <div className="text-[11px] text-slate-400">CTA Click Rate</div>
                <div
                  className="text-2xl font-bold text-white mt-1"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  31.4%
                </div>
                <div className="text-[10px] text-emerald-400 mt-1">
                  Verified templates
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
                <div className="text-[11px] text-slate-400">Avg. Bot Reply</div>
                <div
                  className="text-2xl font-bold text-white mt-1"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  0.9s
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  24/7 automation
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Delivery Funnel · 48,200 recipients
                </span>
                <span className="text-slate-400 font-mono text-[11px]">
                  Zero token errors
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                <div className="bg-emerald-400 w-[76%]" />
                <div className="bg-teal-300/70 w-[18%]" />
              </div>
              <div className="flex items-center gap-5 text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Read (76%)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-teal-300/70" />
                  Delivered (18%)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2 max-w-xl">
          <h2
            className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white"
            style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
          >
            Built for teams that treat WhatsApp as a revenue channel.
          </h2>
          <p className="text-sm text-slate-300/80 leading-relaxed">
            Multi-tenant WABA routing, automatic token health checks, smart
            repush queues, and audit-ready delivery reports in one console.
          </p>
        </div>
      </div>
    </div>
  );
}