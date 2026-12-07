"use client";

import { useState, useEffect } from "react";
import CaptchaBox from "@/components/CaptchaBox";

interface LoginBranding {
  brandName: string;
  tagline: string;
  description: string;
  logoUrl?: string | null;
  accentHex?: string;
}

const DEFAULT_BRANDING: LoginBranding = {
  brandName: "Fortius Infocom",
  tagline: "Enterprise WhatsApp Business API Platform",
  description:
    "High-throughput messaging, automated customer flows, real-time analytics, and multi-channel cloud infrastructure built for modern businesses.",
  logoUrl: null,
  accentHex: "#10b981",
};

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [captchaInput, setCaptchaInput] = useState("");
  const [expectedCaptcha, setExpectedCaptcha] = useState("");
  const [refreshCaptchaKey, setRefreshCaptchaKey] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [branding, setBranding] = useState<LoginBranding>(DEFAULT_BRANDING);

  useEffect(() => {
    let active = true;

    async function loadDomainBranding() {
      try {
        const host =
          typeof window !== "undefined" ? window.location.hostname : "";
        const params = new URLSearchParams(
          typeof window !== "undefined" ? window.location.search : ""
        );
        const brandParam = params.get("brand")?.trim();

        const endpoint = `/api/branding${
          host || brandParam
            ? `?host=${encodeURIComponent(host)}${
                brandParam ? `&brand=${encodeURIComponent(brandParam)}` : ""
              }`
            : ""
        }`;

        const res = await fetch(endpoint, {
          cache: "no-store",
          credentials: "include",
        });

        if (res.ok) {
          const data = await res.json();
          const cfg = data?.branding || data?.whiteLabelConfig || data;
          if (active && cfg && (cfg.brandName || cfg.logoUrl)) {
            setBranding({
              brandName: String(cfg.brandName || DEFAULT_BRANDING.brandName),
              tagline: String(cfg.tagline || DEFAULT_BRANDING.tagline),
              description: String(
                cfg.description || DEFAULT_BRANDING.description
              ),
              logoUrl: cfg.logoUrl || null,
              accentHex: cfg.primaryColor || DEFAULT_BRANDING.accentHex,
            });
            return;
          }
        }

        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "include",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          const wl = meData?.user?.whiteLabelConfig;
          if (active && wl && (wl.brandName || wl.logoUrl)) {
            setBranding((prev) => ({
              ...prev,
              brandName: String(wl.brandName || prev.brandName),
              logoUrl: wl.logoUrl || prev.logoUrl,
              accentHex: wl.primaryColor || prev.accentHex,
            }));
          }
        }
      } catch {
        // Keep clean default branding on fallback
      }
    }

    loadDomainBranding();
    return () => {
      active = false;
    };
  }, []);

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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-slate-950 font-sans selection:bg-emerald-500 selection:text-white">
      {/* Left Column: High-Contrast Login Card */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-gradient-to-b from-slate-900 via-slate-950 to-black border-r border-white/10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-7 sm:p-9 space-y-6">
          {/* Brand Header (White-Label Dynamic) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {branding.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt={branding.brandName}
                  className="h-11 w-11 rounded-2xl object-contain border border-slate-200 bg-slate-50 p-1.5 shrink-0"
                />
              ) : (
                <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-lg tracking-tight shrink-0 shadow-sm">
                  {branding.brandName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 truncate">
                  {branding.brandName}
                </div>
                <div className="text-[11px] font-medium text-slate-400 truncate">
                  Cloud Messaging Console
                </div>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              v21.0 Ready
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Access Your WABA Panel
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm font-medium">
              Sign in to manage campaigns, templates, flows, and live inbox.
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
                className="w-full border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus:outline-none focus:border-emerald-600 focus:bg-white text-sm font-medium text-slate-900 transition"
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
                  className="w-full border border-slate-300 rounded-xl px-4 py-3 pr-12 bg-slate-50 focus:outline-none focus:border-emerald-600 focus:bg-white text-sm font-mono tracking-wider text-slate-900 transition"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer text-xs font-bold px-1.5 py-1 rounded-md"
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
              <label className="flex items-center gap-2 text-slate-600 cursor-pointer font-semibold select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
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
                className="text-emerald-700 font-bold hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold py-3.5 px-5 rounded-xl shadow-lg shadow-emerald-600/20 cursor-pointer text-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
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
                <span>Sign in to Dashboard</span>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
            <span>Encrypted Session</span>
            <span>{branding.brandName}</span>
          </div>
        </div>
      </div>

      {/* Right Column: High-Impact SaaS Showcase */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden items-center justify-center p-12 text-white bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950">
        {/* Crisp Geometric Grid & Contrast Overlay */}
        <div
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.5), transparent 45%), radial-gradient(circle at 80% 80%, rgba(20, 184, 166, 0.4), transparent 45%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.08] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        {/* Foreground Showcase Content */}
        <div className="relative z-10 max-w-2xl w-full space-y-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold tracking-wide uppercase">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{branding.tagline}</span>
          </div>

          <div className="space-y-4">
            <h2 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Scale Customer Conversations Without Limits.
            </h2>
            <p className="text-slate-300 text-base leading-relaxed max-w-xl font-normal">
              {branding.description}
            </p>
          </div>

          {/* Highlight Metrics / Capability Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 space-y-1">
              <div className="text-2xl font-extrabold text-emerald-400 font-mono">
                99.98%
              </div>
              <div className="text-xs font-bold text-white">
                API Uptime & Routing
              </div>
              <div className="text-[11px] text-slate-400">
                Low-latency webhook delivery
              </div>
            </div>

            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 space-y-1">
              <div className="text-2xl font-extrabold text-teal-300 font-mono">
                Multi-Tenant
              </div>
              <div className="text-xs font-bold text-white">
                Reseller & White-Label
              </div>
              <div className="text-[11px] text-slate-400">
                Isolated wallets, rates & domains
              </div>
            </div>

            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 space-y-1">
              <div className="text-2xl font-extrabold text-emerald-300 font-mono">
                Flows + AI
              </div>
              <div className="text-xs font-bold text-white">
                Smart Automation
              </div>
              <div className="text-[11px] text-slate-400">
                Interactive buttons, bots & inbox
              </div>
            </div>
          </div>

          {/* Feature Pills */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {[
              "Broadcast Campaigns",
              "Template Management",
              "WhatsApp Flows",
              "Shared Team Inbox",
              "Real-Time Delivery Reports",
            ].map((pill) => (
              <span
                key={pill}
                className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-slate-200"
              >
                {pill}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}