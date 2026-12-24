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
  const [heroImageMissing, setHeroImageMissing] = useState(false);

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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 relative overflow-hidden`}
      style={{
        background: `linear-gradient(135deg, ${theme.swatchHex} 0%, #0b3b2e 52%, #061c17 100%)`,
        fontFamily: "var(--font-inter), system-ui, sans-serif",
      }}
    >
      {/* Left Half (50%): Clean Enterprise Auth Card */}
      <div className="flex items-center justify-center p-6 sm:p-10 relative z-10 lg:border-r lg:border-white/15">
        <div className="w-full max-w-[420px] bg-white rounded-[28px] shadow-[0_30px_90px_rgba(0,0,0,0.42)] border border-emerald-950/15 p-6 sm:p-8 space-y-5">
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
                  Partner Portal
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  WhatsApp Cloud Admin
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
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

          {/* Theme & Layout Switcher */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600">
                Theme · {theme.name}
              </span>
              <ThemeSelector value={themeId} compact />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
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
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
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

      {/* Right Half (50%): Animated Girl + Big WhatsApp Icon + Floating Emojis */}
      <div className="hidden lg:flex flex-col justify-between p-8 xl:p-12 text-white relative overflow-hidden bg-black/20">
        <div className="flex items-center justify-between text-xs text-emerald-100/85 relative z-10">
          <span className="font-semibold tracking-wider uppercase text-[11px] px-3 py-1 rounded-full bg-white/10 border border-white/20">
            Official WhatsApp Business API Cloud
          </span>
          <span
            className="text-emerald-200 px-3 py-1 rounded-full bg-white/10 border border-white/20"
            style={{ fontFamily: "var(--font-mono), monospace" }}
          >
            SLA 99.98%
          </span>
        </div>

        <div className="my-auto flex flex-col items-center justify-center relative z-10 py-4">
          <div className="relative w-full max-w-[460px] h-[410px] flex items-center justify-center">
            <div className="absolute h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl animate-pulse pointer-events-none" />

            {/* Big Floating Emojis */}
            <span className="wa-emoji-float absolute top-2 left-3 h-14 w-14 rounded-2xl bg-white/15 border border-white/30 backdrop-blur-md flex items-center justify-center text-3xl shadow-xl z-20 select-none">
              💬
            </span>
            <span className="wa-emoji-float absolute top-6 right-3 h-14 w-14 rounded-2xl bg-white/15 border border-white/30 backdrop-blur-md flex items-center justify-center text-3xl shadow-xl z-20 select-none [animation-delay:400ms]">
              🚀
            </span>
            <span className="wa-emoji-float absolute bottom-8 left-2 h-14 w-14 rounded-2xl bg-white/15 border border-white/30 backdrop-blur-md flex items-center justify-center text-3xl shadow-xl z-20 select-none [animation-delay:800ms]">
              ⚡
            </span>
            <span className="wa-emoji-float absolute bottom-6 right-3 h-14 w-14 rounded-2xl bg-white/15 border border-white/30 backdrop-blur-md flex items-center justify-center text-3xl shadow-xl z-20 select-none [animation-delay:1200ms]">
              🎉
            </span>

            {/* Big Glowing WhatsApp Icon */}
            <div className="wa-hero-float absolute -top-3 left-1/2 -translate-x-1/2 z-30 h-20 w-20 rounded-3xl bg-gradient-to-br from-[#25D366] to-[#0f766e] border-2 border-white/85 shadow-[0_18px_45px_rgba(37,211,102,0.6)] flex items-center justify-center">
              <svg className="w-12 h-12 fill-white" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
              </svg>
            </div>

            {/* Girl Sitting on WhatsApp Cube */}
            <div className="wa-hero-float relative z-10 w-[320px] h-[360px] rounded-3xl overflow-hidden border border-white/25 bg-white/10 backdrop-blur-md shadow-[0_25px_75px_rgba(0,0,0,0.45)] flex items-center justify-center">
              {!heroImageMissing ? (
                <img
                  src="/images/wa-girl-hero.png"
                  alt="Girl sitting on WhatsApp cube beside phone"
                  className="w-full h-full object-cover"
                  onError={() => setHeroImageMissing(true)}
                />
              ) : (
                <svg viewBox="0 0 320 360" fill="none" className="w-full h-full">
                  <rect width="320" height="360" fill="#0d221c" />
                  <rect x="165" y="34" width="128" height="236" rx="22" fill="#13382d" stroke="#34d399" strokeWidth="3" />
                  <rect x="76" y="208" width="126" height="118" rx="18" fill="#fef3c7" />
                  <circle cx="139" cy="267" r="34" fill="#25D366" />
                  <path d="M126 269L135 278L154 257" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="134" cy="126" r="36" fill="#fde2c8" />
                  <circle cx="104" cy="92" r="14" fill="#3f2e26" />
                  <circle cx="164" cy="92" r="14" fill="#3f2e26" />
                  <path d="M98 126C98 100 114 88 134 88C154 88 170 100 170 126" fill="#3f2e26" />
                  <path d="M94 206C102 170 118 160 136 160C154 160 172 170 180 206Z" fill="#e7e5e4" />
                </svg>
              )}
            </div>
          </div>

          <div className="text-center space-y-2 max-w-lg mt-2">
            <h2
              className="text-2xl xl:text-3xl font-extrabold tracking-tight text-white"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Turn Every Chat Into Compounding Revenue.
            </h2>
            <p className="text-sm text-emerald-50/85 leading-relaxed">
              Multi-tenant WABA routing, automatic token health checks, smart
              repush queues, and audit-ready delivery reports in one console.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 relative z-10">
          <div className="rounded-2xl border border-white/20 bg-white/10 p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">📢 Bulk Campaigns</div>
            <p className="text-[11px] text-emerald-50/80 mt-1">
              High reach, template sync &amp; instant repush.
            </p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">🤖 Chat Flows &amp; AI</div>
            <p className="text-[11px] text-emerald-50/80 mt-1">
              24/7 smart replies &amp; automated lead capture.
            </p>
          </div>
          <div className="rounded-2xl border border-white/20 bg-white/10 p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">📊 Live Reports</div>
            <p className="text-[11px] text-emerald-50/80 mt-1">
              Delivery receipts, failure reasons &amp; CTA ROI.
            </p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes waHeroFloat {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-8px);
          }
        }
        @keyframes waEmojiFloat {
          0%,
          100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-7px) scale(1.08);
          }
        }
        .wa-hero-float {
          animation: waHeroFloat 4.2s ease-in-out infinite;
        }
        .wa-emoji-float {
          animation: waEmojiFloat 3.4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}