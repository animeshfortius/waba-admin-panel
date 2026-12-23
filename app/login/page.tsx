"use client";

import { useState } from "react";
import CaptchaBox from "@/components/CaptchaBox";
import ThemeSelector from "@/components/ThemeSelector";
import { usePanelTheme } from "@/components/PanelThemeProvider";

const PORTAL_BRANDING = {
  brandName: "Partner Portal",
  tagline: "Official WhatsApp Business API Cloud",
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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-slate-950 font-sans relative overflow-hidden">
      {/* Floating Messaging Emojis */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-20 select-none">
        <span className="hidden lg:block absolute top-[8%] left-[44%] text-3xl wa-emoji-1">
          💬
        </span>
        <span className="hidden lg:block absolute top-[16%] right-[7%] text-4xl wa-emoji-2">
          🚀
        </span>
        <span className="hidden lg:block absolute bottom-[14%] left-[46%] text-3xl wa-emoji-3">
          ⚡
        </span>
        <span className="hidden lg:block absolute bottom-[10%] right-[10%] text-3xl wa-emoji-2">
          🎉
        </span>
        <span className="hidden lg:block absolute top-[48%] right-[4%] text-2xl wa-emoji-1">
          🔔
        </span>
        <span className="hidden lg:block absolute top-[72%] left-[44%] text-2xl wa-emoji-3">
          💚
        </span>
      </div>

      {/* Left Column: High-Contrast Login Card */}
      <div
        className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 relative z-10 transition-colors duration-300"
        style={{
          background: `linear-gradient(135deg, ${theme.swatchHex} 0%, #0f172a 100%)`,
        }}
      >
        <div className="w-full max-w-md bg-white/95 rounded-3xl shadow-2xl border border-white/60 p-7 sm:p-9 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-11 w-11 rounded-2xl text-white flex items-center justify-center font-black text-lg shrink-0 shadow-md transition-colors duration-300"
                style={{ backgroundColor: theme.swatchHex }}
              >
                PP
              </div>
              <div className="min-w-0">
                <div
                  className="text-xs font-extrabold uppercase tracking-wider truncate transition-colors duration-300"
                  style={{ color: theme.swatchHex }}
                >
                  {PORTAL_BRANDING.brandName}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 truncate">
                  WhatsApp Business Suite ✨
                </div>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
              LIVE API
            </span>
          </div>

          {/* Theme & Independent Layout Design Applied Across Entire App */}
          <div className="space-y-2 px-3.5 py-2.5 rounded-2xl bg-slate-100/90 border border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold text-slate-700 block">
                  Theme: {theme.name}
                </span>
                <span className="text-[10px] font-medium text-slate-500 block truncate">
                  Applies across entire panel
                </span>
              </div>
              <ThemeSelector value={themeId} compact />
            </div>

            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shrink-0">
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
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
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
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Access Your WABA Panel
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm font-medium">
              Sign in to launch campaigns, smart bots &amp; live chats.
            </p>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Username or Email
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username or email"
                className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:bg-white text-sm font-medium text-slate-900 transition"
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
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 pr-12 bg-slate-50 focus:outline-none focus:bg-white text-sm font-mono tracking-wider text-slate-900 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer text-xs font-bold px-1.5 py-1 rounded-md"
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

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-semibold select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 h-4 w-4 cursor-pointer"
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
                className="font-bold hover:underline cursor-pointer"
                style={{ color: theme.swatchHex }}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full text-white font-extrabold py-3.5 px-5 rounded-xl shadow-lg cursor-pointer text-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
              style={{ backgroundColor: theme.swatchHex }}
            >
              {loading ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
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
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign in to Dashboard 🚀</span>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
            <span>🔒 Encrypted Portal</span>
          </div>
        </div>
      </div>

      {/* Right Column: Live-Motion WhatsApp Showcase + Cartoon Person Using WhatsApp */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col items-center justify-center p-10 text-white bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-950">
        <div
          className="absolute inset-0 opacity-40 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at 28% 25%, ${theme.swatchHex}99, transparent 45%), radial-gradient(circle at 76% 74%, rgba(37, 211, 102, 0.35), transparent 45%)`,
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.08] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />

        <div className="relative z-10 w-full max-w-2xl flex flex-col items-center space-y-6">
          {/* Motion Stage */}
          <div className="relative w-full max-w-[540px] h-[330px] flex items-center justify-center">
            {/* Pulsing Radar Rings */}
            <div className="wa-radar-1 absolute w-48 h-48 rounded-full border-2 border-emerald-400/50" />
            <div className="wa-radar-2 absolute w-64 h-64 rounded-full border border-dashed border-emerald-300/45" />
            <div className="absolute w-40 h-40 rounded-full bg-emerald-500/20 blur-xl" />

            {/* Floating Emojis Around Stage */}
            <div className="wa-emoji-1 absolute top-3 left-6 h-12 w-12 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-2xl shadow-xl">
              💬
            </div>
            <div className="wa-emoji-2 absolute top-6 right-8 h-12 w-12 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-2xl shadow-xl">
              🚀
            </div>
            <div className="wa-emoji-3 absolute bottom-16 left-3 h-11 w-11 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-xl shadow-xl">
              🔥
            </div>
            <div className="wa-emoji-1 absolute top-32 right-3 h-11 w-11 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center text-xl shadow-xl">
              ✨
            </div>

            {/* Animated Chat Bubbles */}
            <div className="wa-bubble-1 absolute top-4 left-28 bg-white text-slate-900 rounded-2xl rounded-bl-sm px-3.5 py-2 shadow-xl border border-emerald-200 flex items-center gap-2">
              <span className="text-base">🤖</span>
              <div className="text-left leading-tight">
                <div className="text-[9px] font-black text-emerald-700">
                  SMART BOT
                </div>
                <div className="text-[11px] font-bold">Auto-Reply Active!</div>
              </div>
            </div>

            <div className="wa-bubble-2 absolute bottom-6 left-20 bg-emerald-400 text-slate-950 rounded-2xl rounded-br-sm px-3.5 py-2 shadow-xl flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-950 animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-slate-950 animate-bounce [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 rounded-full bg-slate-950 animate-bounce [animation-delay:300ms]" />
              <span className="text-[11px] font-extrabold ml-1">
                Delivered ✓✓
              </span>
            </div>

            {/* Big Animated WhatsApp Emblem */}
            <div className="wa-hero-float relative z-10 -ml-14 h-32 w-32 rounded-[2.2rem] bg-gradient-to-tr from-[#128C7E] via-[#1ebe5d] to-[#25D366] text-white shadow-[0_0_65px_rgba(37,211,102,0.8)] border-4 border-white/85 flex items-center justify-center transition-transform duration-300 hover:scale-110">
              <svg
                className="w-20 h-20 fill-current drop-shadow"
                viewBox="0 0 24 24"
              >
                <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.35-1.4c1.44.79 3.08 1.22 4.69 1.22 5.46 0 9.9-4.44 9.9-9.9 0-2.65-1.03-5.14-2.9-7.01C17.18 3.03 14.69 2 12.04 2M12.04 20.1c-1.42 0-2.81-.38-4.03-1.1l-.29-.17-3.03.79.81-2.95-.19-.31c-.81-1.31-1.24-2.83-1.24-4.38 0-4.56 3.71-8.27 8.27-8.27 2.21 0 4.29.86 5.85 2.42 1.56 1.56 2.42 3.64 2.41 5.85 0 4.56-3.71 8.27-8.27 8.27zm4.53-6.03c-.25-.13-1.47-.72-1.69-.81-.23-.09-.4-.13-.57.13-.18.25-.65.81-.8 1-.15.18-.3.2-.55.08-.25-.13-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.39-1.73-.15-.25-.02-.39.11-.52.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.13-.57-1.38-.78-1.89-.2-.49-.41-.43-.57-.44h-.49c-.17 0-.45.06-.69.32-.24.25-.92.9-.92 2.2 0 1.3 1 2.55 1.14 2.73.14.18 1.97 3.01 4.77 4.22.67.29 1.19.46 1.6.59.67.22 1.28.19 1.76.11.54-.08 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
              </svg>
            </div>

            {/* Cartoon Person Using WhatsApp on Phone */}
            <div className="wa-person-sway relative z-20 -ml-6 mt-24 w-44 drop-shadow-[0_22px_30px_rgba(0,0,0,0.5)]">
              <svg viewBox="0 0 200 185" fill="none">
                <ellipse
                  cx="102"
                  cy="170"
                  rx="64"
                  ry="11"
                  fill="#10b981"
                  fillOpacity="0.3"
                />
                {/* Hoodie */}
                <path
                  d="M44 168C50 124 72 106 102 106C132 106 154 124 160 168H44Z"
                  fill="#059669"
                />
                <path
                  d="M76 110L102 134L128 110"
                  stroke="#064e3b"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Head */}
                <circle cx="102" cy="68" r="32" fill="#FCD5B5" />
                {/* Hair */}
                <path
                  d="M70 66C70 39 87 28 108 30C128 32 137 46 135 66C125 53 108 49 88 55C79 58 74 62 70 66Z"
                  fill="#0f172a"
                />
                {/* Eyes & Smile */}
                <circle cx="91" cy="70" r="3.6" fill="#0f172a" />
                <circle cx="115" cy="70" r="3.6" fill="#0f172a" />
                <path
                  d="M94 83C99 89 107 89 112 83"
                  stroke="#0f172a"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Arms */}
                <path
                  d="M62 132L84 143"
                  stroke="#FCD5B5"
                  strokeWidth="13"
                  strokeLinecap="round"
                />
                <path
                  d="M142 132L118 141"
                  stroke="#FCD5B5"
                  strokeWidth="13"
                  strokeLinecap="round"
                />
                {/* Phone */}
                <rect
                  x="81"
                  y="113"
                  width="42"
                  height="58"
                  rx="8"
                  fill="#0f172a"
                  stroke="#34d399"
                  strokeWidth="3"
                />
                <rect x="87" y="121" width="30" height="41" rx="4" fill="#25D366" />
                <circle cx="102" cy="141" r="7" fill="#ffffff" />
              </svg>
            </div>
          </div>

          {/* Copy */}
          <div className="text-center space-y-2.5 px-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-300/30 text-emerald-200 text-xs font-extrabold uppercase tracking-wider">
              <span>💚</span>
              <span>{PORTAL_BRANDING.tagline}</span>
            </div>
            <h2 className="text-3xl xl:text-4xl font-black tracking-tight text-white">
              Engage Customers Where They Chat Most! 💬
            </h2>
            <p className="text-emerald-100/90 text-sm max-w-lg mx-auto leading-relaxed font-medium">
              {PORTAL_BRANDING.description}
            </p>
          </div>

          {/* Feature Strip */}
          <div className="grid grid-cols-3 gap-3 w-full pt-1">
            <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center backdrop-blur-sm">
              <div className="text-xl mb-0.5">📢</div>
              <div className="text-xs font-extrabold text-white">
                Bulk Campaigns
              </div>
              <div className="text-[11px] text-emerald-200/80">
                High reach &amp; CTR
              </div>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center backdrop-blur-sm">
              <div className="text-xl mb-0.5">🤖</div>
              <div className="text-xs font-extrabold text-white">
                Chat Flows &amp; AI
              </div>
              <div className="text-[11px] text-emerald-200/80">
                24/7 instant replies
              </div>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-2xl p-3.5 text-center backdrop-blur-sm">
              <div className="text-xl mb-0.5">📊</div>
              <div className="text-xs font-extrabold text-white">
                Live Reports
              </div>
              <div className="text-[11px] text-emerald-200/80">
                Sent, read &amp; clicks
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Motion Keyframes */}
      <style jsx>{`
        @keyframes waFloat {
          0%,
          100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-12px) scale(1.04);
          }
        }
        @keyframes waRadar {
          0% {
            transform: scale(0.84);
            opacity: 0.7;
          }
          100% {
            transform: scale(1.42);
            opacity: 0;
          }
        }
        @keyframes waEmoji {
          0%,
          100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-10px) rotate(8deg);
          }
        }
        @keyframes waBubble {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-7px);
          }
        }
        @keyframes waPerson {
          0%,
          100% {
            transform: rotate(-2deg) translateY(0px);
          }
          50% {
            transform: rotate(2deg) translateY(-5px);
          }
        }
        .wa-hero-float {
          animation: waFloat 3.5s ease-in-out infinite;
        }
        .wa-radar-1 {
          animation: waRadar 2.8s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .wa-radar-2 {
          animation: waRadar 2.8s cubic-bezier(0.16, 1, 0.3, 1) 1.4s infinite;
        }
        .wa-emoji-1 {
          animation: waEmoji 3.2s ease-in-out infinite;
        }
        .wa-emoji-2 {
          animation: waEmoji 3.9s ease-in-out 0.6s infinite;
        }
        .wa-emoji-3 {
          animation: waEmoji 3.5s ease-in-out 1.2s infinite;
        }
        .wa-bubble-1 {
          animation: waBubble 3.4s ease-in-out infinite;
        }
        .wa-bubble-2 {
          animation: waBubble 3.4s ease-in-out 1.7s infinite;
        }
        .wa-person-sway {
          animation: waPerson 4.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
      `}</style>
    </div>
  );
}