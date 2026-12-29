"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

export default function AgentChatConfigPage() {
  const [channels, setChannels] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("");
  const [saving, setSaving] = useState(false);

  // Welcome & Off-Hours States
  const [welcomeMsgEnabled, setWelcomeMsgEnabled] = useState(false);
  const [welcomeMsgText, setWelcomeMsgText] = useState("Welcome!, thanks for visiting.");
  const [editingWelcome, setEditingWelcome] = useState(false);

  const [offHoursMsgEnabled, setOffHoursMsgEnabled] = useState(false);
  const [offHoursMsgText, setOffHoursMsgText] = useState("We're currently offline.");
  const [editingOffHours, setEditingOffHours] = useState(false);

  // Day-wise Operational Hours
  const [operationalHours, setOperationalHours] = useState<{
    [key: string]: { isOpen: boolean; start: string; end: string };
  }>({
    Sunday: { isOpen: false, start: "09:00", end: "18:00" },
    Monday: { isOpen: true, start: "09:00", end: "18:00" },
    Tuesday: { isOpen: true, start: "09:00", end: "18:00" },
    Wednesday: { isOpen: true, start: "09:00", end: "18:00" },
    Thursday: { isOpen: true, start: "09:00", end: "18:00" },
    Friday: { isOpen: true, start: "09:00", end: "18:00" },
    Saturday: { isOpen: false, start: "09:00", end: "18:00" },
  });

  useEffect(() => {
    fetchWabaChannels();
    fetchAgentsList();
  }, []);

  const fetchWabaChannels = async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      if (data.success && Array.isArray(data.wabaAccounts)) {
        setChannels(data.wabaAccounts);
        if (data.wabaAccounts.length > 0) {
          setSelectedChannel(
            (prev) =>
              prev ||
              data.wabaAccounts[0].displayPhone ||
              data.wabaAccounts[0].phoneNumberId
          );
        }
      }
    } catch (err) {
      console.error("Error fetching WABA channels:", err);
    }
  };

  const fetchSavedAgentConfig = async (agentIdParam: string) => {
    try {
      const res = await fetch(`/api/agents/chat-config?agentId=${agentIdParam}`);
      const data = await res.json();
      if (data.success && data.config) {
        if (data.config.channel) setSelectedChannel(data.config.channel);
        setWelcomeMsgEnabled(Boolean(data.config.welcomeMsgEnabled));
        if (data.config.welcomeMsgText) setWelcomeMsgText(data.config.welcomeMsgText);
        setOffHoursMsgEnabled(Boolean(data.config.offHoursMsgEnabled));
        if (data.config.offHoursMsgText) setOffHoursMsgText(data.config.offHoursMsgText);
        if (data.config.operationalHours) setOperationalHours(data.config.operationalHours);
      }
    } catch (err) {
      console.error("Error fetching saved agent config:", err);
    }
  };

  const fetchAgentsList = async () => {
    try {
      const res = await fetch("/api/agents");
      const data = await res.json();
      if (data.success && Array.isArray(data.agents)) {
        setAgents(data.agents);
        if (data.agents.length > 0) {
          const firstAgentId = data.agents[0].id;
          setSelectedAgent(firstAgentId);
          fetchSavedAgentConfig(firstAgentId);
        }
      }
    } catch (err) {
      console.error("Error fetching agents:", err);
    }
  };

  const handleAgentChange = (newAgentId: string) => {
    setSelectedAgent(newAgentId);
    if (newAgentId) {
      fetchSavedAgentConfig(newAgentId);
    }
  };

  const handleSaveConfig = async () => {
    if (!selectedChannel || !selectedAgent) {
      alert("Please select both a Channel and an Agent.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/agents/chat-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: selectedAgent,
          channel: selectedChannel,
          welcomeMsgEnabled,
          welcomeMsgText,
          offHoursMsgEnabled,
          offHoursMsgText,
          operationalHours,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("✅ Chat message configuration saved successfully!");
      } else {
        alert(data.error || "Failed to save configuration.");
      }
    } catch {
      alert("Network error while saving configuration.");
    } finally {
      setSaving(false);
    }
  };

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
        className={`${cardBase} p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 relative overflow-hidden`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="space-y-1">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            WhatsApp › Agents › Chat Message Config
          </div>
          <h1 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
            Chat Message Config
          </h1>
        </div>
        <Link
          href="/dashboard/agents"
          className="bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 font-extrabold text-xs px-4 py-2.5 rounded-xl border border-slate-200/90 hover:border-emerald-300 transition cursor-pointer"
        >
          ⬅ Back to Agents
        </Link>
      </div>

      {/* Top Dropdowns: Channel (with Display Name) & Agent */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 ${cardBase} p-5`}>
        <div>
          <label className="block font-black uppercase tracking-wider text-[10px] text-slate-600 mb-1.5">
            Channel *
          </label>
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="w-full border-2 border-emerald-600/70 rounded-xl p-3 bg-emerald-50/50 font-mono text-xs text-[#043629] focus:bg-white focus:outline-none font-extrabold cursor-pointer"
          >
            <option value="">Select Channel</option>
            {channels.map((ch: any) => (
              <option key={ch.id} value={ch.displayPhone || ch.phoneNumberId}>
                📱 {ch.displayName || "WABA Channel"} ({ch.displayPhone || ch.phoneNumberId})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-black uppercase tracking-wider text-[10px] text-slate-600 mb-1.5">
            Agent *
          </label>
          <select
            value={selectedAgent}
            onChange={(e) => handleAgentChange(e.target.value)}
            className="w-full border-2 border-emerald-600/70 rounded-xl p-3 bg-emerald-50/50 font-mono text-xs text-[#043629] focus:bg-white focus:outline-none font-extrabold cursor-pointer"
          >
            <option value="">Select Agent</option>
            {agents.map((ag: any) => (
              <option key={ag.id} value={ag.id}>
                👤 {ag.name} (@{ag.userId})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Column: Welcome & Off Hours Messages */}
        <div className="space-y-5">
          {/* Welcome Message Card */}
          <div className={`${cardBase} p-5 space-y-4`}>
            <div className="flex justify-between items-start gap-3">
              <div>
                <h3 className="font-black text-slate-950 text-sm tracking-tight">
                  Welcome Message
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Configure automated reply for user&apos;s first query during working hours
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWelcomeMsgEnabled(!welcomeMsgEnabled)}
                className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                  welcomeMsgEnabled ? "bg-emerald-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition transform ${
                    welcomeMsgEnabled ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingWelcome(!editingWelcome)}
                className="px-3.5 py-2 bg-[#f3f7f5] hover:bg-emerald-50 border border-slate-200/90 hover:border-emerald-300 rounded-xl font-extrabold text-xs text-slate-800 flex items-center gap-1.5 cursor-pointer transition"
              >
                <span>✏️</span> {editingWelcome ? "Done" : "Configure"}
              </button>
            </div>

            {editingWelcome && (
              <textarea
                rows={3}
                value={welcomeMsgText}
                onChange={(e) => setWelcomeMsgText(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-3 bg-[#f3f7f5]/70 focus:bg-white focus:outline-none focus:border-emerald-600 text-xs font-semibold text-slate-900"
                placeholder="Enter welcome message..."
              />
            )}

            <div className="bg-[#EFEAE2] p-4 rounded-2xl border border-slate-200/80">
              <div className="bg-white p-3.5 rounded-2xl rounded-tl-none shadow-xs max-w-[85%] space-y-1 border border-emerald-900/10">
                <div className="text-emerald-700 font-black text-[10px] uppercase tracking-wider">
                  WhatsApp
                </div>
                <div className="text-slate-900 font-semibold whitespace-pre-wrap text-xs">
                  {welcomeMsgText}
                </div>
                <div className="text-[9.5px] text-slate-400 font-mono text-right">
                  9:10 AM
                </div>
              </div>
            </div>
          </div>

          {/* Off Hours Message Card */}
          <div className={`${cardBase} p-5 space-y-4`}>
            <div className="flex justify-between items-start gap-3">
              <div>
                <h3 className="font-black text-slate-950 text-sm tracking-tight">
                  Off Hours Message
                </h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Configure automated reply for user&apos;s first query during off hours
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOffHoursMsgEnabled(!offHoursMsgEnabled)}
                className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                  offHoursMsgEnabled ? "bg-emerald-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition transform ${
                    offHoursMsgEnabled ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingOffHours(!editingOffHours)}
                className="px-3.5 py-2 bg-[#f3f7f5] hover:bg-emerald-50 border border-slate-200/90 hover:border-emerald-300 rounded-xl font-extrabold text-xs text-slate-800 flex items-center gap-1.5 cursor-pointer transition"
              >
                <span>✏️</span> {editingOffHours ? "Done" : "Configure"}
              </button>
            </div>

            {editingOffHours && (
              <textarea
                rows={3}
                value={offHoursMsgText}
                onChange={(e) => setOffHoursMsgText(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-3 bg-[#f3f7f5]/70 focus:bg-white focus:outline-none focus:border-emerald-600 text-xs font-semibold text-slate-900"
                placeholder="Enter off-hours message..."
              />
            )}

            <div className="bg-[#EFEAE2] p-4 rounded-2xl border border-slate-200/80">
              <div className="bg-white p-3.5 rounded-2xl rounded-tl-none shadow-xs max-w-[85%] space-y-1 border border-emerald-900/10">
                <div className="text-emerald-700 font-black text-[10px] uppercase tracking-wider">
                  WhatsApp
                </div>
                <div className="text-slate-900 font-semibold whitespace-pre-wrap text-xs">
                  {offHoursMsgText}
                </div>
                <div className="text-[9.5px] text-slate-400 font-mono text-right">
                  9:10 AM
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Working / Operational Hours */}
        <div className={`${cardBase} p-5 space-y-4 h-fit`}>
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-black text-slate-950 text-sm tracking-tight">
              Working / Operational Hours
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Configure day-wise working hours for automated replies
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {Object.keys(operationalHours).map((day) => {
              const dayCfg = operationalHours[day];
              return (
                <div
                  key={day}
                  className="py-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-extrabold text-slate-900 text-xs w-24">
                    {day}
                  </span>

                  {dayCfg.isOpen && (
                    <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold tabular-nums">
                      <input
                        type="time"
                        value={dayCfg.start}
                        onChange={(e) =>
                          setOperationalHours({
                            ...operationalHours,
                            [day]: { ...dayCfg, start: e.target.value },
                          })
                        }
                        className="border border-slate-200 rounded-lg px-2 py-1 bg-[#f3f7f5] text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                      <span className="text-slate-400 font-bold">-</span>
                      <input
                        type="time"
                        value={dayCfg.end}
                        onChange={(e) =>
                          setOperationalHours({
                            ...operationalHours,
                            [day]: { ...dayCfg, end: e.target.value },
                          })
                        }
                        className="border border-slate-200 rounded-lg px-2 py-1 bg-[#f3f7f5] text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-3 ml-auto">
                    <button
                      type="button"
                      onClick={() =>
                        setOperationalHours({
                          ...operationalHours,
                          [day]: { ...dayCfg, isOpen: !dayCfg.isOpen },
                        })
                      }
                      className={`w-11 h-6 rounded-full transition relative cursor-pointer ${
                        dayCfg.isOpen ? "bg-emerald-600" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition transform ${
                          dayCfg.isOpen ? "translate-x-5" : ""
                        }`}
                      />
                    </button>
                    <span
                      className={`w-12 text-right font-black text-[11px] uppercase tracking-wider ${
                        dayCfg.isOpen ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {dayCfg.isOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saving}
              className="px-6 py-2.5 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold text-xs cursor-pointer shadow-[0_6px_16px_rgba(4,54,41,0.2)] border border-emerald-400/20 disabled:opacity-50 transition"
            >
              {saving ? "Saving..." : "Save Configurations"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}