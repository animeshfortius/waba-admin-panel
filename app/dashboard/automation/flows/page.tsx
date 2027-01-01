"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";

type ComponentType =
  | "large_heading"
  | "small_heading"
  | "caption"
  | "body"
  | "text_input"
  | "number_input"
  | "password_input"
  | "email_input"
  | "phone_input"
  | "paragraph_input"
  | "date_picker"
  | "url_input"
  | "single_choice"
  | "multi_choice"
  | "dropdown"
  | "opt_in"
  | "image";

interface FlowComponentItem {
  id: string;
  type: ComponentType;
  label: string;
  text: string;
  helperText?: string;
  required?: boolean;
  options?: string[];
  imageUrl?: string;
  mediaUrl?: string;
  mediaName?: string;
  readMoreEnabled?: boolean;
  allowMultipleUrls?: boolean;
  maxUrls?: number;
}

interface FlowScreen {
  id: string;
  title: string;
  footerLabel: string;
  components: FlowComponentItem[];
}

interface FlowRecord {
  id: string;
  metaFlowId?: string | null;
  name: string;
  category?: string;
  categories?: string[] | string;
  status: string;
  wabaId?: string | null;
  phoneNumberId?: string | null;
  endpointUri?: string | null;
  flowJson?: string | null;
  screens?: FlowScreen[];
  metaPayload?: Record<string, any>;
  updatedAt?: string;
}

interface WabaChannelOption {
  id: string;
  wabaId: string;
  phoneNumberId?: string | null;
  displayName: string;
  phoneNumber?: string | null;
  status?: string;
}

interface FlowResponseItem {
  id: string;
  flowId?: string | null;
  metaFlowId?: string | null;
  wabaId?: string | null;
  customerPhone?: string;
  customerName?: string | null;
  flowToken?: string | null;
  rawJson?: string;
  parsedData?: Record<string, any> | null;
  chatSessionId?: string | null;
  lastRevertText?: string | null;
  lastRevertAt?: string | null;
  createdAt: string;
}

interface PaletteItem {
  group: "TEXT" | "TEXT ANSWER" | "SELECTION" | "MEDIA";
  type: ComponentType;
  title: string;
  badge: string;
  defaultLabel: string;
  defaultText: string;
  defaultHelperText?: string;
  options?: string[];
  imageUrl?: string;
  mediaUrl?: string;
  mediaName?: string;
  readMoreEnabled?: boolean;
  allowMultipleUrls?: boolean;
  maxUrls?: number;
}

const MAX_URL_LINKS = 5;

const COMPONENT_PALETTE: PaletteItem[] = [
  // TEXT
  { group: "TEXT", type: "large_heading", title: "Large heading", badge: "H1", defaultLabel: "Large heading", defaultText: "Large heading" },
  { group: "TEXT", type: "small_heading", title: "Small heading", badge: "H2", defaultLabel: "Small heading", defaultText: "Small heading" },
  { group: "TEXT", type: "caption", title: "Caption", badge: "T", defaultLabel: "Caption", defaultText: "Caption" },
  { group: "TEXT", type: "body", title: "Body", badge: "¶", defaultLabel: "Body", defaultText: "Body" },

  // TEXT ANSWER
  { group: "TEXT ANSWER", type: "text_input", title: "Text", badge: "Aa", defaultLabel: "Text", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "number_input", title: "Number", badge: "#", defaultLabel: "Number", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "password_input", title: "Password", badge: "**", defaultLabel: "Password", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "email_input", title: "Email", badge: "@", defaultLabel: "Email", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "phone_input", title: "Phone", badge: "☎", defaultLabel: "Phone", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "paragraph_input", title: "Paragraph", badge: "≡", defaultLabel: "Paragraph", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ANSWER", type: "date_picker", title: "Date Picker", badge: "📅", defaultLabel: "Date", defaultText: "", defaultHelperText: "" },
  {
    group: "TEXT ANSWER",
    type: "url_input",
    title: "URL Links (Max 5)",
    badge: "🔗",
    defaultLabel: "Website / File URL",
    defaultText: "",
    defaultHelperText: "Enter valid https:// link",
    allowMultipleUrls: true,
    maxUrls: MAX_URL_LINKS,
  },

  // SELECTION
  { group: "SELECTION", type: "single_choice", title: "Single Choice", badge: "◉", defaultLabel: "Single Choice", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "multi_choice", title: "Multi Choice", badge: "☑", defaultLabel: "Multi Choice", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "dropdown", title: "Dropdown", badge: "▾", defaultLabel: "Dropdown", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "opt_in", title: "Opt-in", badge: "✓", defaultLabel: "I agree to terms", defaultText: "", readMoreEnabled: false },

  // MEDIA
  { group: "MEDIA", type: "image", title: "Image", badge: "🖼", defaultLabel: "Image", defaultText: "", imageUrl: "", mediaUrl: "" },
];

const FLOW_CATEGORIES = [
  "Customer support",
  "Lead generation",
  "Appointment booking",
  "Contact us",
  "OTHER",
];

function playResponseAlertSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore browser autoplay restriction
  }
}

function createDefaultScreen(index = 1, title = "Screen 1"): FlowScreen {
  return {
    id: `scr_${index}`,
    title,
    footerLabel: "Continue",
    components: [
      {
        id: `cmp_${index}_1`,
        type: "body",
        label: "Body",
        text: "Body",
        required: false,
      },
    ],
  };
}

function formatChannelLabel(ch: WabaChannelOption): string {
  const namePart = ch.displayName || "WABA Channel";
  const wabaPart = ch.wabaId ? `WABA ID: ${ch.wabaId}` : "";
  const phonePart = ch.phoneNumber ? ` (${ch.phoneNumber})` : "";
  return wabaPart
    ? `${namePart} • ${wabaPart}${phonePart}`
    : `${namePart}${phonePart}`;
}

function resolveFlowCategory(flow: FlowRecord): string {
  if (flow.category && String(flow.category).trim()) {
    return String(flow.category).trim();
  }
  if (Array.isArray(flow.categories) && flow.categories.length > 0) {
    return String(flow.categories[0] || "OTHER").trim() || "OTHER";
  }
  if (typeof flow.categories === "string" && flow.categories.trim()) {
    return flow.categories.trim();
  }
  return "OTHER";
}

function sanitizeUrlValue(raw: unknown): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("data:") || s.startsWith("blob:")) return "";
  return s;
}

function resolvePreviewUrl(raw: unknown): string {
  const cleaned = sanitizeUrlValue(raw);
  if (!cleaned) return "";
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned.replace(/^http:\/\//i, "https://");
  }
  const base = String(
    process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== "undefined" ? window.location.origin : "") ||
      ""
  )
    .trim()
    .replace(/\/+$/, "");
  const path = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  return base ? `${base}${path}` : path;
}

function clampUrlCount(comp: FlowComponentItem): number {
  if (comp.allowMultipleUrls === false) return 1;
  const parsed = Number(comp.maxUrls);
  if (!Number.isFinite(parsed) || parsed < 1) return MAX_URL_LINKS;
  return Math.max(1, Math.min(MAX_URL_LINKS, Math.floor(parsed)));
}

function mapScreenList(rawList: any[]): FlowScreen[] {
  return rawList
    .filter((scr: any) => Array.isArray(scr?.components))
    .map((scr: any, idx: number) => ({
      id: String(scr?.id || `scr_${idx + 1}`),
      title: String(scr?.title || `Screen ${idx + 1}`),
      footerLabel: String(scr?.footerLabel || "Continue"),
      components: scr.components
        .filter((c: any) =>
          [
            "large_heading",
            "small_heading",
            "caption",
            "body",
            "text_input",
            "number_input",
            "password_input",
            "email_input",
            "phone_input",
            "paragraph_input",
            "date_picker",
            "url_input",
            "single_choice",
            "multi_choice",
            "dropdown",
            "opt_in",
            "image",
          ].includes(String(c?.type || ""))
        )
        .map((c: any) => {
          const cleanMedia = sanitizeUrlValue(c?.mediaUrl || c?.imageUrl);
          return {
            ...c,
            imageUrl: cleanMedia,
            mediaUrl: cleanMedia,
            maxUrls:
              c?.type === "url_input"
                ? Math.max(
                    1,
                    Math.min(MAX_URL_LINKS, Number(c?.maxUrls) || MAX_URL_LINKS)
                  )
                : c?.maxUrls,
          };
        }),
    }));
}

function resolveFlowScreens(flow: FlowRecord): FlowScreen[] {
  if (Array.isArray(flow.screens) && flow.screens.length > 0) {
    const mapped = mapScreenList(flow.screens);
    if (mapped.length > 0) return mapped;
  }
  if (typeof flow.flowJson === "string" && flow.flowJson.trim()) {
    try {
      const parsed = JSON.parse(flow.flowJson);
      const rawList = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.screens)
        ? parsed.screens
        : [];
      if (rawList.length > 0) {
        const mapped = mapScreenList(rawList);
        if (mapped.length > 0) return mapped;
      }
    } catch {
      // Ignore invalid or oversized JSON
    }
  }
  const metaScreens = (flow.metaPayload as any)?.flow_json?.screens;
  if (Array.isArray(metaScreens) && metaScreens.length > 0) {
    const mapped = mapScreenList(metaScreens);
    if (mapped.length > 0) return mapped;
  }
  return [createDefaultScreen(1, "Screen 1")];
}

function resolveResponseCellValue(
  parsedObj: Record<string, any>,
  col: { key: string; label: string; aliases: string[] }
): unknown {
  for (const alias of col.aliases) {
    if (
      parsedObj[alias] !== undefined &&
      parsedObj[alias] !== null &&
      parsedObj[alias] !== ""
    ) {
      return parsedObj[alias];
    }
  }
  const lowerAliases = new Set(col.aliases.map((a) => a.toLowerCase()));
  for (const [k, v] of Object.entries(parsedObj)) {
    if (
      lowerAliases.has(k.toLowerCase()) &&
      v !== undefined &&
      v !== null &&
      v !== ""
    ) {
      return v;
    }
  }
  return undefined;
}

