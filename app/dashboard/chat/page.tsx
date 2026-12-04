"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  MessageSquare,
  History,
  Bot,
  Send,
  Paperclip,
  MapPin,
  FileText,
  Clock,
  CheckCheck,
  Check,
  AlertCircle,
  Search,
  BarChart3,
  Plus,
  Trash2,
  Sparkles,
  UserCheck,
  RefreshCw,
} from "lucide-react";

type TopModuleTab = "LIVE_CHAT" | "HISTORY" | "AI_CHAT";
type SubFilterTab = "ALL" | "OPEN" | "UNREAD" | "CLOSED" | "QUOTA_1000_PLUS";

interface ChatSessionItem {
  id: string;
  userId: string;
  phoneNumberId?: string | null;
  wabaId?: string | null;
  customerPhone: string;
  customerName?: string | null;
  channel: string;
  status: string;
  assignedTo?: string | null;
  isBotActive: boolean;
  aiHandled?: boolean;
  unreadCount: number;
  isOverMonthlyQuota: boolean;
  lastMessage?: string | null;
  lastMessageAt: string;
  lastCustomerMessageAt?: string | null;
  windowExpiresAt?: string | null;
  isWindowOpen?: boolean;
  remainingMs?: number;
  isExpired?: boolean;
  isLiveActive?: boolean;
}

interface ChatMessageItem {
  id: string;
  chatSessionId: string;
  direction?: string;
  senderType: string;
  senderName?: string | null;
  messageBody: string;
  messageType: string;
  mediaUrl?: string | null;
  fileUrl?: string | null;
  url?: string | null;
  attachmentUrl?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  locationAddress?: string | null;
  templateName?: string | null;
  messageCategory?: string;
  cost?: number;
  status: string;
  wabaMessageId?: string | null;
  createdAt: string;
}

interface ApprovedTemplateItem {
  id: string;
  name: string;
  language: string;
  category: string;
  bodyText: string;
  headerText?: string | null;
  footerText?: string | null;
}

interface QuotaSummary {
  monthKey: string;
  freeLimit: number;
  serviceRepliesUsed: number;
  freeRemaining: number;
  paidServiceCount: number;
  inboundFreeCount: number;
  serviceCost: number;
  templateCampaignCost: number;
  totalEstimatedCost: number;
  counts: {
    liveActive: number;
    historyTotal: number;
    unread: number;
    closed: number;
    quota1000Plus: number;
  };
}

interface KnowledgeDoc {
  id: string;
  title: string;
  category: string;
  content: string;
  isActive: boolean;
}

interface AiLogItem {
  id: string;
  customerPhone: string;
  customerMsg: string;
  aiReply: string;
  provider: string;
  model: string;
  handoffToHuman: boolean;
  createdAt: string;
}

function getResolvedMediaUrl(m: ChatMessageItem): string | null {
  const raw =
    m.mediaUrl || m.fileUrl || m.url || m.attachmentUrl || "";
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `/${trimmed.replace(/^\/+/, "")}`;
}

function inferMediaKind(m: ChatMessageItem, resolvedUrl: string | null) {
  const type = String(m.messageType || "").toLowerCase();
  const mime = String(m.mimeType || "").toLowerCase();
  const fileName = String(m.fileName || resolvedUrl || "").toLowerCase();

  if (
    type === "image" ||
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(fileName)
  ) {
    return "image";
  }
  if (
    type === "video" ||
    mime.startsWith("video/") ||
    /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(fileName)
  ) {
    return "video";
  }
  if (
    type === "audio" ||
    mime.startsWith("audio/") ||
    /\.(ogg|mp3|wav|m4a|aac)(\?|$)/i.test(fileName)
  ) {
    return "audio";
  }
  if (type === "document" || Boolean(resolvedUrl)) {
    return "document";
  }
  return "none";
}

