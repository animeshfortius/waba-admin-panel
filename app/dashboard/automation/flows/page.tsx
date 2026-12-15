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
  | "single_choice"
  | "multi_choice"
  | "dropdown"
  | "opt_in"
  | "image"
  | "video"
  | "document"
  | "upload";

type UploadMediaType = "all" | "image" | "video" | "document";

interface FlowAttachmentItem {
  id: string;
  type: "image" | "video" | "document";
  source: "upload" | "url";
  url: string;
  fileName: string;
}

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
  allowedMediaType?: UploadMediaType;
  allowMultiple?: boolean;
  allowUrlInput?: boolean;
  maxFiles?: number;
  mediaItems?: FlowAttachmentItem[];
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
  group: "TEXT" | "TEXT ELEMENTS" | "SELECTION" | "MEDIA";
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
  allowedMediaType?: UploadMediaType;
  allowMultiple?: boolean;
  allowUrlInput?: boolean;
  maxFiles?: number;
}

const COMPONENT_PALETTE: PaletteItem[] = [
  { group: "TEXT", type: "large_heading", title: "Large heading", badge: "H1", defaultLabel: "Large heading", defaultText: "Large heading" },
  { group: "TEXT", type: "small_heading", title: "Small heading", badge: "H2", defaultLabel: "Small heading", defaultText: "Small heading" },
  { group: "TEXT", type: "caption", title: "Caption", badge: "T", defaultLabel: "Caption", defaultText: "Caption" },
  { group: "TEXT", type: "body", title: "Body", badge: "¶", defaultLabel: "Body", defaultText: "Body" },
  { group: "TEXT ELEMENTS", type: "text_input", title: "Text", badge: "Aa", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "number_input", title: "Number", badge: "#", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "password_input", title: "Password", badge: "**", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "email_input", title: "Email", badge: "@", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "phone_input", title: "Phone", badge: "☎", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "paragraph_input", title: "Paragraph", badge: "≡", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "TEXT ELEMENTS", type: "date_picker", title: "Date Picker", badge: "📅", defaultLabel: "Label", defaultText: "", defaultHelperText: "" },
  { group: "SELECTION", type: "single_choice", title: "Single Choice", badge: "◉", defaultLabel: "Label", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "multi_choice", title: "Multi Choice", badge: "☑", defaultLabel: "Label", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "dropdown", title: "Dropdown", badge: "▾", defaultLabel: "Label", defaultText: "", options: ["Option 1", "Option 2"] },
  { group: "SELECTION", type: "opt_in", title: "Opt-in", badge: "✓", defaultLabel: "Label", defaultText: "", readMoreEnabled: false },
  { group: "MEDIA", type: "image", title: "Image", badge: "🖼", defaultLabel: "Image", defaultText: "", imageUrl: "", mediaUrl: "" },
  { group: "MEDIA", type: "video", title: "Video", badge: "🎬", defaultLabel: "Video", defaultText: "", mediaUrl: "" },
  { group: "MEDIA", type: "document", title: "Document", badge: "📄", defaultLabel: "Document", defaultText: "", mediaUrl: "", mediaName: "document.pdf" },
  {
    group: "MEDIA",
    type: "upload",
    title: "Upload",
    badge: "⬆",
    defaultLabel: "Upload Files (Image / Video / Document)",
    defaultText: "",
    defaultHelperText: "Customers can upload supported files or share direct links in the form",
    allowedMediaType: "all",
    allowMultiple: true,
    allowUrlInput: true,
    maxFiles: 10,
  },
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
  if (s.startsWith("data:")) return "";
  return s;
}

function detectMediaTypeFromFileOrUrl(
  fileNameOrUrl: string,
  fallback?: UploadMediaType
): "image" | "video" | "document" {
  const clean = String(fileNameOrUrl || "").split("?")[0].toLowerCase();
  if (/\.(png|jpg|jpeg|webp|gif)$/.test(clean)) return "image";
  if (/\.(mp4|webm|mov|3gp)$/.test(clean)) return "video";
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv)$/.test(clean)) return "document";
  if (fallback === "image" || fallback === "video" || fallback === "document") {
    return fallback;
  }
  return "document";
}

function normalizeAttachments(items: unknown): FlowAttachmentItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item, idx) => {
      const url = sanitizeUrlValue((item as any)?.url);
      if (!url) return null;
      const rawType = String((item as any)?.type || "").toLowerCase();
      const type: "image" | "video" | "document" =
        rawType === "image" || rawType === "video" || rawType === "document"
          ? rawType
          : detectMediaTypeFromFileOrUrl(url);
      const source: "upload" | "url" =
        (item as any)?.source === "url" ? "url" : "upload";
      const fileName =
        String((item as any)?.fileName || "").trim() ||
        url.split("/").pop()?.split("?")[0] ||
        `attachment_${idx + 1}`;
      return {
        id: String((item as any)?.id || `att_${idx}_${Date.now()}`),
        type,
        source,
        url,
        fileName,
      };
    })
    .filter(Boolean) as FlowAttachmentItem[];
}

function getAllowedFormatLabel(allowedType?: UploadMediaType): string {
  switch (allowedType) {
    case "image":
      return "Images Only (JPG, PNG, WEBP, GIF — Max 5 MB)";
    case "video":
      return "Videos Only (MP4, WEBM, MOV, 3GP — Max 16 MB)";
    case "document":
      return "Documents Only (PDF, DOC, DOCX, XLS, XLSX, PPT, TXT, CSV — Max 100 MB)";
    default:
      return "All Supported Formats (Image • Video • Document)";
  }
}

