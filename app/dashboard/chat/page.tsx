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
  ExternalLink,
  Phone,
  Mic,
  Square,
  Download,
} from "lucide-react";

type TopModuleTab = "LIVE_CHAT" | "HISTORY" | "AI_CHAT";
type SubFilterTab = "ALL" | "OPEN" | "UNREAD" | "CLOSED" | "QUOTA_1000_PLUS";
type AiReplyMode = "STRICT_TRAINING" | "TRAINING_FIRST";

interface ChannelOption {
  id: string;
  label: string;
  phoneNumberId?: string | null;
  wabaId?: string | null;
  channel?: string;
}

interface ChannelAiConfig {
  aiEnabled: boolean;
  replyMode: AiReplyMode;
  aiProvider: string;
  aiModel: string;
  aiSystemPrompt: string;
  handoffKeywords: string;
}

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
  phoneNumberId?: string | null;
  wabaId?: string | null;
  mediaUrl?: string | null;
  fileUrl?: string | null;
  url?: string | null;
  attachmentUrl?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  locationName?: string | null;
  locationAddress?: string | null;
  locationUrl?: string | null;
  googleMapsUrl?: string | null;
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
  status?: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  userId?: string | null;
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
  channelKey?: string;
  title: string;
  category: string;
  content: string;
  isActive: boolean;
}

interface AiLogItem {
  id: string;
  channelKey?: string;
  customerPhone: string;
  customerMsg: string;
  aiReply: string;
  provider: string;
  model: string;
  handoffToHuman: boolean;
  createdAt: string;
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const DEFAULT_AI_CONFIG: ChannelAiConfig = {
  aiEnabled: true,
  replyMode: "STRICT_TRAINING",
  aiProvider: "OPENAI",
  aiModel: "gpt-4o-mini",
  aiSystemPrompt:
    "Answer strictly using the trained knowledge base for this channel. If the answer is not in the training data, politely ask the customer to connect with a human agent instead of guessing.",
  handoffKeywords: "agent, human, executive, complaint, call, manager",
};

function normalizeId(val?: string | null): string {
  return String(val || "")
    .replace(/^WABA_/i, "")
    .trim();
}

function extractEmbeddedFileName(m: ChatMessageItem): string | null {
  if (m.fileName && String(m.fileName).trim()) {
    return String(m.fileName).trim();
  }
  const body = String(m.messageBody || "").trim();
  const tagMatch = body.match(
    /\[(?:IMAGE|VIDEO|AUDIO|VOICE|DOCUMENT|FILE):\s*([^\]]+)\]/i
  );
  if (tagMatch?.[1]) {
    return tagMatch[1].trim();
  }
  const fileMatch = body.match(
    /([A-Za-z0-9._-]+\.(?:png|jpe?g|gif|webp|bmp|svg|mp4|webm|mov|avi|mkv|mp3|ogg|wav|m4a|aac|opus|pdf|doc|docx|xls|xlsx|csv|txt|zip))/i
  );
  if (fileMatch?.[1]) {
    return fileMatch[1].trim();
  }
  return null;
}

function cleanDisplayCaption(m: ChatMessageItem): string {
  const raw = String(m.messageBody || "").trim();
  if (!raw) return "";
  const withoutTags = raw
    .replace(
      /\[(?:IMAGE|VIDEO|AUDIO|VOICE|DOCUMENT|FILE):\s*[^\]]+\]/gi,
      ""
    )
    .trim();

  if (
    /^\[?media\s*\/\s*interactive\s*message\]?$/i.test(withoutTags) ||
    /^\[?(image|video|audio|voice|document)\]?$/i.test(withoutTags)
  ) {
    return "";
  }
  return withoutTags;
}

function normalizeUrlPath(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `/${trimmed.replace(/^\/+/, "")}`;
}

