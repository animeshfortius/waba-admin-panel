"use client";

import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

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

const analyticsData = [
  { date: "Oct 13", Sent: 0, Delivered: 0, Read: 0, Failed: 0 },
  { date: "Oct 14", Sent: 1, Delivered: 1, Read: 1, Failed: 0 },
  { date: "Oct 15", Sent: 0, Delivered: 0, Read: 0, Failed: 0 },
  { date: "Oct 16", Sent: 2, Delivered: 2, Read: 2, Failed: 0 },
  { date: "Oct 17", Sent: 0, Delivered: 0, Read: 0, Failed: 0 },
  { date: "Oct 18", Sent: 1, Delivered: 1, Read: 1, Failed: 0 },
  { date: "Oct 19", Sent: 2, Delivered: 2, Read: 2, Failed: 0 },
];

export default function StatusAnalyticsChart() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={`${CARD_CLASS} relative overflow-hidden p-5 text-xs text-slate-500 flex items-center justify-center`}
        style={{ width: "100%", height: "340px", ...UI_FONT }}
      >
        <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />
        Loading Analytics...
      </div>
    );
  }

  return (
    <div
      className={`${CARD_CLASS} relative overflow-hidden p-5 text-xs text-slate-900`}
      style={{ width: "100%", height: "340px", ...UI_FONT }}
    >
      <div className="absolute inset-x-0 top-0 h-1" style={TOP_BAR_GRADIENT} />

      <div className="flex items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          <span>Analytics › Delivery Trend</span>
        </div>
        <span
          className="text-[10px] font-bold text-[#043629] bg-[#f3f7f5] border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums"
          style={MONO_FONT}
        >
          Oct 13 – Oct 19
        </span>
      </div>

      <div style={{ width: "100%", height: "calc(100% - 28px)" }} className="pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={analyticsData}>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="date"
              tickLine={false}
              stroke="#64748b"
              fontSize={11}
            />
            <YAxis
              tickLine={false}
              stroke="#64748b"
              fontSize={11}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#043629",
                borderRadius: "12px",
                border: "1px solid rgba(52, 211, 153, 0.3)",
                color: "#f3f7f5",
                boxShadow: "0 12px 28px rgba(4, 54, 41, 0.25)",
                ...MONO_FONT,
              }}
              itemStyle={{ color: "#ecfdf5", fontSize: "11px" }}
              labelStyle={{ color: "#6ee7b7", fontWeight: 800, fontSize: "11px" }}
            />
            <Legend verticalAlign="top" height={34} iconType="circle" />

            <Line
              type="monotone"
              dataKey="Sent"
              stroke="#d97706"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#d97706" }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey="Delivered"
              stroke="#059669"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#059669" }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey="Read"
              stroke="#0284c7"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#0284c7" }}
              activeDot={{ r: 6 }}
            />
            <Line
              type="monotone"
              dataKey="Failed"
              stroke="#e11d48"
              strokeWidth={2.5}
              dot={{ r: 4, fill: "#e11d48" }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}