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
    "Send instant campaigns, automate smart chat flows, and delight customers with real-time messaging.",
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

  const sharedBgStyle = {
    background: `radial-gradient(circle at 25% 15%, rgba(255,255,255,0.16), transparent 45%), linear-gradient(145deg, ${theme.swatchHex} 0%, #0b4a38 55%, #06281f 100%)`,
  };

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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen xl:h-screen w-full grid grid-cols-1 xl:grid-cols-12 relative overflow-x-hidden xl:overflow-hidden`}
      style={{ ...sharedBgStyle, fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* 1. LEFT: Full-Height Balanced Telemetry + Big WhatsApp Icon */}
      <div
        className="xl:col-span-4 h-full flex flex-col justify-between gap-4 p-6 sm:p-7 text-white relative overflow-y-auto border-b xl:border-b-0 xl:border-r border-white/15"
        style={sharedBgStyle}
      >
        <div className="relative z-10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="wa-float h-14 w-14 rounded-2xl bg-gradient-to-br from-[#25D366] via-[#16a34a] to-[#0f766e] border-2 border-white/85 shadow-[0_14px_38px_rgba(0,0,0,0.35)] flex items-center justify-center shrink-0">
                <svg className="w-8 h-8 fill-white" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
                </svg>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 border border-white/25 text-emerald-100 text-[11px] font-extrabold uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Graph v21.0
                </div>
                <div
                  className="text-lg font-extrabold tracking-tight text-white mt-0.5"
                  style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
                >
                  WABA Telemetry
                </div>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full bg-black/25 border border-white/20 text-xs text-emerald-100 font-bold"
              style={{ fontFamily: "var(--font-mono), monospace" }}
            >
              99.98%
            </span>
          </div>

          <div className="space-y-1">
            <h2
              className="text-xl xl:text-2xl font-extrabold tracking-tight text-white leading-snug"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {PORTAL_BRANDING.headline}
            </h2>
            <p className="text-[13px] font-medium text-emerald-50/95 leading-snug">
              {PORTAL_BRANDING.description}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col justify-between gap-3 py-1">
          <div className="grid grid-cols-2 gap-2.5 flex-1">
            <div className="rounded-2xl border border-white/20 bg-black/25 backdrop-blur-sm p-3.5 flex flex-col justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                Delivery Rate
              </div>
              <div
                className="text-2xl font-extrabold text-white"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                98.6%
              </div>
              <div className="text-[11px] font-semibold text-emerald-200">+2.4% vs last week</div>
            </div>
            <div className="rounded-2xl border border-white/20 bg-black/25 backdrop-blur-sm p-3.5 flex flex-col justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                CTA Clicks
              </div>
              <div
                className="text-2xl font-extrabold text-white"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                31.4%
              </div>
              <div className="text-[11px] font-medium text-emerald-100/85">Verified templates</div>
            </div>
            <div className="rounded-2xl border border-white/20 bg-black/25 backdrop-blur-sm p-3.5 flex flex-col justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                Bot Latency
              </div>
              <div
                className="text-2xl font-extrabold text-white"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                0.9s
              </div>
              <div className="text-[11px] font-medium text-emerald-100/85">24/7 automation</div>
            </div>
            <div className="rounded-2xl border border-white/20 bg-black/25 backdrop-blur-sm p-3.5 flex flex-col justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">
                Webhook Sync
              </div>
              <div
                className="text-2xl font-extrabold text-emerald-200"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                Live
              </div>
              <div className="text-[11px] font-medium text-emerald-100/85">Zero token errors</div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/20 bg-black/30 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-bold text-white">Campaign Funnel · 48,200</span>
              <span className="text-emerald-200 font-mono text-xs font-bold">94% Reach</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden flex">
              <div className="bg-emerald-300 w-[76%]" />
              <div className="bg-teal-200/80 w-[18%]" />
            </div>
            <div className="flex items-center justify-between text-xs font-medium text-emerald-50/85">
              <span>Read (76%)</span>
              <span>Delivered (18%)</span>
              <span>Queued (6%)</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/20 bg-black/20 p-3.5 space-y-2 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-emerald-50 font-semibold">Throughput</span>
              <span className="font-mono font-bold text-white">1,250 msg/s</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-emerald-50 font-semibold">Template Quality</span>
              <span className="font-mono font-bold text-emerald-200">GREEN (High)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-emerald-50 font-semibold">Active WABA Nodes</span>
              <span className="font-mono font-bold text-white">24 Tenants</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-emerald-50 font-semibold">SLA Uptime</span>
              <span className="font-mono font-bold text-emerald-200">99.98% Verified</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/20 bg-black/25 p-2.5">
            <div className="text-xs font-extrabold text-white">📢 Bulk</div>
            <p className="text-[11px] font-medium text-emerald-50/85">Instant repush</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-black/25 p-2.5">
            <div className="text-xs font-extrabold text-white">🤖 Flows</div>
            <p className="text-[11px] font-medium text-emerald-50/85">AI lead capture</p>
          </div>
          <div className="rounded-xl border border-white/20 bg-black/25 p-2.5">
            <div className="text-xs font-extrabold text-white">📊 Reports</div>
            <p className="text-[11px] font-medium text-emerald-50/85">CTA ROI audit</p>
          </div>
        </div>
      </div>

      {/* 2. MIDDLE: Full-Height Balanced Emerald Login Column */}
      <div
        className="xl:col-span-4 h-full flex flex-col justify-between gap-4 p-6 sm:p-7 relative z-10 border-b xl:border-b-0 xl:border-r border-white/15 text-white overflow-y-auto"
        style={sharedBgStyle}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-11 w-11 rounded-xl text-white flex items-center justify-center font-extrabold text-base shrink-0 border border-white/30 shadow-sm"
              style={{
                backgroundColor: theme.swatchHex,
                fontFamily: "var(--font-jakarta), sans-serif",
              }}
            >
              PP
            </div>
            <div className="min-w-0">
              <div
                className="text-base font-extrabold tracking-tight text-white truncate"
                style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
              >
                {PORTAL_BRANDING.brandName}
              </div>
              <div className="text-xs font-semibold text-emerald-100/90 truncate">
                WhatsApp Business Suite
              </div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-black/25 text-emerald-200 border border-white/25 shrink-0">
            LIVE API
          </span>
        </div>

        <div className="space-y-2 px-3.5 py-2.5 rounded-2xl bg-black/25 border border-white/20 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-extrabold text-white block">
                Theme: {theme.name}
              </span>
              <span className="text-[11px] font-medium text-emerald-100/80 block truncate">
                Applies across entire panel
              </span>
            </div>
            <ThemeSelector value={themeId} compact />
          </div>

          <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-emerald-100/85 shrink-0">
              LAYOUT
            </span>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {LAYOUT_OPTIONS.map((opt) => {
                const isActive = designId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDesignId(opt.id)}
                    style={
                      isActive
                        ? {
                            backgroundColor: "#ffffff",
                            borderColor: "#ffffff",
                            color: "#06281f",
                          }
                        : undefined
                    }
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      isActive
                        ? "shadow-xs"
                        : "bg-black/25 text-emerald-50 border-white/20 hover:bg-black/35"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center space-y-4">
          <div className="space-y-0.5">
            <h1
              className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tight"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in to workspace
            </h1>
            <p className="text-[13px] font-medium text-emerald-50/90">
              Launch campaigns, smart bots &amp; live chats.
            </p>
          </div>

          {error && (
            <div className="bg-rose-950/70 border border-rose-300/40 text-rose-100 px-3.5 py-2 rounded-xl text-xs font-bold backdrop-blur-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-emerald-50">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username or email"
                className="w-full border border-white/25 rounded-xl px-3.5 py-2.5 bg-black/25 focus:outline-none focus:border-emerald-300 text-sm font-medium text-white placeholder:text-emerald-100/60 transition"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-emerald-50">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full border border-white/25 rounded-xl px-3.5 py-2.5 pr-16 bg-black/25 focus:outline-none focus:border-emerald-300 text-sm font-medium tracking-wider text-white placeholder:text-emerald-100/60 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-100 hover:text-white cursor-pointer text-[11px] font-extrabold tracking-wider px-2.5 py-1 rounded-md bg-white/15"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            {/* Captcha Block: Big Code Left + Refresh Right + Clean Input */}
            <div className="rounded-2xl bg-black/25 border border-white/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-white tracking-wide">
                  Security Captcha (Case-Insensitive)
                </label>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="px-3.5 py-1.5 rounded-xl bg-white text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-emerald-50 border border-white/40 shadow-sm shrink-0"
                >
                  <span aria-hidden="true" className="text-sm leading-none">
                    ↻
                  </span>
                  <span>Refresh</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="flex-1 h-12 rounded-xl bg-white border border-white/40 flex items-center justify-center px-4 select-none shadow-inner"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  <span className="text-2xl font-black tracking-[0.28em] text-slate-950 italic line-through decoration-slate-400/70">
                    {activeCaptchaCode || "-----"}
                  </span>
                </div>
              </div>

              {/* Keep CaptchaBox mounted silently to sync expectedCaptcha when available */}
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
                placeholder="Enter captcha shown above"
                autoComplete="off"
                className="w-full rounded-xl bg-white text-slate-950 placeholder:text-slate-500 border border-white/40 px-3.5 py-2.5 text-sm font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-300"
                required
              />
            </div>

            <div className="flex items-center justify-between text-[13px] pt-0.5">
              <label className="flex items-center gap-2 text-emerald-50 cursor-pointer font-semibold select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-white/30 h-4 w-4 cursor-pointer accent-emerald-400"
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
                className="font-bold text-emerald-200 hover:text-white hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#25D366] to-[#0f766e] text-white font-extrabold py-3 px-5 rounded-xl border border-white/30 shadow-lg hover:brightness-105 cursor-pointer text-sm tracking-wide transition disabled:opacity-60 flex items-center justify-center gap-2"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {loading ? "Signing In..." : "Sign in to Dashboard →"}
            </button>
          </form>
        </div>

        <div className="pt-2.5 border-t border-white/15 flex items-center justify-between text-xs text-emerald-100/90 font-semibold">
          <span>🔒 Encrypted Portal</span>
          <span>Fortius Infocom</span>
        </div>
      </div>

      {/* 3. RIGHT: Full-Bleed Uploaded Image Showcase */}
      <div
        className="xl:col-span-4 relative min-h-[460px] xl:h-full overflow-hidden flex flex-col justify-between p-5 text-white"
        style={sharedBgStyle}
      >
        <img
          src="/images/wa-girl-hero.png"
          alt="WhatsApp Cloud Hero"
          className="absolute inset-0 w-full h-full object-cover object-center z-0"
        />

        <div className="relative z-10 flex items-center justify-between">
          <span className="px-3 py-1 rounded-full bg-black/55 border border-white/25 backdrop-blur-md text-[11px] font-extrabold uppercase tracking-wider text-emerald-100">
            Featured Visual
          </span>
          <span className="px-3 py-1 rounded-full bg-black/55 border border-white/25 backdrop-blur-md text-[11px] font-mono font-bold text-white">
            WABA Cloud
          </span>
        </div>

        <div className="relative z-10 rounded-2xl bg-black/55 border border-white/25 backdrop-blur-md p-3.5">
          <div className="text-[13px] font-extrabold text-white">
            Omnichannel Customer Engagement
          </div>
          <p className="text-xs font-semibold text-emerald-50/90 mt-0.5">
            {PORTAL_BRANDING.tagline}
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes waFloat {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-6px);
          }
        }
        .wa-float {
          animation: waFloat 4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}