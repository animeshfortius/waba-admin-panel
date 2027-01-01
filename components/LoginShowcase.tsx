"use client";

import React from "react";

const CARD_CLASS =
  "bg-white border border-slate-200/85 rounded-2xl shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

const UI_FONT = {
  fontFamily: "var(--font-jakarta), system-ui, -apple-system, sans-serif",
};

const MONO_FONT = {
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

const TOP_BAR_GRADIENT = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

export function LoginShowcase() {
  return (
    <div
      className="relative flex h-full min-h-[580px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#043629] p-8 text-white shadow-[0_24px_64px_rgba(4,54,41,0.36)] text-xs"
      style={UI_FONT}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

      {/* Ambient Radial Glows */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-[#059669]/25 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(rgba(52, 211, 153, 0.35) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Top Badge */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-white/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-100 backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          OFFICIAL WHATSAPP BUSINESS API CLOUD
        </span>
        <span
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#064e3b]/80 px-3 py-1 text-[11px] font-bold text-emerald-200 tabular-nums"
          style={MONO_FONT}
        >
          ⚡ Live Motion Stage
        </span>
      </div>

      {/* Center Animated Stage: Cartoon Person + Big Animated WhatsApp Icon + Floating Emojis */}
      <div className="relative z-10 my-6 flex flex-1 flex-col items-center justify-center">
        <div className="relative flex h-[330px] w-full max-w-[520px] items-center justify-center">
          {/* Animated Pulse Rings Behind WhatsApp Icon */}
          <div className="wa-ring absolute h-44 w-44 rounded-full border border-emerald-300/40" />
          <div className="wa-ring-delayed absolute h-60 w-60 rounded-full border border-emerald-200/25" />

          {/* Floating Emojis */}
          <div className="emoji-float-1 absolute top-4 left-8 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl shadow-lg backdrop-blur-md">
            🚀
          </div>
          <div className="emoji-float-2 absolute top-8 right-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl shadow-lg backdrop-blur-md">
            💬
          </div>
          <div className="emoji-float-3 absolute bottom-14 left-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl shadow-lg backdrop-blur-md">
            ✨
          </div>
          <div className="emoji-float-2 absolute bottom-10 right-6 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-2xl shadow-lg backdrop-blur-md">
            🔥
          </div>

          {/* Animated Chat Bubbles (Video-like Feed) */}
          <div className="bubble-pop-1 absolute top-2 right-28 hidden sm:flex items-center gap-2 rounded-2xl rounded-bl-sm bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-[#043629] shadow-xl">
            <span>Campaign Sent!</span>
            <span style={MONO_FONT}>✓✓</span>
          </div>
          <div className="bubble-pop-2 absolute bottom-2 left-24 hidden sm:flex items-center gap-1.5 rounded-2xl rounded-br-sm border border-emerald-300/30 bg-[#064e3b]/95 px-3.5 py-2 text-xs text-emerald-100 shadow-xl">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:300ms]" />
            <span className="ml-1 text-[11px] font-semibold text-emerald-200">
              Bot replying
            </span>
          </div>

          {/* Big Animated WhatsApp Emblem */}
          <div className="wa-hero-float relative flex h-28 w-28 items-center justify-center rounded-[2rem] bg-gradient-to-br from-[#059669] via-[#10b981] to-[#043629] border border-white/25 shadow-[0_0_60px_rgba(16,185,129,0.45)]">
            <svg
              viewBox="0 0 32 32"
              className="h-16 w-16 fill-white drop-shadow"
              aria-hidden="true"
            >
              <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.352.613 4.648 1.779 6.672L2.56 29.333l6.848-1.797A13.26 13.26 0 0 0 16.004 29.333c7.363 0 13.333-5.97 13.333-13.333S23.367 2.667 16.004 2.667Zm7.765 18.928c-.325.915-1.885 1.747-2.627 1.859-.672.101-1.523.144-2.46-.155a22.5 22.5 0 0 1-2.227-.821c-3.92-1.693-6.48-5.643-6.677-5.904-.197-.261-1.595-2.123-1.595-4.05 0-1.928 1.008-2.875 1.365-3.267.357-.392.78-.49 1.04-.49.26 0 .52.003.748.014.24.011.563-.091.88.672.325.782 1.106 2.696 1.203 2.892.098.196.163.424.032.685-.13.261-.195.424-.39.652-.195.228-.41.51-.586.685-.195.195-.398.407-.171.798.228.391 1.012 1.669 2.173 2.703 1.492 1.33 2.75 1.743 3.141 1.938.391.196.619.163.847-.098.228-.261.977-1.14 1.237-1.532.26-.391.52-.326.88-.195.358.13 2.277 1.074 2.667 1.27.391.195.652.293.749.456.098.163.098.944-.227 1.859Z" />
            </svg>
          </div>

          {/* Cartoon Person Using WhatsApp (SVG Character) */}
          <div className="cartoon-sway absolute -bottom-2 right-14 sm:right-24 w-36 sm:w-40 drop-shadow-[0_18px_28px_rgba(4,54,41,0.55)]">
            <svg viewBox="0 0 180 170" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="90" cy="156" rx="58" ry="10" fill="#34d399" fillOpacity="0.25" />
              <path
                d="M42 154C46 118 64 102 90 102C116 102 134 118 138 154H42Z"
                fill="#059669"
              />
              <path
                d="M68 105L90 126L112 105"
                stroke="#043629"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="90" cy="68" r="28" fill="#FCD5B5" />
              <path
                d="M62 66C62 43 76 32 94 34C112 36 120 49 118 66C110 54 96 50 78 55C70 57 65 61 62 66Z"
                fill="#043629"
              />
              <circle cx="80" cy="70" r="3.2" fill="#043629" />
              <circle cx="101" cy="70" r="3.2" fill="#043629" />
              <path
                d="M83 81C87 86 94 86 98 81"
                stroke="#043629"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M56 124L74 134"
                stroke="#FCD5B5"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M124 124L104 132"
                stroke="#FCD5B5"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <rect
                x="71"
                y="108"
                width="38"
                height="52"
                rx="7"
                fill="#043629"
                stroke="#34d399"
                strokeWidth="2.5"
              />
              <rect x="76" y="115" width="28" height="36" rx="3" fill="#10b981" />
              <circle cx="90" cy="133" r="6" fill="#ffffff" />
            </svg>
          </div>
        </div>

        {/* Headline & Subcopy */}
        <div className="mt-4 max-w-md text-center">
          <h2 className="text-2xl font-black tracking-tight text-white">
            Engage Customers Where They Chat Most
          </h2>
          <p className="mt-2 text-sm text-emerald-50/85">
            Send instant campaigns, automate smart chat flows, and delight
            customers with real-time messaging.
          </p>
        </div>
      </div>

      {/* Bottom 3 Feature Cards */}
      <div className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${CARD_CLASS} bg-[#f3f7f5]/95 p-3.5 text-slate-900`}>
          <div className="text-xs font-black text-[#043629]">Bulk Campaigns</div>
          <div className="mt-0.5 text-[11px] text-slate-600 font-medium">
            High reach &amp; CTR
          </div>
        </div>
        <div className={`${CARD_CLASS} bg-[#f3f7f5]/95 p-3.5 text-slate-900`}>
          <div className="text-xs font-black text-[#043629]">Chat Flows &amp; AI</div>
          <div className="mt-0.5 text-[11px] text-slate-600 font-medium">
            24/7 instant replies
          </div>
        </div>
        <div className={`${CARD_CLASS} bg-[#f3f7f5]/95 p-3.5 text-slate-900`}>
          <div className="text-xs font-black text-[#043629]">Live Reports</div>
          <div className="mt-0.5 text-[11px] text-slate-600 font-medium">
            Sent, read &amp; clicks
          </div>
        </div>
      </div>

      {/* Animations */}
      <style jsx>{`
        @keyframes waFloat {
          0%, 100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-12px) scale(1.04);
          }
        }
        @keyframes ringPulse {
          0% {
            transform: scale(0.85);
            opacity: 0.7;
          }
          100% {
            transform: scale(1.45);
            opacity: 0;
          }
        }
        @keyframes emojiDrift {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-10px) rotate(6deg);
          }
        }
        @keyframes bubblePop {
          0%, 100% {
            transform: translateY(0px);
            opacity: 0.92;
          }
          50% {
            transform: translateY(-6px);
            opacity: 1;
          }
        }
        @keyframes characterSway {
          0%, 100% {
            transform: rotate(-1.5deg) translateY(0px);
          }
          50% {
            transform: rotate(1.5deg) translateY(-4px);
          }
        }
        .wa-hero-float {
          animation: waFloat 3.6s ease-in-out infinite;
        }
        .wa-ring {
          animation: ringPulse 2.8s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .wa-ring-delayed {
          animation: ringPulse 2.8s cubic-bezier(0.16, 1, 0.3, 1) 1.4s infinite;
        }
        .emoji-float-1 {
          animation: emojiDrift 3.2s ease-in-out infinite;
        }
        .emoji-float-2 {
          animation: emojiDrift 4s ease-in-out 0.6s infinite;
        }
        .emoji-float-3 {
          animation: emojiDrift 3.6s ease-in-out 1.1s infinite;
        }
        .bubble-pop-1 {
          animation: bubblePop 3.4s ease-in-out infinite;
        }
        .bubble-pop-2 {
          animation: bubblePop 3.4s ease-in-out 1.7s infinite;
        }
        .cartoon-sway {
          animation: characterSway 4.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
      `}</style>
    </div>
  );
}