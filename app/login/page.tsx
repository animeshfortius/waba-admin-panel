"use client";

import { useEffect, useState } from "react";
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

const PORTAL_BRANDING = {
  brandName: "Partner Portal",
  company: "Fortius Infocom",
  tagline: "OFFICIAL WHATSAPP BUSINESS API CLOUD",
  headline: "Enterprise Messaging Infrastructure.",
  description:
    "Manage WABA tenants, verified templates, automated flows, and real-time delivery webhooks from one workspace.",
};

const LAYOUT_OPTIONS = [
  { id: "saas", label: "SaaS" },
  { id: "corporate", label: "Corporate" },
  { id: "midnight-pro", label: "Midnight" },
] as const;

function makeFallbackCaptcha() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function LoginPage() {
  const { themeId, theme, setThemeId, designId, setDesignId } = usePanelTheme();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [captchaInput, setCaptchaInput] = useState("");
  const [expectedCaptcha, setExpectedCaptcha] = useState("");
  const [fallbackCaptcha, setFallbackCaptcha] = useState("");
  const [refreshCaptchaKey, setRefreshCaptchaKey] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setFallbackCaptcha(makeFallbackCaptcha());
  }, [refreshCaptchaKey]);

  const activeCaptchaCode = (expectedCaptcha || fallbackCaptcha).trim();

  const handleManualRefresh = () => {
    setCaptchaInput("");
    setFallbackCaptcha(makeFallbackCaptcha());
    setRefreshCaptchaKey((prev) => prev + 1);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (
      !captchaInput.trim() ||
      !activeCaptchaCode ||
      captchaInput.trim().toLowerCase() !== activeCaptchaCode.toLowerCase()
    ) {
      setError("Invalid captcha code. Please try again.");
      handleManualRefresh();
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
        handleManualRefresh();
        setLoading(false);
      }
    } catch (err) {
      console.error("Login error:", err);
      setError("Connection failed. Please try again.");
      handleManualRefresh();
      setLoading(false);
    }
  };

  return (
    <div
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#06281f] text-white`}
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* Left: Calm Executive Brand Panel */}
      <div
        className="lg:col-span-6 xl:col-span-7 flex flex-col justify-between p-8 sm:p-12 lg:p-16 relative overflow-hidden border-b lg:border-b-0 lg:border-r border-white/10"
        style={{
          background: `radial-gradient(circle at 15% 20%, ${theme.swatchHex}40, transparent 45%), linear-gradient(160deg, #0b4a38 0%, #06281f 60%, #041913 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="h-11 w-11 rounded-xl flex items-center justify-center font-extrabold text-base text-white border border-white/20 shadow-sm"
              style={{
                backgroundColor: theme.swatchHex,
                fontFamily: "var(--font-jakarta), sans-serif",
              }}
            >
              FI
            </div>
            <div>
              <div
                className="text-base font-bold tracking-tight text-white"
                style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
              >
                {PORTAL_BRANDING.company}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">
                {PORTAL_BRANDING.tagline}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-emerald-100">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Graph v21.0
          </span>
        </div>

        <div className="max-w-xl my-12 lg:my-0 space-y-5">
          <h2
            className="text-3xl sm:text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.12]"
            style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
          >
            {PORTAL_BRANDING.headline}
          </h2>
          <p className="text-base text-emerald-100/85 leading-relaxed">
            {PORTAL_BRANDING.description}
          </p>

          <div className="grid grid-cols-3 gap-4 pt-4">
            <div className="rounded-xl bg-white/[0.06] border border-white/12 p-4">
              <div
                className="text-2xl font-bold text-white"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                99.98%
              </div>
              <div className="text-xs text-emerald-200/75 mt-1">API Uptime SLA</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/12 p-4">
              <div
                className="text-2xl font-bold text-white"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                &lt; 1s
              </div>
              <div className="text-xs text-emerald-200/75 mt-1">Webhook Sync</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/12 p-4">
              <div
                className="text-2xl font-bold text-emerald-300"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                GREEN
              </div>
              <div className="text-xs text-emerald-200/75 mt-1">Quality Tier</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-emerald-200/70 pt-6 border-t border-white/10">
          <span>Multi-Tenant WABA · Embedded Signup · Flows</span>
          <span>Encrypted Session</span>
        </div>
      </div>

      {/* Right: Focused Sign-In Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center p-6 sm:p-10 lg:p-12 bg-[#eef4f1] text-slate-900">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
              {PORTAL_BRANDING.brandName}
            </div>
            <h1
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in to workspace
            </h1>
            <p className="text-sm text-slate-600">
              Enter your credentials and security code to continue.
            </p>
          </div>

          {/* Subtle Theme & Layout Preferences */}
          <div className="rounded-xl bg-white border border-slate-200/90 p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                Accent: <strong className="text-slate-950">{theme.name}</strong>
              </span>
              <ThemeSelector value={themeId} compact />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[#06281f] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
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
            <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-xs font-semibold">
              {error}
            </div>
          )}

          <form
            onSubmit={handleLogin}
            className="rounded-2xl bg-white border border-slate-200/90 p-6 space-y-4 shadow-sm"
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin@fortius.in.net"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-600 hover:text-slate-950 px-2 py-1 rounded-md bg-slate-100 cursor-pointer"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  Security Captcha
                </label>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>↻</span>
                  <span>Refresh</span>
                </button>
              </div>

              <div
                className="h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center select-none"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                <span className="text-xl font-bold tracking-[0.28em] text-slate-900">
                  {activeCaptchaCode || "-----"}
                </span>
              </div>

              <div className="hidden" aria-hidden="true">
                <CaptchaBox
                  value={captchaInput}
                  onChange={setCaptchaInput}
                  onCodeChange={(code) => {
                    if (code && code.trim()) {
                      setExpectedCaptcha(code.trim());
                    }
                  }}
                  refreshTrigger={refreshCaptchaKey}
                />
              </div>

              <input
                type="text"
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value)}
                placeholder="Enter captcha code"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold tracking-wider text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 h-4 w-4 accent-emerald-700 cursor-pointer"
                />
                <span>Keep me signed in</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setError(
                    "Please contact your account administrator or support desk to reset your password."
                  )
                }
                className="font-semibold text-emerald-700 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#06281f] hover:bg-[#0b4a38] text-white font-bold py-3 px-5 text-sm transition disabled:opacity-60 cursor-pointer shadow-sm"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {loading ? "Signing in..." : "Sign in to Dashboard →"}
            </button>
          </form>

          <div className="text-center text-xs text-slate-500">
            Fortius Infocom · WhatsApp Business API Partner Portal
          </div>
        </div>
      </div>
    </div>
  );
}