function resolveFlowScreens(flow: FlowRecord): FlowScreen[] {
  if (Array.isArray(flow.screens) && flow.screens.length > 0) {
    return flow.screens.map((scr) => ({
      ...scr,
      components: Array.isArray(scr?.components)
        ? scr.components.map((c) => ({
            ...c,
            imageUrl: sanitizeUrlValue(c?.imageUrl),
            mediaUrl: sanitizeUrlValue(c?.mediaUrl),
            mediaItems: normalizeAttachments(c?.mediaItems),
          }))
        : [],
    }));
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
        return rawList.map((scr: any) => ({
          ...scr,
          components: Array.isArray(scr?.components)
            ? scr.components.map((c: any) => ({
                ...c,
                imageUrl: sanitizeUrlValue(c?.imageUrl),
                mediaUrl: sanitizeUrlValue(c?.mediaUrl),
                mediaItems: normalizeAttachments(c?.mediaItems),
              }))
            : [],
        }));
      }
    } catch {
      // Ignore invalid or oversized JSON
    }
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
  const [selectedApp, setSelectedApp] = useState<string>("Fortius Infocom PSP");

  const [screens, setScreens] = useState<FlowScreen[]>([
    createDefaultScreen(1, "Screen 1"),
  ]);
  const [activeScreenId, setActiveScreenId] = useState<string>("scr_1");
  const [editingScreenTitle, setEditingScreenTitle] = useState<boolean>(false);
  const [screenToDeleteId, setScreenToDeleteId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [uploadingCompId, setUploadingCompId] = useState<string | null>(null);
  const [urlDraftByCompId, setUrlDraftByCompId] = useState<Record<string, string>>({});
  const [urlTypeDraftByCompId, setUrlTypeDraftByCompId] = useState<
    Record<string, "image" | "video" | "document">
  >({});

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
  const [testPhoneNumber, setTestPhoneNumber] = useState<string>("917518900801");
  const [testCtaText, setTestCtaText] = useState<string>("Open Form");
  const [testScreenName, setTestScreenName] = useState<string>("WELCOME_SCREEN");
  const [sendingTestFlow, setSendingTestFlow] = useState<boolean>(false);

  const [endpointModalOpen, setEndpointModalOpen] = useState<boolean>(false);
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
          [
            "large_heading",
            "small_heading",
            "caption",
            "body",
            "image",
            "video",
            "document",
          ].includes(comp.type)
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

        const aliases = Array.from(
          new Set(
            [fieldKey, rawId, labelSlug, rawLabel]
              .map((s) => String(s || "").trim())
              .filter(Boolean)
          )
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
    setJsonModalTitle(`${flowName || "New Flow"} — Publish JSON`);
    setJsonModalOpen(true);
    setLoadingJson(true);
    try {
      const res = await fetch("/api/automation/flows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "preview_json",
          name: flowName,
          category: flowCategory,
          endpointUri: endpointEnabled ? endpointUri.trim() || undefined : undefined,
          screens,
        }),
      });
      const data = await res.json();
      setJsonContent(
        JSON.stringify(
          data?.metaPayload || { name: flowName, category: flowCategory, screens },
          null,
          2
        )
      );
    } catch {
      setJsonContent(
        JSON.stringify({ name: flowName, category: flowCategory, screens }, null, 2)
      );
    } finally {
      setLoadingJson(false);
    }
  };

  const openJsonViewerFromCard = (flow: FlowRecord) => {
    setCopiedJson(false);
    setJsonModalTitle(`${flow.name} — Publish JSON`);
    const payload = flow.metaPayload || {
      name: flow.name,
      categories: [resolveFlowCategory(flow)],
      status: flow.status,
      metaFlowId: flow.metaFlowId || null,
      screens: resolveFlowScreens(flow),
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
    setScreens(loadedScreens);
    setActiveScreenId(loadedScreens[0].id);
    setActiveTab("build");
    setPickerOpen(false);
    setScreenToDeleteId(null);
    setBannerError("");
    setBannerSuccess("");
    setViewMode("editor");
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
      allowedMediaType: meta.allowedMediaType ?? "all",
      allowMultiple: meta.allowMultiple ?? true,
      allowUrlInput: meta.allowUrlInput ?? true,
      maxFiles: meta.maxFiles ?? 10,
      mediaItems: [],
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
        if (patch.mediaUrl !== undefined && merged.type === "image") {
          merged.imageUrl = patch.mediaUrl;
        } else if (patch.imageUrl !== undefined && merged.type === "image") {
          merged.mediaUrl = patch.imageUrl;
        }
        return merged;
      }),
    }));
  };

  const syncPrimaryMediaFields = (
    comp: FlowComponentItem,
    nextItems: FlowAttachmentItem[]
  ): Partial<FlowComponentItem> => {
    const first = nextItems[0];
    return {
      mediaItems: nextItems,
      mediaUrl: first?.url || "",
      imageUrl: first?.type === "image" ? first.url : "",
      mediaName: first?.fileName || "",
    };
  };

  const handleMediaFileUpload = async (
    comp: FlowComponentItem,
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingCompId(comp.id);
    setBannerError("");

    try {
      const formData = new FormData();
      formData.append("file", file);
      const inferredType =
        comp.type === "upload"
          ? detectMediaTypeFromFileOrUrl(file.name, comp.allowedMediaType)
          : comp.type;
      formData.append("mediaType", inferredType);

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
        const resolvedType: "image" | "video" | "document" =
          data?.fileType === "image" ||
          data?.fileType === "video" ||
          data?.fileType === "document"
            ? data.fileType
            : inferredType;

        if (comp.type === "upload") {
          const newItem: FlowAttachmentItem = {
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: resolvedType,
            source: "upload",
            url: uploadedUrl,
            fileName: data?.fileName || file.name,
          };
          const existing = normalizeAttachments(comp.mediaItems);
          const maxAllowed =
            comp.allowMultiple === false
              ? 1
              : Math.max(1, Math.min(20, Number(comp.maxFiles) || 10));
          const nextList =
            comp.allowMultiple === false
              ? [newItem]
              : [...existing, newItem].slice(0, maxAllowed);
          updateComponent(comp.id, syncPrimaryMediaFields(comp, nextList));
        } else {
          updateComponent(comp.id, {
            mediaUrl: uploadedUrl,
            imageUrl: comp.type === "image" ? uploadedUrl : comp.imageUrl,
            mediaName: data?.fileName || file.name,
          });
        }

        setBannerSuccess(`Uploaded "${file.name}" successfully.`);
        return;
      }

      setBannerError(
        data?.error ||
          "File upload did not return a direct URL. Please provide a valid file URL instead."
      );
    } catch {
      setBannerError(
        "Network error during file upload. Please try again or paste a direct file URL."
      );
    } finally {
      setUploadingCompId(null);
    }
  };

  const handleMultiUploadFiles = async (
    comp: FlowComponentItem,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setUploadingCompId(comp.id);
    setBannerError("");

    const maxAllowed =
      comp.allowMultiple === false
        ? 1
        : Math.max(1, Math.min(20, Number(comp.maxFiles) || 10));
    const existingItems = normalizeAttachments(comp.mediaItems);
    const remainingSlots =
      comp.allowMultiple === false
        ? 1
        : Math.max(0, maxAllowed - existingItems.length);

    if (comp.allowMultiple !== false && remainingSlots <= 0) {
      setBannerError(
        `Maximum file limit (${maxAllowed}) reached for this upload field.`
      );
      setUploadingCompId(null);
      return;
    }

    const fileArray = Array.from(files).slice(
      0,
      comp.allowMultiple === false ? 1 : remainingSlots
    );
    const addedItems: FlowAttachmentItem[] = [];
    const errors: string[] = [];

    for (const file of fileArray) {
      try {
        const formData = new FormData();
        formData.append("file", file);
        const inferredType = detectMediaTypeFromFileOrUrl(
          file.name,
          comp.allowedMediaType
        );
        formData.append("mediaType", inferredType);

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
          const resolvedType: "image" | "video" | "document" =
            data?.fileType === "image" ||
            data?.fileType === "video" ||
            data?.fileType === "document"
              ? data.fileType
              : inferredType;

          addedItems.push({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: resolvedType,
            source: "upload",
            url: uploadedUrl,
            fileName: data?.fileName || file.name,
          });
        } else {
          errors.push(`${file.name}: ${data?.error || "Upload failed"}`);
        }
      } catch {
        errors.push(`${file.name}: Network error during upload`);
      }
    }

    if (addedItems.length > 0) {
      const nextList =
        comp.allowMultiple === false
          ? [addedItems[0]]
          : [...existingItems, ...addedItems].slice(0, maxAllowed);
      updateComponent(comp.id, syncPrimaryMediaFields(comp, nextList));
      setBannerSuccess(`Uploaded ${addedItems.length} file(s) successfully.`);
    }

    if (errors.length > 0) {
      setBannerError(errors.join(" | "));
    }

    setUploadingCompId(null);
  };

  const handleAddAttachmentUrl = (comp: FlowComponentItem) => {
    if (comp.allowUrlInput === false) {
      setBannerError("Direct link sharing is disabled for this upload field.");
      return;
    }

    const rawUrl = sanitizeUrlValue(urlDraftByCompId[comp.id] || "");
    if (!rawUrl) {
      setBannerError("Please enter a valid file or document URL before adding.");
      return;
    }

    const selectedType =
      urlTypeDraftByCompId[comp.id] ||
      detectMediaTypeFromFileOrUrl(rawUrl, comp.allowedMediaType);

    const fileNameFromUrl =
      rawUrl.split("/").pop()?.split("?")[0] || `${selectedType}_link`;

    const newItem: FlowAttachmentItem = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: selectedType,
      source: "url",
      url: rawUrl,
      fileName: fileNameFromUrl,
    };

    const existing = normalizeAttachments(comp.mediaItems);
    const maxAllowed =
      comp.allowMultiple === false
        ? 1
        : Math.max(1, Math.min(20, Number(comp.maxFiles) || 10));

    if (comp.allowMultiple !== false && existing.length >= maxAllowed) {
      setBannerError(
        `Maximum item limit (${maxAllowed}) reached for this upload field.`
      );
      return;
    }

    const nextList =
      comp.allowMultiple === false
        ? [newItem]
        : [...existing, newItem].slice(0, maxAllowed);
    updateComponent(comp.id, syncPrimaryMediaFields(comp, nextList));
    setUrlDraftByCompId((prev) => ({ ...prev, [comp.id]: "" }));
    setBannerSuccess(`Added ${selectedType.toUpperCase()} link.`);
  };

  const handleRemoveAttachmentItem = (
    comp: FlowComponentItem,
    itemId: string
  ) => {
    const existing = normalizeAttachments(comp.mediaItems);
    const nextList = existing.filter((i) => i.id !== itemId);
    updateComponent(comp.id, syncPrimaryMediaFields(comp, nextList));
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
            "Invalid JSON received while saving draft. Please verify media URLs."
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

    const wabaToPublish = selectedWabaId || wabaAccounts[0]?.wabaId || undefined;
    const phoneIdToPublish =
      activeChannel?.wabaId === wabaToPublish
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
          wabaId: selectedWabaId || wabaAccounts[0]?.wabaId || undefined,
          endpointUri: endpointUri.trim(),
          appName: selectedApp,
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

  return (
    <>
      {viewMode === "list" ? (
        <div className="space-y-5 w-full max-w-none min-w-0 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-medium text-slate-400">
                Dashboard › Automation › WhatsApp Flows
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">
                3. WhatsApp Flows
              </h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Select an onboarded WABA channel to build interactive WhatsApp forms and screens, sync with Meta, publish or unpublish flows, and manage submissions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewFlowBuilder}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
              >
                + New Flow
              </button>
              <Link
                href={`/dashboard/automation/flows/report${
                  selectedWabaId
                    ? `?wabaId=${encodeURIComponent(selectedWabaId)}`
                    : ""
                }`}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-xl"
              >
                Flow Report
              </Link>
              <button
                type="button"
                disabled={loadingFlows}
                onClick={() => fetchFlows(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {loadingFlows ? "Syncing..." : "Refresh Meta Flows"}
              </button>
              <Link
                href="/dashboard/automation"
                className="border border-slate-200 px-3.5 py-2 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
              >
                ← Back
              </Link>
            </div>
          </div>

          {bannerError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 font-medium">
              {bannerError}
            </div>
          )}
          {bannerSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 font-medium">
              {bannerSuccess}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Onboarded WABA Channel
                  </label>
                  <select
                    value={selectedWabaId}
                    onChange={(e) => {
                      const nextWaba = e.target.value;
                      setSelectedWabaId(nextWaba);
                      fetchFlows(false, nextWaba);
                    }}
                    className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-semibold text-slate-800 min-w-[260px]"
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
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Search Flow
                  </label>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search flow name..."
                    className="border border-slate-300 rounded-xl px-3.5 py-2 w-60 bg-white text-slate-800 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="border border-slate-300 rounded-xl px-3.5 py-2 bg-white font-semibold text-slate-700"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DEPRECATED">DEPRECATED</option>
                    <option value="APPROVED">APPROVED</option>
                  </select>
                </div>
              </div>

              <div className="text-[11px] font-semibold text-slate-500">
                Total Flows:{" "}
                <span className="text-slate-800 font-bold">
                  {filteredFlows.length}
                </span>
              </div>
            </div>

            {loadingFlows ? (
              <div className="py-12 text-center text-slate-400">
                Loading WhatsApp Flows...
              </div>
            ) : filteredFlows.length === 0 ? (
              <div className="py-14 text-center text-slate-400 space-y-3">
                <div className="text-sm font-semibold text-slate-600">
                  No WhatsApp Flows found
                </div>
                <button
                  type="button"
                  onClick={openNewFlowBuilder}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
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
                      className="border border-slate-200 rounded-2xl p-4 bg-slate-50/40 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900 truncate">
                            {flow.name}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              upperStatus === "DEPRECATED"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {flow.status || "DRAFT"}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Category:{" "}
                          <span className="font-semibold text-slate-700">
                            {resolveFlowCategory(flow)}
                          </span>
                        </div>
                        {flow.wabaId && (
                          <div className="text-[10px] text-slate-500">
                            Channel:{" "}
                            <span className="font-semibold text-slate-700">
                              {matchedCh?.displayName || "WABA"}
                            </span>{" "}
                            • <span className="font-mono">{flow.wabaId}</span>
                          </div>
                        )}
                        {flow.metaFlowId ? (
                          <div className="text-[10px] font-mono text-emerald-700">
                            Meta Flow ID: {flow.metaFlowId}
                          </div>
                        ) : (
                          <div className="text-[10px] font-semibold text-amber-700">
                            Not yet synced or published on Meta
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <Link
                          href={`/dashboard/automation/flows/report?flowId=${encodeURIComponent(
                            flow.id
                          )}${
                            flow.metaFlowId
                              ? `&metaFlowId=${encodeURIComponent(flow.metaFlowId)}`
                              : ""
                          }`}
                          className="border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold px-3 py-1.5 rounded-xl text-[11px]"
                        >
                          Flow Report
                        </Link>
                        <button
                          type="button"
                          onClick={() => openJsonViewerFromCard(flow)}
                          className="border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold px-2.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                        >
                          JSON
                        </button>
                        {isPublished && flow.metaFlowId && (
                          <button
                            type="button"
                            disabled={unpublishingFlowId === flow.id}
                            onClick={() => handleUnpublishFlow(flow)}
                            className="border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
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
                          className="border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] disabled:opacity-50"
                        >
                          {deletingFlowId === flow.id ? "Deleting..." : "Delete"}
                        </button>
                        {canTestSend && (
                          <button
                            type="button"
                            onClick={() => openTestFlowModal(flow)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                          >
                            Test Send
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openExistingFlow(flow)}
                          className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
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
      ) : (
        <div className="space-y-4 w-full max-w-none min-w-0 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold px-3 py-1.5 rounded-xl cursor-pointer"
              >
                ← Back
              </button>

              {editingFlowName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={flowName}
                    onChange={(e) => setFlowName(e.target.value)}
                    className="border border-emerald-500 rounded-lg px-2.5 py-1 font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingFlowName(false)}
                    className="bg-emerald-600 text-white font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                  >
                    ✓
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingFlowName(true)}
                  className="text-sm font-bold text-slate-900 hover:text-emerald-700 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{flowName}</span>
                  <span className="text-slate-400 text-[11px]">✎</span>
                </button>
              )}

              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {flowStatus}
              </span>

              {currentMetaFlowId && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Meta ID: {currentMetaFlowId}
                </span>
              )}

              <select
                value={selectedWabaId}
                onChange={(e) => setSelectedWabaId(e.target.value)}
                aria-label="Select WABA Channel"
                className="border border-slate-300 rounded-xl px-2.5 py-1.5 bg-slate-50 font-semibold text-slate-800 text-[11px] max-w-[300px]"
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

            <div className="flex items-center gap-6 font-bold text-slate-600">
              <button
                type="button"
                onClick={() => setActiveTab("build")}
                className={`pb-1 border-b-2 cursor-pointer ${
                  activeTab === "build"
                    ? "border-slate-900 text-slate-900"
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
                    ? "border-slate-900 text-slate-900"
                    : "border-transparent text-slate-400"
                }`}
              >
                <span>Responses</span>
                {responses.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                    {responses.length}
                  </span>
                )}
                {newResponseCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-bold">
                    +{newResponseCount}
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openJsonViewerFromBuilder}
                className="border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
              >
                View / Copy JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setEndpointEnabled(false);
                  setEndpointModalOpen(true);
                }}
                className={`border font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] ${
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
                  setEndpointModalOpen(true);
                }}
                className={`border font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px] ${
                  endpointEnabled
                    ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                With endpoint
              </button>
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => handleSaveDraft()}
                className="border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {savingDraft ? "Saving..." : "Save as draft"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalFlowName(flowName === "New Flow" ? "" : flowName);
                  setModalFlowCategory(flowCategory || "Customer support");
                  setPublishModalOpen(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-1.5 rounded-xl cursor-pointer"
              >
                Publish Flow
              </button>
            </div>
          </div>

          {newResponseCount > 0 && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="font-semibold">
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
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg cursor-pointer text-[11px]"
                >
                  Open Responses
                </button>
                <button
                  type="button"
                  onClick={() => setNewResponseCount(0)}
                  className="border border-emerald-300 bg-white text-emerald-800 font-bold px-2.5 py-1 rounded-lg cursor-pointer text-[11px]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {bannerError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-2.5 font-medium">
              {bannerError}
            </div>
          )}
          {bannerSuccess && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 font-medium">
              {bannerSuccess}
            </div>
          )}

          {activeTab === "responses" ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm text-slate-900">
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
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-xl text-[11px]"
                  >
                    Open Full Flow Report
                  </Link>
                  {responses.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportFlowReportCsv}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                    >
                      Export CSV Report
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loadingResponses}
                    onClick={() => fetchFlowResponses(false)}
                    className="border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold px-3 py-1.5 rounded-xl cursor-pointer text-[11px]"
                  >
                    {loadingResponses ? "Refreshing..." : "Refresh Responses"}
                  </button>
                </div>
              </div>

              {loadingResponses && responses.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  Loading flow responses...
                </div>
              ) : responses.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  No responses submitted for this flow yet.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                        <th className="py-2.5 px-3 font-bold">#</th>
                        <th className="py-2.5 px-3 font-bold">Customer</th>
                        <th className="py-2.5 px-3 font-bold">Submitted At</th>
                        {flowReportColumns.map((col) => (
                          <th key={col.key} className="py-2.5 px-3 font-bold">
                            {col.label}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 font-bold">Customer Revert</th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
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
                            className="hover:bg-slate-50/80 align-top"
                          >
                            <td className="py-2.5 px-3 font-semibold text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">
                                {r.customerName || "Customer"}
                              </div>
                              <div className="font-mono text-slate-500">
                                {r.customerPhone || "-"}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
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
                                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900">
                                  <div className="font-semibold break-words">
                                    {r.lastRevertText}
                                  </div>
                                  {r.lastRevertAt && (
                                    <div className="text-[10px] text-emerald-700 mt-0.5">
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
                                  className="border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                                >
                                  JSON
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadFlowResponse(r)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg cursor-pointer"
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="font-bold text-slate-700">Screens</span>
                  <button
                    type="button"
                    onClick={addNewScreen}
                    className="text-emerald-700 hover:text-emerald-800 font-bold text-[11px] cursor-pointer"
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
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700"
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

              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-5 space-y-4 relative">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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
                        className="border border-emerald-500 rounded-lg px-2.5 py-1 font-bold text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingScreenTitle(false)}
                        className="bg-emerald-600 text-white font-bold px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        ✓
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingScreenTitle(true)}
                      className="font-bold text-sm text-slate-900 flex items-center gap-1.5 cursor-pointer"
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
                    const isMediaBlock = [
                      "image",
                      "video",
                      "document",
                    ].includes(comp.type);
                    const isUploadBlock = comp.type === "upload";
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

                    const currentMediaUrl =
                      comp.mediaUrl || comp.imageUrl || "";
                    const acceptAttr =
                      comp.type === "image"
                        ? "image/png,image/jpeg,image/jpg,image/webp"
                        : comp.type === "video"
                        ? "video/mp4,video/3gpp,video/quicktime"
                        : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,application/pdf";

                    const allowedType: UploadMediaType =
                      comp.allowedMediaType || "all";
                    const uploadAcceptAttr =
                      allowedType === "image"
                        ? "image/png,image/jpeg,image/jpg,image/webp,image/gif"
                        : allowedType === "video"
                        ? "video/mp4,video/webm,video/quicktime,video/3gp"
                        : allowedType === "document"
                        ? ".pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,application/pdf"
                        : "image/*,video/*,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

                    const attachments = normalizeAttachments(comp.mediaItems);
                    const maxAllowedFiles =
                      comp.allowMultiple === false
                        ? 1
                        : Math.max(1, Math.min(20, Number(comp.maxFiles) || 10));
                    const allowUrlInput = comp.allowUrlInput !== false;
                    const urlDraft = urlDraftByCompId[comp.id] || "";
                    const urlTypeDraft =
                      urlTypeDraftByCompId[comp.id] ||
                      (allowedType === "all" ? "document" : allowedType);

                    return (
                      <div
                        key={comp.id}
                        className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/40 space-y-2.5"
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
                            {!isTextBlock && !isMediaBlock && (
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
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800"
                            />
                            <div className="text-right text-[10px] text-slate-400">
                              {comp.text.length}/80
                            </div>
                          </div>
                        ) : isMediaBlock ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer text-[11px]">
                                {uploadingCompId === comp.id
                                  ? "Uploading..."
                                  : comp.type === "image"
                                  ? "Upload Image"
                                  : comp.type === "video"
                                  ? "Upload Video"
                                  : "Upload Document"}
                                <input
                                  type="file"
                                  accept={acceptAttr}
                                  className="hidden"
                                  onChange={(e) => {
                                    handleMediaFileUpload(
                                      comp,
                                      e.target.files?.[0]
                                    );
                                    e.target.value = "";
                                  }}
                                />
                              </label>

                              {currentMediaUrl && (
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
                              value={currentMediaUrl}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  mediaUrl: e.target.value,
                                  imageUrl:
                                    comp.type === "image"
                                      ? e.target.value
                                      : comp.imageUrl,
                                })
                              }
                              placeholder={
                                comp.type === "image"
                                  ? "Paste or update Image URL, or upload an image file..."
                                  : comp.type === "video"
                                  ? "Paste or update Video URL (MP4), or upload a video file..."
                                  : "Paste or update Document URL (PDF/DOC/XLS), or upload a document file..."
                              }
                              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800"
                            />

                            {comp.type === "document" && (
                              <input
                                type="text"
                                value={comp.mediaName || ""}
                                onChange={(e) =>
                                  updateComponent(comp.id, {
                                    mediaName: e.target.value,
                                  })
                                }
                                placeholder="Document file name (e.g. brochure.pdf)"
                                className="w-full border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-[11px] text-slate-700"
                              />
                            )}

                            <div className="text-[10px] text-slate-500">
                              {comp.type === "image"
                                ? "Supported Image Formats: JPG, JPEG, PNG, WEBP (Max 5 MB) or direct image URL."
                                : comp.type === "video"
                                ? "Supported Video Formats: MP4, MOV, 3GP (Max 16 MB) or direct video URL."
                                : "Supported Document Formats: PDF, DOC, DOCX, XLS, XLSX, PPT, TXT (Max 100 MB) or direct document URL."}
                            </div>
                          </div>
                        ) : isUploadBlock ? (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                                Field Label Shown to Customer
                              </label>
                              <input
                                type="text"
                                value={comp.label}
                                maxLength={45}
                                onChange={(e) =>
                                  updateComponent(comp.id, { label: e.target.value })
                                }
                                placeholder="Upload Files (Image / Video / Document)"
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 font-semibold"
                              />
                            </div>

                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-emerald-950 uppercase tracking-wide">
                                  Customer Upload Configuration
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white text-emerald-800 border border-emerald-200">
                                  {getAllowedFormatLabel(allowedType)}
                                </span>
                              </div>

                              <p className="text-[11px] text-emerald-900/80">
                                Configure which file formats customers can upload in the form and whether they can share or update direct URLs.
                              </p>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="flex flex-col gap-1">
                                  <label className="text-[10px] font-bold text-slate-600 uppercase">
                                    Allowed Formats
                                  </label>
                                  <select
                                    value={allowedType}
                                    onChange={(e) =>
                                      updateComponent(comp.id, {
                                        allowedMediaType: e.target.value as UploadMediaType,
                                      })
                                    }
                                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-[11px] text-slate-800"
                                  >
                                    <option value="all">
                                      All Formats (Image / Video / Document)
                                    </option>
                                    <option value="image">
                                      Images Only (JPG, PNG, WEBP)
                                    </option>
                                    <option value="video">
                                      Videos Only (MP4, MOV, WEBM)
                                    </option>
                                    <option value="document">
                                      Documents Only (PDF, DOC, XLS, CSV)
                                    </option>
                                  </select>
                                </div>

                                <div className="flex flex-col gap-1">
                                  <label className="text-[10px] font-bold text-slate-600 uppercase">
                                    Max Files Allowed
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={20}
                                    disabled={comp.allowMultiple === false}
                                    value={
                                      comp.allowMultiple === false
                                        ? 1
                                        : comp.maxFiles ?? 10
                                    }
                                    onChange={(e) =>
                                      updateComponent(comp.id, {
                                        maxFiles: Math.max(
                                          1,
                                          Math.min(20, Number(e.target.value) || 10)
                                        ),
                                      })
                                    }
                                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-[11px] text-slate-800 disabled:opacity-50"
                                  />
                                </div>

                                <div className="flex flex-col justify-end gap-1.5 pb-0.5">
                                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={comp.allowMultiple !== false}
                                      onChange={(e) =>
                                        updateComponent(comp.id, {
                                          allowMultiple: e.target.checked,
                                        })
                                      }
                                    />
                                    <span>Allow Multiple Files</span>
                                  </label>
                                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={allowUrlInput}
                                      onChange={(e) =>
                                        updateComponent(comp.id, {
                                          allowUrlInput: e.target.checked,
                                        })
                                      }
                                    />
                                    <span>Allow Link / URL Input</span>
                                  </label>
                                </div>
                              </div>
                            </div>

                            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
                                  Builder / Default Media &amp; URL Attachments
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500">
                                  {attachments.length}/{maxAllowedFiles} attached
                                </span>
                              </div>

                              <p className="text-[11px] text-slate-500">
                                Upload files (Image, Video, Document) or add/update direct URLs for this field.
                              </p>

                              <div className="flex flex-wrap items-center gap-2">
                                <label className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer text-[11px]">
                                  {uploadingCompId === comp.id
                                    ? "Uploading..."
                                    : comp.allowMultiple !== false
                                    ? "Upload Files (Image / Video / Doc)"
                                    : "Upload File (Image / Video / Doc)"}
                                  <input
                                    type="file"
                                    multiple={comp.allowMultiple !== false}
                                    accept={uploadAcceptAttr}
                                    className="hidden"
                                    onChange={(e) => {
                                      handleMultiUploadFiles(comp, e.target.files);
                                      e.target.value = "";
                                    }}
                                  />
                                </label>

                                {attachments.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateComponent(comp.id, {
                                        mediaItems: [],
                                        mediaUrl: "",
                                        imageUrl: "",
                                        mediaName: "",
                                      })
                                    }
                                    className="border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-2.5 py-1.5 rounded-lg cursor-pointer text-[11px]"
                                  >
                                    Clear All ({attachments.length})
                                  </button>
                                )}
                              </div>

                              {allowUrlInput && (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <select
                                    value={urlTypeDraft}
                                    aria-label="Attachment Link Format"
                                    onChange={(e) =>
                                      setUrlTypeDraftByCompId((prev) => ({
                                        ...prev,
                                        [comp.id]: e.target.value as
                                          | "image"
                                          | "video"
                                          | "document",
                                      }))
                                    }
                                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 font-semibold text-[11px] text-slate-800"
                                  >
                                    <option value="image">Image URL</option>
                                    <option value="video">Video URL</option>
                                    <option value="document">Document URL</option>
                                  </select>

                                  <input
                                    type="text"
                                    value={urlDraft}
                                    onChange={(e) =>
                                      setUrlDraftByCompId((prev) => ({
                                        ...prev,
                                        [comp.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Enter or update direct Image, Video, or Document URL..."
                                    className="flex-1 min-w-[200px] border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-[11px] text-slate-800"
                                  />

                                  <button
                                    type="button"
                                    onClick={() => handleAddAttachmentUrl(comp)}
                                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer text-[11px]"
                                  >
                                    + Add URL
                                  </button>
                                </div>
                              )}

                              {attachments.length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                  {attachments.map((att) => (
                                    <div
                                      key={att.id}
                                      className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px] space-y-1.5"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                          <span className="font-bold uppercase text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 mr-1.5">
                                            {att.type}
                                          </span>
                                          <span className="font-semibold text-slate-800 truncate">
                                            {att.fileName}
                                          </span>
                                          <span className="text-[10px] text-slate-400 ml-1.5">
                                            ({att.source === "url" ? "URL" : "Uploaded File"})
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRemoveAttachmentItem(comp, att.id)
                                          }
                                          className="text-rose-600 hover:text-rose-700 font-bold text-xs cursor-pointer"
                                          title="Remove attachment"
                                        >
                                          ✕
                                        </button>
                                      </div>

                                      {allowUrlInput && (
                                        <input
                                          type="text"
                                          value={att.url}
                                          onChange={(e) => {
                                            const nextUrl = sanitizeUrlValue(
                                              e.target.value
                                            );
                                            const nextItems = attachments.map(
                                              (item) =>
                                                item.id === att.id
                                                  ? {
                                                      ...item,
                                                      url: nextUrl,
                                                      source: "url" as const,
                                                      fileName:
                                                        nextUrl
                                                          .split("/")
                                                          .pop()
                                                          ?.split("?")[0] ||
                                                        item.fileName,
                                                    }
                                                  : item
                                            );
                                            updateComponent(
                                              comp.id,
                                              syncPrimaryMediaFields(
                                                comp,
                                                nextItems
                                              )
                                            );
                                          }}
                                          placeholder="Update URL..."
                                          className="w-full border border-slate-200 rounded px-2 py-1 bg-white text-[10px] text-slate-700"
                                        />
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="text-[10px] text-slate-500">
                              Supported formats: Image (Max 5 MB), Video (Max 16 MB), Document (Max 100 MB) — file upload and URL update supported.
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
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800"
                              />
                              <div className="text-right text-[10px] text-slate-400">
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
                                <div className="text-right text-[10px] text-slate-400">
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
                                      <span className="text-[10px] text-slate-400">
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
                                  className="text-emerald-700 hover:text-emerald-800 font-bold text-[11px] cursor-pointer"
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
                  <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-1">
                    <label className="block text-[11px] font-bold text-slate-600">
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
                      className="w-full border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-slate-800"
                    />
                    <div className="text-right text-[10px] text-slate-400">
                      {activeScreen.footerLabel.length}/35
                    </div>
                  </div>
                )}

                <div className="pt-1 relative">
                  <button
                    type="button"
                    onClick={() => setPickerOpen((prev) => !prev)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    + Add content
                  </button>

                  {pickerOpen && (
                    <div className="mt-2 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 space-y-3 z-30">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="font-bold text-slate-800">
                          Select Component
                        </span>
                        <button
                          type="button"
                          onClick={() => setPickerOpen(false)}
                          className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>

                      {(["TEXT", "TEXT ELEMENTS", "SELECTION", "MEDIA"] as const).map(
                        (grp) => (
                          <div key={grp} className="space-y-1.5">
                            <div className="text-[10px] font-bold text-slate-400">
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

              <div className="lg:col-span-4 flex flex-col items-center space-y-3">
                <div className="w-[290px] rounded-[34px] border-[6px] border-slate-900 bg-white shadow-lg overflow-hidden">
                  <div className="bg-emerald-700 text-white px-4 py-2.5 flex items-center justify-between text-[11px] font-bold">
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
                          const imgSrc = sanitizeUrlValue(
                            comp.mediaUrl || comp.imageUrl || ""
                          );
                          return (
                            <div
                              key={comp.id}
                              className="border border-slate-200 rounded-xl p-2 bg-slate-50 text-center"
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
                        if (comp.type === "video") {
                          const vidSrc = sanitizeUrlValue(comp.mediaUrl || "");
                          return (
                            <div
                              key={comp.id}
                              className="border border-slate-200 rounded-xl p-2 bg-slate-50 text-center"
                            >
                              {vidSrc ? (
                                <video
                                  src={vidSrc}
                                  controls
                                  className="w-full h-28 object-cover rounded-lg bg-black"
                                />
                              ) : (
                                <div className="h-24 flex items-center justify-center text-[11px] text-slate-400">
                                  🎬 Video Preview
                                </div>
                              )}
                            </div>
                          );
                        }
                        if (comp.type === "document") {
                          const docSrc = sanitizeUrlValue(comp.mediaUrl || "");
                          return (
                            <div
                              key={comp.id}
                              className="border border-slate-200 rounded-xl p-2.5 bg-slate-50 flex items-center gap-2 text-left"
                            >
                              <span className="text-base">📄</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-bold text-slate-800 truncate">
                                  {comp.mediaName || "Document"}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {docSrc || "Attach file or link"}
                                </div>
                              </div>
                            </div>
                          );
                        }
                        if (comp.type === "upload") {
                          const items = normalizeAttachments(comp.mediaItems);
                          return (
                            <div
                              key={comp.id}
                              className="border border-slate-200 rounded-xl p-2.5 bg-slate-50 space-y-1.5 text-left"
                            >
                              <div className="text-[11px] font-bold text-slate-800">
                                {comp.label || "Upload Files (Image / Video / Document)"}
                                {!comp.required && (
                                  <span className="text-slate-400 font-normal">
                                    {" "}
                                    (optional)
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-semibold text-emerald-700">
                                Customer Upload:{" "}
                                {(comp.allowedMediaType || "all").toUpperCase()}
                                {comp.allowMultiple !== false
                                  ? ` • Multi (max ${comp.maxFiles ?? 10})`
                                  : " • Single"}
                                {comp.allowUrlInput !== false ? " • URL" : ""}
                              </div>
                              {items.length > 0 ? (
                                <div className="space-y-1">
                                  {items.map((it) => (
                                    <div
                                      key={it.id}
                                      className="text-[10px] bg-white border border-slate-200 rounded px-2 py-1 truncate text-slate-700"
                                    >
                                      [{it.type.toUpperCase()}] {it.fileName} — {it.url}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[10px] text-slate-400">
                                  ⬆ Customer uploads files or updates URLs here
                                </div>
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
                              <div className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-500 flex justify-between">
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
                            <div className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400">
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
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {savingDraft ? "Saving..." : "Save as draft"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {jsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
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
                <pre className="bg-slate-950 text-emerald-300 rounded-xl p-4 text-[11px] font-mono max-h-[380px] overflow-auto">
                  {jsonContent}
                </pre>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  {copiedJson ? "Copied ✓" : "Copy JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setJsonModalOpen(false)}
                  className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {testModalOpen && testTargetFlow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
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
                  placeholder="917518900801"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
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
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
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
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-mono text-slate-800"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestModalOpen(false)}
                  className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingTestFlow}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {sendingTestFlow ? "Sending..." : "Send Test Flow"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {screenToDeleteId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Delete Screen</h3>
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
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 rounded-xl font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {endpointModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Configure Flow Endpoint
              </h3>
              <button
                type="button"
                onClick={() => setEndpointModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              {keyStatusText && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-[11px] font-semibold text-emerald-900">
                  {keyStatusText}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-bold text-slate-800">
                  1. Generate &amp; Register Key Pair
                </div>
                <p className="text-[11px] text-slate-500">
                  Generate an RSA key pair and register the public key with Meta for encrypted communication.
                </p>
                <button
                  type="button"
                  disabled={endpointActionLoading}
                  onClick={() => handleEndpointAction("generate_key")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  Generate &amp; Register Key Pair
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-800">
                  2. Verify Public Key
                </div>
                <p className="text-[11px] text-slate-500">
                  Check Meta&apos;s current status for the signature of your public key.
                </p>
                <button
                  type="button"
                  disabled={endpointActionLoading}
                  onClick={() => handleEndpointAction("check_key")}
                  className="border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  Check Key Status
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-800">
                  3. Set Endpoint URI
                </div>
                <input
                  type="url"
                  value={endpointUri}
                  onChange={(e) => setEndpointUri(e.target.value)}
                  placeholder="https://your-domain.com/api/v1/meta/webhook"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                />
                <button
                  type="button"
                  disabled={endpointActionLoading}
                  onClick={() => handleEndpointAction("save_uri")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  Save Endpoint URI
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-800">
                  4. Connect WhatsApp App
                </div>
                <select
                  value={selectedApp}
                  onChange={(e) => setSelectedApp(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold text-slate-800"
                >
                  <option value="Fortius Infocom PSP">Fortius Infocom PSP</option>
                  <option value="Fortius WABA App">Fortius WABA App</option>
                </select>
                <button
                  type="button"
                  disabled={endpointActionLoading}
                  onClick={() => handleEndpointAction("connect_app")}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  Connect to App
                </button>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="font-bold text-slate-800">
                  5. Health Check
                </div>
                <button
                  type="button"
                  disabled={endpointActionLoading}
                  onClick={() => handleEndpointAction("health_check")}
                  className="border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer text-[11px]"
                >
                  Run Health Check
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setEndpointModalOpen(false)}
                  className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold px-4 py-1.5 rounded-xl cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {publishModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 text-xs font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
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
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold text-slate-800"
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
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                />
                <div className="text-right text-[10px] text-slate-400">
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
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white font-semibold text-slate-800"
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
                  className="border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl cursor-pointer disabled:opacity-50"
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