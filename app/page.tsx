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

export default function DashboardPage() {
  return (
    <div
      className="min-h-screen bg-[#f3f7f5] p-4 sm:p-6 w-full max-w-none min-w-0 space-y-6 text-xs text-slate-900"
      style={UI_FONT}
    >
      {/* Sticky Header */}
      <header
        className={`${CARD_CLASS} sticky top-0 z-30 flex flex-wrap justify-between items-center gap-4 px-5 py-4 bg-white/95 backdrop-blur relative overflow-hidden`}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        <div className="pt-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <span>Dashboard › Overview</span>
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight mt-0.5">
            Dashboard Analytics
          </h1>
        </div>

        <div
          className="text-xs bg-[#f3f7f5] border border-slate-200 px-3.5 py-2 rounded-xl text-[#043629] font-bold tabular-nums"
          style={MONO_FONT}
        >
          📅 Oct 4, 2026 - Oct 10, 2026
        </div>
      </header>

      {/* Top Metrics Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className={`${CARD_CLASS} p-5 space-y-2 relative overflow-hidden`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em]">
            Total Sent
          </p>
          <div className="flex justify-between items-end">
            <span
              className="text-2xl font-black text-slate-950 tabular-nums"
              style={MONO_FONT}
            >
              2
            </span>
            <span
              className="text-[10px] text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full tabular-nums"
              style={MONO_FONT}
            >
              ↑ 100.00%
            </span>
          </div>
        </div>

        <div className={`${CARD_CLASS} p-5 space-y-2 relative overflow-hidden`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em]">
            Total Delivered
          </p>
          <div className="flex justify-between items-end">
            <span
              className="text-2xl font-black text-slate-950 tabular-nums"
              style={MONO_FONT}
            >
              2
            </span>
            <span
              className="text-[10px] text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full tabular-nums"
              style={MONO_FONT}
            >
              ↑ 100.00%
            </span>
          </div>
        </div>

        <div className={`${CARD_CLASS} p-5 space-y-2 relative overflow-hidden`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em]">
            Delivered &amp; Read
          </p>
          <div className="flex justify-between items-end">
            <span
              className="text-2xl font-black text-slate-950 tabular-nums"
              style={MONO_FONT}
            >
              2 / 2
            </span>
            <span className="text-[10px] text-emerald-800 font-extrabold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              Active
            </span>
          </div>
        </div>

        <div className={`${CARD_CLASS} p-5 space-y-2 relative overflow-hidden`}>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.1em]">
            Failed Messages
          </p>
          <div className="flex justify-between items-end">
            <span
              className="text-2xl font-black text-slate-950 tabular-nums"
              style={MONO_FONT}
            >
              0
            </span>
            <span
              className="text-[10px] text-slate-600 font-extrabold bg-[#f3f7f5] border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums"
              style={MONO_FONT}
            >
              0.00%
            </span>
          </div>
        </div>
      </div>

      {/* Category breakdown cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`${CARD_CLASS} p-5 relative overflow-hidden`}>
          <h3 className="text-xs font-black text-[#043629] uppercase tracking-[0.08em] mb-3 flex items-center space-x-2">
            <span>📢</span>
            <span>MARKETING</span>
          </h3>
          <div
            className="flex justify-between text-xs text-slate-600 font-semibold tabular-nums"
            style={MONO_FONT}
          >
            <span>Total: 0</span>
            <span>Delivered: 0</span>
          </div>
        </div>

        <div className={`${CARD_CLASS} p-5 relative overflow-hidden`}>
          <h3 className="text-xs font-black text-[#043629] uppercase tracking-[0.08em] mb-3 flex items-center space-x-2">
            <span>📦</span>
            <span>UTILITY</span>
          </h3>
          <div
            className="flex justify-between text-xs text-slate-600 font-semibold tabular-nums"
            style={MONO_FONT}
          >
            <span>Total: 1</span>
            <span>Delivered: 1</span>
          </div>
        </div>

        <div className={`${CARD_CLASS} p-5 relative overflow-hidden`}>
          <h3 className="text-xs font-black text-[#043629] uppercase tracking-[0.08em] mb-3 flex items-center space-x-2">
            <span>🔐</span>
            <span>AUTHENTICATION</span>
          </h3>
          <div
            className="flex justify-between text-xs text-slate-600 font-semibold tabular-nums"
            style={MONO_FONT}
          >
            <span>Total: 1</span>
            <span>Delivered: 1</span>
          </div>
        </div>
      </div>
    </div>
  );
}