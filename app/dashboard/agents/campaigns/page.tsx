"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";

function formatINR(val: number | string) {
  return `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AgentCampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [metaStats, setMetaStats] = useState<{
    totalSent: number;
    totalDelivered: number;
    totalCost: number;
  }>({ totalSent: 0, totalDelivered: 0, totalCost: 0 });
  const [loading, setLoading] = useState(true);
  const [syncingMeta, setSyncingMeta] = useState(false);

  // Filters (Initialized empty to avoid Next.js prerender Date() error)
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedAgentFilter, setSelectedAgentFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    setStartDate(sevenDaysAgo);
    setEndDate(today);

    fetchAgentsList();
    fetchAgentCampaigns(false, sevenDaysAgo, today);
  }, []);

  const fetchAgentsList = async () => {
    try {
      const res = await fetch("/api/agents");
      const data = await res.json();
      if (data.success && Array.isArray(data.agents)) {
        setAgents(data.agents);
      }
    } catch (err) {
      console.error("Error fetching agents:", err);
    }
  };

  const fetchAgentCampaigns = async (
    syncMeta = false,
    customStart?: string,
    customEnd?: string
  ) => {
    setLoading(true);
    try {
      const sDate = customStart ?? startDate;
      const eDate = customEnd ?? endDate;

      const res = await fetch(
        `/api/agents/admin-campaigns?startDate=${sDate}&endDate=${eDate}&agentId=${selectedAgentFilter}&syncMeta=${syncMeta}`
      );
      const data = await res.json();
      if (data.success) {
        setCampaigns(data.campaigns || data.reports || []);
        if (data.metaAnalytics) {
          setMetaStats({
            totalSent: Number(data.metaAnalytics.totalSent || 0),
            totalDelivered: Number(data.metaAnalytics.totalDelivered || 0),
            totalCost: Number(data.metaAnalytics.totalCost || 0),
          });
        }
      }
    } catch (err) {
      console.error("Error fetching agent campaigns:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncFromMeta = async () => {
    setSyncingMeta(true);
    try {
      await fetchAgentCampaigns(true);
      alert("✅ Synced latest campaign & delivery status from Meta!");
    } catch {
      alert("Network error syncing with Meta.");
    } finally {
      setSyncingMeta(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return campaigns.filter((c: any) => {
      const matchesAgent =
        selectedAgentFilter === "ALL" ||
        c.agentId === selectedAgentFilter ||
        c.userName === selectedAgentFilter ||
        c.createdBy === selectedAgentFilter;

      const matchesSearch =
        !searchQuery ||
        c.campaignName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.templateName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.userName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.wabaNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.channel?.includes(searchQuery);

      return matchesAgent && matchesSearch;
    });
  }, [campaigns, selectedAgentFilter, searchQuery]);

  const totalRecipientsCount = useMemo(() => {
    return filteredRecords.reduce(
      (sum, item) =>
        sum + (Number(item.totalCount) || Number(item.recipientsCount) || 0),
      0
    );
  }, [filteredRecords]);

  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  return (
    <div
      className="w-full min-h-screen bg-[#f3f7f5] p-4 sm:p-6 space-y-5 text-[13px] text-slate-900"
      style={headingFont}
    >
      {/* Top Header */}
      <div
        className={`${cardBase} p-5 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="space-y-1.5">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            Home › WhatsApp › Agent Campaigns
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
              Agent Campaigns
            </h1>
            <span className="bg-emerald-50 text-emerald-900 border border-emerald-200/90 px-3 py-0.5 rounded-full text-[11px] font-extrabold font-mono tabular-nums">
              Campaigns: {filteredRecords.length} | Messages:{" "}
              {totalRecipientsCount.toLocaleString()}
            </span>
            <span className="bg-[#043629] text-emerald-100 border border-emerald-400/25 px-3 py-0.5 rounded-full text-[11px] font-extrabold font-mono tabular-nums">
              Meta Live: {metaStats.totalSent.toLocaleString()} Sent ·{" "}
              {metaStats.totalDelivered.toLocaleString()} Delivered
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncFromMeta}
            disabled={syncingMeta}
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-[0_6px_16px_rgba(4,54,41,0.2)] border border-emerald-400/20 transition cursor-pointer disabled:opacity-50"
          >
            {syncingMeta ? "⏳ Syncing Meta..." : "🔄 Sync Meta Status"}
          </button>

          <Link
            href="/dashboard/agents"
            className="bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 font-extrabold text-xs px-4 py-2.5 rounded-xl border border-slate-200/90 hover:border-emerald-300 transition cursor-pointer"
          >
            ⬅ Back to Agents
          </Link>
        </div>
      </div>

      {/* Filter Records Bar */}
      <div
        className={`${cardBase} p-4 flex flex-wrap items-center justify-between gap-3.5`}
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-[#f3f7f5] border border-slate-200/80 px-3.5 py-2 rounded-xl">
            <span>📅</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent focus:outline-none font-mono font-bold text-xs text-slate-800"
            />
            <span className="text-slate-400 font-bold">-</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent focus:outline-none font-mono font-bold text-xs text-slate-800"
            />
          </div>

          <select
            value={selectedAgentFilter}
            onChange={(e) => setSelectedAgentFilter(e.target.value)}
            className="border-2 border-emerald-600/70 rounded-xl px-4 py-2 bg-emerald-50/60 font-extrabold text-xs text-[#043629] focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Agents</option>
            {agents.map((ag: any) => (
              <option key={ag.id} value={ag.userId}>
                👤 {ag.name} (@{ag.userId})
              </option>
            ))}
          </select>

          <input
            type="text"
            placeholder="Search campaign, template, channel..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2.5 bg-[#f3f7f5]/70 focus:bg-white focus:outline-none focus:border-emerald-600 w-64 text-xs font-semibold text-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={() => fetchAgentCampaigns(false)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-extrabold text-xs shadow-xs transition cursor-pointer"
        >
          Filter Records
        </button>
      </div>

      {/* Campaigns Table */}
      <div className={`${cardBase} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f3f7f5] border-b border-slate-200 text-slate-600 font-black uppercase text-[10px] tracking-[0.09em]">
                <th className="p-4">CAMPAIGN DATE</th>
                <th className="p-4">USER NAME</th>
                <th className="p-4">CAMPAIGN INFO</th>
                <th className="p-4">TEMPLATE INFO</th>
                <th className="p-4">INTERFACE / CHANNEL</th>
                <th className="p-4">SCHEDULED INFO</th>
                <th className="p-4">COST</th>
                <th className="p-4">TOTAL COUNT</th>
                <th className="p-4">ERROR</th>
                <th className="p-4">CAMPAIGN STATUS</th>
                <th className="p-4 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td
                    colSpan={11}
                    className="p-14 text-center text-slate-500 font-bold"
                  >
                    ⏳ Fetching campaign records from Meta...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="p-14 text-center text-slate-500 font-bold"
                  >
                    No data found
                  </td>
                </tr>
              ) : (
                filteredRecords.map((camp: any, idx: number) => (
                  <tr
                    key={camp.id || idx}
                    className="hover:bg-emerald-50/40 transition"
                  >
                    <td className="p-4 font-mono font-bold text-slate-700 whitespace-nowrap tabular-nums">
                      {camp.createdAt
                        ? new Date(camp.createdAt).toLocaleString()
                        : camp.date || "N/A"}
                    </td>
                    <td className="p-4 font-extrabold text-slate-900">
                      @{camp.userName || camp.createdBy || "agent"}
                    </td>
                    <td className="p-4 text-slate-900 font-extrabold">
                      {camp.campaignName || "Campaign"}
                    </td>
                    <td className="p-4 text-emerald-800 font-extrabold">
                      {camp.templateName || "N/A"}
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-700">
                      {camp.wabaNumber || camp.channel || "WABA"}
                    </td>
                    <td className="p-4 text-slate-600 font-semibold">
                      {camp.scheduledAt
                        ? new Date(camp.scheduledAt).toLocaleString()
                        : "Immediate"}
                    </td>
                    <td className="p-4 font-mono font-extrabold text-slate-900 tabular-nums">
                      {formatINR(camp.cost || 0)}
                    </td>
                    <td className="p-4 font-mono font-black text-slate-950 tabular-nums">
                      {(
                        camp.totalCount ??
                        camp.recipientsCount ??
                        0
                      ).toLocaleString()}
                    </td>
                    <td className="p-4 text-rose-600 font-bold">
                      {camp.error || "None"}
                    </td>
                    <td className="p-4">
                      <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/90 px-2.5 py-1 rounded-md font-black text-[9.5px] uppercase tracking-wider">
                        {camp.status || "COMPLETED"}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href="/dashboard/reports"
                        className="w-8 h-8 rounded-lg bg-[#f3f7f5] hover:bg-emerald-100 border border-slate-200 text-slate-800 inline-flex items-center justify-center cursor-pointer transition"
                        title="View Report"
                      >
                        👁️
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 bg-[#f3f7f5] border-t border-slate-200/70 flex flex-wrap justify-between items-center gap-2 text-xs text-slate-600 font-bold">
          <span className="font-mono tabular-nums">
            Showing {filteredRecords.length === 0 ? 0 : 1} to{" "}
            {filteredRecords.length} of {filteredRecords.length} records
          </span>
          <span className="font-extrabold text-[#043629] font-mono tabular-nums">
            Total Recipients Count: {totalRecipientsCount.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}