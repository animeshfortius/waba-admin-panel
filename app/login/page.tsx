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
  tagline: "Official WhatsApp Business API Cloud",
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
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* Left Half: Emerald Gradient Login Stage */}
      <div
        className="flex items-center justify-center p-6 sm:p-10 relative z-10 transition-colors duration-300"
        style={{
          background: `radial-gradient(circle at 22% 18%, rgba(255,255,255,0.14), transparent 45%), linear-gradient(145deg, ${theme.swatchHex} 0%, #0b4a38 52%, #06281f 100%)`,
        }}
      >
        <div className="w-full max-w-md bg-white rounded-[28px] shadow-[0_30px_90px_rgba(0,0,0,0.42)] border border-emerald-950/15 p-6 sm:p-8 space-y-5">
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
                  className="text-[11px] font-extrabold uppercase tracking-[0.14em] truncate"
                  style={{
                    color: theme.swatchHex,
                    fontFamily: "var(--font-jakarta), sans-serif",
                  }}
                >
                  {PORTAL_BRANDING.brandName}
                </div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  WhatsApp Business Suite
                </div>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              LIVE API
            </span>
          </div>

          {/* Theme & Independent Layout Switcher */}
          <div className="space-y-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/90">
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
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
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

          <div className="space-y-1">
            <h1
              className="text-xl sm:text-[22px] font-extrabold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Sign in to launch campaigns, smart bots &amp; live chats.
            </h1>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-2.5 rounded-xl text-xs font-medium">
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
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 bg-white focus:outline-none focus:border-emerald-600 text-[13px] text-slate-900 transition"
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
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-14 bg-white focus:outline-none focus:border-emerald-600 text-[13px] tracking-wider text-slate-900 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 cursor-pointer text-[10px] font-bold tracking-wider px-2 py-1 rounded-md bg-slate-100"
                >
                  {showPassword ? "HIDE" : "SHOW"}
                </button>
              </div>
            </div>

            <div className="pt-0.5">
              <CaptchaBox
                value={captchaInput}
                onChange={setCaptchaInput}
                onCodeChange={setExpectedCaptcha}
                refreshTrigger={refreshCaptchaKey}
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-0.5">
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
              {loading ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign in to Dashboard →</span>
              )}
            </button>
          </form>

          <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>🔒 Encrypted Portal</span>
            <span>Partner Portal • Fortius Infocom</span>
          </div>
        </div>
      </div>

      {/* Right Half: Dark Grid Enterprise Cloud Showcase */}
      <div className="hidden lg:flex relative overflow-hidden flex-col justify-between p-8 xl:p-10 text-white bg-[#071310]">
        {/* Subtle Grid Background */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(52,211,153,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.12) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[440px] w-[540px] rounded-full blur-[130px] opacity-25"
          style={{
            background: `radial-gradient(circle, ${theme.swatchHex} 0%, #10b981 55%, transparent 75%)`,
          }}
        />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-[11px] font-semibold tracking-wider uppercase">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{PORTAL_BRANDING.tagline}</span>
          </div>
          <div
            className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-slate-300 font-semibold"
            style={{ fontFamily: "var(--font-mono), monospace" }}
          >
            SLA 99.9%
          </div>
        </div>

        {/* Center Hero Graphic + Copy */}
        <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-5">
          <div className="w-full max-w-[540px] h-[300px] rounded-3xl overflow-hidden flex items-center justify-center relative">
            {!heroImageMissing ? (
              <img
                src="/images/wa-cloud-hero.png"
                alt="WhatsApp Business API Cloud Showcase"
                className="w-full h-full object-contain wa-float"
                onError={() => setHeroImageMissing(true)}
              />
            ) : (
              <svg viewBox="0 0 600 320" fill="none" className="w-full h-full">
                {/* Connection Lines */}
                <path
                  d="M175 92H235M175 232H235M365 160H425M365 96L425 76M365 224L425 248"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeOpacity="0.6"
                />
                {/* Left Nodes */}
                <circle cx="152" cy="92" r="24" fill="#0d2b22" stroke="#34d399" strokeWidth="2" />
                <path d="M144 92L150 98L161 86" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
                <circle cx="152" cy="232" r="24" fill="#0d2b22" stroke="#fbbf24" strokeWidth="2" />
                <path d="M155 219L145 234H153L150 246L161 231H153L155 219Z" fill="#fbbf24" />
                {/* Center WhatsApp Icon */}
                <rect x="236" y="102" width="128" height="128" rx="30" fill="url(#waGrad)" stroke="#6ee7b7" strokeWidth="2" />
                <path
                  d="M300 124C277 124 259 142 259 165C259 172 261 179 264 185L258 208L282 202C287 205 294 207 300 207C323 207 341 189 341 166C341 143 323 124 300 124ZM318 180C317 182 311 184 308 184C305 184 300 182 293 176C287 171 284 165 284 162C284 159 286 156 288 156H291L294 163L291 166C294 171 299 175 304 177L307 174L315 177C317 178 319 179 318 180Z"
                  fill="#ffffff"
                />
                {/* Agent / Girl Badge */}
                <circle cx="382" cy="186" r="46" fill="#0f2e25" stroke="#34d399" strokeWidth="2.5" />
                <path d="M350 222C356 200 368 192 382 192C396 192 408 200 414 222" fill="#10b981" />
                <circle cx="382" cy="171" r="18" fill="#fde2c8" />
                <path d="M364 169C366 152 396 150 400 169C392 162 374 162 364 169Z" fill="#1e293b" />
                <circle cx="376" cy="172" r="2.3" fill="#0f172a" />
                <circle cx="388" cy="172" r="2.3" fill="#0f172a" />
                {/* Right Nodes */}
                <circle cx="452" cy="76" r="24" fill="#0d2b22" stroke="#38bdf8" strokeWidth="2" />
                <text x="452" y="83" textAnchor="middle" fontSize="20">🚀</text>
                <circle cx="452" cy="160" r="24" fill="#0d2b22" stroke="#f43f5e" strokeWidth="2" />
                <text x="452" y="167" textAnchor="middle" fontSize="20">💚</text>
                <circle cx="452" cy="248" r="24" fill="#0d2b22" stroke="#a78bfa" strokeWidth="2" />
                <text x="452" y="255" textAnchor="middle" fontSize="20">🎉</text>
                <defs>
                  <linearGradient id="waGrad" x1="236" y1="102" x2="364" y2="230" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#4ade80" />
                    <stop offset="0.55" stopColor="#16a34a" />
                    <stop offset="1" stopColor="#0f766e" />
                  </linearGradient>
                </defs>
              </svg>
            )}
          </div>

          <div className="space-y-2 max-w-xl">
            <h2
              className="text-2xl xl:text-[28px] font-extrabold tracking-tight text-white"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {PORTAL_BRANDING.headline}
            </h2>
            <p className="text-[13px] text-slate-300/90 leading-relaxed">
              {PORTAL_BRANDING.description}
            </p>
          </div>
        </div>

        {/* Bottom 3 Cards */}
        <div className="relative z-10 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3.5">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span className="text-emerald-400">📢</span>
              <span>Bulk Campaigns</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              High reach, template sync &amp; instant repush.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3.5">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span className="text-sky-400">🤖</span>
              <span>Chat Flows &amp; AI</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              24/7 smart replies &amp; automated lead capture.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1f1a]/90 p-3.5">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span className="text-emerald-300">📊</span>
              <span>Live Reports</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Delivery receipts, failure reasons &amp; CTA ROI.
            </p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes waFloat {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-7px);
          }
        }
        .wa-float {
          animation: waFloat 4s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}