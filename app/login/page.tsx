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
          background: `radial-gradient(circle at 22% 18%, rgba(255,255,255,0.16), transparent 45%), linear-gradient(145deg, ${theme.swatchHex} 0%, #0b4a38 52%, #06281f 100%)`,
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

      {/* Right Half: Rich Self-Contained WhatsApp Cloud Showcase */}
      <div className="hidden lg:flex relative overflow-hidden flex-col justify-between p-8 xl:p-10 text-white bg-[#071310]">
        {/* Grid & Glow Backdrop */}
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(52,211,153,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,211,153,0.14) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
        <div
          className="aurora-glow pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[480px] w-[580px] rounded-full blur-[130px] opacity-30"
          style={{
            background: `radial-gradient(circle, ${theme.swatchHex} 0%, #10b981 55%, transparent 78%)`,
          }}
        />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/12 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{PORTAL_BRANDING.tagline}</span>
          </div>
          <div
            className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-emerald-200 font-semibold"
            style={{ fontFamily: "var(--font-mono), monospace" }}
          >
            SLA 99.9%
          </div>
        </div>

        {/* Center Interactive-Style Cloud Hub */}
        <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-5">
          <div className="relative w-full max-w-[560px] h-[330px] flex items-center justify-center">
            {/* Ambient Pulse Rings */}
            <div className="wa-ring absolute w-64 h-64 rounded-full border border-emerald-400/25" />
            <div className="wa-ring absolute w-80 h-80 rounded-full border border-dashed border-emerald-300/20 [animation-delay:1.4s]" />

            {/* Floating Telemetry Chips */}
            <div className="wa-float-slow absolute top-3 left-5 px-3 py-1.5 rounded-2xl bg-[#0d261f]/95 border border-emerald-400/35 shadow-xl flex items-center gap-2 text-xs">
              <span className="h-6 w-6 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
                ✓
              </span>
              <div className="text-left leading-tight">
                <div className="font-bold text-white text-[11px]">98.6% Delivered</div>
                <div className="text-[9px] text-emerald-300/80">Template Synced</div>
              </div>
            </div>

            <div className="wa-float-slow absolute top-4 right-5 px-3 py-1.5 rounded-2xl bg-[#0d261f]/95 border border-sky-400/35 shadow-xl flex items-center gap-2 text-xs [animation-delay:1s]">
              <span className="text-base">🚀</span>
              <div className="text-left leading-tight">
                <div className="font-bold text-white text-[11px]">31.4% CTR</div>
                <div className="text-[9px] text-sky-300/80">Interactive CTA</div>
              </div>
            </div>

            <div className="wa-float-slow absolute bottom-5 left-6 px-3 py-1.5 rounded-2xl bg-[#0d261f]/95 border border-amber-400/35 shadow-xl flex items-center gap-2 text-xs [animation-delay:1.8s]">
              <span className="text-base">⚡</span>
              <div className="text-left leading-tight">
                <div className="font-bold text-white text-[11px]">&lt;1.1s Reply</div>
                <div className="text-[9px] text-amber-300/80">AI Chat Flow</div>
              </div>
            </div>

            <div className="wa-float-slow absolute bottom-5 right-6 px-3 py-1.5 rounded-2xl bg-[#0d261f]/95 border border-emerald-400/35 shadow-xl flex items-center gap-2 text-xs [animation-delay:0.6s]">
              <span className="text-base">🎉</span>
              <div className="text-left leading-tight">
                <div className="font-bold text-white text-[11px]">+₹1.48L Pipeline</div>
                <div className="text-[9px] text-emerald-300/80">Live Attribution</div>
              </div>
            </div>

            {/* Central Glass Hub */}
            <div className="wa-float relative z-10 w-[340px] h-[220px] rounded-[2rem] bg-gradient-to-br from-emerald-500/18 via-[#0d2b22]/90 to-[#071612]/95 border border-emerald-300/30 shadow-[0_28px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl flex items-center justify-center px-5 gap-4">
              {/* Glowing WhatsApp 3D Badge */}
              <div className="relative shrink-0">
                <div className="h-24 w-24 rounded-3xl bg-gradient-to-br from-[#4ade80] via-[#16a34a] to-[#0f766e] shadow-[0_14px_40px_rgba(37,211,102,0.55)] border border-white/35 flex items-center justify-center">
                  <svg className="w-14 h-14 fill-white drop-shadow" viewBox="0 0 24 24">
                    <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
                  </svg>
                </div>
                <span className=" -bottom-2 -right-2 absolute h-8 w-8 rounded-xl bg-white/15 border border-white/30 backdrop-blur-md flex items-center justify-center text-base shadow">
                  💚
                </span>
              </div>

              {/* Support Agent Girl with Headset & Phone */}
              <div className="w-36 h-44 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 180 210" fill="none" className="w-full h-full">
                  <circle cx="90" cy="108" r="68" fill="#10b981" fillOpacity="0.18" />
                  {/* Hair back */}
                  <path
                    d="M42 96C42 46 66 28 92 28C124 28 144 54 140 124L130 160H52L42 96Z"
                    fill="#1e1b4b"
                  />
                  {/* Shirt */}
                  <path
                    d="M34 204C42 148 64 128 92 128C120 128 142 148 150 204H34Z"
                    fill="#10b981"
                  />
                  {/* Face */}
                  <circle cx="92" cy="84" r="31" fill="#FDE2C8" />
                  {/* Bangs */}
                  <path
                    d="M61 80C66 52 90 46 125 65C119 48 106 38 90 38C70 38 58 54 61 80Z"
                    fill="#1e1b4b"
                  />
                  {/* Headset */}
                  <path
                    d="M58 84C58 56 73 40 92 40C111 40 126 56 126 84"
                    stroke="#34d399"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                  <rect x="52" y="76" width="12" height="24" rx="6" fill="#059669" />
                  <rect x="120" y="76" width="12" height="24" rx="6" fill="#059669" />
                  {/* Eyes & Smile */}
                  <circle cx="81" cy="86" r="3.8" fill="#0f172a" />
                  <circle cx="104" cy="86" r="3.8" fill="#0f172a" />
                  <path
                    d="M84 100C90 107 96 107 102 100"
                    stroke="#0f172a"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Phone */}
                  <rect
                    x="69"
                    y="134"
                    width="46"
                    height="62"
                    rx="9"
                    fill="#0f172a"
                    stroke="#34d399"
                    strokeWidth="3"
                  />
                  <rect x="75" y="142" width="34" height="45" rx="5" fill="#16a34a" />
                  <path
                    d="M85 165L90 170L100 159"
                    stroke="#ffffff"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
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
        @keyframes waRing {
          0% {
            transform: scale(0.9);
            opacity: 0.55;
          }
          100% {
            transform: scale(1.25);
            opacity: 0;
          }
        }
        @keyframes auroraDrift {
          0%,
          100% {
            transform: translate(-50%, -50%) scale(1);
          }
          50% {
            transform: translate(-48%, -53%) scale(1.08);
          }
        }
        .wa-float {
          animation: waFloat 4s ease-in-out infinite;
        }
        .wa-float-slow {
          animation: waFloat 4.6s ease-in-out infinite;
        }
        .wa-ring {
          animation: waRing 3.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .aurora-glow {
          animation: auroraDrift 9s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}