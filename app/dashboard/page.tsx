"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

function formatINR(val: number) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DashboardPage() {
  const [filter, setFilter] = useState("7DAYS");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [channels, setChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState("");

  const [stats, setStats] = useState<any>({
    totalSent: 0,
    totalDelivered: 0,
    totalRead: 0,
    totalUnread: 0,
    totalFailed: 0,
    marketingTotal: 0,
    marketingDelivered: 0,
    utilityTotal: 0,
    utilityDelivered: 0,
    authTotal: 0,
    authDelivered: 0,
    serviceTotal: 0,
    serviceSent: 0,
    serviceDelivered: 0,
    serviceRead: 0,
    serviceFailed: 0,
    chatInboundCount: 0,
    flowInboundCount: 0,
    botOutboundCount: 0,
    allTimeHistoryTotal: 0,
    allTimeChatCount: 0,
    allTimeFlowCount: 0,
    allTimeBotCount: 0,
    inboundReplies: 0,
    revertedCount: 0,
    unrevertedCount: 0,
    revertRatePct: 0,
    freeQuotaLimit: 1000,
    freeServiceUsed: 0,
    freeServiceRemaining: 1000,
    postFreeMessages: 0,
    postFreeEstimatedSpend: 0,
    isOverFreeQuota: false,
    chatbotTotal: 0,
    chatbotSent: 0,
    chatbotDelivered: 0,
    chatbotRead: 0,
    chatbotFailed: 0,
    chatbotReplies: 0,
    flowTotal: 0,
    flowSent: 0,
    flowDelivered: 0,
    flowRead: 0,
    flowFailed: 0,
    flowCompleted: 0,
    qualityRating: "N/A",
    messagingLimit: "100,000 / 24 hrs",
    verifiedName: "Loading Default Account...",
    trendData: [] as any[],
    hourlyActivity: [] as any[],
    topTemplates: [] as any[],
    recentWebhooks: [] as any[],
  });
  const [loading, setLoading] = useState(true);

  const fetchDashboardStats = useCallback(async () => {
    if (filter === "CUSTOM" && (!startDate || !endDate)) {
      return;
    }

    setLoading(true);
    try {
      let url = `/api/dashboard/stats?filter=${encodeURIComponent(filter)}&_ts=${Date.now()}`;
      if (selectedChannel) {
        url += `&channelId=${encodeURIComponent(selectedChannel)}`;
      }
      if (filter === "CUSTOM" && startDate && endDate) {
        url += `&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
      }

      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        if (data.accounts && data.accounts.length > 0) {
          setChannels(data.accounts);
        }
        if (!selectedChannel && data.selectedChannelId) {
          setSelectedChannel(data.selectedChannelId);
        }
        if (data.stats) {
          setStats((prev: any) => ({ ...prev, ...data.stats }));
        }
      }
    } catch (err) {
      console.error("Error fetching stats:", err);
    } finally {
      setLoading(false);
    }
  }, [filter, selectedChannel, startDate, endDate]);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  // CSV Report Export Handler
  const exportCSVReport = () => {
    const headers = [
      "Date",
      "Sent",
      "Delivered",
      "Read",
      "Chat Inbound",
      "Flow Inbound",
      "Bot Outbound",
      "All-Time History",
      "Post-1000 Free",
      "Post-1000 Est. Spend (INR)",
    ];
    const rows = (stats.trendData || []).map((r: any) => [
      r.day,
      r.sent,
      r.del,
      r.read,
      Number(stats.chatInboundCount || 0),
      Number(stats.flowInboundCount || 0),
      Number(stats.botOutboundCount || 0),
      Number(stats.allTimeHistoryTotal || 0),
      Number(stats.postFreeMessages || 0),
      Number(stats.postFreeEstimatedSpend || 0).toFixed(2),
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e: any) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `WABA_Report_${stats.verifiedName}_${filter}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalCat =
    (stats.marketingTotal || 0) +
      (stats.utilityTotal || 0) +
      (stats.authTotal || 0) || 1;
  const mktPercent = Math.round(
    ((stats.marketingTotal || 0) / totalCat) * 100
  );
  const utiPercent = Math.round(((stats.utilityTotal || 0) / totalCat) * 100);
  const autPercent = 100 - mktPercent - utiPercent;

  const webhookLogs: any[] = Array.isArray(stats.recentWebhooks)
    ? stats.recentWebhooks
    : [];
  const webhookDeliveredCount = webhookLogs.filter(
    (w) => String(w?.status || "").toUpperCase() === "DELIVERED"
  ).length;
  const webhookReadCount = webhookLogs.filter(
    (w) => String(w?.status || "").toUpperCase() === "READ"
  ).length;
  const webhookFailedCount = webhookLogs.filter(
    (w) => String(w?.status || "").toUpperCase() === "FAILED"
  ).length;

  const inboundReplyEvents = webhookLogs.filter((w) => {
    const dir = String(w?.direction || "").toUpperCase();
    const st = String(w?.status || "").toUpperCase();
    return dir === "INBOUND" || st === "INBOUND" || st === "REPLY";
  });

  const chatInboundCount = Number(stats.chatInboundCount ?? 0);
  const flowInboundCount = Number(stats.flowInboundCount ?? 0);
  const botOutboundCount = Number(stats.botOutboundCount ?? 0);
  const allTimeHistoryTotal = Number(
    stats.allTimeHistoryTotal ??
      chatInboundCount + flowInboundCount + botOutboundCount
  );

  const inboundReplies = Number(
    stats.inboundReplies ??
      stats.chatReplies ??
      stats.chatbotReplies ??
      inboundReplyEvents.length ??
      0
  );
  const revertedCount = Number(
    stats.revertedCount ??
      stats.repliedCount ??
      Math.min(
        inboundReplies,
        Number(stats.chatbotDelivered ?? 0) + Number(stats.chatbotRead ?? 0)
      )
  );
  const unrevertedCount = Math.max(
    0,
    Number(stats.unrevertedCount ?? inboundReplies - revertedCount)
  );
  const revertRatePct =
    stats.revertRatePct !== undefined
      ? Number(stats.revertRatePct)
      : inboundReplies > 0
      ? (revertedCount / inboundReplies) * 100
      : 0;

  const freeQuotaLimit = Math.max(1, Number(stats.freeQuotaLimit ?? 1000));
  const rawFreeServiceUsed = Number(
    stats.freeServiceUsed ??
      stats.serviceInboundCount ??
      stats.serviceSent ??
      inboundReplies ??
      0
  );
  const freeQuotaUsedInTier = Math.min(
    Math.max(0, rawFreeServiceUsed),
    freeQuotaLimit
  );
  const postFreeMessages = Math.max(
    0,
    Number(
      stats.postFreeMessages ?? Math.max(0, rawFreeServiceUsed - freeQuotaLimit)
    )
  );
  const postFreeEstimatedSpend = Math.max(
    0,
    Number(stats.postFreeEstimatedSpend ?? 0)
  );
  const freeQuotaRemaining = Math.max(
    0,
    Number(
      stats.freeServiceRemaining ?? freeQuotaLimit - freeQuotaUsedInTier
    )
  );
  const isOverFreeQuota = Boolean(
    stats.isOverFreeQuota ??
      (rawFreeServiceUsed >= freeQuotaLimit || postFreeMessages > 0)
  );
  const freeQuotaPct = Math.min(
    100,
    Math.round((freeQuotaUsedInTier / freeQuotaLimit) * 100)
  );

  const serviceSent = Number(
    stats.serviceSent ?? stats.serviceTotal ?? stats.totalUnread ?? 0
  );
  const serviceDelivered = Number(
    stats.serviceDelivered ?? webhookDeliveredCount ?? 0
  );
  const serviceRead = Number(stats.serviceRead ?? webhookReadCount ?? 0);
  const serviceFailed = Number(stats.serviceFailed ?? webhookFailedCount ?? 0);

  const chatbotEvents = webhookLogs.filter((w) => {
    const t = String(w?.type || w?.source || "").toUpperCase();
    return t.includes("BOT") || t.includes("CHAT") || t.includes("FLOW");
  });
  const flowEvents = webhookLogs.filter((w) => {
    const t = String(w?.type || w?.source || "").toUpperCase();
    return t.includes("FLOW") || t.includes("NFM");
  });

  const chatbotTotal = Number(
    stats.chatbotTotal ??
      stats.chatbotSent ??
      (botOutboundCount || chatbotEvents.length) ??
      0
  );
  const chatbotDelivered = Number(
    stats.chatbotDelivered ??
      chatbotEvents.filter(
        (w) => String(w?.status || "").toUpperCase() === "DELIVERED"
      ).length ??
      0
  );
  const chatbotRead = Number(
    stats.chatbotRead ??
      chatbotEvents.filter(
        (w) => String(w?.status || "").toUpperCase() === "READ"
      ).length ??
      0
  );
  const chatbotFailed = Number(
    stats.chatbotFailed ??
      chatbotEvents.filter(
        (w) => String(w?.status || "").toUpperCase() === "FAILED"
      ).length ??
      0
  );

  const flowTotal = Number(
    stats.flowTotal ??
      stats.flowSent ??
      (flowInboundCount || flowEvents.length) ??
      0
  );
  const flowDelivered = Number(
    stats.flowDelivered ??
      flowEvents.filter(
        (w) => String(w?.status || "").toUpperCase() === "DELIVERED"
      ).length ??
      0
  );
  const flowRead = Number(
    stats.flowRead ??
      flowEvents.filter((w) => String(w?.status || "").toUpperCase() === "READ")
        .length ??
      0
  );
  const flowFailed = Number(
    stats.flowFailed ??
      flowEvents.filter(
        (w) => String(w?.status || "").toUpperCase() === "FAILED"
      ).length ??
      0
  );
  const flowCompleted = Number(
    stats.flowCompleted ?? (flowInboundCount || flowRead) ?? 0
  );

  const maxTrendVal = Math.max(
    ...(stats.trendData?.map((t: any) =>
      Math.max(t.sent, t.del, t.read)
    ) || [10]),
    10
  );
  const maxHourVal = Math.max(
    ...(stats.hourlyActivity?.map((h: any) => h.count) || [5]),
    5
  );

  const validQueryChannel =
    selectedChannel && selectedChannel !== "ALL"
      ? `?channelId=${selectedChannel}`
      : "";

  return (
    <div className="w-full min-h-screen bg-gray-50/60 p-6 space-y-6 font-sans text-xs">
      {/* TOP HEADER, QUICK ACTIONS & ACCOUNT SELECTOR */}
      <div className="flex flex-wrap justify-between items-center bg-white p-4 rounded-2xl shadow-xs border border-gray-100 gap-4">
        <div>
          <h1 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
            <span>📊</span> WABA Campaign Analytics & Performance Dashboard
          </h1>
          <p className="text-gray-400 text-[11px]">
            Enterprise analytics, live webhook audit logs, chat/flow/bot history
            & default channel performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/dashboard/campaigns${validQueryChannel}`}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5"
          >
            <span>🚀</span> Launch Broadcast
          </Link>
          <Link
            href={`/dashboard/templates/create${validQueryChannel}`}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3.5 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5"
          >
            <span>➕</span> Add Template
          </Link>
          <button
            onClick={exportCSVReport}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold px-3.5 py-2.5 rounded-xl border border-gray-200 transition cursor-pointer flex items-center gap-1.5"
          >
            <span>📥</span> Export CSV
          </button>

          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="border-2 border-emerald-500 bg-emerald-50/50 font-extrabold px-4 py-2.5 rounded-xl text-emerald-900 focus:outline-none shadow-xs cursor-pointer"
          >
            {channels.length === 0 ? (
              <option value="">Loading Accounts...</option>
            ) : (
              channels.map((ch: any) => {
                const isAll = ch.id === "ALL" || ch.phoneNumberId === "ALL";
                return (
                  <option key={ch.id} value={ch.phoneNumberId || ch.id}>
                    {isAll
                      ? `🌐 All Accounts — ${ch.displayName || "Combined Reports"}`
                      : `📱 ${ch.displayPhone || ch.phoneNumberId} — ${ch.displayName || "Active WABA"} ${ch.isDefault ? "⭐ (Default)" : ""}`}
                  </option>
                );
              })
            )}
          </select>
        </div>
      </div>

      {/* FILTRATION BAR */}
      <div className="flex flex-wrap justify-between items-center bg-white p-3 rounded-2xl shadow-xs border border-gray-100 gap-3">
        <div className="flex bg-gray-100 p-1 rounded-xl font-bold text-[10px] overflow-x-auto">
          {[
            { id: "TODAY", label: "Today" },
            { id: "7DAYS", label: "Last 7 Days" },
            { id: "30DAYS", label: "Last 30 Days" },
            { id: "ALL", label: "All Time" },
            { id: "CUSTOM", label: "📅 Custom Range" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? "bg-white text-emerald-700 shadow-xs font-extrabold"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filter === "CUSTOM" && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="border px-3 py-1.5 rounded-xl bg-gray-50 font-mono text-[11px]"
              />
              <span className="text-gray-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="border px-3 py-1.5 rounded-xl bg-gray-50 font-mono text-[11px]"
              />
            </>
          )}
          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-lg">
            All-Time Live History: {loading ? "..." : allTimeHistoryTotal.toLocaleString()} (Chat {chatInboundCount} • Flow {flowInboundCount} • Bot {botOutboundCount})
          </span>
        </div>
      </div>

      {/* ROW 1: PRIMARY METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px]">
                Total Sent
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-1 font-mono">
                {loading ? "..." : stats.totalSent.toLocaleString()}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg font-bold">
              📤
            </div>
          </div>
          <div className="mt-4 text-emerald-600 font-bold text-[11px]">
            <span>Live Broadcast Sync</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px]">
                Total Delivered
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-1 font-mono">
                {loading ? "..." : stats.totalDelivered.toLocaleString()}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg font-bold">
              ✓
            </div>
          </div>
          <div className="mt-4 text-emerald-600 font-bold text-[11px]">
            <span>Successfully Sent to Device</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px]">
                Total Read
              </p>
              <h3 className="text-2xl font-black text-purple-700 mt-1 font-mono">
                {loading ? "..." : stats.totalRead.toLocaleString()}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-lg font-bold">
              👁️
            </div>
          </div>
          <div className="mt-4 text-purple-600 font-bold text-[11px]">
            <span>Webhook Read Status</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px]">
                Total Unread
              </p>
              <h3 className="text-2xl font-black text-amber-600 mt-1 font-mono">
                {loading ? "..." : stats.totalUnread.toLocaleString()}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg font-bold">
              ⏳
            </div>
          </div>
          <div className="mt-4 text-amber-600 font-bold text-[11px]">
            <span>Delivered but Unopened</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px]">
                Failed / Undelivered
              </p>
              <h3 className="text-2xl font-black text-red-600 mt-1 font-mono">
                {loading ? "..." : stats.totalFailed.toLocaleString()}
              </h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center text-lg font-bold">
              ⚠️
            </div>
          </div>
          <div className="mt-4 text-red-500 font-bold text-[11px]">
            <span>Webhook Error Tracking</span>
          </div>
        </div>
      </div>

      {/* ROW 2: CATEGORY BREAKDOWN CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3">
          <div className="flex justify-between items-center border-b pb-2.5">
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500"></span>{" "}
              Marketing Campaigns
            </span>
            <span className="bg-pink-50 text-pink-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
              {mktPercent}% Share
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Total Sent</span>
              <p className="text-lg font-black font-mono text-gray-900">
                {stats.marketingTotal}
              </p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Delivered</span>
              <p className="text-lg font-black font-mono text-emerald-600">
                {stats.marketingDelivered}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3">
          <div className="flex justify-between items-center border-b pb-2.5">
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>{" "}
              Utility Messages
            </span>
            <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
              {utiPercent}% Share
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Total Sent</span>
              <p className="text-lg font-black font-mono text-gray-900">
                {stats.utilityTotal}
              </p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Delivered</span>
              <p className="text-lg font-black font-mono text-emerald-600">
                {stats.utilityDelivered}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3">
          <div className="flex justify-between items-center border-b pb-2.5">
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>{" "}
              Authentication (OTPs)
            </span>
            <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
              {autPercent}% Share
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Total Sent</span>
              <p className="text-lg font-black font-mono text-gray-900">
                {stats.authTotal}
              </p>
            </div>
            <div className="bg-gray-50 p-2.5 rounded-xl">
              <span className="text-gray-400 text-[10px]">Delivered</span>
              <p className="text-lg font-black font-mono text-emerald-600">
                {stats.authDelivered}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2.4: LIVE CHAT REPLIES, REVERTED & 1,000 FREE QUOTA REPORT */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3.5">
        <div className="flex flex-wrap justify-between items-center border-b pb-2.5 gap-2">
          <div>
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span>{" "}
              Live Chat Replies, Revert & 1,000 Free Quota Report
            </span>
            <p className="text-gray-400 text-[10px]">
              Chat + Flow + Bot service history, reverted count & free service
              tier (1,000) vs post-free tracking
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md font-bold text-[10px] border ${
              isOverFreeQuota
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-emerald-50 text-emerald-700 border-emerald-200"
            }`}
          >
            {isOverFreeQuota
              ? `1,000 Free Used • Post-Free: ${postFreeMessages.toLocaleString()} (${formatINR(postFreeEstimatedSpend)})`
              : `Free Left: ${freeQuotaRemaining.toLocaleString()} / ${freeQuotaLimit.toLocaleString()}`}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="bg-sky-50/70 p-3 rounded-xl border border-sky-100">
            <span className="text-sky-700 text-[10px] font-bold block">
              Customer Replies (Chat + Flow)
            </span>
            <p className="text-lg font-black font-mono text-sky-900 mt-0.5">
              {loading ? "..." : inboundReplies.toLocaleString()}
            </p>
            <span className="text-[9px] font-semibold text-sky-800">
              Chat: {chatInboundCount.toLocaleString()} • Flow:{" "}
              {flowInboundCount.toLocaleString()} • Bot:{" "}
              {botOutboundCount.toLocaleString()}
            </span>
          </div>

          <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-100">
            <span className="text-emerald-700 text-[10px] font-bold block">
              Reverted / Replied Back
            </span>
            <p className="text-lg font-black font-mono text-emerald-700 mt-0.5">
              {loading ? "..." : revertedCount.toLocaleString()}
            </p>
            <span className="text-[9px] font-semibold text-emerald-800">
              {revertRatePct.toFixed(1)}% revert • {unrevertedCount} pending
            </span>
          </div>

          <div className="bg-indigo-50/70 p-3 rounded-xl border border-indigo-100">
            <span className="text-indigo-700 text-[10px] font-bold block">
              Free Quota Used (Out of {freeQuotaLimit.toLocaleString()})
            </span>
            <p className="text-lg font-black font-mono text-indigo-900 mt-0.5">
              {loading
                ? "..."
                : `${freeQuotaUsedInTier.toLocaleString()} / ${freeQuotaLimit.toLocaleString()}`}
            </p>
            <span className="text-[9px] font-semibold text-indigo-700">
              Remaining: {freeQuotaRemaining.toLocaleString()} • All-Time:{" "}
              {allTimeHistoryTotal.toLocaleString()}
            </span>
          </div>

          <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-100">
            <span className="text-amber-800 text-[10px] font-bold block">
              After 1,000 Free (Post-Free)
            </span>
            <p className="text-lg font-black font-mono text-amber-900 mt-0.5">
              {loading ? "..." : postFreeMessages.toLocaleString()}
            </p>
            <span className="text-[9px] font-semibold text-amber-800">
              Est. Charge: {formatINR(postFreeEstimatedSpend)}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-semibold text-gray-500">
            <span>Free Service Quota Progress ({freeQuotaPct}%)</span>
            <span className="font-mono text-gray-700">
              {freeQuotaUsedInTier.toLocaleString()} /{" "}
              {freeQuotaLimit.toLocaleString()}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden border border-gray-200/70">
            <div
              className={`h-full transition-all ${
                isOverFreeQuota ? "bg-amber-500" : "bg-emerald-600"
              }`}
              style={{ width: `${freeQuotaPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* ROW 2.5: SERVICE MESSAGES & CHATBOT / FLOW LIVE REPORT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3">
          <div className="flex justify-between items-center border-b pb-2.5">
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span>{" "}
              Service Messages Report (Webhook & Live Status)
            </span>
            <span className="bg-teal-50 text-teal-700 px-2 py-0.5 rounded-md font-bold text-[10px]">
              Sent: {loading ? "..." : serviceSent.toLocaleString()}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-100">
              <span className="text-emerald-700 text-[10px] font-bold block">
                Delivered
              </span>
              <p className="text-lg font-black font-mono text-emerald-700">
                {loading ? "..." : serviceDelivered.toLocaleString()}
              </p>
            </div>
            <div className="bg-purple-50/70 p-2.5 rounded-xl border border-purple-100">
              <span className="text-purple-700 text-[10px] font-bold block">
                Read
              </span>
              <p className="text-lg font-black font-mono text-purple-700">
                {loading ? "..." : serviceRead.toLocaleString()}
              </p>
            </div>
            <div className="bg-red-50/70 p-2.5 rounded-xl border border-red-100">
              <span className="text-red-700 text-[10px] font-bold block">
                Failed
              </span>
              <p className="text-lg font-black font-mono text-red-600">
                {loading ? "..." : serviceFailed.toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex justify-between items-center text-[10px] text-gray-400 pt-1">
            <span>
              Real Webhook Receipts — Del: {webhookDeliveredCount} | Read:{" "}
              {webhookReadCount} | Err: {webhookFailedCount}
            </span>
            <span className="text-teal-700 font-bold">Live Sync</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-xs border border-gray-100 space-y-3">
          <div className="flex justify-between items-center border-b pb-2.5">
            <span className="font-bold text-gray-800 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>{" "}
              Chatbot & WhatsApp Flow Report
            </span>
            <Link
              href={`/dashboard/flows${validQueryChannel}`}
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-md font-bold text-[10px] transition"
            >
              Open Flows →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-indigo-700 text-[10px] font-extrabold">
                  🤖 Chatbot
                </span>
                <span className="text-sm font-black font-mono text-gray-900">
                  {loading ? "..." : chatbotTotal.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-[9px] font-mono text-gray-500">
                <span>Del: {chatbotDelivered}</span>
                <span>Read: {chatbotRead}</span>
                <span className="text-red-600">Fail: {chatbotFailed}</span>
              </div>
            </div>

            <div className="bg-gray-50 p-2.5 rounded-xl border border-gray-100 space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-emerald-700 text-[10px] font-extrabold">
                  🔄 WhatsApp Flow
                </span>
                <span className="text-sm font-black font-mono text-gray-900">
                  {loading ? "..." : flowTotal.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-[9px] font-mono text-gray-500">
                <span>Del: {flowDelivered}</span>
                <span>Read: {flowRead}</span>
                <span className="text-red-600">Fail: {flowFailed}</span>
              </div>
            </div>
          </div>
          <div className="flex justify-between items-center text-[10px] text-gray-400 pt-1">
            <span>Flow Submissions / Completed: {flowCompleted}</span>
            <span className="text-indigo-700 font-bold">Webhook + Flow Sync</span>
          </div>
        </div>
      </div>

      {/* ROW 3: DATE-WISE GRAPHS & PIE CHART */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-xs border border-gray-100 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-sm text-gray-900">
                📈 Date-Wise Campaign Reports ({filter})
              </h3>
              <p className="text-gray-400 text-[10px]">
                Daily performance breakdown across selected timeframe
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>{" "}
                Sent
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>{" "}
                Delivered
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>{" "}
                Read
              </span>
            </div>
          </div>

          <div className="h-64 w-full bg-gray-50/60 rounded-xl border border-dashed border-gray-200 p-4 flex flex-col justify-end overflow-x-auto">
            <div className="w-full h-48 flex items-end justify-between gap-2 pt-6 min-w-[400px]">
              {stats.trendData && stats.trendData.length > 0 ? (
                stats.trendData.map((item: any, i: number) => (
                  <div
                    key={i}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end group relative"
                  >
                    <div className="absolute -top-10 bg-gray-900 text-white text-[9px] px-2 py-1 rounded shadow-md opacity-0 group-hover:opacity-100 transition whitespace-nowrap z-10 pointer-events-none">
                      {item.day}: Sent {item.sent}, Del {item.del}, Read{" "}
                      {item.read}
                    </div>
                    <div className="w-full flex items-end justify-center gap-1 h-full">
                      <div
                        className="w-2 bg-blue-500 rounded-t"
                        style={{
                          height: `${Math.max(
                            8,
                            Math.min(100, (item.sent / maxTrendVal) * 100)
                          )}%`,
                        }}
                      ></div>
                      <div
                        className="w-2 bg-emerald-500 rounded-t"
                        style={{
                          height: `${Math.max(
                            8,
                            Math.min(100, (item.del / maxTrendVal) * 100)
                          )}%`,
                        }}
                      ></div>
                      <div
                        className="w-2 bg-purple-500 rounded-t"
                        style={{
                          height: `${Math.max(
                            8,
                            Math.min(100, (item.read / maxTrendVal) * 100)
                          )}%`,
                        }}
                      ></div>
                    </div>
                    <span className="text-[8px] text-gray-500 font-mono mt-2 truncate w-full text-center">
                      {item.day}
                    </span>
                  </div>
                ))
              ) : (
                <div className="w-full text-center text-gray-400 my-auto">
                  No date-wise data available for this range
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-bold text-sm text-gray-900">
              📊 Category Share (Pie Report)
            </h3>
            <p className="text-gray-400 text-[10px]">
              Distribution of Marketing, Utility & Auth
            </p>
          </div>

          <div className="flex flex-col items-center justify-center my-auto py-2">
            <div
              className="w-36 h-36 rounded-full relative flex items-center justify-center shadow-inner"
              style={{
                background: `conic-gradient(#ec4899 0% ${mktPercent}%, #f59e0b ${mktPercent}% ${mktPercent + utiPercent}%, #3b82f6 ${mktPercent + utiPercent}% 100%)`,
              }}
            >
              <div className="w-24 h-24 bg-white rounded-full flex flex-col items-center justify-center shadow-xs">
                <span className="text-[10px] text-gray-400 font-bold uppercase">
                  Total
                </span>
                <span className="text-sm font-black text-gray-900 font-mono">
                  {totalCat}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full mt-5 text-center">
              <div className="bg-pink-50 p-2 rounded-xl">
                <span className="text-[9px] text-pink-700 font-bold block">
                  Marketing
                </span>
                <span className="font-black text-pink-900">{mktPercent}%</span>
              </div>
              <div className="bg-amber-50 p-2 rounded-xl">
                <span className="text-[9px] text-amber-700 font-bold block">
                  Utility
                </span>
                <span className="font-black text-amber-900">{utiPercent}%</span>
              </div>
              <div className="bg-blue-50 p-2 rounded-xl">
                <span className="text-[9px] text-blue-700 font-bold block">
                  Auth
                </span>
                <span className="font-black text-blue-900">{autPercent}%</span>
              </div>
            </div>
          </div>

          <div className="border-t pt-3 flex justify-between items-center text-[11px] text-gray-400">
            <span>Webhook Sync</span>
            <span className="text-emerald-600 font-bold">100% Active</span>
          </div>
        </div>
      </div>

      {/* ROW 4: HOURLY ACTIVITY SPARKLINE, TOP TEMPLATES & LIVE WEBHOOK FEED */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
              <span>⚡</span> Hourly Peak Activity
            </h3>
            <p className="text-gray-400 text-[10px]">
              Best messaging hours based on engagement volume
            </p>
          </div>

          <div className="h-44 flex items-end justify-between gap-2 pt-4 bg-gray-50/70 p-3 rounded-xl border border-dashed border-gray-200">
            {stats.hourlyActivity && stats.hourlyActivity.length > 0 ? (
              stats.hourlyActivity.map((h: any, idx: number) => (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group relative"
                >
                  <span className="text-[9px] font-bold text-emerald-700 opacity-0 group-hover:opacity-100 transition">
                    {h.count}
                  </span>
                  <div
                    className="w-full max-w-[18px] bg-gradient-to-t from-emerald-600 to-teal-400 rounded-t-md transition-all"
                    style={{
                      height: `${Math.max(
                        12,
                        Math.min(100, (h.count / maxHourVal) * 100)
                      )}%`,
                    }}
                  ></div>
                  <span className="text-[8px] text-gray-500 font-mono">
                    {h.hour}
                  </span>
                </div>
              ))
            ) : (
              <div className="w-full text-center text-gray-400 my-auto">
                No hourly data recorded yet
              </div>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
              <span>🏆</span> Top Performing Templates
            </h3>
            <p className="text-gray-400 text-[10px]">
              Templates with highest delivery & open rates
            </p>
          </div>

          <div className="space-y-3 my-auto">
            {stats.topTemplates && stats.topTemplates.length > 0 ? (
              stats.topTemplates.map((tpl: any, idx: number) => (
                <div
                  key={idx}
                  className="bg-gray-50 border border-gray-100 p-3 rounded-xl flex justify-between items-center"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-black flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="truncate">
                      <p className="font-bold text-gray-900 truncate">
                        {tpl.name}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {tpl.sent} Messages Sent
                      </p>
                    </div>
                  </div>
                  <span className="bg-purple-50 text-purple-700 font-black px-2.5 py-1 rounded-lg text-[10px] shrink-0">
                    {tpl.readRate}% Read
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed text-gray-400">
                No template broadcast logs yet
              </div>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
                <span>📡</span> Live Webhook Status Feed
              </h3>
              <p className="text-gray-400 text-[10px]">
                Real-time delivery & read receipts from Meta
              </p>
            </div>
            <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>{" "}
              LIVE
            </span>
          </div>

          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {stats.recentWebhooks && stats.recentWebhooks.length > 0 ? (
              stats.recentWebhooks.map((log: any, idx: number) => (
                <div
                  key={idx}
                  className="flex justify-between items-center text-[11px] p-2 rounded-lg bg-gray-50/80 border border-gray-100"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-gray-800">
                      {log.phone}
                    </span>
                    <span className="text-[9px] text-gray-400 uppercase">
                      ({log.type})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[9px] ${
                        log.status === "READ"
                          ? "bg-purple-100 text-purple-800"
                          : log.status === "DELIVERED"
                          ? "bg-emerald-100 text-emerald-800"
                          : log.status === "FAILED"
                          ? "bg-red-100 text-red-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="text-[9px] text-gray-400 font-mono">
                      {log.time}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed text-gray-400">
                Waiting for incoming webhook events...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 5: META WABA ACCOUNT HEALTH */}
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <span>🛡️</span> Meta WABA Account & Quality Status
          </h3>
          <p className="text-gray-400 text-[10px]">
            Real-time status fetched from Meta Graph API for{" "}
            {stats.verifiedName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="bg-gray-50 border px-4 py-2.5 rounded-xl flex items-center gap-3">
            <span className="text-xl">🏢</span>
            <div>
              <span className="text-[9px] text-gray-400 block uppercase font-bold">
                Active Account
              </span>
              <span className="font-bold text-gray-900">
                {stats.verifiedName}
              </span>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-xl flex items-center gap-3">
            <span className="text-xl">✨</span>
            <div>
              <span className="text-[9px] text-emerald-700 block uppercase font-bold">
                Quality Rating
              </span>
              <span className="font-bold text-emerald-900 font-mono">
                {stats.qualityRating === "GREEN" ||
                stats.qualityRating === "HIGH"
                  ? "🟢 HIGH (GREEN)"
                  : stats.qualityRating === "YELLOW" ||
                    stats.qualityRating === "MEDIUM"
                  ? "🟡 MEDIUM (YELLOW)"
                  : stats.qualityRating === "RED" ||
                    stats.qualityRating === "LOW"
                  ? "🔴 LOW (RED)"
                  : "⚪ N/A (NEUTRAL)"}
              </span>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 px-4 py-2.5 rounded-xl flex items-center gap-3">
            <span className="text-xl">🚀</span>
            <div>
              <span className="text-[9px] text-blue-700 block uppercase font-bold">
                Messaging Tier
              </span>
              <span className="font-bold text-blue-900 font-mono">
                {stats.messagingLimit}
              </span>
            </div>
          </div>

          <button
            onClick={fetchDashboardStats}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-xl transition cursor-pointer shadow-xs"
          >
            🔄 Refresh Stats
          </button>
        </div>
      </div>
    </div>
  );
}