function formatCountdown(
  targetIso?: string | null,
  fallbackLastIso?: string | null,
  nowMs = 0
) {
  if (!nowMs) {
    return { text: "24h 00m 00s", expired: false };
  }

  const baseTime = targetIso
    ? new Date(targetIso).getTime()
    : fallbackLastIso
    ? new Date(fallbackLastIso).getTime() + 24 * 60 * 60 * 1000
    : 0;

  if (!baseTime || Number.isNaN(baseTime)) {
    return { text: "00h 00m 00s", expired: true };
  }

  const diff = baseTime - nowMs;
  if (diff <= 0) {
    return { text: "Expired (24h)", expired: true };
  }

  const totalSec = Math.floor(diff / 1000);
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  return { text: `${hrs}h ${mins}m ${secs}s`, expired: false };
}

function DeliveryTicks({ status }: { status?: string }) {
  const st = String(status || "").toUpperCase();
  if (st === "READ") {
    return <CheckCheck className="w-3.5 h-3.5 text-sky-500 inline-block" />;
  }
  if (st === "DELIVERED") {
    return <CheckCheck className="w-3.5 h-3.5 text-slate-500 inline-block" />;
  }
  if (st === "FAILED") {
    return <AlertCircle className="w-3.5 h-3.5 text-red-500 inline-block" />;
  }
  return <Check className="w-3.5 h-3.5 text-slate-400 inline-block" />;
}