function getResolvedMediaCandidates(m: ChatMessageItem): string[] {
  const candidates: string[] = [];
  const add = (u?: string | null) => {
    const norm = normalizeUrlPath(u || "");
    if (norm && !candidates.includes(norm)) {
      candidates.push(norm);
    }
  };

  add(m.mediaUrl);
  add(m.fileUrl);
  add(m.url);
  add(m.attachmentUrl);

  const embeddedName = extractEmbeddedFileName(m);
  if (embeddedName) {
    const encoded = encodeURIComponent(embeddedName);
    add(`/uploads/live-chat/${encoded}`);
    add(`/uploads/${encoded}`);
    add(`/api/uploads/${encoded}`);
  }

  for (const c of [...candidates]) {
    const match = c.match(/^\/uploads\/(?:live-chat\/)?([^/?#]+)/i);
    if (match?.[1]) {
      add(`/api/uploads/${match[1]}`);
    }
  }

  if (m.id) {
    add(`/api/chat/media/${encodeURIComponent(m.id)}`);
  }

  return candidates;
}

function inferMediaKind(
  m: ChatMessageItem,
  resolvedUrl: string | null
): "image" | "video" | "audio" | "document" | "none" {
  const type = String(m.messageType || "").toLowerCase();
  const mime = String(m.mimeType || "").toLowerCase();
  const body = String(m.messageBody || "").toLowerCase();
  const targetName = String(
    extractEmbeddedFileName(m) || resolvedUrl || ""
  ).toLowerCase();

  if (
    type === "image" ||
    body.includes("[image:") ||
    mime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(targetName)
  ) {
    return "image";
  }
  if (
    type === "video" ||
    body.includes("[video:") ||
    mime.startsWith("video/") ||
    /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(targetName)
  ) {
    return "video";
  }
  if (
    type === "audio" ||
    type === "voice" ||
    body.includes("[audio:") ||
    body.includes("[voice:") ||
    mime.startsWith("audio/") ||
    /\.(ogg|mp3|wav|m4a|aac|opus)(\?|$)/i.test(targetName)
  ) {
    return "audio";
  }
  if (
    type === "document" ||
    body.includes("[document:") ||
    body.includes("[file:") ||
    Boolean(resolvedUrl)
  ) {
    return "document";
  }
  return "none";
}

function parseCoordsFromMessage(m: ChatMessageItem): {
  lat: number | null;
  lng: number | null;
} {
  const rawLat =
    m.latitude !== null && m.latitude !== undefined
      ? Number(m.latitude)
      : NaN;
  const rawLng =
    m.longitude !== null && m.longitude !== undefined
      ? Number(m.longitude)
      : NaN;

  if (!Number.isNaN(rawLat) && !Number.isNaN(rawLng)) {
    return { lat: rawLat, lng: rawLng };
  }

  const text = `${m.messageBody || ""} ${m.locationUrl || ""} ${
    m.googleMapsUrl || ""
  }`;
  const coordMatch = text.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (coordMatch) {
    const parsedLat = Number(coordMatch[1]);
    const parsedLng = Number(coordMatch[2]);
    if (!Number.isNaN(parsedLat) && !Number.isNaN(parsedLng)) {
      return { lat: parsedLat, lng: parsedLng };
    }
  }

  return { lat: null, lng: null };
}

function getLocationLinks(m: ChatMessageItem): {
  mapsUrl: string | null;
  directionsUrl: string | null;
  lat: number | null;
  lng: number | null;
} {
  const { lat, lng } = parseCoordsFromMessage(m);
  const explicitUrl = String(
    m.googleMapsUrl || m.locationUrl || ""
  ).trim();

  if (lat !== null && lng !== null) {
    const coordsQuery = `${encodeURIComponent(String(lat))},${encodeURIComponent(
      String(lng)
    )}`;
    return {
      lat,
      lng,
      mapsUrl: `https://www.google.com/maps?q=${coordsQuery}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${coordsQuery}`,
    };
  }

  if (explicitUrl.startsWith("http://") || explicitUrl.startsWith("https://")) {
    return {
      lat: null,
      lng: null,
      mapsUrl: explicitUrl,
      directionsUrl: explicitUrl,
    };
  }

  const queryText = String(
    m.locationAddress || m.locationName || m.messageBody || ""
  ).trim();
  if (queryText) {
    const q = encodeURIComponent(queryText);
    return {
      lat: null,
      lng: null,
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${q}`,
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    };
  }

  return { lat: null, lng: null, mapsUrl: null, directionsUrl: null };
}

function isLocationMessage(m: ChatMessageItem): boolean {
  if (String(m.messageType || "").toLowerCase() === "location") return true;
  const { lat, lng } = parseCoordsFromMessage(m);
  if (lat !== null && lng !== null) return true;
  if (m.googleMapsUrl || m.locationUrl || m.locationName || m.locationAddress) {
    return true;
  }
  return /google\.com\/maps|maps\.app\.goo\.gl/i.test(
    String(m.messageBody || "")
  );
}

function resolveLastChatMs(
  session?: ChatSessionItem | null,
  msgs?: ChatMessageItem[]
): number {
  let latestMs = 0;

  if (Array.isArray(msgs) && msgs.length > 0) {
    for (const msg of msgs) {
      const t = new Date(msg?.createdAt || "").getTime();
      if (Number.isFinite(t) && t > latestMs) {
        latestMs = t;
      }
    }
  }

  const sessionCandidates = [
    session?.lastMessageAt,
    session?.lastCustomerMessageAt,
  ];
  for (const raw of sessionCandidates) {
    if (!raw) continue;
    const t = new Date(raw).getTime();
    if (Number.isFinite(t) && t > latestMs) {
      latestMs = t;
    }
  }

  return latestMs;
}

function formatCountdown(
  targetIso?: string | null,
  fallbackLastIso?: string | null,
  nowMs = 0,
  msgs?: ChatMessageItem[]
) {
  if (!nowMs) {
    return { text: "24h 00m 00s", expired: false };
  }

  const lastChatMs = resolveLastChatMs(
    {
      lastMessageAt: fallbackLastIso || "",
      lastCustomerMessageAt: fallbackLastIso,
    } as ChatSessionItem,
    msgs
  );

  const baseTime =
    lastChatMs > 0
      ? lastChatMs + TWENTY_FOUR_HOURS_MS
      : targetIso
      ? new Date(targetIso).getTime()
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
    return <CheckCheck className="w-3.5 h-3.5 text-sky-300 inline-block" />;
  }
  if (st === "DELIVERED") {
    return <CheckCheck className="w-3.5 h-3.5 text-emerald-200 inline-block" />;
  }
  if (st === "FAILED") {
    return <AlertCircle className="w-3.5 h-3.5 text-rose-300 inline-block" />;
  }
  return <Check className="w-3.5 h-3.5 text-emerald-200/80 inline-block" />;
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
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [mediaCandidateIdx, setMediaCandidateIdx] = useState<
    Record<string, number>
  >({});

  const [replyText, setReplyText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showLocationBox, setShowLocationBox] = useState(false);
  const [locLat, setLocLat] = useState("");
  const [locLng, setLocLng] = useState("");
  const [locName, setLocName] = useState("");
  const [locAddress, setLocAddress] = useState("");

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [selectedTemplateName, setSelectedTemplateName] = useState("");
  const [templateVarInputs, setTemplateVarInputs] = useState("");
  const [templateVarList, setTemplateVarList] = useState<string[]>([]);

  const [channels, setChannels] = useState<ChannelOption[]>([]);
  const [selectedChannelKey, setSelectedChannelKey] = useState<string>("");
  const [channelConfigs, setChannelConfigs] = useState<
    Record<string, ChannelAiConfig>
  >({});
  const [aiApiKey, setAiApiKey] = useState("");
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

  const cardBase =
    "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";
  const headingFont = {
    fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  };

  useEffect(() => {
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSec(0);
      return;
    }
    const timer = setInterval(() => {
      setRecordingSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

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

  // Resolve the onboarded number (phoneNumberId / wabaId) from customer's latest reply or session
  const activeRepliedNumberScope = useMemo(() => {
    const inboundMsgs = messages.filter(
      (m) =>
        String(m.direction || "").toUpperCase() === "INBOUND" ||
        String(m.senderType || "").toUpperCase() === "CUSTOMER"
    );
    const lastInbound =
      inboundMsgs.length > 0 ? inboundMsgs[inboundMsgs.length - 1] : null;

    const phoneNumberId =
      String(
        lastInbound?.phoneNumberId || selectedSession?.phoneNumberId || ""
      ).trim() || null;

    const wabaId =
      normalizeId(lastInbound?.wabaId || selectedSession?.wabaId || "") || null;

    const userId = String(selectedSession?.userId || "").trim() || null;

    return { phoneNumberId, wabaId, userId };
  }, [messages, selectedSession]);

  const selectedTemplateObj = useMemo(
    () =>
      approvedTemplates.find((t) => t.name === selectedTemplateName) || null,
    [approvedTemplates, selectedTemplateName]
  );

  const templateVarIndices = useMemo(() => {
    const combined = `${selectedTemplateObj?.headerText || ""} ${
      selectedTemplateObj?.bodyText || ""
    }`;
    const matches = Array.from(combined.matchAll(/\{\{\s*(\d+)\s*\}\}/g));
    const nums = matches
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length === 0) return [];
    const maxNum = Math.max(...nums);
    return Array.from({ length: maxNum }, (_, i) => String(i + 1));
  }, [selectedTemplateObj]);

  useEffect(() => {
    setTemplateVarList(templateVarIndices.map(() => ""));
    setTemplateVarInputs("");
  }, [selectedTemplateName, templateVarIndices.length]);

  const missingTemplateVarsCount = templateVarIndices.filter(
    (_num, idx) => !(templateVarList[idx] || "").trim()
  ).length;

  const renderedTemplatePreview = useMemo(() => {
    const raw = selectedTemplateObj?.bodyText || "";
    if (!raw) return "";
    return raw.replace(/\{\{\s*(\d+)\s*\}\}/g, (_match, numStr) => {
      const idx = Number(numStr) - 1;
      const val = idx >= 0 ? (templateVarList[idx] || "").trim() : "";
      return val || `{{${numStr}}}`;
    });
  }, [selectedTemplateObj, templateVarList]);

  const activeAiConfig: ChannelAiConfig = useMemo(() => {
    if (!selectedChannelKey) return DEFAULT_AI_CONFIG;
    return channelConfigs[selectedChannelKey] || DEFAULT_AI_CONFIG;
  }, [channelConfigs, selectedChannelKey]);

  const updateActiveAiConfig = (patch: Partial<ChannelAiConfig>) => {
    if (!selectedChannelKey) return;
    setChannelConfigs((prev) => ({
      ...prev,
      [selectedChannelKey]: {
        ...(prev[selectedChannelKey] || DEFAULT_AI_CONFIG),
        ...patch,
      },
    }));
  };

  const filteredDocs = useMemo(() => {
    if (!selectedChannelKey) return knowledgeDocs;
    return knowledgeDocs.filter(
      (d) => !d.channelKey || d.channelKey === selectedChannelKey
    );
  }, [knowledgeDocs, selectedChannelKey]);

  const filteredLogs = useMemo(() => {
    if (!selectedChannelKey) return aiLogs;
    return aiLogs.filter(
      (l) => !l.channelKey || l.channelKey === selectedChannelKey
    );
  }, [aiLogs, selectedChannelKey]);

  const fetchScopedApprovedTemplatesForSession = async (
    scope: {
      userId?: string | null;
      wabaId?: string | null;
      phoneNumberId?: string | null;
    },
    fallbackTemplates: ApprovedTemplateItem[] = []
  ): Promise<ApprovedTemplateItem[]> => {
    const onlyApproved = (list: any[]) =>
      (Array.isArray(list) ? list : []).filter(
        (tpl) => String(tpl?.status || "APPROVED").toUpperCase() === "APPROVED"
      );

    try {
      const params = new URLSearchParams({ status: "APPROVED" });
      if (scope.userId) params.set("userId", scope.userId);
      if (scope.wabaId) params.set("wabaId", scope.wabaId);
      if (scope.phoneNumberId) params.set("phoneNumberId", scope.phoneNumberId);

      const res = await fetch(`/api/whatsapp/templates?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        return onlyApproved(fallbackTemplates);
      }

      const data = await res.json();
      const rawList =
        Array.isArray(data?.templates) && data.templates.length > 0
          ? data.templates
          : fallbackTemplates;

      const approvedList = onlyApproved(rawList);
      const targetPhone = String(scope.phoneNumberId || "").trim();
      const targetWaba = normalizeId(scope.wabaId);
      const targetUser = String(scope.userId || "").trim();

      const phoneMatches = targetPhone
        ? approvedList.filter(
            (tpl: any) =>
              tpl?.phoneNumberId &&
              String(tpl.phoneNumberId).trim() === targetPhone
          )
        : [];
      if (phoneMatches.length > 0) return phoneMatches;

      const wabaMatches = targetWaba
        ? approvedList.filter(
            (tpl: any) => tpl?.wabaId && normalizeId(tpl.wabaId) === targetWaba
          )
        : [];
      if (wabaMatches.length > 0) return wabaMatches;

      const accountMatches = targetUser
        ? approvedList.filter(
            (tpl: any) => !tpl?.userId || String(tpl.userId).trim() === targetUser
          )
        : approvedList;

      return accountMatches;
    } catch {
      return onlyApproved(fallbackTemplates);
    }
  };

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
        const list: ChatSessionItem[] = data.sessions || [];
        setSessions(list);
        if (data.quotaSummary) setQuotaSummary(data.quotaSummary);

        if (!selectedSessionId && list.length > 0) {
          setSelectedSessionId(list[0].id);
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
        const loadedMessages: ChatMessageItem[] = data.messages || [];
        setMessages(loadedMessages);
        setMediaCandidateIdx({});

        const sessionFromList =
          sessions.find((s) => s.id === sessionId) || data.session || null;

        const inboundMsgs = loadedMessages.filter(
          (m) =>
            String(m.direction || "").toUpperCase() === "INBOUND" ||
            String(m.senderType || "").toUpperCase() === "CUSTOMER"
        );
        const lastInbound =
          inboundMsgs.length > 0 ? inboundMsgs[inboundMsgs.length - 1] : null;

        const scopedTemplates = await fetchScopedApprovedTemplatesForSession(
          {
            userId: sessionFromList?.userId || null,
            wabaId:
              normalizeId(
                lastInbound?.wabaId || sessionFromList?.wabaId || ""
              ) || null,
            phoneNumberId:
              String(
                lastInbound?.phoneNumberId ||
                  sessionFromList?.phoneNumberId ||
                  ""
              ).trim() || null,
          },
          data.approvedTemplates || []
        );

        setApprovedTemplates(scopedTemplates);
        if (scopedTemplates.length > 0) {
          const stillExists = scopedTemplates.some(
            (t) => t.name === selectedTemplateName
          );
          if (!stillExists) {
            setSelectedTemplateName(scopedTemplates[0].name);
          }
        } else {
          setSelectedTemplateName("");
        }
      }
    } catch (e) {
      console.error("Failed to fetch messages:", e);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  const fetchAiModuleData = async (channelKeyOverride?: string) => {
    try {
      const targetKey = channelKeyOverride ?? selectedChannelKey;
      const url = targetKey
        ? `/api/chat/ai?channelKey=${encodeURIComponent(targetKey)}`
        : "/api/chat/ai";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const fetchedChannels: ChannelOption[] = Array.isArray(data.channels)
          ? data.channels
          : [];
        if (fetchedChannels.length > 0) {
          setChannels(fetchedChannels);
        }

        const resolvedKey =
          targetKey ||
          data.channelKey ||
          fetchedChannels[0]?.id ||
          "DEFAULT_CHANNEL";
        setSelectedChannelKey(resolvedKey);

        const cfg: ChannelAiConfig = {
          aiEnabled:
            typeof data.aiEnabled === "boolean"
              ? data.aiEnabled
              : DEFAULT_AI_CONFIG.aiEnabled,
          replyMode:
            data.replyMode === "TRAINING_FIRST"
              ? "TRAINING_FIRST"
              : "STRICT_TRAINING",
          aiProvider: data.aiProvider || DEFAULT_AI_CONFIG.aiProvider,
          aiModel: data.aiModel || DEFAULT_AI_CONFIG.aiModel,
          aiSystemPrompt:
            data.aiSystemPrompt || DEFAULT_AI_CONFIG.aiSystemPrompt,
          handoffKeywords:
            data.handoffKeywords || DEFAULT_AI_CONFIG.handoffKeywords,
        };

        setChannelConfigs((prev) => ({
          ...prev,
          [resolvedKey]: cfg,
        }));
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
      selectedSession.lastMessageAt || selectedSession.lastCustomerMessageAt,
      nowTick,
      messages
    );
  }, [selectedSession, messages, nowTick]);

  const shouldShowTemplateComposer = useMemo(() => {
    if (!selectedSession) return false;
    return currentWindow.expired;
  }, [selectedSession, currentWindow.expired]);

  const handleToggleRecording = async () => {
    setFeedbackError(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setFeedbackError("Microphone recording is not supported in this browser.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = recorder.mimeType || "audio/webm";
        const ext = mime.includes("ogg")
          ? "ogg"
          : mime.includes("mp4") || mime.includes("m4a")
          ? "m4a"
          : "webm";
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size > 0) {
          const recordedFile = new File(
            [blob],
            `voice-recording-${Date.now()}.${ext}`,
            { type: mime }
          );
          setSelectedFile(recordedFile);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err: any) {
      setFeedbackError(err?.message || "Microphone permission denied.");
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedSession) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);

    const isExpired = currentWindow.expired;
    const targetPhoneNumberId =
      activeRepliedNumberScope.phoneNumberId || selectedSession.phoneNumberId;

    try {
      setSending(true);
      const formData = new FormData();
      formData.append("sessionId", selectedSession.id);
      if (targetPhoneNumberId) {
        formData.append("phoneNumberId", targetPhoneNumberId);
      }
      if (activeRepliedNumberScope.wabaId) {
        formData.append("wabaId", activeRepliedNumberScope.wabaId);
      }

      if (isExpired) {
        if (!selectedTemplateName) {
          setFeedbackError(
            "Last chat is older than 24 hours. Please select a Meta APPROVED template."
          );
          setSending(false);
          return;
        }
        if (missingTemplateVarsCount > 0) {
          setFeedbackError(
            "Please fill all required template variables before sending."
          );
          setSending(false);
          return;
        }
        formData.append("messageType", "template");
        formData.append("messageBody", selectedTemplateName);

        const cleanedVars =
          templateVarIndices.length > 0
            ? templateVarList.map((v) => v.trim())
            : templateVarInputs
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean);

        if (cleanedVars.length > 0) {
          formData.append("templateVars", JSON.stringify(cleanedVars));
        }
      } else if (showLocationBox) {
        if (!locLat.trim() || !locLng.trim()) {
          setFeedbackError("Please enter both Latitude and Longitude.");
          setSending(false);
          return;
        }
        const latNum = locLat.trim();
        const lngNum = locLng.trim();
        const mapsLink = `https://www.google.com/maps?q=${encodeURIComponent(
          latNum
        )},${encodeURIComponent(lngNum)}`;
        formData.append("messageType", "location");
        formData.append("latitude", latNum);
        formData.append("longitude", lngNum);
        formData.append("googleMapsUrl", mapsLink);
        formData.append("locationUrl", mapsLink);
        if (locName.trim()) formData.append("locationName", locName.trim());
        if (locAddress.trim())
          formData.append("locationAddress", locAddress.trim());
        formData.append(
          "messageBody",
          replyText.trim() || locName.trim() || "Shared Location"
        );
      } else if (selectedFile) {
        const fileMime = selectedFile.type || "application/octet-stream";
        const inferredType = fileMime.startsWith("image/")
          ? "image"
          : fileMime.startsWith("video/")
          ? "video"
          : fileMime.startsWith("audio/")
          ? "audio"
          : "document";

        formData.append("messageType", inferredType);
        formData.append("mediaFile", selectedFile);
        formData.append("fileName", selectedFile.name);
        formData.append("mimeType", fileMime);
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
        setTemplateVarList(templateVarIndices.map(() => ""));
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

  const handleSelectChannel = async (key: string) => {
    setSelectedChannelKey(key);
    setAiTestReply("");
    setFeedbackError(null);
    setFeedbackSuccess(null);
    await fetchAiModuleData(key);
  };

  const handleSaveAiConfig = async () => {
    try {
      setSavingAi(true);
      setFeedbackError(null);
      setFeedbackSuccess(null);

      const channelObj = channels.find((c) => c.id === selectedChannelKey);
      const res = await fetch("/api/chat/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_CONFIG",
          channelKey: selectedChannelKey,
          phoneNumberId: channelObj?.phoneNumberId || null,
          wabaId: channelObj?.wabaId || null,
          aiEnabled: activeAiConfig.aiEnabled,
          replyMode: activeAiConfig.replyMode,
          aiProvider: activeAiConfig.aiProvider,
          aiModel: activeAiConfig.aiModel,
          ...(aiApiKey.trim() ? { aiApiKey: aiApiKey.trim() } : {}),
          aiSystemPrompt: activeAiConfig.aiSystemPrompt,
          handoffKeywords: activeAiConfig.handoffKeywords,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAiApiKey("");
        setFeedbackSuccess(
          `Saved AI setup for ${channelObj?.label || selectedChannelKey}.`
        );
        await fetchAiModuleData(selectedChannelKey);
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
    setFeedbackError(null);
    setFeedbackSuccess(null);

    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_DOC",
        channelKey: selectedChannelKey,
        title: docTitle.trim(),
        category: docCategory,
        content: docContent.trim(),
      }),
    });
    const data = await res.json();
    if (data.success) {
      setDocTitle("");
      setDocContent("");
      setFeedbackSuccess("Training data added for selected channel.");
      await fetchAiModuleData(selectedChannelKey);
    } else {
      setFeedbackError(data.error || "Failed to add training data");
    }
  };

  const handleDeleteKnowledgeDoc = async (id: string) => {
    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DELETE_DOC",
        channelKey: selectedChannelKey,
        docId: id,
      }),
    });
    const data = await res.json();
    if (data.success) await fetchAiModuleData(selectedChannelKey);
  };

  const handleTestAiReply = async () => {
    if (!aiTestInput.trim()) return;
    const res = await fetch("/api/chat/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TEST_REPLY",
        channelKey: selectedChannelKey,
        replyMode: activeAiConfig.replyMode,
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
    <div
      className="p-4 md:p-6 space-y-4 bg-[#f3f7f5] min-h-screen text-xs text-slate-900"
      style={headingFont}
    >
      <div className={`${cardBase} p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative overflow-hidden`}>
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
          }}
        />
        <div className="pt-0.5">
          <div className="text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
            Dashboard › Inbox &amp; AI
          </div>
          <h1 className="text-xl font-black text-slate-950 tracking-tight flex items-center gap-2 mt-0.5">
            <MessageSquare className="w-5 h-5 text-emerald-700" />
            Chats
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            24-hour customer service window • 1,000 free monthly service
            messages • Media, Voice &amp; Location • Channel-specific AI
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setActiveModule("LIVE_CHAT")}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
              activeModule === "LIVE_CHAT"
                ? "bg-[#043629] text-white shadow-xs"
                : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Live Chat
            {quotaSummary && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 tabular-nums">
                {quotaSummary.counts.liveActive}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("HISTORY")}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
              activeModule === "HISTORY"
                ? "bg-[#043629] text-white shadow-xs"
                : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
            }`}
          >
            <History className="w-4 h-4" />
            History
            {quotaSummary && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 tabular-nums">
                {quotaSummary.counts.historyTotal}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("AI_CHAT")}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
              activeModule === "AI_CHAT"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
            }`}
          >
            <Bot className="w-4 h-4" />
            AI Chat
          </button>

          <button
            type="button"
            onClick={() => setShowCostReport((prev) => !prev)}
            className="px-3 py-2 rounded-xl text-xs font-extrabold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 flex items-center gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            Quota &amp; Cost Report
          </button>
        </div>
      </div>

      {quotaSummary && (
        <div className={`${cardBase} p-3.5 grid grid-cols-2 md:grid-cols-5 gap-3 text-xs`}>
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80">
            <div className="text-emerald-800 font-bold text-[11px]">
              Monthly Free Service ({quotaSummary.monthKey})
            </div>
            <div className="text-base font-black text-[#043629] mt-0.5 tabular-nums">
              {quotaSummary.serviceRepliesUsed} / {quotaSummary.freeLimit}
            </div>
            <div className="text-[11px] text-emerald-700 tabular-nums">
              Remaining Free: {quotaSummary.freeRemaining}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#f3f7f5] border border-slate-200">
            <div className="text-slate-600 font-bold text-[11px]">
              Inbound Messages
            </div>
            <div className="text-base font-black text-slate-950 mt-0.5 tabular-nums">
              {quotaSummary.inboundFreeCount}
            </div>
            <div className="text-[11px] text-slate-500">Customer-initiated</div>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200">
            <div className="text-amber-800 font-bold text-[11px]">
              1,000+ Paid Service
            </div>
            <div className="text-base font-black text-amber-950 mt-0.5 tabular-nums">
              {quotaSummary.paidServiceCount}
            </div>
            <div className="text-[11px] text-amber-700 tabular-nums">
              Over-quota chats: {quotaSummary.counts.quota1000Plus}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[#f3f7f5] border border-emerald-200/70">
            <div className="text-[#043629] font-bold text-[11px]">
              Service Over-Quota Cost
            </div>
            <div className="text-base font-black text-slate-950 mt-0.5 tabular-nums">
              ₹{quotaSummary.serviceCost.toFixed(4)}
            </div>
            <div className="text-[11px] text-slate-600 tabular-nums">
              Template/Campaign: ₹{quotaSummary.templateCampaignCost.toFixed(4)}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 col-span-2 md:col-span-1">
            <div className="text-emerald-900 font-bold text-[11px]">
              Estimated Total Cost
            </div>
            <div className="text-base font-black text-[#043629] mt-0.5 tabular-nums">
              ₹{quotaSummary.totalEstimatedCost.toFixed(4)}
            </div>
            <div className="text-[11px] text-emerald-700">Resets monthly</div>
          </div>
        </div>
      )}

      {showCostReport && quotaSummary && (
        <div className={`${cardBase} border-amber-200 p-4 space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-950">
              Monthly Service Quota &amp; Message Cost Report (
              {quotaSummary.monthKey})
            </h2>
            <button
              type="button"
              onClick={() => setShowCostReport(false)}
              className="text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#f3f7f5] border-b border-slate-200 text-[#043629]">
                  <th className="py-2.5 px-4 font-black">Category</th>
                  <th className="py-2.5 px-4 font-black">Allowance / Rule</th>
                  <th className="py-2.5 px-4 font-black">Used / Count</th>
                  <th className="py-2.5 px-4 font-black">Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="py-2.5 px-4 font-semibold">
                    Service Replies (Free Quota)
                  </td>
                  <td className="py-2.5 px-4">1,000 / month free</td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {Math.min(
                      quotaSummary.serviceRepliesUsed,
                      quotaSummary.freeLimit
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-emerald-700 font-bold tabular-nums">
                    ₹0.0000
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-semibold">
                    Service Replies (1,000+ Over Quota)
                  </td>
                  <td className="py-2.5 px-4">After 1,000 free messages</td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {quotaSummary.paidServiceCount}
                  </td>
                  <td className="py-2.5 px-4 font-bold tabular-nums">
                    ₹{quotaSummary.serviceCost.toFixed(4)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-semibold">
                    Templates / Campaigns
                  </td>
                  <td className="py-2.5 px-4">Meta Approved Templates</td>
                  <td className="py-2.5 px-4">—</td>
                  <td className="py-2.5 px-4 font-bold tabular-nums">
                    ₹{quotaSummary.templateCampaignCost.toFixed(4)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {feedbackError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between font-bold">
          <span>{feedbackError}</span>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="font-bold ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {feedbackSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between font-bold">
          <span>{feedbackSuccess}</span>
          <button
            type="button"
            onClick={() => setFeedbackSuccess(null)}
            className="font-bold ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {activeModule === "AI_CHAT" ? (
        <div className="space-y-4">
          <div className={`${cardBase} p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3`}>
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                Step 1: Select Onboarded Channel
              </div>
              <p className="text-xs text-slate-500">
                AI auto-reply aur training sirf is selected channel par apply
                honge.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedChannelKey}
                onChange={(e) => handleSelectChannel(e.target.value)}
                className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600 min-w-[240px]"
              >
                {channels.length === 0 ? (
                  <option value={selectedChannelKey || "DEFAULT_CHANNEL"}>
                    {selectedChannelKey || "Default WhatsApp Channel"}
                  </option>
                ) : (
                  channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
              <div className={`${cardBase} p-4 space-y-3`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-black text-slate-950 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                      Channel AI Auto-Reply Rules
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Channel:{" "}
                      <span className="font-bold text-slate-800">
                        {channels.find((c) => c.id === selectedChannelKey)
                          ?.label || selectedChannelKey}
                      </span>
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-[#043629]">
                    <input
                      type="checkbox"
                      checked={activeAiConfig.aiEnabled}
                      onChange={(e) =>
                        updateActiveAiConfig({ aiEnabled: e.target.checked })
                      }
                      className="rounded accent-emerald-600"
                    />
                    <span>
                      {activeAiConfig.aiEnabled
                        ? "AI Auto-Reply ON"
                        : "AI Auto-Reply OFF"}
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Training Strictness Mode
                    </label>
                    <select
                      value={activeAiConfig.replyMode}
                      onChange={(e) =>
                        updateActiveAiConfig({
                          replyMode: e.target.value as AiReplyMode,
                        })
                      }
                      className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      <option value="STRICT_TRAINING">
                        Strict Trained Data Only (No outside guessing)
                      </option>
                      <option value="TRAINING_FIRST">
                        Trained Data First + Helpful General Reply
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      AI Provider
                    </label>
                    <select
                      value={activeAiConfig.aiProvider}
                      onChange={(e) =>
                        updateActiveAiConfig({ aiProvider: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      <option value="OPENAI">OpenAI</option>
                      <option value="GEMINI">Google Gemini</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Model
                    </label>
                    <input
                      type="text"
                      value={activeAiConfig.aiModel}
                      onChange={(e) =>
                        updateActiveAiConfig({ aiModel: e.target.value })
                      }
                      className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                      placeholder="gpt-4o-mini or gemini-2.5-flash"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      API Key (Optional override)
                    </label>
                    <input
                      type="password"
                      value={aiApiKey}
                      onChange={(e) => setAiApiKey(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                      placeholder="Leave blank to keep saved/env key"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-slate-700 mb-1">
                    System Instructions (Tone &amp; Boundaries)
                  </label>
                  <textarea
                    rows={3}
                    value={activeAiConfig.aiSystemPrompt}
                    onChange={(e) =>
                      updateActiveAiConfig({
                        aiSystemPrompt: e.target.value,
                      })
                    }
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="text-xs">
                  <label className="block font-bold text-slate-700 mb-1">
                    Human Agent Handoff Keywords (comma separated)
                  </label>
                  <input
                    type="text"
                    value={activeAiConfig.handoffKeywords}
                    onChange={(e) =>
                      updateActiveAiConfig({
                        handoffKeywords: e.target.value,
                      })
                    }
                    className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingAi}
                    onClick={handleSaveAiConfig}
                    className="px-4 py-2 rounded-xl bg-[#043629] text-white text-xs font-extrabold hover:bg-[#064e3b] disabled:opacity-50 cursor-pointer"
                  >
                    {savingAi ? "Saving..." : "Save Channel AI Settings"}
                  </button>
                </div>
              </div>

              <div className={`${cardBase} p-4 space-y-3`}>
                <h3 className="text-sm font-black text-slate-950">
                  Step 2: Train Knowledge Base for This Channel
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
                      className="md:col-span-2 border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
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
                    placeholder="Yahan exact answers, plans, prices, timings ya rules likhein..."
                    className="w-full border border-slate-200 rounded-xl p-2.5 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-extrabold hover:bg-emerald-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Channel Training Data
                  </button>
                </form>

                <div className="divide-y divide-slate-100 pt-2">
                  {filteredDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="py-2.5 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-950">
                          {doc.title}{" "}
                          <span className="ml-1.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#043629] text-[10px] font-bold">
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
                        className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {filteredDocs.length === 0 && (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Is channel ke liye abhi koi training data add nahi hua hai.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className={`${cardBase} p-4 space-y-2.5 text-xs`}>
                <h3 className="text-sm font-black text-slate-950">
                  Step 3: Test Channel AI Reply
                </h3>
                <input
                  type="text"
                  value={aiTestInput}
                  onChange={(e) => setAiTestInput(e.target.value)}
                  placeholder="Customer ka sawaal likh kar test karein..."
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={handleTestAiReply}
                  className="w-full py-2 rounded-xl bg-[#043629] text-white font-extrabold hover:bg-[#064e3b] cursor-pointer"
                >
                  Generate Test Reply
                </button>
                {aiTestReply && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 whitespace-pre-line">
                    {aiTestReply}
                  </div>
                )}
              </div>

              <div className={`${cardBase} p-4 space-y-2.5 text-xs`}>
                <h3 className="text-sm font-black text-slate-950">
                  Recent Channel Auto-Replies
                </h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {filteredLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-[#f3f7f5] border border-slate-200 space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span className="font-mono">{log.customerPhone}</span>
                        {log.handoffToHuman && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                            Handoff
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500">
                        Customer: {log.customerMsg}
                      </div>
                      <div className="text-[#043629] font-medium">
                        AI: {log.aiReply}
                      </div>
                    </div>
                  ))}
                  {filteredLogs.length === 0 && (
                    <div className="py-4 text-center text-xs text-slate-400">
                      Is channel par abhi koi AI auto-reply log nahi hai.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`${cardBase} overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-235px)] min-h-[520px]`}
        >
          <div className="lg:col-span-4 border-r border-slate-200 flex flex-col min-h-0 bg-white">
            <div className="p-3 border-b border-slate-200 space-y-2.5 shrink-0">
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
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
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
                    className={`px-2.5 py-1 rounded-full font-bold transition cursor-pointer ${
                      subFilter === tab.id
                        ? "bg-[#043629] text-white"
                        : "bg-[#f3f7f5] text-slate-600 hover:bg-emerald-50 border border-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => fetchSessions()}
                  className="ml-auto p-1 text-slate-500 hover:text-[#043629] cursor-pointer"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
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
                    s.lastMessageAt || s.lastCustomerMessageAt,
                    nowTick
                  );
                  const active = s.id === selectedSessionId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSessionId(s.id)}
                      className={`w-full text-left p-3.5 transition flex flex-col gap-1 cursor-pointer ${
                        active
                          ? "bg-emerald-50/90 border-l-4 border-l-[#043629]"
                          : "hover:bg-[#f3f7f5]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-950 truncate">
                          {s.customerName || s.customerPhone}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                            timer.expired
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-[#043629]"
                          }`}
                        >
                          {timer.text}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 flex items-center justify-between">
                        <span className="font-mono">{s.customerPhone}</span>
                        <div className="flex items-center gap-1.5">
                          {s.isOverMonthlyQuota && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              1000+
                            </span>
                          )}
                          <span className="text-[10px] uppercase font-bold text-slate-500">
                            {s.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-xs text-slate-600 truncate">
                          {s.lastMessage || "No messages"}
                        </span>
                        {s.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums">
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

          <div className="lg:col-span-8 flex flex-col min-h-0 bg-[#f3f7f5]/75">
            {!selectedSession ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-sm p-6">
                Select a conversation from the left to view messages, media,
                location, or send approved templates.
              </div>
            ) : (
              <>
                <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div>
                    <div className="font-black text-sm text-slate-950 flex items-center gap-2">
                      <span>
                        {selectedSession.customerName ||
                          selectedSession.customerPhone}
                      </span>
                      <span className="text-xs font-mono font-normal text-slate-500">
                        ({selectedSession.customerPhone})
                      </span>
                      {selectedSession.isOverMonthlyQuota && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                          1000+ Monthly Service
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>
                        Channel: {selectedSession.channel}
                        {activeRepliedNumberScope.phoneNumberId
                          ? ` (${activeRepliedNumberScope.phoneNumberId})`
                          : ""}
                      </span>
                      <span>•</span>
                      <span
                        className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                          currentWindow.expired
                            ? "text-rose-600"
                            : "text-[#043629]"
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
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold hover:bg-emerald-700 flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Reopen
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleStatus("CLOSED")}
                        className="px-3 py-1.5 rounded-xl bg-[#f3f7f5] text-slate-700 border border-slate-200 font-bold hover:bg-emerald-50 cursor-pointer"
                      >
                        Mark Closed
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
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

                      const locationFlag = isLocationMessage(m);
                      const locInfo = locationFlag ? getLocationLinks(m) : null;
                      const mediaCandidates = !locationFlag
                        ? getResolvedMediaCandidates(m)
                        : [];
                      const activeIdx = mediaCandidateIdx[m.id] || 0;
                      const resolvedMediaUrl =
                        activeIdx < mediaCandidates.length
                          ? mediaCandidates[activeIdx]
                          : null;
                      const allCandidatesExhausted =
                        mediaCandidates.length > 0 &&
                        activeIdx >= mediaCandidates.length;

                      const mediaKind = !locationFlag
                        ? inferMediaKind(
                            m,
                            resolvedMediaUrl || mediaCandidates[0] || null
                          )
                        : "none";

                      const fileLabel =
                        extractEmbeddedFileName(m) || "Attachment";
                      const captionText =
                        mediaKind !== "none"
                          ? cleanDisplayCaption(m)
                          : locationFlag
                          ? ""
                          : String(m.messageBody || "").trim();

                      const advanceMediaCandidate = () => {
                        setMediaCandidateIdx((prev) => ({
                          ...prev,
                          [m.id]: (prev[m.id] || 0) + 1,
                        }));
                      };

                      return (
                        <div
                          key={m.id}
                          className={`flex ${
                            isInbound ? "justify-start" : "justify-end"
                          }`}
                        >
                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-xs text-xs space-y-1.5 ${
                              isInbound
                                ? "bg-white text-slate-900 border border-slate-200/90"
                                : "bg-[#043629] text-white"
                            }`}
                          >
                            {!isInbound && m.senderName && (
                              <div className="text-[10px] text-emerald-200 font-bold">
                                {m.senderName}
                              </div>
                            )}

                            {mediaKind === "image" && (
                              <div className="space-y-1.5">
                                {resolvedMediaUrl && !allCandidatesExhausted ? (
                                  <a
                                    href={resolvedMediaUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block"
                                  >
                                    <img
                                      src={resolvedMediaUrl}
                                      alt={fileLabel}
                                      onError={advanceMediaCandidate}
                                      className="max-h-64 w-auto rounded-xl object-contain bg-black/10"
                                    />
                                  </a>
                                ) : (
                                  <div
                                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                                      isInbound ? "bg-[#f3f7f5]" : "bg-white/10"
                                    }`}
                                  >
                                    <span className="font-medium truncate">
                                      Image: {fileLabel}
                                    </span>
                                    {mediaCandidates[0] && (
                                      <a
                                        href={mediaCandidates[0]}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline text-[11px] shrink-0 inline-flex items-center gap-1"
                                      >
                                        <span>View</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {mediaKind === "video" && (
                              <div className="space-y-1.5">
                                {resolvedMediaUrl && !allCandidatesExhausted ? (
                                  <video
                                    src={resolvedMediaUrl}
                                    controls
                                    preload="metadata"
                                    onError={advanceMediaCandidate}
                                    className="max-h-64 max-w-full rounded-xl bg-black"
                                  />
                                ) : (
                                  <div
                                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                                      isInbound ? "bg-[#f3f7f5]" : "bg-white/10"
                                    }`}
                                  >
                                    <span className="font-medium truncate">
                                      Video: {fileLabel}
                                    </span>
                                    {mediaCandidates[0] && (
                                      <a
                                        href={mediaCandidates[0]}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline text-[11px] shrink-0 inline-flex items-center gap-1"
                                      >
                                        <span>Play / Open</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {mediaKind === "audio" && (
                              <div
                                className={`p-2 rounded-xl space-y-1.5 min-w-[220px] ${
                                  isInbound ? "bg-[#f3f7f5]" : "bg-white/10"
                                }`}
                              >
                                <div className="text-[11px] font-semibold flex items-center justify-between">
                                  <span>Voice / Audio Message</span>
                                  {mediaCandidates[0] && (
                                    <a
                                      href={mediaCandidates[0]}
                                      target="_blank"
                                      rel="noreferrer"
                                      download={fileLabel}
                                      className="underline text-[10px] inline-flex items-center gap-1"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>Save</span>
                                    </a>
                                  )}
                                </div>
                                {resolvedMediaUrl && !allCandidatesExhausted ? (
                                  <audio
                                    src={resolvedMediaUrl}
                                    controls
                                    preload="metadata"
                                    onError={advanceMediaCandidate}
                                    className="w-full h-8"
                                  />
                                ) : (
                                  <div className="text-[11px] opacity-80">
                                    Audio file: {fileLabel}
                                  </div>
                                )}
                              </div>
                            )}

                            {mediaKind === "document" && (
                              <div
                                className={`p-2.5 rounded-xl flex items-center justify-between gap-2 min-w-[210px] ${
                                  isInbound ? "bg-[#f3f7f5]" : "bg-white/10"
                                }`}
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <FileText className="w-4 h-4 shrink-0" />
                                  <span className="truncate font-medium">
                                    {fileLabel}
                                  </span>
                                </div>
                                {mediaCandidates[0] && (
                                  <a
                                    href={mediaCandidates[0]}
                                    target="_blank"
                                    rel="noreferrer"
                                    download={fileLabel}
                                    className="underline text-[11px] shrink-0 inline-flex items-center gap-1"
                                  >
                                    <span>Open</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            )}

                            {locationFlag && locInfo && (
                              <div
                                className={`p-2.5 rounded-xl space-y-1.5 min-w-[220px] ${
                                  isInbound ? "bg-[#f3f7f5]" : "bg-white/10"
                                }`}
                              >
                                <div className="font-semibold flex items-center gap-1.5">
                                  <MapPin className="w-4 h-4 shrink-0" />
                                  <span>
                                    {m.locationName || "Shared Location"}
                                  </span>
                                </div>
                                {m.locationAddress && (
                                  <div className="text-[11px] opacity-90">
                                    {m.locationAddress}
                                  </div>
                                )}
                                {locInfo.lat !== null &&
                                  locInfo.lng !== null && (
                                    <div className="text-[10px] opacity-80 font-mono">
                                      Lat: {locInfo.lat}, Lng: {locInfo.lng}
                                    </div>
                                  )}
                                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                                  {locInfo.mapsUrl && (
                                    <a
                                      href={locInfo.mapsUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 underline text-[11px] font-semibold"
                                    >
                                      <span>Open in Google Maps</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                  {locInfo.directionsUrl && (
                                    <a
                                      href={locInfo.directionsUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 underline text-[11px] font-medium"
                                    >
                                      <span>Directions</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            )}

                            {captionText && (
                              <div className="whitespace-pre-line leading-relaxed">
                                {captionText}
                              </div>
                            )}

                            <div
                              className={`text-[10px] flex items-center justify-end gap-1 ${
                                isInbound
                                  ? "text-slate-400"
                                  : "text-emerald-200/85"
                              }`}
                            >
                              <span className="tabular-nums">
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

                <div className="bg-white border-t border-slate-200 p-3 space-y-2 shrink-0">
                  {shouldShowTemplateComposer ? (
                    <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-amber-950">
                          24-Hour Window Expired (Last Chat &gt; 24h) — Send a
                          Meta Approved Template to Re-engage
                        </span>
                        {activeRepliedNumberScope.phoneNumberId && (
                          <span className="text-[11px] font-mono text-amber-900 bg-white px-2 py-0.5 rounded-lg border border-amber-200">
                            Number ID: {activeRepliedNumberScope.phoneNumberId}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start">
                        <div className="md:col-span-5">
                          <label className="block text-[11px] font-bold text-amber-950 mb-1">
                            Approved Template (Replied Number / Account Scoped)
                          </label>
                          <select
                            value={selectedTemplateName}
                            onChange={(e) =>
                              setSelectedTemplateName(e.target.value)
                            }
                            className="w-full border border-amber-300 rounded-xl px-2.5 py-2 bg-white text-slate-900"
                          >
                            <option value="">
                              {approvedTemplates.length > 0
                                ? "Select APPROVED Template"
                                : "No APPROVED templates for this account"}
                            </option>
                            {approvedTemplates.map((tpl) => (
                              <option key={tpl.id} value={tpl.name}>
                                {tpl.name} ({tpl.language})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="md:col-span-7">
                          {templateVarIndices.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {templateVarIndices.map((varNum, idx) => (
                                <div key={varNum}>
                                  <label className="block text-[11px] font-bold text-amber-950 mb-1">
                                    Variable {`{{${varNum}}}`} *
                                  </label>
                                  <input
                                    type="text"
                                    value={templateVarList[idx] || ""}
                                    onChange={(e) => {
                                      const next = [...templateVarList];
                                      next[idx] = e.target.value;
                                      setTemplateVarList(next);
                                      setTemplateVarInputs(
                                        next.map((v) => v.trim()).join(", ")
                                      );
                                    }}
                                    placeholder={`Enter value for {{${varNum}}}`}
                                    className="w-full border border-amber-300 rounded-xl px-2.5 py-2 bg-white text-slate-900"
                                  />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="md:mt-5 text-[11px] text-amber-900 bg-white/80 border border-amber-200 rounded-xl px-3 py-2">
                              {selectedTemplateObj
                                ? "No {{variable}} placeholders found in this template."
                                : "Select a template to see required variable fields."}
                            </div>
                          )}
                        </div>
                      </div>

                      {selectedTemplateObj && (
                        <div className="bg-white border border-amber-200 rounded-xl p-2 space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Live Template Preview</span>
                            {missingTemplateVarsCount > 0 && (
                              <span className="text-rose-600 font-bold">
                                {missingTemplateVarsCount} variable(s) required
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-800 whitespace-pre-line max-h-20 overflow-y-auto">
                            {renderedTemplatePreview ||
                              selectedTemplateObj.bodyText}
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={
                            sending ||
                            !selectedTemplateName ||
                            missingTemplateVarsCount > 0
                          }
                          onClick={() => handleSendMessage()}
                          className="px-4 py-2 rounded-xl bg-[#043629] text-white font-extrabold hover:bg-[#064e3b] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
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
                        <div className="p-2.5 rounded-xl bg-[#f3f7f5] border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                          <input
                            type="text"
                            value={locLat}
                            onChange={(e) => setLocLat(e.target.value)}
                            placeholder="Latitude (e.g. 26.8467)"
                            className="border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                          />
                          <input
                            type="text"
                            value={locLng}
                            onChange={(e) => setLocLng(e.target.value)}
                            placeholder="Longitude (e.g. 80.9462)"
                            className="border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                          />
                          <input
                            type="text"
                            value={locName}
                            onChange={(e) => setLocName(e.target.value)}
                            placeholder="Location Name"
                            className="border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                          />
                          <input
                            type="text"
                            value={locAddress}
                            onChange={(e) => setLocAddress(e.target.value)}
                            placeholder="Address (optional)"
                            className="border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                          />
                        </div>
                      )}

                      {selectedFile && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                          <span className="truncate font-bold text-[#043629]">
                            Attached: {selectedFile.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            className="text-rose-600 font-bold ml-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}

                      {isRecording && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                          <span className="font-bold tabular-nums">
                            Recording voice... {recordingSec}s
                          </span>
                          <button
                            type="button"
                            onClick={handleToggleRecording}
                            className="font-bold underline cursor-pointer"
                          >
                            Stop &amp; Attach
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
                          className="p-2 rounded-xl bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50 cursor-pointer"
                          title="Attach Image / Video / Document / Audio"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleRecording}
                          className={`p-2 rounded-xl cursor-pointer ${
                            isRecording
                              ? "bg-rose-600 text-white"
                              : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
                          }`}
                          title={
                            isRecording ? "Stop Recording" : "Record Voice Audio"
                          }
                        >
                          {isRecording ? (
                            <Square className="w-4 h-4" />
                          ) : (
                            <Mic className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowLocationBox((prev) => !prev)}
                          className={`p-2 rounded-xl cursor-pointer ${
                            showLocationBox
                              ? "bg-emerald-100 text-[#043629] border border-emerald-300"
                              : "bg-[#f3f7f5] text-slate-700 border border-slate-200 hover:bg-emerald-50"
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
                          className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs bg-[#f3f7f5] focus:bg-white focus:outline-none focus:border-emerald-600"
                        />

                        <button
                          type="submit"
                          disabled={sending}
                          className="px-4 py-2 rounded-xl bg-[#043629] text-white text-xs font-extrabold hover:bg-[#064e3b] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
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