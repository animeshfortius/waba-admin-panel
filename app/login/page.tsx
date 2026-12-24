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
  const [heroLoaded, setHeroLoaded] = useState(false);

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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 xl:grid-cols-12 relative overflow-hidden bg-[#06120e]`}
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* 1. LEFT: Full-Height Statistics + Big WhatsApp Icon */}
      <div className="xl:col-span-4 flex flex-col justify-between gap-5 p-6 sm:p-8 text-white relative overflow-hidden border-b xl:border-b-0 xl:border-r border-white/10 bg-[#071410]">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(52,211,153,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.12) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full blur-[110px] opacity-30"
          style={{ backgroundColor: theme.swatchHex }}
        />

        {/* Top: Big WhatsApp Icon + Telemetry Header */}
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="wa-float h-16 w-16 rounded-2xl bg-gradient-to-br from-[#25D366] via-[#16a34a] to-[#0f766e] border-2 border-white/80 shadow-[0_14px_38px_rgba(37,211,102,0.48)] flex items-center justify-center shrink-0">
                <svg className="w-10 h-10 fill-white" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
                </svg>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Graph v21.0
                </div>
                <div
                  className="text-base font-extrabold tracking-tight text-white mt-1"
                  style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
                >
                  WABA Telemetry
                </div>
              </div>
            </div>
            <span
              className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] text-emerald-300 font-semibold"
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
            <p className="text-xs text-slate-300/90 leading-relaxed">
              {PORTAL_BRANDING.description}
            </p>
          </div>
        </div>

        {/* Middle: Dense KPI Cards + Funnel + System Health */}
        <div className="relative z-10 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Delivery Rate
              </div>
              <div
                className="text-2xl font-bold text-emerald-300 mt-1"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                98.6%
              </div>
              <div className="text-[10px] text-emerald-400/90 mt-0.5">
                +2.4% vs last week
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                CTA Clicks
              </div>
              <div
                className="text-2xl font-bold text-white mt-1"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                31.4%
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Verified templates
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Bot Latency
              </div>
              <div
                className="text-2xl font-bold text-sky-300 mt-1"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                0.9s
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                24/7 automation
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Webhook Sync
              </div>
              <div
                className="text-2xl font-bold text-emerald-400 mt-1"
                style={{ fontFamily: "var(--font-mono), monospace" }}
              >
                Live
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Zero token errors
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">
                Campaign Funnel · 48,200
              </span>
              <span className="text-emerald-300 font-mono text-[11px]">
                94% Reach
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
              <div className="bg-emerald-400 w-[76%]" />
              <div className="bg-teal-300/75 w-[18%]" />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>Read (76%)</span>
              <span>Delivered (18%)</span>
              <span>Queued (6%)</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Throughput</span>
              <span className="font-mono text-emerald-300">1,250 msg/s</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Template Quality</span>
              <span className="font-mono text-white">GREEN (High)</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Active WABA Nodes</span>
              <span className="font-mono text-sky-300">24 Tenants</span>
            </div>
          </div>
        </div>

        {/* Bottom: 3 Highlights */}
        <div className="relative z-10 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3">
            <div className="text-[11px] font-bold text-white">📢 Bulk</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Instant repush</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3">
            <div className="text-[11px] font-bold text-white">🤖 Flows</div>
            <p className="text-[10px] text-slate-400 mt-0.5">AI lead capture</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3">
            <div className="text-[11px] font-bold text-white">📊 Reports</div>
            <p className="text-[10px] text-slate-400 mt-0.5">CTA ROI audit</p>
          </div>
        </div>
      </div>

      {/* 2. MIDDLE: Full-Bleed Login Column */}
      <div
        className="xl:col-span-4 flex flex-col justify-between p-5 sm:p-7 relative z-10 border-b xl:border-b-0 xl:border-r border-white/10"
        style={{
          background: `radial-gradient(circle at 25% 15%, rgba(255,255,255,0.16), transparent 45%), linear-gradient(145deg, ${theme.swatchHex} 0%, #0b4a38 55%, #06281f 100%)`,
        }}
      >
        <div className="w-full h-full flex-1 bg-white rounded-[26px] shadow-[0_30px_90px_rgba(0,0,0,0.45)] border border-emerald-950/15 p-5 sm:p-7 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-10 w-10 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shrink-0 shadow-sm"
                  style={{
                    backgroundColor: theme.swatchHex,
                    fontFamily: "var(--font-jakarta), sans-serif",
                  }}
                >
                  PP
                </div>
                <div className="min-w-0">
                  <div
                    className="text-sm font-extrabold tracking-tight text-slate-900 truncate"
                    style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
                  >
                    {PORTAL_BRANDING.brandName}
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 truncate">
                    WhatsApp Business Suite
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                LIVE API
              </span>
            </div>

            {/* Theme & Independent Layout Switcher */}
            <div className="space-y-2 px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/90">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-slate-800 block">
                    Theme: {theme.name}
                  </span>
                  <span className="text-[10px] text-slate-500 block truncate">
                    Applies across entire panel
                  </span>
                </div>
                <ThemeSelector value={themeId} compact />
              </div>

              <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 shrink-0">
                  LAYOUT
                </span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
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
                                backgroundColor: theme.swatchHex,
                                borderColor: theme.swatchHex,
                                color: "#ffffff",
                              }
                            : undefined
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                          isActive
                            ? "shadow-xs"
                            : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-0.5">
              <h1
                className="text-xl font-extrabold text-slate-900 tracking-tight"
                style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
              >
                Sign in to workspace
              </h1>
              <p className="text-xs text-slate-600">
                Launch campaigns, smart bots &amp; live chats.
              </p>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2 rounded-xl text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Username or Email
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username or email"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 bg-white focus:outline-none focus:border-emerald-600 text-[13px] text-slate-900 placeholder:text-slate-400 transition"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-14 bg-white focus:outline-none focus:border-emerald-600 text-[13px] tracking-wider text-slate-900 placeholder:text-slate-400 transition"
                    style={{ fontFamily: "var(--font-mono), monospace" }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-700 hover:text-slate-900 cursor-pointer text-[10px] font-bold tracking-wider px-2 py-1 rounded-md bg-slate-100"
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

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 h-3.5 w-3.5 cursor-pointer"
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
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: theme.swatchHex }}
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full text-white font-bold py-3 px-5 rounded-xl shadow-md cursor-pointer text-[13px] tracking-wide transition disabled:opacity-60 flex items-center justify-center gap-2"
                style={{
                  backgroundColor: theme.swatchHex,
                  fontFamily: "var(--font-jakarta), sans-serif",
                }}
              >
                {loading ? "Signing In..." : "Sign in to Dashboard →"}
              </button>
            </form>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>🔒 Encrypted Portal</span>
            <span>Fortius Infocom</span>
          </div>
        </div>
      </div>

      {/* 3. RIGHT: Full-Bleed Uploaded Image Showcase */}
      <div className="xl:col-span-4 relative min-h-[460px] xl:min-h-screen overflow-hidden bg-[#091813] flex flex-col justify-between p-6 text-white">
        <img
          src="/images/wa-girl-hero.png"
          alt=""
          aria-hidden="true"
          onLoad={() => setHeroLoaded(true)}
          onError={() => setHeroLoaded(false)}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-300 ${
            heroLoaded ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        />

        {!heroLoaded && (
          <svg
            viewBox="0 0 480 900"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full"
          >
            <rect width="480" height="900" fill="#0d231c" />
            <rect
              x="210"
              y="110"
              width="210"
              height="430"
              rx="38"
              fill="#143a2e"
              stroke="#34d399"
              strokeWidth="4"
            />
            <rect x="236" y="210" width="158" height="72" rx="14" fill="#1f5141" />
            <rect x="236" y="302" width="158" height="72" rx="14" fill="#194336" />
            <rect x="236" y="394" width="158" height="72" rx="14" fill="#1f5141" />
            <rect x="96" y="476" width="248" height="220" rx="34" fill="#fef3c7" />
            <circle cx="220" cy="586" r="68" fill="#25D366" />
            <path
              d="M192 590L211 610L252 564"
              stroke="#ffffff"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="218" cy="312" r="78" fill="#fde2c8" />
            <circle cx="158" cy="240" r="30" fill="#3f2e26" />
            <circle cx="278" cy="240" r="30" fill="#3f2e26" />
            <path
              d="M144 312C144 252 178 228 218 228C258 228 292 252 292 312"
              fill="#3f2e26"
            />
            <path
              d="M126 480C146 412 178 394 218 394C258 394 290 412 310 480Z"
              fill="#e7e5e4"
            />
          </svg>
        )}

        <div className="relative z-10 flex items-center justify-between">
          <span className="px-3 py-1 rounded-full bg-black/55 border border-white/20 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-emerald-200">
            Featured Visual
          </span>
          <span className="px-3 py-1 rounded-full bg-black/55 border border-white/20 backdrop-blur-md text-[10px] font-mono text-white">
            WABA Cloud
          </span>
        </div>

        <div className="relative z-10 rounded-2xl bg-black/60 border border-white/15 backdrop-blur-md p-4">
          <div className="text-xs font-bold text-white">
            Omnichannel Customer Engagement
          </div>
          <p className="text-[11px] text-slate-200 mt-0.5">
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