export default function ChatsPage() {
  const [activeModule, setActiveModule] = useState<TopModuleTab>("LIVE_CHAT");
  const [subFilter, setSubFilter] = useState<SubFilterTab>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [nowTick, setNowTick] = useState<number>(0);

  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [approvedTemplates, setApprovedTemplates] = useState<
    ApprovedTemplateItem[]
  >([]);
  const [quotaSummary, setQuotaSummary] = useState<QuotaSummary | null>(null);
  const [showCostReport, setShowCostReport] = useState(false);

  const [loadingSessions, setLoadingSessions] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Composer state
  const [replyText, setReplyText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showLocationBox, setShowLocationBox] = useState(false);
  const [locLat, setLocLat] = useState("");
  const [locLng, setLocLng] = useState("");
  const [locName, setLocName] = useState("");
  const [locAddress, setLocAddress] = useState("");

  // Template sender state (for 24h expired / history / re-engagement)
  const [selectedTemplateName, setSelectedTemplateName] = useState("");
  const [templateVarInputs, setTemplateVarInputs] = useState("");

  // AI Chat tab state
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiProvider, setAiProvider] = useState("OPENAI");
  const [aiModel, setAiModel] = useState("gpt-4o-mini");
  const [aiApiKey, setAiApiKey] = useState("");
  const [aiSystemPrompt, setAiSystemPrompt] = useState(
    "You are a helpful WhatsApp business assistant. Reply concisely and accurately using the provided knowledge base. If customer asks for human agent or complaint, mark handoff."
  );
  const [handoffKeywords, setHandoffKeywords] = useState(
    "agent, human, executive, complaint, call"
  );
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDoc[]>([]);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("FAQ");
  const [docContent, setDocContent] = useState("");
  const [aiLogs, setAiLogs] = useState<AiLogItem[]>([]);
  const [aiTestInput, setAiTestInput] = useState("");
  const [aiTestReply, setAiTestReply] = useState("");
  const [savingAi, setSavingAi] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Sync active tab with URL query (?tab=live | ?tab=history | ?tab=ai) and sidebar click events
  useEffect(() => {
    const mapTab = (raw?: string | null): TopModuleTab | null => {
      const val = String(raw || "").toUpperCase();
      if (val === "HISTORY") return "HISTORY";
      if (val === "AI" || val === "AI_CHAT") return "AI_CHAT";
      if (val === "LIVE" || val === "LIVE_CHAT") return "LIVE_CHAT";
      return null;
    };

    const applyQueryTab = () => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const nextTab = mapTab(params.get("tab"));
      if (nextTab) {
        setActiveModule(nextTab);
      }
    };

    const onCustomTab = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      const nextTab = mapTab(detail);
      if (nextTab) {
        setActiveModule(nextTab);
      }
    };

    applyQueryTab();
    window.addEventListener("popstate", applyQueryTab);
    window.addEventListener("waba-chat-tab", onCustomTab);

    return () => {
      window.removeEventListener("popstate", applyQueryTab);
      window.removeEventListener("waba-chat-tab", onCustomTab);
    };
  }, []);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  const fetchSessions = async (silent = false) => {
    try {
      if (!silent) setLoadingSessions(true);
      const viewParam = activeModule === "HISTORY" ? "HISTORY" : "LIVE";
      const params = new URLSearchParams({
        view: viewParam,
        filter: subFilter,
        search: searchQuery,
      });

      const res = await fetch(`/api/chat/sessions?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data.success) {
        setSessions(data.sessions || []);
        if (data.quotaSummary) setQuotaSummary(data.quotaSummary);
        if (!selectedSessionId && data.sessions?.length > 0) {
          setSelectedSessionId(data.sessions[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to fetch sessions:", e);
    } finally {
      if (!silent) setLoadingSessions(false);
    }
  };

  const fetchMessages = async (sessionId: string, silent = false) => {
    if (!sessionId) return;
    try {
      if (!silent) setLoadingMessages(true);
      const res = await fetch(
        `/api/chat/messages?sessionId=${encodeURIComponent(sessionId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages || []);
        setApprovedTemplates(data.approvedTemplates || []);
        if (!selectedTemplateName && data.approvedTemplates?.length > 0) {
          setSelectedTemplateName(data.approvedTemplates[0].name);
        }
      }
    } catch (e) {
      console.error("Failed to fetch messages:", e);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  const fetchAiModuleData = async () => {
    try {
      const res = await fetch("/api/chat/ai", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        if (typeof data.aiEnabled === "boolean") setAiEnabled(data.aiEnabled);
        if (data.aiProvider) setAiProvider(data.aiProvider);
        if (data.aiModel) setAiModel(data.aiModel);
        if (data.aiSystemPrompt) setAiSystemPrompt(data.aiSystemPrompt);
        if (data.handoffKeywords) setHandoffKeywords(data.handoffKeywords);
        setKnowledgeDocs(data.knowledgeDocs || []);
        setAiLogs(data.aiLogs || []);
      }
    } catch {
      // Ignore network error during initial load
    }
  };

  useEffect(() => {
    if (activeModule === "AI_CHAT") {
      fetchAiModuleData();
    } else {
      fetchSessions();
    }
  }, [activeModule, subFilter]);

  useEffect(() => {
    if (selectedSessionId && activeModule !== "AI_CHAT") {
      fetchMessages(selectedSessionId);
    }
  }, [selectedSessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const currentWindow = useMemo(() => {
    if (!selectedSession) return { text: "00h 00m 00s", expired: true };
    return formatCountdown(
      selectedSession.windowExpiresAt,
      selectedSession.lastCustomerMessageAt || selectedSession.lastMessageAt,
      nowTick
    );
  }, [selectedSession, nowTick]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedSession) return;
    setFeedbackError(null);

    const isExpired = currentWindow.expired;

    try {
      setSending(true);
      const formData = new FormData();
      formData.append("sessionId", selectedSession.id);

      if (isExpired || activeModule === "HISTORY") {
        if (!selectedTemplateName) {
          setFeedbackError(
            "24-hour window expired. Please select a Meta APPROVED template."
          );
          setSending(false);
          return;
        }
        formData.append("messageType", "template");
        formData.append("messageBody", selectedTemplateName);
        if (templateVarInputs.trim()) {
          const vars = templateVarInputs
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
          formData.append("templateVars", JSON.stringify(vars));
        }
      } else if (showLocationBox) {
        if (!locLat.trim() || !locLng.trim()) {
          setFeedbackError("Please enter both Latitude and Longitude.");
          setSending(false);
          return;
        }
        formData.append("messageType", "location");
        formData.append("latitude", locLat.trim());
        formData.append("longitude", locLng.trim());
        if (locName.trim()) formData.append("locationName", locName.trim());
        if (locAddress.trim())
          formData.append("locationAddress", locAddress.trim());
        if (replyText.trim()) formData.append("messageBody", replyText.trim());
      } else if (selectedFile) {
        formData.append("messageType", "media");
        formData.append("mediaFile", selectedFile);
        if (replyText.trim()) formData.append("messageBody", replyText.trim());
      } else {
        if (!replyText.trim()) {
          setFeedbackError("Please type a message.");
          setSending(false);
          return;
        }
        formData.append("messageType", "text");
        formData.append("messageBody", replyText.trim());
      }

      const res = await fetch("/api/chat/send", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!data.success) {
        setFeedbackError(data.error || "Failed to send message");
      } else {
        setReplyText("");
        setSelectedFile(null);
        setShowLocationBox(false);
        setLocLat("");
        setLocLng("");
        setLocName("");
        setLocAddress("");
        setTemplateVarInputs("");
        await Promise.all([
          fetchMessages(selectedSession.id, true),
          fetchSessions(true),
        ]);
      }
    } catch (err: any) {
      setFeedbackError(err.message || "Error sending message");
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async (nextStatus: "OPEN" | "CLOSED") => {
    if (!selectedSession) return;
    await fetch("/api/chat/sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: selectedSession.id,
        status: nextStatus,
        markRead: true,
      }),
    });
    await fetchSessions(true);
  };

  const handleSaveAiConfig = async () => {
    try {
      setSavingAi(true);
      const res = await fetch("/api/chat/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_CONFIG",
          aiEnabled,
          aiProvider,
          aiModel,
          ...(aiApiKey.trim() ? { aiApiKey: aiApiKey.trim() } : {}),
          aiSystemPrompt,
          handoffKeywords,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAiApiKey("");
        await fetchAiModuleData();
      } else {
        setFeedbackError(data.error || "Failed to save AI settings");
      }
    } catch (e: any) {
      setFeedbackError(e.message);
    } finally {
      setSavingAi(false);
    }
  };

  const handleAddKnowledgeDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docContent.trim()) return;
    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_DOC",
        title: docTitle.trim(),
        category: docCategory,
        content: docContent.trim(),
      }),
    });
    const data = await res.json();
    if (data.success) {
      setDocTitle("");
      setDocContent("");
      await fetchAiModuleData();
    }
  };

  const handleDeleteKnowledgeDoc = async (id: string) => {
    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "DELETE_DOC", docId: id }),
    });
    const data = await res.json();
    if (data.success) await fetchAiModuleData();
  };

  const handleTestAiReply = async () => {
    if (!aiTestInput.trim()) return;
    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TEST_REPLY",
        prompt: aiTestInput.trim(),
      }),
    });
    const data = await res.json();
    if (data.success) {
      setAiTestReply(data.reply || "");
    } else {
      setAiTestReply(data.error || "AI test failed");
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 bg-slate-50 min-h-screen text-slate-900">
      {/* Header + 3 Sub-Options (Live Chat, History, AI Chat) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
            Chats
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            24-hour customer service window • 1,000 free monthly service
            messages • Approved templates • AI auto-reply
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveModule("LIVE_CHAT")}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
              activeModule === "LIVE_CHAT"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Live Chat
            {quotaSummary && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-black/15">
                {quotaSummary.counts.liveActive}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("HISTORY")}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
              activeModule === "HISTORY"
                ? "bg-emerald-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <History className="w-4 h-4" />
            History
            {quotaSummary && (
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-black/15">
                {quotaSummary.counts.historyTotal}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("AI_CHAT")}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
              activeModule === "AI_CHAT"
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Bot className="w-4 h-4" />
            AI Chat
          </button>

          <button
            type="button"
            onClick={() => setShowCostReport((prev) => !prev)}
            className="px-3 py-2 rounded-lg text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 flex items-center gap-1.5"
          >
            <BarChart3 className="w-4 h-4" />
            Quota & Cost Report
          </button>
        </div>
      </div>

      {/* Monthly 1,000 Free Service Quota & Cost Summary Strip */}
      {quotaSummary && (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
            <div className="text-emerald-700 font-medium">
              Monthly Free Service ({quotaSummary.monthKey})
            </div>
            <div className="text-base font-bold text-emerald-950 mt-0.5">
              {quotaSummary.serviceRepliesUsed} / {quotaSummary.freeLimit}
            </div>
            <div className="text-[11px] text-emerald-700">
              Remaining Free: {quotaSummary.freeRemaining}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-600 font-medium">Inbound Messages</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {quotaSummary.inboundFreeCount}
            </div>
            <div className="text-[11px] text-slate-500">Customer-initiated</div>
          </div>

          <div className="p-2.5 rounded-lg bg-orange-50 border border-orange-200">
            <div className="text-orange-700 font-medium">
              1,000+ Paid Service
            </div>
            <div className="text-base font-bold text-orange-950 mt-0.5">
              {quotaSummary.paidServiceCount}
            </div>
            <div className="text-[11px] text-orange-700">
              Over-quota chats: {quotaSummary.counts.quota1000Plus}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
            <div className="text-blue-700 font-medium">
              Service Over-Quota Cost
            </div>
            <div className="text-base font-bold text-blue-950 mt-0.5">
              ₹{quotaSummary.serviceCost.toFixed(4)}
            </div>
            <div className="text-[11px] text-blue-700">
              Template/Campaign: ₹{quotaSummary.templateCampaignCost.toFixed(4)}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200 col-span-2 md:col-span-1">
            <div className="text-purple-700 font-medium">
              Estimated Total Cost
            </div>
            <div className="text-base font-bold text-purple-950 mt-0.5">
              ₹{quotaSummary.totalEstimatedCost.toFixed(4)}
            </div>
            <div className="text-[11px] text-purple-700">Resets monthly</div>
          </div>
        </div>
      )}

      {/* Detailed Cost Report Drawer / Card */}
      {showCostReport && quotaSummary && (
        <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Monthly Service Quota & Message Cost Report ({quotaSummary.monthKey}
              )
            </h2>
            <button
              type="button"
              onClick={() => setShowCostReport(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Allowance / Rule</th>
                  <th className="py-2 pr-4">Used / Count</th>
                  <th className="py-2 pr-4">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 pr-4 font-medium">
                    Service Replies (Free Quota)
                  </td>
                  <td className="py-2 pr-4">1,000 / month free</td>
                  <td className="py-2 pr-4">
                    {Math.min(
                      quotaSummary.serviceRepliesUsed,
                      quotaSummary.freeLimit
                    )}
                  </td>
                  <td className="py-2 pr-4 text-emerald-700 font-semibold">
                    ₹0.0000
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">
                    Service Replies (1,000+ Over Quota)
                  </td>
                  <td className="py-2 pr-4">After 1,000 free messages</td>
                  <td className="py-2 pr-4">{quotaSummary.paidServiceCount}</td>
                  <td className="py-2 pr-4 font-semibold">
                    ₹{quotaSummary.serviceCost.toFixed(4)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium">
                    Templates / Campaigns
                  </td>
                  <td className="py-2 pr-4">Meta Approved Templates</td>
                  <td className="py-2 pr-4">—</td>
                  <td className="py-2 pr-4 font-semibold">
                    ₹{quotaSummary.templateCampaignCost.toFixed(4)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {feedbackError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-2.5 rounded-lg flex items-center justify-between">
          <span>{feedbackError}</span>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="font-semibold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* MODULE 3: AI CHAT (Dedicated Training + Auto-Reply Module) */}
      {activeModule === "AI_CHAT" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    AI Auto-Reply Configuration
                  </h2>
                  <p className="text-xs text-slate-500">
                    When a customer replies, trained AI automatically responds
                    using your knowledge base.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={aiEnabled}
                    onChange={(e) => setAiEnabled(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  <span>
                    {aiEnabled ? "AI Auto-Reply ON" : "AI Auto-Reply OFF"}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    AI Provider
                  </label>
                  <select
                    value={aiProvider}
                    onChange={(e) => setAiProvider(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="OPENAI">OpenAI</option>
                    <option value="GEMINI">Google Gemini</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Model
                  </label>
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2"
                    placeholder="gpt-4o-mini or gemini-2.5-flash"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    API Key (Optional override)
                  </label>
                  <input
                    type="password"
                    value={aiApiKey}
                    onChange={(e) => setAiApiKey(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2"
                    placeholder="Leave blank to keep saved/env key"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-medium text-slate-700 mb-1">
                  System Training Instructions
                </label>
                <textarea
                  rows={3}
                  value={aiSystemPrompt}
                  onChange={(e) => setAiSystemPrompt(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                />
              </div>

              <div className="text-xs">
                <label className="block font-medium text-slate-700 mb-1">
                  Human Agent Handoff Keywords (comma separated)
                </label>
                <input
                  type="text"
                  value={handoffKeywords}
                  onChange={(e) => setHandoffKeywords(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingAi}
                  onClick={handleSaveAiConfig}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingAi ? "Saving..." : "Save AI Configuration"}
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Train AI Knowledge Base (FAQs, Pricing, Policies, Products)
              </h3>
              <form
                onSubmit={handleAddKnowledgeDoc}
                className="space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Topic Title (e.g. Pricing / Support Hours)"
                    className="md:col-span-2 border border-slate-300 rounded-lg px-2.5 py-2"
                  />
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="FAQ">FAQ</option>
                    <option value="PRODUCT">Product / Service</option>
                    <option value="POLICY">Policy</option>
                    <option value="CUSTOM">Custom Notes</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Paste training facts, answers, pricing details, or SOPs here..."
                  className="w-full border border-slate-300 rounded-lg p-2.5"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Training Data
                </button>
              </form>

              <div className="divide-y divide-slate-100 pt-2">
                {knowledgeDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="py-2.5 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {doc.title}{" "}
                        <span className="ml-1.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                          {doc.category}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5 whitespace-pre-line">
                        {doc.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteKnowledgeDoc(doc.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {knowledgeDocs.length === 0 && (
                  <div className="py-4 text-center text-xs text-slate-400">
                    No training documents added yet.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Test AI Reply</h3>
              <input
                type="text"
                value={aiTestInput}
                onChange={(e) => setAiTestInput(e.target.value)}
                placeholder="Ask a sample customer question..."
                className="w-full border border-slate-300 rounded-lg px-2.5 py-2"
              />
              <button
                type="button"
                onClick={handleTestAiReply}
                className="w-full py-2 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                Generate Test Reply
              </button>
              {aiTestReply && (
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950 whitespace-pre-line">
                  {aiTestReply}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                Recent AI Auto-Replies
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {aiLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{log.customerPhone}</span>
                      {log.handoffToHuman && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                          Handoff
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500">
                      Customer: {log.customerMsg}
                    </div>
                    <div className="text-slate-900">AI: {log.aiReply}</div>
                  </div>
                ))}
                {aiLogs.length === 0 && (
                  <div className="py-4 text-center text-slate-400">
                    No AI replies logged yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* MODULE 1 & 2: LIVE CHAT + HISTORY SPLIT VIEW */
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
          <div className="lg:col-span-4 border-r border-slate-200 flex flex-col">
            <div className="p-3 border-b border-slate-200 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") fetchSessions();
                  }}
                  placeholder="Search name, phone or message..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(
                  [
                    { id: "ALL", label: "All" },
                    { id: "OPEN", label: "Open" },
                    { id: "UNREAD", label: "Unread" },
                    { id: "CLOSED", label: "Closed" },
                    { id: "QUOTA_1000_PLUS", label: "1000+ Quota" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full font-medium transition ${
                      subFilter === tab.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => fetchSessions()}
                  className="ml-auto p-1 text-slate-500 hover:text-slate-900"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingSessions ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Loading chats...
                </div>
              ) : sessions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No chats found in{" "}
                  {activeModule === "HISTORY" ? "History" : "Live Chat"}.
                </div>
              ) : (
                sessions.map((s) => {
                  const timer = formatCountdown(
                    s.windowExpiresAt,
                    s.lastCustomerMessageAt || s.lastMessageAt,
                    nowTick
                  );
                  const active = s.id === selectedSessionId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSessionId(s.id)}
                      className={`w-full text-left p-3.5 transition flex flex-col gap-1 ${
                        active ? "bg-emerald-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {s.customerName || s.customerPhone}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            timer.expired
                              ? "bg-red-100 text-red-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {timer.text}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 flex items-center justify-between">
                        <span>{s.customerPhone}</span>
                        <div className="flex items-center gap-1.5">
                          {s.isOverMonthlyQuota && (
                            <span className="px-1.5 py-0.2 rounded bg-orange-100 text-orange-700 text-[10px] font-semibold">
                              1000+
                            </span>
                          )}
                          <span className="text-[10px] uppercase font-medium text-slate-500">
                            {s.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-xs text-slate-600 truncate">
                          {s.lastMessage || "No messages"}
                        </span>
                        {s.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                            {s.unreadCount}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-8 flex flex-col bg-[#efeae2]/40">
            {!selectedSession ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-sm p-6">
                Select a conversation from the left to view messages, media,
                location, or send approved templates.
              </div>
            ) : (
              <>
                <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <span>
                        {selectedSession.customerName ||
                          selectedSession.customerPhone}
                      </span>
                      <span className="text-xs font-normal text-slate-500">
                        ({selectedSession.customerPhone})
                      </span>
                      {selectedSession.isOverMonthlyQuota && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 font-semibold">
                          1000+ Monthly Service
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>Channel: {selectedSession.channel}</span>
                      <span>•</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          currentWindow.expired
                            ? "text-red-600"
                            : "text-emerald-700"
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        24h Window: {currentWindow.text}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    {String(selectedSession.status).toUpperCase() ===
                    "CLOSED" ? (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus("OPEN")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Reopen
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus("CLOSED")}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium hover:bg-slate-200"
                      >
                        Mark Closed
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingMessages ? (
                    <div className="text-center text-xs text-slate-400 py-8">
                      Loading conversation...
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isInbound =
                        String(m.direction || "").toUpperCase() ===
                          "INBOUND" ||
                        String(m.senderType || "").toUpperCase() ===
                          "CUSTOMER";

                      const resolvedMediaUrl = getResolvedMediaUrl(m);
                      const mediaKind = inferMediaKind(m, resolvedMediaUrl);

                      return (
                        <div
                          key={m.id}
                          className={`flex ${
                            isInbound ? "justify-start" : "justify-end"
                          }`}
                        >
                          <div
                            className={`max-w-[78%] rounded-xl px-3.5 py-2.5 shadow-sm text-xs space-y-1.5 ${
                              isInbound
                                ? "bg-white text-slate-900 border border-slate-200"
                                : "bg-emerald-600 text-white"
                            }`}
                          >
                            {!isInbound && m.senderName && (
                              <div className="text-[10px] opacity-80 font-semibold">
                                {m.senderName}
                              </div>
                            )}

                            {mediaKind === "image" && resolvedMediaUrl && (
                              <div className="space-y-1">
                                <img
                                  src={resolvedMediaUrl}
                                  alt={m.fileName || "Image"}
                                  className="max-h-60 rounded-lg object-contain bg-black/10"
                                />
                              </div>
                            )}

                            {mediaKind === "video" && resolvedMediaUrl && (
                              <video
                                src={resolvedMediaUrl}
                                controls
                                className="max-h-60 rounded-lg bg-black"
                              />
                            )}

                            {mediaKind === "audio" && resolvedMediaUrl && (
                              <audio
                                src={resolvedMediaUrl}
                                controls
                                className="max-w-full"
                              />
                            )}

                            {mediaKind === "document" && (
                              <div
                                className={`p-2 rounded-lg flex items-center justify-between gap-2 ${
                                  isInbound ? "bg-slate-100" : "bg-black/15"
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <FileText className="w-4 h-4 shrink-0" />
                                  <span className="truncate font-medium">
                                    {m.fileName || "Document"}
                                  </span>
                                </div>
                                {resolvedMediaUrl && (
                                  <a
                                    href={resolvedMediaUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    download={m.fileName || true}
                                    className="underline text-[11px] shrink-0"
                                  >
                                    Open
                                  </a>
                                )}
                              </div>
                            )}

                            {mediaKind === "none" &&
                              ["image", "video", "audio", "document"].includes(
                                String(m.messageType || "").toLowerCase()
                              ) && (
                                <div
                                  className={`p-2 rounded-lg flex items-center gap-2 ${
                                    isInbound ? "bg-slate-100" : "bg-black/15"
                                  }`}
                                >
                                  <FileText className="w-4 h-4 shrink-0" />
                                  <span className="truncate font-medium">
                                    {m.fileName ||
                                      m.messageBody ||
                                      "Media Attachment"}
                                  </span>
                                </div>
                              )}

                            {m.messageType === "location" &&
                              m.latitude !== null &&
                              m.latitude !== undefined &&
                              m.longitude !== null &&
                              m.longitude !== undefined && (
                                <div
                                  className={`p-2.5 rounded-lg space-y-1 ${
                                    isInbound ? "bg-slate-100" : "bg-black/15"
                                  }`}
                                >
                                  <div className="font-semibold flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5" />
                                    <span>
                                      {m.locationName || "Shared Location"}
                                    </span>
                                  </div>
                                  {m.locationAddress && (
                                    <div className="text-[11px] opacity-90">
                                      {m.locationAddress}
                                    </div>
                                  )}
                                  <div className="text-[10px] opacity-80">
                                    Lat: {m.latitude}, Lng: {m.longitude}
                                  </div>
                                  <a
                                    href={`https://www.google.com/maps?q=${m.latitude},${m.longitude}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-block underline text-[11px] font-medium"
                                  >
                                    View on Google Maps
                                  </a>
                                </div>
                              )}

                            {m.messageBody && (
                              <div className="whitespace-pre-line leading-relaxed">
                                {m.messageBody}
                              </div>
                            )}

                            <div
                              className={`text-[10px] flex items-center justify-end gap-1 ${
                                isInbound ? "text-slate-400" : "text-emerald-100"
                              }`}
                            >
                              <span>
                                {new Date(m.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              {!isInbound && <DeliveryTicks status={m.status} />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <div className="bg-white border-t border-slate-200 p-3 space-y-2.5">
                  {currentWindow.expired || activeModule === "HISTORY" ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2 text-xs">
                      <div className="font-semibold text-amber-900">
                        24-Hour Window Expired — Send a Meta Approved Template to
                        Re-engage
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <select
                          value={selectedTemplateName}
                          onChange={(e) =>
                            setSelectedTemplateName(e.target.value)
                          }
                          className="border border-amber-300 rounded-lg px-2.5 py-2 bg-white"
                        >
                          <option value="">Select APPROVED Template</option>
                          {approvedTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.name}>
                              {tpl.name} ({tpl.language})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={templateVarInputs}
                          onChange={(e) => setTemplateVarInputs(e.target.value)}
                          placeholder="Body variables (comma separated, optional)"
                          className="md:col-span-2 border border-amber-300 rounded-lg px-2.5 py-2 bg-white"
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => handleSendMessage()}
                          className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {sending
                            ? "Sending Template..."
                            : "Send Approved Template"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {showLocationBox && (
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <input
                            type="text"
                            value={locLat}
                            onChange={(e) => setLocLat(e.target.value)}
                            placeholder="Latitude (e.g. 26.8467)"
                            className="border border-slate-300 rounded px-2 py-1.5"
                          />
                          <input
                            type="text"
                            value={locLng}
                            onChange={(e) => setLocLng(e.target.value)}
                            placeholder="Longitude (e.g. 80.9462)"
                            className="border border-slate-300 rounded px-2 py-1.5"
                          />
                          <input
                            type="text"
                            value={locName}
                            onChange={(e) => setLocName(e.target.value)}
                            placeholder="Location Name"
                            className="border border-slate-300 rounded px-2 py-1.5"
                          />
                          <input
                            type="text"
                            value={locAddress}
                            onChange={(e) => setLocAddress(e.target.value)}
                            placeholder="Address (optional)"
                            className="border border-slate-300 rounded px-2 py-1.5"
                          />
                        </div>
                      )}

                      {selectedFile && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                          <span className="truncate font-medium text-emerald-900">
                            Attached: {selectedFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            className="text-red-600 font-semibold ml-2"
                          >
                            Remove
                          </button>
                        </div>
                      )}

                      <form
                        onSubmit={handleSendMessage}
                        className="flex items-center gap-2"
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                          onChange={(e) =>
                            setSelectedFile(e.target.files?.[0] || null)
                          }
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                          title="Attach Image / Video / Document / Audio"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowLocationBox((prev) => !prev)}
                          className={`p-2 rounded-lg ${
                            showLocationBox
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                          title="Share Location"
                        >
                          <MapPin className="w-4 h-4" />
                        </button>

                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Type a message or caption..."
                          className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-xs"
                        />

                        <button
                          type="submit"
                          disabled={sending}
                          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {sending ? "Sending..." : "Send"}
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}