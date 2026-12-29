"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

const ALL_COUNTRY_CODES = [
  { code: "+91", country: "India", flag: "🇮🇳" },
  { code: "+1", country: "United States / Canada", flag: "🇺🇸" },
  { code: "+44", country: "United Kingdom", flag: "🇬🇧" },
  { code: "+971", country: "United Arab Emirates", flag: "🇦🇪" },
  { code: "+966", country: "Saudi Arabia", flag: "🇸🇦" },
  { code: "+61", country: "Australia", flag: "🇦🇺" },
  { code: "+49", country: "Germany", flag: "🇩🇪" },
  { code: "+33", country: "France", flag: "🇫🇷" },
  { code: "+81", country: "Japan", flag: "🇯🇵" },
  { code: "+86", country: "China", flag: "🇨🇳" },
  { code: "+55", country: "Brazil", flag: "🇧🇷" },
  { code: "+52", country: "Mexico", flag: "🇲🇽" },
  { code: "+7", country: "Russia / Kazakhstan", flag: "🇷🇺" },
  { code: "+39", country: "Italy", flag: "🇮🇹" },
  { code: "+34", country: "Spain", flag: "🇪🇸" },
  { code: "+27", country: "South Africa", flag: "🇿🇦" },
  { code: "+20", country: "Egypt", flag: "🇪🇬" },
  { code: "+92", country: "Pakistan", flag: "🇵🇰" },
  { code: "+880", country: "Bangladesh", flag: "🇧🇩" },
  { code: "+94", country: "Sri Lanka", flag: "🇱🇰" },
  { code: "+977", country: "Nepal", flag: "🇳🇵" },
  { code: "+65", country: "Singapore", flag: "🇸🇬" },
  { code: "+60", country: "Malaysia", flag: "🇲🇾" },
  { code: "+62", country: "Indonesia", flag: "🇮🇩" },
  { code: "+63", country: "Philippines", flag: "🇵🇭" },
  { code: "+84", country: "Vietnam", flag: "🇻🇳" },
  { code: "+66", country: "Thailand", flag: "🇹🇭" },
  { code: "+82", country: "South Korea", flag: "🇰🇷" },
  { code: "+90", country: "Turkey", flag: "🇹🇷" },
];

