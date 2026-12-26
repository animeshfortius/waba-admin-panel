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
  showcaseTitle: "WhatsApp Business Cloud Hub",
  showcaseSubtitle:
    "Verified template broadcasts, interactive WhatsApp Flows, product catalogues, and real-time webhook delivery in one dedicated console.",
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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-8 px-5 py-8 sm:px-10 lg:px-14 relative overflow-x-hidden text-white`}
      style={{
        background: `radial-gradient(circle at 15% 20%, rgba(255,255,255,0.18), transparent 42%), linear-gradient(125deg, #0b8f65 0%, ${theme.swatchHex} 48%, #064e3b 100%)`,
        fontFamily: "var(--font-inter), system-ui, sans-serif",
      }}
    >
      {/* Left: Large Professional White Sign-In Card */}
      <div className="lg:col-span-6 flex justify-center">
        <div className="w-full max-w-[560px] rounded-3xl bg-white text-slate-900 p-7 sm:p-10 shadow-[0_28px_70px_rgba(2,32,24,0.34)] border border-white/70 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#25D366] to-[#0f766e] flex items-center justify-center shadow-sm shrink-0">
                <svg className="w-6 h-6 fill-white" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
                </svg>
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  💬 {PORTAL_BRANDING.brandName}
                </div>
                <div className="text-[11px] font-medium text-slate-500">
                  {PORTAL_BRANDING.tagline}
                </div>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              ⚡ Graph v21.0
            </span>
          </div>

          <div className="space-y-1">
            <h1
              className="text-3xl font-extrabold tracking-tight text-slate-950"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in
            </h1>
            <p className="text-sm text-slate-600">
              Manage WhatsApp broadcasts, automated flows, catalogues, and live webhook logs.
            </p>
          </div>

          {/* Theme & Layout Bar */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">🎨 Theme:</span>
              <ThemeSelector value={themeId} compact />
            </div>
            <div className="flex items-center gap-1.5">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = designId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDesignId(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      active
                        ? "bg-[#064e3b] text-white shadow-xs"
                        : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-sm font-semibold">
              ⚠️ {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-800">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username or email"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-800">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pr-20 text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-700 hover:text-slate-950 px-2.5 py-1 rounded-lg bg-slate-100 cursor-pointer"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-slate-800">
                  🛡️ Security Captcha
                </label>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>↻</span>
                  <span>Refresh</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div
                  className="sm:col-span-5 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center select-none"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  <span className="text-xl font-black tracking-[0.26em] text-slate-900 italic line-through decoration-slate-400/70">
                    {activeCaptchaCode || "-----"}
                  </span>
                </div>

                <input
                  type="text"
                  value={captchaInput}
                  onChange={(e) => setCaptchaInput(e.target.value)}
                  placeholder="ENTER CODE"
                  autoComplete="off"
                  className="sm:col-span-7 h-12 rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-bold tracking-[0.18em] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15"
                  required
                />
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
            </div>

            <div className="flex items-center justify-between text-sm pt-0.5">
              <label className="flex items-center gap-2.5 text-slate-700 font-medium cursor-pointer select-none">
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
                className="font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#25D366] via-[#16a34a] to-[#0f766e] hover:brightness-105 text-white font-extrabold py-3.5 px-6 text-[15px] transition disabled:opacity-60 cursor-pointer shadow-md"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {loading ? "Signing in..." : "Sign in to Dashboard →"}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
            <span>🔒 Encrypted WABA Session</span>
            <span>📢 Broadcasts · 🤖 Flows · 🛍️ Catalogues</span>
          </div>
        </div>
      </div>

      {/* Right: Extra-Large WhatsApp Cloud Rings & Live Console Showcase */}
      <div className="lg:col-span-6 flex flex-col items-center justify-center text-center gap-6 py-4 px-2 w-full">
        <div className="relative w-[400px] h-[400px] sm:w-[540px] sm:h-[540px] xl:w-[580px] xl:h-[580px] flex items-center justify-center">
          <svg
            viewBox="0 0 600 600"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <circle cx="300" cy="300" r="286" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.75" />
            <circle cx="300" cy="300" r="242" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.75" />
            <circle cx="300" cy="300" r="198" fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth="1.75" />
            <circle cx="300" cy="300" r="154" fill="none" stroke="rgba(255,255,255,0.46)" strokeWidth="2" />
          </svg>

          {/* Larger Center Avatar */}
          <div className="absolute h-52 w-52 sm:h-64 sm:w-64 xl:h-[272px] xl:w-[272px] rounded-full overflow-hidden border-4 border-white/90 shadow-[0_24px_60px_rgba(0,0,0,0.35)] bg-emerald-950">
            <img
              src="/images/wa-girl-hero.png"
              alt="WhatsApp Business Cloud"
              className="w-full h-full object-cover object-top"
            />
          </div>

          {/* Larger Orbit Badges */}
          <div className="absolute top-5 left-12 sm:left-16 px-4 py-2 rounded-full bg-black/50 border border-white/35 backdrop-blur-md text-sm font-extrabold text-white shadow-xl">
            📢 Bulk Campaigns
          </div>
          <div className="absolute top-16 right-2 sm:right-6 px-4 py-2 rounded-full bg-black/50 border border-white/35 backdrop-blur-md text-sm font-extrabold text-white shadow-xl">
            🤖 Smart Flows
          </div>
          <div className="absolute bottom-16 left-0 sm:left-2 px-4 py-2 rounded-full bg-black/50 border border-white/35 backdrop-blur-md text-sm font-extrabold text-white shadow-xl">
            🛍️ Catalogues
          </div>
          <div className="absolute bottom-6 right-10 sm:right-16 px-4 py-2 rounded-full bg-black/50 border border-white/35 backdrop-blur-md text-sm font-extrabold text-white shadow-xl">
            📡 Webhooks
          </div>
          <div
            aria-label="WhatsApp"
            className="absolute top-1/2 -right-3 sm:-right-4 -translate-y-1/2 h-14 w-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-xl border-2 border-white"
          >
            <svg className="w-8 h-8 fill-white" viewBox="0 0 24 24">
              <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
            </svg>
          </div>
        </div>

        <div className="space-y-2 max-w-2xl px-4">
          <h2
            className="text-3xl sm:text-4xl xl:text-[42px] font-extrabold tracking-tight text-white leading-tight"
            style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
          >
            {PORTAL_BRANDING.showcaseTitle}
          </h2>
          <p className="text-base sm:text-lg text-emerald-50/95 font-medium leading-relaxed">
            {PORTAL_BRANDING.showcaseSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 w-full max-w-2xl px-2">
          <div className="rounded-2xl bg-black/30 border border-white/25 p-4 backdrop-blur-sm">
            <div className="text-2xl font-extrabold font-mono text-white">98.6%</div>
            <div className="text-xs font-semibold text-emerald-100/90 mt-0.5">✅ Delivery</div>
          </div>
          <div className="rounded-2xl bg-black/30 border border-white/25 p-4 backdrop-blur-sm">
            <div className="text-2xl font-extrabold font-mono text-emerald-200">GREEN</div>
            <div className="text-xs font-semibold text-emerald-100/90 mt-0.5">🛡️ Quality</div>
          </div>
          <div className="rounded-2xl bg-black/30 border border-white/25 p-4 backdrop-blur-sm">
            <div className="text-2xl font-extrabold font-mono text-white">0.9s</div>
            <div className="text-xs font-semibold text-emerald-100/90 mt-0.5">⚡ Bot Reply</div>
          </div>
          <div className="rounded-2xl bg-black/30 border border-white/25 p-4 backdrop-blur-sm">
            <div className="text-2xl font-extrabold font-mono text-white">v21.0</div>
            <div className="text-xs font-semibold text-emerald-100/90 mt-0.5">🔗 Cloud API</div>
          </div>
        </div>
      </div>
    </div>
  );
}