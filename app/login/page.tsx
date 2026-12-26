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
  tagline: "OFFICIAL WHATSAPP BUSINESS API CLOUD",
  headline: "Turn Every Chat Into Compounding Revenue.",
  description:
    "Launch instant campaigns, automate smart chat flows, and track live webhook delivery.",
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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen lg:h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#06281f] text-white overflow-x-hidden lg:overflow-hidden`}
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* Left: Rich Emerald Showcase + Framed Visual + Telemetry */}
      <div
        className="lg:col-span-7 xl:col-span-7 lg:h-full flex flex-col justify-between gap-3 p-5 sm:p-7 relative overflow-hidden border-b lg:border-b-0 lg:border-r border-white/15"
        style={{
          background: `radial-gradient(circle at 18% 15%, ${theme.swatchHex}55, transparent 48%), linear-gradient(155deg, #0b4a38 0%, #06281f 62%, #041913 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#25D366] via-[#16a34a] to-[#0f766e] border border-white/40 shadow-md flex items-center justify-center shrink-0">
              <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
              </svg>
            </div>
            <div>
              <div
                className="text-base font-extrabold tracking-tight text-white"
                style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
              >
                {PORTAL_BRANDING.brandName}
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/85">
                {PORTAL_BRANDING.tagline}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/25 border border-white/20 text-xs font-semibold text-emerald-100">
            <span>⚡</span>
            <span>Graph v21.0</span>
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch flex-1 min-h-0">
          <div className="xl:col-span-7 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <h2
                className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white leading-tight"
                style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
              >
                {PORTAL_BRANDING.headline}
              </h2>
              <p className="text-sm text-emerald-100/90 leading-snug">
                {PORTAL_BRANDING.description}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-black/25 border border-white/15 p-3">
                <div
                  className="text-lg font-extrabold text-white"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  99.98%
                </div>
                <div className="text-[11px] text-emerald-200/85">✅ Uptime SLA</div>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/15 p-3">
                <div
                  className="text-lg font-extrabold text-white"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  &lt; 1s
                </div>
                <div className="text-[11px] text-emerald-200/85">🔁 Webhook Sync</div>
              </div>
              <div className="rounded-xl bg-black/25 border border-white/15 p-3">
                <div
                  className="text-lg font-extrabold text-emerald-300"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  GREEN
                </div>
                <div className="text-[11px] text-emerald-200/85">🛡️ Quality Tier</div>
              </div>
            </div>

            <div className="rounded-2xl bg-black/25 border border-white/15 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>📈 Campaign Funnel · 48,200</span>
                <span className="text-emerald-200 font-mono">94% Reach</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden flex">
                <div className="bg-emerald-300 w-[76%]" />
                <div className="bg-teal-200/80 w-[18%]" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-emerald-100/85">
                <span>Read 76%</span>
                <span>Delivered 18%</span>
                <span>Queued 6%</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-black/20 border border-white/15 p-2.5">
                <div className="text-xs font-extrabold text-white">📢 Bulk</div>
                <p className="text-[11px] text-emerald-100/80">Instant repush</p>
              </div>
              <div className="rounded-xl bg-black/20 border border-white/15 p-2.5">
                <div className="text-xs font-extrabold text-white">🤖 Flows</div>
                <p className="text-[11px] text-emerald-100/80">AI lead capture</p>
              </div>
              <div className="rounded-xl bg-black/20 border border-white/15 p-2.5">
                <div className="text-xs font-extrabold text-white">📊 Reports</div>
                <p className="text-[11px] text-emerald-100/80">CTA ROI audit</p>
              </div>
            </div>
          </div>

          <div className="xl:col-span-5 relative rounded-2xl overflow-hidden border border-white/20 bg-black/30 min-h-[240px]">
            <img
              src="/images/wa-girl-hero.png"
              alt="WhatsApp Cloud Showcase"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
              <div className="text-xs font-extrabold text-white">
                💬 Omnichannel Inbox
              </div>
              <div className="text-[11px] text-emerald-100/90">
                Real-time API &amp; Flow Sync
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 text-xs text-emerald-200/80 pt-2 border-t border-white/15">
          <span>🔒 Encrypted Session</span>
          <span>🚀 Multi-Tenant WABA Cloud</span>
        </div>
      </div>

      {/* Right: Full-Viewport Compact Sign-In Panel */}
      <div className="lg:col-span-5 xl:col-span-5 lg:h-full flex flex-col justify-center p-4 sm:p-6 bg-[#e7f2ec] text-slate-900 overflow-y-auto">
        <div className="w-full max-w-md mx-auto space-y-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-800">
              💬 {PORTAL_BRANDING.brandName}
            </div>
            <h1
              className="text-2xl font-extrabold tracking-tight text-slate-950"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in to workspace
            </h1>
          </div>

          <div className="rounded-xl bg-white border border-emerald-900/15 px-3.5 py-2 space-y-1.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                🎨 Accent: <strong className="text-slate-950">{theme.name}</strong>
              </span>
              <ThemeSelector value={themeId} compact />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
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
            <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2 text-xs font-semibold">
              ⚠️ {error}
            </div>
          )}

          <form
            onSubmit={handleLogin}
            className="rounded-2xl bg-white border border-emerald-900/15 p-4 sm:p-5 space-y-2.5 shadow-sm"
          >
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username or email"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-600 hover:text-slate-950 px-2 py-0.5 rounded-md bg-slate-100 cursor-pointer"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">
                  🛡️ Security Captcha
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
                className="h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center select-none"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                <span className="text-lg font-bold tracking-[0.28em] text-slate-900">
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
              className="w-full rounded-xl bg-gradient-to-r from-[#25D366] to-[#0f766e] hover:brightness-105 text-white font-bold py-2.5 px-5 text-sm transition disabled:opacity-60 cursor-pointer shadow-sm"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {loading ? "Signing in..." : "Sign in to Dashboard →"}
            </button>
          </form>

          <div className="text-center text-[11px] text-slate-500">
            🔒 Official WhatsApp Business API Cloud · Partner Portal
          </div>
        </div>
      </div>
    </div>
  );
}