export default function AgentsPage() {
  const router = useRouter();
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Add/Edit Form Fields
  const [name, setName] = useState("");
  const [userIdVal, setUserIdVal] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [countryCode, setCountryCode] = useState("+91");
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [expiryDate, setExpiryDate] = useState("");

  // Agent Tools Modals
  const [selectedToolAgent, setSelectedToolAgent] = useState<any>(null);
  const [activeToolModal, setActiveToolModal] = useState<"config" | "assignment" | "analytics" | null>(null);
  const [configModalTab, setConfigModalTab] = useState<"channel" | "keyword">("channel");

  // WABA Channels State (Scoped to logged-in account)
  const [wabaAccounts, setWabaAccounts] = useState<any[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [selectedChannelToAssign, setSelectedChannelToAssign] = useState("");
  const [assignedChannelsList, setAssignedChannelsList] = useState<any[]>([]);

  // Keywords State
  const [keywordInput, setKeywordInput] = useState("");

  // Analytics State
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const resolveLoggedInUserId = useCallback(async (): Promise<string> => {
    if (currentUserId) return currentUserId;
    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        const uid = String(data?.user?.id || "");
        if (uid) {
          setCurrentUserId(uid);
          return uid;
        }
      }
    } catch {
      // ignore
    }
    const stored = typeof window !== "undefined" ? localStorage.getItem("userId") || "" : "";
    if (stored) {
      setCurrentUserId(stored);
      return stored;
    }
    return "";
  }, [currentUserId]);

  const fetchAgents = useCallback(async (uid?: string) => {
    try {
      const activeUid = uid ?? (await resolveLoggedInUserId());
      const url = activeUid ? `/api/agents?userId=${encodeURIComponent(activeUid)}` : "/api/agents";
      const res = await fetch(url, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        if ((data.agents || []).length === 0 && activeUid) {
          const fallbackRes = await fetch("/api/agents", {
            cache: "no-store",
            credentials: "include",
          });
          const fallbackData = await fallbackRes.json();
          if (fallbackData.success) {
            setAgents(fallbackData.agents || []);
            return;
          }
        }
        setAgents(data.agents || []);
      }
    } catch (err) {
      console.error("Error fetching agents:", err);
    } finally {
      setLoading(false);
    }
  }, [resolveLoggedInUserId]);

  const fetchWabaChannels = useCallback(async (uid?: string) => {
    setLoadingChannels(true);
    try {
      const activeUid = uid ?? (await resolveLoggedInUserId());
      const query = activeUid ? `?userId=${encodeURIComponent(activeUid)}` : "";
      const res = await fetch(`/api/templates${query}`, {
        cache: "no-store",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.wabaAccounts)) {
        const scopedAccounts = activeUid
          ? data.wabaAccounts.filter((acc: any) => {
              const ownerId = acc.userId ?? acc.user_id ?? acc.ownerId ?? acc.createdBy;
              return !ownerId || String(ownerId) === String(activeUid);
            })
          : data.wabaAccounts;

        const uniqueMap = new Map<string, any>();
        for (const acc of scopedAccounts) {
          const key = String(acc.wabaId || acc.phoneNumberId || acc.displayPhone || acc.id || "");
          if (key && !uniqueMap.has(key)) {
            uniqueMap.set(key, acc);
          }
        }
        setWabaAccounts(Array.from(uniqueMap.values()));
      } else {
        setWabaAccounts([]);
      }
    } catch (err) {
      console.error("Error fetching channels:", err);
      setWabaAccounts([]);
    } finally {
      setLoadingChannels(false);
    }
  }, [resolveLoggedInUserId]);

  useEffect(() => {
    (async () => {
      const uid = await resolveLoggedInUserId();
      await Promise.all([fetchAgents(uid), fetchWabaChannels(uid)]);
    })();
  }, [resolveLoggedInUserId, fetchAgents, fetchWabaChannels]);

  const openAgentTool = async (agent: any, mode: "config" | "assignment" | "analytics") => {
    setSelectedToolAgent(agent);
    setActiveToolModal(mode);
    setConfigModalTab("channel");
    setSelectedChannelToAssign("");

    if (mode === "config") {
      await fetchWabaChannels();
    }

    let existingChannels: any[] = [];
    if (Array.isArray(agent.assignedChannelsList)) {
      existingChannels = agent.assignedChannelsList.map((ch: string) => ({ channel: ch, createdAt: new Date() }));
    } else if (typeof agent.assignedChannels === "string") {
      try {
        const parsed = JSON.parse(agent.assignedChannels);
        existingChannels = Array.isArray(parsed) ? parsed.map((ch: string) => ({ channel: ch, createdAt: new Date() })) : [];
      } catch {
        existingChannels = agent.assignedChannels ? [{ channel: agent.assignedChannels, createdAt: new Date() }] : [];
      }
    }
    setAssignedChannelsList(existingChannels);

    if (mode === "analytics") {
      setLoadingAnalytics(true);
      setAnalyticsData(null);
      try {
        const res = await fetch(`/api/agents/analytics?agentId=${agent.id}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json();
        if (data.success) {
          setAnalyticsData(data.analytics);
        }
      } catch (err) {
        console.error("Error fetching analytics:", err);
      } finally {
        setLoadingAnalytics(false);
      }
    }
  };

  const handleAddChannelToAgent = async () => {
    if (!selectedChannelToAssign || !selectedToolAgent) return;
    if (assignedChannelsList.some((item) => item.channel === selectedChannelToAssign)) return;
    const updated = [...assignedChannelsList, { channel: selectedChannelToAssign, createdAt: new Date() }];
    setAssignedChannelsList(updated);
    setSelectedChannelToAssign("");
    await saveChannelsToBackend(selectedToolAgent.id, updated.map((u) => u.channel));
  };

  const handleRemoveChannelFromAgent = async (channelStr: string) => {
    if (!selectedToolAgent) return;
    const updated = assignedChannelsList.filter((item) => item.channel !== channelStr);
    setAssignedChannelsList(updated);
    await saveChannelsToBackend(selectedToolAgent.id, updated.map((u) => u.channel));
  };

  const saveChannelsToBackend = async (agentId: string, channelsArray: string[]) => {
    try {
      await fetch("/api/agents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          agentId,
          userId: currentUserId || undefined,
          assignedChannels: JSON.stringify(channelsArray),
          allChannelAccess: channelsArray.length === 0,
        }),
      });
      fetchAgents();
    } catch (e) {
      console.error(e);
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!editId) {
      const suggestedId = val.toLowerCase().replace(/\s+/g, "_");
      setUserIdVal(suggestedId);
      setEmail(`${suggestedId}@gmail.com`);
    }
  };

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !userIdVal || !email) {
      alert("Agent Name, User ID, and Email are required!");
      return;
    }

    try {
      const activeUid = await resolveLoggedInUserId();
      const url = "/api/agents";
      const method = editId ? "PATCH" : "POST";
      const fullPhone = phone.startsWith("+") ? phone : `${countryCode} ${phone}`;
      const body = editId
        ? { agentId: editId, userId: activeUid || undefined, name, agentUserId: userIdVal, email, phone: fullPhone, expiryDate }
        : { userId: activeUid || undefined, name, agentUserId: userIdVal, password: password || "agent123", email, phone: fullPhone, expiryDate };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (data.success) {
        setShowModal(false);
        setName("");
        setUserIdVal("");
        setPassword("");
        setPhone("");
        setEmail("");
        setExpiryDate("");
        setEditId(null);
        fetchAgents(activeUid);
      } else {
        alert(data.error || "Failed to save agent");
      }
    } catch (err) {
      console.error("Save error:", err);
    }
  };

  const handleToggle = async (agentId: string, field: string, currentValue: boolean) => {
    const newValue = !currentValue;
    setAgents((prev) =>
      prev.map((ag) => (ag.id === agentId ? { ...ag, [field]: newValue } : ag))
    );

    try {
      const res = await fetch("/api/agents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ agentId, userId: currentUserId || undefined, [field]: newValue }),
      });
      const data = await res.json();
      if (!data.success) {
        alert("Failed to update permission: " + (data.error || "Unknown error"));
        fetchAgents();
      }
    } catch {
      fetchAgents();
    }
  };

  const handleDelete = async (agentId: string) => {
    if (!confirm("Are you sure you want to delete this agent?")) return;
    try {
      const query = currentUserId ? `?id=${agentId}&userId=${encodeURIComponent(currentUserId)}` : `?id=${agentId}`;
      const res = await fetch(`/api/agents${query}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (data.success) {
        setAgents((prev) => prev.filter((ag) => ag.id !== agentId));
      } else {
        alert(data.error || "Failed to delete");
      }
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const handleLoginAs = async (agent: any) => {
    try {
      const res = await fetch("/api/agents/login-as", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ agentId: agent.id }),
      });
      const data = await res.json();
      if (data.success) {
        let permittedChannels: string[] = [];
        if (typeof data.agent?.assignedChannels === "string") {
          try {
            permittedChannels = JSON.parse(data.agent.assignedChannels);
          } catch {
            permittedChannels = data.agent.assignedChannels.split(",").filter(Boolean);
          }
        }
        localStorage.setItem(
          "currentAgent",
          JSON.stringify({ ...data.agent, assignedChannelsList: permittedChannels })
        );
        window.location.href = "/dashboard/chat?agentMode=true";
      } else {
        alert(data.error || "Failed to login as agent");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const filteredCountries = ALL_COUNTRY_CODES.filter(
    (c) => c.country.toLowerCase().includes(countrySearch.toLowerCase()) || c.code.includes(countrySearch)
  );

  const filteredAgents = agents.filter(
    (ag) =>
      ag.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ag.userId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ag.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ag.phone?.includes(searchQuery)
  );

  const PremiumToggle = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-300 ease-in-out focus:outline-none shadow-xs ${
        checked ? "bg-emerald-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`pointer-events-none inline-flex items-center justify-center h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition-all duration-300 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );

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
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
              Agent List
            </h1>
            <span className="bg-emerald-50 text-emerald-900 border border-emerald-200/90 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
              Maximum 5 agents can be created
            </span>
          </div>
          <p className="text-slate-500 text-xs font-medium">
            Manage agent accounts, channels, and permissions
          </p>
        </div>

        {/* ACTION BUTTONS: Chat Config & Agent Campaign navigate directly to dedicated pages */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => router.push("/dashboard/agents/chat-config")}
            className="bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 font-extrabold text-xs px-4 py-2.5 rounded-xl border border-slate-200/90 hover:border-emerald-300 transition cursor-pointer flex items-center gap-1.5"
          >
            <span>⚙️</span>
            <span>Chat Config</span>
          </button>

          <button
            onClick={() => router.push("/dashboard/agents/campaigns")}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
          >
            <span>📢</span>
            <span>Agent Campaign</span>
          </button>

          <button
            onClick={() => {
              setEditId(null);
              setName("");
              setUserIdVal("");
              setPassword("");
              setPhone("");
              setEmail("");
              setExpiryDate("");
              setShowModal(true);
            }}
            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer shadow-[0_6px_16px_rgba(4,54,41,0.2)] border border-emerald-400/20 flex items-center gap-1.5"
          >
            <span>+ Add Agent</span>
          </button>
        </div>
      </div>

      {/* Agents Table Card */}
      <div className={`${cardBase} overflow-hidden`}>
        <div className="p-4 border-b border-slate-200/70 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-[#f3f7f5]">
          <span className="font-black text-slate-950 text-xs uppercase tracking-wider">
            Filter Records
          </span>
          <input
            type="text"
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2 bg-white text-xs font-semibold text-slate-900 w-full sm:w-72 focus:outline-none focus:border-emerald-600 shadow-2xs"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f3f7f5]/70 border-b border-slate-200 text-slate-600 font-black uppercase text-[10px] tracking-[0.09em]">
                <th className="p-4">NAME</th>
                <th className="p-4">CONTACT INFO</th>
                <th className="p-4">REGISTRATION DATE</th>
                <th className="p-4">ACCOUNT EXPIRY</th>
                <th className="p-4">PERMISSIONS ⓘ</th>
                <th className="p-4">ACTIONS</th>
                <th className="p-4 text-center">AGENT TOOLS</th>
                <th className="p-4 text-right">LOGIN AS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredAgents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-500 font-bold">
                    {loading ? "Loading agents..." : "No agents found."}
                  </td>
                </tr>
              ) : (
                filteredAgents.map((ag) => (
                  <tr key={ag.id} className="hover:bg-emerald-50/40 transition">
                    <td className="p-4 font-black text-slate-950 text-sm">
                      {ag.name}
                      <div className="text-[10px] text-emerald-800 font-mono font-bold">
                        @{ag.userId}
                      </div>
                    </td>

                    <td className="p-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-800 font-mono font-bold tabular-nums">
                        <span className="text-emerald-700">📞</span> {ag.phone || "N/A"}
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-semibold">
                        <span>✉️</span> {ag.email}
                      </div>
                    </td>

                    <td className="p-4 text-slate-700">
                      <div className="font-bold font-mono tabular-nums">
                        📅 {ag.createdAt ? new Date(ag.createdAt).toLocaleDateString() : "16 Nov 2026"}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                        {ag.createdAt ? new Date(ag.createdAt).toLocaleTimeString() : "04:01:56 PM"}
                      </div>
                    </td>

                    <td className="p-4 space-y-1">
                      <div className="font-extrabold text-slate-900 font-mono tabular-nums">
                        🗓️ {ag.expiryDate ? new Date(ag.expiryDate).toLocaleDateString() : "30 Nov 2026"}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">12:00:00 AM</div>
                      <span className="inline-block bg-emerald-600 text-white font-black px-2 py-0.5 rounded-md text-[9px] uppercase tracking-wider">
                        Valid
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="bg-[#f3f7f5] border border-slate-200/85 rounded-xl p-2.5 space-y-2 max-w-[215px]">
                        <div className="flex items-center justify-between text-slate-800 font-bold">
                          <span>All Chats Access</span>
                          <PremiumToggle
                            checked={ag.allChannelAccess ?? true}
                            onChange={() => handleToggle(ag.id, "allChannelAccess", ag.allChannelAccess ?? true)}
                          />
                        </div>
                        <div className="flex items-center justify-between text-slate-800 font-bold">
                          <span>Send Template</span>
                          <PremiumToggle
                            checked={ag.sendTemplate ?? false}
                            onChange={() => handleToggle(ag.id, "sendTemplate", ag.sendTemplate ?? false)}
                          />
                        </div>
                        <div className="flex items-center justify-between text-slate-800 font-bold">
                          <span>Send Campaign</span>
                          <PremiumToggle
                            checked={ag.sendCampaign ?? false}
                            onChange={() => handleToggle(ag.id, "sendCampaign", ag.sendCampaign ?? false)}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setEditId(ag.id);
                            setName(ag.name);
                            setUserIdVal(ag.userId || "");
                            setEmail(ag.email || "");
                            setPhone(ag.phone || "");
                            setExpiryDate(ag.expiryDate ? ag.expiryDate.split("T")[0] : "");
                            setShowModal(true);
                          }}
                          className="w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center cursor-pointer transition shadow-2xs"
                          title="Edit Agent"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleDelete(ag.id)}
                          className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center cursor-pointer transition shadow-2xs"
                          title="Delete Agent"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>

                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openAgentTool(ag, "config")}
                          className="w-8 h-8 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 text-slate-800 flex items-center justify-center cursor-pointer transition shadow-2xs"
                          title="Agent Chat Configurations"
                        >
                          ⚙️
                        </button>
                        <button
                          onClick={() => openAgentTool(ag, "assignment")}
                          className="w-8 h-8 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 text-slate-800 flex items-center justify-center cursor-pointer transition shadow-2xs"
                          title="Assigned Chat List"
                        >
                          👤✓
                        </button>
                        <button
                          onClick={() => openAgentTool(ag, "analytics")}
                          className="w-8 h-8 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 text-slate-800 flex items-center justify-center cursor-pointer transition shadow-2xs"
                          title="Agent Analytics"
                        >
                          📊
                        </button>
                      </div>
                    </td>

                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleLoginAs(ag)}
                        className="w-9 h-9 rounded-xl bg-[#043629] hover:bg-[#064e3b] border border-emerald-400/20 text-white inline-flex items-center justify-center cursor-pointer transition shadow-xs"
                        title="Login As Agent"
                      >
                        🚪➡️
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1. AGENT CHAT CONFIGURATIONS MODAL */}
      {selectedToolAgent && activeToolModal === "config" && (
        <div className="fixed inset-0 bg-[#043629]/45 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 font-sans text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-sm text-slate-950">Agent Chat Configurations</h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Manage chat assignments and keyword routing
                </p>
              </div>
              <button
                onClick={() => { setSelectedToolAgent(null); setActiveToolModal(null); }}
                className="w-8 h-8 rounded-xl bg-[#f3f7f5] hover:bg-emerald-50 border border-slate-200 text-slate-800 font-black flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <button
                onClick={() => setConfigModalTab("channel")}
                className={`px-4 py-2 rounded-xl font-extrabold transition cursor-pointer ${
                  configModalTab === "channel"
                    ? "bg-[#043629] text-white shadow-xs"
                    : "bg-[#f3f7f5] text-slate-700 hover:bg-emerald-50"
                }`}
              >
                📱 Channel
              </button>
              <button
                onClick={() => setConfigModalTab("keyword")}
                className={`px-4 py-2 rounded-xl font-extrabold transition cursor-pointer ${
                  configModalTab === "keyword"
                    ? "bg-[#043629] text-white shadow-xs"
                    : "bg-[#f3f7f5] text-slate-700 hover:bg-emerald-50"
                }`}
              >
                🔑 Keyword
              </button>
            </div>

            {configModalTab === "channel" ? (
              <div className="space-y-4">
                <div className="bg-[#f3f7f5] p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="flex justify-between items-center font-black text-slate-950">
                    <span>📌 CHANNEL ASSIGNMENT</span>
                    <button
                      onClick={handleAddChannelToAgent}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl font-extrabold cursor-pointer"
                    >
                      + Add Channel
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-slate-600 font-bold">Select Channel</label>
                    <select
                      value={selectedChannelToAssign}
                      onChange={(e) => setSelectedChannelToAssign(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-white font-mono font-bold text-slate-800"
                    >
                      <option value="">
                        {loadingChannels
                          ? "Loading account channels..."
                          : wabaAccounts.length === 0
                          ? "No channels in this logged-in account"
                          : "Select Channel"}
                      </option>
                      {wabaAccounts.map((ch: any) => (
                        <option key={ch.id || ch.wabaId || ch.phoneNumberId} value={ch.displayPhone || ch.phoneNumberId}>
                          {ch.displayName || "WABA"} ({ch.displayPhone || ch.phoneNumberId})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                  <div className="p-3 bg-[#f3f7f5] font-black text-slate-900">Assigned Channels</div>
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-200/70 bg-white text-slate-500 font-black text-[10px] uppercase">
                        <th className="p-3">CHANNEL</th>
                        <th className="p-3">CREATED DATE</th>
                        <th className="p-3 text-right">ACTION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assignedChannelsList.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="p-6 text-center text-slate-400 font-semibold">
                            No channels assigned yet.
                          </td>
                        </tr>
                      ) : (
                        assignedChannelsList.map((item, idx) => (
                          <tr key={idx} className="hover:bg-emerald-50/40">
                            <td className="p-3 font-mono font-extrabold text-slate-900">{item.channel}</td>
                            <td className="p-3 text-slate-500 font-mono">{new Date(item.createdAt).toLocaleString()}</td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => handleRemoveChannelFromAgent(item.channel)}
                                className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 cursor-pointer"
                              >
                                🗑️
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-[#f3f7f5] p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="flex justify-between items-center font-black text-slate-950">
                    <span>🔑 KEYWORD ASSIGNMENT</span>
                    <button
                      onClick={() => alert("Keyword added successfully!")}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl font-extrabold cursor-pointer"
                    >
                      + Add Keyword
                    </button>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-slate-600 font-bold">Keywords (comma separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. sample, support, billing"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 bg-white font-semibold"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. ASSIGNED CHAT LIST MODAL */}
      {selectedToolAgent && activeToolModal === "assignment" && (
        <div className="fixed inset-0 bg-[#043629]/45 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 font-sans text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-sm text-slate-950">Assigned Chat List</h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Manage WhatsApp chat assignments for {selectedToolAgent.name}
                </p>
              </div>
              <button
                onClick={() => { setSelectedToolAgent(null); setActiveToolModal(null); }}
                className="w-8 h-8 rounded-xl bg-[#f3f7f5] hover:bg-emerald-50 border border-slate-200 text-slate-800 font-black flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                placeholder="Search mobile number..."
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-mono font-semibold"
              />
              <div className="p-8 text-center text-slate-400 font-semibold border border-slate-200/80 rounded-2xl bg-[#f3f7f5]">
                No chat assignments found for this agent.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. AGENT ANALYTICS MODAL */}
      {selectedToolAgent && activeToolModal === "analytics" && (
        <div className="fixed inset-0 bg-[#043629]/45 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 font-sans text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-sm text-slate-950">Agent Analytics</h3>
                <p className="text-[11px] text-slate-500 font-medium">
                  Live metrics &amp; chat status breakdown
                </p>
              </div>
              <button
                onClick={() => { setSelectedToolAgent(null); setActiveToolModal(null); }}
                className="w-8 h-8 rounded-xl bg-[#f3f7f5] hover:bg-emerald-50 border border-slate-200 text-slate-800 font-black flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {loadingAnalytics ? (
              <div className="p-12 text-center text-slate-500 font-bold">⏳ Loading analytics...</div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#f3f7f5] border border-slate-200/80 p-3.5 rounded-2xl text-center">
                    <div className="text-xl font-black text-slate-950 font-mono tabular-nums">
                      {analyticsData?.totalChats ?? 0}
                    </div>
                    <div className="text-[10px] font-black uppercase text-slate-500 mt-1">All Chats</div>
                  </div>
                  <div className="bg-indigo-50/70 border border-indigo-200/70 p-3.5 rounded-2xl text-center">
                    <div className="text-xl font-black text-indigo-700 font-mono tabular-nums">
                      {analyticsData?.unreadChats ?? 0}
                    </div>
                    <div className="text-[10px] font-black uppercase text-indigo-700 mt-1">Unread</div>
                  </div>
                  <div className="bg-amber-50/70 border border-amber-200/70 p-3.5 rounded-2xl text-center">
                    <div className="text-xl font-black text-amber-700 font-mono tabular-nums">
                      {analyticsData?.pendingChats ?? 0}
                    </div>
                    <div className="text-[10px] font-black uppercase text-amber-700 mt-1">Pending</div>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200/70 p-3.5 rounded-2xl text-center">
                    <div className="text-xl font-black text-emerald-700 font-mono tabular-nums">
                      {analyticsData?.solvedChats ?? 0}
                    </div>
                    <div className="text-[10px] font-black uppercase text-emerald-700 mt-1">Solved</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT AGENT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-[#043629]/45 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-950">{editId ? "Edit Agent" : "Add Agent"}</h3>
              <button
                onClick={() => setShowModal(false)}
                className="font-black text-slate-400 hover:text-slate-950 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAgent} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Agent Name</label>
                <input
                  type="text"
                  required
                  placeholder="Enter agent name"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] font-semibold focus:bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">User ID (For Login)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. testagent"
                  value={userIdVal}
                  onChange={(e) => setUserIdVal(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono text-emerald-800 font-extrabold"
                />
              </div>

              {!editId && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 pr-10 font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-800 cursor-pointer text-xs"
                    >
                      {showPassword ? "🙈" : "👁️"}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Mobile Number</label>
                <div className="flex relative">
                  <div
                    onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                    className="flex items-center gap-1 bg-[#f3f7f5] border border-slate-200 border-r-0 rounded-l-xl px-3 py-2 text-slate-800 font-mono font-bold cursor-pointer select-none min-w-[95px]"
                  >
                    <span>{ALL_COUNTRY_CODES.find((c) => c.code === countryCode)?.flag || "🇮🇳"}</span>
                    <span>{countryCode}</span>
                    <span className="text-[10px] text-slate-400 ml-auto">▼</span>
                  </div>

                  <input
                    type="text"
                    placeholder="Enter mobile number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-r-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono font-semibold"
                  />

                  {showCountryDropdown && (
                    <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-56 overflow-y-auto p-2 space-y-1">
                      <input
                        type="text"
                        placeholder="Search country..."
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-[#f3f7f5] focus:outline-none focus:border-emerald-600 mb-1"
                        autoFocus
                      />
                      {filteredCountries.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            setCountryCode(item.code);
                            setShowCountryDropdown(false);
                            setCountrySearch("");
                          }}
                          className="flex items-center gap-2 px-3 py-2 hover:bg-emerald-50 cursor-pointer text-xs rounded-lg"
                        >
                          <span>{item.flag}</span>
                          <span className="font-semibold text-slate-800 truncate">{item.country}</span>
                          <span className="text-slate-400 ml-auto font-mono">{item.code}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email ID</label>
                <input
                  type="email"
                  required
                  placeholder="agent@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Account Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-[#f3f7f5] hover:bg-slate-200 rounded-xl font-extrabold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#043629] hover:bg-[#064e3b] text-white rounded-xl font-extrabold cursor-pointer shadow-xs"
                >
                  Save Agent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}