const TOP_ACCENT_STYLE = {
  background: "linear-gradient(90deg, #043629 0%, #059669 55%, #34d399 100%)",
};

const HEADING_FONT_STYLE = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
};

const CARD_SHELL =
  "bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_22px_rgba(4,54,41,0.04)]";

export default function WhatsAppFlowsPage() {
  const [viewMode, setViewMode] = useState<"list" | "editor">("list");
  const [activeTab, setActiveTab] = useState<"build" | "responses">("build");

  const [wabaAccounts, setWabaAccounts] = useState<WabaChannelOption[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState<string>("");
  const selectedWabaRef = useRef<string>("");
  selectedWabaRef.current = selectedWabaId;

  const [flows, setFlows] = useState<FlowRecord[]>([]);
  const [loadingFlows, setLoadingFlows] = useState<boolean>(false);
  const [deletingFlowId, setDeletingFlowId] = useState<string | null>(null);
  const [unpublishingFlowId, setUnpublishingFlowId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [currentFlowId, setCurrentFlowId] = useState<string | null>(null);
  const [currentMetaFlowId, setCurrentMetaFlowId] = useState<string | null>(null);
  const [flowName, setFlowName] = useState<string>("New Flow");
  const [editingFlowName, setEditingFlowName] = useState<boolean>(false);
  const [flowCategory, setFlowCategory] = useState<string>("Customer support");
  const [flowStatus, setFlowStatus] = useState<string>("DRAFT");
  const [endpointEnabled, setEndpointEnabled] = useState<boolean>(false);
  const [endpointUri, setEndpointUri] = useState<string>("");
  const [selectedApp, setSelectedApp] = useState<string>("");

  const [screens, setScreens] = useState<FlowScreen[]>([
    createDefaultScreen(1, "Screen 1"),
  ]);
  const [activeScreenId, setActiveScreenId] = useState<string>("scr_1");
  const [editingScreenTitle, setEditingScreenTitle] = useState<boolean>(false);
  const [screenToDeleteId, setScreenToDeleteId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [uploadingCompId, setUploadingCompId] = useState<string | null>(null);

  const [responses, setResponses] = useState<FlowResponseItem[]>([]);
  const [loadingResponses, setLoadingResponses] = useState<boolean>(false);
  const [newResponseCount, setNewResponseCount] = useState<number>(0);
  const seenResponseIdsRef = useRef<Set<string>>(new Set());
  const responsesInitializedRef = useRef<boolean>(false);

  const [savingDraft, setSavingDraft] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishModalOpen, setPublishModalOpen] = useState<boolean>(false);
  const [modalFlowName, setModalFlowName] = useState<string>("");
  const [modalFlowCategory, setModalFlowCategory] = useState<string>("Customer support");

  const [jsonModalOpen, setJsonModalOpen] = useState<boolean>(false);
  const [jsonModalTitle, setJsonModalTitle] = useState<string>("Publish Flow JSON");
  const [jsonContent, setJsonContent] = useState<string>("");
  const [loadingJson, setLoadingJson] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);

  const [testModalOpen, setTestModalOpen] = useState<boolean>(false);
  const [testTargetFlow, setTestTargetFlow] = useState<FlowRecord | null>(null);
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>("");
  const [testCtaText, setTestCtaText] = useState<string>("Open Form");
  const [testScreenName, setTestScreenName] = useState<string>("WELCOME_SCREEN");
  const [sendingTestFlow, setSendingTestFlow] = useState<boolean>(false);

  const [keyStatusText, setKeyStatusText] = useState<string>("");
  const [endpointActionLoading, setEndpointActionLoading] = useState<boolean>(false);

  const [bannerError, setBannerError] = useState<string>("");
  const [bannerSuccess, setBannerSuccess] = useState<string>("");

  const activeScreen = useMemo(() => {
    return screens.find((s) => s.id === activeScreenId) || screens[0];
  }, [screens, activeScreenId]);

  const channelMap = useMemo(() => {
    const map = new Map<string, WabaChannelOption>();
    for (const acc of wabaAccounts) {
      if (acc.wabaId) map.set(acc.wabaId, acc);
    }
    return map;
  }, [wabaAccounts]);

  const activeChannel = useMemo(() => {
    if (!selectedWabaId) return wabaAccounts[0] || null;
    return channelMap.get(selectedWabaId) || wabaAccounts[0] || null;
  }, [selectedWabaId, channelMap, wabaAccounts]);

  const flowReportColumns = useMemo(() => {
    const cols: { key: string; label: string; aliases: string[] }[] = [];
    const seenKeys = new Set<string>();
    const claimedAliases = new Set<string>();

    for (const scr of screens) {
      for (const comp of scr.components || []) {
        if (
          ["large_heading", "small_heading", "caption", "body", "image"].includes(
            comp.type
          )
        ) {
          continue;
        }
        const rawId = String(comp.id || "").trim();
        const fieldKey = rawId.replace(/[^a-zA-Z0-9_]+/g, "_");
        const rawLabel = String(comp.label || fieldKey).trim();
        const labelSlug = rawLabel
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "");

        const baseAliases = [fieldKey, rawId, labelSlug, rawLabel];
        if (comp.type === "url_input") {
          const count = clampUrlCount(comp);
          for (let i = 1; i <= count; i++) {
            baseAliases.push(`${fieldKey}_${i}`, `url_${i}`, `${labelSlug}_${i}`);
          }
        }

        const aliases = Array.from(
          new Set(baseAliases.map((s) => String(s || "").trim()).filter(Boolean))
        );

        if (fieldKey && !seenKeys.has(fieldKey)) {
          seenKeys.add(fieldKey);
          aliases.forEach((a) => claimedAliases.add(a.toLowerCase()));
          cols.push({
            key: fieldKey,
            label: rawLabel || fieldKey,
            aliases,
          });
        }
      }
    }

    for (const r of responses) {
      let obj: Record<string, any> | null =
        r.parsedData && typeof r.parsedData === "object" ? r.parsedData : null;
      if (!obj && r.rawJson) {
        try {
          obj = JSON.parse(r.rawJson);
        } catch {
          obj = null;
        }
      }
      if (obj && typeof obj === "object") {
        for (const k of Object.keys(obj)) {
          if (["flow_token", "version"].includes(k.toLowerCase())) continue;
          if (!seenKeys.has(k) && !claimedAliases.has(k.toLowerCase())) {
            seenKeys.add(k);
            claimedAliases.add(k.toLowerCase());
            cols.push({
              key: k,
              label: k.replace(/_/g, " "),
              aliases: [k],
            });
          }
        }
      }
    }

    return cols;
  }, [screens, responses]);

  const handleExportFlowReportCsv = () => {
    if (responses.length === 0) return;
    const headers = [
      "Customer Name",
      "Phone",
      "Submitted At",
      ...flowReportColumns.map((c) => c.label),
      "Customer Revert",
      "Revert Time",
    ];

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? "").replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = responses.map((r) => {
      let obj: Record<string, any> =
        r.parsedData && typeof r.parsedData === "object" ? r.parsedData : {};
      if (Object.keys(obj).length === 0 && r.rawJson) {
        try {
          obj = JSON.parse(r.rawJson) || {};
        } catch {
          obj = {};
        }
      }

      const dynamicVals = flowReportColumns.map((col) => {
        const v = resolveResponseCellValue(obj, col);
        return typeof v === "object" && v !== null ? JSON.stringify(v) : v ?? "";
      });

      return [
        r.customerName || "",
        r.customerPhone || "",
        new Date(r.createdAt).toLocaleString(),
        ...dynamicVals,
        r.lastRevertText || "No revert yet",
        r.lastRevertAt ? new Date(r.lastRevertAt).toLocaleString() : "",
      ]
        .map(escapeCsv)
        .join(",");
    });

    const csvContent = [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(flowName || "flow").replace(/\s+/g, "_")}_report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fetchFlowResponses = useCallback(
    async (playSoundOnNew: boolean) => {
      if (viewMode !== "editor" || (!currentFlowId && !currentMetaFlowId)) {
        return;
      }
      setLoadingResponses(true);
      try {
        const params = new URLSearchParams({ responses: "true" });
        if (currentFlowId) params.set("flowId", currentFlowId);
        if (currentMetaFlowId) params.set("metaFlowId", currentMetaFlowId);
        if (selectedWabaId) params.set("wabaId", selectedWabaId);

        const res = await fetch(`/api/automation/flows?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) return;

        const list: FlowResponseItem[] = Array.isArray(data.responses)
          ? data.responses
          : [];

        if (responsesInitializedRef.current && playSoundOnNew) {
          const freshItems = list.filter(
            (item) => item?.id && !seenResponseIdsRef.current.has(item.id)
          );
          if (freshItems.length > 0) {
            setNewResponseCount((prev) => prev + freshItems.length);
            playResponseAlertSound();
          }
        }

        seenResponseIdsRef.current = new Set(list.map((item) => item.id));
        responsesInitializedRef.current = true;
        setResponses(list);
      } catch {
        // Ignore transient polling error
      } finally {
        setLoadingResponses(false);
      }
    },
    [viewMode, currentFlowId, currentMetaFlowId, selectedWabaId]
  );

  useEffect(() => {
    if (viewMode !== "editor") return;
    responsesInitializedRef.current = false;
    seenResponseIdsRef.current = new Set();
    setNewResponseCount(0);
    setResponses([]);
    fetchFlowResponses(false);

    const intervalId = setInterval(() => {
      fetchFlowResponses(true);
    }, 6000);

    return () => clearInterval(intervalId);
  }, [viewMode, fetchFlowResponses]);

  const handleDownloadFlowResponse = (resp: FlowResponseItem) => {
    const downloadUrl = `/api/automation/flows/responses/${encodeURIComponent(
      resp.id
    )}/download`;
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
  };

  const fetchFlows = useCallback(
    async (syncMeta = false, explicitWabaId?: string) => {
      setLoadingFlows(true);
      setBannerError("");
      try {
        const params = new URLSearchParams();
        if (syncMeta) params.set("sync", "true");
        const wabaToUse =
          explicitWabaId !== undefined ? explicitWabaId : selectedWabaRef.current;
        if (wabaToUse) params.set("wabaId", wabaToUse);

        const qs = params.toString();
        const url = qs ? `/api/automation/flows?${qs}` : "/api/automation/flows";

        const res = await fetch(url, {
          cache: "no-store",
          credentials: "include",
        });
        const text = await res.text();
        let data: any = {};
        try {
          data = JSON.parse(text);
        } catch (parseErr: any) {
          setBannerError(
            parseErr?.message ||
              "Invalid JSON response received while loading WhatsApp Flows."
          );
          setFlows([]);
          return;
        }
        if (!res.ok || !data?.success) {
          setBannerError(data?.error || "Failed to load WhatsApp Flows.");
          setFlows([]);
          return;
        }

        const loadedChannels: WabaChannelOption[] = Array.isArray(data.wabaAccounts)
          ? data.wabaAccounts
          : [];
        setWabaAccounts(loadedChannels);

        if (!selectedWabaRef.current && loadedChannels[0]?.wabaId) {
          setSelectedWabaId(loadedChannels[0].wabaId);
        }

        setFlows(Array.isArray(data.flows) ? data.flows : []);

        if (Array.isArray(data.syncErrors) && data.syncErrors.length > 0) {
          setBannerError(data.syncErrors.join(" | "));
        } else if (syncMeta) {
          setBannerSuccess(
            `Meta flows synced successfully (${data.syncedCount ?? 0} flow(s) checked).`
          );
        }
      } catch {
        setBannerError("Network error while loading WhatsApp Flows.");
      } finally {
        setLoadingFlows(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchFlows(false);
  }, [fetchFlows]);

  const openJsonViewerFromBuilder = async () => {
    setCopiedJson(false);
    const activeTitleName = (flowName || "New Flow").trim() || "New Flow";
    setJsonModalTitle(`${activeTitleName} — Publish JSON`);
    setJsonModalOpen(true);
    setLoadingJson(true);

    const fallbackPayload = {
      name: activeTitleName,
      category: flowCategory,
      endpointUri: endpointEnabled ? endpointUri.trim() || undefined : undefined,
      screens,
    };

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "preview_json",
          name: activeTitleName,
          category: flowCategory,
          endpointUri: endpointEnabled ? endpointUri.trim() || undefined : undefined,
          screens,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setJsonContent(
        JSON.stringify(data?.metaPayload || fallbackPayload, null, 2)
      );
    } catch {
      setJsonContent(JSON.stringify(fallbackPayload, null, 2));
    } finally {
      setLoadingJson(false);
    }
  };

  const openJsonViewerFromCard = (flow: FlowRecord) => {
    setCopiedJson(false);
    setLoadingJson(false);
    const flowScreens = resolveFlowScreens(flow);
    setJsonModalTitle(`${flow.name} — Publish JSON`);
    const payload =
      flow.metaPayload && typeof flow.metaPayload === "object"
        ? flow.metaPayload
        : {
            name: flow.name,
            categories: [resolveFlowCategory(flow)],
            status: flow.status,
            metaFlowId: flow.metaFlowId || null,
            endpointUri: flow.endpointUri || null,
            screens: flowScreens,
          };
    setJsonContent(JSON.stringify(payload, null, 2));
    setJsonModalOpen(true);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonContent);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setBannerError("Unable to copy to clipboard. Please copy the JSON text manually.");
    }
  };

  const openNewFlowBuilder = () => {
    const first = createDefaultScreen(1, "Screen 1");
    setCurrentFlowId(null);
    setCurrentMetaFlowId(null);
    setFlowName("New Flow");
    setFlowCategory("Customer support");
    setFlowStatus("DRAFT");
    if (!selectedWabaId && wabaAccounts[0]?.wabaId) {
      setSelectedWabaId(wabaAccounts[0].wabaId);
    }
    setEndpointEnabled(false);
    setEndpointUri("");
    setKeyStatusText("");
    setScreens([first]);
    setActiveScreenId(first.id);
    setActiveTab("build");
    setPickerOpen(false);
    setScreenToDeleteId(null);
    setBannerError("");
    setBannerSuccess("");
    setViewMode("editor");
  };

  const openExistingFlow = (flow: FlowRecord) => {
    const loadedScreens = resolveFlowScreens(flow);
    setCurrentFlowId(flow.id);
    setCurrentMetaFlowId(flow.metaFlowId || null);
    setFlowName(flow.name || "Untitled Flow");
    setFlowCategory(resolveFlowCategory(flow));
    setFlowStatus(flow.status || "DRAFT");
    setSelectedWabaId(flow.wabaId || wabaAccounts[0]?.wabaId || "");
    setEndpointUri(flow.endpointUri || "");
    setEndpointEnabled(Boolean(flow.endpointUri));
    setKeyStatusText("");
    setScreens(loadedScreens);
    setActiveScreenId(loadedScreens[0].id);
    setActiveTab("build");
    setPickerOpen(false);
    setScreenToDeleteId(null);
    setBannerError("");
    setBannerSuccess("");
    setViewMode("editor");
  };

  const openPublishModal = (params?: {
    flow?: FlowRecord;
    name?: string;
    category?: string;
  }) => {
    const resolvedCat =
      params?.category ??
      (params?.flow ? resolveFlowCategory(params.flow) : flowCategory);
    const defaultWaba =
      params?.flow?.wabaId ||
      selectedWabaId ||
      wabaAccounts[0]?.wabaId ||
      "";
    setSelectedWabaId(defaultWaba);
    setModalFlowName(params?.name ?? (params?.flow?.name || ""));
    setModalFlowCategory(
      FLOW_CATEGORIES.includes(resolvedCat) ? resolvedCat : "Customer support"
    );
    setBannerError("");
    setBannerSuccess("");
    setPublishModalOpen(true);
  };

  const openPublishForFlow = (flow: FlowRecord) => {
    const loadedScreens = resolveFlowScreens(flow);
    const resolvedCat = resolveFlowCategory(flow);
    setCurrentFlowId(flow.id);
    setCurrentMetaFlowId(flow.metaFlowId || null);
    setFlowName(flow.name || "New Flow");
    setFlowCategory(resolvedCat);
    setFlowStatus(flow.status || "DRAFT");
    setEndpointUri(flow.endpointUri || "");
    setEndpointEnabled(Boolean(flow.endpointUri));
    setScreens(loadedScreens);
    setActiveScreenId(loadedScreens[0].id);
    openPublishModal({
      flow,
      name: flow.name || "",
      category: resolvedCat,
    });
  };

  const handleUnpublishFlow = async (flow: FlowRecord) => {
    const confirmed = window.confirm(
      `Unpublish "${flow.name}" on Meta? Once deprecated, it will stop serving new sessions.`
    );
    if (!confirmed) return;

    setUnpublishingFlowId(flow.id);
    setBannerError("");
    setBannerSuccess("");

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "unpublish",
          flowId: flow.id,
          metaFlowId: flow.metaFlowId,
          wabaId: flow.wabaId || selectedWabaId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to unpublish WhatsApp Flow.");
        return;
      }

      setFlows((prev) =>
        prev.map((item) =>
          item.id === flow.id ? { ...item, status: "DEPRECATED" } : item
        )
      );
      if (currentFlowId === flow.id) {
        setFlowStatus("DEPRECATED");
      }
      setBannerSuccess(`Flow "${flow.name}" has been marked as DEPRECATED.`);
    } catch {
      setBannerError("Network error while unpublishing WhatsApp Flow.");
    } finally {
      setUnpublishingFlowId(null);
    }
  };

  const handleDeleteFlow = async (flow: FlowRecord) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${flow.name}"? This will remove it from Meta and your panel.`
    );
    if (!confirmed) return;

    setDeletingFlowId(flow.id);
    setBannerError("");
    setBannerSuccess("");

    try {
      const params = new URLSearchParams({ id: flow.id });
      if (flow.metaFlowId) params.set("metaFlowId", flow.metaFlowId);
      if (flow.wabaId || selectedWabaId) {
        params.set("wabaId", flow.wabaId || selectedWabaId);
      }

      const res = await fetch(`/api/automation/flows?${params.toString()}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to delete WhatsApp Flow.");
        return;
      }

      setFlows((prev) => prev.filter((item) => item.id !== flow.id));
      if (currentFlowId === flow.id) {
        setCurrentFlowId(null);
        setCurrentMetaFlowId(null);
      }
      setBannerSuccess(
        data?.warning
          ? `Flow "${flow.name}" removed from panel. (${data.warning})`
          : `Flow "${flow.name}" deleted successfully.`
      );
    } catch {
      setBannerError("Network error while deleting WhatsApp Flow.");
    } finally {
      setDeletingFlowId(null);
    }
  };

  const openTestFlowModal = (flow: FlowRecord) => {
    setTestTargetFlow(flow);
    setTestCtaText("Open Form");
    setTestScreenName("WELCOME_SCREEN");
    setBannerError("");
    setBannerSuccess("");
    setTestModalOpen(true);
  };

  const handleSendTestFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testTargetFlow) return;
    if (!testPhoneNumber.trim()) {
      setBannerError("Please enter a recipient WhatsApp number.");
      return;
    }

    setSendingTestFlow(true);
    setBannerError("");
    setBannerSuccess("");

    try {
      const res = await fetch("/api/automation/flows/test-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          flowId: testTargetFlow.id,
          metaFlowId: testTargetFlow.metaFlowId,
          wabaId: testTargetFlow.wabaId || selectedWabaId,
          to: testPhoneNumber.trim(),
          ctaText: testCtaText.trim() || "Open Form",
          screen: testScreenName.trim() || "WELCOME_SCREEN",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to send test flow.");
        return;
      }

      setTestModalOpen(false);
      setBannerSuccess(
        `Test flow sent to ${data.to} (Message ID: ${data.messageId || "queued"}).`
      );
    } catch {
      setBannerError("Network error while sending test flow.");
    } finally {
      setSendingTestFlow(false);
    }
  };

  const addNewScreen = () => {
    const nextIdx = screens.length + 1;
    const uniqueSuffix = `${nextIdx}_${Math.random().toString(36).slice(2, 6)}`;
    const newScr: FlowScreen = {
      id: `scr_${uniqueSuffix}`,
      title: `Untitled Screen ${nextIdx}`,
      footerLabel: "Continue",
      components: [
        {
          id: `cmp_${uniqueSuffix}_1`,
          type: "body",
          label: "Body",
          text: "Body",
          required: false,
        },
      ],
    };
    setScreens((prev) => [...prev, newScr]);
    setActiveScreenId(newScr.id);
    setPickerOpen(false);
  };

  const confirmDeleteScreen = () => {
    if (!screenToDeleteId) return;
    if (screens.length <= 1) {
      setBannerError("At least one screen is required in a WhatsApp Flow.");
      setScreenToDeleteId(null);
      return;
    }
    const remaining = screens.filter((s) => s.id !== screenToDeleteId);
    setScreens(remaining);
    if (activeScreenId === screenToDeleteId) {
      setActiveScreenId(remaining[0].id);
    }
    setScreenToDeleteId(null);
  };

  const updateActiveScreen = (updater: (scr: FlowScreen) => FlowScreen) => {
    if (!activeScreen) return;
    setScreens((prev) =>
      prev.map((scr) => (scr.id === activeScreen.id ? updater(scr) : scr))
    );
  };

  const addComponentToScreen = (type: ComponentType) => {
    const meta = COMPONENT_PALETTE.find((item) => item.type === type);
    if (!meta || !activeScreen) return;

    const newComp: FlowComponentItem = {
      id: `cmp_${activeScreen.components.length + 1}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      type,
      label: meta.defaultLabel,
      text: meta.defaultText,
      helperText: meta.defaultHelperText ?? "",
      required: false,
      options: meta.options ? [...meta.options] : undefined,
      imageUrl: meta.imageUrl ?? "",
      mediaUrl: meta.mediaUrl ?? "",
      mediaName: meta.mediaName ?? "",
      readMoreEnabled: false,
      allowMultipleUrls: meta.allowMultipleUrls ?? true,
      maxUrls: meta.maxUrls ?? MAX_URL_LINKS,
    };

    updateActiveScreen((scr) => ({
      ...scr,
      components: [...scr.components, newComp],
    }));
    setPickerOpen(false);
  };

  const updateComponent = (compId: string, patch: Partial<FlowComponentItem>) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.map((c) => {
        if (c.id !== compId) return c;
        const merged = { ...c, ...patch };
        if (patch.mediaUrl !== undefined) {
          merged.imageUrl = patch.mediaUrl;
        } else if (patch.imageUrl !== undefined) {
          merged.mediaUrl = patch.imageUrl;
        }
        if (merged.type === "url_input" && merged.maxUrls !== undefined) {
          merged.maxUrls = Math.max(
            1,
            Math.min(MAX_URL_LINKS, Number(merged.maxUrls) || MAX_URL_LINKS)
          );
        }
        return merged;
      }),
    }));
  };

  const handleImageFileUpload = async (
    comp: FlowComponentItem,
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingCompId(comp.id);
    setBannerError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mediaType", "image");

      const res = await fetch("/api/upload", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      const uploadedUrl = sanitizeUrlValue(
        data?.url || data?.fileUrl || data?.secure_url || data?.path || ""
      );

      if (res.ok && uploadedUrl) {
        updateComponent(comp.id, {
          mediaUrl: uploadedUrl,
          imageUrl: uploadedUrl,
          mediaName: data?.fileName || file.name,
        });
        setBannerSuccess(`Uploaded image "${file.name}" successfully.`);
        return;
      }

      setBannerError(
        data?.error ||
          "Image upload did not return a direct URL. Please provide a valid image URL."
      );
    } catch {
      setBannerError(
        "Network error during image upload. Please try again or paste a direct image URL."
      );
    } finally {
      setUploadingCompId(null);
    }
  };

  const addOptionToComponent = (compId: string) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.map((c) => {
        if (c.id !== compId) return c;
        const nextList = [
          ...(c.options || []),
          `Option ${(c.options?.length || 0) + 1}`,
        ];
        return { ...c, options: nextList };
      }),
    }));
  };

  const updateOptionValue = (compId: string, idx: number, val: string) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.map((c) => {
        if (c.id !== compId) return c;
        const nextList = [...(c.options || [])];
        nextList[idx] = val;
        return { ...c, options: nextList };
      }),
    }));
  };

  const deleteOptionValue = (compId: string, idx: number) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.map((c) => {
        if (c.id !== compId) return c;
        const nextList = (c.options || []).filter((_, i) => i !== idx);
        return { ...c, options: nextList };
      }),
    }));
  };

  const deleteComponent = (compId: string) => {
    updateActiveScreen((scr) => ({
      ...scr,
      components: scr.components.filter((c) => c.id !== compId),
    }));
  };

  const handleSaveDraft = async (
    overrideName?: string,
    overrideCategory?: string
  ) => {
    setSavingDraft(true);
    setBannerError("");
    setBannerSuccess("");

    const finalName = (overrideName ?? flowName).trim() || "New Flow";
    const finalCat = overrideCategory ?? flowCategory;
    const wabaToSave = selectedWabaId || wabaAccounts[0]?.wabaId || undefined;
    const phoneIdToSave =
      activeChannel?.wabaId === wabaToSave
        ? activeChannel?.phoneNumberId || undefined
        : undefined;

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: currentFlowId,
          metaFlowId: currentMetaFlowId,
          wabaId: wabaToSave,
          phoneNumberId: phoneIdToSave,
          name: finalName,
          category: finalCat,
          status: "DRAFT",
          endpointUri: endpointEnabled ? endpointUri.trim() || undefined : undefined,
          screens,
        }),
      });
      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch (parseErr: any) {
        setBannerError(
          parseErr?.message ||
            "Invalid JSON received while saving draft. Please verify image URLs."
        );
        return null;
      }
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to save draft.");
        return null;
      }

      setFlowName(finalName);
      setFlowCategory(finalCat);
      setFlowStatus("DRAFT");
      if (data.flow?.id) setCurrentFlowId(data.flow.id);
      if (data.flow?.metaFlowId) setCurrentMetaFlowId(data.flow.metaFlowId);
      if (Array.isArray(data.flow?.screens) && data.flow.screens.length > 0) {
        setScreens(data.flow.screens);
      }
      setBannerSuccess("Flow draft saved successfully.");
      await fetchFlows(false);
      setViewMode("list");
      return data.flow;
    } catch {
      setBannerError("Network error while saving draft.");
      return null;
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = modalFlowName.trim();
    if (!cleanName) {
      setBannerError("Flow Name is required to publish.");
      return;
    }

    setPublishing(true);
    setBannerError("");
    setBannerSuccess("");

    const matchedCurrentFlow = currentFlowId
      ? flows.find((f) => f.id === currentFlowId)
      : undefined;
    const wabaToPublish =
      selectedWabaId ||
      matchedCurrentFlow?.wabaId ||
      wabaAccounts[0]?.wabaId ||
      undefined;
    const matchedCh = wabaToPublish ? channelMap.get(wabaToPublish) : undefined;
    const phoneIdToPublish = matchedCh?.phoneNumberId || undefined;

    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          id: currentFlowId,
          metaFlowId: currentMetaFlowId,
          wabaId: wabaToPublish,
          phoneNumberId: phoneIdToPublish,
          name: cleanName,
          category: modalFlowCategory,
          status: "PUBLISHED",
          publish: true,
          endpointUri: endpointEnabled ? endpointUri.trim() || undefined : undefined,
          screens,
        }),
      });
      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch (parseErr: any) {
        setBannerError(
          parseErr?.message ||
            "Invalid JSON received while publishing WhatsApp Flow."
        );
        return;
      }
      if (!res.ok || !data?.success) {
        setBannerError(data?.error || "Failed to publish WhatsApp Flow.");
        return;
      }

      setFlowName(cleanName);
      setFlowCategory(modalFlowCategory);
      setFlowStatus(data.flow?.status || "PUBLISHED");
      if (data.flow?.id) setCurrentFlowId(data.flow.id);
      if (data.flow?.metaFlowId) setCurrentMetaFlowId(data.flow.metaFlowId);
      if (Array.isArray(data.flow?.screens) && data.flow.screens.length > 0) {
        setScreens(data.flow.screens);
      }
      setPublishModalOpen(false);
      setBannerSuccess(
        `WhatsApp Flow published on Meta (ID: ${data.flow?.metaFlowId || "synced"}).`
      );
      await fetchFlows(false);
      setViewMode("list");
    } catch {
      setBannerError("Network error while publishing WhatsApp Flow.");
    } finally {
      setPublishing(false);
    }
  };

  const handleEndpointAction = async (
    action:
      | "generate_key"
      | "check_key"
      | "save_uri"
      | "connect_app"
      | "health_check"
  ) => {
    setEndpointActionLoading(true);
    setKeyStatusText("");
    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action,
          flowId: currentFlowId,
          metaFlowId: currentMetaFlowId,
          wabaId: selectedWabaId || wabaAccounts[0]?.wabaId || undefined,
          phoneNumberId: activeChannel?.phoneNumberId || undefined,
          endpointUri: endpointUri.trim(),
          appName: selectedApp.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setKeyStatusText(data?.error || "Endpoint action failed.");
      } else {
        if (action === "save_uri" && endpointUri.trim()) {
          setEndpointEnabled(true);
        }
        setKeyStatusText(data?.message || "Endpoint action completed.");
      }
    } catch {
      setKeyStatusText("Network error during endpoint operation.");
    } finally {
      setEndpointActionLoading(false);
    }
  };

  const filteredFlows = flows.filter((f) => {
    const matchesSearch =
      !searchQuery.trim() ||
      f.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesStatus =
      statusFilter === "ALL" ||
      String(f.status || "").toUpperCase() === statusFilter.toUpperCase();
    return matchesSearch && matchesStatus;
  });

  const showSideBySideEndpoint =
    viewMode === "editor" && activeTab === "build" && endpointEnabled;

  return (
    <>
      {viewMode === "list" ? (
        <div
          className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
          style={HEADING_FONT_STYLE}
        >
          <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="flex w-full flex-col gap-3 px-4 py-3.5 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  <Link href="/dashboard" className="hover:text-[#043629]">
                    Dashboard
                  </Link>
                  <span>›</span>
                  <Link href="/dashboard/automation" className="hover:text-[#043629]">
                    Automation
                  </Link>
                  <span>›</span>
                  <span className="text-[#043629]">WhatsApp Flows</span>
                </div>
                <h1 className="mt-1 text-lg sm:text-xl font-black tracking-tight text-slate-950">
                  3. WhatsApp Flows
                </h1>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Build interactive WhatsApp Flows with Meta-supported components, multi-URL capture (up to 5 links), and optional endpoint setup.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-extrabold font-mono text-emerald-800 tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  {filteredFlows.length} Flows
                </span>
                <button
                  type="button"
                  onClick={openNewFlowBuilder}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  + New Flow
                </button>
                <Link
                  href={`/dashboard/automation/flows/report${
                    selectedWabaId
                      ? `?wabaId=${encodeURIComponent(selectedWabaId)}`
                      : ""
                  }`}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3.5 py-2 rounded-xl"
                >
                  Flow Report
                </Link>
                <button
                  type="button"
                  disabled={loadingFlows}
                  onClick={() => fetchFlows(true)}
                  className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#043629] font-extrabold px-3.5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {loadingFlows ? "Syncing..." : "Refresh Meta Flows"}
                </button>
                <Link
                  href="/dashboard/automation"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#f3f7f5] px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-950"
                >
                  ← Back
                </Link>
              </div>
            </div>
          </header>

          <div className="space-y-4 w-full max-w-none px-4 py-5 sm:px-6">
            {bannerError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 font-bold">
                {bannerError}
              </div>
            )}
            {bannerSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 font-bold">
                {bannerSuccess}
              </div>
            )}

            <div className={`${CARD_SHELL} p-5 space-y-4 relative overflow-hidden`}>
              <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                      Onboarded WABA Channel
                    </label>
                    <select
                      value={selectedWabaId}
                      onChange={(e) => {
                        const nextWaba = e.target.value;
                        setSelectedWabaId(nextWaba);
                        fetchFlows(false, nextWaba);
                      }}
                      className="border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] font-bold text-slate-800 min-w-[260px] focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      <option value="">All Onboarded WABA Channels</option>
                      {wabaAccounts.map((acc) => (
                        <option key={acc.id} value={acc.wabaId}>
                          {formatChannelLabel(acc)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                      Search Flow
                    </label>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search flow name..."
                      className="border border-slate-200 rounded-xl px-3.5 py-2 w-60 bg-[#f3f7f5] text-slate-800 focus:bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">
                      Status
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="border border-slate-200 rounded-xl px-3.5 py-2 bg-[#f3f7f5] font-bold text-slate-700 focus:bg-white focus:outline-none focus:border-emerald-600"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DEPRECATED">DEPRECATED</option>
                      <option value="APPROVED">APPROVED</option>
                    </select>
                  </div>
                </div>

                <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                  Total Flows:{" "}
                  <span className="text-slate-950 font-black">
                    {filteredFlows.length}
                  </span>
                </div>
              </div>

              {loadingFlows ? (
                <div className="py-12 text-center font-semibold text-slate-400">
                  Loading WhatsApp Flows...
                </div>
              ) : filteredFlows.length === 0 ? (
                <div className="py-14 text-center text-slate-400 space-y-3">
                  <div className="text-sm font-bold text-slate-600">
                    No WhatsApp Flows found
                  </div>
                  <button
                    type="button"
                    onClick={openNewFlowBuilder}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    + New Flow
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredFlows.map((flow) => {
                    const matchedCh = flow.wabaId
                      ? channelMap.get(flow.wabaId)
                      : undefined;
                    const upperStatus = String(flow.status || "").toUpperCase();
                    const isPublished = upperStatus === "PUBLISHED";
                    const canTestSend =
                      upperStatus === "PUBLISHED" || Boolean(flow.metaFlowId);
                    return (
                      <div
                        key={flow.id}
                        className="border border-slate-200/90 rounded-2xl p-4 bg-white flex flex-col justify-between gap-3 transition hover:-translate-y-0.5 hover:border-emerald-400 shadow-[0_4px_14px_rgba(4,54,41,0.03)]"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-sm text-slate-950 truncate">
                              {flow.name}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                                upperStatus === "DEPRECATED"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : isPublished
                                  ? "bg-emerald-50 text-[#043629] border-emerald-200"
                                  : "bg-sky-50 text-sky-700 border-sky-200"
                              }`}
                            >
                              {flow.status || "DRAFT"}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Category:{" "}
                            <span className="font-bold text-slate-800">
                              {resolveFlowCategory(flow)}
                            </span>
                          </div>
                          {flow.wabaId && (
                            <div className="text-[10px] text-slate-500">
                              Channel:{" "}
                              <span className="font-bold text-slate-700">
                                {matchedCh?.displayName || "WABA"}
                              </span>{" "}
                              • <span className="font-mono">{flow.wabaId}</span>
                            </div>
                          )}
                          {flow.endpointUri && (
                            <div className="text-[10px] text-emerald-800 truncate">
                              Endpoint:{" "}
                              <span className="font-mono">{flow.endpointUri}</span>
                            </div>
                          )}
                          {flow.metaFlowId ? (
                            <div className="text-[10px] font-mono text-emerald-700 font-semibold">
                              Meta Flow ID: {flow.metaFlowId}
                            </div>
                          ) : (
                            <div className="text-[10px] font-semibold text-amber-700">
                              Not yet synced or published on Meta
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2.5 border-t border-slate-100">
                          <Link
                            href={`/dashboard/automation/flows/report?flowId=${encodeURIComponent(
                              flow.id
                            )}${
                              flow.metaFlowId
                                ? `&metaFlowId=${encodeURIComponent(flow.metaFlowId)}`
                                : ""
                            }`}
                            className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#043629] font-extrabold px-2.5 py-1.5 rounded-xl text-[11px]"
                          >
                            Flow Report
                          </Link>
                          <button
                            type="button"
                            onClick={() => openJsonViewerFromCard(flow)}
                            className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-2.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                          >
                            JSON
                          </button>
                          {!isPublished && (
                            <button
                              type="button"
                              onClick={() => openPublishForFlow(flow)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                            >
                              Publish
                            </button>
                          )}
                          {isPublished && flow.metaFlowId && (
                            <button
                              type="button"
                              disabled={unpublishingFlowId === flow.id}
                              onClick={() => handleUnpublishFlow(flow)}
                              className="border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold px-2.5 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                            >
                              {unpublishingFlowId === flow.id
                                ? "Unpublishing..."
                                : "Unpublish"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={deletingFlowId === flow.id}
                            onClick={() => handleDeleteFlow(flow)}
                            className="border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold px-2.5 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                          >
                            {deletingFlowId === flow.id ? "Deleting..." : "Delete"}
                          </button>
                          {canTestSend && (
                            <button
                              type="button"
                              onClick={() => openTestFlowModal(flow)}
                              className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                            >
                              Test Send
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openExistingFlow(flow)}
                            className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                          >
                            Open Builder
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="w-full max-w-none min-w-0 min-h-screen bg-[#f3f7f5] text-xs text-slate-900"
          style={HEADING_FONT_STYLE}
        >
          <header className="sticky top-0 z-30 w-full border-b border-slate-200/90 bg-white/95 backdrop-blur relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer"
                >
                  ← Back
                </button>

                {editingFlowName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={flowName}
                      onChange={(e) => setFlowName(e.target.value)}
                      className="border border-emerald-500 rounded-lg px-2.5 py-1 font-bold text-slate-950 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingFlowName(false)}
                      className="bg-[#043629] text-white font-extrabold px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      ✓
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingFlowName(true)}
                    className="text-sm font-black text-slate-950 hover:text-emerald-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{flowName}</span>
                    <span className="text-slate-400 text-[11px]">✎</span>
                  </button>
                )}

                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#f3f7f5] border border-slate-200 text-slate-700">
                  {flowStatus}
                </span>

                {currentMetaFlowId && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-[#043629] border border-emerald-200 font-bold">
                    Meta ID: {currentMetaFlowId}
                  </span>
                )}

                <select
                  value={selectedWabaId}
                  onChange={(e) => setSelectedWabaId(e.target.value)}
                  aria-label="Select WABA Channel"
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-[#f3f7f5] font-bold text-slate-800 text-[11px] max-w-[300px] focus:bg-white focus:outline-none focus:border-emerald-600"
                >
                  {wabaAccounts.length === 0 ? (
                    <option value="">No Onboarded WABA Channel Found</option>
                  ) : (
                    wabaAccounts.map((acc) => (
                      <option key={acc.id} value={acc.wabaId}>
                        {formatChannelLabel(acc)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex items-center gap-6 font-extrabold text-slate-600">
                <button
                  type="button"
                  onClick={() => setActiveTab("build")}
                  className={`pb-1 border-b-2 cursor-pointer ${
                    activeTab === "build"
                      ? "border-[#043629] text-[#043629]"
                      : "border-transparent text-slate-400"
                  }`}
                >
                  Build
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("responses");
                    setNewResponseCount(0);
                    fetchFlowResponses(false);
                  }}
                  className={`pb-1 border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    activeTab === "responses"
                      ? "border-[#043629] text-[#043629]"
                      : "border-transparent text-slate-400"
                  }`}
                >
                  <span>Responses</span>
                  {responses.length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#043629] font-extrabold tabular-nums">
                      {responses.length}
                    </span>
                  )}
                  {newResponseCount > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-extrabold tabular-nums">
                      +{newResponseCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openJsonViewerFromBuilder}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  View / Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEndpointEnabled(false);
                    setKeyStatusText("");
                  }}
                  className={`border font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] ${
                    !endpointEnabled
                      ? "border-amber-400 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Without endpoint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEndpointEnabled(true);
                    setKeyStatusText("");
                  }}
                  className={`border font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] ${
                    endpointEnabled
                      ? "border-emerald-400 bg-emerald-50 text-[#043629]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  With endpoint
                </button>
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={() => handleSaveDraft()}
                  className="border border-emerald-400 bg-emerald-50 text-[#043629] hover:bg-emerald-100 font-extrabold px-3.5 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {savingDraft ? "Saving..." : "Save as draft"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openPublishModal({
                      name: flowName === "New Flow" ? "" : flowName,
                      category: flowCategory,
                    })
                  }
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-1.5 rounded-xl cursor-pointer"
                >
                  Publish Flow
                </button>
              </div>
            </div>
          </header>

          <div className="space-y-4 w-full max-w-none px-4 py-5 sm:px-6">
            {newResponseCount > 0 && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="font-bold">
                  New Flow submission received ({newResponseCount} new response
                  {newResponseCount > 1 ? "s" : ""}).
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("responses");
                      setNewResponseCount(0);
                      fetchFlowResponses(false);
                    }}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3 py-1 rounded-lg cursor-pointer text-[11px]"
                  >
                    Open Responses
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewResponseCount(0)}
                    className="border border-emerald-300 bg-white text-[#043629] font-extrabold px-2.5 py-1 rounded-lg cursor-pointer text-[11px]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {bannerError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-2.5 font-bold">
                {bannerError}
              </div>
            )}
            {bannerSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-2.5 font-bold">
                {bannerSuccess}
              </div>
            )}

            {activeTab === "responses" ? (
              <div className={`${CARD_SHELL} p-6 space-y-4 relative overflow-hidden`}>
                <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div>
                    <h2 className="font-black text-sm text-slate-950">
                      {flowName} — Flow Response Report ({responses.length})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      View customer submissions mapped to flow fields, revert activity, and export data as CSV or JSON.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/dashboard/automation/flows/report${
                        currentFlowId
                          ? `?flowId=${encodeURIComponent(currentFlowId)}${
                              currentMetaFlowId
                                ? `&metaFlowId=${encodeURIComponent(currentMetaFlowId)}`
                                : ""
                            }`
                          : ""
                      }`}
                      className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3 py-1.5 rounded-xl text-[11px]"
                    >
                      Open Full Flow Report
                    </Link>
                    {responses.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportFlowReportCsv}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                      >
                        Export CSV Report
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={loadingResponses}
                      onClick={() => fetchFlowResponses(false)}
                      className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                    >
                      {loadingResponses ? "Refreshing..." : "Refresh Responses"}
                    </button>
                  </div>
                </div>

                {loadingResponses && responses.length === 0 ? (
                  <div className="py-10 text-center font-semibold text-slate-400">
                    Loading flow responses...
                  </div>
                ) : responses.length === 0 ? (
                  <div className="py-10 text-center font-medium text-slate-400">
                    No responses submitted for this flow yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-[#f3f7f5] text-[#043629] border-b border-slate-200">
                          <th className="py-2.5 px-3 font-black">#</th>
                          <th className="py-2.5 px-3 font-black">Customer</th>
                          <th className="py-2.5 px-3 font-black">Submitted At</th>
                          {flowReportColumns.map((col) => (
                            <th key={col.key} className="py-2.5 px-3 font-black">
                              {col.label}
                            </th>
                          ))}
                          <th className="py-2.5 px-3 font-black">Customer Revert</th>
                          <th className="py-2.5 px-3 font-black text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80 bg-white">
                        {responses.map((r, idx) => {
                          let parsedObj: Record<string, any> =
                            r.parsedData && typeof r.parsedData === "object"
                              ? r.parsedData
                              : {};

                          if (Object.keys(parsedObj).length === 0 && r.rawJson) {
                            try {
                              parsedObj = JSON.parse(r.rawJson) || {};
                            } catch {
                              parsedObj = {};
                            }
                          }

                          const formattedRaw =
                            r.rawJson || JSON.stringify(r, null, 2);

                          return (
                            <tr
                              key={r.id}
                              className="hover:bg-emerald-50/35 align-top"
                            >
                              <td className="py-2.5 px-3 font-bold text-slate-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-950">
                                  {r.customerName || "Customer"}
                                </div>
                                <div className="font-mono text-slate-500">
                                  {r.customerPhone || "-"}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                                {new Date(r.createdAt).toLocaleString()}
                              </td>
                              {flowReportColumns.map((col) => {
                                const rawVal = resolveResponseCellValue(
                                  parsedObj,
                                  col
                                );
                                const displayVal =
                                  rawVal === undefined ||
                                  rawVal === null ||
                                  rawVal === ""
                                    ? "-"
                                    : typeof rawVal === "object"
                                    ? JSON.stringify(rawVal)
                                    : String(rawVal);
                                return (
                                  <td
                                    key={col.key}
                                    className="py-2.5 px-3 font-semibold text-slate-800 max-w-[200px] break-words"
                                  >
                                    {displayVal}
                                  </td>
                                );
                              })}
                              <td className="py-2.5 px-3 max-w-[220px]">
                                {r.lastRevertText ? (
                                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1.5 text-emerald-950">
                                    <div className="font-semibold break-words">
                                      {r.lastRevertText}
                                    </div>
                                    {r.lastRevertAt && (
                                      <div className="text-[10px] text-emerald-700 mt-0.5 tabular-nums">
                                        {new Date(r.lastRevertAt).toLocaleString()}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">
                                    No revert yet
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCopiedJson(false);
                                      setJsonModalTitle(
                                        `Response JSON — ${r.customerPhone || r.id}`
                                      );
                                      setJsonContent(formattedRaw);
                                      setJsonModalOpen(true);
                                    }}
                                    className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-[#043629] font-extrabold px-2.5 py-1 rounded-lg cursor-pointer"
                                  >
                                    JSON
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadFlowResponse(r)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-2.5 py-1 rounded-lg cursor-pointer"
                                  >
                                    Download
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 gap-4 items-start ${
                  showSideBySideEndpoint
                    ? "xl:grid-cols-12"
                    : "lg:grid-cols-12"
                }`}
              >
                {/* Screens Sidebar */}
                <div
                  className={`${
                    showSideBySideEndpoint ? "xl:col-span-2" : "lg:col-span-2"
                  } ${CARD_SHELL} p-3 space-y-2`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="font-black text-slate-800">Screens</span>
                    <button
                      type="button"
                      onClick={addNewScreen}
                      className="text-emerald-700 hover:text-[#043629] font-extrabold text-[11px] cursor-pointer"
                    >
                      + New Screen
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {screens.map((scr) => {
                      const isSelected = scr.id === activeScreen?.id;
                      return (
                        <div
                          key={scr.id}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl font-bold ${
                            isSelected
                              ? "bg-[#043629] text-white"
                              : "bg-[#f3f7f5] hover:bg-emerald-50 text-slate-700"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveScreenId(scr.id)}
                            className="truncate text-left flex-1 cursor-pointer"
                          >
                            {scr.title}
                          </button>
                          {screens.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setScreenToDeleteId(scr.id)}
                              className={`ml-2 text-xs cursor-pointer ${
                                isSelected
                                  ? "text-white/80 hover:text-white"
                                  : "text-rose-500 hover:text-rose-700"
                              }`}
                              title="Delete Screen"
                            >
                              🗑
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Screen Components Editor */}
                <div
                  className={`${
                    showSideBySideEndpoint ? "xl:col-span-4" : "lg:col-span-6"
                  } ${CARD_SHELL} p-5 space-y-4 relative overflow-hidden`}
                >
                  <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 pt-0.5">
                    {editingScreenTitle && activeScreen ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={activeScreen.title}
                          onChange={(e) =>
                            updateActiveScreen((s) => ({
                              ...s,
                              title: e.target.value,
                            }))
                          }
                          className="border border-emerald-500 rounded-lg px-2.5 py-1 font-bold text-slate-950"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingScreenTitle(false)}
                          className="bg-[#043629] text-white font-extrabold px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          ✓
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingScreenTitle(true)}
                        className="font-black text-sm text-slate-950 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{activeScreen?.title}</span>
                        <span className="text-slate-400 text-xs">✎</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {activeScreen?.components.map((comp) => {
                      const isTextBlock = [
                        "large_heading",
                        "small_heading",
                        "caption",
                        "body",
                      ].includes(comp.type);
                      const isImageBlock = comp.type === "image";
                      const isUrlInputBlock = comp.type === "url_input";
                      const isSelectionWithOptions = [
                        "single_choice",
                        "multi_choice",
                        "dropdown",
                      ].includes(comp.type);
                      const isInputField = [
                        "text_input",
                        "number_input",
                        "password_input",
                        "email_input",
                        "phone_input",
                        "paragraph_input",
                        "date_picker",
                      ].includes(comp.type);

                      const currentImageUrl =
                        comp.mediaUrl || comp.imageUrl || "";
                      const effectiveMaxUrls = clampUrlCount(comp);

                      return (
                        <div
                          key={comp.id}
                          className="border border-slate-200 rounded-xl p-3.5 bg-[#f3f7f5]/60 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1">
                              <span className="text-slate-400 font-bold select-none">
                                ⋮⋮
                              </span>
                              <select
                                value={comp.type}
                                onChange={(e) =>
                                  updateComponent(comp.id, {
                                    type: e.target.value as ComponentType,
                                  })
                                }
                                className="border border-slate-200 rounded-lg px-2 py-1 bg-white font-bold text-[11px] text-slate-700"
                              >
                                {COMPONENT_PALETTE.map((item) => (
                                  <option key={item.type} value={item.type}>
                                    {item.title}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-3">
                              {!isTextBlock && !isImageBlock && (
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(comp.required)}
                                    onChange={(e) =>
                                      updateComponent(comp.id, {
                                        required: e.target.checked,
                                      })
                                    }
                                  />
                                  <span>Required</span>
                                </label>
                              )}
                              <button
                                type="button"
                                onClick={() => deleteComponent(comp.id)}
                                className="text-rose-600 hover:text-rose-700 font-bold text-xs cursor-pointer"
                                title="Remove component"
                              >
                                🗑
                              </button>
                            </div>
                          </div>

                          {isTextBlock ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={comp.text}
                                maxLength={80}
                                onChange={(e) =>
                                  updateComponent(comp.id, { text: e.target.value })
                                }
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800"
                              />
                              <div className="text-right text-[10px] text-slate-400 tabular-nums">
                                {comp.text.length}/80
                              </div>
                            </div>
                          ) : isImageBlock ? (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer text-[11px]">
                                  {uploadingCompId === comp.id
                                    ? "Uploading..."
                                    : "Upload Image"}
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/jpg,image/webp"
                                    className="hidden"
                                    onChange={(e) => {
                                      handleImageFileUpload(
                                        comp,
                                        e.target.files?.[0]
                                      );
                                      e.target.value = "";
                                    }}
                                  />
                                </label>

                                {currentImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateComponent(comp.id, {
                                        mediaUrl: "",
                                        imageUrl: "",
                                        mediaName: "",
                                      })
                                    }
                                    className="border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer text-[11px]"
                                  >
                                    Clear
                                  </button>
                                )}

                                {comp.mediaName && (
                                  <span className="text-[11px] font-semibold text-slate-600 truncate max-w-[200px]">
                                    {comp.mediaName}
                                  </span>
                                )}
                              </div>

                              <input
                                type="text"
                                value={currentImageUrl}
                                onChange={(e) =>
                                  updateComponent(comp.id, {
                                    mediaUrl: e.target.value,
                                    imageUrl: e.target.value,
                                  })
                                }
                                placeholder="Paste Image URL (JPG/PNG/WEBP) or upload an image..."
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800"
                              />
                            </div>
                          ) : isUrlInputBlock ? (
                            <div className="space-y-2.5">
                              <div>
                                <input
                                  type="text"
                                  value={comp.label}
                                  maxLength={20}
                                  onChange={(e) =>
                                    updateComponent(comp.id, { label: e.target.value })
                                  }
                                  placeholder="URL Field Label"
                                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800"
                                />
                                <div className="text-right text-[10px] text-slate-400 tabular-nums">
                                  {comp.label.length}/20
                                </div>
                              </div>

                              <div>
                                <input
                                  type="text"
                                  value={comp.helperText || ""}
                                  maxLength={30}
                                  onChange={(e) =>
                                    updateComponent(comp.id, {
                                      helperText: e.target.value,
                                    })
                                  }
                                  placeholder="Helper text (e.g. https://example.com)"
                                  className="w-full border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-[11px] text-slate-700"
                                />
                                <div className="text-right text-[10px] text-slate-400 tabular-nums">
                                  {(comp.helperText || "").length}/30
                                </div>
                              </div>

                              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-950 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={comp.allowMultipleUrls !== false}
                                      onChange={(e) =>
                                        updateComponent(comp.id, {
                                          allowMultipleUrls: e.target.checked,
                                          maxUrls: e.target.checked
                                            ? Math.max(2, comp.maxUrls || MAX_URL_LINKS)
                                            : 1,
                                        })
                                      }
                                    />
                                    <span>Multiple URLs (Max {MAX_URL_LINKS} Links)</span>
                                  </label>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-slate-600 uppercase">
                                      Links Count:
                                    </span>
                                    <select
                                      disabled={comp.allowMultipleUrls === false}
                                      value={effectiveMaxUrls}
                                      onChange={(e) =>
                                        updateComponent(comp.id, {
                                          maxUrls: Math.max(
                                            1,
                                            Math.min(
                                              MAX_URL_LINKS,
                                              Number(e.target.value) || MAX_URL_LINKS
                                            )
                                          ),
                                        })
                                      }
                                      className="border border-slate-200 rounded-lg px-2 py-1 bg-white font-bold text-[11px] text-slate-800 disabled:opacity-50"
                                    >
                                      {[1, 2, 3, 4, 5].map((num) => (
                                        <option key={num} value={num}>
                                          {num} {num === 1 ? "Link" : "Links"}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div className="text-[10px] text-emerald-900">
                                  Renders {effectiveMaxUrls} URL input box
                                  {effectiveMaxUrls > 1 ? "es" : ""} (up to {MAX_URL_LINKS} links maximum) for customer submission.
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div>
                                <input
                                  type="text"
                                  value={comp.label}
                                  maxLength={20}
                                  onChange={(e) =>
                                    updateComponent(comp.id, { label: e.target.value })
                                  }
                                  placeholder="Label"
                                  className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800"
                                />
                                <div className="text-right text-[10px] text-slate-400 tabular-nums">
                                  {comp.label.length}/20
                                </div>
                              </div>

                              {isInputField && (
                                <div>
                                  <input
                                    type="text"
                                    value={comp.helperText || ""}
                                    maxLength={30}
                                    onChange={(e) =>
                                      updateComponent(comp.id, {
                                        helperText: e.target.value,
                                      })
                                    }
                                    placeholder="Helper text (optional)"
                                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-[11px] text-slate-700"
                                  />
                                  <div className="text-right text-[10px] text-slate-400 tabular-nums">
                                    {(comp.helperText || "").length}/30
                                  </div>
                                </div>
                              )}

                              {isSelectionWithOptions && (
                                <div className="space-y-1.5">
                                  {(comp.options || ["Option 1", "Option 2"]).map(
                                    (opt, idx) => (
                                      <div
                                        key={idx}
                                        className="flex items-center gap-2"
                                      >
                                        <input
                                          type="text"
                                          value={opt}
                                          maxLength={30}
                                          onChange={(e) =>
                                            updateOptionValue(
                                              comp.id,
                                              idx,
                                              e.target.value
                                            )
                                          }
                                          className="flex-1 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-[11px] text-slate-700"
                                        />
                                        <span className="text-[10px] text-slate-400 tabular-nums">
                                          {opt.length}/30
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            deleteOptionValue(comp.id, idx)
                                          }
                                          className="text-slate-400 hover:text-rose-600 text-xs cursor-pointer"
                                        >
                                          🗑
                                        </button>
                                      </div>
                                    )
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => addOptionToComponent(comp.id)}
                                    className="text-emerald-700 hover:text-[#043629] font-bold text-[11px] cursor-pointer"
                                  >
                                    + Add option
                                  </button>
                                </div>
                              )}

                              {comp.type === "opt_in" && (
                                <div className="flex items-center justify-between pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateComponent(comp.id, {
                                        readMoreEnabled: !comp.readMoreEnabled,
                                      })
                                    }
                                    className="text-slate-600 hover:text-slate-900 font-semibold text-[11px] cursor-pointer"
                                  >
                                    {comp.readMoreEnabled
                                      ? "✓ Read more screen enabled"
                                      : 'Add "Read more" screen'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {activeScreen && (
                    <div className="border border-slate-200 rounded-xl p-3 bg-[#f3f7f5] space-y-1">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Footer Button
                      </label>
                      <input
                        type="text"
                        value={activeScreen.footerLabel}
                        maxLength={35}
                        onChange={(e) =>
                          updateActiveScreen((scr) => ({
                            ...scr,
                            footerLabel: e.target.value,
                          }))
                        }
                        className="w-full border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-800"
                      />
                      <div className="text-right text-[10px] text-slate-400 tabular-nums">
                        {activeScreen.footerLabel.length}/35
                      </div>
                    </div>
                  )}

                  <div className="pt-1 relative">
                    <button
                      type="button"
                      onClick={() => setPickerOpen((prev) => !prev)}
                      className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                    >
                      + Add content
                    </button>

                    {pickerOpen && (
                      <div className="mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 space-y-3 z-30">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <span className="font-bold text-slate-800">
                            Select Meta Flow Component
                          </span>
                          <button
                            type="button"
                            onClick={() => setPickerOpen(false)}
                            className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>

                        {(["TEXT", "TEXT ANSWER", "SELECTION", "MEDIA"] as const).map(
                          (grp) => (
                            <div key={grp} className="space-y-1.5">
                              <div className="text-[10px] font-black text-slate-400">
                                {grp}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {COMPONENT_PALETTE.filter(
                                  (p) => p.group === grp
                                ).map((item) => (
                                  <button
                                    key={item.type}
                                    type="button"
                                    onClick={() => addComponentToScreen(item.type)}
                                    className="border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 rounded-xl p-2.5 text-center space-y-1 cursor-pointer"
                                  >
                                    <div className="text-sm font-bold text-slate-700">
                                      {item.badge}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-700">
                                      {item.title}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Side-by-Side Endpoint Setup Panel (when "With endpoint" is active) */}
                {showSideBySideEndpoint && (
                  <div className={`xl:col-span-3 ${CARD_SHELL} p-4 space-y-3.5 relative overflow-hidden`}>
                    <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 pt-0.5">
                      <div>
                        <h3 className="text-xs font-black text-slate-950">
                          Endpoint Setup
                        </h3>
                        <p className="text-[10px] text-slate-500">
                          RSA encryption key, endpoint URI, app link &amp; health check
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEndpointEnabled(false)}
                        className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                        title="Hide Endpoint Panel"
                      >
                        ✕
                      </button>
                    </div>

                    {keyStatusText && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11px] font-semibold text-emerald-950">
                        {keyStatusText}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="font-bold text-slate-800 text-[11px]">
                        1. Generate &amp; Register Key Pair
                      </div>
                      <button
                        type="button"
                        disabled={endpointActionLoading}
                        onClick={() => handleEndpointAction("generate_key")}
                        className="w-full bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                      >
                        Generate &amp; Register Key Pair
                      </button>
                    </div>

                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      <div className="font-bold text-slate-800 text-[11px]">
                        2. Verify Public Key
                      </div>
                      <button
                        type="button"
                        disabled={endpointActionLoading}
                        onClick={() => handleEndpointAction("check_key")}
                        className="w-full border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                      >
                        Check Key Status
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="font-bold text-slate-800 text-[11px]">
                        3. Set Endpoint URI
                      </div>
                      <input
                        type="url"
                        value={endpointUri}
                        onChange={(e) => setEndpointUri(e.target.value)}
                        placeholder="https://your-domain.com/api/v1/meta/webhook"
                        className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 bg-[#f3f7f5] focus:bg-white text-slate-800 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={endpointActionLoading}
                        onClick={() => handleEndpointAction("save_uri")}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                      >
                        Save Endpoint URI
                      </button>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="font-bold text-slate-800 text-[11px]">
                        4. Connect WhatsApp App
                      </div>
                      <input
                        type="text"
                        value={selectedApp}
                        onChange={(e) => setSelectedApp(e.target.value)}
                        placeholder="Enter Meta App ID or App Name"
                        className="w-full border border-slate-200 rounded-xl px-2.5 py-1.5 bg-[#f3f7f5] focus:bg-white text-slate-800 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={endpointActionLoading}
                        onClick={() => handleEndpointAction("connect_app")}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                      >
                        Connect to App
                      </button>
                    </div>

                    <div className="space-y-1 pt-2 border-t border-slate-100">
                      <div className="font-bold text-slate-800 text-[11px]">
                        5. Health Check
                      </div>
                      <button
                        type="button"
                        disabled={endpointActionLoading}
                        onClick={() => handleEndpointAction("health_check")}
                        className="w-full border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-800 font-extrabold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                      >
                        Run Health Check
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Phone Preview */}
                <div
                  className={`${
                    showSideBySideEndpoint ? "xl:col-span-3" : "lg:col-span-4"
                  } flex flex-col items-center space-y-3`}
                >
                  <div className="w-[290px] rounded-[34px] border-[6px] border-[#043629] bg-white shadow-lg overflow-hidden">
                    <div className="bg-[#043629] text-white px-4 py-2.5 flex items-center justify-between text-[11px] font-bold">
                      <span>✕</span>
                      <span>{activeScreen?.title || "Screen 1"}</span>
                      <span>⋮</span>
                    </div>

                    <div className="p-3.5 min-h-[380px] flex flex-col justify-between bg-white">
                      <div className="space-y-2.5">
                        {activeScreen?.components.map((comp) => {
                          if (comp.type === "large_heading") {
                            return (
                              <div
                                key={comp.id}
                                className="text-base font-bold text-slate-900 break-words"
                              >
                                {comp.text || "Large heading"}
                              </div>
                            );
                          }
                          if (comp.type === "small_heading") {
                            return (
                              <div
                                key={comp.id}
                                className="text-sm font-bold text-slate-800 break-words"
                              >
                                {comp.text || "Small heading"}
                              </div>
                            );
                          }
                          if (comp.type === "caption") {
                            return (
                              <div
                                key={comp.id}
                                className="text-[11px] text-slate-500 break-words"
                              >
                                {comp.text || "Caption"}
                              </div>
                            );
                          }
                          if (comp.type === "body") {
                            return (
                              <div
                                key={comp.id}
                                className="text-xs text-slate-700 break-words"
                              >
                                {comp.text || "Body"}
                              </div>
                            );
                          }
                          if (comp.type === "image") {
                            const imgSrc = resolvePreviewUrl(
                              comp.mediaUrl || comp.imageUrl || ""
                            );
                            return (
                              <div
                                key={comp.id}
                                className="border border-slate-200 rounded-xl p-2 bg-[#f3f7f5] text-center"
                              >
                                {imgSrc ? (
                                  <img
                                    src={imgSrc}
                                    alt={comp.label}
                                    className="w-full h-28 object-cover rounded-lg"
                                  />
                                ) : (
                                  <div className="h-24 flex items-center justify-center text-[11px] text-slate-400">
                                    Image Preview
                                  </div>
                                )}
                              </div>
                            );
                          }
                          if (comp.type === "url_input") {
                            const slotCount = clampUrlCount(comp);
                            const baseLbl = (comp.label || "URL")
                              .trim()
                              .slice(0, 16);
                            return (
                              <div
                                key={comp.id}
                                className="space-y-2 text-left"
                              >
                                {Array.from({ length: slotCount }).map(
                                  (_, sIdx) => (
                                    <div key={sIdx} className="space-y-1">
                                      <div className="text-[11px] font-semibold text-slate-700">
                                        {slotCount > 1
                                          ? `${baseLbl} ${sIdx + 1}`
                                          : baseLbl}
                                        {!(comp.required && sIdx === 0) && (
                                          <span className="text-slate-400 font-normal">
                                            {" "}
                                            (optional)
                                          </span>
                                        )}
                                      </div>
                                      <div className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-[10px] text-slate-400 truncate">
                                        {comp.helperText || "https://..."}
                                      </div>
                                    </div>
                                  )
                                )}
                              </div>
                            );
                          }
                          if (comp.type === "dropdown") {
                            return (
                              <div key={comp.id} className="space-y-1">
                                <div className="text-[11px] font-semibold text-slate-700">
                                  {comp.label}
                                </div>
                                <div className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-500 flex justify-between">
                                  <span>Select</span>
                                  <span>▾</span>
                                </div>
                              </div>
                            );
                          }
                          if (
                            comp.type === "single_choice" ||
                            comp.type === "multi_choice"
                          ) {
                            return (
                              <div key={comp.id} className="space-y-1">
                                <div className="text-[11px] font-semibold text-slate-700">
                                  {comp.label}
                                </div>
                                {(comp.options || ["Option 1", "Option 2"]).map(
                                  (opt, idx) => (
                                    <div
                                      key={idx}
                                      className="flex items-center gap-2 text-[11px] text-slate-600"
                                    >
                                      <span>
                                        {comp.type === "single_choice" ? "○" : "☐"}
                                      </span>
                                      <span>{opt}</span>
                                    </div>
                                  )
                                )}
                              </div>
                            );
                          }
                          if (comp.type === "opt_in") {
                            return (
                              <div
                                key={comp.id}
                                className="flex items-center gap-2 text-[11px] text-slate-700"
                              >
                                <span>☐</span>
                                <span>{comp.label || "Opt-in"}</span>
                              </div>
                            );
                          }
                          return (
                            <div key={comp.id} className="space-y-1">
                              <div className="text-[11px] font-semibold text-slate-700">
                                {comp.label || "Label"}
                                {!comp.required && (
                                  <span className="text-slate-400 font-normal">
                                    {" "}
                                    (optional)
                                  </span>
                                )}
                              </div>
                              <div className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400">
                                {comp.helperText || comp.label || "Enter value"}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 space-y-2">
                        <button
                          type="button"
                          className="w-full bg-emerald-600 text-white font-bold py-2 rounded-xl text-xs"
                        >
                          {activeScreen?.footerLabel || "Continue"}
                        </button>
                        <div className="text-center text-[10px] text-slate-400">
                          Managed by WhatsApp
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => handleSaveDraft()}
                    className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    {savingDraft ? "Saving..." : "Save as draft"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {jsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden relative">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">
                {jsonModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3">
              {loadingJson ? (
                <div className="py-10 text-center text-slate-400">
                  Generating Publish Flow JSON...
                </div>
              ) : (
                <pre className="bg-[#043629] text-emerald-200 rounded-xl p-4 text-[11px] font-mono max-h-[380px] overflow-auto">
                  {jsonContent}
                </pre>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {copiedJson ? "Copied ✓" : "Copy JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setJsonModalOpen(false)}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {testModalOpen && testTargetFlow && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden relative">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">
                Test Flow — {testTargetFlow.name}
              </h3>
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSendTestFlow} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Recipient WhatsApp Number *
                </label>
                <input
                  type="text"
                  value={testPhoneNumber}
                  onChange={(e) => setTestPhoneNumber(e.target.value)}
                  placeholder="91XXXXXXXXXX"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white text-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Button CTA Text
                </label>
                <input
                  type="text"
                  value={testCtaText}
                  maxLength={20}
                  onChange={(e) => setTestCtaText(e.target.value)}
                  placeholder="Open Form"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white text-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  First Screen ID
                </label>
                <input
                  type="text"
                  value={testScreenName}
                  onChange={(e) => setTestScreenName(e.target.value)}
                  placeholder="WELCOME_SCREEN"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white font-mono text-slate-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingTestFlow}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {sendingTestFlow ? "Sending..." : "Send Test Flow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {screenToDeleteId && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-sm p-5 space-y-4 relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <h3 className="text-sm font-black text-slate-950">Delete Screen</h3>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete this screen? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScreenToDeleteId(null)}
                className="border border-slate-200 px-3.5 py-1.5 rounded-xl font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteScreen}
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 rounded-xl font-extrabold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {publishModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden relative">
            <div className="absolute inset-x-0 top-0 h-1" style={TOP_ACCENT_STYLE} />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">
                WhatsApp Form
              </h3>
              <button
                type="button"
                onClick={() => setPublishModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePublishConfirm} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Onboarded WABA Channel *
                </label>
                <select
                  value={selectedWabaId}
                  onChange={(e) => setSelectedWabaId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white font-semibold text-slate-800"
                >
                  {wabaAccounts.map((acc) => (
                    <option key={acc.id} value={acc.wabaId}>
                      {formatChannelLabel(acc)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Flow Name *
                </label>
                <input
                  type="text"
                  value={modalFlowName}
                  maxLength={200}
                  onChange={(e) => setModalFlowName(e.target.value)}
                  placeholder="Enter Flow Name"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white text-slate-800"
                />
                <div className="text-right text-[10px] text-slate-400 tabular-nums">
                  {modalFlowName.length}/200
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Flow Category *
                </label>
                <select
                  value={modalFlowCategory}
                  onChange={(e) => setModalFlowCategory(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-[#f3f7f5] focus:bg-white font-semibold text-slate-800"
                >
                  {FLOW_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="border border-slate-200 bg-[#f3f7f5] hover:bg-emerald-50 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="bg-[#043629] hover:bg-[#064e3b] text-white font-extrabold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {publishing ? "Publishing..." : "Proceed and publish"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}