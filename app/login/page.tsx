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
  const [gifMissing, setGifMissing] = useState(false);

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
      className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#030908] relative overflow-hidden`}
      style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
    >
      {/* Left Column: High-Contrast Login Card */}
      <div
        className="lg:col-span-5 flex items-center justify-center p-6 sm:p-9 relative z-10 transition-colors duration-300"
        style={{
          background: `linear-gradient(155deg, ${theme.swatchHex} 0%, #050f0d 72%)`,
        }}
      >
        <div className="w-full max-w-md bg-white/[0.97] backdrop-blur-2xl rounded-3xl shadow-[0_28px_80px_rgba(0,0,0,0.5)] border border-white/80 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-10 w-10 rounded-xl text-white flex items-center justify-center font-extrabold text-sm shrink-0 shadow-md transition-colors duration-300"
                style={{
                  backgroundColor: theme.swatchHex,
                  fontFamily: "var(--font-jakarta), sans-serif",
                }}
              >
                PP
              </div>
              <div className="min-w-0">
                <div
                  className="text-[11px] font-extrabold uppercase tracking-[0.14em] truncate transition-colors duration-300"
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

            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/12 text-emerald-700 border border-emerald-500/25 shrink-0">
              Live API
            </span>
          </div>

          {/* Theme & Independent Layout Design Applied Across Entire App */}
          <div className="space-y-2 px-3.5 py-2.5 rounded-2xl bg-slate-100/90 border border-slate-200/90">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-slate-700 block">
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
                Layout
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
              className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              Access Your WABA Panel
            </h1>
            <p className="text-slate-600 text-xs sm:text-[13px]">
              Sign in to launch campaigns, smart bots &amp; live chats.
            </p>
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
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 bg-slate-50 focus:outline-none focus:bg-white text-[13px] text-slate-900 transition"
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
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 pr-14 bg-slate-50 focus:outline-none focus:bg-white text-[13px] tracking-wider text-slate-900 transition"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer text-[10px] font-bold tracking-wider px-1.5 py-1 rounded-md"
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
              className="w-full text-white font-bold py-3 px-5 rounded-xl shadow-lg cursor-pointer text-[13px] tracking-wide transition disabled:opacity-60 flex items-center justify-center gap-2"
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
                <span>Sign in to Dashboard</span>
              )}
            </button>
          </form>

          <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Encrypted Portal</span>
            <span>Fortius Infocom</span>
          </div>
        </div>
      </div>

      {/* Right Column: Animated Girl + Big WhatsApp Icon + Floating Emojis */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col justify-between p-9 xl:p-11 text-white bg-[#040c0b]">
        {/* Aurora Mesh */}
        <div
          className="aurora-glow pointer-events-none absolute -top-28 -right-24 h-[460px] w-[460px] rounded-full blur-[120px] opacity-40"
          style={{
            background: `radial-gradient(circle, ${theme.swatchHex} 0%, #0ea5e9 55%, transparent 75%)`,
          }}
        />
        <div className="pointer-events-none absolute -bottom-32 left-8 h-[380px] w-[380px] rounded-full bg-emerald-400/15 blur-[120px]" />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-400/10 border border-emerald-400/25 text-emerald-300 text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span>{PORTAL_BRANDING.tagline}</span>
          </div>
          <div
            className="px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-amber-300/90 font-semibold"
            style={{ fontFamily: "var(--font-mono), monospace" }}
          >
            SLA 99.98%
          </div>
        </div>

        {/* Center Stage */}
        <div className="relative z-10 my-auto py-4 flex flex-col items-center">
          <div className="relative w-full max-w-[580px] h-[340px] flex items-center justify-center">
            {/* Radar Rings */}
            <div className="wa-pulse-ring absolute w-64 h-64 rounded-full border border-emerald-400/40" />
            <div className="wa-pulse-ring absolute w-80 h-80 rounded-full border border-dashed border-sky-300/25 [animation-delay:1.2s]" />

            {/* Floating Emojis */}
            <span className="wa-emoji-1 absolute top-2 left-8 h-11 w-11 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-2xl shadow-lg">
              💬
            </span>
            <span className="wa-emoji-2 absolute top-4 right-10 h-11 w-11 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-2xl shadow-lg">
              🚀
            </span>
            <span className="wa-emoji-3 absolute bottom-10 left-6 h-10 w-10 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-xl shadow-lg">
              ⚡
            </span>
            <span className="wa-emoji-1 absolute bottom-8 right-8 h-10 w-10 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-xl shadow-lg">
              🎉
            </span>
            <span className="wa-emoji-2 absolute top-32 right-2 h-9 w-9 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-lg shadow-lg">
              💚
            </span>

            {/* Big Glowing WhatsApp Icon */}
            <div className="wa-float relative z-10 -ml-24 h-36 w-36 rounded-[2.4rem] bg-gradient-to-br from-[#25D366] via-[#16a34a] to-[#0f766e] shadow-[0_22px_70px_rgba(37,211,102,0.55)] border-2 border-white/40 flex items-center justify-center">
              <svg className="w-24 h-24 fill-white drop-shadow" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
              </svg>
            </div>

            {/* Animated Girl Holding Mobile (GIF from public/images/wa-girl.gif with SVG fallback) */}
            <div className="wa-person-sway relative z-20 -ml-10 mt-14 w-56 h-60 rounded-3xl overflow-hidden border border-white/20 bg-white/[0.06] backdrop-blur-md shadow-[0_24px_60px_rgba(0,0,0,0.55)] flex items-center justify-center">
              {!gifMissing ? (
                <img
                  src="/images/wa-girl.gif"
                  alt="Animated girl using WhatsApp on phone"
                  className="w-full h-full object-cover"
                  onError={() => setGifMissing(true)}
                />
              ) : (
                <svg viewBox="0 0 220 220" fill="none" className="w-full h-full">
                  <circle cx="110" cy="115" r="76" fill="#10b981" fillOpacity="0.16" />
                  {/* Top & Side Hair */}
                  <path
                    d="M64 102C64 56 88 38 114 38C144 38 162 60 160 116L152 152H68L64 102Z"
                    fill="#1e1b4b"
                  />
                  {/* Jacket / Top */}
                  <path
                    d="M54 210C62 156 84 136 112 136C140 136 162 156 170 210H54Z"
                    fill="#10b981"
                  />
                  {/* Face */}
                  <circle cx="112" cy="94" r="33" fill="#FDE2C8" />
                  {/* Bangs */}
                  <path
                    d="M79 90C84 62 108 55 144 74C138 56 124 46 108 46C88 46 76 62 79 90Z"
                    fill="#1e1b4b"
                  />
                  {/* Eyes & Smile */}
                  <circle cx="100" cy="96" r="4" fill="#0f172a" />
                  <circle cx="125" cy="96" r="4" fill="#0f172a" />
                  <path
                    d="M103 111C109 118 117 118 123 111"
                    stroke="#0f172a"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  {/* Arms holding phone */}
                  <path
                    d="M72 162L98 172"
                    stroke="#FDE2C8"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  <path
                    d="M152 162L126 172"
                    stroke="#FDE2C8"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  {/* Smartphone */}
                  <rect
                    x="90"
                    y="138"
                    width="44"
                    height="64"
                    rx="9"
                    fill="#0f172a"
                    stroke="#34d399"
                    strokeWidth="3"
                  />
                  <rect x="96" y="147" width="32" height="46" rx="4" fill="#25D366" />
                  <circle cx="112" cy="170" r="8" fill="#ffffff" />
                </svg>
              )}
            </div>
          </div>

          {/* Motivated Business Copy */}
          <div className="text-center space-y-2 max-w-xl mt-2">
            <h2
              className="text-[26px] xl:text-[30px] font-extrabold tracking-tight leading-[1.15] text-white"
              style={{ fontFamily: "var(--font-jakarta), sans-serif" }}
            >
              {PORTAL_BRANDING.headline}
            </h2>
            <p className="text-[13px] text-slate-300/90 leading-relaxed">
              {PORTAL_BRANDING.description}
            </p>
          </div>
        </div>

        {/* Bottom 3 Pillars */}
        <div className="relative z-10 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">📢 Bulk Campaigns</div>
            <p className="text-[11px] text-slate-400 mt-1">
              High reach, template sync &amp; instant repush.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">🤖 Chat Flows &amp; AI</div>
            <p className="text-[11px] text-slate-400 mt-1">
              24/7 smart replies &amp; automated lead capture.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 backdrop-blur-md">
            <div className="text-xs font-bold text-white">📊 Live Reports</div>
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
            transform: translateY(-9px);
          }
        }
        @keyframes waRing {
          0% {
            transform: scale(0.88);
            opacity: 0.65;
          }
          100% {
            transform: scale(1.32);
            opacity: 0;
          }
        }
        @keyframes waEmoji {
          0%,
          100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-8px) rotate(7deg);
          }
        }
        @keyframes waPerson {
          0%,
          100% {
            transform: rotate(-1.5deg) translateY(0px);
          }
          50% {
            transform: rotate(1.5deg) translateY(-5px);
          }
        }
        @keyframes auroraDrift {
          0%,
          100% {
            transform: translate(0px, 0px) scale(1);
          }
          50% {
            transform: translate(-18px, 14px) scale(1.06);
          }
        }
        .wa-float {
          animation: waFloat 3.6s ease-in-out infinite;
        }
        .wa-pulse-ring {
          animation: waRing 2.9s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .wa-emoji-1 {
          animation: waEmoji 3.3s ease-in-out infinite;
        }
        .wa-emoji-2 {
          animation: waEmoji 3.9s ease-in-out 0.6s infinite;
        }
        .wa-emoji-3 {
          animation: waEmoji 3.5s ease-in-out 1.2s infinite;
        }
        .wa-person-sway {
          animation: waPerson 4.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .aurora-glow {
          animation: auroraDrift 9s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}